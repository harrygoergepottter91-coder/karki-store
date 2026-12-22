"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Sparkles,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface PromoSlide {
  id: string;
  badge: string;
  headline: string;
  subtext: string;
  cta_label: string | null;
  cta_link: string | null;
  promo_code: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

const EMPTY_FORM = {
  badge: "LIMITED OFFER",
  headline: "",
  subtext: "",
  cta_label: "Shop Deal",
  cta_link: "#catalogue",
  promo_code: "",
  image_url: "",
  is_active: true,
};

export default function AdminOffersPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [slides, setSlides] = useState<PromoSlide[]>([]);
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
      .from("promo_slides")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!error && data) {
      setSlides(data);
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

  const openEditForm = (slide: PromoSlide) => {
    setEditingId(slide.id);
    setFormError(null);
    setForm({
      badge: slide.badge,
      headline: slide.headline,
      subtext: slide.subtext,
      cta_label: slide.cta_label || "",
      cta_link: slide.cta_link || "",
      promo_code: slide.promo_code || "",
      image_url: slide.image_url || "",
      is_active: slide.is_active,
    });
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.headline.trim() || !form.subtext.trim()) {
      setFormError("Headline and Subtext are required.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        badge: form.badge.trim() || "LIMITED OFFER",
        headline: form.headline.trim(),
        subtext: form.subtext.trim(),
        cta_label: form.cta_label.trim() || null,
        cta_link: form.cta_link.trim() || null,
        promo_code: form.promo_code.trim().toUpperCase() || null,
        image_url: form.image_url.trim() || null,
        is_active: form.is_active,
      };

      if (editingId) {
        const { error } = await supabase
          .from("promo_slides")
          .update(payload)
          .eq("id", editingId);

        if (error) throw error;

        showToast("Slide updated");
        setIsFormOpen(false);
        await verifyAndLoad();
      } else {
        const nextOrder =
          slides.length > 0
            ? Math.max(...slides.map((s) => s.sort_order)) + 1
            : 1;

        const { error } = await supabase
          .from("promo_slides")
          .insert({ ...payload, sort_order: nextOrder });

        if (error) throw error;

        showToast("New promo slide published");
        setIsFormOpen(false);
        await verifyAndLoad();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to save slide. Check Supabase RLS policies or table columns.";
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (slide: PromoSlide) => {
    const nextState = !slide.is_active;
    setSlides((prev) =>
      prev.map((s) => (s.id === slide.id ? { ...s, is_active: nextState } : s))
    );

    const { error } = await supabase
      .from("promo_slides")
      .update({ is_active: nextState })
      .eq("id", slide.id);

    if (!error) {
      showToast(nextState ? "Slide enabled on Offers page" : "Slide hidden");
    } else {
      showToast(`Error: ${error.message}`);
      await verifyAndLoad();
    }
  };

  const moveSlide = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= slides.length) return;

    const updated = [...slides];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    const reordered = updated.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setSlides(reordered);

    await Promise.all(
      reordered.map((item) =>
        supabase
          .from("promo_slides")
          .update({ sort_order: item.sort_order })
          .eq("id", item.id)
      )
    );
    showToast("Slide order saved");
  };

  const deleteSlide = async (id: string) => {
    if (!window.confirm("Delete this promo slide permanently?")) return;

    const { error } = await supabase
      .from("promo_slides")
      .delete()
      .eq("id", id);

    if (!error) {
      setSlides((prev) => prev.filter((s) => s.id !== id));
      showToast("Slide deleted");
    } else {
      showToast(`Delete failed: ${error.message}`);
    }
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
              Offers Promo Slides<span className="text-[#C5E879]">.</span>
            </h1>
            <p className="mt-1 text-sm text-[#929E9B]">
              Customize the glassmorphic hero carousel displayed on{" "}
              <Link href="/offers" className="text-[#C5E879] underline">
                /offers
              </Link>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-full bg-[#C5E879] px-5 py-2.5 text-xs font-bold text-[#0B1519] transition hover:brightness-105"
          >
            <Plus size={16} />
            New Promo Slide
          </button>
        </div>

        <section className="mt-8">
          {loading ? (
            <div className="flex items-center gap-2.5 py-16 text-sm text-[#929E9B]">
              <Loader2 size={18} className="animate-spin text-[#C5E879]" />
              <span>Loading promo slides...</span>
            </div>
          ) : slides.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#121F23]/60 p-12 text-center">
              <Sparkles size={26} className="mx-auto text-[#C5E879]" />
              <h2 className="mt-3 text-base font-semibold">
                No promo slides yet
              </h2>
              <p className="mt-1 text-xs text-[#929E9B]">
                Create your first banner slide to showcase deals on the Offers
                page.
              </p>
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C5E879] px-5 py-2.5 text-xs font-bold text-[#0B1519]"
              >
                <Plus size={15} />
                Create First Slide
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {slides.map((slide, index) => (
                <div
                  key={slide.id}
                  className={`flex flex-col justify-between gap-5 rounded-2xl border p-5 transition sm:flex-row sm:items-center ${
                    slide.is_active
                      ? "border-white/[0.08] bg-[#121F23]"
                      : "border-white/[0.04] bg-[#121F23]/45 opacity-65"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-[#929E9B]">
                        #{index + 1}
                      </span>
                      <span className="rounded-full border border-[#C5E879]/35 bg-[#C5E879]/10 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#C5E879]">
                        {slide.badge}
                      </span>
                      {slide.promo_code && (
                        <span className="rounded-full border border-dashed border-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#F2F4F1]">
                          Code: {slide.promo_code}
                        </span>
                      )}
                      {!slide.is_active && (
                        <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold text-red-300">
                          HIDDEN
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-lg font-bold tracking-tight">
                      {slide.headline}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#929E9B]">
                      {slide.subtext}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => moveSlide(index, "up")}
                      disabled={index === 0}
                      title="Move up"
                      className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#F2F4F1] disabled:opacity-30"
                    >
                      <ArrowUp size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => moveSlide(index, "down")}
                      disabled={index === slides.length - 1}
                      title="Move down"
                      className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#F2F4F1] disabled:opacity-30"
                    >
                      <ArrowDown size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleActive(slide)}
                      title={slide.is_active ? "Hide slide" : "Show slide"}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
                    >
                      {slide.is_active ? (
                        <Eye size={15} />
                      ) : (
                        <EyeOff size={15} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(slide)}
                      title="Edit slide"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B1519] px-3 text-xs font-semibold text-[#F2F4F1] transition hover:border-[#C5E879]/50 hover:text-[#C5E879]"
                    >
                      <Pencil size={13} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteSlide(slide.id)}
                      title="Delete slide"
                      className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-red-400 transition hover:border-red-400/50 hover:bg-red-500/10"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#121F23] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-lg font-bold">
                {editingId ? "Edit Promo Slide" : "Create Promo Slide"}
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

            <div className="mt-5 rounded-xl border border-[#e4f11a]/30 bg-gradient-to-br from-[#1c1c20] to-[#0e0e10] p-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e4f11a]/35 bg-[#e4f11a]/15 px-2.5 py-0.5 text-[9px] font-extrabold tracking-wider text-[#e4f11a]">
                <Sparkles size={10} />
                {form.badge || "DISCOUNT BADGE"}
              </span>
              <p className="mt-2 text-base font-extrabold text-white">
                {form.headline || "Your bold promo headline appears here"}
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                {form.subtext || "Short supporting description for the deal."}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {form.cta_label && (
                  <span className="rounded-full bg-[#e4f11a] px-3 py-1 text-[10px] font-extrabold text-[#101010]">
                    {form.cta_label}
                  </span>
                )}
                {form.promo_code && (
                  <span className="rounded-full border border-dashed border-[#e4f11a]/45 px-3 py-1 text-[10px] font-bold text-[#e4f11a]">
                    CODE: {form.promo_code.toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-5 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Discount Badge *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. FLASH DEAL • 25% OFF"
                    value={form.badge}
                    onChange={(e) =>
                      setForm({ ...form, badge: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Promo Code (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. KARKI25"
                    value={form.promo_code}
                    onChange={(e) =>
                      setForm({ ...form, promo_code: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm uppercase text-white outline-none focus:border-[#C5E879]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                  Headline *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Upgrade Your Daily Carry Without Breaking Bank."
                  value={form.headline}
                  onChange={(e) =>
                    setForm({ ...form, headline: e.target.value })
                  }
                  className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                  Subtext *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Supporting details about the offer..."
                  value={form.subtext}
                  onChange={(e) =>
                    setForm({ ...form, subtext: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0B1519] p-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Button Label (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Explore Deals"
                    value={form.cta_label}
                    onChange={(e) =>
                      setForm({ ...form, cta_label: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                    Button Link (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. #catalogue or /shop?category=audio"
                    value={form.cta_link}
                    onChange={(e) =>
                      setForm({ ...form, cta_link: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#929E9B]">
                  Product Image URL (Optional — desktop right visual)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={form.image_url}
                  onChange={(e) =>
                    setForm({ ...form, image_url: e.target.value })
                  }
                  className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B1519] px-3.5 text-sm text-white outline-none focus:border-[#C5E879]"
                />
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
                Active (visible immediately on the Offers page)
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
                  {editingId ? "Save Changes" : "Publish Slide"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}