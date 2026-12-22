"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Send,
  ShoppingBag,
  Package,
  ArrowRight,
  Loader2,
  Check,
  Trash2,
  Tag,
  Copy,
} from "lucide-react";
import { useStore } from "@/app/providers";
import { formatNaira } from "@/data/products";

type OptionCardProduct = {
  id: string;
  name: string;
  brand: string;
  price: number;
  in_stock: boolean;
  image?: string | null;
  summary: string;
};

type UpsellProduct = {
  id: string;
  name: string;
  price: number;
  image?: string | null;
};

type AssistantAction =
  | {
      type: "SHOW_PRODUCTS";
      products: OptionCardProduct[];
    }
  | {
      type: "APPLY_PROMO";
      promo: {
        code: string;
        discount_type: "percentage" | "fixed";
        discount_value: number;
        discount_label: string;
        min_order_amount: number;
        description?: string;
      };
    }
  | {
      type: "ADD_TO_CART";
      product: {
        id: string;
        name: string;
        price: number;
        image?: string | null;
      };
      quantity: number;
      upsell?: UpsellProduct | null;
    }
  | {
      type: "MANAGE_CART";
      operation: "remove" | "set_quantity" | "clear";
      product?: {
        id: string;
        canonical_id?: string;
        name: string;
        price: number;
        image?: string | null;
      };
      quantity?: number;
    }
  | {
      type: "ORDER_STATUS";
      order: {
        order_number: string;
        order_status: string;
        payment_status: string;
        delivery_method: string;
        total_amount: number;
        delivery_fee: number;
        courier_name: string | null;
      };
    }
  | null;

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  action?: AssistantAction;
};

const STARTER_PROMPTS = [
  "Best power bank in stock?",
  "Any promo codes?",
  "Track my order",
];

type KarkiAssistantProps = {
  open: boolean;
  onClose: () => void;
};

