"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
  Watch,
  X,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { showCielToast } from "@/components/CielToast";
import { subscribeBrowserPush } from "@/lib/push-client";
import { applyAndPersistTheme } from "@/lib/theme-client";
import { resolveTimeTheme, type TimeThemeKey } from "@/lib/time-theme";
import type { DashboardSnapshot } from "@/lib/types";

interface ThemePreviewSpec {
  key: TimeThemeKey;
  title: string;
  hours: string;
  cardBg: string;
  cardBorder: string;
  pillBg: string;
  pillBorder: string;
  textPrimary: string;
  textMuted: string;
  dots: [string, string, string];
}

// Theme preview swatches intentionally reflect each palette
const THEME_CARDS: ThemePreviewSpec[] = [
  {
    key: "morning",
    title: "Pagi",
    hours: "05:00-10:59",
    cardBg: "#f6f3ec",
    cardBorder: "#dbd4c6",
    pillBg: "#ffffff",
    pillBorder: "#eae5da",
    textPrimary: "#19171c",
    textMuted: "#6f675e",
    dots: ["#b88424", "#d9b878", "#c2594e"],
  },
  {
    key: "daylight",
    title: "Siang",
    hours: "11:00-15:29",
    cardBg: "#ffffff",
    cardBorder: "#d6d9e2",
    pillBg: "#f3f4f6",
    pillBorder: "#e7e9ef",
    textPrimary: "#17181e",
    textMuted: "#63687a",
    dots: ["#b38222", "#d4b475", "#bf554b"],
  },
  {
    key: "sunset",
    title: "Sore",
    hours: "15:30-18:29",
    cardBg: "#201b26",
    cardBorder: "#3c3348",
    pillBg: "#1b1720",
    pillBorder: "#2d2636",
    textPrimary: "#f6f0e4",
    textMuted: "#a99eb0",
    dots: ["#e8ba5d", "#b9955a", "#d97568"],
  },
  {
    key: "night",
    title: "Malam",
    hours: "18:30-04:59",
    cardBg: "#19171e",
    cardBorder: "#332e3f",
    pillBg: "#15131a",
    pillBorder: "#25222e",
    textPrimary: "#f5f1e8",
    textMuted: "#9891a3",
    dots: ["#ebd282", "#b8a46f", "#d4756a"],
  },
];

const LUCARIO_THEME_CARDS: ThemePreviewSpec[] = [
  {
    key: "lucario",
    title: "Lucario",
    hours: "Diablo · Steel Navy",
    cardBg: "#17222e",
    cardBorder: "#314459",
    pillBg: "#121b25",
    pillBorder: "#263647",
    textPrimary: "#f4f6f8",
    textMuted: "#8b9fb3",
    dots: ["#63a4de", "#66d9ef", "#6fd078"],
  },
  {
    key: "lucario-light",
    title: "Lucario Light",
    hours: "Diablo · Porcelain",
    cardBg: "#ffffff",
    cardBorder: "#c6d3e1",
    pillBg: "#eef3f8",
    pillBorder: "#dce5f0",
    textPrimary: "#0f1b29",
    textMuted: "#4f657c",
    dots: ["#1d64a8", "#63a4de", "#15803d"],
  },
];

interface OnboardingPreviewCache {
  heightCm?: number;
  sex?: "male" | "female";
  goalMode?: "cut" | "recomp" | "bulk";
  sholatCity?: string;
}

interface IntegrationsStatus {
  neon: {
    configured: boolean;
    connected: boolean;
  };
  telegram: {
    configured: boolean;
    botUsername: string;
    botUrl: string;
    hqGroupConfigured: boolean;
    topicsConfigured: number;
  };
  ai: {
    geminiConfigured: boolean;
    geminiModel: string;
    groqConfigured: boolean;
    openRouterConfigured: boolean;
  };
  diablo: {
    sharedDbConnected: boolean;
    walletsCount: number;
    bridgeUrlConfigured: boolean;
  };
  webPush: {
    vapidConfigured: boolean;
    publicKey: string;
    subscriptionCount: number;
  };
  strava: {
    configured: boolean;
    webhookPath: string;
    lastWorkout: {
      title: string;
      source: string;
      startedAt: string;
    } | null;
  };
  sholat: {
    city: string;
    apiProvider: string;
  };
  learn: {
    coursesCount: number;
    repoUrl: string;
  };
  cron: {
    secretConfigured: boolean;
    endpoint: string;
  };
  session: {
    authenticated: boolean;
    isDemo: boolean;
    userId: string;
    isOwner: boolean;
  };
}

