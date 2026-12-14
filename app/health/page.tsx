"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookmarkPlus,
  Camera,
  Check,
  Flame,
  MessageSquare,
  Moon,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  Sun,
  Watch,
  X,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { showCielToast } from "@/components/CielToast";
import { EmptyState } from "@/components/EmptyState";
import { MiniRing, PaceRing } from "@/components/PaceRing";
import type { DashboardSnapshot, FoodLogRecord, SavedMealRecord } from "@/lib/types";

type HealthView = "overview" | "scanner" | "craving";
type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
type ClarificationChoice = "light" | "rich";

interface ScanResult {
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  hiddenCalorieQuestion?: string;
}

interface CareCheckItem {
  id: string;
  title: string;
  cadence: string;
  note: string;
  dueDate?: string;
  done: boolean;
  agendaId?: string;
}

const DEFAULT_CARE_ITEMS: CareCheckItem[] = [
  {
    id: "care_scaling",
    title: "Scaling Gigi (Dokter Gigi)",
    cadence: "Tiap 6 bulan",
    note: "Bersihkan karang gigi & cek kesehatan gusi (bisa pakai BPJS/klinik gigi terdekat).",
    done: false,
  },
  {
    id: "care_psikolog",
    title: "Konsultasi Psikolog / Konseling",
    cadence: "Sesuai kebutuhan",
    note: "Jika overwhelmed/burnout: catat 3 pemicu utama & kondisi tidur/emosi 2 minggu terakhir sebelum sesi.",
    done: false,
  },
  {
    id: "care_eye",
    title: "Cek Mata & Resep Kacamata",
    cadence: "Tiap 12 bulan",
    note: "Pastikan minus/silinder akurat untuk kerja depan layar seharian.",
    done: false,
  },
  {
    id: "care_mcu",
    title: "Medical Check-Up Dasar",
    cadence: "Tiap 12 bulan",
    note: "Cek tensi, gula darah puasa, kolesterol, dan asam urat.",
    done: false,
  },
  {
    id: "care_hygiene",
    title: "Ganti Sprei & Potong Kuku",
    cadence: "Mingguan",
    note: "Menjaga kulit wajah lebih bersih & tidur lebih nyenyak.",
    done: false,
  },
];

const DEFAULT_SCAN_PREVIEW: ScanResult = {
  title: "Nasi 150g + Ayam Bakar Dada + Tumis Kangkung + Es Teh Tawar",
  grams: 380,
  calories: 565,
  proteinG: 42,
  carbsG: 64,
  fatG: 14,
  fiberG: 6,
  hiddenCalorieQuestion:
    "Kangkungnya ditumis berminyak banget gak, dan es tehnya tawar atau manis?",
};

const CRAVING_TRIGGERS = [
  "Stres Kerja",
  "Bosan / Bengong",
  "Habis Makan",
  "Begadang > 23:00",
] as const;

const CRAVING_HEATMAP_21: Array<boolean | null> = [
  true, true, false, true, true, true, true,
  true, false, true, true, true, true, true,
  true, true, true, true, null, null, null,
];

const DEFAULT_BAB_14D = [
  true, true, false, true, true, true, true,
  false, true, true, true, true, false, true,
];
const DEFAULT_SCROLL_14D = [
  true, false, true, true, false, true, true,
  true, false, true, false, true, true, true,
];

const DEMO_WORKOUT: NonNullable<DashboardSnapshot["latestWorkout"]> = {
  id: "demo_wo_1",
  sportType: "Run",
  title: "Lari Pagi · Outdoor Run",
  durationSec: 1874,
  distanceKm: 5.2,
  avgHr: 152,
  caloriesBurned: 320,
  startedAt: "",
  source: "strava",
};

