"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CielShell } from "./CielShell";
import { EmptyState } from "./EmptyState";
import { MarkdownLesson } from "./MarkdownLesson";
import { NotionNotesDrawer, type NotePage } from "./NotionNotesDrawer";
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
  const [collapsedTracks, setCollapsedTracks] = useState<Record<string, boolean>>({});

  // Multi-page Notion-style Saku Catatan (Kanan / Bawah + Normal / Lebar / Penuh)
  const [notes, setNotes] = useState<NotePage[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string>("");
  const [notesMode, setNotesMode] = useState<"right" | "bottom">("right");
  const [notesSize, setNotesSize] = useState<"normal" | "wide" | "full">("normal");
  const [notesOpen, setNotesOpen] = useState(true);
  const [catalogNotesOpen, setCatalogNotesOpen] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedHint, setSavedHint] = useState("");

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
    "Tanyakan konsep bab ini — kalau cocok, klik '+ Tempel ke Catatan' untuk langsung masuk ke halaman catatan aktif."
  );

  async function refreshAllNotes(preferredSlug?: string, preferredModuleId?: string, fallbackMd?: string) {
    try {
      const res = await fetch("/api/notes");
      const json = (await res.json()) as { notes?: NotePage[] };
      const fetched = json.notes || [];
      let merged = fetched;

      if (preferredSlug && preferredModuleId) {
        const exists = fetched.find(
          (n) => n.courseSlug === preferredSlug && n.moduleId === preferredModuleId
        );
        if (!exists) {
          const draft: NotePage = {
            id: `draft_${preferredSlug}_${preferredModuleId}`,
            courseSlug: preferredSlug,
            moduleId: preferredModuleId,
            title: `Catatan ${preferredSlug} · Bab ${preferredModuleId}`,
            contentMd:
              fallbackMd ||
              `# Ringkasan ${preferredSlug} · Bab ${preferredModuleId}\n\n- Tulis intisari atau ketik '/' untuk blok Notion...\n`,
            panelMode: notesMode,
            updatedAt: new Date().toISOString(),
          };
          merged = [draft, ...fetched];
        }
      }

      setNotes(merged);
      if (preferredSlug && preferredModuleId) {
        const match = merged.find(
          (n) => n.courseSlug === preferredSlug && n.moduleId === preferredModuleId
        );
        if (match) {
          setActiveNoteId(match.id);
          return;
        }
      }
      if (merged[0] && !activeNoteId) {
        setActiveNoteId(merged[0].id);
      }
    } catch {
      // Keep current notes state if offline
    }
  }

  useEffect(() => {
    refreshAllNotes().catch(() => {});
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("notes") === "1"
    ) {
      setCatalogNotesOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    await refreshAllNotes(json.course.slug, found?.id || "1.1", json.note.contentMd);
  }

  useEffect(() => {
    if (activeSlug) {
      loadCourse(activeSlug).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug]);

  const activeNote: NotePage = useMemo(() => {
    const found = notes.find((n) => n.id === activeNoteId) || notes[0];
    if (found) return found;
    return {
      id: "draft_local",
      courseSlug: course?.slug || "personal",
      moduleId: activeItem?.id || "umum",
      title: activeItem ? `Catatan ${activeItem.title}` : "Catatan Baru",
      contentMd: `# Catatan Belajar\n\n- Ketik '/' untuk Heading 1, To-Do, Callout, atau Blok Kode.\n`,
      panelMode: notesMode,
      updatedAt: new Date().toISOString(),
    };
  }, [notes, activeNoteId, course?.slug, activeItem, notesMode]);

  function updateActiveNote(patch: Partial<NotePage>) {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === activeNote.id);
      if (!exists) {
        return [{ ...activeNote, ...patch }, ...prev];
      }
      return prev.map((n) => (n.id === activeNote.id ? { ...n, ...patch } : n));
    });
  }

  async function handleSaveActiveNote(modeOverride?: "right" | "bottom") {
    const mode = modeOverride || notesMode;
    setSavingNote(true);
    setSavedHint("");
    try {
      const isDraftId =
        activeNote.id.startsWith("draft_") || activeNote.id.startsWith("demo_");
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: isDraftId ? undefined : activeNote.id,
          courseSlug: activeNote.courseSlug || course?.slug || "personal",
          moduleId: activeNote.moduleId || activeItem?.id || `page_${Date.now()}`,
          title: activeNote.title || "Catatan Tanpa Judul",
          contentMd: activeNote.contentMd,
          panelMode: mode,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; isDemo?: boolean; note?: NotePage };
      if (json.note) {
        setNotes((prev) => {
          const withoutOld = prev.filter((n) => n.id !== activeNote.id);
          return [json.note!, ...withoutOld];
        });
        setActiveNoteId(json.note.id);
      }
      setSavedHint(json.isDemo ? "Tersimpan (Demo)" : "Tersimpan ke Neon");
      setTimeout(() => setSavedHint(""), 2500);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleCreateNewNote() {
    const newPage: NotePage = {
      id: `local_${Date.now().toString(36)}`,
      courseSlug: course?.slug || "personal",
      moduleId: `page_${Date.now().toString(36)}`,
      title: `Catatan Baru ${notes.length + 1}`,
      contentMd: `# Catatan Baru ${notes.length + 1}\n\n## Daftar Poin\n- [ ] Tulis poin penting di sini\n`,
      panelMode: notesMode,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newPage, ...prev]);
    setActiveNoteId(newPage.id);

    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseSlug: newPage.courseSlug,
          moduleId: newPage.moduleId,
          title: newPage.title,
          contentMd: newPage.contentMd,
          panelMode: notesMode,
        }),
      });
      const json = (await res.json()) as { note?: NotePage };
      if (json.note) {
        setNotes((prev) =>
          prev.map((n) => (n.id === newPage.id ? json.note! : n))
        );
        setActiveNoteId(json.note.id);
      }
    } catch {
      // Keep local draft if network fails
    }
  }

  async function handleDeleteNote(id: string) {
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (activeNoteId === id) {
      setActiveNoteId(remaining[0]?.id || "");
    }
    if (!id.startsWith("draft_") && !id.startsWith("local_") && !id.startsWith("demo_")) {
      await fetch(`/api/notes?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(
        () => {}
      );
    }
  }

  function handleExportMd() {
    const blob = new Blob([activeNote.contentMd], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slugName = (activeNote.title || "catatan-ciel")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.download = `${slugName || "catatan-ciel"}.md`;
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

  const flatItems = useMemo(
    () => (course ? course.tracks.flatMap((t) => t.items) : []),
    [course]
  );
  const currentIdx = activeItem
    ? flatItems.findIndex((i) => i.id === activeItem.id)
    : -1;
  const prevItem = currentIdx > 0 ? flatItems[currentIdx - 1] : null;
  const nextItem =
    currentIdx >= 0 && currentIdx < flatItems.length - 1
      ? flatItems[currentIdx + 1]
      : null;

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

  // LEVEL 1: CATALOG (FigCraft 18_Learn_Catalog 2-Column Parity + Multi-Page Catatan Launcher)
  if (!activeSlug || !course) {
    return (
      <CielShell>
        <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold">Ciel Learn Studio</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Kurikulum markdown dari repo <span className="font-mono">ciel-learn</span> + Saku Catatan multi-halaman bergaya Notion.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-mono">
              Urut Due Date Terdekat
            </span>
            <button
              type="button"
              onClick={() => setCatalogNotesOpen((v) => !v)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer border ${
                catalogNotesOpen
                  ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                  : "bg-[var(--surface)] border-[var(--amber-border)] text-[var(--amber)]"
              }`}
            >
              {catalogNotesOpen ? "Tutup Buku Catatan" : `Buku Catatan (${notes.length})`}
            </button>
          </div>
        </header>

        {catalogNotesOpen ? (
          <div className="mb-6">
            <NotionNotesDrawer
              notes={notes}
              activeNoteId={activeNote.id}
              onSelectNote={setActiveNoteId}
              onCreateNote={handleCreateNewNote}
              onDeleteNote={handleDeleteNote}
              title={activeNote.title}
              onChangeTitle={(t) => updateActiveNote({ title: t })}
              contentMd={activeNote.contentMd}
              onChangeContent={(md) => updateActiveNote({ contentMd: md })}
              panelMode={notesMode}
              onChangePanelMode={setNotesMode}
              size={notesSize}
              onChangeSize={setNotesSize}
              onSave={() => handleSaveActiveNote()}
              onExportMd={handleExportMd}
              onClose={() => setCatalogNotesOpen(false)}
              saving={savingNote}
              savedHint={savedHint}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Course Grid */}
          <div className="lg:col-span-8">
            {initialCatalog.length === 0 ? (
              <EmptyState
                title="Belum ada kursus di ciel-learn"
                description="Tambahkan manifest kursus di D:\PERSONAL PROJECT\ciel-learn untuk mulai belajar terstruktur."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {initialCatalog.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setActiveSlug(c.slug)}
                    className="text-left rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 hover:border-[var(--amber)] transition-colors flex flex-col justify-between gap-4 cursor-pointer shadow-[var(--shadow-card)]"
                  >
                    <div className="space-y-2.5">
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

                    <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="w-full h-1.5 rounded-full bg-[var(--inset)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--amber)]"
                          style={{ width: c.voiceDrillNextPhase ? "15%" : "35%" }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[var(--text-muted)]">
                          {c.modulesCount} modul aktif
                        </span>
                        {c.voiceDrillNextPhase ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-secondary)] font-semibold text-[10px]">
                            Voice · Next Phase
                          </span>
                        ) : (
                          <span className="font-semibold text-[var(--amber)]">
                            Lanjut Belajar -&gt;
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Due Dates + Multi-Page Notes Summary */}
          <aside className="lg:col-span-4 space-y-4">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Due Dates</h2>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  Target terdekat
                </span>
              </div>
              <div className="space-y-2">
                {initialCatalog.slice(0, 4).map((c) => {
                  const dayNum = c.dueDate.slice(-2) || "15";
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => setActiveSlug(c.slug)}
                      className="w-full text-left flex items-center gap-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] px-3 py-2.5 cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {dayNum}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{c.title}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {c.dueDate} · {c.modulesCount} modul
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-5 space-y-3 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Catatan Tersimpan</h2>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogNotesOpen(true);
                    handleCreateNewNote();
                  }}
                  className="text-xs font-semibold text-[var(--amber)] cursor-pointer"
                >
                  + Halaman Baru
                </button>
              </div>
              {notes.length === 0 ? (
                <EmptyState
                  compact
                  title="Belum ada halaman catatan"
                  description="Buat halaman catatan bergaya Notion untuk materi belajar, kerjaan, atau proyek."
                  actionLabel="+ Buat Catatan"
                  onAction={() => {
                    setCatalogNotesOpen(true);
                    handleCreateNewNote();
                  }}
                />
              ) : (
                <div className="space-y-1.5">
                  {notes.slice(0, 5).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setActiveNoteId(n.id);
                        setCatalogNotesOpen(true);
                      }}
                      className="w-full text-left rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate font-semibold">{n.title}</span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                        {n.courseSlug}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </CielShell>
    );
  }

  // LEVEL 2: FOCUS CLASSROOM + NOTION MULTI-PAGE NOTES (KANAN / BAWAH / LEBAR / PENUH)
  const rightDocked = notesOpen && notesMode === "right" && notesSize !== "full";
  const syllabusSpan = rightDocked && notesSize === "wide" ? "lg:col-span-2" : "lg:col-span-3";
  const centerSpan = rightDocked
    ? notesSize === "wide"
      ? "lg:col-span-4"
      : "lg:col-span-5"
    : "lg:col-span-9";
  const rightNotesSpan = notesSize === "wide" ? "lg:col-span-6" : "lg:col-span-4";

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
              handleSaveActiveNote("right");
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
              handleSaveActiveNote("bottom");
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
            {notesOpen ? "Sembunyikan Catatan" : `Buka Catatan (${notes.length})`}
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
        {/* Left Collapsible Syllabus Tree */}
        <aside
          className={`${syllabusSpan} rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3`}
        >
          {course.tracks.map((track) => {
            const collapsed = Boolean(collapsedTracks[track.id]);
            return (
              <div key={track.id} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedTracks((prev) => ({
                      ...prev,
                      [track.id]: !prev[track.id],
                    }))
                  }
                  className="w-full flex items-center justify-between text-xs font-bold text-[var(--text-secondary)] px-2 py-1 rounded-lg hover:bg-[var(--inset)] cursor-pointer"
                >
                  <span className="truncate">{track.title}</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    {collapsed ? "+" : "−"}
                  </span>
                </button>
                {!collapsed
                  ? track.items.map((item) => {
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
                          <span className="text-[10px] font-mono opacity-80 shrink-0">
                            {item.type}
                          </span>
                        </button>
                      );
                    })
                  : null}
              </div>
            );
          })}

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="w-full py-2 px-3 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-semibold cursor-pointer"
            >
              Saku Catatan ({notes.length})
            </button>
          </div>
        </aside>

        {/* Center Content + Optional Bottom Drawer */}
        <div className={`${centerSpan} space-y-4`}>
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
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-xs font-bold">Riwayat Percobaan</div>
                  {attempts.length === 0 ? (
                    <EmptyState
                      compact
                      title="Belum ada riwayat kuis"
                      description="Kirim jawaban pertama di atas untuk mencatat skor lulus dan histori."
                    />
                  ) : (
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
                  )}
                </div>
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

            {/* Lesson Bottom Prev / Catatan / Next Bar */}
            <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={!prevItem}
                onClick={() =>
                  prevItem && loadCourse(course.slug, prevItem.file, prevItem.id)
                }
                className="px-3.5 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                &lt;- {prevItem ? prevItem.title : "Awal"}
              </button>
              <button
                type="button"
                onClick={() => setNotesOpen((v) => !v)}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-semibold cursor-pointer"
              >
                {notesOpen ? "Catatan Aktif" : "Buka Catatan .md"}
              </button>
              <button
                type="button"
                disabled={!nextItem}
                onClick={() =>
                  nextItem && loadCourse(course.slug, nextItem.file, nextItem.id)
                }
                className="px-3.5 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {nextItem ? nextItem.title : "Selesai"} -&gt;
              </button>
            </div>
          </article>

          {/* Saku Catatan Mode Bawah */}
          {notesOpen && (notesMode === "bottom" || notesSize === "full") ? (
            <NotionNotesDrawer
              notes={notes}
              activeNoteId={activeNote.id}
              onSelectNote={setActiveNoteId}
              onCreateNote={handleCreateNewNote}
              onDeleteNote={handleDeleteNote}
              title={activeNote.title}
              onChangeTitle={(t) => updateActiveNote({ title: t })}
              contentMd={activeNote.contentMd}
              onChangeContent={(md) => updateActiveNote({ contentMd: md })}
              panelMode={notesMode}
              onChangePanelMode={(m) => {
                setNotesMode(m);
                handleSaveActiveNote(m);
              }}
              size={notesSize}
              onChangeSize={setNotesSize}
              onSave={() => handleSaveActiveNote()}
              onExportMd={handleExportMd}
              onClose={() => setNotesOpen(false)}
              saving={savingNote}
              savedHint={savedHint}
            />
          ) : null}
        </div>

        {/* Saku Catatan Mode Kanan */}
        {rightDocked ? (
          <aside className={`${rightNotesSpan} sticky top-6`}>
            <NotionNotesDrawer
              notes={notes}
              activeNoteId={activeNote.id}
              onSelectNote={setActiveNoteId}
              onCreateNote={handleCreateNewNote}
              onDeleteNote={handleDeleteNote}
              title={activeNote.title}
              onChangeTitle={(t) => updateActiveNote({ title: t })}
              contentMd={activeNote.contentMd}
              onChangeContent={(md) => updateActiveNote({ contentMd: md })}
              panelMode={notesMode}
              onChangePanelMode={(m) => {
                setNotesMode(m);
                handleSaveActiveNote(m);
              }}
              size={notesSize}
              onChangeSize={setNotesSize}
              onSave={() => handleSaveActiveNote()}
              onExportMd={handleExportMd}
              onClose={() => setNotesOpen(false)}
              saving={savingNote}
              savedHint={savedHint}
            />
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
                updateActiveNote({
                  contentMd: `${activeNote.contentMd.trimEnd()}\n\n### Penjelasan Ciel\n${miniReply}\n`,
                });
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
