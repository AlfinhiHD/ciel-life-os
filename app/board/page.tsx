"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { showCielToast } from "@/components/CielToast";
import { EmptyState } from "@/components/EmptyState";
import { MimikyuDatePicker } from "@/components/MimikyuDatePicker";
import { usePomodoro } from "@/components/PomodoroProvider";
import { ScrollTabs } from "@/components/ScrollTabs";
import type { TaskCategory, TaskRecord, TaskStatus } from "@/lib/types";

const CATEGORIES: Array<"Semua" | TaskCategory> = [
  "Semua",
  "Kantor",
  "Project",
  "Learn",
  "Personal",
  "Deadline",
];

const COLUMNS: Array<{ status: TaskStatus; title: string; shortTitle: string }> = [
  { status: "backlog", title: "Backlog / Hari Ini", shortTitle: "Backlog" },
  { status: "focus", title: "Fokus Sekarang", shortTitle: "Fokus" },
  { status: "review", title: "Review", shortTitle: "Review" },
  { status: "done", title: "Selesai", shortTitle: "Selesai" },
];

const NEXT_STATUS: Record<TaskStatus, { status: TaskStatus; label: string }> = {
  backlog: { status: "focus", label: "Fokus" },
  focus: { status: "review", label: "Review" },
  review: { status: "done", label: "Selesai" },
  done: { status: "backlog", label: "Backlog" },
};

function getTaskProgressPct(task: TaskRecord): number {
  if (task.status === "done") return 100;
  if (task.checklist.length > 0) {
    const done = task.checklist.filter((c) => c.done).length;
    return Math.round((done / task.checklist.length) * 100);
  }
  if (task.status === "review") return 75;
  if (task.status === "focus") return 50;
  return 20;
}

function buildBoardAdvisorSummary(visibleTasks: TaskRecord[]): string {
  if (visibleTasks.length === 0) {
    return "Ciel: Belum ada task di filter ini. Tambah tugas baru atau pilih kategori lain.";
  }
  const focusTasks = visibleTasks.filter((t) => t.status === "focus");
  const backlogTasks = visibleTasks.filter((t) => t.status === "backlog");
  const reviewTasks = visibleTasks.filter((t) => t.status === "review");
  const doneTasks = visibleTasks.filter((t) => t.status === "done");

  if (focusTasks.length > 0) {
    const cats = Array.from(new Set(focusTasks.map((t) => t.category)))
      .slice(0, 2)
      .join(" & ");
    const nextHint = backlogTasks[0]
      ? `lalu lanjut ${backlogTasks[0].category === "Learn" ? "modul belajar" : backlogTasks[0].title}.`
      : reviewTasks.length > 0
      ? `lalu tuntaskan ${reviewTasks.length} task di Review.`
      : "biar target hari ini beres.";
    return `Ciel: Selesaikan ${focusTasks.length} task ${cats} di Fokus Sekarang dulu, ${nextHint}`;
  }
  if (backlogTasks.length > 0) {
    return `Ciel: Fokus Sekarang kosong — geser 1–2 dari ${backlogTasks.length} task backlog untuk diprioritaskan.`;
  }
  if (reviewTasks.length > 0) {
    return `Ciel: Tinggal ${reviewTasks.length} task di Review yang siap ditandai selesai.`;
  }
  return `Ciel: Semua ${doneTasks.length} task sudah selesai. Siap tambah target berikutnya.`;
}

function buildModalDefaultQuote(task: TaskRecord): string {
  const remaining = task.checklist.filter((c) => !c.done).length;
  if (task.status === "done") {
    return `"${task.title}" sudah beres! Lanjut ke prioritas berikutnya.`;
  }
  if (remaining > 0) {
    return `Tinggal ${remaining} langkah lagi! Sikat sekarang biar task ini cepat beres.`;
  }
  return `Klik Minta Saran kalau butuh breakdown langkah cepat untuk "${task.title}".`;
}

interface TaskCardProps {
  task: TaskRecord;
  isFocusColumn: boolean;
  onOpen: (task: TaskRecord) => void;
  onMove: (task: TaskRecord, status: TaskStatus) => void;
  onStartFocus?: (task: TaskRecord) => void;
  hideAvatarOnMobile?: boolean;
}