export default function KarkiAssistant({ open, onClose }: KarkiAssistantProps) {
  const { cart, addToCart, updateQuantity, removeFromCart, clearCart } =
    useStore();
  const [mounted, setMounted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hey! I'm Karky. Ask me about specs, gadget recommendations from our store, campus pickup, or drop your order number + email to track a delivery.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const handleQuickAdd = (product: { id: string; in_stock?: boolean }) => {
    if (product.in_stock === false) return;
    addToCart(product.id, 1);
    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
  };

  const handleCopyPromo = (code: string) => {
    try {
      navigator.clipboard?.writeText(code);
      localStorage.setItem("karki_pending_promo", code);
    } catch {
      // Ignore clipboard/storage errors
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/store-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
          cart,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Something went wrong.");
      }

      const action: AssistantAction = data?.action ?? null;

      // Unlock promo code automatically for checkout when Karky shares a deal
      if (action?.type === "APPLY_PROMO" && action.promo?.code) {
        try {
          localStorage.setItem(
            "karki_pending_promo",
            action.promo.code.trim().toUpperCase()
          );
        } catch {
          // Ignore storage errors
        }
      }

      // Automatically add item to real KARKI shopping bag if tool triggered
      if (action?.type === "ADD_TO_CART" && action.product?.id) {
        addToCart(action.product.id, action.quantity || 1);
      }

      // Automatically update/remove/clear items in real KARKI shopping bag
      if (action?.type === "MANAGE_CART") {
        if (action.operation === "clear") {
          clearCart();
          setAddedIds({});
        } else if (action.product?.id) {
          const targetId = action.product.id;
          const altId = action.product.canonical_id;

          if (action.operation === "remove") {
            removeFromCart(targetId);
            if (altId && altId !== targetId) removeFromCart(altId);
            setAddedIds((prev) => ({
              ...prev,
              [targetId]: false,
              ...(altId ? { [altId]: false } : {}),
            }));
          } else if (
            action.operation === "set_quantity" &&
            typeof action.quantity === "number"
          ) {
            updateQuantity(targetId, action.quantity);
          }
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "assistant",
          content:
            data?.reply ||
            "Let me know what gadget you're looking for in KARKI!",
          action,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Quick network hiccup—try sending that again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm"
          />

          {/* Glassmorphic Drawer (Bottom Sheet on Mobile, Right Drawer on Desktop) */}
          <motion.aside
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="fixed inset-x-0 bottom-0 z-[9999] mx-auto flex h-[84dvh] max-h-[680px] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/15 bg-[#0B1519]/95 text-white shadow-[0_-20px_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:rounded-3xl"
            aria-label="Karky Store Assistant"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
                  <img
                    src="/images/karky-icon.svg"
                    alt="Karky"
                    className="h-full w-full scale-[1.38] object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      className="text-sm font-extrabold tracking-tight text-white"
                      style={{
                        fontFamily: "var(--font-inter-tight), sans-serif",
                      }}
                    >
                      Karky
                    </h2>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E4F11A]" />
                  </div>
                  <p className="text-[11px] text-white/50">
                    Your KARKI shopping plug
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Karky"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition hover:border-white/25 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Messages Thread */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-6 sm:text-[13px] ${
                      msg.role === "user"
                        ? "rounded-br-sm bg-[#E4F11A] font-semibold text-black"
                        : "rounded-bl-sm border border-white/10 bg-white/[0.05] text-white/90"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Interactive Action Card: Promo Code Unlocked */}
                  {msg.action?.type === "APPLY_PROMO" &&
                    (() => {
                      const { promo } = msg.action;

                      return (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-2 flex w-full max-w-[85%] items-center justify-between gap-3 rounded-2xl border border-[#E4F11A]/35 bg-[#E4F11A]/[0.07] p-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E4F11A] text-black">
                              <Tag size={15} strokeWidth={2.5} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-extrabold tracking-wide text-white">
                                {promo.code}
                              </p>
                              <p className="truncate text-[11px] text-[#C5E879]">
                                {promo.discount_label}
                                {promo.min_order_amount > 0
                                  ? ` · Min. ${formatNaira(
                                      promo.min_order_amount
                                    )}`
                                  : " · Unlocked"}
                              </p>
                            </div>
                          </div>

                          {cart.length > 0 ? (
                            <Link
                              href={`/checkout?promo=${encodeURIComponent(
                                promo.code
                              )}`}
                              onClick={onClose}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E4F11A] px-3 py-1.5 text-[11px] font-bold text-black transition hover:bg-[#EFF76A]"
                            >
                              <span>Checkout</span>
                              <ArrowRight size={11} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCopyPromo(promo.code)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-[#E4F11A] transition hover:border-[#E4F11A]"
                            >
                              {copiedCode === promo.code ? (
                                <>
                                  <Check size={11} strokeWidth={2.75} />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={11} />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </motion.div>
                      );
                    })()}

                  {/* Interactive Action Card: Product Option Cards (Thumbnails when <= 3, Picture-free when > 3) */}
                  {msg.action?.type === "SHOW_PRODUCTS" &&
                    (() => {
                      const showImages = msg.action.products.length <= 3;

                      return (
                        <div className="mt-2.5 flex w-full max-w-[92%] flex-col gap-2">
                          {msg.action.products.map((item) => {
                            const isAdded = Boolean(addedIds[item.id]);

                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 transition hover:border-[#E4F11A]/40 hover:bg-white/[0.06]"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-3">
                                  {showImages && item.image && (
                                    <img
                                      src={item.image}
                                      alt={item.name}
                                      className="h-12 w-12 shrink-0 rounded-xl border border-white/10 bg-black/50 object-cover"
                                    />
                                  )}

                                  <div className="min-w-0 flex-1">
                                    {item.brand && (
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#E4F11A]/85">
                                        {item.brand}
                                      </span>
                                    )}
                                    <p className="truncate text-xs font-bold text-white sm:text-[13px]">
                                      {item.name}
                                    </p>
                                    {item.summary && (
                                      <p className="mt-0.5 line-clamp-1 text-[11px] text-white/55">
                                        {item.summary}
                                      </p>
                                    )}
                                    <p className="mt-1 text-xs font-extrabold text-[#C5E879]">
                                      {formatNaira(item.price)}
                                    </p>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={!item.in_stock}
                                  onClick={() => handleQuickAdd(item)}
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                                    !item.in_stock
                                      ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/35"
                                      : isAdded
                                      ? "border border-[#E4F11A]/50 bg-[#E4F11A]/15 text-[#E4F11A]"
                                      : "bg-[#E4F11A] text-black hover:bg-[#EFF76A]"
                                  }`}
                                >
                                  {!item.in_stock ? (
                                    "Sold out"
                                  ) : isAdded ? (
                                    <>
                                      <Check size={12} strokeWidth={2.75} />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingBag size={12} />
                                      <span>+ Add</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                  {/* Interactive Action Card: Added to Cart + Optional Companion Pairing */}
                  {msg.action?.type === "ADD_TO_CART" && (
                    <div className="mt-2 flex w-full max-w-[85%] flex-col gap-1.5">
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4F11A]/35 bg-[#E4F11A]/[0.07] p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {msg.action.product.image ? (
                            <img
                              src={msg.action.product.image}
                              alt={msg.action.product.name}
                              className="h-11 w-11 shrink-0 rounded-xl border border-white/15 bg-black/50 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E4F11A] text-black">
                              <Check size={16} strokeWidth={2.75} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">
                              {msg.action.product.name}
                            </p>
                            <p className="text-[11px] text-[#C5E879]">
                              {msg.action.quantity}x ·{" "}
                              {formatNaira(
                                msg.action.product.price * msg.action.quantity
                              )}
                            </p>
                          </div>
                        </div>

                        <Link
                          href="/cart"
                          onClick={onClose}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E4F11A] px-3 py-1.5 text-[11px] font-bold text-black transition hover:bg-[#EFF76A]"
                        >
                          <ShoppingBag size={12} />
                          <span>Bag</span>
                          <ArrowRight size={11} />
                        </Link>
                      </motion.div>

                      {msg.action.upsell &&
                        (() => {
                          const upsell = msg.action.upsell;

                          return (
                            <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                              <div className="flex min-w-0 items-center gap-2.5">
                                {upsell.image && (
                                  <img
                                    src={upsell.image}
                                    alt={upsell.name}
                                    className="h-9 w-9 shrink-0 rounded-lg border border-white/10 bg-black/50 object-cover"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-[10px] font-medium text-white/45">
                                    Pairs well with
                                  </p>
                                  <p className="truncate text-xs font-semibold text-white">
                                    {upsell.name}
                                  </p>
                                  <p className="text-[11px] font-bold text-[#C5E879]">
                                    {formatNaira(upsell.price)}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleQuickAdd(upsell)}
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                                  addedIds[upsell.id]
                                    ? "border border-[#E4F11A]/50 bg-[#E4F11A]/15 text-[#E4F11A]"
                                    : "border border-[#E4F11A]/40 bg-[#E4F11A]/10 text-[#E4F11A] hover:bg-[#E4F11A] hover:text-black"
                                }`}
                              >
                                {addedIds[upsell.id] ? (
                                  <>
                                    <Check size={11} strokeWidth={2.75} />
                                    <span>Added</span>
                                  </>
                                ) : (
                                  <span>+ Add</span>
                                )}
                              </button>
                            </div>
                          );
                        })()}
                    </div>
                  )}

                  {/* Interactive Action Card: Bag Updated / Item Removed / Bag Cleared */}
                  {msg.action?.type === "MANAGE_CART" && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-2 flex w-full max-w-[85%] items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.04] p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {msg.action.operation === "set_quantity" &&
                        msg.action.product?.image ? (
                          <img
                            src={msg.action.product.image}
                            alt={msg.action.product.name}
                            className="h-10 w-10 shrink-0 rounded-xl border border-white/15 bg-black/50 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#E4F11A]">
                            <Trash2 size={15} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {msg.action.operation === "clear"
                              ? "Shopping bag cleared"
                              : msg.action.product?.name || "Bag updated"}
                          </p>
                          <p className="text-[11px] text-white/60">
                            {msg.action.operation === "set_quantity" &&
                            msg.action.product &&
                            typeof msg.action.quantity === "number"
                              ? `Now ${msg.action.quantity}x · ${formatNaira(
                                  msg.action.product.price * msg.action.quantity
                                )}`
                              : "Removed from your bag"}
                          </p>
                        </div>
                      </div>

                      <Link
                        href="/cart"
                        onClick={onClose}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white transition hover:border-[#E4F11A] hover:text-[#E4F11A]"
                      >
                        <ShoppingBag size={12} />
                        <span>Bag</span>
                      </Link>
                    </motion.div>
                  )}

                  {/* Interactive Action Card: Live Order Status */}
                  {msg.action?.type === "ORDER_STATUS" && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-2 w-full max-w-[85%] rounded-2xl border border-white/15 bg-black/50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#E4F11A]">
                          <Package size={13} />
                          {msg.action.order.order_number}
                        </span>
                        <span className="rounded-full bg-[#E4F11A]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#E4F11A]">
                          {msg.action.order.order_status.replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1.5 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-white/50">Delivery</span>
                          <span className="font-semibold capitalize text-white">
                            {msg.action.order.delivery_method}
                            {msg.action.order.delivery_fee > 0
                              ? ` (${formatNaira(msg.action.order.delivery_fee)})`
                              : ""}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/50">Total</span>
                          <span className="font-bold text-white">
                            {formatNaira(msg.action.order.total_amount)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-white/50">
                  <Loader2 size={14} className="animate-spin text-[#E4F11A]" />
                  <span>Checking KARKI catalog...</span>
                </div>
              )}
            </div>

            {/* Quick Starter Chips */}
            {messages.length <= 2 && (
              <div className="flex gap-2 overflow-x-auto px-4 pb-2.5 sm:px-5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:border-[#E4F11A]/50 hover:text-[#E4F11A]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="border-t border-white/10 bg-black/40 p-3 sm:p-4"
            >
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] pl-4 pr-1.5 py-1.5 focus-within:border-[#E4F11A]">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about gadgets, specs, or orders..."
                  className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-white/35 outline-none sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E4F11A] text-black transition hover:bg-[#EFF76A] disabled:opacity-40"
                >
                  <Send size={15} />
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}