import type { HealthProfileInput, HealthTargets } from "./types";

const ACTIVITY_FACTORS: Record<HealthProfileInput["activityLevel"], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

const GOAL_DELTAS: Record<HealthProfileInput["goalMode"], number> = {
  cut: -400,
  recomp: -200,
  bulk: 250,
};

/** Calculate Mifflin-St Jeor BMR (kcal/day) without any AI token usage. */
export function calculateMifflinBmr(
  input: Pick<HealthProfileInput, "age" | "sex" | "heightCm" | "weightKg">
): number {
  const sexOffset = input.sex === "female" ? -161 : 5;
  const raw =
    10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age + sexOffset;
  return Math.max(1000, Math.round(raw));
}

/** Estimate body fat % via US Navy method when neck + waist are provided. */
export function estimateUsNavyBodyFatPct(
  input: Pick<HealthProfileInput, "sex" | "heightCm" | "waistCm" | "neckCm">
): number | null {
  if (!input.neckCm || input.waistCm <= input.neckCm || input.heightCm <= 0) {
    return null;
  }
  const log10 = Math.log10;
  if (input.sex === "male") {
    const val =
      86.01 * log10(input.waistCm - input.neckCm) -
      70.041 * log10(input.heightCm) +
      36.76;
    return Number(Math.max(4, Math.min(55, val)).toFixed(1));
  }
  return null;
}

/** Check WHO Asia-Pacific visceral adiposity cutoff (<90 cm male, <80 cm female). */
export function hasVisceralWaistRisk(
  sex: "male" | "female",
  waistCm: number
): boolean {
  return sex === "female" ? waistCm >= 80 : waistCm >= 90;
}

/** Calculate deterministic daily clinical calorie & macro targets (0 AI token). */
export function calculateHealthTargets(
  input: HealthProfileInput
): HealthTargets {
  const bmrKcal = calculateMifflinBmr(input);
  const factor = ACTIVITY_FACTORS[input.activityLevel] ?? 1.375;
  const tdeeBaseKcal = Math.round(bmrKcal * factor);
  const goalDeltaKcal = GOAL_DELTAS[input.goalMode] ?? -400;
  const minFloor = input.sex === "female" ? 1200 : 1500;
  const targetKcal = Math.max(minFloor, tdeeBaseKcal + goalDeltaKcal);

  // ISSN protein guideline (1.6 - 2.2 g/kg BW for fat loss & lean mass retention)
  const proteinMultiplier =
    input.goalMode === "cut" ? 1.9 : input.goalMode === "recomp" ? 1.85 : 1.7;
  const proteinTargetG = Math.round(input.weightKg * proteinMultiplier);
  const fatTargetG = Math.round(input.weightKg * 0.75);
  const remainingKcal = Math.max(
    200,
    targetKcal - proteinTargetG * 4 - fatTargetG * 9
  );
  const carbsTargetG = Math.round(remainingKcal / 4);
  const fiberTargetG = Math.max(25, Math.min(35, Math.round(targetKcal / 70)));
  const waterTargetMl = Math.round(input.weightKg * 35);

  return {
    bmrKcal,
    tdeeBaseKcal,
    goalDeltaKcal,
    targetKcal,
    proteinTargetG,
    fatTargetG,
    carbsTargetG,
    fiberTargetG,
    waterTargetMl,
    waistRiskFlag: hasVisceralWaistRisk(input.sex, input.waistCm),
    estimatedBodyFatPct: estimateUsNavyBodyFatPct(input),
  };
}

/**
 * Compute daily net energy delta separating baseline TDEE (non-sport)
 * and Strava workout burn so eating limit is not over-inflated by watch kcal.
 */
export function computeCalorieBalanceSummary(params: {
  caloriesIn: number;
  baselineTdee: number;
  stravaBurn: number;
}) {
  const totalOut = params.baselineTdee + Math.max(0, params.stravaBurn);
  const netDelta = params.caloriesIn - totalOut;
  return {
    caloriesIn: params.caloriesIn,
    baselineTdee: params.baselineTdee,
    stravaBurn: Math.max(0, params.stravaBurn),
    netDelta,
    isDeficit: netDelta <= 0,
  };
}