function TaskCard({
  task,
  isFocusColumn,
  onOpen,
  onMove,
  onStartFocus,
  hideAvatarOnMobile = false,
}: TaskCardProps) {
  const progressPct = getTaskProgressPct(task);
  const subtitle =
    task.description || (task.dueDate ? `Due ${task.dueDate}` : "");

  return (
    <article
      onClick={() => onOpen(task)}
      className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] p-3 space-y-2 cursor-pointer transition-colors motion-reduce:transition-none group"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
            isFocusColumn
              ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
              : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
          }`}
        >
          {task.category}
        </span>

        <img
          src="/assets/ciel-avatar.png"
          alt="Ciel"
          className={`w-5 h-5 rounded-full object-cover shrink-0 border ${
            hideAvatarOnMobile ? "hidden md:block " : ""
          }${
            isFocusColumn
              ? "border-[var(--amber)]"
              : "border-[var(--border-default)] opacity-75 group-hover:opacity-100"
          }`}
        />
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(task);
        }}
        className="block w-full text-left text-sm font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--amber)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] rounded cursor-pointer transition-colors motion-reduce:transition-none"
      >
        {task.title}
      </button>

      {subtitle ? (
        <p className="text-[11px] text-[var(--text-muted)] truncate">
          {subtitle}
        </p>
      ) : null}

      <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--amber)] transition-all motion-reduce:transition-none"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-1 pt-0.5 md:pt-0 md:max-h-0 md:overflow-hidden md:opacity-0 md:group-hover:max-h-12 md:group-hover:pt-1 md:group-hover:opacity-100 md:group-focus-within:max-h-12 md:group-focus-within:pt-1 md:group-focus-within:opacity-100 transition-all motion-reduce:transition-none">
        {task.status !== "done" && onStartFocus ? (
          <button
            type="button"
            data-pomodoro-trigger="true"
            onClick={(e) => {
              e.stopPropagation();
              onStartFocus(task);
            }}
            title={`Mulai sesi fokus untuk ${task.title}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] hover:border-[var(--amber)] text-[10px] font-semibold text-[var(--amber)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] cursor-pointer transition-colors motion-reduce:transition-none"
          >
            <Timer className="w-2.5 h-2.5" aria-hidden="true" />
            <span>Fokus</span>
          </button>
        ) : null}
        {COLUMNS.filter((c) => c.status !== task.status).map((dest) => (
          <button
            key={dest.status}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMove(task, dest.status);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] cursor-pointer transition-colors motion-reduce:transition-none"
          >
            <ArrowRight className="w-2.5 h-2.5 text-[var(--amber)]" aria-hidden="true" />
            <span>{dest.shortTitle}</span>
          </button>
        ))}
      </div>
    </article>
  );
}

