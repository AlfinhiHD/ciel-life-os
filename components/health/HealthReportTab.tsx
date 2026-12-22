"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Loader2,
  Minus,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { MimikyuDatePicker } from "@/components/MimikyuDatePicker";
import { MimikyuTimePicker } from "@/components/MimikyuTimePicker";
import type {
  HealthHistoryDay,
  HealthWeeklySummary,
  PrayerStatusItem,
} from "@/lib/types";
import { formatWibDateShort, MEAL_SLOT_LABELS, MEAL_SLOT_OPTIONS, type MealSlot } from "./health-utils";
import type { QuickWorkoutInput } from "./HealthChecklistTab";

export interface DayEditDraft {
  date: string;
  smokingCount: number;
  smokeNote: string;
  bedtimeHhmm: string;
  waterMl: string;
  habits: HealthHistoryDay["habits"];
  prayers: PrayerStatusItem[];
}

interface HealthReportTabProps {
  todayIso: string;
  endDate: string;
  days: HealthHistoryDay[];
  summary: HealthWeeklySummary;
  loading: boolean;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onShiftWeek: (deltaDays: number) => void;
  onJumpToDate: (isoDate: string) => void;
  onSaveDayDraft: (draft: DayEditDraft) => Promise<void>;
  savingDay: boolean;
  onAddMealForDate: (input: {
    date: string;
    mealSlot: MealSlot;
    title: string;
    calories: number | null;
  }) => Promise<boolean>;
  onHalveFoodLog: (foodId: string) => Promise<void>;
  onDeleteFoodLog: (foodId: string) => Promise<void>;
  onSubmitWorkoutForDate: (date: string, input: QuickWorkoutInput) => Promise<boolean>;
}

const HABIT_TOGGLES: Array<{
  key: keyof HealthHistoryDay["habits"];
  label: string;
}> = [
  { key: "morningWorkoutDone", label: "Olahraga pagi" },
  { key: "babClean", label: "BAB tanpa HP" },
  { key: "scrollClean", label: "Scroll < 30m" },
  { key: "nightFaceWash", label: "Cuci muka malam" },
  { key: "nightBrushTeeth", label: "Gosok gigi malam" },
  { key: "sleepNoHp", label: "Tidur tanpa HP" },
];

