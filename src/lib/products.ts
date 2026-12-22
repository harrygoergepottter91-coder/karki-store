
import { supabase } from "@/lib/supabase";
import type { Product } from "@/data/products";

type DatabaseProduct = {
  id: string;
  sku: string | null;
  slug: string;
  name: string;
  brand: string | null;
  price: number | string;
  compare_at_price: number | string | null;
  rating: number | string | null;
  reviews: number | null;
  description: string | null;
  features: string[] | null;
  specifications: Product["specifications"] | null;
  colors: Product["colors"] | null;
  image_urls: string[] | null;
  badge: string | null;
  is_new: boolean | null;
  categories: { name: string } | null;
};

function mapDatabaseProduct(row: DatabaseProduct): Product {
  return {
    // Keep the existing KAR001-style IDs for cart compatibility.
    id: row.sku || row.id,

    slug: row.slug,
    name: row.name,
    brand: row.brand || "KARKI SELECT",
    category: row.categories?.name || "Uncategorized",

    price: Number(row.price),
    oldPrice:
      row.compare_at_price == null
        ? undefined
        : Number(row.compare_at_price),

    rating: Number(row.rating ?? 0),
    reviews: Number(row.reviews ?? 0),

    description: row.description || "",
    features: row.features || [],
    specifications: row.specifications || [],
    colors: row.colors || [],
    images: row.image_urls || [],

    badge: row.badge || undefined,
    isNew: Boolean(row.is_new),
  };
}

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      sku,
      slug,
      name,
      brand,
      price,
      compare_at_price,
      rating,
      reviews,
      description,
      features,
      specifications,
      colors,
      image_urls,
      badge,
      is_new,
      categories(name)
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Unable to load products: ${error.message}`);
  }

  return (data as unknown as DatabaseProduct[]).map(
    mapDatabaseProduct
  );
}

export async function getProductBySlug(
  slug: string
): Promise<Product | null> {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      sku,
      slug,
      name,
      brand,
      price,
      compare_at_price,
      rating,
      reviews,
      description,
      features,
      specifications,
      colors,
      image_urls,
      badge,
      is_new,
      categories(name)
    `)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load product: ${error.message}`);
  }

  if (!data) return null;

  return mapDatabaseProduct(data as unknown as DatabaseProduct);
}

export async function getCategories(): Promise<string[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("name")
    .order("name", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data
    .map((row: { name: string | null }) => String(row.name ?? "").trim())
    .filter(Boolean);
}
