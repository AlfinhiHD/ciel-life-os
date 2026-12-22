"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  Images,
  Layers,
  LayoutGrid,
  List,
  ListTree,
  Loader2,
  Lock,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
  X,
  Youtube,
} from "lucide-react";
import { CielShell } from "./CielShell";
import { showCielToast } from "./CielToast";
import { MimikyuDatePicker } from "./MimikyuDatePicker";
import { usePomodoro } from "./PomodoroProvider";
import { EmptyState } from "./EmptyState";
import {
  ChatMarkdownText,
  MarkdownLesson,
  type LessonFontSize,
} from "./MarkdownLesson";
import { NotionNotesDrawer, type NotePage } from "./NotionNotesDrawer";
import { ScrollTabs } from "./ScrollTabs";
import {
  CATALOG_SORT_OPTIONS,
  CATALOG_SORT_STORAGE_KEY,
  type CatalogSortMode,
  getCourseProgress,
  isValidCatalogSortMode,
  sortCatalogCourses,
} from "@/lib/learn-sort";
import { extractVideoEmbed, parseClockToSeconds } from "@/lib/media-embed";
import type {
  GeneratedCourseBundle,
  LearnCatalogEntry,
  LearnCourseDetail,
  LearnDiagramSpec,
  LearnQuizData,
  LearnSourceRef,
  LearnTrackItem,
} from "@/lib/learn";
import {
  evaluateLabChecksDeterministic,
  type LabDeterministicResult,
  type LabEvaluationResult,
  type LearnLabCheck,
  type LearnLabChessConfig,
} from "@/lib/learn-lab";

const ChessPlayground = dynamic(
  () => import("./ChessPlayground").then((m) => m.ChessPlayground),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 text-xs text-[var(--text-muted)]">
        Memuat Chess Playground &amp; Stockfish WASM...
      </div>
    ),
  }
);
import {
  DEFAULT_EXTERNAL_COURSES,
  type ExternalCourseEntry,
  type ExternalCoursePlatform,
} from "@/lib/learn-external";
import {
  LEARN_FOLDERS_STORAGE_KEY,
  LEARN_QUIZ_SCORES_STORAGE_KEY,
  deleteLearnFolder,
  evaluateCourseItemGates,
  evaluateCoursePrerequisite,
  getDefaultLearnFolders,
  getFoldersForCourse,
  getUnassignedCourseSlugs,
  pickInitialCourseItem,
  sanitizeLearnFolders,
  toggleCourseInFolder,
  upsertLearnFolder,
  type LearnFolder,
  type LearnFolderColor,
  type PrerequisiteEvaluation,
} from "@/lib/learn-progress";
import {
  FolderEditorModal,
  PrerequisiteGateView,
  QuickAssignFolderModal,
  getFolderColorStyle,
} from "./LearnOrgModals";

interface LearnStudioClientProps {
  initialCatalog: LearnCatalogEntry[];
  initialCompletedByCourse?: Record<string, string[]>;
  initialBestQuizScoresByCourse?: Record<string, Record<string, number>>;
  initialFolders?: LearnFolder[];
  isDemo?: boolean;
  initialSlug?: string;
}

interface QuizAttemptRow {
  id: string;
  quizId: string;
  scorePct: number;
  passed: boolean;
  createdAt: string;
}

interface QuickQuizOption {
  key: string;
  label: string;
}

interface ParsedQuickQuiz {
  question: string;
  options: QuickQuizOption[];
  outro: string;
}

function parseQuickQuizMessage(rawText: string): ParsedQuickQuiz | null {
  const text = rawText.trim();
  // Match A. / B. / C. / D. (or A) B) C) D)) either on new lines or inline after whitespace
  const markerRe = /(?:^|[\s\n])(\*{0,2})([A-D])([.)])\1\s+/g;
  const matches: Array<{ key: string; start: number; contentStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = markerRe.exec(text)) !== null) {
    const key = m[2];
    const start = m.index + (m[0].startsWith(m[1] + key) ? 0 : 1);
    matches.push({ key, start, contentStart: markerRe.lastIndex });
  }

  // Must start cleanly with A followed by B (at least 2 sequential choices)
  const firstA = matches.findIndex((x) => x.key === "A");
  if (firstA === -1) return null;
  const seq: typeof matches = [];
  const expected = ["A", "B", "C", "D"];
  for (let i = firstA; i < matches.length && seq.length < 4; i++) {
    if (matches[i].key === expected[seq.length]) {
      seq.push(matches[i]);
    }
  }
  if (seq.length < 2) return null;

  const question = text.slice(0, seq[0].start).trim();
  const options: QuickQuizOption[] = [];
  let outro = "";

  for (let i = 0; i < seq.length; i++) {
    const segEnd = i < seq.length - 1 ? seq[i + 1].start : text.length;
    let body = text.slice(seq[i].contentStart, segEnd).trim();
    if (i === seq.length - 1) {
      const nlSplit = body.indexOf("\n\n");
      if (nlSplit > 0) {
        outro = body.slice(nlSplit + 2).trim();
        body = body.slice(0, nlSplit).trim();
      } else {
        const trailingPrompt = body.match(
          /^([\s\S]*?[.!?])\s+((?:Coba|Pilih|Silakan|Menurutmu|Mana|Jawaban|Ketik)[\s\S]+)$/i
        );
        if (trailingPrompt) {
          body = trailingPrompt[1].trim();
          outro = trailingPrompt[2].trim();
        }
      }
    }
    if (body) {
      options.push({ key: seq[i].key, label: body });
    }
  }

  if (options.length < 2) return null;
  return { question, options, outro };
}

interface MiniChatBubble {
  id: string;
  role: "user" | "ciel";
  text: string;
}

const CATEGORY_FILTERS = [
  "Semua",
  "Tech",
  "Finance",
  "Language",
  "Custom",
] as const;

type CategoryFilter = (typeof CATEGORY_FILTERS)[number];
type CatalogViewMode = "card" | "list" | "gallery" | "board";

const CATALOG_VIEW_OPTIONS: Array<{
  id: CatalogViewMode;
  label: string;
}> = [
  { id: "card", label: "Card" },
  { id: "list", label: "List" },
  { id: "gallery", label: "Gallery" },
  { id: "board", label: "Grup" },
];

const CATALOG_VIEW_STORAGE_KEY = "ciel_learn_catalog_view_v1";

const FONT_CYCLE: LessonFontSize[] = ["sm", "base", "lg"];

const SHADOWING_SENTENCES = [
  "Yesterday I finalized the multi-schema Postgres migration and Telegram webhook mirror.",
  "Today I'm implementing the two-mode Markdown notes panel and wiring unit tests.",
  "We kept the stack as a single Next.js TypeScript monolith at zero cost.",
] as const;

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface ShadowingWindow extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionCtor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
}

interface ShadowingResult {
  transcript: string;
  accuracyPct: number;
  matchedWords: string[];
  missedWords: string[];
  provider: "browser_stt" | "groq_whisper";
}

/**
 * Client-safe mirror of lib/learn.ts#scoreShadowingTranscript.
 * lib/learn.ts imports node:fs/promises at top level, so runtime-importing it
 * in a "use client" component breaks Next.js client bundling.
 */
function scoreShadowingTranscript(
  expected: string,
  spoken: string
): { accuracyPct: number; matchedWords: string[]; missedWords: string[] } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter(Boolean);

  const expectedWords = norm(expected);
  const spokenSet = new Set(norm(spoken));

  if (expectedWords.length === 0) {
    return { accuracyPct: 0, matchedWords: [], missedWords: [] };
  }

  const matchedWords: string[] = [];
  const missedWords: string[] = [];
  for (const w of expectedWords) {
    if (spokenSet.has(w)) {
      matchedWords.push(w);
    } else {
      missedWords.push(w);
    }
  }
  const accuracyPct = Math.round((matchedWords.length / expectedWords.length) * 100);
  return { accuracyPct, matchedWords, missedWords };
}

const COURSE_ARCHITECT_PROMPT = `Gunakan skill \`course-architect\` dan \`D:\\PERSONAL PROJECT\\ciel-learn\\DESIGN.md\` untuk membuat kursus baru di D:\\PERSONAL PROJECT\\ciel-learn.
Topik: [Tulis topik kursus, mis. Next.js App Router & Caching]
Kategori: [Tech | Finance | Language | Custom]
Target Due Date: [YYYY-MM-DD]
Aturan Wajib:
- Urutan Fundamental dulu baru praktik/study case; pecah jadi 2 course berjenjang (Dasar & Menengah, ~8-13 item/course) bila topik besar > 15 item
- Bahasa Indonesia natural & santai ala mentor praktisi (hindari kalimat kaku) dan DILARANG memakai strip panjang em-dash ("—")
- Materi faktual & terverifikasi (Context7/docs resmi) + wajib isi \`sources[]\` valid per bab; video + timestamp ditaruh di modal sumber
- Visual Dual-Mode (Anti-Pelangi, Netral Tema & Nol Overflow): gunakan blok \`\`\`interactive (adaptif 6 tema Ciel) untuk menjelaskan konsep/mekanisme & presisi angka, dan Whiteboard Off-White Sketchnote PNG 16:9 (#F7F5F0 + tinta hitam + highlight pastel lembut, wajib audit 0 typo) di \`## Ringkasan Visual\`
- Soal kuis 6-8 butir berbasis studi kasus dengan 4 opsi teknis yang masuk akal dan panjang seimbang; lab dilengkapi \`checks[]\` & rubrik tersembunyi
- Update catalog.json, courses/<slug>/course.json, sinkronkan ke content/ciel-learn-snapshot, daftarkan aset paper-sketch di PAPER_SKETCH_ASSETS, dan lolos validate-learn + tsc + npm test + npm run build`;

function createStarterNote(
  courseSlug?: string,
  panelMode: "right" | "bottom" = "right"
): NotePage {
  return {
    id: "draft_initial",
    courseSlug: courseSlug || "personal",
    moduleId: "catatan-1",
    title: "Catatan 1",
    contentMd:
      "# Catatan 1\n\n- Tulis ringkasan atau poin belajar di sini, atau ketik `/` untuk format catatan.\n",
    panelMode,
    updatedAt: new Date().toISOString(),
  };
}

function isTechCategory(c: string): boolean {
  return (
    c === "tech" ||
    c.includes("frontend") ||
    c.includes("backend") ||
    c.includes("database") ||
    c.includes("sql") ||
    c.includes("postgres") ||
    c.includes("system") ||
    c.includes("arch") ||
    c.includes("react") ||
    c.includes("repo") ||
    c.includes("coding") ||
    c.includes("ai") ||
    c.includes("devops")
  );
}

function isFinanceCategory(c: string): boolean {
  return (
    c === "finance" ||
    c.includes("finance") ||
    c.includes("invest") ||
    c.includes("trad") ||
    c.includes("stock") ||
    c.includes("saham") ||
    c.includes("etf") ||
    c.includes("keuangan")
  );
}

function isLanguageCategory(c: string): boolean {
  return (
    c === "language" ||
    c.includes("language") ||
    c.includes("english") ||
    c.includes("speaking") ||
    c.includes("bahasa")
  );
}

function matchesCategoryFilter(rawCategory: string, filter: CategoryFilter): boolean {
  if (filter === "Semua") return true;
  const c = rawCategory.trim().toLowerCase();
  switch (filter) {
    case "Tech":
      return isTechCategory(c);
    case "Finance":
      return isFinanceCategory(c);
    case "Language":
      return isLanguageCategory(c);
    case "Custom":
      return (
        c === "custom" ||
        (!isTechCategory(c) && !isFinanceCategory(c) && !isLanguageCategory(c))
      );
    default:
      return true;
  }
}

function formatCategoryLabel(rawCategory: string): string {
  const c = rawCategory.trim().toLowerCase();
  if (isFinanceCategory(c)) return "Finance";
  if (isLanguageCategory(c)) return "Language";
  if (isTechCategory(c)) return "Tech";
  return rawCategory || "Custom";
}

function isSqlCourse(course: LearnCatalogEntry): boolean {
  const slug = course.slug.toLowerCase();
  const cat = course.category.toLowerCase();
  return (
    slug.includes("sql") ||
    slug.includes("postgres") ||
    cat.includes("database") ||
    cat.includes("sql")
  );
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function formatAttemptDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  return parsed.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function HeroOrbitalThumbnail() {
  return (
    <svg
      viewBox="0 0 144 80"
      aria-hidden="true"
      className="w-full h-full"
    >
      <ellipse
        cx="72"
        cy="40"
        rx="44"
        ry="24"
        fill="none"
        stroke="var(--amber-border)"
        strokeWidth="1.2"
      />
      <ellipse
        cx="72"
        cy="40"
        rx="26"
        ry="14"
        fill="none"
        stroke="var(--tone-2)"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <circle cx="72" cy="40" r="8" fill="var(--amber)" />
      <rect
        x="16"
        y="22"
        width="34"
        height="16"
        rx="5"
        fill="var(--surface)"
        stroke="var(--amber-border)"
        strokeWidth="1"
      />
      <rect
        x="94"
        y="46"
        width="34"
        height="14"
        rx="5"
        fill="var(--surface)"
        stroke="var(--amber-border)"
        strokeWidth="1"
      />
    </svg>
  );
}

function CourseCoverVisual({ course }: { course: LearnCatalogEntry }) {
  if (isSqlCourse(course)) {
    return (
      <>
        <img
          src="/assets/learn-sql-cover.png"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  const cat = course.category.toLowerCase();
  const slug = course.slug.toLowerCase();

  if (slug.includes("chess") || slug.includes("danish") || slug.includes("caro-kann")) {
    return (
      <>
        <img
          src="/assets/learn-chess-cover.svg"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  if (slug.includes("investasi-saham") || slug.includes("etf-fundamental")) {
    return (
      <>
        <img
          src="/assets/learn-stocks-core-satellite.jpg"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  if (
    isFinanceCategory(cat) ||
    slug.includes("saham") ||
    slug.includes("stock") ||
    slug.includes("trading")
  ) {
    return (
      <>
        <img
          src="/assets/learn-stocks-cover.jpg"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  if (slug.includes("agent-dan-mcp") || slug.includes("ai-mastery-2")) {
    return (
      <>
        <img
          src="/assets/learn-ai-coding-workflow.jpg"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  if (slug.includes("rakit-pc-")) {
    const isPart2 = slug.includes("rakit-pc-2");
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <rect x="0" y="0" width="320" height="112" fill="var(--inset)" />
        <line x1="20" y1="22" x2="300" y2="22" stroke="var(--border-subtle)" strokeWidth="1" />
        <line x1="20" y1="90" x2="300" y2="90" stroke="var(--border-subtle)" strokeWidth="1" />

        <line x1="94" y1="56" x2="122" y2="56" stroke="var(--amber)" strokeWidth="1.8" />
        <line x1="198" y1="56" x2="226" y2="56" stroke="var(--text-muted)" strokeWidth="1.6" strokeDasharray="4 3" />

        <rect x="20" y="34" width="74" height="44" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="28" y="47" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--amber)">01</text>
        <text x="28" y="61" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">
          {isPart2 ? "MONITOR" : "CPU/GPU"}
        </text>
        <text x="28" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-muted)">
          {isPart2 ? "IPS 240Hz" : "Ryzen · RTX"}
        </text>

        <rect x="122" y="30" width="76" height="52" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.4" />
        <text x="130" y="44" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--amber)">02 · FOKUS</text>
        <text x="130" y="59" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">
          {isPart2 ? "PERIFERAL" : "BOTTLENECK"}
        </text>
        <text x="130" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-secondary)">
          {isPart2 ? "Claw · 75%" : "1080p 240Hz"}
        </text>

        <rect x="226" y="34" width="74" height="44" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="234" y="47" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--text-muted)">03</text>
        <text x="234" y="61" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">
          {isPart2 ? "WISHLIST" : "RAM/PSU"}
        </text>
        <text x="234" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-muted)">
          {isPart2 ? "Harga 2026" : "DDR4/5 · Gold"}
        </text>
      </svg>
    );
  }

  if (slug.includes("jaringan-")) {
    const isAdv = slug.includes("menengah");
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <rect x="0" y="0" width="320" height="112" fill="var(--inset)" />
        <line x1="20" y1="22" x2="300" y2="22" stroke="var(--border-subtle)" strokeWidth="1" />
        <line x1="20" y1="90" x2="300" y2="90" stroke="var(--border-subtle)" strokeWidth="1" />

        <line x1="94" y1="56" x2="122" y2="56" stroke="var(--amber)" strokeWidth="1.8" />
        <line x1="198" y1="56" x2="226" y2="56" stroke="var(--text-muted)" strokeWidth="1.6" strokeDasharray="4 3" />

        <rect x="20" y="34" width="74" height="44" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="28" y="47" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--amber)">01</text>
        <text x="28" y="61" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">
          {isAdv ? "TCP/TLS" : "UTP/GPON"}
        </text>
        <text x="28" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-muted)">
          {isAdv ? "MTU · BGP" : "T568B · dBm"}
        </text>

        <rect x="122" y="30" width="76" height="52" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.4" />
        <text x="130" y="44" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--amber)">02 · FOKUS</text>
        <text x="130" y="59" fontSize="10" fontWeight="700" fill="var(--text-primary)">
          {isAdv ? "DEBUG" : "LAN/WI-FI"}
        </text>
        <text x="130" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-secondary)">
          {isAdv ? "v6 vs v4" : "Ch 1 / 6 / 11"}
        </text>

        <rect x="226" y="34" width="74" height="44" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="234" y="47" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="var(--text-muted)">03</text>
        <text x="234" y="61" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">
          {isAdv ? "CLOUD" : "IP/CIDR"}
        </text>
        <text x="234" y="72" fontSize="7.5" fontFamily="monospace" fill="var(--text-muted)">
          {isAdv ? "VPC · K8s" : "NAT · IPv6"}
        </text>
      </svg>
    );
  }

  if (slug.includes("fde-")) {
    const isAdv = slug.includes("menengah");
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <rect x="34" y="24" width="66" height="62" rx="10" fill="var(--surface)" stroke="var(--amber-border)" strokeWidth="1.2" />
        <text x="67" y="51" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text-primary)">
          {isAdv ? "EVALS" : "FIELD"}
        </text>
        <text x="67" y="67" textAnchor="middle" fontSize="8" fill="var(--text-muted)">
          {isAdv ? "Traces" : "Discovery"}
        </text>

        <line x1="100" y1="55" x2="126" y2="55" stroke="var(--amber)" strokeWidth="2" strokeDasharray="4 3" />

        <rect x="127" y="18" width="68" height="74" rx="12" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="161" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--amber)">
          {isAdv ? "HARDEN" : "DELTA"}
        </text>
        <text x="161" y="66" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">
          {isAdv ? "vLLM + Safety" : "Data + RAG"}
        </text>

        <line x1="195" y1="55" x2="220" y2="55" stroke="var(--tone-2)" strokeWidth="2" strokeDasharray="4 3" />

        <rect x="221" y="24" width="66" height="62" rx="10" fill="var(--surface)" stroke="var(--tone-2)" strokeWidth="1.4" />
        <text x="254" y="51" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--tone-2)">
          {isAdv ? "VOICE/OPS" : "PROD"}
        </text>
        <text x="254" y="67" textAnchor="middle" fontSize="8" fill="var(--text-muted)">
          {isAdv ? "Day 2" : "ROI & UAT"}
        </text>
      </svg>
    );
  }

  if (slug.includes("ai-mastery") || slug.includes("llm") || slug.includes("agent")) {
    return (
      <>
        <img
          src="/assets/learn-ai-mastery-cover.jpg"
          alt={course.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25 pointer-events-none" />
      </>
    );
  }

  if (cat.includes("language") || cat.includes("english") || course.voiceDrillNextPhase) {
    const heights = [18, 30, 44, 24, 54, 64, 38, 48, 28, 36, 18];
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <circle cx="160" cy="56" r="46" fill="var(--surface)" opacity="0.55" />
        {heights.map((h, idx) => {
          const x = 92 + idx * 12;
          const y = 56 - h / 2;
          const fill =
            idx === 5
              ? "var(--amber)"
              : idx % 3 === 0
              ? "var(--tone-3)"
              : "var(--tone-2)";
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width="6"
              height={h}
              rx="3"
              fill={fill}
              opacity={idx === 5 ? 1 : 0.8}
            />
          );
        })}
      </svg>
    );
  }

  if (cat.includes("frontend") || slug.includes("react")) {
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <circle cx="160" cy="56" r="48" fill="var(--surface)" opacity="0.55" />
        <ellipse
          cx="160"
          cy="56"
          rx="96"
          ry="40"
          fill="none"
          stroke="var(--amber-border)"
          strokeWidth="1.2"
        />
        <ellipse
          cx="160"
          cy="56"
          rx="54"
          ry="24"
          fill="none"
          stroke="var(--tone-2)"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <circle cx="160" cy="56" r="10" fill="var(--amber)" />
        <rect
          x="232"
          y="70"
          width="44"
          height="16"
          rx="5"
          fill="var(--surface)"
          stroke="var(--amber-border)"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (cat.includes("repo")) {
    const bars = [14, 22, 18, 36, 26, 48, 40];
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        {bars.map((h, idx) => (
          <rect
            key={idx}
            x={72 + idx * 26}
            y={86 - h}
            width="16"
            height={h}
            rx="4"
            fill={idx >= 4 ? "var(--amber)" : "var(--tone-4)"}
            opacity={idx === 5 ? 1 : idx >= 4 ? 0.85 : 0.75}
          />
        ))}
      </svg>
    );
  }

  if (cat.includes("custom")) {
    const dots = [72, 130, 190, 248];
    return (
      <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
        <line
          x1="72"
          y1="56"
          x2="248"
          y2="56"
          stroke="var(--border-default)"
          strokeWidth="1.5"
        />
        {dots.map((cx, idx) => (
          <circle
            key={cx}
            cx={cx}
            cy="56"
            r={idx === 2 ? 10 : 7}
            fill={idx === 3 ? "var(--tone-4)" : idx === 2 ? "var(--amber)" : "var(--tone-2)"}
          />
        ))}
      </svg>
    );
  }

  // System Design / default node blocks
  return (
    <svg viewBox="0 0 320 112" aria-hidden="true" className="w-full h-full">
      <line
        x1="92"
        y1="58"
        x2="228"
        y2="58"
        stroke="var(--border-default)"
        strokeWidth="1.5"
      />
      <rect
        x="58"
        y="42"
        width="38"
        height="32"
        rx="8"
        fill="var(--surface)"
        stroke="var(--border-default)"
        strokeWidth="1.2"
      />
      <rect
        x="136"
        y="36"
        width="48"
        height="44"
        rx="10"
        fill="var(--surface)"
        stroke="var(--amber)"
        strokeWidth="1.4"
      />
      <rect
        x="224"
        y="42"
        width="38"
        height="32"
        rx="8"
        fill="var(--surface)"
        stroke="var(--amber-border)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function getBranchToneClass(tone?: string): string {
  switch (tone) {
    case "amber":
    case "warning":
      return "bg-[var(--surface)] border-[var(--amber-border)] text-[var(--text-primary)]";
    default:
      return "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]";
  }
}

