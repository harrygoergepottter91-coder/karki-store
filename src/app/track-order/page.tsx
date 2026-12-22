
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { supabase } from "@/lib/supabase";
import {
  Search,
  Package,
  Truck,
  CreditCard,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";

type OrderItem = {
  product_name: string;
  product_sku: string;
  product_image: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
};

type TrackedOrder = {
  order_number: string;
  order_status: string;
  payment_status: string;
  delivery_method: string;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
};

type DeliveryQuote = {
  courier_name: string;
  delivery_fee: number;
  estimated_delivery: string | null;
  quote_status: string;
} | null;

type TrackingResult = {
  success: boolean;
  message?: string;
  order?: TrackedOrder;
  items?: OrderItem[];
  latest_quote?: DeliveryQuote;
};

const naira = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

const statusLabels: Record<string, string> = {
  awaiting_delivery_quote: "Awaiting delivery quote",
  quote_ready: "Delivery quote ready",
  awaiting_payment: "Awaiting payment",
  paid: "Payment received",
  processing: "Processing order",
  ready_for_pickup: "Ready for pickup",
  dispatched: "Dispatched",
  completed: "Completed",
  cancelled: "Cancelled",
};

const steps = [
  { key: "received", label: "Order received", icon: Package },
  { key: "quote", label: "Delivery confirmation", icon: Truck },
  { key: "payment", label: "Payment", icon: CreditCard },
  { key: "processing", label: "Processing", icon: Clock3 },
  { key: "completed", label: "Completed", icon: CheckCircle2 },
];

function getProgress(status: string) {
  if (status === "cancelled") return -1;
  if (status === "awaiting_delivery_quote") return 0;
  if (status === "quote_ready" || status === "awaiting_payment") return 1;
  if (status === "paid") return 2;
  if (
    ["processing", "ready_for_pickup", "dispatched"].includes(status)
  ) return 3;
  if (status === "completed") return 4;
  return 0;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [quote, setQuote] = useState<DeliveryQuote>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const trackOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setLoading(true);
    setError("");
    setOrder(null);
    setItems([]);
    setQuote(null);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "track_karki_order",
        {
          p_order_number: orderNumber.trim(),
          p_email: email.trim(),
        }
      );

      if (rpcError) throw rpcError;

      const result = data as TrackingResult;

      if (!result?.success || !result.order) {
        setError(
          result?.message ||
          "We couldn't find an order matching those details."
        );
        return;
      }

      setOrder(result.order);
      setItems(result.items ?? []);
      setQuote(result.latest_quote ?? null);
    } catch (err) {
      console.error("Order tracking error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve your order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const progress = order ? getProgress(order.order_status) : 0;

  const inputStyle = {
    background: "#18262B",
    border: "1px solid #26363A",
    color: "#F2F4F1",
  };

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <Link
          href="/shop"
          className="mb-9 inline-flex items-center gap-2 text-xs text-[#929E9B] hover:text-[#C5E879]"
        >
          <ArrowLeft size={15} />
          Continue shopping
        </Link>

        <div className="mb-9">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.25em] text-[#929E9B]">
            KARKI / ORDER SUPPORT
          </p>

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Track your order<span className="text-[#C5E879]">.</span>
          </h1>

          <p className="mt-3 max-w-lg text-sm leading-7 text-[#929E9B]">
            Enter your order number and the email address used at checkout
            to see your latest order updates.
          </p>
        </div>

        <form
          onSubmit={trackOrder}
          className="space-y-4 rounded-2xl border border-[#26363A] bg-[#121F23] p-5 sm:p-7"
        >
          <div>
            <label className="mb-2 block text-xs font-medium">
              Order number
            </label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. KAR-26ED0D3C26"
              className="w-full rounded-xl px-4 py-3 text-sm outline-none"
              style={inputStyle}
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium">
              Checkout email
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl px-4 py-3 text-sm outline-none"
              style={inputStyle}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-xs leading-6 text-red-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C5E879] px-5 py-3.5 text-sm font-semibold text-[#17201D] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                Checking order...
              </>
            ) : (
              <>
                <Search size={16} />
                Track order
              </>
            )}
          </button>
        </form>

        {order && (
          <section className="mt-8 space-y-6">
            <div className="rounded-2xl border border-[#26363A] bg-[#121F23] p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-[#929E9B]">
                    Order number
                  </p>
                  <h2 className="mt-2 text-lg font-semibold">
                    {order.order_number}
                  </h2>
                  <p className="mt-2 text-xs text-[#929E9B]">
                    Placed{" "}
                    {new Date(order.created_at).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>

                <span className="rounded-full border border-[#C5E879]/30 bg-[#C5E879]/10 px-3 py-2 text-[10px] font-semibold text-[#C5E879]">
                  {statusLabels[order.order_status] ?? order.order_status}
                </span>
              </div>

              {order.order_status === "cancelled" ? (
                <p className="mt-6 rounded-xl bg-red-400/10 p-4 text-sm text-red-300">
                  This order has been cancelled. Please contact KARKI if
                  you need assistance.
                </p>
              ) : (
                <div className="mt-9">
                  <div className="space-y-6">
                    {steps.map((step, index) => {
                      const Icon = step.icon;
                      const active = index <= progress;

                      return (
                        <div key={step.key} className="flex items-center gap-4">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                              active
                                ? "bg-[#C5E879] text-[#17201D]"
                                : "border border-[#26363A] text-[#929E9B]"
                            }`}
                          >
                            <Icon size={17} />
                          </div>

                          <div>
                            <p
                              className={`text-sm font-medium ${
                                active ? "text-[#F2F4F1]" : "text-[#929E9B]"
                              }`}
                            >
                              {step.label}
                            </p>
                            {index === progress && (
                              <p className="mt-1 text-[11px] text-[#C5E879]">
                                Current stage
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#26363A] bg-[#121F23] p-5 sm:p-7">
              <h3 className="mb-5 text-sm font-semibold">Items ordered</h3>

              <div className="space-y-4">
                {items.map((item, index) => (
                  <div
                    key={`${item.product_sku}-${index}`}
                    className="flex items-center gap-3"
                  >
                    {item.product_image ? (
                      <img
                        src={item.product_image}
                        alt={item.product_name}
                        className="h-14 w-14 rounded-lg bg-[#18262B] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#18262B]">
                        <Package size={20} className="text-[#929E9B]" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">
                        {item.product_name}
                      </p>
                      <p className="mt-1 text-[10px] text-[#929E9B]">
                        {item.product_sku} · Qty {item.quantity}
                      </p>
                    </div>

                    <p className="shrink-0 text-xs font-medium">
                      {naira(Number(item.line_total))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 space-y-3 border-t border-[#26363A] pt-5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#929E9B]">Subtotal</span>
                  <span>{naira(Number(order.subtotal))}</span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-[#929E9B]">Delivery fee</span>
                  <span>
                    {order.delivery_method === "pickup"
                      ? "Free"
                      : order.order_status === "awaiting_delivery_quote"
                        ? "Awaiting confirmation"
                        : naira(Number(order.delivery_fee))}
                  </span>
                </div>

                <div className="flex justify-between border-t border-[#26363A] pt-4 text-sm font-semibold">
                  <span>Total</span>
                  <span>{naira(Number(order.total_amount))}</span>
                </div>
              </div>
            </div>

            {quote && (
              <div className="rounded-2xl border border-[#C5E879]/20 bg-[#121F23] p-5 sm:p-7">
                <div className="flex items-center gap-3">
                  <Truck className="text-[#C5E879]" size={20} />
                  <h3 className="text-sm font-semibold">
                    Delivery quotation
                  </h3>
                </div>

                <div className="mt-5 space-y-3 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#929E9B]">Courier</span>
                    <span>{quote.courier_name}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-[#929E9B]">Delivery fee</span>
                    <span className="font-semibold text-[#C5E879]">
                      {naira(Number(quote.delivery_fee))}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-[#929E9B]">Estimated delivery</span>
                    <span>{quote.estimated_delivery || "To be confirmed"}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-[#929E9B]">Quote status</span>
                    <span>{quote.quote_status}</span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={(event) => trackOrder(event as unknown as React.FormEvent<HTMLFormElement>)}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#26363A] py-3 text-xs font-medium text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879] disabled:opacity-50"
            >
              <RefreshCw size={14} />
              Refresh order status
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
