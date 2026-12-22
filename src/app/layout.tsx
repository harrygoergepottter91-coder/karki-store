
import type { Metadata } from "next";
import { Arimo, Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "./providers";
import AmbientBackground from "@/components/layout/AmbientBackground";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import { Suspense } from "react";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
});

const arimo = Arimo({
  subsets: ["latin"],
  variable: "--font-arimo",
});

export const metadata: Metadata = {
  title: "KARKI | Smart Finds. Better Prices.",
  description:
    "Discover affordable gadgets, electronics and everyday essentials at KARKI.",
  icons: {
    icon: [{ url: "/images/karky-icon.svg?v=2", type: "image/svg+xml" }],
    shortcut: "/images/karky-icon.svg?v=2",
    apple: "/images/karky-icon.svg?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${interTight.variable} ${arimo.variable}`}
    >
      <body>
        <StoreProvider>
          <AmbientBackground />
          <div className="relative z-10 min-h-screen">
            {children}
            <Suspense fallback={null}>
              <MobileBottomNav />
            </Suspense>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
