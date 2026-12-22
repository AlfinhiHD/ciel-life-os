"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { showCielToast } from "@/components/CielToast";
import {
  POMODORO_PRESETS,
  POMODORO_STORAGE_KEY,
  clampPomodoroDurations,
  computeRemainingSeconds,
  createDefaultPomodoroState,
  formatCountdown,
  formatDocumentTitle,
  getDurationMinutesForMode,
  getModeLabel,
  getNextPomodoroMode,
  sanitizePomodoroState,
  type FocusSessionRecord,
  type FocusSummary,
  type PomodoroDurations,
  type PomodoroLink,
  type PomodoroMode,
  type PomodoroPersistedState,
  type PomodoroPresetKey,
} from "@/lib/pomodoro";

const EMPTY_SUMMARY: FocusSummary = {
  sessionsToday: 0,
  minutesToday: 0,
  sessions7d: 0,
  minutes7d: 0,
};

interface PomodoroContextValue {
  state: PomodoroPersistedState;
  remainingSec: number;
  formattedTime: string;
  progressPct: number;
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleOpen: () => void;
  summary: FocusSummary;
  recent: FocusSessionRecord[];
  loadingStats: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  switchMode: (mode: PomodoroMode) => void;
  applyPreset: (preset: PomodoroPresetKey, customDurations?: Partial<PomodoroDurations>) => void;
  startFocusFor: (link: PomodoroLink) => void;
  clearLink: () => void;
  toggleSound: () => void;
  toggleAutoStartBreak: () => void;
  requestNotificationPermission: () => Promise<void>;
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 587.33, start: 0, duration: 0.22 },
      { freq: 880, start: 0.24, duration: 0.35 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.11, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.duration + 0.02);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Web Audio unavailable or blocked before user gesture
  }
}

