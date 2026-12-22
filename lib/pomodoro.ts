export type PomodoroMode = "focus" | "short_break" | "long_break";

export type PomodoroPresetKey = "classic" | "deep" | "custom";

export type PomodoroLinkType = "free" | "task" | "course";

export type PomodoroStatus = "idle" | "running" | "paused";

export interface PomodoroLink {
  linkedType: PomodoroLinkType;
  linkedId?: string;
  label?: string;
}

export interface PomodoroDurations {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLong: number;
}

export interface PomodoroPreset {
  key: PomodoroPresetKey;
  label: string;
  title: string;
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLong: number;
}

export interface PomodoroPersistedState {
  mode: PomodoroMode;
  preset: PomodoroPresetKey;
  durations: PomodoroDurations;
  status: PomodoroStatus;
  remainingSec: number;
  endsAt: number | null;
  startedAt: string | null;
  plannedMin: number;
  completedFocusCount: number;
  link: PomodoroLink;
  soundEnabled: boolean;
  autoStartBreak: boolean;
}

export interface FocusSessionRecord {
  id: string;
  mode: PomodoroMode;
  plannedMin: number;
  actualMin: number;
  status: "completed" | "cancelled";
  linkedType: PomodoroLinkType;
  linkedId: string;
  label: string;
  startedAt: string;
  endedAt: string;
}

export interface FocusSummary {
  sessionsToday: number;
  minutesToday: number;
  sessions7d: number;
  minutes7d: number;
}

export const POMODORO_STORAGE_KEY = "ciel_pomodoro_v1";

