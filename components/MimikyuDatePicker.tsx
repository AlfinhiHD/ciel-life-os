"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { getWibParts } from "@/lib/time-theme";

export interface MimikyuDatePickerProps {
  value: string;
  onChange: (nextDate: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  clearable?: boolean;
  presetMode?: "future" | "past" | "any";
  size?: "sm" | "md";
  fullWidth?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const SHORT_MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const parsed = parseIsoDate(baseIso);
  if (!parsed) return baseIso;
  const d = new Date(Date.UTC(parsed.year, parsed.month, parsed.day + deltaDays));
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatDisplayDate(iso: string, todayIso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const base = `${parsed.day} ${SHORT_MONTH_NAMES[parsed.month]} ${parsed.year}`;
  if (iso === todayIso) {
    return `${parsed.day} ${SHORT_MONTH_NAMES[parsed.month]} (Hari ini)`;
  }
  return base;
}

export function MimikyuDatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  min,
  max,
  clearable = true,
  presetMode = "future",
  size = "md",
  fullWidth = false,
  disabled = false,
  id,
  ariaLabel,
}: MimikyuDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 288,
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const todayIso = getWibParts().isoDate;
  const todayParsed = parseIsoDate(todayIso) || {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  };

  const parsedValue = value ? parseIsoDate(value) : null;
  const [viewYear, setViewYear] = useState(parsedValue ? parsedValue.year : todayParsed.year);
  const [viewMonth, setViewMonth] = useState(parsedValue ? parsedValue.month : todayParsed.month);

  // Sync displayed calendar month when value changes externally or popover opens
  useEffect(() => {
    const target = (value ? parseIsoDate(value) : null) || parseIsoDate(todayIso);
    if (target) {
      setViewYear(target.year);
      setViewMonth(target.month);
    }
  }, [value, open, todayIso]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = 288;
    const popHeight = popoverRef.current?.offsetHeight || 336;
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
  }, [open, viewYear, viewMonth, updatePosition]);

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

  const isDisabledIso = (iso: string) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const presets =
    presetMode === "past"
      ? [
          { label: "Hari ini", val: todayIso },
          { label: "Kemarin", val: shiftIsoDate(todayIso, -1) },
          { label: "-2 hari", val: shiftIsoDate(todayIso, -2) },
          { label: "-7 hari", val: shiftIsoDate(todayIso, -7) },
        ]
      : presetMode === "any"
        ? [
            { label: "Kemarin", val: shiftIsoDate(todayIso, -1) },
            { label: "Hari ini", val: todayIso },
            { label: "Besok", val: shiftIsoDate(todayIso, 1) },
          ]
        : [
            { label: "Hari ini", val: todayIso },
            { label: "Besok", val: shiftIsoDate(todayIso, 1) },
            { label: "+3 hari", val: shiftIsoDate(todayIso, 3) },
            { label: "+7 hari", val: shiftIsoDate(todayIso, 7) },
          ];

  const firstDayOffset = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const yearOptions: number[] = [];
  const baseYear = todayParsed.year;
  for (let y = baseYear - 5; y <= baseYear + 5; y++) {
    yearOptions.push(y);
  }
  if (!yearOptions.includes(viewYear)) {
    yearOptions.push(viewYear);
    yearOptions.sort((a, b) => a - b);
  }

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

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
            aria-label="Pilih Tanggal"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[80] rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl p-3.5 space-y-3"
          >
            <div className="flex flex-wrap gap-1.5">
              {presets.map((q) => {
                const qDisabled = isDisabledIso(q.val);
                return (
                  <button
                    key={q.label}
                    type="button"
                    disabled={qDisabled}
                    onClick={() => {
                      onChange(q.val);
                      setOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      value === q.val
                        ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg hover:bg-[var(--inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 min-w-0">
                <select
                  aria-label="Pilih bulan"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)] cursor-pointer"
                >
                  {MONTH_NAMES.map((mName, idx) => (
                    <option key={mName} value={idx}>
                      {mName}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Pilih tahun"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-mono font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)] cursor-pointer"
                >
                  {yearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg hover:bg-[var(--inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono text-[var(--text-muted)]">
              {["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mg"].map((d) => (
                <div key={d} className="py-0.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} />;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const selected = value === iso;
                const isToday = iso === todayIso;
                const cellDisabled = isDisabledIso(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={cellDisabled}
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={`h-7 rounded-lg text-xs font-mono tabular-nums cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                      selected
                        ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                        : isToday
                          ? "ring-1 ring-[var(--amber)] text-[var(--amber)] font-semibold hover:bg-[var(--amber-tint)]"
                          : "hover:bg-[var(--inset)] text-[var(--text-primary)]"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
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
          <Calendar className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" aria-hidden="true" />
          <span className={`truncate ${value ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}>
            {value ? formatDisplayDate(value, todayIso) : placeholder}
          </span>
        </span>
        {clearable && value && !disabled ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Hapus tanggal"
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
