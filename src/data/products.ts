
export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  description: string;
  features: string[];
  specifications: { label: string; value: string }[];
  colors: { name: string; hex: string }[];
  images: string[];
  badge?: string;
  isNew?: boolean;
};

export const products: Product[] = [
  {
    id: "KAR001",
    slug: "awei-t3-earbuds",
    name: "T3 TWS Bluetooth Earbuds",
    brand: "AWEI",
    category: "Audio",
    price: 18500,
    oldPrice: 22000,
    rating: 4.8,
    reviews: 124,
    description:
      "Enjoy your music with compact wireless earbuds designed for everyday listening, calls and entertainment.",
    features: [
      "Wireless Bluetooth connectivity",
      "Compact charging case",
      "Touch control operation",
      "Comfortable in-ear design",
      "Portable everyday listening",
    ],
    specifications: [
      { label: "Brand", value: "AWEI" },
      { label: "Product type", value: "Wireless earbuds" },
      { label: "Connectivity", value: "Bluetooth" },
      { label: "Charging", value: "USB charging case" },
      { label: "Colour", value: "Multiple options" },
    ],
    colors: [
      { name: "Black", hex: "#181818" },
      { name: "White", hex: "#f4f4f4" },
      { name: "Blue", hex: "#244b9b" },
    ],
    images: [
      "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1631867675167-90a456a90863?w=1100&auto=format&fit=crop&q=90",
    ],
    badge: "BESTSELLER",
  },
  {
    id: "KAR002",
    slug: "wireless-headphones",
    name: "Premium Wireless Headphones",
    brand: "AWEI",
    category: "Audio",
    price: 29900,
    rating: 4.6,
    reviews: 86,
    description:
      "Wireless headphones for music, entertainment and comfortable everyday listening.",
    features: [
      "Wireless Bluetooth connection",
      "Comfortable ear cushions",
      "Built for everyday use",
      "Foldable portable design",
    ],
    specifications: [
      { label: "Brand", value: "AWEI" },
      { label: "Type", value: "Over-ear headphones" },
      { label: "Connectivity", value: "Bluetooth" },
      { label: "Use", value: "Music and calls" },
    ],
    colors: [
      { name: "Black", hex: "#181818" },
      { name: "White", hex: "#f4f4f4" },
    ],
    images: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=1100&auto=format&fit=crop&q=90",
    ],
    badge: "POPULAR",
  },
  {
    id: "KAR003",
    slug: "smart-watch-series",
    name: "Smart Watch Series",
    brand: "KARKI SELECT",
    category: "Wearables",
    price: 35000,
    rating: 4.5,
    reviews: 57,
    description:
      "A stylish everyday smartwatch for notifications, activity tracking and convenience.",
    features: [
      "Smartphone notifications",
      "Activity tracking features",
      "Modern watch design",
      "Adjustable wrist strap",
    ],
    specifications: [
      { label: "Type", value: "Smartwatch" },
      { label: "Display", value: "Digital display" },
      { label: "Connectivity", value: "Bluetooth" },
      { label: "Use", value: "Everyday wear" },
    ],
    colors: [
      { name: "Black", hex: "#181818" },
      { name: "Silver", hex: "#b8b8b8" },
    ],
    images: [
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1100&auto=format&fit=crop&q=90",
    ],
    isNew: true,
  },
  {
    id: "KAR004",
    slug: "portable-bluetooth-speaker",
    name: "Portable Bluetooth Speaker",
    brand: "KARKI SELECT",
    category: "Audio",
    price: 27500,
    rating: 4.7,
    reviews: 92,
    description:
      "Take your music with you using this portable Bluetooth speaker for everyday entertainment.",
    features: [
      "Portable compact design",
      "Wireless Bluetooth connection",
      "Rechargeable battery",
      "Suitable for everyday listening",
    ],
    specifications: [
      { label: "Type", value: "Bluetooth speaker" },
      { label: "Connectivity", value: "Bluetooth" },
      { label: "Power", value: "Rechargeable" },
    ],
    colors: [
      { name: "Black", hex: "#181818" },
      { name: "Blue", hex: "#244b9b" },
    ],
    images: [
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=1100&auto=format&fit=crop&q=90",
      "https://images.unsplash.com/photo-1589003077984-894e133dabab?w=1100&auto=format&fit=crop&q=90",
    ],
    isNew: true,
  },
];

export const formatNaira = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

export const getDiscountPercent = (
  price: number,
  oldPrice?: number
): number => {
  if (!oldPrice || oldPrice <= price || oldPrice <= 0) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
};
