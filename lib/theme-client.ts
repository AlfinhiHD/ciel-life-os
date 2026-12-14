"use client";

import {
  FONT_SCALE_OPTIONS,
  normalizeFontScale,
  normalizeLiveMotion,
  normalizeStageMood,
  normalizeStageView,
  resolveTimeTheme,
  type FontScaleKey,
  type StageMoodKey,
  type StageViewKey,
} from "@/lib/time-theme";
import { showCielToast } from "@/components/CielToast";

export {
  FONT_SCALE_OPTIONS,
  normalizeFontScale,
  normalizeLiveMotion,
  normalizeStageMood,
  normalizeStageView,
  type FontScaleKey,
  type StageMoodKey,
  type StageViewKey,
};

function readClientPref(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const ls = window.localStorage.getItem(key);
    if (ls !== null && ls !== "") return ls;
    const match = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${key}=`));
    if (match) {
      return decodeURIComponent(match.split("=").slice(1).join("=")) || null;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeClientPref(key: string, val: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, val);
    document.cookie = `${key}=${encodeURIComponent(val)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Ignore storage write failure
  }
}

const STORAGE_KEY = "ciel_time_theme";
const COOKIE_NAME = "ciel_time_theme";

export function readStoredThemePref(fallback = "auto"): string {
  if (typeof window === "undefined") return fallback;
  try {
    const ls = window.localStorage.getItem(STORAGE_KEY);
    if (ls) return ls;
    const match = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${COOKIE_NAME}=`));
    if (match) {
      return decodeURIComponent(match.split("=").slice(1).join("=")) || fallback;
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export async function applyAndPersistTheme(
  nextPref: string,
  options?: { syncServer?: boolean; notifyToast?: boolean }
): Promise<void> {
  const clean = (nextPref || "auto").trim() || "auto";
  const resolved = resolveTimeTheme(clean);

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, clean);
      document.cookie = `${COOKIE_NAME}=${encodeURIComponent(clean)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage write failure
    }
    document.documentElement.setAttribute("data-time-theme", resolved.key);
    window.dispatchEvent(new CustomEvent("ciel-theme-change", { detail: clean }));
  }

  if (options?.notifyToast) {
    showCielToast({
      message:
        clean === "auto"
          ? `Tema Auto WIB aktif (${resolved.label}).`
          : `Tema dikunci ke ${resolved.label}.`,
      tone: "sage",
    });
  }

  if (options?.syncServer !== false && typeof window !== "undefined") {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_theme", timeTheme: clean }),
    }).catch(() => {});
  }
}

const FONT_STORAGE_KEY = "ciel_font_scale";
const FONT_COOKIE_NAME = "ciel_font_scale";

export function readStoredFontScale(fallback: FontScaleKey = "normal"): FontScaleKey {
  if (typeof window === "undefined") return fallback;
  try {
    const ls = window.localStorage.getItem(FONT_STORAGE_KEY);
    if (ls) return normalizeFontScale(ls);
    const match = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${FONT_COOKIE_NAME}=`));
    if (match) {
      return normalizeFontScale(decodeURIComponent(match.split("=").slice(1).join("=")));
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export function applyAndPersistFontScale(
  nextScale: FontScaleKey,
  options?: { notifyToast?: boolean }
): FontScaleKey {
  const clean = normalizeFontScale(nextScale);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FONT_STORAGE_KEY, clean);
      document.cookie = `${FONT_COOKIE_NAME}=${encodeURIComponent(clean)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage write failure
    }
    document.documentElement.setAttribute("data-font-scale", clean);
    window.dispatchEvent(new CustomEvent("ciel-font-scale-change", { detail: clean }));
  }
  if (options?.notifyToast) {
    const meta = FONT_SCALE_OPTIONS.find((f) => f.key === clean);
    showCielToast({
      message: `Ukuran teks diubah ke ${meta?.label || clean} (${meta?.desc || ""}).`,
      tone: "sage",
    });
  }
  return clean;
}

const MOOD_KEY = "ciel_stage_mood";
const LIVE_MOTION_KEY = "ciel_live_motion";
const STAGE_VIEW_KEY = "ciel_stage_view";

export function readStoredStageMood(fallback: StageMoodKey = "caring"): StageMoodKey {
  const raw = readClientPref(MOOD_KEY);
  return raw ? normalizeStageMood(raw) : fallback;
}

export async function applyAndPersistStageMood(
  nextMood: StageMoodKey,
  options?: { syncServer?: boolean; notifyToast?: boolean }
): Promise<StageMoodKey> {
  const clean = normalizeStageMood(nextMood);
  writeClientPref(MOOD_KEY, clean);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ciel-mood-change", { detail: clean }));
  }
  if (options?.notifyToast) {
    showCielToast({
      message: `Kepribadian Ciel diubah ke ${clean === "caring" ? "Caring" : "Tsundere"}.`,
      tone: "sage",
    });
  }
  if (options?.syncServer !== false && typeof window !== "undefined") {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_theme", stageMood: clean }),
    }).catch(() => {});
  }
  return clean;
}

export function readStoredLiveMotion(fallback = true): boolean {
  const raw = readClientPref(LIVE_MOTION_KEY);
  return raw === null ? fallback : normalizeLiveMotion(raw);
}

export function applyAndPersistLiveMotion(
  enabled: boolean,
  options?: { notifyToast?: boolean }
): boolean {
  const clean = Boolean(enabled);
  writeClientPref(LIVE_MOTION_KEY, clean ? "on" : "off");
  if (typeof window !== "undefined") {
    document.documentElement.setAttribute("data-live-motion", clean ? "on" : "off");
    window.dispatchEvent(
      new CustomEvent("ciel-stage-prefs-change", {
        detail: { liveMotion: clean, stageView: readStoredStageView() },
      })
    );
  }
  if (options?.notifyToast) {
    showCielToast({
      message: clean ? "Ciel Live Motion diaktifkan." : "Ciel Live Motion dimatikan (hemat gerak).",
      tone: "sage",
    });
  }
  return clean;
}

export function readStoredStageView(fallback: StageViewKey = "scene"): StageViewKey {
  const raw = readClientPref(STAGE_VIEW_KEY);
  return raw ? normalizeStageView(raw) : fallback;
}

export function applyAndPersistStageView(
  nextView: StageViewKey,
  options?: { notifyToast?: boolean }
): StageViewKey {
  const clean = normalizeStageView(nextView);
  writeClientPref(STAGE_VIEW_KEY, clean);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("ciel-stage-prefs-change", {
        detail: { liveMotion: readStoredLiveMotion(), stageView: clean },
      })
    );
  }
  if (options?.notifyToast) {
    showCielToast({
      message: clean === "cutout" ? "Mode Stage: 2.5D Cutout aktif." : "Mode Stage: Scene Ruang Ciel.",
      tone: "sage",
    });
  }
  return clean;
}
