import { generateCielText } from "./ai/provider.ts";
import { parseNaturalDate, resolveTimeWib } from "./finance-ai.ts";
import { fromWib, toWibParts } from "./finance.ts";
import {
  inferMealSlotFromTextAndTime,
  matchTkpiPreset,
  parseAiFoodScanJson,
  type ParsedFoodEstimate,
} from "./nutrition.ts";
import {
  getHealthDaySummary,
  insertFoodLog,
  insertSmokingLogs,
  insertWorkoutLog,
  listSmokingLogsForDate,
  recordBodyMetric,
  recordHabitCheckin,
  recordHabitIncidentStatus,
  togglePrayerCheckin,
  upsertSleepLog,
} from "./store.ts";
import type { ChatTopic, PrayerStatusItem } from "./types.ts";

export interface ResolvedHealthDate {
  isoDate: string;
  date: Date;
  matched: boolean;
  label: string;
}

export interface ParsedSmokingEntry {
  isoDate: string;
  countDelta: number;
  triggerNote: string;
  loggedAt: Date;
  timeExplicit: boolean;
}

export interface ParsedSleepEntry {
  isoDate: string;
  bedtime: Date | null;
  waketime: Date | null;
  durationMin: number;
  onTime: boolean;
  bedtimeLabel: string;
}

export interface ParsedBodyMetricEntry {
  isoDate: string;
  waterMl?: number;
  weightKg?: number;
  waistCm?: number;
}

export interface ParsedHabitEntry {
  isoDate: string;
  kind:
    | "bab_clean"
    | "bab_relapse"
    | "scroll_clean"
    | "scroll_relapse"
    | "face_wash_night"
    | "brush_teeth_night"
    | "sleep_no_hp"
    | "morning_workout"
    | "craving"
    | "smoking_clean";
  note?: string;
}

export interface ParsedWorkoutEntry {
  isoDate: string;
  sportType: string;
  title: string;
  durationSec: number;
  distanceM: number;
  caloriesBurned: number;
  startedAt: Date;
}

export interface ParsedPrayerEntry {
  isoDate: string;
  prayers: PrayerStatusItem["name"][];
}

export interface ParsedFoodRequest {
  isoDate: string;
  query: string;
  mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
  loggedAt: Date;
  explicitCalories?: number;
  presetEstimate?: ParsedFoodEstimate;
}

export type HealthChatPlan =
  | {
      kind: "query_smoking";
      date: ResolvedHealthDate;
    }
  | {
      kind: "query_summary";
      date: ResolvedHealthDate;
    }
  | {
      kind: "log_actions";
      primaryDate: ResolvedHealthDate;
      smokingEntries: ParsedSmokingEntry[];
      sleepEntries: ParsedSleepEntry[];
      metrics: ParsedBodyMetricEntry[];
      habits: ParsedHabitEntry[];
      workouts: ParsedWorkoutEntry[];
      prayers: ParsedPrayerEntry[];
      foodRequests: ParsedFoodRequest[];
    };

const ID_MONTHS: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  mei: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  agt: 7,
  agustus: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
};

const PRAYER_LIST: PrayerStatusItem["name"][] = [
  "subuh",
  "dzuhur",
  "ashar",
  "maghrib",
  "isya",
];

const FOOD_DETAIL_RE =
  /\b(?:nasi|ayam|telur|telor|daging|sapi|ikan|lele|udang|cumi|bebek|tahu|tempe|mie|mi|bakmie|bakmi|bihun|kwetiau|bakso|soto|rawon|gulai|rendang|sate|sop|sup|bubur|lontong|ketupat|gado|ketoprak|pecel|penyet|geprek|bakar|goreng|rebus|kukus|panggang|tumis|sayur|kangkung|bayam|brokoli|salad|pasta|spaghetti|ramen|udon|sushi|katsu|teriyaki|burger|pizza|kebab|sandwich|roti|toast|croissant|donat|martabak|pempek|siomay|batagor|dimsum|cilok|cireng|seblak|kerupuk|krupuk|kulit|ceker|usus|pisang|apel|jeruk|mangga|alpukat|yogurt|oat|oatmeal|granola|susu|latte|cappuccino|americano|espresso|matcha|boba|jus|smoothie|es\s*krim|gelato|coklat|cokelat|kue|brownies|cookies|kentang|steak|salmon|tuna|dada|paha|indomie|warteg|padang|nasgor|miegor)\b/i;

const MONEY_TOKEN_RE =
  /(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)\b|\brp\.?\s*[\d.,]+/gi;

const OTHER_DOMAIN_LINE_RE =
  /\b(?:tidur|bangun|sleep|makan|sarapan|maksi|lunch|dinner|air(?:\s+minum)?|minum\s+\d|berat|bb\s+\d|perut|waist|bab|scroll|doomscroll|cuci\s+muka|gosok\s+gigi|sikat\s+gigi|sholat|salat|lari|jogging|gym|badminton|renang)\b/i;

const EXPLICIT_FOOD_LOG_CUE_RE =
  /\b(?:catat|log|masukin|makan(?:\s+(?:pagi|siang|sore|malam|malem))?|sarapan|maksi|lunch|dinner|breakfast|snack|cemilan|ngemil|minum)\b/i;

const FOOD_PORTION_CUE_RE =
  /\b\d+(?:[.,]\d+)?\s*(?:biji|bj|potong|ptg|porsi|piring|mangkok|mangkuk|bungkus|bks|pcs?|buah|butir|tusuk|suap|sendok|sdm|sdt|slice|iris|kotak|box|gelas|cup|botol|btl|gram|gr|g)\b/i;

const DATE_HEADER_ONLY_RE =
  /^(?:[-*•]\s*)?(?:(?:list|catatan|rekap|backfill)\s+)?(?:(?:rokok|health|kesehatan|kebiasaan|habit)(?:\s*(?:ku|saya|gue|gw))?\s+)?((?:hari\s+)?(?:senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?:\s+(?:kemarin|kemaren|lalu))?|(?:kemarin\s+lusa|kemaren\s+lusa|kemarin|kemaren|semalam|semalem|hari\s+ini)|(?:\d+\s*hari\s*(?:yang\s*)?lalu)|(?:(?:tanggal|tgl)\s*)?\d{1,2}\s+(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|ag(?:u|t|ustus)|sep(?:t|tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)|(?:tanggal|tgl)\s*\d{1,2}|20\d{2}-\d{2}-\d{2})(?:\s*(?:ku|saya|gue|gw))?\s*(?::|=)?\s*(.*)$/i;

function formatDateLabelWib(isoDate: string, ref: Date): string {
  const refWib = toWibParts(ref);
  const refIso = `${refWib.year}-${String(refWib.month + 1).padStart(2, "0")}-${String(refWib.date).padStart(2, "0")}`;
  const yestWib = toWibParts(fromWib(refWib.year, refWib.month, refWib.date - 1, 12, 0));
  const yestIso = `${yestWib.year}-${String(yestWib.month + 1).padStart(2, "0")}-${String(yestWib.date).padStart(2, "0")}`;
  const shortFormatted = new Date(`${isoDate}T12:00:00+07:00`).toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  });
  if (isoDate === refIso) return `Hari Ini (${shortFormatted})`;
  if (isoDate === yestIso) return `Kemarin (${shortFormatted})`;
  return shortFormatted;
}

