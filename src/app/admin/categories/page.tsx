import Link from "next/link";
import { ArrowLeft, Tags } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CategoriesManager, {
  type CategoryRecord,
} from "@/components/admin/CategoriesManager";

async function AdminCategoriesContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    redirect("/admin/login");
  }

  const [categoriesResult, productsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true }),
    supabase.from("products").select("id, category_id"),
  ]);

  const productCounts = new Map<string, number>();
  for (const product of productsResult.data ?? []) {
    if (product.category_id) {
      productCounts.set(
        product.category_id,
        (productCounts.get(product.category_id) ?? 0) + 1
      );
    }
  }

  const initialCategories: CategoryRecord[] = (
    categoriesResult.data ?? []
  ).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    slug: row.slug ? String(row.slug) : "",
    productCount: productCounts.get(String(row.id)) ?? 0,
  }));

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#121F23] px-3.5 py-2 text-xs font-medium text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#F2F4F1]"
            >
              <ArrowLeft size={15} />
              Dashboard
            </Link>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C5E879]">
                CATALOGUE STRUCTURE
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Categories
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#121F23] px-4 py-2.5">
            <Tags size={16} className="text-[#C5E879]" />
            <span className="text-sm font-semibold">
              {initialCategories.length}
            </span>
            <span className="text-xs text-[#929E9B]">total categories</span>
          </div>
        </header>

        {/* Interactive Category Manager */}
        <CategoriesManager initialCategories={initialCategories} />
      </div>
    </main>
  );
}

export default function AdminCategoriesPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0B1519] p-8 text-[#F2F4F1]">
          <p className="text-sm text-[#929E9B]">Loading categories...</p>
        </main>
      }
    >
      <AdminCategoriesContent />
    </Suspense>
  );
}