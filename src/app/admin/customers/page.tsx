import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CustomersClient, { type CustomerRecord } from "./CustomersClient";

function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("234") && digits.length >= 13) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 11) {
    return `+234${digits.slice(1)}`;
  }
  return digits.startsWith("+") ? digits : `+${digits}`;
}

async function CustomersContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  const { data: adminProfile, error: roleError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (roleError || adminProfile?.role !== "admin") {
    redirect("/admin/login");
  }

  const [profilesRes, ordersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, phone, created_at")
      .eq("role", "customer"),

    supabase
      .from("orders")
      .select(
        "id, customer_name, customer_email, customer_phone, total_amount, payment_status, order_status, delivery_city, delivery_state, created_at"
      )
      .order("created_at", { ascending: false }),
  ]);

  const map = new Map<string, CustomerRecord>();

  for (const p of profilesRes.data ?? []) {
    const email = (p.email ?? "").trim().toLowerCase();
    const phone = normalizePhone(p.phone);
    const key = email || phone || p.id;

    map.set(key, {
      id: key,
      name: p.full_name?.trim() || email.split("@")[0] || "KARKI Customer",
      email,
      phone,
      isRegistered: true,
      orderCount: 0,
      totalSpent: 0,
      lastOrderAt: p.created_at ?? null,
      location: "",
    });
  }

  for (const o of ordersRes.data ?? []) {
    const email = (o.customer_email ?? "").trim().toLowerCase();
    const phone = normalizePhone(o.customer_phone);

    let existingKey: string | undefined;
    if (email && map.has(email)) {
      existingKey = email;
    } else if (phone) {
      for (const [k, v] of map.entries()) {
        if (v.phone && v.phone === phone) {
          existingKey = k;
          break;
        }
      }
    }

    const key = existingKey || email || phone || o.id;
    const prev = map.get(key);
    const isCountable = o.order_status !== "cancelled";
    const amount = isCountable ? Number(o.total_amount ?? 0) : 0;
    const cityState = [o.delivery_city, o.delivery_state]
      .filter(Boolean)
      .join(", ");

    if (prev) {
      prev.name =
        prev.name === "KARKI Customer" && o.customer_name?.trim()
          ? o.customer_name.trim()
          : prev.name;
      if (!prev.email && email) prev.email = email;
      if (!prev.phone && phone) prev.phone = phone;
      if (!prev.location && cityState) prev.location = cityState;
      if (isCountable) {
        prev.orderCount += 1;
        prev.totalSpent += amount;
      }
      if (
        o.created_at &&
        (!prev.lastOrderAt ||
          new Date(o.created_at) > new Date(prev.lastOrderAt))
      ) {
        prev.lastOrderAt = o.created_at;
      }
    } else {
      map.set(key, {
        id: key,
        name: o.customer_name?.trim() || email.split("@")[0] || "Guest Buyer",
        email,
        phone,
        isRegistered: false,
        orderCount: isCountable ? 1 : 0,
        totalSpent: amount,
        lastOrderAt: o.created_at ?? null,
        location: cityState,
      });
    }
  }

  const customers = Array.from(map.values()).sort((a, b) => {
    const timeA = a.lastOrderAt ? new Date(a.lastOrderAt).getTime() : 0;
    const timeB = b.lastOrderAt ? new Date(b.lastOrderAt).getTime() : 0;
    return timeB - timeA;
  });

  return <CustomersClient customers={customers} />;
}

export default function AdminCustomersPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
          Loading KARKI customers...
        </main>
      }
    >
      <CustomersContent />
    </Suspense>
  );
}