"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, Tag, X } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import PromoSlider from "@/components/offers/PromoSlider";
import ProductCard from "@/components/products/ProductCard";
import { getCategories, getProducts } from "@/lib/products";
import type { Product } from "@/data/products";

export default function ShopPage({
  initialSort = "featured",
  showPromoSlider = false,
}: {
  initialSort?: string;
  showPromoSlider?: boolean;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [claimedPromo, setClaimedPromo] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("karki_pending_promo");
      if (saved) setClaimedPromo(saved.trim().toUpperCase());
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadStoreData() {
      try {
        setLoading(true);
        setError(null);

        const [productsData, categoriesData] = await Promise.all([
          getProducts(),
          getCategories(),
        ]);

        if (active) {
          setProducts(productsData);
          setDbCategories(categoriesData);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load products."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStoreData();

    return () => {
      active = false;
    };
  }, []);

  // Build dynamic category pills: "All" + Supabase categories + any assigned product categories
  const categories = useMemo(() => {
    const merged = new Set<string>(dbCategories);

    for (const product of products) {
      if (
        product.category &&
        product.category !== "Uncategorized"
      ) {
        merged.add(product.category);
      }
    }

    return ["All", ...Array.from(merged)];
  }, [dbCategories, products]);

  const clearClaimedPromo = () => {
    setClaimedPromo(null);
    try {
      localStorage.removeItem("karki_pending_promo");
    } catch {
      // Ignore storage errors
    }
  };

  const visibleProducts = useMemo(() => {
    let result = products.filter((product) => {
      const matchesCategory =
        category === "All" ||
        product.category.toLowerCase() === category.toLowerCase();

      const query = search.toLowerCase().trim();

      const matchesSearch =
        product.name.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });

    if (sort === "low") {
      result = [...result].sort((a, b) => a.price - b.price);
    }

    if (sort === "high") {
      result = [...result].sort((a, b) => b.price - a.price);
    }

    if (sort === "new") {
      result = [...result].sort(
        (a, b) => Number(b.isNew) - Number(a.isNew)
      );
    }

    if (sort === "sale") {
      result = [...result].sort(
        (a, b) =>
          Number(Boolean(b.oldPrice)) -
          Number(Boolean(a.oldPrice))
      );
    }

    if (sort === "popular") {
      result = [...result].sort(
        (a, b) => b.reviews - a.reviews
      );
    }

    return result;
  }, [products, category, search, sort]);

  return (
    <>
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <main className="shop-page">
        <section className="shop-heading">
          <div>
            <span className="eyebrow">THE KARKI COLLECTION</span>
            <h1>Find your next favourite.</h1>
            <p>
              Explore gadgets and everyday essentials selected for you.
            </p>
          </div>

          <div className="shop-heading-mark">K.</div>
        </section>

        {showPromoSlider && (
          <PromoSlider onClaimPromo={(code) => setClaimedPromo(code)} />
        )}

        {claimedPromo && (
          <div className="mx-auto mb-6 flex max-w-6xl items-center justify-between gap-3 rounded-2xl border border-[#C5E879]/35 bg-[#C5E879]/10 px-4 py-3 text-xs text-[#C5E879]">
            <div className="flex items-center gap-2.5">
              <Tag size={15} className="shrink-0" />
              <span>
                Promo code{" "}
                <strong className="font-bold tracking-wide">
                  {claimedPromo}
                </strong>{" "}
                unlocked — it will auto-apply when you checkout.
              </span>
            </div>

            <button
              type="button"
              onClick={clearClaimedPromo}
              aria-label="Dismiss promo banner"
              className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <section className="shop-toolbar">
          <div className="shop-search">
            <Search size={18} />

            <input
              placeholder="Search products..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <label className="sort-control">
            <SlidersHorizontal size={16} />

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort products"
            >
              <option value="featured">Featured</option>
              <option value="popular">Most popular</option>
              <option value="new">Newest</option>
              <option value="sale">On sale</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
            </select>
          </label>
        </section>

        <nav className="shop-categories">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={category === item ? "active" : ""}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="catalogue-heading">
          <div>
            <span className="eyebrow">SHOP KARKI</span>
            <h2>
              {category === "All" ? "All products" : category}
            </h2>
          </div>

          {!loading && !error && (
            <span>{visibleProducts.length} products</span>
          )}
        </div>

        {loading ? (
          <div className="empty-catalogue">
            <p>Loading KARKI products...</p>
          </div>
        ) : error ? (
          <div className="empty-catalogue">
            <h3>We couldn&apos;t load the products</h3>
            <p>{error}</p>

            <button onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        ) : visibleProducts.length ? (
          <div className="catalogue-grid">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        ) : (
          <div className="empty-catalogue">
            <Search size={30} />
            <h3>No products found</h3>
            <p>Try a different search or category.</p>

            <button
              onClick={() => {
                setSearch("");
                setCategory("All");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </main>
    </>
  );
}