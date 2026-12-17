"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Minus,
  Moon,
  Pencil,
  Plus,
  Send,
} from "lucide-react";
import { PaceRing } from "@/components/PaceRing";
import type { DashboardSnapshot, HealthHistoryDay, PrayerStatusItem } from "@/lib/types";
import {
  type CareCheckItem,
  DEFAULT_BAB_14D,
  DEFAULT_SCROLL_14D,
  DEMO_WORKOUT,
  formatWibDateShort,
  formatWorkoutDurationAndPace,
  formatWorkoutSourceBadge,
  formatWorkoutTimeLabel,
} from "./health-utils";

export interface QuickWorkoutInput {
  sportType: string;
  title: string;
  durationMin: number;
  distanceKm: number;
  caloriesBurned: number;
  avgHr: number | null;
}

interface HealthChecklistTabProps {
  snap: DashboardSnapshot;
  todayIso: string;
  historyDays: HealthHistoryDay[];
  showPrayerStrip: boolean;
  onToggleShowPrayer: () => void;
  onTogglePrayer: (prayer: PrayerStatusItem) => Promise<void>;
  onSmokingAdjust: (delta: -1 | 1) => Promise<void>;
  babCheckedToday: boolean;
  scrollCheckedToday: boolean;
  morningWorkoutDone: boolean;
  nightFaceWash: boolean;
  nightBrushTeeth: boolean;
  sleepNoHp: boolean;
  sleepCheckedToday: boolean;
  bedtimeInput: string;
  onChangeBedtimeInput: (val: string) => void;
  onToggleBabClean: () => Promise<void>;
  onToggleScrollClean: () => Promise<void>;
  onToggleDailyHabit: (
    step: "face_wash_night" | "brush_teeth_night" | "sleep_no_hp" | "morning_workout"
  ) => Promise<void>;
  onSaveSleepClean: () => Promise<void>;
  onSubmitWorkout: (input: QuickWorkoutInput) => Promise<boolean>;
  careItems: CareCheckItem[];
  onToggleCareDone: (id: string) => Promise<void>;
  onScheduleCareReminder: (id: string, dateStr: string) => Promise<void>;
  onAddCareItem: (input: {
    title: string;
    cadence: string;
    dueDate: string;
    note: string;
  }) => Promise<boolean>;
  quickMealText: string;
  onChangeQuickMealText: (val: string) => void;
  onSubmitQuickMeal: () => Promise<void>;
  quickMealBusy: boolean;
  onAddWater250: () => Promise<void>;
  onSaveWeight: (weightKg: number) => Promise<void>;
  onOpenCaloriesTab: () => void;
  onOpenReportDate: (isoDate: string) => void;
}

