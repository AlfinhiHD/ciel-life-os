"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleVerifyToken(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_token", token }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Token login gagal diverifikasi.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function handleStartDemo() {
    setError("");
    setLoading(true);
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo" }),
      });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-6 items-stretch">
        {/* Visual Character Card */}
        <section className="rounded-[28px] overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface)] relative min-h-[420px] flex flex-col justify-end">
          <img
            src="/assets/ciel-stage-twilight.png"
            alt="Ciel Living Stage"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="relative z-10 m-4 p-5 rounded-2xl bg-[var(--surface)]/92 backdrop-blur-md border border-[var(--border-default)]">
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] mb-2">
              Pokemon Mimikyu Palette · V7
            </span>
            <h1 className="text-xl font-bold mb-1">Ciel Life OS + Diablo Finance</h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Asisten personal 2-arah Telegram Ciel HQ, nutrisi TKPI, kontrol rokok &amp; sholat, Kanban personal, &amp; Learn Studio ber-Saku Catatan `.md`.
            </p>
          </div>
        </section>

        {/* Auth Panel */}
        <section className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 md:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <img
                src="/assets/ciel-avatar.png"
                alt="Avatar Ciel"
                className="w-12 h-12 rounded-full border-2 border-[var(--amber)] object-cover"
              />
              <div>
                <h2 className="text-2xl font-bold">Masuk ke Ciel Life OS</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Autentikasi passwordless via Magic Link bot Telegram @CielBot.
                </p>
              </div>
            </div>

            <ol className="space-y-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 mb-5 text-sm">
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full border border-[var(--amber)] text-[var(--amber)] text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <div className="font-semibold">Buka bot Telegram @CielBot</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Terhubung ke grup pribadi Ciel HQ (5 Topics).
                  </div>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full border border-[var(--amber)] text-[var(--amber)] text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <div className="font-semibold">Kirim perintah /login</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Bot mengirim Magic Link sekali pakai + kode 6 digit (10 menit).
                  </div>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full border border-[var(--amber)] text-[var(--amber)] text-xs font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <div className="font-semibold">Klik tautan atau paste token</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Sesi HTTP-only cookie aktif 30 hari &amp; sinkron 2 arah.
                  </div>
                </div>
              </li>
            </ol>

            <form onSubmit={handleVerifyToken} className="space-y-3">
              <label htmlFor="login-token" className="block text-xs font-medium text-[var(--text-secondary)]">
                Token atau kode 6 digit Telegram
              </label>
              <div className="flex gap-2">
                <input
                  id="login-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ciel_auth_... atau 6 digit"
                  className="flex-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[var(--amber)]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2.5 rounded-xl bg-[var(--elevated)] border border-[var(--border-default)] text-sm font-semibold hover:bg-[var(--active)] cursor-pointer disabled:opacity-50"
                >
                  Verifikasi
                </button>
              </div>
              {error ? (
                <p className="text-xs text-[var(--coral)]" role="alert">
                  {error}
                </p>
              ) : null}
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Lihat Portfolio Tanpa Daftar?</div>
              <div className="text-xs text-[var(--text-muted)]">
                Jelajahi 100% fitur dengan data contoh terisolasi.
              </div>
            </div>
            <div className="flex gap-2">
              <Link
                href="/onboarding"
                className="px-3.5 py-2 rounded-xl border border-[var(--border-default)] text-xs font-semibold"
              >
                Kalkulator Onboarding
              </Link>
              <button
                type="button"
                onClick={handleStartDemo}
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                Try Live Demo
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
