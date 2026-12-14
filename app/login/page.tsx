"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, KeyRound, Send } from "lucide-react";
import { resolveTimeTheme } from "@/lib/time-theme";

interface LoginIntegrationMeta {
  telegram?: {
    botUsername?: string;
    botUrl?: string;
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [botUsername, setBotUsername] = useState("CielBot");
  const [botUrl, setBotUrl] = useState("https://t.me/CielBot");
  const autoVerifyRef = useRef<string | null>(null);

  async function verifyToken(rawToken: string) {
    const cleanToken = rawToken.trim();
    if (!cleanToken) {
      setError("Token login diperlukan.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_token", token: cleanToken }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Token login gagal diverifikasi.");
        return;
      }
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")?.trim() || ""
          : "";
      const safeNext =
        nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const saved = window.localStorage.getItem("ciel_time_theme");
    if (saved) {
      const resolved = resolveTimeTheme(saved);
      document.documentElement.setAttribute("data-time-theme", resolved.key);
    }

    let active = true;
    fetch("/api/integrations/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LoginIntegrationMeta | null) => {
        if (!active || !data?.telegram) return;
        if (data.telegram.botUsername) setBotUsername(data.telegram.botUsername);
        if (data.telegram.botUrl) setBotUrl(data.telegram.botUrl);
      })
      .catch(() => {});

    const queryToken = new URLSearchParams(window.location.search).get("token")?.trim();
    if (queryToken && autoVerifyRef.current !== queryToken) {
      autoVerifyRef.current = queryToken;
      setToken(queryToken);
      void verifyToken(queryToken);
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleVerifyToken(e: React.FormEvent) {
    e.preventDefault();
    await verifyToken(token);
  }

  const loginSteps = [
    {
      num: "1",
      title: `Buka bot Telegram @${botUsername}`,
      desc: "Klik tombol Telegram di bawah untuk langsung masuk ke chat pribadi.",
    },
    {
      num: "2",
      title: "Kirim perintah /login",
      desc: "Bot membuatkan Magic Link sekali pakai + kode token 6 digit (berlaku 10 mnt).",
    },
    {
      num: "3",
      title: "Klik tautan untuk langsung masuk Dashboard",
      desc: "Sesi tersimpan aman di cookie HTTPS & langsung sinkron ke Ciel HQ.",
    },
  ];

  async function handleStartDemo() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo" }),
      });
      if (!res.ok) {
        setError("Gagal memulai sesi demo.");
        return;
      }
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")?.trim() || ""
          : "";
      const safeNext =
        nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-3.5 md:p-6">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-4 items-stretch">
        {/* Left Visual Card (Desktop) */}
        <section className="hidden md:flex rounded-[1.5rem] overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface)] relative min-h-[380px] flex-col justify-end">
          <img
            src="/assets/ciel-stage-twilight.png"
            alt="Ciel Living Stage"
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent"
          />
          <div className="relative z-10 m-3.5 p-4 rounded-2xl bg-[var(--surface)]/92 backdrop-blur-md border border-[var(--border-default)]">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] mb-2">
              Pokemon Mimikyu Palette · V7
            </span>
            <h1 className="text-lg font-bold mb-1">Ciel Life OS + Diablo Finance</h1>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-3">
              Satu asisten personal yang nyambung ke Telegram Ciel HQ, kalori TKPI Indonesia, kontrol rokok &amp; sholat, Learn Studio ala Dicoding, plus Diablo Finance yang udah live.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" aria-hidden="true" />
                Zero Password
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                2-Way Sync Bot
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
                Portfolio Demo
              </span>
            </div>
          </div>
        </section>

        {/* Right Auth Panel (Desktop + Mobile V7) */}
        <section className="rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--surface)] p-4 md:p-5 flex flex-col justify-between gap-3.5">
          <div className="space-y-3.5">
            {/* Centered Ciel Avatar + Header */}
            <div className="flex flex-col items-center text-center">
              <img
                src="/assets/ciel-avatar.png"
                alt="Avatar Ciel"
                className="w-12 h-12 rounded-full border-2 border-[var(--amber)] object-cover"
              />
              <h2 className="text-xl font-bold mt-2 tracking-tight">
                Masuk ke Ciel Life OS
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-xs">
                Autentikasi terhubung langsung ke bot Telegram — aman, cepat, tanpa kata sandi.
              </p>
            </div>

            {/* Boxed 3-Step Numbered Guide */}
            <ol className="relative rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-xs">
              {loginSteps.map((item, idx) => (
                <li key={item.num} className="relative flex gap-2.5">
                  {idx < loginSteps.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-3 top-6 bottom-[-0.75rem] w-px bg-[var(--border-default)]"
                    />
                  ) : null}
                  <span className="relative z-10 w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--amber)] text-[var(--amber)] text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {item.num}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)] leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            {/* Primary Telegram Bot CTA */}
            <a
              href={botUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Buka @{botUsername} di Telegram</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>

            {/* Manual Token Form */}
            <form onSubmit={handleVerifyToken} className="space-y-1.5">
              <label
                htmlFor="login-token"
                className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]"
              >
                <KeyRound className="w-3 h-3" />
                <span>Punya token login manual?</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="login-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ciel_auth_... atau 6 digit"
                  className="flex-1 min-w-0 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-3.5 py-2 rounded-xl bg-[var(--elevated)] border border-[var(--border-default)] text-xs font-semibold hover:bg-[var(--active)] cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
                >
                  {loading ? "Memverifikasi..." : "Verifikasi"}
                </button>
              </div>
              {error ? (
                <p className="text-[11px] text-[var(--coral)]" role="alert">
                  {error}
                </p>
              ) : null}
            </form>
          </div>

          {/* Bottom Demo + Onboarding Box */}
          <div className="space-y-2">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Lihat Portfolio Tanpa Daftar?
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Jelajahi semua fitur dengan data contoh read-only.
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartDemo}
                disabled={loading}
                className="px-3.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--amber-border)] text-[var(--amber)] hover:bg-[var(--amber-tint)] text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              >
                Try Live Demo
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--text-muted)]">
              <span>Add to Home Screen untuk Web Push (VAPID)</span>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1 font-semibold text-[var(--text-secondary)] hover:text-[var(--amber)] transition-colors"
              >
                <span>Kalkulator Onboarding</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
