"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  TicketPercent,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  usage_limit: number | null;
  times_used: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

const EMPTY_FORM = {
  code: "",
  description: "",
  discount_type: "percentage" as "percentage" | "fixed",
  discount_value: "10",
  min_order_amount: "0",
  max_discount_amount: "",
  usage_limit: "",
  expires_at: "",
  is_active: true,
};

const formatNaira = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

export default function AdminPromosPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const verifyAndLoad = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/admin/login");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      router.replace("/admin/login");
      return;
    }

    const { data, error } = await supabase
      .from("promo_codes")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setPromos(data as PromoCode[]);
    }
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => {
    verifyAndLoad();
  }, [verifyAndLoad]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormError(null);
    setForm(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const openEditForm = (promo: PromoCode) => {
    setEditingId(promo.id);
    setFormError(null);
    setForm({
      code: promo.code,
      description: promo.description || "",
      discount_type: promo.discount_type,
      discount_value: String(promo.discount_value),
      min_order_amount: String(promo.min_order_amount || 0),
      max_discount_amount: promo.max_discount_amount
        ? String(promo.max_discount_amount)
        : "",
      usage_limit: promo.usage_limit ? String(promo.usage_limit) : "",
      expires_at: promo.expires_at ? promo.expires_at.slice(0, 16) : "",
      is_active: promo.is_active,
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanCode = form.code.trim().toUpperCase().replace(/\s+/g, "");
    const discountVal = Number(form.discount_value);
    const minOrderVal = Number(form.min_order_amount || 0);
    const maxDiscountVal = form.max_discount_amount
      ? Number(form.max_discount_amount)
      : null;
    const usageLimitVal = form.usage_limit ? Number(form.usage_limit) : null;

    if (!cleanCode) {
      setFormError("Promo code is required (e.g. KARKI10).");
      return;
    }
    if (!Number.isFinite(discountVal) || discountVal <= 0) {
      setFormError("Discount value must be greater than 0.");
      return;
    }
    if (form.discount_type === "percentage" && discountVal > 100) {
      setFormError("Percentage discount cannot exceed 100%.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        code: cleanCode,
        description: form.description.trim() || null,
        discount_type: form.discount_type,
        discount_value: discountVal,
        min_order_amount: Math.max(0, minOrderVal),
        max_discount_amount: maxDiscountVal,
        usage_limit: usageLimitVal,
        expires_at: form.expires_at
          ? new Date(form.expires_at).toISOString()
          : null,
        is_active: form.is_active,
      };

      if (editingId) {
        const { error } = await supabase
          .from("promo_codes")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast(`Promo code ${cleanCode} updated`);
      } else {
        const { error } = await supabase.from("promo_codes").insert(payload);
        if (error) throw error;
        showToast(`Promo code ${cleanCode} created!`);
      }

      setIsFormOpen(false);
      await verifyAndLoad();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not save promo code.";
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (promo: PromoCode) => {
    const nextState = !promo.is_active;
    setPromos((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, is_active: nextState } : p))
    );

    const { error } = await supabase
      .from("promo_codes")
      .update({ is_active: nextState })
      .eq("id", promo.id);

    if (!error) {
      showToast(
        nextState ? `${promo.code} activated` : `${promo.code} paused`
      );
    } else {
      showToast(`Error: ${error.message}`);
      await verifyAndLoad();
    }
  };

  const deletePromo = async (promo: PromoCode) => {
    if (!window.confirm(`Delete promo code "${promo.code}" permanently?`))
      return;

    const { error } = await supabase
      .from("promo_codes")
      .delete()
      .eq("id", promo.id);

    if (!error) {
      setPromos((prev) => prev.filter((p) => p.id !== promo.id));
      showToast(`${promo.code} deleted`);
    } else {
      showToast(`Delete failed: ${error.message}`);
    }
  };

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    showToast(`Copied ${code}`);
  };

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full border border-[#C5E879]/40 bg-[#121F23] px-4 py-2.5 text-xs font-semibold text-[#C5E879] shadow-2xl">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}

      <div className="mx-auto max-w-[1200px] px-5 py-7 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#929E9B] transition hover:text-[#C5E879]"
            >
              <ArrowLeft size={14} />
              Back to dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Promo Codes &amp; Discounts<span className="text-[#C5E879]">.</span>
            </h1>
            <p className="mt-1 text-sm text-[#929E9B]">
              Create discount codes for checkout, WhatsApp broadcasts, and
              Offers banners.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-full bg-[#C5E879] px-5 py-2.5 text-xs font-bold text-[#0B1519] transition hover:brightness-105"
          >
            <Plus size={16} />
            New Promo Code
          </button>
        </div>

        <section className="mt-8">
          {loading ? (
            <div className="flex items-center gap-2.5 py-16 text-sm text-[#929E9B]">
              <Loader2 size={18} className="animate-spin text-[#C5E879]" />
              <span>Loading promo codes...</span>
            </div>
          ) : promos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#121F23]/60 p-12 text-center">
              <TicketPercent size={28} className="mx-auto text-[#C5E879]" />
              <h2 className="mt-3 text-base font-semibold">
                No promo codes yet
              </h2>
              <p className="mt-1 text-xs text-[#929E9B]">
                Create your first discount code (like KARKI10) to share with
                customers on WhatsApp.
              </p>
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C5E879] px-5 py-2.5 text-xs font-bold text-[#0B1519]"
              >
                <Plus size={15} />
                Create First Promo Code
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {promos.map((promo) => {
                const isExpired =
                  promo.expires_at && new Date(promo.expires_at) <= new Date();
                const isExhausted =
                  promo.usage_limit !== null &&
                  promo.times_used >= promo.usage_limit;

                return (
                  <div
                    key={promo.id}
                    className={`flex flex-col justify-between gap-5 rounded-2xl border p-5 transition sm:flex-row sm:items-center ${
                      promo.is_active && !isExpired && !isExhausted
                        ? "border-white/[0.08] bg-[#121F23]"
                        : "border-white/[0.04] bg-[#121F23]/45 opacity-70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void copyCode(promo.code)}
                          title="Copy code"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5E879]/40 bg-[#C5E879]/10 px-3 py-1 text-sm font-extrabold tracking-wider text-[#C5E879] transition hover:bg-[#C5E879]/20"
                        >
                          <span>{promo.code}</span>
                          <Copy size={12} />
                        </button>

                        <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-bold text-white">
                          {promo.discount_type === "percentage"
                            ? `${promo.discount_value}% OFF`
                            : `${formatNaira(promo.discount_value)} OFF`}
                        </span>

                        {!promo.is_active && (
                          <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold text-red-300">
                            PAUSED
                          </span>
                        )}
                        {isExpired && (
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                            EXPIRED
                          </span>
                        )}
                        {isExhausted && (
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                            LIMIT REACHED
                          </span>
                        )}
                      </div>

                      {promo.description && (
                        <p className="mt-2 text-xs text-[#929E9B]">
                          {promo.description}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#71817D]">
                        <span>
                          Used: <strong className="text-[#F2F4F1]">{promo.times_used}</strong>
                          {promo.usage_limit ? ` / ${promo.usage_limit}` : " (unlimited)"}
                        </span>
                        {promo.min_order_amount > 0 && (
                          <span>
                            Min order: {formatNaira(promo.min_order_amount)}
                          </span>
                        )}
                        {promo.max_discount_amount && (
                          <span>
                            Max cap: {formatNaira(promo.max_discount_amount)}
                          </span>
                        )}
                        {promo.expires_at && (
                          <span>
                            Expires:{" "}
                            {new Date(promo.expires_at).toLocaleDateString(
                              "en-NG",
                              { day: "numeric", month: "short", year: "numeric" }
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => toggleActive(promo)}
                        title={promo.is_active ? "Pause code" : "Activate code"}
                        className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
                      >
                        {promo.is_active ? (
                          <Eye size={15} />
                        ) : (
                          <EyeOff size={15} />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(promo)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B1519] px-3 text-xs font-semibold text-[#F2F4F1] transition hover:border-[#C5E879]/50 hover:text-[#C5E879]"
                      >
                        <Pencil size={13} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => deletePromo(promo)}
                        className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-red-400 transition hover:border-red-400/50 hover:bg-red-500/10"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#121F23] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-lg font-bold">
                {editingId ? "Edit Promo Code" : "Create Promo Code"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg p-1.5 text-[#929E9B] hover:bg-white/5 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="mt-5 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KARKI10"
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm font-bold uppercase text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Discount Type *
                  </label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discount_type: e.target.value as "percentage" | "fixed",
                      })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₦)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    {form.discount_type === "percentage"
                      ? "Discount Percentage (%) *"
                      : "Discount Amount (₦) *"}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={form.discount_type === "percentage" ? "100" : undefined}
                    value={form.discount_value}
                    onChange={(e) =>
                      setForm({ ...form, discount_value: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Minimum Order Spend (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.min_order_amount}
                    onChange={(e) =>
                      setForm({ ...form, min_order_amount: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Max Discount Cap (₦, optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="No cap"
                    value={form.max_discount_amount}
                    onChange={(e) =>
                      setForm({ ...form, max_discount_amount: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Total Usage Limit (optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.usage_limit}
                    onChange={(e) =>
                      setForm({ ...form, usage_limit: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Expiry Date &amp; Time (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(e) =>
                      setForm({ ...form, expires_at: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Internal Note (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. WhatsApp VIP blast"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-medium text-[#F2F4F1]">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#C5E879]"
                />
                Active immediately
              </label>

              <div className="mt-2 flex justify-end gap-3 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-white/[0.1] px-4 py-2.5 text-xs font-semibold text-[#929E9B] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C5E879] px-5 py-2.5 text-xs font-bold text-[#0B1519] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  {editingId ? "Save Changes" : "Create Promo Code"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}