"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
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

  useEffect(() => {
    fetch("/api/tasks")
      .then((r) => r.json())
      .then((json: { tasks?: TaskRecord[] }) => setTasks(json.tasks || []))
      .catch(() => {});
  }, []);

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

  async function handleMoveStatus(task: TaskRecord, status: TaskStatus) {
    const updated = { ...task, status };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
  }

  const visibleTasks =
    filter === "Semua" ? tasks : tasks.filter((t) => t.category === filter);

  return (
    <CielShell>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Task &amp; Kanban Board</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Tracking tugas Kantor, Project Mandiri, Learn, Personal, &amp; Deadline (teks-first Gemini Advisor).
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
        <input
          type="date"
          value={newDue}
          onChange={(e) => setNewDue(e.target.value)}
          className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs font-mono"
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
                  <p className="text-xs text-[var(--text-muted)] px-1 py-4">
                    Kosong di kolom ini.
                  </p>
                ) : (
                  items.map((t) => (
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
                      <h3 className="text-sm font-semibold leading-snug">{t.title}</h3>
                      {t.description ? (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                          {t.description}
                        </p>
                      ) : null}
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {COLUMNS.filter((c) => c.status !== t.status).map((dest) => (
                          <button
                            key={dest.status}
                            type="button"
                            onClick={() => handleMoveStatus(t, dest.status)}
                            className="px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)] hover:border-[var(--amber)] cursor-pointer"
                          >
                            -&gt; {dest.title.split(" ")[0]}
                          </button>
                        ))}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </CielShell>
  );
}