export interface TkpiPreset {
  keywords: string[];
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  hiddenCalorieQuestion?: string;
}

const TKPI_PRESETS: TkpiPreset[] = [
  {
    keywords: ["ayam bakar", "kangkung"],
    title: "Nasi 150g + Ayam Bakar Dada + Tumis Kangkung",
    grams: 380,
    calories: 565,
    proteinG: 42,
    carbsG: 64,
    fatG: 14,
    fiberG: 6,
    hiddenCalorieQuestion:
      "Es tehnya tawar atau pakai gula (tambah ~60 kcal)?",
  },
  {
    keywords: ["ayam goreng"],
    title: "Nasi Putih + Ayam Goreng Bagian Dada + Lalapan",
    grams: 340,
    calories: 640,
    proteinG: 36,
    carbsG: 60,
    fatG: 26,
    fiberG: 3,
    hiddenCalorieQuestion: "Kulit ayamnya ikut dimakan atau dilepas?",
  },
  {
    keywords: ["telur rebus"],
    title: "Telur Ayam Rebus (2 butir)",
    grams: 110,
    calories: 155,
    proteinG: 13,
    carbsG: 1.1,
    fatG: 10.6,
    fiberG: 0,
  },
  {
    keywords: ["telur dadar"],
    title: "Telur Dadar Minyak Sedang",
    grams: 75,
    calories: 185,
    proteinG: 9.5,
    carbsG: 1.5,
    fatG: 15.5,
    fiberG: 0,
    hiddenCalorieQuestion: "Masaknya pakai minyak banyak atau 1 sdt?",
  },
  {
    keywords: ["kopi susu", "oat"],
    title: "Kopi Susu Oat Less Sugar",
    grams: 250,
    calories: 135,
    proteinG: 3,
    carbsG: 18,
    fatG: 5,
    fiberG: 1.5,
  },
  {
    keywords: ["warteg"],
    title: "Porsi Warteg (Nasi 180g + Ayam/Telur + Sayur)",
    grams: 360,
    calories: 590,
    proteinG: 28,
    carbsG: 72,
    fatG: 19,
    fiberG: 5,
    hiddenCalorieQuestion: "Ada kuah santan atau sambal goreng berminyak?",
  },
];

/** Fast deterministic TKPI lookup to save AI tokens on staple Indonesian meals. */
export function matchTkpiPreset(text: string): TkpiPreset | null {
  const lower = text.toLowerCase();
  for (const preset of TKPI_PRESETS) {
    if (preset.keywords.every((k) => lower.includes(k))) {
      return preset;
    }
  }
  if (lower.includes("ayam bakar")) return TKPI_PRESETS[0];
  if (lower.includes("kopi") && lower.includes("oat")) return TKPI_PRESETS[4];
  return null;
}

const NON_FOOD_CROSSLOG_RE =
  /\b(?:rokok|surya|sampoerna|marlboro|marlong|gudang\s*garam|djarum|camel|esse|dunhill|vape|pod|liquid|cartridge|bensin|pertalite|pertamax|parkir|tol|ojol|laundry|sabun|shampo|shampoo|tisu|tissue|galon|obat|vitamin|kabel|charger|baju|sepatu|celana|buku|voucher|topup|top\s*up|pulsa|kuota|listrik|token|netflix|spotify|kos|kost|wifi|internet)\b/i;

const GENERIC_MEAL_WRAPPER_RE =
  /\b(?:makan|makanan|sarapan|pagi|siang|sore|malam|malem|subuh|lunch|dinner|breakfast|brunch|jajan|jajanan|cemilan|camilan|snack|ngemil|minum|minuman|beli|pesen|pesan|order|gofood|grabfood|shopeefood|di|ke|dan|dengan|plus|sama|pakai|pake|untuk|buat|tadi|ini|hari|kemarin|warteg|kantin|resto|warung)\b/gi;

const BARE_GENERIC_FOOD_RE =
  /^(?:kopi|coffee|ngopi|teh|es\s+teh|air|air\s+putih|minum|jajan|snack|cemilan|camilan|makan|lauk|gorengan|makanan|minuman)$/;