function writeStoredState(next: PomodoroPersistedState) {
  try {
    window.localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function isPomodoroTitle(title: string): boolean {
  return /^(Jeda )?\d{2,}:\d{2} · (Fokus|Istirahat|Istirahat Panjang) — Ciel$/.test(title);
}

export function PomodoroProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<PomodoroPersistedState>(() => createDefaultPomodoroState());
  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState<FocusSummary>(EMPTY_SUMMARY);
  const [recent, setRecent] = useState<FocusSessionRecord[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  const baseTitleRef = useRef("Ciel Life OS");
  const lastCompletedEndsAtRef = useRef<number | null>(null);
  const stateRef = useRef<PomodoroPersistedState>(state);
  stateRef.current = state;

  const updateState = useCallback(
    (updater: (prev: PomodoroPersistedState) => PomodoroPersistedState) => {
      setState((prev) => {
        const next = updater(prev);
        writeStoredState(next);
        return next;
      });
    },
    []
  );

  // Hydrate timer state & notification permission on client only
  useEffect(() => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    try {
      const raw = window.localStorage.getItem(POMODORO_STORAGE_KEY);
      if (raw) {
        const parsed = sanitizePomodoroState(JSON.parse(raw), currentNow);
        setState(parsed);
      }
    } catch {
      // Fall back to default state
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(window.Notification.permission);
    }
    setHydrated(true);

    function onStorage(e: StorageEvent) {
      if (e.key !== POMODORO_STORAGE_KEY || !e.newValue) return;
      try {
        const next = sanitizePomodoroState(JSON.parse(e.newValue), Date.now());
        setState(next);
      } catch {
        // Ignore malformed cross-tab value
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Load persisted focus summary & recent sessions once on mount
  useEffect(() => {
    let active = true;
    setLoadingStats(true);
    fetch("/api/pomodoro", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            summary?: FocusSummary;
            recent?: FocusSessionRecord[];
          } | null
        ) => {
          if (!active || !json) return;
          if (json.summary) setSummary(json.summary);
          if (Array.isArray(json.recent)) setRecent(json.recent);
        }
      )
      .catch(() => {
        // Keep empty defaults silently when offline
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Capture base document title on route changes (when not showing timer title)
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (document.title && !isPomodoroTitle(document.title)) {
        baseTitleRef.current = document.title;
      }
    }, 50);
    return () => window.clearTimeout(id);
  }, [pathname]);

  const logSession = useCallback(
    async (payload: {
      mode: PomodoroMode;
      plannedMin: number;
      actualMin: number;
      status: "completed" | "cancelled";
      link: PomodoroLink;
      startedAt: string | null;
      endedAt: string;
    }) => {
      if (payload.mode !== "focus") return;
      const optimisticRecord: FocusSessionRecord = {
        id: `local_${Date.now()}`,
        mode: payload.mode,
        plannedMin: payload.plannedMin,
        actualMin: payload.actualMin,
        status: payload.status,
        linkedType: payload.link.linkedType,
        linkedId: payload.link.linkedId || "",
        label: payload.link.label || "",
        startedAt: payload.startedAt || payload.endedAt,
        endedAt: payload.endedAt,
      };
      if (payload.status === "completed" && payload.actualMin > 0) {
        setSummary((prev) => ({
          sessionsToday: prev.sessionsToday + 1,
          minutesToday: prev.minutesToday + payload.actualMin,
          sessions7d: prev.sessions7d + 1,
          minutes7d: prev.minutes7d + payload.actualMin,
        }));
        setRecent((prev) => [optimisticRecord, ...prev].slice(0, 10));
      }

      try {
        const res = await fetch("/api/pomodoro", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: payload.mode,
            plannedMin: payload.plannedMin,
            actualMin: payload.actualMin,
            status: payload.status,
            linkedType: payload.link.linkedType,
            linkedId: payload.link.linkedId || "",
            label: payload.link.label || "",
            startedAt: payload.startedAt || payload.endedAt,
            endedAt: payload.endedAt,
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          summary?: FocusSummary | null;
          recent?: FocusSessionRecord[];
        };
        if (json.summary) setSummary(json.summary);
        if (Array.isArray(json.recent)) setRecent(json.recent);
      } catch {
        // Optimistic UI stays intact; next reload syncs from DB
      }
    },
    []
  );

  const handleTimerComplete = useCallback(
    (finished: PomodoroPersistedState, finishedAtMs: number) => {
      if (finished.endsAt !== null) {
        if (lastCompletedEndsAtRef.current === finished.endsAt) return;
        lastCompletedEndsAtRef.current = finished.endsAt;
      }

      const modeLabel = getModeLabel(finished.mode);
      const completedFocusAfter =
        finished.mode === "focus"
          ? finished.completedFocusCount + 1
          : finished.completedFocusCount;
      const nextMode = getNextPomodoroMode(
        finished.mode,
        completedFocusAfter,
        finished.durations.cyclesBeforeLong
      );
      const nextPlannedMin = getDurationMinutesForMode(nextMode, finished.durations);
      const nextDurationSec = nextPlannedMin * 60;
      const shouldAutoStart = finished.autoStartBreak;

      if (finished.soundEnabled) {
        playCompletionChime();
      }

      const notifBody =
        finished.mode === "focus"
          ? `${finished.plannedMin} menit fokus selesai${finished.link.label ? ` · ${finished.link.label}` : ""}. Waktunya ${getModeLabel(nextMode).toLowerCase()}.`
          : `${modeLabel} selesai. Siap lanjut fokus?`;

      showCielToast({
        message: finished.mode === "focus" ? `Sesi fokus selesai (${finished.plannedMin} mnt)!` : `${modeLabel} selesai.`,
        tone: finished.mode === "focus" ? "sage" : "amber",
      });

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        try {
          new window.Notification("Ciel Pomodoro", { body: notifBody });
        } catch {
          // Ignore browser notification errors
        }
      }

      if (finished.mode === "focus") {
        void logSession({
          mode: "focus",
          plannedMin: finished.plannedMin,
          actualMin: finished.plannedMin,
          status: "completed",
          link: finished.link,
          startedAt: finished.startedAt,
          endedAt: new Date(finishedAtMs).toISOString(),
        });
      }

      updateState((prev) => {
        if (prev.endsAt !== finished.endsAt) return prev;
        return {
          ...prev,
          mode: nextMode,
          status: shouldAutoStart ? "running" : "idle",
          plannedMin: nextPlannedMin,
          remainingSec: nextDurationSec,
          endsAt: shouldAutoStart ? finishedAtMs + nextDurationSec * 1000 : null,
          startedAt: shouldAutoStart ? new Date(finishedAtMs).toISOString() : null,
          completedFocusCount: completedFocusAfter,
        };
      });
    },
    [logSession, updateState]
  );

  // Timestamp-based countdown interval
  useEffect(() => {
    if (!hydrated || state.status !== "running") return;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      const curState = stateRef.current;
      if (curState.status !== "running" || curState.endsAt === null) return;
      const rem = computeRemainingSeconds(curState, current);
      if (rem <= 0) {
        handleTimerComplete(curState, current);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [hydrated, state.status, state.endsAt, handleTimerComplete]);

  const remainingSec = useMemo(() => {
    if (!hydrated) return state.remainingSec;
    return computeRemainingSeconds(state, nowMs || Date.now());
  }, [hydrated, state, nowMs]);

  const formattedTime = useMemo(() => formatCountdown(remainingSec), [remainingSec]);

  const totalSecForMode = Math.max(60, state.plannedMin * 60);
  const progressPct = useMemo(() => {
    if (state.status === "idle") return 0;
    return Math.min(100, Math.max(0, Math.round(((totalSecForMode - remainingSec) / totalSecForMode) * 100)));
  }, [state.status, totalSecForMode, remainingSec]);

  // Keep document.title updated with live countdown
  useEffect(() => {
    if (!hydrated) return;
    if (document.title && !isPomodoroTitle(document.title)) {
      baseTitleRef.current = document.title;
    }
    const nextTitle = formatDocumentTitle(state, remainingSec, baseTitleRef.current);
    if (document.title !== nextTitle) {
      document.title = nextTitle;
    }
  }, [hydrated, state.status, state.mode, remainingSec]);

  const start = useCallback(() => {
    const current = Date.now();
    setNowMs(current);
    lastCompletedEndsAtRef.current = null;
    updateState((prev) => {
      if (prev.status === "running") return prev;
      const plannedMin =
        prev.status === "idle"
          ? getDurationMinutesForMode(prev.mode, prev.durations)
          : prev.plannedMin;
      const rem =
        prev.status === "paused" && prev.remainingSec > 0
          ? prev.remainingSec
          : plannedMin * 60;
      return {
        ...prev,
        status: "running",
        plannedMin,
        remainingSec: rem,
        endsAt: current + rem * 1000,
        startedAt: prev.startedAt || new Date(current).toISOString(),
      };
    });
  }, [updateState]);

  const pause = useCallback(() => {
    const current = Date.now();
    setNowMs(current);
    updateState((prev) => {
      if (prev.status !== "running") return prev;
      const rem = computeRemainingSeconds(prev, current);
      return {
        ...prev,
        status: "paused",
        remainingSec: rem,
        endsAt: null,
      };
    });
  }, [updateState]);

  const reset = useCallback(() => {
    lastCompletedEndsAtRef.current = null;
    updateState((prev) => {
      const plannedMin = getDurationMinutesForMode(prev.mode, prev.durations);
      return {
        ...prev,
        status: "idle",
        plannedMin,
        remainingSec: plannedMin * 60,
        endsAt: null,
        startedAt: null,
      };
    });
  }, [updateState]);

  const skip = useCallback(() => {
    const current = Date.now();
    setNowMs(current);
    lastCompletedEndsAtRef.current = null;
    updateState((prev) => {
      const nextMode = getNextPomodoroMode(
        prev.mode,
        prev.mode === "focus" ? prev.completedFocusCount + 1 : prev.completedFocusCount,
        prev.durations.cyclesBeforeLong
      );
      const nextPlannedMin = getDurationMinutesForMode(nextMode, prev.durations);
      return {
        ...prev,
        mode: nextMode,
        status: "idle",
        plannedMin: nextPlannedMin,
        remainingSec: nextPlannedMin * 60,
        endsAt: null,
        startedAt: null,
      };
    });
  }, [updateState]);

  const switchMode = useCallback(
    (mode: PomodoroMode) => {
      lastCompletedEndsAtRef.current = null;
      updateState((prev) => {
        const nextPlannedMin = getDurationMinutesForMode(mode, prev.durations);
        return {
          ...prev,
          mode,
          status: "idle",
          plannedMin: nextPlannedMin,
          remainingSec: nextPlannedMin * 60,
          endsAt: null,
          startedAt: null,
        };
      });
    },
    [updateState]
  );

  const applyPreset = useCallback(
    (preset: PomodoroPresetKey, customDurations?: Partial<PomodoroDurations>) => {
      lastCompletedEndsAtRef.current = null;
      updateState((prev) => {
        const base =
          preset === "custom"
            ? { ...prev.durations, ...(customDurations || {}) }
            : POMODORO_PRESETS[preset];
        const nextDurations = clampPomodoroDurations(base);
        const nextPlannedMin = getDurationMinutesForMode(prev.mode, nextDurations);
        if (prev.status === "idle") {
          return {
            ...prev,
            preset,
            durations: nextDurations,
            plannedMin: nextPlannedMin,
            remainingSec: nextPlannedMin * 60,
            endsAt: null,
            startedAt: null,
          };
        }
        return {
          ...prev,
          preset,
          durations: nextDurations,
        };
      });
    },
    [updateState]
  );

  const startFocusFor = useCallback(
    (link: PomodoroLink) => {
      const current = Date.now();
      setNowMs(current);
      lastCompletedEndsAtRef.current = null;
      updateState((prev) => {
        const plannedMin = getDurationMinutesForMode("focus", prev.durations);
        return {
          ...prev,
          mode: "focus",
          status: "running",
          plannedMin,
          remainingSec: plannedMin * 60,
          endsAt: current + plannedMin * 60 * 1000,
          startedAt: new Date(current).toISOString(),
          link: {
            linkedType: link.linkedType,
            ...(link.linkedId ? { linkedId: link.linkedId } : {}),
            ...(link.label ? { label: link.label.slice(0, 140) } : {}),
          },
        };
      });
      setIsOpen(true);
    },
    [updateState]
  );

  const clearLink = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      link: { linkedType: "free" },
    }));
  }, [updateState]);

  const toggleSound = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }, [updateState]);

  const toggleAutoStartBreak = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      autoStartBreak: !prev.autoStartBreak,
    }));
  }, [updateState]);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setNotificationPermission(perm);
      showCielToast({
        message:
          perm === "granted"
            ? "Notifikasi Pomodoro aktif."
            : "Notifikasi browser belum diizinkan.",
        tone: perm === "granted" ? "sage" : "amber",
      });
    } catch {
      // Ignore permission prompt failure
    }
  }, []);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const value = useMemo<PomodoroContextValue>(
    () => ({
      state,
      remainingSec,
      formattedTime,
      progressPct,
      isOpen,
      setIsOpen,
      toggleOpen,
      summary,
      recent,
      loadingStats,
      notificationPermission,
      start,
      pause,
      reset,
      skip,
      switchMode,
      applyPreset,
      startFocusFor,
      clearLink,
      toggleSound,
      toggleAutoStartBreak,
      requestNotificationPermission,
    }),
    [
      state,
      remainingSec,
      formattedTime,
      progressPct,
      isOpen,
      toggleOpen,
      summary,
      recent,
      loadingStats,
      notificationPermission,
      start,
      pause,
      reset,
      skip,
      switchMode,
      applyPreset,
      startFocusFor,
      clearLink,
      toggleSound,
      toggleAutoStartBreak,
      requestNotificationPermission,
    ]
  );

  return <PomodoroContext.Provider value={value}>{children}</PomodoroContext.Provider>;
}

export function usePomodoro(): PomodoroContextValue {
  const ctx = useContext(PomodoroContext);
  if (!ctx) {
    throw new Error("usePomodoro must be used inside PomodoroProvider");
  }
  return ctx;
}
