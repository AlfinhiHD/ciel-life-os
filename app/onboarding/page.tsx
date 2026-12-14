"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  MapPin,
  Moon,
  Send,
  Watch,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { calculateHealthTargets } from "@/lib/nutrition";
import { subscribeBrowserPush } from "@/lib/push-client";
import type { DashboardSnapshot, HealthProfileInput } from "@/lib/types";

interface OnboardingIntegrationStatus {
  neon?: { configured?: boolean; connected?: boolean };
  telegram?: {
    configured?: boolean;
    botUsername?: string;
    botUrl?: string;
    hqGroupConfigured?: boolean;
    topicsConfigured?: number;
  };
  webPush?: { vapidConfigured?: boolean; subscriptionCount?: number };
  strava?: {
    configured?: boolean;
    webhookPath?: string;
    lastWorkout?: { title: string; source: string; startedAt: string } | null;
  };
  sholat?: { city?: string; apiProvider?: string };
  learn?: { coursesCount?: number };
  session?: { authenticated?: boolean; isDemo?: boolean };
}

const ACTIVITY_CARDS: Array<{
  key: HealthProfileInput["activityLevel"];
  title: string;
  desc: string;
}> = [
  {
    key: "sedentary",
    title: "Sedentari (Kerja Laptop)",
    desc: "x1.2 NEAT · Olahraga dihitung terpisah",
  },
  {
    key: "light",
    title: "Ringan (Banyak Jalan)",
    desc: "x1.375 NEAT · 6.000-8.000 langkah/hari",
  },
  {
    key: "moderate",
    title: "Aktif (Fisik Lapangan)",
    desc: "x1.55 NEAT · Non-desk job",
  },
];

const GOAL_CARDS: Array<{
  key: HealthProfileInput["goalMode"];
  title: string;
  desc: string;
}> = [
  {
    key: "cut",
    title: "Safe Cut (-400)",
    desc: "Turun 0.35 - 0.5 kg/minggu · Aman otot",
  },
  {
    key: "recomp",
    title: "Body Recomp (-200)",
    desc: "Lemak turun pelan + massa otot naik",
  },
  {
    key: "bulk",
    title: "Lean Bulk (+250)",
    desc: "Surplus terkontrol saat rutin beban",
  },
];