function DiagramCard({ diagram }: { diagram: LearnDiagramSpec }) {
  const nodes = diagram.nodes || [];
  if (nodes.length === 0) return null;

  const coreNode =
    nodes.find((n) => n.tone === "primary") ||
    nodes[Math.floor(nodes.length / 2)] ||
    nodes[0];
  const branchNodes = nodes.filter((n) => n.id !== coreNode.id);
  const mid = Math.ceil(branchNodes.length / 2);
  const leftNodes = branchNodes.slice(0, mid);
  const rightNodes = branchNodes.slice(mid);
  const compactThreeNode = nodes.length <= 3;

  return (
    <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-4 sm:p-5">
      <div className="text-xs font-semibold text-center text-[var(--text-primary)] mb-3.5 tracking-tight">
        {diagram.title}
      </div>

      <div
        className={
          compactThreeNode
            ? "grid grid-cols-3 items-center gap-2 sm:gap-3"
            : "grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-3"
        }
      >
        {/* Left branch nodes */}
        <div className="flex flex-col gap-2">
          {leftNodes.map((node) => (
            <div key={node.id} className="flex items-center gap-1.5">
              <div
                className={`flex-1 rounded-xl border px-2.5 py-2 text-center text-[11px] font-semibold leading-tight ${getBranchToneClass(
                  node.tone
                )}`}
              >
                {node.label}
              </div>
              <span
                aria-hidden="true"
                className="hidden sm:block w-4 h-px bg-[var(--border-default)] shrink-0"
              />
            </div>
          ))}
        </div>

        {/* Central focal core node */}
        <div className="flex items-center justify-center">
          <div className="w-full sm:w-auto min-w-[96px] rounded-xl bg-[var(--amber-tint)] border border-[var(--amber)] px-3.5 py-2.5 text-center">
            <span className="text-xs font-bold text-[var(--text-primary)] block leading-tight">
              {coreNode.label}
            </span>
          </div>
        </div>

        {/* Right branch nodes */}
        <div className="flex flex-col gap-2">
          {rightNodes.map((node) => (
            <div key={node.id} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="hidden sm:block w-4 h-px bg-[var(--border-default)] shrink-0"
              />
              <div
                className={`flex-1 rounded-xl border px-2.5 py-2 text-center text-[11px] font-semibold leading-tight ${getBranchToneClass(
                  node.tone
                )}`}
              >
                {node.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VoiceShadowingCard() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [ttsRate, setTtsRate] = useState<0.85 | 1.0>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [result, setResult] = useState<ShadowingResult | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const latestTranscriptRef = useRef("");
  const sttErroredRef = useRef(false);

  const activeSentence = SHADOWING_SENTENCES[activeIdx] || SHADOWING_SENTENCES[0];

  const stopMediaTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);

    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore already-stopped recognition
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore already-stopped recorder
      }
    }
    mediaRecorderRef.current = null;
    stopMediaTracks();
    setIsListening(false);
  }, [stopMediaTracks]);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  function handleSelectSentence(idx: number) {
    stopAllAudio();
    setActiveIdx(idx);
    setInterimText("");
    setSpeechError("");
    setResult(null);
  }

  function handleSpeakTts() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechError("Web SpeechSynthesis tidak tersedia di browser ini.");
      return;
    }
    setSpeechError("");
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activeSentence);
    utterance.lang = "en-US";
    utterance.rate = ttsRate;
    const voices = window.speechSynthesis.getVoices();
    const enVoice =
      voices.find((v) => v.lang.toLowerCase() === "en-us") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (enVoice) {
      utterance.voice = enVoice;
    }
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeechError("Gagal memutar audio TTS browser.");
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function startMediaRecorderFallback(targetSentence: string) {
    if (
      typeof window === "undefined" ||
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setSpeechError(
        "Browser ini belum mendukung SpeechRecognition maupun MediaRecorder."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopMediaTracks();
        mediaRecorderRef.current = null;
        setIsListening(false);
        const blob = new Blob(chunks, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size === 0) {
          setSpeechError("Rekaman audio kosong. Coba ucapkan lagi.");
          return;
        }
        setIsProcessing(true);
        try {
          const form = new FormData();
          form.append("file", blob, "shadowing.webm");
          form.append("expectedText", targetSentence);
          const res = await fetch("/api/learn/speech", {
            method: "POST",
            body: form,
          });
          const json = (await res.json()) as {
            ok?: boolean;
            transcript?: string;
            error?: string;
          };
          if (!res.ok || !json.ok || !json.transcript) {
            setSpeechError(
              json.error ||
                "Transkripsi server tidak tersedia; gunakan browser Chrome/Edge untuk STT."
            );
            return;
          }
          const scored = scoreShadowingTranscript(targetSentence, json.transcript);
          setResult({
            transcript: json.transcript,
            ...scored,
            provider: "groq_whisper",
          });
        } catch {
          setSpeechError("Gagal menghubungi endpoint /api/learn/speech.");
        } finally {
          setIsProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      setSpeechError("");
      setInterimText("");
      setResult(null);
      setIsListening(true);
      recorder.start();
    } catch {
      stopMediaTracks();
      setIsListening(false);
      setSpeechError("Izin mikrofon ditolak atau mikrofon tidak ditemukan.");
    }
  }

  function handleToggleStt() {
    if (isProcessing) return;

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          setIsListening(false);
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    const w = typeof window !== "undefined" ? (window as ShadowingWindow) : null;
    const SpeechRec = w?.SpeechRecognition || w?.webkitSpeechRecognition;

    if (!SpeechRec) {
      startMediaRecorderFallback(activeSentence).catch(() => {});
      return;
    }

    setSpeechError("");
    setInterimText("");
    setResult(null);
    latestTranscriptRef.current = "";
    sttErroredRef.current = false;

    const targetSentence = activeSentence;
    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const chunk = event.results[i]?.[0]?.transcript || "";
        if (chunk.trim()) parts.push(chunk.trim());
      }
      const joined = parts.join(" ").trim();
      latestTranscriptRef.current = joined;
      setInterimText(joined);
    };

    recognition.onerror = (ev) => {
      if (recognitionRef.current !== recognition) return;
      const code = ev.error || "unknown";
      sttErroredRef.current = true;
      recognitionRef.current = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      setIsListening(false);
      if (code === "network" || code === "service-not-allowed") {
        startMediaRecorderFallback(targetSentence).catch(() => {});
        return;
      }
      if (code === "not-allowed" || code === "audio-capture") {
        setSpeechError("Izin mikrofon ditolak atau perangkat audio tidak siap.");
      } else if (code === "no-speech") {
        setSpeechError("Suara belum terdengar. Dekatkan mikrofon lalu coba lagi.");
      } else if (code !== "aborted") {
        setSpeechError(`SpeechRecognition gagal (${code}).`);
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setIsListening(false);
      const spoken = latestTranscriptRef.current.trim();
      setInterimText("");
      if (spoken) {
        const scored = scoreShadowingTranscript(targetSentence, spoken);
        setResult({
          transcript: spoken,
          ...scored,
          provider: "browser_stt",
        });
      } else if (!sttErroredRef.current) {
        setSpeechError("Tidak ada ucapan yang tertangkap. Coba bicara lebih jelas.");
      }
    };

    recognitionRef.current = recognition;
    try {
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      startMediaRecorderFallback(targetSentence).catch(() => {});
    }
  }

  return (
    <section
      aria-label="Voice Shadowing Drill"
      className="rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Mic className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" />
          <h2 className="text-xs font-bold text-[var(--text-primary)] truncate">
            Voice Shadowing Drill (Phase 4A · English Only)
          </h2>
        </div>

        <div
          role="group"
          aria-label="Kecepatan TTS"
          className="inline-flex items-center gap-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] p-0.5"
        >
          {([0.85, 1.0] as const).map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => setTtsRate(rate)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono cursor-pointer transition-colors ${
                ttsRate === rate
                  ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {rate === 0.85 ? "0.85x" : "1.0x"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {SHADOWING_SENTENCES.map((sentence, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={sentence}
              type="button"
              onClick={() => handleSelectSentence(idx)}
              className={`w-full text-left rounded-xl border px-2.5 py-2 text-xs leading-relaxed cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                active
                  ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--text-primary)] font-medium"
                  : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
              }`}
            >
              <span className="font-mono text-[10px] text-[var(--amber)] mr-1.5">
                #{idx + 1}
              </span>
              <span>{sentence}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSpeakTts}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
            isSpeaking
              ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
              : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--amber-border)] text-[var(--text-primary)]"
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>{isSpeaking ? "Stop TTS" : "Dengar (TTS)"}</span>
        </button>

        <button
          type="button"
          disabled={isProcessing}
          onClick={handleToggleStt}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-opacity disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
            isListening
              ? "bg-[var(--coral-tint)] border border-[var(--coral)] text-[var(--coral)]"
              : "bg-[var(--amber)] text-[var(--amber-ink)] hover:opacity-95"
          }`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Menilai...</span>
            </>
          ) : isListening ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5" />
              <span>Mulai Bicara (STT)</span>
            </>
          )}
        </button>
      </div>

      {interimText ? (
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] italic">
          Mendengarkan: &ldquo;{interimText}&rdquo;
        </div>
      ) : null}

      {speechError ? (
        <div className="rounded-xl bg-[var(--coral-tint)] border border-[var(--coral-border)] px-2.5 py-1.5 text-[11px] text-[var(--coral)]">
          {speechError}
        </div>
      ) : null}

      {result ? (
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Terdengar:{" "}
              <span className="text-[var(--text-primary)] font-normal">
                &ldquo;{result.transcript}&rdquo;
              </span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold tabular-nums border ${
                result.accuracyPct >= 75
                  ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                  : result.accuracyPct >= 50
                  ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                  : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
              }`}
            >
              Akurasi {result.accuracyPct}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10px]">
            {result.matchedWords.map((w, idx) => (
              <span
                key={`m-${w}-${idx}`}
                className="px-1.5 py-0.5 rounded-md bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] font-mono"
              >
                {w}
              </span>
            ))}
            {result.missedWords.map((w, idx) => (
              <span
                key={`x-${w}-${idx}`}
                className="px-1.5 py-0.5 rounded-md bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] font-mono line-through"
              >
                {w}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function LearnStudioClient({
  initialCatalog,
  initialCompletedByCourse = {},
  initialBestQuizScoresByCourse = {},
  initialFolders,
  isDemo = false,
  initialSlug,
}: LearnStudioClientProps) {
  const [catalogItems, setCatalogItems] = useState<LearnCatalogEntry[]>(initialCatalog);
  const [completedByCourse, setCompletedByCourse] = useState<Record<string, string[]>>(
    initialCompletedByCourse
  );
  const completedByCourseRef = useRef<Record<string, string[]>>(initialCompletedByCourse);
  completedByCourseRef.current = completedByCourse;
  const [bestQuizScoresByCourse, setBestQuizScoresByCourse] = useState<
    Record<string, Record<string, number>>
  >(initialBestQuizScoresByCourse);
  const [folders, setFolders] = useState<LearnFolder[]>(() =>
    initialFolders !== undefined ? initialFolders : getDefaultLearnFolders()
  );
  const [activeFolderId, setActiveFolderId] = useState<string>("all");
  const [boardGroupBy, setBoardGroupBy] = useState<"folder" | "category">("folder");
  const [folderModalState, setFolderModalState] = useState<{
    open: boolean;
    editing: LearnFolder | null;
  }>({ open: false, editing: null });
  const [assignCourseSlug, setAssignCourseSlug] = useState<string | null>(null);
  const [lockedGateCourse, setLockedGateCourse] = useState<LearnCatalogEntry | null>(null);
  const [softPrereqDismissed, setSoftPrereqDismissed] = useState<Record<string, boolean>>({});
  const pendingJumpModuleRef = useRef<{ slug: string; moduleId: string } | null>(null);
  const [customBundles, setCustomBundles] = useState<Record<string, GeneratedCourseBundle>>({});
  const customBundlesRef = useRef<Record<string, GeneratedCourseBundle>>({});
  customBundlesRef.current = customBundles;
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug || "");
  const [course, setCourse] = useState<LearnCourseDetail | null>(null);
  const [activeItem, setActiveItem] = useState<LearnTrackItem | null>(null);
  const pomodoro = usePomodoro();
  const [rawContent, setRawContent] = useState("");
  const [loadingCourse, setLoadingCourse] = useState(Boolean(initialSlug));
  const [courseError, setCourseError] = useState("");
  const [collapsedTracks, setCollapsedTracks] = useState<Record<string, boolean>>({});
  const [completedModuleIds, setCompletedModuleIds] = useState<string[]>([]);
  const [togglingComplete, setTogglingComplete] = useState(false);
  const demoModuleOverridesRef = useRef<Record<string, Record<string, boolean>>>({});
  const isDemoModeRef = useRef(Boolean(isDemo));

  // External Course Directory (Dicoding, Udemy, AWS/Gratis)
  const [externalCourses, setExternalCourses] = useState<ExternalCourseEntry[]>(
    DEFAULT_EXTERNAL_COURSES
  );
  const [extStage, setExtStage] = useState<"active" | "optional" | "done">("active");
  const [extPlatform, setExtPlatform] = useState<"Semua" | ExternalCoursePlatform>("Semua");
  const [extAdding, setExtAdding] = useState(false);
  const [extTitle, setExtTitle] = useState("");
  const [extPlatformInput, setExtPlatformInput] = useState<ExternalCoursePlatform>("Udemy");
  const [extCategoryInput, setExtCategoryInput] = useState("Fullstack");
  const [extUrlInput, setExtUrlInput] = useState("");

  // Modal Lesson Video & Timestamp state
  const [videoStartSec, setVideoStartSec] = useState<number>(0);
  const [videoSeekNonce, setVideoSeekNonce] = useState<number>(0);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  // Level 1 Catalog filters & AI generator modal
  const [libraryTab, setLibraryTab] = useState<"courses" | "chess" | "external">("courses");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("Semua");
  const [catalogView, setCatalogView] = useState<CatalogViewMode>("card");
  const [catalogSort, setCatalogSort] = useState<CatalogSortMode>("due");
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [genTopic, setGenTopic] = useState("");
  const [genCategory, setGenCategory] = useState<string>("Tech");
  const [genLevel, setGenLevel] = useState<string>("Menengah");
  const [genDueDate, setGenDueDate] = useState<string>(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [genVideoUrl, setGenVideoUrl] = useState("");
  const [generatingCourse, setGeneratingCourse] = useState(false);
  const [genError, setGenError] = useState("");

  // Level 2 Classroom controls
  const [syllabusQuery, setSyllabusQuery] = useState("");
  const [syllabusOpen, setSyllabusOpen] = useState(true);
  const [mobileSyllabusOpen, setMobileSyllabusOpen] = useState(false);
  const [lessonFontSize, setLessonFontSize] = useState<LessonFontSize>("base");
  const syllabusSearchRef = useRef<HTMLInputElement | null>(null);

  // Multi-page Notion-style Saku Catatan (Kanan / Bawah + Normal / Lebar / Penuh)
  const [notes, setNotes] = useState<NotePage[]>(() => [createStarterNote(initialSlug)]);
  const [activeNoteId, setActiveNoteId] = useState<string>("draft_initial");
  const notesEditedRef = useRef(false);
  const [notesMode, setNotesMode] = useState<"right" | "bottom">("right");
  const notesModeRef = useRef<"right" | "bottom">("right");
  notesModeRef.current = notesMode;
  const userSetNotesModeRef = useRef(false);
  const [notesSize, setNotesSize] = useState<"normal" | "wide" | "full">("normal");
  const [drawerMetrics, setDrawerMetrics] = useState<{
    side: "right" | "bottom";
    collapsed: boolean;
    sizePx: number;
  }>({ side: "right", collapsed: false, sizePx: 390 });
  const [catalogNotesOpen, setCatalogNotesOpen] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savedHint, setSavedHint] = useState("");
  const notesRef = useRef<NotePage[]>([]);
  notesRef.current = notes;
  const loadedCoursesRef = useRef<
    Record<
      string,
      {
        course: LearnCourseDetail;
        itemsContent: Record<string, string>;
        attempts: QuizAttemptRow[];
        completedModuleIds: string[];
      }
    >
  >({});
  const loadSeqRef = useRef(0);
  const lastLessonKeyRef = useRef<string>("");

  // Quiz & Lab state
  const [answers, setAnswers] = useState<number[]>([]);
  const [activeQuizIdx, setActiveQuizIdx] = useState(0);
  const [quizRemainingSec, setQuizRemainingSec] = useState(0);
  const [quizStarted, setQuizStarted] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizError, setQuizError] = useState("");
  const [attempts, setAttempts] = useState<QuizAttemptRow[]>([]);
  const [attemptScope, setAttemptScope] = useState<"current" | "all">("current");
  const [selectedAttempt, setSelectedAttempt] = useState<QuizAttemptRow | null>(null);
  const [labCode, setLabCode] = useState("");
  const [labHintsOpen, setLabHintsOpen] = useState(false);
  const [labCheckResult, setLabCheckResult] = useState<LabDeterministicResult | null>(null);
  const [labAiReview, setLabAiReview] = useState<{
    evaluation: LabEvaluationResult;
    provider: string;
  } | null>(null);
  const [evaluatingLab, setEvaluatingLab] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    scorePct: number;
    passed: boolean;
    passingScore: number;
  } | null>(null);

  // Floating Mini-Ciel text-only tutor + draggable position
  const [miniOpen, setMiniOpen] = useState(false);
  const [miniQ, setMiniQ] = useState("");
  const [miniLoading, setMiniLoading] = useState(false);
  const [miniSelectedByMsg, setMiniSelectedByMsg] = useState<Record<string, string>>({});
  const [miniMessages, setMiniMessages] = useState<MiniChatBubble[]>([
    {
      id: "welcome",
      role: "ciel",
      text: "Tanyakan konsep bab ini — kalau cocok, klik '+ Tempel ke Catatan' untuk langsung masuk ke Saku Catatan aktif.",
    },
  ]);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const fabButtonRef = useRef<HTMLButtonElement | null>(null);
  const fabDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const updateNotesMode = useCallback((nextMode: "right" | "bottom") => {
    userSetNotesModeRef.current = true;
    setNotesMode(nextMode);
    try {
      window.localStorage.setItem("ciel_notes_panel_mode", nextMode);
    } catch {
      // Ignore storage write error
    }
  }, []);

  const toggleSyllabusOpen = useCallback((next?: boolean) => {
    setSyllabusOpen((prev) => {
      const resolved = typeof next === "boolean" ? next : !prev;
      try {
        window.localStorage.setItem("ciel_learn_syllabus_open", resolved ? "1" : "0");
      } catch {
        // Ignore storage write error
      }
      return resolved;
    });
  }, []);

  const refreshAllNotes = useCallback(async () => {
    try {
      const res = await fetch("/api/notes");
      const json = (await res.json()) as { notes?: NotePage[] };
      const fetched = json.notes || [];
      const localCreated = notesRef.current.filter(
        (n) =>
          (n.id.startsWith("local_") ||
            (n.id === "draft_initial" && notesEditedRef.current)) &&
          !fetched.some((f) => f.id === n.id)
      );
      const merged = [...fetched, ...localCreated];

      if (merged.length > 0) {
        setNotes(merged);
        setActiveNoteId((cur) =>
          cur && merged.some((n) => n.id === cur) ? cur : merged[0].id
        );
        return;
      }

      const starter = createStarterNote(activeSlug || "personal", notesModeRef.current);
      setNotes([starter]);
      setActiveNoteId(starter.id);
    } catch {
      if (notesRef.current.length === 0) {
        const starter = createStarterNote(activeSlug || "personal", notesModeRef.current);
        setNotes([starter]);
        setActiveNoteId(starter.id);
      }
    }
  }, [activeSlug]);

  useEffect(() => {
    refreshAllNotes().catch(() => {});
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("notes") === "1"
    ) {
      setCatalogNotesOpen(true);
    }
    try {
      const savedView = window.localStorage.getItem(CATALOG_VIEW_STORAGE_KEY);
      if (
        savedView === "card" ||
        savedView === "list" ||
        savedView === "gallery" ||
        savedView === "board"
      ) {
        setCatalogView(savedView);
      }
      const savedSort = window.localStorage.getItem(CATALOG_SORT_STORAGE_KEY);
      if (isValidCatalogSortMode(savedSort)) {
        setCatalogSort(savedSort);
      }
      const savedSyllabus = window.localStorage.getItem("ciel_learn_syllabus_open");
      if (savedSyllabus === "0") {
        setSyllabusOpen(false);
      }
      const savedMode = window.localStorage.getItem("ciel_notes_panel_mode");
      if (savedMode === "bottom" || savedMode === "right") {
        userSetNotesModeRef.current = true;
        setNotesMode(savedMode);
      }
      const savedBundles = window.localStorage.getItem("ciel_custom_courses_v1");
      if (savedBundles) {
        const parsed = JSON.parse(savedBundles) as Record<string, GeneratedCourseBundle>;
        setCustomBundles(parsed);
        const list = Object.values(parsed).map((b) => b.catalog);
        if (list.length > 0) {
          setCatalogItems((prev) => {
            const bySlug = new Map(prev.map((c) => [c.slug, c]));
            for (const c of list) bySlug.set(c.slug, c);
            return Array.from(bySlug.values()).sort((a, b) =>
              a.dueDate.localeCompare(b.dueDate)
            );
          });
        }
      }
      const savedCompleted = window.localStorage.getItem("ciel_learn_completed_v1");
      if (savedCompleted && isDemoModeRef.current) {
        const parsedDone = JSON.parse(savedCompleted) as Record<string, string[]>;
        if (parsedDone && typeof parsedDone === "object") {
          setCompletedByCourse((prev) => {
            const merged = { ...prev };
            for (const [slugKey, ids] of Object.entries(parsedDone)) {
              if (Array.isArray(ids) && (!merged[slugKey] || merged[slugKey].length === 0)) {
                merged[slugKey] = ids;
              }
            }
            return merged;
          });
        }
      }
      if (isDemoModeRef.current) {
        const savedFolders = window.localStorage.getItem(LEARN_FOLDERS_STORAGE_KEY);
        if (savedFolders) {
          const parsedFolders = sanitizeLearnFolders(JSON.parse(savedFolders));
          setFolders(parsedFolders);
        }
        const savedScores = window.localStorage.getItem(LEARN_QUIZ_SCORES_STORAGE_KEY);
        if (savedScores) {
          const parsedScores = JSON.parse(savedScores) as Record<string, Record<string, number>>;
          if (parsedScores && typeof parsedScores === "object") {
            setBestQuizScoresByCourse((prev) => {
              const merged = { ...prev };
              for (const [slugKey, qMap] of Object.entries(parsedScores)) {
                if (qMap && typeof qMap === "object") {
                  merged[slugKey] = { ...(merged[slugKey] || {}) };
                  for (const [qid, score] of Object.entries(qMap)) {
                    if (typeof score === "number") {
                      merged[slugKey][qid] = Math.max(merged[slugKey][qid] ?? 0, score);
                    }
                  }
                }
              }
              return merged;
            });
          }
        }
      }
      const savedExternal = window.localStorage.getItem("ciel_external_courses_v1");
      const urlTab = new URLSearchParams(window.location.search).get("tab");
      if (urlTab === "external") {
        setLibraryTab("external");
      } else if (urlTab === "chess") {
        setLibraryTab("chess");
      }
      if (savedExternal) {
        const parsedExt = JSON.parse(savedExternal) as ExternalCourseEntry[];
        if (Array.isArray(parsedExt) && parsedExt.length > 0) {
          const byId = new Map(DEFAULT_EXTERNAL_COURSES.map((c) => [c.id, c]));
          for (const item of parsedExt) {
            if (item?.id && item?.title) byId.set(item.id, item);
          }
          setExternalCourses(Array.from(byId.values()));
        }
      }
      const savedFab = window.localStorage.getItem("ciel_tanya_fab_pos");
      if (savedFab) {
        const coords = JSON.parse(savedFab) as { x?: number; y?: number };
        if (typeof coords.x === "number" && typeof coords.y === "number") {
          setFabPos({
            x: Math.max(12, Math.min(window.innerWidth - 76, coords.x)),
            y: Math.max(12, Math.min(window.innerHeight - 84, coords.y)),
          });
        }
      }
    } catch {
      // Ignore storage read errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onWinMove(e: PointerEvent) {
      const drag = fabDragRef.current;
      if (!drag.active) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
      }
      if (!drag.moved) return;
      const nextX = Math.max(12, Math.min(window.innerWidth - 76, drag.originX + dx));
      const nextY = Math.max(12, Math.min(window.innerHeight - 84, drag.originY + dy));
      setFabPos({ x: nextX, y: nextY });
    }
    function onWinUp() {
      const drag = fabDragRef.current;
      if (!drag.active) return;
      drag.active = false;
      if (drag.moved) {
        setFabPos((cur) => {
          if (cur) {
            try {
              window.localStorage.setItem("ciel_tanya_fab_pos", JSON.stringify(cur));
            } catch {
              // ignore
            }
          }
          return cur;
        });
      }
    }
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
    return () => {
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
    };
  }, []);

  const applyCourseItem = useCallback(
    (
      slug: string,
      bundle: {
        course: LearnCourseDetail;
        itemsContent: Record<string, string>;
        attempts: QuizAttemptRow[];
        completedModuleIds: string[];
      },
      file?: string,
      moduleId?: string
    ) => {
      const overrides = demoModuleOverridesRef.current[slug] || {};
      const persistedIds = completedByCourseRef.current[slug] || [];
      const mergedCompleted = new Set(
        bundle.completedModuleIds.length > 0 ? bundle.completedModuleIds : persistedIds
      );
      for (const [mId, val] of Object.entries(overrides)) {
        if (val) mergedCompleted.add(mId);
        else mergedCompleted.delete(mId);
      }
      const mergedList = Array.from(mergedCompleted);
      setCompletedModuleIds(mergedList);
      setCompletedByCourse((prev) => {
        const cur = prev[slug] || [];
        if (cur.length === mergedList.length && cur.every((x, i) => x === mergedList[i])) {
          return prev;
        }
        return { ...prev, [slug]: mergedList };
      });

      const gates = evaluateCourseItemGates(bundle.course.tracks, bundle.attempts);
      const pendingJump =
        pendingJumpModuleRef.current && pendingJumpModuleRef.current.slug === slug
          ? pendingJumpModuleRef.current.moduleId
          : undefined;
      if (pendingJump) {
        pendingJumpModuleRef.current = null;
      }

      const flat = bundle.course.tracks.flatMap((t) => t.items);
      const requestedModuleId = moduleId || pendingJump;
      let found =
        (file ? flat.find((i) => i.file === file) : null) ||
        (requestedModuleId ? flat.find((i) => i.id === requestedModuleId) : null) ||
        pickInitialCourseItem(bundle.course.tracks, mergedList, bundle.attempts, gates) ||
        flat[0] ||
        null;

      if (found && gates[found.id]?.locked && gates[found.id].blockedByItemId) {
        const blockerId = gates[found.id].blockedByItemId!;
        const blocker = flat.find((i) => i.id === blockerId);
        if (blocker) {
          found = blocker;
          showCielToast({
            message: `Luluskan "${blocker.title}" terlebih dulu untuk membuka materi berikutnya.`,
            tone: "amber",
          });
        }
      }

      const content = (found && bundle.itemsContent[found.file]) || "";

      setCourse(bundle.course);
      setActiveItem(found);
      setRawContent(content);
      setAttempts(bundle.attempts);
      setSelectedAttempt(null);
      setQuizStarted(false);
      setQuizResult(null);
      setQuizError("");
      setActiveQuizIdx(0);
      setVideoStartSec(0);
      setVideoSeekNonce(0);
      setVideoModalOpen(false);
      setLabHintsOpen(false);
      setLabCheckResult(null);
      setLabAiReview(null);
      setEvaluatingLab(false);

      const nextLessonKey = `${slug}:${found?.id || ""}`;
      if (lastLessonKeyRef.current !== nextLessonKey) {
        lastLessonKeyRef.current = nextLessonKey;
        if (typeof window !== "undefined") {
          const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
          window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
        }
      }

      if (found?.type === "quiz" && content.trim().startsWith("{")) {
        try {
          const parsed = JSON.parse(content) as LearnQuizData;
          setAnswers(Array(parsed.questions.length).fill(-1));
          setQuizRemainingSec(parsed.durationSeconds || 300);
        } catch {
          setAnswers([]);
          setQuizRemainingSec(300);
        }
      } else {
        setAnswers([]);
        setQuizRemainingSec(0);
      }

      if (found?.type === "lab") {
        try {
          const parsed = JSON.parse(content) as { starterSql?: string };
          setLabCode(parsed.starterSql || "");
        } catch {
          setLabCode("");
        }
      }
    },
    []
  );

  const loadCourse = useCallback(
    async (slug: string, file?: string, moduleId?: string) => {
      const seq = ++loadSeqRef.current;
      setCourseError("");

      const localBundle = customBundlesRef.current[slug];
      if (localBundle) {
        const cached = {
          course: localBundle.course,
          itemsContent: localBundle.files,
          attempts: [],
          completedModuleIds: [],
        };
        loadedCoursesRef.current[slug] = cached;
        applyCourseItem(slug, cached, file, moduleId);
        setLoadingCourse(false);
        return;
      }

      const memCached = loadedCoursesRef.current[slug];
      if (memCached) {
        applyCourseItem(slug, memCached, file, moduleId);
        setLoadingCourse(false);
        return;
      }

      setLoadingCourse(true);
      setVideoStartSec(0);
      setVideoSeekNonce(0);
      try {
        const qs = new URLSearchParams({ slug });
        if (file) qs.set("file", file);
        if (moduleId) qs.set("moduleId", moduleId);

        const res = await fetch(`/api/learn?${qs.toString()}`);
        if (!res.ok) {
          throw new Error(`Gagal memuat materi (${res.status})`);
        }
        const json = (await res.json()) as {
          course: LearnCourseDetail;
          itemFile: string;
          content: string;
          itemsContent?: Record<string, string>;
          note: { contentMd: string; panelMode: "right" | "bottom" };
          attempts?: QuizAttemptRow[];
          completedModuleIds?: string[];
          completedByCourse?: Record<string, string[]>;
          bestQuizScoresByCourse?: Record<string, Record<string, number>>;
        };

        if (seq !== loadSeqRef.current) return;

        if ((json.attempts || []).some((a) => a.id.startsWith("demo_"))) {
          isDemoModeRef.current = true;
        }

        if (json.completedByCourse && !isDemoModeRef.current) {
          setCompletedByCourse(json.completedByCourse);
        }
        if (json.bestQuizScoresByCourse && !isDemoModeRef.current) {
          setBestQuizScoresByCourse(json.bestQuizScoresByCourse);
        }

        const bundle = {
          course: json.course,
          itemsContent: json.itemsContent || { [json.itemFile]: json.content },
          attempts: json.attempts || [],
          completedModuleIds: Array.isArray(json.completedModuleIds)
            ? json.completedModuleIds
            : [],
        };
        loadedCoursesRef.current[slug] = bundle;

        if (!userSetNotesModeRef.current && json.note?.panelMode) {
          setNotesMode(json.note.panelMode);
        }

        applyCourseItem(slug, bundle, file, moduleId);
      } catch (err) {
        if (seq === loadSeqRef.current) {
          setCourseError(
            err instanceof Error ? err.message : "Terjadi kendala saat memuat materi."
          );
        }
      } finally {
        if (seq === loadSeqRef.current) {
          setLoadingCourse(false);
        }
      }
    },
    [applyCourseItem]
  );

  useEffect(() => {
    if (activeSlug) {
      loadCourse(activeSlug).catch(() => {});
    }
    // Only reload when activeSlug changes so note dock toggles never reset active module
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug]);

  // Global keyboard shortcuts: Escape for modals/popovers, Ctrl+/ for syllabus search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (folderModalState.open) {
          setFolderModalState({ open: false, editing: null });
          return;
        }
        if (assignCourseSlug) {
          setAssignCourseSlug(null);
          return;
        }
        if (lockedGateCourse) {
          setLockedGateCourse(null);
          return;
        }
        if (videoModalOpen) {
          setVideoModalOpen(false);
          return;
        }
        if (selectedAttempt) {
          setSelectedAttempt(null);
          return;
        }
        if (genModalOpen) {
          setGenModalOpen(false);
          return;
        }
        if (miniOpen) {
          setMiniOpen(false);
        }
      }
      if (course && (e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setMobileSyllabusOpen(true);
        toggleSyllabusOpen(true);
        window.setTimeout(() => syllabusSearchRef.current?.focus(), 0);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    assignCourseSlug,
    course,
    folderModalState.open,
    genModalOpen,
    lockedGateCourse,
    miniOpen,
    selectedAttempt,
    toggleSyllabusOpen,
    videoModalOpen,
  ]);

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
    notesEditedRef.current = true;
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
          const hasOld = prev.some((n) => n.id === activeNote.id);
          if (!hasOld) return [json.note!, ...prev];
          return prev.map((n) => (n.id === activeNote.id ? json.note! : n));
        });
        setActiveNoteId(json.note.id);
      }
      const msg = json.isDemo ? "Tersimpan (Demo)" : "Catatan tersimpan!";
      setSavedHint(msg);
      showCielToast(msg);
      setTimeout(() => setSavedHint(""), 2500);
    } catch {
      setSavedHint("Gagal menyimpan");
      showCielToast({ message: "Gagal menyimpan catatan.", tone: "coral" });
    } finally {
      setSavingNote(false);
    }
  }

  async function handleGenerateCourse(e: React.FormEvent) {
    e.preventDefault();
    const cleanTopic = genTopic.trim();
    if (!cleanTopic || generatingCourse) return;
    setGeneratingCourse(true);
    setGenError("");
    try {
      const byok = window.localStorage.getItem("ciel_byok_gemini") || undefined;
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_course",
          topic: cleanTopic,
          category: genCategory,
          level: genLevel,
          dueDate: genDueDate,
          videoUrl: genVideoUrl.trim() || undefined,
          byokGeminiKey: byok,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        bundle?: GeneratedCourseBundle;
        error?: string;
      };
      if (!res.ok || !json.bundle) {
        throw new Error(json.error || `Gagal membuat kursus (${res.status}).`);
      }
      const bundle = json.bundle;
      setCustomBundles((prev) => {
        const next = { ...prev, [bundle.catalog.slug]: bundle };
        customBundlesRef.current = next;
        try {
          window.localStorage.setItem("ciel_custom_courses_v1", JSON.stringify(next));
        } catch {
          // ignore quota limit
        }
        return next;
      });
      setCatalogItems((prev) => {
        const bySlug = new Map(prev.map((c) => [c.slug, c]));
        bySlug.set(bundle.catalog.slug, bundle.catalog);
        return Array.from(bySlug.values()).sort((a, b) =>
          a.dueDate.localeCompare(b.dueDate)
        );
      });
      setGenModalOpen(false);
      setGenTopic("");
      setGenVideoUrl("");
      setActiveSlug(bundle.catalog.slug);
      showCielToast(`Kursus "${bundle.catalog.title}" siap dipelajari!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal generate kursus.";
      setGenError(msg);
      showCielToast({ message: msg, tone: "coral" });
    } finally {
      setGeneratingCourse(false);
    }
  }

  async function handleCreateNewNote() {
    notesEditedRef.current = true;
    const nextNumber = notes.length + 1;
    const suffix = Math.random().toString(36).slice(2, 5);
    const newPage: NotePage = {
      id: `local_${Date.now().toString(36)}_${suffix}`,
      courseSlug: course?.slug || "personal",
      moduleId: `page_${Date.now().toString(36)}_${suffix}`,
      title: `Catatan ${nextNumber}`,
      contentMd: `# Catatan ${nextNumber}\n\n- Tulis poin penting di sini...\n`,
      panelMode: notesMode,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, newPage]);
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
          prev.map((n) =>
            n.id === newPage.id
              ? { ...n, id: json.note!.id, updatedAt: json.note!.updatedAt }
              : n
          )
        );
        setActiveNoteId((cur) => (cur === newPage.id ? json.note!.id : cur));
      }
      showCielToast("Halaman catatan baru dibuat.");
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
    showCielToast({ message: "Halaman catatan dihapus.", tone: "amber" });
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

  async function askMiniCiel(promptText: string, displayUserText: string) {
    if (!promptText.trim() || miniLoading) return;
    const userMsg: MiniChatBubble = {
      id: `u_${Date.now()}`,
      role: "user",
      text: displayUserText,
    };
    setMiniMessages((prev) => [...prev, userMsg]);
    setMiniLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "learn",
          text: `[${course?.title || "Learn"} - ${activeItem?.title || "Materi"}] ${promptText}`,
        }),
      });
      const json = (await res.json()) as { cielMessage?: { body?: string }; error?: string };
      const body =
        json.cielMessage?.body ||
        json.error ||
        "Maaf, Ciel belum menerima respons. Coba sebentar lagi.";
      setMiniMessages((prev) => [
        ...prev,
        { id: `c_${Date.now()}`, role: "ciel", text: body },
      ]);
    } catch {
      setMiniMessages((prev) => [
        ...prev,
        {
          id: `c_${Date.now()}`,
          role: "ciel",
          text: "Koneksi ke Mini-Ciel terputus. Cek jaringan lalu coba tanya ulang.",
        },
      ]);
    } finally {
      setMiniLoading(false);
    }
  }

  async function handleAskMiniCiel(e: React.FormEvent) {
    e.preventDefault();
    const q = miniQ.trim();
    if (!q) return;
    setMiniQ("");
    await askMiniCiel(q, q);
  }

  function handleCycleFontSize() {
    setLessonFontSize((cur) => {
      const idx = FONT_CYCLE.indexOf(cur);
      return FONT_CYCLE[(idx + 1) % FONT_CYCLE.length];
    });
  }

  const persistFolders = useCallback(async (nextFolders: LearnFolder[], toastMsg?: string) => {
    setFolders(nextFolders);
    if (isDemoModeRef.current) {
      try {
        window.localStorage.setItem(LEARN_FOLDERS_STORAGE_KEY, JSON.stringify(nextFolders));
      } catch {
        // ignore storage error
      }
    }
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_folders", folders: nextFolders }),
      });
      if (res.ok) {
        const json = (await res.json()) as { folders?: LearnFolder[] };
        if (Array.isArray(json.folders) && !isDemoModeRef.current) {
          setFolders(json.folders);
        }
      }
      if (toastMsg) showCielToast(toastMsg);
    } catch {
      if (toastMsg) {
        showCielToast({
          message: "Folder diperbarui lokal; sinkronisasi server gagal.",
          tone: "amber",
        });
      }
    }
  }, []);

  const catalogBySlug = useMemo(
    () => new Map(catalogItems.map((c) => [c.slug, c])),
    [catalogItems]
  );

  const prereqBySlug = useMemo(() => {
    const out: Record<string, PrerequisiteEvaluation> = {};
    for (const c of catalogItems) {
      out[c.slug] = evaluateCoursePrerequisite({
        course: c,
        catalogBySlug,
        completedByCourse,
        bestQuizScoresByCourse,
      });
    }
    return out;
  }, [catalogItems, catalogBySlug, completedByCourse, bestQuizScoresByCourse]);

  const unassignedSlugs = useMemo(
    () =>
      getUnassignedCourseSlugs(
        catalogItems.map((c) => c.slug),
        folders
      ),
    [catalogItems, folders]
  );

  const activeFolder = useMemo(
    () =>
      activeFolderId !== "all" && activeFolderId !== "unassigned"
        ? folders.find((f) => f.id === activeFolderId) || null
        : null,
    [folders, activeFolderId]
  );

  const handleOpenCourse = useCallback(
    (entry: LearnCatalogEntry) => {
      const ev = prereqBySlug[entry.slug];
      if (ev?.locked) {
        setLockedGateCourse(entry);
        return;
      }
      setActiveSlug(entry.slug);
    },
    [prereqBySlug]
  );

  const handleJumpToCourse = useCallback(
    (targetSlug: string, targetModuleId?: string) => {
      setLockedGateCourse(null);
      if (targetModuleId) {
        pendingJumpModuleRef.current = { slug: targetSlug, moduleId: targetModuleId };
      } else {
        pendingJumpModuleRef.current = null;
      }
      if (activeSlug === targetSlug) {
        loadCourse(targetSlug, undefined, targetModuleId);
      } else {
        setActiveSlug(targetSlug);
      }
    },
    [activeSlug, loadCourse]
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const matched = catalogItems.filter((c) => {
      if (activeFolderId === "unassigned") {
        if (!unassignedSlugs.includes(c.slug)) return false;
      } else if (activeFolder && !activeFolder.courseSlugs.includes(c.slug)) {
        return false;
      }
      if (!matchesCategoryFilter(c.category, activeCategory)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.level.toLowerCase().includes(q)
      );
    });
    return sortCatalogCourses(matched, catalogSort, completedByCourse);
  }, [
    catalogItems,
    catalogSearch,
    activeCategory,
    activeFolderId,
    activeFolder,
    unassignedSlugs,
    catalogSort,
    completedByCourse,
  ]);

  const itemGates = useMemo(
    () => (course ? evaluateCourseItemGates(course.tracks, attempts) : {}),
    [course, attempts]
  );

  const activeCatalogEntry = activeSlug ? catalogBySlug.get(activeSlug) || null : null;
  const activePrereq: PrerequisiteEvaluation | null = useMemo(() => {
    if (!activeSlug) return null;
    if (prereqBySlug[activeSlug]) return prereqBySlug[activeSlug];
    if (course?.prerequisite) {
      return evaluateCoursePrerequisite({
        course,
        catalogBySlug,
        completedByCourse,
        bestQuizScoresByCourse,
      });
    }
    return null;
  }, [
    activeSlug,
    prereqBySlug,
    course,
    catalogBySlug,
    completedByCourse,
    bestQuizScoresByCourse,
  ]);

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

  const completedSet = useMemo(
    () => new Set(completedModuleIds),
    [completedModuleIds]
  );

  const completedCount = useMemo(() => {
    if (flatItems.length === 0) return 0;
    return flatItems.filter((item) => completedSet.has(item.id)).length;
  }, [flatItems, completedSet]);

  const progressPct =
    flatItems.length > 0 ? Math.round((completedCount / flatItems.length) * 100) : 0;

  let parsedQuiz: LearnQuizData | null = null;
  let parsedLab: {
    id: string;
    title: string;
    prompt: string;
    starterSql: string;
    mode?: "text" | "chess-drill" | "chess-sparring";
    chessConfig?: LearnLabChessConfig;
    expectedHints?: string[];
    checks?: LearnLabCheck[];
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

  // Live quiz countdown timer (only runs after explicit user trigger)
  useEffect(() => {
    if (!quizStarted || !parsedQuiz || quizResult || quizRemainingSec <= 0) return;
    const id = window.setInterval(() => {
      setQuizRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [quizStarted, parsedQuiz, quizResult, quizRemainingSec]);

  async function handleSubmitQuiz() {
    if (!course || !activeItem || !parsedQuiz || submittingQuiz) return;
    if (quizResult) {
      // Retake quiz
      setQuizResult(null);
      setQuizError("");
      setAnswers(Array(parsedQuiz.questions.length).fill(-1));
      setActiveQuizIdx(0);
      setQuizRemainingSec(parsedQuiz.durationSeconds || 300);
      setQuizStarted(true);
      return;
    }
    const missingNums = parsedQuiz.questions
      .map((_, idx) => (answers[idx] === undefined || answers[idx] < 0 ? idx + 1 : null))
      .filter((n): n is number => n !== null);
    if (missingNums.length > 0) {
      setQuizError(`Lengkapi dulu soal nomor: ${missingNums.join(", ")} sebelum kirim jawaban.`);
      setActiveQuizIdx(missingNums[0] - 1);
      return;
    }
    setSubmittingQuiz(true);
    setQuizError("");
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_quiz",
          courseSlug: course.slug,
          moduleId: activeItem.id,
          quizFile: activeItem.file,
          quizData: parsedQuiz,
          answers,
        }),
      });
      if (!res.ok) {
        throw new Error(`Gagal mengirim kuis (${res.status})`);
      }
      const json = (await res.json()) as {
        scorePct: number;
        passed: boolean;
        passingScore: number;
      };
      setQuizResult(json);
      setBestQuizScoresByCourse((prev) => {
        const curMap = prev[course.slug] || {};
        const prevBest = curMap[parsedQuiz!.id] ?? -1;
        if (json.scorePct <= prevBest) return prev;
        const next = {
          ...prev,
          [course.slug]: {
            ...curMap,
            [parsedQuiz!.id]: json.scorePct,
          },
        };
        if (isDemoModeRef.current) {
          try {
            window.localStorage.setItem(LEARN_QUIZ_SCORES_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage error
          }
        }
        return next;
      });
      if (json.passed && activeItem) {
        if (isDemoModeRef.current) {
          if (!demoModuleOverridesRef.current[course.slug]) {
            demoModuleOverridesRef.current[course.slug] = {};
          }
          demoModuleOverridesRef.current[course.slug][activeItem.id] = true;
        }
        setCompletedModuleIds((prev) => {
          const next = prev.includes(activeItem.id) ? prev : [...prev, activeItem.id];
          if (loadedCoursesRef.current[course.slug]) {
            loadedCoursesRef.current[course.slug].completedModuleIds = next;
          }
          setCompletedByCourse((mapPrev) => {
            const updated = { ...mapPrev, [course.slug]: next };
            try {
              window.localStorage.setItem("ciel_learn_completed_v1", JSON.stringify(updated));
            } catch {
              // ignore storage error
            }
            return updated;
          });
          return next;
        });
      }
      const newAttempt: QuizAttemptRow = {
        id: `qa_${Date.now()}`,
        quizId: parsedQuiz!.id,
        scorePct: json.scorePct,
        passed: json.passed,
        createdAt: new Date().toISOString(),
      };
      setAttempts((prev) => {
        const nextAttempts = [newAttempt, ...prev];
        if (loadedCoursesRef.current[course.slug]) {
          loadedCoursesRef.current[course.slug].attempts = nextAttempts;
        }
        return nextAttempts;
      });
      showCielToast({
        message: json.passed
          ? `Lulus! Skor kamu ${json.scorePct}%`
          : `Skor ${json.scorePct}%. Review sebentar lalu coba lagi!`,
        tone: json.passed ? "sage" : "amber",
      });
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : "Gagal mengirim jawaban kuis."
      );
    } finally {
      setSubmittingQuiz(false);
    }
  }

  function handleRunLabQuickCheck() {
    if (!parsedLab) return;
    const res = evaluateLabChecksDeterministic(parsedLab, labCode);
    setLabCheckResult(res);
    showCielToast({
      message: res.passed
        ? `Cek cepat lulus (${res.passCount}/${res.total} kriteria)!`
        : `${res.passCount}/${res.total} kriteria struktur terpenuhi.`,
      tone: res.passed ? "sage" : "amber",
    });
  }

  async function handleEvaluateLabWithAi(overrideSubmission?: string) {
    if (!parsedLab || evaluatingLab) return;
    const targetSubmission = typeof overrideSubmission === "string" ? overrideSubmission : labCode;
    if (!targetSubmission.trim()) {
      showCielToast({ message: "Tulis atau lengkapi jawaban lab dulu.", tone: "amber" });
      return;
    }
    setEvaluatingLab(true);
    try {
      const byok = window.localStorage.getItem("ciel_byok_gemini") || undefined;
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate_lab",
          labTitle: parsedLab.title,
          labPrompt: parsedLab.prompt,
          starterSql: parsedLab.starterSql,
          submission: targetSubmission,
          expectedHints: parsedLab.expectedHints || [],
          checks: parsedLab.checks || undefined,
          byokGeminiKey: byok,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        provider?: string;
        evaluation?: LabEvaluationResult;
        error?: string;
      };
      if (!res.ok || !json.evaluation) {
        throw new Error(json.error || `Gagal menilai lab (${res.status}).`);
      }
      setLabAiReview({
        evaluation: json.evaluation,
        provider: json.provider || "deterministic",
      });
      setLabCheckResult(json.evaluation.deterministic);
      showCielToast({
        message: json.evaluation.passed
          ? `Lab lulus dengan skor ${json.evaluation.score}%!`
          : `Skor lab ${json.evaluation.score}% — cek saran perbaikan.`,
        tone: json.evaluation.passed ? "sage" : "amber",
      });
    } catch (err) {
      showCielToast({
        message: err instanceof Error ? err.message : "Gagal mengevaluasi jawaban lab.",
        tone: "coral",
      });
    } finally {
      setEvaluatingLab(false);
    }
  }

  async function handleToggleModuleComplete() {
    if (!course || !activeItem || togglingComplete) return;
    const isDone = completedSet.has(activeItem.id);
    const nextCompleted = !isDone;
    setTogglingComplete(true);
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_module",
          courseSlug: course.slug,
          moduleId: activeItem.id,
          completed: nextCompleted,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok?: boolean;
        isDemo?: boolean;
        completed?: boolean;
      };
      const resolvedCompleted =
        typeof json.completed === "boolean" ? json.completed : nextCompleted;
      if (json.isDemo) {
        isDemoModeRef.current = true;
        if (!demoModuleOverridesRef.current[course.slug]) {
          demoModuleOverridesRef.current[course.slug] = {};
        }
        demoModuleOverridesRef.current[course.slug][activeItem.id] =
          resolvedCompleted;
      } else {
        delete demoModuleOverridesRef.current[course.slug];
      }
      setCompletedModuleIds((prev) => {
        const next = new Set(prev);
        if (resolvedCompleted) next.add(activeItem.id);
        else next.delete(activeItem.id);
        const list = Array.from(next);
        if (loadedCoursesRef.current[course.slug]) {
          loadedCoursesRef.current[course.slug].completedModuleIds = list;
        }
        setCompletedByCourse((mapPrev) => {
          const updated = { ...mapPrev, [course.slug]: list };
          try {
            window.localStorage.setItem("ciel_learn_completed_v1", JSON.stringify(updated));
          } catch {
            // ignore storage error
          }
          return updated;
        });
        return list;
      });
      showCielToast(
        resolvedCompleted
          ? `Bab "${activeItem.title}" ditandai selesai!`
          : `Status "${activeItem.title}" dikembalikan.`
      );
    } catch {
      showCielToast({
        message: "Gagal memperbarui status bab. Coba ulang sebentar lagi.",
        tone: "coral",
      });
    } finally {
      setTogglingComplete(false);
    }
  }

  const latestCielReply = useMemo(() => {
    const rev = [...miniMessages].reverse().find((m) => m.role === "ciel");
    return rev?.text || "";
  }, [miniMessages]);

  function persistExternalCourses(next: ExternalCourseEntry[]) {
    setExternalCourses(next);
    try {
      window.localStorage.setItem("ciel_external_courses_v1", JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  }

  function updateExternalProgress(id: string, nextPct: number) {
    const clamped = Math.max(0, Math.min(100, nextPct));
    persistExternalCourses(
      externalCourses.map((c) => {
        if (c.id !== id) return c;
        const priority =
          clamped >= 100
            ? "done"
            : c.priority === "done"
            ? "next"
            : c.priority;
        return { ...c, progressPct: clamped, priority };
      })
    );
  }

  function updateCatalogView(nextView: CatalogViewMode) {
    setCatalogView(nextView);
    try {
      window.localStorage.setItem(CATALOG_VIEW_STORAGE_KEY, nextView);
    } catch {
      // Ignore storage write error
    }
  }

  function updateCatalogSort(nextSort: CatalogSortMode) {
    setCatalogSort(nextSort);
    try {
      window.localStorage.setItem(CATALOG_SORT_STORAGE_KEY, nextSort);
    } catch {
      // Ignore storage write error
    }
  }

  function handleAddExternalCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!extTitle.trim()) return;
    const created: ExternalCourseEntry = {
      id: `ext_${Date.now().toString(36)}`,
      title: extTitle.trim(),
      platform: extPlatformInput,
      category: extCategoryInput.trim() || "Skill",
      url: extUrlInput.trim() || "https://www.dicoding.com",
      progressPct: 0,
      priority: "next",
      note: "Ditambahkan manual",
    };
    persistExternalCourses([created, ...externalCourses]);
    setExtTitle("");
    setExtUrlInput("");
    setExtAdding(false);
    setExtStage("active");
    showCielToast({ message: `Course "${created.title}" masuk daftar!`, tone: "sage" });
  }

  // LEVEL 1: CATALOG (18_Learn_Catalog.png)
  if (!activeSlug) {
    const featured = filteredCatalog[0] || null;
    const featuredProg = featured ? getCourseProgress(featured, completedByCourse) : null;
    const filteredExternal = externalCourses.filter((c) => {
      const stageMatch =
        extStage === "active"
          ? c.priority === "focus" || c.priority === "next"
          : extStage === "optional"
          ? c.priority === "optional"
          : c.priority === "done";
      const platMatch = extPlatform === "Semua" || c.platform === extPlatform;
      const q = catalogSearch.trim().toLowerCase();
      const searchMatch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.platform.toLowerCase().includes(q);
      return stageMatch && platMatch && searchMatch;
    });
    const activeExtCount = externalCourses.filter(
      (c) => c.priority === "focus" || c.priority === "next"
    ).length;
    const optionalExtCount = externalCourses.filter((c) => c.priority === "optional").length;
    const doneExtCount = externalCourses.filter((c) => c.priority === "done").length;

    return (
      <CielShell>
        {/* Header */}
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Ciel Learn Library
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Multi-course GitHub <span className="font-mono">ciel-learn</span> · Urut due date terdekat · Saku Catatan .md
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
              <span>Urut: Due Date Terdekat</span>
            </span>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Cari kelas atau modul..."
                aria-label="Cari kelas atau modul"
                className="w-44 sm:w-52 rounded-full bg-[var(--surface)] border border-[var(--border-default)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setCatalogNotesOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                catalogNotesOpen
                  ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber-border)]"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {catalogNotesOpen ? "Tutup Catatan" : `Buku Catatan (${notes.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setGenModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ Generate Kursus AI</span>
            </button>
          </div>
        </header>

        {/* Top-level Studio Workspace Tabs (Perpustakaan Ciel | Peta Kursus Eksternal) */}
        <ScrollTabs
          role="tablist"
          ariaLabel="Tab Perpustakaan Ciel Learn"
          fadeColor="var(--canvas)"
          wrapperClassName="mb-3.5"
          className="gap-2"
        >
          {(
            [
              {
                id: "courses",
                label: "Kursus Ciel Learn",
                count: catalogItems.length,
              },
              {
                id: "chess",
                label: "Playground Catur",
                count: "1200",
              },
              {
                id: "external",
                label: "Peta Kursus Eksternal",
                count: externalCourses.length,
              },
            ] as const
          ).map((tab) => {
            const active = libraryTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setLibraryTab(tab.id);
                  const url = new URL(window.location.href);
                  if (tab.id === "external") url.searchParams.set("tab", "external");
                  else if (tab.id === "chess") url.searchParams.set("tab", "chess");
                  else url.searchParams.delete("tab");
                  window.history.replaceState({}, "", url.toString());
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                  active
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold shadow-xs"
                    : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] font-semibold"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                    active
                      ? "bg-black/15 text-[var(--amber-ink)]"
                      : "bg-[var(--inset)] text-[var(--text-muted)]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </ScrollTabs>

        {/* Collapsible Notion Notes Drawer */}
        {catalogNotesOpen ? (
          <div className="mb-3.5">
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
              onChangePanelMode={updateNotesMode}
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

        {libraryTab === "courses" ? (
          <>
            {/* Folder Shelf Strip */}
            <ScrollTabs
              role="tablist"
              ariaLabel="Folder belajar"
              fadeColor="var(--canvas)"
              wrapperClassName="mb-2.5"
              className="gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeFolderId === "all"}
                onClick={() => setActiveFolderId("all")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                  activeFolderId === "all"
                    ? "bg-[var(--elevated)] border-[var(--amber-border)] text-[var(--amber)] font-bold"
                    : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] font-medium"
                }`}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span>Semua Kelas</span>
                <span className="text-[10px] font-mono tabular-nums opacity-80">
                  ({catalogItems.length})
                </span>
              </button>

              {folders.map((f) => {
                const active = activeFolderId === f.id;
                const colorStyle = getFolderColorStyle(f.color);
                const validCount = f.courseSlugs.filter((s) => catalogBySlug.has(s)).length;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFolderId(f.id)}
                    style={active ? colorStyle.chipActiveStyle : undefined}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                      active
                        ? `${colorStyle.chipActive} font-bold`
                        : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] font-medium"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: colorStyle.dot }}
                    />
                    <span className="truncate max-w-[160px]">{f.name}</span>
                    <span className="text-[10px] font-mono tabular-nums opacity-80">
                      ({validCount})
                    </span>
                  </button>
                );
              })}

              {folders.length > 0 && unassignedSlugs.length > 0 ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFolderId === "unassigned"}
                  onClick={() => setActiveFolderId("unassigned")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    activeFolderId === "unassigned"
                      ? "bg-[var(--elevated)] border-[var(--border-default)] text-[var(--text-primary)] font-bold"
                      : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium"
                  }`}
                >
                  <span>Others</span>
                  <span className="text-[10px] font-mono tabular-nums opacity-80">
                    ({unassignedSlugs.length})
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setFolderModalState({ open: true, editing: null })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border border-dashed border-[var(--border-default)] hover:border-[var(--amber)] text-[var(--text-secondary)] hover:text-[var(--amber)] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Folder Baru</span>
              </button>
            </ScrollTabs>

            {/* Active Folder Summary Banner */}
            {activeFolder ? (() => {
              const fColor = getFolderColorStyle(activeFolder.color);
              const folderCourses = activeFolder.courseSlugs
                .map((s) => catalogBySlug.get(s))
                .filter((x): x is LearnCatalogEntry => Boolean(x));
              const totalDone = folderCourses.reduce(
                (acc, c) => acc + getCourseProgress(c, completedByCourse).done,
                0
              );
              const totalItems = folderCourses.reduce(
                (acc, c) => acc + getCourseProgress(c, completedByCourse).total,
                0
              );
              const folderPct =
                totalItems > 0 ? Math.min(100, Math.round((totalDone / totalItems) * 100)) : 0;
              const lockedCount = folderCourses.filter(
                (c) => prereqBySlug[c.slug]?.locked
              ).length;

              return (
                <section
                  style={fColor.borderStyle}
                  className={`rounded-2xl bg-[var(--surface)] border ${fColor.border} px-4 py-3 mb-3.5 flex flex-wrap items-center justify-between gap-3`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: fColor.dot }}
                      />
                      <h2 className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {activeFolder.name}
                      </h2>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {folderCourses.length} kelas · {totalDone}/{totalItems} materi ({folderPct}%)
                      </span>
                      {lockedCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)]">
                          <Lock className="w-2.5 h-2.5" />
                          <span>{lockedCount} menunggu prasyarat</span>
                        </span>
                      ) : null}
                    </div>
                    <div className="w-full max-w-sm h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${folderPct}%`, backgroundColor: fColor.dot }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setFolderModalState({ open: true, editing: activeFolder })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3 text-[var(--amber)]" />
                      <span>Edit / Pilih Kelas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = deleteLearnFolder(folders, activeFolder.id);
                        setActiveFolderId("all");
                        void persistFolders(next, `Folder "${activeFolder.name}" dihapus.`);
                      }}
                      title="Hapus folder (kelas tidak ikut terhapus)"
                      aria-label={`Hapus folder ${activeFolder.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[11px] font-semibold text-[var(--coral)] cursor-pointer hover:opacity-90"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span className="hidden sm:inline">Hapus</span>
                    </button>
                  </div>
                </section>
              );
            })() : null}

            {/* Category Filter Pills + View Switcher (Card / List / Gallery / Grup) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
              <ScrollTabs
                role="tablist"
                ariaLabel="Filter kategori kursus"
                fadeColor="var(--canvas)"
                wrapperClassName="min-w-0 flex-1"
                className="gap-2"
              >
                {CATEGORY_FILTERS.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors border focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                        active
                          ? "bg-[var(--elevated)] text-[var(--amber)] border-[var(--amber-border)] font-bold"
                          : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </ScrollTabs>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-default)]">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" aria-hidden="true" />
                  <select
                    value={catalogSort}
                    onChange={(e) => updateCatalogSort(e.target.value as CatalogSortMode)}
                    aria-label="Urutkan kursus"
                    className="bg-transparent text-[11px] font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                  >
                    {CATALOG_SORT_OPTIONS.map((opt) => (
                      <option
                        key={opt.id}
                        value={opt.id}
                        className="bg-[var(--surface)] text-[var(--text-primary)]"
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div
                  role="radiogroup"
                  aria-label="Tampilan daftar kursus"
                  className="inline-flex items-center gap-0.5 p-1 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] shrink-0"
                >
                  {CATALOG_VIEW_OPTIONS.map((opt) => {
                    const active = catalogView === opt.id;
                    const Icon =
                      opt.id === "card"
                        ? LayoutGrid
                        : opt.id === "list"
                          ? List
                          : opt.id === "gallery"
                            ? Images
                            : Layers;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateCatalogView(opt.id)}
                        title={`Tampilan ${opt.label}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] cursor-pointer transition-colors active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                          active
                            ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Empty State or Featured + Switchable Course Views */}
            {filteredCatalog.length === 0 ? (
              <EmptyState
                title={
                  catalogItems.length === 0
                    ? "Belum ada kursus di ciel-learn"
                    : activeFolder && activeFolder.courseSlugs.length === 0
                      ? `Folder "${activeFolder.name}" masih kosong`
                      : "Tidak ada kelas yang cocok"
                }
                description={
                  catalogItems.length === 0
                    ? "Tambahkan manifest kursus di D:\\PERSONAL PROJECT\\ciel-learn atau klik + Generate Kursus AI."
                    : activeFolder && activeFolder.courseSlugs.length === 0
                      ? "Tambahkan beberapa kelas ke folder ini supaya mudah dipantau bersama."
                      : "Coba ubah kata kunci pencarian, folder, atau pilih filter kategori Semua."
                }
                actionLabel={
                  catalogItems.length === 0
                    ? "+ Generate Kursus AI"
                    : activeFolder && activeFolder.courseSlugs.length === 0
                      ? "+ Pilih Kelas untuk Folder Ini"
                      : "Reset Filter"
                }
                onAction={() => {
                  if (catalogItems.length === 0) {
                    setGenModalOpen(true);
                  } else if (activeFolder && activeFolder.courseSlugs.length === 0) {
                    setFolderModalState({ open: true, editing: activeFolder });
                  } else {
                    setCatalogSearch("");
                    setActiveCategory("Semua");
                    setActiveFolderId("all");
                  }
                }}
              />
            ) : (
              <>
                {/* Hero Featured Course Card (compact strip in List mode, full hero in Card/Gallery/Grup) */}
                {featured && featuredProg ? (() => {
                  const featuredPrereq = prereqBySlug[featured.slug];
                  const featuredLocked = Boolean(featuredPrereq?.locked);
                  return catalogView === "list" ? (
                    <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] px-3.5 py-2.5 mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-mono font-bold text-[var(--amber)] shrink-0">
                          DUE TERDEKAT · {featured.dueDate}
                        </span>
                        <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {featured.title}
                        </span>
                        {featuredLocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)] shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            <span>Terkunci</span>
                          </span>
                        ) : (
                          <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            ({featuredProg.done}/{featuredProg.total} · {featuredProg.pct}%)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCourse(featured)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer hover:opacity-95 active:scale-[0.97] shrink-0"
                      >
                        {featuredLocked ? <Lock className="w-3 h-3" /> : null}
                        <span>{featuredLocked ? "Prasyarat" : "Lanjut"}</span>
                        {!featuredLocked ? <ArrowRight className="w-3 h-3" /> : null}
                      </button>
                    </section>
                  ) : (
                    <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 mb-5 flex flex-col md:flex-row items-center gap-4 sm:gap-5 shadow-[var(--shadow-card)]">
                      <div className="w-full md:w-36 h-20 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] shrink-0 overflow-hidden flex items-center justify-center">
                        <HeroOrbitalThumbnail />
                      </div>

                      <div className="flex-1 min-w-0 w-full space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                            <span>DUE TERDEKAT · {featured.dueDate}</span>
                          </span>
                          {featuredLocked ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)]">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Prasyarat Wajib</span>
                            </span>
                          ) : null}
                        </div>

                        <h2 className="text-base font-bold text-[var(--text-primary)] truncate">
                          {featured.title}
                        </h2>

                        <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                          {featured.subtitle}
                        </p>

                        <div className="flex items-center gap-3 pt-0.5">
                          <div className="flex-1 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--amber)] transition-all"
                              style={{ width: `${featuredProg.pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--amber)] shrink-0">
                            {featuredProg.done}/{featuredProg.total} ({featuredProg.pct}%)
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenCourse(featured)}
                        className="shrink-0 w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)]"
                      >
                        {featuredLocked ? <Lock className="w-3.5 h-3.5" /> : null}
                        <span>{featuredLocked ? "Lihat Prasyarat" : "Lanjut Baca"}</span>
                        {!featuredLocked ? <ArrowRight className="w-3.5 h-3.5" /> : null}
                      </button>
                    </section>
                  );
                })() : null}

                {catalogView === "list" ? (
                  /* LIST VIEW: Compact high-density scannable rows */
                  <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)]">
                    {filteredCatalog.map((c) => {
                      const prog = getCourseProgress(c, completedByCourse);
                      const catLabel = formatCategoryLabel(c.category);
                      const prereq = prereqBySlug[c.slug];
                      const isLocked = Boolean(prereq?.locked);
                      const cFolders = getFoldersForCourse(folders, c.slug);
                      return (
                        <div
                          key={c.slug}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenCourse(c)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleOpenCourse(c);
                            }
                          }}
                          className={`w-full px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left hover:bg-[var(--inset)]/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--amber)] ${
                            isLocked ? "opacity-85" : ""
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="hidden sm:block w-14 h-10 rounded-lg relative bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden shrink-0">
                              <CourseCoverVisual course={c} />
                              {isLocked ? (
                                <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                  <Lock className="w-3.5 h-3.5 text-[var(--amber)]" />
                                </div>
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                                  {c.title}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--text-secondary)] shrink-0">
                                  {catLabel}
                                </span>
                                {isLocked ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)] shrink-0">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Terkunci</span>
                                  </span>
                                ) : prereq?.mode === "soft" && !prereq.satisfied ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10px] text-[var(--text-muted)] shrink-0">
                                    Disarankan urut
                                  </span>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAssignCourseSlug(c.slug);
                                  }}
                                  title="Atur folder kelas ini"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                                >
                                  {cFolders.length > 0 ? (
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: getFolderColorStyle(cFolders[0].color).dot }}
                                    />
                                  ) : (
                                    <Folder className="w-2.5 h-2.5" />
                                  )}
                                  <span>
                                    {cFolders.length === 0
                                      ? "+ Folder"
                                      : cFolders.length === 1
                                        ? cFolders[0].name
                                        : `${cFolders[0].name} +${cFolders.length - 1}`}
                                  </span>
                                </button>
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                {c.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <div className="text-left sm:text-right text-[11px] font-mono tabular-nums">
                              <div
                                className={
                                  c.voiceDrillNextPhase
                                    ? "text-[var(--text-secondary)]"
                                    : "text-[var(--amber)]"
                                }
                              >
                                {c.voiceDrillNextPhase ? "Next Phase" : `Due ${c.dueDate}`}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)]">
                                {c.level} · {c.estimatedHours}j
                              </div>
                            </div>

                            <div className="w-28 space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                                <span>
                                  {prog.done}/{prog.total}
                                </span>
                                <span className="font-bold text-[var(--text-primary)]">
                                  {prog.pct}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--amber)]"
                                  style={{ width: `${prog.pct}%` }}
                                />
                              </div>
                            </div>

                            <ChevronRight
                              className="w-4 h-4 text-[var(--text-muted)] shrink-0 hidden sm:block"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : catalogView === "gallery" ? (
                  /* GALLERY VIEW: Rich visual showcase with tall cover & syllabus metadata */
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredCatalog.map((c) => {
                      const prog = getCourseProgress(c, completedByCourse);
                      const catLabel = formatCategoryLabel(c.category);
                      const prereq = prereqBySlug[c.slug];
                      const isLocked = Boolean(prereq?.locked);
                      const cFolders = getFoldersForCourse(folders, c.slug);
                      return (
                        <div
                          key={c.slug}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenCourse(c)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleOpenCourse(c);
                            }
                          }}
                          className={`group rounded-[1.5rem] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber)] overflow-hidden text-left cursor-pointer transition-colors active:scale-[0.99] shadow-[var(--shadow-card)] flex flex-col focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                            isLocked ? "opacity-90" : ""
                          }`}
                        >
                          <div className="h-44 w-full relative bg-[var(--inset)] border-b border-[var(--border-subtle)] overflow-hidden">
                            <CourseCoverVisual course={c} />
                            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 via-black/15 to-transparent pointer-events-none" />
                            <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[var(--surface)]/90 backdrop-blur-xs border border-[var(--border-default)] text-[10.5px] font-semibold text-[var(--text-primary)]">
                              {catLabel}
                            </span>
                            <span
                              className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-[var(--surface)]/90 backdrop-blur-xs border text-[10.5px] font-mono ${
                                isLocked
                                  ? "border-[var(--amber)] text-[var(--amber)] inline-flex items-center gap-1"
                                  : c.voiceDrillNextPhase
                                    ? "border-[var(--border-default)] text-[var(--text-secondary)]"
                                    : "border-[var(--amber-border)] text-[var(--amber)]"
                              }`}
                            >
                              {isLocked ? (
                                <>
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Terkunci</span>
                                </>
                              ) : c.voiceDrillNextPhase ? (
                                "Next Phase"
                              ) : (
                                `Due: ${c.dueDate}`
                              )}
                            </span>
                            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[10.5px] font-mono text-white/95">
                              <span className="px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-xs">
                                {c.level}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-xs tabular-nums">
                                {c.tracksCount} Track · ~{c.estimatedHours} jam
                              </span>
                            </div>
                          </div>

                          <div className="p-4 sm:p-5 space-y-3 flex-1 w-full flex flex-col justify-between">
                            <div className="space-y-1.5">
                              <h3 className="text-[15px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--amber)] transition-colors">
                                {c.title}
                              </h3>
                              <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                                {c.subtitle}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAssignCourseSlug(c.slug);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  {cFolders.length > 0 ? (
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: getFolderColorStyle(cFolders[0].color).dot }}
                                    />
                                  ) : (
                                    <Folder className="w-2.5 h-2.5" />
                                  )}
                                  <span>
                                    {cFolders.length === 0
                                      ? "+ Folder"
                                      : cFolders.length === 1
                                        ? cFolders[0].name
                                        : `${cFolders[0].name} +${cFolders.length - 1}`}
                                  </span>
                                </button>
                                {prereq?.mode === "soft" && !prereq.satisfied ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10px] text-[var(--text-muted)]">
                                    Disarankan urut
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                <span>
                                  {prog.done} / {prog.total}{" "}
                                  {c.voiceDrillNextPhase ? "Sesi · Voice" : "Materi"}
                                </span>
                                <span className="font-bold text-[var(--amber)]">{prog.pct}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--amber)]"
                                  style={{ width: `${prog.pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : catalogView === "board" ? (
                  /* GROUPED VIEW: By Folder or By Category */
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Pengelompokan tampilan grup:
                      </span>
                      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px]">
                        {(
                          [
                            { id: "folder", label: "Folder" },
                            { id: "category", label: "Kategori" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBoardGroupBy(opt.id)}
                            className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                              boardGroupBy === opt.id
                                ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(boardGroupBy === "folder"
                      ? [
                          ...folders.map((f) => ({
                            key: f.id,
                            groupName: f.name,
                            folder: f,
                            items: filteredCatalog.filter((c) => f.courseSlugs.includes(c.slug)),
                          })),
                          {
                            key: "unassigned",
                            groupName: "Others",
                            folder: null as LearnFolder | null,
                            items: filteredCatalog.filter((c) => unassignedSlugs.includes(c.slug)),
                          },
                        ]
                      : (["Tech", "Finance", "Language", "Custom"] as const).map((groupName) => ({
                          key: groupName,
                          groupName,
                          folder: null as LearnFolder | null,
                          items: filteredCatalog.filter(
                            (c) => formatCategoryLabel(c.category) === groupName
                          ),
                        }))
                    )
                      .filter((g) => g.items.length > 0)
                      .map((group) => {
                        const fColor = group.folder ? getFolderColorStyle(group.folder.color) : null;
                        return (
                          <section key={group.key} className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2 px-1">
                              <div className="flex items-center gap-2 min-w-0">
                                {fColor ? (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: fColor.dot }}
                                  />
                                ) : null}
                                <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                                  {group.groupName}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[10.5px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                                  {group.items.length} kursus
                                </span>
                              </div>
                              {group.folder ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFolderModalState({ open: true, editing: group.folder })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[10.5px] font-semibold text-[var(--text-secondary)] cursor-pointer shrink-0"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                  <span>Edit</span>
                                </button>
                              ) : null}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                              {group.items.map((c) => {
                                const prog = getCourseProgress(c, completedByCourse);
                                const prereq = prereqBySlug[c.slug];
                                const isLocked = Boolean(prereq?.locked);
                                return (
                                  <div
                                    key={c.slug}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => handleOpenCourse(c)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        handleOpenCourse(c);
                                      }
                                    }}
                                    className={`rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber)] p-3.5 text-left cursor-pointer transition-colors active:scale-[0.99] flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                                      isLocked ? "opacity-85" : ""
                                    }`}
                                  >
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                                          {c.level} · ~{c.estimatedHours}j
                                        </span>
                                        {isLocked ? (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--amber)]">
                                            <Lock className="w-2.5 h-2.5" />
                                            <span>Terkunci</span>
                                          </span>
                                        ) : (
                                          <span
                                            className={`text-[10px] font-mono ${
                                              c.voiceDrillNextPhase
                                                ? "text-[var(--text-secondary)]"
                                                : "text-[var(--amber)]"
                                            }`}
                                          >
                                            {c.voiceDrillNextPhase ? "Next Phase" : c.dueDate}
                                          </span>
                                        )}
                                      </div>
                                      <h4 className="text-sm font-bold text-[var(--text-primary)] line-clamp-1">
                                        {c.title}
                                      </h4>
                                      <p className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                                        {c.subtitle}
                                      </p>
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                                        <span>
                                          {prog.done}/{prog.total} Materi
                                        </span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setAssignCourseSlug(c.slug);
                                          }}
                                          className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--amber)] cursor-pointer"
                                        >
                                          <Folder className="w-2.5 h-2.5" />
                                          <span>Atur</span>
                                        </button>
                                      </div>
                                      <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-[var(--amber)]"
                                          style={{ width: `${prog.pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                  </div>
                ) : (
                  /* CARD VIEW (Default): Compact, text-first Notion-style cards without banner clutter */
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredCatalog.map((c) => {
                      const prog = getCourseProgress(c, completedByCourse);
                      const catLabel = formatCategoryLabel(c.category);
                      const prereq = prereqBySlug[c.slug];
                      const isLocked = Boolean(prereq?.locked);
                      const cFolders = getFoldersForCourse(folders, c.slug);
                      return (
                        <div
                          key={c.slug}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenCourse(c)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleOpenCourse(c);
                            }
                          }}
                          className={`group rounded-[1.25rem] bg-[var(--surface)] border border-[var(--border-subtle)] hover:border-[var(--amber)] p-4 sm:p-5 text-left cursor-pointer transition-colors shadow-[var(--shadow-card)] flex flex-col justify-between gap-3.5 focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                            isLocked ? "opacity-90" : ""
                          }`}
                        >
                          <div className="space-y-2.5 w-full">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--text-secondary)]">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      catLabel === "Finance"
                                        ? "var(--sage)"
                                        : catLabel === "Language"
                                          ? "var(--coral)"
                                          : "var(--amber)",
                                  }}
                                />
                                <span>{catLabel}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${
                                  isLocked
                                    ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)] inline-flex items-center gap-1 font-semibold"
                                    : c.voiceDrillNextPhase
                                      ? "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                                      : "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                                }`}
                              >
                                {isLocked ? (
                                  <>
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Terkunci</span>
                                  </>
                                ) : c.voiceDrillNextPhase ? (
                                  "Next Phase"
                                ) : (
                                  `Due: ${c.dueDate}`
                                )}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <h3 className="text-[15px] font-bold leading-snug line-clamp-2 text-[var(--text-primary)] group-hover:text-[var(--amber)] transition-colors">
                                {c.title}
                              </h3>
                              <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                                {c.subtitle}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAssignCourseSlug(c.slug);
                                }}
                                title="Atur folder kelas ini"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                              >
                                {cFolders.length > 0 ? (
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: getFolderColorStyle(cFolders[0].color).dot }}
                                  />
                                ) : (
                                  <Folder className="w-2.5 h-2.5 shrink-0" />
                                )}
                                <span className="truncate max-w-[140px]">
                                  {cFolders.length === 0
                                    ? "+ Folder"
                                    : cFolders.length === 1
                                      ? cFolders[0].name
                                      : `${cFolders[0].name} +${cFolders.length - 1}`}
                                </span>
                              </button>
                              {prereq?.mode === "soft" && !prereq.satisfied ? (
                                <span className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10px] text-[var(--text-muted)]">
                                  Disarankan urut
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="space-y-2 w-full pt-2 border-t border-[var(--border-subtle)]">
                            <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                              <span>
                                {c.level} · {c.tracksCount} Track · ~{c.estimatedHours}j
                              </span>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {prog.done}/{prog.total} ({prog.pct}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--amber)] transition-all"
                                style={{ width: `${prog.pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        ) : libraryTab === "external" ? (
        /* External Courses Directory Tab (Dicoding · Udemy · AWS / Gratis) */
        <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Peta Kursus Eksternal (Dicoding · Udemy · AWS Gratis)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Disusun bertahap agar tidak overwhelmed: kerjakan 1–2 track fokus dulu, sisanya diparkir rapi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExtAdding((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--amber)]" />
              <span>{extAdding ? "Tutup Form" : "Tambah Course"}</span>
            </button>
          </div>

          <div className="rounded-xl bg-[var(--amber-tint)]/55 border border-[var(--amber-border)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] leading-relaxed">
            <strong className="font-bold text-[var(--amber)]">Urutan Anti-Overwhelmed: </strong>
            Fokus selesaikan <strong>Next.js &amp; React (19%)</strong> +{" "}
            <strong>Dicoding Back-End JS</strong> + <strong>AI Mastery</strong> lebih dulu. Course
            dasar HTML/CSS/JS di Udemy cukup di-skip (kamu sudah lulus di Dicoding!), dan{" "}
            <strong>Android Kotlin</strong> diparkir sampai jalur Web/Backend solid.
          </div>

          {extAdding ? (
            <form
              onSubmit={handleAddExternalCourse}
              className="rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-5 space-y-1">
                <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Judul Course
                </label>
                <input
                  type="text"
                  required
                  value={extTitle}
                  onChange={(e) => setExtTitle(e.target.value)}
                  placeholder="Contoh: AWS Solutions Architect Free"
                  className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Platform
                </label>
                <select
                  value={extPlatformInput}
                  onChange={(e) => setExtPlatformInput(e.target.value as ExternalCoursePlatform)}
                  className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="Dicoding">Dicoding</option>
                  <option value="Udemy">Udemy</option>
                  <option value="AWS / Gratis">AWS / Gratis</option>
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Kategori
                </label>
                <input
                  type="text"
                  value={extCategoryInput}
                  onChange={(e) => setExtCategoryInput(e.target.value)}
                  placeholder="Cloud / Backend"
                  className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div className="sm:col-span-3 flex gap-2">
                <input
                  type="url"
                  value={extUrlInput}
                  onChange={(e) => setExtUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer shrink-0"
                >
                  Simpan
                </button>
              </div>
            </form>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <ScrollTabs fadeColor="var(--surface)" className="gap-1.5">
              {(
                [
                  { id: "active", label: `Fokus & Antrean (${activeExtCount})` },
                  { id: "optional", label: `Parkir / Opsional (${optionalExtCount})` },
                  { id: "done", label: `Sudah Lulus (${doneExtCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setExtStage(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    extStage === tab.id
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </ScrollTabs>

            <ScrollTabs fadeColor="var(--surface)" className="gap-1.5">
              {(["Semua", "Dicoding", "Udemy", "AWS / Gratis"] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setExtPlatform(plat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    extPlatform === plat
                      ? "bg-[var(--elevated)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                      : "bg-transparent border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {plat}
                </button>
              ))}
            </ScrollTabs>
          </div>

          {filteredExternal.length === 0 ? (
            <EmptyState
              compact
              title="Belum ada kursus di filter ini"
              description="Ganti tab status atau platform untuk melihat daftar kursus lainnya."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredExternal.map((ext) => (
                <div
                  key={ext.id}
                  className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--text-primary)]">
                          {ext.platform}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                          {ext.category}
                        </span>
                        {ext.priority === "focus" ? (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)]">
                            Fokus Aktif
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] font-mono font-bold tabular-nums text-[var(--amber)] shrink-0">
                        {ext.progressPct}%
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug">
                      {ext.title}
                    </h3>
                    {ext.note ? (
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {ext.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ext.progressPct >= 100 ? "bg-[var(--sage)]" : "bg-[var(--amber)]"
                        }`}
                        style={{ width: `${ext.progressPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {ext.progressPct < 100 ? (
                          <>
                            <button
                              type="button"
                              onClick={() => updateExternalProgress(ext.id, ext.progressPct + 10)}
                              className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[10px] font-mono font-semibold text-[var(--text-primary)] cursor-pointer"
                            >
                              +10%
                            </button>
                            <button
                              type="button"
                              onClick={() => updateExternalProgress(ext.id, 100)}
                              className="px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[10px] font-semibold text-[var(--sage)] cursor-pointer"
                            >
                              Lulus ✓
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] font-semibold text-[var(--sage)]">
                            {ext.durationLabel ? `${ext.durationLabel} · Lulus` : "Selesai ✓"}
                          </span>
                        )}
                      </div>

                      <a
                        href={ext.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--amber)] hover:underline"
                      >
                        <span>Buka</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        ) : (
        /* Standalone Chess Opening Playground Tab */
        <ChessPlayground
          initialMode="sparring"
          initialSide="white"
          initialRepertoire="danish"
          initialBotElo={1000}
        />
        )}

        {/* + Generate Kursus AI Modal */}
        {genModalOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
            onClick={() => !generatingCourse && setGenModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="gen-modal-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-4 md:p-5 space-y-3 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 id="gen-modal-title" className="text-base font-bold text-[var(--text-primary)]">
                    Buat Kursus Otomatis dengan AI
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Otomatis membuat 3 modul materi lengkap, diagram, video player, &amp; kuis evaluasi 4 soal.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generatingCourse}
                  onClick={() => setGenModalOpen(false)}
                  aria-label="Tutup modal"
                  className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleGenerateCourse} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="gen-topic" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Topik Kursus
                  </label>
                  <input
                    id="gen-topic"
                    type="text"
                    required
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    placeholder="Contoh: Next.js App Router & Caching, System Design Redis"
                    className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label htmlFor="gen-cat" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Kategori
                    </label>
                    <select
                      id="gen-cat"
                      value={genCategory}
                      onChange={(e) => setGenCategory(e.target.value)}
                      className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                    >
                      <option value="Tech">Tech</option>
                      <option value="Finance">Finance</option>
                      <option value="Language">Language</option>
                      <option value="Custom">Custom</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="gen-level" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Level
                    </label>
                    <select
                      id="gen-level"
                      value={genLevel}
                      onChange={(e) => setGenLevel(e.target.value)}
                      className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                    >
                      <option value="Pemula">Pemula</option>
                      <option value="Menengah">Menengah</option>
                      <option value="Mahir">Mahir</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="gen-due" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Target Selesai
                    </label>
                    <MimikyuDatePicker
                      id="gen-due"
                      value={genDueDate}
                      onChange={setGenDueDate}
                      presetMode="future"
                      placeholder="Pilih target"
                      fullWidth
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="gen-video" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Link Video YouTube Referensi (Opsional)
                  </label>
                  <input
                    id="gen-video"
                    type="url"
                    value={genVideoUrl}
                    onChange={(e) => setGenVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
                  />
                </div>

                {genError ? (
                  <p className="text-xs text-[var(--coral)]">{genError}</p>
                ) : null}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={generatingCourse}
                    onClick={() => setGenModalOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={generatingCourse || !genTopic.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {generatingCourse ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyusun Materi...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Buat Kursus Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              <details className="pt-2 border-t border-[var(--border-subtle)] text-xs">
                <summary className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium">
                  Opsi Lanjutan: Salin Prompt Antigravity Manual
                </summary>
                <div className="mt-2 space-y-2">
                  <pre className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] p-2.5 text-[11px] font-mono text-[var(--text-secondary)] whitespace-pre-wrap select-all">
                    {COURSE_ARCHITECT_PROMPT}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(COURSE_ARCHITECT_PROMPT);
                      setCopiedPrompt(true);
                      setTimeout(() => setCopiedPrompt(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="w-3 h-3 text-[var(--sage)]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedPrompt ? "Tersalin" : "Copy Prompt"}</span>
                  </button>
                </div>
              </details>
            </div>
          </div>
        ) : null}
        {/* Folder Editor Modal */}
        {folderModalState.open ? (
          <FolderEditorModal
            folder={folderModalState.editing}
            allFolders={folders}
            catalogItems={catalogItems}
            onSave={(input: {
              id?: string;
              name: string;
              color: LearnFolderColor;
              courseSlugs: string[];
            }) => {
              const next = upsertLearnFolder(folders, input);
              setFolderModalState({ open: false, editing: null });
              void persistFolders(
                next,
                input.id
                  ? `Folder "${input.name}" diperbarui.`
                  : `Folder "${input.name}" dibuat.`
              );
            }}
            onDelete={(folderId) => {
              const target = folders.find((f) => f.id === folderId);
              const next = deleteLearnFolder(folders, folderId);
              if (activeFolderId === folderId) setActiveFolderId("all");
              setFolderModalState({ open: false, editing: null });
              void persistFolders(
                next,
                target ? `Folder "${target.name}" dihapus.` : "Folder dihapus."
              );
            }}
            onClose={() => setFolderModalState({ open: false, editing: null })}
          />
        ) : null}

        {/* Quick Assign Folder Modal */}
        {assignCourseSlug && catalogBySlug.get(assignCourseSlug) ? (
          <QuickAssignFolderModal
            course={catalogBySlug.get(assignCourseSlug)!}
            folders={folders}
            onToggleFolder={(folderId, slug) => {
              const next = toggleCourseInFolder(folders, folderId, slug);
              void persistFolders(next);
            }}
            onQuickCreateFolder={(name, slug) => {
              const next = upsertLearnFolder(
                folders,
                {
                  name,
                  color: "amber",
                  courseSlugs: [slug],
                },
                { allowMove: true }
              );
              void persistFolders(next, `Folder "${name}" dibuat & kelas dipindahkan.`);
            }}
            onClose={() => setAssignCourseSlug(null)}
          />
        ) : null}

        {/* Locked Prerequisite Modal (Catalog Click) */}
        {lockedGateCourse && prereqBySlug[lockedGateCourse.slug] ? (
          <PrerequisiteGateView
            variant="modal"
            courseTitle={lockedGateCourse.title}
            evaluation={prereqBySlug[lockedGateCourse.slug]}
            onJumpToCourse={handleJumpToCourse}
            onClose={() => setLockedGateCourse(null)}
          />
        ) : null}
      </CielShell>
    );
  }

  // LEVEL 2: HARD PREREQUISITE LOCK (Direct Deep Link Protection)
  if (activePrereq?.locked) {
    return (
      <CielShell>
        <PrerequisiteGateView
          variant="page"
          courseTitle={activeCatalogEntry?.title || course?.title || activeSlug}
          evaluation={activePrereq}
          onJumpToCourse={handleJumpToCourse}
          onClose={() => {
            setActiveSlug("");
            setCourse(null);
            setCourseError("");
          }}
        />
      </CielShell>
    );
  }

  // LEVEL 2: LOADING / ERROR FALLBACK BEFORE COURSE LOADS
  if (!course) {
    return (
      <CielShell>
        <div className="mb-3 px-3 py-2 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSlug("");
              setCourseError("");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] hover:text-[var(--amber)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Katalog</span>
          </button>
        </div>

        {courseError ? (
          <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--coral-border)] p-4 flex flex-col items-center text-center gap-2.5">
            <AlertCircle className="w-6 h-6 text-[var(--coral)]" />
            <div className="text-sm font-bold text-[var(--text-primary)]">
              Gagal memuat kelas
            </div>
            <p className="text-xs text-[var(--text-muted)] max-w-md">{courseError}</p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => loadCourse(activeSlug)}
                className="px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={() => setActiveSlug("")}
                className="px-4 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
              >
                Katalog
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-3 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 space-y-2.5">
              <div className="h-4 w-28 rounded bg-[var(--inset)]" />
              <div className="h-8 w-full rounded-xl bg-[var(--inset)]" />
              <div className="h-24 w-full rounded-xl bg-[var(--inset)]" />
            </div>
            <div className="lg:col-span-9 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--amber)]" />
                <span>Memuat materi kelas...</span>
              </div>
              <div className="h-28 w-full rounded-2xl bg-[var(--inset)]" />
              <div className="h-36 w-full rounded-2xl bg-[var(--inset)]" />
            </div>
          </div>
        )}
      </CielShell>
    );
  }

  // LEVEL 2: CLASSROOM (Sticky Edge Pullable Drawer)
  const syllabusSpan = syllabusOpen ? "lg:col-span-3" : "lg:hidden";
  const centerSpan = syllabusOpen ? "lg:col-span-9" : "lg:col-span-12";
  const normalizedSyllabusQuery = syllabusQuery.trim().toLowerCase();
  const classroomInsetStyle: React.CSSProperties | undefined =
    notesSize === "full" || drawerMetrics.sizePx <= 0
      ? undefined
      : drawerMetrics.side === "right"
      ? { paddingRight: `${drawerMetrics.sizePx + 18}px` }
      : { paddingBottom: `${drawerMetrics.sizePx + 22}px` };

  return (
    <CielShell>
      <div style={classroomInsetStyle} className="transition-[padding] duration-150 motion-reduce:transition-none">
        {/* Classroom Top Bar (Sticky Single-Row Header) */}
        <header className="sticky top-2.5 z-30 mb-3.5 md:mb-4 px-3 sm:px-3.5 py-2 rounded-2xl bg-[var(--surface)]/92 backdrop-blur-md border border-[var(--border-subtle)] shadow-[var(--shadow-card)] flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!syllabusOpen ? (
              <button
                type="button"
                onClick={() => toggleSyllabusOpen(true)}
                title="Buka daftar bab"
                aria-label="Buka daftar bab"
                aria-expanded={false}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors active:scale-[0.97] shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <PanelLeftOpen className="w-3.5 h-3.5 text-[var(--amber)]" />
                <span>Daftar Bab</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setActiveSlug("");
                setCourse(null);
                setCourseError("");
              }}
              title={`${course.title}${activeItem ? ` · Bab ${activeItem.id}` : ""}`}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-xs md:text-sm font-bold text-[var(--text-primary)] hover:text-[var(--amber)] cursor-pointer transition-colors min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{course.title}</span>
              {activeItem ? (
                <span className="text-[11px] font-mono text-[var(--amber)] shrink-0">
                  <span className="hidden sm:inline">· Bab {activeItem.id}</span>
                  <span className="sm:hidden">· {activeItem.id}</span>
                </span>
              ) : null}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile quick progress pill */}
            <span className="md:hidden px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-mono tabular-nums text-[var(--sage)] font-semibold">
              {completedCount}/{flatItems.length}
            </span>

            {(() => {
              const isThisCourseTimer =
                pomodoro.state.status !== "idle" &&
                pomodoro.state.link.linkedType === "course" &&
                pomodoro.state.link.linkedId === course.slug;
              return (
                <button
                  type="button"
                  data-pomodoro-trigger="true"
                  onClick={() => {
                    if (isThisCourseTimer) {
                      pomodoro.toggleOpen();
                    } else {
                      pomodoro.startFocusFor({
                        linkedType: "course",
                        linkedId: course.slug,
                        label: activeItem
                          ? `${course.title} · Bab ${activeItem.id}`
                          : course.title,
                      });
                    }
                  }}
                  title={
                    isThisCourseTimer
                      ? `Timer fokus aktif (${pomodoro.formattedTime})`
                      : "Mulai sesi fokus Pomodoro untuk materi ini"
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    isThisCourseTimer
                      ? pomodoro.state.mode === "focus"
                        ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-mono tabular-nums"
                        : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-mono tabular-nums"
                      : "bg-[var(--inset)] border-[var(--border-default)] hover:border-[var(--amber-border)] text-[var(--text-primary)]"
                  }`}
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {isThisCourseTimer ? pomodoro.formattedTime : "Fokus"}
                  </span>
                </button>
              );
            })()}

          <button
            type="button"
            onClick={handleExportMd}
            title="Export Catatan (.md)"
            aria-label="Export Catatan Markdown"
            className="hidden md:inline-flex items-center justify-center p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCycleFontSize}
            title={`Ukuran font materi: ${lessonFontSize.toUpperCase()}`}
            aria-label={`Ubah ukuran font materi, saat ini ${lessonFontSize}`}
            className="px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            Aa
          </button>
        </div>
      </header>

      {/* Mobile progress bar (35_Mobile_Learn_Article.png) */}
      <div className="md:hidden w-full h-1 rounded-full bg-[var(--track-bg)] mb-2.5 overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--amber)] transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Left Collapsible Syllabus Sidebar (Sticky like Notes Drawer) */}
        <aside className={`${syllabusSpan} space-y-2.5 sticky top-[4.15rem] lg:top-[4.75rem] z-20 lg:self-start`}>
          <button
            type="button"
            onClick={() => setMobileSyllabusOpen((v) => !v)}
            className="lg:hidden w-full rounded-2xl bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between text-xs font-semibold cursor-pointer shadow-sm"
          >
            <span className="inline-flex items-center gap-1.5">
              <ListTree className="w-3.5 h-3.5 text-[var(--amber)]" />
              <span>Daftar Modul ({completedCount}/{flatItems.length})</span>
            </span>
            {mobileSyllabusOpen ? (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </button>

          <div
            className={`${
              mobileSyllabusOpen ? "block" : "hidden"
            } lg:block rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5 shadow-[var(--shadow-card)]`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Daftar Modul
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Buka atau tutup semua bab"
                  aria-label="Buka atau tutup semua bab"
                  onClick={() => {
                    const anyExpanded = course.tracks.some((t) => !collapsedTracks[t.id]);
                    const next: Record<string, boolean> = {};
                    course.tracks.forEach((t) => {
                      next[t.id] = anyExpanded;
                    });
                    setCollapsedTracks(next);
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--amber-border)] cursor-pointer transition-colors active:scale-[0.97]"
                >
                  <ListTree className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Tutup daftar bab"
                  aria-label="Tutup daftar bab"
                  aria-expanded={syllabusOpen}
                  onClick={() => toggleSyllabusOpen(false)}
                  className="hidden lg:inline-flex p-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--amber-border)] cursor-pointer transition-colors active:scale-[0.97]"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Syllabus Search (Ctrl+/) */}
            <div className="relative">
              <input
                ref={syllabusSearchRef}
                type="search"
                value={syllabusQuery}
                onChange={(e) => setSyllabusQuery(e.target.value)}
                placeholder="Cari materi"
                aria-label="Cari materi di silabus"
                className="w-full rounded-full bg-[var(--inset)] border border-[var(--border-default)] pl-3 pr-14 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--text-muted)]">
                Ctrl+/
              </kbd>
            </div>

            {/* Progress bar + idx/total */}
            <div className="space-y-1">
              <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--amber)] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-[var(--text-muted)]">
                  {completedCount} / {flatItems.length} Materi
                </span>
                <span className="text-[var(--amber)] font-semibold">{progressPct}%</span>
              </div>
            </div>

            {/* Collapsible Tracks */}
            <div className="space-y-3 max-h-[54vh] lg:max-h-[calc(100vh-14.5rem)] overflow-y-auto pr-0.5">
              {course.tracks.map((track) => {
                const visibleItems = normalizedSyllabusQuery
                  ? track.items.filter(
                      (it) =>
                        it.title.toLowerCase().includes(normalizedSyllabusQuery) ||
                        it.id.toLowerCase().includes(normalizedSyllabusQuery) ||
                        it.type.toLowerCase().includes(normalizedSyllabusQuery)
                    )
                  : track.items;

                if (normalizedSyllabusQuery && visibleItems.length === 0) {
                  return null;
                }

                const collapsed = normalizedSyllabusQuery
                  ? false
                  : Boolean(collapsedTracks[track.id]);
                const trackDone = track.items.filter((it) =>
                  completedSet.has(it.id)
                ).length;

                return (
                  <div key={track.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedTracks((prev) => ({
                          ...prev,
                          [track.id]: !prev[track.id],
                        }))
                      }
                      className="w-full flex items-start justify-between gap-1.5 text-left px-1.5 py-1 rounded-lg hover:bg-[var(--inset)] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        {collapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-[var(--text-primary)] truncate">
                            {track.title}
                          </span>
                          <span className="block text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                            {trackDone}/{track.items.length} Materi
                          </span>
                        </span>
                      </span>
                    </button>

                    {!collapsed ? (
                      <div className="space-y-1.5 pl-1">
                        {visibleItems.map((item) => {
                          const selected = activeItem?.id === item.id;
                          const isCompleted = completedSet.has(item.id);
                          const isLockedItem = Boolean(itemGates[item.id]?.locked);
                          const isPretestItem = item.quizRole === "pretest";

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                if (isLockedItem && itemGates[item.id]?.blockedByItemId) {
                                  const blockerId = itemGates[item.id].blockedByItemId!;
                                  const blocker = flatItems.find((fi) => fi.id === blockerId);
                                  showCielToast({
                                    message: `Luluskan "${blocker?.title || `Pre-Test ${blockerId}`}" terlebih dulu.`,
                                    tone: "amber",
                                  });
                                  if (blocker) {
                                    loadCourse(course.slug, blocker.file, blocker.id);
                                  }
                                  return;
                                }
                                loadCourse(course.slug, item.file, item.id);
                                setMobileSyllabusOpen(false);
                              }}
                              className={`w-full text-left rounded-xl px-3 py-2.5 text-xs cursor-pointer flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                                selected
                                  ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                                  : isLockedItem
                                    ? "opacity-55 hover:bg-[var(--inset)]/60 text-[var(--text-muted)]"
                                    : "hover:bg-[var(--inset)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {isCompleted ? (
                                <span
                                  aria-label="Selesai"
                                  className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--sage)] text-[#15131A] shrink-0"
                                >
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              ) : isLockedItem ? (
                                <Lock
                                  aria-label="Terkunci"
                                  className="w-3.5 h-3.5 shrink-0 text-[var(--amber)]"
                                />
                              ) : (
                                <Circle
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    selected ? "opacity-80" : "text-[var(--text-muted)]"
                                  }`}
                                />
                              )}

                              <span className="min-w-0 flex-1">
                                <span className="block truncate">{item.title}</span>
                                <span
                                  className={`flex items-center gap-1.5 text-[10px] font-mono ${
                                    selected
                                      ? "opacity-85"
                                      : "text-[var(--text-muted)]"
                                  }`}
                                >
                                  <span>
                                    {item.id} · {item.type}
                                  </span>
                                  {isPretestItem ? (
                                    <span
                                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase ${
                                        selected
                                          ? "bg-black/15 text-[var(--amber-ink)]"
                                          : "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]"
                                      }`}
                                    >
                                      {item.gatesFollowing ? "Pre-Test Wajib" : "Pre-Test"}
                                    </span>
                                  ) : null}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {normalizedSyllabusQuery &&
              course.tracks.every(
                (t) =>
                  !t.items.some(
                    (it) =>
                      it.title.toLowerCase().includes(normalizedSyllabusQuery) ||
                      it.id.toLowerCase().includes(normalizedSyllabusQuery)
                  )
              ) ? (
                <div className="text-center py-4 text-[11px] text-[var(--text-muted)]">
                  Materi tidak ditemukan.
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        {/* Center Article + Optional Bottom Notes Drawer */}
        <div className={`${centerSpan} space-y-4`}>
          {activePrereq?.mode === "soft" &&
          !activePrereq.satisfied &&
          !softPrereqDismissed[course.slug] ? (
            <div className="rounded-2xl bg-[var(--amber-tint)]/60 border border-[var(--amber-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="text-xs font-bold text-[var(--amber)]">
                  Rekomendasi Urutan Belajar
                </div>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  {activePrereq.summary ||
                    `Disarankan menyelesaikan "${activePrereq.prereqCourseTitle}" terlebih dulu sebelum melanjutkan.`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activePrereq.prereqCourseSlug ? (
                  <button
                    type="button"
                    onClick={() => handleJumpToCourse(activePrereq.prereqCourseSlug!)}
                    className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] text-[11px] font-semibold text-[var(--amber)] hover:bg-[var(--amber-tint)] cursor-pointer"
                  >
                    Buka Prasyarat
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    setSoftPrereqDismissed((prev) => ({
                      ...prev,
                      [course.slug]: true,
                    }))
                  }
                  aria-label="Tutup saran urutan"
                  className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          <article className="min-h-[380px] rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-5 sm:p-6 md:p-8 space-y-6 shadow-[var(--shadow-card)]">
            {loadingCourse ? (
              <div className="space-y-3 py-4">
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--amber)]" />
                  <span>Menyiapkan seluruh materi, video, &amp; kuis kursus...</span>
                </div>
                <div className="h-6 w-2/3 rounded bg-[var(--inset)] animate-pulse" />
                <div className="h-44 w-full rounded-2xl bg-[var(--inset)] animate-pulse" />
                <div className="h-24 w-full rounded-2xl bg-[var(--inset)] animate-pulse" />
              </div>
            ) : courseError ? (
              <div className="rounded-2xl bg-[var(--coral-tint)] border border-[var(--coral-border)] p-3.5 flex items-center justify-between gap-3">
                <div className="text-xs text-[var(--coral)]">{courseError}</div>
                <button
                  type="button"
                  onClick={() =>
                    loadCourse(course.slug, activeItem?.file, activeItem?.id)
                  }
                  className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            ) : parsedQuiz ? (() => {
              const isPretest =
                activeItem?.quizRole === "pretest" || parsedQuiz.quizRole === "pretest";
              const isGatingPretest = Boolean(isPretest && activeItem?.gatesFollowing);
              const reviewSlug = activeItem?.reviewCourseSlug;
              const reviewTitle = reviewSlug
                ? catalogBySlug.get(reviewSlug)?.title || reviewSlug
                : null;
              const canJumpNext = Boolean(
                nextItem && !itemGates[nextItem.id]?.locked
              );

              return (
              /* QUIZ VIEW (22_Learn_Quiz_Aturan_Riwayat.png) */
              <div className="space-y-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="text-base md:text-lg font-bold text-[var(--text-primary)]">
                      {isGatingPretest
                        ? "Pre-Test Wajib: Recall Materi Sebelumnya"
                        : isPretest
                          ? "Pre-Test Diagnostik Awal"
                          : "Aturan & Simulasi Kuis"}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--text-muted)]">
                      {parsedQuiz.title}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Syarat nilai kelulusan: {parsedQuiz.passingScore}% · Durasi:{" "}
                    {Math.max(1, Math.round((parsedQuiz.durationSeconds || 300) / 60))} menit · Cooldown ulang:{" "}
                    {Math.max(1, Math.round((parsedQuiz.cooldownSeconds || 60) / 60))} menit.
                  </p>
                </div>

                {/* Rekomendasi / Tujuan callout */}
                <div className="border-l-2 border-[var(--amber)] pl-3.5 pr-3 py-2 bg-[var(--amber-tint)]/35 rounded-r-xl space-y-0.5">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {isGatingPretest
                      ? "Tujuan Recall Gate:"
                      : isPretest
                        ? "Tujuan Diagnostik Awal:"
                        : "Rekomendasi Perangkat:"}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {isGatingPretest
                      ? `Materi 1.1 ke atas akan terbuka otomatis setelah kamu lulus Pre-Test ini minimal ${parsedQuiz.passingScore}% agar konsep fondasi tetap nempel.`
                      : isPretest
                        ? "Pre-Test ini bersifat non-blocking untuk memetakan pemahaman awalmu sebelum membaca modul. Kamu bebas mengerjakan sekarang atau melewati ke materi pertama."
                        : "Semua soal interaktif dan cuplikan kode sudah dioptimalkan untuk layar desktop maupun Mobile PWA."}
                  </p>
                </div>

                {/* Quiz Readiness Trigger Card OR Active Question Card */}
                {!quizStarted && !quizResult ? (
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] p-5 md:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10px] font-mono uppercase font-semibold">
                          {isGatingPretest
                            ? "Wajib Sebelum Materi 1.1"
                            : isPretest
                              ? "Diagnostik · Opsional"
                              : "Siap Ujian"}
                        </span>
                        <h2 className="text-sm md:text-base font-bold text-[var(--text-primary)]">
                          {parsedQuiz.title}
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-secondary)]">
                        <Clock className="w-3.5 h-3.5 text-[var(--amber)]" />
                        <span>
                          {parsedQuiz.questions.length} Soal ·{" "}
                          {Math.max(1, Math.round((parsedQuiz.durationSeconds || 300) / 60))} Menit
                        </span>
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Timer baru berjalan setelah kamu menekan{" "}
                      <strong className="text-[var(--text-primary)]">
                        {isPretest ? "Mulai Pre-Test" : "Mulai Kuis Sekarang"}
                      </strong>
                      . Target skor kelulusan minimum adalah{" "}
                      <strong className="text-[var(--sage)]">{parsedQuiz.passingScore}%</strong>.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers(Array(parsedQuiz!.questions.length).fill(-1));
                          setActiveQuizIdx(0);
                          setQuizRemainingSec(parsedQuiz!.durationSeconds || 300);
                          setQuizError("");
                          setQuizStarted(true);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 shadow-sm focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isPretest ? "Mulai Pre-Test Sekarang" : "Mulai Kuis Sekarang"}</span>
                      </button>

                      {isPretest && !isGatingPretest && nextItem ? (
                        <button
                          type="button"
                          onClick={() => loadCourse(course.slug, nextItem.file, nextItem.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                        >
                          <span>Lewati ke Materi {nextItem.id}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : null}

                      {isPretest && reviewSlug ? (
                        <button
                          type="button"
                          onClick={() => handleJumpToCourse(reviewSlug)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--amber)]" />
                          <span className="truncate max-w-[200px]">
                            Review {reviewTitle}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : parsedQuiz.questions[activeQuizIdx] ? (
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                        SOAL {activeQuizIdx + 1} DARI {parsedQuiz.questions.length}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-mono tabular-nums font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>Sisa {formatTimer(quizRemainingSec)}</span>
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                      {parsedQuiz.questions[activeQuizIdx].prompt}
                    </p>

                    <div className="space-y-2">
                      {parsedQuiz.questions[activeQuizIdx].options.map((opt, oIdx) => {
                        const isSelected = answers[activeQuizIdx] === oIdx;
                        const isCorrect =
                          quizResult &&
                          parsedQuiz!.questions[activeQuizIdx].correctIndex === oIdx;
                        const isWrongSelected =
                          quizResult && isSelected && !isCorrect;

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(quizResult)}
                            onClick={() => {
                              setAnswers((prev) => {
                                const next = [...prev];
                                next[activeQuizIdx] = oIdx;
                                return next;
                              });
                            }}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs cursor-pointer transition-colors disabled:cursor-default focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                              isCorrect
                                ? "bg-[var(--sage-tint)] border-[var(--sage)] text-[var(--sage)] font-semibold"
                                : isWrongSelected
                                ? "bg-[var(--coral-tint)] border-[var(--coral)] text-[var(--coral)] font-semibold"
                                : isSelected
                                ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--text-primary)] font-semibold"
                                : "bg-[var(--surface)] border-[var(--border-subtle)] hover:border-[var(--border-default)] text-[var(--text-secondary)]"
                            }`}
                          >
                            <span className="font-mono font-bold mr-2">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {quizResult ? (
                      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                        <span className="font-bold text-[var(--text-primary)]">
                          Pembahasan:{" "}
                        </span>
                        {parsedQuiz.questions[activeQuizIdx].explanation}
                      </div>
                    ) : null}

                    {quizError ? (
                      <div className="text-xs text-[var(--coral)]">{quizError}</div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1">
                        {parsedQuiz.questions.map((qItem, idx) => {
                          const answered = answers[idx] !== undefined && answers[idx] >= 0;
                          const isCurrent = idx === activeQuizIdx;
                          return (
                            <button
                              key={qItem.id}
                              type="button"
                              onClick={() => setActiveQuizIdx(idx)}
                              aria-label={`Soal ${idx + 1}`}
                              className={`w-7 h-7 rounded-lg text-[11px] font-mono tabular-nums cursor-pointer border transition-colors ${
                                isCurrent
                                  ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                                  : answered
                                  ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                                  : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                              }`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {quizResult ? (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${
                              quizResult.passed
                                ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                                : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                            }`}
                          >
                            Skor: {quizResult.scorePct}% ({quizResult.passed ? "Lulus" : "Ulang"})
                          </span>
                        ) : null}

                        {activeQuizIdx > 0 ? (
                          <button
                            type="button"
                            onClick={() => setActiveQuizIdx((i) => Math.max(0, i - 1))}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Sebelumnya</span>
                          </button>
                        ) : null}

                        {activeQuizIdx < parsedQuiz.questions.length - 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveQuizIdx((i) =>
                                Math.min(parsedQuiz!.questions.length - 1, i + 1)
                              )
                            }
                            className={`inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                              quizResult
                                ? "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber-border)]"
                                : "bg-[var(--amber)] text-[var(--amber-ink)] hover:opacity-95"
                            }`}
                          >
                            <span>Soal Berikutnya</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : null}

                        {quizResult && !quizResult.passed && reviewSlug ? (
                          <button
                            type="button"
                            onClick={() => handleJumpToCourse(reviewSlug)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[var(--amber)]" />
                            <span>Review Prasyarat</span>
                          </button>
                        ) : null}

                        {quizResult?.passed && canJumpNext && nextItem ? (
                          <button
                            type="button"
                            onClick={() => loadCourse(course.slug, nextItem.file, nextItem.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--sage)] text-[#15131A] text-xs font-bold cursor-pointer hover:opacity-95"
                          >
                            <span>Lanjut ke Materi Berikutnya</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : null}

                        {quizResult || activeQuizIdx === parsedQuiz.questions.length - 1 ? (
                          <button
                            type="button"
                            onClick={handleSubmitQuiz}
                            disabled={submittingQuiz}
                            className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                          >
                            {submittingQuiz
                              ? "Mengirim..."
                              : quizResult
                              ? "Ambil Ulang Kuis"
                              : "Kirim Jawaban"}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Tabular Riwayat (Filterable per kuis vs seluruh kuis di kelas) */}
                {(() => {
                  const quizTitleMap = new Map<string, string>(
                    flatItems
                      .filter((it) => it.type === "quiz")
                      .map((it) => [it.id, it.title])
                  );
                  const currentQuizAttempts = attempts.filter(
                    (at) => at.quizId === parsedQuiz!.id
                  );
                  const visibleAttempts =
                    attemptScope === "current" ? currentQuizAttempts : attempts;

                  return (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[var(--text-primary)]">
                          Riwayat
                        </h2>
                        <div className="inline-flex items-center gap-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setAttemptScope("current")}
                            className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors ${
                              attemptScope === "current"
                                ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            Kuis Ini ({currentQuizAttempts.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttemptScope("all")}
                            className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors ${
                              attemptScope === "all"
                                ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            Semua Kuis ({attempts.length})
                          </button>
                        </div>
                      </div>

                      {visibleAttempts.length === 0 ? (
                        <EmptyState
                          compact
                          title={
                            attemptScope === "current"
                              ? "Belum ada riwayat untuk kuis ini"
                              : "Belum ada riwayat kuis"
                          }
                          description="Selesaikan seluruh soal lalu tekan Kirim Jawaban di soal terakhir untuk mencatat skor."
                        />
                      ) : (
                        <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-x-auto">
                          <table className="w-full text-left text-xs tabular-nums">
                            <thead>
                              <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                                <th className="py-2.5 px-3.5 font-medium">Ujian / Bab</th>
                                <th className="py-2.5 px-3 font-medium">Tanggal</th>
                                <th className="py-2.5 px-3 font-medium">Persentase</th>
                                <th className="py-2.5 px-3 font-medium">Status</th>
                                <th className="py-2.5 px-3.5 font-medium text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-subtle)]">
                              {visibleAttempts.slice(0, 10).map((at) => {
                                const examName =
                                  quizTitleMap.get(at.quizId) || `Kuis ${at.quizId}`;
                                return (
                                  <tr key={at.id} className="hover:bg-[var(--surface)]/50">
                                    <td className="py-2.5 px-3.5 max-w-[200px]">
                                      <span
                                        title={`${at.quizId} · ${examName}`}
                                        className="block truncate font-medium text-[var(--text-primary)]"
                                      >
                                        <span className="font-mono text-[var(--amber)] mr-1">
                                          {at.quizId}
                                        </span>
                                        {examName}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-[var(--text-secondary)] whitespace-nowrap">
                                      {formatAttemptDate(at.createdAt)}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-[var(--text-primary)]">
                                      {at.scorePct}%
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                          at.passed
                                            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                                            : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                                        }`}
                                      >
                                        {at.passed ? "Lulus" : "Ulang"}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3.5 text-right">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedAttempt(at)}
                                        className="px-3 py-1 rounded-lg bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                                      >
                                        Lihat Detail
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              );
            })() : parsedLab ? (
              /* LAB VIEW (Hybrid Deterministic + Ciel AI Evaluator) */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-base md:text-lg font-bold text-[var(--text-primary)]">
                    {parsedLab.title}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setLabCode(parsedLab?.starterSql || "");
                      setLabCheckResult(null);
                      setLabAiReview(null);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer hover:border-[var(--amber-border)]"
                  >
                    Reset Starter
                  </button>
                </div>
                <p className="text-xs md:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {parsedLab.prompt}
                </p>
                {parsedLab.mode === "chess-drill" || parsedLab.mode === "chess-sparring" ? (
                  <ChessPlayground
                    key={`${parsedLab.id}-${parsedLab.mode}`}
                    initialMode={parsedLab.mode === "chess-drill" ? "drill" : "sparring"}
                    initialSide={parsedLab.chessConfig?.side || "white"}
                    initialRepertoire={parsedLab.chessConfig?.repertoire}
                    initialScenarioId={parsedLab.chessConfig?.scenarioId}
                    initialBotElo={parsedLab.chessConfig?.botElo || 1000}
                    onSessionSummaryChange={(summary) => setLabCode(summary)}
                    onSubmitToCoach={(summary) => {
                      setLabCode(summary);
                      void handleEvaluateLabWithAi(summary);
                    }}
                  />
                ) : null}
                <textarea
                  rows={8}
                  value={labCode}
                  onChange={(e) => setLabCode(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--code-bg)] text-[#EBD282] border border-[var(--border-default)] p-3.5 font-mono text-xs leading-relaxed focus:outline-none focus:border-[var(--amber)]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRunLabQuickCheck}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--sage)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--sage)]" />
                    <span>Cek Struktur Cepat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleEvaluateLabWithAi()}
                    disabled={evaluatingLab}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 disabled:opacity-60 transition-opacity"
                  >
                    {evaluatingLab ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{evaluatingLab ? "Menilai..." : "Nilai dengan Ciel AI"}</span>
                  </button>

                  {parsedLab.expectedHints?.length ? (
                    <button
                      type="button"
                      onClick={() => setLabHintsOpen((v) => !v)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {labHintsOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {labHintsOpen ? "Sembunyikan Petunjuk" : `Lihat Petunjuk (${parsedLab.expectedHints.length})`}
                      </span>
                    </button>
                  ) : null}
                </div>

                {labCheckResult ? (
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        Hasil Cek Struktur Deterministik
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                          labCheckResult.passed
                            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                            : "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                        }`}
                      >
                        {labCheckResult.passCount}/{labCheckResult.total} Lulus
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {labCheckResult.items.map((it) => (
                        <li key={it.label} className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 ${
                              it.ok
                                ? "bg-[var(--sage-tint)] text-[var(--sage)]"
                                : "bg-[var(--coral-tint)] text-[var(--coral)]"
                            }`}
                          >
                            {it.ok ? (
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            ) : (
                              <X className="w-2.5 h-2.5 stroke-[3]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className={it.ok ? "text-[var(--text-primary)]" : "text-[var(--coral)] font-medium"}>
                              {it.label}
                            </span>
                            {it.detail ? (
                              <p className="text-[11px] text-[var(--text-muted)]">{it.detail}</p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {labAiReview ? (
                  <div
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      labAiReview.evaluation.passed
                        ? "bg-[var(--sage-tint)]/35 border-[var(--sage-border)]"
                        : "bg-[var(--amber-tint)]/35 border-[var(--amber-border)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          Review Mentor Ciel ({labAiReview.provider === "deterministic" ? "Mode Deterministik" : labAiReview.provider})
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          labAiReview.evaluation.passed
                            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                            : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                        }`}
                      >
                        Skor {labAiReview.evaluation.score}% ({labAiReview.evaluation.passed ? "Lulus" : "Perlu Revisi"})
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      {labAiReview.evaluation.summary}
                    </p>
                    {labAiReview.evaluation.strengths.length > 0 ? (
                      <div className="text-xs space-y-1">
                        <div className="font-semibold text-[var(--sage)]">Sudah Bagus:</div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-secondary)]">
                          {labAiReview.evaluation.strengths.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {labAiReview.evaluation.improvements.length > 0 ? (
                      <div className="text-xs space-y-1">
                        <div className="font-semibold text-[var(--amber)]">Perlu Dilengkapi:</div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-secondary)]">
                          {labAiReview.evaluation.improvements.map((imp) => (
                            <li key={imp}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {labAiReview.evaluation.passed && activeItem && !completedSet.has(activeItem.id) ? (
                      <button
                        type="button"
                        onClick={handleToggleModuleComplete}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--sage)] text-[#15131A] text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Lab Selesai</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {labHintsOpen && parsedLab.expectedHints?.length ? (
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
                      Checklist Rubrik Jawaban Ideal
                    </div>
                    <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                      {parsedLab.expectedHints.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              /* ARTICLE VIEW (19, 20, 21, 35) */
              <div className="space-y-5 md:space-y-6">
                {activeItem?.title ? (
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)] text-balance">
                    {activeItem.title}
                  </h1>
                ) : null}

                {(() => {
                  const primaryUrl =
                    activeItem?.videoUrl ||
                    activeItem?.timestamps?.find((t) => t.videoUrl)?.videoUrl;
                  const sourcesList: LearnSourceRef[] = activeItem?.sources || [];
                  const hasVideo = Boolean(extractVideoEmbed(primaryUrl, 0));
                  const tsCount = activeItem?.timestamps?.length || 0;
                  if (!hasVideo && sourcesList.length === 0) return null;

                  return (
                    <section
                      aria-label="Sumber Valid dan Video Referensi"
                      className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex flex-wrap items-center gap-2"
                    >
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mr-1">
                        <BookOpen className="w-3 h-3 text-[var(--amber)]" />
                        <span>Sumber:</span>
                      </span>

                      {sourcesList.map((src) => (
                        <a
                          key={`${src.title}:${src.url}`}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--amber)] transition-colors"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0 text-[var(--amber)]" />
                          <span className="truncate max-w-[220px]">{src.title}</span>
                        </a>
                      ))}

                      {hasVideo ? (
                        <button
                          type="button"
                          onClick={() => setVideoModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] hover:bg-[var(--amber-tint)] text-[11px] font-semibold text-[var(--amber)] cursor-pointer transition-colors ml-auto"
                        >
                          <Youtube className="w-3.5 h-3.5 text-[var(--coral)]" />
                          <span>
                            {tsCount > 0 ? `Video & Timestamp (${tsCount})` : "Video Referensi"}
                          </span>
                        </button>
                      ) : null}
                    </section>
                  );
                })()}

                {activeItem?.diagram ? (
                  <DiagramCard diagram={activeItem.diagram} />
                ) : null}

                <MarkdownLesson
                  markdown={rawContent}
                  fontSize={lessonFontSize}
                  skipLeadingH1={Boolean(activeItem?.title)}
                />

                {course.voiceDrillNextPhase === true ? (
                  <VoiceShadowingCard
                    key={`${course.slug}:${activeItem?.id || "0"}`}
                  />
                ) : null}
              </div>
            )}

            {/* Lesson Bottom Prev / Tandai Selesai / Next Bar */}
            <div className="pt-5 mt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={!prevItem}
                onClick={() =>
                  prevItem && loadCourse(course.slug, prevItem.file, prevItem.id)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sebelumnya</span>
                <span className="sm:hidden">Prev</span>
              </button>

              <div className="flex items-center gap-1.5">
                {activeItem ? (
                  activeItem.type === "quiz" && activeItem.gatesFollowing ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold ${
                        completedSet.has(activeItem.id) ||
                        attempts.some(
                          (a) =>
                            a.quizId === activeItem.id &&
                            (a.passed || a.scorePct >= (activeItem.passingScore ?? 75))
                        )
                          ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                          : "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                      }`}
                    >
                      {completedSet.has(activeItem.id) ||
                      attempts.some(
                        (a) =>
                          a.quizId === activeItem.id &&
                          (a.passed || a.scorePct >= (activeItem.passingScore ?? 75))
                      ) ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Pre-Test Lulus</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Wajib Lulus {activeItem.passingScore ?? 75}%</span>
                        </>
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={togglingComplete || loadingCourse}
                      aria-pressed={completedSet.has(activeItem.id)}
                      onClick={handleToggleModuleComplete}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs cursor-pointer transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--sage)] ${
                        completedSet.has(activeItem.id)
                          ? "bg-[var(--sage)] border-[var(--sage)] text-[#15131A] font-bold"
                          : "bg-[var(--sage-tint)] border-[var(--sage)] text-[var(--sage)] hover:bg-[var(--sage)]/20 font-semibold"
                      }`}
                    >
                      {togglingComplete ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {completedSet.has(activeItem.id)
                          ? "Sudah Selesai"
                          : "Tandai Selesai"}
                      </span>
                    </button>
                  )
                ) : null}
              </div>

              <button
                type="button"
                disabled={!nextItem || Boolean(nextItem && itemGates[nextItem.id]?.locked)}
                onClick={() =>
                  nextItem &&
                  !itemGates[nextItem.id]?.locked &&
                  loadCourse(course.slug, nextItem.file, nextItem.id)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <span className="hidden sm:inline">Selanjutnya</span>
                <span className="sm:hidden">Next</span>
                {nextItem && itemGates[nextItem.id]?.locked ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </article>
        </div>
      </div>
      </div>

      {/* Video & Timestamp Reference Modal */}
      {videoModalOpen && activeItem ? (() => {
        const primaryUrl =
          activeItem.videoUrl ||
          activeItem.timestamps?.find((t) => t.videoUrl)?.videoUrl;
        const embed = extractVideoEmbed(primaryUrl, videoStartSec);
        if (!embed) return null;
        const autoplayQ = videoSeekNonce > 0 && embed.provider === "youtube" ? "&autoplay=1" : "";
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs"
            onClick={() => setVideoModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="video-modal-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-4 sm:p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
                    <Youtube className="w-3.5 h-3.5 text-[var(--coral)]" />
                    <span>Video &amp; Timestamp Materi</span>
                    {videoStartSec > 0 ? <span>· {formatTimer(videoStartSec)}</span> : null}
                  </div>
                  <h3 id="video-modal-title" className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                    {activeItem.title}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={embed.watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--amber)]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>YouTube</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setVideoModalOpen(false)}
                    aria-label="Tutup modal video"
                    className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[var(--border-default)] bg-black">
                {embed.provider === "youtube" ? (
                  <iframe
                    key={`${embed.videoId}:${videoStartSec}:${videoSeekNonce}`}
                    src={`${embed.embedUrl}${autoplayQ}`}
                    title={activeItem.title || "Video Materi"}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <video src={embed.embedUrl} controls className="w-full h-full" />
                )}
              </div>

              {activeItem.timestamps?.length ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Lompat ke Bagian Spesifik
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeItem.timestamps.map((ts) => {
                      const sec = parseClockToSeconds(ts.time);
                      return (
                        <button
                          key={`${ts.time}:${ts.label}`}
                          type="button"
                          onClick={() => {
                            setVideoStartSec(sec);
                            setVideoSeekNonce((n) => n + 1);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-left text-[11px] font-mono cursor-pointer transition-colors ${
                            videoStartSec === sec && videoSeekNonce > 0
                              ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                              : "bg-[var(--inset)] border-[var(--border-default)] hover:border-[var(--amber-border)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <Play className="w-2.5 h-2.5 text-[var(--amber)]" />
                          <span>
                            {ts.time} · {ts.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        );
      })() : null}

      {/* Persistent Pullable Sticky-Edge Saku Catatan Drawer (Zero Unmount, No Tutup Button) */}
      <NotionNotesDrawer
        key="learn-notes-drawer"
        dockMode="sticky-edge"
        onLayoutMetricsChange={setDrawerMetrics}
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
        onChangePanelMode={updateNotesMode}
        size={notesSize}
        onChangeSize={setNotesSize}
        onSave={() => handleSaveActiveNote()}
        onExportMd={handleExportMd}
        saving={savingNote}
        savedHint={savedHint}
      />

      {/* Riwayat Attempt Detail Modal */}
      {selectedAttempt ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setSelectedAttempt(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="attempt-detail-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="attempt-detail-title" className="text-base font-bold text-[var(--text-primary)]">
                Detail Percobaan Kuis
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                aria-label="Tutup detail riwayat"
                className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Ujian</span>
                <span className="font-semibold text-[var(--text-primary)] text-right truncate max-w-[240px]">
                  {selectedAttempt.quizId} ·{" "}
                  {flatItems.find((it) => it.id === selectedAttempt.quizId)?.title ||
                    `Kuis ${selectedAttempt.quizId}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Waktu</span>
                <span className="font-mono text-[var(--text-primary)]">
                  {formatAttemptDate(selectedAttempt.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Skor</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {selectedAttempt.scorePct}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Status</span>
                <span
                  className={
                    selectedAttempt.passed
                      ? "font-bold text-[var(--sage)]"
                      : "font-bold text-[var(--coral)]"
                  }
                >
                  {selectedAttempt.passed ? "Lulus" : "Ulangi"}
                </span>
              </div>
              {parsedQuiz ? (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Ambang Lulus</span>
                  <span className="font-mono text-[var(--amber)]">
                    {parsedQuiz.passingScore}%
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Floating Draggable Mini-Ciel Tutor Popover */}
      {miniOpen ? (
        <aside
          aria-label="Mini-Ciel Tutor"
          style={
            fabPos && typeof window !== "undefined"
              ? {
                  left: Math.max(
                    12,
                    Math.min(
                      window.innerWidth - 360,
                      fabPos.x > window.innerWidth / 2 ? fabPos.x - 300 : fabPos.x
                    )
                  ),
                  top:
                    fabPos.y > window.innerHeight / 2
                      ? Math.max(12, fabPos.y - 360)
                      : Math.min(window.innerHeight - 360, fabPos.y + 78),
                }
              : {
                  right:
                    drawerMetrics.side === "right" ? drawerMetrics.sizePx + 24 : 20,
                  bottom:
                    drawerMetrics.side === "bottom" ? drawerMetrics.sizePx + 96 : 96,
                }
          }
          className="fixed w-[calc(100vw-1.5rem)] sm:w-80 md:w-96 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-3.5 shadow-2xl z-50 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/ciel-avatar.png"
                alt="Mini-Ciel"
                className="w-8 h-8 rounded-full object-cover border border-[var(--amber)] shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                  Mini-Ciel Tutor{activeItem ? ` · Bab ${activeItem.id}` : ""}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  Mode Penjelas · Gemini Free
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMiniOpen(false)}
              aria-label="Tutup Mini-Ciel"
              className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2.5 pr-0.5 flex flex-col">
            {miniMessages.map((msg) => {
              const parsedQuiz = msg.role === "ciel" ? parseQuickQuizMessage(msg.text) : null;
              const pickedKey = miniSelectedByMsg[msg.id];
              return (
                <div
                  key={msg.id}
                  className={
                    msg.role === "user"
                      ? "self-end max-w-[88%] rounded-2xl bg-[var(--elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      : "self-start max-w-[96%] rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs text-[var(--text-secondary)] leading-relaxed space-y-2"
                  }
                >
                  {parsedQuiz ? (
                    <>
                      {parsedQuiz.question ? (
                        <ChatMarkdownText text={parsedQuiz.question} />
                      ) : null}
                      <div className="space-y-1.5 pt-0.5">
                        {parsedQuiz.options.map((opt) => {
                          const isPicked = pickedKey === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={miniLoading || Boolean(pickedKey)}
                              onClick={() => {
                                setMiniSelectedByMsg((prev) => ({
                                  ...prev,
                                  [msg.id]: opt.key,
                                }));
                                void askMiniCiel(
                                  `Jawaban saya adalah ${opt.key} (${opt.label}). Beri tahu apakah benar atau salah dan jelaskan singkat alasannya dengan format poin rapi.`,
                                  `Pilih ${opt.key}: ${opt.label}`
                                );
                              }}
                              className={`w-full text-left rounded-xl px-2.5 py-2 border text-[11.5px] leading-snug flex items-start gap-2 transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                                isPicked
                                  ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-semibold"
                                  : pickedKey
                                  ? "bg-[var(--surface)]/50 border-[var(--border-subtle)] text-[var(--text-muted)] opacity-65"
                                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber)] hover:bg-[var(--amber-tint)]/45"
                              }`}
                            >
                              <span
                                className={`inline-flex items-center justify-center w-5 h-5 rounded-md font-mono text-[10.5px] font-bold shrink-0 mt-0.5 ${
                                  isPicked
                                    ? "bg-black/15 text-[var(--amber-ink)]"
                                    : "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                                }`}
                              >
                                {opt.key}
                              </span>
                              <span className="min-w-0 flex-1">
                                <ChatMarkdownText text={opt.label} />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {parsedQuiz.outro ? (
                        <div className="text-[11px] text-[var(--text-muted)] pt-0.5">
                          <ChatMarkdownText text={parsedQuiz.outro} />
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <ChatMarkdownText text={msg.text} />
                  )}
                </div>
              );
            })}
            {miniLoading ? (
              <div className="self-start inline-flex items-center gap-1.5 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-3 h-3 animate-spin text-[var(--amber)]" />
                <span>Ciel sedang berpikir...</span>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={miniLoading}
              onClick={() =>
                askMiniCiel(
                  "Berikan 1 soal pilihan ganda singkat tentang materi bab ini. Tulis pertanyaannya terlebih dahulu, lalu tulis tepat 3 pilihan jawaban di baris terpisah persis dengan format:\nA. ...\nB. ...\nC. ...\nJangan beri tahu kunci jawabannya dulu sampai aku memilih.",
                  "Kasih 1 soal latihan bab ini"
                )
              }
              className="px-2.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
            >
              Kasih 1 Soal Latihan
            </button>
            <button
              type="button"
              disabled={!latestCielReply}
              onClick={() => {
                const existingBase = activeNote.contentMd
                  .replace(/^#{1,3}\s*$/gm, "")
                  .trim();
                updateActiveNote({
                  contentMd: `${existingBase ? `${existingBase}\n\n` : ""}### Penjelasan Mini-Ciel (${activeItem?.id || "Bab"})\n${latestCielReply.trim()}\n`,
                });
                window.dispatchEvent(new CustomEvent("ciel-notes-expand"));
              }}
              className="px-2.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              + Tempel ke Catatan
            </button>
          </div>

          <form
            onSubmit={handleAskMiniCiel}
            className="flex items-center gap-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] focus-within:border-[var(--amber)] p-1 pl-3"
          >
            <input
              type="text"
              value={miniQ}
              onChange={(e) => setMiniQ(e.target.value)}
              placeholder="Tanya Ciel soal bab ini..."
              className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={miniLoading || !miniQ.trim()}
              className="px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Tanya
            </button>
          </form>
        </aside>
      ) : null}

      {/* Draggable Floating Tanya Ciel Button */}
      <button
        ref={fabButtonRef}
        type="button"
        style={
          fabPos
            ? { left: fabPos.x, top: fabPos.y }
            : {
                right:
                  drawerMetrics.side === "right" ? drawerMetrics.sizePx + 24 : 20,
                bottom:
                  drawerMetrics.side === "bottom" ? drawerMetrics.sizePx + 20 : 24,
              }
        }
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          fabDragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            originX: rect.left,
            originY: rect.top,
          };
        }}
        onClick={() => {
          if (fabDragRef.current.moved) {
            fabDragRef.current.moved = false;
            return;
          }
          setMiniOpen((v) => !v);
        }}
        title="Klik untuk Tanya Ciel · Drag untuk memindahkan posisi"
        aria-label={miniOpen ? "Tutup Tanya Ciel" : "Buka Tanya Ciel"}
        aria-expanded={miniOpen}
        className="fixed z-45 flex flex-col items-center gap-1 group cursor-grab active:cursor-grabbing select-none touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)]"
      >
        <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] text-[10px] font-semibold text-[var(--amber)] shadow-sm">
          {miniOpen ? "Aktif" : "Tanya Ciel"}
        </span>
        <span className="w-12 h-12 rounded-full overflow-hidden border-2 border-[var(--amber)] bg-[var(--surface)] shadow-lg transition-transform group-hover:scale-105 motion-reduce:transition-none">
          <img
            src="/assets/ciel-avatar.png"
            alt="Tanya Ciel"
            draggable={false}
            className="w-full h-full object-cover"
          />
        </span>
      </button>
    </CielShell>
  );
}