export default function BoardPage() {
  const pomodoro = usePomodoro();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [filter, setFilter] = useState<"Semua" | TaskCategory>("Semua");
  const [mobileColumn, setMobileColumn] = useState<TaskStatus | "all">("focus");

  const [composerOpen, setComposerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCat, setNewCat] = useState<TaskCategory>("Kantor");
  const [newStatus, setNewStatus] = useState<TaskStatus>("backlog");
  const [newDue, setNewDue] = useState("");
  const [creating, setCreating] = useState(false);

  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [newCheckItem, setNewCheckItem] = useState("");
  const [advisorReply, setAdvisorReply] = useState("");
  const [advisorError, setAdvisorError] = useState("");
  const [askingCiel, setAskingCiel] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/tasks");
      if (!res.ok) {
        throw new Error(`Gagal memuat task (${res.status}).`);
      }
      const json = (await res.json()) as { tasks?: TaskRecord[] };
      setTasks(json.tasks || []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal terhubung ke server task."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (selectedTask) {
        if (!deletingTask) setSelectedTask(null);
        return;
      }
      if (composerOpen) {
        setComposerOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedTask, composerOpen, deletingTask]);

  async function persistTask(updated: TaskRecord) {
    const previousTasks = tasks;
    const previousSelected = selectedTask;
    setActionError("");
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask((cur) => (cur?.id === updated.id ? updated : cur));

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        throw new Error(`Gagal menyimpan perubahan (${res.status}).`);
      }
      if (updated.status === "done") {
        showCielToast(`Task "${updated.title}" selesai!`);
      } else {
        showCielToast(`Perubahan task "${updated.title}" disimpan.`);
      }
    } catch (err) {
      setTasks(previousTasks);
      setSelectedTask(previousSelected);
      const errMsg = err instanceof Error ? err.message : "Gagal menyimpan perubahan task.";
      setActionError(errMsg);
      showCielToast({ message: errMsg, tone: "coral" });
    }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    setActionError("");

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          category: newCat,
          status: newStatus,
          dueDate: newDue || null,
        }),
      });
      if (!res.ok) {
        throw new Error(`Gagal menambah task (${res.status}).`);
      }
      const json = (await res.json()) as { task?: TaskRecord };
      if (json.task) {
        setTasks((prev) => [json.task!, ...prev]);
        if (filter !== "Semua" && filter !== json.task.category) {
          setFilter("Semua");
        }
        if (mobileColumn !== "all" && mobileColumn !== json.task.status) {
          setMobileColumn(json.task.status);
        }
      }
      setNewTitle("");
      setNewDesc("");
      setNewDue("");
      setComposerOpen(false);
      showCielToast(`Task "${json.task?.title || newTitle.trim()}" ditambahkan!`);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Gagal membuat task baru.";
      setActionError(errMsg);
      showCielToast({ message: errMsg, tone: "coral" });
    } finally {
      setCreating(false);
    }
  }

  async function askCielTaskAdvisor(task: TaskRecord) {
    setAskingCiel(true);
    setAdvisorReply("");
    setAdvisorError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "briefing",
          text: `Bantu pecah langkah cepat untuk task [${task.category}]: "${task.title}" (${task.description})`,
          byokGeminiKey:
            window.localStorage.getItem("ciel_byok_gemini") || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Advisor tidak merespons (${res.status}).`);
      }
      const json = (await res.json()) as { cielMessage?: { body?: string } };
      if (json.cielMessage?.body) {
        setAdvisorReply(json.cielMessage.body);
      } else {
        setAdvisorError("Ciel belum memberikan saran untuk task ini.");
      }
    } catch (err) {
      setAdvisorError(
        err instanceof Error ? err.message : "Gagal menghubungi Ciel Advisor."
      );
    } finally {
      setAskingCiel(false);
    }
  }

  async function handleDeleteTask(task: TaskRecord) {
    if (deletingTask) return;
    setDeletingTask(true);
    setActionError("");
    try {
      const res = await fetch(
        `/api/tasks?id=${encodeURIComponent(task.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        throw new Error(`Gagal menghapus task (${res.status}).`);
      }
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      setSelectedTask(null);
      showCielToast({ message: `Task "${task.title}" dihapus.`, tone: "amber" });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Gagal menghapus task.";
      setActionError(errMsg);
      showCielToast({ message: errMsg, tone: "coral" });
      setSelectedTask(null);
    } finally {
      setDeletingTask(false);
    }
  }

  function openTaskModal(task: TaskRecord) {
    setSelectedTask(task);
    setAdvisorReply("");
    setAdvisorError("");
    setNewCheckItem("");
  }

  const visibleTasks =
    filter === "Semua" ? tasks : tasks.filter((t) => t.category === filter);
  const focusCount = visibleTasks.filter((t) => t.status === "focus").length;
  const advisorSummary = buildBoardAdvisorSummary(visibleTasks);

  const mobileItems =
    mobileColumn === "all"
      ? visibleTasks
      : visibleTasks.filter((t) => t.status === mobileColumn);

  const selectedColumnMeta = selectedTask
    ? COLUMNS.find((c) => c.status === selectedTask.status) || COLUMNS[0]
    : null;

  return (
    <CielShell>
      {/* Desktop Header (16_Kanban_Board_Night.png) */}
      <header className="hidden md:flex mb-3 flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Task &amp; Kanban Board
        </h1>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter kategori task"
        >
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilter(c)}
              aria-pressed={filter === c}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                filter === c
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)] hover:text-[var(--text-primary)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          aria-expanded={composerOpen}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)] transition-opacity motion-reduce:transition-none"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Tugas Baru</span>
        </button>
      </header>

      {/* Mobile Compact Header (34_Mobile_Kanban.png) */}
      <header className="flex md:hidden mb-3 items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className="w-9 h-9 rounded-full object-cover border border-[var(--amber)] shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight truncate text-[var(--text-primary)]">
              Task &amp; Kanban
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Alfin · Ciel HQ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileColumn("focus")}
            className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-bold tabular-nums cursor-pointer"
          >
            <span className="text-[var(--amber)]">{focusCount}</span>{" "}
            <span className="text-[var(--text-primary)]">Fokus</span>
          </button>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            aria-label="Tambah tugas baru"
            aria-expanded={composerOpen}
            className="w-8 h-8 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Sleek Toggleable Task Composer */}
      {composerOpen ? (
        <form
          onSubmit={handleAddTask}
          className="mb-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--amber-border)] p-3.5 space-y-2.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--amber)]">
              Tambah Tugas Baru
            </span>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Tutup form tugas baru"
              className="w-6 h-6 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              type="text"
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Judul task kantor, project mandiri, atau belajar..."
              className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Catatan singkat / target (opsional)"
              className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Kategori task"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as TaskCategory)}
                className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
              >
                {CATEGORIES.slice(1).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Kolom awal task"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
              >
                {COLUMNS.map((col) => (
                  <option key={col.status} value={col.status}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <MimikyuDatePicker
                value={newDue}
                onChange={setNewDue}
                placeholder="Due Date"
              />
              <button
                type="submit"
                disabled={creating || !newTitle.trim()}
                className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {creating ? "Menyimpan..." : "Simpan Task"}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Desktop Ciel Board Advisor Strip */}
      <div className="hidden md:flex mb-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--amber-border)] px-3.5 py-2.5 items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className="w-8 h-8 rounded-full object-cover border border-[var(--amber)] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)] truncate">
              {advisorSummary}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Tracking bebas: tugas kantor, side-project mandiri, backlog belajar, &amp; deadline.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/learn?notes=1"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors motion-reduce:transition-none"
          >
            <span>Catatan .md</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
            <span>Gemini Advisor · Text</span>
          </span>
        </div>
      </div>

      {/* Mobile Ciel Advisor & Filter Card (34_Mobile_Kanban.png) */}
      <div className="md:hidden mb-3 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
        <p className="text-sm font-bold leading-snug text-[var(--text-primary)]">
          {advisorSummary}
        </p>

        <ScrollTabs fadeColor="var(--surface)" className="gap-1.5">
          {(
            [
              { status: "focus", label: "Fokus Sekarang" },
              { status: "backlog", label: "Backlog" },
              { status: "review", label: "Review" },
              { status: "done", label: "Selesai" },
              { status: "all", label: "Semua" },
            ] as const
          ).map((tab) => {
            const count =
              tab.status === "all"
                ? visibleTasks.length
                : visibleTasks.filter((t) => t.status === tab.status).length;
            const active = mobileColumn === tab.status;
            return (
              <button
                key={tab.status}
                type="button"
                onClick={() => setMobileColumn(tab.status)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                    : "bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </ScrollTabs>

        <ScrollTabs fadeColor="var(--surface)" className="gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilter(c)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                filter === c
                  ? "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]"
                  : "bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
              }`}
            >
              {c}
            </button>
          ))}
        </ScrollTabs>
      </div>

      {/* Inline Action / Load Error Banner */}
      {actionError ? (
        <div
          role="alert"
          className="mb-3 rounded-xl bg-[var(--coral-tint)] border border-[var(--coral-border)] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[var(--coral)]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError("")}
            aria-label="Tutup pesan error"
            className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Loading / Error State */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {COLUMNS.map((col) => (
            <div
              key={col.status}
              className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 md:min-h-[540px] flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {col.title}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] text-[11px] font-mono text-[var(--text-muted)]">
                  ...
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 h-24 animate-pulse" />
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 h-24 animate-pulse" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--coral-border)] p-6 text-center space-y-3">
          <AlertCircle
            className="w-6 h-6 text-[var(--coral)] mx-auto"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Gagal memuat Kanban Board
            </p>
            <p className="text-xs text-[var(--text-muted)]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={fetchTasks}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop 4-Column Kanban Grid */}
          <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {COLUMNS.map((col) => {
              const items = visibleTasks.filter((t) => t.status === col.status);
              const isFocus = col.status === "focus";
              return (
                <section
                  key={col.status}
                  className={`rounded-[1.35rem] bg-[var(--surface)] border p-3 md:min-h-[540px] flex flex-col gap-2.5 ${
                    isFocus
                      ? "border-[var(--amber-border)]"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-bold text-[var(--text-primary)]">
                      {col.title}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                        isFocus
                          ? "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]"
                          : "bg-[var(--inset)] text-[var(--text-muted)]"
                      }`}
                    >
                      {items.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {items.length === 0 ? (
                      <EmptyState
                        compact
                        title="Kolom kosong"
                        description="Tambah tugas baru atau pindahkan kartu ke kolom ini."
                      />
                    ) : (
                      items.map((t) => (
                        <TaskCard
                          key={t.id}
                          task={t}
                          isFocusColumn={isFocus}
                          onOpen={openTaskModal}
                          onMove={(task, next) =>
                            persistTask({ ...task, status: next })
                          }
                          onStartFocus={(task) =>
                            pomodoro.startFocusFor({
                              linkedType: "task",
                              linkedId: task.id,
                              label: task.title,
                            })
                          }
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Mobile Stacked Kanban View */}
          <div className="md:hidden space-y-2.5">
            {mobileItems.length === 0 ? (
              <EmptyState
                compact
                title="Belum ada task di kolom ini"
                description="Pilih kolom lain di atas atau tambah tugas baru."
                actionLabel="Lihat Semua"
                onAction={() => setMobileColumn("all")}
              />
            ) : (
              mobileItems.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  isFocusColumn={t.status === "focus"}
                  hideAvatarOnMobile
                  onOpen={openTaskModal}
                  onMove={(task, next) =>
                    persistTask({ ...task, status: next })
                  }
                  onStartFocus={(task) =>
                    pomodoro.startFocusFor({
                      linkedType: "task",
                      linkedId: task.id,
                      label: task.title,
                    })
                  }
                />
              ))
            )}
          </div>
        </>
      )}

      {/* Task Detail Modal (17_Kanban_Task_Detail_Modal.png) */}
      {selectedTask && selectedColumnMeta ? (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTask(null);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Tugas Kanban"
        >
          <div className="w-full max-w-lg rounded-[1.5rem] bg-[var(--surface)] border border-[var(--amber-border)] p-5 space-y-3.5 shadow-2xl my-auto">
            {/* Top row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  {selectedTask.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[11px] font-semibold text-[var(--amber)]">
                  {selectedColumnMeta.title}
                </span>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {selectedTask.status !== "done" ? (
                  <button
                    type="button"
                    data-pomodoro-trigger="true"
                    onClick={() =>
                      pomodoro.startFocusFor({
                        linkedType: "task",
                        linkedId: selectedTask.id,
                        label: selectedTask.title,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] hover:border-[var(--amber)] text-[11px] font-semibold text-[var(--amber)] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  >
                    <Timer className="w-3 h-3" aria-hidden="true" />
                    <span>Fokus</span>
                  </button>
                ) : null}
                <MimikyuDatePicker
                  value={selectedTask.dueDate || ""}
                  onChange={(d) =>
                    persistTask({ ...selectedTask, dueDate: d || null })
                  }
                  placeholder="Atur tenggat"
                />
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  aria-label="Tutup modal detail"
                  className="w-7 h-7 rounded-full bg-[var(--elevated)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Title & Description */}
            <div className="space-y-1">
              <h2 className="text-lg font-bold leading-snug text-[var(--text-primary)]">
                {selectedTask.title}
              </h2>
              {selectedTask.description ? (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {selectedTask.description}
                </p>
              ) : null}
            </div>

            {/* Checklist Langkah */}
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                Checklist Langkah (
                {selectedTask.checklist.filter((c) => c.done).length} /{" "}
                {selectedTask.checklist.length} Selesai)
              </div>

              {selectedTask.checklist.length > 0 ? (
                <div className="space-y-1.5">
                  {selectedTask.checklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center gap-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] px-3 py-2 text-xs cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[var(--amber)]"
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => {
                          const nextList = selectedTask.checklist.map((c) =>
                            c.id === item.id ? { ...c, done: !c.done } : c
                          );
                          persistTask({ ...selectedTask, checklist: nextList });
                        }}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full shrink-0 flex items-center justify-center transition-colors ${
                          item.done
                            ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                            : "border border-[var(--border-default)]"
                        }`}
                      >
                        {item.done ? (
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        ) : null}
                      </span>
                      <span
                        className={
                          item.done
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)] font-semibold"
                        }
                      >
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Belum ada sub-langkah. Tambahkan langkah kecil di bawah.
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCheckItem.trim()) return;
                  const nextList = [
                    ...selectedTask.checklist,
                    {
                      id: `chk_${Date.now()}`,
                      label: newCheckItem.trim(),
                      done: false,
                    },
                  ];
                  persistTask({ ...selectedTask, checklist: nextList });
                  setNewCheckItem("");
                }}
                className="flex gap-2 pt-0.5"
              >
                <input
                  type="text"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  placeholder="Tambah sub-langkah..."
                  className="flex-1 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  + Langkah
                </button>
              </form>
            </div>

            {/* 2-col Info Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-1">
                <div className="text-[11px] font-bold text-[var(--amber)]">
                  Terkait / Link
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {selectedTask.linkedCourseSlug
                    ? `Modul ${selectedTask.linkedCourseSlug}${
                        selectedTask.linkedModuleId
                          ? ` · Bab ${selectedTask.linkedModuleId}`
                          : ""
                      }`
                    : selectedTask.tags.length > 0
                    ? `Tag: ${selectedTask.tags.join(" · ")}`
                    : "Task mandiri — belum tertaut ke modul learn."}
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-1">
                <div className="text-[11px] font-bold text-[var(--text-primary)]">
                  Pengingat Aktif (2-Arah)
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {selectedTask.dueDate
                    ? `Due ${selectedTask.dueDate} · Web Push PWA + Mention Ciel HQ (#${selectedTask.category.toLowerCase()}).`
                    : `Sinkron Ciel HQ aktif (#${selectedTask.category.toLowerCase()}). Atur tenggat untuk alarm Web Push.`}
                </p>
              </div>
            </div>

            {/* Ciel Avatar Quote Box */}
            <div className="rounded-2xl bg-[var(--elevated)]/70 border border-[var(--border-subtle)] p-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <img
                  src="/assets/ciel-avatar.png"
                  alt="Ciel"
                  className="w-8 h-8 rounded-full object-cover border border-[var(--amber)] shrink-0 mt-0.5"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    <span className="font-bold">Ciel:</span>{" "}
                    {advisorReply || buildModalDefaultQuote(selectedTask)}
                  </p>
                  {advisorError ? (
                    <p className="text-[11px] text-[var(--coral)]">
                      {advisorError}
                    </p>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                disabled={askingCiel}
                onClick={() => askCielTaskAdvisor(selectedTask)}
                className="px-2.5 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] hover:border-[var(--amber)] text-[11px] font-semibold text-[var(--amber)] shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {askingCiel ? "Berpikir..." : "Minta Saran"}
              </button>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    persistTask({
                      ...selectedTask,
                      status: NEXT_STATUS[selectedTask.status].status,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <span>Pindah</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  <span>{NEXT_STATUS[selectedTask.status].label}</span>
                </button>

                {selectedTask.linkedCourseSlug ? (
                  <Link
                    href={`/learn?slug=${encodeURIComponent(
                      selectedTask.linkedCourseSlug
                    )}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
                  >
                    <span>Buka di /learn</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deletingTask}
                  onClick={() => handleDeleteTask(selectedTask)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:bg-[var(--coral-tint)] hover:border-[var(--coral-border)] text-xs font-semibold text-[var(--coral)] cursor-pointer disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deletingTask ? "Menghapus..." : "Hapus"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    persistTask({ ...selectedTask, status: "done" });
                    setSelectedTask(null);
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 transition-opacity"
                >
                  Tandai Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