export function resolveHealthDate(text: string, ref: Date = new Date()): ResolvedHealthDate {
  const raw = String(text || "").trim();
  const refWib = toWibParts(ref);

  // 1. Explicit ISO YYYY-MM-DD
  const isoMatch = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const date = fromWib(y, m, d, 12, 0);
    const isoDate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    return { isoDate, date, matched: true, label: formatDateLabelWib(isoDate, ref) };
  }

  // 2. Explicit "16 des" / "tgl 16 desember"
  const monthMatch = raw
    .toLowerCase()
    .match(
      /(?:(?:tanggal|tgl)\s*)?(\d{1,2})\s+(jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|ag(?:u|t|ustus)|sep(?:t|tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)(?:\s+(20\d{2}))?\b/i
    );
  if (monthMatch) {
    const day = Number(monthMatch[1]);
    const mIdx = ID_MONTHS[monthMatch[2].toLowerCase()];
    if (day >= 1 && day <= 31 && mIdx !== undefined) {
      let year = monthMatch[3] ? Number(monthMatch[3]) : refWib.year;
      if (!monthMatch[3] && mIdx > refWib.month) year -= 1;
      const date = fromWib(year, mIdx, day, 12, 0);
      const w = toWibParts(date);
      const isoDate = `${w.year}-${String(w.month + 1).padStart(2, "0")}-${String(w.date).padStart(2, "0")}`;
      return { isoDate, date, matched: true, label: formatDateLabelWib(isoDate, ref) };
    }
  }

  // 3. Explicit DD/MM/YYYY or "tgl DD/MM"
  const slashMatch = raw.match(/(?:(?:tanggal|tgl)\s*(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?|\b(\d{1,2})\/(\d{1,2})\/(20\d{2}))\b/i);
  if (slashMatch) {
    const day = Number(slashMatch[1] || slashMatch[4]);
    const mon = Number(slashMatch[2] || slashMatch[5]) - 1;
    const year = Number(slashMatch[3] || slashMatch[6] || refWib.year);
    if (day >= 1 && day <= 31 && mon >= 0 && mon <= 11) {
      const date = fromWib(year, mon, day, 12, 0);
      const w = toWibParts(date);
      const isoDate = `${w.year}-${String(w.month + 1).padStart(2, "0")}-${String(w.date).padStart(2, "0")}`;
      return { isoDate, date, matched: true, label: formatDateLabelWib(isoDate, ref) };
    }
  }

  // 4. Natural Indonesian date via shared helper
  const natural = parseNaturalDate(raw, ref);
  const w = toWibParts(natural.date);
  const isoDate = `${w.year}-${String(w.month + 1).padStart(2, "0")}-${String(w.date).padStart(2, "0")}`;
  return {
    isoDate,
    date: natural.date,
    matched: Boolean(natural.matchedText),
    label: formatDateLabelWib(isoDate, ref),
  };
}

function maskDateAndMoneyTokens(text: string): string {
  return String(text || "")
    .replace(MONEY_TOKEN_RE, " ")
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ")
    .replace(/(?:tanggal|tgl)\s*\d{1,2}(?:\/\d{1,2}(?:\/20\d{2})?)?/gi, " ")
    .replace(
      /\b\d{1,2}\s+(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|ag(?:u|t|ustus)|sep(?:t|tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)(?:\s+20\d{2})?\b/gi,
      " "
    )
    .replace(/\b\d+\s*hari\s*(?:yang\s*)?lalu\b/gi, " ");
}

function stripDateWordsForNote(text: string): string {
  return text
    .replace(
      /\b(?:kemarin\s+lusa|kemaren\s+lusa|kemarin|kemaren|semalam|semalem|hari\s+ini|\d+\s*hari\s*(?:yang\s*)?lalu)\b/gi,
      " "
    )
    .replace(/(?:tanggal|tgl)\s*\d{1,2}/gi, " ")
    .replace(/\b(?:senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildWibTimestamp(isoDate: string, hour: number, minute: number, dayOffset = 0): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return fromWib(y, m - 1, d + dayOffset, hour, minute);
}

function extractClockTimes(text: string): Array<{ hour: number; minute: number; raw: string; countHint?: number }> {
  const matches: Array<{ hour: number; minute: number; raw: string; countHint?: number }> = [];
  const re =
    /(?:(?:jam|pukul)\s*)?\b(2[0-3]|[01]?\d)(?:[:.](\d{2}))?(?!\d)(?!\s*(?:ml|l|liter|gelas|kg|cm|km|kcal|kal|kalori|k|rb|ribu|jt|menit|mnt)\b)(?:\s*(pagi|siang|sore|malem|malam|subuh|wib))?(?:\s*\((\d{1,2})\s*(?:batang|btg|x)?\))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const full = m[0];
    const hasPrefix = /^(?:jam|pukul)/i.test(full.trim());
    const hasSeparator = Boolean(m[2]);
    const period = (m[3] || "").toLowerCase();
    // Require either "jam/pukul", explicit ":MM" / ".MM", or a time-of-day word so bare numbers ("3 batang") aren't treated as hours
    if (!hasPrefix && !hasSeparator && !period) continue;
    let hour = Number(m[1]);
    const minute = m[2] ? Number(m[2]) : 0;
    if (minute > 59 || hour > 23) continue;
    if ((period === "malem" || period === "malam" || period === "sore") && hour < 12) hour += 12;
    else if (period === "siang" && hour < 11) hour += 12;
    else if (period === "pagi" && hour === 12) hour = 0;
    matches.push({
      hour,
      minute,
      raw: full,
      countHint: m[4] ? Number(m[4]) : undefined,
    });
  }
  return matches;
}

function extractSmokingFromLine(
  line: string,
  isoDate: string,
  inSmokingContext: boolean
): { entries: ParsedSmokingEntry[]; cleanDay: boolean } {
  const lower = line.toLowerCase();
  const hasSmokingWord = /\b(?:rokok|ngerokok|merokok|udud|udut|sebat)\b/i.test(lower);
  const hasStickUnit = /\b(?:batang|btg)\b/i.test(lower);
  if (
    (!hasSmokingWord && !hasStickUnit && !inSmokingContext) ||
    (!hasSmokingWord && !hasStickUnit && OTHER_DOMAIN_LINE_RE.test(lower))
  ) {
    return { entries: [], cleanDay: false };
  }

  // Negation / 0 sticks
  if (
    /\b(?:gak|ga|nggak|enggak|tidak|tdk|no|bebas|tanpa|0|nol)\s*(?:ada\s*)?(?:ngerokok|merokok|rokok|udud|sebat)\b/i.test(
      lower
    ) ||
    /\b(?:rokok|udud)\s*(?:=|:)?\s*(?:0|nol|kosong|aman|clean)\b/i.test(lower)
  ) {
    return { entries: [], cleanDay: true };
  }

  // Exclude finance-only purchase like "beli rokok 34k" without stick counts or clock times
  const masked = maskDateAndMoneyTokens(line);
  const hasMoney = MONEY_TOKEN_RE.test(line);
  MONEY_TOKEN_RE.lastIndex = 0;
  const clocks = extractClockTimes(masked);

  // Extract optional note in parentheses that isn't a stick count
  let defaultNote = "";
  const parenNotes = [...masked.matchAll(/\(([^)]+)\)/g)]
    .map((x) => x[1].trim())
    .filter((x) => !/^\d+\s*(?:batang|btg|x)?$/i.test(x));
  if (parenNotes.length > 0) {
    defaultNote = parenNotes.join("; ");
  } else {
    const reasonMatch = masked.match(
      /\b(?:habis(?!\s+\d+\s*(?:batang|btg|x|bungkus|bks)\b)|stres|bosan|karena|pas|abis(?!\s+\d+\s*(?:batang|btg|x|bungkus|bks)\b))\s+([^,;\n]+)/i
    );
    if (reasonMatch) defaultNote = reasonMatch[0].trim();
  }

  // 1. Period breakdown: e.g. "pagi 1, siang 2, malam 1"
  const periodMatches = [
    ...masked.matchAll(
      /\b(subuh|pagi|siang|sore|malem|malam)\s*(?::|=)?\s*(\d{1,2})\s*(?:batang|btg|x|kali)?\b/gi
    ),
  ];
  if (periodMatches.length > 0) {
    const periodHours: Record<string, number> = {
      subuh: 5,
      pagi: 9,
      siang: 13,
      sore: 16,
      malem: 20,
      malam: 20,
    };
    const entries: ParsedSmokingEntry[] = [];
    for (const pm of periodMatches) {
      const cnt = Number(pm[2]);
      if (cnt <= 0 || cnt > 40) continue;
      const hr = periodHours[pm[1].toLowerCase()] ?? 12;
      entries.push({
        isoDate,
        countDelta: cnt,
        triggerNote: defaultNote || pm[1].toLowerCase(),
        loggedAt: buildWibTimestamp(isoDate, hr, 0),
        timeExplicit: true,
      });
    }
    if (entries.length > 0) return { entries, cleanDay: false };
  }

  // 2. Clock list on smoking line (provided it's not a sleep line)
  const isSleepLine = /\b(?:tidur|bangun|sleep)\b/i.test(lower);
  if (clocks.length > 0 && !isSleepLine && (hasSmokingWord || inSmokingContext)) {
    const noteWithoutTimes = stripDateWordsForNote(
      masked
        .replace(/(?:jam|pukul)\s*\d{1,2}(?:[:.]\d{2})?(?:\s*(?:pagi|siang|sore|malem|malam|wib))?/gi, " ")
        .replace(/\b\d{1,2}[:.]\d{2}\b/g, " ")
        .replace(/\b(?:list|rokok|ngerokok|merokok|udud|sebat|batang|btg|ku|saya|catat|log)\b/gi, " ")
        .replace(/[-*•,:()]/g, " ")
    );
    const entries = clocks.map((c) => ({
      isoDate,
      countDelta: c.countHint && c.countHint > 0 && c.countHint <= 20 ? c.countHint : 1,
      triggerNote: defaultNote || noteWithoutTimes || "chat_backfill",
      loggedAt: buildWibTimestamp(isoDate, c.hour, c.minute),
      timeExplicit: true,
    }));
    return { entries, cleanDay: false };
  }

  // 3. Explicit count (or negative correction)
  const noClockMasked = masked
    .replace(/(?:jam|pukul)\s*\d{1,2}(?:[:.]\d{2})?/gi, " ")
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, " ");

  const isCorrection = /\b(?:koreksi|ralat|kurangi|kurangin|hapus)\b/i.test(lower);
  const signedMatch = noClockMasked.match(/(?:^|\s)([+-])\s*(\d{1,2})\s*(?:batang|btg|x|kali)?(?:\s|$|[.,;])/i);
  const unitMatch = noClockMasked.match(/(\d{1,2})\s*(?:batang|btg|x|kali)\b/i);
  const nearVerbMatch = noClockMasked.match(
    /\b(?:rokok|ngerokok|merokok|udud|udut|sebat)\b[^\d\n,;]{0,16}?(\d{1,2})\b/i
  );

  let count = 0;
  if (signedMatch) {
    const val = Number(signedMatch[2]);
    count = signedMatch[1] === "-" ? -val : val;
  } else if (unitMatch) {
    count = Number(unitMatch[1]);
  } else if (nearVerbMatch && !hasMoney) {
    count = Number(nearVerbMatch[1]);
  } else if (inSmokingContext && /^\s*[-*•]?\s*(\d{1,2})\b/.test(noClockMasked)) {
    const m = noClockMasked.match(/^\s*[-*•]?\s*(\d{1,2})\b/);
    if (m) count = Number(m[1]);
  }

  if (isCorrection && count > 0) count = -count;
  if (count === 0 || Math.abs(count) > 40) {
    return { entries: [], cleanDay: false };
  }

  const timeHint = clocks[0] || resolveTimeWib(line, 12, 0);
  const timeExplicit = clocks.length > 0 || /\b(?:pagi|siang|sore|malem|malam)\b/i.test(lower);
  return {
    entries: [
      {
        isoDate,
        countDelta: count,
        triggerNote: defaultNote || "chat_backfill",
        loggedAt: buildWibTimestamp(isoDate, timeHint.hour, timeHint.minute),
        timeExplicit,
      },
    ],
    cleanDay: false,
  };
}

function extractSleepFromLine(line: string, isoDate: string): ParsedSleepEntry | null {
  const lower = line.toLowerCase();
  if (!/\b(?:tidur|sleep|jam\s+tidur|ketiduran)\b/i.test(lower)) return null;

  // If line ONLY says "tidur tanpa hp" without clock/duration/tepat, let habit extractor handle sleep_no_hp
  const hasTimeOrDuration =
    extractClockTimes(line).length > 0 ||
    /\b\d+(?:[.,]\d+)?\s*(?:jam|menit|mnt)\b/i.test(lower) ||
    /\btidur\s+(?:tepat|on\s*time)\b/i.test(lower);
  if (!hasTimeOrDuration) return null;

  const bedMatch = line.match(
    /(?:tidur|ketiduran|sleep)\s*(?:jam|pukul)?\s*(2[0-3]|[01]?\d)(?:[:.](\d{2}))?(?!\d)(?:\s*(pagi|malam|malem|subuh))?/i
  );
  const wakeMatch = line.match(
    /bangun\s*(?:jam|pukul)?\s*(2[0-3]|[01]?\d)(?:[:.](\d{2}))?(?!\d)(?:\s*(pagi|siang))?/i
  );
  const durHourMatch = lower.match(/\btidur\s+(?:selama\s+)?(\d+(?:[.,]\d+)?)\s*jam\b/i);

  let bedtime: Date | null = null;
  let bedtimeLabel = "";
  let bedHour = 22;
  let bedMin = 30;
  let hasBedtime = false;

  if (bedMatch) {
    hasBedtime = true;
    bedHour = Number(bedMatch[1]);
    bedMin = bedMatch[2] ? Number(bedMatch[2]) : 0;
    const period = (bedMatch[3] || "").toLowerCase();
    if ((period === "malam" || period === "malem") && bedHour < 12) bedHour += 12;
    else if (!period && bedHour >= 7 && bedHour <= 11 && /\b(?:malam|malem|semalam|semalem)\b/i.test(lower)) {
      bedHour += 12;
    }
    const dayOffset = bedHour < 5 ? 1 : 0;
    bedtime = buildWibTimestamp(isoDate, bedHour, bedMin, dayOffset);
    bedtimeLabel = `${String(bedHour).padStart(2, "0")}:${String(bedMin).padStart(2, "0")}`;
  } else if (/\btidur\s+(?:tepat|on\s*time)\b/i.test(lower)) {
    hasBedtime = true;
    bedHour = 22;
    bedMin = 30;
    bedtime = buildWibTimestamp(isoDate, 22, 30);
    bedtimeLabel = "22:30";
  }

  let waketime: Date | null = null;
  let durationMin = 0;
  if (wakeMatch) {
    const wHour = Number(wakeMatch[1]);
    const wMin = wakeMatch[2] ? Number(wakeMatch[2]) : 0;
    const wakeDayOffset = hasBedtime && (bedHour >= 12 || bedHour < 5) ? 1 : 0;
    waketime = buildWibTimestamp(isoDate, wHour, wMin, wakeDayOffset);
    if (bedtime) {
      const diff = Math.round((waketime.getTime() - bedtime.getTime()) / 60_000);
      if (diff > 0 && diff <= 960) durationMin = diff;
    }
  }

  if (durationMin === 0 && durHourMatch) {
    durationMin = Math.round(Number(durHourMatch[1].replace(",", ".")) * 60);
  } else if (durationMin === 0 && /\btidur\s+(?:tepat|on\s*time)\b/i.test(lower)) {
    durationMin = 420;
  } else if (
    durationMin === 0 &&
    hasBedtime &&
    bedHour >= 19 &&
    (bedHour < 22 || (bedHour === 22 && bedMin <= 30))
  ) {
    durationMin = 420;
  }

  const onTime =
    /\btidur\s+(?:tepat|on\s*time)\b/i.test(lower) ||
    (hasBedtime && bedHour >= 19 && (bedHour < 22 || (bedHour === 22 && bedMin <= 30)));

  return {
    isoDate,
    bedtime,
    waketime,
    durationMin,
    onTime,
    bedtimeLabel: bedtimeLabel || (durationMin > 0 ? `${Math.round(durationMin / 60)}j` : "Tercatat"),
  };
}

function extractBodyMetricFromLine(line: string, isoDate: string): ParsedBodyMetricEntry | null {
  const masked = maskDateAndMoneyTokens(line);
  let waterMl: number | undefined;
  let weightKg: number | undefined;
  let waistCm: number | undefined;

  const waterMatch =
    masked.match(/(?:air(?:\s+minum)?|minum(?:\s+air)?|hidrasi)\s*(?::|=|\+)?\s*(\d+(?:[.,]\d+)?)\s*(ml|l|liter|gelas)\b/i) ||
    masked.match(/\b(\d+(?:[.,]\d+)?)\s*(ml|l|liter|gelas)\s*(?:air(?:\s+minum)?|minum)\b/i);
  if (waterMatch) {
    const val = Number(waterMatch[1].replace(",", "."));
    const unit = waterMatch[2].toLowerCase();
    if (Number.isFinite(val) && val > 0) {
      waterMl = unit === "l" || unit === "liter" ? Math.round(val * 1000) : unit === "gelas" ? Math.round(val * 250) : Math.round(val);
    }
  }

  const weightMatch = masked.match(/\b(?:berat(?:\s+badan)?|bb)\s*(?::|=)?\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kg)?\b/i);
  if (weightMatch) {
    const w = Number(weightMatch[1].replace(",", "."));
    if (w >= 30 && w <= 250) weightKg = w;
  }

  const waistMatch = masked.match(/\b(?:lingkar\s+perut|perut|pinggang|waist)\s*(?::|=)?\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:cm)?\b/i);
  if (waistMatch) {
    const c = Number(waistMatch[1].replace(",", "."));
    if (c >= 45 && c <= 200) waistCm = c;
  }

  if (waterMl === undefined && weightKg === undefined && waistCm === undefined) return null;
  return { isoDate, waterMl, weightKg, waistCm };
}

