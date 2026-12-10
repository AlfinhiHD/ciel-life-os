"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CielShell } from "./CielShell";
import { EmptyState } from "./EmptyState";
import { MimikyuDatePicker } from "./MimikyuDatePicker";
import { PaceRing } from "./PaceRing";
import { resolveTimeTheme } from "@/lib/time-theme";
import type {
  DashboardSnapshot,
  TaskCategory,
  WidgetId,
  WidgetLayoutItem,
} from "@/lib/types";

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

const WIDGET_LABELS: Record<WidgetId, string> = {
  calories: "Calories Taken (Base + Strava + Net)",
  learn: "Ciel Learn (Urut Due Date)",
  finance: "Diablo Finance & Utang",
  kanban: "Task & Kanban",
  habits: "Habit Reset & Sholat + /craving",
  agenda: "Agenda & Deadline",
};

const DEFAULT_WIDGETS: WidgetLayoutItem[] = [
  { id: "calories", visible: true },
  { id: "learn", visible: true },
  { id: "finance", visible: true },
  { id: "kanban", visible: true },
  { id: "habits", visible: true },
  { id: "agenda", visible: true },
];

type QuickTab = "kas" | "makan" | "habit" | "kanban";

export function HomeDashboardClient({ initialData }: HomeDashboardClientProps) {
  const [data, setData] = useState<DashboardSnapshot>(initialData);
  const [mood, setMood] = useState<"caring" | "tsundere">(initialData.user.stageMood);
  const [parallaxMode, setParallaxMode] = useState(false);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [chatInput, setChatInput] = useState("");
  const [chatReply, setChatReply] = useState(initialData.stageQuote);
  const [sendingChat, setSendingChat] = useState(false);

  const [widgets, setWidgets] = useState<WidgetLayoutItem[]>(
    initialData.widgetLayout && initialData.widgetLayout.length > 0
      ? initialData.widgetLayout
      : DEFAULT_WIDGETS
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [addingAgenda, setAddingAgenda] = useState(false);
  const [agendaTitle, setAgendaTitle] = useState("");
  const [agendaTag, setAgendaTag] = useState("Game");

  // Enhanced 4-tab Quick Log modal
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<QuickTab>("kas");
  const [quickInput, setQuickInput] = useState("");
  const [quickWallet, setQuickWallet] = useState("BNI (Harian)");
  const [quickTaskCat, setQuickTaskCat] = useState<TaskCategory>("Kantor");
  const [quickTaskDue, setQuickTaskDue] = useState("");
  const [quickImageB64, setQuickImageB64] = useState("");
  const [quickImageMime, setQuickImageMime] = useState("image/jpeg");
  const [statusToast, setStatusToast] = useState("");

  const phase = resolveTimeTheme(data.user.timeTheme);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setQuickModalOpen(false);
        setAddingAgenda(false);
        setCustomizeOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function flash(msg: string) {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(""), 3200);
  }

  async function persistWidgets(next: WidgetLayoutItem[]) {
    setWidgets(next);
    await fetch("/api/widgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ widgets: next }),
    }).catch(() => {});
  }

  function moveWidget(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [picked] = next.splice(idx, 1);
    next.splice(target, 0, picked);
    persistWidgets(next);
  }

  async function handleQuickChat(e: React.FormEvent, textOverride?: string) {
    e.preventDefault();
    const text = (textOverride ?? chatInput).trim();
    if (!text && !quickImageB64) return;
    setSendingChat(true);
    try {
      if (quickModalOpen && quickTab === "makan") {
        const res = await fetch("/api/scan-meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            imageBase64: quickImageB64 || undefined,
            imageMimeType: quickImageMime,
            saveToLog: true,
          }),
        });
        const json = (await res.json()) as {
          estimate?: { title: string; calories: number; proteinG: number };
        };
        if (json.estimate) {
          setData((prev) => ({
            ...prev,
            calories: {
              ...prev.calories,
              caloriesIn: prev.calories.caloriesIn + json.estimate!.calories,
              proteinG: Math.round(prev.calories.proteinG + json.estimate!.proteinG),
              netDelta: prev.calories.netDelta + json.estimate!.calories,
            },
          }));
          setChatReply(
            `"${json.estimate.title} (~${json.estimate.calories} kcal, P ${json.estimate.proteinG}g) udah kucatat ke health.food_logs ya!"`
          );
          flash(`Makan dicatat: +${json.estimate.calories} kcal`);
        }
      } else if (quickModalOpen && quickTab === "kanban") {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: text,
            category: quickTaskCat,
            status: "focus",
            dueDate: quickTaskDue || null,
          }),
        });
        const json = (await res.json()) as { task?: DashboardSnapshot["tasks"][number] };
        if (json.task) {
          setData((prev) => ({ ...prev, tasks: [json.task!, ...prev.tasks] }));
          flash(`Task [${quickTaskCat}] ditambahkan ke Fokus.`);
        }
      } else if (quickModalOpen && quickTab === "habit") {
        await handleHabitTap("bab_clean");
      } else {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: quickModalOpen && quickTab === "kas" ? "finance" : "general",
            text: quickModalOpen && quickTab === "kas" ? `${text} (${quickWallet})` : text,
          }),
        });
        const json = (await res.json()) as {
          cielMessage?: { body?: string };
          softQuotaWarning?: string;
        };
        if (json.cielMessage?.body) setChatReply(`"${json.cielMessage.body}"`);
        if (json.softQuotaWarning) flash(json.softQuotaWarning);
      }
      setChatInput("");
      setQuickInput("");
      setQuickTaskDue("");
      setQuickImageB64("");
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
          habits: {
            ...prev.habits,
            sleepMinutes: Math.max(420, prev.habits.sleepMinutes),
          },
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

  async function handleTogglePrayer(
    name: DashboardSnapshot["habits"]["prayers"][number]["name"]
  ) {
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

  function renderWidget(id: WidgetId) {
    if (id === "calories") {
      return (
        <Link
          key={id}
          href="/health"
          className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] hover:border-[var(--border-default)] transition-colors flex flex-col justify-between"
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
              variant="segmented"
              size={120}
              ratio={
                data.calories.caloriesIn / Math.max(1, data.calories.baselineTdee)
              }
              valueLabel={data.calories.caloriesIn.toLocaleString("id-ID")}
              subLabel="kcal masuk"
            />
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex justify-between font-mono">
                <span className="text-[var(--text-muted)]">Baseline (Non-Sport)</span>
                <span className="font-semibold tabular-nums">
                  {data.calories.baselineTdee.toLocaleString("id-ID")} kcal
                </span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-[var(--text-muted)]">Strava Sport Burn</span>
                <span className="text-[var(--sage)] font-semibold tabular-nums">
                  -{data.calories.stravaBurn} kcal
                </span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-[var(--text-muted)]">Est. Net Defisit</span>
                <span className="font-bold text-[var(--amber)] tabular-nums">
                  {data.calories.netDelta} kcal
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] pt-1">
                Laporan EOD otomatis dikirim ke Telegram #briefing.
              </p>
            </div>
          </div>
        </Link>
      );
    }

    if (id === "learn") {
      return (
        <section
          key={id}
          className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold">Ciel Learn</h2>
            <span className="px-2.5 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-mono">
              Urut Due Date
            </span>
          </div>
          {data.learnSummary.length === 0 ? (
            <EmptyState
              compact
              title="Belum ada kursus aktif"
              description="Buka Learn Studio untuk mulai materi dari ciel-learn."
              actionLabel="Buka /learn"
              actionHref="/learn"
            />
          ) : (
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
                        <span className="text-[var(--amber)]">Lanjut Baca -&gt;</span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    if (id === "finance") {
      return (
        <Link
          key={id}
          href="/finance"
          className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] hover:border-[var(--border-default)] transition-colors flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold">Diablo Finance</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--sage)]">
                {data.finance.paydayLabel} · Aman
              </span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">Boleh Dipakai Hari Ini</div>
            <div className="text-2xl font-bold tabular-nums mt-0.5">
              Rp {data.finance.safeToSpendDaily.toLocaleString("id-ID")}
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>Keluar Rp {data.finance.spentToday.toLocaleString("id-ID")}</span>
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
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--text-muted)] mb-1.5">
              Pengingat Utang &amp; Piutang
            </div>
            <div className="flex flex-wrap gap-2">
              {data.finance.debtsSummary.length === 0 ? (
                <span className="text-[11px] font-mono text-[var(--sage)]">
                  Bersih — tidak ada utang/piutang terbuka.
                </span>
              ) : (
                data.finance.debtsSummary.map((d) => (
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
                ))
              )}
            </div>
          </div>
        </Link>
      );
    }

    if (id === "kanban") {
      return (
        <section
          key={id}
          className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold">Task &amp; Kanban</h2>
            <Link
              href="/board"
              className="text-xs font-semibold text-[var(--amber)] hover:underline"
            >
              Buka Board -&gt;
            </Link>
          </div>
          {data.tasks.length === 0 ? (
            <EmptyState
              compact
              title="Belum ada task aktif"
              description="Catat tugas Kantor, Project Mandiri, atau Learn di papan Kanbanmu."
              actionLabel="+ Tambah Task"
              onAction={() => {
                setQuickTab("kanban");
                setQuickModalOpen(true);
              }}
            />
          ) : (
            <div className="space-y-2">
              {data.tasks.slice(0, 4).map((t) => (
                <Link
                  key={t.id}
                  href="/board"
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs hover:border-[var(--border-default)]"
                >
                  <span className="truncate font-medium">{t.title}</span>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--amber)]">
                    {CAT_BADGE[t.category] || t.category}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (id === "habits") {
      return (
        <section
          key={id}
          className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] space-y-3"
        >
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
                Rokok Tapering{" "}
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
                Tidur Tepat ({sleepHours}j {sleepMins}m)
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
      );
    }

    return (
      <section
        key={id}
        className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] flex flex-col justify-between"
      >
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

        {data.agendas.length === 0 ? (
          <EmptyState
            compact
            title="Belum ada agenda mendatang"
            description="Pasang pengingat event Game, Bioskop, atau Marathon ber-tag agar terpantau di #briefing."
            actionLabel="+ Tambah Agenda"
            onAction={() => setAddingAgenda(true)}
          />
        ) : (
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
        )}
      </section>
    );
  }

  return (
    <CielShell isDemo={data.isDemo} initialTheme={data.user.timeTheme}>
      {/* Top Header (V7 FigCraft 3-Pill Parity) */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {phase.greeting}, {data.user.displayName}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Daily Score {data.dailyScore}/100 · Mirror 2-arah Telegram Ciel HQ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {statusToast ? (
            <span className="px-3 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-medium">
              {statusToast}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
          >
            Customize Widget +
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)]">
            <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
            {phase.label}
          </span>
          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
          >
            + Catat
          </button>
        </div>
      </header>

      {/* Customize Widget Drawer */}
      {customizeOpen ? (
        <section className="mb-5 rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] p-5 space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">Customize Widget Home</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Tampilkan/sembunyikan atau geser urutan widget sesuai prioritasmu (disimpan ke life.widget_layouts).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              className="px-3 py-1 rounded-full bg-[var(--inset)] text-xs cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs"
              >
                <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={w.visible}
                    onChange={() => {
                      const next = widgets.map((it) =>
                        it.id === w.id ? { ...it, visible: !it.visible } : it
                      );
                      persistWidgets(next);
                    }}
                  />
                  <span className="truncate font-medium">{WIDGET_LABELS[w.id]}</span>
                </label>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, -1)}
                    aria-label="Geser naik"
                    className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)] cursor-pointer"
                  >
                    ^
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, 1)}
                    aria-label="Geser turun"
                    className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)] cursor-pointer"
                  >
                    v
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Main Split Bento: Left Living Stage + Right Dynamic Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-4 rounded-[28px] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)]">
          <div
            onMouseMove={(e) => {
              if (!parallaxMode) return;
              const r = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - r.left) / r.width - 0.5) * 14;
              const y = ((e.clientY - r.top) / r.height - 0.5) * 10;
              setMouseOffset({ x, y });
            }}
            onMouseLeave={() => setMouseOffset({ x: 0, y: 0 })}
            className="relative h-[320px] md:h-[360px] overflow-hidden bg-[var(--inset)]"
          >
            {parallaxMode ? (
              <>
                <img
                  src="/assets/bg-daylight-room.png"
                  alt="Ruang Kerja Kosong"
                  style={{
                    transform: `translate(${-mouseOffset.x * 0.6}px, ${-mouseOffset.y * 0.6}px) scale(1.08)`,
                    filter:
                      phase.key === "night"
                        ? "brightness(0.45) contrast(1.08)"
                        : phase.key === "sunset"
                          ? "brightness(0.68) sepia(0.28)"
                          : "none",
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-150"
                />
                <img
                  src="/assets/ciel-cutout.png"
                  alt="Ciel 2.5D Cutout"
                  style={{
                    transform: `translate(${mouseOffset.x}px, ${mouseOffset.y}px)`,
                  }}
                  className="ciel-stage-breathe relative z-10 w-full h-full object-contain object-bottom pt-3 select-none transition-transform duration-150"
                />
              </>
            ) : (
              <img
                src={phase.backdropSrc}
                alt={`Ciel Stage ${phase.label}`}
                className="ciel-stage-breathe w-full h-full object-cover object-top select-none"
              />
            )}

            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setParallaxMode((v) => !v)}
                className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] text-white font-medium border border-white/15 cursor-pointer"
              >
                {parallaxMode ? "2.5D Cutout: ON" : "Live Stage · Text"}
              </button>
              <div className="flex rounded-full bg-black/60 p-0.5 backdrop-blur-md border border-white/15">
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
                Gemini 3.x Free + Mirror Ciel HQ (0 MB Media DB)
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

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {widgets.filter((w) => w.visible).map((w) => renderWidget(w.id))}
        </div>
      </div>

      {/* 4-Tab Quick Log Modal */}
      {quickModalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Cepat via Ciel"
        >
          <div className="w-full max-w-xl rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Catat Cepat via Ciel</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Pilih tab aksi, foto makanan TKPI (0 MB DB via telegram_file_id), atau task Kanban.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="px-2.5 py-1 rounded-full bg-[var(--inset)] text-xs cursor-pointer"
              >
                X (Esc)
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "kas", label: "Kas / Cross-Log" },
                  { id: "makan", label: "Makan TKPI" },
                  { id: "habit", label: "Rokok / Habit" },
                  { id: "kanban", label: "Kanban Task" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuickTab(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    quickTab === t.id
                      ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                      : "bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-secondary)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => handleQuickChat(e, quickInput)}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder={
                  quickTab === "makan"
                    ? "Ketik makanan (mis: nasi 150g + ayam bakar dada) atau upload foto di bawah..."
                    : quickTab === "kanban"
                      ? "Judul task Kantor / Project / Learn..."
                      : "Contoh: Makan siang ayam bakar dada 25k pakai BNI"
                }
                className="w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 text-sm focus:outline-none focus:border-[var(--amber)]"
              />

              {quickTab === "kas" ? (
                <div className="flex flex-wrap gap-1.5">
                  {["BNI (Harian)", "Saqu Utama", "ShopeePay", "SPayLater"].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setQuickWallet(w)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                        quickWallet === w
                          ? "border-[var(--amber)] text-[var(--amber)] bg-[var(--amber-tint)]"
                          : "border-[var(--border-subtle)] bg-[var(--inset)]"
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              ) : null}

              {quickTab === "kanban" ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(["Kantor", "Project", "Learn", "Personal", "Deadline"] as const).map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setQuickTaskCat(cat)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                            quickTaskCat === cat
                              ? "border-[var(--amber)] text-[var(--amber)] bg-[var(--amber-tint)]"
                              : "border-[var(--border-subtle)] bg-[var(--inset)]"
                          }`}
                        >
                          {cat}
                        </button>
                      )
                    )}
                  </div>
                  <MimikyuDatePicker
                    value={quickTaskDue}
                    onChange={setQuickTaskDue}
                    placeholder="Due Date"
                  />
                </div>
              ) : null}

              {quickTab === "makan" ? (
                <label className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2.5 text-xs cursor-pointer">
                  <span>
                    {quickImageB64
                      ? "Foto piring siap dianalisis Gemini Vision (TG file_id)"
                      : "Upload Foto Piring / Label Gizi (opsional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setQuickImageMime(f.type || "image/jpeg");
                      const reader = new FileReader();
                      reader.onload = () => setQuickImageB64(String(reader.result || ""));
                      reader.readAsDataURL(f);
                    }}
                  />
                  <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] font-semibold">
                    Pilih Foto
                  </span>
                </label>
              ) : null}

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
                  disabled={sendingChat}
                  className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                >
                  {sendingChat ? "Memproses..." : "Simpan Catatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
