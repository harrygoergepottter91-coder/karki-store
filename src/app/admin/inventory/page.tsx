
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Boxes,
  Package,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { updateStock } from "./actions";

type InventoryPageProps = {
  searchParams: Promise<{
    q?: string;
    updated?: string;
    error?: string;
  }>;
};

async function InventoryContent({ searchParams }: InventoryPageProps) {
  await connection();

  const params = await searchParams;
  const searchQuery = params.q?.trim() ?? "";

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

  const { data: products, error } = await supabase
    .from("products")
    .select(
      "id, sku, name, brand, price, stock_quantity, image_urls, is_active"
    )
    .order("name", { ascending: true });

  if (error) {
    console.error("Inventory loading error:", error);
  }

  const productList = products ?? [];

  const totalProducts = productList.length;

  const lowStock = productList.filter(
    (product) =>
      product.stock_quantity > 0 && product.stock_quantity <= 5
  ).length;

  const outOfStock = productList.filter(
    (product) => product.stock_quantity === 0
  ).length;

  const healthyStock = productList.filter(
    (product) => product.stock_quantity > 5
  ).length;

  const filteredProducts = searchQuery
    ? productList.filter((product) => {
        const name = product.name?.toLowerCase() ?? "";
        const sku = product.sku?.toLowerCase() ?? "";
        const query = searchQuery.toLowerCase();

        return name.includes(query) || sku.includes(query);
      })
    : productList;

  const inputStyle =
    "w-24 rounded-lg border border-[#26363A] bg-[#18262B] px-3 py-2 text-sm text-[#F2F4F1] outline-none transition focus:border-[#C5E879]";

  return (
    <main className="min-h-screen bg-[#0B1519] px-4 py-8 text-[#F2F4F1] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/admin"
            className="mb-6 inline-flex items-center gap-2 text-sm text-[#929E9B] transition hover:text-[#C5E879]"
          >
            <ArrowLeft size={16} />
            Back to dashboard
          </Link>

          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2 text-[#C5E879]">
                <Boxes size={20} />
                <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                  Inventory control
                </span>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Stock Management
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-[#929E9B]">
                Monitor your product quantities and keep your KARKI inventory
                up to date.
              </p>
            </div>

            <Link
              href="/admin/products/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C5E879] px-5 py-3 text-sm font-semibold text-[#142019] transition hover:bg-[#d5f293]"
            >
              <Package size={17} />
              Add new product
            </Link>
          </div>
        </div>

        {/* Summary cards */}
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryCard
            label="Total products"
            value={totalProducts}
            icon={<Package size={19} />}
            color="text-[#C5E879]"
          />

          <SummaryCard
            label="Healthy stock"
            value={healthyStock}
            icon={<CheckCircle2 size={19} />}
            color="text-[#C5E879]"
          />

          <SummaryCard
            label="Low stock"
            value={lowStock}
            icon={<AlertTriangle size={19} />}
            color="text-amber-400"
          />

          <SummaryCard
            label="Out of stock"
            value={outOfStock}
            icon={<Boxes size={19} />}
            color="text-red-400"
          />
        </div>

        {/* Notifications */}
        {params.updated === "1" && (
          <div className="mb-6 rounded-xl border border-[#C5E879]/20 bg-[#C5E879]/10 px-4 py-3 text-sm text-[#C5E879]">
            Stock quantity updated successfully.
          </div>
        )}

        {params.error && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {params.error === "required"
              ? "Please enter a stock quantity."
              : params.error === "invalid"
                ? "Stock quantity must be a whole number greater than or equal to zero."
                : "Unable to update stock. Please try again."}
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            There was a problem loading your inventory. Please refresh the page.
          </div>
        )}

        {/* Search */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Product inventory</h2>
            <p className="mt-1 text-xs text-[#929E9B]">
              {filteredProducts.length} of {totalProducts} products displayed
            </p>
          </div>

          <form
            action="/admin/inventory"
            method="GET"
            className="flex w-full gap-2 sm:max-w-sm"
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
                placeholder="Search name or SKU..."
                className="w-full rounded-xl border border-[#26363A] bg-[#121F23] py-3 pl-10 pr-3 text-sm text-[#F2F4F1] outline-none transition placeholder:text-[#687572] focus:border-[#C5E879]/60"
              />
            </div>

            <button
              type="submit"
              className="rounded-xl border border-[#26363A] bg-[#18262B] px-4 text-sm font-medium transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
            >
              Search
            </button>

            {searchQuery && (
              <Link
                href="/admin/inventory"
                className="flex items-center justify-center rounded-xl border border-[#26363A] px-3 text-[#929E9B] transition hover:text-white"
                aria-label="Clear search"
              >
                <RefreshCw size={16} />
              </Link>
            )}
          </form>
        </div>

        {/* Inventory table */}
        <div className="overflow-hidden rounded-2xl border border-[#26363A] bg-[#121F23]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead>
                <tr className="border-b border-[#26363A] bg-[#18262B]/70">
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    Product
                  </th>
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    SKU
                  </th>
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    Price
                  </th>
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    Current stock
                  </th>
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    Stock status
                  </th>
                  <th className="px-5 py-4 text-xs font-medium uppercase tracking-wider text-[#929E9B]">
                    Update quantity
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#26363A]">
                {filteredProducts.map((product) => {
                  const quantity = product.stock_quantity ?? 0;

                  const stockStatus =
                    quantity === 0
                      ? {
                          label: "Out of stock",
                          style: "border-red-500/20 bg-red-500/10 text-red-400",
                        }
                      : quantity <= 5
                        ? {
                            label: "Low stock",
                            style:
                              "border-amber-500/20 bg-amber-500/10 text-amber-400",
                          }
                        : {
                            label: "In stock",
                            style:
                              "border-[#C5E879]/20 bg-[#C5E879]/10 text-[#C5E879]",
                          };

                  const imageUrl = product.image_urls?.[0];

                  return (
                    <tr
                      key={product.id}
                      className="transition hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#26363A] bg-[#18262B]">
                            {imageUrl ? (
                              <Image
                                src={imageUrl}
                                alt={product.name}
                                fill
                                unoptimized
                                sizes="48px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#929E9B]">
                                <Package size={19} />
                              </div>
                            )}
                          </div>

                          <div>
                            <p className="max-w-[220px] truncate text-sm font-medium text-[#F2F4F1]">
                              {product.name}
                            </p>
                            <p className="mt-1 text-xs text-[#929E9B]">
                              {product.brand || "KARKI"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-xs text-[#929E9B]">
                        {product.sku || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm font-medium">
                        ₦{Number(product.price).toLocaleString("en-NG")}
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-lg font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <span className="ml-1 text-xs text-[#929E9B]">
                          units
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-medium ${stockStatus.style}`}
                        >
                          {stockStatus.label}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <form
                          action={updateStock}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="hidden"
                            name="product_id"
                            value={product.id}
                          />

                          <input
                            type="number"
                            name="stock_quantity"
                            min="0"
                            step="1"
                            required
                            defaultValue={quantity}
                            className={inputStyle}
                            aria-label={`New stock quantity for ${product.name}`}
                          />

                          <button
                            type="submit"
                            className="rounded-lg bg-[#C5E879] px-3 py-2 text-xs font-semibold text-[#142019] transition hover:bg-[#d5f293]"
                          >
                            Save
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredProducts.length === 0 && (
            <div className="px-6 py-16 text-center">
              <Package
                size={30}
                className="mx-auto mb-3 text-[#687572]"
              />
              <h3 className="text-sm font-semibold">
                No products found
              </h3>
              <p className="mt-2 text-xs text-[#929E9B]">
                Try another product name or SKU.
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 text-xs leading-5 text-[#687572]">
          Low stock is currently defined as 5 units or fewer. Saving a quantity
          replaces the product&apos;s current stock with the new number.
        </p>
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-[#26363A] bg-[#121F23] p-4 sm:p-5">
      <div className={`mb-4 ${color}`}>{icon}</div>
      <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-[#929E9B] sm:text-sm">{label}</p>
    </div>
  );
}

export default function InventoryPage(props: InventoryPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] px-6 py-12 text-[#929E9B]">
          Loading inventory...
        </main>
      }
    >
      <InventoryContent {...props} />
    </Suspense>
  );
}