function extractHabitsFromLine(line: string, isoDate: string): ParsedHabitEntry[] {
  const lower = line.toLowerCase();
  const out: ParsedHabitEntry[] = [];

  if (/\bbab\b/i.test(lower)) {
    if (/\b(?:bawa\s+hp|main\s+hp|kambuh|gagal)\b/i.test(lower)) {
      out.push({ isoDate, kind: "bab_relapse" });
    } else if (/\b(?:tanpa\s+hp|ga\s+bawa\s+hp|gak\s+bawa\s+hp|tidak\s+bawa\s+hp|bersih|aman|sukses|berhasil)\b/i.test(lower)) {
      out.push({ isoDate, kind: "bab_clean" });
    }
  }

  if (/\b(?:scroll|doomscroll)\b/i.test(lower)) {
    if (/\b(?:kebablasan|lama|gagal|kambuh)\b/i.test(lower) || (!/\b(?:tanpa|no|anti|stop)\b/i.test(lower) && /\bdoomscroll\b/i.test(lower))) {
      out.push({ isoDate, kind: "scroll_relapse" });
    } else if (/\b(?:<\s*30|aman|bersih|sukses|tanpa\s+doomscroll|no\s+doomscroll|berhasil)\b/i.test(lower)) {
      out.push({ isoDate, kind: "scroll_clean" });
    }
  }

  if (/\b(?:cuci\s+muka|facial\s+wash)\b/i.test(lower)) {
    out.push({ isoDate, kind: "face_wash_night" });
  }
  if (/\b(?:gosok\s+gigi|sikat\s+gigi)\b/i.test(lower)) {
    out.push({ isoDate, kind: "brush_teeth_night" });
  }
  if (/\btidur\s+(?:tanpa|ga\s+bawa|gak\s+bawa|tidak\s+bawa|no)\s+hp\b/i.test(lower)) {
    out.push({ isoDate, kind: "sleep_no_hp" });
  }
  if (/\b(?:olahraga\s+pagi|workout\s+pagi|gerak\s+pagi)\b/i.test(lower)) {
    out.push({ isoDate, kind: "morning_workout" });
  }
  if (/\b(?:tahan\s+rokok|hold\s+rokok|nahan\s+rokok|tahan\s+craving|craving\s+(?:aman|menang|sukses))\b/i.test(lower)) {
    out.push({ isoDate, kind: "craving", note: "chat_hold" });
  }

  return out;
}

