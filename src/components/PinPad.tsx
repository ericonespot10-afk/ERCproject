"use client";

import { useEffect } from "react";

interface Props {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  disabled?: boolean;
  size?: "lg" | "md";
}

function BackspaceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M21 5H9l-7 7 7 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" strokeLinejoin="round" />
      <path d="m12 9 6 6m0-6-6 6" strokeLinecap="round" />
    </svg>
  );
}

export function PinDots({ value, length = 4, tone = "default" }: { value: string; length?: number; tone?: "default" | "error" }) {
  return (
    <div className="flex justify-center gap-5" aria-label={`${value.length} of ${length} digits entered`} role="status">
      {Array.from({ length }, (_, i) => (
        <span
          key={i}
          className={`h-7 w-7 rounded-full border-4 transition-colors ${
            tone === "error"
              ? "border-red-500 bg-red-500"
              : i < value.length
                ? "border-brand-600 bg-brand-600"
                : "border-ink-300 bg-surface"
          }`}
        />
      ))}
    </div>
  );
}

export default function PinPad({ value, onChange, length = 4, disabled = false, size = "lg" }: Props) {
  // Physical keyboard support (handy for testing on a laptop or with a Bluetooth keyboard).
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (/^\d$/.test(e.key)) {
        if (value.length < length) onChange(value + e.key);
        e.preventDefault();
      } else if (e.key === "Backspace") {
        onChange(value.slice(0, -1));
        e.preventDefault();
      } else if (e.key === "Escape" || e.key === "Delete") {
        onChange("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [value, onChange, length, disabled]);

  const press = (d: string) => {
    if (disabled || value.length >= length) return;
    onChange(value + d);
  };

  const h = size === "lg" ? "h-16 sm:h-20" : "h-16";
  const digit = size === "lg" ? "text-3xl sm:text-4xl" : "text-3xl";
  // Each key keeps a comfortable touch target and never shrinks below 64×60px, so labels can't collide.
  const base = `${h} min-h-[60px] min-w-[64px] select-none overflow-hidden rounded-2xl font-semibold shadow-sm transition active:scale-[0.97] disabled:opacity-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-300`;

  return (
    <div className="grid grid-cols-[repeat(3,minmax(64px,1fr))] gap-3 sm:gap-4" role="group" aria-label="PIN keypad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button
          key={d}
          type="button"
          disabled={disabled}
          onClick={() => press(d)}
          className={`${base} ${digit} border-2 border-ink-200 bg-surface text-ink-900 active:bg-brand-50`}
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        disabled={disabled || value.length === 0}
        onClick={() => onChange("")}
        className={`${base} border-2 border-ink-200 bg-ink-100 px-1 text-base whitespace-nowrap uppercase tracking-wide text-ink-700 sm:text-xl active:bg-ink-200`}
      >
        Clear
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => press("0")}
        className={`${base} ${digit} border-2 border-ink-200 bg-surface text-ink-900 active:bg-brand-50`}
      >
        0
      </button>
      <button
        type="button"
        aria-label="Backspace"
        disabled={disabled || value.length === 0}
        onClick={() => onChange(value.slice(0, -1))}
        className={`${base} flex items-center justify-center border-2 border-ink-200 bg-ink-100 text-ink-700 active:bg-ink-200`}
      >
        <BackspaceIcon />
      </button>
    </div>
  );
}
