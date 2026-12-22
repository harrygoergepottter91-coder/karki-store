"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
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
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
} from "lucide-react";
import { useStore } from "@/app/providers";
import { getProducts } from "@/lib/products";
import { formatNaira } from "@/data/products";
import type { Product } from "@/data/products";
import { motion } from "framer-motion";

type CheckoutStage = "bag" | "address" | "payment" | "review";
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

type OrderResult = {
  order_number: string;
  email: string;
  delivery_method: DeliveryMethod;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  order_status: string;
  payment_status: string;
  latest_quote: {
    courier_name: string | null;
    delivery_fee: number;
    estimated_delivery: string | null;
    quote_status: string;
  } | null;
};

type TrackedOrderResponse = {
  success?: boolean;
  message?: string;
  order?: any;
  latest_quote?: any;
};

export default function CartPage() {
  const router = useRouter();
  const {
    cart,
    cartCount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [stage, setStage] = useState<CheckoutStage>("bag");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("pickup");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);
  const [isRefreshingOrder, setIsRefreshingOrder] = useState(false);
  const [showPaymentOptions, setShowPaymentOptions] = useState(false);
  const [selectedOrderPayment, setSelectedOrderPayment] = useState<PaymentMethod | "">("");

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const data = await getProducts();
        if (active) setAllProducts(data);
      } catch (error) {
        if (active) {
          setProductsError(
            error instanceof Error ? error.message : "Unable to load products."
          );
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, []);

  // ========== Cart Logic ==========
  const findProductForCartId = (productId: string) =>
    allProducts.find((item) => {
      const candidate = item as Product & { slug?: string; sku?: string };
      return (
        candidate.id === productId ||
        candidate.slug === productId ||
        candidate.sku === productId
      );
    });

  const items = cart.reduce<Array<{ product: Product; quantity: number }>>(
    (result, cartItem) => {
      const product = findProductForCartId(cartItem.productId);
      if (product) {
        const existing = result.find((line) => line.product.id === product.id);
        if (existing) {
          existing.quantity += cartItem.quantity;
        } else {
          result.push({ product, quantity: cartItem.quantity });
        }
      }
      return result;
    },
    []
  );

  const getCartIdsForProduct = (product: Product) =>
    cart
      .filter(
        (cartItem) =>
          findProductForCartId(cartItem.productId)?.id === product.id
      )
      .map((cartItem) => cartItem.productId);

  const decrementProductQuantity = (product: Product) => {
    const matchingItems = cart.filter(
      (cartItem) =>
        findProductForCartId(cartItem.productId)?.id === product.id
    );
    const totalQuantity = matchingItems.reduce(
      (total, cartItem) => total + cartItem.quantity,
      0
    );

    if (totalQuantity <= 1) return;

    const itemToReduce =
      matchingItems.find((cartItem) => cartItem.quantity > 1) ??
      matchingItems[0];
    if (itemToReduce.quantity > 1) {
      updateQuantity(itemToReduce.productId, itemToReduce.quantity - 1);
    } else {
      removeFromCart(itemToReduce.productId);
    }
  };

  useEffect(() => {
    if (loadingProducts || allProducts.length === 0) return;

    const validIds = new Set(
      allProducts.flatMap((p) =>
        [
          p.id,
          (p as Product & { slug?: string }).slug,
          (p as Product & { sku?: string }).sku,
        ].filter((id): id is string => typeof id === "string" && id.length > 0)
      )
    );

    cart.forEach((entry) => {
      if (!validIds.has(entry.productId)) {
        removeFromCart(entry.productId);
      }
    });
  }, [loadingProducts, allProducts, cart, removeFromCart]);

  const subtotal = items.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const total = subtotal;

  const goTo = (nextStage: CheckoutStage) => {
    setErrors([]);
    setStage(nextStage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateCustomer = (field: keyof CustomerDetails, value: string) => {
    setCustomer((prev) => ({ ...prev, [field]: value }));
  };

  // ========== Validation & Order Logic (kept the same) ==========
  const validateAddress = () => {
    const newErrors: string[] = [];
    if (!customer.fullName.trim()) newErrors.push("Please enter your full name.");
    if (!customer.phone.trim()) newErrors.push("Please enter your phone number.");
    if (!customer.email.trim()) newErrors.push("Please enter your email address.");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))
      newErrors.push("Please enter a valid email address.");

    if (deliveryMethod === "courier") {
      if (!customer.address.trim()) newErrors.push("Please enter your street address.");
      if (!customer.city.trim()) newErrors.push("Please enter your city.");
      if (!customer.state.trim()) newErrors.push("Please enter your state.");
    }

    setErrors(newErrors);
    if (newErrors.length === 0) goTo("payment");
  };

  const continueToReview = () => {
    setErrors([]);
    if (deliveryMethod === "courier") {
      goTo("review");
      return;
    }
    if (!paymentMethod) {
      setErrors(["Please select a payment method."]);
      return;
    }
    goTo("review");
  };

  const handlePlaceOrder = async () => {
    if (isSubmitting || items.length === 0) return;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const phoneDigits = customer.phone.replace(/\D/g, "");
      const normalizedPhone = phoneDigits.startsWith("234")
        ? `+${phoneDigits}`
        : `+234${phoneDigits.startsWith("0") ? phoneDigits.slice(1) : phoneDigits}`;

      const { data, error } = await supabase.rpc("create_checkout_order", {
        p_checkout: {
          fullName: customer.fullName.trim(),
          email: customer.email.trim(),
          phone: normalizedPhone,
          deliveryMethod,
          paymentMethod:
            deliveryMethod === "pickup"
              ? paymentMethod === "transfer"
                ? "bank_transfer"
                : paymentMethod
              : null,
          address: customer.address.trim(),
          city: customer.city.trim(),
          state: customer.state.trim(),
          items: items.map(({ product, quantity }) => ({
            sku: product.id,
            quantity,
          })),
        },
      });

      if (error) throw error;

      const result = data as any;
      if (!result?.success || !result.order_number) {
        throw new Error("We couldn't confirm your order. Please try again.");
      }

      setOrderResult({
        order_number: result.order_number,
        email: customer.email.trim().toLowerCase(),
        delivery_method: deliveryMethod,
        subtotal: Number(result.subtotal ?? subtotal),
        delivery_fee: 0,
        total_amount: Number(result.subtotal ?? subtotal),
        order_status: result.order_status ?? "awaiting_payment",
        payment_status: "pending",
        latest_quote: null,
      });

      clearCart();
      setStage("bag");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error: any) {
      setSubmitError(error?.message || "Order submission failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ========== Order Polling (kept) ==========
  useEffect(() => {
    if (!orderResult?.order_number || !orderResult.email) return;

    let active = true;

    const refreshOrder = async () => {
      try {
        setIsRefreshingOrder(true);
        const { data, error } = await supabase.rpc("track_karki_order", {
          p_order_number: orderResult.order_number,
          p_email: orderResult.email,
        });

        if (!active || error || !data?.success) return;

        const order = data.order;
        const quote = data.latest_quote;

        setOrderResult((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            order_status: order.order_status,
            payment_status: order.payment_status,
            delivery_method: order.delivery_method,
            subtotal: Number(order.subtotal),
            delivery_fee: Number(order.delivery_fee),
            total_amount: Number(order.total_amount),
            latest_quote: quote
              ? {
                  courier_name: quote.courier_name,
                  delivery_fee: Number(quote.delivery_fee),
                  estimated_delivery: quote.estimated_delivery,
                  quote_status: quote.quote_status,
                }
              : null,
          };
        });
      } finally {
        if (active) setIsRefreshingOrder(false);
      }
    };

    void refreshOrder();
    const interval = setInterval(refreshOrder, 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [orderResult?.order_number, orderResult?.email]);

  // ========== RENDER ==========
  return (
    <main className="relative isolate min-h-screen overflow-hidden text-white">
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-32 pt-10 sm:px-6 lg:px-8">
        {/* ========== ORDER SUCCESS ========== */}
        {orderResult ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-black/40 p-8 backdrop-blur-xl">
            {/* Keep your existing success UI here - you can restyle later */}
            <div className="text-center">
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#C5E879]/15">
                <Check className="h-8 w-8 text-[#C5E879]" />
              </div>
              <h2 className="text-2xl font-semibold">Order received!</h2>
              <p className="mt-2 text-sm text-white/60">
                Order number: <span className="font-medium text-white">{orderResult.order_number}</span>
              </p>
              <button
                onClick={() => setOrderResult(null)}
                className="mt-8 rounded-full bg-[#C5E879] px-8 py-3 text-sm font-semibold text-black"
              >
                Continue shopping
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ========== HEADER ========== */}
            <div className="mb-10">
              <p className="text-xs font-medium uppercase tracking-widest text-[#C5E879]">
                Karki / Your Bag
              </p>
              <div className="mt-2 flex items-end justify-between">
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  Shopping bag
                  <span className="ml-2 text-lg font-normal text-white/40">
                    ({cartCount})
                  </span>
                </h1>
                <Link
                  href="/shop"
                  className="text-sm text-white/50 transition hover:text-white"
                >
                  Continue shopping →
                </Link>
              </div>
            </div>

            {loadingProducts ? (
              <div className="flex flex-col items-center justify-center py-32 text-center">
                <p className="text-white/50">Loading your bag...</p>
              </div>
            ) : productsError ? (
              <div
                role="alert"
                className="rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-24 text-center backdrop-blur-md"
              >
                <h2 className="text-xl font-medium text-white">
                  We couldn&apos;t load your bag
                </h2>
                <p className="mt-3 text-sm text-white/50">{productsError}</p>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-24 text-center backdrop-blur-md">
                <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-white/5">
                  <ShoppingBag className="h-9 w-9 text-white/40" />
                </div>
                <h2 className="text-xl font-medium">Your bag is empty</h2>
                <p className="mt-3 max-w-sm text-sm text-white/50">
                  Your next favourite find is waiting to be discovered.
                </p>
                <motion.div
                  className="mt-8"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Link
                    href="/shop"
                    className="inline-flex items-center justify-center rounded-full bg-[#F5E642] px-8 py-3.5 text-sm font-bold tracking-wide text-[#000000] shadow-lg shadow-[#F5E642]/30 transition-all hover:bg-[#FFF176]"
                  >
                    Explore the collection
                  </Link>
                </motion.div>
              </div>
            ) : (
              <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
                {/* LEFT - ITEMS */}
                <div className="space-y-4">
                  {items.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm"
                    >
                      <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-white/5">
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <h3 className="font-medium">{product.name}</h3>
                          <p className="mt-1 text-sm text-white/50">
                            {formatNaira(product.price)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 rounded-full bg-white/5 px-3 py-1.5">
                            <button
                              onClick={() => decrementProductQuantity(product)}
                              className="text-white/60 hover:text-white"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-6 text-center text-sm">{quantity}</span>
                            <button
                              onClick={() => addToCart(product.id, 1)}
                              className="text-white/60 hover:text-white"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <button
                            onClick={() =>
                              getCartIdsForProduct(product).forEach(removeFromCart)
                            }
                            className="text-white/40 hover:text-red-400"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* RIGHT - SUMMARY */}
                <div className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm lg:sticky lg:top-28">
                  <h2 className="text-sm font-medium text-white/60">Order summary</h2>

                  <div className="mt-6 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-white/50">Subtotal</span>
                      <span>{formatNaira(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/50">Delivery</span>
                      <span>Calculated later</span>
                    </div>
                    <div className="flex justify-between border-t border-white/10 pt-4 text-base font-medium">
                      <span>Total</span>
                      <span className="text-[#C5E879]">{formatNaira(total)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => router.push("/checkout")}
                    className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-[#E4F11A] py-4 text-sm font-semibold text-black transition hover:bg-[#EFF76A]"
                  >
                    Continue to checkout
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* You can continue adding the Address / Payment / Review stages below using the same visual language */}
          </>
        )}
      </div>
    </main>
  );
}