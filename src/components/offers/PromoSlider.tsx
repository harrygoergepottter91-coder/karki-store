"use client";

import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/app/providers";

export interface PromoSlide {
  id: string;
  badge: string;
  headline: string;
  subtext: string;
  cta_label?: string | null;
  cta_link?: string | null;
  promo_code?: string | null;
  image_url?: string | null;
  sort_order: number;
}

const AUTOPLAY_INTERVAL = 5000;

export default function PromoSlider({
  onClaimPromo,
}: {
  onClaimPromo?: (code: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const { cart } = useStore();

  const [slides, setSlides] = useState<PromoSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [currentIndex, setCurrentIndex] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef<number | null>(null);

  useEffect(() => {
    const fetchSlides = async () => {
      const { data, error } = await supabase
        .from("promo_slides")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (!error && data) {
        setSlides(data);
        setCurrentIndex(1);
      }
      setLoading(false);
    };

    fetchSlides();
  }, [supabase]);

  const total = slides.length;

  const extendedSlides =
    total > 1 ? [slides[total - 1], ...slides, slides[0]] : slides;

  const goToSlide = useCallback((index: number) => {
    setIsTransitioning(true);
    setCurrentIndex(index);
  }, []);

  const nextSlide = useCallback(() => {
    if (total <= 1) return;
    goToSlide(currentIndex + 1);
  }, [currentIndex, total, goToSlide]);

  const prevSlide = useCallback(() => {
    if (total <= 1) return;
    goToSlide(currentIndex - 1);
  }, [currentIndex, total, goToSlide]);

  const handleTransitionEnd = () => {
    if (total <= 1) return;
    if (currentIndex === 0) {
      setIsTransitioning(false);
      setCurrentIndex(total);
    } else if (currentIndex === total + 1) {
      setIsTransitioning(false);
      setCurrentIndex(1);
    }
  };

  useEffect(() => {
    if (total <= 1 || isPaused || isDragging) return;
    const timer = setInterval(nextSlide, AUTOPLAY_INTERVAL);
    return () => clearInterval(timer);
  }, [total, isPaused, isDragging, nextSlide]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (total <= 1) return;
    if ((e.target as HTMLElement).closest("button, a")) return;

    dragStartX.current = e.clientX;
    setIsDragging(true);
    setIsTransitioning(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || dragStartX.current === null) return;
    setDragOffset(e.clientX - dragStartX.current);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    const threshold = 55;
    if (dragOffset < -threshold) {
      nextSlide();
    } else if (dragOffset > threshold) {
      prevSlide();
    } else {
      setIsTransitioning(true);
    }

    setDragOffset(0);
    dragStartX.current = null;
  };

  const claimPromoCode = (id: string, rawCode: string, customLink?: string | null) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) return;

    try {
      navigator.clipboard?.writeText(cleanCode);
      localStorage.setItem("karki_pending_promo", cleanCode);
    } catch {
      // Ignore clipboard/storage errors
    }

    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
    onClaimPromo?.(cleanCode);

    // If bag already has items, take shopper straight to checkout with code auto-applied
    if (cart.length > 0) {
      router.push(`/checkout?promo=${encodeURIComponent(cleanCode)}`);
      return;
    }

    // If slide points to a specific product or external path, follow it with ?promo=
    if (
      customLink &&
      customLink.trim() &&
      !["/shop", "/offers", "#"].includes(customLink.trim())
    ) {
      const target = customLink.trim();
      const separator = target.includes("?") ? "&" : "?";
      router.push(`${target}${separator}promo=${encodeURIComponent(cleanCode)}`);
      return;
    }

    // Otherwise stay on the page and scroll smoothly to the catalogue
    document
      .querySelector(".shop-toolbar")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (loading) {
    return (
      <div className="promo-slider-skeleton">
        <div className="promo-skeleton-shimmer" />
      </div>
    );
  }

  if (total === 0) return null;

  const activeRealIndex =
    total <= 1
      ? 0
      : currentIndex === 0
      ? total - 1
      : currentIndex === total + 1
      ? 0
      : currentIndex - 1;

  const translatePercent = total <= 1 ? 0 : -(currentIndex * 100);

  return (
    <section
      className="promo-slider-wrapper"
      aria-label="Special Offers"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        setIsPaused(false);
        if (isDragging) handlePointerUp();
      }}
    >
      <div
        className="promo-slider-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="promo-slider-track"
          onTransitionEnd={handleTransitionEnd}
          style={{
            transform: `translate3d(calc(${translatePercent}% + ${dragOffset}px), 0, 0)`,
            transition: isTransitioning
              ? "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
        >
          {extendedSlides.map((slide, idx) => {
            const slideNum =
              total <= 1
                ? 1
                : idx === 0
                ? total
                : idx === total + 1
                ? 1
                : idx;

            const hasValidImage =
              Boolean(slide.image_url?.trim()) && !brokenImages[slide.id];

            const hasPromo = Boolean(slide.promo_code?.trim());

            return (
              <div className="promo-slide" key={`${slide.id}-${idx}`}>
                <div
                  className={`promo-card ${
                    hasValidImage ? "promo-card--with-bg" : ""
                  }`}
                >
                  {/* Full-Card Background Photo + Dark Glass Scrim */}
                  {hasValidImage && (
                    <>
                      <img
                        src={slide.image_url!.trim()}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="promo-bg-image"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [slide.id]: true,
                          }))
                        }
                      />
                      <div className="promo-bg-overlay" aria-hidden="true" />
                    </>
                  )}

                  {/* Ambient Lime Glow & Watermark */}
                  <div className="promo-glow" aria-hidden="true" />
                  <span className="promo-watermark" aria-hidden="true">
                    {String(slideNum).padStart(2, "0")}
                  </span>

                  <div className="promo-content">
                    <div className="promo-badge">
                      <Sparkles size={12} />
                      <span>{slide.badge}</span>
                    </div>

                    <h2 className="promo-headline">{slide.headline}</h2>
                    <p className="promo-subtext">{slide.subtext}</p>

                    <div className="promo-actions">
                      {hasPromo ? (
                        <button
                          type="button"
                          onClick={() =>
                            claimPromoCode(
                              slide.id,
                              slide.promo_code!,
                              slide.cta_link
                            )
                          }
                          className="promo-cta"
                        >
                          <span>
                            {slide.cta_label ||
                              (cart.length > 0
                                ? "Apply at checkout"
                                : "Claim deal")}
                          </span>
                          <ArrowUpRight size={15} />
                        </button>
                      ) : (
                        slide.cta_label &&
                        slide.cta_link && (
                          <Link href={slide.cta_link} className="promo-cta">
                            <span>{slide.cta_label}</span>
                            <ArrowUpRight size={15} />
                          </Link>
                        )
                      )}

                      {hasPromo && (
                        <button
                          type="button"
                          onClick={() =>
                            claimPromoCode(
                              slide.id,
                              slide.promo_code!,
                              slide.cta_link
                            )
                          }
                          className="promo-code-pill"
                          title="Claim & apply promo code"
                        >
                          <span className="promo-code-label">
                            {copiedId === slide.id ? "APPLIED:" : "CODE:"}
                          </span>
                          <strong>{slide.promo_code}</strong>
                          {copiedId === slide.id ? (
                            <Check size={13} className="promo-copied-icon" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={prevSlide}
              className="promo-arrow promo-arrow-prev"
              aria-label="Previous offer"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              className="promo-arrow promo-arrow-next"
              aria-label="Next offer"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="promo-dots" role="tablist">
          {slides.map((s, i) => {
            const isActive = i === activeRealIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => goToSlide(i + 1)}
                className={`promo-dot ${isActive ? "active" : ""}`}
              >
                {isActive && (
                  <span
                    className="promo-dot-progress"
                    style={{
                      animationDuration: `${AUTOPLAY_INTERVAL}ms`,
                      animationPlayState:
                        isPaused || isDragging ? "paused" : "running",
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}