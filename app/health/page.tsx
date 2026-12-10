"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
import { PaceRing } from "@/components/PaceRing";
import { matchTkpiPreset } from "@/lib/nutrition";
import type { DashboardSnapshot } from "@/lib/types";

export default function HealthPage() {
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [mealQuery, setMealQuery] = useState("Ayam bakar dada + nasi + kangkung");
  const [cravingSec, setCravingSec] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d: DashboardSnapshot) => setSnap(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cravingSec <= 0) return;
    const id = setInterval(() => {
      setCravingSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cravingSec]);

  const previewTkpi = matchTkpiPreset(mealQuery);

  async function logSavedMeal(calories: number, proteinG: number, title: string) {
    setNotice(`Dicatat (0 Token): ${title} (+${calories} kcal · ${proteinG}g protein)`);
    if (snap) {
      setSnap({
        ...snap,
        calories: {
          ...snap.calories,
          caloriesIn: snap.calories.caloriesIn + calories,
          proteinG: snap.calories.proteinG + proteinG,
          netDelta: snap.calories.netDelta + calories,
        },
      });
    }
    await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: "health", text: title }),
    });
  }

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
          {/* Body Overview + Dial */}
          <section className="lg:col-span-5 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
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
                size={136}
                valueLabel={snap.calories.caloriesIn.toLocaleString("id-ID")}
                subLabel="kcal masuk"
              />
              <div className="space-y-2 text-xs font-mono flex-1">
                <div>Base TDEE: {snap.calories.baselineTdee} kcal</div>
                <div className="text-[var(--sage)]">
                  Strava Burn: -{snap.calories.stravaBurn} kcal
                </div>
                <div>
                  Protein: {snap.calories.proteinG}/{snap.calories.proteinTargetG}g
                </div>
                <div>BB: {snap.calories.weightKg} kg · Perut: {snap.calories.waistCm} cm</div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-semibold mb-2">
                Saved Meals Favorit (0 Token AI)
              </div>
              <div className="space-y-2">
                {snap.savedMeals.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{m.title}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {m.calories} kcal · P {m.proteinG}g
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => logSavedMeal(m.calories, m.proteinG, m.title)}
                      className="px-3 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-bold cursor-pointer"
                    >
                      Catat 1-Tap
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* TKPI Scanner & Craving SOS */}
          <div className="lg:col-span-7 space-y-5">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">TKPI Makanan Indonesia Lookup</h2>
                <span className="text-[11px] font-mono text-[var(--sage)]">
                  Grounding Kemenkes RI
                </span>
              </div>
              <input
                type="text"
                value={mealQuery}
                onChange={(e) => setMealQuery(e.target.value)}
                placeholder="Ketik makanan (mis: ayam bakar dada, warteg, telur rebus, kopi susu oat)..."
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2.5 text-sm"
              />
              {previewTkpi ? (
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-sm">{previewTkpi.title}</div>
                    <div className="font-mono text-[var(--amber)]">
                      {previewTkpi.calories} kcal · P {previewTkpi.proteinG}g · K {previewTkpi.carbsG}g · L {previewTkpi.fatG}g · Serat {previewTkpi.fiberG}g
                    </div>
                    {previewTkpi.hiddenCalorieQuestion ? (
                      <div className="text-[var(--text-muted)]">
                        Cek Hidden Calorie: {previewTkpi.hiddenCalorieQuestion}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      logSavedMeal(
                        previewTkpi.calories,
                        previewTkpi.proteinG,
                        previewTkpi.title
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    Simpan ke Log
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  Tidak ada preset eksak — kirim lewat /chat agar diestimasi Gemini Free + TKPI.
                </p>
              )}
            </section>

            {/* /craving SOS 3-Minute Timer (No Voice Strip) */}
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