const WIND_DOWN_OPTIONS = ["22:00", "22:30", "23:00"] as const;
const SMOKING_QUOTA_OPTIONS = [4, 3, 2, 1, 0] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [nickname, setNickname] = useState("Alfin");
  const [isDemo, setIsDemo] = useState(false);
  const [initialTheme, setInitialTheme] = useState("auto");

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

  // Step 2 interactive habit preferences
  const [habitsEnabled, setHabitsEnabled] = useState({
    smoking: true,
    bab: true,
    scroll: true,
    sholat: true,
    sleep: true,
  });
  const [smokingQuota, setSmokingQuota] = useState<number>(4);
  const [babTargetDays, setBabTargetDays] = useState<number>(5);
  const [windDownTime, setWindDownTime] = useState<string>("22:30");

  // Step 2 sync statuses
  const [pushStatus, setPushStatus] = useState<"default" | "granted" | "denied" | "unsupported">("default");
  const [subscribingPush, setSubscribingPush] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<OnboardingIntegrationStatus | null>(null);
  const [loadingIntegrations, setLoadingIntegrations] = useState(true);
  const [syncNotice, setSyncNotice] = useState("");
  const [syncNoticeTone, setSyncNoticeTone] = useState<"sage" | "coral">("sage");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);

  async function refreshIntegrationStatus() {
    try {
      const res = await fetch("/api/integrations/status");
      if (!res.ok) return;
      const data = (await res.json()) as OnboardingIntegrationStatus;
      setIntegrationStatus(data);
    } catch {
      // Ignore network hiccup
    }
  }

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("ciel_time_theme");
    if (savedTheme) setInitialTheme(savedTheme);

    if (typeof window !== "undefined" && "Notification" in window) {
      setPushStatus(Notification.permission);
    } else {
      setPushStatus("unsupported");
    }

    let hasLocalCache = false;
    try {
      const cached = window.localStorage.getItem("ciel_onboarding_preview");
      if (cached) {
        hasLocalCache = true;
        const parsed = JSON.parse(cached) as Partial<HealthProfileInput> & {
          nickname?: string;
          smokingQuota?: number;
          babTargetDays?: number;
          windDownTime?: string;
        };
        if (parsed.nickname) setNickname(parsed.nickname);
        if (typeof parsed.smokingQuota === "number") setSmokingQuota(parsed.smokingQuota);
        if (typeof parsed.babTargetDays === "number") setBabTargetDays(parsed.babTargetDays);
        if (parsed.windDownTime) setWindDownTime(parsed.windDownTime);
        setForm((prev) => ({
          ...prev,
          ...(parsed.age ? { age: Number(parsed.age) } : {}),
          ...(parsed.sex === "male" || parsed.sex === "female" ? { sex: parsed.sex } : {}),
          ...(parsed.heightCm ? { heightCm: Number(parsed.heightCm) } : {}),
          ...(parsed.weightKg ? { weightKg: Number(parsed.weightKg) } : {}),
          ...(parsed.waistCm ? { waistCm: Number(parsed.waistCm) } : {}),
          ...(parsed.neckCm !== undefined ? { neckCm: parsed.neckCm } : {}),
          ...(parsed.activityLevel ? { activityLevel: parsed.activityLevel } : {}),
          ...(parsed.goalMode ? { goalMode: parsed.goalMode } : {}),
          ...(parsed.sholatCity ? { sholatCity: parsed.sholatCity } : {}),
        }));
      }
    } catch {
      // Ignore malformed local cache
    }

    let active = true;
    Promise.all([
      fetch("/api/dashboard")
        .then((res) => (res.ok ? (res.json() as Promise<DashboardSnapshot>) : null))
        .catch(() => null),
      fetch("/api/integrations/status")
        .then((res) => (res.ok ? (res.json() as Promise<OnboardingIntegrationStatus>) : null))
        .catch(() => null),
    ])
      .then(([data, intData]) => {
        if (!active) return;
        if (intData) {
          setIntegrationStatus(intData);
          if (intData.session?.isDemo !== undefined) {
            setIsDemo(Boolean(intData.session.isDemo));
          }
        }
        if (data) {
          setIsDemo(Boolean(data.isDemo));
          if (!hasLocalCache) {
            if (data.user?.displayName) {
              setNickname(data.user.displayName);
            }
            if (typeof data.habits?.smokingQuota === "number") {
              setSmokingQuota(data.habits.smokingQuota);
            }
            setForm((prev) => ({
              ...prev,
              ...(data.calories?.weightKg ? { weightKg: data.calories.weightKg } : {}),
              ...(data.calories?.waistCm ? { waistCm: data.calories.waistCm } : {}),
              ...(data.calories?.sholatCity ? { sholatCity: data.calories.sholatCity } : {}),
            }));
          }
          if (data.user?.timeTheme && !window.localStorage.getItem("ciel_time_theme")) {
            setInitialTheme(data.user.timeTheme);
          }
        }
      })
      .finally(() => {
        if (active) setLoadingIntegrations(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const targets = useMemo(() => calculateHealthTargets(form), [form]);

  const proteinRatio = useMemo(() => {
    if (form.goalMode === "cut") return "1.9";
    if (form.goalMode === "recomp") return "1.85";
    return "1.7";
  }, [form.goalMode]);

  const cielQuote = useMemo(() => {
    const name = nickname.trim() || "Kamu";
    const kcalStr = targets.targetKcal.toLocaleString("id-ID");
    if (form.goalMode === "bulk") {
      return `"${name}, target ${kcalStr} kcal surplus terkontrol cocok buat latihan beban rutin. Kejar ${targets.proteinTargetG}g protein dan tidur cukup biar otot naik bersih!"`;
    }
    if (form.goalMode === "recomp") {
      return `"${name}, body recomp ${kcalStr} kcal bantu lingkar perut turun pelan sambil jaga otot di ${targets.proteinTargetG}g protein. Lanjut atur habit di Step 2!"`;
    }
    if (targets.waistRiskFlag) {
      return `"${name}, target ${kcalStr} kcal + ${targets.proteinTargetG}g protein aman buat turunin lingkar perut (${form.waistCm} cm) secara bertahap. Yuk atur habit harian di Step 2!"`;
    }
    return `"${name}, target ${kcalStr} kcal masih nyaman banget buat makanan Indo asal nasi cukup 1 centong per makan dan protein tembus ${targets.proteinTargetG}g. Aku bikinin jadwalnya setelah kamu pilih habit di Step 2!"`;
  }, [nickname, targets.targetKcal, targets.proteinTargetG, targets.waistRiskFlag, form.goalMode, form.waistCm]);

  function persistLocalPreview() {
    try {
      window.localStorage.setItem(
        "ciel_onboarding_preview",
        JSON.stringify({
          ...form,
          nickname: nickname.trim() || "Alfin",
          smokingQuota,
          babTargetDays,
          windDownTime,
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setNeedsLogin(false);
    persistLocalPreview();
    setStep(2);
  }

  async function handleEnablePush() {
    setSubscribingPush(true);
    setSyncNotice("");
    try {
      const result = await subscribeBrowserPush();
      if (typeof window !== "undefined" && "Notification" in window) {
        setPushStatus(Notification.permission);
      }
      setSyncNoticeTone(result.ok ? "sage" : "coral");
      setSyncNotice(result.message);
      if (result.ok) {
        if (typeof result.subscriptionCount === "number") {
          setIntegrationStatus((prev) =>
            prev
              ? {
                  ...prev,
                  webPush: {
                    ...prev.webPush,
                    subscriptionCount:
                      result.subscriptionCount ?? prev.webPush?.subscriptionCount,
                  },
                }
              : prev
          );
        }
        await refreshIntegrationStatus();
      }
    } catch {
      setSyncNoticeTone("coral");
      setSyncNotice("Gagal mengaktifkan Web Push browser.");
    } finally {
      setSubscribingPush(false);
    }
  }

  async function handleCompleteOnboarding() {
    setSaving(true);
    setNotice("");
    setNeedsLogin(false);
    persistLocalPreview();

    const cleanName = nickname.trim() || "Alfin";
    try {
      const res = await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_onboarding",
          profile: form,
          displayName: cleanName,
          habits: {
            smokingQuota: habitsEnabled.smoking ? smokingQuota : 0,
            babTargetDays,
            scrollLimitMin: 30,
            sleepTargetTime: windDownTime,
          },
        }),
      });

      if (res.ok) {
        setNotice("Target antropometri tersimpan (0 token AI).");
        router.push("/");
        router.refresh();
      } else {
        setNeedsLogin(true);
        setNotice(
          "Mode belum login — target tersimpan di preview lokal; login dulu untuk simpan ke Neon."
        );
      }
    } catch {
      setNotice("Koneksi gagal saat menyimpan onboarding.");
    } finally {
      setSaving(false);
    }
  }

  function cycleSmokingQuota() {
    const idx = SMOKING_QUOTA_OPTIONS.indexOf(
      smokingQuota as (typeof SMOKING_QUOTA_OPTIONS)[number]
    );
    const next = SMOKING_QUOTA_OPTIONS[(idx + 1) % SMOKING_QUOTA_OPTIONS.length];
    setSmokingQuota(next);
  }

  function cycleWindDown() {
    const idx = WIND_DOWN_OPTIONS.indexOf(
      windDownTime as (typeof WIND_DOWN_OPTIONS)[number]
    );
    const next = WIND_DOWN_OPTIONS[(idx + 1) % WIND_DOWN_OPTIONS.length];
    setWindDownTime(next);
  }

  const botUsername = integrationStatus?.telegram?.botUsername || "CielBot";
  const tgConfigured = Boolean(integrationStatus?.telegram?.configured);
  const hqConfigured = Boolean(integrationStatus?.telegram?.hqGroupConfigured);
  const topicsConfigured = integrationStatus?.telegram?.topicsConfigured ?? 0;

  const vapidReady = Boolean(integrationStatus?.webPush?.vapidConfigured);
  const subCount = integrationStatus?.webPush?.subscriptionCount ?? 0;
  const pushButtonLabel = subscribingPush
    ? "Memasang Web Push..."
    : pushStatus === "granted"
      ? subCount > 0
        ? `Web Push Aktif (${subCount} perangkat)`
        : "Web Push Aktif"
      : pushStatus === "denied"
        ? "Push Diblokir"
        : "Aktifkan Web Push";

  const stravaConnected = Boolean(
    integrationStatus?.strava?.configured || integrationStatus?.strava?.lastWorkout
  );
  const stravaLastWorkout = integrationStatus?.strava?.lastWorkout;
  const neonConnected = Boolean(integrationStatus?.neon?.connected);
  const authenticated = Boolean(integrationStatus?.session?.authenticated);
  const coursesCount = integrationStatus?.learn?.coursesCount ?? 0;

  return (
    <CielShell isDemo={isDemo} initialTheme={initialTheme}>
      {/* Top Header + Step Progress Bar */}
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            {step === 1
              ? "Onboarding · Step 1 dari 3"
              : "Onboarding · Step 2 & 3: Habit & Sync"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {step === 1
              ? "Antropometri & Kebutuhan Nutrisi Berbasis Fakta (Mifflin-St Jeor + WHO Asia-Pasifik + ISSN)"
              : "Atur target tapering habit non-menghakimi, jadwal Sholat Kemenag, & hubungkan Bot + Jam."}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`px-2 py-0.5 rounded-full cursor-pointer ${
                step === 1
                  ? "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                  : "hover:text-[var(--text-primary)]"
              }`}
            >
              1. Tubuh
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`px-2 py-0.5 rounded-full cursor-pointer ${
                step === 2
                  ? "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                  : "hover:text-[var(--text-primary)]"
              }`}
            >
              2-3. Habit &amp; Sync
            </button>
          </div>
          <div
            aria-label={`Progress onboarding step ${step} dari 2`}
            className="w-40 h-2 rounded-full bg-[var(--track-bg)] overflow-hidden"
          >
            <div
              className={`h-full rounded-full bg-[var(--amber)] transition-all duration-300 ${
                step === 1 ? "w-[42%]" : "w-[94%]"
              }`}
            />
          </div>
        </div>
      </header>

      {step === 1 ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
          {/* Left Form Card */}
          <form
            onSubmit={handleNextStep}
            className="md:col-span-7 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3.5"
          >
            <div className="space-y-3.5">
              {/* Section 1: Data Tubuh & Lingkar Viseral */}
              <div>
                <h2 className="text-sm font-bold mb-2">
                  1. Data Tubuh &amp; Lingkar Viseral
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)] block">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Nama Panggilan
                    </span>
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="Alfin"
                      className="w-full bg-transparent text-sm font-bold text-[var(--text-primary)] focus:outline-none mt-0.5"
                    />
                  </label>

                  <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)]">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Usia &amp; Jenis Kelamin
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <input
                        type="number"
                        min={14}
                        max={90}
                        aria-label="Usia"
                        value={form.age}
                        onChange={(e) =>
                          setForm({ ...form, age: Number(e.target.value) || 25 })
                        }
                        className="w-12 bg-transparent text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">th ·</span>
                      <select
                        aria-label="Jenis Kelamin"
                        value={form.sex}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sex: e.target.value as "male" | "female",
                          })
                        }
                        className="flex-1 bg-transparent text-sm font-bold text-[var(--text-primary)] focus:outline-none cursor-pointer"
                      >
                        <option value="male" className="bg-[var(--surface)]">
                          Laki-laki
                        </option>
                        <option value="female" className="bg-[var(--surface)]">
                          Perempuan
                        </option>
                      </select>
                    </div>
                  </div>

                  <label className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)] block">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Tinggi Badan (cm)
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <input
                        type="number"
                        min={120}
                        max={230}
                        value={form.heightCm}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            heightCm: Number(e.target.value) || 172,
                          })
                        }
                        className="w-20 bg-transparent text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">cm</span>
                    </div>
                  </label>

                  <label className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)] block">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Berat Badan Saat Ini (kg)
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <input
                        type="number"
                        step="0.1"
                        min={30}
                        max={250}
                        value={form.weightKg}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            weightKg: Number(e.target.value) || 70,
                          })
                        }
                        className="w-20 bg-transparent text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">kg</span>
                    </div>
                  </label>

                  <label className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)] block">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Lingkar Perut (Pusar · WHO{" "}
                      {form.sex === "female" ? "<80cm" : "<90cm"})
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <input
                        type="number"
                        step="0.5"
                        min={45}
                        max={180}
                        value={form.waistCm}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            waistCm: Number(e.target.value) || 85,
                          })
                        }
                        className="w-20 bg-transparent text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">cm</span>
                    </div>
                  </label>

                  <label className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 focus-within:border-[var(--amber)] block">
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Lingkar Leher (Opsional Body Fat %)
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <input
                        type="number"
                        step="0.5"
                        min={20}
                        max={70}
                        value={form.neckCm ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            neckCm: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="37"
                        className="w-20 bg-transparent text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">cm</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Section 2: Aktivitas Harian (NEAT) */}
              <div>
                <h2 className="text-sm font-bold mb-2">
                  2. Aktivitas Harian (NEAT) — Dipisah dari Sesi Olahraga
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ACTIVITY_CARDS.map((card) => {
                    const selected = form.activityLevel === card.key;
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => setForm({ ...form, activityLevel: card.key })}
                        aria-pressed={selected}
                        className={`text-left rounded-2xl p-2.5 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)] ${
                          selected
                            ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                            : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                        }`}
                      >
                        <div
                          className={`text-xs font-bold leading-snug ${
                            selected ? "text-[var(--amber)]" : "text-[var(--text-primary)]"
                          }`}
                        >
                          {card.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {card.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Target Laju Komposisi Tubuh */}
              <div>
                <h2 className="text-sm font-bold mb-2">
                  3. Target Laju Komposisi Tubuh (Konsensus Klinis)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {GOAL_CARDS.map((card) => {
                    const selected = form.goalMode === card.key;
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => setForm({ ...form, goalMode: card.key })}
                        aria-pressed={selected}
                        className={`text-left rounded-2xl p-2.5 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)] ${
                          selected
                            ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                            : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                        }`}
                      >
                        <div
                          className={`text-xs font-bold leading-snug ${
                            selected ? "text-[var(--amber)]" : "text-[var(--text-primary)]"
                          }`}
                        >
                          {card.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {card.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                Catatan: Rumus awal 100% deterministik (0 Token AI). Di minggu ke-3 Ciel
                mengkalibrasi TDEE otomatis dari tren rata-rata berat badan 7 hari.
              </p>
            </div>

            {/* Bottom Navigation */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:bg-[var(--active)] text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                <span>Simpan &amp; Lanjut Step 2</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Right Panel: Ciel Nutrition Engine */}
          <aside className="md:col-span-5 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/ciel-avatar.png"
                alt="Avatar Ciel"
                className="w-9 h-9 rounded-full border border-[var(--amber)] object-cover shrink-0"
              />
              <div>
                <h2 className="text-sm font-bold leading-tight">Ciel Nutrition Engine</h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Kalkulasi real-time dari data antropometri di kiri
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Target Kalori Harian
                  </div>
                  <div className="text-lg font-bold tabular-nums mt-0.5">
                    {targets.targetKcal.toLocaleString("id-ID")} kcal
                  </div>
                </div>
                <div className="text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                  TDEE {targets.tdeeBaseKcal.toLocaleString("id-ID")} ·{" "}
                  {targets.goalDeltaKcal >= 0
                    ? `+${targets.goalDeltaKcal}`
                    : targets.goalDeltaKcal}{" "}
                  kcal
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    BMR Baseline (Mifflin-St Jeor)
                  </div>
                  <div className="text-lg font-bold tabular-nums mt-0.5">
                    {targets.bmrKcal.toLocaleString("id-ID")} kcal
                  </div>
                </div>
                <div className="text-right text-[11px] text-[var(--text-muted)]">
                  {targets.estimatedBodyFatPct
                    ? `US Navy (~${targets.estimatedBodyFatPct}% BF)`
                    : "Cross-check Katch-McArdle"}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Target Protein Harian (ISSN)
                  </div>
                  <div className="text-lg font-bold tabular-nums mt-0.5">
                    {targets.proteinTargetG} g / hari
                  </div>
                </div>
                <div className="text-right text-[11px] text-[var(--text-muted)]">
                  {proteinRatio} g/kg BB · Jaga massa otot
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Risiko Lemak Viseral (WHO Asia)
                  </div>
                  <div
                    className={`text-base font-bold tabular-nums mt-0.5 ${
                      targets.waistRiskFlag ? "text-[var(--coral)]" : "text-[var(--sage)]"
                    }`}
                  >
                    {targets.waistRiskFlag
                      ? `Waspada (${form.waistCm} cm)`
                      : `Aman (${form.waistCm} cm)`}
                  </div>
                </div>
                <div className="text-right text-[11px] text-[var(--text-muted)]">
                  Batas sehat {form.sex === "female" ? "wanita < 80 cm" : "pria Asia < 90 cm"}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Target Serat &amp; Hidrasi
                  </div>
                  <div className="text-base font-bold tabular-nums mt-0.5">
                    {targets.fiberTargetG}g · {targets.waterTargetMl.toLocaleString("id-ID")}ml
                  </div>
                </div>
                <div className="text-right text-[11px] text-[var(--text-muted)]">
                  Wajib 2 porsi sayur/buah per hari
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
              {cielQuote}
            </div>
          </aside>
        </div>
      ) : (
        /* Step 2: Habit & Sync */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
          {/* Left Panel: 5 Interactive Habit Cards */}
          <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
            <h2 className="text-base font-bold">
              Step 2 · Kebiasaan Harian &amp; Kontrol Toxic Habit
            </h2>

            <div className="space-y-2">
              {/* Habit 1: Tapering Rokok */}
              <div
                className={`rounded-2xl bg-[var(--inset)] border p-3 transition-colors ${
                  habitsEnabled.smoking
                    ? "border-[var(--border-default)]"
                    : "border-[var(--border-subtle)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Tapering Rokok (Quota Mode)</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Minggu 1: Max {smokingQuota} batang/hari → turun bertahap ke 0 · Harga
                      bungkus Rp 34rb
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={cycleSmokingQuota}
                    title="Klik untuk ubah kuota harian awal"
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium tabular-nums cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--coral)]" aria-hidden="true" />
                    <span>Quota: {smokingQuota}/hr</span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    Status: {habitsEnabled.smoking ? "Aktif di Kanban & Reminder" : "Dijeda"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setHabitsEnabled((h) => ({ ...h, smoking: !h.smoking }))
                    }
                    className="font-semibold text-[var(--amber)] hover:underline cursor-pointer"
                  >
                    {habitsEnabled.smoking ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>

              {/* Habit 2: BAB Tanpa Bawa HP */}
              <div
                className={`rounded-2xl bg-[var(--inset)] border p-3 transition-colors ${
                  habitsEnabled.bab
                    ? "border-[var(--border-default)]"
                    : "border-[var(--border-subtle)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      BAB Tanpa Bawa HP (Tapering Mingguan)
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Mulai {babTargetDays}/7 hari bersih minggu ini · 1 slip gak bikin streak
                      hangus
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBabTargetDays((d) => (d >= 7 ? 4 : d + 1))}
                    title="Klik untuk atur target hari/minggu"
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium tabular-nums cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" aria-hidden="true" />
                    <span>{babTargetDays}/7 Hari</span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    Status: {habitsEnabled.bab ? "Aktif di Kanban & Reminder" : "Dijeda"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHabitsEnabled((h) => ({ ...h, bab: !h.bab }))}
                    className="font-semibold text-[var(--amber)] hover:underline cursor-pointer"
                  >
                    {habitsEnabled.bab ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>

              {/* Habit 3: Stop Doomscroll > 30 Menit */}
              <div
                className={`rounded-2xl bg-[var(--inset)] border p-3 transition-colors ${
                  habitsEnabled.scroll
                    ? "border-[var(--border-default)]"
                    : "border-[var(--border-subtle)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Stop Doomscroll &gt; 30 Menit</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Aktifkan Digital Wellbeing Timer + taruh HP di meja saat jam rawan{" "}
                      {windDownTime}
                    </div>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                    <span>&lt; 30m/hari</span>
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    Status: {habitsEnabled.scroll ? "Aktif di Kanban & Reminder" : "Dijeda"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setHabitsEnabled((h) => ({ ...h, scroll: !h.scroll }))
                    }
                    className="font-semibold text-[var(--amber)] hover:underline cursor-pointer"
                  >
                    {habitsEnabled.scroll ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>

              {/* Habit 4: Sholat 5 Waktu (Auto Kemenag API) + Editable City */}
              <div
                className={`rounded-2xl bg-[var(--inset)] border p-3 transition-colors ${
                  habitsEnabled.sholat
                    ? "border-[var(--border-default)]"
                    : "border-[var(--border-subtle)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold">
                      Sholat 5 Waktu (Auto Kemenag API)
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Notifikasi 5 menit sebelum adzan ke Telegram &amp; Web Push
                    </div>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                    <span>{form.sholatCity || "Jakarta"}</span>
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 focus-within:border-[var(--amber)]">
                    <MapPin className="w-3 h-3 text-[var(--amber)] shrink-0" />
                    <span className="text-[11px] text-[var(--text-muted)]">Kota:</span>
                    <input
                      type="text"
                      value={form.sholatCity}
                      onChange={(e) =>
                        setForm({ ...form, sholatCity: e.target.value })
                      }
                      placeholder="Jakarta Pusat"
                      className="w-32 bg-transparent text-[11px] font-semibold text-[var(--text-primary)] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setHabitsEnabled((h) => ({ ...h, sholat: !h.sholat }))
                    }
                    className="text-[11px] font-semibold text-[var(--amber)] hover:underline cursor-pointer"
                  >
                    {habitsEnabled.sholat ? "Aktif di Reminder" : "Aktifkan"}
                  </button>
                </div>
              </div>

              {/* Habit 5: Target Jam Tidur & Wind-Down */}
              <div
                className={`rounded-2xl bg-[var(--inset)] border p-3 transition-colors ${
                  habitsEnabled.sleep
                    ? "border-[var(--border-default)]"
                    : "border-[var(--border-subtle)] opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-[var(--amber)]" />
                      <span>Target Jam Tidur &amp; Wind-Down</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Wind-down jam {windDownTime} · Minimum 7 jam · 1-tap check-in tidur di
                      Web/TG
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={cycleWindDown}
                    title="Klik untuk ubah target jam wind-down"
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium tabular-nums cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                    <span>{windDownTime} WIB</span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    Status: {habitsEnabled.sleep ? "Aktif di Kanban & Reminder" : "Dijeda"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setHabitsEnabled((h) => ({ ...h, sleep: !h.sleep }))
                    }
                    className="font-semibold text-[var(--amber)] hover:underline cursor-pointer"
                  >
                    {habitsEnabled.sleep ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right Panel: Step 3 Channel & Device Sync */}
          <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <h2 className="text-base font-bold">Step 3 · Hubungkan Channel &amp; Perangkat</h2>

              {/* Sync 1 */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Send className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold">
                      1. Private Group Telegram: Ciel HQ (5 Topics)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      Masukkan @{botUsername} ke Private Supergroup untuk topik #briefing, #health,
                      #finance, #learn, &amp; #general.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSyncNoticeTone(tgConfigured ? "sage" : "coral");
                    setSyncNotice(
                      tgConfigured && hqConfigured
                        ? `Ciel HQ (@${botUsername}) aktif dengan ${topicsConfigured}/5 topics Telegram.`
                        : tgConfigured
                          ? `Bot @${botUsername} aktif; set TELEGRAM_HQ_GROUP_ID untuk sinkron 5 topics.`
                          : "TELEGRAM_BOT_TOKEN belum disetel di environment server."
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:bg-[var(--active)] text-xs font-semibold cursor-pointer"
                >
                  {tgConfigured && hqConfigured ? (
                    <Check className="w-3.5 h-3.5 text-[var(--sage)]" />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        loadingIntegrations
                          ? "bg-[var(--text-muted)]"
                          : tgConfigured
                            ? "bg-[var(--amber)]"
                            : "bg-[var(--coral)]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {loadingIntegrations
                      ? "Memeriksa Ciel HQ..."
                      : tgConfigured && hqConfigured
                        ? `Ciel HQ Terhubung (${topicsConfigured}/5 Topics)`
                        : tgConfigured
                          ? `Bot @${botUsername} Siap · Set HQ`
                          : "Ciel HQ Belum Diset"}
                  </span>
                </button>
              </div>

              {/* Sync 2 */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Bell className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold">
                      2. Web Push PWA Notifications (VAPID · Rp 0)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {loadingIntegrations
                        ? "Install web ini via Chrome/Edge Add to Home Screen untuk terima push alarm langsung di HP & Laptop."
                        : vapidReady
                          ? `VAPID server aktif (${subCount} perangkat tersimpan). Add to Home Screen untuk alarm di HP & Laptop.`
                          : "VAPID server belum dikonfigurasi (.env.local). Add to Home Screen untuk notifikasi lokal."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={subscribingPush}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)] ${
                    pushStatus === "granted"
                      ? "bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)]"
                      : "bg-[var(--amber)] text-[var(--amber-ink)] hover:opacity-95"
                  }`}
                >
                  <span>{pushButtonLabel}</span>
                </button>
              </div>

              {/* Sync 3 */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Watch className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold">
                      3. Huawei Watch Fit 5 → Strava Webhook
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {stravaLastWorkout
                        ? `Workout terakhir: ${stravaLastWorkout.title} (${stravaLastWorkout.source}) · terpisah dari limit makan.`
                        : "Hubungkan Huawei Health ke Strava agar data lari/jalan & HR masuk otomatis ke Ciel Health."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSyncNoticeTone("sage");
                    setSyncNotice(
                      stravaLastWorkout
                        ? `Strava terhubung — workout terakhir: ${stravaLastWorkout.title}.`
                        : stravaConnected
                          ? "Webhook Strava aktif: workout Huawei Watch Fit 5 tercatat terpisah dari limit makan."
                          : `Endpoint ${integrationStatus?.strava?.webhookPath || "/api/strava/webhook"} siap menerima sinkron Strava.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:bg-[var(--active)] text-xs font-semibold cursor-pointer"
                >
                  {stravaConnected ? (
                    <Check className="w-3.5 h-3.5 text-[var(--sage)]" />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        loadingIntegrations ? "bg-[var(--text-muted)]" : "bg-[var(--amber)]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {loadingIntegrations
                      ? "Memeriksa Strava..."
                      : stravaConnected
                        ? "Strava Terhubung"
                        : "Webhook Strava Siap"}
                  </span>
                </button>
              </div>

              {/* Sync 4 */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold">
                      4. Saku Catatan Materi (Built-in .md)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      Catat rangkuman per bab bergaya Notion langsung di /learn (Split
                      Kanan/Bawah) + Export .md.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSyncNoticeTone("sage");
                    setSyncNotice(
                      neonConnected && authenticated
                        ? `Saku Catatan .md tersinkron ke Neon DB (${coursesCount} kursus tersedia di /learn).`
                        : `Saku Catatan .md siap di Learn Studio (${coursesCount} kursus tersedia; login untuk sync ke Neon).`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:bg-[var(--active)] text-xs font-semibold cursor-pointer"
                >
                  {neonConnected && authenticated ? (
                    <Check className="w-3.5 h-3.5 text-[var(--sage)]" />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        loadingIntegrations ? "bg-[var(--text-muted)]" : "bg-[var(--amber)]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {loadingIntegrations
                      ? "Memeriksa DB..."
                      : neonConnected && authenticated
                        ? `Sinkron Neon DB (${coursesCount} kursus)`
                        : neonConnected
                          ? `Neon Siap · Demo (${coursesCount} kursus)`
                          : "Aktif Lokal DB"}
                  </span>
                </button>
              </div>

              {syncNotice ? (
                <p
                  className={`text-[11px] px-1 ${
                    syncNoticeTone === "coral" ? "text-[var(--coral)]" : "text-[var(--sage)]"
                  }`}
                  role="status"
                >
                  {syncNotice}
                </p>
              ) : null}

              {notice ? (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] px-3 py-2 text-[11px] text-[var(--amber)] flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{notice}</span>
                  {needsLogin ? (
                    <Link
                      href="/login"
                      className="font-bold underline hover:opacity-80 shrink-0"
                    >
                      Buka /login →
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:bg-[var(--active)] text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>

              <button
                type="button"
                onClick={handleCompleteOnboarding}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                <span>
                  {saving
                    ? "Menyimpan..."
                    : "Selesai Onboarding & Masuk Dashboard Utama"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        </div>
      )}
    </CielShell>
  );
}
