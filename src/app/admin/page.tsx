import Link from "next/link";
import {
  Package,
  ShoppingBag,
  Clock3,
  Users,
  ArrowUpRight,
  Boxes,
  Tags,
  Sparkles,
  TicketPercent,
} from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

function normalizePhoneKey(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

async function AdminDashboardContent() {
  await connection();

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
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    redirect("/admin/login");
  }

  // Fetch live dashboard statistics
  const [
    productsResult,
    ordersResult,
    pendingResult,
    customerProfilesResult,
    customerOrdersResult,
  ] = await Promise.all([
    supabase
      .from("products")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("orders")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("order_status", [
        "awaiting_delivery_quote",
        "quote_ready",
        "awaiting_payment",
        "paid",
        "processing",
        "ready_for_pickup",
        "dispatched",
      ]),

    supabase
      .from("profiles")
      .select("id, email, phone")
      .eq("role", "customer"),

    supabase
      .from("orders")
      .select("id, customer_email, customer_phone"),
  ]);

  // Deduplicate unique customers across profiles and orders (matching /admin/customers)
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  let uniqueCustomerCount = 0;

  const registerCustomer = (
    emailRaw: string | null | undefined,
    phoneRaw: string | null | undefined
  ) => {
    const email = (emailRaw ?? "").trim().toLowerCase();
    const phone = normalizePhoneKey(phoneRaw);

    if (!email && !phone) return;

    const alreadySeen =
      (email && seenEmails.has(email)) || (phone && seenPhones.has(phone));

    if (!alreadySeen) {
      uniqueCustomerCount += 1;
    }

    if (email) seenEmails.add(email);
    if (phone) seenPhones.add(phone);
  };

  for (const p of customerProfilesResult.data ?? []) {
    registerCustomer(p.email, p.phone);
  }

  for (const o of customerOrdersResult.data ?? []) {
    registerCustomer(o.customer_email, o.customer_phone);
  }

  const stats = [
    {
      label: "Total Products",
      value: productsResult.count ?? 0,
      icon: Package,
      description: "Products in your catalogue",
    },
    {
      label: "Total Orders",
      value: ordersResult.count ?? 0,
      icon: ShoppingBag,
      description: "All customer orders",
    },
    {
      label: "Pending Orders",
      value: pendingResult.count ?? 0,
      icon: Clock3,
      description: "Orders requiring attention",
    },
    {
      label: "Total Customers",
      value: uniqueCustomerCount,
      icon: Users,
      description: "Registered & guest buyers",
    },
  ];

  const management = [
    {
      title: "Products",
      description: "Add products and manage your product catalogue.",
      icon: Package,
      href: "/admin/products",
    },
    {
      title: "Inventory Management",
      description: "Monitor stock levels, update quantities and identify low-stock products.",
      icon: Boxes,
      href: "/admin/inventory",
    },
    {
      title: "Orders",
      description: "Review orders, payments and delivery requests.",
      icon: ShoppingBag,
      href: "/admin/orders",
    },
    {
      title: "Categories",
      description: "Organise and manage your product categories.",
      icon: Tags,
      href: "/admin/categories",
    },
    {
      title: "Customers",
      description: "View buyers, spend history and send WhatsApp campaigns.",
      icon: Users,
      href: "/admin/customers",
    },
    {
      title: "Promo Slides",
      description: "Create, reorder and toggle promotional banners on the Offers page.",
      icon: Sparkles,
      href: "/admin/offers",
    },
    {
      title: "Promo Codes",
      description: "Create discount codes, set usage limits and track redemptions.",
      icon: TicketPercent,
      href: "/admin/promos",
    },
  ];

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/[0.08] pb-7">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              KARKI<span className="text-[#C5E879]">.</span>
            </h1>
            <p className="mt-1 text-sm text-[#929E9B]">
              Store administration
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">
                {profile.full_name || user.email}
              </p>
              <p className="text-xs text-[#929E9B]">
                Store administrator
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C5E879]/10 text-sm font-bold text-[#C5E879]">
              K
            </div>
          </div>
        </header>

        {/* Welcome */}
        <section className="mt-10">
          <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            ADMIN OVERVIEW
          </p>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Welcome back.
          </h2>
          <p className="mt-2 text-sm text-[#929E9B]">
            Here&apos;s what&apos;s happening with your store.
          </p>
        </section>

        {/* Statistics */}
        <section className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 transition hover:border-[#C5E879]/30"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#929E9B]">
                    {stat.label}
                  </p>
                  <Icon size={19} className="text-[#C5E879]" />
                </div>

                <p className="mt-5 text-3xl font-semibold">
                  {stat.value.toLocaleString("en-NG")}
                </p>

                <p className="mt-2 text-xs text-[#71817D]">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </section>

        {/* Management */}
        <section className="mt-12">
          <div className="mb-5">
            <h3 className="text-xl font-semibold">
              Store management
            </h3>
            <p className="mt-1 text-sm text-[#929E9B]">
              Manage the different parts of your KARKI store.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {management.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex items-start justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#121F23] p-6 transition hover:border-[#C5E879]/40 hover:bg-[#16262A]"
                >
                  <div className="flex gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C5E879]/10 text-[#C5E879]">
                      <Icon size={21} />
                    </div>

                    <div>
                      <h4 className="font-semibold">
                        {item.title}
                      </h4>
                      <p className="mt-2 max-w-sm text-sm leading-6 text-[#929E9B]">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="shrink-0 text-[#71817D] transition group-hover:text-[#C5E879]"
                  />
                </Link>
              );
            })}
          </div>
        </section>

        <footer className="mt-14 border-t border-white/[0.08] py-6 text-center text-xs text-[#71817D]">
          KARKI Administration · Store management
        </footer>
      </div>
    </main>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#F2F4F1]">
          <p className="text-sm text-[#929E9B]">
            Loading KARKI dashboard...
          </p>
        </main>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}