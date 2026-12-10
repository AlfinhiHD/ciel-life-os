"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
import type { TimeThemeKey } from "@/lib/time-theme";

const THEMES: Array<{ key: "auto" | TimeThemeKey; label: string; desc: string }> = [
  { key: "auto", label: "Auto WIB", desc: "Ikuti jam lokal otomatis" },
  { key: "morning", label: "Pagi (Morning)", desc: "05:00-10:59 · Cream" },
  { key: "daylight", label: "Siang (Daylight)", desc: "11:00-15:29 · Linen" },
  { key: "sunset", label: "Sore (Sunset)", desc: "15:30-18:29 · Espresso" },
  { key: "night", label: "Malam (Night)", desc: "18:30-04:59 · Obsidian" },
];

export default function SettingsPage() {
  const [selectedTheme, setSelectedTheme] = useState("auto");
  const [byokKey, setByokKey] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    setSelectedTheme(window.localStorage.getItem("ciel_time_theme") || "auto");
    setByokKey(window.localStorage.getItem("ciel_byok_gemini") || "");
  }, []);

  async function applyTheme(key: string) {
    setSelectedTheme(key);
    window.localStorage.setItem("ciel_time_theme", key);
    if (key !== "auto") {
      document.documentElement.setAttribute("data-time-theme", key);
    }
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_theme", timeTheme: key }),
    }).catch(() => {});
    setSavedMsg(`Tema diubah ke ${key}.`);
  }

  function saveByok(e: React.FormEvent) {
    e.preventDefault();
    window.localStorage.setItem("ciel_byok_gemini", byokKey.trim());
    setSavedMsg("BYOK Gemini API Key disimpan di browser lokal.");
  }

  return (
    <CielShell initialTheme={selectedTheme}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Settings &amp; Integrasi</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Tema Mimikyu 4-Time, BYOK Gemini Free Key, Telegram Ciel HQ Mirror, &amp; Saku Catatan `.md`.
          </p>
        </div>
        {savedMsg ? (
          <span className="px-3 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium">
            {savedMsg}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
          <h2 className="text-base font-bold">Tema Mimikyu Real-Time 4 Fase</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {THEMES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => applyTheme(t.key)}
                className={`text-left rounded-2xl p-3 border cursor-pointer ${
                  selectedTheme === t.key
                    ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)]"
                }`}
              >
                <div className="text-xs font-bold">{t.label}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{t.desc}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
          <h2 className="text-base font-bold">AI Runtime &amp; BYOK Gemini API</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Live app memakai Gemini API Free (Teks + Vision) dengan fallback Groq / OpenRouter (:free) dan soft quota warning. Voice khusus English Speaking masuk di Fase Next.
          </p>
          <form onSubmit={saveByok} className="flex gap-2">
            <input
              type="password"
              value={byokKey}
              onChange={(e) => setByokKey(e.target.value)}
              placeholder="AIza... (opsional BYOK Gemini Key)"
              className="flex-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
            >
              Simpan Key
            </button>
          </form>
        </section>

        <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-2 md:col-span-2 text-xs">
          <h2 className="text-base font-bold">Arsitektur Storage Media &amp; Kurikulum</h2>
          <p className="text-[var(--text-secondary)]">
            • Gambar chat &amp; foto makan lewat proxy `/api/media/[fileId]` menggunakan `telegram_file_id` (<strong>0 MB di Neon DB</strong>).
          </p>
          <p className="text-[var(--text-secondary)]">
            • Materi belajar diambil dari repo `ciel-learn` + cache Next.js, dan Saku Catatan `.md` tersimpan per bab di `life.learning_notes` (Mode Kanan / Bawah).
          </p>
        </section>
      </div>
    </CielShell>
  );
}
