import { DEMO_DASHBOARD_SNAPSHOT } from "./demo-data.ts";
import { getWibParts } from "./time-theme.ts";
import type { HealthHistoryDay, HealthWeeklySummary, PrayerStatusItem } from "./types.ts";

const PRAYER_DEFS: Array<{
  name: PrayerStatusItem["name"];
  shortLabel: string;
  hhmm: string;
}> = [
  { name: "subuh", shortLabel: "Sbh", hhmm: "04:32" },
  { name: "dzuhur", shortLabel: "Dzh", hhmm: "11:55" },
  { name: "ashar", shortLabel: "Ash", hhmm: "15:18" },
  { name: "maghrib", shortLabel: "Mgh", hhmm: "17:58" },
  { name: "isya", shortLabel: "Isy", hhmm: "19:10" },
];

const HABIT_RATE_DEFS: Array<{ key: keyof HealthHistoryDay["habits"]; label: string }> = [
  { key: "morningWorkoutDone", label: "Olahraga pagi / gerak" },
  { key: "babClean", label: "BAB tanpa bawa HP" },
  { key: "scrollClean", label: "Scroll < 30 menit" },
  { key: "nightFaceWash", label: "Cuci muka sebelum tidur" },
  { key: "nightBrushTeeth", label: "Gosok gigi sebelum tidur" },
  { key: "sleepNoHp", label: "Tidur tanpa HP di kasur" },
];

export function shiftWibIsoDate(isoDate: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const utcNoon = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  const shifted = new Date(utcNoon + deltaDays * 86_400_000);
  const y = shifted.getUTCFullYear();
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

export function buildDateRangeDesc(endIsoDate: string, daysCount: number): string[] {
  const count = Math.max(1, Math.min(31, daysCount));
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(shiftWibIsoDate(endIsoDate, -i));
  }
  return out;
}

export function buildDefaultPrayers(
  checkedMap?: Partial<Record<PrayerStatusItem["name"], boolean>>
): PrayerStatusItem[] {
  return PRAYER_DEFS.map((p) => ({
    name: p.name,
    shortLabel: p.shortLabel,
    hhmm: p.hhmm,
    checkedIn: Boolean(checkedMap?.[p.name]),
  }));
}

export function isBedtimeOnTime(bedtimeHhmm: string): boolean {
  const m = /^(\d{1,2}):(\d{2})$/.exec(bedtimeHhmm.trim());
  if (!m) return false;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return false;
  if (h >= 19) return h * 60 + min <= 23 * 60 + 30;
  return false;
}

export function hasDayAnyHealthData(day: Omit<HealthHistoryDay, "hasAnyData">): boolean {
  if (day.smokingCount > 0 || day.smokeNote.trim().length > 0) return true;
  if (day.caloriesIn > 0 || day.meals.length > 0) return true;
  if (day.waterMl > 0 || day.weightKg != null || day.waistCm != null) return true;
  if (day.bedtimeHhmm.trim().length > 0 || day.sleepMinutes > 0) return true;
  if (day.workoutCount > 0 || day.workoutMinutes > 0) return true;
  if (Object.values(day.habits).some(Boolean)) return true;
  if (day.prayers.some((p) => p.checkedIn)) return true;
  return false;
}

