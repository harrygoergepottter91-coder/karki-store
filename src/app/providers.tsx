
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { FavoritesProvider } from "@/context/FavoritesContext";

type Theme = "dark" | "light";

export type CartItem = {
  productId: string;
  quantity: number;
};

function mergeCartItems(items: CartItem[]): CartItem[] {
  const merged = new Map<string, number>();

  for (const item of items) {
    merged.set(
      item.productId,
      (merged.get(item.productId) ?? 0) + item.quantity
    );
  }

  return Array.from(merged, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

type StoreContextType = {
  theme: Theme;
  toggleTheme: () => void;
  cart: CartItem[];
  cartCount: number;
  addToCart: (productId: string, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
};

const StoreContext = createContext<StoreContextType | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Load saved settings and cart once the app opens.
  useEffect(() => {
    const savedTheme = localStorage.getItem("karki-theme");
    const savedCart = localStorage.getItem("karki-cart");

    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
    }

    if (savedCart) {
      try {
        const parsed: unknown = JSON.parse(savedCart);

        if (Array.isArray(parsed)) {
          const validCart = parsed.filter(
            (item): item is CartItem =>
              typeof item?.productId === "string" &&
              typeof item?.quantity === "number" &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0
          );

          setCart(mergeCartItems(validCart));
        }
      } catch {
        localStorage.removeItem("karki-cart");
      }
    }

    setLoaded(true);
  }, []);

  // Save only after the initial loading is complete.
  useEffect(() => {
    if (!loaded) return;

    localStorage.setItem("karki-theme", theme);
  }, [theme, loaded]);

  useEffect(() => {
    if (!loaded) return;

    localStorage.setItem("karki-cart", JSON.stringify(cart));
  }, [cart, loaded]);

  const toggleTheme = () => {
    setTheme((current) =>
      current === "dark" ? "light" : "dark"
    );
  };

  const addToCart = (productId: string, quantity = 1) => {
    if (!productId || !Number.isInteger(quantity) || quantity < 1) {
      return;
    }

    setCart((current) => {
      return mergeCartItems([...current, { productId, quantity }]);
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) {
      return;
    }

    setCart((current) =>
      current.map((item) =>
        item.productId === productId
          ? { ...item, quantity }
          : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((current) =>
      current.filter((item) => item.productId !== productId)
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <StoreContext.Provider
      value={{
        theme,
        toggleTheme,
        cart,
        cartCount,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      <div className="site" data-theme={theme}>
        <FavoritesProvider>{children}</FavoritesProvider>
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);

  if (!context) {
    throw new Error("useStore must be used inside StoreProvider");
  }

  return context;
}