const SPECIFIC_FOOD_DETAIL_RE =
  /\b(?:nasi|ayam|telur|telor|daging|sapi|ikan|lele|udang|cumi|bebek|tahu|tempe|mie|mi|bakmie|bakmi|bihun|kwetiau|bakso|soto|rawon|gulai|rendang|sate|sop|sup|bubur|lontong|ketupat|gado|ketoprak|pecel|penyet|geprek|bakar|goreng|rebus|kukus|panggang|tumis|sayur|kangkung|bayam|brokoli|salad|pasta|spaghetti|ramen|udon|sushi|katsu|teriyaki|basil|burger|pizza|kebab|sandwich|roti|toast|croissant|donat|martabak|pempek|siomay|batagor|dimsum|cilok|cireng|seblak|lumpia|risoles|pastel|kerupuk|krupuk|kulit|ceker|usus|pisang|apel|jeruk|mangga|alpukat|pepaya|semangka|yogurt|oat|oatmeal|granola|susu|latte|cappuccino|americano|espresso|mocha|matcha|boba|thai\s*tea|jus|smoothie|es\s*krim|gelato|coklat|cokelat|kue|cake|brownies|cookies|puding|kentang|fries|steak|salmon|tuna|dada|paha|fillet|wagyu|chicken|beef|egg|rice|noodle|bowl|bento|wrap|taco|burrito|curry|kari|laksa|pho|bibimbap|bulgogi|kimchi|gula\s*aren|indomie|sarden|kornet|sosis|nugget|kwetiaw|capcay|fuyunghai|nasgor|miegor)\b/i;

/**
 * Determine whether a Finance expense item describes a specific/detailed meal or drink
 * suitable for auto-logging to Health (e.g., "Nasi ayam thai basil dengan telur" -> true,
 * generic "makan malam" or bare "kopi" -> false so calories are never hallucinated).
 */
export function isDetailedFoodForHealthCrossLog(input: {
  item: string;
  category?: string;
  type?: string;
  intent?: string;
}): boolean {
  if (input.type === "income") return false;
  if (input.intent === "ASSET" || input.intent === "GIFT") return false;

  const cat = String(input.category || "").toLowerCase().trim();
  const allowedCategory =
    !cat ||
    cat.includes("makan") ||
    cat.includes("jajan") ||
    cat.includes("kopi") ||
    cat.includes("minum") ||
    cat.includes("kuliner");
  if (!allowedCategory) return false;

  const raw = String(input.item || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!raw || NON_FOOD_CROSSLOG_RE.test(raw)) return false;

  const detail = raw
    .replace(GENERIC_MEAL_WRAPPER_RE, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (detail.length < 3) return false;
  if (BARE_GENERIC_FOOD_RE.test(detail)) return false;
  return SPECIFIC_FOOD_DETAIL_RE.test(detail);
}

/** Infer meal slot from explicit text cues or WIB hour of the logged transaction. */
export function inferMealSlotFromTextAndTime(
  text: string,
  createdAt: Date | string,
  category?: string
): "breakfast" | "lunch" | "dinner" | "snack" {
  const lower = String(text || "").toLowerCase();
  if (/\b(?:sarapan|breakfast|makan\s+pagi)\b/.test(lower)) return "breakfast";
  if (/\b(?:makan\s+siang|lunch|maksi)\b/.test(lower)) return "lunch";
  if (/\b(?:makan\s+malam|makan\s+malem|dinner)\b/.test(lower)) return "dinner";
  const hasMainMealCue = /\b(?:nasi|bubur|soto|bakso|mie|mi|ayam|daging|ikan|warteg|padang|ramen|steak|bento|bowl)\b/.test(lower);
  if (
    !hasMainMealCue &&
    (/\b(?:kopi|latte|cappuccino|americano|matcha|boba|snack|cemilan|camilan|donat|croissant|kue|es\s*krim|gelato|cookies|brownies|jus|smoothie)\b/.test(lower) ||
      String(category || "").toLowerCase().includes("jajan"))
  ) {
    return "snack";
  }
  const d = new Date(createdAt);
  const wibHour = Number.isNaN(d.getTime())
    ? 12
    : Number(
        new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          hour12: false,
          timeZone: "Asia/Jakarta",
        }).format(d)
      );
  if (wibHour >= 5 && wibHour <= 10) return "breakfast";
  if (wibHour >= 11 && wibHour <= 15) return "lunch";
  if (wibHour >= 17 && wibHour <= 22) return "dinner";
  return "snack";
}

