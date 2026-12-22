"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ShoppingBag,
  Sun,
  Moon,
  Menu,
  X,
  UserRound,
  House,
  Tag,
  Package,
} from "lucide-react";
import { useStore } from "@/app/providers";
import KarkiAssistant from "@/components/ai/KarkiAssistant";
import {
  KarkiLogoAnimated,
  KarkyAiAnimated,
} from "@/components/layout/AnimatedBrandMarks";

const menuItems = [
  { href: "/shop", label: "Home / Shop", icon: House },
  { href: "/offers", label: "Offers", icon: Tag },
  { href: "/shop?sort=popular", label: "Bestsellers", icon: null },
  { href: "/shop?sort=sale", label: "Sale", icon: null },
  { href: "/shop?sort=new", label: "New Arrivals", icon: null },
  { href: "/cart", label: "Cart", icon: ShoppingBag },
  { href: "/account", label: "Account", icon: UserRound },
  { href: "/account/orders", label: "My Orders", icon: Package },
];

export default function Navbar() {
  const { theme, toggleTheme, cartCount } = useStore();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setAiOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
        <Link href="/" className="flex items-center">
          <KarkiLogoAnimated />
        </Link>

        <nav className="nav-links">
          <Link href="/shop" className="nav-catalogue">
            <Menu size={15} />
            Catalogue
          </Link>
          <Link href="/shop?sort=popular">Bestsellers</Link>
          <Link href="/shop?sort=sale">Sale</Link>
          <Link href="/shop?sort=new">New Arrivals</Link>
        </nav>

        <div className="nav-actions">
          <KarkyAiAnimated onClick={() => setAiOpen(true)} />

          <Link href="/shop" className="nav-icon" aria-label="Search">
            <Search size={19} />
          </Link>

          <Link href="/cart" className="nav-cart" aria-label="Cart">
            <ShoppingBag size={19} />
            <span>Cart</span>
            {cartCount > 0 && <small>{cartCount}</small>}
          </Link>

          <Link
            href="/account"
            className="nav-icon desktop-only"
            aria-label="Account"
          >
            <UserRound size={19} />
          </Link>

          <button
            className="nav-icon theme-switch"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <button
            className="burger-btn"
            onClick={() => setIsOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setIsOpen(false)}
            />

            {/* Side Drawer */}
            <motion.aside
              className="side-drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "spring",
                stiffness: 320,
                damping: 32,
              }}
            >
              <div className="drawer-header">
                <span className="drawer-title">Menu</span>
                <button
                  className="drawer-close"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close menu"
                >
                  <X size={22} />
                </button>
              </div>

              <nav className="drawer-nav">
                {menuItems.map((item, index) => {
                  const Icon = item.icon;
                  const isCart = item.href === "/cart";

                  return (
                    <motion.div
                      key={item.href + item.label}
                      initial={{ opacity: 0, x: -18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.07 + index * 0.04,
                        duration: 0.32,
                        ease: [0.25, 0.1, 0.25, 1],
                      }}
                    >
                      <Link href={item.href} className="drawer-link">
                        {Icon && <Icon size={18} />}
                        <span>
                          {item.label}
                          {isCart && cartCount > 0 && ` (${cartCount})`}
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </nav>

              <motion.div
                className="drawer-footer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
              >
                <p>KARKI — Smart Finds. Better Prices.</p>
              </motion.div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <KarkiAssistant open={aiOpen} onClose={() => setAiOpen(false)} />
    </>
  );
}