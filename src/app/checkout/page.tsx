"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "@/components/layout/Navbar";
import BackButton from "@/components/layout/BackButton";
import { supabase } from "@/lib/supabase";
import {
  ArrowRight,
  Check,
  MapPin,
  CreditCard,
  ClipboardCheck,
  Truck,
  Store,
  ShieldCheck,
  User,
  Phone,
  Mail,
  Banknote,
  Package,
  ChevronDown,
  ShoppingBag,
  Loader2,
  Tag,
  X,
} from "lucide-react";
import { useStore } from "@/app/providers";
import { getProducts } from "@/lib/products";
import { formatNaira } from "@/data/products";
import type { Product } from "@/data/products";
import OrderPaymentPanel from "@/components/checkout/OrderPaymentPanel";
import {
  sanitizeFullName,
  sanitizePlaceName,
  sanitizeAddress,
  sanitizeEmail,
  sanitizePromoCode,
  normalizeNigerianPhone,
  isValidNigerianPhone,
  toE164NigerianPhone,
  isValidEmail,
  toTitleCase,
} from "@/lib/sanitize";

type CheckoutStage = "address" | "payment" | "review";
type DeliveryMethod = "pickup" | "courier";
type PaymentMethod = "paystack" | "transfer";

type CustomerDetails = {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
};

type CartLine = {
  product: Product;
  quantity: number;
};

type QuoteInfo = {
  courier_name: string | null;
  delivery_fee: number;
  estimated_delivery: string | null;
  quote_status: string;
};

type AppliedPromo = {
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  discount_amount: number;
  message: string;
};

const STAGE_ORDER: CheckoutStage[] = ["address", "payment", "review"];

const stageSlideVariants = {
  enter: (dir: number) => ({
    x: dir > 0 ? 36 : -36,
    opacity: 0,
    filter: "blur(4px)",
  }),
  center: {
    x: 0,
    opacity: 1,
    filter: "blur(0px)",
  },
  exit: (dir: number) => ({
    x: dir > 0 ? -36 : 36,
    opacity: 0,
    filter: "blur(4px)",
  }),
};

const CHECKOUT_STEPS = [
  { number: 1, key: "address" as CheckoutStage, label: "Delivery", Icon: MapPin },
  { number: 2, key: "payment" as CheckoutStage, label: "Payment", Icon: CreditCard },
  { number: 3, key: "review" as CheckoutStage, label: "Review", Icon: ClipboardCheck },
];

const PICKUP_LOCATIONS = [
  { id: "arcade", label: "Arcade" },
  { id: "science_faculty", label: "Science Faculty" },
  { id: "art_faculty", label: "Art Faculty" },
] as const;

type PickupLocationId = (typeof PICKUP_LOCATIONS)[number]["id"];