export function computeHealthWeeklySummary(days: HealthHistoryDay[]): HealthWeeklySummary {
  const ordered = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const startDate = ordered[0]?.date ?? "";
  const endDate = ordered[ordered.length - 1]?.date ?? "";
  const daysCount = ordered.length;

  let loggedDaysCount = 0;
  let smokingTotal = 0;
  let smokingQuotaTotal = 0;
  let smokingOverDays = 0;
  let kcalSum = 0;
  let kcalDays = 0;
  let proteinSum = 0;
  let sleepLoggedNights = 0;
  let sleepOnTimeNights = 0;
  let workoutCount = 0;
  let workoutMinutes = 0;

  for (const day of ordered) {
    if (day.hasAnyData) loggedDaysCount += 1;
    smokingTotal += Math.max(0, day.smokingCount);
    smokingQuotaTotal += Math.max(0, day.smokingQuota);
    if (day.smokingCount > day.smokingQuota) smokingOverDays += 1;

    if (day.caloriesIn > 0 || day.meals.length > 0) {
      kcalSum += day.caloriesIn;
      proteinSum += day.proteinG;
      kcalDays += 1;
    }

    if (day.sleepMinutes > 0 || day.bedtimeHhmm.trim().length > 0) {
      sleepLoggedNights += 1;
      if (isBedtimeOnTime(day.bedtimeHhmm) || day.sleepMinutes >= 420) {
        sleepOnTimeNights += 1;
      }
    }

    workoutCount += day.workoutCount;
    workoutMinutes += day.workoutMinutes;
  }

  const denom = Math.max(1, daysCount);
  const habitRates = HABIT_RATE_DEFS.map((def) => {
    const doneCount = ordered.filter((day) => day.habits[def.key]).length;
    return {
      key: def.key,
      label: def.label,
      doneCount,
      pct: Math.round((doneCount / denom) * 100),
    };
  });

  const overallHabitPct =
    habitRates.length > 0
      ? Math.round(habitRates.reduce((acc, item) => acc + item.pct, 0) / habitRates.length)
      : 0;

  return {
    startDate,
    endDate,
    daysCount,
    loggedDaysCount,
    smokingTotal,
    smokingQuotaTotal,
    smokingOverDays,
    avgCaloriesIn: kcalDays > 0 ? Math.round(kcalSum / kcalDays) : 0,
    avgProteinG: kcalDays > 0 ? Math.round(proteinSum / kcalDays) : 0,
    sleepLoggedNights,
    sleepOnTimeNights,
    workoutCount,
    workoutMinutes,
    habitRates,
    overallHabitPct,
  };
}

