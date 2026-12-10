"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "./CielShell";
import { MarkdownLesson } from "./MarkdownLesson";
import type {
  LearnCatalogEntry,
  LearnCourseDetail,
  LearnQuizData,
  LearnTrackItem,
} from "@/lib/learn";

interface LearnStudioClientProps {
  initialCatalog: LearnCatalogEntry[];
  initialSlug?: string;
}

export function LearnStudioClient({
  initialCatalog,
  initialSlug,
}: LearnStudioClientProps) {
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug || "");
  const [course, setCourse] = useState<LearnCourseDetail | null>(null);
  const [activeItem, setActiveItem] = useState<LearnTrackItem | null>(null);
  const [rawContent, setRawContent] = useState("");

  // Built-in Saku Catatan Materi (.md) - 2 modes: Kanan & Bawah (No Notion)
  const [notesMode, setNotesMode] = useState<"right" | "bottom">("right");
  const [notesOpen, setNotesOpen] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Quiz & Lab state
  const [answers, setAnswers] = useState<number[]>([]);
  const [attempts, setAttempts] = useState<
    Array<{ id: string; quizId: string; scorePct: number; passed: boolean; createdAt: string }>
  >([]);
  const [labCode, setLabCode] = useState("");
  const [quizResult, setQuizResult] = useState<{
    scorePct: number;
    passed: boolean;
    passingScore: number;
  } | null>(null);

  // Floating Mini-Ciel text-only tutor
  const [miniOpen, setMiniOpen] = useState(false);
  const [miniQ, setMiniQ] = useState("");
  const [miniReply, setMiniReply] = useState(
    "Tanyakan konsep bab ini — kalau cocok, klik '+ Tempel ke Catatan' untuk langsung masuk ke Saku Catatan (.md)."
  );

  async function loadCourse(slug: string, file?: string, moduleId?: string) {
    const qs = new URLSearchParams({ slug });
    if (file) qs.set("file", file);
    if (moduleId) qs.set("moduleId", moduleId);

    const res = await fetch(`/api/learn?${qs.toString()}`);
    const json = (await res.json()) as {
      course: LearnCourseDetail;
      itemFile: string;
      content: string;
      note: { contentMd: string; panelMode: "right" | "bottom" };
      attempts?: Array<{
        id: string;
        quizId: string;
        scorePct: number;
        passed: boolean;
        createdAt: string;
      }>;
    };
    setCourse(json.course);
    const flatItems = json.course.tracks.flatMap((t) => t.items);
    const found =
      flatItems.find((i) => i.file === json.itemFile) || flatItems[0] || null;
    setActiveItem(found);
    setRawContent(json.content);
    setNoteText(json.note.contentMd);
    setNotesMode(json.note.panelMode);
    setAttempts(json.attempts || []);
    setQuizResult(null);
    setAnswers([]);
    if (found?.type === "lab") {
      try {
        const parsed = JSON.parse(json.content) as { starterSql?: string };
        setLabCode(parsed.starterSql || "");
      } catch {
        setLabCode("");
      }
    }
  }

  useEffect(() => {
    if (activeSlug) {
      loadCourse(activeSlug).catch(() => {});
    }
  }, [activeSlug]);

  async function handleSaveNote(modeOverride?: "right" | "bottom") {
    if (!course || !activeItem) return;
    setSavingNote(true);
    const mode = modeOverride || notesMode;
    try {
      await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_note",
          courseSlug: course.slug,
          moduleId: activeItem.id,
          title: activeItem.title,
          contentMd: noteText,
          panelMode: mode,
        }),
      });
    } finally {
      setSavingNote(false);
    }
  }

  function handleExportMd() {
    const blob = new Blob([noteText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${course?.slug || "ciel"}-${activeItem?.id || "notes"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleAskMiniCiel(e: React.FormEvent) {
    e.preventDefault();
    if (!miniQ.trim()) return;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: "learn",
        text: `[${course?.title} - ${activeItem?.title}] ${miniQ}`,
      }),
    });
    const json = (await res.json()) as { cielMessage?: { body?: string } };
    if (json.cielMessage?.body) setMiniReply(json.cielMessage.body);
    setMiniQ("");
  }

  let parsedQuiz: LearnQuizData | null = null;
  let parsedLab: {
    id: string;
    title: string;
    prompt: string;
    starterSql: string;
    expectedHints?: string[];
  } | null = null;
  if (activeItem?.type === "quiz" && rawContent.trim().startsWith("{")) {
    try {
      parsedQuiz = JSON.parse(rawContent) as LearnQuizData;
    } catch {
      parsedQuiz = null;
    }
  } else if (activeItem?.type === "lab" && rawContent.trim().startsWith("{")) {
    try {
      parsedLab = JSON.parse(rawContent);
    } catch {
      parsedLab = null;
    }
  }

  async function handleSubmitQuiz() {
    if (!course || !activeItem || !parsedQuiz) return;
    const res = await fetch("/api/learn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_quiz",
        courseSlug: course.slug,
        moduleId: activeItem.id,
        quizFile: activeItem.file,
        answers,
      }),
    });
    const json = (await res.json()) as {
      scorePct: number;
      passed: boolean;
      passingScore: number;
    };
    setQuizResult(json);
    setAttempts((prev) => [
      {
        id: `qa_${Date.now()}`,
        quizId: parsedQuiz!.id,
        scorePct: json.scorePct,
        passed: json.passed,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  // LEVEL 1: CATALOG (Sorted by nearest Due Date)
  if (!activeSlug || !course) {
    return (
      <CielShell>
        <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold">Ciel Learn Studio</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Kurikulum dari repo `ciel-learn` (0 MB DB) + Saku Catatan Materi built-in (`Kanan` / `Bawah`).
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-mono">
            Urut Due Date Terdekat
          </span>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {initialCatalog.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setActiveSlug(c.slug)}
              className="text-left rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 hover:border-[var(--amber)] transition-colors flex flex-col justify-between gap-4 cursor-pointer shadow-[var(--shadow-card)]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)]">
                    {c.category} · {c.level}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                    Due: {c.dueDate}
                  </span>
                </div>
                <h2 className="text-lg font-bold leading-snug">{c.title}</h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {c.subtitle}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                <span className="font-mono text-[var(--text-muted)]">
                  {c.modulesCount} modul aktif
                </span>
                {c.voiceDrillNextPhase ? (
                  <span className="px-2.5 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-bold text-[10px]">
                    Voice · Next Phase
                  </span>
                ) : (
                  <span className="font-semibold text-[var(--amber)]">
                    Buka Materi -&gt;
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </CielShell>
    );
  }

  // LEVEL 2: FOCUS CLASSROOM + SAKU CATATAN (.MD) KANAN / BAWAH
  return (
    <CielShell>
      {/* Classroom Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveSlug("");
              setCourse(null);
            }}
            className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
          >
            &lt;- Katalog
          </button>
          <div>
            <h1 className="text-lg font-bold">{course.title}</h1>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              Due: {course.dueDate} · {activeItem?.id} {activeItem?.title}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNotesOpen(true);
              setNotesMode("right");
              handleSaveNote("right");
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
              notesOpen && notesMode === "right"
                ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                : "bg-[var(--surface)] border-[var(--border-default)]"
            }`}
          >
            Mode: Kanan
          </button>
          <button
            type="button"
            onClick={() => {
              setNotesOpen(true);
              setNotesMode("bottom");
              handleSaveNote("bottom");
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
              notesOpen && notesMode === "bottom"
                ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                : "bg-[var(--surface)] border-[var(--border-default)]"
            }`}
          >
            Mode: Bawah
          </button>
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
          >
            {notesOpen ? "Sembunyikan Catatan" : "Buka Saku Catatan"}
          </button>
          <button
            type="button"
            onClick={() => setMiniOpen((v) => !v)}
            className="px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-bold cursor-pointer"
          >
            Mini-Ciel
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Syllabus Tree */}
        <aside className="lg:col-span-3 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-4">
          {course.tracks.map((track) => (
            <div key={track.id} className="space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-secondary)] px-2">
                {track.title}
              </div>
              {track.items.map((item) => {
                const selected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadCourse(course.slug, item.file, item.id)}
                    className={`w-full text-left rounded-xl px-3 py-2 text-xs cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                        : "hover:bg-[var(--inset)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span className="truncate">
                      {item.id} {item.title}
                    </span>
                    <span className="text-[10px] font-mono opacity-80">
                      {item.type}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Center Content + Optional Bottom Drawer */}
        <div
          className={`${
            notesOpen && notesMode === "right" ? "lg:col-span-5" : "lg:col-span-9"
          } space-y-4`}
        >
          <article className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
            {activeItem?.diagram ? (
              <div className="rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] p-4">
                <div className="text-xs font-bold text-center mb-3 text-[var(--text-primary)]">
                  {activeItem.diagram.title}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {activeItem.diagram.nodes.map((node, idx) => (
                    <React.Fragment key={node.id}>
                      <span className="px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] text-xs font-bold">
                        {node.label}
                      </span>
                      {idx < activeItem.diagram!.nodes.length - 1 ? (
                        <span className="text-[var(--text-muted)] text-xs font-mono">
                          -&gt;
                        </span>
                      ) : null}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ) : null}

            {activeItem?.timestamps?.length ? (
              <div className="flex flex-wrap gap-2">
                {activeItem.timestamps.map((ts) => (
                  <span
                    key={ts.time}
                    className="px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-mono"
                  >
                    {ts.time} · {ts.label}
                  </span>
                ))}
              </div>
            ) : null}

            {parsedQuiz ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold">{parsedQuiz.title}</h2>
                  <span className="text-xs font-mono text-[var(--amber)]">
                    Lulus &gt;= {parsedQuiz.passingScore}%
                  </span>
                </div>
                {parsedQuiz.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 space-y-2.5"
                  >
                    <p className="text-sm font-semibold">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, oIdx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            const next = [...answers];
                            next[qIdx] = oIdx;
                            setAnswers(next);
                          }}
                          className={`w-full text-left px-3.5 py-2 rounded-xl border text-xs cursor-pointer ${
                            answers[qIdx] === oIdx
                              ? "bg-[var(--amber-tint)] border-[var(--amber)] font-semibold"
                              : "bg-[var(--surface)] border-[var(--border-subtle)]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    className="px-5 py-2.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    Kirim Jawaban Kuis
                  </button>
                  {quizResult ? (
                    <span
                      className={`text-sm font-bold ${
                        quizResult.passed ? "text-[var(--sage)]" : "text-[var(--coral)]"
                      }`}
                    >
                      Skor: {quizResult.scorePct}% ({quizResult.passed ? "Lulus" : "Ulangi"})
                    </span>
                  ) : null}
                </div>

                {/* Quiz Riwayat */}
                {attempts.length > 0 ? (
                  <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                    <div className="text-xs font-bold">Riwayat Percobaan</div>
                    <div className="space-y-1.5 text-xs font-mono">
                      {attempts.slice(0, 4).map((at) => (
                        <div
                          key={at.id}
                          className="flex items-center justify-between rounded-xl bg-[var(--inset)] px-3 py-2 border border-[var(--border-subtle)]"
                        >
                          <span className="text-[var(--text-muted)]">
                            {at.createdAt.slice(0, 16).replace("T", " ")}
                          </span>
                          <span>{at.scorePct}%</span>
                          <span
                            className={
                              at.passed ? "text-[var(--sage)] font-bold" : "text-[var(--coral)]"
                            }
                          >
                            {at.passed ? "Lulus" : "Ulang"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : parsedLab ? (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{parsedLab.title}</h2>
                <p className="text-sm text-[var(--text-secondary)]">{parsedLab.prompt}</p>
                <textarea
                  rows={6}
                  value={labCode}
                  onChange={(e) => setLabCode(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--code-bg)] text-[#EBD282] border border-[var(--border-default)] p-4 font-mono text-xs"
                />
                {parsedLab.expectedHints?.length ? (
                  <ul className="space-y-1 text-xs text-[var(--text-muted)] list-disc pl-4">
                    {parsedLab.expectedHints.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <MarkdownLesson markdown={rawContent} />
            )}
          </article>

          {/* Saku Catatan Mode Bawah (Drawer Bawah) */}
          {notesOpen && notesMode === "bottom" ? (
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">
                  Saku Catatan Materi (.md · Drawer Bawah)
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleExportMd}
                    className="px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                  >
                    Export .md
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveNote()}
                    disabled={savingNote}
                    className="px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    {savingNote ? "Menyimpan..." : "Simpan Catatan"}
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 font-mono text-xs focus:outline-none focus:border-[var(--amber)]"
              />
            </section>
          ) : null}
        </div>

        {/* Saku Catatan Mode Kanan (Split Panel Kanan) */}
        {notesOpen && notesMode === "right" ? (
          <aside className="lg:col-span-4 rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-5 space-y-3 sticky top-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Saku Catatan Materi (.md)</h2>
              <span className="text-[10px] font-mono text-[var(--amber)]">
                Panel Kanan
              </span>
            </div>
            <textarea
              rows={16}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              className="w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 font-mono text-xs focus:outline-none focus:border-[var(--amber)]"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleExportMd}
                className="px-3 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
              >
                Export .md
              </button>
              <button
                type="button"
                onClick={() => handleSaveNote()}
                disabled={savingNote}
                className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                {savingNote ? "Menyimpan..." : "Simpan ke Neon"}
              </button>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Floating Mini-Ciel Text-Only Tutor */}
      {miniOpen ? (
        <aside className="fixed bottom-20 md:bottom-6 right-6 w-80 md:w-96 rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] p-4 shadow-2xl z-50 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Mini-Ciel Tutor (Teks-First)</span>
            <button
              type="button"
              onClick={() => setMiniOpen(false)}
              className="text-xs text-[var(--text-muted)] cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div className="rounded-2xl bg-[var(--inset)] p-3 text-xs leading-relaxed">
            {miniReply}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setNoteText((prev) => `${prev.trimEnd()}\n\n### Penjelasan Ciel\n${miniReply}\n`);
                setNotesOpen(true);
              }}
              className="px-3 py-1 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-semibold cursor-pointer"
            >
              + Tempel ke Catatan
            </button>
          </div>
          <form onSubmit={handleAskMiniCiel} className="flex gap-2">
            <input
              type="text"
              value={miniQ}
              onChange={(e) => setMiniQ(e.target.value)}
              placeholder="Tanya Ciel soal bab ini..."
              className="flex-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
            >
              Tanya
            </button>
          </form>
        </aside>
      ) : null}
    </CielShell>
  );
}
