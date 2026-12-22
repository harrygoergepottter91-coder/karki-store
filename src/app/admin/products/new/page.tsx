
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, ImagePlus, PackagePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { createProduct } from "./actions";
import ProductImagesManager from "@/components/admin/ProductImagesManager";

type PageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

async function NewProductContent({ searchParams }: PageProps) {
  await connection();

  const { error: formError } = await searchParams;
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

  if (profile?.role !== "admin") {
    redirect("/admin/login");
  }

  const { data: categories, error: categoryError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("is_active", true)
    .order("sort_order");

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-5xl px-5 py-7 sm:px-8">

        {/* Header */}
        <header className="flex items-center gap-4 border-b border-white/[0.08] pb-6">
          <Link
            href="/admin/products"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-[#929E9B] hover:border-[#C5E879]/40 hover:text-[#C5E879]"
          >
            <ArrowLeft size={19} />
          </Link>

          <div>
            <h1 className="text-2xl font-bold">
              KARKI<span className="text-[#C5E879]">.</span>
            </h1>
            <p className="text-xs text-[#929E9B]">
              Add a new product
            </p>
          </div>
        </header>

        <section className="mt-9">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            PRODUCT MANAGEMENT
          </p>
          <h2 className="mt-2 text-3xl font-semibold">
            Create product
          </h2>
          <p className="mt-2 text-sm text-[#929E9B]">
            Add a new item to your KARKI catalogue.
          </p>
        </section>

        {formError && (
          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            {formError}
          </div>
        )}

        {categoryError && (
          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            Unable to load product categories: {categoryError.message}
          </div>
        )}

        <form action={createProduct} className="mt-8 space-y-6">

          {/* Basic information */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <PackagePlus className="text-[#C5E879]" size={21} />
              <div>
                <h3 className="font-semibold">Basic information</h3>
                <p className="text-xs text-[#929E9B]">
                  Product identity and classification
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Product name *">
                <input
                  name="name"
                  required
                  placeholder="e.g. Wireless Bluetooth Earbuds"
                  className={inputStyle}
                />
              </Field>

              <Field label="SKU / Product code *">
                <input
                  name="sku"
                  required
                  placeholder="e.g. KAR005"
                  className={inputStyle}
                />
              </Field>

              <Field label="URL slug">
                <input
                  name="slug"
                  placeholder="Automatically generated from product name"
                  className={inputStyle}
                />
              </Field>

              <Field label="Brand *">
                <input
                  name="brand"
                  required
                  placeholder="e.g. AWEI"
                  className={inputStyle}
                />
              </Field>

              <Field label="Category *">
                <select
                  name="category_id"
                  required
                  defaultValue=""
                  className={inputStyle}
                >
                  <option value="" disabled>
                    Select a category
                  </option>

                  {(categories ?? []).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Product badge">
                <select
                  name="badge"
                  defaultValue=""
                  className={inputStyle}
                >
                  <option value="">No badge</option>
                  <option value="BESTSELLER">Bestseller</option>
                  <option value="POPULAR">Popular</option>
                  <option value="LIMITED OFFER">Limited offer</option>
                  <option value="SALE">Sale</option>
                </select>
              </Field>
            </div>
          </section>

          {/* Pricing and stock */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <h3 className="font-semibold">Pricing & inventory</h3>
            <p className="mt-1 text-xs text-[#929E9B]">
              All prices are in Nigerian Naira (₦).
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Field label="Selling price (₦) *">
                <input
                  name="price"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder="18500"
                  className={inputStyle}
                />
              </Field>

              <Field label="Comparison price (₦)">
                <input
                  name="compare_at_price"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="22000"
                  className={inputStyle}
                />
              </Field>

              <Field label="Stock quantity *">
                <input
                  name="stock_quantity"
                  type="number"
                  min="0"
                  step="1"
                  required
                  defaultValue="0"
                  className={inputStyle}
                />
              </Field>

              <Field label="Rating (0–5)">
                <input
                  name="rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  defaultValue="0"
                  className={inputStyle}
                />
              </Field>

              <Field label="Number of reviews">
                <input
                  name="reviews"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue="0"
                  className={inputStyle}
                />
              </Field>
            </div>
          </section>

          {/* Description */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <h3 className="font-semibold">Product description</h3>
            <p className="mt-1 text-xs text-[#929E9B]">
              Tell customers what makes this product useful.
            </p>

            <div className="mt-6 space-y-5">
              <Field label="Short description">
                <textarea
                  name="short_description"
                  rows={2}
                  placeholder="A short introduction to the product..."
                  className={inputStyle}
                />
              </Field>

              <Field label="Full description">
                <textarea
                  name="description"
                  rows={5}
                  placeholder="Write the full product description..."
                  className={inputStyle}
                />
              </Field>

              <Field label="Product features">
                <textarea
                  name="features"
                  rows={5}
                  placeholder={"Enter one feature per line:\nWireless Bluetooth connectivity\nCompact charging case\nTouch control operation"}
                  className={inputStyle}
                />
              </Field>

              <Field label="Specifications">
                <textarea
                  name="specifications"
                  rows={5}
                  placeholder={"Enter one specification per line:\nBrand: AWEI\nConnectivity: Bluetooth\nCharging: USB"}
                  className={inputStyle}
                />
              </Field>
            </div>
          </section>

          {/* Images and colours */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <ImagePlus size={21} className="text-[#C5E879]" />
              <div>
                <h3 className="font-semibold">Images & colours</h3>
                <p className="text-xs text-[#929E9B]">
                  Upload photos from your device or paste image links.
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <ProductImagesManager />

              <Field label="Available colours">
                <textarea
                  name="colors"
                  rows={4}
                  placeholder={"Enter one colour per line:\nBlack: #181818\nWhite: #f4f4f4\nBlue: #244b9b"}
                  className={inputStyle}
                />
              </Field>
            </div>
          </section>

          {/* Visibility */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <h3 className="font-semibold">Store visibility</h3>
            <p className="mt-1 text-xs text-[#929E9B]">
              Choose how this product appears in your store.
            </p>

            <div className="mt-6 space-y-4">
              <Toggle
                name="is_active"
                label="Active product"
                description="Allow customers to see this product in the catalogue."
                defaultChecked
              />

              <Toggle
                name="is_featured"
                label="Featured product"
                description="Mark this product as featured."
              />

              <Toggle
                name="is_new"
                label="New arrival"
                description="Display the new arrival label."
              />
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 pb-10 sm:flex-row sm:justify-end">
            <Link
              href="/admin/products"
              className="rounded-xl border border-white/10 px-6 py-3 text-center text-sm text-[#929E9B] hover:bg-white/5"
            >
              Cancel
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-[#C5E879] px-8 py-3 text-sm font-semibold text-[#0B1519] transition hover:bg-[#d4f294]"
            >
              Save product
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

const inputStyle =
  "w-full rounded-xl border border-[#26363A] bg-[#18262B] px-4 py-3 text-sm text-[#F2F4F1] outline-none placeholder:text-[#71817D] focus:border-[#C5E879]";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-[#D8DEDA]">
        {label}
      </span>
      {children}
    </label>
  );
}

function Toggle({
  name,
  label,
  description,
  defaultChecked = false,
}: {
  name: string;
  label: string;
  description: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-1 h-4 w-4 accent-[#C5E879]"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="mt-1 block text-xs text-[#929E9B]">
          {description}
        </span>
      </span>
    </label>
  );
}

export default function NewProductPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
          Loading product form...
        </main>
      }
    >
      <NewProductContent searchParams={props.searchParams} />
    </Suspense>
  );
}
