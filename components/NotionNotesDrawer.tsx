"use client";

import React, { useMemo, useRef, useState } from "react";
import { EmptyState } from "./EmptyState";

export interface NotePage {
  id: string;
  courseSlug: string;
  moduleId: string;
  title: string;
  contentMd: string;
  panelMode: "right" | "bottom";
  updatedAt: string;
}

type BlockKind =
  | "h1"
  | "h2"
  | "h3"
  | "text"
  | "todo"
  | "bullet"
  | "callout"
  | "code"
  | "divider";

interface NoteBlock {
  kind: BlockKind;
  text: string;
  checked?: boolean;
  lang?: string;
}

interface SlashCommand {
  kind: BlockKind;
  badge: string;
  label: string;
  hint: string;
  keywords: string;
}

const SLASH_COMMANDS: SlashCommand[] = [
  { kind: "h1", badge: "H1", label: "Heading 1", hint: "Judul besar bagian", keywords: "h1 heading 1 judul besar" },
  { kind: "h2", badge: "H2", label: "Heading 2", hint: "Subjudul utama", keywords: "h2 heading 2 subjudul" },
  { kind: "h3", badge: "H3", label: "Heading 3", hint: "Subjudul kecil", keywords: "h3 heading 3" },
  { kind: "text", badge: "¶", label: "Teks Biasa", hint: "Paragraf catatan", keywords: "text paragraph paragraf biasa" },
  { kind: "todo", badge: "☑", label: "To-Do Checklist", hint: "Kotak centang tugas", keywords: "todo checkbox checklist tugas" },
  { kind: "bullet", badge: "•", label: "Bullet List", hint: "Daftar poin ringkas", keywords: "bullet list daftar poin" },
  { kind: "callout", badge: "❝", label: "Callout Sorotan", hint: "Kotak highlight penting", keywords: "callout quote catatan sorotan" },
  { kind: "code", badge: "</>", label: "Blok Kode", hint: "Snippet kode monospace", keywords: "code kode snippet sql ts" },
  { kind: "divider", badge: "—", label: "Pembatas", hint: "Garis pemisah horizontal", keywords: "divider garis hr" },
];

const KIND_BADGE: Record<BlockKind, string> = {
  h1: "H1",
  h2: "H2",
  h3: "H3",
  text: "¶",
  todo: "☑",
  bullet: "•",
  callout: "❝",
  code: "</>",
  divider: "—",
};

function parseBlocks(md: string): NoteBlock[] {
  const lines = (md || "").split("\n");
  const blocks: NoteBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ kind: "code", lang, text: codeLines.join("\n") });
      i += 1;
      continue;
    }

    if (line.trim() === "---" || line.trim() === "***") {
      blocks.push({ kind: "divider", text: "" });
    } else if (line.startsWith("### ")) {
      blocks.push({ kind: "h3", text: line.slice(4) });
    } else if (line.startsWith("## ")) {
      blocks.push({ kind: "h2", text: line.slice(3) });
    } else if (line.startsWith("# ")) {
      blocks.push({ kind: "h1", text: line.slice(2) });
    } else if (/^- \[[xX]\] /.test(line)) {
      blocks.push({ kind: "todo", checked: true, text: line.slice(6) });
    } else if (line.startsWith("- [ ] ")) {
      blocks.push({ kind: "todo", checked: false, text: line.slice(6) });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      blocks.push({ kind: "bullet", text: line.slice(2) });
    } else if (line.startsWith("> ")) {
      blocks.push({ kind: "callout", text: line.slice(2) });
    } else {
      blocks.push({ kind: "text", text: line });
    }
    i += 1;
  }

  return blocks.length > 0 ? blocks : [{ kind: "text", text: "" }];
}

function serializeBlocks(blocks: NoteBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.kind) {
        case "h1":
          return `# ${b.text}`;
        case "h2":
          return `## ${b.text}`;
        case "h3":
          return `### ${b.text}`;
        case "todo":
          return `- [${b.checked ? "x" : " "}] ${b.text}`;
        case "bullet":
          return `- ${b.text}`;
        case "callout":
          return `> ${b.text}`;
        case "divider":
          return "---";
        case "code":
          return `\`\`\`${b.lang || ""}\n${b.text}\n\`\`\``;
        default:
          return b.text;
      }
    })
    .join("\n");
}

function autoSize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  if (el.scrollHeight > 0) {
    el.style.height = `${el.scrollHeight}px`;
  }
}

