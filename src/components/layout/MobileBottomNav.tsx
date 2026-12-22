"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Tag, ShoppingCart, UserRound } from "lucide-react";
import { useStore } from "@/app/providers";

const navigation = [
  { label: "Home", href: "/shop", icon: House },
  { label: "Offers", href: "/offers", icon: Tag },
  { label: "Cart", href: "/cart", icon: ShoppingCart },
  { label: "Account", href: "/account", icon: UserRound },
];

const HIDDEN_ROUTES = ["/", "/splash", "/onboarding", "/welcome", "/admin"];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount } = useStore();

  const shouldHide =
    !pathname ||
    HIDDEN_ROUTES.some(
      (route) =>
        pathname === route ||
        (route !== "/" && pathname.startsWith(`${route}/`))
    );

  if (shouldHide) return null;

  return (
    <nav className="mobile-bottom-sheet" aria-label="Mobile navigation">
      <div className="bottom-sheet-handle" />

      <div className="bottom-sheet-content">
        {navigation.map(({ label, href, icon: Icon }) => {
          const isActive =
            pathname === href ||
            (href === "/shop" &&
              (pathname === "/" || pathname.startsWith("/shop")));

          const isCart = href === "/cart";

          return (
            <Link
              key={label}
              href={href}
              className={`bottom-sheet-item ${isActive ? "active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              <span className="bottom-sheet-icon-wrapper">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
                {isCart && cartCount > 0 && (
                  <span className="bottom-sheet-badge">
                    {cartCount > 9 ? "9+" : cartCount}
                  </span>
                )}
              </span>
              <span className="bottom-sheet-label">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
