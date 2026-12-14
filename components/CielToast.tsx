"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";

export type CielToastTone = "sage" | "amber" | "coral";

export interface CielToastPayload {
  message: string;
  tone?: CielToastTone;
  title?: string;
}

export function showCielToast(input: string | CielToastPayload): void {
  if (typeof window === "undefined") return;
  const detail: CielToastPayload =
    typeof input === "string" ? { message: input, tone: "sage" } : input;
  window.dispatchEvent(new CustomEvent<CielToastPayload>("ciel-toast", { detail }));
}

export function CielToastHost() {
  const [toast, setToast] = useState<(CielToastPayload & { id: number }) | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    function onToast(e: Event) {
      const detail = (e as CustomEvent<CielToastPayload>).detail;
      if (!detail?.message) return;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      const id = Date.now();
      setToast({
        id,
        title: detail.title || "Ciel",
        message: detail.message,
        tone: detail.tone || "sage",
      });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    }
    window.addEventListener("ciel-toast", onToast);
    return () => {
      window.removeEventListener("ciel-toast", onToast);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!toast) return null;

  const tone = toast.tone || "sage";
  const borderClass =
    tone === "coral"
      ? "border-[var(--coral-border)] bg-[var(--surface)]"
      : tone === "amber"
      ? "border-[var(--amber-border)] bg-[var(--surface)]"
      : "border-[var(--sage-border)] bg-[var(--surface)]";
  const ringClass =
    tone === "coral"
      ? "border-[var(--coral)]"
      : tone === "amber"
      ? "border-[var(--amber)]"
      : "border-[var(--sage)]";
  const iconColor =
    tone === "coral"
      ? "text-[var(--coral)]"
      : tone === "amber"
      ? "text-[var(--amber)]"
      : "text-[var(--sage)]";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3.5 right-3.5 z-[90] max-w-[calc(100vw-1.75rem)] sm:max-w-sm pointer-events-auto motion-reduce:transition-none"
    >
      <div
        className={`flex items-center gap-2.5 pl-2 pr-2.5 py-2 rounded-2xl border shadow-2xl backdrop-blur-md ${borderClass}`}
      >
        <div className="relative shrink-0">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className={`w-9 h-9 rounded-full object-cover border-2 ${ringClass}`}
          />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--surface)] flex items-center justify-center">
            {tone === "coral" ? (
              <AlertCircle className={`w-3 h-3 ${iconColor}`} />
            ) : tone === "amber" ? (
              <Info className={`w-3 h-3 ${iconColor}`} />
            ) : (
              <CheckCircle2 className={`w-3 h-3 ${iconColor}`} />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-[var(--text-primary)] leading-tight">
            {toast.title}
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-snug break-words">
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Tutup notifikasi Ciel"
          className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--inset)] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
