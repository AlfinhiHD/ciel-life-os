"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CielShell } from "@/components/CielShell";
import { EmptyState } from "@/components/EmptyState";
import { MimikyuDatePicker } from "@/components/MimikyuDatePicker";
import type { TaskCategory, TaskRecord, TaskStatus } from "@/lib/types";

const CATEGORIES: Array<"Semua" | TaskCategory> = [
  "Semua",
  "Kantor",
  "Project",
  "Learn",
  "Personal",
  "Deadline",
];

const COLUMNS: Array<{ status: TaskStatus; title: string }> = [
  { status: "backlog", title: "Backlog / Hari Ini" },
  { status: "focus", title: "Fokus Sekarang" },
  { status: "review", title: "Review" },
  { status: "done", title: "Selesai" },
];

export default function BoardPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [filter, setFilter] = useState<"Semua" | TaskCategory>("Semua");
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState<TaskCategory>("Kantor");
  const [newDue, setNewDue] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [newCheckItem, setNewCheckItem] = useState("");
  const [advisorReply, setAdvisorReply] = useState("");
  const [askingCiel, setAskingCiel] = useState(false);

  useEffect(() => {
    fetch("/api/tasks")
      .then((r) => r.json())
      .then((json: { tasks?: TaskRecord[] }) => setTasks(json.tasks || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedTask(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function persistTask(updated: TaskRecord) {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask((cur) => (cur?.id === updated.id ? updated : cur));
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        category: newCat,
        status: "backlog",
        dueDate: newDue || null,
      }),
    });
    const json = (await res.json()) as { task?: TaskRecord };
    if (json.task) {
      setTasks((prev) => [json.task!, ...prev]);
    }
    setNewTitle("");
    setNewDue("");
  }

  async function askCielTaskAdvisor(task: TaskRecord) {
    setAskingCiel(true);
    setAdvisorReply("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "briefing",
          text: `Bantu pecah langkah cepat untuk task [${task.category}]: "${task.title}" (${task.description})`,
        }),
      });
      const json = (await res.json()) as { cielMessage?: { body?: string } };
      if (json.cielMessage?.body) setAdvisorReply(json.cielMessage.body);
    } finally {
      setAskingCiel(false);
    }
  }

  const visibleTasks =
    filter === "Semua" ? tasks : tasks.filter((t) => t.category === filter);

  return (
    <CielShell>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Task &amp; Kanban Board</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Tracking tugas Kantor, Project Mandiri, Learn, Personal, &amp; Deadline — klik kartu untuk checklist &amp; Advisor.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilter(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                filter === c
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <div className="mb-4 rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className="w-9 h-9 rounded-full object-cover border border-[var(--amber-border)] shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--amber)]">
              Ciel Board Advisor
            </div>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {visibleTasks.filter((t) => t.status === "focus").length} tugas sedang fokus ·{" "}
              {visibleTasks.filter((t) => t.status === "backlog").length} backlog ·{" "}
              {visibleTasks.filter((t) => t.status === "done").length} selesai.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <Link
            href="/learn?notes=1"
            className="px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
          >
            Buka Catatan Notion -&gt;
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleAddTask}
        className="mb-5 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-wrap gap-2 items-center"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Tambah task kantor, ide side-project, atau materi..."
          className="flex-1 min-w-[220px] rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2 text-sm"
        />
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value as TaskCategory)}
          className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-semibold"
        >
          {CATEGORIES.slice(1).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <MimikyuDatePicker
          value={newDue}
          onChange={setNewDue}
          placeholder="Due Date"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
        >
          + Tugas Baru
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {COLUMNS.map((col) => {
          const items = visibleTasks.filter((t) => t.status === col.status);
          return (
            <section
              key={col.status}
              className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3 min-h-[420px]"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold">{col.title}</h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] text-[11px] font-mono text-[var(--text-muted)]">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <EmptyState
                    compact
                    title="Kolom kosong"
                    description="Tambahkan tugas baru di atas atau pindahkan kartu dari kolom lain."
                  />
                ) : (
                  items.map((t) => {
                    const doneChecks = t.checklist.filter((c) => c.done).length;
                    const progressPct =
                      t.checklist.length > 0
                        ? Math.round((doneChecks / t.checklist.length) * 100)
                        : t.status === "done"
                        ? 100
                        : t.status === "review"
                        ? 80
                        : t.status === "focus"
                        ? 50
                        : 15;
                    return (
                      <article
                        key={t.id}
                        className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--amber)]">
                            {t.category}
                          </span>
                          {t.dueDate ? (
                            <span className="text-[10px] font-mono text-[var(--text-muted)]">
                              Due {t.dueDate}
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTask(t);
                            setAdvisorReply("");
                          }}
                          className="text-left text-sm font-semibold leading-snug hover:text-[var(--amber)] cursor-pointer w-full"
                        >
                          {t.title}
                        </button>

                        <div className="space-y-1">
                          <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--amber)] transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          {t.checklist.length > 0 ? (
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">
                              Checklist {doneChecks}/{t.checklist.length}
                            </div>
                          ) : null}
                        </div>

                        <div className="pt-1 flex flex-wrap gap-1.5">
                          {COLUMNS.filter((c) => c.status !== t.status).map((dest) => (
                            <button
                              key={dest.status}
                              type="button"
                              onClick={() => persistTask({ ...t, status: dest.status })}
                              className="px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)] hover:border-[var(--amber)] cursor-pointer"
                            >
                              -&gt; {dest.title.split(" ")[0]}
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Task Detail Modal (17_Kanban_Task_Detail_Modal) */}
      {selectedTask ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Tugas Kanban"
        >
          <div className="w-full max-w-xl rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]">
                    {selectedTask.category}
                  </span>
                  <MimikyuDatePicker
                    value={selectedTask.dueDate || ""}
                    onChange={(d) =>
                      persistTask({ ...selectedTask, dueDate: d || null })
                    }
                    placeholder="Atur tenggat"
                  />
                </div>
                <h2 className="text-xl font-bold">{selectedTask.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-3 py-1 rounded-full bg-[var(--inset)] text-xs cursor-pointer"
              >
                Tutup (Esc)
              </button>
            </div>

            {selectedTask.description ? (
              <p className="text-xs text-[var(--text-secondary)]">
                {selectedTask.description}
              </p>
            ) : null}

            {/* Checklist */}
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="text-xs font-bold">Checklist Langkah</div>
              {selectedTask.checklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 text-xs cursor-pointer"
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
                  />
                  <span className={item.done ? "line-through text-[var(--text-muted)]" : ""}>
                    {item.label}
                  </span>
                </label>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCheckItem.trim()) return;
                  const nextList = [
                    ...selectedTask.checklist,
                    { id: `chk_${Date.now()}`, label: newCheckItem.trim(), done: false },
                  ];
                  persistTask({ ...selectedTask, checklist: nextList });
                  setNewCheckItem("");
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  placeholder="Tambah sub-langkah..."
                  className="flex-1 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                >
                  + Langkah
                </button>
              </form>
            </div>

            {/* Ciel Text Advisor */}
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold">Ciel Advisor (Teks)</span>
                <button
                  type="button"
                  disabled={askingCiel}
                  onClick={() => askCielTaskAdvisor(selectedTask)}
                  className="px-3 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-semibold cursor-pointer"
                >
                  {askingCiel ? "Berpikir..." : "Minta Saran Langkah"}
                </button>
              </div>
              {advisorReply ? (
                <p className="text-[var(--text-primary)] leading-relaxed">{advisorReply}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {selectedTask.linkedCourseSlug ? (
                <Link
                  href={`/learn?slug=${encodeURIComponent(selectedTask.linkedCourseSlug)}`}
                  className="px-4 py-2 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold"
                >
                  Buka di /learn -&gt;
                </Link>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  persistTask({ ...selectedTask, status: "done" });
                  setSelectedTask(null);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                Tandai Selesai
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
