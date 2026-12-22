"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package,
  Truck,
  Store,
  CreditCard,
  CheckCircle2,
  Clock,
  ChevronDown,
  Search,
  Loader2,
  AlertCircle,
  ShoppingBag,
  RefreshCw,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import BackButton from "@/components/layout/BackButton";
import OrderPaymentPanel from "@/components/checkout/OrderPaymentPanel";
import { createClient } from "@/lib/supabase/client";
import { formatNaira } from "@/data/products";

type OrderRecord = {
  id?: string;
  order_number: string;
  customer_name?: string;
  customer_email: string;
  delivery_method: string;
  delivery_address?: string | null;
  delivery_city?: string | null;
  delivery_state?: string | null;
  payment_method?: string | null;
  order_status: string;
  payment_status: string;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  created_at?: string;
  latest_quote?: {
    courier_name: string | null;
    delivery_fee: number;
    estimated_delivery: string | null;
    quote_status: string;
  } | null;
};

function isOrderPaid(order: OrderRecord) {
  const pStatus = (order.payment_status || "").toLowerCase();
  const oStatus = (order.order_status || "").toLowerCase();
  return (
    pStatus === "paid" ||
    pStatus === "confirmed" ||
    oStatus === "paid" ||
    oStatus === "confirmed" ||
    oStatus === "completed" ||
    oStatus === "delivered"
  );
}

function isAwaitingQuote(order: OrderRecord) {
  return (
    order.delivery_method === "courier" &&
    order.order_status === "awaiting_delivery_quote" &&
    Number(order.delivery_fee ?? 0) <= 0
  );
}

function isOrderPayable(order: OrderRecord) {
  if (isOrderPaid(order)) return false;
  if (order.order_status === "cancelled") return false;
  if (isAwaitingQuote(order)) return false;
  return true;
}

