
"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  UserRound,
  Settings,
  Package,
  Heart,
  MapPin,
  Share2,
  ChevronDown,
  ChevronRight,
  LogOut,
  ShoppingBag,
  Loader2,
  AlertCircle,
  Copy,
  Truck,
  CreditCard,
  Headphones,
} from "lucide-react";

import Navbar from "@/components/layout/Navbar";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
};

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  delivery_method: string;
  delivery_address: string | null;
  delivery_city: string | null;
  delivery_state: string | null;
  payment_method: string | null;
  order_status: string;
  payment_status: string;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  created_at: string;
};

type Address = {
  id: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  country: string;
  is_default: boolean;
};

const formatNaira = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const readableStatus = (status: string) =>
  (status || "processing")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function AccountPage() {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const user = session?.user ?? null;

      if (!user) {
        setProfile(null);
        setUserEmail("");
        setOrders([]);
        setAddresses([]);
        setLoading(false);
        return;
      }

      setUserEmail(user.email || "");

      const [profileResult, ordersResult, addressesResult] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, email, full_name, phone, avatar_url")
            .eq("id", user.id)
            .maybeSingle(),

          supabase
            .from("orders")
            .select(
              "id, order_number, customer_name, customer_email, delivery_method, delivery_address, delivery_city, delivery_state, payment_method, order_status, payment_status, subtotal, delivery_fee, total_amount, created_at"
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),

          supabase
            .from("customer_addresses")
            .select(
              "id, full_name, phone, address_line, city, state, country, is_default"
            )
            .eq("user_id", user.id)
            .order("is_default", { ascending: false }),
        ]);

      if (profileResult.error) throw profileResult.error;
      if (ordersResult.error) throw ordersResult.error;
      if (addressesResult.error) throw addressesResult.error;

      setProfile(profileResult.data);
      setOrders((ordersResult.data || []) as Order[]);
      setAddresses((addressesResult.data || []) as Address[]);
    } catch (err) {
      console.error("Account loading error:", err);
      setError("We couldn't load your account. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadAccount();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadAccount();
    });

    return () => subscription.unsubscribe();
  }, [loadAccount, supabase.auth]);

  const handleSignOut = async () => {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();

    if (error) {
      setError("Unable to sign out. Please try again.");
      setSigningOut(false);
      return;
    }

    window.location.href = "/account";
  };

  const copyFallback = (text: string) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  };

  const handleShare = async () => {
    const shopUrl = window.location.origin;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: "KARKI Stores",
          text: "Discover affordable everyday gadgets and more at KARKI.",
          url: shopUrl,
        });
        return;
      }

      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shopUrl);
      } else {
        copyFallback(shopUrl);
      }

      setShareMessage("Shop link copied!");
      setTimeout(() => setShareMessage(""), 2500);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      try {
        copyFallback(shopUrl);
        setShareMessage("Shop link copied!");
      } catch {
        setShareMessage("Couldn't share the link. Please try again.");
      }
      setTimeout(() => setShareMessage(""), 2500);
    }
  };

  const displayName =
    profile?.full_name?.trim() ||
    userEmail.split("@")[0] ||
    "KARKI Customer";

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <>
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <main className="shop-page account-page">
        <div className="account-heading">
          <div>
            <span className="eyebrow">WELCOME TO KARKI</span>
            <h1 className="cart-page-title">Your account</h1>
            <p className="account-subtitle">
              Your personal space for everything KARKI.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="account-loading">
            <Loader2 className="animate-spin" size={25} />
            <span>Loading your account...</span>
          </div>
        ) : error ? (
          <div className="account-error">
            <AlertCircle size={19} />
            <span>{error}</span>
            <button onClick={loadAccount}>Try again</button>
          </div>
        ) : !userEmail ? (
          <section className="account-guest-card">
            <div className="account-avatar account-avatar-large">
              <UserRound size={30} />
            </div>

            <h2>Your KARKI experience starts here.</h2>
            <p>
              Create an account to keep track of your orders, save delivery
              addresses and stay updated on new arrivals and special offers.
              You can still shop as a guest.
            </p>

            <div className="account-auth-actions">
              <Link href="/signup" className="account-primary-button">
                Create account
              </Link>
              <Link href="/login" className="account-secondary-button">
                Sign in
              </Link>
            </div>

            <Link
              href="/account/orders"
              className="account-secondary-button"
              style={{
                marginTop: "0.75rem",
                width: "100%",
                justifyContent: "center",
              }}
            >
              <Package size={16} style={{ marginRight: "0.4rem" }} />
              View / pay guest orders
            </Link>

            <Link href="/shop" className="account-continue-shopping">
              Continue shopping <ChevronRight size={16} />
            </Link>
          </section>
        ) : (
          <>
            <section className="account-profile-card">
              <div className="account-profile-main">
                <div className="account-avatar">
                  {profile?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatar_url} alt={displayName} />
                  ) : (
                    <span>{initials || "K"}</span>
                  )}
                </div>

                <div className="account-profile-info">
                  <span className="account-welcome-label">WELCOME BACK</span>
                  <h2>{displayName}</h2>
                  <p>{userEmail}</p>
                </div>
              </div>

              <Link
                href="/account/settings"
                className="account-icon-button"
                aria-label="Account settings"
                title="Account settings"
              >
                <Settings size={19} />
              </Link>
            </section>

            <section className="account-stats">
              <div className="account-stat-card">
                <Package size={19} />
                <strong>{orders.length}</strong>
                <span>Total orders</span>
              </div>

              <div className="account-stat-card">
                <MapPin size={19} />
                <strong>{addresses.length}</strong>
                <span>Saved addresses</span>
              </div>
            </section>

            <section className="account-section">
              <div className="account-section-heading">
                <div>
                  <span className="eyebrow">YOUR SHOPPING</span>
                  <h2>Your orders</h2>
                </div>
                <Link href="/account/orders" className="account-text-link">
                  View all &amp; pay <ChevronRight size={15} />
                </Link>
              </div>

              {orders.length === 0 ? (
                <div className="account-empty-state">
                  <div className="account-empty-icon">
                    <ShoppingBag size={24} />
                  </div>
                  <h3>No orders yet</h3>
                  <p>
                    Your KARKI purchases will appear here once you place an
                    order while signed in.
                  </p>
                  <Link href="/shop" className="account-text-link">
                    Explore the store <ChevronRight size={15} />
                  </Link>
                </div>
              ) : (
                <div className="account-order-list">
                  {orders.map((order) => {
                    const isExpanded = expandedOrder === order.id;

                    return (
                      <article
                        className="account-order-card"
                        key={order.id}
                      >
                        <button
                          type="button"
                          className="account-order-summary"
                          onClick={() =>
                            setExpandedOrder(
                              isExpanded ? null : order.id
                            )
                          }
                          aria-expanded={isExpanded}
                        >
                          <div className="account-order-icon">
                            <Package size={20} />
                          </div>

                          <div className="account-order-main">
                            <strong>{order.order_number}</strong>
                            <span>
                              {formatDate(order.created_at)} ·{" "}
                              {formatNaira(order.total_amount)}
                            </span>
                          </div>

                          <span className="account-order-status">
                            {readableStatus(order.order_status)}
                          </span>

                          <ChevronDown
                            size={18}
                            className={`account-order-chevron ${
                              isExpanded ? "is-expanded" : ""
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="account-order-details">
                            <div className="account-detail-row">
                              <span>Order number</span>
                              <strong>{order.order_number}</strong>
                            </div>

                            <div className="account-detail-row">
                              <span>Order date</span>
                              <strong>{formatDate(order.created_at)}</strong>
                            </div>

                            <div className="account-detail-row">
                              <span>Order status</span>
                              <strong>
                                {readableStatus(order.order_status)}
                              </strong>
                            </div>

                            <div className="account-detail-row">
                              <span>Payment status</span>
                              <strong>
                                {readableStatus(order.payment_status)}
                              </strong>
                            </div>

                            <div className="account-detail-row">
                              <span>Delivery method</span>
                              <strong>
                                {readableStatus(order.delivery_method)}
                              </strong>
                            </div>

                            {order.delivery_address && (
                              <div className="account-detail-row">
                                <span>Delivery address</span>
                                <strong>
                                  {[
                                    order.delivery_address,
                                    order.delivery_city,
                                    order.delivery_state,
                                  ]
                                    .filter(Boolean)
                                    .join(", ")}
                                </strong>
                              </div>
                            )}

                            {order.payment_method && (
                              <div className="account-detail-row">
                                <span>Payment method</span>
                                <strong>
                                  {readableStatus(order.payment_method)}
                                </strong>
                              </div>
                            )}

                            <div className="account-order-total">
                              <div>
                                <span>Subtotal</span>
                                <strong>{formatNaira(order.subtotal)}</strong>
                              </div>
                              <div>
                                <span>Delivery</span>
                                <strong>
                                  {formatNaira(order.delivery_fee)}
                                </strong>
                              </div>
                              <div className="account-grand-total">
                                <span>Total paid / payable</span>
                                <strong>
                                  {formatNaira(order.total_amount)}
                                </strong>
                              </div>
                            </div>

                            {order.payment_status !== "paid" &&
                              order.order_status !== "awaiting_delivery_quote" &&
                              order.order_status !== "cancelled" && (
                                <Link
                                  href="/account/orders"
                                  className="account-track-button"
                                  style={{
                                    background: "#E4F11A",
                                    color: "#090909",
                                    fontWeight: 700,
                                  }}
                                >
                                  <CreditCard size={17} />
                                  Complete payment ({formatNaira(order.total_amount)})
                                  <ChevronRight size={16} />
                                </Link>
                              )}

                            <Link
                              href={`/track-order?order=${encodeURIComponent(
                                order.order_number
                              )}`}
                              className="account-track-button"
                            >
                              <Truck size={17} />
                              Track this order
                              <ChevronRight size={16} />
                            </Link>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="account-section">
              <div className="account-section-heading">
                <div>
                  <span className="eyebrow">DELIVERY DETAILS</span>
                  <h2>Saved addresses</h2>
                </div>
              </div>

              {addresses.length === 0 ? (
                <div className="account-empty-state account-empty-compact">
                  <div className="account-empty-icon">
                    <MapPin size={23} />
                  </div>
                  <h3>No saved addresses</h3>
                  <p>
                    Save an address during your next checkout to make future
                    orders easier.
                  </p>
                </div>
              ) : (
                <div className="account-address-list">
                  {addresses.map((address) => (
                    <div className="account-address-card" key={address.id}>
                      <div className="account-address-icon">
                        <MapPin size={19} />
                      </div>

                      <div className="account-address-info">
                        <div className="account-address-title">
                          <strong>{address.full_name}</strong>
                          {address.is_default && (
                            <span className="account-default-badge">
                              DEFAULT
                            </span>
                          )}
                        </div>
                        <p>{address.address_line}</p>
                        <p>
                          {address.city}, {address.state}, {address.country}
                        </p>
                        <span>{address.phone}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="account-feature-note">
                Address management will be available in the next account
                section.
              </p>
            </section>
          </>
        )}

        <section className="account-section account-discover-section">
          <div className="account-section-heading">
            <div>
              <span className="eyebrow">STAY CONNECTED</span>
              <h2>More from KARKI</h2>
            </div>
          </div>

          <div className="account-menu-list">
            <Link href="/shop" className="account-menu-item">
              <span className="account-menu-icon">
                <ShoppingBag size={19} />
              </span>
              <span>
                <strong>Continue shopping</strong>
                <small>Discover your next favourite find.</small>
              </span>
              <ChevronRight size={18} />
            </Link>

            <Link href="/account/favorites" className="account-menu-item">
              <span className="account-menu-icon">
                <Heart size={19} />
              </span>
              <span>
                <strong>Favourites</strong>
                <small>Keep the products you love close.</small>
              </span>
              <ChevronRight size={18} />
            </Link>

            <a
              href={`https://wa.me/2349025567432?text=${encodeURIComponent(
                "Hello KARKI Support, I need help with my order / inquiry."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="account-menu-item"
            >
              <span className="account-menu-icon">
                <Headphones size={19} />
              </span>
              <span>
                <strong>Customer support</strong>
                <small>Chat with us on WhatsApp for quick help.</small>
              </span>
              <ChevronRight size={18} />
            </a>

            <button
              type="button"
              className="account-menu-item account-share-item"
              onClick={handleShare}
            >
              <span className="account-menu-icon">
                <Share2 size={19} />
              </span>
              <span>
                <strong>Share KARKI</strong>
                <small>Tell someone about the store.</small>
              </span>
              <Copy size={17} />
            </button>
          </div>

          {shareMessage && (
            <p className="account-share-message">{shareMessage}</p>
          )}
        </section>

        {userEmail && (
          <button
            type="button"
            className="account-signout-button"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <LogOut size={17} />
            )}
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        )}

        <div className="account-footer">
          <span>KARKI STORES</span>
          <p>Everyday finds. Better choices.</p>
        </div>
      </main>
    </>
  );
}