function extractWorkoutFromLine(line: string, isoDate: string): ParsedWorkoutEntry | null {
  const lower = line.toLowerCase();
  const sportMatch = lower.match(
    /\b(lari|run|jogging|jalan(?:\s+kaki)?|walk|sepeda|gowes|ride|gym|strength|angkat\s+beban|badminton|renang|swim|workout)\b/i
  );
  if (!sportMatch) return null;

  const masked = maskDateAndMoneyTokens(line);
  const durMinMatch = masked.match(/(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min)\b/i);
  const durHourMatch = masked.match(/(\d+(?:[.,]\d+)?)\s*jam\b/i);
  const distMatch = masked.match(/(\d+(?:[.,]\d+)?)\s*km\b/i);
  const kcalMatch = masked.match(/(\d{2,4})\s*(?:kcal|kal|kalori)\b/i);

  if (!durMinMatch && !durHourMatch && !distMatch && !kcalMatch) return null;

  const rawSport = sportMatch[1].toLowerCase();
  const sportMap: Array<[RegExp, string, number]> = [
    [/lari|run|jogging/, "Run", 8],
    [/jalan|walk/, "Walk", 4],
    [/sepeda|gowes|ride/, "Ride", 7],
    [/gym|strength|angkat/, "Strength", 6],
    [/badminton/, "Badminton", 7],
    [/renang|swim/, "Swim", 8],
  ];
  const matchedSport = sportMap.find(([re]) => re.test(rawSport));
  const sportType = matchedSport?.[1] || "Workout";
  const kcalRate = matchedSport?.[2] || 6;

  const durationMin = durMinMatch
    ? Math.round(Number(durMinMatch[1].replace(",", ".")))
    : durHourMatch
      ? Math.round(Number(durHourMatch[1].replace(",", ".")) * 60)
      : distMatch
        ? Math.max(15, Math.round(Number(distMatch[1].replace(",", ".")) * 7))
        : 30;
  const distanceKm = distMatch ? Number(distMatch[1].replace(",", ".")) : 0;
  const caloriesBurned = kcalMatch
    ? Number(kcalMatch[1])
    : Math.max(50, Math.round(durationMin * kcalRate));

  const time = resolveTimeWib(line, 7, 0);
  return {
    isoDate,
    sportType,
    title: `${sportType}${distanceKm > 0 ? ` ${distanceKm} km` : ""} (${durationMin}m)`,
    durationSec: Math.max(60, durationMin * 60),
    distanceM: Math.round(distanceKm * 1000),
    caloriesBurned,
    startedAt: buildWibTimestamp(isoDate, time.hour, time.minute),
  };
}

