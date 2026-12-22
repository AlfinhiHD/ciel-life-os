"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Timer,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CielShell } from "./CielShell";
import { showCielToast } from "./CielToast";
import { EmptyState } from "./EmptyState";
import { MimikyuDatePicker } from "./MimikyuDatePicker";
import { MiniRing, PaceRing } from "./PaceRing";
import { usePomodoro } from "./PomodoroProvider";
import { formatRupiah } from "@/lib/finance";
import {
  applyAndPersistStageView,
  readStoredLiveMotion,
  readStoredStageView,
  type StageViewKey,
} from "@/lib/theme-client";
import { getWibParts, reorderWidgetItems, resolveTimeTheme } from "@/lib/time-theme";
import type {
  AgendaEventRecord,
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
  calories: "Calories Taken (TDEE + Strava)",
  learn: "Ciel Learn (Urut Due Date)",
  finance: "Ciel Finance & Utang",
  kanban: "Task & Kanban (Kantor/Project)",
  habits: "Health, Sholat & Kontrol Rokok",
  agenda: "Agenda & Deadline (Tag Bebas)",
};

const DEFAULT_WIDGETS: WidgetLayoutItem[] = [
  { id: "calories", visible: true },
  { id: "learn", visible: true },
  { id: "finance", visible: true },
  { id: "kanban", visible: true },
  { id: "habits", visible: true },
  { id: "agenda", visible: true },
];

const LAYOUT_PRESETS: Array<{
  id: string;
  label: string;
  items: WidgetLayoutItem[];
}> = [
  {
    id: "cutting",
    label: "Cutting Cut",
    items: [
      { id: "calories", visible: true },
      { id: "habits", visible: true },
      { id: "finance", visible: true },
      { id: "kanban", visible: true },
      { id: "learn", visible: true },
      { id: "agenda", visible: true },
    ],
  },
  {
    id: "learn",
    label: "Deep Learn",
    items: [
      { id: "learn", visible: true },
      { id: "kanban", visible: true },
      { id: "agenda", visible: true },
      { id: "calories", visible: true },
      { id: "habits", visible: true },
      { id: "finance", visible: false },
    ],
  },
  {
    id: "cash",
    label: "Cash Audit",
    items: [
      { id: "finance", visible: true },
      { id: "kanban", visible: true },
      { id: "agenda", visible: true },
      { id: "calories", visible: true },
      { id: "habits", visible: true },
      { id: "learn", visible: false },
    ],
  },
];

const WIB_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const WIB_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

type QuickTab = "kas" | "makan" | "habit" | "kanban";
type HabitActionKind =
  | "bab_clean"
  | "scroll_clean"
  | "smoking_plus"
  | "sleep_clean"
  | "morning_workout"
  | "face_wash_night"
  | "brush_teeth_night"
  | "sleep_no_hp";

