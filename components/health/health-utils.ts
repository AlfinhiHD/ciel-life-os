import type { DashboardSnapshot, FoodLogRecord } from "@/lib/types";

export type HealthView = "overview" | "calories" | "report";
export type MealSlot = FoodLogRecord["mealSlot"];
export type ClarificationChoice = "light" | "rich";

export interface ScanResult {
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  hiddenCalorieQuestion?: string;
}

export interface CareCheckItem {
  id: string;
  title: string;
  cadence: string;
  note: string;
  dueDate?: string;
  done: boolean;
  agendaId?: string;
}

export const MEAL_SLOT_OPTIONS: Array<{ id: MealSlot; label: string }> = [
  { id: "breakfast", label: "Sarapan" },
  { id: "lunch", label: "Siang" },
  { id: "dinner", label: "Malam" },
  { id: "snack", label: "Snack" },
];

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Sarapan",
  lunch: "Siang",
  dinner: "Malam",
  snack: "Snack",
};

export const DEFAULT_CARE_ITEMS: CareCheckItem[] = [
  {
    id: "care_scaling",
    title: "Scaling Gigi (Dokter Gigi)",
    cadence: "Tiap 6 bulan",
    note: "Bersihkan karang gigi & cek gusi (bisa pakai BPJS/klinik gigi terdekat).",
    done: false,
  },
  {
    id: "care_psikolog",
    title: "Konsultasi Psikolog / Konseling",
    cadence: "Sesuai kebutuhan",
    note: "Catat 3 pemicu utama & kondisi tidur/emosi 2 minggu terakhir sebelum sesi.",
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
    note: "Menjaga kebersihan kulit wajah & kualitas tidur.",
    done: false,
  },
];

export const DEFAULT_BAB_14D = [
  true, true, false, true, true, true, true,
  false, true, true, true, true, false, true,
];

export const DEFAULT_SCROLL_14D = [
  true, false, true, true, false, true, true,
  true, false, true, false, true, true, true,
];

export const DEMO_WORKOUT: NonNullable<DashboardSnapshot["latestWorkout"]> = {
  id: "demo_wo_1",
  sportType: "Run",
  title: "Lari Pagi · Outdoor Run",
  durationSec: 1874,
  distanceKm: 5.2,
  avgHr: 152,
  caloriesBurned: 320,
  startedAt: "",
  source: "manual",
};

export function formatWorkoutDurationAndPace(durationSec: number, distanceKm: number): string {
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

export function formatWorkoutTimeLabel(startedAt: string): string {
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

export function formatWorkoutSourceBadge(source: string): string {
  const s = source.toLowerCase();
  if (s === "strava") return "Strava Live";
  if (s === "manual") return "Manual Log";
  if (s === "huawei" || s === "watch") return "Smartwatch";
  return source || "Synced";
}

export function formatWibDateShort(isoDate: string, todayIso: string): {
  primary: string;
  weekdayShort: string;
  dayMonth: string;
} {
  const dt = new Date(`${isoDate}T12:00:00+07:00`);
  if (Number.isNaN(dt.getTime())) {
    return { primary: isoDate, weekdayShort: isoDate, dayMonth: isoDate };
  }
  const weekdayShort = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
  }).format(dt);
  const dayMonth = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
  }).format(dt);

  const todayMs = new Date(`${todayIso}T12:00:00+07:00`).getTime();
  const diffDays = Math.round((todayMs - dt.getTime()) / 86_400_000);
  const primary =
    diffDays === 0
      ? `Hari Ini · ${dayMonth}`
      : diffDays === 1
        ? `Kemarin · ${dayMonth}`
        : `${weekdayShort}, ${dayMonth}`;

  return { primary, weekdayShort, dayMonth };
}

export function getTkpiBreakdown(
  preview: ScanResult,
  choice: ClarificationChoice
): Array<{ name: string; kcal: number }> {
  const lower = preview.title.toLowerCase();
  const extraOil = choice === "rich" ? 90 : 0;
  const extraDrink = choice === "rich" ? 60 : 0;

  if (lower.includes("ayam bakar")) {
    return [
      { name: "Nasi Putih (150g)", kcal: 195 },
      { name: "Ayam Bakar Dada Tanpa Kulit", kcal: 245 },
      { name: "Tumis Sayur + Sambal", kcal: 125 + extraOil },
      { name: choice === "rich" ? "Tambahan Gula / Minyak" : "Tanpa Gula Tambahan", kcal: extraDrink },
    ];
  }

  const proteinKcal = Math.round(preview.proteinG * 4);
  const carbsKcal = Math.round(preview.carbsG * 4) + extraDrink;
  const remaining = Math.max(
    0,
    preview.calories + extraOil + extraDrink - proteinKcal - carbsKcal
  );
  return [
    { name: `Komponen Karbohidrat (${preview.grams}g total)`, kcal: carbsKcal },
    { name: `Sumber Protein (${preview.proteinG}g)`, kcal: proteinKcal },
    {
      name: choice === "rich" ? "Minyak / Saus / Gula Ekstra" : "Lemak & Serat Alami",
      kcal: remaining,
    },
  ];
}
