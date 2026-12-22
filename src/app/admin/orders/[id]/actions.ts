"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function getAdminClient() {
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

  return { supabase, user };
}

function backToOrder(id: string, result: string): never {
  redirect(`/admin/orders/${id}?${result}`);
}

export async function updateOrderStatus(
  orderId: string,
  formData: FormData
) {
  const { supabase } = await getAdminClient();

  const nextStatus = String(formData.get("order_status") ?? "");

  const allowedStatuses = [
    "processing",
    "ready_for_pickup",
    "dispatched",
    "completed",
    "cancelled",
  ];

  if (!allowedStatuses.includes(nextStatus)) {
    backToOrder(orderId, "error=invalid_status");
  }

  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, delivery_method, payment_status, order_status")
    .eq("id", orderId)
    .maybeSingle();

  if (fetchError || !order) {
    backToOrder(orderId, "error=order_not_found");
  }

  if (nextStatus !== "cancelled" && order.payment_status !== "paid") {
    backToOrder(orderId, "error=payment_required");
  }

  if (
    nextStatus === "ready_for_pickup" &&
    order.delivery_method !== "pickup"
  ) {
    backToOrder(orderId, "error=wrong_delivery_status");
  }

  if (
    nextStatus === "dispatched" &&
    order.delivery_method !== "courier"
  ) {
    backToOrder(orderId, "error=wrong_delivery_status");
  }

  if (
    nextStatus === "completed" &&
    order.delivery_method === "courier" &&
    order.order_status !== "dispatched"
  ) {
    backToOrder(orderId, "error=dispatch_first");
  }

  if (
    nextStatus === "completed" &&
    order.delivery_method === "pickup" &&
    order.order_status !== "ready_for_pickup"
  ) {
    backToOrder(orderId, "error=pickup_first");
  }

  const { data: updatedRows, error } = await supabase
    .from("orders")
    .update({
      order_status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .select("id");

  if (error || !updatedRows || updatedRows.length === 0) {
    console.error(
      "Order status update failed:",
      error ?? "No rows updated (check RLS)"
    );
    backToOrder(orderId, "error=status_update");
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);

  backToOrder(orderId, "updated=1");
}

export async function createDeliveryQuote(
  orderId: string,
  formData: FormData
) {
  const { supabase, user } = await getAdminClient();

  const courierName = String(formData.get("courier_name") ?? "").trim();
  const feeValue = String(formData.get("delivery_fee") ?? "").trim();
  const estimatedDelivery = String(
    formData.get("estimated_delivery") ?? ""
  ).trim();

  const fee = Number(feeValue);

  if (
    !courierName ||
    !feeValue ||
    !Number.isFinite(fee) ||
    fee < 0 ||
    !estimatedDelivery
  ) {
    backToOrder(orderId, "error=invalid_quote");
  }

  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select(
      "id, delivery_method, subtotal, discount_amount, order_status, payment_status"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (fetchError || !order) {
    backToOrder(orderId, "error=order_not_found");
  }

  if (order.delivery_method !== "courier") {
    backToOrder(orderId, "error=quote_pickup");
  }

  if (
    order.payment_status === "paid" ||
    !["awaiting_delivery_quote", "quote_ready"].includes(order.order_status)
  ) {
    backToOrder(orderId, "error=quote_not_allowed");
  }

  const { data: latestQuote, error: quoteLookupError } = await supabase
    .from("delivery_quotes")
    .select("id")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (quoteLookupError) {
    console.error("Delivery quote lookup failed:", quoteLookupError);
    backToOrder(orderId, "error=quote_save");
  }

  const quoteValues = {
    courier_name: courierName,
    delivery_fee: fee,
    estimated_delivery: estimatedDelivery,
    quote_status: "quoted",
    quoted_by: user.id,
  };

  const { error: quoteError } = latestQuote
    ? await supabase
        .from("delivery_quotes")
        .update(quoteValues)
        .eq("id", latestQuote.id)
    : await supabase.from("delivery_quotes").insert({
      order_id: orderId,
      ...quoteValues,
    });

  if (quoteError) {
    console.error("Delivery quote creation failed:", quoteError);
    backToOrder(orderId, "error=quote_save");
  }

  // Preserve any applied promo discount when calculating the final courier total
  const discountedSubtotal = Math.max(
    0,
    Number(order.subtotal) - Number(order.discount_amount ?? 0)
  );

  const { error: orderError } = await supabase
    .from("orders")
    .update({
      delivery_fee: fee,
      total_amount: discountedSubtotal + fee,
      order_status: "quote_ready",
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);

  if (orderError) {
    console.error("Order quote update failed:", orderError);
    backToOrder(orderId, "error=quote_order_update");
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);

  backToOrder(orderId, "quote_saved=1");
}