export function buildDemoHealthHistory(endIsoDate: string, daysCount = 7): HealthHistoryDay[] {
  const todayIso = getWibParts().isoDate;
  const dates = buildDateRangeDesc(endIsoDate, daysCount);

  return dates.map((iso, idx) => {
    if (iso === todayIso) {
      const demo = DEMO_DASHBOARD_SNAPSHOT;
      const base: Omit<HealthHistoryDay, "hasAnyData"> = {
        date: iso,
        smokingCount: demo.habits.smokingToday,
        smokingQuota: demo.habits.smokingQuota,
        smokeNote: "kopi pagi setelah sarapan",
        caloriesIn: demo.calories.caloriesIn,
        proteinG: demo.calories.proteinG,
        carbsG: demo.calories.carbsG,
        fatG: demo.calories.fatG,
        meals: demo.mealsToday,
        waterMl: demo.calories.waterMl,
        weightKg: demo.calories.weightKg,
        waistCm: demo.calories.waistCm,
        bedtimeHhmm: demo.habits.bedtimeHhmm || "",
        sleepMinutes: demo.habits.sleepMinutes,
        workoutMinutes: demo.latestWorkout ? Math.round(demo.latestWorkout.durationSec / 60) : 0,
        workoutCalories: demo.latestWorkout?.caloriesBurned ?? 0,
        workoutCount: demo.latestWorkout ? 1 : 0,
        habits: {
          morningWorkoutDone: Boolean(demo.habits.morningWorkoutDone),
          babClean: Boolean(demo.habits.bab14d?.at(-1)),
          scrollClean: Boolean(demo.habits.scroll14d?.at(-1)),
          nightFaceWash: Boolean(demo.habits.nightFaceWash),
          nightBrushTeeth: Boolean(demo.habits.nightBrushTeeth),
          sleepNoHp: Boolean(demo.habits.sleepNoHp),
        },
        prayers: demo.habits.prayers,
      };
      return { ...base, hasAnyData: hasDayAnyHealthData(base) };
    }

    // Deterministic demo pattern for past dates
    const seed = Math.abs(idx + Number(iso.slice(-2)));
    const isEmptyDemoDay = idx === 2;
    if (isEmptyDemoDay) {
      const emptyDay: Omit<HealthHistoryDay, "hasAnyData"> = {
        date: iso,
        smokingCount: 0,
        smokingQuota: 4,
        smokeNote: "",
        caloriesIn: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        meals: [],
        waterMl: 0,
        weightKg: null,
        waistCm: null,
        bedtimeHhmm: "",
        sleepMinutes: 0,
        workoutMinutes: 0,
        workoutCalories: 0,
        workoutCount: 0,
        habits: {
          morningWorkoutDone: false,
          babClean: false,
          scrollClean: false,
          nightFaceWash: false,
          nightBrushTeeth: false,
          sleepNoHp: false,
        },
        prayers: buildDefaultPrayers(),
      };
      return { ...emptyDay, hasAnyData: false };
    }

    const isOverDay = idx === 3;
    const smokeCount = isOverDay ? 5 : (seed % 3) + 2;
    const kcal = isOverDay ? 2140 : 1820 + (seed % 3) * 110;
    const protein = isOverDay ? 88 : 96 + (seed % 4) * 8;
    const mealTitle = isOverDay
      ? "Nasi Goreng Kampung + Es Teh Manis"
      : "Nasi Putih + Dada Ayam Panggang + Sayur";

    const filledDay: Omit<HealthHistoryDay, "hasAnyData"> = {
      date: iso,
      smokingCount: smokeCount,
      smokingQuota: 4,
      smokeNote: isOverDay ? "lembur malam + kopi susu" : "setelah makan siang",
      caloriesIn: kcal,
      proteinG: protein,
      carbsG: Math.round((kcal * 0.45) / 4),
      fatG: Math.round((kcal * 0.3) / 9),
      meals: [
        {
          id: `demo-meal-${iso}-1`,
          mealSlot: "lunch",
          title: mealTitle,
          grams: 360,
          calories: Math.round(kcal * 0.55),
          proteinG: Math.round(protein * 0.6),
          carbsG: 88,
          fatG: 24,
          fiberG: 6,
          tkpiVerified: true,
          source: "demo",
          loggedAt: `${iso}T12:30:00+07:00`,
        },
        {
          id: `demo-meal-${iso}-2`,
          mealSlot: "dinner",
          title: "Telur Dadar + Tahu Tempe + Nasi",
          grams: 300,
          calories: kcal - Math.round(kcal * 0.55),
          proteinG: protein - Math.round(protein * 0.6),
          carbsG: 72,
          fatG: 20,
          fiberG: 5,
          tkpiVerified: true,
          source: "demo",
          loggedAt: `${iso}T19:15:00+07:00`,
        },
      ],
      waterMl: isOverDay ? 1500 : 2000,
      weightKg: 71.5,
      waistCm: 84,
      bedtimeHhmm: isOverDay ? "00:25" : "22:55",
      sleepMinutes: isOverDay ? 350 : 440,
      workoutMinutes: idx % 2 === 1 ? 35 : 0,
      workoutCalories: idx % 2 === 1 ? 260 : 0,
      workoutCount: idx % 2 === 1 ? 1 : 0,
      habits: {
        morningWorkoutDone: idx % 2 === 1,
        babClean: !isOverDay,
        scrollClean: idx !== 4,
        nightFaceWash: true,
        nightBrushTeeth: true,
        sleepNoHp: !isOverDay,
      },
      prayers: buildDefaultPrayers({
        subuh: !isOverDay,
        dzuhur: true,
        ashar: true,
        maghrib: true,
        isya: !isOverDay,
      }),
    };
    return { ...filledDay, hasAnyData: true };
  });
}
