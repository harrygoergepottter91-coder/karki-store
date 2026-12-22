"use client";

import { Heart } from "lucide-react";
import { useFavorites } from "@/context/FavoritesContext";

type Props = {
  productId: string;
  className?: string;
  size?: number;
};

export default function FavoriteButton({
  productId,
  className = "",
  size = 20,
}: Props) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(productId);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(productId);
      }}
      className={`transition-all duration-200 ${
        active ? "text-red-500" : "text-neutral-400 hover:text-red-400"
      } ${className}`}
      aria-label={active ? "Remove from favorites" : "Add to favorites"}
    >
      <Heart
        size={size}
        fill={active ? "currentColor" : "none"}
        strokeWidth={1.8}
      />
    </button>
  );
}