export function HealthReportTab({
  todayIso,
  endDate,
  days,
  summary,
  loading,
  selectedDate,
  onSelectDate,
  onShiftWeek,
  onJumpToDate,
  onSaveDayDraft,
  savingDay,
  onAddMealForDate,
  onHalveFoodLog,
  onDeleteFoodLog,
  onSubmitWorkoutForDate,
}: HealthReportTabProps) {
  const selectedDay = useMemo(
    () => days.find((d) => d.date === selectedDate) ?? days[0],
    [days, selectedDate]
  );

  const [draft, setDraft] = useState<DayEditDraft | null>(null);
  const [draftDirty, setDraftDirty] = useState(false);
  const draftDateRef = React.useRef<string>("");
  const [mealFormOpen, setMealFormOpen] = useState(false);
  const [mealSlot, setMealSlot] = useState<MealSlot>("lunch");
  const [mealTitle, setMealTitle] = useState("");
  const [mealKcal, setMealKcal] = useState("");
  const [addingMeal, setAddingMeal] = useState(false);

  const [workoutFormOpen, setWorkoutFormOpen] = useState(false);
  const [woSportType, setWoSportType] = useState("Run");
  const [woDurationMin, setWoDurationMin] = useState("30");
  const [woCaloriesBurned, setWoCaloriesBurned] = useState("250");
  const [savingWo, setSavingWo] = useState(false);

  useEffect(() => {
    if (!selectedDay) return;
    const isSameDate = draftDateRef.current === selectedDay.date;
    if (isSameDate && draftDirty) return;
    draftDateRef.current = selectedDay.date;
    setDraftDirty(false);
    setDraft({
      date: selectedDay.date,
      smokingCount: selectedDay.smokingCount,
      smokeNote: selectedDay.smokeNote,
      bedtimeHhmm: selectedDay.bedtimeHhmm,
      waterMl: selectedDay.waterMl > 0 ? String(selectedDay.waterMl) : "",
      habits: { ...selectedDay.habits },
      prayers: selectedDay.prayers.map((p) => ({ ...p })),
    });
  }, [selectedDay, draftDirty]);

  const chronoDays = useMemo(() => [...days].sort((a, b) => a.date.localeCompare(b.date)), [days]);
  const chartMaxSticks = Math.max(
    4,
    ...chronoDays.map((d) => Math.max(d.smokingCount, d.smokingQuota))
  );
  const quotaLinePct = Math.round(
    ((chronoDays[0]?.smokingQuota ?? 4) / Math.max(1, chartMaxSticks)) * 100
  );

  const draftQuota = selectedDay?.smokingQuota ?? 4;
  const draftOver = draft ? Math.max(0, draft.smokingCount - draftQuota) : 0;

  async function handleMealBackfill(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDay || !mealTitle.trim() || addingMeal) return;
    setAddingMeal(true);
    try {
      const kcalNum = mealKcal.trim() ? Math.round(Number(mealKcal)) : null;
      const ok = await onAddMealForDate({
        date: selectedDay.date,
        mealSlot,
        title: mealTitle.trim(),
        calories: kcalNum && kcalNum > 0 ? kcalNum : null,
      });
      if (ok) {
        setMealTitle("");
        setMealKcal("");
        setMealFormOpen(false);
      }
    } finally {
      setAddingMeal(false);
    }
  }

  async function handleWorkoutBackfill(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDay || savingWo) return;
    setSavingWo(true);
    try {
      const ok = await onSubmitWorkoutForDate(selectedDay.date, {
        sportType: woSportType,
        title: `${woSportType} · Backfill`,
        durationMin: Math.max(1, Number(woDurationMin) || 30),
        distanceKm: 0,
        caloriesBurned: Math.max(1, Math.round(Number(woCaloriesBurned) || 250)),
        avgHr: null,
      });
      if (ok) setWorkoutFormOpen(false);
    } finally {
      setSavingWo(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Week Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-card)]">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            REPORT MINGGUAN & RIWAYAT HARIAN
          </span>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Periode {summary.startDate || "..."} s/d {summary.endDate || endDate}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loading && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--amber-border)] bg-[var(--amber-tint)] px-2.5 py-1 text-[10px] font-mono text-[var(--amber)]">
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              Memuat tanggal...
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => onShiftWeek(-7)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />7 Hari Lalu
          </button>
          <span className="rounded-xl bg-[var(--inset)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)]">
            {endDate === todayIso ? "7 Hari Terakhir" : `Sampai ${endDate}`}
          </span>
          <button
            type="button"
            disabled={loading || endDate >= todayIso}
            onClick={() => onShiftWeek(7)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Berikutnya
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {endDate !== todayIso && (
            <button
              type="button"
              disabled={loading}
              onClick={() => onJumpToDate(todayIso)}
              className="rounded-xl bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Hari Ini
            </button>
          )}
        </div>
      </div>

      {/* 4 Weekly KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`rounded-3xl border p-4 shadow-[var(--shadow-card)] ${
            summary.smokingOverDays > 0
              ? "border-[var(--coral-border)] bg-[var(--coral-tint)]"
              : "border-[var(--border-subtle)] bg-[var(--surface)]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              TOTAL ROKOK 7 HARI
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold ${
                summary.smokingOverDays > 0
                  ? "bg-[var(--coral)] text-[#140e0e]"
                  : "bg-[var(--sage-tint)] text-[var(--sage)]"
              }`}
            >
              {summary.smokingOverDays > 0
                ? `${summary.smokingOverDays} hari OVER`
                : "Sesuai Kuota"}
            </span>
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-2 ${
              summary.smokingOverDays > 0 ? "text-[var(--coral)]" : "text-[var(--text-primary)]"
            }`}
          >
            {summary.smokingTotal} / {summary.smokingQuotaTotal}
            <span className="text-xs font-normal text-[var(--text-muted)] ml-1">btg</span>
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
            RATA-RATA MAKAN HARIAN
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)] mt-2">
            {summary.avgCaloriesIn.toLocaleString("id-ID")}
            <span className="text-xs font-normal text-[var(--text-muted)] ml-1">kcal</span>
          </p>
          <p className="text-[11px] font-mono text-[var(--sage)] mt-1">
            Rata-rata protein {summary.avgProteinG}g/hari
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              TIDUR & OLAHRAGA
            </span>
            <button
              type="button"
              onClick={() => setWorkoutFormOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Dumbbell className="w-3 h-3" />+ Log
            </button>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)] mt-2">
            {summary.sleepOnTimeNights}/{summary.sleepLoggedNights}
            <span className="text-xs font-normal text-[var(--text-muted)] ml-1">
              mlm &lt;=23:30
            </span>
          </p>
          <p className="text-[11px] font-mono text-[var(--amber)] mt-1">
            Olahraga: {summary.workoutCount}x ({summary.workoutMinutes} mnt)
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
            SKOR KONSISTENSI HABIT
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[var(--sage)] mt-2">
            {summary.overallHabitPct}%
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
            {summary.loggedDaysCount}/{summary.daysCount} hari memiliki catatan
          </p>
        </div>
      </div>

      {/* Collapsible Inline Backfill Workout Form */}
      {workoutFormOpen && selectedDay && (
        <form
          onSubmit={handleWorkoutBackfill}
          className="rounded-3xl border border-[var(--amber-border)] bg-[var(--surface)] p-4 flex flex-wrap items-end gap-3 shadow-[var(--shadow-card)]"
        >
          <div>
            <span className="text-[10px] font-mono uppercase text-[var(--amber)]">
              TAMBAH OLAHRAGA KE {selectedDay.date}
            </span>
          </div>
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span className="block text-[10px]">Jenis</span>
            <select
              value={woSportType}
              onChange={(e) => setWoSportType(e.target.value)}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="Run">Lari</option>
              <option value="Walk">Jalan</option>
              <option value="Gym">Gym</option>
              <option value="Cycle">Sepeda</option>
            </select>
          </label>
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span className="block text-[10px]">Durasi (mnt)</span>
            <input
              type="number"
              min={1}
              value={woDurationMin}
              onChange={(e) => setWoDurationMin(e.target.value)}
              className="w-20 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
            />
          </label>
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span className="block text-[10px]">Burn (kcal)</span>
            <input
              type="number"
              min={1}
              value={woCaloriesBurned}
              onChange={(e) => setWoCaloriesBurned(e.target.value)}
              className="w-20 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
            />
          </label>
          <button
            type="submit"
            disabled={savingWo}
            className="rounded-xl bg-[var(--amber)] px-3.5 py-1.5 text-xs font-semibold text-[var(--amber-ink)] cursor-pointer"
          >
            {savingWo ? "Menyimpan..." : "Simpan Workout"}
          </button>
          <button
            type="button"
            onClick={() => setWorkoutFormOpen(false)}
            className="rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
          >
            Tutup
          </button>
        </form>
      )}

      {/* Weekly Charts Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Smoking 7-Day Bar Chart vs Quota */}
        <section className="lg:col-span-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Grafik Rokok 7 Hari vs Batas
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Batang merah menandakan OVER batas harian. Klik batang untuk edit hari.
              </p>
            </div>
            <span className="rounded-full bg-[var(--inset)] px-2.5 py-1 text-[10px] font-mono text-[var(--text-secondary)]">
              Batas {chronoDays[0]?.smokingQuota ?? 4} btg/hr
            </span>
          </div>

          <div className="relative pt-6 pb-1">
            {/* Dashed quota line */}
            <div
              className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[var(--coral)] opacity-55"
              style={{ bottom: `calc(28px + ${quotaLinePct * 0.68}%)` }}
            />
            <div className="grid grid-cols-7 gap-2 items-end h-36">
              {chronoDays.map((day) => {
                const { weekdayShort, dayMonth } = formatWibDateShort(day.date, todayIso);
                const over = day.smokingCount > day.smokingQuota;
                const heightPct =
                  day.smokingCount > 0
                    ? Math.max(14, Math.round((day.smokingCount / chartMaxSticks) * 100))
                    : 6;
                const isSelected = day.date === selectedDay?.date;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelectDate(day.date)}
                    className={`flex flex-col items-center justify-end h-full rounded-xl p-1 transition-colors cursor-pointer ${
                      isSelected ? "bg-[var(--inset)] ring-1 ring-[var(--amber)]" : ""
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono font-bold mb-1 ${
                        over ? "text-[var(--coral)]" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {day.smokingCount}
                      {over ? " OVER" : ""}
                    </span>
                    <div className="w-full max-w-[30px] flex-1 flex items-end justify-center">
                      <div
                        className={`w-full rounded-t-lg transition-all ${
                          over
                            ? "bg-[var(--coral)]"
                            : !day.hasAnyData
                              ? "bg-[var(--track-bg)] opacity-60"
                              : "bg-[var(--sage)]"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-[var(--text-primary)] mt-1.5">
                      {weekdayShort}
                    </span>
                    <span className="text-[9px] font-mono text-[var(--text-muted)]">
                      {dayMonth.slice(0, 2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Weekly Habit Consistency */}
        <section className="lg:col-span-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Konsistensi Habit Mingguan
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Persentase penyelesaian setiap checklist selama periode {summary.daysCount} hari.
            </p>
          </div>
          <div className="space-y-2.5">
            {summary.habitRates.map((rate) => (
              <div key={rate.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{rate.label}</span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {rate.doneCount}/{summary.daysCount} · {rate.pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      rate.pct >= 70
                        ? "bg-[var(--sage)]"
                        : rate.pct >= 40
                          ? "bg-[var(--amber)]"
                          : "bg-[var(--coral)]"
                    }`}
                    style={{ width: `${rate.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Master-Detail: Summary History (Left) + Selected Date Editor (Right) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Summary History Harian List */}
        <section className="lg:col-span-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Summary History Harian
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Pilih hari untuk melihat detail atau mengisi tanggal kosong.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--text-muted)]">Isi tgl:</span>
              <MimikyuDatePicker
                value={selectedDate}
                onChange={(v) => {
                  if (v) onJumpToDate(v);
                }}
                max={todayIso}
                presetMode="past"
                clearable={false}
                size="sm"
                disabled={loading}
                ariaLabel="Pilih tanggal riwayat"
              />
            </div>
          </div>

          <div className={`relative space-y-2 transition-opacity ${loading ? "opacity-60 pointer-events-none" : ""}`}>
            {loading && (
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-tint)] px-3 py-2 text-[11px] font-mono text-[var(--amber)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Memuat riwayat periode...</span>
              </div>
            )}
            {days.map((day) => {
              const { primary } = formatWibDateShort(day.date, todayIso);
              const over = day.smokingCount > day.smokingQuota;
              const isSelected = day.date === selectedDay?.date;
              const habitDone = Object.values(day.habits).filter(Boolean).length;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => onSelectDate(day.date)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    isSelected
                      ? over
                        ? "border-[var(--coral)] bg-[var(--coral-tint)]"
                        : "border-[var(--amber)] bg-[var(--amber-tint)]"
                      : over
                        ? "border-[var(--coral-border)] bg-[var(--elevated)] hover:border-[var(--coral)]"
                        : "border-[var(--border-subtle)] bg-[var(--elevated)] hover:border-[var(--border-default)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {primary}
                    </span>
                    {!day.hasAnyData ? (
                      <span className="rounded-full border border-dashed border-[var(--border-default)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">
                        Kosong · Klik Isi
                      </span>
                    ) : over ? (
                      <span className="rounded-full bg-[var(--coral)] px-2 py-0.5 text-[10px] font-mono font-bold text-[#140e0e]">
                        OVER +{day.smokingCount - day.smokingQuota} btg
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--sage)]">
                        Aman
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                    {!day.hasAnyData
                      ? "Belum ada catatan harian tersimpan"
                      : `Rokok ${day.smokingCount}/${day.smokingQuota} · ${day.caloriesIn} kcal · Habit ${habitDone}/6${
                          day.bedtimeHhmm ? ` · Tidur ${day.bedtimeHhmm}` : ""
                        }`}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Editor Tanggal Terpilih */}
        <section className="relative lg:col-span-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] space-y-4">
          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-10 rounded-3xl bg-[var(--surface)]/75 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-xs font-medium text-[var(--amber)]"
            >
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              <span>
                {selectedDay?.date !== selectedDate
                  ? `Memuat data tanggal ${selectedDate}...`
                  : "Menyegarkan data tanggal..."}
              </span>
            </div>
          )}
          {!draft || !selectedDay ? (
            <EmptyState
              title="Pilih tanggal di daftar sebelah kiri"
              description="Kamu bisa mengoreksi rokok, makanan, kebiasaan, tidur, dan sholat pada tanggal mana pun."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    EDITOR TANGGAL TERPILIH
                  </span>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {formatWibDateShort(draft.date, todayIso).primary} ({draft.date})
                  </h3>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-mono font-semibold border ${
                    draftOver > 0
                      ? "border-[var(--coral-border)] bg-[var(--coral-tint)] text-[var(--coral)]"
                      : "border-[var(--sage-border)] bg-[var(--sage-tint)] text-[var(--sage)]"
                  }`}
                >
                  {draftOver > 0
                    ? `OVER +${draftOver} btg`
                    : `Rokok ${draft.smokingCount}/${draftQuota} btg`}
                </span>
              </div>

              {/* Rokok & Catatan Pemicu */}
              <div
                className={`rounded-2xl border p-3.5 space-y-2.5 ${
                  draftOver > 0
                    ? "border-[var(--coral-border)] bg-[var(--coral-tint)]"
                    : "border-[var(--border-subtle)] bg-[var(--elevated)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Jumlah Rokok & Catatan Pemicu
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kuota hari tersebut: {draftQuota} btg
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={draft.smokingCount <= 0}
                      onClick={() => {
                        setDraftDirty(true);
                        setDraft((d) =>
                          d ? { ...d, smokingCount: Math.max(0, d.smokingCount - 1) } : d
                        );
                      }}
                      aria-label="Kurangi rokok di tanggal terpilih"
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--surface)] p-2 text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`w-16 text-center text-base font-bold font-mono tabular-nums ${
                        draftOver > 0 ? "text-[var(--coral)]" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {draft.smokingCount}/{draftQuota}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftDirty(true);
                        setDraft((d) => (d ? { ...d, smokingCount: d.smokingCount + 1 } : d));
                      }}
                      aria-label="Tambah rokok di tanggal terpilih"
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--surface)] p-2 text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={draft.smokeNote}
                  onChange={(e) => {
                    setDraftDirty(true);
                    setDraft((d) => (d ? { ...d, smokeNote: e.target.value } : d));
                  }}
                  placeholder="Catatan pemicu / jam merokok (opsional, mis. lembur kopi)"
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              {/* 6 Habit Toggles */}
              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  CHECKLIST HABIT ({Object.values(draft.habits).filter(Boolean).length}/6)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HABIT_TOGGLES.map((item) => {
                    const checked = draft.habits[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setDraftDirty(true);
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  habits: { ...d.habits, [item.key]: !d.habits[item.key] },
                                }
                              : d
                          );
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? "border-[var(--sage-border)] bg-[var(--sage-tint)] text-[var(--sage)] font-medium"
                            : "border-[var(--border-subtle)] bg-[var(--elevated)] text-[var(--text-secondary)]"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-[var(--sage)] bg-[var(--sage)] text-[#111713]"
                              : "border-[var(--border-default)] bg-[var(--inset)]"
                          }`}
                        >
                          {checked ? <Check className="w-3 h-3 stroke-[2.5]" /> : null}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sholat 5 Waktu */}
              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  SHOLAT 5 WAKTU ({draft.prayers.filter((p) => p.checkedIn).length}/5)
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {draft.prayers.map((prayer) => (
                    <button
                      key={prayer.name}
                      type="button"
                      onClick={() => {
                        setDraftDirty(true);
                        setDraft((d) =>
                          d
                            ? {
                                ...d,
                                prayers: d.prayers.map((p) =>
                                  p.name === prayer.name ? { ...p, checkedIn: !p.checkedIn } : p
                                ),
                              }
                            : d
                        );
                      }}
                      className={`rounded-xl border px-2 py-2 text-center text-xs font-medium capitalize transition-colors cursor-pointer ${
                        prayer.checkedIn
                          ? "border-[var(--sage-border)] bg-[var(--sage-tint)] text-[var(--sage)]"
                          : "border-[var(--border-subtle)] bg-[var(--elevated)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {prayer.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tidur & Air Minum */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] p-3 space-y-1.5">
                  <span className="block text-[10px] font-mono uppercase text-[var(--text-muted)]">
                    JAM TIDUR
                  </span>
                  <MimikyuTimePicker
                    value={draft.bedtimeHhmm}
                    onChange={(v) => {
                      setDraftDirty(true);
                      setDraft((d) => (d ? { ...d, bedtimeHhmm: v } : d));
                    }}
                    presetMode="sleep"
                    clearable
                    size="sm"
                    fullWidth
                    ariaLabel="Jam tidur"
                    placeholder="Belum diisi"
                  />
                </div>

                <label className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] p-3 space-y-1">
                  <span className="block text-[10px] font-mono uppercase text-[var(--text-muted)]">
                    AIR MINUM (ML)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={250}
                    placeholder="2000"
                    value={draft.waterMl}
                    onChange={(e) => {
                      setDraftDirty(true);
                      setDraft((d) => (d ? { ...d, waterMl: e.target.value } : d));
                    }}
                    className="w-full bg-transparent text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Save Primary Day Draft CTA */}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={async () => {
                    await onSaveDayDraft(draft);
                    setDraftDirty(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--amber)] px-4 py-2.5 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingDay ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>

              {/* Meals for Selected Date + Add Backfill Meal */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                      Catatan Makan Tanggal Ini ({selectedDay.caloriesIn} kcal · P{" "}
                      {selectedDay.proteinG}g)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMealFormOpen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    {mealFormOpen ? "Tutup" : "Tambah Makan"}
                  </button>
                </div>

                {mealFormOpen && (
                  <form
                    onSubmit={handleMealBackfill}
                    className="rounded-2xl border border-[var(--amber-border)] bg-[var(--elevated)] p-3 grid sm:grid-cols-12 gap-2 items-center"
                  >
                    <select
                      value={mealSlot}
                      onChange={(e) => setMealSlot(e.target.value as MealSlot)}
                      className="sm:col-span-3 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                    >
                      {MEAL_SLOT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={mealTitle}
                      onChange={(e) => setMealTitle(e.target.value)}
                      placeholder="Menu (mis. Nasi Ayam Bakar)"
                      className="sm:col-span-5 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="number"
                      min={1}
                      value={mealKcal}
                      onChange={(e) => setMealKcal(e.target.value)}
                      placeholder="Kcal (opsional)"
                      className="sm:col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--inset)] px-2.5 py-2 text-xs font-mono text-[var(--text-primary)]"
                    />
                    <button
                      type="submit"
                      disabled={addingMeal || !mealTitle.trim()}
                      className="sm:col-span-2 rounded-xl bg-[var(--amber)] px-3 py-2 text-xs font-semibold text-[var(--amber-ink)] disabled:opacity-45 cursor-pointer"
                    >
                      {addingMeal ? "..." : "Catat"}
                    </button>
                  </form>
                )}

                {selectedDay.meals.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-2">
                    Belum ada catatan makanan pada tanggal {selectedDay.date}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDay.meals.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="rounded bg-[var(--inset)] px-1.5 py-0.5 text-[10px] font-mono uppercase text-[var(--text-muted)] mr-1.5">
                            {MEAL_SLOT_LABELS[m.mealSlot]}
                          </span>
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {m.title}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-muted)] ml-2">
                            {m.calories} kcal · P {m.proteinG}g
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onHalveFoodLog(m.id)}
                            className="rounded-lg border border-[var(--border-default)] bg-[var(--surface)] px-2 py-1 text-[10px] font-mono text-[var(--text-secondary)] cursor-pointer"
                          >
                            1/2
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteFoodLog(m.id)}
                            aria-label={`Hapus ${m.title}`}
                            className="rounded-lg border border-[var(--coral-border)] bg-[var(--coral-tint)] p-1 text-[var(--coral)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
