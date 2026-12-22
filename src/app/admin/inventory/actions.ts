
"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function updateStock(formData: FormData) {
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

  const productId = String(formData.get("product_id") ?? "");
  const quantityValue = String(formData.get("stock_quantity") ?? "");

  if (!productId || !quantityValue.trim()) {
    redirect("/admin/inventory?error=required");
  }

  const quantity = Number(quantityValue);

  if (!Number.isInteger(quantity) || quantity < 0) {
    redirect("/admin/inventory?error=invalid");
  }

  const { error } = await supabase
    .from("products")
    .update({ stock_quantity: quantity })
    .eq("id", productId);

  if (error) {
    console.error("Stock update failed:", error);
    redirect("/admin/inventory?error=update");
  }

  redirect("/admin/inventory?updated=1");
}