/** Calculate rupiah saved from staying under smoking daily quota. */
export function computeSmokingSavings(params: {
  cleanDaysDeltaSticks: number;
  pricePerPack?: number;
  sticksPerPack?: number;
}): number {
  const price = params.pricePerPack ?? 34000;
  const sticks = params.sticksPerPack ?? 16;
  return Math.max(0, Math.round((params.cleanDaysDeltaSticks / sticks) * price));
}

export interface ParsedFoodEstimate {
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  hiddenCalorieQuestion?: string;
}

/** Parse structured JSON returned by Gemini Vision/Text food scanner safely. */
export function parseAiFoodScanJson(rawText: string): ParsedFoodEstimate | null {
  const cleaned = rawText
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    const obj = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
    const title = String(obj.title || obj.food || "").trim();
    const calories = Math.round(Number(obj.calories || obj.kcal || 0));
    if (!title || calories <= 0) return null;
    return {
      title,
      grams: Math.max(10, Math.round(Number(obj.grams || 250))),
      calories,
      proteinG: Math.max(0, Number(Number(obj.proteinG ?? obj.protein ?? 0).toFixed(1))),
      carbsG: Math.max(0, Number(Number(obj.carbsG ?? obj.carbs ?? 0).toFixed(1))),
      fatG: Math.max(0, Number(Number(obj.fatG ?? obj.fat ?? 0).toFixed(1))),
      fiberG: Math.max(0, Number(Number(obj.fiberG ?? obj.fiber ?? 0).toFixed(1))),
      hiddenCalorieQuestion: obj.hiddenCalorieQuestion
        ? String(obj.hiddenCalorieQuestion).trim()
        : undefined,
    };
  } catch {
    return null;
  }
}

/** Adaptive TDEE calibration comparing 7d intake mean vs weight trend (BLUEPRINT Section 3A.4). */
export function estimateAdaptiveTdee(params: {
  avgDailyIntakeKcal: number;
  weightDeltaKg: number;
  daysObserved: number;
}): number | null {
  if (params.daysObserved < 7 || params.avgDailyIntakeKcal <= 0) return null;
  const adjustment = Math.round((params.weightDeltaKg * 7700) / params.daysObserved);
  return Math.max(1200, Math.min(4500, Math.round(params.avgDailyIntakeKcal - adjustment)));
}

/** Deterministic daily life score (0..100) from nutrition, smoking, prayers, habits, sleep & tasks. */
export function computeDailyScore(params: {
  caloriesIn: number;
  baselineTdee: number;
  proteinG: number;
  proteinTargetG: number;
  smokingToday: number;
  smokingQuota: number;
  prayersDone: number;
  babCleanDays: number;
  scrollCleanDays: number;
  sleepMinutes: number;
  focusTasksDone: number;
}): number {
  let score = 35;
  if (params.caloriesIn > 0 && params.caloriesIn <= params.baselineTdee + 150) {
    score += 15;
  }
  const proteinRatio = Math.min(1, params.proteinG / Math.max(1, params.proteinTargetG));
  score += Math.round(proteinRatio * 15);
  if (params.smokingToday <= params.smokingQuota) score += 10;
  score += Math.min(10, params.prayersDone * 2);
  score += Math.min(8, Math.round(((params.babCleanDays + params.scrollCleanDays) / 14) * 8));
  if (params.sleepMinutes >= 420) score += 5;
  else if (params.sleepMinutes >= 360) score += 3;
  score += Math.min(2, params.focusTasksDone);
  return Math.max(0, Math.min(100, Math.round(score)));
}
