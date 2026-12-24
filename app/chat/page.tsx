"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { showCielToast } from "@/components/CielToast";
import { EmptyState } from "@/components/EmptyState";
import { ChatMarkdownText } from "@/components/MarkdownLesson";
import { ScrollTabs } from "@/components/ScrollTabs";
import { matchTkpiPreset } from "@/lib/nutrition";
import { applyAndPersistStageMood, readStoredStageMood, type StageMoodKey } from "@/lib/theme-client";
import { getWibParts, resolveTimeTheme } from "@/lib/time-theme";
import type {
  ChatMessageRecord,
  ChatTopic,
  DashboardSnapshot,
} from "@/lib/types";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const TOPICS: Array<{ id: ChatTopic | "all"; label: string; desc: string }> = [
  { id: "all", label: "Semua", desc: "Gabungan 5 topic" },
  { id: "briefing", label: "#briefing", desc: "Sholat, habit & agenda" },
  { id: "health", label: "#health", desc: "Kalori TKPI & rokok" },
  { id: "finance", label: "#finance", desc: "Diablo kas & tagihan" },
  { id: "learn", label: "#learn", desc: "ciel-learn & Catatan .md" },
  { id: "general", label: "#general", desc: "Obrolan & cross-log" },
];

interface MealMetadata {
  title?: string;
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  financeDelta?: number;
  tkpiGrounded?: boolean;
  autoLogged?: boolean;
}

interface IntegrationsStatus {
  telegram?: {
    configured?: boolean;
    botUsername?: string;
    botUrl?: string;
    hqGroupConfigured?: boolean;
    topicsConfigured?: number;
  };
  webPush?: {
    vapidConfigured?: boolean;
    publicKey?: string | null;
    subscriptionCount?: number;
  };
}

function deriveMealTitle(mealMeta: MealMetadata, msgBody: string): string {
  if (mealMeta.title && mealMeta.title.trim()) return mealMeta.title.trim();
  const preset = matchTkpiPreset(msgBody);
  if (preset) return preset.title;
  const lines = msgBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines[0]?.toLowerCase().startsWith("scan foto tkpi") && lines[1]) {
    return lines[1].replace(/\s*\(~\d+g\)\s*$/i, "").trim().slice(0, 80);
  }
  const colonIdx = lines[0]?.indexOf(":") ?? -1;
  if (colonIdx > 1 && colonIdx < 60 && /\bkcal\b/i.test(lines[0])) {
    return lines[0].slice(0, colonIdx).trim();
  }
  return (lines[0] || msgBody).slice(0, 80).trim() || "Menu Favorit Ciel";
}

function mergePolledMessages(
  prev: ChatMessageRecord[],
  incoming: ChatMessageRecord[]
): ChatMessageRecord[] {
  const incomingIds = new Set(incoming.map((m) => m.id));
  const prevById = new Map(prev.map((m) => [m.id, m]));
  const localOnly = prev.filter(
    (m) =>
      !incomingIds.has(m.id) &&
      (m.id.startsWith("recap_") ||
        m.id.startsWith("u_") ||
        m.id.startsWith("u_opt_") ||
        m.id.startsWith("c_"))
  );

  const nextServer = incoming.map((msg) => {
    const existing = prevById.get(msg.id);
    if (existing && existing.body === msg.body) {
      return existing;
    }
    return msg;
  });

  const combined =
    localOnly.length === 0
      ? nextServer
      : [...nextServer, ...localOnly].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );

  if (
    combined.length === prev.length &&
    combined.every((m, idx) => m === prev[idx])
  ) {
    return prev;
  }
  return combined;
}

function mergeAllMessagesWithTopic(
  prev: ChatMessageRecord[],
  incoming: ChatMessageRecord[]
): ChatMessageRecord[] {
  if (incoming.length === 0) return prev;
  const prevIds = new Set(prev.map((m) => m.id));
  const added = incoming.filter((m) => !prevIds.has(m.id));
  if (added.length === 0) return prev;
  return [...prev, ...added].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

function asFiniteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function extractMealMeta(
  msg: ChatMessageRecord,
  prevMsg?: ChatMessageRecord
): MealMetadata | null {
  if (msg.sender !== "ciel") return null;

  const meta = msg.metadata || {};
  let calories = asFiniteNumber(meta.calories);
  let proteinG = asFiniteNumber(meta.proteinG);
  let carbsG = asFiniteNumber(meta.carbsG);
  let fatG = asFiniteNumber(meta.fatG);
  let fiberG = asFiniteNumber(meta.fiberG);
  let financeDelta = asFiniteNumber(meta.financeDelta);
  let title = typeof meta.title === "string" ? meta.title : undefined;
  let tkpiGrounded = Boolean(meta.tkpiGrounded);

  // Hydrate paired demo/TKPI replies whose metadata sits on the preceding user message
  if (
    msg.topic !== "finance" &&
    calories === undefined &&
    proteinG === undefined &&
    prevMsg?.sender === "user" &&
    prevMsg.metadata
  ) {
    const prevCal = asFiniteNumber(prevMsg.metadata.calories);
    const prevFin = asFiniteNumber(prevMsg.metadata.financeDelta);
    if (prevCal !== undefined) {
      const preset = matchTkpiPreset(msg.body) || matchTkpiPreset(prevMsg.body);
      if (preset) {
        title = title || preset.title;
        calories = prevCal ?? preset.calories;
        proteinG = preset.proteinG;
        carbsG = preset.carbsG;
        fatG = preset.fatG;
        fiberG = preset.fiberG;
        tkpiGrounded = true;
      } else {
        calories = prevCal;
      }
    }
    if (financeDelta === undefined && prevFin !== undefined) {
      financeDelta = prevFin;
    }
  }

  if (
    calories === undefined &&
    proteinG === undefined &&
    financeDelta === undefined
  ) {
    return null;
  }

  return {
    title,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    financeDelta,
    tkpiGrounded: tkpiGrounded || calories !== undefined || proteinG !== undefined,
    autoLogged: Boolean(meta.autoLogged || meta.foodId),
  };
}

function formatWibTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "--:--";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return "--:--";
  }
}

function formatKasBadge(delta: number): string {
  const abs = Math.abs(delta);
  const sign = delta < 0 ? "-" : "+";
  if (abs >= 1000 && abs % 1000 === 0) {
    return `${sign}${Math.round(abs / 1000)}rb`;
  }
  return `${sign}Rp ${abs.toLocaleString("id-ID")}`;
}