function extractPrayersFromLine(line: string, isoDate: string): ParsedPrayerEntry | null {
  const lower = line.toLowerCase();
  if (!/\b(?:sholat|salat|shalat)\b/i.test(lower)) return null;
  if (/\b(?:lengkap|semua|full|5\s*waktu|lima\s*waktu)\b/i.test(lower)) {
    return { isoDate, prayers: [...PRAYER_LIST] };
  }
  const picked: PrayerStatusItem["name"][] = [];
  if (/\bsubuh\b/i.test(lower)) picked.push("subuh");
  if (/\b(?:dzuhur|zuhur|dhuhur)\b/i.test(lower)) picked.push("dzuhur");
  if (/\b(?:ashar|asar)\b/i.test(lower)) picked.push("ashar");
  if (/\b(?:maghrib|magrib)\b/i.test(lower)) picked.push("maghrib");
  if (/\b(?:isya|isha)\b/i.test(lower)) picked.push("isya");
  return picked.length > 0 ? { isoDate, prayers: picked } : null;
}

function extractFoodRequestsFromLine(
  line: string,
  isoDate: string,
  refDate: Date,
  hasDateContext: boolean
): ParsedFoodRequest[] {
  const clauses = line
    .split(/[,;\n]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const out: ParsedFoodRequest[] = [];

  for (const clause of clauses) {
    const lower = clause.toLowerCase();
    // Never mistake smoking triggers ("habis makan"), sleep, habits, water, or workout for food logs
    if (
      /\b(?:rokok|ngerokok|merokok|udud|udut|sebat|batang|btg|tidur|bangun|bab|scroll|doomscroll|cuci\s+muka|gosok\s+gigi|sikat\s+gigi|sholat|salat|craving|tahan\s+rokok|hold\s+rokok)\b/i.test(
        lower
      )
    ) {
      continue;
    }
    // Never count someone else's meal / debt talangan as the user's own calorie intake
    if (
      /\b(?:bayarin|beliin|talangin|nalangin|pinjemin|minjemin|traktir|utang|hutang|piutang)\b/i.test(
        lower
      )
    ) {
      continue;
    }
    if (/\b\d+(?:[.,]\d+)?\s*(?:ml|liter|gelas|kg|cm|km|menit|mnt)\b/i.test(lower) && !FOOD_DETAIL_RE.test(lower)) {
      continue;
    }

    const cleanClause = maskDateAndMoneyTokens(clause)
      .replace(/^[-*•]\s*/, "")
      .replace(/\b(?:jam|pukul)\s*\d{1,2}(?:[:.]\d{2})?/gi, " ")
      .replace(/^(?:(?:terus|trs|lalu|kemudian|sama|dan|juga)\s+)+/i, "")
      .replace(
        /\s+(?:pake|pakai|via|dari|dr)\s+(?:cash|tunai|bni|wondr|wonder|saqu|saku|shopeepay|shoppepay|spay|spaylater|paylater|spl|qris|dana|transfer|tf)(?:\s+semua(?:nya)?)?\s*$/i,
        ""
      )
      .replace(/\s+semua(?:nya)?\s*$/i, "")
      .replace(/\s*\+\s*/g, " + ")
      .replace(/^(?:\+\s*)+|(?:\s*\+)+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanClause) continue;

    const isCasualOpinion = /\b(?:suka|favorit|enak|bagus|tinggi|rendah|mengandung|proteinnya|manfaat)\b/i.test(
      cleanClause
    );
    if (isCasualOpinion && !/\b(?:catat|log|masukin)\b/i.test(cleanClause)) {
      continue;
    }

    const preset = matchTkpiPreset(cleanClause);
    const kcalMatch = cleanClause.match(/(\d{2,4})\s*(?:kcal|kal|kalori)\b/i);
    const hasMealPrefix = EXPLICIT_FOOD_LOG_CUE_RE.test(cleanClause);
    const hasFoodDetail = FOOD_DETAIL_RE.test(cleanClause);
    const hasPortionCue = FOOD_PORTION_CUE_RE.test(cleanClause);

    if (!preset && !kcalMatch) {
      if (!hasFoodDetail) continue;
      if (!hasMealPrefix && !hasDateContext && !hasPortionCue) continue;
    }
    // Avoid bare generic words like just "makan" or "kopi" without detail unless kcal is specified
    if (!preset && !kcalMatch && /^(?:makan|sarapan|minum|kopi|teh|jajan)$/i.test(cleanClause)) {
      continue;
    }

    const explicitTime = extractClockTimes(clause)[0];
    const slotGuess = inferMealSlotFromTextAndTime(clause, refDate);
    const defaultSlotHour: Record<typeof slotGuess, number> = {
      breakfast: 8,
      lunch: 12,
      snack: 15,
      dinner: 19,
    };
    const hr = explicitTime ? explicitTime.hour : defaultSlotHour[slotGuess];
    const min = explicitTime ? explicitTime.minute : 0;
    const loggedAt = buildWibTimestamp(isoDate, hr, min);

    out.push({
      isoDate,
      query: cleanClause,
      mealSlot: slotGuess,
      loggedAt,
      explicitCalories: kcalMatch ? Number(kcalMatch[1]) : undefined,
      presetEstimate: preset
        ? {
            title: preset.title,
            grams: preset.grams,
            calories: preset.calories,
            proteinG: preset.proteinG,
            carbsG: preset.carbsG,
            fatG: preset.fatG,
            fiberG: preset.fiberG,
            hiddenCalorieQuestion: preset.hiddenCalorieQuestion,
          }
        : undefined,
    });
  }

  return out;
}

export function parseHealthChatMessage(
  rawText: string,
  refDate: Date = new Date()
): HealthChatPlan | null {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Explicit slash commands for health history/backfill
  if (/^\/rokok(?:\s|$)/i.test(lower)) {
    const arg = text.replace(/^\/rokok\s*/i, "").trim();
    const resolved = resolveHealthDate(arg || "hari ini", refDate);
    return { kind: "query_smoking", date: resolved };
  }
  if (/^\/rekap\s+\S+/i.test(lower)) {
    const arg = text.replace(/^\/rekap\s*/i, "").trim();
    const resolved = resolveHealthDate(arg, refDate);
    return { kind: "query_summary", date: resolved };
  }
  if (lower.startsWith("/")) return null;

  // 2. Natural read queries ("list rokok kemarin", "cek rokok kemarin", "rekap health kemarin")
  const hasQueryVerb = /\b(?:list|lihat|cek|berapa|rekap|riwayat|history|status|total)\b/i.test(lower);
  const hasWriteCue =
    /\b(?:catat|log|tambah|input|masukin|isi|koreksi|ralat|kurangi)\b/i.test(lower) ||
    /(?:^|\s)[+-]\s*\d+/.test(lower) ||
    /\b\d{1,2}\s*(?:batang|btg|x|kali|ml|liter|l|gelas|kg|cm|kcal|kal|menit|mnt|km)\b/i.test(
      maskDateAndMoneyTokens(lower)
    ) ||
    extractClockTimes(lower).length > 0 ||
    /\n\s*[-*•]/.test(text);

  if (hasQueryVerb && !hasWriteCue) {
    const resolved = resolveHealthDate(text, refDate);
    if (/\b(?:rokok|udud|udut|sebat|batang)\b/i.test(lower)) {
      return { kind: "query_smoking", date: resolved };
    }
    if (
      /\b(?:health|kesehatan|kalori|habit|tidur|harian)\b/i.test(lower) &&
      !FOOD_DETAIL_RE.test(lower)
    ) {
      return { kind: "query_summary", date: resolved };
    }
  }

  // 3. Avoid hijacking conversational questions ("apakah rokok 3 batang bahaya?", "berapa kalori martabak 3 biji")
  const looksLikeQuestion =
    text.includes("?") ||
    /^(?:kenapa|mengapa|apakah|bagaimana|gimana|bolehkah|mending|tips|cara|efek|bahaya|normal|berapa)\b/i.test(
      lower
    );
  if (looksLikeQuestion && !/\b(?:catat|log|masukin)\b/i.test(lower)) {
    return null;
  }

  // 4. Parse line-by-line (supporting sectioned multi-line backfill)
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const globalDate = resolveHealthDate(text, refDate);
  let currentDate = globalDate;
  let currentSmokingContext = false;

  const smokingEntries: ParsedSmokingEntry[] = [];
  const sleepEntries: ParsedSleepEntry[] = [];
  const metrics: ParsedBodyMetricEntry[] = [];
  const habits: ParsedHabitEntry[] = [];
  const workouts: ParsedWorkoutEntry[] = [];
  const prayers: ParsedPrayerEntry[] = [];
  const foodRequests: ParsedFoodRequest[] = [];

  for (const rawLine of lines) {
    let workingLine = rawLine;
    const headerMatch = rawLine.match(DATE_HEADER_ONLY_RE);
    const isSectionHeader =
      headerMatch && (rawLine.includes(":") || !(headerMatch[2] || "").trim());
    if (isSectionHeader && headerMatch) {
      const headerDate = resolveHealthDate(headerMatch[1], refDate);
      if (headerDate.matched) {
        currentDate = headerDate;
      }
      const headerPrefix = rawLine.includes(":")
        ? rawLine.slice(0, rawLine.indexOf(":"))
        : rawLine;
      currentSmokingContext = /\b(?:rokok|udud|udut|sebat)\b/i.test(headerPrefix);
      workingLine = (headerMatch[2] || "").trim();
      if (!workingLine) continue;
    }

    const lineDateCandidate = resolveHealthDate(workingLine, refDate);
    if (lineDateCandidate.matched) {
      currentDate = lineDateCandidate;
    }
    const lineDate = lineDateCandidate.matched ? lineDateCandidate : currentDate;
    const isoDate = lineDate.isoDate;

    const smokeRes = extractSmokingFromLine(workingLine, isoDate, currentSmokingContext);
    if (smokeRes.entries.length > 0) smokingEntries.push(...smokeRes.entries);
    if (smokeRes.cleanDay) habits.push({ isoDate, kind: "smoking_clean" });

    const sleepRes = extractSleepFromLine(workingLine, isoDate);
    if (sleepRes) sleepEntries.push(sleepRes);

    const metricRes = extractBodyMetricFromLine(workingLine, isoDate);
    if (metricRes) metrics.push(metricRes);

    const habitRes = extractHabitsFromLine(workingLine, isoDate);
    if (habitRes.length > 0) habits.push(...habitRes);

    const workoutRes = extractWorkoutFromLine(workingLine, isoDate);
    if (workoutRes) workouts.push(workoutRes);

    const prayerRes = extractPrayersFromLine(workingLine, isoDate);
    if (prayerRes) prayers.push(prayerRes);

    const foodRes = extractFoodRequestsFromLine(
      workingLine,
      isoDate,
      refDate,
      lineDate.matched
    );
    if (foodRes.length > 0) foodRequests.push(...foodRes);
  }

  const totalActions =
    smokingEntries.length +
    sleepEntries.length +
    metrics.length +
    habits.length +
    workouts.length +
    prayers.length +
    foodRequests.length;

  if (totalActions === 0) return null;

  return {
    kind: "log_actions",
    primaryDate: currentDate.matched ? currentDate : globalDate,
    smokingEntries,
    sleepEntries,
    metrics,
    habits,
    workouts,
    prayers,
    foodRequests,
  };
}

function formatWibClockShort(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export interface HealthChatExecutionResult {
  handled: boolean;
  replyText: string;
  targetIsoDate: string;
  targetDateLabel: string;
  primaryFoodId?: string;
  foodMeta?: {
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    hiddenCalorieQuestion?: string;
  };
  loggedCount: number;
  loggedFoodCount: number;
}

const HABIT_LABELS: Record<ParsedHabitEntry["kind"], string> = {
  bab_clean: "BAB tanpa HP (bersih)",
  bab_relapse: "BAB masih bawa HP",
  scroll_clean: "Scroll < 30 menit (aman)",
  scroll_relapse: "Scroll kebablasan",
  face_wash_night: "Cuci muka malam",
  brush_teeth_night: "Gosok gigi malam",
  sleep_no_hp: "Tidur tanpa bawa HP",
  morning_workout: "Olahraga pagi",
  craving: "Tahan craving rokok",
  smoking_clean: "0 batang rokok (bersih)",
};

export async function executeHealthChatMessage(params: {
  userId: string;
  text: string;
  topic: ChatTopic;
  isDemo: boolean;
  refDate?: Date;
  byokGeminiKey?: string | null;
  source?: "web" | "telegram";
  allowFinanceTopic?: boolean;
}): Promise<HealthChatExecutionResult | null> {
  if (
    params.topic !== "health" &&
    params.topic !== "general" &&
    params.topic !== "briefing" &&
    !(params.topic === "finance" && params.allowFinanceTopic)
  ) {
    return null;
  }

  const refDate = params.refDate || new Date();
  const plan = parseHealthChatMessage(params.text, refDate);
  if (!plan) return null;
  if (params.topic === "finance" && plan.kind !== "log_actions") return null;

  if (params.isDemo) {
    if (plan.kind === "query_smoking") {
      return {
        handled: true,
        targetIsoDate: plan.date.isoDate,
        targetDateLabel: plan.date.label,
        loggedCount: 0,
        loggedFoodCount: 0,
        replyText: `Simulasi #health (Demo) — Riwayat Rokok ${plan.date.label}:\n• Total: 1 / 4 batang\n• Contoh format backfill: "kemarin rokok 3 batang" atau "kemarin rokok jam 09:00, 14:30, 21:00".`,
      };
    }
    if (plan.kind === "query_summary") {
      return {
        handled: true,
        targetIsoDate: plan.date.isoDate,
        targetDateLabel: plan.date.label,
        loggedCount: 0,
        loggedFoodCount: 0,
        replyText: `Simulasi Rekap Health ${plan.date.label} (Demo):\n• Rokok: 1/4 btg\n• Kalori: 1.485 / 2.050 kcal\n• Tidur: 6j 45m`,
      };
    }
    const demoLines: string[] = [];
    if (plan.smokingEntries.length > 0) {
      const sum = plan.smokingEntries.reduce((a, b) => a + b.countDelta, 0);
      demoLines.push(`• Rokok: ${sum > 0 ? `+${sum}` : sum} batang`);
    }
    for (const s of plan.sleepEntries) demoLines.push(`• Tidur: ${s.bedtimeLabel}${s.onTime ? " (tepat waktu)" : ""}`);
    for (const m of plan.metrics) {
      if (m.waterMl) demoLines.push(`• Air minum: +${m.waterMl} ml`);
      if (m.weightKg) demoLines.push(`• Berat: ${m.weightKg} kg`);
      if (m.waistCm) demoLines.push(`• Lingkar perut: ${m.waistCm} cm`);
    }
    for (const h of plan.habits) demoLines.push(`• ${HABIT_LABELS[h.kind]}`);
    for (const w of plan.workouts) demoLines.push(`• Workout: ${w.title} (-${w.caloriesBurned} kcal)`);
    for (const p of plan.prayers) demoLines.push(`• Sholat: ${p.prayers.join(", ")}`);
    for (const f of plan.foodRequests) {
      const cal = f.presetEstimate?.calories ?? f.explicitCalories ?? 480;
      demoLines.push(`• Makan (${f.mealSlot}): ${f.presetEstimate?.title || f.query} (${cal} kcal)`);
    }
    return {
      handled: true,
      targetIsoDate: plan.primaryDate.isoDate,
      targetDateLabel: plan.primaryDate.label,
      loggedCount: demoLines.length,
      loggedFoodCount: plan.foodRequests.length,
      replyText: `Simulasi Backfill #health · ${plan.primaryDate.label} (Demo):\n${demoLines.join("\n")}`,
    };
  }

  // Live Neon Queries
  if (plan.kind === "query_smoking") {
    const res = await listSmokingLogsForDate(params.userId, plan.date.isoDate);
    if (res.items.length === 0) {
      return {
        handled: true,
        targetIsoDate: res.isoDate,
        targetDateLabel: plan.date.label,
        loggedCount: 0,
        loggedFoodCount: 0,
        replyText:
          `Riwayat Rokok · ${plan.date.label}:\nBelum ada catatan (0 / ${res.quota} btg).\n` +
          `Mau backfill? Ketik mis. "kemarin rokok 3 batang" atau "kemarin rokok jam 09:00, 14:30, 21:00".`,
      };
    }
    const rowsText = res.items
      .map(
        (it) =>
          `• ${formatWibClockShort(it.loggedAt)} WIB — ${it.countDelta > 0 ? `+${it.countDelta}` : it.countDelta} btg${
            it.triggerNote && it.triggerNote !== "tap" && it.triggerNote !== "chat_backfill"
              ? ` (${it.triggerNote})`
              : ""
          }`
      )
      .join("\n");
    return {
      handled: true,
      targetIsoDate: res.isoDate,
      targetDateLabel: plan.date.label,
      loggedCount: 0,
      loggedFoodCount: 0,
      replyText: `Riwayat Rokok · ${plan.date.label}:\n${rowsText}\n\nTotal: ${res.totalSticks} / ${res.quota} btg`,
    };
  }

  if (plan.kind === "query_summary") {
    const sum = await getHealthDaySummary(params.userId, plan.date.isoDate);
    const doneHabits = sum.checkins.filter((c) => c.completed).map((c) => c.habit_slug);
    const cleanIncidents = sum.incidents
      .filter((i) => i.status === "clean_day")
      .map((i) => i.habit_slug);
    const habitTags = Array.from(new Set([...doneHabits, ...cleanIncidents]));
    const prayersDone = sum.prayers.filter((p) => p.checked_in).length;
    const sleepStr = sum.sleep
      ? `${sum.sleep.bedtimeHhmm || "-"} WIB (${Math.floor(sum.sleep.durationMin / 60)}j ${sum.sleep.durationMin % 60}m)`
      : "Belum dicatat";
    const lines = [
      `Rekap Health · ${plan.date.label} (0 Token):`,
      `• Rokok: ${sum.smoking.totalSticks} / ${sum.smoking.quota} btg`,
      `• Kalori: ${sum.caloriesIn.toLocaleString("id-ID")} kcal (P ${sum.proteinG}g · ${sum.foods.length} makan)`,
      `• Tidur: ${sleepStr}`,
      `• Air Minum: ${sum.waterMl.toLocaleString("id-ID")} ml${sum.weightKg ? ` · BB ${sum.weightKg} kg` : ""}`,
      `• Sholat: ${prayersDone}/5`,
      habitTags.length > 0 ? `• Habit Tercatat: ${habitTags.join(", ")}` : "• Habit: belum ada check-in",
    ];
    if (sum.workouts.length > 0) {
      lines.push(`• Olahraga: ${sum.workouts.map((w) => w.title).join(", ")}`);
    }
    return {
      handled: true,
      targetIsoDate: sum.isoDate,
      targetDateLabel: plan.date.label,
      loggedCount: 0,
      loggedFoodCount: 0,
      replyText: lines.join("\n"),
    };
  }

  // Live Neon Backfill / Log Execution
  const summaryLines: string[] = [];
  let primaryFoodId: string | undefined;
  let foodMeta: HealthChatExecutionResult["foodMeta"];
  let loggedFoodCount = 0;
  const sourceLabel = params.source || "web";

  if (plan.smokingEntries.length > 0) {
    const byDate = new Map<string, ParsedSmokingEntry[]>();
    for (const entry of plan.smokingEntries) {
      const arr = byDate.get(entry.isoDate) || [];
      arr.push(entry);
      byDate.set(entry.isoDate, arr);
    }
    for (const [isoDate, entries] of byDate.entries()) {
      const res = await insertSmokingLogs({
        userId: params.userId,
        entries: entries.map((e) => ({
          countDelta: e.countDelta,
          triggerNote: e.triggerNote,
          loggedAt: e.loggedAt,
        })),
      });
      const dateLbl = formatDateLabelWib(isoDate, refDate);
      summaryLines.push(
        `• Rokok (${dateLbl}): ${res.addedSticks > 0 ? `+${res.addedSticks}` : res.addedSticks} btg -> total ${res.dayTotal}/${res.quota} btg`
      );
    }
  }

  for (const s of plan.sleepEntries) {
    await upsertSleepLog({
      userId: params.userId,
      sleepDate: s.isoDate,
      bedtime: s.bedtime,
      waketime: s.waketime,
      durationMin: s.durationMin,
      onTime: s.onTime,
    });
    summaryLines.push(
      `• Tidur (${formatDateLabelWib(s.isoDate, refDate)}): ${s.bedtimeLabel}${
        s.durationMin > 0 ? ` · ${Math.floor(s.durationMin / 60)}j ${s.durationMin % 60}m` : ""
      }${s.onTime ? " (tepat waktu)" : ""}`
    );
  }

  for (const m of plan.metrics) {
    await recordBodyMetric({
      userId: params.userId,
      waterMl: m.waterMl,
      weightKg: m.weightKg,
      waistCm: m.waistCm,
      targetDate: m.isoDate,
    });
    const parts: string[] = [];
    if (m.waterMl) parts.push(`Air +${m.waterMl} ml`);
    if (m.weightKg) parts.push(`BB ${m.weightKg} kg`);
    if (m.waistCm) parts.push(`Perut ${m.waistCm} cm`);
    summaryLines.push(`• Body & Hidrasi: ${parts.join(" · ")}`);
  }

  for (const h of plan.habits) {
    if (h.kind === "bab_clean" || h.kind === "bab_relapse") {
      await recordHabitIncidentStatus({
        userId: params.userId,
        habitSlug: "bab_no_hp",
        status: h.kind === "bab_clean" ? "clean_day" : "relapsed",
        occurredDate: h.isoDate,
        source: sourceLabel,
      });
    } else if (h.kind === "scroll_clean" || h.kind === "scroll_relapse") {
      await recordHabitIncidentStatus({
        userId: params.userId,
        habitSlug: "scroll_under_30m",
        status: h.kind === "scroll_clean" ? "clean_day" : "relapsed",
        occurredDate: h.isoDate,
        source: sourceLabel,
      });
    } else if (h.kind === "smoking_clean") {
      await recordHabitIncidentStatus({
        userId: params.userId,
        habitSlug: "smoking_tapering",
        status: "clean_day",
        occurredDate: h.isoDate,
        source: sourceLabel,
      });
    } else if (h.kind === "craving") {
      await recordHabitCheckin({
        userId: params.userId,
        action: "craving",
        triggerTag: h.note || "chat",
        source: sourceLabel,
        targetDate: h.isoDate,
      });
    } else {
      await recordHabitCheckin({
        userId: params.userId,
        action: h.kind,
        completed: true,
        source: sourceLabel,
        targetDate: h.isoDate,
      });
    }
    summaryLines.push(`• ${HABIT_LABELS[h.kind]}`);
  }

  for (const w of plan.workouts) {
    await insertWorkoutLog({
      userId: params.userId,
      source: sourceLabel,
      sportType: w.sportType,
      title: w.title,
      durationSec: w.durationSec,
      distanceM: w.distanceM,
      caloriesBurned: w.caloriesBurned,
      startedAt: w.startedAt,
    });
    summaryLines.push(`• Olahraga: ${w.title} (-${w.caloriesBurned} kcal)`);
  }

  for (const p of plan.prayers) {
    for (const name of p.prayers) {
      await togglePrayerCheckin({
        userId: params.userId,
        prayerName: name,
        checkedIn: true,
        targetDate: p.isoDate,
      });
    }
    summaryLines.push(`• Sholat (${p.prayers.length}): ${p.prayers.join(", ")}`);
  }

  for (const f of plan.foodRequests) {
    let est = f.presetEstimate || null;
    if (!est && f.explicitCalories && f.explicitCalories > 0) {
      est = {
        title: f.query.replace(/\d+\s*(?:kcal|kal|kalori)\b/gi, "").trim() || f.query,
        grams: 300,
        calories: f.explicitCalories,
        proteinG: Math.round((f.explicitCalories * 0.2) / 4),
        carbsG: Math.round((f.explicitCalories * 0.5) / 4),
        fatG: Math.round((f.explicitCalories * 0.3) / 9),
        fiberG: 4,
      };
    }
    if (!est) {
      const ai = await generateCielText({
        prompt: `Estimasi gizi 1 porsi makanan/minuman Indonesia sesuai TKPI Kemenkes RI.
Menu: "${f.query}".
Balas HANYA JSON valid:
{"title":"nama menu singkat","grams":300,"calories":480,"proteinG":25,"carbsG":55,"fatG":15,"fiberG":4,"hiddenCalorieQuestion":"maks 1 pertanyaan singkat atau kosong"}`,
        byokGeminiKey: params.byokGeminiKey,
        maxTokens: 220,
      });
      est = parseAiFoodScanJson(ai.text);
    }
    if (est && est.calories > 0) {
      const saved = await insertFoodLog({
        userId: params.userId,
        mealSlot: f.mealSlot,
        title: est.title,
        grams: est.grams,
        calories: est.calories,
        proteinG: est.proteinG,
        carbsG: est.carbsG,
        fatG: est.fatG,
        fiberG: est.fiberG,
        source: sourceLabel === "telegram" ? "telegram" : "web_chat",
        loggedAt: f.loggedAt,
      });
      loggedFoodCount += 1;
      if (!primaryFoodId) {
        primaryFoodId = saved.id;
        foodMeta = est;
      }
      summaryLines.push(
        `• Makan (${f.mealSlot}): ${est.title} (${est.calories} kcal · P ${est.proteinG}g · TKPI)`
      );
    }
  }

  if (summaryLines.length === 0) return null;

  return {
    handled: true,
    targetIsoDate: plan.primaryDate.isoDate,
    targetDateLabel: plan.primaryDate.label,
    primaryFoodId,
    foodMeta,
    loggedCount: summaryLines.length,
    loggedFoodCount,
    replyText: `Tercatat ke Health · ${plan.primaryDate.label}:\n${summaryLines.join("\n")}`,
  };
}
