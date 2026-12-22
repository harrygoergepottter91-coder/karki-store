import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  Package,
  Tag,
  Truck,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import {
  createDeliveryQuote,
  updateOrderStatus,
} from "./actions";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const naira = (value: number | string | null | undefined) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

const pretty = (value: string | null | undefined) =>
  (value || "Not provided")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const panel =
  "rounded-2xl border border-[#26363A] bg-[#121F23] p-5";

const muted = "text-sm text-[#929E9B]";

function Status({ value }: { value: string }) {
  const color =
    value === "paid" ||
    value === "successful" ||
    value === "completed" ||
    value === "accepted"
      ? "border-[#C5E879]/25 bg-[#C5E879]/10 text-[#C5E879]"
      : value === "failed" ||
          value === "cancelled" ||
          value === "rejected"
        ? "border-red-400/20 bg-red-400/10 text-red-300"
        : "border-amber-300/20 bg-amber-300/10 text-amber-200";

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${color}`}
    >
      {pretty(value)}
    </span>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C5E879]/10 text-[#C5E879]">
        <Icon size={19} />
      </div>
      <div>
        <h2 className="font-semibold text-[#F2F4F1]">{title}</h2>
        {description && <p className={muted}>{description}</p>}
      </div>
    </div>
  );
}

async function OrderDetailsContent({
  params,
  searchParams,
}: PageProps) {
  await connection();

  const { id } = await params;
  const query = await searchParams;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") redirect("/admin/login");

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (orderError) {
    console.error("Order fetch failed:", orderError);
    return (
      <main className="min-h-screen bg-[#0B1519] p-6 text-[#F2F4F1]">
        Unable to load this order. Please refresh and try again.
      </main>
    );
  }

  if (!order) notFound();

  const [
    { data: items, error: itemsError },
    { data: quotes, error: quotesError },
    { data: payments, error: paymentsError },
  ] = await Promise.all([
    supabase
      .from("order_items")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),

    supabase
      .from("delivery_quotes")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),

    supabase
      .from("payments")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (itemsError || quotesError || paymentsError) {
    console.error("Order detail query failed:", {
      itemsError,
      quotesError,
      paymentsError,
    });
  }

  const updateStatus = updateOrderStatus.bind(null, id);
  const saveQuote = createDeliveryQuote.bind(null, id);

  const errorMessages: Record<string, string> = {
    invalid_status: "That order status is not allowed.",
    order_not_found: "The order could not be found.",
    payment_required: "This order must be paid before fulfilment can begin.",
    wrong_delivery_status: "That status does not match this delivery method.",
    dispatch_first: "Mark the courier order as dispatched before completing it.",
    pickup_first: "Mark the pickup order as ready for pickup before completing it.",
    status_update: "The order status could not be updated.",
    invalid_quote: "Enter a courier name, valid delivery fee and estimated delivery.",
    quote_pickup: "Delivery quotes are only available for courier orders.",
    quote_not_allowed: "An unpaid courier quote can only be saved while awaiting or reviewing a delivery quote.",
    quote_save: "The delivery quote could not be saved.",
    quote_order_update: "The quote was saved, but the order total could not be updated. Please check the quote history before trying again.",
  };

  const notice = Array.isArray(query.error)
    ? query.error[0]
    : query.error;

  const showError = notice ? errorMessages[notice] : null;

  const updated = query.updated === "1";
  const quoteSaved = query.quote_saved === "1";

  const statusOptions =
    order.delivery_method === "pickup"
      ? ["processing", "ready_for_pickup", "completed", "cancelled"]
      : ["processing", "dispatched", "completed", "cancelled"];

  const latestQuote = quotes?.[0] ?? null;
  const canCreateQuote =
    order.delivery_method === "courier" &&
    order.payment_status !== "paid" &&
    ["awaiting_delivery_quote", "quote_ready"].includes(order.order_status);

  const discountAmt = Number(order.discount_amount ?? 0);

  return (
    <main className="min-h-screen bg-[#0B1519] px-4 py-6 text-[#F2F4F1] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin/orders"
          className="mb-6 inline-flex items-center gap-2 text-sm text-[#929E9B] transition hover:text-[#C5E879]"
        >
          <ArrowLeft size={17} />
          Back to orders
        </Link>

        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#C5E879]">
              Order management
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold sm:text-3xl">
                {order.order_number}
              </h1>
              {order.promo_code && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5E879]/35 bg-[#C5E879]/10 px-3 py-1 text-xs font-bold tracking-wide text-[#C5E879]">
                  <Tag size={12} />
                  {order.promo_code}
                </span>
              )}
            </div>
            <p className={`mt-2 ${muted}`}>
              Placed {dateTime(order.created_at)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Status value={order.order_status} />
            <Status value={order.payment_status} />
          </div>
        </div>

        {showError && (
          <div className="mb-5 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
            {showError}
          </div>
        )}

        {updated && (
          <div className="mb-5 rounded-xl border border-[#C5E879]/20 bg-[#C5E879]/10 px-4 py-3 text-sm text-[#C5E879]">
            Order status updated successfully.
          </div>
        )}

        {quoteSaved && (
          <div className="mb-5 rounded-xl border border-[#C5E879]/20 bg-[#C5E879]/10 px-4 py-3 text-sm text-[#C5E879]">
            Delivery quote saved and order total updated.
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <section className={panel}>
              <SectionTitle
                icon={Package}
                title="Items ordered"
                description={`${items?.length ?? 0} line item(s)`}
              />

              {items && items.length > 0 ? (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-4 border-b border-[#26363A] pb-4 last:border-0 last:pb-0"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#26363A] bg-[#18262B]">
                        {item.product_image ? (
                          <img
                            src={item.product_image}
                            alt={item.product_name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[#929E9B]">
                            <Package size={22} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[#F2F4F1]">
                          {item.product_name}
                        </p>
                        <p className={`mt-1 ${muted}`}>
                          SKU: {item.product_sku || "—"} · Qty: {item.quantity}
                        </p>
                        <p className="mt-2 text-sm text-[#C5E879]">
                          {naira(item.unit_price)} each
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-semibold">
                        {naira(item.line_total)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={muted}>No order items were found.</p>
              )}

              <div className="mt-5 space-y-3 border-t border-[#26363A] pt-5">
                <div className="flex justify-between text-sm">
                  <span className={muted}>Subtotal</span>
                  <span>{naira(order.subtotal)}</span>
                </div>

                {(order.promo_code || discountAmt > 0) && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-[#C5E879]">
                      <span>Promo discount</span>
                      {order.promo_code && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#C5E879]/30 bg-[#C5E879]/10 px-2 py-0.5 text-xs font-bold tracking-wide">
                          <Tag size={11} />
                          {order.promo_code}
                        </span>
                      )}
                    </span>
                    <span className="font-medium text-[#C5E879]">
                      −{naira(discountAmt)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-sm">
                  <span className={muted}>Delivery fee</span>
                  <span>{naira(order.delivery_fee)}</span>
                </div>
                <div className="flex justify-between border-t border-[#26363A] pt-3">
                  <span className="font-semibold">Order total</span>
                  <span className="text-lg font-semibold text-[#C5E879]">
                    {naira(order.total_amount)}
                  </span>
                </div>
              </div>
            </section>

            <section className={panel}>
              <SectionTitle
                icon={UserRound}
                title="Customer information"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className={muted}>Full name</p>
                  <p className="mt-1 font-medium">{order.customer_name}</p>
                </div>
                <div>
                  <p className={muted}>Phone number</p>
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="mt-1 inline-block font-medium text-[#C5E879]"
                  >
                    {order.customer_phone}
                  </a>
                </div>
                <div className="sm:col-span-2">
                  <p className={muted}>Email address</p>
                  <a
                    href={`mailto:${order.customer_email}`}
                    className="mt-1 inline-block break-all font-medium text-[#C5E879]"
                  >
                    {order.customer_email}
                  </a>
                </div>
              </div>
            </section>

            <section className={panel}>
              <SectionTitle
                icon={MapPin}
                title="Delivery information"
              />

              <div className="mb-4 flex items-center gap-2">
                {order.delivery_method === "pickup" ? (
                  <Package size={18} className="text-[#C5E879]" />
                ) : (
                  <Truck size={18} className="text-[#C5E879]" />
                )}
                <span className="font-medium">
                  {pretty(order.delivery_method)}
                </span>
              </div>

              {order.delivery_method === "courier" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <p className={muted}>Street address</p>
                    <p className="mt-1">{order.delivery_address}</p>
                  </div>
                  <div>
                    <p className={muted}>City / Area</p>
                    <p className="mt-1">{order.delivery_city}</p>
                  </div>
                  <div>
                    <p className={muted}>State</p>
                    <p className="mt-1">{order.delivery_state}</p>
                  </div>
                  <div>
                    <p className={muted}>Country</p>
                    <p className="mt-1">{order.delivery_country}</p>
                  </div>
                </div>
              ) : (
                <p className={muted}>
                  Customer selected store/school pickup. Confirm the agreed
                  pickup location with the customer before handover.
                </p>
              )}

              {order.customer_note && (
                <div className="mt-5 rounded-xl border border-[#26363A] bg-[#18262B] p-4">
                  <p className={muted}>Customer note</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">
                    {order.customer_note}
                  </p>
                </div>
              )}
            </section>

            <section className={panel}>
              <SectionTitle
                icon={Truck}
                title="Delivery quote history"
                description="Courier estimates and quote records"
              />

              {quotes && quotes.length > 0 ? (
                <div className="space-y-3">
                  {quotes.map((quote) => (
                    <div
                      key={quote.id}
                      className="rounded-xl border border-[#26363A] bg-[#18262B] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">{quote.courier_name}</p>
                        <Status value={quote.quote_status} />
                      </div>
                      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        <p className={muted}>
                          Fee:{" "}
                          <span className="text-[#F2F4F1]">
                            {naira(quote.delivery_fee)}
                          </span>
                        </p>
                        <p className={muted}>
                          Estimate:{" "}
                          <span className="text-[#F2F4F1]">
                            {quote.estimated_delivery || "Not provided"}
                          </span>
                        </p>
                        <p className={`${muted} sm:col-span-2`}>
                          Created: {dateTime(quote.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={muted}>No delivery quotes recorded yet.</p>
              )}
            </section>

            {canCreateQuote && (
              <section className={panel}>
                <SectionTitle
                  icon={Truck}
                  title={latestQuote ? "Edit courier quote" : "Create courier quote"}
                  description="Enter the delivery cost before the customer proceeds to payment"
                />

                <form action={saveQuote} className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm text-[#929E9B]">
                      Courier / delivery provider
                    </label>
                    <input
                      name="courier_name"
                      required
                      defaultValue={latestQuote?.courier_name ?? ""}
                      placeholder="e.g. GIG Logistics"
                      className="w-full rounded-xl border border-[#26363A] bg-[#18262B] px-4 py-3 text-sm outline-none transition focus:border-[#C5E879]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-[#929E9B]">
                      Delivery fee (₦)
                    </label>
                    <input
                      name="delivery_fee"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      defaultValue={latestQuote?.delivery_fee ?? ""}
                      placeholder="e.g. 2500"
                      className="w-full rounded-xl border border-[#26363A] bg-[#18262B] px-4 py-3 text-sm outline-none transition focus:border-[#C5E879]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-[#929E9B]">
                      Estimated delivery time
                    </label>
                    <input
                      name="estimated_delivery"
                      required
                      defaultValue={latestQuote?.estimated_delivery ?? ""}
                      placeholder="e.g. 1–2 working days"
                      className="w-full rounded-xl border border-[#26363A] bg-[#18262B] px-4 py-3 text-sm outline-none transition focus:border-[#C5E879]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#C5E879] px-5 py-3 text-sm font-semibold text-[#0B1519] transition hover:bg-[#d4f291] sm:w-auto"
                  >
                    {latestQuote ? "Update delivery quote" : "Save delivery quote"}
                  </button>
                </form>
              </section>
            )}
          </div>

          <div className="space-y-5">
            <section className={panel}>
              <SectionTitle
                icon={Clock3}
                title="Order progress"
                description="Update fulfilment after payment is confirmed"
              />

              <div className="mb-5">
                <p className={muted}>Current status</p>
                <div className="mt-2">
                  <Status value={order.order_status} />
                </div>
              </div>

              {order.payment_status === "paid" ? (
                <form action={updateStatus} className="space-y-3">
                  <label
                    htmlFor="order_status"
                    className="block text-sm text-[#929E9B]"
                  >
                    Change order status
                  </label>
                  <select
                    id="order_status"
                    name="order_status"
                    defaultValue={order.order_status}
                    required
                    className="w-full rounded-xl border border-[#26363A] bg-[#18262B] px-4 py-3 text-sm text-[#F2F4F1] outline-none focus:border-[#C5E879]"
                  >
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>
                        {pretty(status)}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#C5E879] px-5 py-3 text-sm font-semibold text-[#0B1519] transition hover:bg-[#d4f291]"
                  >
                    Update order status
                  </button>
                </form>
              ) : (
                <div className="rounded-xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-100">
                  Fulfilment controls are locked until payment is confirmed.
                  Current payment status: {pretty(order.payment_status)}.
                </div>
              )}
            </section>

            <section className={panel}>
              <SectionTitle
                icon={CreditCard}
                title="Payment information"
              />

              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className={muted}>Payment method</span>
                  <span>{pretty(order.payment_method)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className={muted}>Order payment status</span>
                  <Status value={order.payment_status} />
                </div>
              </div>

              <div className="mt-5 border-t border-[#26363A] pt-4">
                <p className="mb-3 text-sm font-medium">
                  Payment records
                </p>

                {payments && payments.length > 0 ? (
                  <div className="space-y-3">
                    {payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="rounded-xl border border-[#26363A] bg-[#18262B] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {naira(payment.amount)}
                          </span>
                          <Status value={payment.payment_status} />
                        </div>
                        <p className={`mt-2 ${muted}`}>
                          {pretty(payment.payment_method)}
                        </p>
                        {payment.provider_reference && (
                          <p className={`mt-1 break-all ${muted}`}>
                            Reference: {payment.provider_reference}
                          </p>
                        )}
                        {payment.provider_transaction_id && (
                          <p className={`mt-1 break-all ${muted}`}>
                            Transaction ID: {payment.provider_transaction_id}
                          </p>
                        )}
                        {payment.paid_at && (
                          <p className={`mt-1 ${muted}`}>
                            Paid: {dateTime(payment.paid_at)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={muted}>No payment records found.</p>
                )}
              </div>
            </section>

            <section className={panel}>
              <SectionTitle
                icon={CheckCircle2}
                title="Order summary"
              />
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className={muted}>Order number</span>
                  <span className="text-right">{order.order_number}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className={muted}>Created</span>
                  <span className="text-right">
                    {dateTime(order.created_at)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className={muted}>Last updated</span>
                  <span className="text-right">
                    {dateTime(order.updated_at)}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function OrderDetailsPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
          Loading order details...
        </main>
      }
    >
      <OrderDetailsContent {...props} />
    </Suspense>
  );
}