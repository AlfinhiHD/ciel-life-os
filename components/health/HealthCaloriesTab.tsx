"use client";

import React, { useRef, useState } from "react";
import {
  BookmarkPlus,
  Camera,
  Check,
  Loader2,
  ScanLine,
  Trash2,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import type { DashboardSnapshot, FoodLogRecord, SavedMealRecord } from "@/lib/types";
import {
  type ClarificationChoice,
  getTkpiBreakdown,
  MEAL_SLOT_LABELS,
  MEAL_SLOT_OPTIONS,
  type MealSlot,
  type ScanResult,
} from "./health-utils";

interface HealthCaloriesTabProps {
  snap: DashboardSnapshot;
  selectedSlot: MealSlot;
  onSelectSlot: (slot: MealSlot) => void;
  mealQuery: string;
  onChangeMealQuery: (val: string) => void;
  scanning: boolean;
  scanPreview: ScanResult | null;
  scanImage: string;
  clarification: ClarificationChoice;
  onChangeClarification: (choice: ClarificationChoice) => void;
  onClearPreview: () => void;
  onRunScan: (multiplier: 1 | 0.5, saveToLog: boolean) => Promise<void>;
  onImageSelected: (file: File | undefined, isOcrLabel?: boolean) => void;
  onSaveFavorite: (preview: ScanResult) => Promise<void>;
  savingFavorite: boolean;
  onOneTapSavedMeal: (meal: SavedMealRecord, logImmediately: boolean) => Promise<void>;
  loggingSavedMealId: string | null;
  onHalveFoodLog: (foodId: string) => Promise<void>;
  onDeleteFoodLog: (foodId: string) => Promise<void>;
  onSaveFoodToFavorite: (meal: FoodLogRecord) => Promise<void>;
}

export function HealthCaloriesTab({
  snap,
  selectedSlot,
  onSelectSlot,
  mealQuery,
  onChangeMealQuery,
  scanning,
  scanPreview,
  scanImage,
  clarification,
  onChangeClarification,
  onClearPreview,
  onRunScan,
  onImageSelected,
  onSaveFavorite,
  savingFavorite,
  onOneTapSavedMeal,
  loggingSavedMealId,
  onHalveFoodLog,
  onDeleteFoodLog,
  onSaveFoodToFavorite,
}: HealthCaloriesTabProps) {
  const plateInputRef = useRef<HTMLInputElement>(null);
  const ocrInputRef = useRef<HTMLInputElement>(null);
  const [busyFoodId, setBusyFoodId] = useState<string | null>(null);

  const effectiveTarget = snap.calories.baselineTdee + snap.calories.stravaBurn;
  const remainingKcal = effectiveTarget - snap.calories.caloriesIn;
  const progressPct = Math.min(
    100,
    Math.round((snap.calories.caloriesIn / Math.max(1, effectiveTarget)) * 100)
  );
  const isOver = remainingKcal < 0;

  const clarificationDelta =
    clarification === "rich"
      ? { calories: 150, carbsG: 20, fatG: 10 }
      : { calories: 0, carbsG: 0, fatG: 0 };

  const effectivePreview: ScanResult | null = scanPreview
    ? {
        ...scanPreview,
        calories: scanPreview.calories + clarificationDelta.calories,
        carbsG: Number((scanPreview.carbsG + clarificationDelta.carbsG).toFixed(1)),
        fatG: Number((scanPreview.fatG + clarificationDelta.fatG).toFixed(1)),
      }
    : null;

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      {/* LEFT PANEL: Input, Optional Progressive Preview & Favorit 1-Tap */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Catat Makanan
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Ketik menu, foto piring, atau foto label kemasan (TKPI Kemenkes RI).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-[var(--inset)] p-1 border border-[var(--border-subtle)]">
              {MEAL_SLOT_OPTIONS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onSelectSlot(slot.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selectedSlot === slot.id
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onRunScan(1, true);
            }}
            className="space-y-3"
          >
            <input
              type="text"
              value={mealQuery}
              onChange={(e) => onChangeMealQuery(e.target.value)}
              placeholder="Contoh: Nasi 150g + ayam goreng dada + tempe + es teh tawar"
              aria-label="Deskripsi makanan yang ingin dicatat"
              className="w-full rounded-2xl border border-[var(--border-default)] bg-[var(--inset)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
            />

            <input
              ref={plateInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                onImageSelected(e.target.files?.[0], false);
                e.currentTarget.value = "";
              }}
            />
            <input
              ref={ocrInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                onImageSelected(e.target.files?.[0], true);
                e.currentTarget.value = "";
              }}
            />

            {scanImage && (
              <div className="flex items-center justify-between rounded-xl border border-[var(--amber-border)] bg-[var(--amber-tint)] px-3 py-2 text-xs text-[var(--amber)]">
                <span>Foto terpilih dan siap dianalisis Gemini Vision.</span>
                <button
                  type="button"
                  onClick={onClearPreview}
                  className="font-semibold hover:underline cursor-pointer"
                >
                  Hapus Foto
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => plateInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Foto Piring
              </button>
              <button
                type="button"
                onClick={() => ocrInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ScanLine className="w-3.5 h-3.5" />
                OCR Kemasan
              </button>
              <div className="flex-1" />
              <button
                type="button"
                disabled={scanning || (!mealQuery.trim() && !scanImage)}
                onClick={() => void onRunScan(1, false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--inset)] disabled:opacity-45 cursor-pointer"
              >
                {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Cek Estimasi
              </button>
              <button
                type="submit"
                disabled={scanning || (!mealQuery.trim() && !scanImage)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--amber)] px-4 py-2 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Catat ke Log
              </button>
            </div>
          </form>

          {/* Progressive Disclosure Scan Preview Card */}
          {effectivePreview && (
            <div className="rounded-2xl border border-[var(--amber-border)] bg-[var(--elevated)] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--amber)]">
                    ESTIMASI TKPI · {effectivePreview.grams}g
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {effectivePreview.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClearPreview}
                  aria-label="Tutup pratinjau estimasi"
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--inset)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="rounded-xl bg-[var(--inset)] p-2">
                  <p className="text-[10px] text-[var(--text-muted)]">Kalori</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[var(--amber)]">
                    {effectivePreview.calories}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--inset)] p-2">
                  <p className="text-[10px] text-[var(--text-muted)]">Protein</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[var(--sage)]">
                    {effectivePreview.proteinG}g
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--inset)] p-2">
                  <p className="text-[10px] text-[var(--text-muted)]">Karbo</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {effectivePreview.carbsG}g
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--inset)] p-2">
                  <p className="text-[10px] text-[var(--text-muted)]">Lemak</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {effectivePreview.fatG}g
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--inset)] p-2">
                  <p className="text-[10px] text-[var(--text-muted)]">Serat</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {effectivePreview.fiberG}g
                  </p>
                </div>
              </div>

              <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                {getTkpiBreakdown(effectivePreview, clarification).map((row) => (
                  <div key={row.name} className="flex items-center justify-between">
                    <span>{row.name}</span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      {row.kcal} kcal
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="inline-flex rounded-xl bg-[var(--inset)] p-0.5 border border-[var(--border-subtle)] text-[11px]">
                  <button
                    type="button"
                    onClick={() => onChangeClarification("light")}
                    className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                      clarification === "light"
                        ? "bg-[var(--surface)] text-[var(--text-primary)] font-semibold"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    Porsi Biasa
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeClarification("rich")}
                    className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                      clarification === "rich"
                        ? "bg-[var(--coral-tint)] text-[var(--coral)] font-semibold"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    Berminyak / Manis (+150)
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingFavorite}
                    onClick={() => void onSaveFavorite(effectivePreview)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Favorit
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => void onRunScan(0.5, true)}
                    className="rounded-xl border border-[var(--border-default)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--inset)] cursor-pointer"
                  >
                    Catat 1/2
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => void onRunScan(1, true)}
                    className="rounded-xl bg-[var(--sage)] px-3 py-1.5 text-[11px] font-semibold text-[#111713] hover:opacity-90 cursor-pointer"
                  >
                    Simpan ke Log
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Favorit 1-Tap */}
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Favorit 1-Tap (0 Token AI)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Menu andalan langsung masuk ke slot{" "}
                <span className="font-medium text-[var(--text-secondary)]">
                  {MEAL_SLOT_LABELS[selectedSlot]}
                </span>
                .
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {snap.savedMeals.length} menu
            </span>
          </div>

          {snap.savedMeals.length === 0 ? (
            <EmptyState
              title="Belum ada menu favorit"
              description="Catat makanan lalu tekan + Fav untuk akses 1-tap tanpa biaya token."
            />
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {snap.savedMeals.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => void onOneTapSavedMeal(m, false)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {m.title}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">
                      {m.calories} kcal · P {m.proteinG}g · K {m.carbsG}g · {m.useCount}x
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={loggingSavedMealId === m.id}
                    onClick={() => void onOneTapSavedMeal(m, true)}
                    className="shrink-0 rounded-xl bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {loggingSavedMealId === m.id ? "..." : "Log"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: Calorie Balance + Today's Meal List */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                KALORI HARI INI
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {snap.calories.caloriesIn.toLocaleString("id-ID")}
                </span>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  / {effectiveTarget.toLocaleString("id-ID")} kcal
                </span>
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-mono font-semibold border ${
                isOver
                  ? "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]"
                  : "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
              }`}
            >
              {isOver
                ? `OVER +${Math.abs(remainingKcal).toLocaleString("id-ID")} kcal`
                : `Sisa ${remainingKcal.toLocaleString("id-ID")} kcal`}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--track-bg)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOver ? "bg-[var(--coral)]" : "bg-[var(--amber)]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-2xl bg-[var(--inset)] p-2.5">
              <p className="text-[10px] text-[var(--text-muted)]">Protein</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[var(--sage)]">
                {snap.calories.proteinG}g
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">
                target {snap.calories.proteinTargetG}g
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] p-2.5">
              <p className="text-[10px] text-[var(--text-muted)]">Karbo</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {snap.calories.carbsG}g
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] p-2.5">
              <p className="text-[10px] text-[var(--text-muted)]">Lemak</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {snap.calories.fatG}g
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] p-2.5">
              <p className="text-[10px] text-[var(--text-muted)]">Serat</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {snap.calories.fiberG}g
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Makanan Tercatat Hari Ini
              </h3>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {snap.mealsToday.length} entri
              </span>
            </div>

            {snap.mealsToday.length === 0 ? (
              <EmptyState
                title="Belum ada log makan hari ini"
                description="Catat di panel kiri atau klik salah satu menu Favorit."
              />
            ) : (
              <div className="space-y-2">
                {snap.mealsToday.map((meal) => {
                  const busy = busyFoodId === meal.id;
                  return (
                    <div
                      key={meal.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--elevated)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-[var(--inset)] px-1.5 py-0.5 text-[10px] font-mono uppercase text-[var(--text-muted)]">
                            {MEAL_SLOT_LABELS[meal.mealSlot]}
                          </span>
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {meal.title}
                          </p>
                        </div>
                        <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                          {meal.calories} kcal · {meal.grams}g · P {meal.proteinG}g · K{" "}
                          {meal.carbsG}g · L {meal.fatG}g
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          title="Kurangi jadi 1/2 porsi"
                          onClick={async () => {
                            setBusyFoodId(meal.id);
                            try {
                              await onHalveFoodLog(meal.id);
                            } finally {
                              setBusyFoodId(null);
                            }
                          }}
                          className="rounded-lg border border-[var(--border-default)] bg-[var(--surface)] px-2 py-1 text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
                        >
                          1/2
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          title="Simpan ke Favorit (0 Token)"
                          onClick={async () => {
                            setBusyFoodId(meal.id);
                            try {
                              await onSaveFoodToFavorite(meal);
                            } finally {
                              setBusyFoodId(null);
                            }
                          }}
                          className="rounded-lg border border-[var(--border-default)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
                        >
                          + Fav
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Hapus ${meal.title}`}
                          onClick={async () => {
                            setBusyFoodId(meal.id);
                            try {
                              await onDeleteFoodLog(meal.id);
                            } finally {
                              setBusyFoodId(null);
                            }
                          }}
                          className="rounded-lg border border-[var(--coral-border)] bg-[var(--coral-tint)] p-1.5 text-[var(--coral)] hover:opacity-85 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
