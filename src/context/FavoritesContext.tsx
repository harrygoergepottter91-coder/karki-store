"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";

type FavoritesContextType = {
  favorites: string[]; // array of product IDs
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => Promise<void>;
  loading: boolean;
};

const FavoritesContext = createContext<FavoritesContextType | undefined>(
  undefined
);

const LOCAL_STORAGE_KEY = "karki_favorites";

function getLocalFavorites(): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(LOCAL_STORAGE_KEY) || "[]"
    );
    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  // Load favorites
  const loadFavorites = useCallback(async () => {
    setLoading(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setFavorites(getLocalFavorites());
        return;
      }

      const { data, error } = await supabase
        .from("favorites")
        .select("product_id")
        .eq("user_id", session.user.id);

      if (error) {
        console.warn("Favorites sync skipped:", error.message);
        return;
      }

      const ids = (data ?? []).map(
        (item: { product_id: string }) => item.product_id
      );
      setFavorites(ids);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Keep the current favorites if the network is temporarily unavailable.
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadFavorites();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadFavorites();
    });

    return () => subscription.unsubscribe();
  }, [loadFavorites, supabase]);

  const isFavorite = (productId: string) => {
    return favorites.includes(productId);
  };

  const toggleFavorite = async (productId: string) => {
    console.log("toggleFavorite called with:", productId);

    if (!productId) {
      console.error("No productId provided");
      return;
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      console.error("Unable to read Supabase session:", sessionError);
      return;
    }

    console.log("Current session:", session?.user?.id || "No user (guest)");

    const currentlyFavorite = favorites.includes(productId);
    let updated: string[];

    if (currentlyFavorite) {
      updated = favorites.filter((id) => id !== productId);
    } else {
      updated = [...favorites, productId];
    }

    // Optimistic update
    setFavorites(updated);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    console.log("Updated local favorites:", updated);

    // If logged in → also update Supabase
    if (session?.user) {
      try {
        if (currentlyFavorite) {
          const { error } = await supabase
            .from("favorites")
            .delete()
            .eq("user_id", session.user.id)
            .eq("product_id", productId);

          if (error) throw error;
          console.log("Deleted from Supabase");
        } else {
          const { error } = await supabase.from("favorites").insert({
            user_id: session.user.id,
            product_id: productId,
          });

          if (error) throw error;
          console.log("Inserted into Supabase successfully");
        }
      } catch (error) {
        const errorDetails =
          typeof error === "object" && error !== null
            ? {
                message: "message" in error ? error.message : undefined,
                details: "details" in error ? error.details : undefined,
                code: "code" in error ? error.code : undefined,
              }
            : { message: String(error) };

        console.error("Supabase favorite error:", errorDetails);
        // Revert on error
        setFavorites(favorites);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(favorites));
      }
    }
  };

  return (
    <FavoritesContext.Provider
      value={{ favorites, isFavorite, toggleFavorite, loading }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
}