export const POMODORO_PRESETS: Record<PomodoroPresetKey, PomodoroPreset> = {
  classic: {
    key: "classic",
    label: "25/5",
    title: "Classic",
    focusMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    cyclesBeforeLong: 4,
  },
  deep: {
    key: "deep",
    label: "50/10",
    title: "Deep Work",
    focusMin: 50,
    shortBreakMin: 10,
    longBreakMin: 20,
    cyclesBeforeLong: 4,
  },
  custom: {
    key: "custom",
    label: "Custom",
    title: "Custom",
    focusMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    cyclesBeforeLong: 4,
  },
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function clampPomodoroDurations(raw?: Partial<PomodoroDurations>): PomodoroDurations {
  const base = POMODORO_PRESETS.classic;
  return {
    focusMin: clampInt(raw?.focusMin, 1, 180, base.focusMin),
    shortBreakMin: clampInt(raw?.shortBreakMin, 1, 60, base.shortBreakMin),
    longBreakMin: clampInt(raw?.longBreakMin, 5, 90, base.longBreakMin),
    cyclesBeforeLong: clampInt(raw?.cyclesBeforeLong, 2, 8, base.cyclesBeforeLong),
  };
}

export function getDurationMinutesForMode(
  mode: PomodoroMode,
  durations: PomodoroDurations
): number {
  const safe = clampPomodoroDurations(durations);
  if (mode === "short_break") return safe.shortBreakMin;
  if (mode === "long_break") return safe.longBreakMin;
  return safe.focusMin;
}

export function createDefaultPomodoroState(): PomodoroPersistedState {
  const durations = clampPomodoroDurations(POMODORO_PRESETS.classic);
  const plannedMin = durations.focusMin;
  return {
    mode: "focus",
    preset: "classic",
    durations,
    status: "idle",
    remainingSec: plannedMin * 60,
    endsAt: null,
    startedAt: null,
    plannedMin,
    completedFocusCount: 0,
    link: { linkedType: "free" },
    soundEnabled: true,
    autoStartBreak: false,
  };
}

export function computeRemainingSeconds(
  state: Pick<PomodoroPersistedState, "status" | "endsAt" | "remainingSec">,
  nowMs: number = Date.now()
): number {
  if (state.status === "running" && typeof state.endsAt === "number" && Number.isFinite(state.endsAt)) {
    return Math.max(0, Math.ceil((state.endsAt - nowMs) / 1000));
  }
  return Math.max(0, Math.round(Number(state.remainingSec) || 0));
}

function sanitizeMode(raw: unknown): PomodoroMode {
  return raw === "short_break" || raw === "long_break" ? raw : "focus";
}

function sanitizePreset(raw: unknown): PomodoroPresetKey {
  return raw === "deep" || raw === "custom" ? raw : "classic";
}

function sanitizeStatus(raw: unknown): PomodoroStatus {
  return raw === "running" || raw === "paused" ? raw : "idle";
}

function sanitizeLink(raw: unknown): PomodoroLink {
  if (!raw || typeof raw !== "object") return { linkedType: "free" };
  const obj = raw as Record<string, unknown>;
  const linkedType: PomodoroLinkType =
    obj.linkedType === "task" || obj.linkedType === "course" ? obj.linkedType : "free";
  const linkedId = typeof obj.linkedId === "string" ? obj.linkedId.trim().slice(0, 120) : "";
  const label = typeof obj.label === "string" ? obj.label.trim().slice(0, 140) : "";
  return {
    linkedType,
    ...(linkedId ? { linkedId } : {}),
    ...(label ? { label } : {}),
  };
}

export function sanitizePomodoroState(
  raw: unknown,
  nowMs: number = Date.now()
): PomodoroPersistedState {
  const def = createDefaultPomodoroState();
  if (!raw || typeof raw !== "object") return def;
  const obj = raw as Record<string, unknown>;

  const preset = sanitizePreset(obj.preset);
  const mode = sanitizeMode(obj.mode);
  const durations = clampPomodoroDurations(
    obj.durations && typeof obj.durations === "object"
      ? (obj.durations as Partial<PomodoroDurations>)
      : POMODORO_PRESETS[preset]
  );
  const defaultPlanned = getDurationMinutesForMode(mode, durations);
  const plannedMin = clampInt(obj.plannedMin, 1, 180, defaultPlanned);
  const statusRaw = sanitizeStatus(obj.status);
  const endsAt =
    typeof obj.endsAt === "number" && Number.isFinite(obj.endsAt) && obj.endsAt > 0
      ? obj.endsAt
      : null;
  const startedAt =
    typeof obj.startedAt === "string" && obj.startedAt.trim() ? obj.startedAt : null;
  const storedRemaining = Math.min(
    plannedMin * 60,
    Math.max(0, Math.round(Number(obj.remainingSec) || defaultPlanned * 60))
  );

  let status: PomodoroStatus = statusRaw;
  let remainingSec = storedRemaining;
  let safeEndsAt = endsAt;

  if (status === "running") {
    if (safeEndsAt === null) {
      status = "paused";
      remainingSec = storedRemaining > 0 ? storedRemaining : defaultPlanned * 60;
    } else {
      remainingSec = computeRemainingSeconds({ status: "running", endsAt: safeEndsAt, remainingSec: storedRemaining }, nowMs);
    }
  } else if (status === "idle") {
    safeEndsAt = null;
    remainingSec = defaultPlanned * 60;
  } else {
    safeEndsAt = null;
  }

  return {
    mode,
    preset,
    durations,
    status,
    remainingSec,
    endsAt: safeEndsAt,
    startedAt: status === "idle" ? null : startedAt,
    plannedMin: status === "idle" ? defaultPlanned : plannedMin,
    completedFocusCount: clampInt(obj.completedFocusCount, 0, 999, 0),
    link: sanitizeLink(obj.link),
    soundEnabled: typeof obj.soundEnabled === "boolean" ? obj.soundEnabled : true,
    autoStartBreak: typeof obj.autoStartBreak === "boolean" ? obj.autoStartBreak : false,
  };
}

export function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getModeLabel(mode: PomodoroMode): string {
  if (mode === "short_break") return "Istirahat";
  if (mode === "long_break") return "Istirahat Panjang";
  return "Fokus";
}

export function getNextPomodoroMode(
  currentMode: PomodoroMode,
  completedFocusAfterCurrent: number,
  cyclesBeforeLong: number = POMODORO_PRESETS.classic.cyclesBeforeLong
): PomodoroMode {
  if (currentMode !== "focus") return "focus";
  const cycle = Math.max(2, Math.round(cyclesBeforeLong));
  const count = Math.max(1, Math.round(completedFocusAfterCurrent));
  return count % cycle === 0 ? "long_break" : "short_break";
}

export function formatDocumentTitle(
  state: Pick<PomodoroPersistedState, "mode" | "status">,
  remainingSec: number,
  baseTitle: string
): string {
  const fallback = baseTitle || "Ciel Life OS";
  if (state.status === "idle") return fallback;
  const clock = formatCountdown(remainingSec);
  const modeLabel = getModeLabel(state.mode);
  if (state.status === "paused") {
    return `Jeda ${clock} · ${modeLabel} — Ciel`;
  }
  return `${clock} · ${modeLabel} — Ciel`;
}

export function summarizeFocusSessions(
  sessions: Array<{ mode: string; actualMin: number; status: string; wibDate: string }>,
  todayIsoDate: string,
  start7dIsoDate: string
): FocusSummary {
  let sessionsToday = 0;
  let minutesToday = 0;
  let sessions7d = 0;
  let minutes7d = 0;

  for (const s of sessions) {
    if (s.mode !== "focus" || s.status !== "completed") continue;
    const mins = Math.max(0, Math.round(Number(s.actualMin) || 0));
    if (mins <= 0) continue;
    const d = String(s.wibDate || "").slice(0, 10);
    if (!d) continue;
    if (d === todayIsoDate) {
      sessionsToday += 1;
      minutesToday += mins;
    }
    if (d >= start7dIsoDate && d <= todayIsoDate) {
      sessions7d += 1;
      minutes7d += mins;
    }
  }

  return { sessionsToday, minutesToday, sessions7d, minutes7d };
}