export default function ChatPage() {
  const [topic, setTopic] = useState<ChatTopic | "all">("all");
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [allMessages, setAllMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [isDemo, setIsDemo] = useState(true);
  const [integrations, setIntegrations] = useState<IntegrationsStatus | null>(null);
  const [mood, setMood] = useState<"caring" | "tsundere">("caring");
  const [themePref, setThemePref] = useState<string>("auto");

  const [input, setInput] = useState("");
  const [imageB64, setImageB64] = useState("");
  const [imageMime, setImageMime] = useState("image/jpeg");
  const [sending, setSending] = useState(false);
  const [sendingKind, setSendingKind] = useState<"text" | "image">("text");
  const [summarizing, setSummarizing] = useState(false);
  const [warning, setWarning] = useState("");
  const [notice, setNotice] = useState("");
  const [busyMealAction, setBusyMealAction] = useState<string>("");
  const [savedActions, setSavedActions] = useState<Record<string, string>>({});

  const messageListRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fetchSeqRef = useRef(0);
  const pendingInstantScrollRef = useRef(true);
  const prevTopicRef = useRef<ChatTopic | "all">(topic);
  const prevIsDemoRef = useRef(false);
  const instantLoadWindowUntilRef = useRef(0);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    showCielToast(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 3400);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Sync 4-Time Mimikyu portrait & Mood with CielShell / Settings
  useEffect(() => {
    const saved = window.localStorage.getItem("ciel_time_theme");
    if (saved) setThemePref(saved);
    setMood(readStoredStageMood("caring"));

    function onThemeChange(e: Event) {
      const next = (e as CustomEvent<string>).detail;
      if (next) setThemePref(next);
    }
    function onMoodChange(e: Event) {
      const next = (e as CustomEvent<StageMoodKey>).detail;
      if (next) setMood(next);
    }
    function onStorage(e: StorageEvent) {
      if (e.key === "ciel_time_theme" && e.newValue) {
        setThemePref(e.newValue);
      }
      if (e.key === "ciel_stage_mood" && e.newValue) {
        setMood(e.newValue === "tsundere" ? "tsundere" : "caring");
      }
    }
    window.addEventListener("ciel-theme-change", onThemeChange);
    window.addEventListener("ciel-mood-change", onMoodChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("ciel-theme-change", onThemeChange);
      window.removeEventListener("ciel-mood-change", onMoodChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Escape dismisses attachment preview & active alert banners
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (imageB64) {
          setImageB64("");
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
        setNotice("");
        setWarning("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [imageB64]);

  // Fetch live dashboard context for Right Column
  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then((r) => {
        if (!r.ok) throw new Error("Gagal memuat konteks dashboard");
        return r.json();
      })
      .then((d: DashboardSnapshot) => {
        if (!active) return;
        setSnapshot(d);
        setIsDemo(Boolean(d.isDemo));
        setMood(d.isDemo ? readStoredStageMood(d.user.stageMood) : d.user.stageMood);
        const saved = window.localStorage.getItem("ciel_time_theme");
        if (!saved && d.user.timeTheme) {
          setThemePref(d.user.timeTheme);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Fetch Telegram & Web Push integration status on mount
  useEffect(() => {
    let active = true;
    fetch("/api/integrations/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: IntegrationsStatus | null) => {
        if (!active || !data) return;
        setIntegrations(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchChat = useCallback(async (selectedTopic: ChatTopic | "all") => {
    const reqSeq = ++fetchSeqRef.current;
    pendingInstantScrollRef.current = true;
    setLoadingMessages(true);
    setLoadError("");
    try {
      const [topicRes, allRes] = await Promise.all([
        fetch(`/api/chat?topic=${selectedTopic}`),
        selectedTopic === "all" ? Promise.resolve(null) : fetch("/api/chat?topic=all"),
      ]);
      if (reqSeq !== fetchSeqRef.current) return;
      if (!topicRes.ok) {
        throw new Error("Gagal memuat riwayat chat.");
      }
      const topicJson = (await topicRes.json()) as {
        messages?: ChatMessageRecord[];
      };
      if (reqSeq !== fetchSeqRef.current) return;
      const nextMessages = topicJson.messages || [];
      setMessages(nextMessages);

      if (selectedTopic === "all") {
        setAllMessages(nextMessages);
      } else if (allRes?.ok) {
        const allJson = (await allRes.json()) as {
          messages?: ChatMessageRecord[];
        };
        if (reqSeq === fetchSeqRef.current && allJson.messages) {
          setAllMessages(allJson.messages);
        }
      }
    } catch {
      if (reqSeq === fetchSeqRef.current) {
        setLoadError("Riwayat chat gagal dimuat. Coba muat ulang.");
      }
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        setLoadingMessages(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchChat(topic);
  }, [topic, fetchChat]);

  // Live 2-way Telegram Ciel HQ polling when authenticated (!isDemo) & tab visible
  useEffect(() => {
    if (isDemo) return;
    let active = true;
    let timer: number | null = null;

    async function pollMessages() {
      if (!active || document.visibilityState !== "visible") return;
      const seqAtStart = fetchSeqRef.current;
      try {
        const res = await fetch(`/api/chat?topic=${topic}`);
        if (!res.ok || !active || seqAtStart !== fetchSeqRef.current) return;
        const json = (await res.json()) as {
          messages?: ChatMessageRecord[];
        };
        if (
          !active ||
          seqAtStart !== fetchSeqRef.current ||
          !Array.isArray(json.messages)
        ) {
          return;
        }
        const incoming = json.messages;
        setMessages((prev) => mergePolledMessages(prev, incoming));
        setAllMessages((prev) =>
          topic === "all"
            ? mergePolledMessages(prev, incoming)
            : mergeAllMessagesWithTopic(prev, incoming)
        );
      } catch {
        // Silent background poll; preserve existing stream and typing
      }
    }

    function startPolling() {
      if (timer !== null) return;
      timer = window.setInterval(() => {
        void pollMessages();
      }, 5000);
    }

    function stopPolling() {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void pollMessages();
        startPolling();
      } else {
        stopPolling();
      }
    }

    if (document.visibilityState === "visible") {
      startPolling();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      stopPolling();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isDemo, topic]);

  const isDemoMode = Boolean(snapshot?.isDemo);

  // Jump straight to bottom after loading chat; animate only subsequent updates
  useIsomorphicLayoutEffect(() => {
    if (prevTopicRef.current !== topic) {
      prevTopicRef.current = topic;
      pendingInstantScrollRef.current = true;
      return;
    }
    if (loadingMessages) return;
    const list = messageListRef.current;
    if (!list) return;

    if (pendingInstantScrollRef.current) {
      pendingInstantScrollRef.current = false;
      prevIsDemoRef.current = isDemoMode;
      instantLoadWindowUntilRef.current = Date.now() + 2000;
      list.scrollTop = list.scrollHeight;
      return;
    }

    if (prevIsDemoRef.current !== isDemoMode) {
      prevIsDemoRef.current = isDemoMode;
      if (list.scrollHeight - list.scrollTop - list.clientHeight < 96) {
        list.scrollTop = list.scrollHeight;
      }
      return;
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof list.scrollTo !== "function") {
      list.scrollTop = list.scrollHeight;
    } else {
      list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    }
  }, [loadingMessages, messages.length, topic, sending, isDemoMode]);

  const snapLoadedImageToBottom = useCallback(() => {
    if (Date.now() > instantLoadWindowUntilRef.current) return;
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, []);

  // Auto-resize chat textarea up to ~5-6 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const topicCounts = useMemo(() => {
    const counts: Record<ChatTopic | "all", number> = {
      all: allMessages.length,
      briefing: 0,
      health: 0,
      finance: 0,
      learn: 0,
      general: 0,
    };
    for (const m of allMessages) {
      if (m.topic in counts) {
        counts[m.topic] += 1;
      }
    }
    return counts;
  }, [allMessages]);

  const phase = resolveTimeTheme(
    themePref || snapshot?.user.timeTheme || "auto"
  );

  const nextPrayerLabel = useMemo(() => {
    const prayers = snapshot?.habits.prayers;
    if (!prayers || prayers.length === 0) return "Memuat jadwal...";
    const next = prayers.find((p) => !p.checkedIn);
    if (!next) return "Semua 5 waktu selesai";
    const name = next.name.charAt(0).toUpperCase() + next.name.slice(1);
    return `${name} ${next.hhmm}`;
  }, [snapshot]);

  function appendMessages(items: ChatMessageRecord[]) {
    if (items.length === 0) return;
    setAllMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = items.filter((m) => !seen.has(m.id));
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const relevant = items.filter(
        (m) => !seen.has(m.id) && (topic === "all" || m.topic === topic)
      );
      return relevant.length > 0 ? [...prev, ...relevant] : prev;
    });
  }

  async function handleMoodSwitch(nextMood: "caring" | "tsundere") {
    setMood(nextMood);
    setSnapshot((prev) =>
      prev ? { ...prev, user: { ...prev.user, stageMood: nextMood } } : prev
    );
    await applyAndPersistStageMood(nextMood, { syncServer: true, notifyToast: false });
    flashNotice(
      `Mode Ciel diubah ke ${nextMood === "caring" ? "Caring" : "Tsundere"}.`
    );
  }

  async function runZeroTokenSummary() {
    if (summarizing) return;
    setSummarizing(true);
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Gagal mengambil snapshot");
      const snap = (await res.json()) as DashboardSnapshot;
      setSnapshot(snap);
      setIsDemo(Boolean(snap.isDemo));
      const msg: ChatMessageRecord = {
        id: `recap_${Date.now()}`,
        topic: "briefing",
        sender: "ciel",
        source: "web",
        body: `Rekap Cepat (0 Token):\n• Kalori: ${snap.calories.caloriesIn.toLocaleString("id-ID")} / Base ${snap.calories.baselineTdee.toLocaleString("id-ID")} kcal (Net ${snap.calories.netDelta})\n• Rokok: ${snap.habits.smokingToday}/${snap.habits.smokingQuota} btg\n• Jatah Kas Diablo: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}\n• Fokus Pomodoro: ${snap.focus?.sessionsToday ?? 0} sesi (${snap.focus?.minutesToday ?? 0} mnt)`,
        createdAt: new Date().toISOString(),
      };
      setAllMessages((prev) => [...prev, msg]);
      setMessages((prev) => [...prev, msg]);
      flashNotice("Rekap akhir hari (0 token) ditambahkan ke stream.");
    } catch {
      setWarning("Gagal mengambil rekap snapshot dari server.");
    } finally {
      setSummarizing(false);
    }
  }

  async function handleMealAction(
    messageId: string,
    mealMeta: MealMetadata,
    msgBody: string,
    kind: "full" | "half" | "favorite"
  ) {
    const key = `${messageId}:${kind}`;
    setBusyMealAction(key);
    const byok = window.localStorage.getItem("ciel_byok_gemini") || undefined;
    const mealText = mealMeta.title || deriveMealTitle(mealMeta, msgBody) || msgBody;

    try {
      if (kind === "favorite") {
        let favTitle = deriveMealTitle(mealMeta, msgBody);
        let favCalories = Math.round(mealMeta.calories ?? 0);
        let favProtein = mealMeta.proteinG ?? 0;
        let favCarbs = mealMeta.carbsG ?? 0;
        let favFat = mealMeta.fatG ?? 0;
        let favFiber = mealMeta.fiberG ?? 0;

        if (favCalories <= 0) {
          const estRes = await fetch("/api/scan-meal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: mealText,
              multiplier: 1,
              saveToLog: false,
              byokGeminiKey: byok,
            }),
          });
          if (estRes.ok) {
            const estJson = (await estRes.json()) as {
              estimate?: {
                title: string;
                calories: number;
                proteinG: number;
                carbsG: number;
                fatG: number;
                fiberG: number;
              };
            };
            if (estJson.estimate) {
              favTitle = estJson.estimate.title || favTitle;
              favCalories = Math.round(estJson.estimate.calories);
              favProtein = estJson.estimate.proteinG;
              favCarbs = estJson.estimate.carbsG;
              favFat = estJson.estimate.fatG;
              favFiber = estJson.estimate.fiberG;
            }
          }
        }

        const favRes = await fetch("/api/saved-meals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: favTitle,
            calories: favCalories,
            proteinG: favProtein,
            carbsG: favCarbs,
            fatG: favFat,
            fiberG: favFiber,
          }),
        });
        const favJson = (await favRes.json().catch(() => ({}))) as {
          error?: string;
          savedMeal?: { title?: string };
        };
        if (!favRes.ok) {
          throw new Error(favJson.error || "Gagal menyimpan menu favorit.");
        }
        setSavedActions((prev) => ({ ...prev, [key]: "done" }));
        flashNotice(
          `Disimpan ke Favorit (0 token): ${favJson.savedMeal?.title || favTitle}`
        );
        return;
      }

      const res = await fetch("/api/scan-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: mealText,
          multiplier: kind === "half" ? 0.5 : 1,
          saveToLog: true,
          byokGeminiKey: byok,
        }),
      });
      if (!res.ok) {
        throw new Error("Request gagal");
      }
      const json = (await res.json()) as {
        estimate?: {
          title: string;
          calories: number;
          proteinG: number;
          carbsG: number;
          fatG: number;
          fiberG: number;
        };
        softQuotaWarning?: string;
      };
      const est = json.estimate;
      if (est) {
        setSavedActions((prev) => ({ ...prev, [key]: "done" }));
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                calories: {
                  ...prev.calories,
                  caloriesIn: prev.calories.caloriesIn + est.calories,
                  proteinG: Math.round(prev.calories.proteinG + est.proteinG),
                  netDelta: prev.calories.netDelta + est.calories,
                },
              }
            : prev
        );
        if (kind === "half") {
          setMessages((prev) =>
            prev.map((item) =>
              item.id === messageId
                ? {
                    ...item,
                    metadata: {
                      ...(item.metadata || {}),
                      title: est.title,
                      calories: est.calories,
                      proteinG: est.proteinG,
                      carbsG: est.carbsG,
                      fatG: est.fatG,
                      fiberG: est.fiberG,
                      financeDelta: mealMeta.financeDelta,
                      tkpiGrounded: true,
                    },
                  }
                : item
            )
          );
        }
        flashNotice(
          `Dicatat ${kind === "half" ? "1/2 porsi" : "1x"}: ${est.title} (+${est.calories} kcal · P ${est.proteinG}g)`
        );
      }
      if (json.softQuotaWarning) setWarning(json.softQuotaWarning);
    } catch (err) {
      setWarning(
        err instanceof Error
          ? err.message
          : kind === "favorite"
            ? "Gagal menyimpan menu favorit via /api/saved-meals."
            : "Gagal memproses aksi porsi via /api/scan-meal."
      );
    } finally {
      setBusyMealAction("");
    }
  }

  function replaceOptimisticMessage(
    optimisticId: string,
    realUserMsg: ChatMessageRecord | undefined,
    cielMsg: ChatMessageRecord | undefined
  ) {
    const applyList = (prev: ChatMessageRecord[], filterTopic: boolean) => {
      const next: ChatMessageRecord[] = [];
      let replaced = false;
      for (const m of prev) {
        if (m.id === optimisticId) {
          replaced = true;
          if (realUserMsg) {
            next.push(realUserMsg);
          } else {
            next.push({
              ...m,
              metadata: { ...(m.metadata || {}), optimistic: false },
            });
          }
          continue;
        }
        next.push(m);
      }
      if (!replaced && realUserMsg && (!filterTopic || topic === "all" || realUserMsg.topic === topic)) {
        next.push(realUserMsg);
      }
      if (
        cielMsg &&
        !next.some((m) => m.id === cielMsg.id) &&
        (!filterTopic || topic === "all" || cielMsg.topic === topic)
      ) {
        next.push(cielMsg);
      }
      return next;
    };

    setAllMessages((prev) => applyList(prev, false));
    setMessages((prev) => applyList(prev, true));
  }

  function markOptimisticFailed(optimisticId: string, retryText: string) {
    const patch = (prev: ChatMessageRecord[]) =>
      prev.map((m) =>
        m.id === optimisticId
          ? {
              ...m,
              metadata: {
                ...(m.metadata || {}),
                optimistic: false,
                failed: true,
                retryText,
              },
            }
          : m
      );
    setAllMessages(patch);
    setMessages(patch);
  }

  function removeMessageById(id: string) {
    setAllMessages((prev) => prev.filter((m) => m.id !== id));
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  async function submitMessage() {
    if ((!input.trim() && !imageB64) || sending) return;

    const trimmed = input.trim();
    const previewUrl = imageB64;
    const mime = imageMime;
    const targetTopic: ChatTopic =
      topic === "all" ? (previewUrl ? "health" : "general") : topic;
    const byok = window.localStorage.getItem("ciel_byok_gemini") || undefined;
    const optimisticId = `u_opt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimisticUserMsg: ChatMessageRecord = {
      id: optimisticId,
      topic: targetTopic,
      sender: "user",
      source: "web",
      body: trimmed || "[Foto makanan / struk]",
      metadata: {
        optimistic: true,
        ...(previewUrl ? { localPreviewUrl: previewUrl } : {}),
      },
      createdAt: new Date().toISOString(),
    };

    // Immediately clear composer and show optimistic bubble + loading indicator
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setImageB64("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setWarning("");
    setSendingKind(previewUrl ? "image" : "text");
    setSending(true);
    appendMessages([optimisticUserMsg]);

    try {
      if (previewUrl) {
        const scanRes = await fetch("/api/scan-meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: trimmed,
            imageBase64: previewUrl,
            imageMimeType: mime,
            saveToLog: true,
            byokGeminiKey: byok,
          }),
        });
        if (!scanRes.ok) {
          throw new Error("Scan foto gagal.");
        }
        const scanJson = (await scanRes.json()) as {
          telegramFileId?: string;
          softQuotaWarning?: string;
          estimate?: {
            title: string;
            grams: number;
            calories: number;
            proteinG: number;
            carbsG: number;
            fatG: number;
            fiberG: number;
            hiddenCalorieQuestion?: string;
          };
        };

        const est = scanJson.estimate;
        const userMsg: ChatMessageRecord = {
          id: `u_${Date.now()}`,
          topic: targetTopic,
          sender: "user",
          source: "web",
          body: trimmed || "[Foto makanan / struk]",
          telegramFileId: scanJson.telegramFileId,
          metadata: { localPreviewUrl: previewUrl },
          createdAt: new Date().toISOString(),
        };
        const cielMsg: ChatMessageRecord = {
          id: `c_${Date.now() + 1}`,
          topic: targetTopic,
          sender: "ciel",
          source: "web",
          body: est
            ? `${est.title}: ${est.calories} kcal (Protein ${est.proteinG}g · TKPI).${
                est.hiddenCalorieQuestion
                  ? ` ${est.hiddenCalorieQuestion}`
                  : ""
              }`
            : "Foto sudah kuanalisis ya!",
          metadata: est
            ? {
                title: est.title,
                calories: est.calories,
                proteinG: est.proteinG,
                carbsG: est.carbsG,
                fatG: est.fatG,
                fiberG: est.fiberG,
                tkpiGrounded: true,
              }
            : undefined,
          createdAt: new Date().toISOString(),
        };
        replaceOptimisticMessage(optimisticId, userMsg, cielMsg);
        if (est) {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  calories: {
                    ...prev.calories,
                    caloriesIn: prev.calories.caloriesIn + est.calories,
                    proteinG: Math.round(prev.calories.proteinG + est.proteinG),
                    netDelta: prev.calories.netDelta + est.calories,
                  },
                }
              : prev
          );
        }
        if (scanJson.softQuotaWarning) setWarning(scanJson.softQuotaWarning);
      } else {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: targetTopic,
            text: trimmed,
            byokGeminiKey: byok,
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          userMessage?: ChatMessageRecord;
          cielMessage?: ChatMessageRecord;
          softQuotaWarning?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || "Gagal mengirim pesan.");
        }

        replaceOptimisticMessage(optimisticId, json.userMessage, json.cielMessage);
        const metaCal = asFiniteNumber(json.cielMessage?.metadata?.calories);
        const metaProt = asFiniteNumber(json.cielMessage?.metadata?.proteinG) ?? 0;
        const metaHealthDate =
          typeof json.cielMessage?.metadata?.healthDate === "string"
            ? json.cielMessage.metadata.healthDate
            : undefined;
        const isTodayHealth = !metaHealthDate || metaHealthDate === getWibParts().isoDate;
        if (metaCal && json.cielMessage?.metadata?.autoLogged && isTodayHealth) {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  calories: {
                    ...prev.calories,
                    caloriesIn: prev.calories.caloriesIn + metaCal,
                    proteinG: Math.round(prev.calories.proteinG + metaProt),
                    netDelta: prev.calories.netDelta + metaCal,
                  },
                }
              : prev
          );
        }
        const metaFinDelta = asFiniteNumber(json.cielMessage?.metadata?.financeDelta);
        const metaDebtsLogged = Array.isArray(json.cielMessage?.metadata?.debtsLogged)
          ? json.cielMessage.metadata.debtsLogged
          : [];
        if (
          json.cielMessage?.metadata?.healthLogged ||
          (metaFinDelta !== undefined && metaFinDelta !== 0) ||
          metaDebtsLogged.length > 0
        ) {
          fetch("/api/dashboard")
            .then((r) => (r.ok ? r.json() : null))
            .then((d: DashboardSnapshot | null) => {
              if (d) setSnapshot(d);
            })
            .catch(() => {});
        }
        if (json.softQuotaWarning) setWarning(json.softQuotaWarning);
      }
    } catch (err) {
      markOptimisticFailed(optimisticId, trimmed);
      setWarning(
        err instanceof Error ? err.message : "Pesan gagal dikirim. Coba lagi."
      );
    } finally {
      setSending(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    void submitMessage();
  }

  const activeTopicTitle = topic === "all" ? "Semua" : `#${topic}`;
  const telegramConfigured = integrations
    ? Boolean(integrations.telegram?.configured)
    : true;
  const telegramBotUrl = integrations?.telegram?.botUrl || "https://t.me/";
  const telegramBotHandle = integrations?.telegram?.botUsername
    ? `@${integrations.telegram.botUsername}`
    : "@CielBot";
  const pushSubCount = integrations?.webPush?.subscriptionCount ?? 0;
  const pushVapidReady = Boolean(integrations?.webPush?.vapidConfigured);
  const pushActive = pushSubCount > 0 || pushVapidReady;
  const desktopHeightClass = snapshot?.isDemo
    ? "lg:h-[calc(100vh-5.5rem)]"
    : "lg:h-[calc(100vh-3.25rem)]";
  const mobileStreamHeightClass = snapshot?.isDemo
    ? "h-[calc(100dvh-14.5rem)]"
    : "h-[calc(100dvh-11.25rem)]";

  return (
    <CielShell isDemo={snapshot?.isDemo}>
      <div className={`flex flex-col ${desktopHeightClass}`}>
        {/* Mobile Top Bar & Topic Chips (< 1024px, 31_Mobile_Chat_Room parity) */}
        <header className="lg:hidden mb-2 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/ciel-avatar.png"
                alt="Ciel"
                className="w-9 h-9 rounded-full border border-[var(--amber-border)] object-cover shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-[var(--text-primary)] leading-tight truncate">
                  {activeTopicTitle} · Ciel
                </h1>
                <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
                  {snapshot?.user.displayName || "Alfin"} · Ciel HQ
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] shrink-0">
              TG Mirror
            </span>
          </div>

          <ScrollTabs
            role="navigation"
            ariaLabel="Filter Topic Mobile"
            fadeColor="var(--canvas)"
            className="gap-1.5"
          >
            {TOPICS.map((t) => {
              const active = topic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopic(t.id)}
                  aria-pressed={active}
                  className={`px-3.5 py-1.5 rounded-full text-xs border whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    active
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                      : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-default)] font-medium"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </ScrollTabs>
        </header>

        {/* Quota Warning / Local Notice Toast */}
        {warning ? (
          <div
            role="alert"
            className="mb-2 px-3 py-2 rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-xs text-[var(--amber)] flex items-center justify-between gap-2 shrink-0"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{warning}</span>
            </span>
            <button
              type="button"
              onClick={() => setWarning("")}
              aria-label="Tutup peringatan"
              className="p-0.5 rounded-full hover:bg-[var(--amber)]/15 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 px-3 py-2 rounded-2xl bg-[var(--sage-tint)] border border-[var(--sage-border)] text-xs text-[var(--sage)] flex items-center justify-between gap-2 shrink-0"
          >
            <span className="flex items-center gap-1.5 min-w-0 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{notice}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Tutup notifikasi"
              className="p-0.5 rounded-full hover:bg-[var(--sage)]/15 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : null}

        {/* 3-Column Desktop Room (11_Chat_Room_Desktop) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Left Column: Ciel HQ Topics + Next Development */}
          <aside className="lg:col-span-3 hidden lg:flex flex-col justify-between gap-3 h-full min-h-0">
            <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2 flex-1 min-h-0 overflow-y-auto">
              <h2 className="text-base font-bold text-[var(--text-primary)] px-0.5">
                Ciel HQ Topics
              </h2>

              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span
                  title={
                    integrations
                      ? telegramConfigured
                        ? `Bot Telegram aktif (${telegramBotHandle})`
                        : "Token bot Telegram belum dikonfigurasi"
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      telegramConfigured ? "bg-[var(--sage)]" : "bg-[var(--coral)]"
                    }`}
                  />
                  {telegramConfigured ? "Telegram OK" : "Telegram Off"}
                </span>
                <span
                  title={
                    integrations
                      ? pushSubCount > 0
                        ? `Web Push aktif (${pushSubCount} perangkat)`
                        : pushActive
                          ? "VAPID siap — aktifkan langganan di Settings"
                          : "Web Push belum dikonfigurasi"
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      !integrations
                        ? "bg-[var(--amber)]"
                        : pushSubCount > 0
                          ? "bg-[var(--sage)]"
                          : pushActive
                            ? "bg-[var(--amber)]"
                            : "bg-[var(--coral)]"
                    }`}
                  />
                  {!integrations
                    ? "Web Push"
                    : pushSubCount > 0
                      ? "Web Push ON"
                      : pushActive
                        ? "Web Push"
                        : "Web Push Off"}
                </span>
              </div>

              <div className="space-y-1.5">
                {TOPICS.map((t) => {
                  const active = topic === t.id;
                  const count = topicCounts[t.id];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTopic(t.id)}
                      aria-pressed={active}
                      className={`w-full text-left rounded-2xl p-2.5 cursor-pointer transition-colors border focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                        active
                          ? "bg-[var(--amber-tint)] border-[var(--amber-border)]"
                          : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            active
                              ? "text-[var(--amber)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {t.label}
                        </span>
                        {active ? (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[10px] font-bold">
                            Active
                          </span>
                        ) : count > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--elevated)] text-[var(--text-muted)] text-[10px] font-mono tabular-nums">
                            {count}
                          </span>
                        ) : null}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          active
                            ? "text-[var(--text-secondary)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {t.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Next Development
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--amber)]">
                  Fase 4
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                Wearable sync (Huawei Watch Fit 5) &amp; English Voice Drill masuk ke pengembangan berikutnya.
              </p>
            </div>
          </aside>

          {/* Center Column: Chat Stream */}
          <section
            aria-label="Stream Chat Ciel"
            className={`lg:col-span-6 flex flex-col ${mobileStreamHeightClass} md:h-[calc(100vh-9rem)] lg:h-full min-h-0 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden`}
          >
            {/* Desktop Stream Header */}
            <div className="hidden lg:flex px-4 py-2.5 border-b border-[var(--border-subtle)] items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/ciel-avatar.png"
                  alt="Ciel Bot"
                  className="w-8 h-8 rounded-full border border-[var(--amber-border)] object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {topic === "all"
                      ? `Ciel HQ · ${telegramBotHandle}`
                      : `#${topic} · ${telegramBotHandle}`}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    2-Way Mirror Telegram Ciel HQ · Foto via TG file_id (0 MB DB)
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                Gemini Free · Mirror ON
              </span>
            </div>

            {/* Scrollable Message Area */}
            <div
              ref={messageListRef}
              onWheel={() => {
                instantLoadWindowUntilRef.current = 0;
              }}
              onTouchMove={() => {
                instantLoadWindowUntilRef.current = 0;
              }}
              className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5"
            >
              {loadingMessages ? (
                <div className="space-y-3 py-2" aria-label="Memuat chat">
                  <div className="flex justify-end">
                    <div className="w-2/3 h-16 rounded-2xl bg-[var(--elevated)]/60 motion-safe:animate-pulse" />
                  </div>
                  <div className="flex justify-start">
                    <div className="w-4/5 h-28 rounded-2xl bg-[var(--inset)] motion-safe:animate-pulse" />
                  </div>
                  <div className="flex justify-end">
                    <div className="w-1/2 h-12 rounded-2xl bg-[var(--elevated)]/60 motion-safe:animate-pulse" />
                  </div>
                </div>
              ) : loadError ? (
                <div
                  role="alert"
                  className="rounded-2xl bg-[var(--coral-tint)] border border-[var(--coral-border)] p-4 text-center space-y-2"
                >
                  <p className="text-xs font-medium text-[var(--coral)]">
                    {loadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => fetchChat(topic)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Muat Ulang
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    title={`Belum ada riwayat chat di ${
                      topic === "all" ? "Ciel HQ" : `#${topic}`
                    }`}
                    description="Ketik pesan ngobrol, 'makan siang ayam bakar 25k', atau upload foto makanan untuk scan TKPI otomatis."
                    actionLabel="Tampilkan Rekap (0 Token)"
                    onAction={runZeroTokenSummary}
                  />
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isUser = m.sender === "user";
                  const localPreviewUrl =
                    typeof m.metadata?.localPreviewUrl === "string"
                      ? m.metadata.localPreviewUrl
                      : "";
                  const imgSrc =
                    localPreviewUrl ||
                    (m.telegramFileId
                      ? `/api/media/${encodeURIComponent(m.telegramFileId)}`
                      : "");
                  const mealMeta = extractMealMeta(
                    m,
                    idx > 0 ? messages[idx - 1] : undefined
                  );
                  const wibTime = formatWibTime(m.createdAt);

                  if (isUser) {
                    const isOptimistic = Boolean(m.metadata?.optimistic);
                    const isFailed = Boolean(m.metadata?.failed);
                    const retryText =
                      typeof m.metadata?.retryText === "string"
                        ? m.metadata.retryText
                        : m.body;
                    return (
                      <div key={m.id} className="flex justify-end">
                        <article
                          className={`rounded-2xl border p-3 max-w-[82%] space-y-2 transition-opacity ${
                            isFailed
                              ? "bg-[var(--coral-tint)] border-[var(--coral-border)]"
                              : "bg-[var(--elevated)] border-[var(--border-default)]"
                          } ${isOptimistic ? "opacity-85" : ""}`}
                        >
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt="Media chat Telegram"
                              onLoad={snapLoadedImageToBottom}
                              className="rounded-xl w-full max-h-48 object-cover border border-[var(--border-subtle)]"
                            />
                          ) : null}
                          <p className="whitespace-pre-wrap text-xs md:text-[13px] font-medium leading-relaxed text-[var(--text-primary)]">
                            {m.body}
                          </p>
                          {isFailed ? (
                            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-0.5">
                              <span className="text-[10px] font-semibold text-[var(--coral)]">
                                Gagal terkirim
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (retryText && retryText !== "[Foto makanan / struk]") {
                                    setInput(retryText);
                                  }
                                  if (localPreviewUrl) {
                                    setImageB64(localPreviewUrl);
                                  }
                                  removeMessageById(m.id);
                                  textareaRef.current?.focus();
                                }}
                                className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--amber)]"
                              >
                                Kembalikan ke input
                              </button>
                              <button
                                type="button"
                                onClick={() => removeMessageById(m.id)}
                                className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--coral-border)] text-[10px] font-semibold text-[var(--coral)] cursor-pointer"
                              >
                                Hapus
                              </button>
                            </div>
                          ) : (
                            <div className="text-[10px] font-mono text-[var(--text-muted)] flex flex-wrap items-center justify-end gap-1.5 tabular-nums">
                              {isOptimistic ? (
                                <span className="inline-flex items-center gap-1 text-[var(--amber)]">
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" aria-hidden="true" />
                                  <span>Mengirim...</span>
                                </span>
                              ) : (
                                <>
                                  <span>{wibTime} WIB</span>
                                  <span>·</span>
                                  <span>
                                    {m.source === "telegram"
                                      ? "Mirror TG"
                                      : "Via Web PWA"}
                                  </span>
                                </>
                              )}
                              {m.telegramFileId ? (
                                <>
                                  <span>·</span>
                                  <span>Storage: file_id (0 MB)</span>
                                </>
                              ) : null}
                            </div>
                          )}
                        </article>
                      </div>
                    );
                  }

                  const hasMacros =
                    mealMeta &&
                    (mealMeta.calories !== undefined ||
                      mealMeta.proteinG !== undefined);
                  const macroParts = mealMeta
                    ? [
                        mealMeta.proteinG !== undefined
                          ? `P ${mealMeta.proteinG}g`
                          : null,
                        mealMeta.carbsG !== undefined
                          ? `C ${mealMeta.carbsG}g`
                          : null,
                        mealMeta.fatG !== undefined
                          ? `F ${mealMeta.fatG}g`
                          : null,
                        mealMeta.fiberG !== undefined
                          ? `Fiber ${mealMeta.fiberG}g`
                          : null,
                      ].filter((v): v is string => Boolean(v))
                    : [];

                  const debtsLogged = Array.isArray(m.metadata?.debtsLogged)
                    ? (m.metadata.debtsLogged as Array<{
                        type?: string;
                        person?: string;
                        amount?: number | null;
                      }>)
                    : [];

                  return (
                    <div key={m.id} className="flex justify-start">
                      <article className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 max-w-[86%] space-y-2">
                        {mealMeta || m.metadata?.healthLogged || debtsLogged.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {m.metadata?.healthLogged ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[11px] font-medium text-[var(--sage)]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                                Health ·{" "}
                                {typeof m.metadata.healthDateLabel === "string"
                                  ? m.metadata.healthDateLabel
                                  : "Tercatat"}
                              </span>
                            ) : null}
                            {mealMeta?.tkpiGrounded ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--sage)]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                                TKPI Grounded
                              </span>
                            ) : null}
                            {mealMeta?.financeDelta !== undefined ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[11px] font-medium text-[var(--amber)] tabular-nums">
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                                Auto Kas: {formatKasBadge(mealMeta.financeDelta)}
                              </span>
                            ) : null}
                            {debtsLogged.map((d, dIdx) => {
                              const isPiutang = d.type === "piutang";
                              const amtText =
                                typeof d.amount === "number" && d.amount > 0
                                  ? d.amount >= 1000 && d.amount % 1000 === 0
                                    ? `${isPiutang ? "+" : "-"}${Math.round(d.amount / 1000)}rb`
                                    : `${isPiutang ? "+" : "-"}Rp ${d.amount.toLocaleString("id-ID")}`
                                  : "?";
                              return (
                                <span
                                  key={`${m.id}-debt-${dIdx}`}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium tabular-nums ${
                                    isPiutang
                                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                                      : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isPiutang ? "bg-[var(--sage)]" : "bg-[var(--coral)]"
                                    }`}
                                  />
                                  {isPiutang ? "Piutang" : "Utang"}: {d.person || "-"} {amtText}
                                </span>
                              );
                            })}
                          </div>
                        ) : null}

                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt="Media balasan Ciel"
                            onLoad={snapLoadedImageToBottom}
                            className="rounded-xl w-full max-h-48 object-cover border border-[var(--border-subtle)]"
                          />
                        ) : null}

                        <ChatMarkdownText
                          text={m.body}
                          className="text-xs md:text-[13px] text-[var(--text-primary)]"
                        />

                        {hasMacros ? (
                          <>
                            <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
                              <span className="text-sm font-bold text-[var(--amber)]">
                                {mealMeta.calories !== undefined
                                  ? `${mealMeta.calories} kcal`
                                  : "TKPI Scan"}
                              </span>
                              {macroParts.length > 0 ? (
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {macroParts.join(" · ")}
                                </span>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {mealMeta.autoLogged ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[11px] font-semibold text-[var(--sage)]">
                                  <Check className="w-3 h-3" />
                                  Tercatat di Health
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyMealAction !== ""}
                                  onClick={() =>
                                    handleMealAction(m.id, mealMeta, m.body, "full")
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                                >
                                  {busyMealAction === `${m.id}:full` ? (
                                    <Loader2 className="w-3 h-3 motion-safe:animate-spin" />
                                  ) : savedActions[`${m.id}:full`] ? (
                                    <Check className="w-3 h-3" />
                                  ) : null}
                                  Simpan Porsi 1x
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busyMealAction !== ""}
                                onClick={() =>
                                  handleMealAction(m.id, mealMeta, m.body, "half")
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                              >
                                {busyMealAction === `${m.id}:half` ? (
                                  <Loader2 className="w-3 h-3 motion-safe:animate-spin" />
                                ) : savedActions[`${m.id}:half`] ? (
                                  <Check className="w-3 h-3" />
                                ) : null}
                                1/2 Porsi
                              </button>

                              <button
                                type="button"
                                disabled={busyMealAction !== ""}
                                onClick={() =>
                                  handleMealAction(
                                    m.id,
                                    mealMeta,
                                    m.body,
                                    "favorite"
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                              >
                                {busyMealAction === `${m.id}:favorite` ? (
                                  <Loader2 className="w-3 h-3 motion-safe:animate-spin" />
                                ) : savedActions[`${m.id}:favorite`] ? (
                                  <Check className="w-3 h-3" />
                                ) : null}
                                Simpan Favorit
                              </button>
                            </div>
                          </>
                        ) : null}

                        <div className="text-[10px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 tabular-nums pt-0.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                            #{m.topic}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)]">
                            Mirror {m.source === "telegram" ? "TG" : "Web"}
                          </span>
                          <span className="ml-auto">{wibTime} WIB</span>
                        </div>
                      </article>
                    </div>
                  );
                })
              )}
              {sending ? (
                <div className="flex justify-start" role="status" aria-live="polite">
                  <article className="rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] px-3.5 py-2.5 max-w-[82%] flex items-center gap-2.5">
                    <img
                      src="/assets/ciel-avatar.png"
                      alt="Ciel"
                      className="w-6 h-6 rounded-full border border-[var(--amber-border)] object-cover shrink-0 motion-safe:animate-pulse"
                    />
                    <Loader2 className="w-3.5 h-3.5 text-[var(--amber)] animate-spin shrink-0" aria-hidden="true" />
                    <span className="text-xs text-[var(--text-secondary)]">
                      {sendingKind === "image"
                        ? "Menganalisis foto makanan (TKPI)..."
                        : "Ciel sedang memproses..."}
                    </span>
                  </article>
                </div>
              ) : null}
            </div>

            {/* Bottom Composer */}
            <div className="p-2.5 border-t border-[var(--border-subtle)] shrink-0 space-y-2">
              {imageB64 ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--amber-border)] px-2.5 py-1.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={imageB64}
                      alt="Preview foto makanan"
                      className="w-8 h-8 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                    />
                    <span className="truncate text-[var(--text-secondary)]">
                      Foto siap dianalisis Gemini Vision + TG file_id
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImageB64("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--coral)] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              ) : null}

              <form
                onSubmit={handleSend}
                className="flex items-end gap-1.5 rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] focus-within:border-[var(--amber)] p-1.5 transition-colors"
              >
                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer shrink-0 transition-colors focus-within:outline-2 focus-within:outline-[var(--amber)] mb-0.5">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>+ Foto</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setImageMime(f.type || "image/jpeg");
                      const reader = new FileReader();
                      reader.onload = () => setImageB64(String(reader.result || ""));
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void submitMessage();
                    }
                  }}
                  placeholder="Ketik pesan (Enter kirim · Shift+Enter baris baru)..."
                  aria-label="Pesan ke Ciel"
                  className="flex-1 min-w-0 max-h-[140px] resize-none overflow-y-auto bg-transparent px-2 py-1.5 text-xs md:text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={sending || (!input.trim() && !imageB64)}
                  className="px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0 transition-opacity focus-visible:outline-2 focus-visible:outline-[var(--amber)] mb-0.5"
                >
                  {sending ? "Kirim..." : "Kirim"}
                </button>
              </form>
            </div>
          </section>

          {/* Right Column: Live Presence & Ciel Memory Context */}
          <aside className="lg:col-span-3 hidden lg:flex flex-col h-full min-h-0 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-y-auto">
            {/* Portrait Stage — fills remaining vertical height so Ciel is framed cleanly without awkward voids */}
            <div className="p-2.5 pb-0 flex-1 min-h-[240px] flex flex-col">
              <div className="relative flex-1 min-h-[230px] rounded-2xl overflow-hidden bg-[var(--inset)] border border-[var(--border-subtle)]">
                <img
                  suppressHydrationWarning
                  src={phase.backdropSrc}
                  alt={`Ciel · ${phase.label}`}
                  className="w-full h-full object-cover object-[50%_15%] select-none"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#17141c]/75 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-[#f5f1e8]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                    {mood === "caring" ? "Caring" : "Tsundere"}
                  </span>
                  <span
                    suppressHydrationWarning
                    className="px-2.5 py-1 rounded-full bg-[#17141c]/65 backdrop-blur-md border border-white/15 text-[10px] font-mono text-[#f5f1e8]/90 truncate"
                  >
                    {phase.label.split("·")[1]?.trim() || phase.label}
                  </span>
                </div>
                <div className="absolute bottom-2.5 left-3 right-3">
                  <h2 className="text-sm font-bold text-white leading-tight drop-shadow-xs">
                    Ciel · Live Presence
                  </h2>
                  <p className="text-[10px] text-white/80 leading-snug mt-0.5 truncate">
                    Mirror 2 arah Neon &amp; Telegram HQ · 0 MB DB
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3 space-y-2.5 shrink-0">
              {/* Mood Segmented Control */}
              <div
                role="radiogroup"
                aria-label="Mode kepribadian Ciel"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={mood === "caring"}
                  onClick={() => handleMoodSwitch("caring")}
                  className={`py-1.5 px-2 rounded-lg text-[11px] cursor-pointer transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    mood === "caring"
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                  }`}
                >
                  Caring Mode
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mood === "tsundere"}
                  onClick={() => handleMoodSwitch("tsundere")}
                  className={`py-1.5 px-2 rounded-lg text-[11px] cursor-pointer transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    mood === "tsundere"
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                  }`}
                >
                  Tsundere Mode
                </button>
              </div>

              {/* Active Memory Context */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--text-primary)]">
                    Konteks Aktif di Memori Ciel
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)] shrink-0" />
                </div>
                <dl className="space-y-1.5 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Kalori</dt>
                    <dd className="font-mono font-semibold text-[var(--text-primary)] text-right truncate">
                      {snapshot
                        ? `${snapshot.calories.caloriesIn.toLocaleString("id-ID")} / ${snapshot.calories.baselineTdee.toLocaleString("id-ID")}${
                            snapshot.calories.stravaBurn > 0
                              ? ` (-${snapshot.calories.stravaBurn})`
                              : ""
                          }`
                        : "Memuat..."}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Jatah Kas</dt>
                    <dd className="font-mono font-semibold text-[var(--sage)] text-right">
                      {snapshot
                        ? `Rp ${snapshot.finance.safeToSpendDaily.toLocaleString("id-ID")}`
                        : "Memuat..."}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Sholat</dt>
                    <dd className="font-mono font-semibold text-[var(--text-primary)] text-right truncate">
                      {nextPrayerLabel}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Quick Actions */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={runZeroTokenSummary}
                  disabled={summarizing}
                  className="w-full py-2.5 px-3 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50 hover:opacity-95 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                >
                  {summarizing
                    ? "Menyiapkan Rekap..."
                    : "Rekap Akhir Hari (0 Token)"}
                </button>
                <a
                  href={telegramBotUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                >
                  <span>Buka Group Telegram Ciel HQ</span>
                  <ExternalLink className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </CielShell>
  );
}
