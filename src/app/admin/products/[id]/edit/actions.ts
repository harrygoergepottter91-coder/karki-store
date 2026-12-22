
"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

function getText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function parseLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function updateProduct(id: string, formData: FormData) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/");

  const name = getText(formData, "name");
  const sku = getText(formData, "sku").toUpperCase();
  const brand = getText(formData, "brand");
  const categoryId = getText(formData, "category_id");
  const slug = slugify(getText(formData, "slug") || name);

  const price = Number(getText(formData, "price"));
  const comparePriceText = getText(formData, "compare_at_price");
  const comparePrice = comparePriceText ? Number(comparePriceText) : null;

  const stock = Number(getText(formData, "stock_quantity"));
  const rating = Number(getText(formData, "rating") || 0);
  const reviews = Number(getText(formData, "reviews") || 0);

  const shortDescription = getText(formData, "short_description");
  const description = getText(formData, "description");
  const badge = getText(formData, "badge") || null;

  const features = parseLines(getText(formData, "features"));
  const imageUrls = parseLines(getText(formData, "image_urls"));

  const specifications = parseLines(getText(formData, "specifications"))
    .map((line) => {
      const [label, ...rest] = line.split(":");
      return { label: label.trim(), value: rest.join(":").trim() };
    })
    .filter((item) => item.label && item.value);

  const colors = parseLines(getText(formData, "colors"))
    .map((line) => {
      const [name, ...rest] = line.split(":");
      return { name: name.trim(), hex: rest.join(":").trim() };
    })
    .filter((item) => item.name && item.hex);

  const isNew = formData.get("is_new") === "on";
  const isFeatured = formData.get("is_featured") === "on";
  const isActive = formData.get("is_active") === "on";

  if (!name || !sku || !brand || !categoryId || !slug) {
    redirect(`/admin/products/${id}/edit?error=required`);
  }

  if (!Number.isFinite(price) || price <= 0 ||
      !Number.isInteger(stock) || stock < 0 ||
      !Number.isFinite(rating) || rating < 0 || rating > 5 ||
      !Number.isInteger(reviews) || reviews < 0 ||
      (comparePrice !== null &&
        (!Number.isFinite(comparePrice) || comparePrice <= 0))) {
    redirect(`/admin/products/${id}/edit?error=invalid`);
  }

  if (imageUrls.some((url) => !/^https?:\/\//i.test(url))) {
    redirect(`/admin/products/${id}/edit?error=image`);
  }

  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .single();

  if (!category) {
    redirect(`/admin/products/${id}/edit?error=category`);
  }

  const { error } = await supabase
    .from("products")
    .update({
      name,
      sku,
      brand,
      category_id: categoryId,
      slug,
      price,
      compare_at_price: comparePrice,
      stock_quantity: stock,
      rating,
      reviews,
      short_description: shortDescription,
      description,
      badge,
      features,
      specifications,
      colors,
      image_urls: imageUrls,
      is_new: isNew,
      is_featured: isFeatured,
      is_active: isActive,
    })
    .eq("id", id);

  if (error) {
    console.error("Product update failed:", error);
    redirect(`/admin/products/${id}/edit?error=update`);
  }

  redirect("/admin/products?updated=1");
}
