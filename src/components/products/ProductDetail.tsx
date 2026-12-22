
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Heart,
  Star,
  ShoppingBag,
  Plus,
  Minus,
  ChevronRight,
  Check,
  Tag,
} from "lucide-react";
import { useStore } from "@/app/providers";
import { useFavorites } from "@/context/FavoritesContext";
import {
  formatNaira,
  getDiscountPercent,
  type Product,
} from "@/data/products";

export default function ProductDetail({ product }: { product: Product }) {
  const { addToCart } = useStore();
  const { isFavorite, toggleFavorite } = useFavorites();

  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState(product.colors[0]);
  const [quantity, setQuantity] = useState(1);
  const favorite = isFavorite(product.id);
  const [added, setAdded] = useState(false);
  const discountPercent = getDiscountPercent(product.price, product.oldPrice);

  function handleAddToCart() {
    addToCart(product.id, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  }

  function handleBuyNow() {
    addToCart(product.id, quantity);
    window.location.href = "/cart";
  }

  return (
    <main className="product-page">
      <div className="breadcrumbs">
        <Link href="/">Home</Link>
        <ChevronRight size={13} />
        <Link href="/shop">Catalogue</Link>
        <ChevronRight size={13} />
        <span>{product.brand}</span>
        <ChevronRight size={13} />
        <strong>{product.name}</strong>
      </div>

      <div className="product-layout">
        <section className="gallery-panel">
          <div className="gallery-main relative">
            {product.badge && (
              <span className="detail-badge">{product.badge}</span>
            )}

            {discountPercent > 0 && (
              <span
                className={`pointer-events-none absolute left-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#E4F11A]/45 bg-[#090909]/85 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#E4F11A] shadow-lg backdrop-blur-md ${
                  product.badge ? "bottom-3.5" : "top-3.5"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E4F11A]" />
                <span>{discountPercent}% OFF</span>
              </span>
            )}

            <button
              type="button"
              className={`detail-favorite ${favorite ? "active" : ""}`}
              onClick={() => toggleFavorite(product.id)}
              aria-label="Toggle favourite"
              aria-pressed={favorite}
            >
              <Heart
                size={20}
                fill={favorite ? "currentColor" : "none"}
              />
            </button>

            <img
              key={activeImage}
              src={product.images[activeImage]}
              alt={`${product.name} image ${activeImage + 1}`}
            />
          </div>

          <div className="gallery-thumbnails">
            {product.images.map((image, index) => (
              <button
                key={image}
                className={activeImage === index ? "selected" : ""}
                onClick={() => setActiveImage(index)}
                aria-label={`View product image ${index + 1}`}
              >
                <img src={image} alt="" />
              </button>
            ))}
          </div>

          <div className="colour-section">
            <div className="colour-heading">
              <span>SELECT COLOUR</span>
              <strong>{selectedColor.name}</strong>
            </div>

            <div className="colour-options">
              {product.colors.map((color) => (
                <button
                  key={color.name}
                  className={selectedColor.name === color.name ? "chosen" : ""}
                  onClick={() => setSelectedColor(color)}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                  aria-label={`Select ${color.name}`}
                >
                  {selectedColor.name === color.name && (
                    <Check size={15} color={color.hex === "#f4f4f4" ? "#111" : "#fff"} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="product-information">
          <span className="detail-brand">{product.brand}</span>
          <h1>{product.name}</h1>

          <div className="rating-row">
            <span className="rating-stars">
              <Star size={14} fill="currentColor" />
              {product.rating}
            </span>
            <span>{product.reviews.toLocaleString()} reviews</span>
          </div>

          <p className="detail-description">{product.description}</p>

          <div className="detail-price flex flex-wrap items-center gap-2.5">
            <strong>{formatNaira(product.price)}</strong>
            {product.oldPrice && (
              <del>{formatNaira(product.oldPrice)}</del>
            )}
            {discountPercent > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E4F11A]/40 bg-[#E4F11A]/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#E4F11A]">
                <Tag size={11} strokeWidth={2.5} />
                {discountPercent}% OFF
              </span>
            )}
          </div>

          {product.oldPrice && discountPercent > 0 && (
            <span className="discount-note">
              Save {formatNaira(product.oldPrice - product.price)} ({discountPercent}% off)
            </span>
          )}

          <div className="features-block">
            <h2>Key features</h2>
            <ul>
              {product.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>

          <div className="quantity-block">
            <span>Quantity</span>
            <div className="quantity-control">
              <button
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={15} />
              </button>
              <strong>{quantity}</strong>
              <button
                onClick={() => setQuantity((value) => value + 1)}
                aria-label="Increase quantity"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="purchase-actions">
            <button className="buy-now" onClick={handleBuyNow}>
              Buy Now
              <ChevronRight size={18} />
            </button>

            <button className="add-to-cart" onClick={handleAddToCart}>
              {added ? <Check size={18} /> : <ShoppingBag size={18} />}
              {added ? "Added to Cart" : "Add to Cart"}
            </button>
          </div>

          <div className="product-assurance">
            <span>✓ Quality checked</span>
            <span>✓ Secure payment</span>
            <span>✓ Delivery available</span>
          </div>
        </section>
      </div>

      <section className="specifications-section">
        <div>
          <span className="eyebrow">PRODUCT INFORMATION</span>
          <h2>Specifications</h2>
        </div>

        <div className="specification-list">
          {product.specifications.map((specification) => (
            <div className="specification-row" key={specification.label}>
              <span>{specification.label}</span>
              <strong>{specification.value}</strong>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