const formatDate = (date?: string) => {
  if (!date) return "Recent";
  return new Date(date).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const readableStatus = (status: string) =>
  (status || "processing")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function AccountOrdersPage() {
  const supabase = createClient();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [error, setError] = useState("");

  // Which order has its Slide-to-Pay panel open
  const [payingOrderNumber, setPayingOrderNumber] = useState<string | null>(
    null
  );
  // Which order details accordion is open
  const [expandedOrderNumber, setExpandedOrderNumber] = useState<string | null>(
    null
  );

  // Guest / manual order lookup states
  const [lookupOrderNum, setLookupOrderNum] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  const fetchTrackedOrder = useCallback(
    async (ref: string, email: string): Promise<OrderRecord | null> => {
      const { data, error: rpcError } = await supabase.rpc(
        "track_karki_order",
        {
          p_order_number: ref,
          p_email: email,
        }
      );

      if (rpcError) throw rpcError;
      if (!data?.success || !data?.order) return null;

      const o = data.order;
      const q = data.latest_quote;
      const fee = Number(o.delivery_fee ?? q?.delivery_fee ?? 0);
      const sub = Number(o.subtotal ?? 0);

      return {
        id: o.id,
        order_number: o.order_number,
        customer_name: o.customer_name,
        customer_email: o.customer_email || email,
        delivery_method: o.delivery_method,
        delivery_address: o.delivery_address ?? null,
        delivery_city: o.delivery_city ?? null,
        delivery_state: o.delivery_state ?? null,
        payment_method: o.payment_method ?? null,
        order_status: o.order_status,
        payment_status: o.payment_status ?? "unpaid",
        subtotal: sub,
        delivery_fee: fee,
        total_amount: Number(o.total_amount ?? sub + fee),
        created_at: o.created_at,
        latest_quote: q
          ? {
              courier_name: q.courier_name ?? null,
              delivery_fee: Number(q.delivery_fee ?? 0),
              estimated_delivery: q.estimated_delivery ?? null,
              quote_status: q.quote_status ?? "",
            }
          : null,
      };
    },
    [supabase]
  );

  const loadSignedInOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const user = session?.user ?? null;
      if (!user) {
        setUserEmail("");

        try {
          const parsed: unknown = JSON.parse(
            localStorage.getItem("karki_guest_orders") || "[]"
          );
          const saved = Array.isArray(parsed)
            ? parsed.filter(
                (entry): entry is { order_number: string; email: string } =>
                  typeof entry?.order_number === "string" &&
                  typeof entry?.email === "string" &&
                  Boolean(entry.order_number.trim()) &&
                  Boolean(entry.email.trim())
              )
            : [];
          const hydrated = (
            await Promise.all(
              saved.map(async (entry) => {
                try {
                  return await fetchTrackedOrder(
                    entry.order_number.trim().toUpperCase(),
                    entry.email.trim().toLowerCase()
                  );
                } catch (guestOrderError) {
                  console.error("Saved guest order lookup error:", guestOrderError);
                  return null;
                }
              })
            )
          ).filter((item): item is OrderRecord => item !== null);

          setOrders(hydrated);
          const firstPayable = hydrated.find((order) => isOrderPayable(order));
          if (firstPayable) {
            setExpandedOrderNumber(firstPayable.order_number);
            setPayingOrderNumber(firstPayable.order_number);
          }
        } catch (guestOrderError) {
          console.error("Saved guest orders could not be loaded:", guestOrderError);
          setOrders([]);
          setLookupError(
            "Saved guest orders could not be loaded. You can still look up an order below."
          );
        }
        return;
      }

      const cleanEmail = (user.email || "").trim().toLowerCase();
      setUserEmail(cleanEmail);
      if (cleanEmail) setLookupEmail(cleanEmail);

      // Fetch orders tied to user_id OR matching customer_email (captures guest orders made with same email)
      const query = cleanEmail
        ? supabase
            .from("orders")
            .select(
              "id, order_number, customer_name, customer_email, delivery_method, delivery_address, delivery_city, delivery_state, payment_method, order_status, payment_status, subtotal, delivery_fee, total_amount, created_at"
            )
            .or(`user_id.eq.${user.id},customer_email.ilike.${cleanEmail}`)
            .order("created_at", { ascending: false })
        : supabase
            .from("orders")
            .select(
              "id, order_number, customer_name, customer_email, delivery_method, delivery_address, delivery_city, delivery_state, payment_method, order_status, payment_status, subtotal, delivery_fee, total_amount, created_at"
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });

      const { data, error: ordersError } = await query;
      if (ordersError) throw ordersError;

      const loaded = ((data || []) as OrderRecord[]).map((row) => ({
        ...row,
        subtotal: Number(row.subtotal ?? 0),
        delivery_fee: Number(row.delivery_fee ?? 0),
        total_amount: Number(row.total_amount ?? row.subtotal ?? 0),
      }));

      setOrders(loaded);

      // Auto-expand the most recent unpaid order that is ready to pay
      const firstPayable = loaded.find((o) => isOrderPayable(o));
      if (firstPayable) {
        setExpandedOrderNumber(firstPayable.order_number);
      }
    } catch (err) {
      console.error("Orders load error:", err);
      setError("We couldn't load your orders right now. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, [supabase, fetchTrackedOrder]);

  useEffect(() => {
    void loadSignedInOrders();
  }, [loadSignedInOrders]);

  const addTrackedOrder = useCallback((tracked: OrderRecord) => {
    setOrders((prev) => {
      const exists = prev.some(
        (item) => item.order_number === tracked.order_number
      );
      if (exists) {
        return prev.map((item) =>
          item.order_number === tracked.order_number ? tracked : item
        );
      }
      return [tracked, ...prev];
    });

    setExpandedOrderNumber(tracked.order_number);
    if (isOrderPayable(tracked)) {
      setPayingOrderNumber(tracked.order_number);
    }
  }, []);

  // Guest / manual lookup via track_karki_order RPC
  const handleManualLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = lookupOrderNum.trim().toUpperCase();
    const email = lookupEmail.trim().toLowerCase();

    if (!ref || !email) {
      setLookupError("Enter both your order number and email address.");
      return;
    }

    setLookupLoading(true);
    setLookupError("");

    try {
      const tracked = await fetchTrackedOrder(ref, email);
      if (!tracked) {
        setLookupError(
          "No order matched that reference number and email. Check both and try again."
        );
        return;
      }

      addTrackedOrder(tracked);
    } catch {
      setLookupError("Quick connection issue—try looking up your order again.");
    } finally {
      setLookupLoading(false);
    }
  };

  const glassCardClass =
    "rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-[0_20px_60px_rgba(0,0,0,0.45)]";

  return (
    <main className="relative isolate min-h-screen overflow-x-clip text-white">
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pb-36 pt-24 sm:px-6 sm:pt-28 lg:px-8">
        {/* Header */}
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#C5E879]">
              KARKI / ORDERS
            </p>
            <h1
              className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
              style={{ fontFamily: "var(--font-inter-tight), sans-serif" }}
            >
              Your orders
            </h1>
            <p className="mt-1.5 text-xs text-white/55 sm:text-sm">
              Track deliveries, check courier quotes, and complete pending
              payments.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {userEmail && (
              <button
                type="button"
                onClick={() => void loadSignedInOrders()}
                aria-label="Refresh orders"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 transition hover:border-[#E4F11A]/50 hover:text-[#E4F11A]"
              >
                <RefreshCw
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            )}
            <BackButton onBack={() => router.push("/account")} />
          </div>
        </header>

        {/* Guest / Reference Lookup Box */}
        <section className={`mb-8 p-5 sm:p-6 ${glassCardClass}`}>
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E4F11A]/15 text-[#E4F11A]">
              <Search size={15} />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white sm:text-sm">
                Find or resume an order
              </h2>
              <p className="text-[11px] text-white/50">
                Checked out as a guest or waiting on a courier quote? Pull up
                your order below.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleManualLookup}
            className="grid gap-3 sm:grid-cols-[1fr_1.2fr_auto]"
          >
            <input
              type="text"
              value={lookupOrderNum}
              onChange={(e) => setLookupOrderNum(e.target.value)}
              placeholder="Order ref (e.g. KAR-9F34...)"
              className="h-11 rounded-2xl border border-white/10 bg-black/50 px-3.5 font-mono text-xs uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-white/35 outline-none transition focus:border-[#E4F11A]"
            />
            <input
              type="email"
              value={lookupEmail}
              onChange={(e) => setLookupEmail(e.target.value)}
              placeholder="Email used at checkout"
              className="h-11 rounded-2xl border border-white/10 bg-black/50 px-3.5 text-xs text-white placeholder:text-white/35 outline-none transition focus:border-[#E4F11A]"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E4F11A] px-5 text-xs font-bold text-black transition hover:bg-[#EFF76A] disabled:opacity-50"
            >
              {lookupLoading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>
                  <span>Find order</span>
                </>
              )}
            </button>
          </form>

          {lookupError && (
            <p className="mt-3 text-xs text-red-300">{lookupError}</p>
          )}
        </section>

        {/* Orders Feed */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#E4F11A]" />
            <p className="mt-3 text-xs text-white/50">Loading your orders...</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className={`flex flex-col items-center justify-center p-10 text-center ${glassCardClass}`}
          >
            <AlertCircle className="h-7 w-7 text-red-400" />
            <p className="mt-3 text-sm text-white/80">{error}</p>
            <button
              type="button"
              onClick={() => void loadSignedInOrders()}
              className="mt-5 rounded-full bg-[#E4F11A] px-6 py-2.5 text-xs font-bold text-black"
            >
              Try again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div
            className={`flex flex-col items-center justify-center px-6 py-20 text-center ${glassCardClass}`}
          >
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-white/40">
              <ShoppingBag size={26} />
            </div>
            <h2 className="text-lg font-bold text-white">No orders found yet</h2>
            <p className="mt-2 max-w-sm text-xs leading-6 text-white/50">
              {userEmail
                ? "Orders placed with your account will appear here automatically. You can also search any guest order reference above."
                : "Sign in to see your saved order history, or enter your order number and email above to resume payment."}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/shop"
                className="rounded-full bg-[#E4F11A] px-7 py-3 text-xs font-bold text-black transition hover:bg-[#EFF76A]"
              >
                Explore store
              </Link>
              {!userEmail && (
                <Link
                  href="/login"
                  className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-xs font-semibold text-white transition hover:border-white/30"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const paid = isOrderPaid(order);
              const awaitingQuote = isAwaitingQuote(order);
              const payable = isOrderPayable(order);
              const isExpanded = expandedOrderNumber === order.order_number;
              const isPaying = payingOrderNumber === order.order_number;

              return (
                <article
                  key={order.order_number}
                  className={`overflow-hidden transition-colors ${glassCardClass} ${
                    payable ? "border-[#E4F11A]/30" : ""
                  }`}
                >
                  {/* Summary Row */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedOrderNumber(
                        isExpanded ? null : order.order_number
                      )
                    }
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-white/[0.02] sm:p-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                          paid
                            ? "bg-[#C5E879]/15 text-[#C5E879]"
                            : payable
                            ? "bg-[#E4F11A] text-black"
                            : "bg-white/5 text-white/60"
                        }`}
                      >
                        {paid ? (
                          <CheckCircle2 size={20} />
                        ) : awaitingQuote ? (
                          <Clock size={20} />
                        ) : (
                          <Package size={20} />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-white sm:text-sm">
                            {order.order_number}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              paid
                                ? "bg-[#C5E879]/15 text-[#C5E879]"
                                : payable
                                ? "bg-[#E4F11A]/20 text-[#E4F11A]"
                                : "bg-white/10 text-white/65"
                            }`}
                          >
                            {paid
                              ? "Paid"
                              : awaitingQuote
                              ? "Awaiting quote"
                              : "Ready to pay"}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-white/50">
                          {formatDate(order.created_at)} ·{" "}
                          <span className="font-bold text-white/85">
                            {formatNaira(order.total_amount)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      {payable && !isPaying && (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedOrderNumber(order.order_number);
                            setPayingOrderNumber(order.order_number);
                          }}
                          className="hidden rounded-full bg-[#E4F11A] px-3.5 py-1.5 text-[11px] font-bold text-black transition hover:bg-[#EFF76A] sm:inline-flex"
                        >
                          Pay now
                        </span>
                      )}

                      <ChevronDown
                        size={18}
                        className={`text-white/50 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {/* Expanded Body */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden border-t border-white/10"
                      >
                        <div className="space-y-5 p-4 sm:p-6">
                          {/* Status & Delivery Metadata */}
                          <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 text-xs sm:grid-cols-2">
                            <div className="flex items-center justify-between sm:block">
                              <span className="text-[10px] uppercase tracking-wider text-white/45">
                                Order status
                              </span>
                              <p className="mt-0.5 font-semibold text-white">
                                {readableStatus(order.order_status)}
                              </p>
                            </div>

                            <div className="flex items-center justify-between sm:block">
                              <span className="text-[10px] uppercase tracking-wider text-white/45">
                                Delivery method
                              </span>
                              <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold capitalize text-white">
                                {order.delivery_method === "pickup" ? (
                                  <Store size={13} className="text-[#E4F11A]" />
                                ) : (
                                  <Truck size={13} className="text-[#E4F11A]" />
                                )}
                                {order.delivery_method === "pickup"
                                  ? "Campus Pickup (Free)"
                                  : "Courier Delivery"}
                              </p>
                            </div>

                            {order.delivery_address && (
                              <div className="sm:col-span-2">
                                <span className="text-[10px] uppercase tracking-wider text-white/45">
                                  Destination
                                </span>
                                <p className="mt-0.5 text-white/80">
                                  {[
                                    order.delivery_address,
                                    order.delivery_city,
                                    order.delivery_state,
                                  ]
                                    .filter(Boolean)
                                    .join(", ")}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Totals Breakdown */}
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between text-white/55">
                              <span>Items subtotal</span>
                              <span>{formatNaira(order.subtotal)}</span>
                            </div>
                            <div className="flex justify-between text-white/55">
                              <span>Delivery fee</span>
                              <span>
                                {awaitingQuote
                                  ? "Pending quote"
                                  : order.delivery_fee > 0
                                  ? formatNaira(order.delivery_fee)
                                  : "Free"}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-white/10 pt-2.5 text-sm font-extrabold">
                              <span>Total</span>
                              <span className="text-[#E4F11A]">
                                {formatNaira(order.total_amount)}
                              </span>
                            </div>
                          </div>

                          {/* Awaiting Quote Notice */}
                          {awaitingQuote && (
                            <div className="rounded-2xl border border-[#E4F11A]/25 bg-[#E4F11A]/[0.06] p-4 text-xs">
                              <p className="font-bold text-[#E4F11A]">
                                Delivery quote in progress
                              </p>
                              <p className="mt-1 leading-5 text-white/65">
                                KARKI is reviewing your delivery address. As
                                soon as your courier fee is set, the Slide-to-Pay
                                button will unlock right here.
                              </p>
                            </div>
                          )}

                          {/* Resume Payment CTA or Live Slide-to-Pay Panel */}
                          {payable && !isPaying && (
                            <button
                              type="button"
                              onClick={() =>
                                setPayingOrderNumber(order.order_number)
                              }
                              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E4F11A] px-6 text-xs font-extrabold tracking-wide text-black shadow-lg shadow-[#E4F11A]/20 transition hover:bg-[#EFF76A]"
                            >
                              <CreditCard size={16} />
                              <span>
                                Complete payment ·{" "}
                                {formatNaira(order.total_amount)}
                              </span>
                            </button>
                          )}

                          {payable && isPaying && (
                            <div className="pt-2">
                              <OrderPaymentPanel
                                orderNumber={order.order_number}
                                email={order.customer_email || userEmail}
                                totalAmount={order.total_amount}
                                initialMethod={order.payment_method}
                                requireMethodChoice
                              />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}