"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import { CielShell } from "@/components/CielShell";
import { showCielToast } from "@/components/CielToast";
import { ScrollTabs } from "@/components/ScrollTabs";
import {
  HealthCaloriesTab,
} from "@/components/health/HealthCaloriesTab";
import {
  HealthChecklistTab,
  type QuickWorkoutInput,
} from "@/components/health/HealthChecklistTab";
import {
  type DayEditDraft,
  HealthReportTab,
} from "@/components/health/HealthReportTab";
import {
  type CareCheckItem,
  type ClarificationChoice,
  DEFAULT_BAB_14D,
  DEFAULT_CARE_ITEMS,
  DEFAULT_SCROLL_14D,
  type HealthView,
  type MealSlot,
  type ScanResult,
} from "@/components/health/health-utils";
import {
  buildDemoHealthHistory,
  computeHealthWeeklySummary,
  hasDayAnyHealthData,
  isBedtimeOnTime,
  shiftWibIsoDate,
} from "@/lib/health-report";
import { getWibParts } from "@/lib/time-theme";
import type {
  DashboardSnapshot,
  FoodLogRecord,
  HealthHistoryDay,
  HealthWeeklySummary,
  PrayerStatusItem,
  SavedMealRecord,
} from "@/lib/types";

export default function HealthPage() {
  const [todayIso] = useState<string>(() => getWibParts().isoDate);
  const [view, setView] = useState<HealthView>("overview");
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Today habits UI state (hydrated from dashboard snapshot)
  const [showPrayerStrip, setShowPrayerStrip] = useState(true);
  const [babCheckedToday, setBabCheckedToday] = useState(false);
  const [scrollCheckedToday, setScrollCheckedToday] = useState(false);
  const [sleepCheckedToday, setSleepCheckedToday] = useState(false);
  const [bedtimeInput, setBedtimeInput] = useState("22:30");
  const [nightFaceWash, setNightFaceWash] = useState(false);
  const [nightBrushTeeth, setNightBrushTeeth] = useState(false);
  const [sleepNoHp, setSleepNoHp] = useState(false);
  const [morningWorkoutDone, setMorningWorkoutDone] = useState(false);
  const [careItems, setCareItems] = useState<CareCheckItem[]>(DEFAULT_CARE_ITEMS);

  // Calories / Scanner state (empty bar + progressive preview)
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>("lunch");
  const [mealQuery, setMealQuery] = useState("");
  const [quickMealText, setQuickMealText] = useState("");
  const [quickMealBusy, setQuickMealBusy] = useState(false);
  const [scanImage, setScanImage] = useState("");
  const [scanMime, setScanMime] = useState("image/jpeg");
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<ScanResult | null>(null);
  const [clarification, setClarification] = useState<ClarificationChoice>("light");
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [loggingSavedMealId, setLoggingSavedMealId] = useState<string | null>(null);

  // Report & History state
  const [historyEndDate, setHistoryEndDate] = useState<string>(() => getWibParts().isoDate);
  const [historyDays, setHistoryDays] = useState<HealthHistoryDay[]>(() =>
    buildDemoHealthHistory(getWibParts().isoDate, 7)
  );
  const [historySummary, setHistorySummary] = useState<HealthWeeklySummary>(() =>
    computeHealthWeeklySummary(buildDemoHealthHistory(getWibParts().isoDate, 7))
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedReportDate, setSelectedReportDate] = useState<string>(
    () => getWibParts().isoDate
  );
  const selectedReportDateRef = useRef(selectedReportDate);
  selectedReportDateRef.current = selectedReportDate;
  const historyLoadedOnceRef = useRef(false);
  const [savingDay, setSavingDay] = useState(false);

  const [wibDateLabel, setWibDateLabel] = useState("Hari Ini · WIB");

  const toast = useCallback((message: string, tone: "sage" | "coral" | "amber" = "sage") => {
    showCielToast({ message, tone });
  }, []);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Failed");
      const d = (await res.json()) as DashboardSnapshot;
      setSnap(d);
      setBabCheckedToday(Boolean(d.habits.bab14d?.at(-1)));
      setScrollCheckedToday(Boolean(d.habits.scroll14d?.at(-1)));
      setNightFaceWash(Boolean(d.habits.nightFaceWash));
      setNightBrushTeeth(Boolean(d.habits.nightBrushTeeth));
      setSleepNoHp(Boolean(d.habits.sleepNoHp));
      setMorningWorkoutDone(Boolean(d.habits.morningWorkoutDone));
      if (d.habits.bedtimeHhmm) {
        setBedtimeInput(d.habits.bedtimeHhmm);
      }
      setSleepCheckedToday(d.habits.sleepMinutes > 0 || Boolean(d.habits.bedtimeHhmm));
    } catch {
      if (!silent) setLoadError(true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(
    async (endDate: string, preserveSelection = true) => {
      setHistoryLoading(true);
      try {
        const res = await fetch(
          `/api/health/history?end=${encodeURIComponent(endDate)}&days=7`
        );
        if (!res.ok) throw new Error("Failed");
        const json = (await res.json()) as {
          days?: HealthHistoryDay[];
          summary?: HealthWeeklySummary;
        };
        if (Array.isArray(json.days) && json.days.length > 0) {
          historyLoadedOnceRef.current = true;
          setHistoryDays(json.days);
          setHistorySummary(
            json.summary ?? computeHealthWeeklySummary(json.days)
          );
          if (
            !preserveSelection ||
            !json.days.some((d) => d.date === selectedReportDateRef.current)
          ) {
            setSelectedReportDate(json.days[0].date);
          }
        }
      } catch {
        // Keep current client state cleanly if transient error occurs
      } finally {
        setHistoryLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchDashboard(false);
    void fetchHistory(todayIso, true);
  }, [fetchDashboard, fetchHistory, todayIso]);

  useEffect(() => {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    setWibDateLabel(formatted);

    if (window.location.hash === "#scanner") {
      setView("calories");
    } else if (window.location.hash === "#report") {
      setView("report");
    } else if (window.location.hash === "#craving") {
      setView("overview");
    }

    try {
      const savedPrayerPref = window.localStorage.getItem("ciel_health_show_prayer_v1");
      if (savedPrayerPref === "0") setShowPrayerStrip(false);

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

  function updateHistoryDaysClient(
    updater: (prevDays: HealthHistoryDay[]) => HealthHistoryDay[]
  ) {
    setHistoryDays((prev) => {
      const next = updater(prev);
      setHistorySummary(computeHealthWeeklySummary(next));
      return next;
    });
  }

  function syncTodayHistoryPatch(
    patchFn: (day: HealthHistoryDay) => Omit<HealthHistoryDay, "hasAnyData">
  ) {
    updateHistoryDaysClient((prev) =>
      prev.map((day) => {
        if (day.date !== todayIso) return day;
        const patched = patchFn(day);
        return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
      })
    );
  }

  function handleToggleShowPrayer() {
    setShowPrayerStrip((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("ciel_health_show_prayer_v1", next ? "1" : "0");
      } catch {
        // ignore storage error
      }
      return next;
    });
  }

  async function handleSmokingAdjust(delta: -1 | 1) {
    if (!snap) return;
    const nextSmoking = Math.max(0, snap.habits.smokingToday + delta);
    if (nextSmoking === snap.habits.smokingToday) return;

    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        smokingToday: nextSmoking,
      },
    });
    syncTodayHistoryPatch((d) => ({ ...d, smokingCount: nextSmoking }));

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "smoking_plus", countDelta: delta }),
    }).catch(() => {});

    if (nextSmoking > snap.habits.smokingQuota) {
      toast(
        `OVER +${nextSmoking - snap.habits.smokingQuota} btg (${nextSmoking}/${snap.habits.smokingQuota})`,
        "coral"
      );
    } else {
      toast(
        delta > 0
          ? `Rokok dicatat (${nextSmoking}/${snap.habits.smokingQuota} btg).`
          : `Rokok dikurangi jadi ${nextSmoking}/${snap.habits.smokingQuota} btg.`
      );
    }
  }

  async function handleTogglePrayer(prayer: PrayerStatusItem) {
    if (!snap) return;
    const nextVal = !prayer.checkedIn;
    const nextPrayers = snap.habits.prayers.map((p) =>
      p.name === prayer.name ? { ...p, checkedIn: nextVal } : p
    );
    setSnap({
      ...snap,
      habits: { ...snap.habits, prayers: nextPrayers },
    });
    syncTodayHistoryPatch((d) => ({ ...d, prayers: nextPrayers }));

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "prayer",
        prayerName: prayer.name,
        checkedIn: nextVal,
      }),
    }).catch(() => {});
  }

  async function handleToggleBabClean() {
    if (!snap) return;
    const nextVal = !babCheckedToday;
    const base14d = snap.habits.bab14d || DEFAULT_BAB_14D;
    const updated14d = [...base14d.slice(0, -1), nextVal];
    setBabCheckedToday(nextVal);
    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        babCleanDays: updated14d.slice(-7).filter(Boolean).length,
        bab14d: updated14d,
      },
    });
    syncTodayHistoryPatch((d) => ({
      ...d,
      habits: { ...d.habits, babClean: nextVal },
    }));

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bab_clean", completed: nextVal }),
    }).catch(() => {});
    toast(nextVal ? "BAB tanpa HP dicatat." : "Checklist BAB tanpa HP dibatalkan.");
  }

  async function handleToggleScrollClean() {
    if (!snap) return;
    const nextVal = !scrollCheckedToday;
    const base14d = snap.habits.scroll14d || DEFAULT_SCROLL_14D;
    const updated14d = [...base14d.slice(0, -1), nextVal];
    setScrollCheckedToday(nextVal);
    setSnap({
      ...snap,
      habits: {
        ...snap.habits,
        scrollCleanDays: updated14d.slice(-7).filter(Boolean).length,
        scroll14d: updated14d,
      },
    });
    syncTodayHistoryPatch((d) => ({
      ...d,
      habits: { ...d.habits, scrollClean: nextVal },
    }));

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "scroll_clean", completed: nextVal }),
    }).catch(() => {});
    toast(nextVal ? "Scroll < 30m dicatat." : "Checklist Scroll < 30m dibatalkan.");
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
    syncTodayHistoryPatch((d) => ({
      ...d,
      habits: {
        ...d.habits,
        nightFaceWash: nextFace,
        nightBrushTeeth: nextTeeth,
        sleepNoHp: nextNoHp,
        morningWorkoutDone: nextWorkout,
      },
    }));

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
    toast(completed ? `${labels[step]} selesai.` : `${labels[step]} dibatalkan.`);
  }

  async function handleSaveSleepClean() {
    const resolvedTime = bedtimeInput || "22:30";
    setBedtimeInput(resolvedTime);
    setSleepCheckedToday(true);
    setSnap((prev) =>
      prev
        ? {
            ...prev,
            habits: {
              ...prev.habits,
              bedtimeHhmm: resolvedTime,
              sleepMinutes: Math.max(prev.habits.sleepMinutes || 0, 420),
            },
          }
        : prev
    );
    syncTodayHistoryPatch((d) => ({
      ...d,
      bedtimeHhmm: resolvedTime,
      sleepMinutes: Math.max(d.sleepMinutes || 0, 420),
    }));

    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "sleep_clean", bedtimeHhmm: resolvedTime }),
    }).catch(() => {});
    toast(`Jam tidur ${resolvedTime} WIB dicatat.`);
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
      const json = (await res.json()) as { agenda?: { id?: string } };
      if (json.agenda?.id) agendaId = json.agenda.id;
    } catch {
      // save locally even on offline demo
    }
    persistCareItems(
      careItems.map((it) =>
        it.id === id ? { ...it, dueDate: dateStr, agendaId } : it
      )
    );
    toast(`Pengingat H-1 dijadwalkan untuk ${dateStr}.`);
  }

  async function handleAddCareItem(input: {
    title: string;
    cadence: string;
    dueDate: string;
    note: string;
  }): Promise<boolean> {
    let agendaId: string | undefined;
    if (input.dueDate) {
      try {
        const res = await fetch("/api/agendas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: input.title,
            tag: "Health",
            dueAt: `${input.dueDate}T09:00:00+07:00`,
            note: `${input.cadence}${input.note ? ` · ${input.note}` : ""}`,
          }),
        });
        const json = (await res.json()) as { agenda?: { id?: string } };
        agendaId = json.agenda?.id;
      } catch {
        // ignore offline fallback
      }
    }
    const nextItem: CareCheckItem = {
      id: `care_${Date.now()}`,
      title: input.title,
      cadence: input.cadence,
      dueDate: input.dueDate || undefined,
      note: input.note || "Checklist berkala pribadi.",
      done: false,
      agendaId,
    };
    persistCareItems([nextItem, ...careItems]);
    toast(`"${input.title}" ditambahkan ke checklist berkala.`);
    return true;
  }

  async function handleSubmitWorkout(
    date: string,
    input: QuickWorkoutInput
  ): Promise<boolean> {
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sportType: input.sportType,
          title: input.title,
          durationMin: input.durationMin,
          distanceKm: input.distanceKm,
          caloriesBurned: input.caloriesBurned,
          avgHr: input.avgHr,
          date,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        workout?: NonNullable<DashboardSnapshot["latestWorkout"]>;
        error?: string;
      };
      if (!res.ok || !json.workout) {
        toast(json.error || "Gagal mencatat olahraga.", "coral");
        return false;
      }
      const savedWorkout = json.workout;
      if (date === todayIso) {
        setSnap((prev) => {
          if (!prev) return prev;
          const nextBurn = prev.calories.stravaBurn + savedWorkout.caloriesBurned;
          return {
            ...prev,
            latestWorkout: savedWorkout,
            calories: {
              ...prev.calories,
              stravaBurn: nextBurn,
              netDelta:
                prev.calories.caloriesIn - (prev.calories.baselineTdee + nextBurn),
            },
          };
        });
      }
      updateHistoryDaysClient((prev) =>
        prev.map((d) => {
          if (d.date !== date) return d;
          const patched = {
            ...d,
            workoutCount: d.workoutCount + 1,
            workoutMinutes: d.workoutMinutes + Math.round(savedWorkout.durationSec / 60),
            workoutCalories: d.workoutCalories + savedWorkout.caloriesBurned,
          };
          return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
        })
      );
      toast(`Olahraga dicatat: ${savedWorkout.title} (+${savedWorkout.caloriesBurned} kcal)`);
      return true;
    } catch {
      toast("Gagal mencatat olahraga.", "coral");
      return false;
    }
  }

  async function handleAddWater250() {
    if (!snap) return;
    const nextWater = snap.calories.waterMl + 250;
    setSnap({ ...snap, calories: { ...snap.calories, waterMl: nextWater } });
    syncTodayHistoryPatch((d) => ({ ...d, waterMl: nextWater }));
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "water_plus", waterMl: 250 }),
    }).catch(() => {});
    toast("+250 ml air minum dicatat.");
  }

  async function handleSaveWeight(w: number) {
    if (!snap) return;
    setSnap({ ...snap, calories: { ...snap.calories, weightKg: w } });
    syncTodayHistoryPatch((d) => ({ ...d, weightKg: w }));
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "body_metric", weightKg: w }),
    }).catch(() => {});
    toast(`Berat badan ${w} kg dicatat.`);
  }

  function applyLoggedMealToState(meal: FoodLogRecord, targetDate = todayIso) {
    if (targetDate === todayIso) {
      setSnap((prev) => {
        if (!prev) return prev;
        const nextCaloriesIn = prev.calories.caloriesIn + meal.calories;
        return {
          ...prev,
          calories: {
            ...prev.calories,
            caloriesIn: nextCaloriesIn,
            proteinG: Math.round(prev.calories.proteinG + meal.proteinG),
            carbsG: Math.round(prev.calories.carbsG + meal.carbsG),
            fatG: Math.round(prev.calories.fatG + meal.fatG),
            fiberG: Math.round(prev.calories.fiberG + meal.fiberG),
            netDelta:
              nextCaloriesIn - (prev.calories.baselineTdee + prev.calories.stravaBurn),
          },
          mealsToday: [...prev.mealsToday, meal],
        };
      });
    }

    updateHistoryDaysClient((prev) =>
      prev.map((d) => {
        if (d.date !== targetDate) return d;
        const nextMeals = [...d.meals, meal];
        const patched = {
          ...d,
          meals: nextMeals,
          caloriesIn: nextMeals.reduce((acc, m) => acc + m.calories, 0),
          proteinG: Math.round(nextMeals.reduce((acc, m) => acc + m.proteinG, 0)),
          carbsG: Math.round(nextMeals.reduce((acc, m) => acc + m.carbsG, 0)),
          fatG: Math.round(nextMeals.reduce((acc, m) => acc + m.fatG, 0)),
        };
        return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
      })
    );
  }

  function handleImageSelected(file: File | undefined, isOcrLabel = false) {
    if (!file) return;
    const mime = file.type || "image/jpeg";
    setScanMime(mime);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setScanImage(result);
      if (isOcrLabel) {
        setMealQuery("Tabel Gizi Kemasan (OCR)");
        void runScan(1, false, {
          text: "Tabel Gizi Kemasan (OCR)",
          image: result,
          mime,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  async function runScan(
    multiplier: 1 | 0.5,
    saveToLog: boolean,
    override?: { text?: string; image?: string; mime?: string; slot?: MealSlot }
  ) {
    const textPayload = (override?.text ?? mealQuery).trim();
    const imgPayload = override?.image ?? scanImage;
    const mimePayload = override?.mime ?? scanMime;
    const slotPayload = override?.slot ?? selectedSlot;
    if (!textPayload && !imgPayload) return;

    setScanning(true);
    try {
      const res = await fetch("/api/scan-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textPayload,
          imageBase64: imgPayload || undefined,
          imageMimeType: mimePayload,
          mealSlot: slotPayload,
          multiplier,
          saveToLog,
          byokGeminiKey: window.localStorage.getItem("ciel_byok_gemini") || undefined,
        }),
      });
      const json = (await res.json()) as {
        estimate?: ScanResult;
        foodLogId?: string;
        softQuotaWarning?: string;
      };
      if (json.estimate) {
        const clarificationDelta =
          clarification === "rich" && multiplier === 1
            ? { calories: 150, carbsG: 20, fatG: 10 }
            : { calories: 0, carbsG: 0, fatG: 0 };

        if (saveToLog) {
          const loggedMeal: FoodLogRecord = {
            id: json.foodLogId || `meal_${Date.now()}`,
            mealSlot: slotPayload,
            title: json.estimate.title,
            grams: json.estimate.grams,
            calories: json.estimate.calories + clarificationDelta.calories,
            proteinG: json.estimate.proteinG,
            carbsG: json.estimate.carbsG + clarificationDelta.carbsG,
            fatG: json.estimate.fatG + clarificationDelta.fatG,
            fiberG: json.estimate.fiberG,
            tkpiVerified: true,
            source: imgPayload ? "scanner" : "web",
            loggedAt: new Date().toISOString(),
          };
          applyLoggedMealToState(loggedMeal, todayIso);
          setMealQuery("");
          setScanImage("");
          setScanPreview(null);
          toast(
            `Dicatat: ${loggedMeal.title} (+${loggedMeal.calories} kcal · P ${loggedMeal.proteinG}g)`
          );
        } else {
          setScanPreview(json.estimate);
          toast(`Estimasi TKPI: ${json.estimate.calories} kcal`);
        }
      }
      if (json.softQuotaWarning) toast(json.softQuotaWarning, "amber");
    } catch {
      toast("Gagal menghubungi estimator nutrisi.", "coral");
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmitQuickMeal() {
    const q = quickMealText.trim();
    if (!q || quickMealBusy) return;
    setQuickMealBusy(true);
    try {
      await runScan(1, true, { text: q, image: "", slot: "lunch" });
      setQuickMealText("");
    } finally {
      setQuickMealBusy(false);
    }
  }

  async function handleSaveFavorite(previewToSave: {
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }) {
    if (!snap || savingFavorite) return;
    const title = previewToSave.title.trim();
    if (snap.savedMeals.some((m) => m.title.toLowerCase() === title.toLowerCase())) {
      toast("Menu ini sudah ada di Favorit.");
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
      const json = (await res.json()) as { savedMeal?: SavedMealRecord; error?: string };
      if (!res.ok || !json.savedMeal) {
        toast(json.error || "Gagal menyimpan menu favorit.", "coral");
        return;
      }
      const savedMeal = json.savedMeal;
      setSnap((prev) =>
        prev ? { ...prev, savedMeals: [savedMeal, ...prev.savedMeals] } : prev
      );
      toast(`"${savedMeal.title}" disimpan ke Favorit (0 Token).`);
    } catch {
      toast("Gagal menyimpan menu favorit.", "coral");
    } finally {
      setSavingFavorite(false);
    }
  }

  async function handleOneTapSavedMeal(m: SavedMealRecord, logImmediately: boolean) {
    if (!logImmediately) {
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
      toast(`Menu favorit dimuat (${m.calories} kcal).`);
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
        toast(json.error || "Gagal mencatat menu favorit.", "coral");
        return;
      }

      const logged: FoodLogRecord = json.foodLog ?? {
        id: `meal_${Date.now()}`,
        mealSlot: selectedSlot,
        title: m.title,
        grams: 320,
        calories: m.calories,
        proteinG: m.proteinG,
        carbsG: m.carbsG,
        fatG: m.fatG,
        fiberG: m.fiberG,
        tkpiVerified: true,
        source: "saved_meal",
        loggedAt: new Date().toISOString(),
      };
      applyLoggedMealToState(logged, todayIso);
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
      toast(`Log 1x: ${m.title} (+${logged.calories} kcal)`);
    } catch {
      toast("Gagal mencatat menu favorit.", "coral");
    } finally {
      setLoggingSavedMealId(null);
    }
  }

  async function handleHalveFoodLog(foodId: string) {
    const res = await fetch("/api/health/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "halve_food", foodId }),
    }).catch(() => null);
    if (!res?.ok) {
      toast("Gagal memperbarui porsi makan.", "coral");
      return;
    }

    const halveMeal = (m: FoodLogRecord): FoodLogRecord =>
      m.id === foodId
        ? {
            ...m,
            title: m.title.includes("(1/2 porsi)") ? m.title : `${m.title} (1/2 porsi)`,
            grams: Number((m.grams / 2).toFixed(1)),
            calories: Math.max(1, Math.round(m.calories / 2)),
            proteinG: Number((m.proteinG / 2).toFixed(1)),
            carbsG: Number((m.carbsG / 2).toFixed(1)),
            fatG: Number((m.fatG / 2).toFixed(1)),
            fiberG: Number((m.fiberG / 2).toFixed(1)),
          }
        : m;

    setSnap((prev) => {
      if (!prev || !prev.mealsToday.some((m) => m.id === foodId)) return prev;
      const nextMeals = prev.mealsToday.map(halveMeal);
      const caloriesIn = nextMeals.reduce((a, m) => a + m.calories, 0);
      return {
        ...prev,
        calories: {
          ...prev.calories,
          caloriesIn,
          proteinG: Math.round(nextMeals.reduce((a, m) => a + m.proteinG, 0)),
          carbsG: Math.round(nextMeals.reduce((a, m) => a + m.carbsG, 0)),
          fatG: Math.round(nextMeals.reduce((a, m) => a + m.fatG, 0)),
          fiberG: Math.round(nextMeals.reduce((a, m) => a + m.fiberG, 0)),
          netDelta: caloriesIn - (prev.calories.baselineTdee + prev.calories.stravaBurn),
        },
        mealsToday: nextMeals,
      };
    });

    updateHistoryDaysClient((prev) =>
      prev.map((d) => {
        if (!d.meals.some((m) => m.id === foodId)) return d;
        const nextMeals = d.meals.map(halveMeal);
        const patched = {
          ...d,
          meals: nextMeals,
          caloriesIn: nextMeals.reduce((a, m) => a + m.calories, 0),
          proteinG: Math.round(nextMeals.reduce((a, m) => a + m.proteinG, 0)),
          carbsG: Math.round(nextMeals.reduce((a, m) => a + m.carbsG, 0)),
          fatG: Math.round(nextMeals.reduce((a, m) => a + m.fatG, 0)),
        };
        return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
      })
    );
    toast("Porsi makanan diubah menjadi 1/2 porsi.");
  }

  async function handleDeleteFoodLog(foodId: string) {
    const res = await fetch("/api/health/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_food", foodId }),
    }).catch(() => null);
    if (!res?.ok) {
      toast("Gagal menghapus catatan makanan.", "coral");
      return;
    }

    setSnap((prev) => {
      if (!prev || !prev.mealsToday.some((m) => m.id === foodId)) return prev;
      const nextMeals = prev.mealsToday.filter((m) => m.id !== foodId);
      const caloriesIn = nextMeals.reduce((a, m) => a + m.calories, 0);
      return {
        ...prev,
        calories: {
          ...prev.calories,
          caloriesIn,
          proteinG: Math.round(nextMeals.reduce((a, m) => a + m.proteinG, 0)),
          carbsG: Math.round(nextMeals.reduce((a, m) => a + m.carbsG, 0)),
          fatG: Math.round(nextMeals.reduce((a, m) => a + m.fatG, 0)),
          fiberG: Math.round(nextMeals.reduce((a, m) => a + m.fiberG, 0)),
          netDelta: caloriesIn - (prev.calories.baselineTdee + prev.calories.stravaBurn),
        },
        mealsToday: nextMeals,
      };
    });

    updateHistoryDaysClient((prev) =>
      prev.map((d) => {
        if (!d.meals.some((m) => m.id === foodId)) return d;
        const nextMeals = d.meals.filter((m) => m.id !== foodId);
        const patched = {
          ...d,
          meals: nextMeals,
          caloriesIn: nextMeals.reduce((a, m) => a + m.calories, 0),
          proteinG: Math.round(nextMeals.reduce((a, m) => a + m.proteinG, 0)),
          carbsG: Math.round(nextMeals.reduce((a, m) => a + m.carbsG, 0)),
          fatG: Math.round(nextMeals.reduce((a, m) => a + m.fatG, 0)),
        };
        return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
      })
    );
    toast("Catatan makanan dihapus.");
  }

  async function handleAddMealForDate(input: {
    date: string;
    mealSlot: MealSlot;
    title: string;
    calories: number | null;
  }): Promise<boolean> {
    try {
      if (input.calories && input.calories > 0) {
        const res = await fetch("/api/health/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "add_meal",
            date: input.date,
            mealSlot: input.mealSlot,
            title: input.title,
            calories: input.calories,
          }),
        });
        const json = (await res.json()) as { foodLog?: FoodLogRecord; error?: string };
        if (!res.ok || !json.foodLog) {
          toast(json.error || "Gagal menambah catatan makan.", "coral");
          return false;
        }
        applyLoggedMealToState(json.foodLog, input.date);
        toast(`Makan dicatat ke ${input.date} (+${json.foodLog.calories} kcal).`);
        return true;
      }

      const res = await fetch("/api/scan-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: input.title,
          mealSlot: input.mealSlot,
          multiplier: 1,
          saveToLog: true,
          date: input.date,
          byokGeminiKey: window.localStorage.getItem("ciel_byok_gemini") || undefined,
        }),
      });
      const json = (await res.json()) as {
        estimate?: ScanResult;
        foodLogId?: string;
      };
      if (!res.ok || !json.estimate) {
        toast("Gagal mengestimasi menu.", "coral");
        return false;
      }
      applyLoggedMealToState(
        {
          id: json.foodLogId || `meal_${Date.now()}`,
          mealSlot: input.mealSlot,
          title: json.estimate.title,
          grams: json.estimate.grams,
          calories: json.estimate.calories,
          proteinG: json.estimate.proteinG,
          carbsG: json.estimate.carbsG,
          fatG: json.estimate.fatG,
          fiberG: json.estimate.fiberG,
          tkpiVerified: true,
          source: "history_edit",
          loggedAt: `${input.date}T12:30:00+07:00`,
        },
        input.date
      );
      toast(`Estimasi TKPI dicatat ke ${input.date} (+${json.estimate.calories} kcal).`);
      return true;
    } catch {
      toast("Gagal menambah makanan ke riwayat.", "coral");
      return false;
    }
  }

  async function handleSaveDayDraft(draft: DayEditDraft) {
    setSavingDay(true);
    try {
      const parsedWater = draft.waterMl.trim() ? Math.max(0, Math.round(Number(draft.waterMl))) : null;

      const res = await fetch("/api/health/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_day",
          date: draft.date,
          smokingCount: draft.smokingCount,
          smokeNote: draft.smokeNote,
          bedtimeHhmm: draft.bedtimeHhmm,
          waterMl: parsedWater,
          habits: draft.habits,
          prayers: draft.prayers.map((p) => ({ name: p.name, checkedIn: p.checkedIn })),
        }),
      });
      if (!res.ok) {
        toast("Gagal menyimpan perubahan tanggal ini.", "coral");
        return;
      }

      updateHistoryDaysClient((prev) =>
        prev.map((d) => {
          if (d.date !== draft.date) return d;
          const sleepOnTime = isBedtimeOnTime(draft.bedtimeHhmm);
          const patched = {
            ...d,
            smokingCount: Math.max(0, draft.smokingCount),
            smokeNote: draft.smokeNote.trim(),
            bedtimeHhmm: draft.bedtimeHhmm,
            sleepMinutes: draft.bedtimeHhmm
              ? Math.max(d.sleepMinutes || 0, sleepOnTime ? 420 : 360)
              : 0,
            waterMl: parsedWater ?? 0,
            habits: { ...draft.habits },
            prayers: draft.prayers.map((p) => ({ ...p })),
          };
          return { ...patched, hasAnyData: hasDayAnyHealthData(patched) };
        })
      );

      if (draft.date === todayIso && snap) {
        setBabCheckedToday(draft.habits.babClean);
        setScrollCheckedToday(draft.habits.scrollClean);
        setMorningWorkoutDone(draft.habits.morningWorkoutDone);
        setNightFaceWash(draft.habits.nightFaceWash);
        setNightBrushTeeth(draft.habits.nightBrushTeeth);
        setSleepNoHp(draft.habits.sleepNoHp);
        if (draft.bedtimeHhmm) {
          setBedtimeInput(draft.bedtimeHhmm);
          setSleepCheckedToday(true);
        }
        setSnap((prev) =>
          prev
            ? {
                ...prev,
                calories: {
                  ...prev.calories,
                  waterMl: parsedWater ?? prev.calories.waterMl,
                },
                habits: {
                  ...prev.habits,
                  smokingToday: draft.smokingCount,
                  prayers: draft.prayers.map((p) => ({ ...p })),
                  bab14d: [
                    ...(prev.habits.bab14d || DEFAULT_BAB_14D).slice(0, -1),
                    draft.habits.babClean,
                  ],
                  scroll14d: [
                    ...(prev.habits.scroll14d || DEFAULT_SCROLL_14D).slice(0, -1),
                    draft.habits.scrollClean,
                  ],
                },
              }
            : prev
        );
      }

      toast(`Perubahan tanggal ${draft.date} disimpan.`);
    } catch {
      toast("Gagal menyimpan perubahan harian.", "coral");
    } finally {
      setSavingDay(false);
    }
  }

  function handleShiftWeek(deltaDays: number) {
    const rawNext = shiftWibIsoDate(historyEndDate, deltaDays);
    const clampedEnd = rawNext > todayIso ? todayIso : rawNext;
    setHistoryEndDate(clampedEnd);
    setSelectedReportDate(clampedEnd);
    void fetchHistory(clampedEnd, false);
  }

  function handleJumpToDate(isoDate: string) {
    const target = isoDate > todayIso ? todayIso : isoDate;
    setSelectedReportDate(target);
    if (historyDays.some((d) => d.date === target)) {
      return;
    }
    const newEnd = target > todayIso ? todayIso : target;
    setHistoryEndDate(newEnd);
    void fetchHistory(newEnd, true);
  }

  if (loading && !snap) {
    return (
      <CielShell>
        <div className="space-y-4">
          <div className="h-24 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 h-96 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
            <div className="lg:col-span-5 h-96 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
          </div>
        </div>
      </CielShell>
    );
  }

  if (loadError || !snap) {
    return (
      <CielShell>
        <div className="rounded-3xl border border-[var(--coral-border)] bg-[var(--surface)] p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[var(--coral)] mx-auto" />
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Gagal memuat data Health
          </h1>
          <button
            type="button"
            onClick={() => void fetchDashboard()}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--amber)] px-4 py-2 text-xs font-semibold text-[var(--amber-ink)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Coba Lagi
          </button>
        </div>
      </CielShell>
    );
  }

  const tabs: Array<{ id: HealthView; label: string; badge?: string | number }> = [
    { id: "overview", label: "Checklist & Ringkasan" },
    {
      id: "calories",
      label: "Catat Kalori",
      badge: snap.mealsToday.length > 0 ? snap.mealsToday.length : undefined,
    },
    {
      id: "report",
      label: "Report & Riwayat",
      badge:
        historySummary.smokingOverDays > 0
          ? `${historySummary.smokingOverDays} OVER`
          : undefined,
    },
  ];

  return (
    <CielShell isDemo={snap.isDemo} initialTheme={snap.user.timeTheme}>
      <div className="space-y-5">
        {/* Page Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Home
              </Link>
              <span className="text-[var(--border-default)]">/</span>
              <span className="rounded-full bg-[var(--inset)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--amber)]">
                {snap.isDemo ? "DEMO SANDBOX" : "LIVE TELEMETRY"}
              </span>
              <span className="text-[var(--text-muted)]">{wibDateLabel}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Health & Habit
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Checklist harian terpadu, pencatatan kalori TKPI, serta report & editor riwayat mingguan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/chat#health"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-default)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[var(--amber)]" />
              Chat #health
            </Link>
            <button
              type="button"
              onClick={() => setView("calories")}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--amber)] px-4 py-2 text-xs font-semibold text-[var(--amber-ink)] hover:opacity-90 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Scan Kalori
            </button>
          </div>
        </header>

        {/* Primary Tab Bar */}
        <ScrollTabs
          role="tablist"
          ariaLabel="Tab Health & Habit"
          className="gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-1.5"
        >
          {tabs.map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setView(tab.id);
                  if (tab.id === "report" && !historyLoadedOnceRef.current) {
                    void fetchHistory(historyEndDate, true);
                  }
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--inset)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                      active
                        ? "bg-black/15 text-[var(--amber-ink)]"
                        : String(tab.badge).includes("OVER")
                          ? "bg-[var(--coral-tint)] text-[var(--coral)]"
                          : "bg-[var(--inset)] text-[var(--text-muted)]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </ScrollTabs>

        {/* Active View */}
        {view === "overview" && (
          <HealthChecklistTab
            snap={snap}
            todayIso={todayIso}
            historyDays={historyDays}
            showPrayerStrip={showPrayerStrip}
            onToggleShowPrayer={handleToggleShowPrayer}
            onTogglePrayer={handleTogglePrayer}
            onSmokingAdjust={handleSmokingAdjust}
            babCheckedToday={babCheckedToday}
            scrollCheckedToday={scrollCheckedToday}
            morningWorkoutDone={morningWorkoutDone}
            nightFaceWash={nightFaceWash}
            nightBrushTeeth={nightBrushTeeth}
            sleepNoHp={sleepNoHp}
            sleepCheckedToday={sleepCheckedToday}
            bedtimeInput={bedtimeInput}
            onChangeBedtimeInput={setBedtimeInput}
            onToggleBabClean={handleToggleBabClean}
            onToggleScrollClean={handleToggleScrollClean}
            onToggleDailyHabit={handleToggleDailyHabit}
            onSaveSleepClean={handleSaveSleepClean}
            onSubmitWorkout={(input) => handleSubmitWorkout(todayIso, input)}
            careItems={careItems}
            onToggleCareDone={handleToggleCareDone}
            onScheduleCareReminder={handleScheduleCareReminder}
            onAddCareItem={handleAddCareItem}
            quickMealText={quickMealText}
            onChangeQuickMealText={setQuickMealText}
            onSubmitQuickMeal={handleSubmitQuickMeal}
            quickMealBusy={quickMealBusy}
            onAddWater250={handleAddWater250}
            onSaveWeight={handleSaveWeight}
            onOpenCaloriesTab={() => setView("calories")}
            onOpenReportDate={(iso) => {
              setSelectedReportDate(iso);
              setView("report");
            }}
          />
        )}

        {view === "calories" && (
          <HealthCaloriesTab
            snap={snap}
            selectedSlot={selectedSlot}
            onSelectSlot={setSelectedSlot}
            mealQuery={mealQuery}
            onChangeMealQuery={setMealQuery}
            scanning={scanning}
            scanPreview={scanPreview}
            scanImage={scanImage}
            clarification={clarification}
            onChangeClarification={setClarification}
            onClearPreview={() => {
              setScanPreview(null);
              setScanImage("");
            }}
            onRunScan={runScan}
            onImageSelected={handleImageSelected}
            onSaveFavorite={handleSaveFavorite}
            savingFavorite={savingFavorite}
            onOneTapSavedMeal={handleOneTapSavedMeal}
            loggingSavedMealId={loggingSavedMealId}
            onHalveFoodLog={handleHalveFoodLog}
            onDeleteFoodLog={handleDeleteFoodLog}
            onSaveFoodToFavorite={handleSaveFavorite}
          />
        )}

        {view === "report" && (
          <HealthReportTab
            todayIso={todayIso}
            endDate={historyEndDate}
            days={historyDays}
            summary={historySummary}
            loading={historyLoading}
            selectedDate={selectedReportDate}
            onSelectDate={setSelectedReportDate}
            onShiftWeek={handleShiftWeek}
            onJumpToDate={handleJumpToDate}
            onSaveDayDraft={handleSaveDayDraft}
            savingDay={savingDay}
            onAddMealForDate={handleAddMealForDate}
            onHalveFoodLog={handleHalveFoodLog}
            onDeleteFoodLog={handleDeleteFoodLog}
            onSubmitWorkoutForDate={handleSubmitWorkout}
          />
        )}
      </div>
    </CielShell>
  );
}
