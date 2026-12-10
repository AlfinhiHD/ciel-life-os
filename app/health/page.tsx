"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
import { PaceRing } from "@/components/PaceRing";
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
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Body, TKPI Nutrition &amp; Habit Control</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Kalori masuk terpisah dari Baseline Non-Sport &amp; Strava burn (melindungi overestimate kalori smartwatch).
          </p>
        </div>
        {notice ? (
          <span className="px-3 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium">
            {notice}
          </span>
        ) : null}
      </div>

      {!snap ? (
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-8 text-sm text-[var(--text-muted)]">
          Memuat data kesehatan...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Body Overview + Metrics + 14d Heatmap */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Body Overview</h2>
                <span className="px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-mono">
                  {snap.calories.netDelta <= 0
                    ? `Defisit ${snap.calories.netDelta}`
                    : `Surplus +${snap.calories.netDelta}`}
                </span>
              </div>

              <div className="flex items-center gap-5">
                <PaceRing
                  ratio={snap.calories.caloriesIn / Math.max(1, snap.calories.baselineTdee)}
                  size={132}
                  valueLabel={snap.calories.caloriesIn.toLocaleString("id-ID")}
                  subLabel="kcal masuk"
                />
                <div className="space-y-1.5 text-xs font-mono flex-1">
                  <div>Base TDEE: {snap.calories.baselineTdee} kcal</div>
                  <div className="text-[var(--sage)]">
                    Strava Burn: -{snap.calories.stravaBurn} kcal
                  </div>
                  <div>
                    Protein: {snap.calories.proteinG}/{snap.calories.proteinTargetG}g
                  </div>
                  {snap.calories.adaptiveTdeeKcal ? (
                    <div className="text-[var(--amber)]">
                      Adaptive 7d: ~{snap.calories.adaptiveTdeeKcal} kcal
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Water & Weight Quick Row */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-1.5">
                  <div className="text-[11px] text-[var(--text-muted)]">Air Minum</div>
                  <div className="text-base font-bold font-mono">
                    {snap.calories.waterMl} ml
                  </div>
                  <button
                    type="button"
                    onClick={addWater250}
                    className="w-full py-1 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer"
                  >
                    +250 ml
                  </button>
                </div>

                <form
                  onSubmit={saveWeight}
                  className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-1.5"
                >
                  <div className="text-[11px] text-[var(--text-muted)]">Berat (kg)</div>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      step="0.1"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-full rounded-lg bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {/* Habit Random 14-day Heatmap */}
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <h2 className="text-base font-bold">Habit Random · Heatmap 14 Hari</h2>
              {[
                { label: "BAB Tanpa HP", days: babHeatmap, score: `${snap.habits.babCleanDays}/7` },
                { label: "Doomscroll < 30m", days: scrollHeatmap, score: `${snap.habits.scrollCleanDays}/7` },
              ].map((h) => (
                <div key={h.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{h.label}</span>
                    <span className="font-mono text-[var(--amber)]">{h.score}</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {h.days.map((clean, idx) => (
                      <span
                        key={idx}
                        title={`Hari -${14 - idx}: ${clean ? "Bersih" : "Slip"}`}
                        className={`h-5 rounded-md border ${
                          clean
                            ? "bg-[var(--amber)]/85 border-[var(--amber)]"
                            : "bg-[var(--coral-tint)] border-[var(--coral-border)]"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Right Column: AI Calorie Scanner + Saved Meals + Craving 3m */}
          <div className="lg:col-span-7 space-y-5">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">AI Calorie Scanner · Makanan Indo (TKPI)</h2>
                <label className="px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer">
                  {scanImage ? "Foto Piring Siap" : "Upload Foto Piring / Kemasan"}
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

              <div className="flex gap-2">
                <input
                  type="text"
                  value={mealQuery}
                  onChange={(e) => setMealQuery(e.target.value)}
                  placeholder="Ketik menu (mis: ayam bakar dada, warteg, telur rebus)..."
                  className="flex-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => runScan(1, false)}
                  className="px-4 py-2 rounded-xl bg-[var(--elevated)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                >
                  {scanning ? "Scan..." : "Estimasi AI"}
                </button>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-sm">{scanPreview.title}</div>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-mono">
                    {scanPreview.calories} kcal
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-xs font-mono">
                  <div className="p-2 rounded-xl bg-[var(--surface)] text-center">
                    <div className="text-[var(--text-muted)] text-[10px]">Protein</div>
                    <div className="font-bold">{scanPreview.proteinG}g</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[var(--surface)] text-center">
                    <div className="text-[var(--text-muted)] text-[10px]">Carbs</div>
                    <div className="font-bold">{scanPreview.carbsG}g</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[var(--surface)] text-center">
                    <div className="text-[var(--text-muted)] text-[10px]">Fat</div>
                    <div className="font-bold">{scanPreview.fatG}g</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[var(--surface)] text-center">
                    <div className="text-[var(--text-muted)] text-[10px]">Fiber</div>
                    <div className="font-bold">{scanPreview.fiberG}g</div>
                  </div>
                </div>

                {scanPreview.hiddenCalorieQuestion ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Hidden Calorie Check: {scanPreview.hiddenCalorieQuestion}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runScan(1, true)}
                    className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    Simpan Log 1x
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runScan(0.5, true)}
                    className="px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                  >
                    1/2 Porsi
                  </button>
                </div>
              </div>

              {/* Saved Meals 0 Token */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Saved Meals Favorit (0 Token AI)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
                      className="text-left rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 text-xs hover:border-[var(--amber)] cursor-pointer"
                    >
                      <div className="font-semibold truncate">{m.title}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {m.calories} kcal · P {m.proteinG}g
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* /craving SOS 3-Minute Timer */}
            <section
              id="craving"
              className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5 max-w-md">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-[10px] font-mono font-bold">
                  /craving SOS · TEKS-FIRST
                </span>
                <h2 className="text-lg font-bold">Timer Distraksi 3 Menit</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Dorongan nikotin &amp; doomscroll memuncak hanya 2–3 menit. Ikuti pola napas 4-4-6 dan minum air putih dingin sekarang.
                </p>
                <div className="pt-2 flex gap-2">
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
                    className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    {cravingSec > 0 ? "Reset 3 Menit" : "Mulai Tahan 3 Menit"}
                  </button>
                  {cravingSec > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCravingSec(0);
                        setNotice("Mantap! Craving berhasil dilewati.");
                      }}
                      className="px-4 py-2 rounded-xl border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                    >
                      Aku Menang
                    </button>
                  ) : null}
                </div>
              </div>

              <PaceRing
                ratio={cravingSec > 0 ? cravingSec / 180 : 1}
                size={124}
                valueLabel={
                  cravingSec > 0
                    ? `${Math.floor(cravingSec / 60)}:${String(cravingSec % 60).padStart(2, "0")}`
                    : "03:00"
                }
                subLabel="napas 4-4-6"
              />
            </section>
          </div>
        </div>
      )}
    </CielShell>
  );
}
