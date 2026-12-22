"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";
import {
  ArrowRight,
  Banknote,
  Check,
  Copy,
  CreditCard,
  Loader2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatNaira } from "@/data/products";

export type PanelPaymentMethod = "paystack" | "transfer";

type OrderPaymentPanelProps = {
  orderNumber: string;
  email: string;
  totalAmount: number;
  initialMethod?: string | null;
  /** Set true on Account / Track Order pages so returning buyers pick OPay vs Bank Transfer first */
  requireMethodChoice?: boolean;
};

const OPAY_ACCOUNT = {
  bank: "OPay Digital Services",
  number: "8100000000",
  name: "KARKI GADGETS",
};

const THUMB_WIDTH = 62;
const TRACK_PADDING = 6;

function normalizeMethod(
  raw?: string | null
): PanelPaymentMethod | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === "transfer" || val === "bank_transfer") return "transfer";
  if (val === "paystack" || val === "opay" || val === "card") return "paystack";
  return null;
}

export default function OrderPaymentPanel({
  orderNumber,
  email,
  totalAmount,
  initialMethod,
  requireMethodChoice = false,
}: OrderPaymentPanelProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [maxDrag, setMaxDrag] = useState(220);
  const [mounted, setMounted] = useState(false);

  const storageKey = `karki_pay_method_${orderNumber}`;

  const [selectedMethod, setSelectedMethod] =
    useState<PanelPaymentMethod | null>(() => normalizeMethod(initialMethod));

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showRemarkAlert, setShowRemarkAlert] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [paymentState, setPaymentState] = useState<
    "unpaid" | "verifying" | "paid"
  >("unpaid");
  const [paidVia, setPaidVia] = useState<"opay" | "transfer" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const x = useMotionValue(0);

  // Restore saved method from initialMethod or localStorage
  useEffect(() => {
    setMounted(true);

    const fromProp = normalizeMethod(initialMethod);
    if (fromProp) {
      setSelectedMethod(fromProp);
      try {
        localStorage.setItem(storageKey, fromProp);
      } catch {
        // Ignore storage errors
      }
      if (fromProp === "transfer") {
        setShowRemarkAlert(true);
      }
      return;
    }

    if (!requireMethodChoice) {
      try {
        const saved = normalizeMethod(localStorage.getItem(storageKey));
        if (saved) {
          setSelectedMethod(saved);
          if (saved === "transfer") setShowRemarkAlert(true);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [initialMethod, requireMethodChoice, storageKey]);

  // Measure slide track width dynamically whenever slider mounts/resizes
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const updateBounds = () => {
      const available = el.offsetWidth - THUMB_WIDTH - TRACK_PADDING * 2;
      setMaxDrag(Math.max(120, available));
    };

    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedMethod, paymentState]);

  // LIVE LISTENER: Watch for Telegram / Admin bank transfer confirmation
  useEffect(() => {
    if (paymentState !== "verifying" || !orderNumber || !email) return;

    let active = true;

    const markConfirmed = () => {
      if (!active) return;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([15, 40, 25]);
      }
      setPaidVia("transfer");
      setPaymentState("paid");
    };

    const checkPaymentStatus = async () => {
      try {
        const { data, error } = await supabase.rpc("track_karki_order", {
          p_order_number: orderNumber,
          p_email: email,
        });

        if (!active || error || !data) return;

        const order = Array.isArray(data)
          ? data[0]
          : data?.order
          ? data.order
          : data;

        const status = String(order?.payment_status ?? "").toLowerCase();
        const orderStatus = String(order?.order_status ?? "").toLowerCase();

        if (
          status === "paid" ||
          ["processing", "ready_for_pickup", "dispatched", "completed"].includes(
            orderStatus
          )
        ) {
          markConfirmed();
        }
      } catch {
        // Silent retry on next poll
      }
    };

    void checkPaymentStatus();

    const interval = setInterval(checkPaymentStatus, 2500);

    const channel = supabase
      .channel(`payment-watch-${orderNumber}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `order_number=eq.${orderNumber}`,
        },
        (payload: { new?: Record<string, unknown> }) => {
          const updated = payload.new as
            | {
                payment_status?: string;
                order_status?: string;
              }
            | undefined;

          if (
            updated?.payment_status === "paid" ||
            [
              "processing",
              "ready_for_pickup",
              "dispatched",
              "completed",
            ].includes(String(updated?.order_status ?? ""))
          ) {
            markConfirmed();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [paymentState, orderNumber, email]);

  const labelOpacity = useTransform(x, [0, maxDrag * 0.55], [1, 0]);
  const fillWidth = useTransform(
    x,
    (latest) => latest + THUMB_WIDTH + TRACK_PADDING
  );

  const chooseMethod = (method: PanelPaymentMethod) => {
    setSelectedMethod(method);
    setErrorMsg(null);
    x.set(0);
    try {
      localStorage.setItem(storageKey, method);
    } catch {
      // Ignore storage errors
    }
    if (method === "transfer") {
      setShowRemarkAlert(true);
    } else {
      setShowRemarkAlert(false);
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const triggerOpayExpress = async () => {
    if (processing) return;
    setProcessing(true);
    setErrorMsg(null);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(18);
    }

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const { data, error } = await supabase.rpc(
        "set_checkout_order_payment_method",
        {
          p_order_number: orderNumber,
          p_email: email,
          p_payment_method: "paystack",
        }
      );

      if (error) throw error;
      if (data && data.success === false) {
        throw new Error(data.message || "Unable to initialize OPay checkout.");
      }

      setPaidVia("opay");
      setPaymentState("paid");
    } catch (err: unknown) {
      animate(x, 0, { type: "spring", stiffness: 380, damping: 28 });
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not start OPay payment. Slide again to retry."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (processing) return;
    setProcessing(true);
    setErrorMsg(null);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }

    try {
      const { data, error } = await supabase.rpc(
        "set_checkout_order_payment_method",
        {
          p_order_number: orderNumber,
          p_email: email,
          p_payment_method: "bank_transfer",
        }
      );

      if (error) throw error;
      if (data && data.success === false) {
        throw new Error(data.message || "Unable to record transfer.");
      }

      // Send instant Telegram alert to KARKI Admin
      await fetch("/api/telegram/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "bank_transfer",
          order_number: orderNumber,
          email,
          total_amount: totalAmount,
        }),
      }).catch((notifyErr) => {
        console.error("Telegram alert failed:", notifyErr);
      });

      setShowRemarkAlert(false);
      setPaidVia("transfer");
      setPaymentState("verifying");
    } catch (err: unknown) {
      animate(x, 0, { type: "spring", stiffness: 380, damping: 28 });
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not log transfer confirmation. Slide again to retry."
      );
    } finally {
      setProcessing(false);
    }
  };

  // Smart Slide-to-Pay handler: dispatches based on remembered/selected method
  const handleSlideComplete = () => {
    if (selectedMethod === "transfer") {
      void handleConfirmTransfer();
    } else {
      void triggerOpayExpress();
    }
  };

  const handleDragEnd = () => {
    if (processing) return;
    const currentX = x.get();

    if (currentX >= maxDrag * 0.8) {
      animate(x, maxDrag, { type: "spring", stiffness: 420, damping: 30 });
      handleSlideComplete();
    } else {
      animate(x, 0, { type: "spring", stiffness: 380, damping: 28 });
    }
  };

  const isTransfer = selectedMethod === "transfer";

  return (
    <div className="mx-auto w-full max-w-md text-center">
      {/* FLOATING REMARK / NARRATION INSTRUCTION OVERLAY */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {showRemarkAlert &&
              paymentState === "unpaid" &&
              isTransfer && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowRemarkAlert(false)}
                    className="fixed inset-0 z-[9998] bg-black/75 backdrop-blur-sm"
                  />

                  <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="remark-alert-title"
                    initial={{ opacity: 0, y: 24, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 16, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="fixed inset-x-4 bottom-6 z-[9999] mx-auto max-w-sm rounded-3xl border border-[#E4F11A]/35 bg-[#0E191D]/95 p-5 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E4F11A]/15 text-[#E4F11A]">
                          <AlertCircle size={18} />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C5E879]">
                            Important Transfer Step
                          </p>
                          <h3
                            id="remark-alert-title"
                            className="text-sm font-bold text-white"
                            style={{
                              fontFamily: "var(--font-inter-tight), sans-serif",
                            }}
                          >
                            Add order code in Remark
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowRemarkAlert(false)}
                        aria-label="Close instruction"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <p className="mt-3.5 text-xs leading-5 text-white/75">
                      Before sending{" "}
                      <span className="font-bold text-white">
                        {formatNaira(totalAmount)}
                      </span>
                      , paste your order code into your bank app&apos;s{" "}
                      <span className="font-semibold text-[#E4F11A]">
                        Remark / Narration
                      </span>{" "}
                      box so we can confirm your transfer immediately.
                    </p>

                    <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-black/50 px-3.5 py-2.5">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-white/45">
                          Transfer Remark
                        </p>
                        <p className="font-mono text-sm font-extrabold tracking-wide text-[#E4F11A]">
                          {orderNumber}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => copyText("modal-order", orderNumber)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E4F11A]/40 bg-[#E4F11A]/10 px-3 py-1.5 text-[11px] font-bold text-[#E4F11A] transition hover:bg-[#E4F11A] hover:text-black"
                      >
                        {copiedKey === "modal-order" ? (
                          <>
                            <Check size={12} strokeWidth={2.75} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy Code</span>
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowRemarkAlert(false)}
                      className="mt-4 flex h-11 w-full items-center justify-center rounded-full bg-[#E4F11A] text-xs font-bold text-black transition hover:bg-[#EFF76A]"
                    >
                      Got it, continue to transfer
                    </button>
                  </motion.div>
                </>
              )}
          </AnimatePresence>,
          document.body
        )}

      {/* TOP STATUS + COPYABLE ORDER PILL */}
      <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full transition-colors duration-300 ${
            paymentState === "paid"
              ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
              : "animate-pulse bg-[#E4F11A]"
          }`}
        />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
          {paymentState === "paid" ? "Payment Confirmed" : "Order Locked In"}
        </span>
        <span className="text-white/20">·</span>
        <button
          type="button"
          onClick={() => copyText("order", orderNumber)}
          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#E4F11A] transition hover:opacity-80"
          title="Copy order reference"
        >
          <span>{orderNumber}</span>
          {copiedKey === "order" ? <Check size={12} /> : <Copy size={12} />}
        </button>
      </div>

      {/* HERO PRICE */}
      <div className="mt-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
          {paymentState === "paid" ? "Amount Paid" : "Total Due"}
        </p>
        <h1
          className="mt-1.5 font-extrabold tracking-tight text-white"
          style={{
            fontFamily: "var(--font-inter-tight), sans-serif",
            fontSize: "clamp(2.75rem, 9vw, 4.1rem)",
            lineHeight: 1.02,
            letterSpacing: "-0.03em",
          }}
        >
          {formatNaira(totalAmount)}
        </h1>
      </div>

      {/* PAYMENT STATES */}
      <AnimatePresence mode="wait">
        {paymentState === "verifying" || paymentState === "paid" ? (
          <motion.div
            key="state-post-submit"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-9 space-y-3"
          >
            {/* MORPHING CLOCK -> GREEN CHECKMARK BADGE */}
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
              {paymentState === "paid" && (
                <motion.span
                  initial={{ scale: 0.7, opacity: 0.85 }}
                  animate={{ scale: 1.65, opacity: 0 }}
                  transition={{ duration: 0.75, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-full bg-emerald-400/35"
                />
              )}

              <motion.div
                animate={
                  paymentState === "paid"
                    ? {
                        scale: 1,
                        backgroundColor: "#22C55E",
                        borderColor: "#4ADE80",
                        boxShadow: "0 0 32px rgba(34, 197, 94, 0.45)",
                      }
                    : {
                        scale: 1,
                        backgroundColor: "rgba(228, 241, 26, 0.15)",
                        borderColor: "rgba(228, 241, 26, 0.4)",
                        boxShadow: "0 0 0px rgba(0, 0, 0, 0)",
                      }
                }
                transition={{ type: "spring", stiffness: 380, damping: 18 }}
                className="flex h-12 w-12 items-center justify-center rounded-full border"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {paymentState === "paid" ? (
                    <motion.span
                      key="icon-confirmed"
                      initial={{ scale: 0.3, rotate: -35, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 440,
                        damping: 20,
                      }}
                      className="flex items-center justify-center text-black"
                    >
                      <CheckCircle2 size={25} strokeWidth={2.5} />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="icon-verifying"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.3, rotate: 35, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center justify-center text-[#E4F11A]"
                    >
                      <Clock size={22} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>

            {/* MORPHING HEADLINE & DESCRIPTION */}
            <AnimatePresence mode="wait" initial={false}>
              {paymentState === "paid" ? (
                <motion.div
                  key="copy-confirmed"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-2"
                >
                  <p
                    className="text-lg font-bold text-emerald-400"
                    style={{
                      fontFamily: "var(--font-inter-tight), sans-serif",
                    }}
                  >
                    {paidVia === "opay"
                      ? "Payment Authorized"
                      : "Payment Confirmed"}
                  </p>
                  <p className="mx-auto max-w-xs text-xs leading-6 text-white/65">
                    {paidVia === "opay"
                      ? "OPay Express payment confirmed for "
                      : "Your bank transfer has been verified for "}
                    <span className="font-mono font-semibold text-[#E4F11A]">
                      {orderNumber}
                    </span>
                    . Your order is now being prepared.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="copy-verifying"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-2"
                >
                  <p
                    className="text-lg font-bold text-white"
                    style={{
                      fontFamily: "var(--font-inter-tight), sans-serif",
                    }}
                  >
                    Transfer Alert Sent
                  </p>
                  <p className="mx-auto max-w-xs text-xs leading-6 text-white/60">
                    KARKI has been notified of your transfer with remark{" "}
                    <span className="font-mono font-semibold text-[#E4F11A]">
                      {orderNumber}
                    </span>
                    . Status updates automatically once verified.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : !selectedMethod ? (
          /* STEP A: ASK METHOD FIRST (Account / Track Order when no method is locked in) */
          <motion.div
            key="state-choose-method"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-8 space-y-3 text-left"
          >
            <p className="text-center text-xs font-semibold text-white/70">
              How would you like to pay for this order?
            </p>

            <button
              type="button"
              onClick={() => chooseMethod("paystack")}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-[#E4F11A]/60 hover:bg-[#E4F11A]/[0.07]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F11A]/15 text-[#E4F11A]">
                <CreditCard size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white">
                  OPay Automated Express
                </p>
                <p className="mt-0.5 text-[11px] text-white/50">
                  Instant card, wallet or USSD confirmation
                </p>
              </div>
              <ArrowRight size={16} className="text-[#E4F11A]" />
            </button>

            <button
              type="button"
              onClick={() => chooseMethod("transfer")}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-[#E4F11A]/60 hover:bg-[#E4F11A]/[0.07]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F11A]/15 text-[#E4F11A]">
                <Banknote size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white">Bank Transfer</p>
                <p className="mt-0.5 text-[11px] text-white/50">
                  Transfer to KARKI account &amp; slide to confirm
                </p>
              </div>
              <ArrowRight size={16} className="text-[#E4F11A]" />
            </button>
          </motion.div>
        ) : (
          /* STEP B: CONTEXT-AWARE SLIDE-TO-PAY FOR REMEMBERED/CHOSEN METHOD */
          <motion.div
            key={`state-slider-${selectedMethod}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8"
          >
            {/* BANK ACCOUNT DETAILS CARD WHEN BANK TRANSFER IS SELECTED */}
            {isTransfer && (
              <div className="mb-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left backdrop-blur-xl">
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/45">Bank</span>
                    <span className="font-semibold text-white">
                      {OPAY_ACCOUNT.bank}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-white/45">Account Number</span>
                    <button
                      type="button"
                      onClick={() => copyText("acct", OPAY_ACCOUNT.number)}
                      className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#E4F11A]"
                    >
                      <span>{OPAY_ACCOUNT.number}</span>
                      {copiedKey === "acct" ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-white/45">Account Name</span>
                    <span className="font-semibold text-white">
                      {OPAY_ACCOUNT.name}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                    <span className="text-white/45">Remark / Narration</span>
                    <button
                      type="button"
                      onClick={() => copyText("remark", orderNumber)}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#C5E879]"
                    >
                      <span>{orderNumber}</span>
                      {copiedKey === "remark" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* UNIFIED TACTILE SLIDE BAR (MATCHES SELECTED METHOD) */}
            <div
              ref={trackRef}
              className="relative mx-auto flex h-[64px] w-full items-center overflow-hidden rounded-full border border-white/15 bg-white/[0.05] p-[6px] backdrop-blur-xl"
            >
              <motion.div
                style={{ width: fillWidth }}
                className="pointer-events-none absolute bottom-0 left-0 top-0 rounded-full bg-[#E4F11A]/15"
              />

              <motion.div
                style={{ opacity: labelOpacity }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 pr-5"
              >
                <span className="truncate text-xs font-bold tracking-wide text-white/85 sm:text-sm">
                  {isTransfer
                    ? `Slide once sent · ${formatNaira(totalAmount)}`
                    : `Slide to pay ${formatNaira(totalAmount)}`}
                </span>
                <ArrowRight
                  size={15}
                  className="ml-1.5 shrink-0 text-[#E4F11A]"
                />
              </motion.div>

              <motion.div
                drag={processing ? false : "x"}
                dragConstraints={{ left: 0, right: maxDrag }}
                dragElastic={0.03}
                style={{ x, width: THUMB_WIDTH }}
                onDragEnd={handleDragEnd}
                whileTap={{ scale: 0.96 }}
                className="relative z-10 flex h-[50px] shrink-0 cursor-grab items-center justify-center rounded-full bg-[#E4F11A] text-black shadow-[0_0_24px_rgba(228,241,26,0.45)] active:cursor-grabbing"
                role="slider"
                aria-label={
                  isTransfer
                    ? `Slide to confirm bank transfer of ${formatNaira(totalAmount)}`
                    : `Slide to pay ${formatNaira(totalAmount)} with OPay`
                }
                aria-valuemin={0}
                aria-valuemax={100}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    animate(x, maxDrag, {
                      type: "spring",
                      stiffness: 420,
                      damping: 30,
                    });
                    handleSlideComplete();
                  }
                }}
              >
                {processing ? (
                  <Loader2 size={20} className="animate-spin text-black" />
                ) : (
                  <ArrowRight size={20} strokeWidth={2.5} />
                )}
              </motion.div>
            </div>

            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-white/45">
              <ShieldCheck size={12} className="text-[#C5E879]" />
              <span>
                {isTransfer
                  ? "Direct Bank Transfer · Sends instant alert to KARKI"
                  : "OPay Express · Card, Wallet & USSD"}
              </span>
            </p>

            {/* SWITCH METHOD LINK */}
            <div className="mt-5">
              <button
                type="button"
                onClick={() =>
                  requireMethodChoice
                    ? setSelectedMethod(null)
                    : chooseMethod(isTransfer ? "paystack" : "transfer")
                }
                className="text-xs font-semibold text-white/60 underline decoration-white/25 underline-offset-4 transition hover:text-[#E4F11A]"
              >
                {requireMethodChoice
                  ? "Change payment method"
                  : isTransfer
                  ? "Switch to OPay Express instead"
                  : "Pay via bank transfer instead"}
              </button>
            </div>

            {errorMsg && (
              <p className="mt-4 text-xs text-red-300">{errorMsg}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}