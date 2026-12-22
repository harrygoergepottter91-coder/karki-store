
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  ShoppingBag,
  Clock3,
  CheckCircle2,
  Truck,
  Search,
  Package,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

type OrdersPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
  }>;
};

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

const orderStatuses = [
  "awaiting_delivery_quote",
  "quote_ready",
  "awaiting_payment",
  "paid",
  "processing",
  "ready_for_pickup",
  "dispatched",
  "completed",
  "cancelled",
];

function formatStatus(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getStatusStyle(status: string) {
  switch (status) {
    case "completed":
    case "paid":
      return "bg-[#C5E879]/10 text-[#C5E879] border-[#C5E879]/20";

    case "cancelled":
      return "bg-red-500/10 text-red-400 border-red-500/20";

    case "dispatched":
    case "ready_for_pickup":
    case "processing":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";

    case "quote_ready":
    case "awaiting_payment":
      return "bg-amber-500/10 text-amber-400 border-amber-500/20";

    default:
      return "bg-white/5 text-[#929E9B] border-white/10";
  }
}

async function OrdersContent({ searchParams }: OrdersPageProps) {
  await connection();

  const params = await searchParams;
  const searchQuery = params.q?.trim() ?? "";
  const selectedStatus = params.status ?? "";

  const supabase = await createClient();

  // Verify authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  // Verify admin role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    redirect("/admin/login");
  }

  // Fetch orders
  const { data: orders, error } = await supabase
    .from("orders")
    .select(`
      id,
      order_number,
      customer_name,
      customer_email,
      customer_phone,
      delivery_method,
      delivery_city,
      delivery_state,
      payment_method,
      order_status,
      payment_status,
      subtotal,
      delivery_fee,
      total_amount,
      created_at,
      order_items(id)
    `)
    .order("created_at", { ascending: false });

  const orderList = orders ?? [];

  // Dashboard statistics use all orders, not just filtered orders
  const totalOrders = orderList.length;

  const pendingOrders = orderList.filter((order) =>
    [
      "awaiting_delivery_quote",
      "quote_ready",
      "awaiting_payment",
      "paid",
      "processing",
      "ready_for_pickup",
      "dispatched",
    ].includes(order.order_status)
  ).length;

  const completedOrders = orderList.filter(
    (order) => order.order_status === "completed"
  ).length;

  const cancelledOrders = orderList.filter(
    (order) => order.order_status === "cancelled"
  ).length;

  // Search and filter
  const filteredOrders = orderList.filter((order) => {
    const query = searchQuery.toLowerCase();

    const matchesSearch =
      !query ||
      order.order_number?.toLowerCase().includes(query) ||
      order.customer_name?.toLowerCase().includes(query) ||
      order.customer_email?.toLowerCase().includes(query) ||
      order.customer_phone?.toLowerCase().includes(query);

    const matchesStatus =
      !selectedStatus || order.order_status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/[0.08] pb-7">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={19} />
            </Link>

            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                KARKI<span className="text-[#C5E879]">.</span>
              </h1>
              <p className="mt-1 text-sm text-[#929E9B]">
                Orders management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#C5E879]/20 bg-[#C5E879]/10 px-4 py-2 text-xs font-medium text-[#C5E879]">
            <ShoppingBag size={15} />
            Store orders
          </div>
        </header>

        {/* Page introduction */}
        <section className="mt-10">
          <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            STORE OPERATIONS
          </p>

          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Orders
          </h2>

          <p className="mt-2 text-sm text-[#929E9B]">
            Monitor customer purchases, payments and fulfilment.
          </p>
        </section>

        {/* Statistics */}
        <section className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SummaryCard
            label="Total orders"
            value={totalOrders}
            icon={<ShoppingBag size={20} />}
          />

          <SummaryCard
            label="Active orders"
            value={pendingOrders}
            icon={<Clock3 size={20} />}
          />

          <SummaryCard
            label="Completed"
            value={completedOrders}
            icon={<CheckCircle2 size={20} />}
          />

          <SummaryCard
            label="Cancelled"
            value={cancelledOrders}
            icon={<XCircle size={20} />}
          />
        </section>

        {/* Error */}
        {error && (
          <div className="mt-8 rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-sm text-red-300">
            Unable to load orders. Please refresh the page.
            <p className="mt-2 text-xs text-red-300/70">
              {error.message}
            </p>
          </div>
        )}

        {/* Orders table */}
        <section className="mt-12">
          <div className="mb-5">
            <h3 className="text-xl font-semibold">
              All orders
            </h3>
            <p className="mt-1 text-sm text-[#929E9B]">
              {filteredOrders.length} orders displayed
            </p>
          </div>

          {/* Search and filters */}
          <form
            action="/admin/orders"
            method="GET"
            className="mb-5 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#929E9B]"
              />

              <input
                type="text"
                name="q"
                defaultValue={searchQuery}
                placeholder="Search order number, customer or phone..."
                className="w-full rounded-xl border border-white/10 bg-[#121F23] py-3 pl-10 pr-4 text-sm outline-none transition placeholder:text-[#687572] focus:border-[#C5E879]/50"
              />
            </div>

            <select
              name="status"
              defaultValue={selectedStatus}
              className="rounded-xl border border-white/10 bg-[#121F23] px-4 py-3 text-sm text-[#F2F4F1] outline-none focus:border-[#C5E879]/50"
            >
              <option value="">All statuses</option>

              {orderStatuses.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-xl bg-[#C5E879] px-6 py-3 text-sm font-semibold text-[#142019] transition hover:bg-[#d5f293]"
            >
              Filter
            </button>

            {(searchQuery || selectedStatus) && (
              <Link
                href="/admin/orders"
                className="flex items-center justify-center rounded-xl border border-white/10 px-4 py-3 text-sm text-[#929E9B] transition hover:text-white"
              >
                Clear
              </Link>
            )}
          </form>

          {/* Table */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121F23]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#18262B]/70">
                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Order
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Customer
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Items
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Fulfilment
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Total
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Payment
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Order status
                    </th>

                    <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.06]">
                  {filteredOrders.map((order) => {
                    const itemCount = order.order_items?.length ?? 0;

                    return (
                      <tr
                        key={order.id}
                        className="transition hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-5">
                          <p className="text-sm font-semibold text-[#C5E879]">
                            {order.order_number}
                          </p>

                          <p className="mt-1 text-xs text-[#71817D]">
                            {new Date(order.created_at).toLocaleDateString(
                              "en-NG",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </p>
                        </td>

                        <td className="px-5 py-5">
                          <p className="text-sm font-medium">
                            {order.customer_name}
                          </p>

                          <p className="mt-1 text-xs text-[#929E9B]">
                            {order.customer_phone}
                          </p>
                        </td>

                        <td className="px-5 py-5">
                          <span className="text-sm">
                            {itemCount} {itemCount === 1 ? "item" : "items"}
                          </span>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex items-center gap-2">
                            {order.delivery_method === "courier" ? (
                              <Truck size={16} className="text-[#C5E879]" />
                            ) : (
                              <Package size={16} className="text-[#C5E879]" />
                            )}

                            <div>
                              <p className="text-sm capitalize">
                                {order.delivery_method}
                              </p>

                              <p className="mt-1 text-xs text-[#71817D]">
                                {order.delivery_method === "courier"
                                  ? [order.delivery_city, order.delivery_state]
                                      .filter(Boolean)
                                      .join(", ") || "Address pending"
                                  : "School pickup"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          <p className="text-sm font-semibold">
                            {naira.format(Number(order.total_amount))}
                          </p>
                        </td>

                        <td className="px-5 py-5">
                          <p className="text-xs capitalize text-[#929E9B]">
                            {order.payment_method?.replace("_", " ") || "Not selected"}
                          </p>

                          <p
                            className={`mt-1 text-xs ${
                              order.payment_status === "paid"
                                ? "text-[#C5E879]"
                                : "text-amber-400"
                            }`}
                          >
                            {formatStatus(order.payment_status)}
                          </p>
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-medium ${getStatusStyle(order.order_status)}`}
                          >
                            {formatStatus(order.order_status)}
                          </span>
                        </td>

                        <td className="px-5 py-5">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
                          >
                            View
                            <ArrowUpRight size={14} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredOrders.length === 0 && !error && (
              <div className="px-6 py-16 text-center">
                <ShoppingBag
                  size={35}
                  className="mx-auto text-[#71817D]"
                />

                <h3 className="mt-4 text-lg font-semibold">
                  No orders found
                </h3>

                <p className="mt-2 text-sm text-[#929E9B]">
                  Orders will appear here when customers place purchases.
                </p>
              </div>
            )}
          </div>
        </section>

        <footer className="mt-12 border-t border-white/[0.08] py-6 text-center text-xs text-[#71817D]">
          KARKI Administration · Orders management
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 transition hover:border-[#C5E879]/30">
      <div className="mb-4 text-[#C5E879]">{icon}</div>

      <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
        {value.toLocaleString("en-NG")}
      </p>

      <p className="mt-2 text-xs text-[#929E9B]">
        {label}
      </p>
    </div>
  );
}

export default function OrdersPage(props: OrdersPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
          Loading orders...
        </main>
      }
    >
      <OrdersContent {...props} />
    </Suspense>
  );
}
