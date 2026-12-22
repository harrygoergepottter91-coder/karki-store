
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  Package,
  Plus,
  Search,
  Boxes,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

async function ProductsContent() {
  await connection();

  const supabase = await createClient();

  // Protect this page
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    redirect("/admin/login");
  }

  // Fetch products and their categories
  const { data: products, error } = await supabase
    .from("products")
    .select(`
      id,
      sku,
      slug,
      name,
      brand,
      price,
      compare_at_price,
      stock_quantity,
      image_urls,
      is_active,
      is_featured,
      is_new,
      badge,
      categories(name)
    `)
    .order("created_at", { ascending: false });

  const productList = products ?? [];

  const totalProducts = productList.length;
  const activeProducts = productList.filter(
    (product) => product.is_active
  ).length;
  const lowStock = productList.filter(
    (product) => product.stock_quantity > 0 &&
      product.stock_quantity <= 5
  ).length;
  const outOfStock = productList.filter(
    (product) => product.stock_quantity === 0
  ).length;

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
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
              <p className="text-xs text-[#929E9B]">
                Product management
              </p>
            </div>
          </div>

          <Link
            href="/admin/products/new"
            className="flex items-center gap-2 rounded-xl bg-[#C5E879] px-5 py-3 text-sm font-semibold text-[#0B1519] transition hover:bg-[#d4f294]"
          >
            <Plus size={18} />
            Add product
          </Link>
        </header>

        {/* Page introduction */}
        <section className="mt-9">
          <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            CATALOGUE
          </p>
          <h2 className="text-3xl font-semibold tracking-tight">
            Your products
          </h2>
          <p className="mt-2 text-sm text-[#929E9B]">
            Manage your catalogue, pricing and inventory.
          </p>
        </section>

        {/* Statistics */}
        <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Total products", value: totalProducts },
            { label: "Active products", value: activeProducts },
            { label: "Low stock", value: lowStock },
            { label: "Out of stock", value: outOfStock },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5"
            >
              <p className="text-xs text-[#929E9B]">
                {item.label}
              </p>
              <p className="mt-3 text-2xl font-semibold">
                {item.value.toLocaleString("en-NG")}
              </p>
            </div>
          ))}
        </section>

        {/* Product catalogue */}
        <section className="mt-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">
                All products
              </h3>
              <p className="mt-1 text-xs text-[#929E9B]">
                {totalProducts} products in your catalogue
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#929E9B]">
              <Boxes size={16} />
              Live inventory
            </div>
          </div>

          {error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6">
              <p className="font-medium text-red-400">
                Unable to load products
              </p>
              <p className="mt-2 text-sm text-[#929E9B]">
                {error.message}
              </p>
            </div>
          ) : productList.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] px-6 py-16 text-center">
              <Package
                size={35}
                className="mx-auto text-[#C5E879]"
              />
              <h3 className="mt-4 text-lg font-semibold">
                Your catalogue is empty
              </h3>
              <p className="mt-2 text-sm text-[#929E9B]">
                Add your first product to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121F23]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-[#929E9B]">
                      <th className="px-5 py-4 font-medium">Product</th>
                      <th className="px-5 py-4 font-medium">Category</th>
                      <th className="px-5 py-4 font-medium">Price</th>
                      <th className="px-5 py-4 font-medium">Stock</th>
                      <th className="px-5 py-4 font-medium">Status</th>
                      <th className="px-5 py-4 font-medium">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {productList.map((product) => {
                      const category = product.categories as
  | { name: string }
  | { name: string }[]
  | null;

const categoryName = Array.isArray(category)
  ? category[0]?.name
  : category?.name;

                      const image = product.image_urls?.[0];

                      return (
                        <tr
                          key={product.id}
                          className="border-b border-white/[0.06] last:border-0 transition hover:bg-white/[0.02]"
                        >
                          {/* Product */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#18262B]">
                                {image ? (
                                  <Image
                                    src={image}
                                    alt={product.name}
                                    fill
                                    sizes="56px"
                                    className="object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <Package
                                    size={20}
                                    className="absolute inset-0 m-auto text-[#71817D]"
                                  />
                                )}
                              </div>

                              <div>
                                <p className="max-w-[230px] truncate text-sm font-medium">
                                  {product.name}
                                </p>
                                <p className="mt-1 text-xs text-[#71817D]">
                                  {product.sku || "No SKU"} · {product.brand || "No brand"}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Category */}
                          <td className="px-5 py-4 text-sm text-[#929E9B]">
                            {categoryName || "Uncategorized"}
                          </td>

                          {/* Price */}
                          <td className="px-5 py-4">
                            <p className="text-sm font-semibold">
                              {naira.format(Number(product.price))}
                            </p>
                            {product.compare_at_price && (
                              <p className="mt-1 text-xs text-[#71817D] line-through">
                                {naira.format(Number(product.compare_at_price))}
                              </p>
                            )}
                          </td>

                          {/* Stock */}
                          <td className="px-5 py-4">
                            <span
                              className={`text-sm ${
                                product.stock_quantity === 0
                                  ? "text-red-400"
                                  : product.stock_quantity <= 5
                                    ? "text-amber-400"
                                    : "text-[#929E9B]"
                              }`}
                            >
                              {product.stock_quantity} units
                            </span>
                          </td>

                          {/* Status */}
                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1.5 text-[11px] font-medium ${
                                product.is_active
                                  ? "bg-[#C5E879]/10 text-[#C5E879]"
                                  : "bg-white/10 text-[#929E9B]"
                              }`}
                            >
                              {product.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>

                          {/* Product actions */}
<td className="px-5 py-4">
  <div className="flex items-center gap-2">
    {/* Edit product */}
    <Link
      href={`/admin/products/${product.id}/edit`}
      className="rounded-lg border border-[#C5E879]/20 px-3 py-2 text-xs font-medium text-[#C5E879] transition hover:bg-[#C5E879]/10"
    >
      Edit
    </Link>

    {/* View storefront */}
    <Link
      href={`/product/${product.slug}`}
      target="_blank"
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
      aria-label={`View ${product.name}`}
    >
      <ArrowUpRight size={17} />
    </Link>
  </div>
</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <footer className="mt-12 border-t border-white/[0.08] py-6 text-center text-xs text-[#71817D]">
          KARKI Administration · Product catalogue
        </footer>
      </div>
    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
          Loading product catalogue...
        </main>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