const GOAL_LABEL: Record<"cut" | "recomp" | "bulk", string> = {
  cut: "Cut",
  recomp: "Recomp",
  bulk: "Bulk",
};

function StatusDot({ tone }: { tone: "sage" | "amber" | "coral" | "muted" }) {
  const color =
    tone === "sage"
      ? "bg-[var(--sage)]"
      : tone === "amber"
        ? "bg-[var(--amber)]"
        : tone === "coral"
          ? "bg-[var(--coral)]"
          : "bg-[var(--text-muted)]";
  return <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${color}`} aria-hidden="true" />;
}

function formatShortWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export default function SettingsPage() {
  const router = useRouter();
  const [selectedTheme, setSelectedTheme] = useState<string>("auto");
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(true);
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [previewMeta, setPreviewMeta] = useState<OnboardingPreviewCache>({});

  const [byokKey, setByokKey] = useState("");
  const [savedByokKey, setSavedByokKey] = useState("");
  const [editingKey, setEditingKey] = useState(true);
  const [showKey, setShowKey] = useState(false);
  const keyInputRef = useRef<HTMLInputElement>(null);

  const [pushStatus, setPushStatus] = useState<"default" | "granted" | "denied" | "unsupported">("default");
  const [subscribingPush, setSubscribingPush] = useState(false);
  const [testingTarget, setTestingTarget] = useState<"push" | "telegram" | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [origin, setOrigin] = useState("");
  const [copiedStrava, setCopiedStrava] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "sage" | "amber" | "coral" } | null>(null);

  async function refreshIntegrationStatus() {
    try {
      const res = await fetch("/api/integrations/status");
      if (!res.ok) return;
      const data = (await res.json()) as IntegrationsStatus;
      setStatus(data);
    } catch {
      // Ignore network hiccup
    }
  }

  useEffect(() => {
    setOrigin(window.location.origin);
    const storedTheme = window.localStorage.getItem("ciel_time_theme") || "auto";
    setSelectedTheme(storedTheme);

    const storedKey = window.localStorage.getItem("ciel_byok_gemini") || "";
    setByokKey(storedKey);
    setSavedByokKey(storedKey);
    setEditingKey(!storedKey);

    try {
      const rawPreview = window.localStorage.getItem("ciel_onboarding_preview");
      if (rawPreview) {
        setPreviewMeta(JSON.parse(rawPreview) as OnboardingPreviewCache);
      }
    } catch {
      // Ignore malformed local preview cache
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      setPushStatus(Notification.permission);
    } else {
      setPushStatus("unsupported");
    }

    let active = true;
    Promise.all([
      fetch("/api/dashboard")
        .then((res) => (res.ok ? (res.json() as Promise<DashboardSnapshot>) : null))
        .catch(() => null),
      fetch("/api/integrations/status")
        .then((res) => (res.ok ? (res.json() as Promise<IntegrationsStatus>) : null))
        .catch(() => null),
    ])
      .then(([dashData, statusData]) => {
        if (!active) return;
        if (dashData) {
          setSnapshot(dashData);
          if (!window.localStorage.getItem("ciel_time_theme") && dashData.user?.timeTheme) {
            setSelectedTheme(dashData.user.timeTheme);
          }
        }
        if (statusData) {
          setStatus(statusData);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingSnapshot(false);
          setLoadingStatus(false);
        }
      });

    function onExternalThemeChange(e: Event) {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setSelectedTheme(detail);
    }
    window.addEventListener("ciel-theme-change", onExternalThemeChange);
    return () => {
      active = false;
      window.removeEventListener("ciel-theme-change", onExternalThemeChange);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function applyTheme(key: string) {
    setSelectedTheme(key);
    await applyAndPersistTheme(key, { syncServer: true, notifyToast: true });
    const resolved = resolveTimeTheme(key);
    setToast({
      text:
        key === "auto"
          ? `Mode Auto WIB aktif (${resolved.label}).`
          : `Tema dikunci ke ${resolved.label}.`,
      tone: "sage",
    });
  }

  function handleToggleAutoWib() {
    if (selectedTheme === "auto") {
      const current = resolveTimeTheme("auto").key;
      void applyTheme(current);
    } else {
      void applyTheme("auto");
    }
  }

  function handleByokSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingKey) {
      setEditingKey(true);
      window.setTimeout(() => keyInputRef.current?.focus(), 0);
      return;
    }
    const trimmed = byokKey.trim();
    window.localStorage.setItem("ciel_byok_gemini", trimmed);
    setByokKey(trimmed);
    setSavedByokKey(trimmed);
    setEditingKey(!trimmed);
    setShowKey(false);
    const byokMsg = trimmed
      ? "BYOK Gemini API Key disimpan di browser lokal."
      : "BYOK Gemini API Key dihapus — kembali memakai quota default.";
    setToast({
      text: byokMsg,
      tone: "sage",
    });
    showCielToast({ message: byokMsg, tone: "sage" });
  }

  async function handleWebPushClick() {
    setSubscribingPush(true);
    try {
      const result = await subscribeBrowserPush();
      if (typeof window !== "undefined" && "Notification" in window) {
        setPushStatus(Notification.permission);
      }
      setToast({
        text: result.message,
        tone: result.ok ? "sage" : "coral",
      });
      showCielToast({
        message: result.message,
        tone: result.ok ? "sage" : "coral",
      });
      if (result.ok) {
        if (typeof result.subscriptionCount === "number") {
          setStatus((prev) =>
            prev
              ? {
                  ...prev,
                  webPush: {
                    ...prev.webPush,
                    subscriptionCount: result.subscriptionCount ?? prev.webPush.subscriptionCount,
                  },
                }
              : prev
          );
        }
        await refreshIntegrationStatus();
      }
    } catch {
      const msg = "Gagal mendaftarkan Web Push browser.";
      setToast({ text: msg, tone: "coral" });
      showCielToast({ message: msg, tone: "coral" });
    } finally {
      setSubscribingPush(false);
    }
  }

  async function handleTestIntegration(target: "push" | "telegram") {
    setTestingTarget(target);
    try {
      const res = await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const json = (await res.json()) as { ok?: boolean; isDemo?: boolean; message?: string };
      const msg =
        json.message ||
        (res.ok ? `Test ${target} selesai.` : `Gagal menjalankan test ${target}.`);
      const tone = json.ok ? (json.isDemo ? "amber" : "sage") : "coral";
      setToast({ text: msg, tone });
      showCielToast({ message: msg, tone });
    } catch {
      const msg = `Koneksi gagal saat test ${target}.`;
      setToast({ text: msg, tone: "coral" });
      showCielToast({ message: msg, tone: "coral" });
    } finally {
      setTestingTarget(null);
    }
  }

  async function handleCopyStravaWebhook() {
    const path = status?.strava.webhookPath || "/api/strava/webhook";
    const fullUrl = `${origin || window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedStrava(true);
      const msg = "URL Strava Webhook disalin ke clipboard.";
      setToast({ text: msg, tone: "sage" });
      showCielToast({ message: msg, tone: "sage" });
      window.setTimeout(() => setCopiedStrava(false), 2000);
    } catch {
      const msg = `Salin manual: ${fullUrl}`;
      setToast({ text: msg, tone: "amber" });
      showCielToast({ message: msg, tone: "amber" });
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      router.push("/login");
      router.refresh();
    } catch {
      setToast({ text: "Gagal keluar dari sesi.", tone: "coral" });
      setLoggingOut(false);
    }
  }

  const activePhase = resolveTimeTheme(selectedTheme).key;
  const username = snapshot?.user?.username || "@nocelestial14";
  const isAuthenticated = Boolean(status?.session.authenticated);
  const isDemo = status ? status.session.isDemo : (snapshot?.isDemo ?? true);
  const weightKg = snapshot?.calories?.weightKg ?? 71.4;
  const waistCm = snapshot?.calories?.waistCm ?? 86;
  const heightCm = previewMeta.heightCm ?? 172;
  const goalMode = previewMeta.goalMode ?? "cut";
  const whoLimit = previewMeta.sex === "female" ? "<80" : "<90";
  const sholatCity =
    (!isDemo ? status?.sholat.city || snapshot?.calories?.sholatCity : previewMeta.sholatCity) ||
    status?.sholat.city ||
    "Jakarta Pusat";
  const targetKcal = snapshot?.calories?.baselineTdee ?? 2050;
  const proteinTargetG = snapshot?.calories?.proteinTargetG ?? 135;
  const adaptiveTdee = snapshot?.calories?.adaptiveTdeeKcal;

  const neonTone: "sage" | "amber" | "coral" | "muted" = loadingStatus
    ? "muted"
    : status?.neon.connected
      ? "sage"
      : status?.neon.configured
        ? "coral"
        : "amber";
  const neonLabel = loadingStatus
    ? "Neon: ..."
    : status?.neon.connected
      ? isAuthenticated
        ? "Neon DB: Live"
        : "Neon DB: Ready"
      : status?.neon.configured
        ? "Neon DB: Offline"
        : "Neon DB: Demo";

  const botUsername = status?.telegram.botUsername || "CielBot";
  const botUrl = status?.telegram.botUrl || `https://t.me/${botUsername}`;
  const topicsConfigured = status?.telegram.topicsConfigured ?? 0;
  const tgConfigured = Boolean(status?.telegram.configured);
  const hqConfigured = Boolean(status?.telegram.hqGroupConfigured);
  const tgTone: "sage" | "amber" | "coral" | "muted" = loadingStatus
    ? "muted"
    : tgConfigured && hqConfigured
      ? "sage"
      : tgConfigured
        ? "amber"
        : "coral";
  const tgBadge = loadingStatus
    ? "Cek..."
    : tgConfigured && hqConfigured
      ? `Connected · ${topicsConfigured}/5`
      : tgConfigured
        ? "Bot Ready"
        : "Belum Set";

  const subCount = status?.webPush.subscriptionCount ?? 0;
  const vapidReady = Boolean(status?.webPush.vapidConfigured);
  const pushLabel = subscribingPush
    ? "Memasang..."
    : pushStatus === "granted"
      ? "Web Push PWA · Aktif"
      : pushStatus === "denied"
        ? "Push Diblokir"
        : pushStatus === "unsupported"
          ? "Browser N/A"
          : "Web Push PWA";

  const pushTone: "sage" | "amber" | "coral" =
    pushStatus === "granted" && vapidReady
      ? "sage"
      : pushStatus === "denied" || (status !== null && !vapidReady)
        ? "coral"
        : "amber";

  const geminiServerReady = Boolean(status?.ai.geminiConfigured);
  const geminiHasAny = geminiServerReady || Boolean(savedByokKey);
  const geminiTone: "sage" | "amber" | "coral" | "muted" = loadingStatus
    ? "muted"
    : geminiHasAny
      ? "sage"
      : "coral";
  const geminiBadge = loadingStatus
    ? "Cek..."
    : geminiServerReady && savedByokKey
      ? "Server + BYOK"
      : geminiServerReady
        ? "Server Key"
        : savedByokKey
          ? "BYOK Lokal"
          : "Belum Diset";

  const groqReady = Boolean(status?.ai.groqConfigured);
  const openRouterReady = Boolean(status?.ai.openRouterConfigured);
  const fallbackAny = groqReady || openRouterReady;

  const stravaPath = status?.strava.webhookPath || "/api/strava/webhook";
  const stravaFullUrl = `${origin}${stravaPath}`;
  const lastWorkout =
    status?.strava.lastWorkout ||
    (snapshot?.latestWorkout
      ? {
          title: snapshot.latestWorkout.title,
          source: snapshot.latestWorkout.source,
          startedAt: snapshot.latestWorkout.startedAt,
        }
      : null);

  const coursesCount = status?.learn.coursesCount ?? snapshot?.learnSummary?.length ?? 0;
  const walletsCount = status?.diablo.walletsCount ?? 0;
  const diabloConnected = Boolean(status?.diablo.sharedDbConnected);

  return (
    <CielShell isDemo={isDemo} initialTheme={selectedTheme}>
      {/* Top Header */}
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            Settings &amp; Integrasi
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Tema Mimikyu 4-waktu &amp; Diablo Lucario, sync Telegram + Web Push, profil TKPI, &amp; BYOK Gemini Key
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast ? (
            <div
              role="status"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                toast.tone === "coral"
                  ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                  : toast.tone === "amber"
                    ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                    : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="cursor-pointer opacity-75 hover:opacity-100"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : null}

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
            <StatusDot tone={neonTone} />
            <span>{neonLabel}</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
            <StatusDot tone={loadingSnapshot ? "muted" : isAuthenticated ? "sage" : "amber"} />
            <span>Owner: {username}</span>
          </div>

          {loadingStatus ? null : isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--elevated)] hover:bg-[var(--active)] border border-[var(--coral-border)] text-xs font-semibold text-[var(--coral)] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{loggingOut ? "Keluar..." : "Logout"}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login Telegram</span>
            </Link>
          )}
        </div>
      </header>

      {/* 2x3 Compact Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Card 1: Tema Mimikyu 4 Fase & Diablo Lucario */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold leading-snug">
                Tema Mimikyu 4 Fase &amp; Diablo Lucario
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Ikuti waktu WIB otomatis (Mimikyu 4-fase) atau kunci ke tema pilihan termasuk Lucario ala Diablo.
              </p>
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-end gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <StatusDot tone={neonTone} />
                <span>
                  {loadingStatus
                    ? "Cek..."
                    : status?.neon.connected && isAuthenticated
                      ? "Neon Sync"
                      : "Lokal"}
                </span>
              </span>
              <button
                type="button"
                onClick={handleToggleAutoWib}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                <StatusDot tone={selectedTheme === "auto" ? "sage" : "amber"} />
                <span>Auto WIB · {selectedTheme === "auto" ? "ON" : "MANUAL"}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              { cards: THEME_CARDS, gridClass: "grid-cols-2 sm:grid-cols-4", minH: "min-h-[108px]" },
              { cards: LUCARIO_THEME_CARDS, gridClass: "grid-cols-2", minH: "min-h-[94px]" },
            ].map((group, idx) => (
              <div key={idx} className={`grid ${group.gridClass} gap-2.5`}>
                {group.cards.map((card) => {
                  const isActive = activePhase === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => applyTheme(card.key)}
                      aria-pressed={isActive}
                      style={{
                        backgroundColor: card.cardBg,
                        borderColor: isActive ? "var(--amber)" : card.cardBorder,
                      }}
                      className={`rounded-2xl border p-2.5 text-left flex flex-col justify-between ${group.minH} cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)] ${
                        isActive ? "ring-1 ring-[var(--amber)]" : "hover:opacity-95"
                      }`}
                    >
                      <div
                        style={{
                          backgroundColor: card.pillBg,
                          borderColor: card.pillBorder,
                        }}
                        className="rounded-xl border px-2 py-1.5 flex items-center gap-1.5"
                      >
                        {card.dots.map((hex) => (
                          <span
                            key={hex}
                            style={{ backgroundColor: hex }}
                            className="w-3.5 h-3.5 rounded-full inline-block"
                          />
                        ))}
                      </div>

                      <div className="mt-2.5">
                        <div
                          style={{ color: card.textPrimary }}
                          className="text-xs font-bold leading-tight"
                        >
                          {card.title}
                        </div>
                        <div
                          style={{ color: card.textMuted }}
                          className="text-[11px] tabular-nums mt-0.5"
                        >
                          {card.hours}
                        </div>
                        {isActive ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[10px] font-bold">
                            <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            Aktif
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Card 2: Profil Antropometri & Target Nutrisi */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Profil Antropometri &amp; Target Nutrisi</h2>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <StatusDot tone={neonTone} />
                <span>
                  {loadingStatus ? "Cek..." : status?.neon.connected ? "Neon DB" : "Demo"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <StatusDot tone="amber" />
                <span>Mifflin + TKPI</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">Tinggi / Berat</div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {heightCm} cm · {weightKg} kg
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">Lingkar Perut</div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {waistCm} cm (WHO {whoLimit})
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">Target Energi</div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {targetKcal.toLocaleString("id-ID")} kcal ({GOAL_LABEL[goalMode]})
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">Protein ISSN</div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {proteinTargetG} g / hari
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>
              Adaptive TDEE aktif
              {adaptiveTdee ? ` (${adaptiveTdee.toLocaleString("id-ID")} kcal)` : ""}: kalibrasi
              otomatis mingguan dari tren berat badan.
            </span>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1 font-semibold text-[var(--amber)] hover:underline shrink-0"
            >
              <span>Ubah di /onboarding</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </section>

        {/* Card 3: Notifikasi & Sync 2 Arah */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
          <h2 className="text-base font-bold">Notifikasi &amp; Sync 2 Arah</h2>

          <div className="space-y-2">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1 flex items-start gap-2.5">
                <Send className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Telegram Ciel HQ (
                    <a
                      href={botUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--amber)] hover:underline"
                    >
                      @{botUsername}
                    </a>
                    )
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {topicsConfigured}/5 Topics aktif · {hqConfigured ? "HQ terhubung" : "HQ Group belum diset"} · Watch bridge
                  </div>
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                  <StatusDot tone={tgTone} />
                  <span>{tgBadge}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleTestIntegration("telegram")}
                  disabled={testingTarget === "telegram"}
                  className="px-2.5 py-1 rounded-full bg-[var(--elevated)] hover:bg-[var(--active)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
                >
                  {testingTarget === "telegram" ? "Mengirim..." : "Test Bot / Jam"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1 flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Web Push PWA (VAPID · Rp 0)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {vapidReady ? "VAPID aktif" : "VAPID belum diset"} · {subCount} perangkat tersimpan
                  </div>
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleWebPushClick}
                  disabled={subscribingPush}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] hover:bg-[var(--active)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
                >
                  <StatusDot tone={pushTone} />
                  <span>{pushLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestIntegration("push")}
                  disabled={testingTarget === "push"}
                  className="px-2.5 py-1 rounded-full bg-[var(--elevated)] hover:bg-[var(--active)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
                >
                  {testingTarget === "push" ? "Mengirim..." : "Test Push"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-start gap-2.5">
                <Moon className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Quiet Hours &amp; Jadwal Tidur
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Senyapkan notif non-urgent · 23:00-04:30{status?.cron.secretConfigured ? " · Cron siap" : ""}
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium tabular-nums">
                <StatusDot tone={status?.cron.secretConfigured ? "sage" : "amber"} />
                <span>23:00-04:30</span>
              </span>
            </div>
          </div>
        </section>

        {/* Card 4: AI Provider & Portfolio Demo Mode */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">AI Provider &amp; Portfolio Demo Mode</h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] shrink-0">
              <StatusDot tone={isDemo ? "amber" : "sage"} />
              <span>Public Demo: {isDemo ? "ON" : "OFF"}</span>
            </span>
          </div>

          <div className="space-y-2">
            <form
              onSubmit={handleByokSubmit}
              className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--amber)] shrink-0" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="byok-gemini-key"
                    className="block text-[11px] text-[var(--text-muted)]"
                  >
                    BYOK Gemini API Key
                  </label>
                  <input
                    id="byok-gemini-key"
                    ref={keyInputRef}
                    type={showKey ? "text" : "password"}
                    value={byokKey}
                    readOnly={!editingKey}
                    onFocus={() => {
                      if (!editingKey) setEditingKey(true);
                    }}
                    onChange={(e) => {
                      setByokKey(e.target.value);
                      if (!editingKey) setEditingKey(true);
                    }}
                    placeholder="AIzaSy... (opsional BYOK Gemini Key)"
                    className="w-full bg-transparent text-xs font-mono font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {byokKey ? (
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? "Sembunyikan API Key" : "Tampilkan API Key"}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--elevated)] cursor-pointer"
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                ) : null}
                <button
                  type="submit"
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)] ${
                    editingKey
                      ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                      : "bg-[var(--elevated)] border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--active)]"
                  }`}
                >
                  {editingKey || !savedByokKey ? "Simpan Key" : "Ubah Key"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--amber)] shrink-0" />
                <span className="text-xs font-semibold truncate">
                  Primary AI: {status?.ai.geminiModel || "gemini-3-flash-preview"}
                </span>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone={geminiTone} />
                <span>{geminiBadge}</span>
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <span className="text-xs font-semibold truncate">
                Fallback: Groq ({groqReady ? "ON" : "OFF"}) / OpenRouter ({openRouterReady ? "ON" : "OFF"})
              </span>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone={loadingStatus ? "muted" : fallbackAny ? "sage" : "amber"} />
                <span>{loadingStatus ? "Cek..." : fallbackAny ? "Auto 429" : "Belum Diset"}</span>
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            Voice practice hanya aktif di modul English Speaking (Next Phase) untuk hemat token.
          </p>
        </section>

        {/* Card 5: Jadwal Sholat & Huawei Watch Fit 5 */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
          <h2 className="text-base font-bold">Jadwal Sholat &amp; Huawei Watch Fit 5</h2>

          <div className="space-y-2">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  Kota Sholat: {sholatCity} ({status?.sholat.apiProvider || "MyQuran / Kemenag"})
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  Auto-fetch Subuh s.d. Isya harian ke #briefing
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone="sage" />
                <span>Sync Harian</span>
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex items-start gap-2.5">
                  <Watch className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      Huawei Watch Fit 5 → Strava Webhook
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {lastWorkout
                        ? `Terakhir: ${lastWorkout.title} (${lastWorkout.source}) · ${formatShortWib(lastWorkout.startedAt)}`
                        : "Sinkron lari, jalan, & HR ke health.workout_logs (belum ada log)"}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                  <StatusDot
                    tone={
                      loadingStatus
                        ? "muted"
                        : status?.strava.configured || Boolean(lastWorkout)
                          ? "sage"
                          : "amber"
                    }
                  />
                  <span>
                    {loadingStatus
                      ? "Cek..."
                      : status?.strava.configured
                        ? "Terhubung"
                        : "Webhook Siap"}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-1">
                <code className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                  {stravaFullUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyStravaWebhook}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--elevated)] hover:bg-[var(--active)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
                >
                  {copiedStrava ? (
                    <Check className="w-3 h-3 text-[var(--sage)]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedStrava ? "Tersalin" : "Salin URL"}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Proteksi Overestimate Kalori Jam
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Target makan TIDAK otomatis ditambah burn kalori
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone="amber" />
                <span>Safe Guard</span>
              </span>
            </div>
          </div>
        </section>

        {/* Card 6: Repositori Belajar, Catatan & Media */}
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-2.5">
          <h2 className="text-base font-bold">Repositori Belajar, Catatan &amp; Media</h2>

          <div className="space-y-2">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Konten Belajar: github.com/AlfinhiHD/ciel-learn
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Fetch Markdown &amp; Quiz via cache (0 MB di Neon DB)
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium tabular-nums">
                <StatusDot tone={loadingStatus && loadingSnapshot ? "muted" : coursesCount > 0 ? "sage" : "amber"} />
                <span>{coursesCount} kursus</span>
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-start gap-2.5">
                <Wallet className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Diablo Shared DB (Finance Sync)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {status?.diablo.sharedDbConnected
                      ? "Native Ciel Finance (Shared Neon public.*)"
                      : "Menunggu koneksi Neon public.user_profiles"}
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium tabular-nums">
                <StatusDot
                  tone={
                    loadingStatus
                      ? "muted"
                      : diabloConnected
                        ? "sage"
                        : status?.neon.configured
                          ? "coral"
                          : "amber"
                  }
                />
                <span>
                  {loadingStatus
                    ? "Cek..."
                    : diabloConnected
                      ? `${walletsCount} dompet`
                      : "Offline"}
                </span>
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex items-start gap-2.5">
                <Database className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    Saku Catatan Materi (Built-in Markdown)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Simpan per bab di Neon DB + Export .md · Mode Kanan/Bawah
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone={neonTone} />
                <span>
                  {loadingStatus
                    ? "Cek..."
                    : status?.neon.connected
                      ? isAuthenticated
                        ? "Neon Aktif"
                        : "Demo"
                      : "Lokal"}
                </span>
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  Storage Media Chat: Telegram file_id Proxy (0 MB DB)
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  Foto makanan &amp; struk lewat Telegram Bot API
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-[11px] font-medium">
                <StatusDot tone={loadingStatus ? "muted" : tgConfigured ? "sage" : "amber"} />
                <span>{tgConfigured ? "TG Proxy · Rp 0" : "Standby"}</span>
              </span>
            </div>
          </div>
        </section>
      </div>
    </CielShell>
  );
}