function formatWibDateLabel(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) return "";
  const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WIB_DAYS[dayIdx]}, ${d} ${WIB_MONTHS[m - 1]} ${y}`;
}

function formatCompactK(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1000000) {
    const jt = abs / 1000000;
    return `${sign}${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${sign}${abs}`;
}

function formatCompactRp(amount: number): string {
  return `${amount < 0 ? "-" : ""}Rp ${formatCompactK(Math.abs(amount))}`;
}

function formatDueShort(dueDate: string, todayIso: string): string {
  if (!dueDate) return "-";
  if (!todayIso) return dueDate;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return dueDate;
  const diffDays = Math.round((dueMs - todayMs) / 86400000);
  if (diffDays < 0) return `${Math.abs(diffDays)}h lewat`;
  if (diffDays === 0) return "Hari ini";
  if (diffDays === 1) return "Besok";
  if (diffDays <= 14) return `${diffDays} hari`;
  return dueDate;
}

function formatAgendaCountdown(
  ag: AgendaEventRecord,
  nowMs: number | null
): { label: string; urgent: boolean } {
  if (!ag.dueAt || nowMs === null) {
    return { label: ag.tag, urgent: false };
  }
  const dueMs = Date.parse(ag.dueAt);
  if (Number.isNaN(dueMs)) {
    return { label: ag.tag, urgent: false };
  }
  const diffHours = Math.round((dueMs - nowMs) / 3600000);
  if (diffHours < 0) {
    const absH = Math.abs(diffHours);
    return {
      label: absH < 24 ? `${absH}j lewat` : `${Math.ceil(absH / 24)}h lewat`,
      urgent: true,
    };
  }
  if (diffHours < 24) {
    return { label: `${Math.max(1, diffHours)}j lagi`, urgent: true };
  }
  return { label: `${Math.ceil(diffHours / 24)} hari`, urgent: false };
}

function normalizeWidgets(saved?: WidgetLayoutItem[]): WidgetLayoutItem[] {
  if (!saved || saved.length === 0) return DEFAULT_WIDGETS;
  const validIds = new Set(DEFAULT_WIDGETS.map((w) => w.id));
  const seen = new Set<WidgetId>();
  const result: WidgetLayoutItem[] = [];
  for (const item of saved) {
    if (validIds.has(item.id) && !seen.has(item.id)) {
      seen.add(item.id);
      result.push({ id: item.id, visible: Boolean(item.visible) });
    }
  }
  for (const def of DEFAULT_WIDGETS) {
    if (!seen.has(def.id)) {
      result.push({ ...def });
    }
  }
  return result;
}

function buildQuickPreviewHint(
  tab: QuickTab,
  input: string,
  wallet: string,
  taskCat: TaskCategory,
  taskDue: string
): string {
  const trimmed = input.trim();
  if (tab === "kanban") {
    return `Masuk kolom Fokus · Kategori ${taskCat}${taskDue ? ` · Due ${taskDue}` : ""}`;
  }
  if (tab === "habit") {
    return "Check-in habit bersih & sinkron otomatis ke Telegram #briefing";
  }
  if (tab === "makan") {
    if (!trimmed) {
      return "Siap analisis porsi TKPI + Gemini Vision (TG file_id 0 MB DB)";
    }
    return `Deteksi Menu TKPI: "${trimmed.slice(0, 48)}${trimmed.length > 48 ? "..." : ""}"`;
  }
  // Kas / Cross-Log
  if (!trimmed) {
    return `Ketik nominal (mis. 25k) atau menu makan · Wallet: ${wallet}`;
  }
  const rpMatches = [...trimmed.matchAll(/(\d+(?:[.,]\d+)?)\s*(k|rb|ribu)?\b/gi)];
  let totalRp = 0;
  for (const m of rpMatches) {
    const rawNum = Number(m[1].replace(",", "."));
    const unit = (m[2] || "").toLowerCase();
    if (!Number.isNaN(rawNum)) {
      if (unit === "k" || unit === "rb" || unit === "ribu") {
        totalRp += Math.round(rawNum * 1000);
      } else if (rawNum >= 1000) {
        totalRp += Math.round(rawNum);
      }
    }
  }
  const hasFood = /\b(ayam|nasi|telur|kopi|teh|makan|sarapan|bakso|soto|tempe|tahu|sate|ikan)\b/i.test(
    trimmed
  );
  if (totalRp > 0) {
    return `Deteksi AI: -Rp ${totalRp.toLocaleString("id-ID")} Cashflow (${wallet})${
      hasFood ? " + Cross-Log Kalori TKPI" : ""
    }`;
  }
  return hasFood
    ? `Deteksi AI: Cross-Log Kalori TKPI (${wallet})`
    : `Siap parse ke Diablo Finance (${wallet})`;
}

export function HomeDashboardClient({ initialData }: HomeDashboardClientProps) {
  const pomodoro = usePomodoro();
  const [data, setData] = useState<DashboardSnapshot>(initialData);
  const [themePref, setThemePref] = useState<string>(initialData.user.timeTheme);
  const [wibDateLabel, setWibDateLabel] = useState("");
  const [wibClock, setWibClock] = useState("");
  const [wibTodayIso, setWibTodayIso] = useState("");
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [liveMotion, setLiveMotion] = useState(true);
  const [parallaxMode, setParallaxMode] = useState(false);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [chatInput, setChatInput] = useState("");
  const [chatReply, setChatReply] = useState(initialData.stageQuote);
  const [sendingChat, setSendingChat] = useState(false);

  const [widgets, setWidgets] = useState<WidgetLayoutItem[]>(() =>
    normalizeWidgets(initialData.widgetLayout)
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [dragLayoutMode, setDragLayoutMode] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<WidgetId | null>(null);
  const [dropTargetWidgetId, setDropTargetWidgetId] = useState<WidgetId | null>(null);
  const touchDragSrcRef = useRef<WidgetId | null>(null);
  const [activePreset, setActivePreset] = useState<string>("cutting");

  const [addingAgenda, setAddingAgenda] = useState(false);
  const [agendaTitle, setAgendaTitle] = useState("");
  const [agendaTag, setAgendaTag] = useState("Game");

  // Enhanced 4-tab Quick Log modal
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<QuickTab>("kas");
  const [quickInput, setQuickInput] = useState("");
  const [quickWallet, setQuickWallet] = useState("Auto / Default");
  const [quickTaskCat, setQuickTaskCat] = useState<TaskCategory>("Kantor");
  const [quickTaskDue, setQuickTaskDue] = useState("");
  const [quickHabitKind, setQuickHabitKind] = useState<HabitActionKind>("bab_clean");
  const [quickImageB64, setQuickImageB64] = useState("");
  const [quickImageMime, setQuickImageMime] = useState("image/jpeg");
  const [quickImageLabel, setQuickImageLabel] = useState("");
  const [statusToast, setStatusToast] = useState<{ msg: string; error?: boolean } | null>(
    null
  );

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const plateFileInputRef = useRef<HTMLInputElement | null>(null);
  const ocrFileInputRef = useRef<HTMLInputElement | null>(null);

  const phase = resolveTimeTheme(themePref);
  const phaseShort = phase.label.split("·")[1]?.trim() || phase.label;

  useEffect(() => {
    const saved = window.localStorage.getItem("ciel_time_theme");
    if (saved) setThemePref(saved);
    setLiveMotion(readStoredLiveMotion(true));
    setParallaxMode(readStoredStageView("scene") === "cutout");

    function onThemeChange(e: Event) {
      const next = (e as CustomEvent<string>).detail;
      if (next) {
        setThemePref((cur) => (next !== cur ? next : cur));
      }
    }
    function onStagePrefsChange(e: Event) {
      const detail = (e as CustomEvent<{ liveMotion?: boolean; stageView?: StageViewKey }>).detail;
      if (typeof detail?.liveMotion === "boolean") setLiveMotion(detail.liveMotion);
      if (detail?.stageView) setParallaxMode(detail.stageView === "cutout");
    }
    window.addEventListener("ciel-theme-change", onThemeChange);
    window.addEventListener("ciel-stage-prefs-change", onStagePrefsChange);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener("change", onMq);

    function syncWibClock() {
      const d = new Date();
      const parts = getWibParts(d);
      setWibClock(parts.hhmm);
      setWibTodayIso(parts.isoDate);
      setWibDateLabel(formatWibDateLabel(parts.isoDate));
      setNowMs(d.getTime());
    }
    syncWibClock();
    const timer = setInterval(syncWibClock, 30000);

    return () => {
      window.removeEventListener("ciel-theme-change", onThemeChange);
      window.removeEventListener("ciel-stage-prefs-change", onStagePrefsChange);
      mq.removeEventListener("change", onMq);
      clearInterval(timer);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setQuickModalOpen(false);
        setAddingAgenda(false);
        setCustomizeOpen(false);
        setDragLayoutMode(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function flash(msg: string, error = false) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setStatusToast({ msg, error });
    showCielToast({ message: msg, tone: error ? "coral" : "sage" });
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 3200);
  }

  async function persistWidgets(next: WidgetLayoutItem[]) {
    setWidgets(next);
    try {
      const res = await fetch("/api/widgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgets: next }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan layout");
    } catch {
      flash("Gagal menyimpan urutan widget.", true);
    }
  }

  async function moveWidget(idx: number, dir: -1 | 1, autoSave = false) {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [picked] = next.splice(idx, 1);
    next.splice(target, 0, picked);
    setActivePreset("");
    if (autoSave) {
      await persistWidgets(next);
      flash("Urutan widget disimpan.");
    } else {
      setWidgets(next);
    }
  }

  async function toggleWidgetVisible(id: WidgetId, autoSave = false) {
    setActivePreset("");
    const next = widgets.map((it) =>
      it.id === id ? { ...it, visible: !it.visible } : it
    );
    if (autoSave) {
      await persistWidgets(next);
    } else {
      setWidgets(next);
    }
  }

  async function handleDropWidget(
    fromId: WidgetId | null,
    toId: WidgetId,
    autoSave = false
  ) {
    setDraggedWidgetId(null);
    setDropTargetWidgetId(null);
    if (!fromId || fromId === toId) return;
    const next = reorderWidgetItems(widgets, fromId, toId);
    setActivePreset("");
    if (autoSave) {
      await persistWidgets(next);
      flash("Urutan widget diperbarui.");
    } else {
      setWidgets(next);
    }
  }

  function handleSelectPreset(presetId: string) {
    const preset = LAYOUT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setWidgets(preset.items.map((it) => ({ ...it })));
  }

  function handleAttachFile(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "plate" | "ocr"
  ) {
    const f = e.target.files?.[0];
    if (!f) return;
    setQuickImageMime(f.type || "image/jpeg");
    setQuickImageLabel(`${kind === "ocr" ? "OCR Label" : "Foto Piring"}: ${f.name}`);
    const reader = new FileReader();
    reader.onload = () => setQuickImageB64(String(reader.result || ""));
    reader.readAsDataURL(f);
    e.target.value = "";
  }

  async function handleQuickChat(e: React.FormEvent, textOverride?: string) {
    e.preventDefault();
    const text = (textOverride ?? chatInput).trim();
    if (quickModalOpen && quickTab === "kanban" && !text) {
      flash("Isi judul task terlebih dahulu.", true);
      return;
    }
    if (!text && !quickImageB64 && !(quickModalOpen && quickTab === "habit")) {
      if (quickModalOpen) {
        flash("Isi catatan atau lampirkan foto terlebih dahulu.", true);
      }
      return;
    }
    setSendingChat(true);
    try {
      const byokGeminiKey =
        window.localStorage.getItem("ciel_byok_gemini")?.trim() || undefined;
      if (quickModalOpen && (quickTab === "makan" || (quickTab === "kas" && quickImageB64))) {
        const res = await fetch("/api/scan-meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            imageBase64: quickImageB64 || undefined,
            imageMimeType: quickImageMime,
            saveToLog: true,
            byokGeminiKey,
          }),
        });
        if (!res.ok) throw new Error("Scan meal gagal");
        const json = (await res.json()) as {
          estimate?: { title: string; calories: number; proteinG: number };
          telegramFileId?: string;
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
        if (quickTab === "kas" && text) {
          await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              topic: "finance",
              text:
                quickWallet === "Auto / Default" ? text : `${text} (${quickWallet})`,
              telegramFileId: json.telegramFileId || undefined,
              byokGeminiKey,
            }),
          }).catch(() => {});
          if (!data.isDemo) {
            await fetch("/api/dashboard", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((fresh: DashboardSnapshot | null) => {
                if (fresh?.finance) setData(fresh);
              })
              .catch(() => {});
          }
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
        if (!res.ok) throw new Error("Tambah task gagal");
        const json = (await res.json()) as { task?: DashboardSnapshot["tasks"][number] };
        if (json.task) {
          setData((prev) => ({ ...prev, tasks: [json.task!, ...prev.tasks] }));
          flash(`Task [${quickTaskCat}] ditambahkan ke Fokus.`);
        }
      } else if (quickModalOpen && quickTab === "habit") {
        await handleHabitTap(quickHabitKind, { completed: true });
      } else {
        const payloadText =
          quickModalOpen && quickTab === "kas" && quickWallet !== "Auto / Default"
            ? `${text} (${quickWallet})`
            : text;
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: quickModalOpen && quickTab === "kas" ? "finance" : "general",
            text: payloadText,
            byokGeminiKey,
          }),
        });
        if (!res.ok) throw new Error("Chat gagal");
        const json = (await res.json()) as {
          cielMessage?: { body?: string };
          softQuotaWarning?: string;
        };
        if (json.cielMessage?.body) setChatReply(`"${json.cielMessage.body}"`);
        if (json.softQuotaWarning) flash(json.softQuotaWarning);
        if (!data.isDemo && ((quickModalOpen && quickTab === "kas") || !quickModalOpen)) {
          await fetch("/api/dashboard", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((fresh: DashboardSnapshot | null) => {
              if (fresh?.finance) setData(fresh);
            })
            .catch(() => {});
        }
      }
      setChatInput("");
      setQuickInput("");
      setQuickTaskDue("");
      setQuickImageB64("");
      setQuickImageLabel("");
      setQuickModalOpen(false);
    } catch {
      flash("Gagal memproses catatan. Coba lagi.", true);
    } finally {
      setSendingChat(false);
    }
  }

  async function handleHabitTap(
    kind: HabitActionKind,
    opts?: { countDelta?: -1 | 1; completed?: boolean }
  ) {
    let requestBody: Record<string, unknown> = { kind };

    setData((prev) => {
      const babToday = Boolean(prev.habits.bab14d?.at(-1));
      const scrollToday = Boolean(prev.habits.scroll14d?.at(-1));

      if (kind === "smoking_plus") {
        const delta = opts?.countDelta ?? 1;
        const nextSmoking = Math.max(0, prev.habits.smokingToday + delta);
        requestBody = { kind: "smoking_plus", countDelta: delta };
        return {
          ...prev,
          habits: { ...prev.habits, smokingToday: nextSmoking },
        };
      }
      if (kind === "bab_clean") {
        const nextVal = opts?.completed ?? !babToday;
        const base14d = prev.habits.bab14d ?? [];
        const updated14d = base14d.length
          ? [...base14d.slice(0, -1), nextVal]
          : [nextVal];
        requestBody = { kind: "bab_clean", completed: nextVal };
        return {
          ...prev,
          habits: {
            ...prev.habits,
            bab14d: updated14d,
            babCleanDays: updated14d.slice(-7).filter(Boolean).length,
          },
        };
      }
      if (kind === "scroll_clean") {
        const nextVal = opts?.completed ?? !scrollToday;
        const base14d = prev.habits.scroll14d ?? [];
        const updated14d = base14d.length
          ? [...base14d.slice(0, -1), nextVal]
          : [nextVal];
        requestBody = { kind: "scroll_clean", completed: nextVal };
        return {
          ...prev,
          habits: {
            ...prev.habits,
            scroll14d: updated14d,
            scrollCleanDays: updated14d.slice(-7).filter(Boolean).length,
          },
        };
      }
      if (kind === "morning_workout") {
        const nextVal = opts?.completed ?? !prev.habits.morningWorkoutDone;
        requestBody = { kind: "morning_workout", completed: nextVal };
        return {
          ...prev,
          habits: { ...prev.habits, morningWorkoutDone: nextVal },
        };
      }
      if (kind === "face_wash_night") {
        const nextVal = opts?.completed ?? !prev.habits.nightFaceWash;
        requestBody = { kind: "face_wash_night", completed: nextVal };
        return {
          ...prev,
          habits: { ...prev.habits, nightFaceWash: nextVal },
        };
      }
      if (kind === "brush_teeth_night") {
        const nextVal = opts?.completed ?? !prev.habits.nightBrushTeeth;
        requestBody = { kind: "brush_teeth_night", completed: nextVal };
        return {
          ...prev,
          habits: { ...prev.habits, nightBrushTeeth: nextVal },
        };
      }
      if (kind === "sleep_no_hp") {
        const nextVal = opts?.completed ?? !prev.habits.sleepNoHp;
        requestBody = { kind: "sleep_no_hp", completed: nextVal };
        return {
          ...prev,
          habits: { ...prev.habits, sleepNoHp: nextVal },
        };
      }
      return {
        ...prev,
        habits: {
          ...prev.habits,
          sleepMinutes: Math.max(420, prev.habits.sleepMinutes),
        },
      };
    });
    try {
      const res = await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      if (!res.ok) throw new Error("Habit request failed");
      flash("Check-in tersimpan & sinkron ke Health.");
    } catch {
      flash("Gagal menyimpan check-in habit.", true);
    }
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
    try {
      await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "prayer", prayerName: name, checkedIn: nextVal }),
      });
    } catch {
      flash("Gagal sinkron status sholat.", true);
    }
  }

  async function handleAddAgenda(e: React.FormEvent) {
    e.preventDefault();
    if (!agendaTitle.trim()) return;
    try {
      const res = await fetch("/api/agendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: agendaTitle.trim(), tag: agendaTag }),
      });
      if (!res.ok) throw new Error("Gagal menambah agenda");
      const json = (await res.json()) as {
        agenda?: DashboardSnapshot["agendas"][number];
      };
      if (json.agenda) {
        setData((prev) => ({ ...prev, agendas: [json.agenda!, ...prev.agendas] }));
      }
      setAgendaTitle("");
      setAddingAgenda(false);
      flash("Agenda deadline ditambahkan.");
    } catch {
      flash("Gagal menambahkan agenda.", true);
    }
  }

  async function handleToggleAgenda(ag: AgendaEventRecord) {
    const nextCompleted = !ag.completed;
    setData((prev) => ({
      ...prev,
      agendas: prev.agendas.map((item) =>
        item.id === ag.id ? { ...item, completed: nextCompleted } : item
      ),
    }));
    try {
      const res = await fetch("/api/agendas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ag.id, completed: nextCompleted }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status agenda");
      flash(nextCompleted ? "Agenda ditandai selesai." : "Agenda dibuka kembali.");
    } catch {
      setData((prev) => ({
        ...prev,
        agendas: prev.agendas.map((item) =>
          item.id === ag.id ? { ...item, completed: ag.completed } : item
        ),
      }));
      flash("Gagal memperbarui status agenda.", true);
    }
  }

  async function handleDeleteAgenda(ag: AgendaEventRecord) {
    const idx = data.agendas.findIndex((item) => item.id === ag.id);
    setData((prev) => ({
      ...prev,
      agendas: prev.agendas.filter((item) => item.id !== ag.id),
    }));
    try {
      const res = await fetch(`/api/agendas?id=${encodeURIComponent(ag.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus agenda");
      flash("Agenda dihapus.");
    } catch {
      setData((prev) => {
        if (prev.agendas.some((item) => item.id === ag.id)) return prev;
        const next = [...prev.agendas];
        next.splice(idx >= 0 ? idx : 0, 0, ag);
        return { ...prev, agendas: next };
      });
      flash("Gagal menghapus agenda.", true);
    }
  }

  const sleepHours = Math.floor(data.habits.sleepMinutes / 60);
  const sleepMins = data.habits.sleepMinutes % 60;
  const baseDelta = data.calories.caloriesIn - data.calories.baselineTdee;
  const netDebt =
    data.finance.netDebtPosition ??
    data.finance.debtsSummary.reduce((acc, d) => acc + d.amount, 0);
  const shortPayday = data.finance.paydayLabel
    .replace(/^Siklus\s+/i, "")
    .replace(/^tgl\s+/i, "Tgl ");
  const isFinanceOverbudget = data.finance.safeToSpendDaily < 0;
  const financeDailyExceeded =
    isFinanceOverbudget ||
    (data.finance.dailyQuota > 0 &&
      data.finance.spentToday > data.finance.dailyQuota);
  const financeRingStroke = financeDailyExceeded
    ? "var(--coral)"
    : data.finance.usedPct >= 75
      ? "var(--amber)"
      : "var(--sage)";
  const topWallets = (data.finance.walletsPreview || []).slice(0, 3);
  const unlockedWalletNames = (data.finance.walletsPreview || [])
    .filter((w) => !w.locked && w.role !== "emergency")
    .map((w) => w.name);
  const quickLogWalletOptions = [
    "Auto / Default",
    ...(unlockedWalletNames.length > 0
      ? unlockedWalletNames
      : ["BNI (Harian)", "Saqu Utama", "ShopeePay", "SPayLater"]),
  ];
  const financeCountdownLabel =
    typeof data.finance.daysRemaining === "number" &&
    typeof data.finance.paydayDate === "number"
      ? `${data.finance.daysRemaining}h ke gajian (tgl ${data.finance.paydayDate})`
      : `Diablo · ${shortPayday}`;
  const financeAgentName = data.finance.agentName || "Diablo";
  const financeAgentReply = data.finance.agentReply?.trim() || "";
  const financeTodayNonDaily = data.finance.todayNonDailySpent ?? 0;
  const financeTodayIncome = data.finance.todayIncome ?? 0;
  const financeCreditDebt = data.finance.creditDebtTotal ?? 0;
  const financeOpenDebtsCount =
    data.finance.openDebtsCount ?? data.finance.debtsSummary.length;
  const activeTasks = data.tasks.filter((t) => t.status !== "done");
  const visibleTasks = (activeTasks.length > 0 ? activeTasks : data.tasks).slice(0, 3);
  const macroItems: Array<{
    label: string;
    pct: number;
    tone: "tone-1" | "tone-2" | "tone-3";
  }> = [
    {
      label: "Carbs",
      pct: Math.round((data.calories.carbsG / 200) * 100),
      tone: "tone-2",
    },
    {
      label: "Protein",
      pct: Math.round(
        (data.calories.proteinG / Math.max(1, data.calories.proteinTargetG)) * 100
      ),
      tone: "tone-1",
    },
    {
      label: "Fat",
      pct: Math.round((data.calories.fatG / 65) * 100),
      tone: "tone-3",
    },
    {
      label: "Fiber",
      pct: Math.round((data.calories.fiberG / 30) * 100),
      tone: "tone-2",
    },
  ];

  const firstUncheckedPrayer =
    data.habits.prayers.find((p) => !p.checkedIn)?.name ||
    data.habits.prayers[data.habits.prayers.length - 1]?.name;

  function renderWidget(id: WidgetId) {
    if (id === "calories") {
      return (
        <Link
          key={id}
          href="/health"
          draggable={false}
          className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] hover:border-[var(--border-default)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Calories Taken
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-mono ${
                baseDelta <= 0
                  ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                  : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  baseDelta <= 0 ? "bg-[var(--sage)]" : "bg-[var(--coral)]"
                }`}
              />
              {baseDelta <= 0 ? `Defisit ${baseDelta}` : `Surplus +${baseDelta}`}
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <PaceRing
              variant="segmented"
              size={108}
              ratio={
                data.calories.caloriesIn / Math.max(1, data.calories.baselineTdee)
              }
              valueLabel={data.calories.caloriesIn.toLocaleString("id-ID")}
              subLabel="kcal masuk"
            />
            <div className="flex-1 min-w-0 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)] truncate">
                  Baseline (Non-Sport)
                </span>
                <span className="font-mono font-semibold tabular-nums shrink-0">
                  {data.calories.baselineTdee.toLocaleString("id-ID")} kcal
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)] truncate">
                  Burn Strava / Sport
                </span>
                <span className="font-mono font-semibold text-[var(--amber)] tabular-nums shrink-0">
                  -{data.calories.stravaBurn} kcal
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)] truncate">
                  Est. Net Harian
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums shrink-0 ${
                    data.calories.netDelta <= 0
                      ? "text-[var(--sage)]"
                      : "text-[var(--coral)]"
                  }`}
                >
                  {data.calories.netDelta > 0
                    ? `+${data.calories.netDelta}`
                    : data.calories.netDelta}{" "}
                  kcal
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2.5">
            {macroItems.map((m) => (
              <div key={m.label} className="flex flex-col items-center text-center">
                <MiniRing ratio={m.pct / 100} size={34} tone={m.tone} />
                <span className="mt-1 text-[11px] font-medium text-[var(--text-primary)] leading-tight">
                  {m.label}
                </span>
                <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                  {m.pct}%
                </span>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-[var(--text-muted)] pt-2">
            Rekap defisit/surplus akhir hari dikirim ke #briefing
          </p>
        </Link>
      );
    }

    if (id === "learn") {
      const first = data.learnSummary[0];
      const rest = data.learnSummary.slice(1, 3);
      return (
        <section
          key={id}
          className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Ciel Learn
            </h2>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                Urut Due Date
              </span>
              <Link
                href="/learn"
                aria-label="Buka Ciel Learn Studio"
                className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] hover:text-[var(--amber)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {!first ? (
            <EmptyState
              compact
              title="Belum ada kursus aktif"
              description="Buka Learn Studio untuk mulai materi dari ciel-learn."
              actionLabel="Buka /learn"
              actionHref="/learn"
            />
          ) : (
            <div className="space-y-2 flex-1 flex flex-col justify-between">
              {(() => {
                const pct = Math.min(
                  100,
                  Math.round(
                    (first.completedCount / Math.max(1, first.totalCount)) * 100
                  )
                );
                return (
                  <Link
                    href={`/learn?slug=${encodeURIComponent(first.slug)}`}
                    className="block rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 hover:border-[var(--amber-border)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold truncate text-[var(--text-primary)]">
                        {first.title}
                      </span>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-mono text-[var(--amber)]">
                        Due: {formatDueShort(first.dueDate, wibTodayIso)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Dicoding Studio · Saku Catatan .md
                    </div>
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--amber)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-semibold tabular-nums text-[var(--text-secondary)]">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {first.completedCount} / {first.totalCount} materi selesai
                      </span>
                      <span className="font-sans font-semibold text-[var(--amber)] inline-flex items-center gap-1">
                        Lanjut Baca <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                );
              })()}

              {rest.map((c) => {
                const pct = Math.min(
                  100,
                  Math.round((c.completedCount / Math.max(1, c.totalCount)) * 100)
                );
                return (
                  <Link
                    key={c.slug}
                    href={`/learn?slug=${encodeURIComponent(c.slug)}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 hover:border-[var(--border-default)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
                        {c.title}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] truncate">
                        {c.voiceDrillNextPhase
                          ? `Voice drill (Next Phase) · ${c.completedCount}/${c.totalCount}`
                          : `${c.completedCount}/${c.totalCount} materi · ${pct}% selesai`}
                      </div>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--text-secondary)]">
                      Due: {formatDueShort(c.dueDate, wibTodayIso)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    if (id === "finance") {
      const surplus = data.finance.projectedEndCycleSurplus;
      const walletGridCols =
        topWallets.length === 1
          ? "grid-cols-1"
          : topWallets.length === 2
            ? "grid-cols-2"
            : "grid-cols-3";
      return (
        <section
          key={id}
          className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-2.5"
        >
          {/* Band 1: Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-bold text-[var(--text-primary)] leading-tight truncate">
                Boleh Dipakai Hari Ini
              </h2>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 ${
                  isFinanceOverbudget
                    ? "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]"
                    : "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
                }`}
              >
                {isFinanceOverbudget ? "Overbudget" : "Aman"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--text-muted)] whitespace-nowrap">
                <Calendar className="w-3 h-3 text-[var(--amber)] shrink-0" aria-hidden="true" />
                <span>{financeCountdownLabel}</span>
              </span>
              <Link
                href="/finance"
                aria-label="Buka Diablo Finance"
                className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] hover:text-[var(--amber)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Band 2: Hero Amount + PaceRing */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div
                className={`text-[1.75rem] leading-tight font-extrabold font-mono tabular-nums tracking-tight ${
                  isFinanceOverbudget ? "text-[var(--coral)]" : "text-[var(--sage)]"
                }`}
              >
                {formatRupiah(data.finance.safeToSpendDaily)}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                <span>
                  {data.finance.dailyQuota > 0
                    ? `Terpakai ${data.finance.usedPct}% dari jatah harian`
                    : "Jatah harian belum diatur"}
                </span>
                {data.finance.isEarlyPayday && data.finance.earlyPaydayDay && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                    Gajian maju tgl {data.finance.earlyPaydayDay}
                  </span>
                )}
                {financeTodayIncome > 0 && (
                  <span className="text-[var(--sage)] font-mono tabular-nums font-medium">
                    +{formatRupiah(financeTodayIncome)} masuk
                  </span>
                )}
                {financeCreditDebt > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-medium bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                    Potong PayLater {formatRupiah(financeCreditDebt)}
                  </span>
                )}
              </div>
            </div>
            <PaceRing
              size={68}
              ratio={Math.max(0, Math.min(1, data.finance.usedPct / 100))}
              valueLabel={`${data.finance.usedPct}%`}
              subLabel="terpakai"
              strokeColor={financeRingStroke}
            />
          </div>

          {/* Band 3: 3 Stat Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-2 min-w-0">
              <span className="text-[10px] text-[var(--text-muted)] block">Jatah normal</span>
              <strong className="text-xs font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 block truncate">
                {formatRupiah(data.finance.dailyQuota)}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">/hr</span>
              </strong>
            </div>

            <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-2 min-w-0">
              <span className="text-[10px] text-[var(--text-muted)] block">Keluar hari ini</span>
              <strong className="text-xs font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 block truncate">
                {formatRupiah(data.finance.spentToday)}
              </strong>
              {financeTodayNonDaily > 0 && (
                <span className="text-[10px] font-mono tabular-nums text-[var(--amber)] block truncate">
                  +{formatRupiah(financeTodayNonDaily)} non-hr
                </span>
              )}
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-2 min-w-0">
              <span className="text-[10px] text-[var(--text-muted)] block">Sisa siklus</span>
              <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0 mt-0.5">
                <strong className="text-xs font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  {formatRupiah(data.finance.remainingCycle)}
                </strong>
                {typeof surplus === "number" && (
                  <span
                    className={`text-[10px] font-mono tabular-nums font-medium ${
                      surplus >= 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
                    }`}
                  >
                    ({surplus > 0 ? "+" : ""}
                    {formatRupiah(surplus)})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Band 4: Sumber Dana compact strip */}
          {(typeof data.finance.liquidNet === "number" || topWallets.length > 0) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
                    Sumber Dana
                  </span>
                  {typeof data.finance.liquidNet === "number" && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[10px] font-mono tabular-nums text-[var(--sage)] font-semibold shrink-0">
                      Likuid {formatRupiah(data.finance.liquidNet)}
                    </span>
                  )}
                </div>
                <Link
                  href="/finance?tab=tabungan&subTab=dompet"
                  className="text-[10px] font-semibold text-[var(--amber)] hover:underline shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--amber)] cursor-pointer"
                >
                  Kelola
                </Link>
              </div>
              {topWallets.length > 0 && (
                <div className={`grid ${walletGridCols} gap-1.5`}>
                  {topWallets.map((w) => {
                    const isLocked = Boolean(w.locked || w.role === "emergency");
                    const isCredit = w.role === "credit";
                    const hasCreditDebt = isCredit && w.balance < 0;
                    const tileClass = hasCreditDebt
                      ? "bg-[var(--coral-tint)]/55 border-[var(--coral-border)] hover:border-[var(--coral)]"
                      : isLocked
                        ? "bg-[var(--amber-tint)]/45 border-[var(--amber-border)]/80 hover:border-[var(--amber)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--amber-border)]";
                    const amountClass = hasCreditDebt
                      ? "text-[var(--coral)]"
                      : isCredit
                        ? "text-[var(--sage)]"
                        : isLocked
                          ? "text-[var(--amber)]"
                          : "text-[var(--text-primary)]";
                    return (
                      <Link
                        key={w.id}
                        href={`/finance?tab=riwayat&wallet=${encodeURIComponent(w.id)}`}
                        className={`rounded-xl border px-2 py-1.5 min-w-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] cursor-pointer ${tileClass}`}
                      >
                        <div
                          title={w.name}
                          className="text-[10px] font-medium text-[var(--text-muted)] truncate"
                        >
                          {w.name}
                        </div>
                        <div
                          className={`text-[11px] font-bold font-mono tabular-nums truncate mt-0.5 ${amountClass}`}
                        >
                          {isCredit && w.balance === 0 ? "Lunas" : formatRupiah(w.balance)}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Band 5: Utang & Piutang compact strip */}
          <Link
            href="/finance?tab=tabungan&subTab=tagihan"
            className="block rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-2 space-y-1 hover:border-[var(--border-default)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[var(--text-primary)]">
                Utang &amp; Piutang
              </span>
              <span
                className={`font-mono font-semibold tabular-nums shrink-0 ${
                  netDebt >= 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
                }`}
              >
                Net {netDebt > 0 ? "+" : ""}
                {formatRupiah(netDebt)}
              </span>
            </div>
            {data.finance.debtsSummary.length === 0 ? (
              <p className="text-[10px] font-mono text-[var(--sage)]">
                Bersih, tidak ada utang/piutang terbuka.
              </p>
            ) : (
              <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-secondary)]">
                {data.finance.debtsSummary.slice(0, 3).map((d) => {
                  const cleanName = d.label.replace(/^[+-]\s*/, "");
                  const isPiutang = d.amount >= 0;
                  return (
                    <span key={d.label} className="inline-flex items-center gap-1 min-w-0">
                      <span
                        className={`font-bold ${
                          isPiutang ? "text-[var(--sage)]" : "text-[var(--coral)]"
                        }`}
                      >
                        {isPiutang ? "+" : "-"}
                      </span>
                      <span className="truncate">{cleanName}:</span>
                      <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                        {formatRupiah(Math.abs(d.amount))}
                      </strong>
                    </span>
                  );
                })}
                {financeOpenDebtsCount > 3 && (
                  <span className="text-[var(--text-muted)]">
                    +{financeOpenDebtsCount - 3} lainnya
                  </span>
                )}
              </div>
            )}
          </Link>

          {/* Band 6: Inline Agent + Quick Action Footer */}
          <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="w-5 h-5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-bold text-[10px] flex items-center justify-center shrink-0">
                {(financeAgentName.trim().slice(0, 1) || "D").toUpperCase()}
              </span>
              <span className="text-[10px] text-[var(--text-secondary)] truncate">
                {financeAgentReply
                  ? `"${financeAgentReply}"`
                  : `${financeAgentName} · ${shortPayday}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickTab("kas");
                  setQuickModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[10px] font-bold cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Catat</span>
              </button>
              <Link
                href="/finance"
                className="text-[10px] font-medium text-[var(--amber)] hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--amber)] cursor-pointer"
              >
                Buka /finance
              </Link>
            </div>
          </div>
        </section>
      );
    }

    if (id === "kanban") {
      return (
        <section
          key={id}
          className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Task &amp; Kanban
            </h2>
            <Link
              href="/board"
              className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-mono text-[var(--text-secondary)] hover:border-[var(--amber)] hover:text-[var(--amber)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
            >
              {activeTasks.length} Aktif
            </Link>
          </div>
          {visibleTasks.length === 0 ? (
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
              {visibleTasks.map((t) => (
                <Link
                  key={t.id}
                  href="/board"
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 text-xs hover:border-[var(--border-default)] focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                        t.status === "focus"
                          ? "border-2 border-[var(--amber)] bg-[var(--amber-tint)]"
                          : "border border-[var(--border-default)]"
                      }`}
                    />
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {t.title}
                    </span>
                  </span>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-secondary)]">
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
      const smokingOver = Math.max(
        0,
        data.habits.smokingToday - data.habits.smokingQuota
      );
      const isOverSmoke = smokingOver > 0;
      const babToday = Boolean(data.habits.bab14d?.at(-1));
      const scrollToday = Boolean(data.habits.scroll14d?.at(-1));
      const checklistItems: Array<{
        kind: HabitActionKind;
        label: string;
        done: boolean;
      }> = [
        {
          kind: "morning_workout",
          label: "Olahraga",
          done: Boolean(data.habits.morningWorkoutDone),
        },
        { kind: "bab_clean", label: "BAB No HP", done: babToday },
        { kind: "scroll_clean", label: "Scroll <30m", done: scrollToday },
        {
          kind: "face_wash_night",
          label: "Cuci Muka",
          done: Boolean(data.habits.nightFaceWash),
        },
        {
          kind: "brush_teeth_night",
          label: "Gosok Gigi",
          done: Boolean(data.habits.nightBrushTeeth),
        },
        {
          kind: "sleep_no_hp",
          label: "Tidur No HP",
          done: Boolean(data.habits.sleepNoHp),
        },
      ];
      const checklistDone = checklistItems.filter((it) => it.done).length;

      return (
        <section
          key={id}
          className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Health &amp; Habit
            </h2>
            <div className="flex items-center gap-1.5">
              <Link
                href="/health#report"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--amber)] text-[11px] font-medium hover:border-[var(--amber-border)] focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                Report
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {data.habits.prayers.map((p) => {
              const isNext = !p.checkedIn && p.name === firstUncheckedPrayer;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleTogglePrayer(p.name)}
                  aria-pressed={p.checkedIn}
                  className={`rounded-xl py-1.5 px-1 text-center text-[10px] font-mono whitespace-nowrap border cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    p.checkedIn
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                      : isNext
                        ? "bg-[var(--inset)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                  }`}
                >
                  {p.shortLabel} {p.hhmm}
                </button>
              );
            })}
          </div>

          {/* Kontrol Rokok (disamakan dengan /health: -1, +1 Btg, merah saat OVER) */}
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
              isOverSmoke
                ? "bg-[var(--coral-tint)] border-[var(--coral-border)]"
                : "bg-[var(--inset)] border-[var(--border-subtle)]"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  Kontrol Rokok
                </span>
                {isOverSmoke && (
                  <span className="rounded-full bg-[var(--coral)] px-1.5 py-0.5 text-[9px] font-mono font-bold text-[#140e0e] shrink-0">
                    OVER +{smokingOver}
                  </span>
                )}
              </div>
              <div
                className={`text-[10px] font-mono tabular-nums truncate ${
                  isOverSmoke ? "text-[var(--coral)] font-semibold" : "text-[var(--text-muted)]"
                }`}
              >
                {data.habits.smokingToday} / {data.habits.smokingQuota} btg · Hemat Rp{" "}
                {Math.round(data.habits.smokingSavedRp / 1000)}rb
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={data.habits.smokingToday <= 0}
                onClick={() => handleHabitTap("smoking_plus", { countDelta: -1 })}
                aria-label="Kurangi 1 batang rokok"
                className="p-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleHabitTap("smoking_plus", { countDelta: 1 })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer hover:opacity-90 ${
                  isOverSmoke || data.habits.smokingToday >= data.habits.smokingQuota
                    ? "bg-[var(--coral)] text-[#140e0e]"
                    : "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber)]"
                }`}
              >
                +1 Btg
              </button>
            </div>
          </div>

          {/* Checklist Hari Ini (6 toggle kompak selaras dengan /health) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
              <span>CHECKLIST HARI INI</span>
              <span className="text-[var(--sage)] font-semibold">{checklistDone}/6</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {checklistItems.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => handleHabitTap(item.kind, { completed: !item.done })}
                  aria-pressed={item.done}
                  className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[10.5px] font-medium truncate transition-colors cursor-pointer ${
                    item.done
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Check
                    className={`w-3 h-3 shrink-0 ${
                      item.done ? "opacity-100" : "opacity-30"
                    }`}
                    strokeWidth={2.5}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-1.5">
            <span className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              Tidur: {data.habits.bedtimeHhmm || `${sleepHours}j ${sleepMins}m`}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleHabitTap("sleep_clean")}
                className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-semibold hover:border-[var(--amber)] cursor-pointer"
              >
                Catat Tidur
              </button>
              <Link
                href="/health"
                className="text-[10px] font-medium text-[var(--amber)] hover:underline"
              >
                Buka /health
              </Link>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section
        key={id}
        className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-card)] flex flex-col justify-between"
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Agenda &amp; Deadline
            </h2>
            <button
              type="button"
              onClick={() => setAddingAgenda((v) => !v)}
              className="px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--amber)] hover:border-[var(--amber)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              + Tambah
            </button>
          </div>

          {addingAgenda ? (
            <form onSubmit={handleAddAgenda} className="mb-2.5 flex gap-1.5">
              <input
                type="text"
                value={agendaTitle}
                onChange={(e) => setAgendaTitle(e.target.value)}
                placeholder="Nama agenda/event..."
                className="flex-1 min-w-0 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--amber)]"
              />
              <select
                value={agendaTag}
                onChange={(e) => setAgendaTag(e.target.value)}
                aria-label="Tag agenda"
                className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2 py-1.5 text-xs focus:outline-none focus:border-[var(--amber)]"
              >
                <option value="Game">Game</option>
                <option value="Bioskop">Bioskop</option>
                <option value="Marathon">Marathon</option>
                <option value="Event">Event</option>
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer shrink-0"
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
            <div className="space-y-1.5">
              {data.agendas.slice(0, 3).map((ag) => {
                const cd = formatAgendaCountdown(ag, nowMs);
                return (
                  <div
                    key={ag.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggleAgenda(ag)}
                        aria-pressed={ag.completed}
                        aria-label={
                          ag.completed
                            ? `Tandai ${ag.title} belum selesai`
                            : `Tandai ${ag.title} selesai`
                        }
                        title={ag.completed ? "Tandai belum selesai" : "Tandai selesai"}
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                          ag.completed
                            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                            : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--amber)] hover:text-[var(--amber)]"
                        }`}
                      >
                        <Check
                          className={`w-3 h-3 ${ag.completed ? "opacity-100" : "opacity-45"}`}
                          strokeWidth={2.5}
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`font-semibold truncate ${
                            ag.completed
                              ? "line-through text-[var(--text-muted)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {ag.title}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          Tag: {ag.tag}
                          {ag.note ? ` · ${ag.note}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${
                          ag.completed
                            ? "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                            : cd.urgent
                              ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                              : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {ag.completed ? "Selesai" : cd.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteAgenda(ag)}
                        aria-label={`Hapus agenda ${ag.title}`}
                        title="Hapus agenda"
                        className="w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--coral-tint)] hover:border-[var(--coral-border)] hover:text-[var(--coral)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--coral)]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-[10px] text-[var(--text-muted)] pt-2">
          Tag bebas (Game, Bioskop, Marathon) · Reminder via #briefing
        </p>
      </section>
    );
  }

  const firstCourse = data.learnSummary[0];
  const secondCourse = data.learnSummary[1];
  const firstCoursePct = firstCourse
    ? Math.min(
        100,
        Math.round(
          (firstCourse.completedCount / Math.max(1, firstCourse.totalCount)) * 100
        )
      )
    : 0;
  const quickPreview = buildQuickPreviewHint(
    quickTab,
    quickInput,
    quickWallet,
    quickTaskCat,
    quickTaskDue
  );

  return (
    <CielShell isDemo={data.isDemo} initialTheme={data.user.timeTheme}>
      {/* Desktop Header (hidden on <md) */}
      <header className="hidden md:flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h1
            suppressHydrationWarning
            className="text-xl font-bold tracking-tight text-[var(--text-primary)]"
          >
            {phase.greeting}, {data.user.displayName}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {wibDateLabel ? `${wibDateLabel} · ` : ""}Daily Score {data.dailyScore}/100
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusToast ? (
            <span
              role="status"
              className={`px-3 py-1 rounded-full border text-xs font-medium ${
                statusToast.error
                  ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                  : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
              }`}
            >
              {statusToast.msg}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setDragLayoutMode((v) => !v);
              setCustomizeOpen(false);
            }}
            aria-pressed={dragLayoutMode}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors ${
              dragLayoutMode
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold"
                : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--amber)] text-[var(--text-primary)]"
            }`}
          >
            <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{dragLayoutMode ? "Selesai Geser" : "Geser Card"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDragLayoutMode(false);
              setCustomizeOpen((v) => !v);
            }}
            className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber)] text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors"
          >
            Customize Widget +
          </button>
          <button
            type="button"
            data-pomodoro-trigger="true"
            onClick={pomodoro.toggleOpen}
            title="Buka Pomodoro Fokus"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-mono tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-colors motion-reduce:transition-none ${
              pomodoro.state.status !== "idle"
                ? pomodoro.state.mode === "focus"
                  ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                  : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-semibold"
                : "bg-[var(--surface)] border-[var(--border-subtle)] hover:border-[var(--amber-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pomodoro.state.status !== "idle"
                ? pomodoro.formattedTime
                : `${pomodoro.summary.sessionsToday || data.focus?.sessionsToday || 0} sesi`}
            </span>
          </button>
          <span
            suppressHydrationWarning
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)]"
          >
            <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
            {phase.label}
            {wibClock ? ` ${wibClock}` : ""}
          </span>
          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            className="px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--amber)] transition-opacity"
          >
            + Catat
          </button>
        </div>
      </header>

      {/* Mobile Header (<768px, 30_Mobile_Home_Mimikyu.png) */}
      <header className="flex md:hidden items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/settings"
            className="w-9 h-9 rounded-full overflow-hidden border border-[var(--amber)]/75 shrink-0"
            aria-label="Profil Ciel"
          >
            <img
              src="/assets/ciel-avatar.png"
              alt="Ciel"
              className="w-full h-full object-cover"
            />
          </Link>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight text-[var(--text-primary)] truncate">
              Ciel Life OS
            </div>
            <div className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
              {data.user.displayName} · Ciel HQ
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-pomodoro-trigger="true"
            onClick={pomodoro.toggleOpen}
            aria-label="Buka Pomodoro Fokus"
            className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-mono tabular-nums cursor-pointer transition-colors motion-reduce:transition-none ${
              pomodoro.state.status !== "idle"
                ? pomodoro.state.mode === "focus"
                  ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                  : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-semibold"
                : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            {pomodoro.state.status !== "idle" ? (
              <span>{pomodoro.formattedTime}</span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            aria-label="Catat Cepat"
            className="w-8 h-8 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
          </button>
          <span
            suppressHydrationWarning
            className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] text-xs font-mono font-semibold text-[var(--amber)]"
          >
            {phaseShort} · {data.dailyScore}
          </span>
        </div>
      </header>

      {statusToast ? (
        <div
          role="status"
          className={`md:hidden mb-2.5 px-3 py-1.5 rounded-xl border text-xs font-medium ${
            statusToast.error
              ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
              : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
          }`}
        >
          {statusToast.msg}
        </div>
      ) : null}

      {/* Main Split Grid (Desktop & Tablet md+) */}
      <div className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left Living Stage */}
        <section className="lg:col-span-4 rounded-[1.5rem] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)] flex flex-col justify-between">
          <div className="p-2.5 pb-0 flex-1 flex flex-col">
            <div
              onMouseMove={(e) => {
                if (!parallaxMode || !liveMotion || reducedMotion) return;
                const r = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - r.left) / r.width - 0.5) * 14;
                const y = ((e.clientY - r.top) / r.height - 0.5) * 10;
                setMouseOffset({ x, y });
              }}
              onMouseLeave={() => setMouseOffset({ x: 0, y: 0 })}
              className="relative flex-1 min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden bg-[var(--inset)]"
            >
              {parallaxMode ? (
                <>
                  <img
                    src="/assets/bg-daylight-room.png"
                    alt="Ruang Kerja Ciel"
                    style={{
                      transform: `translate(${-mouseOffset.x * 0.6}px, ${-mouseOffset.y * 0.6}px) scale(1.08)`,
                      filter:
                        phase.key === "night" || phase.key === "lucario"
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
                    className={`${liveMotion && !reducedMotion ? "ciel-stage-breathe " : ""}relative z-10 w-full h-full object-contain object-bottom pt-3 select-none transition-transform duration-150`}
                  />
                </>
              ) : (
                <img
                  suppressHydrationWarning
                  src={phase.backdropSrc}
                  alt={`Ciel Stage ${phase.label}`}
                  className={`${liveMotion && !reducedMotion ? "ciel-stage-breathe " : ""}w-full h-full object-cover object-top select-none`}
                />
              )}

              {/* Top Floating Stage View Pill */}
              <div className="absolute top-2.5 left-2.5 z-20 flex items-center rounded-full bg-black/55 backdrop-blur-md border border-white/15 p-1">
                <button
                  type="button"
                  onClick={() => {
                    const nextView = parallaxMode ? "scene" : "cutout";
                    setParallaxMode(nextView === "cutout");
                    applyAndPersistStageView(nextView);
                  }}
                  title="Ganti Scene Ruang / 2.5D Cutout (atur lengkap di /settings)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] text-white font-medium hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      liveMotion ? "bg-[var(--sage)]" : "bg-white/40"
                    }`}
                  />
                  <span>
                    {parallaxMode
                      ? liveMotion
                        ? "2.5D Cutout: ON"
                        : "2.5D Cutout · Diam"
                      : liveMotion
                        ? "Ciel · Live Motion ON"
                        : "Ciel · Motion OFF"}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3">
              <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">
                {chatReply}
              </p>
              <div
                suppressHydrationWarning
                className="mt-1.5 text-[10px] font-mono text-[var(--amber)]"
              >
                Ciel · {phase.label} · Gemini Free (Text-First)
              </div>
            </div>

            <form
              onSubmit={(e) => handleQuickChat(e)}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ngobrol, foto makan, atau buka /chat..."
                className="flex-1 min-w-0 rounded-full bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
              />
              <button
                type="submit"
                disabled={sendingChat}
                className="px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                {sendingChat ? "..." : "Kirim"}
              </button>
            </form>

            <p className="text-center text-[10px] text-[var(--text-muted)]">
              Mirror 2 Arah: Web PWA + Telegram Ciel HQ · Foto via TG file_id
            </p>
          </div>
        </section>

        {/* Right 2x3 Bento */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
          {dragLayoutMode ? (
            <div className="md:col-span-2 rounded-2xl bg-[var(--amber-tint)]/70 border border-[var(--amber-border)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[var(--text-primary)] min-w-0">
                <GripVertical className="w-4 h-4 text-[var(--amber)] shrink-0" />
                <span className="font-semibold truncate">
                  Seret &amp; lepas card langsung untuk tukar posisi (otomatis tersimpan)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const reset = DEFAULT_WIDGETS.map((it) => ({ ...it }));
                    setActivePreset("cutting");
                    await persistWidgets(reset);
                    flash("Layout widget di-reset ke default.");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--amber)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDragLayoutMode(false)}
                  className="px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer hover:opacity-90"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : null}

          {(dragLayoutMode ? widgets : widgets.filter((w) => w.visible)).map(
            (w, idx, arr) => {
              const isDragged = draggedWidgetId === w.id;
              const isDropTarget =
                dropTargetWidgetId === w.id && draggedWidgetId && draggedWidgetId !== w.id;
              return (
                <div
                  key={w.id}
                  data-widget-drop={w.id}
                  draggable={dragLayoutMode}
                  onDragStart={(e) => {
                    if (!dragLayoutMode) return;
                    setDraggedWidgetId(w.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", w.id);
                  }}
                  onDragOver={(e) => {
                    if (!dragLayoutMode) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dropTargetWidgetId !== w.id) setDropTargetWidgetId(w.id);
                  }}
                  onDrop={(e) => {
                    if (!dragLayoutMode) return;
                    e.preventDefault();
                    const srcId = (draggedWidgetId ||
                      e.dataTransfer.getData("text/plain")) as WidgetId;
                    void handleDropWidget(srcId, w.id, true);
                  }}
                  onDragEnd={() => {
                    setDraggedWidgetId(null);
                    setDropTargetWidgetId(null);
                  }}
                  onTouchStart={() => {
                    if (!dragLayoutMode) return;
                    touchDragSrcRef.current = w.id;
                    setDraggedWidgetId(w.id);
                  }}
                  onTouchMove={(e) => {
                    if (!dragLayoutMode || !touchDragSrcRef.current) return;
                    const touch = e.touches[0];
                    if (!touch) return;
                    const el = document
                      .elementFromPoint(touch.clientX, touch.clientY)
                      ?.closest<HTMLElement>("[data-widget-drop]");
                    const targetId = el?.dataset.widgetDrop as WidgetId | undefined;
                    if (targetId && targetId !== dropTargetWidgetId) {
                      setDropTargetWidgetId(targetId);
                    }
                  }}
                  onTouchEnd={() => {
                    if (!dragLayoutMode) return;
                    const src = touchDragSrcRef.current;
                    const dest = dropTargetWidgetId;
                    touchDragSrcRef.current = null;
                    if (src && dest && src !== dest) {
                      void handleDropWidget(src, dest, true);
                    } else {
                      setDraggedWidgetId(null);
                      setDropTargetWidgetId(null);
                    }
                  }}
                  className={`relative flex flex-col transition-all ${
                    dragLayoutMode
                      ? "rounded-[1.45rem] p-1.5 bg-[var(--inset)]/70 border-2 border-dashed cursor-grab active:cursor-grabbing"
                      : "[&>*]:flex-1"
                  } ${
                    dragLayoutMode && isDropTarget
                      ? "border-[var(--amber)] ring-2 ring-[var(--amber)] scale-[0.99]"
                      : dragLayoutMode
                        ? "border-[var(--border-default)] hover:border-[var(--amber-border)]"
                        : ""
                  } ${isDragged ? "opacity-45 scale-[0.98]" : ""} ${
                    dragLayoutMode && !w.visible ? "opacity-60" : ""
                  }`}
                >
                  {dragLayoutMode ? (
                    <div className="mb-1.5 px-2 py-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <GripVertical
                          className="w-3.5 h-3.5 text-[var(--amber)] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-bold text-[var(--text-primary)] truncate">
                          #{idx + 1} · {WIDGET_LABELS[w.id].split(" (")[0]}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, -1, true)}
                          disabled={idx === 0}
                          aria-label={`Geser ${WIDGET_LABELS[w.id]} ke posisi sebelumnya`}
                          className="w-6 h-6 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, 1, true)}
                          disabled={idx === arr.length - 1}
                          aria-label={`Geser ${WIDGET_LABELS[w.id]} ke posisi berikutnya`}
                          className="w-6 h-6 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={w.visible}
                          onClick={() => void toggleWidgetVisible(w.id, true)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                            w.visible
                              ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                              : "bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)]"
                          }`}
                        >
                          {w.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{w.visible ? "ON" : "OFF"}</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div
                    className={
                      dragLayoutMode
                        ? "pointer-events-none select-none flex-1 flex flex-col [&>*]:flex-1"
                        : "h-full flex flex-col [&>*]:flex-1"
                    }
                  >
                    {renderWidget(w.id)}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* Mobile Compact Layout (<768px, 30_Mobile_Home_Mimikyu.png) */}
      <div className="md:hidden space-y-2.5">
        {/* Compact Stage Card */}
        <section className="relative h-[230px] rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)]">
          <img
            suppressHydrationWarning
            src={phase.backdropSrc}
            alt={`Ciel Stage ${phase.label}`}
            className={`${liveMotion && !reducedMotion ? "ciel-stage-breathe " : ""}w-full h-full object-cover object-top select-none`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-2.5 bottom-2.5 rounded-2xl bg-black/65 backdrop-blur-md border border-white/10 p-3 space-y-2">
            <p className="text-xs leading-snug text-white line-clamp-2">{chatReply}</p>
            <div className="flex items-center justify-between gap-2">
              <span
                suppressHydrationWarning
                className="inline-flex items-center gap-1.5 text-[10px] font-mono text-white/75"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                Ciel · {phaseShort}
              </span>
              <Link
                href="/chat"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--amber)] hover:underline"
              >
                <span>Buka Chat</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </section>

        {/* 2-Column Compact Calories + Finance Summary */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/health"
            className="rounded-[1.25rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 flex flex-col items-center justify-between text-center"
          >
            <PaceRing
              variant="segmented"
              size={96}
              ratio={
                data.calories.caloriesIn / Math.max(1, data.calories.baselineTdee)
              }
              valueLabel={data.calories.caloriesIn.toLocaleString("id-ID")}
              subLabel="kcal masuk"
            />
            <div className="mt-1.5 space-y-0.5">
              <div className="text-[10px] font-mono text-[var(--sage)]">
                Base {data.calories.baselineTdee.toLocaleString("id-ID")} · Strava -
                {data.calories.stravaBurn}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Est. Net {data.calories.netDelta <= 0 ? "Defisit" : "Surplus"}{" "}
                {data.calories.netDelta}
              </div>
            </div>
          </Link>

          <Link
            href="/finance"
            className="rounded-[1.25rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 flex flex-col justify-between gap-2 cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-[var(--text-muted)] truncate">
                  Boleh Dipakai
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border shrink-0 ${
                    isFinanceOverbudget
                      ? "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]"
                      : "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
                  }`}
                >
                  {isFinanceOverbudget ? "Overbudget" : "Aman"}
                </span>
              </div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                  isFinanceOverbudget ? "text-[var(--coral)]" : "text-[var(--sage)]"
                }`}
              >
                {formatCompactRp(data.finance.safeToSpendDaily)}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                Keluar {formatCompactK(data.finance.spentToday)} /{" "}
                {formatCompactK(data.finance.dailyQuota)} ({data.finance.usedPct}%)
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, data.finance.usedPct)}%`,
                    backgroundColor: financeRingStroke,
                  }}
                />
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                {typeof data.finance.liquidNet === "number"
                  ? `Likuid ${formatCompactRp(data.finance.liquidNet)}`
                  : `Sisa ${formatCompactRp(data.finance.remainingCycle)}`}
              </div>
              <div
                className={`text-[10px] font-mono font-semibold truncate ${
                  netDebt < 0 ? "text-[var(--coral)]" : "text-[var(--sage)]"
                }`}
              >
                Utang Net {netDebt > 0 ? "+" : ""}
                {formatCompactRp(netDebt)}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">
                {financeCountdownLabel}
              </div>
            </div>
          </Link>
        </div>

        {/* Compact Learn Strip */}
        {firstCourse ? (
          <Link
            href={`/learn?slug=${encodeURIComponent(firstCourse.slug)}`}
            className="block rounded-[1.25rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                Ciel Learn · {firstCourse.title.split("·")[0].trim()}
              </span>
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-mono text-[var(--amber)]">
                Due: {formatDueShort(firstCourse.dueDate, wibTodayIso)}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--amber)]"
                style={{ width: `${firstCoursePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="text-[var(--text-muted)] truncate">
                Saku Catatan .md
                {secondCourse
                  ? ` · ${secondCourse.title.split("·")[0].trim()}`
                  : ""}
              </span>
              <span className="font-mono font-semibold text-[var(--amber)] shrink-0">
                {firstCourse.completedCount}/{firstCourse.totalCount} ·{" "}
                {firstCoursePct}%
              </span>
            </div>
          </Link>
        ) : null}

        {/* Compact Habits & Sholat Card */}
        <section className="rounded-[1.25rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-3 space-y-2">
          <div className="flex items-center gap-1">
            {data.habits.prayers.map((p) => {
              const highlight = p.checkedIn || p.name === firstUncheckedPrayer;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleTogglePrayer(p.name)}
                  className={`rounded-xl py-1.5 px-1.5 text-[10px] font-mono border cursor-pointer transition-colors whitespace-nowrap ${
                    p.name === firstUncheckedPrayer ? "flex-[1.5]" : "flex-1"
                  } ${
                    p.checkedIn
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)] font-bold"
                      : highlight
                        ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)] font-semibold"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {p.name === firstUncheckedPrayer
                    ? `${p.shortLabel} ${p.hhmm}`
                    : p.shortLabel}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span
              className={`font-mono truncate ${
                data.habits.smokingToday > data.habits.smokingQuota
                  ? "text-[var(--coral)] font-semibold"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Rokok {data.habits.smokingToday}/{data.habits.smokingQuota}
              {data.habits.smokingToday > data.habits.smokingQuota
                ? ` OVER +${data.habits.smokingToday - data.habits.smokingQuota}`
                : ""}{" "}
              · BAB {data.habits.babCleanDays}/7 · Tidur {sleepHours}j{sleepMins}m
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleHabitTap("bab_clean", { completed: true })}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] font-semibold cursor-pointer"
              >
                <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                BAB
              </button>
              <Link
                href="/health#report"
                className="px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--amber)] font-mono font-semibold"
              >
                Report
              </Link>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--amber)]"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(((data.habits.babCleanDays + data.habits.scrollCleanDays) / 14) * 100)
                )}%`,
              }}
            />
          </div>
        </section>

        {/* Compact Kanban & Agenda on Mobile */}
        {widgets.find((w) => w.id === "kanban")?.visible ? renderWidget("kanban") : null}
        {widgets.find((w) => w.id === "agenda")?.visible ? renderWidget("agenda") : null}
      </div>

      {/* Customize Widget Right Slide-Over Drawer (09_Home_Customize_Widgets.png) */}
      {customizeOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end"
          onClick={() => setCustomizeOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Customize Widget"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] h-full bg-[var(--surface)] border-l border-[var(--amber)] p-4 flex flex-col justify-between shadow-2xl overflow-y-auto"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Customize Widget
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Seret &amp; lepas baris ini, atau pindah langsung di dashboard Home.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(false)}
                  aria-label="Tutup Customize Widget"
                  className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  setDragLayoutMode(true);
                }}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-xs font-bold text-[var(--amber)] hover:opacity-90 cursor-pointer"
              >
                <GripVertical className="w-3.5 h-3.5" />
                <span>Seret Langsung di Dashboard</span>
              </button>

              <div className="mt-3 space-y-2">
                {widgets.map((w, idx) => {
                  const isDragged = draggedWidgetId === w.id;
                  const isDropTarget =
                    dropTargetWidgetId === w.id && draggedWidgetId && draggedWidgetId !== w.id;
                  return (
                    <div
                      key={w.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedWidgetId(w.id);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", w.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dropTargetWidgetId !== w.id) setDropTargetWidgetId(w.id);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const src = (draggedWidgetId ||
                          e.dataTransfer.getData("text/plain")) as WidgetId;
                        void handleDropWidget(src, w.id, false);
                      }}
                      onDragEnd={() => {
                        setDraggedWidgetId(null);
                        setDropTargetWidgetId(null);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 cursor-grab active:cursor-grabbing transition-all ${
                        isDropTarget
                          ? "bg-[var(--amber-tint)]/35 border-[var(--amber)] ring-1 ring-[var(--amber)]"
                          : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                      } ${isDragged ? "opacity-45" : ""}`}
                    >
                      <GripVertical
                        className="w-4 h-4 text-[var(--text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
                          {WIDGET_LABELS[w.id]}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {w.visible ? "Posisi tampil di Home" : "Disembunyikan"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, -1, false)}
                          disabled={idx === 0}
                          aria-label={`Geser ${WIDGET_LABELS[w.id]} naik`}
                          className="w-6 h-6 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, 1, false)}
                          disabled={idx === widgets.length - 1}
                          aria-label={`Geser ${WIDGET_LABELS[w.id]} turun`}
                          className="w-6 h-6 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={w.visible}
                          aria-label={`Toggle ${WIDGET_LABELS[w.id]}`}
                          onClick={() => void toggleWidgetVisible(w.id, false)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                            w.visible
                              ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                              : "bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                          }`}
                        >
                          {w.visible ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-2">
                  Preset Tata Letak
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {LAYOUT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p.id)}
                      className={`px-2 py-1.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                        activePreset === p.id
                          ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
                          : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const reset = DEFAULT_WIDGETS.map((it) => ({ ...it }));
                  setActivePreset("cutting");
                  await persistWidgets(reset);
                  flash("Layout widget di-reset ke default.");
                }}
                className="flex-1 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--amber)]"
              >
                Reset Default
              </button>
              <button
                type="button"
                onClick={async () => {
                  await persistWidgets(widgets);
                  setCustomizeOpen(false);
                  flash("Tata letak widget disimpan.");
                }}
                className="flex-1 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90"
              >
                Simpan Layout
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* 4-Tab Quick Log Modal (10_Home_QuickLog_Modal.png) */}
      {quickModalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQuickModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Catat Cepat via Ciel"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[34rem] rounded-[1.5rem] bg-[var(--surface)] border border-[var(--border-default)] p-4 sm:p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--amber)]/70 shrink-0">
                  <img
                    src="/assets/ciel-avatar.png"
                    alt="Ciel"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold leading-tight text-[var(--text-primary)]">
                    Catat Cepat via Ciel
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Satu input natural — otomatis parse Kas Diablo, Kalori TKPI, Rokok, atau Tugas Kanban.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                aria-label="Tutup modal"
                className="w-7 h-7 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:border-[var(--amber)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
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
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    quickTab === t.id
                      ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                      : "bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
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
              <div className="space-y-1.5">
                <label
                  htmlFor="quick-log-textarea"
                  className="block text-[11px] font-medium text-[var(--text-muted)]"
                >
                  {quickTab === "kanban"
                    ? "Judul tugas & tenggat"
                    : quickTab === "habit"
                      ? "Catatan habit & tapering"
                      : "Nominal, makanan, dan keterangan bebas"}
                </label>
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--amber)]/75 focus-within:border-[var(--amber)] p-3 space-y-2">
                  <textarea
                    id="quick-log-textarea"
                    rows={2}
                    value={quickInput}
                    onChange={(e) => setQuickInput(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleQuickChat(e, quickInput);
                      }
                    }}
                    placeholder={
                      quickTab === "makan"
                        ? "Ketik makanan (mis: nasi 150g + ayam bakar dada) atau lampirkan foto..."
                        : quickTab === "kanban"
                          ? "Judul task Kantor / Project / Learn..."
                          : quickTab === "habit"
                            ? "Catatan craving atau check-in bersih hari ini..."
                            : "Makan siang ayam bakar dada + es teh tawar 25k pakai BNI, & kopi 15k ShopeePay"
                    }
                    className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none"
                  />
                  <div className="text-[11px] font-mono text-[var(--sage)]">
                    {quickPreview}
                  </div>
                </div>
              </div>

              {quickTab === "kas" ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    Sumber / Tujuan Dana (Diablo Wallets)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quickLogWalletOptions.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setQuickWallet(w)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                          quickWallet === w
                            ? "border-[var(--amber)] text-[var(--amber)] bg-[var(--amber-tint)]"
                            : "border-[var(--border-subtle)] bg-[var(--inset)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {quickTab === "habit" ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    Jenis Check-in Cepat
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "bab_clean", label: "BAB Tanpa HP Bersih" },
                        { id: "scroll_clean", label: "Scroll <30m Bersih" },
                        { id: "smoking_plus", label: "+1 Rokok Tapering" },
                        { id: "sleep_clean", label: "Tidur Tepat (<22:30)" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setQuickHabitKind(item.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                          quickHabitKind === item.id
                            ? "border-[var(--amber)] text-[var(--amber)] bg-[var(--amber-tint)]"
                            : "border-[var(--border-subtle)] bg-[var(--inset)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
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
                              : "border-[var(--border-subtle)] bg-[var(--inset)] text-[var(--text-secondary)]"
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

              {quickTab === "makan" || quickTab === "kas" ? (
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                      Lampiran Cepat (Foto Piring / Struk · Storage TG file_id 0 MB DB)
                    </span>
                    {quickImageB64 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickImageB64("");
                          setQuickImageLabel("");
                        }}
                        className="text-[10px] font-mono text-[var(--coral)] cursor-pointer hover:underline"
                      >
                        Hapus
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => plateFileInputRef.current?.click()}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-semibold cursor-pointer hover:border-[var(--amber)]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Foto Piring (TG file_id)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ocrFileInputRef.current?.click()}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer hover:border-[var(--amber)]"
                    >
                      <ScanLine className="w-3.5 h-3.5" />
                      <span>Scan Label Gizi Kemasan (OCR)</span>
                    </button>
                  </div>
                  {quickImageLabel ? (
                    <div className="text-[10px] font-mono text-[var(--sage)] truncate">
                      Terlampir: {quickImageLabel}
                    </div>
                  ) : null}
                  <input
                    ref={plateFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAttachFile(e, "plate")}
                  />
                  <input
                    ref={ocrFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAttachFile(e, "ocr")}
                  />
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-[var(--text-muted)]">
                  Tekan Ctrl+Enter untuk simpan cepat.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickModalOpen(false)}
                    className="px-4 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {sendingChat ? "Memproses..." : "Simpan Catatan"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
