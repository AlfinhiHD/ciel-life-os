export type TimeThemeKey =
  | "morning"
  | "daylight"
  | "sunset"
  | "night"
  | "lucario"
  | "lucario-light";

export type FontScaleKey = "compact" | "normal" | "large" | "xl";

export const FONT_SCALE_OPTIONS: Array<{
  key: FontScaleKey;
  label: string;
  desc: string;
}> = [
  { key: "compact", label: "Kecil", desc: "13.5px" },
  { key: "normal", label: "Normal", desc: "16px" },
  { key: "large", label: "Nyaman", desc: "17px" },
  { key: "xl", label: "Besar", desc: "18.5px" },
];

const VALID_FONT_SCALES = new Set<string>(["compact", "normal", "large", "xl"]);

export function normalizeFontScale(raw?: string | null): FontScaleKey {
  const clean = String(raw || "").trim().toLowerCase();
  return VALID_FONT_SCALES.has(clean) ? (clean as FontScaleKey) : "normal";
}

export type StageMoodKey = "caring" | "tsundere";
export type StageViewKey = "scene" | "cutout";

export function normalizeStageMood(raw?: string | null): StageMoodKey {
  return String(raw || "").trim().toLowerCase() === "tsundere" ? "tsundere" : "caring";
}

export function normalizeStageView(raw?: string | null): StageViewKey {
  return String(raw || "").trim().toLowerCase() === "cutout" ? "cutout" : "scene";
}

export function normalizeLiveMotion(raw?: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  const clean = String(raw ?? "").trim().toLowerCase();
  if (clean === "0" || clean === "false" || clean === "off") return false;
  return true;
}

/** Move `fromId` to the slot currently occupied by `toId` without mutating input. */
export function reorderWidgetItems<T extends { id: string }>(
  items: T[],
  fromId: string,
  toId: string
): T[] {
  if (!fromId || !toId || fromId === toId) return items;
  const fromIdx = items.findIndex((item) => item.id === fromId);
  const toIdx = items.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1) return items;
  const next = [...items];
  const [picked] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, picked);
  return next;
}

export interface TimePhaseMeta {
  key: TimeThemeKey;
  label: string;
  greeting: string;
  backdropSrc: string;
  mode: "light" | "dark";
}

const PHASE_META: Record<TimeThemeKey, TimePhaseMeta> = {
  morning: {
    key: "morning",
    label: "Mimikyu · Pagi",
    greeting: "Selamat Pagi",
    backdropSrc: "/assets/ciel-stage-morning.png",
    mode: "light",
  },
  daylight: {
    key: "daylight",
    label: "Mimikyu · Siang",
    greeting: "Selamat Siang",
    backdropSrc: "/assets/ciel-stage-daylight.png",
    mode: "light",
  },
  sunset: {
    key: "sunset",
    label: "Mimikyu · Sore",
    greeting: "Selamat Sore",
    backdropSrc: "/assets/ciel-stage-sunset.png",
    mode: "dark",
  },
  night: {
    key: "night",
    label: "Mimikyu · Malam",
    greeting: "Selamat Malam",
    backdropSrc: "/assets/ciel-stage-twilight.png",
    mode: "dark",
  },
  lucario: {
    key: "lucario",
    label: "Diablo · Lucario",
    greeting: "Selamat Malam",
    backdropSrc: "/assets/ciel-stage-twilight.png",
    mode: "dark",
  },
  "lucario-light": {
    key: "lucario-light",
    label: "Diablo · Lucario Light",
    greeting: "Selamat Siang",
    backdropSrc: "/assets/ciel-stage-daylight.png",
    mode: "light",
  },
};

const NON_TIME_THEMES = new Set<TimeThemeKey>(["lucario", "lucario-light"]);

/** Extract Jakarta (WIB, UTC+7) hour and minute from an instant. */
export function getWibParts(date: Date = new Date()): {
  hour: number;
  minute: number;
  isoDate: string;
  hhmm: string;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  const hour = Number(parts.hour === "24" ? 0 : parts.hour);
  const minute = Number(parts.minute);
  return {
    hour,
    minute,
    isoDate: `${parts.year}-${parts.month}-${parts.day}`,
    hhmm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

function resolveWibPhase(date: Date = new Date()): TimePhaseMeta {
  const { hour, minute } = getWibParts(date);
  const totalMinutes = hour * 60 + minute;
  if (totalMinutes >= 5 * 60 && totalMinutes < 11 * 60) {
    return PHASE_META.morning;
  }
  if (totalMinutes >= 11 * 60 && totalMinutes < 15 * 60 + 30) {
    return PHASE_META.daylight;
  }
  if (totalMinutes >= 15 * 60 + 30 && totalMinutes < 18 * 60 + 30) {
    return PHASE_META.sunset;
  }
  return PHASE_META.night;
}

/** Resolve V7 4-Time Mimikyu phase or static palette theme (e.g. Lucario). */
export function resolveTimeTheme(
  override?: string | null,
  date: Date = new Date()
): TimePhaseMeta {
  const wibPhase = resolveWibPhase(date);
  if (override && override !== "auto" && override in PHASE_META) {
    const selected = PHASE_META[override as TimeThemeKey];
    if (NON_TIME_THEMES.has(selected.key)) {
      return { ...selected, greeting: wibPhase.greeting };
    }
    return selected;
  }
  return wibPhase;
}
