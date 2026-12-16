"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code,
  Code2,
  Download,
  GripHorizontal,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PanelBottom,
  PanelRight,
  Plus,
  Quote,
  Redo2,
  Save,
  Strikethrough,
  Trash2,
  Undo2,
  X,
  Youtube,
} from "lucide-react";
import {
  compressImageFileToDataUrl,
  extractVideoEmbed,
} from "@/lib/media-embed";
import { renderInlineMarkdown } from "./MarkdownLesson";
import { ScrollTabs } from "./ScrollTabs";
import { showCielToast } from "@/components/CielToast";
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
  | "numbered"
  | "callout"
  | "code"
  | "divider"
  | "image"
  | "video";

interface NoteBlock {
  kind: BlockKind;
  text: string;
  checked?: boolean;
  lang?: string;
  src?: string;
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
  { kind: "numbered", badge: "1.", label: "Daftar Bernomor", hint: "Urutan langkah 1, 2, 3", keywords: "numbered ordered list angka nomor langkah" },
  { kind: "callout", badge: "❝", label: "Callout Sorotan", hint: "Kotak highlight penting", keywords: "callout quote catatan sorotan" },
  { kind: "code", badge: "</>", label: "Blok Kode", hint: "Snippet kode monospace", keywords: "code kode snippet sql ts" },
  { kind: "image", badge: "IMG", label: "Sisipkan Gambar", hint: "Upload atau paste gambar", keywords: "image gambar foto screenshot png" },
  { kind: "video", badge: "VID", label: "Embed Video / YouTube", hint: "Putar video YouTube di catatan", keywords: "video youtube embed link" },
  { kind: "divider", badge: "—", label: "Pembatas", hint: "Garis pemisah horizontal", keywords: "divider garis hr" },
];

export function parseNoteBlocks(md: string): NoteBlock[] {
  const lines = (md || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: NoteBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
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

    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({
        kind: "image",
        text: imgMatch[1] || "Gambar Catatan",
        src: imgMatch[2],
      });
      i += 1;
      continue;
    }

    const vidTagMatch = trimmed.match(/^@\[video\]\(([^)]+)\)$/i);
    if (vidTagMatch) {
      blocks.push({
        kind: "video",
        text: vidTagMatch[1],
        src: vidTagMatch[1],
      });
      i += 1;
      continue;
    }

    if (
      /^https?:\/\/\S+$/i.test(trimmed) &&
      extractVideoEmbed(trimmed)?.provider === "youtube"
    ) {
      blocks.push({
        kind: "video",
        text: trimmed,
        src: trimmed,
      });
      i += 1;
      continue;
    }

    const h3Match = line.match(/^###(?:\s+(.*))?$/);
    const h2Match = line.match(/^##(?:\s+(.*))?$/);
    const h1Match = line.match(/^#(?:\s+(.*))?$/);
    const todoMatch = line.match(/^\s*-\s+\[([xX ])\]\s*(.*)$/);
    const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
    const numberedMatch = line.match(/^\s*\d+\.\s+(.*)$/);
    const calloutMatch = line.match(/^\s*>\s?(.*)$/);

    if (/^[-_*─━═—]{3,}$/.test(trimmed)) {
      blocks.push({ kind: "divider", text: "" });
    } else if (h3Match) {
      blocks.push({ kind: "h3", text: h3Match[1] ?? "" });
    } else if (h2Match) {
      blocks.push({ kind: "h2", text: h2Match[1] ?? "" });
    } else if (h1Match) {
      blocks.push({ kind: "h1", text: h1Match[1] ?? "" });
    } else if (todoMatch) {
      blocks.push({
        kind: "todo",
        checked: todoMatch[1].toLowerCase() === "x",
        text: todoMatch[2] ?? "",
      });
    } else if (bulletMatch) {
      blocks.push({ kind: "bullet", text: bulletMatch[1] ?? "" });
    } else if (numberedMatch) {
      blocks.push({ kind: "numbered", text: numberedMatch[1] ?? "" });
    } else if (calloutMatch) {
      blocks.push({ kind: "callout", text: calloutMatch[1] ?? "" });
    } else {
      blocks.push({ kind: "text", text: line });
    }
    i += 1;
  }

  return blocks.length > 0 ? blocks : [{ kind: "text", text: "" }];
}

export function serializeNoteBlocks(blocks: NoteBlock[]): string {
  let numberedRun = 0;
  return blocks
    .map((b) => {
      if (b.kind === "numbered") {
        numberedRun += 1;
        return `${numberedRun}. ${b.text}`;
      }
      numberedRun = 0;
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
        case "image":
          return `![${(b.text || "Gambar").replace(/\]/g, "")}](${b.src || ""})`;
        case "video":
          return `@[video](${b.src || b.text || ""})`;
        default:
          return b.text;
      }
    })
    .join("\n");
}

function autoSize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  const targetH = Math.max(22, el.scrollHeight);
  el.style.height = `${targetH}px`;
}

