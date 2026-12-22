"use client";

import Link from "next/link";
import { Heart, Plus, Tag } from "lucide-react";
import { useStore } from "@/app/providers";
import { useFavorites } from "@/context/FavoritesContext";
import {
  formatNaira,
  getDiscountPercent,
  type Product,
} from "@/data/products";

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useStore();
  const { isFavorite, toggleFavorite } = useFavorites();

  const favorite = isFavorite(product.id);
  const discountPercent = getDiscountPercent(product.price, product.oldPrice);
  const topLabel = product.badge || (product.isNew ? "NEW ARRIVAL" : null);

  return (
    <article className="catalogue-card">
      <Link
        href={`/product/${product.slug}`}
        className="catalogue-image relative"
      >
        {topLabel && <span className="catalogue-badge">{topLabel}</span>}

        {discountPercent > 0 && (
          <span
            className={`pointer-events-none absolute left-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-[#E4F11A]/45 bg-[#090909]/85 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#E4F11A] shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-md ${
              topLabel ? "bottom-2.5" : "top-2.5"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E4F11A]" />
            <span>{discountPercent}% OFF</span>
          </span>
        )}

        <img src={product.images[0]} alt={product.name} />
      </Link>

      <button
        className={`catalogue-favourite ${favorite ? "is-favorite" : ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleFavorite(product.id);
        }}
        aria-label="Toggle favourite"
      >
        <Heart size={17} fill={favorite ? "currentColor" : "none"} />
      </button>

      <div className="catalogue-info">
        <span>{product.brand}</span>

        <Link href={`/product/${product.slug}`}>
          <h3>{product.name}</h3>
        </Link>

        <div className="catalogue-bottom">
          <div>
            <strong>{formatNaira(product.price)}</strong>
            {product.oldPrice && discountPercent > 0 ? (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <del>{formatNaira(product.oldPrice)}</del>
                <span className="inline-flex items-center gap-0.5 rounded-md border border-[#E4F11A]/35 bg-[#E4F11A]/12 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-[#E4F11A]">
                  <Tag size={8} strokeWidth={2.5} />
                  {discountPercent}% OFF
                </span>
              </div>
            ) : (
              product.oldPrice && <del>{formatNaira(product.oldPrice)}</del>
            )}
          </div>

          <button
            className="catalogue-add"
            onClick={() => addToCart(product.id)}
            aria-label={`Add ${product.name} to cart`}
          >
            <Plus size={19} />
          </button>
        </div>
      </div>
    </article>
  );
}