"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

interface MimikyuDatePickerProps {
  value: string;
  onChange: (nextDate: string) => void;
  placeholder?: string;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function MimikyuDatePicker({
  value,
  onChange,
  placeholder = "Pilih tenggat",
}: MimikyuDatePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const initialDate = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(
    Number.isNaN(initialDate.getTime()) ? new Date().getFullYear() : initialDate.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState(
    Number.isNaN(initialDate.getTime()) ? new Date().getMonth() : initialDate.getMonth()
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const firstDayOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] cursor-pointer transition-colors"
      >
        <Calendar className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" />
        <span>{value || placeholder}</span>
        {value ? (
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
                e.stopPropagation();
                onChange("");
              }
            }}
            className="ml-1 text-[var(--text-muted)] hover:text-[var(--coral)]"
          >
            <X className="w-3 h-3" />
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Pilih Tanggal"
          className="absolute right-0 mt-2 w-72 rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl p-3.5 z-50 space-y-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Hari ini", val: addDaysIso(0) },
              { label: "Besok", val: addDaysIso(1) },
              { label: "+3 hari", val: addDaysIso(3) },
              { label: "+7 hari", val: addDaysIso(7) },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  onChange(q.val);
                  setOpen(false);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                  value === q.val
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs font-bold px-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1 rounded-lg hover:bg-[var(--inset)] cursor-pointer"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1 rounded-lg hover:bg-[var(--inset)] cursor-pointer"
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
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-7 rounded-lg text-xs font-mono cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                      : "hover:bg-[var(--inset)] text-[var(--text-primary)]"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
