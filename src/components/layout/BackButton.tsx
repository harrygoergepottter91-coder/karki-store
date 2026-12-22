"use client";

import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes } from "react";
import { ChevronLeft } from "lucide-react";

export type BackButtonVariant = "primary" | "ghost";

type BackButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "onClick" | "type"
> & {
  onBack: () => void;
  variant?: BackButtonVariant;
};

const variantClasses: Record<BackButtonVariant, string> = {
  primary:
    "border-transparent bg-[#a0ad3b] text-[#171b0a] shadow-[4px_4px_8px_rgba(0,0,0,0.22),-3px_-3px_7px_rgba(255,255,255,0.22),inset_1px_1px_1px_rgba(255,255,255,0.55)]",
  ghost:
    "border-[#a0ad3b]/60 bg-transparent text-[#c0cc69] [text-shadow:0_0_7px_rgba(160,173,59,0.3)] shadow-[inset_0_0_8px_rgba(160,173,59,0.08),0_0_10px_rgba(160,173,59,0.08)]",
};

export default function BackButton({
  onBack,
  variant = "primary",
  className = "",
  disabled = false,
  ...buttonProps
}: BackButtonProps) {
  const [isActivating, setIsActivating] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const activeVariant = isActivating ? "primary" : variant;
  const buttonClassName = [
    "[clip-path:polygon(11px_0,100%_0,100%_100%,11px_100%,0_50%)]",
    "inline-flex h-[34px] w-fit min-w-[78px] items-center justify-center gap-[3px]",
    "rounded-[10px] border px-[11px] text-[11px] font-semibold leading-none",
    "transition-[background-color,color,box-shadow,transform] duration-300",
    "focus-visible:outline focus-visible:outline-2",
    "focus-visible:outline-offset-2 focus-visible:outline-[#a0ad3b]",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variantClasses[activeVariant],
    className,
  ].join(" ");

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    },
    []
  );

  const activateBack = () => {
    if (disabled || isActivating || timeoutRef.current !== null) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      onBack();
      return;
    }

    setIsActivating(true);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      setIsActivating(false);
      onBack();
    }, 320);

    buttonRef.current?.animate(
      [
        {
          boxShadow:
            "4px 4px 8px rgba(0,0,0,0.22), -3px -3px 7px rgba(255,255,255,0.28), inset 1px 1px 1px rgba(255,255,255,0.85)",
          transform: "translateY(0)",
        },
        {
          boxShadow:
            "0 0 18px 4px rgba(160,173,59,0.48), inset 0 0 10px rgba(255,255,255,0.35)",
          transform: "translateY(-3px)",
        },
        {
          boxShadow:
            "4px 4px 8px rgba(0,0,0,0.22), -3px -3px 7px rgba(255,255,255,0.28), inset 1px 1px 1px rgba(255,255,255,0.85)",
          transform: "translateY(0)",
        },
      ],
      { duration: 320, easing: "ease-out" }
    );
  };

  return (
    <button
      {...buttonProps}
      ref={buttonRef}
      type="button"
      disabled={disabled}
      aria-busy={isActivating}
      onClick={activateBack}
      className={buttonClassName}
    >
      <ChevronLeft size={15} strokeWidth={2.25} aria-hidden="true" />
      <span>Back</span>
    </button>
  );
}
