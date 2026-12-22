
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, ImagePlus, PackagePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { updateProduct } from "./actions";
import ProductImagesManager from "@/components/admin/ProductImagesManager";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

type Category = {
  id: string;
  name: string;
};

function toLines(value: unknown, key?: string) {
  if (!Array.isArray(value)) return "";

  return value
    .map((item) => {
      if (typeof item === "string") return item;

      if (item && typeof item === "object" && key) {
        const record = item as Record<string, unknown>;

        if (key === "specifications") {
          return `${record.label ?? ""}: ${record.value ?? ""}`;
        }

        if (key === "colors") {
          return `${record.name ?? ""}: ${record.hex ?? ""}`;
        }
      }

      return "";
    })
    .filter(Boolean)
    .join("\n");
}

async function EditProductContent({
  params,
  searchParams,
}: PageProps) {
  await connection();

  const { id } = await params;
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

  if (profile?.role !== "admin") redirect("/admin/login");

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (productError) {
    console.error("Product loading error:", productError);
    throw new Error("Unable to load this product.");
  }

  if (!product) notFound();

  const { data: categories, error: categoryError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("is_active", true)
    .order("sort_order");

  const productCategories = (categories ?? []) as Category[];

  const specifications = toLines(
    product.specifications,
    "specifications"
  );

  const colors = toLines(product.colors, "colors");

  const features = toLines(product.features);

  const errorMessages: Record<string, string> = {
    required: "Please complete all required fields.",
    invalid: "Some pricing, stock or rating values are invalid.",
    image: "Every image must have a valid HTTP or HTTPS URL.",
    category: "Please select a valid product category.",
    update: "The product could not be updated. Check that the SKU and slug are unique.",
  };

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
              Edit existing product
            </p>
          </div>
        </header>

        {/* Page introduction */}
        <section className="mt-9">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            PRODUCT MANAGEMENT
          </p>

          <h2 className="mt-2 text-3xl font-semibold">
            Edit product
          </h2>

          <p className="mt-2 text-sm text-[#929E9B]">
            Update the details of {product.name}.
          </p>
        </section>

        {formError && (
          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            {errorMessages[formError] ?? "Something went wrong. Please try again."}
          </div>
        )}

        {categoryError && (
          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            Unable to load product categories: {categoryError.message}
          </div>
        )}

        <form
          action={updateProduct.bind(null, id)}
          className="mt-8 space-y-6"
        >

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
                  defaultValue={product.name ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="SKU / Product code *">
                <input
                  name="sku"
                  required
                  defaultValue={product.sku ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="URL slug">
                <input
                  name="slug"
                  defaultValue={product.slug ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="Brand *">
                <input
                  name="brand"
                  required
                  defaultValue={product.brand ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="Category *">
                <select
                  name="category_id"
                  required
                  defaultValue={product.category_id ?? ""}
                  className={inputStyle}
                >
                  <option value="" disabled>
                    Select a category
                  </option>

                  {productCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Product badge">
                <select
                  name="badge"
                  defaultValue={product.badge ?? ""}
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
                  defaultValue={product.price ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="Comparison price (₦)">
                <input
                  name="compare_at_price"
                  type="number"
                  min="1"
                  step="0.01"
                  defaultValue={product.compare_at_price ?? ""}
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
                  defaultValue={product.stock_quantity ?? 0}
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
                  defaultValue={product.rating ?? 0}
                  className={inputStyle}
                />
              </Field>

              <Field label="Number of reviews">
                <input
                  name="reviews"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={product.reviews ?? 0}
                  className={inputStyle}
                />
              </Field>
            </div>
          </section>

          {/* Description */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 sm:p-7">
            <h3 className="font-semibold">Product description</h3>

            <p className="mt-1 text-xs text-[#929E9B]">
              Update what customers see about this product.
            </p>

            <div className="mt-6 space-y-5">
              <Field label="Short description">
                <textarea
                  name="short_description"
                  rows={2}
                  defaultValue={product.short_description ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="Full description">
                <textarea
                  name="description"
                  rows={5}
                  defaultValue={product.description ?? ""}
                  className={inputStyle}
                />
              </Field>

              <Field label="Product features">
                <textarea
                  name="features"
                  rows={5}
                  defaultValue={features}
                  className={inputStyle}
                />
              </Field>

              <Field label="Specifications">
                <textarea
                  name="specifications"
                  rows={5}
                  defaultValue={specifications}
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
                  Upload new photos from your device, reorder cover images, or paste links.
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <ProductImagesManager
                initialUrls={
                  Array.isArray(product.image_urls) ? product.image_urls : []
                }
              />

              <Field label="Available colours">
                <textarea
                  name="colors"
                  rows={4}
                  defaultValue={colors}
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
                defaultChecked={product.is_active ?? false}
              />

              <Toggle
                name="is_featured"
                label="Featured product"
                description="Mark this product as featured."
                defaultChecked={product.is_featured ?? false}
              />

              <Toggle
                name="is_new"
                label="New arrival"
                description="Display the new arrival label."
                defaultChecked={product.is_new ?? false}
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
              Save changes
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

function EditProductFallback() {
  return (
    <main className="min-h-screen bg-[#0B1519] p-8 text-[#929E9B]">
      Loading product editor...
    </main>
  );
}

export default function EditProductPage(props: PageProps) {
  return (
    <Suspense fallback={<EditProductFallback />}>
      <EditProductContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
