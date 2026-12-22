"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePomodoro } from "./PomodoroProvider";
import {
  POMODORO_PRESETS,
  getModeLabel,
  type PomodoroMode,
  type PomodoroPresetKey,
} from "@/lib/pomodoro";

interface PomodoroWidgetProps {
  sidebarCollapsed?: boolean;
}

const MODE_OPTIONS: Array<{ mode: PomodoroMode; label: string }> = [
  { mode: "focus", label: "Fokus" },
  { mode: "short_break", label: "Istirahat" },
  { mode: "long_break", label: "Panjang" },
];

const PRESET_ORDER: PomodoroPresetKey[] = ["classic", "deep", "custom"];

export function PomodoroWidget({ sidebarCollapsed = false }: PomodoroWidgetProps) {
  const {
    state,
    formattedTime,
    progressPct,
    isOpen,
    setIsOpen,
    summary,
    recent,
    notificationPermission,
    start,
    pause,
    reset,
    skip,
    switchMode,
    applyPreset,
    clearLink,
    toggleSound,
    toggleAutoStartBreak,
    requestNotificationPermission,
  } = usePomodoro();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const [showCustomInputs, setShowCustomInputs] = useState(state.preset === "custom");

  useEffect(() => {
    if (state.preset === "custom") {
      setShowCustomInputs(true);
    }
  }, [state.preset]);

  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    function onPointerDown(e: MouseEvent | TouchEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest?.('[data-pomodoro-trigger="true"]')) return;
      setIsOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [isOpen, setIsOpen]);

  const isFocus = state.mode === "focus";
  const accentColor = isFocus ? "var(--amber)" : "var(--sage)";
  const accentTint = isFocus ? "var(--amber-tint)" : "var(--sage-tint)";
  const accentBorder = isFocus ? "var(--amber-border)" : "var(--sage-border)";
  const cycleCount = state.durations.cyclesBeforeLong;
  const currentCycleSlot = (state.completedFocusCount % cycleCount) + 1;

  const anchorLeftClass = sidebarCollapsed ? "md:left-3" : "md:left-[4.25rem]";

  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <>
      {state.status !== "idle" && !isOpen ? (
        <div
          className={`fixed bottom-[4.75rem] right-3 md:right-auto md:bottom-3 ${anchorLeftClass} z-40 inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-full bg-[var(--surface)]/95 backdrop-blur-md border shadow-xl transition-all duration-150 motion-reduce:transition-none`}
          style={{ borderColor: accentBorder }}
        >
          <button
            type="button"
            data-pomodoro-trigger="true"
            onClick={() => setIsOpen(true)}
            aria-label={`Buka Pomodoro (${getModeLabel(state.mode)} ${formattedTime})`}
            className="inline-flex items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] rounded-full"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                state.status === "running" ? "animate-pulse motion-reduce:animate-none" : "opacity-60"
              }`}
              style={{ backgroundColor: accentColor }}
            />
            <span className="max-w-[110px] truncate text-[11px] font-medium text-[var(--text-secondary)]">
              {state.link.label || getModeLabel(state.mode)}
            </span>
            <span className="text-xs font-mono font-bold tabular-nums text-[var(--text-primary)]">
              {formattedTime}
            </span>
          </button>

          <button
            type="button"
            onClick={state.status === "running" ? pause : start}
            aria-label={state.status === "running" ? "Jeda timer" : "Lanjutkan timer"}
            className="w-6 h-6 rounded-full flex items-center justify-center bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            {state.status === "running" ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3 ml-0.5" aria-hidden="true" />
            )}
          </button>
        </div>
      ) : null}

      {isOpen ? (
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="Pomodoro Focus Timer"
          className={`fixed inset-x-3 bottom-[4.75rem] md:inset-x-auto md:bottom-3 ${anchorLeftClass} md:w-[336px] z-50 rounded-[1.5rem] bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl p-4 space-y-3.5 text-[var(--text-primary)] max-h-[82vh] overflow-y-auto`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-7 h-7 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: accentTint,
                  borderColor: accentBorder,
                  color: accentColor,
                }}
              >
                {isFocus ? (
                  <Timer className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Coffee className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-xs font-bold leading-tight text-[var(--text-primary)]">
                  Pomodoro Fokus
                </h2>
                <p className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                  Hari ini: {summary.sessionsToday} sesi · {summary.minutesToday} mnt
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                title={state.soundEnabled ? "Matikan bunyi selesai" : "Aktifkan bunyi selesai"}
                aria-label={state.soundEnabled ? "Matikan bunyi selesai" : "Aktifkan bunyi selesai"}
                aria-pressed={state.soundEnabled}
                className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                {state.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                )}
              </button>
              {notificationPermission !== "unsupported" ? (
                <button
                  type="button"
                  onClick={() => void requestNotificationPermission()}
                  title={
                    notificationPermission === "granted"
                      ? "Notifikasi browser aktif"
                      : "Aktifkan notifikasi browser"
                  }
                  aria-label="Izin notifikasi browser"
                  className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                >
                  {notificationPermission === "granted" ? (
                    <Bell className="w-3.5 h-3.5 text-[var(--sage)]" aria-hidden="true" />
                  ) : (
                    <BellOff className="w-3.5 h-3.5 opacity-65" aria-hidden="true" />
                  )}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup panel Pomodoro"
                className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Mode timer"
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)]"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = state.mode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(opt.mode)}
                  className={`py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    active
                      ? opt.mode === "focus"
                        ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                        : "bg-[var(--sage)] text-[#111015]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Ring & Countdown */}
          <div className="flex flex-col items-center py-1">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg viewBox="0 0 124 124" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="62"
                  cy="62"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--track-bg)"
                  strokeWidth="8"
                />
                <circle
                  cx="62"
                  cy="62"
                  r={ringRadius}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-200 motion-reduce:transition-none"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[28px] leading-none font-mono font-bold tabular-nums tracking-tight text-[var(--text-primary)]">
                  {formattedTime}
                </span>
                <span className="mt-1 text-[10px] font-medium text-[var(--text-muted)]">
                  {getModeLabel(state.mode)} · Siklus {currentCycleSlot}/{cycleCount}
                </span>
              </div>
            </div>

            {state.link.label ? (
              <div className="mt-2 inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px]">
                <Flame className="w-3 h-3 text-[var(--amber)] shrink-0" aria-hidden="true" />
                <span className="text-[var(--text-secondary)] truncate">
                  {state.link.linkedType === "task"
                    ? "Task"
                    : state.link.linkedType === "course"
                      ? "Belajar"
                      : "Fokus"}
                  : <strong className="text-[var(--text-primary)]">{state.link.label}</strong>
                </span>
                <button
                  type="button"
                  onClick={clearLink}
                  aria-label="Lepas target fokus"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--amber)] rounded-full"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>

          {/* Primary Controls */}
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={reset}
              title="Reset timer"
              aria-label="Reset timer"
              className="w-9 h-9 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={state.status === "running" ? pause : start}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold cursor-pointer transition-opacity motion-reduce:transition-none hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              style={{
                backgroundColor: accentColor,
                color: isFocus ? "var(--amber-ink)" : "#111015",
              }}
            >
              {state.status === "running" ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{state.status === "paused" ? "Lanjut" : "Mulai"}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={skip}
              title="Lewati ke fase berikutnya"
              aria-label="Lewati ke fase berikutnya"
              className="w-9 h-9 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Presets */}
          <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {PRESET_ORDER.map((presetKey) => {
                  const preset = POMODORO_PRESETS[presetKey];
                  const active = state.preset === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => {
                        if (presetKey === "custom") {
                          setShowCustomInputs(true);
                          applyPreset("custom");
                        } else {
                          setShowCustomInputs(false);
                          applyPreset(presetKey);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold border cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                        active
                          ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                          : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleAutoStartBreak}
                aria-pressed={state.autoStartBreak}
                className={`px-2 py-1 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                  state.autoStartBreak
                    ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Auto lanjut
              </button>
            </div>

            {showCustomInputs ? (
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
                  <span>Fokus (m)</span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={state.durations.focusMin}
                    onChange={(e) =>
                      applyPreset("custom", { focusMin: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
                  <span>Rehat (m)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={state.durations.shortBreakMin}
                    onChange={(e) =>
                      applyPreset("custom", { shortBreakMin: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
                  <span>Panjang (m)</span>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={state.durations.longBreakMin}
                    onChange={(e) =>
                      applyPreset("custom", { longBreakMin: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  />
                </label>
              </div>
            ) : null}
          </div>

          {/* Summary & Recent Sessions */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-secondary)]">
                Sesi Terbaru
              </span>
              <span className="font-mono tabular-nums">
                7h: {summary.sessions7d} sesi ({summary.minutes7d} mnt)
              </span>
            </div>
            {recent.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Belum ada sesi fokus tercatat.
              </p>
            ) : (
              <ul className="space-y-1">
                {recent.slice(0, 3).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px]"
                  >
                    <span className="truncate text-[var(--text-secondary)]">
                      {item.label || "Fokus Bebas"}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--amber)] shrink-0">
                      {item.actualMin} mnt
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