function CheckoutStepper({
  currentStep,
  onStepClick,
}: {
  currentStep: number;
  onStepClick: (stage: CheckoutStage) => void;
}) {
  return (
    <div className="mx-auto mb-9 w-full max-w-lg px-2 sm:mb-11">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-6 right-6 top-5 h-[2px] bg-white/10" />

        <motion.div
          className="absolute left-6 right-6 top-5 h-[2px] origin-left bg-[#E4F11A]"
          initial={false}
          animate={{
            scaleX: currentStep === 1 ? 0 : currentStep === 2 ? 0.5 : 1,
          }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />

        {CHECKOUT_STEPS.map((step) => {
          const active = currentStep === step.number;
          const completed = currentStep > step.number;
          const Icon = step.Icon;

          return (
            <button
              key={step.number}
              type="button"
              disabled={!completed}
              onClick={() => completed && onStepClick(step.key)}
              className={`group relative z-10 flex flex-col items-center gap-2 ${
                completed ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <motion.div
                initial={false}
                animate={{
                  scale: active ? 1.08 : 1,
                  backgroundColor:
                    active || completed ? "#E4F11A" : "rgba(18, 18, 18, 0.9)",
                  borderColor:
                    active || completed
                      ? "#E4F11A"
                      : "rgba(255, 255, 255, 0.14)",
                }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-lg"
                style={{
                  color:
                    active || completed ? "#090909" : "rgba(255,255,255,0.45)",
                  boxShadow: active
                    ? "0 0 24px rgba(228, 241, 26, 0.35)"
                    : "none",
                }}
              >
                {completed ? (
                  <Check size={17} strokeWidth={2.75} />
                ) : (
                  <Icon size={17} strokeWidth={2} />
                )}
              </motion.div>

              <span
                className={`text-[11px] font-semibold tracking-wide transition-colors duration-700 ${
                  active
                    ? "text-[#E4F11A]"
                    : completed
                    ? "text-white/80 group-hover:text-white"
                    : "text-white/40"
                }`}
              >
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const { cart, clearCart } = useStore();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [stage, setStage] = useState<CheckoutStage>("address");
  const [direction, setDirection] = useState<number>(1);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>("pickup");
  const [pickupLocation, setPickupLocation] =
    useState<PickupLocationId>("arcade");

  const selectedPickup =
    PICKUP_LOCATIONS.find((loc) => loc.id === pickupLocation) ??
    PICKUP_LOCATIONS[0];

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod | "">("");

  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
  });

  // Promo code states
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Tracks the courier order created right when "Continue to payment" is clicked
  const [pendingCourierOrder, setPendingCourierOrder] = useState<{
    order_number: string;
    email: string;
    subtotal: number;
    discount_amount: number;
    promo_code: string | null;
    delivery_fee: number;
    total_amount: number;
    order_status: string;
    latest_quote: QuoteInfo | null;
  } | null>(null);

  const [isCreatingQuoteOrder, setIsCreatingQuoteOrder] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [orderResult, setOrderResult] = useState<{
    order_number: string;
    subtotal: number;
    discount_amount: number;
    promo_code: string | null;
    delivery_fee: number;
    total_amount: number;
    order_status: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const data = await getProducts();
        if (active) setAllProducts(data);
      } finally {
        if (active) setLoadingProducts(false);
      }
    }

    void loadProducts();
    return () => {
      active = false;
    };
  }, []);

  const autoAppliedPendingRef = useRef(false);

  // CART DATA (matches by id, slug, or sku, and merges duplicate products)
  const items: CartLine[] = cart.reduce((result: CartLine[], cartItem) => {
    const product = allProducts.find((item) => {
      const candidate = item as Product & { slug?: string; sku?: string };
      return (
        candidate.id === cartItem.productId ||
        candidate.slug === cartItem.productId ||
        candidate.sku === cartItem.productId
      );
    });
    if (product) {
      const existing = result.find((line) => line.product.id === product.id);
      if (existing) {
        existing.quantity += cartItem.quantity;
      } else {
        result.push({ product, quantity: cartItem.quantity });
      }
    }
    return result;
  }, []);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0
  );

  // Whether admin has filled in the delivery quote for a courier order
  const quoteReady =
    deliveryMethod === "courier" &&
    pendingCourierOrder !== null &&
    (pendingCourierOrder.order_status !== "awaiting_delivery_quote" ||
      pendingCourierOrder.delivery_fee > 0 ||
      (pendingCourierOrder.latest_quote !== null &&
        Number(pendingCourierOrder.latest_quote.delivery_fee) > 0));

  const activeDeliveryFee =
    deliveryMethod === "courier" && quoteReady && pendingCourierOrder
      ? Number(
          pendingCourierOrder.delivery_fee ||
            pendingCourierOrder.latest_quote?.delivery_fee ||
            0
        )
      : 0;

  const activeDiscount = pendingCourierOrder
    ? Number(pendingCourierOrder.discount_amount ?? 0)
    : appliedPromo
    ? Number(appliedPromo.discount_amount ?? 0)
    : 0;

  const discountedSubtotal = Math.max(0, subtotal - activeDiscount);
  const total = discountedSubtotal + activeDeliveryFee;

  // Validate and apply promo code via Supabase RPC
  const handleApplyPromo = async (rawCode?: string) => {
    const codeToCheck = (rawCode ?? promoInput).trim().toUpperCase();
    if (!codeToCheck) {
      setPromoFeedback({ type: "error", text: "Enter a promo code first." });
      return;
    }
    if (pendingCourierOrder) {
      setPromoFeedback({
        type: "error",
        text: "Your order quote is already locked in.",
      });
      return;
    }

    setPromoLoading(true);
    setPromoFeedback(null);

    try {
      const { data, error } = await supabase.rpc("validate_promo_code", {
        p_code: codeToCheck,
        p_subtotal: subtotal,
      });

      if (error) throw error;

      const res = data as {
        valid?: boolean;
        code?: string;
        discount_type?: "percentage" | "fixed";
        discount_value?: number;
        discount_amount?: number;
        message?: string;
      };

      if (!res?.valid || !res.code) {
        setAppliedPromo(null);
        setPromoFeedback({
          type: "error",
          text: res?.message || "Invalid or expired promo code.",
        });
        return;
      }

      const confirmedPromo: AppliedPromo = {
        code: res.code,
        discount_type: res.discount_type ?? "fixed",
        discount_value: Number(res.discount_value ?? 0),
        discount_amount: Number(res.discount_amount ?? 0),
        message: res.message || `Promo ${res.code} applied!`,
      };

      setPromoInput(res.code);
      setAppliedPromo(confirmedPromo);
      setPromoFeedback({
        type: "success",
        text: confirmedPromo.message,
      });
    } catch (err) {
      setAppliedPromo(null);
      setPromoFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not verify promo code right now.",
      });
    } finally {
      setPromoLoading(false);
    }
  };

  useEffect(() => {
    if (
      loadingProducts ||
      autoAppliedPendingRef.current ||
      appliedPromo ||
      pendingCourierOrder ||
      subtotal <= 0
    ) {
      return;
    }

    let pendingCode = "";
    try {
      const params = new URLSearchParams(window.location.search);
      pendingCode =
        params.get("promo")?.trim().toUpperCase() ||
        localStorage.getItem("karki_pending_promo")?.trim().toUpperCase() ||
        "";
      if (pendingCode) {
        localStorage.removeItem("karki_pending_promo");
      }
    } catch {
      // Ignore storage errors
    }

    if (!pendingCode) return;
    autoAppliedPendingRef.current = true;
    setPromoInput(pendingCode);
    void handleApplyPromo(pendingCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingProducts, subtotal, appliedPromo, pendingCourierOrder]);

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoFeedback(null);
  };

  // DIRECTIONAL NAVIGATION
  const goTo = (nextStage: CheckoutStage) => {
    const currentIdx = STAGE_ORDER.indexOf(stage);
    const nextIdx = STAGE_ORDER.indexOf(nextStage);
    setDirection(nextIdx >= currentIdx ? 1 : -1);
    setErrors([]);
    setSubmitError("");
    setStage(nextStage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateCustomer = (field: keyof CustomerDetails, value: string) => {
    setCustomer((previous) => ({ ...previous, [field]: value }));
  };

  // Auto-corrects each field when the user leaves the input
  const sanitizeFieldOnBlur = (field: keyof CustomerDetails) => {
    setCustomer((prev) => {
      switch (field) {
        case "fullName":
          return {
            ...prev,
            fullName: toTitleCase(sanitizeFullName(prev.fullName)),
          };
        case "phone":
          return { ...prev, phone: normalizeNigerianPhone(prev.phone) };
        case "email":
          return { ...prev, email: sanitizeEmail(prev.email) };
        case "address":
          return { ...prev, address: sanitizeAddress(prev.address) };
        case "city":
          return { ...prev, city: sanitizePlaceName(prev.city) };
        case "state":
          return { ...prev, state: sanitizePlaceName(prev.state) };
        default:
          return prev;
      }
    });
  };

  const getNormalizedPhone = () => toE164NigerianPhone(customer.phone);

  const saveGuestOrderRef = (orderNumber: string, email: string) => {
    try {
      const key = "karki_guest_orders";
      const saved: unknown = JSON.parse(localStorage.getItem(key) || "[]");
      const existing: Array<{ order_number: string; email: string }> =
        Array.isArray(saved)
          ? saved.filter(
              (order): order is { order_number: string; email: string } =>
                typeof order?.order_number === "string" &&
                typeof order?.email === "string"
            )
          : [];
      const filtered = existing.filter(
        (order) => order.order_number !== orderNumber
      );
      localStorage.setItem(
        key,
        JSON.stringify([
          { order_number: orderNumber, email: email.trim().toLowerCase() },
          ...filtered,
        ])
      );
    } catch {
      // Ignore storage errors.
    }
  };

  // ADDRESS VALIDATION + INSTANT COURIER ORDER CREATION
  const handleContinueFromAddress = async () => {
    if (isCreatingQuoteOrder) return;

    const cleanCustomer: CustomerDetails = {
      fullName: toTitleCase(sanitizeFullName(customer.fullName)),
      phone: normalizeNigerianPhone(customer.phone),
      email: sanitizeEmail(customer.email),
      address: sanitizeAddress(customer.address),
      city: sanitizePlaceName(customer.city),
      state: sanitizePlaceName(customer.state),
    };

    // Sync cleaned values back into the inputs so the user sees what was saved
    setCustomer(cleanCustomer);

    const newErrors: string[] = [];

    if (!cleanCustomer.fullName || cleanCustomer.fullName.length < 2) {
      newErrors.push("Please enter your full name.");
    }

    if (!cleanCustomer.phone) {
      newErrors.push("Please enter your phone number.");
    } else if (!isValidNigerianPhone(cleanCustomer.phone)) {
      newErrors.push(
        "Please enter a valid 11-digit Nigerian phone number (e.g. 08012345678)."
      );
    }

    if (!cleanCustomer.email) {
      newErrors.push("Please enter your email address.");
    } else if (!isValidEmail(cleanCustomer.email)) {
      newErrors.push("Please enter a valid email address.");
    }

    if (deliveryMethod === "courier") {
      if (!cleanCustomer.address || cleanCustomer.address.length < 5) {
        newErrors.push("Please enter your complete street address.");
      }

      if (!cleanCustomer.city) {
        newErrors.push("Please enter your city.");
      }

      if (!cleanCustomer.state) {
        newErrors.push("Please enter your state.");
      }
    }

    setErrors(newErrors);
    if (newErrors.length > 0) return;

    // Pickup: move directly to payment stage
    if (deliveryMethod === "pickup") {
      goTo("payment");
      return;
    }

    // Courier: if order already created for this session, go straight to payment screen
    if (pendingCourierOrder?.order_number) {
      goTo("payment");
      return;
    }

    // Courier: immediately create order in Supabase so Admin sees it right away
    setIsCreatingQuoteOrder(true);
    try {
      const { data, error } = await supabase.rpc("create_checkout_order", {
        p_checkout: {
          fullName: cleanCustomer.fullName,
          email: cleanCustomer.email,
          phone: toE164NigerianPhone(cleanCustomer.phone),
          deliveryMethod: "courier",
          paymentMethod: null,
          address: cleanCustomer.address,
          city: cleanCustomer.city,
          state: cleanCustomer.state,
          promoCode: appliedPromo?.code ?? null,
          items: items.map(({ product, quantity }) => ({
            sku: product.id,
            quantity,
          })),
        },
      });

      if (error) throw error;

      const result = data as {
        success?: boolean;
        order_number?: string;
        subtotal?: number;
        discount_amount?: number;
        promo_code?: string | null;
        total_amount?: number;
        order_status?: string;
      };

      if (!result?.success || !result.order_number) {
        throw new Error(
          "We couldn't submit your delivery details. Please try again."
        );
      }

      const cleanEmail = customer.email.trim().toLowerCase();
      const confirmedSubtotal = Number(result.subtotal ?? subtotal);
      const confirmedDiscount = Number(
        result.discount_amount ?? appliedPromo?.discount_amount ?? 0
      );

      setPendingCourierOrder({
        order_number: result.order_number,
        email: cleanEmail,
        subtotal: confirmedSubtotal,
        discount_amount: confirmedDiscount,
        promo_code: result.promo_code ?? appliedPromo?.code ?? null,
        delivery_fee: 0,
        total_amount: Number(
          result.total_amount ?? Math.max(0, confirmedSubtotal - confirmedDiscount)
        ),
        order_status: result.order_status ?? "awaiting_delivery_quote",
        latest_quote: null,
      });

      void fetch("/api/telegram/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "courier_quote",
          order_number: result.order_number,
          email: cleanEmail,
        }),
      }).catch(() => {});

      goTo("payment");
    } catch (error) {
      const errObj = error as {
        message?: string;
        details?: string;
        hint?: string;
        code?: string;
      };
      const readableMessage =
        error instanceof Error
          ? error.message
          : errObj?.message ||
            errObj?.details ||
            "Could not create courier order. Please try again.";

      console.error("Courier quote order creation error:", {
        message: errObj?.message,
        details: errObj?.details,
        hint: errObj?.hint,
        code: errObj?.code,
        raw: error,
      });

      setErrors([readableMessage]);
    } finally {
      setIsCreatingQuoteOrder(false);
    }
  };

  // LIVE LISTENER: DETECT ADMIN DELIVERY QUOTE UPDATE INSTANTLY
  useEffect(() => {
    if (
      deliveryMethod !== "courier" ||
      !pendingCourierOrder?.order_number ||
      !pendingCourierOrder?.email
    ) {
      return;
    }

    let active = true;

    const checkQuoteStatus = async () => {
      try {
        const { data, error } = await supabase.rpc("track_karki_order", {
          p_order_number: pendingCourierOrder.order_number,
          p_email: pendingCourierOrder.email,
        });

        if (!active || error || !data?.success) return;

        const order = data.order;
        const quote = data.latest_quote;

        setPendingCourierOrder((prev) => {
          if (!prev) return prev;
          const nextFee = Number(order?.delivery_fee ?? quote?.delivery_fee ?? 0);
          const nextStatus = order?.order_status ?? prev.order_status;
          const nextTotal = Number(
            order?.total_amount ??
              Math.max(0, prev.subtotal - prev.discount_amount) + nextFee
          );

          return {
            ...prev,
            order_status: nextStatus,
            delivery_fee: nextFee,
            total_amount: nextTotal,
            latest_quote: quote
              ? {
                  courier_name: quote.courier_name ?? null,
                  delivery_fee: Number(quote.delivery_fee ?? 0),
                  estimated_delivery: quote.estimated_delivery ?? null,
                  quote_status: quote.quote_status ?? "",
                }
              : prev.latest_quote,
          };
        });
      } catch {
        // Silent retry on next poll
      }
    };

    void checkQuoteStatus();

    const interval = setInterval(checkQuoteStatus, 2500);

    const channel = supabase
      .channel(`quote-watch-${pendingCourierOrder.order_number}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `order_number=eq.${pendingCourierOrder.order_number}`,
        },
        () => {
          void checkQuoteStatus();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "delivery_quotes",
        },
        () => {
          void checkQuoteStatus();
        }
      )
      .subscribe();

    return () => {
      active = false;
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [
    deliveryMethod,
    pendingCourierOrder?.order_number,
    pendingCourierOrder?.email,
  ]);

  // PAYMENT VALIDATION
  const continueToReview = () => {
    setErrors([]);

    if (deliveryMethod === "courier" && !quoteReady) {
      setErrors(["Please wait for your delivery quotation to be confirmed."]);
      return;
    }

    if (!paymentMethod) {
      setErrors(["Please select a payment method."]);
      return;
    }

    goTo("review");
  };

  // FINAL PLACE ORDER (UPDATES EXISTING COURIER ORDER OR CREATES PICKUP ORDER)
  const handlePlaceOrder = async () => {
    if (isSubmitting) return;

    setSubmitError("");

    if (items.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }

    setIsSubmitting(true);

    try {
      const dbPaymentMethod =
        paymentMethod === "transfer" ? "bank_transfer" : paymentMethod;

      // CASE A: Courier order was already created at Address step -> update its payment_method via RPC
      if (deliveryMethod === "courier" && pendingCourierOrder?.order_number) {
        const { data: updateData, error: updateError } = await supabase.rpc(
          "set_checkout_order_payment_method",
          {
            p_order_number: pendingCourierOrder.order_number,
            p_email: pendingCourierOrder.email,
            p_payment_method: dbPaymentMethod,
          }
        );

        if (updateError) throw updateError;

        const updateResult = updateData as {
          success?: boolean;
          message?: string;
        };

        if (!updateResult?.success) {
          throw new Error(
            updateResult?.message || "Could not confirm payment method."
          );
        }

        const courierFinalTotal =
          Math.max(
            0,
            pendingCourierOrder.subtotal - pendingCourierOrder.discount_amount
          ) + activeDeliveryFee;

        saveGuestOrderRef(
          pendingCourierOrder.order_number,
          pendingCourierOrder.email
        );
        setOrderResult({
          order_number: pendingCourierOrder.order_number,
          subtotal: pendingCourierOrder.subtotal,
          discount_amount: pendingCourierOrder.discount_amount,
          promo_code: pendingCourierOrder.promo_code,
          delivery_fee: activeDeliveryFee,
          total_amount: courierFinalTotal,
          order_status: "awaiting_payment",
        });

        clearCart();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // CASE B: Pickup order -> create fresh order via RPC
      const { data, error } = await supabase.rpc("create_checkout_order", {
        p_checkout: {
          fullName: toTitleCase(sanitizeFullName(customer.fullName)),
          email: sanitizeEmail(customer.email),
          phone: getNormalizedPhone(),
          deliveryMethod: "pickup",
          paymentMethod: dbPaymentMethod,
          address: selectedPickup.label,
          city: sanitizePlaceName(customer.city),
          state: sanitizePlaceName(customer.state),
          promoCode: appliedPromo?.code ?? null,
          items: items.map(({ product, quantity }) => ({
            sku: product.id,
            quantity,
          })),
        },
      });

      if (error) throw error;

      const result = data as {
        success?: boolean;
        order_number?: string;
        subtotal?: number;
        discount_amount?: number;
        promo_code?: string | null;
        total_amount?: number;
        order_status?: string;
      };

      if (!result?.success || !result.order_number) {
        throw new Error("We couldn't confirm your order. Please try again.");
      }

      const finalSubtotal = Number(result.subtotal ?? subtotal);
      const finalDiscount = Number(
        result.discount_amount ?? appliedPromo?.discount_amount ?? 0
      );
      const finalAmount = Number(
        result.total_amount ?? Math.max(0, finalSubtotal - finalDiscount)
      );

      saveGuestOrderRef(result.order_number, customer.email);
      setOrderResult({
        order_number: result.order_number,
        subtotal: finalSubtotal,
        discount_amount: finalDiscount,
        promo_code: result.promo_code ?? appliedPromo?.code ?? null,
        delivery_fee: 0,
        total_amount: finalAmount,
        order_status: result.order_status ?? "awaiting_payment",
      });

      clearCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      const errorInfo: Record<string, unknown> =
        typeof error === "object" && error !== null
          ? (error as Record<string, unknown>)
          : {};
      const message =
        typeof errorInfo.message === "string"
          ? errorInfo.message
          : error instanceof Error
          ? error.message
          : undefined;

      console.error("Order submission error:", {
        message,
        details: errorInfo.details,
        hint: errorInfo.hint,
        code: errorInfo.code,
      });

      setSubmitError(
        message ||
          "Something went wrong while placing your order. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStep = stage === "address" ? 1 : stage === "payment" ? 2 : 3;

  const glassCardClass =
    "rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-[0_20px_60px_rgba(0,0,0,0.45)]";

  const fieldClass =
    "mt-2 h-[50px] w-full rounded-2xl border border-white/10 bg-black/45 px-4 text-sm text-white placeholder:text-white/30 outline-none transition-all duration-200 focus:border-[#E4F11A] focus:bg-black/65 focus:ring-2 focus:ring-[#E4F11A]/15";

  const labelClass =
    "text-[11px] font-medium uppercase tracking-wider text-white/55";

  const displayedPromoCode =
    pendingCourierOrder?.promo_code ?? appliedPromo?.code ?? null;

  // ORDER SUMMARY CONTENT (rendered as JSX to avoid remounting promo input on keystroke)
  const summaryContent = (
    <>
      <div className="space-y-3.5">
        {items.map(({ product, quantity }) => (
          <div key={product.id} className="flex items-center gap-3.5">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
              <img
                src={product.images[0]}
                alt={product.name}
                className="h-full w-full object-cover"
              />
              <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E4F11A] px-1 text-[10px] font-bold text-black">
                {quantity}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {product.name}
              </p>
              <p className="mt-0.5 text-[11px] text-white/45">
                {formatNaira(product.price)} each
              </p>
            </div>

            <span className="shrink-0 text-xs font-semibold text-white">
              {formatNaira(product.price * quantity)}
            </span>
          </div>
        ))}
      </div>

      {/* PROMO CODE INPUT */}
      <div className="mt-5 border-t border-white/10 pt-4">
        {displayedPromoCode ? (
          <div className="flex items-center justify-between rounded-2xl border border-[#C5E879]/35 bg-[#C5E879]/10 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#C5E879]">
              <Tag size={14} />
              <span className="font-bold tracking-wide">
                {displayedPromoCode}
              </span>
              <span className="text-[11px] text-white/75">
                (-{formatNaira(activeDiscount)})
              </span>
            </div>

            {!pendingCourierOrder && (
              <button
                type="button"
                onClick={handleRemovePromo}
                aria-label="Remove promo code"
                className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <X size={13} />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Tag
                size={13}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(sanitizePromoCode(e.target.value));
                  if (promoFeedback) setPromoFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleApplyPromo();
                  }
                }}
                placeholder="Promo code"
                className="h-10 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-3 text-xs font-semibold uppercase text-white placeholder:font-normal placeholder:normal-case placeholder:text-white/35 outline-none transition focus:border-[#E4F11A]"
              />
            </div>

            <button
              type="button"
              disabled={promoLoading || !promoInput.trim()}
              onClick={() => void handleApplyPromo()}
              className="h-10 shrink-0 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-[#E4F11A] transition hover:bg-[#E4F11A] hover:text-black disabled:cursor-not-allowed disabled:opacity-45"
            >
              {promoLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                "Apply"
              )}
            </button>
          </div>
        )}

        {promoFeedback && (
          <p
            className={`mt-2 text-[11px] leading-4 ${
              promoFeedback.type === "success"
                ? "text-[#C5E879]"
                : "text-red-300"
            }`}
          >
            {promoFeedback.text}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
        <div className="flex justify-between text-xs">
          <span className="text-white/50">Subtotal</span>
          <span className="font-medium text-white">{formatNaira(subtotal)}</span>
        </div>

        {activeDiscount > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-[#C5E879]">
              Discount{displayedPromoCode ? ` (${displayedPromoCode})` : ""}
            </span>
            <span className="font-semibold text-[#C5E879]">
              -{formatNaira(activeDiscount)}
            </span>
          </div>
        )}

        <div className="flex justify-between text-xs">
          <span className="text-white/50">Delivery</span>
          <span
            className={`font-semibold ${
              deliveryMethod === "pickup" || quoteReady
                ? "text-[#C5E879]"
                : "text-white/70"
            }`}
          >
            {deliveryMethod === "pickup"
              ? "Free pickup"
              : quoteReady
              ? formatNaira(activeDeliveryFee)
              : "To be quoted"}
          </span>
        </div>

        <div className="flex items-baseline justify-between border-t border-white/10 pt-4">
          <span className="text-sm font-semibold text-white">Total</span>
          <span
            className="text-xl font-extrabold tracking-tight text-[#E4F11A]"
            style={{ fontFamily: "var(--font-inter-tight), sans-serif" }}
          >
            {formatNaira(total)}
          </span>
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-5 text-white/45">
        {deliveryMethod === "pickup"
          ? `Zero delivery fee for campus pickup at ${selectedPickup.label}.`
          : quoteReady
          ? `Courier quote confirmed${
              pendingCourierOrder?.latest_quote?.courier_name
                ? ` via ${pendingCourierOrder.latest_quote.courier_name}`
                : ""
            }.`
          : "Courier charges will be confirmed after reviewing your delivery address."}
      </p>
    </>
  );

  // ERROR BANNER
  const ErrorMessage = () => (
    <AnimatePresence>
      {errors.length > 0 && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-5 overflow-hidden rounded-2xl border border-red-400/35 bg-red-500/10 px-4 py-3.5 backdrop-blur-md"
        >
          {errors.map((error) => (
            <p key={error} className="text-xs leading-5 text-red-300">
              • {error}
            </p>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <main className="relative isolate min-h-screen overflow-x-clip text-white">
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-40 pt-24 sm:px-6 sm:pt-28 lg:px-8">
        {/* ORDER SUCCESS + TACTILE SLIDE-TO-PAY */}
        {orderResult ? (
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="mx-auto flex max-w-lg flex-col items-center pt-2"
          >
            <OrderPaymentPanel
              orderNumber={orderResult.order_number}
              email={customer.email.trim().toLowerCase()}
              totalAmount={orderResult.total_amount}
              initialMethod={paymentMethod}
            />

            <div className="mt-10 flex items-center justify-center gap-6 border-t border-white/10 pt-6 text-xs font-semibold">
              <Link
                href="/shop"
                className="text-white/60 transition hover:text-white"
              >
                Continue shopping
              </Link>
              <span className="text-white/20">•</span>
              <Link
                href="/account"
                className="text-[#E4F11A] transition hover:opacity-80"
              >
                Track in account →
              </Link>
            </div>
          </motion.section>
        ) : loadingProducts ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#E4F11A]" />
            <p className="mt-3 text-xs text-white/50">Preparing checkout...</p>
          </div>
        ) : items.length === 0 ? (
          <section
            className={`flex min-h-[340px] flex-col items-center justify-center px-6 text-center ${glassCardClass}`}
          >
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5">
              <Package size={28} strokeWidth={1.5} className="text-white/45" />
            </div>

            <h2
              className="text-xl font-bold tracking-tight text-white"
              style={{ fontFamily: "var(--font-inter-tight), sans-serif" }}
            >
              Nothing here yet.
            </h2>

            <p className="mt-2 max-w-xs text-xs leading-6 text-white/50">
              Your next favourite find is waiting to be discovered.
            </p>

            <motion.div
              className="mt-7"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
            >
              <Link
                href="/shop"
                className="inline-flex items-center justify-center rounded-full bg-[#E4F11A] px-8 py-3.5 text-xs font-bold tracking-wide text-black shadow-lg shadow-[#E4F11A]/25 transition hover:bg-[#EFF76A]"
              >
                Explore the collection
              </Link>
            </motion.div>
          </section>
        ) : (
          <>
            {/* COLLAPSIBLE MOBILE ORDER SUMMARY DRAWER AT THE VERY TOP */}
            <div className="mb-7 lg:hidden">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => setMobileSummaryOpen((prev) => !prev)}
                  aria-expanded={mobileSummaryOpen}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left transition active:bg-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E4F11A]/15 text-[#E4F11A]">
                      <ShoppingBag size={15} />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-white">
                        Order Summary ({formatNaira(total)})
                      </span>
                      <p className="text-[10px] text-white/45">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                        {activeDiscount > 0
                          ? ` · Saved ${formatNaira(activeDiscount)}`
                          : ""}{" "}
                        · Tap to {mobileSummaryOpen ? "hide" : "inspect / promo"}
                      </p>
                    </div>
                  </div>

                  <motion.span
                    animate={{ rotate: mobileSummaryOpen ? 180 : 0 }}
                    transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-white/70"
                  >
                    <ChevronDown size={16} />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {mobileSummaryOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-white/10"
                    >
                      <div className="p-4">{summaryContent}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* PAGE HEADER */}
            <header className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#C5E879]">
                  KARKI / CHECKOUT
                </p>

                <h1
                  className="font-extrabold tracking-tight text-white"
                  style={{
                    fontFamily: "var(--font-inter-tight), sans-serif",
                    fontSize: "clamp(1.85rem, 4.5vw, 2.6rem)",
                    lineHeight: 1.08,
                    letterSpacing: "-0.025em",
                  }}
                >
                  {stage === "address" && "Your details"}
                  {stage === "payment" && "Payment method"}
                  {stage === "review" && "Review your order"}
                </h1>

                <p className="mt-2 text-xs text-white/55 sm:text-sm">
                  {stage === "address" && "Where should we deliver your order?"}
                  {stage === "payment" && "Choose how you would like to pay."}
                  {stage === "review" &&
                    "Check your order details before proceeding."}
                </p>
              </div>

              {stage === "address" ? (
                <Link
                  href="/cart"
                  className="w-fit rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-white/70 transition hover:border-[#E4F11A]/50 hover:text-white"
                >
                  ← Back to bag
                </Link>
              ) : (
                <BackButton
                  onBack={() => {
                    if (stage === "payment") {
                      goTo("address");
                    } else {
                      goTo("payment");
                    }
                  }}
                  className="shrink-0"
                />
              )}
            </header>

            {/* STEPPER */}
            <CheckoutStepper currentStep={currentStep} onStepClick={goTo} />

            {/* MAIN GRID */}
            <div className="mx-auto grid w-full max-w-5xl items-start gap-7 lg:grid-cols-[1fr_340px] lg:gap-9">
              {/* LEFT: DIRECTIONAL SLIDE STAGE TRANSITIONS */}
              <div className="min-w-0">
                <AnimatePresence mode="wait" custom={direction}>
                  {/* ================================== */}
                  {/* STAGE 1: ADDRESS                   */}
                  {/* ================================== */}
                  {stage === "address" && (
                    <motion.section
                      key="stage-address"
                      custom={direction}
                      variants={stageSlideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{
                        type: "spring",
                        stiffness: 340,
                        damping: 30,
                      }}
                      className={`p-5 sm:p-8 ${glassCardClass}`}
                    >
                      <div className="mb-6 flex items-center gap-3.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E4F11A]/15 text-[#E4F11A]">
                          <User size={18} />
                        </div>

                        <div>
                          <h2
                            className="text-sm font-bold tracking-tight text-white"
                            style={{
                              fontFamily: "var(--font-inter-tight), sans-serif",
                            }}
                          >
                            Contact information
                          </h2>
                          <p className="mt-0.5 text-[11px] text-white/50">
                            Your details for order updates.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-5">
                        <label className="block">
                          <span className={labelClass}>Full name</span>
                          <input
                            className={fieldClass}
                            placeholder="Enter your full name"
                            autoComplete="name"
                            value={customer.fullName}
                            onBlur={() => sanitizeFieldOnBlur("fullName")}
                            onChange={(event) =>
                              updateCustomer("fullName", event.target.value)
                            }
                          />
                        </label>

                        <div className="grid gap-5 sm:grid-cols-2">
                          <label className="block">
                            <span className={labelClass}>Phone number</span>
                            <div className="mt-2 flex h-[50px] w-full overflow-hidden rounded-2xl border border-white/10 bg-black/45 transition-all duration-200 focus-within:border-[#E4F11A] focus-within:bg-black/65 focus-within:ring-2 focus-within:ring-[#E4F11A]/15">
                              <span
                                aria-hidden="true"
                                className="flex shrink-0 items-center border-r border-white/10 px-3.5 text-white/45"
                              >
                                <Phone size={14} />
                              </span>

                              <input
                                className="min-w-0 flex-1 bg-transparent px-3.5 text-sm text-white placeholder:text-white/30 outline-none"
                                type="tel"
                                autoComplete="tel"
                                placeholder="08012345678"
                                value={customer.phone}
                                onChange={(event) =>
                                  updateCustomer("phone", event.target.value)
                                }
                                onBlur={() => sanitizeFieldOnBlur("phone")}
                              />
                            </div>
                          </label>

                          <label className="block">
                            <span className={labelClass}>Email address</span>
                            <div className="mt-2 flex h-[50px] w-full overflow-hidden rounded-2xl border border-white/10 bg-black/45 transition-all duration-200 focus-within:border-[#E4F11A] focus-within:bg-black/65 focus-within:ring-2 focus-within:ring-[#E4F11A]/15">
                              <span
                                aria-hidden="true"
                                className="flex shrink-0 items-center border-r border-white/10 px-3.5 text-white/45"
                              >
                                <Mail size={14} />
                              </span>

                              <input
                                className="min-w-0 flex-1 bg-transparent px-3.5 text-sm text-white placeholder:text-white/30 outline-none"
                                placeholder="you@example.com"
                                type="email"
                                autoComplete="email"
                                value={customer.email}
                                onBlur={() => sanitizeFieldOnBlur("email")}
                                onChange={(event) =>
                                  updateCustomer("email", event.target.value)
                                }
                              />
                            </div>
                          </label>
                        </div>
                      </div>

                      <div className="my-9 border-t border-white/10" />

                      {/* DELIVERY METHOD */}
                      <div className="mb-5 flex items-center gap-3.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E4F11A]/15 text-[#E4F11A]">
                          <MapPin size={18} />
                        </div>

                        <div>
                          <h2
                            className="text-sm font-bold tracking-tight text-white"
                            style={{
                              fontFamily: "var(--font-inter-tight), sans-serif",
                            }}
                          >
                            Delivery method
                          </h2>
                          <p className="mt-0.5 text-[11px] text-white/50">
                            Choose how you want to receive your order.
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        {/* PICKUP CARD */}
                        <motion.button
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 26,
                          }}
                          onClick={() => {
                            setDeliveryMethod("pickup");
                            setErrors([]);
                          }}
                          aria-pressed={deliveryMethod === "pickup"}
                          className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-4 text-left transition-colors hover:border-white/25"
                        >
                          {deliveryMethod === "pickup" && (
                            <motion.div
                              layoutId="deliveryActivePill"
                              transition={{
                                type: "spring",
                                stiffness: 380,
                                damping: 30,
                              }}
                              className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E4F11A] bg-[#E4F11A]/[0.08]"
                            />
                          )}

                          <div className="relative z-10 flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                deliveryMethod === "pickup"
                                  ? "bg-[#E4F11A] text-black"
                                  : "bg-white/5 text-white/55"
                              }`}
                            >
                              <Store size={18} />
                            </span>

                            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                              <h3 className="text-base font-bold text-white">
                                Pickup
                              </h3>
                              <span className="rounded-full bg-[#E4F11A] px-2.5 py-0.5 text-[10px] font-extrabold text-black">
                                FREE
                              </span>
                            </div>
                          </div>
                        </motion.button>

                        {/* COURIER CARD */}
                        <motion.button
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 26,
                          }}
                          onClick={() => {
                            setDeliveryMethod("courier");
                            setErrors([]);
                          }}
                          aria-pressed={deliveryMethod === "courier"}
                          className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-4 text-left transition-colors hover:border-white/25"
                        >
                          {deliveryMethod === "courier" && (
                            <motion.div
                              layoutId="deliveryActivePill"
                              transition={{
                                type: "spring",
                                stiffness: 380,
                                damping: 30,
                              }}
                              className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E4F11A] bg-[#E4F11A]/[0.08]"
                            />
                          )}

                          <div className="relative z-10 flex items-start gap-3">
                            <span
                              aria-hidden="true"
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                deliveryMethod === "courier"
                                  ? "bg-[#E4F11A] text-black"
                                  : "bg-white/5 text-white/55"
                              }`}
                            >
                              <Truck size={18} />
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-bold text-white">
                                  Courier delivery
                                </h3>
                                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#E4F11A]">
                                  QUOTED
                                </span>
                              </div>
                              <p className="mt-1.5 text-[11px] leading-4 text-white/55">
                                Doorstep dispatch · Fee quoted after review.
                              </p>
                            </div>
                          </div>
                        </motion.button>
                      </div>

                      {/* EXPANDING PICKUP LOCATION OPTIONS */}
                      <AnimatePresence initial={false}>
                        {deliveryMethod === "pickup" && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.28,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="overflow-hidden"
                          >
                            <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                              <p className="text-xs leading-5 text-white/60">
                                Pickup is free at any of the three campus points
                                below. Select where you would like to collect
                                your order.
                              </p>

                              <div className="grid gap-2.5 sm:grid-cols-3">
                                {PICKUP_LOCATIONS.map((loc) => {
                                  const active = pickupLocation === loc.id;
                                  return (
                                    <button
                                      key={loc.id}
                                      type="button"
                                      onClick={() => setPickupLocation(loc.id)}
                                      aria-pressed={active}
                                      className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left text-xs font-bold transition-all ${
                                        active
                                          ? "border-[#E4F11A] bg-[#E4F11A]/[0.1] text-white"
                                          : "border-white/10 bg-black/35 text-white/75 hover:border-white/25"
                                      }`}
                                    >
                                      <span>{loc.label}</span>
                                      {active && (
                                        <Check
                                          size={14}
                                          className="shrink-0 text-[#E4F11A]"
                                          strokeWidth={2.75}
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* EXPANDING COURIER ADDRESS FIELDS */}
                      <AnimatePresence initial={false}>
                        {deliveryMethod === "courier" && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.28,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="overflow-hidden"
                          >
                            <div className="mt-7 space-y-5 border-t border-white/10 pt-6">
                              <div>
                                <h3
                                  className="text-sm font-bold text-white"
                                  style={{
                                    fontFamily:
                                      "var(--font-inter-tight), sans-serif",
                                  }}
                                >
                                  Delivery address
                                </h3>
                                <p className="mt-0.5 text-[11px] text-white/50">
                                  Enter the destination for your order.
                                </p>
                              </div>

                              <label className="block">
                                <span className={labelClass}>
                                  Street address
                                </span>
                                <input
                                  className={fieldClass}
                                  placeholder="House number, street, area"
                                  autoComplete="street-address"
                                  value={customer.address}
                                  onBlur={() => sanitizeFieldOnBlur("address")}
                                  onChange={(event) =>
                                    updateCustomer(
                                      "address",
                                      event.target.value
                                    )
                                  }
                                />
                              </label>

                              <div className="grid gap-5 sm:grid-cols-2">
                                <label className="block">
                                  <span className={labelClass}>City</span>
                                  <input
                                    className={fieldClass}
                                    placeholder="Your city"
                                    autoComplete="address-level2"
                                    value={customer.city}
                                    onBlur={() => sanitizeFieldOnBlur("city")}
                                    onChange={(event) =>
                                      updateCustomer("city", event.target.value)
                                    }
                                  />
                                </label>

                                <label className="block">
                                  <span className={labelClass}>State</span>
                                  <input
                                    className={fieldClass}
                                    placeholder="Your state"
                                    autoComplete="address-level1"
                                    value={customer.state}
                                    onBlur={() => sanitizeFieldOnBlur("state")}
                                    onChange={(event) =>
                                      updateCustomer(
                                        "state",
                                        event.target.value
                                      )
                                    }
                                  />
                                </label>
                              </div>

                              <div>
                                <span className={labelClass}>Country</span>
                                <div className="mt-2 flex h-[50px] items-center rounded-2xl border border-white/10 bg-black/35 px-4 text-sm text-white/75">
                                  Nigeria
                                </div>
                              </div>

                              <div className="rounded-2xl border border-[#E4F11A]/25 bg-[#E4F11A]/[0.06] p-4">
                                <div className="flex items-center gap-2 text-[#E4F11A]">
                                  <Truck size={15} />
                                  <p className="text-xs font-bold">
                                    Delivery quotation required
                                  </p>
                                </div>

                                <p className="mt-1.5 text-[11px] leading-5 text-white/60">
                                  Clicking continue sends your address to KARKI
                                  so your courier fee can be confirmed before
                                  you choose how to pay.
                                </p>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <ErrorMessage />

                      <motion.button
                        type="button"
                        disabled={isCreatingQuoteOrder}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 20,
                        }}
                        onClick={handleContinueFromAddress}
                        className="mt-8 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#E4F11A] px-8 text-sm font-bold tracking-wide text-black shadow-lg shadow-[#E4F11A]/25 transition-colors hover:bg-[#EFF76A] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto sm:min-w-[220px]"
                      >
                        {isCreatingQuoteOrder ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            <span>Requesting quote...</span>
                          </>
                        ) : (
                          <>
                            <span>Continue to payment</span>
                            <ArrowRight size={16} />
                          </>
                        )}
                      </motion.button>
                    </motion.section>
                  )}

                  {/* ================================== */}
                  {/* STAGE 2: PAYMENT                   */}
                  {/* ================================== */}
                  {stage === "payment" && (
                    <motion.section
                      key="stage-payment"
                      custom={direction}
                      variants={stageSlideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{
                        type: "spring",
                        stiffness: 340,
                        damping: 30,
                      }}
                      className={`p-5 sm:p-8 ${glassCardClass}`}
                    >
                      <div className="mb-6">
                        <h2
                          className="text-base font-bold tracking-tight text-white"
                          style={{
                            fontFamily: "var(--font-inter-tight), sans-serif",
                          }}
                        >
                          Choose payment method
                        </h2>
                        <p className="mt-1 text-xs text-white/50">
                          Select your preferred way to pay for your order.
                        </p>
                      </div>

                      <AnimatePresence mode="wait">
                        {/* WAITING FOR ADMIN DELIVERY QUOTE */}
                        {deliveryMethod === "courier" && !quoteReady ? (
                          <motion.div
                            key="awaiting-quote-box"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12, scale: 0.98 }}
                            transition={{
                              duration: 0.3,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="rounded-2xl border border-[#E4F11A]/25 bg-[#E4F11A]/[0.06] p-5"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 text-[#E4F11A]">
                                <Truck size={20} />
                                <h3 className="text-sm font-bold">
                                  Awaiting delivery quotation
                                </h3>
                              </div>

                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E4F11A]/15 px-2.5 py-1 text-[10px] font-bold text-[#E4F11A]">
                                <Loader2 size={11} className="animate-spin" />
                                Live
                              </span>
                            </div>

                            {pendingCourierOrder?.order_number && (
                              <p className="mt-3 text-[11px] font-semibold text-white/80">
                                Reference:{" "}
                                <span className="text-[#E4F11A]">
                                  {pendingCourierOrder.order_number}
                                </span>
                              </p>
                            )}

                            <p className="mt-2.5 text-xs leading-6 text-white/65">
                              Your delivery fee must be confirmed before payment
                              can proceed. We are calculating your courier cost
                              using your delivery address.
                            </p>

                            <p className="mt-4 text-[11px] font-bold text-[#E4F11A]">
                              Payment options unlock automatically once quoted.
                            </p>
                          </motion.div>
                        ) : (
                          /* PAYMENT OPTIONS */
                          <motion.div
                            key="unlocked-payment-options"
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{
                              duration: 0.4,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          >
                            {deliveryMethod === "courier" && quoteReady && (
                              <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#C5E879]/35 bg-[#C5E879]/10 px-4 py-3 text-xs">
                                <span className="font-semibold text-[#C5E879]">
                                  Delivery quote confirmed
                                  {pendingCourierOrder?.latest_quote
                                    ?.courier_name
                                    ? ` (${pendingCourierOrder.latest_quote.courier_name})`
                                    : ""}
                                </span>
                                <span className="font-bold text-white">
                                  +{formatNaira(activeDeliveryFee)}
                                </span>
                              </div>
                            )}

                            <div className="space-y-3.5">
                              {/* PAYSTACK */}
                              <motion.button
                                type="button"
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.985 }}
                                transition={{
                                  type: "spring",
                                  stiffness: 420,
                                  damping: 26,
                                }}
                                onClick={() => {
                                  setPaymentMethod("paystack");
                                  setErrors([]);
                                }}
                                aria-pressed={paymentMethod === "paystack"}
                                className="relative flex min-h-[82px] w-full items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-4 text-left transition-colors hover:border-white/25 sm:p-5"
                              >
                                {paymentMethod === "paystack" && (
                                  <motion.div
                                    layoutId="paymentActivePill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 380,
                                      damping: 30,
                                    }}
                                    className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E4F11A] bg-[#E4F11A]/[0.08]"
                                  />
                                )}

                                <div
                                  className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                    paymentMethod === "paystack"
                                      ? "bg-[#E4F11A] text-black"
                                      : "bg-white/5 text-white/70"
                                  }`}
                                >
                                  <CreditCard size={20} />
                                </div>

                                <div className="relative z-10 min-w-0 flex-1">
                                  <h3 className="text-sm font-bold text-white">
                                    Card payment
                                  </h3>
                                  <p className="mt-0.5 text-xs text-white/50">
                                    Pay securely with your debit or credit card
                                    via OPay Business.
                                  </p>
                                </div>

                                <div className="relative z-10">
                                  {paymentMethod === "paystack" ? (
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E4F11A] text-black">
                                      <Check size={14} strokeWidth={2.75} />
                                    </span>
                                  ) : (
                                    <ArrowRight
                                      size={17}
                                      className="text-white/35"
                                    />
                                  )}
                                </div>
                              </motion.button>

                              {/* BANK TRANSFER */}
                              <motion.button
                                type="button"
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.985 }}
                                transition={{
                                  type: "spring",
                                  stiffness: 420,
                                  damping: 26,
                                }}
                                onClick={() => {
                                  setPaymentMethod("transfer");
                                  setErrors([]);
                                }}
                                aria-pressed={paymentMethod === "transfer"}
                                className="relative flex min-h-[82px] w-full items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-4 text-left transition-colors hover:border-white/25 sm:p-5"
                              >
                                {paymentMethod === "transfer" && (
                                  <motion.div
                                    layoutId="paymentActivePill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 380,
                                      damping: 30,
                                    }}
                                    className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E4F11A] bg-[#E4F11A]/[0.08]"
                                  />
                                )}

                                <div
                                  className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                    paymentMethod === "transfer"
                                      ? "bg-[#E4F11A] text-black"
                                      : "bg-white/5 text-white/70"
                                  }`}
                                >
                                  <Banknote size={20} />
                                </div>

                                <div className="relative z-10 min-w-0 flex-1">
                                  <h3 className="text-sm font-bold text-white">
                                    Bank transfer
                                  </h3>
                                  <p className="mt-0.5 text-xs text-white/50">
                                    Transfer directly to our business account.
                                  </p>
                                </div>

                                <div className="relative z-10">
                                  {paymentMethod === "transfer" ? (
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E4F11A] text-black">
                                      <Check size={14} strokeWidth={2.75} />
                                    </span>
                                  ) : (
                                    <ArrowRight
                                      size={17}
                                      className="text-white/35"
                                    />
                                  )}
                                </div>
                              </motion.button>
                            </div>

                            <ErrorMessage />

                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.97 }}
                              transition={{
                                type: "spring",
                                stiffness: 400,
                                damping: 20,
                              }}
                              onClick={continueToReview}
                              className="mt-8 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#E4F11A] px-8 text-sm font-bold tracking-wide text-black shadow-lg shadow-[#E4F11A]/25 transition-colors hover:bg-[#EFF76A]"
                            >
                              <span>Continue to review</span>
                              <ArrowRight size={16} />
                            </motion.button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.section>
                  )}

                  {/* ================================== */}
                  {/* STAGE 3: REVIEW                    */}
                  {/* ================================== */}
                  {stage === "review" && (
                    <motion.div
                      key="stage-review"
                      custom={direction}
                      variants={stageSlideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{
                        type: "spring",
                        stiffness: 340,
                        damping: 30,
                      }}
                      className="space-y-4"
                    >
                      {/* CUSTOMER DETAILS CARD */}
                      <motion.section
                        whileHover={{ y: -2 }}
                        className={`p-5 sm:p-6 ${glassCardClass}`}
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h2
                              className="text-sm font-bold tracking-tight text-white"
                              style={{
                                fontFamily:
                                  "var(--font-inter-tight), sans-serif",
                              }}
                            >
                              Contact information
                            </h2>
                            <p className="mt-0.5 text-[11px] text-white/50">
                              Your order contact details.
                            </p>
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => goTo("address")}
                            className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[11px] font-semibold text-[#E4F11A] transition hover:border-[#E4F11A]"
                          >
                            Edit
                          </motion.button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/45">
                              Full name
                            </p>
                            <p className="mt-1 text-xs font-semibold text-white">
                              {customer.fullName}
                            </p>
                          </div>

                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/45">
                              Phone number
                            </p>
                            <p className="mt-1 text-xs font-semibold text-white">
                              {customer.phone}
                            </p>
                          </div>

                          <div className="sm:col-span-2">
                            <p className="text-[10px] uppercase tracking-wider text-white/45">
                              Email address
                            </p>
                            <p className="mt-1 break-all text-xs font-semibold text-white">
                              {customer.email}
                            </p>
                          </div>
                        </div>
                      </motion.section>

                      {/* DELIVERY DETAILS CARD */}
                      <motion.section
                        whileHover={{ y: -2 }}
                        className={`p-5 sm:p-6 ${glassCardClass}`}
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h2
                              className="text-sm font-bold tracking-tight text-white"
                              style={{
                                fontFamily:
                                  "var(--font-inter-tight), sans-serif",
                              }}
                            >
                              {deliveryMethod === "pickup"
                                ? "Pickup details"
                                : "Delivery address"}
                            </h2>
                            <p className="mt-0.5 text-[11px] text-white/50">
                              Your selected delivery method.
                            </p>
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => goTo("address")}
                            className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[11px] font-semibold text-[#E4F11A] transition hover:border-[#E4F11A]"
                          >
                            Edit
                          </motion.button>
                        </div>

                        {deliveryMethod === "pickup" ? (
                          <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                            <div className="flex items-center gap-2 text-[#E4F11A]">
                              <Store size={15} />
                              <p className="text-xs font-bold">Free pickup</p>
                            </div>

                            <p className="mt-2.5 text-xs leading-5 text-white/80">
                              {selectedPickup.label}
                            </p>

                            <p className="mt-1.5 text-[11px] leading-5 text-white/50">
                              Pickup contact number and exact collection
                              instructions will be provided after order
                              confirmation.
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold text-white">
                              {customer.address}
                            </p>
                            <p className="mt-1.5 text-xs text-white/55">
                              {customer.city}, {customer.state}, Nigeria
                            </p>
                            <p className="mt-2 text-xs font-semibold text-[#C5E879]">
                              Courier fee: {formatNaira(activeDeliveryFee)}
                            </p>
                          </div>
                        )}
                      </motion.section>

                      {/* PAYMENT DETAILS CARD */}
                      <motion.section
                        whileHover={{ y: -2 }}
                        className={`p-5 sm:p-6 ${glassCardClass}`}
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h2
                              className="text-sm font-bold tracking-tight text-white"
                              style={{
                                fontFamily:
                                  "var(--font-inter-tight), sans-serif",
                              }}
                            >
                              Payment method
                            </h2>
                            <p className="mt-0.5 text-[11px] text-white/50">
                              Your selected payment option.
                            </p>
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => goTo("payment")}
                            className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[11px] font-semibold text-[#E4F11A] transition hover:border-[#E4F11A]"
                          >
                            Edit
                          </motion.button>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E4F11A]/15 text-[#E4F11A]">
                            {paymentMethod === "paystack" ? (
                              <CreditCard size={18} />
                            ) : (
                              <Banknote size={18} />
                            )}
                          </div>

                          <div>
                            <p className="text-xs font-bold text-white">
                              {paymentMethod === "paystack"
                                ? "Card payment"
                                : "Bank transfer"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-white/55">
                              {paymentMethod === "paystack"
                                ? "OPay Business"
                                : "Direct bank transfer"}
                            </p>
                          </div>
                        </div>
                      </motion.section>

                      {/* SECURITY NOTICE */}
                      <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md">
                        <ShieldCheck
                          size={17}
                          className="mt-0.5 shrink-0 text-[#E4F11A]"
                        />
                        <p className="text-[11px] leading-5 text-white/60">
                          Your order will be confirmed securely with your
                          selected payment method.
                        </p>
                      </div>

                      {submitError && (
                        <div
                          role="alert"
                          className="rounded-2xl border border-red-400/35 bg-red-500/10 p-3.5 text-xs text-red-300"
                        >
                          {submitError}
                        </div>
                      )}

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 20,
                        }}
                        onClick={handlePlaceOrder}
                        disabled={isSubmitting}
                        className="mt-2 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#E4F11A] px-8 text-sm font-bold tracking-wide text-black shadow-lg shadow-[#E4F11A]/30 transition-colors hover:bg-[#EFF76A] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            <span>Confirming your order...</span>
                          </>
                        ) : (
                          <>
                            <span>Place order</span>
                            <ArrowRight size={16} />
                          </>
                        )}
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* RIGHT: DESKTOP STICKY GLASS SUMMARY */}
              <aside
                className={`hidden p-6 lg:sticky lg:top-28 lg:block ${glassCardClass}`}
              >
                <div className="mb-5 flex items-center justify-between">
                  <h2
                    className="text-sm font-bold tracking-tight text-white"
                    style={{
                      fontFamily: "var(--font-inter-tight), sans-serif",
                    }}
                  >
                    Order summary
                  </h2>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white/75">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                </div>

                {summaryContent}
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}