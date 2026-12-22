"use server";

import { revalidatePath } from "next/cache";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

type ActionResult<T = null> = {
  ok: boolean;
  error?: string;
  data?: T;
};

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

async function getAuthorizedAdminClient() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Unauthorized. Please log in again." as const };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return { error: "Admin access required." as const };
  }

  // Prefer service role for admin writes if configured so RLS never blocks verified admins
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    const adminClient = createSupabaseAdmin(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return { client: adminClient };
  }

  return { client: supabase };
}

export async function createCategoryAction(
  rawName: string
): Promise<ActionResult<{ id: string; name: string; slug: string }>> {
  const name = rawName.trim();
  if (!name) {
    return { ok: false, error: "Please enter a category name." };
  }

  const auth = await getAuthorizedAdminClient();
  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const slug = toSlug(name);

  let { data, error } = await auth.client
    .from("categories")
    .insert({ name, slug })
    .select("*")
    .single();

  if (error && error.message.toLowerCase().includes("slug")) {
    const retry = await auth.client
      .from("categories")
      .insert({ name })
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Could not create category.",
    };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/shop");

  return {
    ok: true,
    data: {
      id: String(data.id),
      name: String(data.name),
      slug: data.slug ? String(data.slug) : slug,
    },
  };
}

export async function updateCategoryAction(
  id: string,
  rawName: string
): Promise<ActionResult<{ id: string; name: string; slug: string }>> {
  const name = rawName.trim();
  if (!name) {
    return { ok: false, error: "Category name cannot be empty." };
  }

  const auth = await getAuthorizedAdminClient();
  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const slug = toSlug(name);

  let { error } = await auth.client
    .from("categories")
    .update({ name, slug })
    .eq("id", id);

  if (error && error.message.toLowerCase().includes("slug")) {
    const retry = await auth.client
      .from("categories")
      .update({ name })
      .eq("id", id);
    error = retry.error;
  }

  if (error) {
    return {
      ok: false,
      error: error.message || "Failed to update category.",
    };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/shop");

  return { ok: true, data: { id, name, slug } };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const auth = await getAuthorizedAdminClient();
  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const { error } = await auth.client
    .from("categories")
    .delete()
    .eq("id", id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not delete category.",
    };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/shop");

  return { ok: true };
}