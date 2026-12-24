"use client";

import { useEffect, type ReactNode } from "react";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: "md" | "lg";
}

export default function Modal({ title, onClose, children, footer, width = "md" }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-3xl bg-surface shadow-2xl ${
          width === "lg" ? "max-w-3xl" : "max-w-xl"
        }`}
      >
        <div className="flex items-center justify-between border-b border-ink-200 px-7 py-4">
          <h2 className="text-2xl font-bold text-ink-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-14 w-14 items-center justify-center rounded-full text-3xl text-ink-500 hover:bg-ink-100"
          >
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-7 py-6">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-ink-200 bg-ink-50 px-7 py-4">{footer}</div>}
      </div>
    </div>
  );
}
