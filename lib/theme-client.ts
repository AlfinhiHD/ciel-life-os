"use client";

import { resolveTimeTheme } from "@/lib/time-theme";
import { showCielToast } from "@/components/CielToast";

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
