"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CielShell } from "./CielShell";
import { PaceRing } from "./PaceRing";
import { resolveTimeTheme } from "@/lib/time-theme";
import type { DashboardSnapshot, TaskCategory } from "@/lib/types";

interface HomeDashboardClientProps {
  initialData: DashboardSnapshot;
}

const CAT_BADGE: Record<TaskCategory, string> = {
  Kantor: "Kantor",
  Project: "Project",
  Learn: "Learn",
  Personal: "Personal",
  Deadline: "Deadline",
};

export function HomeDashboardClient({ initialData }: HomeDashboardClientProps) {
  const [data, setData] = useState<DashboardSnapshot>(initialData);
  const [mood, setMood] = useState<"caring" | "tsundere">(
    initialData.user.stageMood
  );
  const [chatInput, setChatInput] = useState("");
  const [chatReply, setChatReply] = useState(initialData.stageQuote);
  const [sendingChat, setSendingChat] = useState(false);

  const [addingAgenda, setAddingAgenda] = useState(false);
  const [agendaTitle, setAgendaTitle] = useState("");
  const [agendaTag, setAgendaTag] = useState("Game");
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickInput, setQuickInput] = useState("");
  const [statusToast, setStatusToast] = useState("");

  const phase = resolveTimeTheme(data.user.timeTheme);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setQuickModalOpen(false);
        setAddingAgenda(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function flash(msg: string) {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(""), 3000);
  }

  async function handleQuickChat(e: React.FormEvent, textOverride?: string) {
    e.preventDefault();
    const text = (textOverride ?? chatInput).trim();
    if (!text) return;
    setSendingChat(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "general", text }),
      });
      const json = (await res.json()) as {
        cielMessage?: { body?: string };
        softQuotaWarning?: string;
      };
      if (json.cielMessage?.body) {
        setChatReply(`"${json.cielMessage.body}"`);
      }
      if (json.softQuotaWarning) flash(json.softQuotaWarning);
      setChatInput("");
      setQuickInput("");
      setQuickModalOpen(false);
    } finally {
      setSendingChat(false);
    }
  }

  async function handleHabitTap(
    kind: "smoking_plus" | "bab_clean" | "scroll_clean" | "sleep_clean"
  ) {
    setData((prev) => {
      if (kind === "smoking_plus") {
        return {
          ...prev,
          habits: { ...prev.habits, smokingToday: prev.habits.smokingToday + 1 },
        };
      }
      if (kind === "bab_clean") {
        return {
          ...prev,
          habits: {
            ...prev.habits,
            babCleanDays: Math.min(7, prev.habits.babCleanDays + 1),
          },
        };
      }
      if (kind === "sleep_clean") {
        return {
          ...prev,
          habits: { ...prev.habits, sleepMinutes: Math.max(420, prev.habits.sleepMinutes) },
        };
      }
      return prev;
    });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    flash("Check-in tersimpan & sinkron ke #briefing.");
  }

  async function handleTogglePrayer(name: DashboardSnapshot["habits"]["prayers"][number]["name"]) {
    let nextVal = false;
    setData((prev) => ({
      ...prev,
      habits: {
        ...prev.habits,
        prayers: prev.habits.prayers.map((p) => {
          if (p.name !== name) return p;
          nextVal = !p.checkedIn;
          return { ...p, checkedIn: nextVal };
        }),
      },
    }));
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "prayer", prayerName: name, checkedIn: nextVal }),
    });
  }

  async function handleAddAgenda(e: React.FormEvent) {
    e.preventDefault();
    if (!agendaTitle.trim()) return;
    const res = await fetch("/api/agendas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: agendaTitle.trim(), tag: agendaTag }),
    });
    const json = (await res.json()) as {
      agenda?: DashboardSnapshot["agendas"][number];
    };
    if (json.agenda) {
      setData((prev) => ({ ...prev, agendas: [json.agenda!, ...prev.agendas] }));
    }
    setAgendaTitle("");
    setAddingAgenda(false);
    flash("Agenda deadline ditambahkan.");
  }

  const sleepHours = Math.floor(data.habits.sleepMinutes / 60);
  const sleepMins = data.habits.sleepMinutes % 60;

  return (
    <CielShell isDemo={data.isDemo} initialTheme={data.user.timeTheme}>
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {phase.greeting}, {data.user.displayName}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Daily Score {data.dailyScore}/100 · Mirror 2-arah Telegram Ciel HQ
          </p>
        </div>
        <div className="flex items-center gap-2">
          {statusToast ? (
            <span className="px-3 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium">
              {statusToast}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
          >
            + Catat
          </button>
        </div>
      </header>

      {/* Main Split Bento: Left Living Stage + Right 6 Smooth Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT LIVING CIEL STAGE (Text-First, No Voice/Sleep Call) */}
        <section className="lg:col-span-4 rounded-[28px] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)]">
          <div className="relative h-[320px] md:h-[360px] overflow-hidden bg-[var(--inset)]">
            <img
              src={phase.backdropSrc}
              alt="Ciel Living Backdrop"
              className="absolute inset-0 w-full h-full object-cover opacity-90"
            />
            <img
              src="/assets/ciel-cutout.png"
              alt="Ciel Character"
              className="ciel-stage-breathe relative z-10 w-full h-full object-contain object-bottom pt-4 select-none"
            />
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] text-white font-medium border border-white/10">
                Live Motion · Text-First
              </span>
              <div className="flex rounded-full bg-black/55 p-0.5 backdrop-blur-md border border-white/10">
                {(["caring", "tsundere"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMood(m);
                      setChatReply(
                        m === "caring"
                          ? '"Santai tapi konsisten ya. Target hari ini tinggal kejar protein & task fokus!"'
                          : '"Jangan kebanyakan jajan malam lho — beresin Kanban Kantor dulu baru main!"'
                      );
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize cursor-pointer ${
                      mood === m
                        ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                        : "text-white/80"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)]">
              {chatReply}
              <div className="mt-2 text-[11px] font-mono text-[var(--text-muted)]">
                Gemini Free + Fallback · Mirror Telegram Ciel HQ (0 MB Media DB)
              </div>
            </div>

            <form onSubmit={(e) => handleQuickChat(e)} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ngobrol atau catat makan..."
                className="flex-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] px-4 py-2 text-xs focus:outline-none focus:border-[var(--amber)]"
              />
              <button
                type="submit"
                disabled={sendingChat}
                className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {sendingChat ? "..." : "Kirim"}
              </button>
            </form>
          </div>
        </section>

        {/* RIGHT 6 BENTO CARDS */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Calories Taken */}
          <Link
            href="/health"
            className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] hover:border-[var(--border-default)] transition-colors block"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Calories Taken</h2>
              <span className="px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-[11px] font-mono">
                {data.calories.netDelta <= 0
                  ? `Defisit ${data.calories.netDelta}`
                  : `Surplus +${data.calories.netDelta}`}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <PaceRing
                ratio={data.calories.caloriesIn / Math.max(1, data.calories.baselineTdee)}
                valueLabel={data.calories.caloriesIn.toLocaleString("id-ID")}
                subLabel="kcal masuk"
              />
              <div className="flex-1 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Baseline (Non-Sport)</span>
                  <span className="font-semibold tabular-nums">
                    {data.calories.baselineTdee.toLocaleString("id-ID")} kcal
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Strava Sport Burn</span>
                  <span className="text-[var(--sage)] font-semibold tabular-nums">
                    -{data.calories.stravaBurn} kcal
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Protein ISSN</span>
                  <span className="font-semibold tabular-nums">
                    {data.calories.proteinG}/{data.calories.proteinTargetG}g
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] pt-1 font-sans">
                  Rekap EOD dikirim otomatis ke Telegram #briefing.
                </p>
              </div>
            </div>
          </Link>

          {/* 2. Ciel Learn (Sorted Ascending Due Date) */}
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Ciel Learn</h2>
              <span className="px-2.5 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-mono">
                Urut Due Date
              </span>
            </div>
            <div className="space-y-2.5">
              {data.learnSummary.map((c) => {
                const pct = Math.min(
                  100,
                  Math.round((c.completedCount / Math.max(1, c.totalCount)) * 100)
                );
                return (
                  <Link
                    key={c.slug}
                    href={`/learn?slug=${encodeURIComponent(c.slug)}`}
                    className="block rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 hover:border-[var(--border-default)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="truncate">{c.title}</span>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--amber)]">
                        Due: {c.dueDate}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--amber)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono">
                      <span>
                        {c.completedCount}/{c.totalCount} materi · {pct}%
                      </span>
                      {c.voiceDrillNextPhase ? (
                        <span className="text-[var(--amber)]">Voice: Next Phase</span>
                      ) : (
                        <span>Saku Catatan .md</span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* 3. Diablo Finance (Live Parity: Safe to Spend, Quota Progress, Debts) */}
          <Link
            href="/finance"
            className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] hover:border-[var(--border-default)] transition-colors block"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold">Diablo Finance</h2>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {data.finance.paydayLabel}
              </span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">Boleh Dipakai Hari Ini</div>
            <div className="text-2xl font-bold tabular-nums mt-0.5">
              Rp {data.finance.safeToSpendDaily.toLocaleString("id-ID")}
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>
                  Keluar Rp {data.finance.spentToday.toLocaleString("id-ID")}
                </span>
                <span className="text-[var(--text-muted)]">
                  Jatah Rp {data.finance.dailyQuota.toLocaleString("id-ID")} ({data.finance.usedPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--amber)]"
                  style={{ width: `${data.finance.usedPct}%` }}
                />
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap gap-2">
              {data.finance.debtsSummary.map((d) => (
                <span
                  key={d.label}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono border ${
                    d.amount >= 0
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                      : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                  }`}
                >
                  {d.label} {d.amount >= 0 ? "+" : "-"}Rp{" "}
                  {Math.abs(Math.round(d.amount / 1000))}rb
                </span>
              ))}
            </div>
          </Link>

          {/* 4. Task & Kanban (Personal Tracking: Kantor, Project, Learn, Personal, Deadline) */}
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Task &amp; Kanban</h2>
              <Link
                href="/board"
                className="text-xs font-semibold text-[var(--amber)] hover:underline"
              >
                Buka Board -&gt;
              </Link>
            </div>
            <div className="space-y-2">
              {data.tasks.slice(0, 4).map((t) => (
                <Link
                  key={t.id}
                  href="/board"
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs hover:border-[var(--border-default)]"
                >
                  <span className="truncate font-medium">{t.title}</span>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--text-secondary)]">
                    {CAT_BADGE[t.category] || t.category}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* 5. Habit Reset & Sholat (1-Tap Check-in + /craving) */}
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Habit Reset &amp; Sholat</h2>
              <Link
                href="/health#craving"
                className="px-2.5 py-1 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-[11px] font-mono font-semibold"
              >
                /craving 3m
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {data.habits.prayers.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleTogglePrayer(p.name)}
                  className={`rounded-xl py-1.5 px-1 text-center text-[11px] border cursor-pointer transition-colors ${
                    p.checkedIn
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  <div>{p.shortLabel}</div>
                  <div className="font-mono text-[10px]">{p.hhmm}</div>
                </button>
              ))}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2">
                <span>
                  Rokok{" "}
                  <strong className="tabular-nums">
                    {data.habits.smokingToday}/{data.habits.smokingQuota} btg
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleHabitTap("smoking_plus")}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer"
                >
                  +1 btg
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2">
                <span>
                  BAB Tanpa HP ({data.habits.babCleanDays}/7) · Scroll ({data.habits.scrollCleanDays}/7)
                </span>
                <button
                  type="button"
                  onClick={() => handleHabitTap("bab_clean")}
                  className="px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-[11px] font-semibold cursor-pointer"
                >
                  v Bersih
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2">
                <span>
                  Tidur ({sleepHours}j {sleepMins}m)
                </span>
                <button
                  type="button"
                  onClick={() => handleHabitTap("sleep_clean")}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer"
                >
                  Tidur
                </button>
              </div>
            </div>
          </section>

          {/* 6. Agenda & Deadline (Free Tagging: Game, Bioskop, Marathon, Event) */}
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Agenda &amp; Deadline</h2>
              <button
                type="button"
                onClick={() => setAddingAgenda((v) => !v)}
                className="px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
              >
                + Tambah
              </button>
            </div>

            {addingAgenda ? (
              <form onSubmit={handleAddAgenda} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={agendaTitle}
                  onChange={(e) => setAgendaTitle(e.target.value)}
                  placeholder="Nama agenda/event..."
                  className="flex-1 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-1.5 text-xs"
                />
                <select
                  value={agendaTag}
                  onChange={(e) => setAgendaTag(e.target.value)}
                  className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2 py-1.5 text-xs"
                >
                  <option value="Game">Game</option>
                  <option value="Bioskop">Bioskop</option>
                  <option value="Marathon">Marathon</option>
                  <option value="Event">Event</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                >
                  Simpan
                </button>
              </form>
            ) : null}

            <div className="space-y-2">
              {data.agendas.slice(0, 4).map((ag) => (
                <div
                  key={ag.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{ag.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Tag: {ag.tag} {ag.note ? `· ${ag.note}` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono">
                    {ag.tag}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Quick Log Modal */}
      {quickModalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Cepat via Ciel"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Catat Cepat via Ciel</h3>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="px-2.5 py-1 rounded-full bg-[var(--inset)] text-xs cursor-pointer"
              >
                Tutup (Esc)
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Satu input natural — otomatis mendeteksi preset makan TKPI atau cross-log ke Diablo Finance.
            </p>
            <form
              onSubmit={(e) => handleQuickChat(e, quickInput)}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Contoh: Makan siang ayam bakar dada + kangkung 25k pakai BNI"
                className="w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 text-sm focus:outline-none focus:border-[var(--amber)]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuickModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-default)] text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                >
                  Kirim ke Ciel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
