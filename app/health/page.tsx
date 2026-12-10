"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
import { EmptyState } from "@/components/EmptyState";
import { MiniRing, PaceRing } from "@/components/PaceRing";
import type { DashboardSnapshot } from "@/lib/types";

interface ScanResult {
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  hiddenCalorieQuestion?: string;
}

export default function HealthPage() {
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [mealQuery, setMealQuery] = useState("Nasi 150g + Ayam Bakar Dada + Kangkung");
  const [scanImage, setScanImage] = useState("");
  const [scanMime, setScanMime] = useState("image/jpeg");
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<ScanResult>({
    title: "Nasi 150g + Ayam Bakar Dada + Tumis Kangkung + Es Teh Tawar",
    grams: 380,
    calories: 565,
    proteinG: 42,
    carbsG: 64,
    fatG: 14,
    fiberG: 6,
    hiddenCalorieQuestion: "Es tehnya tawar atau pakai gula (~60 kcal)?",
  });
  const [cravingSec, setCravingSec] = useState(0);
  const [weightInput, setWeightInput] = useState("71.4");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d: DashboardSnapshot) => {
        setSnap(d);
        setWeightInput(String(d.calories.weightKg));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cravingSec <= 0) return;
    const id = setInterval(() => {
      setCravingSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cravingSec]);

  async function runScan(multiplier: 1 | 0.5, saveToLog: boolean) {
    setScanning(true);
    try {
      const res = await fetch("/api/scan-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: mealQuery,
          imageBase64: scanImage || undefined,
          imageMimeType: scanMime,
          multiplier,
          saveToLog,
          byokGeminiKey: window.localStorage.getItem("ciel_byok_gemini") || undefined,
        }),
      });
      const json = (await res.json()) as {
        estimate?: ScanResult;
        softQuotaWarning?: string;
      };
      if (json.estimate) {
        setScanPreview(json.estimate);
        if (saveToLog && snap) {
          setSnap({
            ...snap,
            calories: {
              ...snap.calories,
              caloriesIn: snap.calories.caloriesIn + json.estimate.calories,
              proteinG: Math.round(snap.calories.proteinG + json.estimate.proteinG),
              netDelta: snap.calories.netDelta + json.estimate.calories,
            },
            mealsToday: [
              ...snap.mealsToday,
              {
                id: `meal_${Date.now()}`,
                mealSlot: "lunch",
                title: json.estimate.title,
                grams: json.estimate.grams,
                calories: json.estimate.calories,
                proteinG: json.estimate.proteinG,
                carbsG: json.estimate.carbsG,
                fatG: json.estimate.fatG,
                fiberG: json.estimate.fiberG,
                tkpiVerified: true,
                source: scanImage ? "scanner" : "web",
                loggedAt: new Date().toISOString(),
              },
            ],
          });
          setNotice(
            `Dicatat: ${json.estimate.title} (+${json.estimate.calories} kcal · P ${json.estimate.proteinG}g)`
          );
        }
      }
      if (json.softQuotaWarning) setNotice(json.softQuotaWarning);
    } finally {
      setScanning(false);
    }
  }

  async function addWater250() {
    if (!snap) return;
    setSnap({
      ...snap,
      calories: { ...snap.calories, waterMl: snap.calories.waterMl + 250 },
    });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "water_plus", waterMl: 250 }),
    });
    setNotice("+250 ml air minum dicatat (0 token).");
  }

  async function saveWeight(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weightInput);
    if (!w || !snap) return;
    setSnap({ ...snap, calories: { ...snap.calories, weightKg: w } });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "body_metric", weightKg: w }),
    });
    setNotice(`Berat badan ${w} kg dicatat untuk kalibrasi Adaptive TDEE.`);
  }

  const babHeatmap =
    snap?.habits.bab14d ||
    [true, true, false, true, true, true, true, false, true, true, true, true, false, true];
  const scrollHeatmap =
    snap?.habits.scroll14d ||
    [true, false, true, true, false, true, true, true, false, true, false, true, true, true];

  return (
    <CielShell isDemo={snap?.isDemo}>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Body &amp; Calorie AI</h1>
          <p className="text-xs text-[var(--text-muted)]">
            TKPI Kemenkes · Baseline Non-Sport terpisah dari Strava Burn agar target cut akurat.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {notice ? (
            <span className="px-3 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium">
              {notice}
            </span>
          ) : null}
          <span className="px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--amber)]">
            Target Cut · {snap?.calories.baselineTdee || 2050} kcal
          </span>
        </div>
      </header>

      {!snap ? (
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-8 text-sm text-[var(--text-muted)]">
          Memuat data kesehatan...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT / MAIN 8 COLUMNS (12_Health_Overview_Night parity) */}
          <div className="lg:col-span-8 space-y-5">
            {/* Row 1: Body Overview Dark + 4 Metric Squares */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <section className="md:col-span-7 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Body Overview</h2>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-[11px] font-mono">
                    {snap.calories.netDelta <= 0
                      ? `Defisit ${snap.calories.netDelta}`
                      : `Surplus +${snap.calories.netDelta}`}
                  </span>
                </div>

                <div className="flex items-center gap-5">
                  <div className="space-y-1.5 text-center">
                    <PaceRing
                      variant="segmented"
                      ratio={snap.calories.caloriesIn / Math.max(1, snap.calories.baselineTdee)}
                      size={146}
                      valueLabel={snap.calories.caloriesIn.toLocaleString("id-ID")}
                      subLabel="kcal masuk"
                    />
                    <div className="text-[10.5px] font-mono text-[var(--text-secondary)]">
                      Base {snap.calories.baselineTdee} · Burn -{snap.calories.stravaBurn} · Net{" "}
                      {snap.calories.netDelta}
                    </div>
                  </div>

                  <div className="flex-1 space-y-3">
                    {[
                      {
                        label: "Protein",
                        ratio: snap.calories.proteinG / Math.max(1, snap.calories.proteinTargetG),
                        tone: "tone-1" as const,
                      },
                      { label: "Carbo", ratio: Math.min(1, snap.calories.carbsG / 200), tone: "tone-2" as const },
                      { label: "Fiber", ratio: Math.min(1, snap.calories.fiberG / 30), tone: "tone-3" as const },
                    ].map((m) => (
                      <div key={m.label} className="flex items-center gap-3">
                        <MiniRing ratio={m.ratio} size={46} tone={m.tone} />
                        <div>
                          <div className="text-xs font-bold">{m.label}</div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)]">
                            {Math.round(m.ratio * 100)}% target
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <div className="md:col-span-5 grid grid-cols-2 gap-3">
                <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Air Minum</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {snap.calories.waterMl} ml
                  </div>
                  <button
                    type="button"
                    onClick={addWater250}
                    className="mt-2 py-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer"
                  >
                    +250 ml
                  </button>
                </div>

                <form
                  onSubmit={saveWeight}
                  className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between"
                >
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Berat Badan</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {snap.calories.weightKg} kg
                  </div>
                  <div className="mt-2 flex gap-1">
                    <input
                      type="number"
                      step="0.1"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-full rounded-lg bg-[var(--inset)] border border-[var(--border-default)] px-2 py-1 text-[11px] font-mono"
                    />
                    <button
                      type="submit"
                      className="px-2 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-[10px] font-bold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                </form>

                <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Lingkar Perut</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {snap.calories.waistCm} cm
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">WHO Asia &lt; 90</div>
                </div>

                <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">Watch Fit 5</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {snap.calories.stravaBurn} kcal
                  </div>
                  <div className="text-[11px] text-[var(--sage)]">Strava Burn</div>
                </div>
              </div>
            </div>

            {/* Row 2: Horizontal AI Calorie Scanner Card */}
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-4 relative rounded-2xl overflow-hidden bg-[var(--inset)] h-44 border border-[var(--border-subtle)]">
                <img
                  src={scanImage || "/assets/meal-indo-plate.png"}
                  alt="Preview makanan scanner"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/70 text-[var(--amber)] text-[11px] font-mono font-bold">
                  {scanPreview.calories} kcal
                </span>
                <label className="absolute bottom-2.5 left-2.5 right-2.5 py-1.5 rounded-xl bg-black/70 backdrop-blur-sm text-white text-[11px] font-semibold text-center cursor-pointer">
                  {scanImage ? "Ganti Foto Piring" : "Upload Foto Piring / Kemasan"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setScanMime(f.type || "image/jpeg");
                      const reader = new FileReader();
                      reader.onload = () => setScanImage(String(reader.result || ""));
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>

              <div className="md:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">AI Calorie Scanner · Makanan Indo</h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-[11px] font-mono">
                    TKPI Verified
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={mealQuery}
                    onChange={(e) => setMealQuery(e.target.value)}
                    placeholder="Ketik menu makanan..."
                    className="flex-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runScan(1, false)}
                    className="px-3.5 py-1.5 rounded-xl bg-[var(--elevated)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                  >
                    {scanning ? "..." : "Estimasi"}
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  {[
                    { label: "Protein", val: scanPreview.proteinG, max: 60 },
                    { label: "Carbs", val: scanPreview.carbsG, max: 100 },
                    { label: "Fat", val: scanPreview.fatG, max: 40 },
                    { label: "Fiber", val: scanPreview.fiberG, max: 15 },
                  ].map((m) => (
                    <div key={m.label} className="flex items-center gap-3">
                      <span className="w-14 text-[var(--text-muted)]">{m.label}</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--amber)]"
                          style={{ width: `${Math.min(100, (m.val / m.max) * 100)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono">{m.val}g</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runScan(1, true)}
                    className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    Simpan Log
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runScan(0.5, true)}
                    className="px-4 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                  >
                    1/2 Porsi
                  </button>
                </div>
              </div>
            </section>

            {/* Row 3: Smoking + 14d Heatmap + Sleep Tracker + /craving */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <section
                id="craving"
                className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="text-xs font-bold">Kontrol Rokok</div>
                  <div className="text-2xl font-bold font-mono mt-1">
                    {snap.habits.smokingToday} / {snap.habits.smokingQuota}{" "}
                    <span className="text-sm font-normal">batang</span>
                  </div>
                  <div className="text-xs text-[var(--sage)] font-mono mt-0.5">
                    Hemat Rp {snap.habits.smokingSavedRp.toLocaleString("id-ID")}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: Math.max(4, snap.habits.smokingQuota) }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2 rounded-full ${
                        i < snap.habits.smokingToday ? "bg-[var(--amber)]" : "bg-[var(--track-bg)]"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    setCravingSec(180);
                    await fetch("/api/habits", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ kind: "craving", triggerTag: "web_timer" }),
                    });
                  }}
                  className="w-full py-2 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-xs font-bold font-mono cursor-pointer"
                >
                  {cravingSec > 0
                    ? `Tahan ${Math.floor(cravingSec / 60)}:${String(cravingSec % 60).padStart(2, "0")}`
                    : "/craving · Tahan 3m"}
                </button>
              </section>

              <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3">
                <div className="text-xs font-bold">Habit Random · 14d</div>
                {[
                  { label: "BAB Tanpa HP", days: babHeatmap, score: `${snap.habits.babCleanDays}/7` },
                  { label: "Scroll < 30m", days: scrollHeatmap, score: `${snap.habits.scrollCleanDays}/7` },
                ].map((h) => (
                  <div key={h.label} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">{h.label}</span>
                      <span className="font-mono text-[var(--amber)]">{h.score}</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {h.days.map((clean, idx) => (
                        <span
                          key={idx}
                          className={`h-3.5 rounded ${
                            clean ? "bg-[var(--amber)]" : "bg-[var(--coral-tint)]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-xs font-bold">Sleep Tracker</div>
                  <div className="text-2xl font-bold font-mono mt-1">
                    {Math.floor(snap.habits.sleepMinutes / 60)}j {snap.habits.sleepMinutes % 60}m
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Target &gt;= 7 jam</div>
                </div>
                <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--amber)]"
                    style={{
                      width: `${Math.min(100, (snap.habits.sleepMinutes / 420) * 100)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/habits", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ kind: "sleep_clean" }),
                    });
                    setNotice("Check-in tidur tepat dicatat.");
                  }}
                  className="w-full py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                >
                  Mulai Tidur / v Tepat
                </button>
              </section>
            </div>
          </div>

          {/* RIGHT 4 COLUMNS: My Meal Plan + Saved Meals (12_Health_Overview_Night parity) */}
          <aside className="lg:col-span-4 space-y-4">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3">
              <h2 className="text-base font-bold">My Meal Plan (Hari Ini)</h2>
              {snap.mealsToday.length === 0 ? (
                <EmptyState
                  compact
                  title="Belum ada log makan hari ini"
                  description="Foto piring atau pilih Saved Meals di bawah untuk mulai mencatat."
                />
              ) : (
                <div className="space-y-2.5">
                  {snap.mealsToday.map((meal) => (
                    <div
                      key={meal.id}
                      className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase text-[var(--amber)]">
                          {meal.mealSlot}
                        </div>
                        <div className="font-semibold truncate">{meal.title}</div>
                      </div>
                      <span className="font-mono font-bold text-[var(--amber)] shrink-0">
                        {meal.calories} kcal
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3">
              <div className="text-sm font-bold">Saved Meals Favorit (0 Token)</div>
              {snap.savedMeals.length === 0 ? (
                <EmptyState
                  compact
                  title="Belum ada menu favorit"
                  description="Simpan makanan harian rutin agar besok tinggal 1-tap tanpa memakai AI."
                />
              ) : (
                <div className="space-y-2">
                  {snap.savedMeals.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMealQuery(m.title);
                        setScanPreview({
                          title: m.title,
                          grams: 300,
                          calories: m.calories,
                          proteinG: m.proteinG,
                          carbsG: m.carbsG,
                          fatG: m.fatG,
                          fiberG: m.fiberG,
                        });
                      }}
                      className="w-full text-left rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 text-xs hover:border-[var(--amber)] cursor-pointer"
                    >
                      <div className="font-semibold truncate">{m.title}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {m.calories} kcal · P {m.proteinG}g
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}
    </CielShell>
  );
}