interface HistorySnapshot {
  title: string;
  contentMd: string;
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
  dockMode?: "inline" | "sticky-edge";
  onLayoutMetricsChange?: (metrics: {
    side: "right" | "bottom";
    collapsed: boolean;
    sizePx: number;
  }) => void;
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
  dockMode = "inline",
  onLayoutMetricsChange,
}: NotionNotesDrawerProps) {
  const [editorMode, setEditorMode] = useState<"blocks" | "markdown">("blocks");
  const [activeBlockIdx, setActiveBlockIdx] = useState<number>(0);
  const [focusedBlockIdx, setFocusedBlockIdx] = useState<number | null>(null);
  const [slashIdx, setSlashIdx] = useState<number | null>(null);
  const [slashHighlight, setSlashHighlight] = useState(0);
  const [videoPromptOpen, setVideoPromptOpen] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Sticky edge drawer state (resize + collapse)
  const [isDesktop, setIsDesktop] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);
  const [rightWidth, setRightWidth] = useState(390);
  const [bottomHeight, setBottomHeight] = useState(310);
  const [isResizing, setIsResizing] = useState(false);
  const dragResizeRef = useRef<{
    active: boolean;
    side: "right" | "bottom";
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    startCollapsed: boolean;
    moved: boolean;
  }>({
    active: false,
    side: "right",
    startX: 0,
    startY: 0,
    startW: 390,
    startH: 310,
    startCollapsed: false,
    moved: false,
  });

  useEffect(() => {
    function syncEnv() {
      setIsDesktop(window.innerWidth >= 768);
      try {
        setSidebarCollapsed(window.localStorage.getItem("ciel_sidebar_collapsed") === "1");
      } catch {
        // ignore
      }
    }
    syncEnv();

    try {
      const savedW = Number(window.localStorage.getItem("ciel_drawer_right_w"));
      if (savedW >= 260 && savedW <= 760) setRightWidth(savedW);
      const savedH = Number(window.localStorage.getItem("ciel_drawer_bottom_h"));
      if (savedH >= 160 && savedH <= 720) setBottomHeight(savedH);
      setDrawerCollapsed(window.localStorage.getItem("ciel_drawer_collapsed") === "1");
    } catch {
      // ignore
    }

    function onSidebarChange(e: Event) {
      setSidebarCollapsed(Boolean((e as CustomEvent<boolean>).detail));
    }
    function onNotesExpand() {
      persistCollapsed(false);
    }

    window.addEventListener("resize", syncEnv);
    window.addEventListener("ciel-sidebar-change", onSidebarChange);
    window.addEventListener("ciel-notes-expand", onNotesExpand);
    return () => {
      window.removeEventListener("resize", syncEnv);
      window.removeEventListener("ciel-sidebar-change", onSidebarChange);
      window.removeEventListener("ciel-notes-expand", onNotesExpand);
    };
  }, []);

  const effectiveSide: "right" | "bottom" =
    dockMode === "sticky-edge" && !isDesktop ? "bottom" : panelMode;

  useEffect(() => {
    if (dockMode !== "sticky-edge" || size === "full") {
      onLayoutMetricsChange?.({ side: effectiveSide, collapsed: true, sizePx: 0 });
      return;
    }
    const sizePx = drawerCollapsed
      ? 48
      : effectiveSide === "right"
      ? rightWidth
      : bottomHeight;
    onLayoutMetricsChange?.({
      side: effectiveSide,
      collapsed: drawerCollapsed,
      sizePx,
    });
  }, [
    dockMode,
    size,
    effectiveSide,
    drawerCollapsed,
    rightWidth,
    bottomHeight,
    onLayoutMetricsChange,
  ]);

  function persistCollapsed(next: boolean) {
    setDrawerCollapsed(next);
    try {
      window.localStorage.setItem("ciel_drawer_collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    function onWinMove(e: PointerEvent) {
      const st = dragResizeRef.current;
      if (!st.active) return;
      const dx = st.startX - e.clientX;
      const dy = st.startY - e.clientY;
      if (!st.moved && Math.hypot(dx, dy) > 5) {
        st.moved = true;
      }
      if (!st.moved) return;

      if (st.side === "right") {
        const maxW = Math.max(300, Math.min(720, window.innerWidth - 220));
        const baseW = st.startCollapsed ? 44 : st.startW;
        const targetW = baseW + dx;
        if (targetW < 180) {
          persistCollapsed(true);
        } else {
          persistCollapsed(false);
          const clamped = Math.max(260, Math.min(maxW, Math.round(targetW)));
          setRightWidth(clamped);
          try {
            window.localStorage.setItem("ciel_drawer_right_w", String(clamped));
          } catch {
            // ignore
          }
        }
      } else {
        const maxH = Math.max(220, Math.floor(window.innerHeight * 0.78));
        const baseH = st.startCollapsed ? 44 : st.startH;
        const targetH = baseH + dy;
        if (targetH < 120) {
          persistCollapsed(true);
        } else {
          persistCollapsed(false);
          const clamped = Math.max(170, Math.min(maxH, Math.round(targetH)));
          setBottomHeight(clamped);
          try {
            window.localStorage.setItem("ciel_drawer_bottom_h", String(clamped));
          } catch {
            // ignore
          }
        }
      }
    }

    function onWinUp() {
      const st = dragResizeRef.current;
      if (!st.active) return;
      st.active = false;
      setIsResizing(false);
      if (!st.moved && st.startCollapsed) {
        persistCollapsed(false);
      }
    }

    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
    return () => {
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
    };
  }, []);

  function startEdgeDrag(e: React.PointerEvent, side: "right" | "bottom") {
    if ((e.target as HTMLElement)?.closest("button")) return;
    e.preventDefault();
    dragResizeRef.current = {
      active: true,
      side,
      startX: e.clientX,
      startY: e.clientY,
      startW: rightWidth,
      startH: bottomHeight,
      startCollapsed: drawerCollapsed,
      moved: false,
    };
    setIsResizing(true);
  }

  const rawTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const blockInputRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Per-note undo/redo stack
  const undoStackRef = useRef<HistorySnapshot[]>([]);
  const redoStackRef = useRef<HistorySnapshot[]>([]);
  const lastTrackedRef = useRef<{ noteId: string; snap: HistorySnapshot; at: number }>({
    noteId: activeNoteId,
    snap: { title, contentMd },
    at: 0,
  });
  const [historyTick, setHistoryTick] = useState(0);

  useEffect(() => {
    if (lastTrackedRef.current.noteId !== activeNoteId) {
      undoStackRef.current = [];
      redoStackRef.current = [];
      lastTrackedRef.current = {
        noteId: activeNoteId,
        snap: { title, contentMd },
        at: Date.now(),
      };
      setSlashIdx(null);
      setFocusedBlockIdx(null);
      setHistoryTick((t) => t + 1);
    }
  }, [activeNoteId, title, contentMd]);

  function recordAndApply(nextTitle: string, nextContentMd: string, immediate = false) {
    const now = Date.now();
    const prev = lastTrackedRef.current.snap;
    if (prev.title !== nextTitle || prev.contentMd !== nextContentMd) {
      const shouldPush =
        immediate ||
        now - lastTrackedRef.current.at > 450 ||
        undoStackRef.current.length === 0;
      if (shouldPush) {
        undoStackRef.current = [...undoStackRef.current.slice(-59), prev];
      }
      redoStackRef.current = [];
      lastTrackedRef.current = {
        noteId: activeNoteId,
        snap: { title: nextTitle, contentMd: nextContentMd },
        at: now,
      };
      setHistoryTick((t) => t + 1);
    }

    if (nextTitle !== title) onChangeTitle(nextTitle);
    if (nextContentMd !== contentMd) onChangeContent(nextContentMd);
  }

  function handleUndo() {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const target = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-59), { title, contentMd }];
    lastTrackedRef.current = {
      noteId: activeNoteId,
      snap: target,
      at: Date.now(),
    };
    setHistoryTick((t) => t + 1);
    if (target.title !== title) onChangeTitle(target.title);
    if (target.contentMd !== contentMd) onChangeContent(target.contentMd);
  }

  function handleRedo() {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const target = stack[stack.length - 1];
    redoStackRef.current = stack.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-59), { title, contentMd }];
    lastTrackedRef.current = {
      noteId: activeNoteId,
      snap: target,
      at: Date.now(),
    };
    setHistoryTick((t) => t + 1);
    if (target.title !== title) onChangeTitle(target.title);
    if (target.contentMd !== contentMd) onChangeContent(target.contentMd);
  }

  const canUndo = historyTick >= 0 && undoStackRef.current.length > 0;
  const canRedo = historyTick >= 0 && redoStackRef.current.length > 0;

  const blocks = useMemo(() => parseNoteBlocks(contentMd), [contentMd]);

  useLayoutEffect(() => {
    if (editorMode !== "blocks") return;
    blockInputRefs.current.forEach((el) => {
      if (el) autoSize(el);
    });
  }, [blocks, panelMode, size, editorMode, focusedBlockIdx]);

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

  function commitBlocks(nextBlocks: NoteBlock[], immediate = false) {
    recordAndApply(title, serializeNoteBlocks(nextBlocks), immediate);
  }

  function focusBlock(idx: number) {
    setActiveBlockIdx(idx);
    setFocusedBlockIdx(idx);
    window.setTimeout(() => {
      const el = blockInputRefs.current[idx];
      if (el) {
        autoSize(el);
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 15);
  }

  async function handleInsertImageFiles(files: FileList | File[], insertAtIdx?: number) {
    const imgFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (imgFiles.length === 0) return;
    setUploadingImage(true);
    try {
      const compressed: NoteBlock[] = [];
      for (const file of imgFiles.slice(0, 3)) {
        const src = await compressImageFileToDataUrl(file);
        const label = file.name.replace(/\.[^.]+$/, "") || "Screenshot";
        compressed.push({ kind: "image", text: label, src });
      }
      const idx =
        typeof insertAtIdx === "number"
          ? insertAtIdx
          : activeBlockIdx >= 0 && activeBlockIdx < blocks.length
          ? activeBlockIdx
          : blocks.length - 1;
      const next = [...blocks];
      const replaceCurrent =
        next[idx]?.kind === "text" && (next[idx]?.text.trim() === "" || next[idx]?.text.startsWith("/"));
      if (replaceCurrent) {
        next.splice(idx, 1, ...compressed, { kind: "text", text: "" });
      } else {
        next.splice(idx + 1, 0, ...compressed);
      }
      commitBlocks(next, true);
      setSlashIdx(null);
      showCielToast("Gambar berhasil disisipkan ke catatan.");
    } catch {
      showCielToast({ message: "Gagal memproses file gambar.", tone: "coral" });
    } finally {
      setUploadingImage(false);
    }
  }

  function insertVideoEmbed(rawUrl: string, atIdx?: number) {
    const info = extractVideoEmbed(rawUrl);
    const clean = rawUrl.trim();
    if (!info || !clean) {
      showCielToast({
        message: "Masukkan URL YouTube atau MP4 yang valid.",
        tone: "coral",
      });
      return;
    }
    const idx =
      typeof atIdx === "number"
        ? atIdx
        : activeBlockIdx >= 0 && activeBlockIdx < blocks.length
        ? activeBlockIdx
        : blocks.length - 1;
    const next = [...blocks];
    const replaceCurrent =
      next[idx]?.kind === "text" &&
      (next[idx]?.text.trim() === "" || next[idx]?.text.startsWith("/"));
    const videoBlock: NoteBlock = { kind: "video", text: info.watchUrl, src: info.watchUrl };
    if (replaceCurrent) {
      next.splice(idx, 1, videoBlock, { kind: "text", text: "" });
    } else {
      next.splice(idx + 1, 0, videoBlock);
    }
    commitBlocks(next, true);
    setVideoPromptOpen(false);
    setVideoUrlInput("");
    setSlashIdx(null);
    showCielToast("Video berhasil di-embed ke catatan.");
  }

  function convertBlock(idx: number, kind: BlockKind, cleanSlash = true) {
    if (kind === "image") {
      setSlashIdx(null);
      setActiveBlockIdx(idx);
      imageInputRef.current?.click();
      return;
    }
    if (kind === "video") {
      setSlashIdx(null);
      setActiveBlockIdx(idx);
      setVideoPromptOpen(true);
      return;
    }
    const next = blocks.map((b, i) => {
      if (i !== idx) return b;
      const cleanedText = cleanSlash && b.text.startsWith("/") ? "" : b.text;
      return {
        ...b,
        kind,
        text: kind === "divider" ? "" : cleanedText,
        checked: kind === "todo" ? Boolean(b.checked) : undefined,
      };
    });
    commitBlocks(next, true);
    setSlashIdx(null);
    setSlashHighlight(0);
    setActiveBlockIdx(idx);
    focusBlock(idx);
  }

  function applyToolbarCommand(kind: BlockKind) {
    if (kind === "image") {
      imageInputRef.current?.click();
      return;
    }
    if (kind === "video") {
      setVideoPromptOpen((v) => !v);
      return;
    }

    if (editorMode === "markdown" && rawTextareaRef.current) {
      const el = rawTextareaRef.current;
      const start = el.selectionStart ?? contentMd.length;
      const prefixMap: Record<Exclude<BlockKind, "image" | "video">, string> = {
        h1: "\n# Judul Baru",
        h2: "\n## Subjudul",
        h3: "\n### Sub-bagian",
        text: "\n",
        todo: "\n- [ ] Tugas baru",
        bullet: "\n- Poin baru",
        numbered: "\n1. Langkah baru",
        callout: "\n> **Catatan:** ",
        code: "\n```\n// tulis kode\n```",
        divider: "\n---\n",
      };
      const snippet = prefixMap[kind];
      const next = contentMd.slice(0, start) + snippet + contentMd.slice(start);
      recordAndApply(title, next, true);
      return;
    }

    const targetIdx =
      activeBlockIdx >= 0 && activeBlockIdx < blocks.length
        ? activeBlockIdx
        : blocks.length - 1;
    convertBlock(targetIdx, kind, false);
  }

  function applyInlineFormat(
    el: HTMLTextAreaElement,
    markerLeft: string,
    markerRight: string,
    placeholder: string,
    updateFn: (nextValue: string) => void
  ) {
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const val = el.value;
    const selected = val.slice(start, end);
    const lLen = markerLeft.length;
    const rLen = markerRight.length;

    let nextValue: string;
    let nextSelStart: number;
    let nextSelEnd: number;

    const wrappedOutside =
      start >= lLen &&
      val.slice(start - lLen, start) === markerLeft &&
      val.slice(end, end + rLen) === markerRight;

    if (
      selected &&
      selected.startsWith(markerLeft) &&
      selected.endsWith(markerRight) &&
      selected.length >= lLen + rLen
    ) {
      const unwrapped = selected.slice(lLen, selected.length - rLen);
      nextValue = val.slice(0, start) + unwrapped + val.slice(end);
      nextSelStart = start;
      nextSelEnd = start + unwrapped.length;
    } else if (selected && wrappedOutside) {
      nextValue = val.slice(0, start - lLen) + selected + val.slice(end + rLen);
      nextSelStart = start - lLen;
      nextSelEnd = nextSelStart + selected.length;
    } else if (selected) {
      const wrapped = `${markerLeft}${selected}${markerRight}`;
      nextValue = val.slice(0, start) + wrapped + val.slice(end);
      nextSelStart = start + lLen;
      nextSelEnd = nextSelStart + selected.length;
    } else {
      const wrapped = `${markerLeft}${placeholder}${markerRight}`;
      nextValue = val.slice(0, start) + wrapped + val.slice(end);
      nextSelStart = start + lLen;
      nextSelEnd = nextSelStart + placeholder.length;
    }

    updateFn(nextValue);
    window.setTimeout(() => {
      autoSize(el);
      el.focus();
      el.setSelectionRange(nextSelStart, nextSelEnd);
    }, 0);
  }

  function applyToolbarInlineFormat(
    markerLeft: string,
    markerRight: string,
    placeholder: string
  ) {
    if (editorMode === "markdown" && rawTextareaRef.current) {
      applyInlineFormat(
        rawTextareaRef.current,
        markerLeft,
        markerRight,
        placeholder,
        (nextText) => recordAndApply(title, nextText, true)
      );
      return;
    }

    const idx =
      focusedBlockIdx !== null && focusedBlockIdx >= 0 && focusedBlockIdx < blocks.length
        ? focusedBlockIdx
        : activeBlockIdx >= 0 && activeBlockIdx < blocks.length
        ? activeBlockIdx
        : 0;
    const target = blocks[idx];
    if (
      !target ||
      target.kind === "divider" ||
      target.kind === "image" ||
      target.kind === "video" ||
      target.kind === "code"
    ) {
      return;
    }

    const el = blockInputRefs.current[idx];
    if (el && focusedBlockIdx === idx) {
      applyInlineFormat(el, markerLeft, markerRight, placeholder, (nextText) => {
        const next = blocks.map((b, i) => (i === idx ? { ...b, text: nextText } : b));
        commitBlocks(next, true);
      });
      return;
    }

    const trimmedText = target.text.trim();
    const lLen = markerLeft.length;
    const rLen = markerRight.length;
    if (trimmedText) {
      const isWrapped =
        trimmedText.startsWith(markerLeft) &&
        trimmedText.endsWith(markerRight) &&
        trimmedText.length > lLen + rLen;
      const nextText = isWrapped
        ? trimmedText.slice(lLen, trimmedText.length - rLen)
        : `${markerLeft}${target.text}${markerRight}`;
      const next = blocks.map((b, i) => (i === idx ? { ...b, text: nextText } : b));
      commitBlocks(next, true);
      return;
    }

    setActiveBlockIdx(idx);
    setFocusedBlockIdx(idx);
    const wrapped = `${markerLeft}${placeholder}${markerRight}`;
    const next = blocks.map((b, i) => (i === idx ? { ...b, text: wrapped } : b));
    commitBlocks(next, true);
    window.setTimeout(() => {
      const nextEl = blockInputRefs.current[idx];
      if (nextEl) {
        autoSize(nextEl);
        nextEl.focus();
        nextEl.setSelectionRange(lLen, lLen + placeholder.length);
      }
    }, 20);
  }

  function handleShortcutKeyDown(
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    idx?: number
  ): boolean {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return false;

    const k = e.key.toLowerCase();
    if (k === "s") {
      e.preventDefault();
      onSave();
      return true;
    }
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
      return true;
    }
    if ((k === "z" && e.shiftKey) || k === "y") {
      e.preventDefault();
      handleRedo();
      return true;
    }

    const updateTarget = (nextText: string) => {
      if (typeof idx === "number") {
        const next = blocks.map((b, i) => (i === idx ? { ...b, text: nextText } : b));
        commitBlocks(next, true);
      } else {
        recordAndApply(title, nextText, true);
      }
    };

    if (k === "b") {
      e.preventDefault();
      applyInlineFormat(e.currentTarget, "**", "**", "tebal", updateTarget);
      return true;
    }
    if (k === "i") {
      e.preventDefault();
      applyInlineFormat(e.currentTarget, "*", "*", "miring", updateTarget);
      return true;
    }
    if (k === "e") {
      e.preventDefault();
      applyInlineFormat(e.currentTarget, "`", "`", "kode", updateTarget);
      return true;
    }
    if (k === "k") {
      e.preventDefault();
      applyInlineFormat(e.currentTarget, "[", "](https://)", "tautan", updateTarget);
      return true;
    }
    if (k === "x" && e.shiftKey) {
      e.preventDefault();
      applyInlineFormat(e.currentTarget, "~~", "~~", "coret", updateTarget);
      return true;
    }

    return false;
  }

  function insertBlockAfter(idx: number, kind: BlockKind = "text") {
    const next = [...blocks];
    next.splice(idx + 1, 0, { kind, text: "", checked: false });
    commitBlocks(next, true);
    setActiveBlockIdx(idx + 1);
    setSlashIdx(null);
    focusBlock(idx + 1);
  }

  function deleteBlock(idx: number) {
    if (blocks.length <= 1) {
      commitBlocks([{ kind: "text", text: "" }], true);
      return;
    }
    const next = blocks.filter((_, i) => i !== idx);
    commitBlocks(next, true);
    const targetIdx = Math.max(0, idx - 1);
    setActiveBlockIdx(targetIdx);
    setSlashIdx(null);
    focusBlock(targetIdx);
  }

  const isStickyEdge = dockMode === "sticky-edge" && size !== "full";
  const heightClass =
    size === "full" || isStickyEdge
      ? "flex-1 min-h-0"
      : panelMode === "bottom"
      ? size === "wide"
        ? "min-h-[380px]"
        : "min-h-[240px]"
      : size === "wide"
      ? "min-h-[540px]"
      : "min-h-[400px]";

  const stickyLeftOffset = sidebarCollapsed ? "md:left-11" : "md:left-[4.5rem]";
  const stickyContainerStyle: React.CSSProperties | undefined = isStickyEdge
    ? effectiveSide === "right"
      ? { width: drawerCollapsed ? 44 : rightWidth }
      : { height: drawerCollapsed ? 44 : bottomHeight }
    : undefined;

  const containerClass =
    size === "full"
      ? "fixed inset-3 md:inset-5 z-50 rounded-3xl bg-[var(--surface)] border border-[var(--amber-border)] shadow-2xl flex flex-col overflow-hidden"
      : isStickyEdge
      ? effectiveSide === "right"
        ? `fixed top-2.5 bottom-2.5 right-2.5 z-40 rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl flex overflow-hidden ${
            isResizing ? "transition-none" : "transition-[width] duration-150"
          }`
        : `fixed bottom-16 md:bottom-2 left-2.5 right-2.5 ${stickyLeftOffset} md:right-3 z-40 rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] shadow-2xl flex flex-col overflow-hidden ${
            isResizing ? "transition-none" : "transition-[height] duration-150"
          }`
      : "rounded-3xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 md:p-4 space-y-2.5 shadow-[var(--shadow-card)]";

  if (isStickyEdge && drawerCollapsed) {
    if (effectiveSide === "right") {
      return (
        <aside
          aria-label="Saku Catatan (Tarik dari Kanan)"
          style={stickyContainerStyle}
          onPointerDown={(e) => startEdgeDrag(e, "right")}
          className={`${containerClass} flex-col items-center justify-between py-3 px-1 cursor-ew-resize select-none touch-none border-[var(--amber-border)]/60 hover:border-[var(--amber)]`}
        >
          <button
            type="button"
            onClick={() => persistCollapsed(false)}
            title="Tarik atau klik untuk membuka Catatan"
            aria-label="Buka Drawer Catatan"
            className="p-1.5 rounded-full bg-[var(--amber-tint)] text-[var(--amber)] hover:bg-[var(--amber)] hover:text-[var(--amber-ink)] cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => persistCollapsed(false)}
            className="flex flex-col items-center gap-2 py-2 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold tracking-wide">
              Saku Catatan
            </span>
            <span className="w-5 h-5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono flex items-center justify-center">
              {notes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangePanelMode("bottom");
              persistCollapsed(false);
            }}
            title="Pindah ke Drawer Bawah"
            aria-label="Pindah ke Drawer Bawah"
            className="p-1.5 rounded-full bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
        </aside>
      );
    }

    return (
      <aside
        aria-label="Saku Catatan (Tarik ke Atas)"
        style={stickyContainerStyle}
        onPointerDown={(e) => startEdgeDrag(e, "bottom")}
        className={`${containerClass} justify-center px-3 cursor-ns-resize select-none touch-none border-[var(--amber-border)]/60 hover:border-[var(--amber)]`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => persistCollapsed(false)}
            className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer"
          >
            <GripHorizontal className="w-4 h-4 text-[var(--text-muted)]" />
            <span>Saku Catatan</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono">
              {notes.length}
            </span>
            <span className="hidden sm:inline text-[11px] font-normal text-[var(--text-muted)]">
              Tarik ke atas untuk membuka
            </span>
          </button>

          <div className="hidden sm:block w-14 h-1.5 rounded-full bg-[var(--border-default)]" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangePanelMode("right");
                persistCollapsed(false);
              }}
              title="Pindah ke Drawer Kanan"
              aria-label="Catatan di Kanan"
              className="hidden md:inline-flex p-1.5 rounded-full bg-[var(--inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <PanelRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => persistCollapsed(false)}
              title="Tarik Catatan ke Atas"
              aria-label="Buka Drawer Catatan"
              className="p-1.5 rounded-full bg-[var(--amber-tint)] text-[var(--amber)] hover:bg-[var(--amber)] hover:text-[var(--amber-ink)] cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  const drawerInner = (
    <div
      style={stickyContainerStyle}
      className={containerClass}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          void handleInsertImageFiles(e.dataTransfer.files);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (videoPromptOpen) {
            e.stopPropagation();
            setVideoPromptOpen(false);
          } else if (slashIdx !== null) {
            e.stopPropagation();
            setSlashIdx(null);
          } else if (size === "full") {
            onChangeSize("normal");
          }
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          onSave();
        }
      }}
    >
      {isResizing ? (
        <div
          className="fixed inset-0 z-[90]"
          style={{ cursor: effectiveSide === "bottom" ? "ns-resize" : "ew-resize" }}
        />
      ) : null}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleInsertImageFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Sticky Edge Pull Handle (Right Edge Vertical Bar OR Bottom Edge Top Bar) */}
      {isStickyEdge && effectiveSide === "right" ? (
        <div
          role="separator"
          aria-orientation="vertical"
          title="Tarik kiri/kanan untuk ubah lebar atau lipat drawer"
          onPointerDown={(e) => startEdgeDrag(e, "right")}
          className="w-4 shrink-0 flex flex-col items-center justify-center gap-2 cursor-ew-resize select-none touch-none border-r border-[var(--border-subtle)] bg-[var(--inset)]/70 hover:bg-[var(--amber-tint)]/35 group transition-colors"
        >
          <span className="w-1 h-14 rounded-full bg-[var(--border-default)] group-hover:bg-[var(--amber)] transition-colors" />
        </div>
      ) : null}

      {isStickyEdge && effectiveSide === "bottom" ? (
        <div
          role="separator"
          aria-orientation="horizontal"
          title="Tarik atas/bawah untuk ubah tinggi atau lipat drawer"
          onPointerDown={(e) => startEdgeDrag(e, "bottom")}
          className="h-6 shrink-0 flex items-center justify-center cursor-ns-resize select-none touch-none border-b border-[var(--border-subtle)] bg-[var(--inset)]/70 hover:bg-[var(--amber-tint)]/35 group transition-colors"
        >
          <span className="w-14 h-1.5 rounded-full bg-[var(--border-default)] group-hover:bg-[var(--amber)] transition-colors" />
        </div>
      ) : null}

      <div
        className={`flex-1 flex flex-col min-w-0 min-h-0 ${
          isStickyEdge ? "p-3 md:p-3.5 space-y-2.5" : ""
        }`}
      >
        {/* Compact Top Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            size === "full" ? "px-5 pt-4 pb-3 border-b border-[var(--border-subtle)]" : ""
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-[var(--text-primary)]">Saku Catatan</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono">
              {notes.length}
            </span>
            {savedHint ? (
              <span className="text-[11px] font-mono text-[var(--sage)] truncate">
                {savedHint}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Single Kanan / Bawah Switch */}
            <div className="inline-flex rounded-full bg-[var(--inset)] border border-[var(--border-default)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  onChangePanelMode("right");
                  persistCollapsed(false);
                }}
                title="Drawer di Kanan"
                aria-label="Catatan di Kanan"
                aria-pressed={panelMode === "right"}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  panelMode === "right"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangePanelMode("bottom");
                  persistCollapsed(false);
                }}
                title="Drawer di Bawah"
                aria-label="Catatan di Bawah"
                aria-pressed={panelMode === "bottom"}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  panelMode === "bottom"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <PanelBottom className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Single Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => onChangeSize(size === "full" ? "normal" : "full")}
              title={size === "full" ? "Keluar Layar Penuh" : "Layar Penuh"}
              aria-label={size === "full" ? "Keluar Layar Penuh" : "Layar Penuh"}
              aria-pressed={size === "full"}
              className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer transition-colors"
            >
              {size === "full" ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Edge Collapse Button (in Sticky Drawer) OR onClose (in Inline Drawer) */}
            {isStickyEdge ? (
              <button
                type="button"
                onClick={() => persistCollapsed(true)}
                title={effectiveSide === "right" ? "Lipat ke Kanan" : "Lipat ke Bawah"}
                aria-label={effectiveSide === "right" ? "Lipat ke Kanan" : "Lipat ke Bawah"}
                className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {effectiveSide === "right" ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : onClose ? (
              <button
                type="button"
                onClick={onClose}
                title="Tutup Saku Catatan"
                aria-label="Tutup Saku Catatan"
                className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Main Content Area */}
        <div
          className={`flex-1 flex flex-col min-h-0 ${
            size === "full" ? "md:flex-row overflow-hidden" : "gap-2.5"
          }`}
        >
        {/* Fullscreen Left Pages Tree */}
        {size === "full" ? (
          <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--inset)] p-3 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Halaman ({notes.length})
              </span>
              <button
                type="button"
                onClick={onCreateNote}
                title="Buat Halaman Baru"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[10px] font-bold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Baru</span>
              </button>
            </div>
            {notes.length === 0 ? (
              <EmptyState
                title="Belum ada catatan"
                description="Buat halaman catatan baru."
                compact
              />
            ) : (
              <div className="space-y-1">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs cursor-pointer ${
                      n.id === activeNoteId
                        ? "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                        : "hover:bg-[var(--surface)] text-[var(--text-secondary)]"
                    }`}
                    onClick={() => onSelectNote(n.id)}
                  >
                    <span className="truncate">{n.title || n.moduleId}</span>
                    {notes.length > 1 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNote(n.id);
                        }}
                        title="Hapus halaman"
                        className="opacity-60 hover:opacity-100 text-[var(--coral)] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </aside>
        ) : (
          /* Compact Horizontal Page Tabs */
          <ScrollTabs fadeColor="var(--surface)" className="gap-1.5">
            {notes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNote(n.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap shrink-0 cursor-pointer border ${
                  n.id === activeNoteId
                    ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                    : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="max-w-[140px] truncate inline-block align-bottom">
                  {n.title || `${n.courseSlug} · ${n.moduleId}`}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={onCreateNote}
              title="Tambah halaman catatan baru"
              aria-label="Halaman Baru"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[var(--amber)] border border-dashed border-[var(--amber-border)] hover:bg-[var(--amber-tint)] cursor-pointer shrink-0 transition-colors active:scale-[0.97]"
            >
              <Plus className="w-3 h-3" />
              <span>Baru</span>
            </button>
            {notes.length > 1 && activeNoteId ? (
              <button
                type="button"
                onClick={() => onDeleteNote(activeNoteId)}
                title="Hapus halaman aktif"
                aria-label="Hapus halaman aktif"
                className="ml-auto p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </ScrollTabs>
        )}

        {/* Editor Column */}
        <div
          className={`flex-1 flex flex-col gap-2 min-w-0 min-h-0 ${
            size === "full" ? "p-4 md:p-6 overflow-y-auto max-w-4xl mx-auto w-full" : ""
          }`}
        >
          {/* Page H1 Title + Clean Blok/Markdown Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => recordAndApply(e.target.value, contentMd)}
              placeholder="Judul Halaman Catatan..."
              className="flex-1 min-w-[160px] bg-transparent text-lg md:text-xl font-bold tracking-tight focus:outline-none border-b border-transparent focus:border-[var(--amber-border)] pb-0.5 text-[var(--text-primary)]"
            />
            <div className="inline-flex rounded-full bg-[var(--inset)] border border-[var(--border-default)] p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setEditorMode("blocks")}
                className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                  editorMode === "blocks"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Blok
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("markdown")}
                className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                  editorMode === "markdown"
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                .md
              </button>
            </div>
          </div>

          {/* Clean Icon Toolbar: Inline Format + Block Types + Undo/Redo */}
          <div className="flex flex-wrap items-center gap-0.5 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2 py-1">
            {(
              [
                {
                  id: "bold",
                  label: "Tebal / Bold (Ctrl+B)",
                  Icon: Bold,
                  left: "**",
                  right: "**",
                  ph: "tebal",
                },
                {
                  id: "italic",
                  label: "Miring / Italic (Ctrl+I)",
                  Icon: Italic,
                  left: "*",
                  right: "*",
                  ph: "miring",
                },
                {
                  id: "strike",
                  label: "Coret / Strikethrough (Ctrl+Shift+X)",
                  Icon: Strikethrough,
                  left: "~~",
                  right: "~~",
                  ph: "coret",
                },
                {
                  id: "inline-code",
                  label: "Kode Inline (Ctrl+E)",
                  Icon: Code,
                  left: "`",
                  right: "`",
                  ph: "kode",
                },
              ] as const
            ).map(({ id, label, Icon, left, right, ph }) => (
              <button
                key={id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyToolbarInlineFormat(left, right, ph)}
                title={label}
                aria-label={label}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--amber)] cursor-pointer transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

            {(
              [
                { kind: "h1", label: "Heading 1 (# )", Icon: Heading1 },
                { kind: "h2", label: "Heading 2 (## )", Icon: Heading2 },
                { kind: "h3", label: "Heading 3 (### )", Icon: Heading3 },
                { kind: "todo", label: "Checklist ([] )", Icon: CheckSquare },
                { kind: "bullet", label: "Bullet List (- )", Icon: List },
                { kind: "numbered", label: "Daftar Bernomor (1. )", Icon: ListOrdered },
                { kind: "callout", label: "Callout (> )", Icon: Quote },
                { kind: "code", label: "Kode (```)", Icon: Code2 },
                { kind: "divider", label: "Pembatas (---)", Icon: Minus },
                { kind: "image", label: "Insert Gambar (atau paste Ctrl+V)", Icon: ImagePlus },
                { kind: "video", label: "Embed Video YouTube", Icon: Youtube },
              ] as const
            ).map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyToolbarCommand(kind)}
                title={label}
                aria-label={label}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--amber)] cursor-pointer transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--amber)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--amber)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span className="ml-auto hidden sm:inline text-[10px] font-mono text-[var(--text-muted)] px-1.5">
              Ctrl+B/I/E · Ctrl+Z · Ctrl+V gambar · /
            </span>
          </div>

          {/* Inline Video URL Bar */}
          {videoPromptOpen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                insertVideoEmbed(videoUrlInput);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[var(--inset)] border border-[var(--amber-border)] px-2.5 py-1.5"
            >
              <Youtube className="w-4 h-4 text-[var(--coral)] shrink-0" />
              <input
                type="url"
                autoFocus
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="Tempel link YouTube (https://youtu.be/... atau youtube.com/watch?v=...)"
                className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer"
              >
                Embed
              </button>
              <button
                type="button"
                onClick={() => setVideoPromptOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Batal embed video"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : null}

          {uploadingImage ? (
            <div className="text-[11px] font-mono text-[var(--amber)] px-2">
              Memproses & mengompres gambar...
            </div>
          ) : null}

          {/* Clean Borderless Notion Canvas OR Raw Markdown */}
          {editorMode === "blocks" ? (
            <div
              className={`rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 md:p-4 space-y-1 overflow-y-auto ${heightClass}`}
            >
              {blocks.map((block, idx) => (
                <div key={idx} className="relative group">
                  {block.kind === "divider" ? (
                    <div className="flex items-center gap-2 py-2 px-1">
                      <hr className="flex-1 border-[var(--border-default)]" />
                      <button
                        type="button"
                        onClick={() => deleteBlock(idx)}
                        title="Hapus pembatas"
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : block.kind === "image" ? (
                    <div className="my-1.5 rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-2">
                      <div className="relative flex justify-center bg-[var(--inset)] rounded-xl overflow-hidden">
                        <img
                          src={block.src}
                          alt={block.text || "Gambar Catatan"}
                          className="max-h-72 w-auto object-contain rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => deleteBlock(idx)}
                          title="Hapus gambar"
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/65 text-white hover:bg-[var(--coral)] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={block.text}
                        onFocus={() => setActiveBlockIdx(idx)}
                        onChange={(e) => {
                          const next = blocks.map((b, i) =>
                            i === idx ? { ...b, text: e.target.value } : b
                          );
                          commitBlocks(next);
                        }}
                        placeholder="Caption gambar..."
                        className="w-full bg-transparent text-center text-[11px] text-[var(--text-muted)] focus:text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                  ) : block.kind === "video" ? (
                    (() => {
                      const info = extractVideoEmbed(block.src || block.text);
                      return (
                        <div className="my-1.5 rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-2">
                          {info?.provider === "youtube" ? (
                            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
                              <iframe
                                src={info.embedUrl}
                                title={block.text || "Video Catatan"}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full border-0"
                              />
                            </div>
                          ) : info?.provider === "direct" ? (
                            <video
                              src={info.embedUrl}
                              controls
                              className="w-full max-h-72 rounded-xl bg-black"
                            />
                          ) : (
                            <div className="p-3 rounded-xl bg-[var(--inset)] text-xs text-[var(--coral)]">
                              URL video tidak dikenali: {block.src || block.text}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                            <span className="truncate font-mono">{block.src || block.text}</span>
                            <button
                              type="button"
                              onClick={() => deleteBlock(idx)}
                              className="text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer shrink-0"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : block.kind === "code" ? (
                    <div className="my-1 rounded-xl bg-[var(--code-bg)] border border-[var(--border-default)] p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                        <input
                          type="text"
                          value={block.lang || "ts"}
                          onChange={(e) => {
                            const next = blocks.map((b, i) =>
                              i === idx ? { ...b, lang: e.target.value } : b
                            );
                            commitBlocks(next);
                          }}
                          className="w-20 bg-transparent text-[var(--text-muted)] focus:text-[var(--amber)] focus:outline-none font-mono"
                          aria-label="Bahasa kode"
                        />
                        <button
                          type="button"
                          onClick={() => deleteBlock(idx)}
                          className="hover:text-[var(--coral)] cursor-pointer"
                        >
                          Hapus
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
                        onKeyDown={(e) => {
                          handleShortcutKeyDown(e);
                        }}
                        placeholder="Tulis kode atau query SQL..."
                        className="w-full bg-transparent text-[#EBD282] font-mono text-xs focus:outline-none resize-y"
                      />
                    </div>
                  ) : (
                    (() => {
                      const isEditing =
                        focusedBlockIdx === idx ||
                        (blocks.length === 1 && idx === 0 && block.text === "");
                      const isEmptySpacer =
                        !isEditing &&
                        block.kind === "text" &&
                        block.text.trim() === "";
                      const blockTextClass =
                        block.kind === "h1"
                          ? "text-xl font-bold tracking-tight text-[var(--text-primary)] leading-snug py-0.5"
                          : block.kind === "h2"
                          ? "text-base font-bold text-[var(--text-primary)] leading-snug py-0.5"
                          : block.kind === "h3"
                          ? "text-sm font-semibold text-[var(--text-primary)] leading-snug"
                          : block.kind === "todo" && block.checked
                          ? "text-sm leading-[22px] line-through text-[var(--text-muted)]"
                          : "text-sm leading-[22px] text-[var(--text-secondary)]";

                      let numberedOrdinal = 1;
                      if (block.kind === "numbered") {
                        for (let k = idx - 1; k >= 0; k -= 1) {
                          if (blocks[k]?.kind === "numbered") numberedOrdinal += 1;
                          else break;
                        }
                      }

                      if (isEmptySpacer) {
                        return (
                          <div
                            role="button"
                            tabIndex={0}
                            aria-label="Baris kosong — klik untuk mengetik"
                            onClick={() => focusBlock(idx)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                focusBlock(idx);
                              }
                            }}
                            className="h-3.5 rounded-lg hover:bg-[var(--surface)]/35 cursor-text transition-colors"
                          />
                        );
                      }

                      return (
                        <div
                          className={`flex items-start gap-2.5 rounded-xl px-2 py-0.5 transition-colors ${
                            block.kind === "callout"
                              ? "bg-[var(--amber-tint)]/75 border border-[var(--amber-border)] px-3 py-2 my-1"
                              : "hover:bg-[var(--surface)]/45"
                          }`}
                        >
                          {block.kind === "todo" ? (
                            <span className="w-4 h-[22px] flex items-center justify-center shrink-0">
                              <input
                                type="checkbox"
                                checked={Boolean(block.checked)}
                                onChange={() => {
                                  const next = blocks.map((b, i) =>
                                    i === idx ? { ...b, checked: !b.checked } : b
                                  );
                                  commitBlocks(next, true);
                                }}
                                className="accent-[var(--amber)] w-3.5 h-3.5 rounded cursor-pointer"
                              />
                            </span>
                          ) : null}

                          {block.kind === "bullet" ? (
                            <span
                              aria-hidden="true"
                              className="w-4 h-[22px] flex items-center justify-center shrink-0"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                            </span>
                          ) : null}

                          {block.kind === "numbered" ? (
                            <span
                              aria-hidden="true"
                              className="min-w-4 h-[22px] flex items-center justify-end shrink-0 text-xs font-mono font-semibold text-[var(--amber)] tabular-nums"
                            >
                              {numberedOrdinal}.
                            </span>
                          ) : null}

                          {isEditing ? (
                            <textarea
                              rows={1}
                              ref={(el) => {
                                blockInputRefs.current[idx] = el;
                              }}
                              value={block.text}
                              onFocus={() => {
                                setActiveBlockIdx(idx);
                                setFocusedBlockIdx(idx);
                              }}
                              onBlur={() => {
                                setFocusedBlockIdx((cur) => (cur === idx ? null : cur));
                              }}
                              onInput={(e) => autoSize(e.currentTarget)}
                              onPaste={(e) => {
                                const items = e.clipboardData?.items;
                                if (items) {
                                  const imageFiles: File[] = [];
                                  for (const item of Array.from(items)) {
                                    if (item.type.startsWith("image/")) {
                                      const file = item.getAsFile();
                                      if (file) imageFiles.push(file);
                                    }
                                  }
                                  if (imageFiles.length > 0) {
                                    e.preventDefault();
                                    void handleInsertImageFiles(imageFiles, idx);
                                    return;
                                  }
                                }
                                const pastedText =
                                  e.clipboardData?.getData("text/plain")?.trim() || "";
                                if (
                                  block.text.trim() === "" &&
                                  /^https?:\/\/\S+$/i.test(pastedText) &&
                                  extractVideoEmbed(pastedText)?.provider === "youtube"
                                ) {
                                  e.preventDefault();
                                  insertVideoEmbed(pastedText, idx);
                                }
                              }}
                              onChange={(e) => {
                                const val = e.target.value;

                                // Live Notion-style markdown prefix triggers
                                if (block.kind === "text") {
                                  if (val === "# ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "h1", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "## ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "h2", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "### ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "h3", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "- " || val === "* ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "bullet", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (/^\d+\.\s$/.test(val)) {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "numbered", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "[] " || val === "[ ] ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx
                                          ? { kind: "todo", text: "", checked: false }
                                          : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "> ") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx ? { kind: "callout", text: "" } : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "```") {
                                    commitBlocks(
                                      blocks.map((b, i) =>
                                        i === idx
                                          ? { kind: "code", text: "", lang: "ts" }
                                          : b
                                      ),
                                      true
                                    );
                                    return;
                                  }
                                  if (val === "---") {
                                    const next = [...blocks];
                                    next.splice(
                                      idx,
                                      1,
                                      { kind: "divider", text: "" },
                                      { kind: "text", text: "" }
                                    );
                                    commitBlocks(next, true);
                                    focusBlock(idx + 1);
                                    return;
                                  }
                                }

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
                                if (handleShortcutKeyDown(e, idx)) return;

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
                                    convertBlock(idx, filteredSlash[slashHighlight].kind);
                                    return;
                                  }
                                }

                                if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  if (
                                    (block.kind === "bullet" ||
                                      block.kind === "numbered" ||
                                      block.kind === "todo") &&
                                    block.text.trim() === ""
                                  ) {
                                    convertBlock(idx, "text", false);
                                    return;
                                  }
                                  const continueKind =
                                    block.kind === "todo" ||
                                    block.kind === "bullet" ||
                                    block.kind === "numbered"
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
                                idx === 0 && blocks.length === 1
                                  ? "Ketik catatan, '-' bullet, '#' judul, '/' menu blok..."
                                  : "Ketik '/' untuk blok atau Ctrl+B untuk tebal..."
                              }
                              className={`w-full bg-transparent focus:outline-none resize-none overflow-hidden ${blockTextClass}`}
                            />
                          ) : (
                            <div
                              role="textbox"
                              tabIndex={0}
                              aria-label={`Edit blok ${block.kind}`}
                              onClick={() => focusBlock(idx)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  focusBlock(idx);
                                }
                              }}
                              className={`w-full min-h-[22px] whitespace-pre-wrap break-words cursor-text ${blockTextClass}`}
                            >
                              {block.text ? (
                                renderInlineMarkdown(block.text)
                              ) : (
                                <span className="text-[var(--text-muted)]/60">
                                  {block.kind === "h1"
                                    ? "Heading 1"
                                    : block.kind === "h2"
                                    ? "Heading 2"
                                    : block.kind === "h3"
                                    ? "Heading 3"
                                    : "Tulis di sini..."}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}

                  {/* Floating Slash Menu Popup */}
                  {slashIdx === idx ? (
                    <div className="mt-1 ml-2 w-64 rounded-2xl bg-[var(--surface)] border border-[var(--amber-border)] shadow-2xl p-1.5 z-40">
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
                            onMouseDown={(e) => e.preventDefault()}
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
                              <div className="font-semibold leading-tight">{cmd.label}</div>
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
                className="w-full text-left px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--amber)] cursor-pointer"
              >
                + Tambah baris...
              </button>
            </div>
          ) : (
            <textarea
              ref={rawTextareaRef}
              value={contentMd}
              onChange={(e) => recordAndApply(title, e.target.value)}
              onKeyDown={(e) => {
                handleShortcutKeyDown(e);
              }}
              placeholder="# Judul Besar&#10;## Subjudul&#10;- [ ] Tugas..."
              className={`w-full rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3.5 font-mono text-xs focus:outline-none focus:border-[var(--amber)] ${heightClass}`}
            />
          )}

          {/* Clean Footer Export & Save */}
          <div className="flex items-center justify-between gap-2 pt-0.5 shrink-0">
            <button
              type="button"
              onClick={onExportMd}
              title="Download Markdown (.md)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer hover:border-[var(--amber-border)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-60 hover:opacity-95"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Menyimpan..." : "Simpan"}</span>
            </button>
          </div>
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