export function HealthChecklistTab({
  snap,
  todayIso,
  historyDays,
  showPrayerStrip,
  onToggleShowPrayer,
  onTogglePrayer,
  onSmokingAdjust,
  babCheckedToday,
  scrollCheckedToday,
  morningWorkoutDone,
  nightFaceWash,
  nightBrushTeeth,
  sleepNoHp,
  sleepCheckedToday,
  bedtimeInput,
  onChangeBedtimeInput,
  onToggleBabClean,
  onToggleScrollClean,
  onToggleDailyHabit,
  onSaveSleepClean,
  onSubmitWorkout,
  careItems,
  onToggleCareDone,
  onScheduleCareReminder,
  onAddCareItem,
  quickMealText,
  onChangeQuickMealText,
  onSubmitQuickMeal,
  quickMealBusy,
  onAddWater250,
  onSaveWeight,
  onOpenCaloriesTab,
  onOpenReportDate,
}: HealthChecklistTabProps) {
  const [checklistTab, setChecklistTab] = useState<"daily" | "periodic">("daily");
  const [workoutFormOpen, setWorkoutFormOpen] = useState(false);
  const [woSportType, setWoSportType] = useState("Run");
  const [woTitle, setWoTitle] = useState("");
  const [woDurationMin, setWoDurationMin] = useState("30");
  const [woDistanceKm, setWoDistanceKm] = useState("3.5");
  const [woCaloriesBurned, setWoCaloriesBurned] = useState("250");
  const [savingWorkout, setSavingWorkout] = useState(false);

  const [expandedCareId, setExpandedCareId] = useState<string | null>(null);
  const [careAdding, setCareAdding] = useState(false);
  const [careTitle, setCareTitle] = useState("");
  const [careCadence, setCareCadence] = useState("Tiap 6 bulan");
  const [careDueDate, setCareDueDate] = useState("");
  const [careNote, setCareNote] = useState("");

  const [editingWeight, setEditingWeight] = useState(false);
  const [weightDraft, setWeightDraft] = useState(String(snap.calories.weightKg));

  const smokingToday = snap.habits.smokingToday;
  const smokingQuota = Math.max(1, snap.habits.smokingQuota);
  const overSticks = Math.max(0, smokingToday - smokingQuota);
  const isOverSmoke = overSticks > 0;
  const smokeBarsCount = Math.max(smokingQuota, smokingToday);

  const sleepDone = sleepCheckedToday || snap.habits.sleepMinutes > 0;
  const dailyDoneCount = [
    morningWorkoutDone,
    babCheckedToday,
    scrollCheckedToday,
    nightFaceWash,
    nightBrushTeeth,
    sleepNoHp,
  ].filter(Boolean).length;
  const careDoneCount = careItems.filter((it) => it.done).length;

  const activeWorkout = snap.latestWorkout || (snap.isDemo ? DEMO_WORKOUT : null);
  const bab14d = snap.habits.bab14d || DEFAULT_BAB_14D;
  const scroll14d = snap.habits.scroll14d || DEFAULT_SCROLL_14D;
  const effectiveTargetKcal = snap.calories.baselineTdee + snap.calories.stravaBurn;

  async function handleWorkoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (savingWorkout) return;
    setSavingWorkout(true);
    try {
      const ok = await onSubmitWorkout({
        sportType: woSportType,
        title: woTitle.trim() || `${woSportType} · Latihan`,
        durationMin: Math.max(1, Number(woDurationMin) || 30),
        distanceKm: Math.max(0, Number(woDistanceKm) || 0),
        caloriesBurned: Math.max(1, Math.round(Number(woCaloriesBurned) || 250)),
        avgHr: null,
      });
      if (ok) {
        setWoTitle("");
        setWorkoutFormOpen(false);
      }
    } finally {
      setSavingWorkout(false);
    }
  }

  async function handleCareSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!careTitle.trim()) return;
    const ok = await onAddCareItem({
      title: careTitle.trim(),
      cadence: careCadence.trim() || "Berkala",
      dueDate: careDueDate,
      note: careNote.trim(),
    });
    if (ok) {
      setCareTitle("");
      setCareDueDate("");
      setCareNote("");
      setCareAdding(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      {/* LEFT 7 COLS: Kontrol Rokok + Unified Checklist */}
      <div className="lg:col-span-7 space-y-5">
        {/* Kontrol Rokok (tanpa Hold 3m, +1 Hold, dan Streak) */}
        <section
          aria-label="Kontrol Rokok Harian"
          className={`rounded-3xl border p-5 shadow-[var(--shadow-card)] transition-colors ${
            isOverSmoke
              ? "border-[var(--coral-border)] bg-[var(--coral-tint)]"
              : "border-[var(--border-subtle)] bg-[var(--surface)]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  KONTROL ROKOK · BATAS HARI INI
                </span>
                {isOverSmoke ? (
                  <span className="rounded-full bg-[var(--coral)] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#140e0e]">
                    OVER +{overSticks} btg
                  </span>
                ) : (
                  <span className="rounded-full border border-[var(--sage-border)] bg-[var(--sage-tint)] px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--sage)]">
                    {smokingToday === smokingQuota
                      ? "Tepat Batas"
                      : `Aman · Sisa ${smokingQuota - smokingToday} btg`}
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-2.5 mt-1.5">
                <span
                  className={`text-3xl font-bold font-mono tabular-nums ${
                    isOverSmoke ? "text-[var(--coral)]" : "text-[var(--text-primary)]"
                  }`}
                >
                  {smokingToday} / {smokingQuota}
                </span>
                <span className="text-xs font-mono text-[var(--text-muted)]">btg</span>
                <span className="text-xs text-[var(--text-secondary)]">
                  · Hemat Rp {snap.habits.smokingSavedRp.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={smokingToday <= 0}
                onClick={() => void onSmokingAdjust(-1)}
                aria-label="Kurangi 1 batang rokok hari ini"
                className="inline-flex items-center gap-1 rounded-2xl border border-[var(--border-default)] bg-[var(--elevated)] px-3.5 py-2 text-xs font-mono font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
                1
              </button>
              <button
                type="button"
                onClick={() => void onSmokingAdjust(1)}
                className={`inline-flex items-center gap-1 rounded-2xl px-4 py-2 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 ${
                  isOverSmoke || smokingToday >= smokingQuota
                    ? "bg-[var(--coral)] text-[#140e0e]"
                    : "bg-[var(--amber)] text-[var(--amber-ink)]"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />1 Btg
              </button>
            </div>
          </div>

          {/* Quota Progress Bar */}
          <div
            className="grid gap-1.5 mt-4"
            style={{ gridTemplateColumns: `repeat(${smokeBarsCount}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: smokeBarsCount }).map((_, idx) => {
              const filled = idx < smokingToday;
              const isOverBar = idx >= smokingQuota && filled;
              return (
                <div
                  key={idx}
                  className={`h-2.5 rounded-full transition-colors ${
                    isOverBar
                      ? "bg-[var(--coral)]"
                      : filled
                        ? isOverSmoke
                          ? "bg-[var(--coral)] opacity-85"
                          : "bg-[var(--amber)]"
                        : "bg-[var(--track-bg)]"
                  }`}
                />
              );
            })}
          </div>
        </section>

        {/* Unified Checklist Card */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Checklist Hari Ini
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Semua habit harian, tidur, dan jadwal medis dalam satu panel.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {checklistTab === "daily" && (
                <button
                  type="button"
                  onClick={onToggleShowPrayer}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    showPrayerStrip
                      ? "border-[var(--sage-border)] bg-[var(--sage-tint)] text-[var(--sage)]"
                      : "border-[var(--border-subtle)] bg-[var(--inset)] text-[var(--text-muted)]"
                  }`}
                >
                  Sholat: {showPrayerStrip ? "ON" : "OFF"}
                </button>
              )}

              <div className="flex rounded-full border border-[var(--border-subtle)] bg-[var(--inset)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setChecklistTab("daily")}
                  className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                    checklistTab === "daily"
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Harian & Malam ({dailyDoneCount}/6)
                </button>
                <button
                  type="button"
                  onClick={() => setChecklistTab("periodic")}
                  className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                    checklistTab === "periodic"
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Berkala & Medis ({careDoneCount}/{careItems.length})
                </button>
              </div>
            </div>
          </div>

          {checklistTab === "daily" ? (
            <div className="space-y-4">
              {/* Optional Sholat 5 Waktu Mini Strip */}
              {showPrayerStrip && snap.habits.prayers.length > 0 && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      SHOLAT 5 WAKTU · {snap.calories.sholatCity || "WIB"}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--sage)]">
                      {snap.habits.prayers.filter((p) => p.checkedIn).length}/5
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {snap.habits.prayers.map((prayer) => (
                      <button
                        key={prayer.name}
                        type="button"
                        onClick={() => void onTogglePrayer(prayer)}
                        className={`flex flex-col items-center rounded-xl border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                          prayer.checkedIn
                            ? "border-[var(--sage-border)] bg-[var(--sage-tint)] text-[var(--sage)]"
                            : "border-[var(--border-subtle)] bg-[var(--inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="text-[11px] font-semibold">{prayer.shortLabel}</span>
                        <span className="text-[10px] font-mono opacity-80">{prayer.hhmm}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Group 1: Pagi & Disiplin Harian */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    PAGI & DISIPLIN HARIAN
                  </span>
                  <button
                    type="button"
                    onClick={() => setWorkoutFormOpen((o) => !o)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Dumbbell className="w-3 h-3" />
                    {workoutFormOpen ? "Tutup Form" : "+ Workout"}
                  </button>
                </div>

                {/* Inline Workout Form */}
                {workoutFormOpen && (
                  <form
                    onSubmit={handleWorkoutSubmit}
                    className="rounded-2xl border border-[var(--amber-border)] bg-[var(--elevated)] p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end"
                  >
                    <label className="text-[11px] text-[var(--text-muted)] space-y-1">
                      <span>Jenis</span>
                      <select
                        value={woSportType}
                        onChange={(e) => setWoSportType(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                      >
                        <option value="Run">Lari</option>
                        <option value="Walk">Jalan</option>
                        <option value="Gym">Gym</option>
                        <option value="Cycle">Sepeda</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[var(--text-muted)] space-y-1 sm:col-span-2">
                      <span>Judul (opsional)</span>
                      <input
                        type="text"
                        value={woTitle}
                        onChange={(e) => setWoTitle(e.target.value)}
                        placeholder="Lari Pagi / Angkat Beban"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="text-[11px] text-[var(--text-muted)] space-y-1">
                      <span>Menit</span>
                      <input
                        type="number"
                        min={1}
                        value={woDurationMin}
                        onChange={(e) => setWoDurationMin(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </label>
                    <div className="flex items-end gap-1.5">
                      <label className="text-[11px] text-[var(--text-muted)] space-y-1 flex-1">
                        <span>Kcal</span>
                        <input
                          type="number"
                          min={1}
                          value={woCaloriesBurned}
                          onChange={(e) => setWoCaloriesBurned(e.target.value)}
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={savingWorkout}
                        className="rounded-xl bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 cursor-pointer"
                      >
                        {savingWorkout ? "..." : "Simpan"}
                      </button>
                    </div>
                    <label className="text-[11px] text-[var(--text-muted)] space-y-1 col-span-2 sm:col-span-2">
                      <span>Jarak (km, 0 bila gym)</span>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={woDistanceKm}
                        onChange={(e) => setWoDistanceKm(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </label>
                  </form>
                )}

                <ChecklistHabitRow
                  checked={morningWorkoutDone}
                  onToggle={() => void onToggleDailyHabit("morning_workout")}
                  label="Olahraga pagi / gerak hari ini"
                  meta={
                    activeWorkout
                      ? `${activeWorkout.title} · ${formatWorkoutDurationAndPace(
                          activeWorkout.durationSec,
                          activeWorkout.distanceKm
                        )} · ${formatWorkoutSourceBadge(activeWorkout.source)} (${formatWorkoutTimeLabel(
                          activeWorkout.startedAt
                        )})`
                      : "Target minimal 20-30 menit gerak atau jalan pagi"
                  }
                />

                <ChecklistHabitRow
                  checked={babCheckedToday}
                  onToggle={() => void onToggleBabClean()}
                  label="BAB tanpa bawa HP"
                  meta={`${snap.habits.babCleanDays}/7 hari bersih minggu ini`}
                  bars14d={bab14d}
                />

                <ChecklistHabitRow
                  checked={scrollCheckedToday}
                  onToggle={() => void onToggleScrollClean()}
                  label="Scroll < 30 menit"
                  meta={`${snap.habits.scrollCleanDays}/7 hari terkontrol minggu ini`}
                  bars14d={scroll14d}
                />
              </div>

              {/* Group 2: Malam & Tidur (Unified in same panel) */}
              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    MALAM & TIDUR
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)]">
                    <Moon className="w-3 h-3" /> Target tidur &lt;= 23:30 WIB
                  </span>
                </div>

                <ChecklistHabitRow
                  checked={nightFaceWash}
                  onToggle={() => void onToggleDailyHabit("face_wash_night")}
                  label="Cuci muka sebelum tidur"
                />
                <ChecklistHabitRow
                  checked={nightBrushTeeth}
                  onToggle={() => void onToggleDailyHabit("brush_teeth_night")}
                  label="Gosok gigi sebelum tidur"
                />
                <ChecklistHabitRow
                  checked={sleepNoHp}
                  onToggle={() => void onToggleDailyHabit("sleep_no_hp")}
                  label="Tidur tanpa bawa HP ke kasur"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <Moon className="w-4 h-4 text-[var(--amber)]" />
                    <div>
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        Jam tidur malam ini
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {sleepDone
                          ? `Tercatat ${snap.habits.bedtimeHhmm || bedtimeInput} WIB (${Math.round(
                              (snap.habits.sleepMinutes || 420) / 60
                            )}j)`
                          : "Belum tercatat hari ini"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={bedtimeInput}
                      onChange={(e) => onChangeBedtimeInput(e.target.value)}
                      aria-label="Jam tidur malam ini"
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => void onSaveSleepClean()}
                      className="rounded-xl bg-[var(--sage)] px-3 py-1.5 text-xs font-semibold text-[#111713] hover:opacity-90 cursor-pointer"
                    >
                      Catat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Sub-tab: Berkala & Medis */
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--text-muted)]">
                  Checklist berkala kesehatan & perawatan diri (sinkron pengingat H-1).
                </span>
                <button
                  type="button"
                  onClick={() => setCareAdding((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Daftar
                </button>
              </div>

              {careAdding && (
                <form
                  onSubmit={handleCareSubmit}
                  className="rounded-2xl border border-[var(--amber-border)] bg-[var(--elevated)] p-3.5 space-y-2.5"
                >
                  <div className="grid sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={careTitle}
                      onChange={(e) => setCareTitle(e.target.value)}
                      placeholder="Judul agenda medis / perawatan"
                      className="sm:col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={careCadence}
                      onChange={(e) => setCareCadence(e.target.value)}
                      placeholder="Tiap 6 bulan"
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2 items-center">
                    <input
                      type="text"
                      value={careNote}
                      onChange={(e) => setCareNote(e.target.value)}
                      placeholder="Catatan singkat (opsional)"
                      className="sm:col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="date"
                      value={careDueDate}
                      onChange={(e) => setCareDueDate(e.target.value)}
                      aria-label="Tanggal target pengingat H-1"
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCareAdding(false)}
                      className="rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-[var(--amber)] px-3.5 py-1.5 text-xs font-semibold text-[var(--amber-ink)] cursor-pointer"
                    >
                      Simpan Agenda
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {careItems.map((item) => {
                  const isOpen = expandedCareId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void onToggleCareDone(item.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              item.done
                                ? "border-[var(--sage)] bg-[var(--sage)] text-[#111713]"
                                : "border-[var(--border-default)] bg-[var(--inset)]"
                            }`}
                          >
                            {item.done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : null}
                          </span>
                          <span
                            className={`text-xs font-medium truncate ${
                              item.done
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="hidden sm:inline-block rounded-full bg-[var(--inset)] px-2 py-0.5 text-[10px] text-[var(--text-muted)] shrink-0">
                            {item.cadence}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--inset)] px-2 py-1 text-[10px] font-mono text-[var(--text-secondary)]">
                            <Calendar className="w-3 h-3" />
                            <input
                              type="date"
                              value={item.dueDate || ""}
                              onChange={(e) => void onScheduleCareReminder(item.id, e.target.value)}
                              aria-label={`Atur tanggal pengingat H-1 ${item.title}`}
                              className="bg-transparent text-[10px] font-mono text-[var(--text-primary)] focus:outline-none w-24"
                            />
                          </label>
                          {item.note && (
                            <button
                              type="button"
                              onClick={() => setExpandedCareId(isOpen ? null : item.id)}
                              aria-label={`Catatan ${item.title}`}
                              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && item.note && (
                        <p className="mt-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                          {item.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT 5 COLS: Calorie Quick Summary + Riwayat 7 Hari + Body & Hidrasi */}
      <div className="lg:col-span-5 space-y-5">
        {/* Calorie Summary + Empty Quick Log */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                BALANCE KALORI HARI INI
              </span>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                Nutrisi & Target Harian
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenCaloriesTab}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--amber)] hover:underline cursor-pointer"
            >
              Catat Lengkap <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <PaceRing
              size={92}
              ratio={snap.calories.caloriesIn / Math.max(1, effectiveTargetKcal)}
              strokeColor={
                snap.calories.caloriesIn > effectiveTargetKcal
                  ? "var(--coral)"
                  : "var(--amber)"
              }
              valueLabel={`${snap.calories.caloriesIn}`}
              subLabel={`/ ${effectiveTargetKcal}`}
            />
            <div className="flex-1 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Protein</span>
                <span className="font-mono font-semibold text-[var(--sage)]">
                  {snap.calories.proteinG} / {snap.calories.proteinTargetG}g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Karbohidrat</span>
                <span className="font-mono text-[var(--text-primary)]">
                  {snap.calories.carbsG}g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Lemak · Serat</span>
                <span className="font-mono text-[var(--text-primary)]">
                  {snap.calories.fatG}g · {snap.calories.fiberG}g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Burn Olahraga</span>
                <span className="font-mono text-[var(--amber)]">
                  +{snap.calories.stravaBurn} kcal
                </span>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onSubmitQuickMeal();
            }}
            className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]"
          >
            <input
              type="text"
              value={quickMealText}
              onChange={(e) => onChangeQuickMealText(e.target.value)}
              placeholder="Catat cepat: mis. nasi goreng ayam..."
              aria-label="Catat makanan cepat hari ini"
              className="flex-1 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
            />
            <button
              type="submit"
              disabled={quickMealBusy || !quickMealText.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--amber)] px-3 py-2 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {quickMealBusy ? "..." : "Catat"}
            </button>
          </form>
        </section>

        {/* Riwayat 7 Hari & Edit Quick Strip */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Riwayat 7 Hari & Edit
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Klik hari mana pun untuk isi atau koreksi catatan lampau.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenReportDate(todayIso)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--amber)] hover:underline cursor-pointer"
            >
              Report <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {historyDays
              .slice()
              .reverse()
              .map((day) => {
                const { weekdayShort } = formatWibDateShort(day.date, todayIso);
                const over = day.smokingCount > day.smokingQuota;
                const isToday = day.date === todayIso;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onOpenReportDate(day.date)}
                    title={`${day.date} · Rokok ${day.smokingCount}/${day.smokingQuota}`}
                    className={`flex flex-col items-center rounded-2xl border px-1 py-2 text-center transition-colors cursor-pointer ${
                      over
                        ? "border-[var(--coral-border)] bg-[var(--coral-tint)] text-[var(--coral)]"
                        : !day.hasAnyData
                          ? "border-dashed border-[var(--border-default)] bg-[var(--inset)] text-[var(--text-muted)]"
                          : isToday
                            ? "border-[var(--amber-border)] bg-[var(--amber-tint)] text-[var(--amber)]"
                            : "border-[var(--border-subtle)] bg-[var(--elevated)] text-[var(--text-primary)] hover:border-[var(--border-default)]"
                    }`}
                  >
                    <span className="text-[10px] font-medium">{weekdayShort}</span>
                    <span className="text-xs font-mono font-bold tabular-nums mt-0.5">
                      {!day.hasAnyData ? "—" : day.smokingCount}
                    </span>
                    <span className="text-[9px] font-mono opacity-85">
                      {over ? "OVER" : !day.hasAnyData ? "isi" : "btg"}
                    </span>
                  </button>
                );
              })}
          </div>
        </section>

        {/* Body & Hidrasi */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Body & Hidrasi
            </h3>
            <button
              type="button"
              onClick={() => void onAddWater250()}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--sage-border)] bg-[var(--sage-tint)] px-3 py-1 text-xs font-semibold text-[var(--sage)] hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              250 ml
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Air Minum</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {snap.calories.waterMl} / {snap.calories.waterTargetMl} ml
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--sage)] transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (snap.calories.waterMl / Math.max(1, snap.calories.waterTargetMl)) * 100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-2xl bg-[var(--elevated)] border border-[var(--border-subtle)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  BERAT BADAN
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setWeightDraft(String(snap.calories.weightKg));
                    setEditingWeight((v) => !v);
                  }}
                  aria-label="Edit berat badan"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
              {editingWeight ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const w = Number(weightDraft);
                    if (w > 20 && w < 300) {
                      await onSaveWeight(w);
                      setEditingWeight(false);
                    }
                  }}
                  className="flex items-center gap-1 mt-1"
                >
                  <input
                    type="number"
                    step="0.1"
                    value={weightDraft}
                    onChange={(e) => setWeightDraft(e.target.value)}
                    className="w-16 rounded-lg border border-[var(--border-default)] bg-[var(--inset)] px-2 py-1 text-xs font-mono text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--amber)] px-2 py-1 text-[11px] font-semibold text-[var(--amber-ink)] cursor-pointer"
                  >
                    OK
                  </button>
                </form>
              ) : (
                <p className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
                  {snap.calories.weightKg} kg
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--elevated)] border border-[var(--border-subtle)] p-3">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                LINGKAR PERUT
              </span>
              <p className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
                {snap.calories.waistCm} cm
              </p>
            </div>
          </div>
        </section>

        {/* Pengingat Otomatis Aktif */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--amber-tint)] text-[var(--amber)]">
              <Bell className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                Pengingat Otomatis Aktif
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                Sholat, air, malam 22:00, & jadwal medis H-1 via Telegram #health
              </p>
            </div>
          </div>
          <Link
            href="/chat#health"
            className="shrink-0 rounded-xl border border-[var(--border-default)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Flame className="w-3 h-3 inline mr-1 text-[var(--amber)]" />
            Chat
          </Link>
        </section>
      </div>
    </div>
  );
}

function ChecklistHabitRow({
  checked,
  onToggle,
  label,
  meta,
  bars14d,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  meta?: string;
  bars14d?: boolean[];
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3.5 py-2.5 space-y-2">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
              checked
                ? "border-[var(--sage)] bg-[var(--sage)] text-[#111713]"
                : "border-[var(--border-default)] bg-[var(--inset)]"
            }`}
          >
            {checked ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : null}
          </span>
          <div className="min-w-0">
            <p
              className={`text-xs font-medium ${
                checked ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
              }`}
            >
              {label}
            </p>
            {meta && <p className="text-[11px] text-[var(--text-muted)] truncate">{meta}</p>}
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono ${
            checked
              ? "bg-[var(--sage-tint)] text-[var(--sage)]"
              : "bg-[var(--inset)] text-[var(--text-muted)]"
          }`}
        >
          {checked ? "Selesai" : "Belum"}
        </span>
      </button>

      {bars14d && bars14d.length > 0 && (
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${bars14d.length}, minmax(0, 1fr))` }}
          title="Riwayat 14 hari terakhir"
        >
          {bars14d.map((ok, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full ${
                ok ? "bg-[var(--sage)]" : "bg-[var(--coral)] opacity-45"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
