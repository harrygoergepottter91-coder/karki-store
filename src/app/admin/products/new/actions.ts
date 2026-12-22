
"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

function getText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function parseLines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function createProduct(formData: FormData) {
  const supabase = await createClient();

  // Verify administrator
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    redirect("/admin/login");
  }

  // Read form values
  const sku = getText(formData, "sku").toUpperCase();
  const name = getText(formData, "name");
  const brand = getText(formData, "brand");
  const categoryId = getText(formData, "category_id");

  const suppliedSlug = getText(formData, "slug");
  const slug = slugify(suppliedSlug || name);

  const price = Number(getText(formData, "price"));
  const comparePriceText = getText(formData, "compare_at_price");
  const stock = Number(getText(formData, "stock_quantity"));

  const description = getText(formData, "description");
  const shortDescription = getText(formData, "short_description");

  const rating = Number(getText(formData, "rating") || 0);
  const reviews = Number(getText(formData, "reviews") || 0);

  const badge = getText(formData, "badge") || null;

  // Validate required fields
  if (!sku || !name || !categoryId || !brand) {
    redirect("/admin/products/new?error=Please%20complete%20all%20required%20fields");
  }

  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > 5 ||
    !Number.isInteger(reviews) ||
    reviews < 0
  ) {
    redirect("/admin/products/new?error=Please%20check%20your%20price%2C%20stock%2C%20rating%20and%20reviews");
  }

  const compareAtPrice = comparePriceText
    ? Number(comparePriceText)
    : null;

  if (
    compareAtPrice !== null &&
    (!Number.isFinite(compareAtPrice) || compareAtPrice <= 0)
  ) {
    redirect("/admin/products/new?error=Invalid%20comparison%20price");
  }

  // Convert text areas into database arrays
  const imageUrls = parseLines(getText(formData, "image_urls"));
  const features = parseLines(getText(formData, "features"));

  const specifications = parseLines(
    getText(formData, "specifications")
  ).map((line) => {
    const separator = line.indexOf(":");

    return {
      label: separator === -1
        ? line
        : line.slice(0, separator).trim(),
      value: separator === -1
        ? ""
        : line.slice(separator + 1).trim(),
    };
  });

  const colors = parseLines(getText(formData, "colors")).map((line) => {
    const separator = line.lastIndexOf(":");

    return {
      name: separator === -1
        ? line
        : line.slice(0, separator).trim(),
      hex: separator === -1
        ? "#181818"
        : line.slice(separator + 1).trim(),
    };
  });

  // Validate category
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .maybeSingle();

  if (!category) {
    redirect("/admin/products/new?error=Please%20select%20a%20valid%20category");
  }

  // Validate image URLs
  const validImages = imageUrls.every((url) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  });

  if (!validImages) {
    redirect("/admin/products/new?error=One%20or%20more%20image%20URLs%20are%20invalid");
  }

  // Insert product
  const { error } = await supabase.from("products").insert({
    sku,
    slug,
    name,
    brand,
    category_id: categoryId,
    price,
    compare_at_price: compareAtPrice,
    stock_quantity: stock,
    short_description: shortDescription || null,
    description,
    rating,
    reviews,
    features,
    specifications,
    colors,
    image_urls: imageUrls,
    badge,
    is_new: formData.get("is_new") === "on",
    is_featured: formData.get("is_featured") === "on",
    is_active: formData.get("is_active") === "on",
  });

  if (error) {
    console.error("Product creation error:", error);

    if (error.code === "23505") {
      redirect("/admin/products/new?error=This%20SKU%20or%20slug%20already%20exists");
    }

    redirect("/admin/products/new?error=Unable%20to%20save%20product.%20Please%20check%20your%20details");
  }

  redirect("/admin/products?created=1");
}
