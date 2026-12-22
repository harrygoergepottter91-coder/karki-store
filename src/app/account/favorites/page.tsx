"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ChevronLeft, ShoppingBag } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import ProductCard from "@/components/products/ProductCard";
import { useFavorites } from "@/context/FavoritesContext";
import { getProducts } from "@/lib/products";
import type { Product } from "@/data/products";

export default function FavoritesPage() {
  const { favorites } = useFavorites();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        await new Promise((resolve) => setTimeout(resolve, 200));

        const allProducts = await getProducts();
        const liked = allProducts.filter((p) => favorites.includes(p.id));
        setProducts(liked);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [favorites]);

  return (
    <>
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <main className="shop-page">
        <div style={{ padding: "20px 16px 10px" }}>
          <Link
            href="/account"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "14px",
              color: "#a3a3a3",
              marginBottom: "16px",
            }}
          >
            <ChevronLeft size={16} />
            Back to Account
          </Link>

          <div className="eyebrow">YOUR COLLECTION</div>
          <h1 className="cart-page-title">Favourites</h1>
          <p style={{ color: "#a3a3a3", marginTop: "6px" }}>
            Products you’ve saved for later.
          </p>
        </div>

        {loading ? (
          <div className="empty-catalogue">
            <p>Loading your favourites...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="empty-catalogue">
            <Heart size={32} />
            <h3 style={{ marginTop: "12px" }}>No favourites yet</h3>
            <p>Tap the heart on any product to save it here.</p>
            <Link
              href="/shop"
              className="account-primary-button"
              style={{
                marginTop: "20px",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <ShoppingBag size={18} />
              Explore products
            </Link>
          </div>
        ) : (
          <div className="catalogue-grid" style={{ padding: "0 16px 40px" }}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}