"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, X } from "lucide-react";

export interface MimikyuTimePickerProps {
  value: string;
  onChange: (nextTime: string) => void;
  presetMode?: "general" | "sleep";
  clearable?: boolean;
  size?: "sm" | "md";
  fullWidth?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

const GENERAL_PRESETS = [
  { label: "Pagi", val: "08:30" },
  { label: "Siang", val: "12:30" },
  { label: "Sore", val: "16:30" },
  { label: "Malam", val: "20:30" },
];

const SLEEP_PRESETS = [
  { label: "21:30", val: "21:30" },
  { label: "22:00", val: "22:00" },
  { label: "22:30", val: "22:30" },
  { label: "23:00", val: "23:00" },
  { label: "23:30", val: "23:30" },
  { label: "00:00", val: "00:00" },
];

function parseHhmm(val: string): { hour: string; minute: string } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((val || "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return {
    hour: String(h).padStart(2, "0"),
    minute: String(min).padStart(2, "0"),
  };
}

export function MimikyuTimePicker({
  value,
  onChange,
  presetMode = "general",
  clearable = false,
  size = "md",
  fullWidth = false,
  disabled = false,
  id,
  ariaLabel,
  placeholder = "Pilih jam",
}: MimikyuTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 244,
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hourListRef = useRef<HTMLDivElement | null>(null);
  const minuteListRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseHhmm(value);
  const selectedHour = parsed?.hour ?? (presetMode === "sleep" ? "22" : "12");
  const selectedMinute = parsed?.minute ?? (presetMode === "sleep" ? "30" : "00");

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = 244;
    const popHeight = popoverRef.current?.offsetHeight || 292;
    const margin = 8;

    let left = rect.left;
    if (left + popWidth > window.innerWidth - margin) {
      left = Math.max(margin, rect.right - popWidth);
    }
    if (left < margin) left = margin;

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    let top = rect.bottom + 6;
    if (spaceBelow < popHeight && spaceAbove > spaceBelow) {
      top = Math.max(margin, rect.top - popHeight - 6);
    } else if (top + popHeight > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - popHeight - margin);
    }

    setCoords({ top, left, width: popWidth });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  // Center selected hour & minute when opened
  useEffect(() => {
    if (!open) return;
    const hBtn = hourListRef.current?.querySelector<HTMLButtonElement>(`[data-hour="${selectedHour}"]`);
    const mBtn = minuteListRef.current?.querySelector<HTMLButtonElement>(`[data-min="${selectedMinute}"]`);
    hBtn?.scrollIntoView({ block: "center" });
    mBtn?.scrollIntoView({ block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (disabled) {
      setOpen(false);
      return;
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function onClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onScrollOrResize(e: Event) {
      if (e.type === "scroll" && popoverRef.current?.contains(e.target as Node)) {
        return;
      }
      updatePosition();
    }

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onClickOutside);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, disabled, updatePosition]);

  const presets = presetMode === "sleep" ? SLEEP_PRESETS : GENERAL_PRESETS;
  const sizeClass =
    size === "sm"
      ? "px-2.5 py-1.5 text-[11px] rounded-lg gap-1.5"
      : "px-3 py-2 text-xs rounded-xl gap-2";

  const popoverNode =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Pilih Jam WIB"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[80] rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl p-3 space-y-2.5"
          >
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => {
                const active = parsed && `${parsed.hour}:${parsed.minute}` === p.val;
                return (
                  <button
                    key={p.val}
                    type="button"
                    onClick={() => {
                      onChange(p.val);
                      setOpen(false);
                    }}
                    className={`px-2 py-1 rounded-full text-[10px] font-mono font-semibold border cursor-pointer transition-colors ${
                      active
                        ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
                    }`}
                  >
                    {presetMode === "sleep" ? p.label : `${p.label} ${p.val}`}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] text-center">
                  Jam
                </div>
                <div
                  ref={hourListRef}
                  className="h-40 overflow-y-auto rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-1 space-y-0.5"
                >
                  {HOURS.map((h) => {
                    const active = h === selectedHour && Boolean(parsed);
                    return (
                      <button
                        key={h}
                        type="button"
                        data-hour={h}
                        onClick={() => onChange(`${h}:${selectedMinute}`)}
                        className={`w-full py-1 rounded-lg text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                            : "text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] text-center">
                  Menit
                </div>
                <div
                  ref={minuteListRef}
                  className="h-40 overflow-y-auto rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-1 space-y-0.5"
                >
                  {MINUTES.map((min) => {
                    const active = min === selectedMinute && Boolean(parsed);
                    return (
                      <button
                        key={min}
                        type="button"
                        data-min={min}
                        onClick={() => onChange(`${selectedHour}:${min}`)}
                        className={`w-full py-1 rounded-lg text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                            : "text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                        }`}
                      >
                        {min}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {parsed ? `${parsed.hour}:${parsed.minute} WIB` : "--:-- WIB"}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!parsed) {
                    onChange(`${selectedHour}:${selectedMinute}`);
                  }
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer hover:opacity-95"
              >
                <Check className="w-3 h-3" />
                <span>Selesai</span>
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={rootRef} className={`relative ${fullWidth ? "w-full block" : "inline-block"}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={`${fullWidth ? "w-full justify-between" : ""} flex items-center bg-[var(--inset)] border ${
          open ? "border-[var(--amber)]" : "border-[var(--border-default)] hover:border-[var(--amber)]"
        } font-mono text-[var(--text-primary)] cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${sizeClass}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Clock className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" aria-hidden="true" />
          <span className={`truncate tabular-nums ${parsed ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}>
            {parsed ? `${parsed.hour}:${parsed.minute} WIB` : placeholder}
          </span>
        </span>
        {clearable && parsed && !disabled ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Hapus jam"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onChange("");
              }
            }}
            className="ml-1 text-[var(--text-muted)] hover:text-[var(--coral)] shrink-0"
          >
            <X className="w-3 h-3" />
          </span>
        ) : null}
      </button>
      {popoverNode}
    </div>
  );
}