function formatCountdown(sec: number): string {
  const safe = Math.max(0, sec);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function formatWorkoutDurationAndPace(durationSec: number, distanceKm: number): string {
  const safeSec = Math.max(0, Math.round(durationSec));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  const durStr =
    hrs > 0
      ? `${hrs}j ${String(mins).padStart(2, "0")}m`
      : `${mins}m ${String(secs).padStart(2, "0")}s`;

  if (distanceKm <= 0 || safeSec <= 0) return durStr;
  const paceSec = Math.round(safeSec / distanceKm);
  const pMin = Math.floor(paceSec / 60);
  const pSec = String(paceSec % 60).padStart(2, "0");
  return `${durStr} (${pMin}'${pSec}")`;
}

function formatWorkoutTimeLabel(startedAt: string): string {
  if (!startedAt) return "Synced 06:42";
  const dt = new Date(startedAt);
  if (Number.isNaN(dt.getTime())) return "Synced";
  const hhmm = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
  return `Synced ${hhmm}`;
}

function formatWorkoutSourceBadge(source: string): string {
  const s = source.toLowerCase();
  if (s === "strava") return "Strava Live";
  if (s === "manual") return "Manual Log";
  if (s === "huawei" || s === "watch") return "Watch Fit 5";
  return source || "Synced";
}

function getTkpiBreakdown(
  preview: ScanResult,
  choice: ClarificationChoice
): Array<{ name: string; kcal: number }> {
  const lower = preview.title.toLowerCase();
  const extraOil = choice === "rich" ? 90 : 0;
  const extraDrink = choice === "rich" ? 60 : 0;

  if (lower.includes("ayam bakar") || preview.calories === 565) {
    return [
      { name: "Nasi Putih (1.5 centong / 150g)", kcal: 195 },
      { name: "Ayam Bakar Dada Tanpa Kulit", kcal: 245 },
      { name: "Tumis Kangkung + Sambal", kcal: 125 + extraOil },
      { name: choice === "rich" ? "Es Teh Manis (Gula)" : "Es Teh Tawar", kcal: extraDrink },
    ];
  }

  const proteinKcal = Math.round(preview.proteinG * 4);
  const carbsKcal = Math.round(preview.carbsG * 4) + extraDrink;
  const remaining = Math.max(0, preview.calories + extraOil + extraDrink - proteinKcal - carbsKcal);
  return [
    { name: `Komponen Utama (${preview.grams}g)`, kcal: carbsKcal },
    { name: `Sumber Protein (${preview.proteinG}g)`, kcal: proteinKcal },
    { name: choice === "rich" ? "Minyak / Saus / Gula Ekstra" : "Lemak & Serat Alami", kcal: remaining },
  ];
}

export default function HealthPage() {
  const [view, setView] = useState<HealthView>("overview");
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [selectedSlot, setSelectedSlot] = useState<MealSlot>("lunch");
  const [mealQuery, setMealQuery] = useState("Nasi 150g + Ayam Bakar Dada + Kangkung");
  const [scanImage, setScanImage] = useState("");
  const [scanMime, setScanMime] = useState("image/jpeg");
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<ScanResult>(DEFAULT_SCAN_PREVIEW);
  const [clarification, setClarification] = useState<ClarificationChoice>("light");

  const [cravingSec, setCravingSec] = useState(0);
  const [selectedTrigger, setSelectedTrigger] = useState<string>("Habis Makan");
  const [babCheckedToday, setBabCheckedToday] = useState(false);
  const [scrollCheckedToday, setScrollCheckedToday] = useState(false);
  const [sleepCheckedToday, setSleepCheckedToday] = useState(false);
  const [bedtimeInput, setBedtimeInput] = useState("22:30");
  const [nightFaceWash, setNightFaceWash] = useState(false);
  const [nightBrushTeeth, setNightBrushTeeth] = useState(false);
  const [sleepNoHp, setSleepNoHp] = useState(false);
  const [morningWorkoutDone, setMorningWorkoutDone] = useState(false);
  const [cravingHoldBonus, setCravingHoldBonus] = useState(0);
  const [careItems, setCareItems] = useState<CareCheckItem[]>(DEFAULT_CARE_ITEMS);
  const [careAdding, setCareAdding] = useState(false);
  const [careTitle, setCareTitle] = useState("");
  const [careCadence, setCareCadence] = useState("Rutin / Sekali");
  const [careDueDate, setCareDueDate] = useState("");
  const [careNote, setCareNote] = useState("");

  const [editingWeight, setEditingWeight] = useState(false);
  const [weightInput, setWeightInput] = useState("71.4");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [watchPresets, setWatchPresets] = useState<string[]>([
    "Sudah",
    "Aman",
    "Oke Ciel",
    "Minum +250ml",
  ]);
  const [newPresetInput, setNewPresetInput] = useState("");
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [loggingSavedMealId, setLoggingSavedMealId] = useState<string | null>(null);

  const [workoutFormOpen, setWorkoutFormOpen] = useState(false);
  const [woSportType, setWoSportType] = useState("Run");
  const [woTitle, setWoTitle] = useState("");
  const [woDurationMin, setWoDurationMin] = useState("30");
  const [woDistanceKm, setWoDistanceKm] = useState("3.5");
  const [woCaloriesBurned, setWoCaloriesBurned] = useState("250");
  const [woAvgHr, setWoAvgHr] = useState("145");
  const [savingWorkout, setSavingWorkout] = useState(false);
  const [testingWatchNotif, setTestingWatchNotif] = useState(false);

  const [wibDateLabel, setWibDateLabel] = useState("Hari Ini · WIB");
  const [notice, setNotice] = useState("");
  const scannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!notice) return;
    showCielToast({
      message: notice,
      tone: /gagal|error|habis|peringatan/i.test(notice) ? "coral" : "sage",
    });
  }, [notice]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Failed");
      const d = (await res.json()) as DashboardSnapshot;
      setSnap(d);
      setWeightInput(String(d.calories.weightKg));
      if (typeof d.habits.nightFaceWash === "boolean") {
        setNightFaceWash(d.habits.nightFaceWash);
      }
      if (typeof d.habits.nightBrushTeeth === "boolean") {
        setNightBrushTeeth(d.habits.nightBrushTeeth);
      }
      if (typeof d.habits.sleepNoHp === "boolean") {
        setSleepNoHp(d.habits.sleepNoHp);
      }
      if (typeof d.habits.morningWorkoutDone === "boolean") {
        setMorningWorkoutDone(d.habits.morningWorkoutDone);
      }
      if (d.habits.bedtimeHhmm) {
        setBedtimeInput(d.habits.bedtimeHhmm);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    setWibDateLabel(formatted);

    if (window.location.hash === "#craving") {
      setView("craving");
    } else if (window.location.hash === "#scanner") {
      setView("scanner");
    }

    try {
      const todayKey = `ciel_night_routine_${new Date().toISOString().slice(0, 10)}`;
      const savedNight = window.localStorage.getItem(todayKey);
      if (savedNight) {
        const parsed = JSON.parse(savedNight) as {
          face?: boolean;
          teeth?: boolean;
          noHp?: boolean;
          workout?: boolean;
          bedtime?: string;
          sleepOk?: boolean;
        };
        if (typeof parsed.face === "boolean") setNightFaceWash(parsed.face);
        if (typeof parsed.teeth === "boolean") setNightBrushTeeth(parsed.teeth);
        if (typeof parsed.noHp === "boolean") setSleepNoHp(parsed.noHp);
        if (typeof parsed.workout === "boolean") setMorningWorkoutDone(parsed.workout);
        if (typeof parsed.bedtime === "string" && parsed.bedtime) setBedtimeInput(parsed.bedtime);
        if (typeof parsed.sleepOk === "boolean") setSleepCheckedToday(parsed.sleepOk);
      }
      const savedCare = window.localStorage.getItem("ciel_care_items_v1");
      if (savedCare) {
        const parsedCare = JSON.parse(savedCare) as CareCheckItem[];
        if (Array.isArray(parsedCare) && parsedCare.length > 0) {
          setCareItems(parsedCare);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (cravingSec <= 0) return;
    const id = setInterval(() => {
      setCravingSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cravingSec]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setEditingWeight(false);
        setPresetsOpen(false);
        setWorkoutFormOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const clarificationDelta =
    clarification === "rich"
      ? { calories: 150, carbsG: 20, fatG: 10 }
      : { calories: 0, carbsG: 0, fatG: 0 };

  const effectivePreview: ScanResult = {
    ...scanPreview,
    calories: scanPreview.calories + clarificationDelta.calories,
    carbsG: Number((scanPreview.carbsG + clarificationDelta.carbsG).toFixed(1)),
    fatG: Number((scanPreview.fatG + clarificationDelta.fatG).toFixed(1)),
  };

  function handleImageSelected(file: File | undefined, isOcrLabel = false) {
    if (!file) return;
    setScanMime(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setScanImage(result);
      if (isOcrLabel) {
        setMealQuery("Tabel Gizi Kemasan (OCR)");
        void runScan(1, false, { text: "Tabel Gizi Kemasan (OCR)", image: result, mime: file.type || "image/jpeg" });
      }
    };
    reader.readAsDataURL(file);
  }

  function applyLoggedMealToState(meal: {
    id?: string;
    title: string;
    grams: number;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    source: string;
    slot: MealSlot;
    loggedAt?: string;
  }) {
    setSnap((prev) => {
      if (!prev) return prev;
      const nextCaloriesIn = prev.calories.caloriesIn + meal.calories;
      const newMeal: FoodLogRecord = {
        id: meal.id || `meal_${Date.now()}`,
        mealSlot: meal.slot,
        title: meal.title,
        grams: meal.grams,
        calories: meal.calories,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        fiberG: meal.fiberG,
        tkpiVerified: true,
        source: meal.source,
        loggedAt: meal.loggedAt || new Date().toISOString(),
      };
      return {
        ...prev,
        calories: {
          ...prev.calories,
          caloriesIn: nextCaloriesIn,
          proteinG: Math.round(prev.calories.proteinG + meal.proteinG),
          carbsG: Math.round(prev.calories.carbsG + meal.carbsG),
          fatG: Math.round(prev.calories.fatG + meal.fatG),
          fiberG: Math.round(prev.calories.fiberG + meal.fiberG),
          netDelta: nextCaloriesIn - (prev.calories.baselineTdee + prev.calories.stravaBurn),
        },
        mealsToday: [...prev.mealsToday, newMeal],
      };
    });
  }

  async function runScan(
    multiplier: 1 | 0.5,
    saveToLog: boolean,
    override?: { text?: string; image?: string; mime?: string }
  ) {
    setScanning(true);
    try {
      const textPayload = override?.text ?? mealQuery;
      const imgPayload = override?.image ?? scanImage;
      const mimePayload = override?.mime ?? scanMime;

      const res = await fetch("/api/scan-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textPayload,
          imageBase64: imgPayload || undefined,
          imageMimeType: mimePayload,
          mealSlot: selectedSlot,
          multiplier,
          saveToLog,
          byokGeminiKey: window.localStorage.getItem("ciel_byok_gemini") || undefined,
        }),
      });
      const json = (await res.json()) as {
        estimate?: ScanResult;
        softQuotaWarning?: string;
      };
      if (json.estimate) {
        setScanPreview(json.estimate);
        if (saveToLog) {
          const extraCal = multiplier === 1 ? clarificationDelta.calories : 0;
          const extraCarbs = multiplier === 1 ? clarificationDelta.carbsG : 0;
          const extraFat = multiplier === 1 ? clarificationDelta.fatG : 0;
          const loggedCal = json.estimate.calories + extraCal;
          applyLoggedMealToState({
            title: json.estimate.title,
            grams: json.estimate.grams,
            calories: loggedCal,
            proteinG: json.estimate.proteinG,
            carbsG: json.estimate.carbsG + extraCarbs,
            fatG: json.estimate.fatG + extraFat,
            fiberG: json.estimate.fiberG,
            source: imgPayload ? "scanner" : "web",
            slot: selectedSlot,
          });
          setNotice(
            `Dicatat (${selectedSlot}): ${json.estimate.title} (+${loggedCal} kcal · P ${json.estimate.proteinG}g)`
          );
        } else {
          setNotice(`Estimasi TKPI selesai: ${json.estimate.calories} kcal`);
        }
      }
      if (json.softQuotaWarning) setNotice(json.softQuotaWarning);
    } catch {
      setNotice("Gagal menghubungi scanner. Coba lagi sebentar.");
    } finally {
      setScanning(false);
    }
  }

  async function handleSaveFavorite(previewToSave: ScanResult = effectivePreview) {
    if (!snap || savingFavorite) return;
    const title = previewToSave.title.trim();
    const exists = snap.savedMeals.some(
      (m) => m.title.toLowerCase() === title.toLowerCase()
    );
    if (exists) {
      setNotice("Menu ini sudah tersimpan di Favorit (0 Token).");
      return;
    }
    setSavingFavorite(true);
    try {
      const res = await fetch("/api/saved-meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          calories: previewToSave.calories,
          proteinG: previewToSave.proteinG,
          carbsG: previewToSave.carbsG,
          fatG: previewToSave.fatG,
          fiberG: previewToSave.fiberG,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        savedMeal?: SavedMealRecord;
        error?: string;
      };
      if (!res.ok || !json.savedMeal) {
        setNotice(json.error || "Gagal menyimpan menu ke Favorit.");
        return;
      }
      const savedMeal = json.savedMeal;
      setSnap((prev) =>
        prev
          ? {
              ...prev,
              savedMeals: [savedMeal, ...prev.savedMeals],
            }
          : prev
      );
      setNotice(`"${savedMeal.title}" disimpan ke Favorit (0 Token AI).`);
    } catch {
      setNotice("Gagal menyimpan menu ke Favorit.");
    } finally {
      setSavingFavorite(false);
    }
  }

  async function handleOneTapSavedMeal(m: SavedMealRecord, logImmediately: boolean) {
    setMealQuery(m.title);
    setClarification("light");
    setScanPreview({
      title: m.title,
      grams: 320,
      calories: m.calories,
      proteinG: m.proteinG,
      carbsG: m.carbsG,
      fatG: m.fatG,
      fiberG: m.fiberG,
    });

    if (!logImmediately) {
      setNotice(`Menu favorit dimuat (0 Token AI): ${m.calories} kcal.`);
      return;
    }

    if (loggingSavedMealId) return;
    setLoggingSavedMealId(m.id);
    try {
      const res = await fetch("/api/saved-meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_saved_meal",
          savedMealId: m.id,
          mealSlot: selectedSlot,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        foodLog?: FoodLogRecord;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setNotice(json.error || "Gagal mencatat menu favorit.");
        return;
      }

      const logged = json.foodLog;
      applyLoggedMealToState({
        id: logged?.id,
        title: logged?.title ?? m.title,
        grams: logged?.grams ?? 320,
        calories: logged?.calories ?? m.calories,
        proteinG: logged?.proteinG ?? m.proteinG,
        carbsG: logged?.carbsG ?? m.carbsG,
        fatG: logged?.fatG ?? m.fatG,
        fiberG: logged?.fiberG ?? m.fiberG,
        source: logged?.source ?? "saved_meal",
        slot: logged?.mealSlot ?? selectedSlot,
        loggedAt: logged?.loggedAt,
      });
      setSnap((prev) =>
        prev
          ? {
              ...prev,
              savedMeals: prev.savedMeals.map((s) =>
                s.id === m.id ? { ...s, useCount: s.useCount + 1 } : s
              ),
            }
          : prev
      );
      setNotice(`Log 1x (0 Token): ${m.title} (+${logged?.calories ?? m.calories} kcal)`);
    } catch {
      setNotice("Gagal menghubungi server untuk Log 1x.");
    } finally {
      setLoggingSavedMealId(null);
    }
  }

  async function handleLogWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!snap || savingWorkout) return;
    const durationMin = Math.max(1, Number(woDurationMin) || 30);
    const distanceKm = Math.max(0, Number(woDistanceKm) || 0);
    const caloriesBurned = Math.max(1, Math.round(Number(woCaloriesBurned) || 250));
    const parsedHr = woAvgHr.trim() ? Math.round(Number(woAvgHr)) : null;
    const avgHr = parsedHr && parsedHr > 0 ? parsedHr : null;
    const title = woTitle.trim() || `${woSportType} · Watch Fit 5`;

    setSavingWorkout(true);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sportType: woSportType,
          title,
          durationMin,
          distanceKm,
          caloriesBurned,
          avgHr,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        workout?: NonNullable<DashboardSnapshot["latestWorkout"]>;
        error?: string;
      };
      if (!res.ok || !json.workout) {
        setNotice(json.error || "Gagal mencatat olahraga.");
        return;
      }
      const savedWorkout = json.workout;
      setSnap((prev) => {
        if (!prev) return prev;
        const nextStravaBurn = prev.calories.stravaBurn + savedWorkout.caloriesBurned;
        const nextNetDelta =
          prev.calories.caloriesIn - (prev.calories.baselineTdee + nextStravaBurn);
        return {
          ...prev,
          latestWorkout: savedWorkout,
          calories: {
            ...prev.calories,
            stravaBurn: nextStravaBurn,
            netDelta: nextNetDelta,
          },
        };
      });
      setWoTitle("");
      setWorkoutFormOpen(false);
      setNotice(
        `Olahraga dicatat: ${savedWorkout.title} (+${savedWorkout.caloriesBurned} kcal burn)`
      );
    } catch {
      setNotice("Gagal menghubungi server untuk mencatat olahraga.");
    } finally {
      setSavingWorkout(false);
    }
  }

  async function handleTestWatchNotif() {
    if (testingWatchNotif) return;
    setTestingWatchNotif(true);
    try {
      const res = await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "telegram" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      setNotice(
        json.message ||
          json.error ||
          (res.ok
            ? `Notif uji dikirim ke Huawei Watch Fit 5 (${watchPresets.slice(0, 2).join(" / ")})`
            : "Gagal mengirim notifikasi uji ke Telegram / Watch.")
      );
    } catch {
      setNotice("Gagal menghubungi server untuk uji kirim notif.");
    } finally {
      setTestingWatchNotif(false);
    }
  }

  async function addWater250() {
    if (!snap) return;
    setSnap({
      ...snap,
      calories: { ...snap.calories, waterMl: snap.calories.waterMl + 250 },
    });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "water_plus", waterMl: 250 }),
    }).catch(() => {});
    setNotice("+250 ml air minum dicatat (0 token).");
  }

  async function saveWeight(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weightInput);
    if (!w || !snap) return;
    setSnap({ ...snap, calories: { ...snap.calories, weightKg: w } });
    setEditingWeight(false);
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "body_metric", weightKg: w }),
    }).catch(() => {});
    setNotice(`Berat badan ${w} kg dicatat untuk kalibrasi Adaptive TDEE.`);
  }

  async function triggerCravingLog(startTimer: boolean, tag = "web_timer") {
    if (startTimer) setCravingSec(180);
    if (!startTimer) setCravingHoldBonus((c) => c + 1);
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "craving", triggerTag: tag }),
    }).catch(() => {});
    setNotice(
      startTimer
        ? "Timer distraksi 3 menit aktif — napas 4-4-6."
        : `Berhasil hold rokok (${tag})! Streak aman.`
    );
  }

  async function handleSmokingPlus() {
    if (!snap) return;
    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        smokingToday: snap.habits.smokingToday + 1,
      },
    });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "smoking_plus" }),
    }).catch(() => {});
    setNotice("Log +1 batang dicatat.");
  }

  async function handleScrollClean() {
    if (!snap) return;
    const base14d = snap.habits.scroll14d || DEFAULT_SCROLL_14D;
    const updated14d = [...base14d.slice(0, -1), true];
    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        scrollCleanDays: scrollCheckedToday
          ? snap.habits.scrollCleanDays
          : Math.min(7, snap.habits.scrollCleanDays + 1),
        scroll14d: updated14d,
      },
    });
    setScrollCheckedToday(true);
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "scroll_clean" }),
    }).catch(() => {});
    setNotice("Check-in Scroll < 30m dicatat.");
  }

  function saveLocalNightState(patch: {
    face?: boolean;
    teeth?: boolean;
    noHp?: boolean;
    workout?: boolean;
    bedtime?: string;
    sleepOk?: boolean;
  }) {
    try {
      const todayKey = `ciel_night_routine_${new Date().toISOString().slice(0, 10)}`;
      window.localStorage.setItem(
        todayKey,
        JSON.stringify({
          face: patch.face ?? nightFaceWash,
          teeth: patch.teeth ?? nightBrushTeeth,
          noHp: patch.noHp ?? sleepNoHp,
          workout: patch.workout ?? morningWorkoutDone,
          bedtime: patch.bedtime ?? bedtimeInput,
          sleepOk: patch.sleepOk ?? sleepCheckedToday,
        })
      );
    } catch {
      // ignore storage error
    }
  }

  async function handleBabClean() {
    if (!snap) return;
    const base14d = snap.habits.bab14d || DEFAULT_BAB_14D;
    const updated14d = [...base14d.slice(0, -1), true];
    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        babCleanDays: babCheckedToday
          ? snap.habits.babCleanDays
          : Math.min(7, snap.habits.babCleanDays + 1),
        bab14d: updated14d,
      },
    });
    setBabCheckedToday(true);
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bab_clean" }),
    }).catch(() => {});
    setNotice("Check-in bersih hari ini dicatat (BAB tanpa HP).");
  }

  async function handleSleepClean(customBedtime?: string) {
    const resolvedTime = customBedtime || bedtimeInput || "22:30";
    setBedtimeInput(resolvedTime);
    setSleepCheckedToday(true);
    saveLocalNightState({ bedtime: resolvedTime, sleepOk: true });
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "sleep_clean", bedtimeHhmm: resolvedTime }),
    }).catch(() => {});
    setNotice(`Jam tidur ${resolvedTime} WIB dicatat!`);
  }

  async function handleToggleDailyHabit(
    step: "face_wash_night" | "brush_teeth_night" | "sleep_no_hp" | "morning_workout"
  ) {
    const nextFace = step === "face_wash_night" ? !nightFaceWash : nightFaceWash;
    const nextTeeth = step === "brush_teeth_night" ? !nightBrushTeeth : nightBrushTeeth;
    const nextNoHp = step === "sleep_no_hp" ? !sleepNoHp : sleepNoHp;
    const nextWorkout = step === "morning_workout" ? !morningWorkoutDone : morningWorkoutDone;
    const completed =
      step === "face_wash_night"
        ? nextFace
        : step === "brush_teeth_night"
        ? nextTeeth
        : step === "sleep_no_hp"
        ? nextNoHp
        : nextWorkout;

    setNightFaceWash(nextFace);
    setNightBrushTeeth(nextTeeth);
    setSleepNoHp(nextNoHp);
    setMorningWorkoutDone(nextWorkout);
    saveLocalNightState({
      face: nextFace,
      teeth: nextTeeth,
      noHp: nextNoHp,
      workout: nextWorkout,
    });

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: step, completed }),
    }).catch(() => {});

    const labels: Record<typeof step, string> = {
      face_wash_night: "Cuci muka malam",
      brush_teeth_night: "Gosok gigi malam",
      sleep_no_hp: "Tidur tanpa bawa HP",
      morning_workout: "Olahraga pagi",
    };
    setNotice(
      completed ? `${labels[step]} tercatat!` : `${labels[step]} dibatalkan.`
    );
  }

  function persistCareItems(next: CareCheckItem[]) {
    setCareItems(next);
    try {
      window.localStorage.setItem("ciel_care_items_v1", JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  }

  async function handleToggleCareDone(id: string) {
    const target = careItems.find((it) => it.id === id);
    if (!target) return;
    const nextDone = !target.done;
    persistCareItems(careItems.map((it) => (it.id === id ? { ...it, done: nextDone } : it)));
    if (target.agendaId) {
      await fetch("/api/agendas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.agendaId, completed: nextDone }),
      }).catch(() => {});
    }
  }

  async function handleScheduleCareReminder(id: string, dateStr: string) {
    const target = careItems.find((it) => it.id === id);
    if (!target || !dateStr) return;
    let agendaId = target.agendaId;
    try {
      const res = await fetch("/api/agendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: target.title,
          tag: "Health",
          dueAt: `${dateStr}T09:00:00+07:00`,
          note: `${target.cadence}${target.note ? ` · ${target.note}` : ""}`,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { agenda?: { id?: string } };
        if (json.agenda?.id) agendaId = json.agenda.id;
      }
    } catch {
      // keep local schedule
    }
    persistCareItems(
      careItems.map((it) =>
        it.id === id ? { ...it, dueDate: dateStr, agendaId } : it
      )
    );
    setNotice(`Pengingat "${target.title}" dijadwalkan untuk ${dateStr}.`);
  }

  async function handleAddCareItem(e: React.FormEvent) {
    e.preventDefault();
    if (!careTitle.trim()) return;
    const newItem: CareCheckItem = {
      id: `care_${Date.now().toString(36)}`,
      title: careTitle.trim(),
      cadence: careCadence.trim() || "Rutin",
      note: careNote.trim(),
      dueDate: careDueDate || undefined,
      done: false,
    };
    if (careDueDate) {
      try {
        const res = await fetch("/api/agendas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: newItem.title,
            tag: "Health",
            dueAt: `${careDueDate}T09:00:00+07:00`,
            note: `${newItem.cadence}${newItem.note ? ` · ${newItem.note}` : ""}`,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { agenda?: { id?: string } };
          if (json.agenda?.id) newItem.agendaId = json.agenda.id;
        }
      } catch {
        // ignore network error
      }
    }
    persistCareItems([newItem, ...careItems]);
    setCareTitle("");
    setCareDueDate("");
    setCareNote("");
    setCareAdding(false);
    setNotice(`"${newItem.title}" ditambahkan ke daftar perawatan.`);
  }

  const smokingStreak =
    (snap?.habits.smokingStreakDays ??
      (snap ? (snap.habits.smokingToday <= snap.habits.smokingQuota ? 7 : 0) : 7)) +
    (cravingHoldBonus > 0 ? 0 : 0);
  const nightRoutineCount =
    (nightFaceWash ? 1 : 0) + (nightBrushTeeth ? 1 : 0) + (sleepNoHp ? 1 : 0);

  const babHeatmap = snap?.habits.bab14d || DEFAULT_BAB_14D;
  const scrollHeatmap = snap?.habits.scroll14d || DEFAULT_SCROLL_14D;

  const baselineTdee = snap?.calories.baselineTdee || 2050;
  const proteinTarget = snap?.calories.proteinTargetG || 135;
  const carbsTarget = Math.max(100, Math.floor((baselineTdee * 0.36) / 4));
  const fiberTarget = Math.max(25, Math.min(35, Math.round(baselineTdee / 68)));
  const fatTarget = Math.max(40, Math.round((baselineTdee * 0.28) / 9));

  const eatingDelta = snap ? snap.calories.caloriesIn - baselineTdee : -565;
  const activeWorkout = snap?.latestWorkout ?? DEMO_WORKOUT;

  return (
    <CielShell isDemo={snap?.isDemo}>
      {/* Compact Header */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className="md:hidden w-8 h-8 rounded-full object-cover border border-[var(--amber)] shrink-0"
          />
          <div>
            <h1 className="text-xl font-bold leading-tight tracking-tight">
              Habit &amp; Health Tracker
            </h1>
            <p className="md:hidden text-[11px] text-[var(--text-muted)]">
              Streak Habit · Rutinitas Malam · Calorie Report
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notice ? (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-[11px] font-medium max-w-xs truncate"
            >
              <span className="truncate">{notice}</span>
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Tutup notifikasi"
                className="shrink-0 hover:opacity-80 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : null}

          <div
            role="tablist"
            aria-label="Mode Tampilan Health"
            className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)]"
          >
            {(
              [
                { id: "overview", label: "Habit & Report" },
                { id: "scanner", label: "Catat Kalori" },
                { id: "craving", label: "/craving & Watch" },
              ] as const
            ).map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setView(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    active
                      ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <span className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--amber)] whitespace-nowrap">
            Target Cut · {baselineTdee.toLocaleString("id-ID")} kcal
          </span>
        </div>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 animate-pulse motion-reduce:animate-none">
          <div className="lg:col-span-8 space-y-3.5">
            <div className="h-52 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)]" />
            <div className="h-44 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)]" />
          </div>
          <div className="lg:col-span-4 h-96 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)]" />
        </div>
      ) : loadError || !snap ? (
        <div className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-6 flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="w-6 h-6 text-[var(--coral)]" />
          <div className="text-sm font-semibold">Gagal memuat data kesehatan</div>
          <button
            type="button"
            onClick={fetchDashboard}
            className="px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
          >
            Muat Ulang
          </button>
        </div>
      ) : view === "overview" ? (
        /* ==================== VIEW 1: HABIT TRACKER FIRST + CALORIE REPORT ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* LEFT 8 COLS: HABIT TRACKER & STREAKS */}
          <div className="lg:col-span-8 space-y-3.5">
            {/* Row 1: Core Habit & Streak Grid (Hold Rokok, Tidur & Tanpa HP, Rutinitas Malam, Olahraga Pagi & Habit) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* 1. Hold Rokok & Streak */}
              <section
                id="craving"
                className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-secondary)]">
                      Hold Rokok &amp; Craving
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums mt-0.5">
                      {snap.habits.smokingToday} / {snap.habits.smokingQuota}{" "}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        batang hari ini
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[11px] font-mono font-bold shrink-0">
                    <Flame className="w-3 h-3" />
                    <span>Streak {smokingStreak}h</span>
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: Math.max(4, snap.habits.smokingQuota) }, (_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full ${
                          i < snap.habits.smokingToday
                            ? "bg-[var(--coral)]"
                            : "bg-[var(--sage)]/60"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[var(--sage)]">
                      Hemat Rp {snap.habits.smokingSavedRp.toLocaleString("id-ID")}
                    </span>
                    {cravingHoldBonus > 0 ? (
                      <span className="text-[var(--amber)]">
                        +{cravingHoldBonus} hold menang hari ini
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => triggerCravingLog(true, "web_timer")}
                    className="flex-1 py-1.5 px-3 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-xs font-bold font-mono cursor-pointer hover:opacity-90"
                  >
                    {cravingSec > 0
                      ? `Tahan ${formatCountdown(cravingSec)}`
                      : "Hold 3 Menit"}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCravingLog(false, "hold_sukses")}
                    className="py-1.5 px-3 rounded-full bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)] text-xs font-semibold cursor-pointer"
                  >
                    +1 Hold
                  </button>
                  <button
                    type="button"
                    onClick={handleSmokingPlus}
                    className="py-1.5 px-2.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    +1 Batang
                  </button>
                </div>
              </section>

              {/* 2. Jam Tidur & Tidur Tanpa HP */}
              <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-secondary)]">
                      Jam Tidur &amp; Tanpa HP
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums mt-0.5">
                      {bedtimeInput || "22:30"} WIB ·{" "}
                      <span className="text-sm text-[var(--text-secondary)]">
                        {Math.floor(snap.habits.sleepMinutes / 60)}j {snap.habits.sleepMinutes % 60}m
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10.5px] font-mono text-[var(--amber)] shrink-0">
                    <Moon className="w-3 h-3" />
                    <span>22:30 WIB</span>
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="Catat jam tidur"
                      value={bedtimeInput}
                      onChange={(e) => setBedtimeInput(e.target.value)}
                      className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSleepClean(bedtimeInput)}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-xs font-semibold cursor-pointer hover:border-[var(--amber)]"
                    >
                      {sleepCheckedToday ? `Tercatat (${bedtimeInput})` : "Catat Jam Tidur"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleDailyHabit("sleep_no_hp")}
                    className={`w-full rounded-xl border px-3 py-1.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      sleepNoHp
                        ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-semibold"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
                    }`}
                  >
                    <span>Tidur tanpa bawa HP ke kasur</span>
                    <Check className={`w-3.5 h-3.5 ${sleepNoHp ? "opacity-100" : "opacity-25"}`} />
                  </button>
                </div>
              </section>

              {/* 3. Rutinitas Sebelum Tidur (Cuci Muka & Gosok Gigi) */}
              <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-secondary)]">
                      Rutinitas Sebelum Tidur
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Pengingat otomatis 22:00 &amp; 22:30 WIB via Push &amp; Telegram
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-bold shrink-0 ${
                      nightFaceWash && nightBrushTeeth
                        ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                        : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--amber)]"
                    }`}
                  >
                    {(nightFaceWash ? 1 : 0) + (nightBrushTeeth ? 1 : 0)}/2
                  </span>
                </div>

                <div className="space-y-2">
                  {[
                    {
                      key: "face_wash_night" as const,
                      label: "Cuci muka sebelum tidur",
                      done: nightFaceWash,
                    },
                    {
                      key: "brush_teeth_night" as const,
                      label: "Gosok gigi sebelum tidur",
                      done: nightBrushTeeth,
                    },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleDailyHabit(item.key)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        item.done
                          ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-semibold"
                          : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <Check
                        className={`w-4 h-4 shrink-0 ${
                          item.done ? "opacity-100" : "opacity-25"
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  Malam ini lengkap: {nightRoutineCount}/3 (Muka · Gigi · Tanpa HP)
                </div>
              </section>

              {/* 4. Olahraga Pagi & Habit Disiplin 14d */}
              <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-secondary)]">
                      Olahraga Pagi &amp; Habit 14d
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Watch Fit 5: {snap.calories.stravaBurn} kcal ·{" "}
                      {activeWorkout.distanceKm > 0
                        ? `${activeWorkout.distanceKm.toFixed(1)} km`
                        : activeWorkout.sportType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("craving")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10.5px] font-semibold text-[var(--amber)] cursor-pointer hover:border-[var(--amber)]"
                  >
                    <Sun className="w-3 h-3" />
                    <span>+ Workout</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleDailyHabit("morning_workout")}
                  className={`w-full rounded-xl border px-3 py-1.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    morningWorkoutDone
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)] font-semibold"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
                  }`}
                >
                  <span>Olahraga pagi / gerak hari ini</span>
                  <Check
                    className={`w-3.5 h-3.5 ${morningWorkoutDone ? "opacity-100" : "opacity-25"}`}
                  />
                </button>

                <div className="space-y-1.5">
                  {[
                    {
                      label: "BAB Tanpa HP",
                      days: babHeatmap,
                      score: `${snap.habits.babCleanDays}/7`,
                      done: babCheckedToday,
                      onTap: handleBabClean,
                    },
                    {
                      label: "Scroll < 30m",
                      days: scrollHeatmap,
                      score: `${snap.habits.scrollCleanDays}/7`,
                      done: scrollCheckedToday,
                      onTap: handleScrollClean,
                    },
                  ].map((h) => (
                    <div key={h.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={h.onTap}
                          className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer font-medium"
                        >
                          <Check
                            className={`w-3 h-3 ${
                              h.done ? "text-[var(--sage)]" : "text-[var(--text-muted)]"
                            }`}
                          />
                          <span>{h.label}</span>
                        </button>
                        <span className="font-mono font-bold">{h.score}</span>
                      </div>
                      <div className="grid grid-cols-14 gap-1">
                        {h.days.slice(0, 14).map((clean, idx) => (
                          <span
                            key={idx}
                            title={`${h.label} · Hari ${idx + 1}: ${clean ? "Bersih" : "Kambuh"}`}
                            className={`h-2.5 rounded-[2px] ${
                              clean
                                ? idx % 3 === 1
                                  ? "bg-[var(--tone-2)]"
                                  : "bg-[var(--amber)]"
                                : "bg-[var(--coral)]/75"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Row 4: Self-Care, Scaling Gigi & Jadwal Medis / Psikolog */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Self-Care, Gigi &amp; Jadwal Medis
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Checklist perawatan berkala (scaling, psikolog, mata, MCU) — jadwalkan tanggal untuk pengingat H-1 otomatis.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCareAdding((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--amber)]" />
                  <span>{careAdding ? "Tutup" : "Tambah Daftar"}</span>
                </button>
              </div>

              {careAdding ? (
                <form
                  onSubmit={handleAddCareItem}
                  className="rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
                >
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      Nama Perawatan / Janji
                    </label>
                    <input
                      type="text"
                      required
                      value={careTitle}
                      onChange={(e) => setCareTitle(e.target.value)}
                      placeholder="Contoh: Scaling Gigi Klinik X"
                      className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      Frekuensi / Catatan
                    </label>
                    <input
                      type="text"
                      value={careCadence}
                      onChange={(e) => setCareCadence(e.target.value)}
                      placeholder="Tiap 6 bulan"
                      className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      Tanggal Pengingat
                    </label>
                    <input
                      type="date"
                      value={careDueDate}
                      onChange={(e) => setCareDueDate(e.target.value)}
                      className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                  <div className="sm:col-span-12">
                    <input
                      type="text"
                      value={careNote}
                      onChange={(e) => setCareNote(e.target.value)}
                      placeholder="Catatan singkat opsional (mis. keluhan untuk psikolog atau lokasi klinik)"
                      className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </form>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {careItems.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                      item.done
                        ? "bg-[var(--sage-tint)]/45 border-[var(--sage-border)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCareDone(item.id)}
                        className="flex items-start gap-2 text-left cursor-pointer min-w-0 flex-1"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            item.done
                              ? "bg-[var(--sage)] border-[var(--sage)] text-white"
                              : "bg-[var(--surface)] border-[var(--border-default)]"
                          }`}
                        >
                          {item.done ? <Check className="w-3 h-3" /> : null}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold leading-snug ${
                              item.done
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                            {item.note || item.cadence}
                          </div>
                        </div>
                      </button>

                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono text-[var(--amber)] shrink-0">
                        {item.cadence}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                      <label className="inline-flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
                        <Bell className="w-3 h-3 text-[var(--amber)]" />
                        <span>Jadwal:</span>
                        <input
                          type="date"
                          aria-label={`Tanggal pengingat ${item.title}`}
                          value={item.dueDate || ""}
                          onChange={(e) => handleScheduleCareReminder(item.id, e.target.value)}
                          className="rounded-lg bg-[var(--surface)] border border-[var(--border-default)] px-1.5 py-0.5 text-[10.5px] font-mono text-[var(--text-primary)]"
                        />
                      </label>
                      {item.dueDate ? (
                        <span className="text-[10px] font-mono text-[var(--sage)]">
                          Reminder aktif
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT 4 COLS: CALORIE REPORT & BODY METRICS (Tanpa Meal Planner Clutter) */}
          <aside className="lg:col-span-4 space-y-3.5">
            {/* Calorie Report */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Calorie Report</h2>
                  <div className="text-[11px] text-[var(--text-muted)]">{wibDateLabel}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${
                    eatingDelta <= 0
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                      : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                  }`}
                >
                  {eatingDelta <= 0 ? `Defisit ${eatingDelta}` : `Surplus +${eatingDelta}`}
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <PaceRing
                  variant="segmented"
                  ratio={snap.calories.caloriesIn / Math.max(1, baselineTdee)}
                  size={98}
                  valueLabel={snap.calories.caloriesIn.toLocaleString("id-ID")}
                  subLabel="kcal masuk"
                />
                <div className="flex-1 space-y-1 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Target</span>
                    <span className="font-bold">{baselineTdee.toLocaleString("id-ID")} kcal</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Burn</span>
                    <span className="text-[var(--sage)] font-bold">-{snap.calories.stravaBurn} kcal</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1">
                    <span className="text-[var(--text-muted)]">Net</span>
                    <span className="text-[var(--amber)] font-bold">{snap.calories.netDelta} kcal</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {[
                  {
                    label: "Protein",
                    val: `${snap.calories.proteinG}/${proteinTarget}g`,
                    pct: Math.min(100, (snap.calories.proteinG / Math.max(1, proteinTarget)) * 100),
                    tone: "var(--tone-1)",
                  },
                  {
                    label: "Carbo",
                    val: `${snap.calories.carbsG}/${carbsTarget}g`,
                    pct: Math.min(100, (snap.calories.carbsG / carbsTarget) * 100),
                    tone: "var(--tone-2)",
                  },
                  {
                    label: "Fiber",
                    val: `${snap.calories.fiberG}/${fiberTarget}g`,
                    pct: Math.min(100, (snap.calories.fiberG / fiberTarget) * 100),
                    tone: "var(--tone-2)",
                  },
                  {
                    label: "Fat",
                    val: `${snap.calories.fatG}/${fatTarget}g`,
                    pct: Math.min(100, (snap.calories.fatG / fatTarget) * 100),
                    tone: "var(--tone-3)",
                  },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">{bar.label}</span>
                      <span className="font-mono font-semibold tabular-nums text-[var(--text-muted)]">
                        {bar.val} ({Math.round(bar.pct)}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
                        style={{ width: `${bar.pct}%`, backgroundColor: bar.tone }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Calorie Log + Link to Full Scanner */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runScan(1, true);
                }}
                className="pt-2 border-t border-[var(--border-subtle)] space-y-2"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    ref={scannerInputRef}
                    type="text"
                    value={mealQuery}
                    onChange={(e) => setMealQuery(e.target.value)}
                    placeholder="Catat makan cepat (mis. Nasi + Ayam)..."
                    aria-label="Catat kalori cepat"
                    className="flex-1 min-w-0 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  />
                  <button
                    type="submit"
                    disabled={scanning}
                    className="px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {scanning ? "..." : "Catat"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setView("scanner")}
                  className="w-full py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--amber)]" />
                  <span>Buka Scanner Foto &amp; Log Detail</span>
                </button>
              </form>
            </section>

            {/* Body & Hydration Compact Strip */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Body &amp; Hidrasi</h2>
                <button
                  type="button"
                  onClick={addWater250}
                  className="px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10.5px] font-bold text-[var(--amber)] cursor-pointer"
                >
                  +250ml Air
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                  <div className="text-[10px] text-[var(--text-muted)]">Air Minum</div>
                  <div className="text-xs font-bold font-mono mt-0.5">
                    {(snap.calories.waterMl / 1000).toFixed(2)}L
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingWeight((v) => !v)}
                  className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--amber-border)] p-2 cursor-pointer"
                >
                  <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-center gap-1">
                    <span>Berat</span>
                    <Pencil className="w-2.5 h-2.5" />
                  </div>
                  <div className="text-xs font-bold font-mono mt-0.5">
                    {snap.calories.weightKg} kg
                  </div>
                </button>
                <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                  <div className="text-[10px] text-[var(--text-muted)]">Perut</div>
                  <div className="text-xs font-bold font-mono mt-0.5">
                    {snap.calories.waistCm} cm
                  </div>
                </div>
              </div>
              {editingWeight ? (
                <form onSubmit={saveWeight} className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="30"
                    max="250"
                    autoFocus
                    aria-label="Input berat badan kg"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
                  >
                    Simpan
                  </button>
                </form>
              ) : null}
            </section>

            {/* Pengingat Otomatis Aktif */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <Bell className="w-3.5 h-3.5 text-[var(--amber)]" />
                <span>Pengingat Otomatis Aktif</span>
              </div>
              <div className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                <div className="flex justify-between">
                  <span>07:00 WIB</span>
                  <span className="text-[var(--text-primary)]">Olahraga pagi &amp; target</span>
                </div>
                <div className="flex justify-between">
                  <span>22:00 WIB</span>
                  <span className="text-[var(--text-primary)]">Cuci muka &amp; gosok gigi</span>
                </div>
                <div className="flex justify-between">
                  <span>22:30 WIB</span>
                  <span className="text-[var(--text-primary)]">Tidur tanpa HP &amp; jam tidur</span>
                </div>
                <div className="flex justify-between">
                  <span>H-1 09:00</span>
                  <span className="text-[var(--text-primary)]">Scaling / Psikolog / Medis</span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      ) : view === "scanner" ? (
        /* ==================== VIEW 2: SCANNER FLOW (14_Health_Scanner_Flow) ==================== */
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            4 Lapis: Foto/Caption &rarr; TKPI Kemenkes RI &rarr; Max 1 Hidden Calorie Check &rarr; Favorit 0 Token AI.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-stretch">
            {/* COL 1: LANGKAH 1 · INPUT */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10.5px] font-mono uppercase tracking-wide text-[var(--text-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                  LANGKAH 1 · INPUT
                </span>
                <h2 className="text-base font-bold">Foto Piring / Label Kemasan</h2>

                <div className="relative rounded-2xl overflow-hidden bg-[var(--inset)] h-40 border border-[var(--border-subtle)]">
                  <img
                    src={scanImage || "/assets/meal-indo-plate.png"}
                    alt="Foto piring makanan"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-[#15131a]/85 border border-[var(--amber-border)] text-[#ebd282] text-[10.5px] font-mono font-bold">
                    {scanning ? "Scanning..." : "Vision 1.2s"}
                  </span>
                  <label className="absolute bottom-2 left-2 right-2 py-1 px-2.5 rounded-xl bg-[#15131a]/80 backdrop-blur-sm text-white text-[11px] font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5 hover:bg-[#15131a]">
                    <Camera className="w-3 h-3" />
                    <span>{scanImage ? "Ganti Foto Piring" : "Upload Foto Piring"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageSelected(e.target.files?.[0], false)}
                    />
                  </label>
                </div>

                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                      Caption Opsional
                    </span>
                    <select
                      aria-label="Pilih waktu makan"
                      value={selectedSlot}
                      onChange={(e) => setSelectedSlot(e.target.value as MealSlot)}
                      className="rounded-lg bg-[var(--surface)] border border-[var(--border-default)] px-2 py-0.5 text-[10.5px] font-mono text-[var(--amber)] cursor-pointer"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="dinner">Dinner</option>
                      <option value="snack">Snack</option>
                    </select>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runScan(1, false);
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={mealQuery}
                      onChange={(e) => setMealQuery(e.target.value)}
                      placeholder="Nasi 1 centong, ayam dada bakar, es teh tawar 25k"
                      className="flex-1 min-w-0 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                    />
                    <button
                      type="submit"
                      disabled={scanning}
                      className="px-2.5 py-1 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {scanning ? "..." : "Scan"}
                    </button>
                  </form>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold">Favorit 1-Tap (0 Token AI)</div>
                  {snap.savedMeals.length === 0 ? (
                    <EmptyState
                      compact
                      title="Belum ada menu favorit"
                      description="Simpan hasil scan agar besok tinggal 1-tap Log 1x."
                    />
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {snap.savedMeals.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{m.title}</div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">
                              {m.calories} kcal · P {m.proteinG}g
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={loggingSavedMealId === m.id}
                            onClick={() => handleOneTapSavedMeal(m, true)}
                            className="px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer shrink-0 hover:opacity-90 disabled:opacity-60"
                          >
                            {loggingSavedMealId === m.id ? "..." : "Log 1x"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <label className="w-full py-2 px-3 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-center cursor-pointer flex items-center justify-center gap-1.5 hover:border-[var(--amber)]">
                <ScanLine className="w-3.5 h-3.5 text-[var(--amber)]" />
                <span>Scan Tabel Gizi Kemasan (OCR)</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageSelected(e.target.files?.[0], true)}
                />
              </label>
            </section>

            {/* COL 2: LANGKAH 2 · VALIDASI */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10.5px] font-mono uppercase tracking-wide text-[var(--text-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--coral)]" />
                  LANGKAH 2 · VALIDASI
                </span>
                <div>
                  <h2 className="text-base font-bold">Cek Kalori Tersembunyi</h2>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                    Maksimal hanya 1 pertanyaan klarifikasi bila ada komponen tinggi lemak/gula
                    tersembunyi.
                  </p>
                </div>

                {/* Ciel 1 Klarifikasi Cepat */}
                <div className="rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <img
                      src="/assets/ciel-avatar.png"
                      alt="Ciel"
                      className="w-6 h-6 rounded-full object-cover border border-[var(--amber)]"
                    />
                    <span className="text-xs font-bold text-[var(--amber)]">
                      Ciel · 1 Klarifikasi Cepat
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    &ldquo;
                    {scanPreview.hiddenCalorieQuestion ||
                      "Kangkungnya ditumis berminyak banget gak, dan es tehnya tawar atau manis?"}
                    &rdquo;
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setClarification("light")}
                      className={`w-full py-2 px-3 rounded-full text-xs cursor-pointer transition-colors ${
                        clarification === "light"
                          ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                          : "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium hover:border-[var(--amber)]"
                      }`}
                    >
                      Tumis ringan + Teh tawar (+0 kcal)
                    </button>
                    <button
                      type="button"
                      onClick={() => setClarification("rich")}
                      className={`w-full py-2 px-3 rounded-full text-xs cursor-pointer transition-colors ${
                        clarification === "rich"
                          ? "bg-[var(--amber)] text-[var(--amber-ink)] font-bold"
                          : "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium hover:border-[var(--amber)]"
                      }`}
                    >
                      Banyak minyak + Teh manis (+150 kcal)
                    </button>
                  </div>
                </div>
              </div>

              {/* Referensi Porsi TKPI Kemenkes RI */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Referensi Porsi TKPI Kemenkes RI</span>
                  <span className="text-[11px] font-mono font-bold text-[var(--amber)]">
                    {effectivePreview.calories} kcal
                  </span>
                </div>
                <div className="space-y-1.5">
                  {getTkpiBreakdown(scanPreview, clarification).map((item) => (
                    <div
                      key={item.name}
                      className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[var(--text-secondary)] truncate">{item.name}</span>
                      <span className="font-mono font-bold text-[var(--amber)] shrink-0">
                        {item.kcal} kcal
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[10.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)] leading-relaxed">
                  Cross-Log Finance terdeteksi: - Rp 25.000 otomatis di-link ke Diablo Finance BNI.
                </p>
              </div>
            </section>

            {/* COL 3: LANGKAH 3 · LOGGED */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10.5px] font-mono uppercase tracking-wide text-[var(--text-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                  LANGKAH 3 · LOGGED
                </span>
                <h2 className="text-base font-bold">Tercatat ke Health &amp; Kas!</h2>

                <div className="flex justify-center py-1">
                  <PaceRing
                    variant="segmented"
                    ratio={snap.calories.caloriesIn / Math.max(1, baselineTdee)}
                    size={118}
                    valueLabel={snap.calories.caloriesIn.toLocaleString("id-ID")}
                    subLabel={`kcal / ${baselineTdee.toLocaleString("id-ID")}`}
                  />
                </div>

                <div className="space-y-2">
                  {/* Protein Harian */}
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5 space-y-1.5">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Protein Harian (ISSN 1.9g/kg)
                    </div>
                    <div className="text-sm font-bold font-mono tabular-nums">
                      {snap.calories.proteinG} / {proteinTarget} g
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--tone-1)]"
                        style={{
                          width: `${Math.min(100, (snap.calories.proteinG / Math.max(1, proteinTarget)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Sisa Anggaran Kalori Malam */}
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5 space-y-1.5">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Sisa Anggaran Kalori Malam
                    </div>
                    <div className="text-sm font-bold font-mono tabular-nums">
                      {Math.max(0, baselineTdee - snap.calories.caloriesIn)} kcal tersisa
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--tone-2)]"
                        style={{
                          width: `${Math.min(100, Math.max(8, ((baselineTdee - snap.calories.caloriesIn) / Math.max(1, baselineTdee)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Cross-Log Kas Diablo */}
                  <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5 space-y-1.5">
                    <div className="text-[11px] text-[var(--text-muted)]">Cross-Log Kas Diablo</div>
                    <div className="text-sm font-bold font-mono tabular-nums">
                      Sisa Jatah Rp {snap.finance.safeToSpendDaily.toLocaleString("id-ID")}
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--tone-3)]"
                        style={{
                          width: `${Math.min(100, Math.max(10, 100 - snap.finance.usedPct))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => runScan(1, true)}
                  className="w-full py-2 px-3 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-xs font-bold hover:border-[var(--amber)] cursor-pointer disabled:opacity-60"
                >
                  Catat Scan ke Log ({effectivePreview.calories} kcal)
                </button>
                <button
                  type="button"
                  disabled={savingFavorite}
                  onClick={() => handleSaveFavorite(effectivePreview)}
                  className="w-full py-2 px-3 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold hover:border-[var(--amber)] cursor-pointer disabled:opacity-60"
                >
                  {savingFavorite
                    ? "Menyimpan ke Favorit..."
                    : "Simpan Menu Ini ke Favorit (0 Token)"}
                </button>

                <Link
                  href="/chat"
                  className="w-full py-2 px-3 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-xs font-semibold text-center flex items-center justify-center gap-1.5 hover:border-[var(--amber)]"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--amber)]" />
                  <span>Buka di #health Chat Ciel</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setView("overview")}
                  className="w-full py-2 px-3 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Overview</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* ==================== VIEW 3: /craving & WATCH (15_Health_Craving_Watch_Flow) ==================== */
        <div className="space-y-3">
          <div className="text-xs text-[var(--text-muted)]">
            Intervensi darurat anti-kambuh 3 menit + proteksi kalibrasi kalori smartwatch.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
            {/* LEFT: /craving · Timer Distraksi 3 Menit */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10.5px] font-mono uppercase tracking-wide text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--coral)]" />
                    TOMBOL DARURAT
                  </span>
                  <button
                    type="button"
                    onClick={() => setCravingSec((s) => (s > 0 ? 0 : 180))}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10.5px] font-mono text-[var(--text-secondary)] hover:border-[var(--amber)] cursor-pointer"
                  >
                    {cravingSec > 0 ? (
                      <>
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Timer</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 text-[var(--coral)]" />
                        <span>Mulai 03:00</span>
                      </>
                    )}
                  </button>
                </div>

                <h2 className="text-base font-bold">/craving · Timer Distraksi 3 Menit</h2>

                {/* Countdown Dial + Ciel Encouragement */}
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 flex flex-col sm:flex-row items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (cravingSec === 0) setCravingSec(180);
                    }}
                    title="Klik untuk mulai timer 3 menit"
                    className="shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  >
                    <PaceRing
                      variant="segmented"
                      ratio={cravingSec > 0 ? cravingSec / 180 : 1}
                      size={124}
                      valueLabel={cravingSec > 0 ? formatCountdown(cravingSec) : "03:00"}
                      subLabel="napas 4-4-6"
                    />
                  </button>

                  <div className="flex-1 space-y-2.5 min-w-0">
                    <div className="text-xs font-bold text-[var(--amber)]">
                      Ciel ({snap.user.stageMood === "tsundere" ? "Tsundere-Caring" : "Caring"}):
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      &ldquo;Tahan 3 menit aja! Dorongan nikotin memuncak cuma sebentar. Minum air
                      putih dingin sekarang, udah hemat Rp{" "}
                      {snap.habits.smokingSavedRp.toLocaleString("id-ID")} bulan ini lho!&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCravingSec(0);
                          void triggerCravingLog(false, selectedTrigger);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90"
                      >
                        Aku Menang (Log)
                      </button>
                      <Link
                        href="/chat"
                        className="px-3.5 py-1.5 rounded-full bg-[var(--elevated)] border border-[var(--border-default)] text-xs font-semibold hover:border-[var(--amber)]"
                      >
                        Buka #health Chat
                      </Link>
                    </div>
                  </div>
                </div>

                {/* 4 Selectable Trigger Pills */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold">Catat Pemicu Craving (Analisis Mingguan)</div>
                  <div className="grid grid-cols-2 gap-2">
                    {CRAVING_TRIGGERS.map((trig) => {
                      const active = selectedTrigger === trig;
                      return (
                        <button
                          key={trig}
                          type="button"
                          onClick={() => setSelectedTrigger(trig)}
                          className={`py-2 px-3 rounded-full text-xs transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--amber-tint)] border border-[var(--amber)] text-[var(--amber)] font-semibold"
                              : "bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                          }`}
                        >
                          {trig}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pola Jam Rawan & Aksi Fisik HP + 7x3 Heatmap */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
                <div className="text-xs font-bold">Pola Jam Rawan &amp; Aksi Fisik HP</div>
                <ul className="text-[11px] text-[var(--text-secondary)] space-y-1 list-disc pl-4">
                  <li>Jam rawan terbanyak: 22:00 - 23:30 (Habis Kerja + Scroll)</li>
                  <li>Digital Wellbeing otomatis Grayscale jam 22:30 WIB</li>
                  <li>
                    Aturan WC: HP wajib ditaruh di meja (Streak {snap.habits.babCleanDays}/7 hari
                    bersih)
                  </li>
                  <li>
                    Konversi tabungan rokok bulan ini: +Rp{" "}
                    {snap.habits.smokingSavedRp.toLocaleString("id-ID")} &rarr; Saqu Utama
                  </li>
                </ul>

                <div className="grid grid-cols-7 gap-1.5 max-w-[260px] pt-0.5">
                  {CRAVING_HEATMAP_21.map((win, idx) => (
                    <span
                      key={idx}
                      title={
                        win === null
                          ? `Slot ${idx + 1}: Mendatang`
                          : win
                            ? `Slot ${idx + 1}: Menang`
                            : `Slot ${idx + 1}: Kambuh`
                      }
                      className={`h-4 rounded ${
                        win === null
                          ? "bg-[var(--track-bg)]"
                          : win
                            ? idx % 4 === 1
                              ? "bg-[var(--tone-2)]"
                              : "bg-[var(--amber)]"
                            : "bg-[var(--coral)]/75"
                      }`}
                    />
                  ))}
                </div>

                <div className="text-[11px] text-[var(--text-muted)]">
                  Minggu ini: 18/21 slot menang · Tapering ke{" "}
                  {Math.max(1, snap.habits.smokingQuota - 1)} batang mulai Senin.
                </div>
              </div>
            </section>

            {/* RIGHT: Huawei Watch Fit 5 · Strava Webhook */}
            <section className="rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-[10.5px] font-mono uppercase tracking-wide text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />
                    HUAWEI WATCH FIT 5
                  </span>
                  <button
                    type="button"
                    onClick={() => setWorkoutFormOpen((v) => !v)}
                    aria-expanded={workoutFormOpen}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[10.5px] font-semibold text-[var(--amber)] hover:border-[var(--amber)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                  >
                    {workoutFormOpen ? <X className="w-3 h-3" /> : null}
                    <span>{workoutFormOpen ? "Batal" : "+ Log Olahraga"}</span>
                  </button>
                </div>
                <h2 className="text-base font-bold">Strava Webhook &amp; Bridge Kebiasaan</h2>

                {/* 2x2 Workout Stat Cards */}
                <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold min-w-0">
                      <Watch className="w-3.5 h-3.5 text-[var(--sage)] shrink-0" />
                      <span className="truncate">
                        {activeWorkout.title} ({formatWorkoutTimeLabel(activeWorkout.startedAt)})
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] text-[10.5px] font-mono shrink-0">
                      {formatWorkoutSourceBadge(activeWorkout.source)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        label: "Jarak Tempuh",
                        val:
                          activeWorkout.distanceKm > 0
                            ? `${activeWorkout.distanceKm.toFixed(2)} km`
                            : `0.00 km (${activeWorkout.sportType})`,
                      },
                      {
                        label: "Durasi & Pace",
                        val: formatWorkoutDurationAndPace(
                          activeWorkout.durationSec,
                          activeWorkout.distanceKm
                        ),
                      },
                      {
                        label: "Detak Jantung Avg",
                        val: activeWorkout.avgHr ? `${activeWorkout.avgHr} bpm` : "— bpm",
                      },
                      {
                        label: "Watch Burn (Info Saja)",
                        val: `${activeWorkout.caloriesBurned} kcal`,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-2.5"
                      >
                        <div className="text-[10.5px] text-[var(--text-muted)]">{stat.label}</div>
                        <div className="text-sm font-bold font-mono tabular-nums mt-0.5">
                          {stat.val}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {workoutFormOpen ? (
                  <form
                    onSubmit={handleLogWorkout}
                    className="rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--amber)]">
                        Log Olahraga Manual / Watch Fit 5
                      </span>
                      <button
                        type="button"
                        onClick={() => setWorkoutFormOpen(false)}
                        aria-label="Tutup form olahraga"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Jenis olahraga"
                        value={woSportType}
                        onChange={(e) => setWoSportType(e.target.value)}
                        className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                      >
                        <option value="Run">Run</option>
                        <option value="Walk">Walk</option>
                        <option value="Ride">Ride</option>
                        <option value="Strength">Strength</option>
                        <option value="Badminton">Badminton</option>
                        <option value="Swim">Swim</option>
                      </select>
                      <input
                        type="text"
                        value={woTitle}
                        onChange={(e) => setWoTitle(e.target.value)}
                        placeholder="Judul latihan (opsional)"
                        aria-label="Judul latihan"
                        className="flex-1 min-w-0 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1 text-xs focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="space-y-0.5">
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Durasi (mnt)
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="600"
                          required
                          value={woDurationMin}
                          onChange={(e) => setWoDurationMin(e.target.value)}
                          className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Jarak (km)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={woDistanceKm}
                          onChange={(e) => setWoDistanceKm(e.target.value)}
                          className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Kalori (kcal)
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="5000"
                          required
                          value={woCaloriesBurned}
                          onChange={(e) => setWoCaloriesBurned(e.target.value)}
                          className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Avg HR (bpm)
                        </span>
                        <input
                          type="number"
                          min="40"
                          max="230"
                          placeholder="145"
                          value={woAvgHr}
                          onChange={(e) => setWoAvgHr(e.target.value)}
                          className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2 py-1 text-xs font-mono focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setWorkoutFormOpen(false)}
                        className="px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer hover:border-[var(--amber)]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={savingWorkout}
                        className="px-3.5 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer hover:opacity-90 disabled:opacity-60"
                      >
                        {savingWorkout ? "Menyimpan..." : "Simpan Olahraga"}
                      </button>
                    </div>
                  </form>
                ) : null}

                {/* Kebijakan Medis Anti-Overestimate Smartwatch */}
                <div className="rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] p-3 space-y-1">
                  <div className="text-xs font-bold text-[var(--amber)]">
                    Kebijakan Medis Anti-Overestimate Smartwatch
                  </div>
                  <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                    Kajian klinis membuktikan kalori terbakar jam pintar sering overestimate
                    25&ndash;80%. Karena itu target makanmu tetap{" "}
                    {baselineTdee.toLocaleString("id-ID")} kcal dan TIDAK otomatis dinaikkan sebesar +
                    {snap.calories.stravaBurn} kcal agar progress cutting akurat.
                  </p>
                </div>
              </div>

              {/* Alur Interaksi Telegram dari Pergelangan Tangan */}
              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2.5">
                <div className="text-xs font-bold">
                  Alur Interaksi Telegram dari Pergelangan Tangan
                </div>
                <div className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  <p>
                    1. DIDUKUNG DI WATCH FIT 5: Terima notifikasi sholat, reminder minum/rokok,
                    serta balas 1-tap Quick Reply (&ldquo;{watchPresets[0] || "Sudah"}&rdquo;,
                    &ldquo;{watchPresets[1] || "Aman"}&rdquo;, Emoji, Keyboard mini).
                  </p>
                  <p>
                    2. BATASAN HARMONYOS: Gunakan quick-reply teks di jam atau ketik langsung lewat
                    Telegram HP saat ingin input detail ke Ciel.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={testingWatchNotif}
                    onClick={handleTestWatchNotif}
                    className="py-2 px-3 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>
                      {testingWatchNotif ? "Mengirim..." : "Uji Kirim Notif ke Jam"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetsOpen(true)}
                    className="py-2 px-3 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-xs font-semibold hover:border-[var(--amber)] cursor-pointer"
                  >
                    Kelola Preset Quick Reply
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Quick Reply Presets Modal (Escape-to-close) */}
      {presetsOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kelola Preset Quick Reply"
          onClick={() => setPresetsOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-default)] p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Preset Quick Reply Watch Fit 5</h3>
              <button
                type="button"
                onClick={() => setPresetsOpen(false)}
                aria-label="Tutup modal"
                className="w-7 h-7 rounded-full bg-[var(--inset)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {watchPresets.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] text-xs"
                >
                  <span>{p}</span>
                  <button
                    type="button"
                    onClick={() => setWatchPresets((prev) => prev.filter((item) => item !== p))}
                    aria-label={`Hapus ${p}`}
                    className="text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = newPresetInput.trim();
                if (!val) return;
                if (!watchPresets.includes(val)) {
                  setWatchPresets((prev) => [...prev, val]);
                }
                setNewPresetInput("");
                setNotice(`Preset "${val}" ditambahkan untuk Watch Fit 5.`);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newPresetInput}
                onChange={(e) => setNewPresetInput(e.target.value)}
                placeholder="Tambah quick reply..."
                className="flex-1 min-w-0 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
              >
                Tambah
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </CielShell>
  );
}
