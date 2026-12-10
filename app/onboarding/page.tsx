"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CielShell } from "@/components/CielShell";
import { calculateHealthTargets } from "@/lib/nutrition";
import type { HealthProfileInput } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState<HealthProfileInput>({
    age: 25,
    sex: "male",
    heightCm: 172,
    weightKg: 71.4,
    waistCm: 86,
    neckCm: 37,
    activityLevel: "light",
    goalMode: "cut",
    sholatCity: "Jakarta Pusat",
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const targets = useMemo(() => calculateHealthTargets(form), [form]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_onboarding", profile: form }),
      });
      if (res.ok) {
        setNotice("Target antropometri tersimpan (0 token AI).");
        router.push("/");
      } else {
        setNotice("Mode belum login — target tampil di preview; login dulu untuk simpan ke Neon.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <CielShell>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">Onboarding Antropometri &amp; Target Klinis</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Dihitung deterministik di server/client memakai Mifflin-St Jeor, US Navy Body Fat %, WHO Asia-Pasifik, &amp; ISSN Protein (0 token AI).
        </p>
      </div>

      <div className="grid md:grid-cols-12 gap-5">
        <form
          onSubmit={handleSave}
          className="md:col-span-7 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Usia</span>
              <input
                type="number"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Jenis Kelamin</span>
              <select
                value={form.sex}
                onChange={(e) =>
                  setForm({ ...form, sex: e.target.value as "male" | "female" })
                }
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm"
              >
                <option value="male">Pria</option>
                <option value="female">Wanita</option>
              </select>
            </label>
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Tinggi (cm)</span>
              <input
                type="number"
                value={form.heightCm}
                onChange={(e) =>
                  setForm({ ...form, heightCm: Number(e.target.value) })
                }
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Berat Badan (kg)</span>
              <input
                type="number"
                step="0.1"
                value={form.weightKg}
                onChange={(e) =>
                  setForm({ ...form, weightKg: Number(e.target.value) })
                }
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Lingkar Perut (cm)</span>
              <input
                type="number"
                step="0.5"
                value={form.waistCm}
                onChange={(e) =>
                  setForm({ ...form, waistCm: Number(e.target.value) })
                }
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs space-y-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Lingkar Leher (cm)</span>
              <input
                type="number"
                step="0.5"
                value={form.neckCm || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    neckCm: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {(["cut", "recomp", "bulk"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setForm({ ...form, goalMode: mode })}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                  form.goalMode === mode
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                    : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {mode === "cut"
                  ? "Fat Loss (-400)"
                  : mode === "recomp"
                    ? "Recomp (-200)"
                    : "Lean Bulk (+250)"}
              </button>
            ))}
          </div>

          <label className="block text-xs space-y-1.5">
            <span className="font-semibold text-[var(--text-secondary)]">Kota Jadwal Sholat (Kemenag)</span>
            <input
              type="text"
              value={form.sholatCity}
              onChange={(e) => setForm({ ...form, sholatCity: e.target.value })}
              className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-sm"
            />
          </label>

          {notice ? <p className="text-xs text-[var(--amber)]">{notice}</p> : null}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-bold text-sm cursor-pointer"
          >
            {saving ? "Menyimpan..." : "Simpan Target & Masuk Dashboard"}
          </button>
        </form>

        <aside className="md:col-span-5 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
          <div className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
            Live Target Engine (0 Token AI)
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-xs text-[var(--text-muted)]">Target Kalori/Hari</div>
              <div className="text-2xl font-bold tabular-nums mt-1">
                {targets.targetKcal} kcal
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-xs text-[var(--text-muted)]">Baseline TDEE (NEAT)</div>
              <div className="text-2xl font-bold tabular-nums mt-1">
                {targets.tdeeBaseKcal} kcal
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-xs text-[var(--text-muted)]">Protein ISSN</div>
              <div className="text-xl font-bold tabular-nums mt-1">
                {targets.proteinTargetG} g
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-xs text-[var(--text-muted)]">Air Minum</div>
              <div className="text-xl font-bold tabular-nums mt-1">
                {targets.waterTargetMl} ml
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">
              Status Visceral WHO Asia-Pasifik
            </div>
            <div
              className={
                targets.waistRiskFlag ? "text-[var(--coral)]" : "text-[var(--sage)]"
              }
            >
              {targets.waistRiskFlag
                ? `Lingkar perut ${form.waistCm} cm melewati ambang risiko (< 90 cm pria / < 80 cm wanita).`
                : `Lingkar perut ${form.waistCm} cm berada di zona aman WHO Asia-Pasifik.`}
            </div>
            {targets.estimatedBodyFatPct ? (
              <div className="text-[var(--text-muted)]">
                Estimasi Body Fat (US Navy): ~{targets.estimatedBodyFatPct}%
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </CielShell>
  );
}