interface NotionNotesDrawerProps {
  notes: NotePage[];
  activeNoteId: string;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onDeleteNote: (id: string) => void;
  title: string;
  onChangeTitle: (next: string) => void;
  contentMd: string;
  onChangeContent: (next: string) => void;
  panelMode: "right" | "bottom";
  onChangePanelMode: (mode: "right" | "bottom") => void;
  size: "normal" | "wide" | "full";
  onChangeSize: (size: "normal" | "wide" | "full") => void;
  onSave: () => void;
  onExportMd: () => void;
  onClose?: () => void;
  saving?: boolean;
  savedHint?: string;
}

export function NotionNotesDrawer({
  notes,
  activeNoteId,
  onSelectNote,
  onCreateNote,
  onDeleteNote,
  title,
  onChangeTitle,
  contentMd,
  onChangeContent,
  panelMode,
  onChangePanelMode,
  size,
  onChangeSize,
  onSave,
  onExportMd,
  onClose,
  saving,
  savedHint,
}: NotionNotesDrawerProps) {
  const [editorMode, setEditorMode] = useState<"blocks" | "markdown">("blocks");
  const [activeBlockIdx, setActiveBlockIdx] = useState<number>(0);
  const [slashIdx, setSlashIdx] = useState<number | null>(null);
  const [slashHighlight, setSlashHighlight] = useState(0);
  const rawTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const blocks = useMemo(() => parseBlocks(contentMd), [contentMd]);

  const activeQuery =
    slashIdx !== null && blocks[slashIdx]?.text.startsWith("/")
      ? blocks[slashIdx].text.slice(1).toLowerCase()
      : "";

  const filteredSlash = useMemo(
    () =>
      SLASH_COMMANDS.filter(
        (cmd) =>
          !activeQuery ||
          cmd.label.toLowerCase().includes(activeQuery) ||
          cmd.keywords.includes(activeQuery)
      ),
    [activeQuery]
  );

  function commitBlocks(nextBlocks: NoteBlock[]) {
    onChangeContent(serializeBlocks(nextBlocks));
  }

  function convertBlock(idx: number, kind: BlockKind, cleanSlash = true) {
    const next = blocks.map((b, i) => {
      if (i !== idx) return b;
      const cleanedText =
        cleanSlash && b.text.startsWith("/") ? "" : b.text;
      return {
        ...b,
        kind,
        text: kind === "divider" ? "" : cleanedText,
        checked: kind === "todo" ? Boolean(b.checked) : undefined,
      };
    });
    commitBlocks(next);
    setSlashIdx(null);
    setSlashHighlight(0);
    setActiveBlockIdx(idx);
  }

  function applyToolbarCommand(kind: BlockKind) {
    if (editorMode === "markdown" && rawTextareaRef.current) {
      const el = rawTextareaRef.current;
      const start = el.selectionStart ?? contentMd.length;
      const prefixMap: Record<BlockKind, string> = {
        h1: "\n# Judul Baru",
        h2: "\n## Subjudul",
        h3: "\n### Sub-bagian",
        text: "\n",
        todo: "\n- [ ] Tugas baru",
        bullet: "\n- Poin baru",
        callout: "\n> **Catatan:** ",
        code: "\n```\n// tulis kode\n```",
        divider: "\n---\n",
      };
      const snippet = prefixMap[kind];
      const next =
        contentMd.slice(0, start) + snippet + contentMd.slice(start);
      onChangeContent(next);
      return;
    }

    const targetIdx =
      activeBlockIdx >= 0 && activeBlockIdx < blocks.length
        ? activeBlockIdx
        : blocks.length - 1;
    convertBlock(targetIdx, kind, false);
  }

  function insertBlockAfter(idx: number, kind: BlockKind = "text") {
    const next = [...blocks];
    next.splice(idx + 1, 0, { kind, text: "", checked: false });
    commitBlocks(next);
    setActiveBlockIdx(idx + 1);
    setSlashIdx(null);
  }

  function deleteBlock(idx: number) {
    if (blocks.length <= 1) {
      commitBlocks([{ kind: "text", text: "" }]);
      return;
    }
    const next = blocks.filter((_, i) => i !== idx);
    commitBlocks(next);
    setActiveBlockIdx(Math.max(0, idx - 1));
    setSlashIdx(null);
  }

  const heightClass =
    size === "full"
      ? "h-full"
      : panelMode === "bottom"
      ? size === "wide"
        ? "min-h-[440px]"
        : "min-h-[260px]"
      : size === "wide"
      ? "min-h-[580px]"
      : "min-h-[420px]";

  const containerClass =
    size === "full"
      ? "fixed inset-3 md:inset-6 z-50 rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] shadow-2xl flex flex-col overflow-hidden"
      : "rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-4 md:p-5 space-y-3";

  const drawerInner = (
    <div
      className={containerClass}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (slashIdx !== null) {
            e.stopPropagation();
            setSlashIdx(null);
          } else if (size === "full") {
            onChangeSize("wide");
          }
        }
      }}
    >
      {/* Top Header: Multi-Page Controls + Size + Mode */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${
          size === "full" ? "px-5 pt-4 pb-3 border-b border-[var(--border-subtle)]" : ""
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold">Saku Catatan</span>
          <span className="px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono">
            {notes.length} halaman
          </span>
          {savedHint ? (
            <span className="text-[11px] font-mono text-[var(--sage)]">
              {savedHint}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Panel Mode */}
          <div className="inline-flex rounded-full bg-[var(--inset)] border border-[var(--border-default)] p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => onChangePanelMode("right")}
              className={`px-2.5 py-1 rounded-full cursor-pointer ${
                panelMode === "right"
                  ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Kanan
            </button>
            <button
              type="button"
              onClick={() => onChangePanelMode("bottom")}
              className={`px-2.5 py-1 rounded-full cursor-pointer ${
                panelMode === "bottom"
                  ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Bawah
            </button>
          </div>

          {/* Drawer Size Switcher */}
          <div className="inline-flex rounded-full bg-[var(--inset)] border border-[var(--border-default)] p-0.5 text-[10px] font-semibold">
            {(
              [
                { id: "normal", label: "Normal" },
                { id: "wide", label: "Lebar" },
                { id: "full", label: "Penuh" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSize(opt.id)}
                className={`px-2.5 py-1 rounded-full cursor-pointer ${
                  size === opt.id
                    ? "bg-[var(--surface-hover)] text-[var(--text-primary)] font-bold border border-[var(--amber-border)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Tutup
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Content Area (optional Notion Left Pages Sidebar in Penuh mode) */}
      <div
        className={`flex-1 flex flex-col ${
          size === "full" ? "md:flex-row overflow-hidden" : "gap-2.5"
        }`}
      >
        {/* Page Switcher: Left Tree in Fullscreen, Compact Horizontal Strip otherwise */}
        {size === "full" ? (
          <aside className="md:w-64 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--inset)] p-4 flex flex-col gap-2 overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Semua Halaman
              </span>
              <button
                type="button"
                onClick={onCreateNote}
                className="px-2.5 py-1 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer"
              >
                + Baru
              </button>
            </div>
            {notes.length === 0 ? (
              <EmptyState
                compact
                title="Belum ada catatan"
                description="Buat halaman pertama untuk catatan kerja, belajar, atau ide."
                actionLabel="+ Catatan Pertama"
                onAction={onCreateNote}
              />
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs border cursor-pointer ${
                    n.id === activeNoteId
                      ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-bold"
                      : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                  }`}
                  onClick={() => onSelectNote(n.id)}
                >
                  <div className="min-w-0">
                    <div className="truncate">{n.title || "Tanpa Judul"}</div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                      {n.courseSlug} · {n.moduleId}
                    </div>
                  </div>
                  {notes.length > 1 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNote(n.id);
                      }}
                      title="Hapus catatan"
                      className="opacity-70 hover:opacity-100 text-[var(--coral)] text-xs px-1 cursor-pointer"
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </aside>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {notes.map((n) => (
              <div
                key={n.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] border shrink-0 cursor-pointer ${
                  n.id === activeNoteId
                    ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-bold"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                }`}
                onClick={() => onSelectNote(n.id)}
              >
                <span className="max-w-[140px] truncate">
                  {n.title || "Tanpa Judul"}
                </span>
                {notes.length > 1 ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNote(n.id);
                    }}
                    title="Hapus halaman ini"
                    className="text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
            <button
              type="button"
              onClick={onCreateNote}
              className="px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold shrink-0 cursor-pointer"
            >
              + Catatan Baru
            </button>
          </div>
        )}

        {/* Active Notion Document Body */}
        <div
          className={`flex-1 flex flex-col gap-3 ${
            size === "full" ? "p-5 md:p-8 overflow-y-auto max-w-4xl mx-auto w-full" : ""
          }`}
        >
          {/* Page H1 Title + Block View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Judul Halaman Catatan..."
              className="flex-1 min-w-[180px] bg-transparent text-xl md:text-2xl font-bold tracking-tight focus:outline-none border-b border-transparent focus:border-[var(--amber-border)] pb-1"
            />
            <div className="inline-flex rounded-full bg-[var(--inset)] border border-[var(--border-default)] p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setEditorMode("blocks")}
                className={`px-2.5 py-1 rounded-full cursor-pointer ${
                  editorMode === "blocks"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Notion Blok
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("markdown")}
                className={`px-2.5 py-1 rounded-full cursor-pointer ${
                  editorMode === "markdown"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Markdown
              </button>
            </div>
          </div>

          {/* Notion Block Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2 py-1.5">
            {SLASH_COMMANDS.map((cmd) => (
              <button
                key={cmd.kind}
                type="button"
                onClick={() => applyToolbarCommand(cmd.kind)}
                title={`${cmd.label} — ${cmd.hint}`}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--amber)] cursor-pointer transition-colors"
              >
                {cmd.badge}
              </button>
            ))}
            <span className="ml-auto text-[10px] font-mono text-[var(--text-muted)] px-1.5">
              Ketik <kbd className="px-1 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)]">/</kbd> untuk menu blok
            </span>
          </div>

          {/* Visual Notion Blocks OR Raw Markdown */}
          {editorMode === "blocks" ? (
            <div
              className={`rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 md:p-4 space-y-2 overflow-y-auto ${heightClass}`}
            >
              {blocks.map((block, idx) => (
                <div key={idx} className="relative group">
                  <div className="flex items-start gap-2">
                    {/* Left Block Type Pill */}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBlockIdx(idx);
                        setSlashIdx((prev) => (prev === idx ? null : idx));
                      }}
                      title="Ubah tipe blok atau sisipkan"
                      className={`mt-1 w-7 h-6 shrink-0 rounded-lg text-[10px] font-mono font-bold border cursor-pointer transition-colors ${
                        activeBlockIdx === idx
                          ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                          : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-75 group-hover:opacity-100"
                      }`}
                    >
                      {KIND_BADGE[block.kind]}
                    </button>

                    {/* Block Content */}
                    {block.kind === "divider" ? (
                      <div className="flex-1 flex items-center gap-2 py-2.5">
                        <hr className="flex-1 border-[var(--border-default)]" />
                        <button
                          type="button"
                          onClick={() => deleteBlock(idx)}
                          className="text-[10px] text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                        >
                          hapus
                        </button>
                      </div>
                    ) : block.kind === "code" ? (
                      <div className="flex-1 rounded-xl bg-[var(--code-bg)] border border-[var(--border-default)] p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                          <span>Kode ({block.lang || "text"})</span>
                          <button
                            type="button"
                            onClick={() => deleteBlock(idx)}
                            className="hover:text-[var(--coral)] cursor-pointer"
                          >
                            Hapus blok
                          </button>
                        </div>
                        <textarea
                          rows={Math.max(2, block.text.split("\n").length)}
                          value={block.text}
                          onFocus={() => setActiveBlockIdx(idx)}
                          onChange={(e) => {
                            const next = blocks.map((b, i) =>
                              i === idx ? { ...b, text: e.target.value } : b
                            );
                            commitBlocks(next);
                          }}
                          placeholder="Tulis kode atau query SQL..."
                          className="w-full bg-transparent text-[#EBD282] font-mono text-xs focus:outline-none resize-y"
                        />
                      </div>
                    ) : (
                      <div
                        className={`flex-1 flex items-start gap-2 rounded-xl px-2 py-1 ${
                          block.kind === "callout"
                            ? "bg-[var(--amber-tint)] border-l-4 border-[var(--amber)] px-3 py-2"
                            : ""
                        }`}
                      >
                        {block.kind === "todo" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(block.checked)}
                            onChange={() => {
                              const next = blocks.map((b, i) =>
                                i === idx ? { ...b, checked: !b.checked } : b
                              );
                              commitBlocks(next);
                            }}
                            className="mt-1.5 accent-[var(--amber)] w-4 h-4 cursor-pointer shrink-0"
                          />
                        ) : null}

                        {block.kind === "bullet" ? (
                          <span className="mt-1 text-[var(--amber)] font-bold shrink-0">
                            •
                          </span>
                        ) : null}

                        <textarea
                          rows={1}
                          ref={(el) => autoSize(el)}
                          value={block.text}
                          onFocus={() => setActiveBlockIdx(idx)}
                          onInput={(e) => autoSize(e.currentTarget)}
                          onChange={(e) => {
                            const val = e.target.value;
                            const next = blocks.map((b, i) =>
                              i === idx ? { ...b, text: val } : b
                            );
                            commitBlocks(next);
                            if (val.startsWith("/")) {
                              setSlashIdx(idx);
                              setSlashHighlight(0);
                            } else if (slashIdx === idx) {
                              setSlashIdx(null);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (slashIdx === idx && filteredSlash.length > 0) {
                              if (e.key === "ArrowDown") {
                                e.preventDefault();
                                setSlashHighlight(
                                  (h) => (h + 1) % filteredSlash.length
                                );
                                return;
                              }
                              if (e.key === "ArrowUp") {
                                e.preventDefault();
                                setSlashHighlight(
                                  (h) =>
                                    (h - 1 + filteredSlash.length) %
                                    filteredSlash.length
                                );
                                return;
                              }
                              if (e.key === "Enter") {
                                e.preventDefault();
                                convertBlock(
                                  idx,
                                  filteredSlash[slashHighlight].kind
                                );
                                return;
                              }
                            }
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              const continueKind =
                                block.kind === "todo" || block.kind === "bullet"
                                  ? block.kind
                                  : "text";
                              insertBlockAfter(idx, continueKind);
                            } else if (
                              e.key === "Backspace" &&
                              block.text === "" &&
                              blocks.length > 1
                            ) {
                              e.preventDefault();
                              if (block.kind !== "text") {
                                convertBlock(idx, "text", false);
                              } else {
                                deleteBlock(idx);
                              }
                            }
                          }}
                          placeholder={
                            idx === 0
                              ? "Ketik catatan atau '/' untuk Heading 1, To-Do, Callout..."
                              : "Ketik '/' untuk blok..."
                          }
                          className={`w-full bg-transparent focus:outline-none resize-none overflow-hidden leading-snug ${
                            block.kind === "h1"
                              ? "text-2xl font-bold tracking-tight text-[var(--text-primary)] py-1"
                              : block.kind === "h2"
                              ? "text-lg font-bold text-[var(--text-primary)] py-0.5"
                              : block.kind === "h3"
                              ? "text-base font-semibold text-[var(--text-primary)]"
                              : block.kind === "todo" && block.checked
                              ? "text-sm line-through text-[var(--text-muted)]"
                              : "text-sm text-[var(--text-secondary)]"
                          }`}
                        />
                      </div>
                    )}
                  </div>

                  {/* Floating Slash Menu Popup */}
                  {slashIdx === idx ? (
                    <div className="mt-1 ml-9 w-64 rounded-2xl bg-[var(--surface)] border border-[var(--amber-border)] shadow-2xl p-1.5 z-40">
                      <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Pilih Blok Notion
                      </div>
                      {filteredSlash.length === 0 ? (
                        <div className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                          Tidak ada blok cocok.
                        </div>
                      ) : (
                        filteredSlash.map((cmd, cIdx) => (
                          <button
                            key={cmd.kind}
                            type="button"
                            onClick={() => convertBlock(idx, cmd.kind)}
                            className={`w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                              cIdx === slashHighlight
                                ? "bg-[var(--amber-tint)] text-[var(--amber)]"
                                : "hover:bg-[var(--inset)] text-[var(--text-primary)]"
                            }`}
                          >
                            <span className="w-7 h-6 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] flex items-center justify-center font-mono text-[10px] font-bold">
                              {cmd.badge}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold leading-tight">
                                {cmd.label}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] truncate">
                                {cmd.hint}
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              ))}

              <button
                type="button"
                onClick={() => insertBlockAfter(blocks.length - 1, "text")}
                className="w-full text-left px-9 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--amber)] cursor-pointer"
              >
                + Tambah blok baru...
              </button>
            </div>
          ) : (
            <textarea
              ref={rawTextareaRef}
              value={contentMd}
              onChange={(e) => onChangeContent(e.target.value)}
              placeholder="# Judul Besar&#10;## Subjudul&#10;- [ ] Tugas..."
              className={`w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3.5 font-mono text-xs focus:outline-none focus:border-[var(--amber)] ${heightClass}`}
            />
          )}

          {/* Footer Save & Export */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onExportMd}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer hover:border-[var(--amber-border)]"
            >
              Export .md
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Catatan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (size === "full") {
    return (
      <>
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
          onClick={() => onChangeSize("wide")}
        />
        {drawerInner}
      </>
    );
  }

  return drawerInner;
}
