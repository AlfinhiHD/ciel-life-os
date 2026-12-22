import { GoogleGenAI, Type } from "@google/genai";
import { normalizeImageMimeType } from "./ai/provider.ts";
import {
  buildAdvisorPersonaInstruction,
  fromWib,
  normalizeAgent,
  parseAmount,
  resolveUserCall,
  toWibParts,
  type DiabloDebt,
  type DiabloFixedCost,
  type DiabloInstallment,
  type DiabloPaydayPlanItem,
  type DiabloSavingsPot,
  type DiabloTransaction,
  type DiabloWallet,
  type DiabloWishlist,
  type FinanceOverview,
} from "./finance.ts";

// ============================================================================
// Expense Skills Dictionary & Classifier (embedded for Vercel Serverless safety)
// ============================================================================

const SKILLS_KAMUS_MD = `
hadiah, kado, hampers, bunga, buket, anniv, anniversary, ultah, traktir pacar, buat cewe, buat cewek, buat pacar, buat doi, buat ayang | Belanja & Barang | GIFT
laptop, hp, handphone, gadget, keyboard, mouse, monitor, headset, earphone, tws, charger, powerbank, ssd, flashdisk, sepatu, jaket, tas, dompet, jam tangan, meja, kursi, rak, helm, alat, tools | Belanja & Barang | ASSET
starbucks, mixue, kopi, kopi susu, boba, es teh, es kopi, latte, americano, matcha, janji jiwa, kenangan, kopi kenangan, fore, tomoro, point coffee, chatime, haus, tuku | Jajan & Kopi | WANT
rokok, vape, liquid, pods, cartridge, sampoerna, marlboro, marlong, marlboro long, gudang garam, surya, esse, camel, dunhill | Jajan & Kopi | WANT
snack, jajan, cemilan, camilan, sosis, springles, pringles, chitato, coklat, permen, gorengan, martabak, terang bulan, es krim, kue, roti, donat, croffle, piscok, tahu bulat, cilok, cireng, cimol, seblak, dimsum, takoyaki, indomaret, indomart, alfamart, alfamidi, lawson, familymart, circle k | Jajan & Kopi | WANT
makan, makan siang, makan malam, makan malem, makan pagi, maksi, sarapan, nasi, nasi padang, padang, nasi goreng, nasgor, ayam, sayur, warteg, bakmi, bakmie, mie, mie ayam, mie gacoan, gacoan, ramen, udon, soto, rawon, sop, bakso, penyetan, pecel, pecel lele, briyani, sushi, marugame, pizza, burger, geprek, lalapan, katsu, seafood, sate, rendang, gado-gado, ketoprak, bubur, batagor, siomay, pempek, solaria, hokben, mcd, kfc, richeese, warung, katering, lunch, dinner, kerupuk, krupuk, kulit | Makan Pokok | NEED
galon, aqua, beras, telur, minyak, gula, garam, kecap, sambal, indomie, sabun, sampo, odol, pasta gigi, sikat gigi, deodorant, skincare, tisu, deterjen, pewangi, obat, vitamin, apotek, klinik, dokter | Makan Pokok | NEED
bensin, pertamax, pertalite, shell, pertamina, gojek, goride, gocar, grab, grabjek, grabcar, maxim, indrive, toll, tol, parkir, kereta, krl, mrt, lrt, transjakarta, busway, damri, travel, ojek, taksi, bluebird, e-toll, etoll, flazz, brizzi, emoney, tambal ban, angin, oli, servis motor | Transport | NEED
listrik, token, pln, wifi, indihome, biznet, kos, kosan, kontrakan, pulsa, paket data, kuota, telkomsel, byu, xl, indosat, tri, smartfren, bpjs, air pdam, pdam, cicilan, pajak, iuran, laundry, cukur, potong rambut, barbershop | Tagihan | NEED
game, skin, diamond, valorant, mlbb, mobile legends, pubg, genshin, steam, psn, roblox, topup, top up, bioskop, xxi, cgv, netflix, spotify, youtube premium, viu, disney, konser, tiket nonton, karaoke, bilyar, billiard, bowling, warnet | Hiburan & Game | WANT
baju, kaos, kemeja, celana, jeans, chino, hoodie, sweater, kaos kaki, topi, parfum, sandal | Belanja & Barang | WANT
`;

const SKILLS_UMUM_MD = `
beli, belanja, tokped, tokopedia, shopee, tiktok shop, lazada, blibli, checkout | Belanja & Barang | WANT
`;

const SKILLS_RULES = [
  "Nama item cuma nama inti barang atau makanan, misalnya rokok, kopi, penyetan sm fahri. Jangan ada kata kerja transaksi (beli, bayar, pesan), kata waktu (kemarin, malem, tadi), atau filler (oiya, aku, juga).",
  'Frasa makan umum seperti "makan siang", "makan malam", "sarapan" adalah nama item yang valid jika user tidak menyebutkan lauk spesifik.',
  "Satu pesan boleh berisi banyak item. Pisahkan per nominal dan jangan gabungkan.",
  "Metode bayar hanya diisi kalau disebut jelas di pesan. Kalau tidak disebut, isi QRIS.",
  "Kalau pesan menyebut pacar, cewe, ultah, atau hadiah, barang pendukungnya (kue, lilin, bunga, kartu) berintent GIFT, sedangkan makan biasa tetap NEED.",
  "Angka seperti 36.600 atau 36,600 artinya tiga puluh enam ribu enam ratus rupiah. 30.5k artinya 30.500.",
];

type TxIntent = DiabloTransaction["intent"];

interface SkillEntry {
  generic: boolean;
  category: string;
  intent: TxIntent;
  keywords: Array<{ text: string; regex: RegExp }>;
}

function escapeRegExp(str: string): string {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compileSkillEntries(block: string, generic: boolean): SkillEntry[] {
  const entries: SkillEntry[] = [];
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length !== 3) continue;
    const intent = parts[2].toUpperCase() as TxIntent;
    if (!["NEED", "WANT", "GIFT", "ASSET"].includes(intent)) continue;
    const keywords = parts[0]
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    entries.push({
      generic,
      category: parts[1],
      intent,
      keywords: keywords.map((k) => ({
        text: k,
        regex: new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(k)}(?:nya|ku)?(?=$|[^a-z0-9])`, "i"),
      })),
    });
  }
  return entries;
}

const ALL_SKILLS = [
  ...compileSkillEntries(SKILLS_KAMUS_MD, false),
  ...compileSkillEntries(SKILLS_UMUM_MD, true),
];

function searchSkills(text: string) {
  const lower = String(text || "").toLowerCase();
  const hits: Array<{ keyword: string; category: string; intent: TxIntent; generic: boolean }> = [];
  for (const entry of ALL_SKILLS) {
    for (const kw of entry.keywords) {
      if (kw.regex.test(lower)) {
        hits.push({
          keyword: kw.text,
          category: entry.category,
          intent: entry.intent,
          generic: entry.generic,
        });
      }
    }
  }
  return hits.sort((a, b) => Number(a.generic) - Number(b.generic) || b.keyword.length - a.keyword.length);
}

export function hasGiftContext(text: string): boolean {
  return searchSkills(text).some((h) => h.intent === "GIFT");
}

export function classifyExpense(
  text: string,
  opts: { isGift?: boolean } = {}
): { category: string; intent: TxIntent; matched: boolean } {
  const [best] = searchSkills(text);
  let category = best?.category || "Lainnya";
  let intent: TxIntent = best?.intent || "WANT";
  if (opts.isGift && intent === "WANT") {
    intent = "GIFT";
    category = "Belanja & Barang";
  }
  return { category, intent, matched: Boolean(best) };
}

export function buildSkillsPrompt(text: string): string {
  const seen = new Set<string>();
  const hints: string[] = [];
  for (const h of searchSkills(text)) {
    const key = `${h.keyword}|${h.category}|${h.intent}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hints.push(`- "${h.keyword}" => ${h.category} / ${h.intent}`);
  }
  return (
    (hints.length ? `Referensi kamus untuk pesan ini (wajib diikuti):\n${hints.join("\n")}\n\n` : "") +
    `Aturan:\n${SKILLS_RULES.map((r) => `- ${r}`).join("\n")}`
  );
}

// ============================================================================
// Gemini Model Router & Receipt Schema
// ============================================================================

const DEFAULT_SMART_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
];

const modelCooldownUntil = new Map<string, number>();

function getSmartModels(): string[] {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  const list: string[] = [];
  if (configured && !/^gemini-2\.(0|5)-/i.test(configured)) {
    list.push(configured);
  }
  for (const m of DEFAULT_SMART_MODELS) {
    if (!list.includes(m)) list.push(m);
  }
  return list;
}

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model) || 0;
  if (until > Date.now()) return true;
  if (until > 0) modelCooldownUntil.delete(model);
  return false;
}

function markModelCooldown(model: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err || "");
  if (/503|UNAVAILABLE/i.test(msg)) {
    modelCooldownUntil.set(model, Date.now() + 25_000);
    return;
  }
  if (!/429|RESOURCE_EXHAUSTED|exceeded your current quota/i.test(msg)) return;
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"|retry in (\d+(?:\.\d+)?)s/i);
  const waitSec = retryMatch ? Math.ceil(Number(retryMatch[1] || retryMatch[2])) : 0;
  const cooldownMs = waitSec > 0 ? (waitSec + 1) * 1000 : /PerMinute/i.test(msg) ? 45_000 : 180_000;
  const until = Date.now() + cooldownMs;
  modelCooldownUntil.set(model, until);
}

function getGeminiClient(): GoogleGenAI | null {
  if (process.env.CIEL_DISABLE_LIVE_AI === "1") return null;
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function withTimeout<T>(promise: Promise<T>, ms = 8500): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("AI_TIMEOUT")), ms);
  });
  return Promise.race([promise, timer]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

function extractJsonObject(rawText?: string | null): Record<string, unknown> | null {
  const s = String(rawText || "").trim();
  if (!s) return null;
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
      } catch {
        // continue
      }
    }
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(s.slice(first, last + 1)) as Record<string, unknown>;
      } catch {
        // ignore
      }
    }
    return null;
  }
}

const EXPENSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    required: ["amount", "item", "category", "intent", "paymentMethod"],
    properties: {
      type: { type: Type.STRING, enum: ["expense", "income", "transfer"] },
      amount: { type: Type.INTEGER },
      item: { type: Type.STRING },
      category: {
        type: Type.STRING,
        enum: [
          "Makan Pokok",
          "Jajan & Kopi",
          "Transport",
          "Belanja & Barang",
          "Hiburan & Game",
          "Tagihan",
          "Investasi",
          "Pemasukan",
          "Lainnya",
        ],
      },
      intent: { type: Type.STRING, enum: ["NEED", "WANT", "GIFT", "ASSET", "INCOME"] },
      walletId: { type: Type.STRING },
      toWalletId: { type: Type.STRING },
      paymentMethod: { type: Type.STRING },
      timeHint: { type: Type.STRING },
      notes: { type: Type.STRING },
    },
  },
};

// ============================================================================
// Text & Date Parsing Helpers
// ============================================================================

export function parseNominalString(str: string, unitStr = ""): number {
  const rawStr = String(str).trim();
  const unit = (unitStr || "").toLowerCase().trim();
  let num = 0;
  if (unit === "jt" || unit === "juta") {
    num = parseFloat(rawStr.replace(",", ".")) * 1_000_000;
  } else if (unit === "rb" || unit === "ribu" || unit === "k") {
    num = parseFloat(rawStr.replace(",", ".")) * 1_000;
  } else {
    num = parseFloat(rawStr.replace(/\./g, "").replace(",", "."));
  }
  return Number.isNaN(num) ? 0 : Math.round(num);
}

export function hasExpenseNominal(str: string): boolean {
  const cleaned = String(str || "")
    .replace(/(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?/gi, " ")
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, " ")
    .replace(/\b(?:[01]?\d|2[0-3])\.[0-5]\d\s*(?:wib|wita|wit)?\b/gi, " ");
  return (
    /(?:rp\.?\s*)?\b\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)\b/i.test(cleaned) ||
    /(?:rp\.?\s*)\d+/i.test(cleaned) ||
    /\b\d{1,3}(?:[.,]\d{3})+\b/.test(cleaned) ||
    /\b\d{4,9}\b/.test(cleaned) ||
    /\b(?:setengah\s+juta|stengah\s+juta|stgh\s+jt|stgh\s+juta|sejuta|satu\s+juta|gocap|noban|ceban|goceng|seceng|seribu|gopek)\b/i.test(
      cleaned
    )
  );
}

export function cleanPunctuation(str: string): string {
  return String(str || "")
    .replace(/^[\s,.:;•\-_/+&]+|[\s,.:;•\-_/+&]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanDateFromItem(itemText: string): string {
  return String(itemText || "")
    .replace(/(?:pada\s+)?(?:tanggal|tgl)\s*\d{1,2}(?:\s*(?:bulan\s+)?(?:kemarin|kemaren|lalu))?/gi, " ")
    .replace(/(?:kemarin\s+lusa|kemaren\s+lusa|\d+\s*hari\s*(?:yang\s*)?lalu)/gi, " ")
    .replace(
      /(?:(?:kemarin|kemaren|pada)\s+)?(?:hari\s+)?(?:senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?:\s+(?:kemarin|kemaren|lalu|malem|malam|siang|pagi|sore))?/gi,
      " "
    )
    .replace(/(?:pada\s+)?(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?(?:\s*(?:pagi|siang|sore|malem|malam|subuh|wib))?/gi, " ")
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d(?:\s*(?:pagi|siang|sore|malem|malam|subuh|wib|wita|wit))?\b/gi, " ")
    .replace(/\b(?:[01]?\d|2[0-3])\.(?:[0-5]\d)\s*(?:wib|wita|wit)\b/gi, " ")
    .replace(
      /\b(?:kemarin\s+malem|kemaren\s+malem|tadi\s+malem|tadi\s+malam|kemarin\s+siang|kemaren\s+siang|kemarin\s+pagi|kemaren\s+pagi|kemarin\s+sore|kemaren\s+sore|semalam|semalem|kemarin|kemaren|hari\s+ini|tadi\s+pagi|tadi\s+siang|tadi\s+sore|paginya|siangnya|sorenya|malemnya|malamnya|subuhnya)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanItemName(str: string): string {
  const rawClean = cleanPunctuation(str);
  if (/^(?:tadi\s+)?(?:makan\s+)?(?:siang|maksi)$/i.test(rawClean)) return "makan siang";
  if (/^(?:tadi\s+)?(?:makan\s+)?(?:malem|malam)$/i.test(rawClean)) return "makan malam";
  if (/^(?:tadi\s+)?(?:makan\s+)?(?:pagi|sarapan)$/i.test(rawClean)) return "makan pagi";
  if (/^(?:tadi\s+)?(?:makan\s+)?(?:sore)$/i.test(rawClean)) return "makan sore";

  let s = cleanDateFromItem(str)
    .replace(/^[\s,.:;•\-_/+&]+|[\s,.:;•\-_/+&]+$/g, "")
    .trim();

  s = s.replace(/\b(?:buat\s+makan|buat\s+ngemil|buat\s+jajan|buat\s+sarapan)\b/gi, " ");
  s = s.replace(
    /\b(?:pake|pakai|via|dari\s+rekening|dari\s+saldo|masuk(?:\s+ke)?|ke)\s+(?:bank\s+saqu|saqu\s*booster|saku\s*booster|saqu\s*wishlist|saku\s*wishlist|pos\s*wishlist|saqu\s*utama|saku\s*utama|saqu\s*kos|pos\s*kos|saku\s*kos|saqu|saku|booster|bni|wondr|wonder|cash|tunai|gotrade|shopeepay|shoppepay|shopee\s*pay|spay|spaylater|paylater|spl)\b/gi,
    " "
  );

  s = s.replace(
    /^(?:(?:hadiah|kado)\s+)?(?:buat|untuk)\s+(?:(?:ultah|ulang\s+tahun|anniv|anniversary)\s+)?(?:cewe|cewek|pacar|doi|istri|suami|ortu|ibu|mama|ayah|bapak)(?:\s+(?:aku|ku|gua|gue))?(?:\s+ada)?\s+(?=\S)/i,
    ""
  );
  s = s.replace(/^.*?\bada\s+(?=\S)/i, "");

  if (/^(?:makan\s+)?(?:siang|maksi)$/i.test(s)) return "makan siang";
  if (/^(?:makan\s+)?(?:malem|malam)$/i.test(s)) return "makan malam";
  if (/^(?:makan\s+)?(?:pagi|sarapan)$/i.test(s)) return "makan pagi";
  if (/^(?:makan\s+)?(?:sore)$/i.test(s)) return "makan sore";

  const stripRegex =
    /^(?:oiya|o\s*iya|oya|eh|tuh|nih|trs|terus|juga|dan|sama|ama|plus|tambah|lalu|tadi|barusan|baru\s+aja|pagi\s+ini|siang\s+ini|sore\s+ini|malem\s+ini|malam\s+ini|pagi|siang|sore|malem|malam|subuh|ini|aku|gue|gua|saya|kita|kami|beliin|beli|belanja|bayar|pesen|pesan|order|ngopi|jajan|dapet|dapat|terima|dikasih|dapatin|duit|uang|pemasukan|dari|kurangin|potong|jam|pukul)\s+/i;
  let prev = "";
  while (s !== prev) {
    prev = s;
    s = s.trim().replace(stripRegex, "").trim();
  }

  const mealPrefixMatch = s.match(/^makan(?:\s+(?:siang|malem|malam|pagi|sore))?\s+(\S+.*)$/i);
  if (mealPrefixMatch) {
    s = mealPrefixMatch[1].trim();
  } else if (/^makan\s*$/i.test(s)) {
    return "makan";
  }

  s = s.replace(/\s+(?:pagi|siang|sore|malem|malam|subuh)(?:nya)?$/gi, "");
  s = s.replace(/\s+(?:tadi|barusan(?:\s+beli)?|baru\s+aja(?:\s+beli)?)$/gi, "");
  s = s.replace(/\s+makan$/i, (m, offset: number, whole: string) =>
    offset > 0 && /\S/.test(whole.slice(0, offset)) ? "" : m
  );
  s = s.replace(/\s+(?:aja|itu|dong|nih|deh|ya|tuh|pake|pakai|dari|via|masuk|ke|semua|semuanya|spay|shopeepay|shoppepay|spaylater|paylater|spl)$/gi, "");
  s = cleanPunctuation(s);

  if (/^(?:siang|maksi)$/i.test(s)) return "makan siang";
  if (/^(?:malem|malam)$/i.test(s)) return "makan malam";
  if (/^(?:pagi|sarapan)$/i.test(s)) return "makan pagi";
  if (/^(?:sore)$/i.test(s)) return "makan sore";

  return s || "Transaksi";
}

export function hasTimeHint(text: string): boolean {
  const lower = String(text || "").toLowerCase();
  return (
    /(?:jam|pukul)\s*\d{1,2}/i.test(lower) ||
    /\b(?:[01]?\d|2[0-3]):[0-5]\d\b/.test(lower) ||
    /\b(?:[01]?\d|2[0-3])\.(?:[0-5]\d)\s*(?:wib|wita|wit)?\b/i.test(lower) ||
    /\b(?:malem|malam|semalam|semalem|sore|siang|pagi|sarapan|subuh)(?:nya)?\b/i.test(lower)
  );
}

export function resolveTimeWib(
  text: string,
  defaultHour: number,
  defaultMinute: number
): { hour: number; minute: number } {
  const lower = String(text || "").toLowerCase();
  const timeMatch =
    lower.match(/(?:jam|pukul)\s*(\d{1,2})(?:[.:](\d{2}))?(?:\s*(pagi|siang|sore|malem|malam|subuh))?/i) ||
    lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*(pagi|siang|sore|malem|malam|subuh|wib|wita|wit))?\b/i) ||
    lower.match(/\b([01]?\d|2[0-3])\.([0-5]\d)\s*(?:wib|wita|wit)?\b/i);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const period = (timeMatch[3] || "").toLowerCase();
    if ((period === "malem" || period === "malam") && hour < 12) hour += 12;
    else if (period === "sore" && hour < 12) hour += 12;
    else if (period === "siang" && hour < 11) hour += 12;
    else if (period === "pagi" && hour === 12) hour = 0;
    else if (!period && hour < 12) {
      if (/\b(?:malem|malam|semalam|semalem)\b/i.test(lower) && hour >= 1) hour += 12;
      else if (/\bsore\b/i.test(lower) && hour <= 7) hour += 12;
      else if (/\bsiang\b/i.test(lower) && hour <= 5) hour += 12;
    }
    return { hour: hour % 24, minute };
  }

  if (/\b(?:barusan|baru\s+(?:aja|saja)|sekarang)\b/i.test(lower)) {
    return { hour: defaultHour, minute: defaultMinute };
  }
  if (/\b(?:malem|malam|semalam|semalem)(?:nya)?\b/i.test(lower)) return { hour: 20, minute: 30 };
  if (/\bsore(?:nya)?\b/i.test(lower)) return { hour: 16, minute: 30 };
  if (/\bsiang(?:nya)?\b/i.test(lower)) return { hour: 12, minute: 30 };
  if (/\b(?:pagi|sarapan)(?:nya)?\b/i.test(lower)) return { hour: 8, minute: 30 };
  if (/\bsubuh(?:nya)?\b/i.test(lower)) return { hour: 4, minute: 30 };

  return { hour: defaultHour, minute: defaultMinute };
}

function resolveGlobalTimeHint(text: string): { hour: number; minute: number } | null {
  const raw = String(text || "");
  if (/\b(?:semalam|semalem|tadi\s+malem|tadi\s+malam)\b/i.test(raw)) {
    return resolveTimeWib(raw, 20, 30);
  }
  const cleanMealWords = raw.replace(/\b(?:makan|mam)\s+(?:pagi|siang|sore|malem|malam)\b/gi, "makan");
  const directDatePair = cleanMealWords.match(
    /(?:(?:kemarin|kemaren|lusa|hari\s+\w+|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad|(?:tanggal|tgl)\s*\d{1,2})\s+(?:tadi\s+)?(?:pagi|siang|sore|malem|malam|subuh|(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?(?:\s*(?:pagi|siang|sore|malem|malam|subuh))?)|(?:pagi|siang|sore|malem|malam|subuh)\s+(?:kemarin|kemaren|lalu))/i
  );
  if (directDatePair) {
    return resolveTimeWib(directDatePair[0], 12, 0);
  }

  const hasNumericClock =
    /(?:jam|pukul)\s*\d{1,2}|\b(?:[01]?\d|2[0-3]):[0-5]\d\b|\b(?:[01]?\d|2[0-3])\.[0-5]\d\s*(?:wib|wita|wit)?\b/i.test(
      raw
    );
  if (!hasNumericClock && /\b(?:barusan|baru\s+(?:aja|saja)|sekarang)\b/i.test(raw)) {
    return null;
  }

  const masked = cleanMealWords
    .replace(/(?:tanggal|tgl)\s*\d{1,2}/gi, (m) => " ".repeat(m.length))
    .replace(/(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?/gi, (m) => " ".repeat(m.length))
    .replace(/\b\d+\s*hari\s*(?:yang\s*)?lalu/gi, (m) => " ".repeat(m.length))
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, (m) => " ".repeat(m.length))
    .replace(/\b(?:[01]?\d|2[0-3])\.(?:[0-5]\d)\s*(?:wib|wita|wit)?\b/gi, (m) => " ".repeat(m.length));

  const amountRegex =
    /(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)\b|(?:rp\.?\s*)\d+|\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b/gi;
  const matches = [...masked.matchAll(amountRegex)];
  if (matches.length <= 1) {
    return hasTimeHint(raw) ? resolveTimeWib(raw, 12, 0) : null;
  }

  const firstIdx = matches[0].index ?? 0;
  const lastMatch = matches[matches.length - 1];
  const lastEnd = (lastMatch.index ?? 0) + lastMatch[0].length;
  const beforeFirstAmount = cleanMealWords.slice(0, firstIdx);
  const afterLastAmount = cleanMealWords.slice(lastEnd);
  const firstSplit = beforeFirstAmount.split(/[\n,;•*-]/);
  const headerPart = firstSplit.length > 1 ? firstSplit[0] : beforeFirstAmount;

  if (hasTimeHint(headerPart)) return resolveTimeWib(headerPart, 12, 0);
  if (hasTimeHint(afterLastAmount)) return resolveTimeWib(afterLastAmount, 12, 0);
  return null;
}

export function applyTimeReplyToPendingItems<T extends { item: string; createdAt: string; timeKnown?: boolean }>(
  items: T[] = [],
  replyText = ""
): T[] {
  const raw = String(replyText || "").trim();
  const clauses = raw
    .split(/[\n,;]+|\b(?:terus|trs|lalu|kemudian)\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const matchesItem = (clause: string, itemName: string) => {
    const cLow = clause.toLowerCase();
    const full = String(itemName || "").toLowerCase().trim();
    if (!full) return false;
    if (cLow.includes(full)) return true;
    const words = full.split(/\s+/).filter((w) => w.length >= 3);
    return words.some((w) => cLow.includes(w));
  };

  let defaultTime: { hour: number; minute: number } | null = null;
  const fallbackClause = clauses.find(
    (c) =>
      hasTimeHint(c) &&
      (/\b(?:sisanya|lainnya|semua|semuanya)\b/i.test(c) || !items.some((it) => matchesItem(c, it.item)))
  );
  if (fallbackClause) {
    defaultTime = resolveTimeWib(fallbackClause, 12, 0);
  } else if (clauses.length === 1 && hasTimeHint(raw)) {
    defaultTime = resolveTimeWib(raw, 12, 0);
  }

  return items.map((it) => {
    const specificClause = clauses.find((c) => matchesItem(c, it.item) && hasTimeHint(c));
    const resolved = specificClause
      ? resolveTimeWib(specificClause, 12, 0)
      : it.timeKnown !== false
        ? null
        : defaultTime;
    if (!resolved) return it;
    const wib = toWibParts(it.createdAt);
    return {
      ...it,
      createdAt: fromWib(wib.year, wib.month, wib.date, resolved.hour, resolved.minute).toISOString(),
      timeKnown: true,
    };
  });
}

// ============================================================================
// Wallet Matching & Pending Wallet Reply Resolution
// ============================================================================

const WALLET_ALIAS_RULES: Array<{
  match: (w: DiabloWallet) => boolean;
  fallbackMatch?: (w: DiabloWallet) => boolean;
  re: RegExp;
}> = [
  {
    match: (w) => w.id === "spaylater" || w.role === "credit" || w.name.toLowerCase().includes("paylater"),
    re: /\b(?:spaylater|shopee\s*paylater|shoppepay\s*later|paylater|spl|bnpl)\b/gi,
  },
  {
    match: (w) => w.id === "shopeepay" || (w.name.toLowerCase().includes("shopeepay") && w.role !== "credit"),
    re: /\b(?:shopeepay|shoppepay|shopee\s*pay|spay)\b/gi,
  },
  {
    match: (w) => w.id.includes("booster") || w.name.toLowerCase().includes("booster"),
    re: /\b(?:(?:bank\s+)?(?:saqu|saku)\s*booster|booster)\b/gi,
  },
  {
    match: (w) => w.id === "saqu_wishlist" || w.name.toLowerCase().includes("wishlist"),
    re: /\b(?:(?:bank\s+)?(?:saqu|saku)\s*wishlist|pos\s*wishlist)\b/gi,
  },
  {
    match: (w) => w.id === "saqu" || w.name.toLowerCase().includes("pos kos"),
    re: /\b(?:(?:bank\s+)?(?:saqu|saku)\s*(?:pos\s*)?kos|pos\s*kos)\b/gi,
  },
  {
    match: (w) => w.id === "saqu_utama" || w.name.toLowerCase().includes("utama"),
    fallbackMatch: (w) =>
      w.id === "saqu" ||
      (w.name.toLowerCase().includes("saqu") &&
        !w.name.toLowerCase().includes("booster") &&
        !w.name.toLowerCase().includes("wishlist")),
    re: /\b(?:saqu\s*utama|saku\s*utama|saqu\s*biasa|bank\s*saqu|saqu|saku)\b/gi,
  },
  {
    match: (w) => w.id === "bni" || w.name.toLowerCase().includes("bni") || w.name.toLowerCase().includes("wondr"),
    re: /\b(?:bni|wondr|wonder)\b/gi,
  },
  {
    match: (w) => w.id === "cash" || w.name.toLowerCase().includes("cash") || w.name.toLowerCase().includes("tunai"),
    re: /\b(?:cash|tunai|uang\s*fisik)\b/gi,
  },
  {
    match: (w) => w.id.includes("gotrade") || w.name.toLowerCase().includes("gotrade") || w.role === "emergency",
    re: /\b(?:gotrade|dana\s*darurat|darurat)\b/gi,
  },
];

const DEST_WALLET_PHRASE_RE =
  /\b(?:masuk(?:\s+ke)?|ke)\s+(?:rekening\s+|dompet\s+|saldo\s+)?(?:spaylater|shopee\s*paylater|shoppepay\s*later|paylater|spl|bnpl|shopeepay|shoppepay|shopee\s*pay|spay|(?:bank\s+)?(?:saqu|saku)\s*booster|booster|(?:bank\s+)?(?:saqu|saku)\s*wishlist|pos\s*wishlist|(?:bank\s+)?(?:saqu|saku)\s*(?:pos\s*)?kos|pos\s*kos|saqu\s*utama|saku\s*utama|saqu\s*biasa|bank\s*saqu|saqu|saku|bni|wondr|wonder|cash|tunai|gotrade)\b/gi;

const SOURCE_PREP_WALLET_PHRASE_RE =
  /\b(?:dari|dr|pake|pakai|via)\s+(?:rekening\s+|dompet\s+|saldo\s+)?(?:spaylater|shopee\s*paylater|shoppepay\s*later|paylater|spl|bnpl|shopeepay|shoppepay|shopee\s*pay|spay|(?:bank\s+)?(?:saqu|saku)\s*booster|booster|(?:bank\s+)?(?:saqu|saku)\s*wishlist|pos\s*wishlist|(?:bank\s+)?(?:saqu|saku)\s*(?:pos\s*)?kos|pos\s*kos|saqu\s*utama|saku\s*utama|saqu\s*biasa|bank\s*saqu|saqu|saku|bni|wondr|wonder|cash|tunai|gotrade)\b/gi;

function stripWalletMentionsByPrefix(text: string, wallets: DiabloWallet[], baseRe: RegExp, prefixPattern: string): string {
  let out = String(text || "").replace(baseRe, (m) => " ".repeat(m.length));
  const customNames = (wallets || [])
    .map((w) => String(w.name || "").trim())
    .filter((n) => n.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const name of customNames) {
    const escaped = escapeRegExp(name);
    const endBoundary = /\w$/.test(name) ? "\\b" : "(?=$|\\s|[,.;:!?])";
    out = out.replace(new RegExp(`${prefixPattern}${escaped}${endBoundary}`, "gi"), (m) => " ".repeat(m.length));
  }
  return out;
}

export function stripDestinationWalletMentions(text: string, wallets: DiabloWallet[] = []): string {
  return stripWalletMentionsByPrefix(
    text,
    wallets,
    DEST_WALLET_PHRASE_RE,
    "\\b(?:masuk(?:\\s+ke)?|ke)\\s+(?:rekening\\s+|dompet\\s+|saldo\\s+)?"
  );
}

function stripSourcePrepWalletMentions(text: string, wallets: DiabloWallet[] = []): string {
  return stripWalletMentionsByPrefix(
    text,
    wallets,
    SOURCE_PREP_WALLET_PHRASE_RE,
    "\\b(?:dari|dr|pake|pakai|via)\\s+(?:rekening\\s+|dompet\\s+|saldo\\s+)?"
  );
}

export function detectAllExplicitWalletIds(
  text: string,
  wallets: DiabloWallet[] = [],
  opts: { role?: "any" | "source" } = {}
): string[] {
  const role = opts.role || "any";
  if (!text || !Array.isArray(wallets) || wallets.length === 0) return [];
  let work = (role === "source" ? stripDestinationWalletMentions(text, wallets) : String(text)).toLowerCase();
  const found: string[] = [];

  const customWallets = [...wallets]
    .filter((w) => String(w.name || "").trim().length >= 3)
    .sort((a, b) => b.name.length - a.name.length);
  for (const w of customWallets) {
    const cleanName = w.name.trim().toLowerCase();
    const escaped = escapeRegExp(cleanName);
    const endBoundary = /\w$/.test(cleanName) ? "\\b" : "(?=$|\\s|[,.;:!?])";
    const re =
      cleanName === "dana"
        ? /\b(?:pake|pakai|via|dari|dr|ke|masuk(?:\s+ke)?|saldo)\s+dana\b/gi
        : new RegExp(`\\b${escaped}${endBoundary}`, "gi");
    let matched = false;
    work = work.replace(re, (m) => {
      matched = true;
      return " ".repeat(m.length);
    });
    if (matched && !found.includes(w.id)) found.push(w.id);
  }

  for (const rule of WALLET_ALIAS_RULES) {
    let matched = false;
    work = work.replace(rule.re, (m) => {
      matched = true;
      return " ".repeat(m.length);
    });
    if (matched) {
      const w = wallets.find(rule.match) || (rule.fallbackMatch ? wallets.find(rule.fallbackMatch) : undefined);
      if (w && !found.includes(w.id)) found.push(w.id);
    }
  }

  return found;
}

export function hasSharedAllWalletCue(text: string): boolean {
  const s = String(text || "");
  const wPat =
    "(?:bni|wondr|wonder|cash|tunai|shopeepay|shoppepay|spay|spaylater|paylater|spl|(?:bank\\s+)?(?:saqu|saku)(?:\\s*(?:utama|wishlist|booster|kos))?|dana|gotrade)";
  return (
    new RegExp(`\\bsemua(?:nya)?\\s+(?:pake|pakai|via|dari|dr|masuk(?:\\s+ke)?|ke)?\\s*${wPat}\\b`, "i").test(s) ||
    new RegExp(`\\b(?:pake|pakai|via|dari|dr|masuk(?:\\s+ke)?|ke)\\s+${wPat}\\s+semua(?:nya)?\\b`, "i").test(s) ||
    new RegExp(`\\b${wPat}\\s+semua(?:nya)?\\b`, "i").test(s)
  );
}

function stripNonFinancialHealthClauses(text: string): string {
  return String(text || "")
    .replace(
      /(?:\b(?:dan|terus|trs|lalu|kemudian|sama)\s+)?(?:\b(?:kemarin|kemaren|semalam|semalem|tadi(?:\s+(?:pagi|siang|sore|malem|malam))?|hari\s+ini)\s+)?(?:\b(?:aku|gue|gw|saya)\s+)?(?:habis|abis|ngerokok|merokok|udud|udut|sebat)\s+\d{1,2}\s*(?:batang|btg)(?:\s+rokok)?\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

export function detectExplicitWalletId(
  text: string,
  wallets: DiabloWallet[] = [],
  opts: { role?: "any" | "source" } = {}
): string {
  return detectAllExplicitWalletIds(text, wallets, opts)[0] || "";
}

function verifyAiWalletId(
  aiWalletId: string,
  text: string,
  wallets: DiabloWallet[] = [],
  role: "any" | "source" = "any",
  extraContextText = ""
): string {
  const validIds = new Set((wallets || []).map((w) => w.id));
  const candidate = String(aiWalletId || "").trim();
  const resolved = validIds.has(candidate) ? candidate : detectExplicitWalletId(candidate, wallets);
  if (!resolved) return "";
  const explicitInText = new Set(detectAllExplicitWalletIds(text, wallets, { role }));
  if (explicitInText.has(resolved)) return resolved;
  if (extraContextText) {
    const explicitInCtx = new Set(detectAllExplicitWalletIds(extraContextText, wallets, { role }));
    if (explicitInCtx.has(resolved)) return resolved;
  }
  return "";
}

const WALLET_REPLY_FILLER_RE =
  /\b(?:pake|pakai|dari|dr|masuk(?:\s+ke)?|ke|via|itu|yg|yang|aja|deh|ya|dong|lah|nih|bos|tuan|kak|bro|untuk|buat|utk)\b/gi;
const WALLET_FALLBACK_WORD_RE = /\b(?:sisanya|sisa|lainnya|yang\s+lain|yg\s+lain|semua|semuanya)\b/gi;
const WALLET_ORDINAL_WORD_RE = /\b(?:pertama|kedua|ketiga|keempat|ke-?[1-4])\b/gi;
const ITEM_MATCH_STOPWORDS = new Set([
  "di", "ke", "dr", "yg", "sm", "dan", "itu", "ini", "buat", "untuk", "utk", "yang", "atau", "sama",
]);

function getWalletBaseName(w: DiabloWallet): string {
  return String(w?.name || "").split("(")[0].trim().toLowerCase();
}

function collectPendingItemTokens(items: Array<{ item?: string }> = []): string[] {
  const tokens = new Set<string>();
  for (const it of items) {
    const words = String(it?.item || "")
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !ITEM_MATCH_STOPWORDS.has(w));
    for (const w of words) tokens.add(w);
  }
  return [...tokens].sort((a, b) => b.length - a.length);
}

function resolveWalletForClause(clause: string, wallets: DiabloWallet[], itemTokens: string[]): DiabloWallet | null {
  if (!clause || !wallets.length) return null;
  const explicitIds = detectAllExplicitWalletIds(clause, wallets);
  if (explicitIds.length > 1) return null;
  if (explicitIds.length === 1) {
    const w = wallets.find((x) => x.id === explicitIds[0]);
    return w && !w.locked ? w : null;
  }

  const unlocked = wallets.filter((w) => !w.locked);
  const noFillers = String(clause)
    .toLowerCase()
    .replace(WALLET_FALLBACK_WORD_RE, " ")
    .replace(WALLET_REPLY_FILLER_RE, " ")
    .replace(/^\s*\d+\b/, " ")
    .replace(WALLET_ORDINAL_WORD_RE, " ")
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!noFillers) return null;

  const exactDirect = unlocked.find((w) => {
    const idLow = w.id.toLowerCase();
    const nameLow = w.name.toLowerCase();
    const baseLow = getWalletBaseName(w);
    return noFillers === idLow || noFillers === nameLow || (baseLow.length >= 3 && noFillers === baseLow);
  });
  if (exactDirect) return exactDirect;

  let remainder = noFillers;
  for (const tok of itemTokens) {
    remainder = remainder.replace(new RegExp(`\\b${escapeRegExp(tok)}(?:nya)?\\b`, "gi"), " ");
  }
  remainder = remainder.replace(/\s+/g, " ").trim();
  if (!remainder) return null;

  const exactIdOrBase = unlocked.find((w) => {
    const idLow = w.id.toLowerCase();
    const baseLow = getWalletBaseName(w);
    return (
      new RegExp(`\\b${escapeRegExp(idLow)}\\b`, "i").test(remainder) ||
      (baseLow.length >= 3 && new RegExp(`\\b${escapeRegExp(baseLow)}\\b`, "i").test(remainder))
    );
  });
  if (exactIdOrBase) return exactIdOrBase;

  const exactName = unlocked.find((w) => w.name.toLowerCase() === remainder);
  if (exactName) return exactName;

  if (remainder.length >= 3) {
    const subMatches = unlocked.filter((w) => {
      const baseLow = getWalletBaseName(w);
      return baseLow.length >= 3 && (baseLow.includes(remainder) || remainder.includes(baseLow));
    });
    if (subMatches.length === 1) return subMatches[0];
  }
  return null;
}

function splitClauseByItemAnchors(clause: string, items: Array<{ item?: string }> = []): string[] | null {
  const lowerClause = String(clause || "").toLowerCase();
  const anchors: number[] = [];

  for (const it of items) {
    const full = String(it?.item || "").toLowerCase().trim();
    if (!full) continue;
    let bestIdx = -1;
    const escFull = escapeRegExp(full);
    const fullRe = new RegExp(`${/^\w/.test(full) ? "\\b" : ""}${escFull}${/\w$/.test(full) ? "\\b" : ""}`, "i");
    const fullMatch = fullRe.exec(lowerClause);
    if (fullMatch) {
      bestIdx = fullMatch.index;
    } else {
      const words = full.split(/\s+/).filter((w) => w.length >= 2 && !ITEM_MATCH_STOPWORDS.has(w));
      for (const w of words) {
        const wm = new RegExp(`\\b${escapeRegExp(w)}(?:nya)?\\b`, "i").exec(lowerClause);
        if (wm && (bestIdx === -1 || wm.index < bestIdx)) bestIdx = wm.index;
      }
    }
    if (bestIdx !== -1 && !anchors.includes(bestIdx)) anchors.push(bestIdx);
  }

  anchors.sort((a, b) => a - b);
  if (anchors.length < 2) return null;
  const pieces: string[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const part = clause.slice(i === 0 ? 0 : anchors[i], i + 1 < anchors.length ? anchors[i + 1] : clause.length).trim();
    if (part) pieces.push(part);
  }
  return pieces.length >= 2 ? pieces : null;
}

function detectOrdinalIndex(clause: string, itemCount: number): number | null {
  if (itemCount <= 1) return null;
  const numMatch = String(clause || "").match(/^\s*(\d+)\b/);
  if (numMatch) {
    const idx = parseInt(numMatch[1], 10) - 1;
    if (idx >= 0 && idx < itemCount) return idx;
  }
  const low = String(clause || "").toLowerCase();
  if (/\b(?:pertama|ke-?1)\b/.test(low) && itemCount >= 1) return 0;
  if (/\b(?:kedua|ke-?2)\b/.test(low) && itemCount >= 2) return 1;
  if (/\b(?:ketiga|ke-?3)\b/.test(low) && itemCount >= 3) return 2;
  if (/\b(?:keempat|ke-?4)\b/.test(low) && itemCount >= 4) return 3;
  return null;
}

function buildClauseForItemMatch(clause: string, wallet: DiabloWallet): string {
  let out = String(clause || "").toLowerCase();
  for (const rule of WALLET_ALIAS_RULES) {
    if (rule.match(wallet) || rule.fallbackMatch?.(wallet)) {
      out = out.replace(rule.re, " ");
    }
  }
  for (const label of [wallet.name.trim().toLowerCase(), getWalletBaseName(wallet), wallet.id.trim().toLowerCase()]) {
    if (!label || label.length < 2) continue;
    const esc = escapeRegExp(label);
    const endBoundary = /\w$/.test(label) ? "\\b" : "(?=$|\\s|[,.;:!?])";
    out = out.replace(new RegExp(`\\b${esc}${endBoundary}`, "gi"), " ");
  }
  return out
    .replace(WALLET_FALLBACK_WORD_RE, " ")
    .replace(WALLET_REPLY_FILLER_RE, " ")
    .replace(/^\s*\d+\b/, " ")
    .replace(WALLET_ORDINAL_WORD_RE, " ")
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreItemMatch(
  clauseForItemMatch: string,
  item: { item?: string },
  idx: number,
  itemCount: number,
  ordinalIdx: number | null
): number {
  let textScore = 0;
  const full = String(item?.item || "").toLowerCase().trim();
  if (full && clauseForItemMatch) {
    const escFull = escapeRegExp(full);
    const fullRe = new RegExp(`${/^\w/.test(full) ? "\\b" : ""}${escFull}${/\w$/.test(full) ? "\\b" : ""}`, "i");
    if (fullRe.test(clauseForItemMatch)) {
      textScore = 100 + full.length;
    } else {
      const words = full.split(/\s+/).filter((w) => w.length >= 2 && !ITEM_MATCH_STOPWORDS.has(w));
      const matched = words.filter((w) => new RegExp(`\\b${escapeRegExp(w)}(?:nya)?\\b`, "i").test(clauseForItemMatch));
      if (matched.length > 0) {
        const sumLength = matched.reduce((sum, w) => sum + w.length, 0);
        textScore = matched.length * 10 + sumLength + (matched.length === words.length ? 30 : 0);
      }
    }
  }
  if (ordinalIdx === idx && itemCount > 1) return Math.max(200, 200 + textScore);
  return textScore;
}

export function applyWalletReplyToPendingItems<
  T extends { type?: string; item: string; walletId: string; walletName?: string; paymentMethod?: string }
>(
  items: T[] = [],
  replyText = "",
  wallets: DiabloWallet[] = []
): { items: T[]; matchedAny: boolean; allResolved: boolean; assignedWalletIds: string[] } {
  const list = Array.isArray(items) ? items : [];
  const raw = String(replyText || "").trim();
  if (!list.length || !raw || !wallets.length) {
    return {
      items: list,
      matchedAny: false,
      allResolved: list.length > 0 && list.every((it) => Boolean(it.walletId)),
      assignedWalletIds: [],
    };
  }

  const itemTokens = collectPendingItemTokens(list);
  const initialClauses = raw
    .split(/[\n,;]+|\b(?:terus|trs|lalu|kemudian|sedangkan|kalau|kalo|kl)\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const clauses: string[] = [];
  for (const clause of initialClauses) {
    if (detectAllExplicitWalletIds(clause, wallets).length > 1) {
      const byConj = clause.split(/\b(?:dan|sama|sm)\b/i).map((c) => c.trim()).filter(Boolean);
      if (byConj.length > 1 && byConj.filter((c) => resolveWalletForClause(c, wallets, itemTokens) !== null).length >= 2) {
        clauses.push(...byConj);
        continue;
      }
      const byAnchor = splitClauseByItemAnchors(clause, list);
      if (byAnchor && byAnchor.filter((c) => resolveWalletForClause(c, wallets, itemTokens) !== null).length >= 2) {
        clauses.push(...byAnchor);
        continue;
      }
    }
    clauses.push(clause);
  }

  const resolvedClauses: Array<{
    clause: string;
    wallet: DiabloWallet;
    isFallback: boolean;
    ordinalIdx: number | null;
    clauseForItemMatch: string;
    matchedAnyItem: boolean;
  }> = [];

  for (const clause of clauses) {
    const wallet = resolveWalletForClause(clause, wallets, itemTokens);
    if (!wallet) continue;
    const isFallback = WALLET_FALLBACK_WORD_RE.test(clause.toLowerCase());
    WALLET_FALLBACK_WORD_RE.lastIndex = 0;
    resolvedClauses.push({
      clause,
      wallet,
      isFallback,
      ordinalIdx: detectOrdinalIndex(clause, list.length),
      clauseForItemMatch: buildClauseForItemMatch(clause, wallet),
      matchedAnyItem: false,
    });
  }

  if (!resolvedClauses.length) {
    return { items: list, matchedAny: false, allResolved: list.every((it) => Boolean(it.walletId)), assignedWalletIds: [] };
  }

  const itemBestWallet = list.map((it, idx) => {
    let bestScore = 0;
    let bestClause: (typeof resolvedClauses)[number] | null = null;
    for (const rc of resolvedClauses) {
      if (it.type === "income" && rc.wallet.role === "credit") continue;
      const sc = scoreItemMatch(rc.clauseForItemMatch, it, idx, list.length, rc.ordinalIdx);
      if (sc > bestScore) {
        bestScore = sc;
        bestClause = rc;
      }
    }
    if (bestClause) bestClause.matchedAnyItem = true;
    return bestClause ? bestClause.wallet : null;
  });

  let defaultWallet = resolvedClauses.find((rc) => rc.isFallback)?.wallet || null;
  if (!defaultWallet) {
    const unmatched = resolvedClauses.filter((rc) => !rc.matchedAnyItem && !rc.isFallback);
    if (unmatched.length === 1 && (resolvedClauses.length === 1 || !unmatched[0].clauseForItemMatch)) {
      defaultWallet = unmatched[0].wallet;
    }
  }

  const assignedWalletIds: string[] = [];
  let matchedAny = false;
  const nextItems = list.map((it, idx) => {
    const chosen = itemBestWallet[idx] || (!it.walletId ? defaultWallet : null);
    if (!chosen || (it.type === "income" && chosen.role === "credit")) return it;
    if (it.walletId !== chosen.id) matchedAny = true;
    if (!assignedWalletIds.includes(chosen.id)) assignedWalletIds.push(chosen.id);
    return { ...it, walletId: chosen.id, walletName: chosen.name, paymentMethod: chosen.name };
  });

  return {
    items: nextItems,
    matchedAny,
    allResolved: nextItems.every((it) => Boolean(it.walletId)),
    assignedWalletIds,
  };
}

// ============================================================================
// Natural Date & Deterministic Parsers
// ============================================================================

export function parseNaturalDate(text: string, ref: Date = new Date()) {
  const lower = String(text || "").toLowerCase();
  const refWib = toWibParts(ref);
  let { year, month, date } = refWib;
  let matchedText: string | null = null;

  const dateMatch = lower.match(/(?:tanggal|tgl)\s*(\d{1,2})(?:\s*(?:bulan\s+)?(?:kemarin|kemaren|lalu))?/i);
  if (dateMatch) {
    const targetDateNum = parseInt(dateMatch[1], 10);
    if (targetDateNum >= 1 && targetDateNum <= 31) {
      if (targetDateNum > date || /bulan\s+(?:kemarin|kemaren|lalu)/i.test(dateMatch[0])) month -= 1;
      date = targetDateNum;
      matchedText = dateMatch[0].trim();
    }
  } else if (
    lower.includes("kemarin lusa") ||
    lower.includes("kemaren lusa") ||
    lower.includes("2 hari lalu") ||
    lower.includes("2 hari yang lalu")
  ) {
    date -= 2;
    matchedText = "kemarin lusa";
  } else if (/(\d+)\s*hari\s*(?:yang\s*)?lalu/i.test(lower)) {
    const nDaysMatch = lower.match(/(\d+)\s*hari\s*(?:yang\s*)?lalu/i);
    if (nDaysMatch) {
      date -= parseInt(nDaysMatch[1], 10);
      matchedText = nDaysMatch[0];
    }
  } else if (
    /(?:(?:kemarin|kemaren|pada)\s+)?(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?:\s+(?:kemarin|kemaren|lalu))?/i.test(
      lower
    )
  ) {
    const dayMap: Record<string, number> = {
      minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6,
    };
    const dayMatch = lower.match(
      /(?:(?:kemarin|kemaren|pada)\s+)?(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?:\s+(?:kemarin|kemaren|lalu))?/i
    );
    if (dayMatch) {
      const targetDay = dayMap[dayMatch[1].toLowerCase()];
      const hasPastQualifier = /\b(?:kemarin|kemaren|lalu)\b/i.test(dayMatch[0]);
      let diff = refWib.day - targetDay;
      if (diff < 0 || (diff === 0 && hasPastQualifier)) diff += 7;
      date -= diff;
      matchedText = dayMatch[0].trim();
    }
  } else if (/\b(?:kemarin|kemaren|semalam|semalem|tadi\s+malem|tadi\s+malam)\b/i.test(lower)) {
    const isTadiMalam = /\btadi\s+(?:malem|malam)\b/i.test(lower) && !/\b(?:kemarin|kemaren)\b/i.test(lower);
    if (!isTadiMalam || refWib.hour < 18) date -= 1;
    matchedText = "kemarin";
  } else if (/\bhari\s+ini\b/i.test(lower)) {
    matchedText = "hari ini";
  }

  const targetWib = toWibParts(fromWib(year, month, date, 12, 0));
  const isDifferentDay =
    Boolean(matchedText) &&
    (targetWib.year !== refWib.year || targetWib.month !== refWib.month || targetWib.date !== refWib.date);
  const globalTime = resolveGlobalTimeHint(text);
  const timeKnown = !isDifferentDay || Boolean(globalTime);
  const { hour, minute } = isDifferentDay
    ? globalTime || { hour: 12, minute: 0 }
    : globalTime || { hour: refWib.hour, minute: refWib.minute };

  return { date: fromWib(year, month, date, hour, minute), matchedText, timeKnown };
}

const DAY_HEADER_LINE_RE =
  /^(?:[-*•]\s*)?((?:hari\s+)?(?:senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?:\s+(?:kemarin|kemaren|lalu|pagi|siang|sore|malem|malam))?|(?:kemarin\s+lusa|kemaren\s+lusa|kemarin|kemaren|hari\s+ini)|(?:tanggal|tgl)\s*\d{1,2}(?:\s+(?:jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des)[a-z]*)?)\s*(?:=|:|$)(.*)$/i;

const BALANCE_SECTION_HEADER_RE =
  /^(?:[-*•]\s*)?(?:(?:uang|duit|saldo|dana)(?:ku|nya|gue|gw|saya)?\s+(?:sekarang|skrg|saat\s+ini|asli|real)|sisa\s+(?:uang|duit|saldo)|audit(?:\s+saldo)?|posisi\s+(?:saldo|uang|dana))(?:\s+(?:ada|tinggal|sekarang|skrg))?\s*(?:=|:|$)(.*)$/i;

function parseSectionedLines(text: string) {
  const lines = String(text || "").split(/\r?\n/);
  const result: Array<{
    line: string;
    sectionDateText: string;
    inBalanceSection: boolean;
    isBalanceHeader: boolean;
    isDayHeader: boolean;
    rest: string;
  }> = [];
  let sectionDateText = "";
  let inBalanceSection = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (BALANCE_SECTION_HEADER_RE.test(trimmed)) {
      inBalanceSection = true;
      sectionDateText = "";
      result.push({ line: trimmed, sectionDateText: "", inBalanceSection: true, isBalanceHeader: true, isDayHeader: false, rest: "" });
      continue;
    }
    const dayMatch = trimmed.match(DAY_HEADER_LINE_RE);
    if (dayMatch) {
      inBalanceSection = false;
      sectionDateText = dayMatch[1].trim();
      result.push({
        line: trimmed,
        sectionDateText,
        inBalanceSection: false,
        isBalanceHeader: false,
        isDayHeader: true,
        rest: (dayMatch[2] || "").trim(),
      });
      continue;
    }
    result.push({ line: trimmed, sectionDateText, inBalanceSection, isBalanceHeader: false, isDayHeader: false, rest: "" });
  }
  return result;
}

function isSameWibDay(a: Date | string, b: Date | string): boolean {
  const wa = toWibParts(a);
  const wb = toWibParts(b);
  return wa.year === wb.year && wa.month === wb.month && wa.date === wb.date;
}

function splitClauseEntries(text: string) {
  const sectioned = parseSectionedLines(text);
  const nonBalanceEntries = sectioned.filter((e) => !e.inBalanceSection);
  const clauses: Array<{ clause: string; sectionDateText: string }> = [];
  for (const entry of nonBalanceEntries) {
    const content = entry.isDayHeader ? entry.rest : entry.line;
    if (!content) continue;
    const withoutParens = content.replace(/\([^)]*\)/g, " ");
    const amtMatches =
      withoutParens.match(
        /(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)\b|(?:rp\.?\s*)\d+|\b\d{1,3}(?:\.\d{3})+\b|\b\d{4,9}\b/gi
      ) || [];
    if (amtMatches.length > 1) {
      const subs = content.split(/[,;]+|\b(?:terus|trs|lalu|kemudian)\b/i).map((c) => c.trim()).filter(Boolean);
      if (subs.length > 1) {
        for (const s of subs) clauses.push({ clause: s, sectionDateText: entry.sectionDateText });
        continue;
      }
    }
    clauses.push({ clause: content, sectionDateText: entry.sectionDateText });
  }
  return clauses;
}

function findClauseWithSection(text: string, item: string) {
  const name = String(item || "").toLowerCase().trim();
  if (!name) return { clause: "", sectionDateText: "" };
  const entries = splitClauseEntries(text);
  const exact = entries.find((e) => e.clause.toLowerCase().includes(name));
  if (exact) return exact;
  const words = name
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !ITEM_MATCH_STOPWORDS.has(w) && !["makan", "beli", "bayar"].includes(w));
  if (words.length > 0) {
    const allMatch = entries.find((e) => words.every((w) => e.clause.toLowerCase().includes(w)));
    if (allMatch) return allMatch;
    const anyMatch = entries.find((e) => words.some((w) => e.clause.toLowerCase().includes(w)));
    if (anyMatch) return anyMatch;
  }
  return { clause: "", sectionDateText: "" };
}

function detectPaymentMethod(text: string): string {
  const lower = String(text || "").toLowerCase();
  if (/\b(?:spaylater|shopee\s*paylater|shoppepay\s*later|paylater|spl|kartu kredit|cc)\b/.test(lower)) return "SPayLater";
  if (/\b(?:shopeepay|shoppepay|shopee\s*pay|spay)\b/.test(lower)) return "ShopeePay";
  if (/\b(?:saqu\s*booster|booster)\b/.test(lower)) return "Saqu Booster";
  if (/\b(?:bank\s*saqu|saqu)\b/.test(lower)) return "Bank Saqu";
  if (/\b(?:bni|wondr)\b/.test(lower)) return "BNI";
  if (/\b(?:cash|tunai)\b/.test(lower)) return "Cash";
  if (/\b(?:transfer|tf|bca|mandiri|bri)\b/.test(lower)) return "Transfer";
  return "QRIS";
}

function isLikelyIncomeText(text: string): boolean {
  return /\b(?:dapet|dapat|dapatin|pemasukan|income|gajian|cuan|bonus|dikasih|dpt|terima\s+(?:uang|duit|transfer)|transferan\s+masuk|duit\s+masuk|uang\s+masuk|cashback|refund|dividen|ngamen|freelance|honor|fee\s+project|nemui?\s+duit|jual(?:an)?\s+laku|rejeki|rezeki)\b/i.test(
    String(text || "").toLowerCase()
  );
}

const SLANG_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\b(?:setengah\s+juta|stengah\s+juta|stgh\s+jt|stgh\s+juta)\b/gi, "500000"],
  [/\b(?:sejuta|satu\s+juta)\b/gi, "1000000"],
  [/\bgocap\b/gi, "50000"],
  [/\bnoban\b/gi, "20000"],
  [/\bceban\b/gi, "10000"],
  [/\bgoceng\b/gi, "5000"],
  [/\b(?:seceng|seribu)\b/gi, "1000"],
  [/\bgopek\b/gi, "500"],
];

function normalizeSlangNominals(text: string): string {
  let out = String(text || "");
  for (const [re, rep] of SLANG_REPLACEMENTS) out = out.replace(re, rep);
  return out;
}

export interface ParsedFinanceTx {
  type: "expense" | "income";
  amount: number;
  item: string;
  category: string;
  intent: TxIntent;
  walletId: string;
  walletName: string;
  paymentMethod: string;
  createdAt: string;
  timeKnown: boolean;
  notes: string;
}

function parseSingleTransaction(
  chunk: string,
  amount: number,
  baseDate: Date,
  contextHint: {
    isGift?: boolean;
    payment?: string;
    walletId?: string;
    wallets?: DiabloWallet[];
    timeKnown?: boolean;
    forceIncome?: boolean;
  }
): ParsedFinanceTx {
  let itemDate = baseDate;
  let timeKnown = contextHint.timeKnown !== false;
  if (hasTimeHint(chunk)) {
    const baseWib = toWibParts(baseDate);
    const { hour, minute } = resolveTimeWib(chunk, baseWib.hour, baseWib.minute);
    itemDate = fromWib(baseWib.year, baseWib.month, baseWib.date, hour, minute);
    timeKnown = true;
  }

  const isIncome = Boolean(contextHint.forceIncome || isLikelyIncomeText(chunk));
  const chunkNoAmount = stripNonFinancialHealthClauses(chunk)
    .replace(/(?:rp\.?\s*)?\b\d{1,3}(?:[.,]\d{3})+\b/gi, "")
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)\b/gi, "")
    .replace(/(?:rp\.?\s*)\d+(?:[.,]\d+)?/gi, "")
    .replace(/\b\d{4,9}\b/g, "")
    .replace(
      /\b(?:setengah\s+juta|stengah\s+juta|stgh\s+jt|stgh\s+juta|sejuta|satu\s+juta|gocap|noban|ceban|goceng|seceng|seribu|gopek)\b/gi,
      ""
    )
    .replace(/[-*•]/g, " ")
    .replace(/\b(aku|hari|ini|udah|itu|aja|lagi|dan|lalu|terus|sama|juga|semua|semuanya)\b/gi, "")
    .replace(
      /\b(qris|gopay|ovo|shopeepay|shoppepay|spay|dana|bca|mandiri|bni|wondr|wonder|bank\s*saqu|saqu\s*booster|saku\s*booster|saqu\s*wishlist|saku\s*wishlist|pos\s*wishlist|saqu\s*utama|saku\s*utama|saqu\s*kos|pos\s*kos|saku\s*kos|saqu|saku|booster|gotrade|transfer|cash|tunai|spaylater|paylater|spl)\b/gi,
      ""
    );

  let item = cleanItemName(chunkNoAmount);
  if (!item || item === "Transaksi") item = isIncome ? "Pemasukan" : "Pengeluaran";

  const wallets = contextHint.wallets || [];
  const walletRole = isIncome ? "any" : "source";
  const walletId = detectExplicitWalletId(chunk, wallets, { role: walletRole }) || contextHint.walletId || "";
  const walletObj = wallets.find((w) => w.id === walletId);
  const ownPayment = detectPaymentMethod(chunk);
  const paymentMethod = walletObj?.name || (ownPayment !== "QRIS" ? ownPayment : contextHint.payment || "QRIS");

  if (isIncome) {
    return {
      type: "income",
      amount,
      item,
      category: "Pemasukan",
      intent: "INCOME",
      walletId,
      walletName: walletObj?.name || "",
      paymentMethod,
      createdAt: itemDate.toISOString(),
      timeKnown,
      notes: chunk.trim(),
    };
  }

  const { category, intent } = classifyExpense(item, { isGift: contextHint.isGift });
  return {
    type: "expense",
    amount,
    item,
    category,
    intent,
    walletId,
    walletName: walletObj?.name || "",
    paymentMethod,
    createdAt: itemDate.toISOString(),
    timeKnown,
    notes: chunk.trim(),
  };
}

function fallbackExpenseParser(
  text: string,
  referenceDate = new Date(),
  wallets: DiabloWallet[] = [],
  opts: { overrideWalletId?: string; overrideTimeKnown?: boolean; parseDateRef?: Date } = {}
): ParsedFinanceTx[] {
  const normalizedText = normalizeSlangNominals(stripNonFinancialHealthClauses(text));
  const parsedDate = parseNaturalDate(normalizedText, opts.parseDateRef || referenceDate);
  const targetDate = parsedDate.matchedText ? parsedDate.date : referenceDate;
  const baseTimeKnown = parsedDate.matchedText
    ? parsedDate.timeKnown
    : (opts.overrideTimeKnown ?? parsedDate.timeKnown);
  const maskedText = normalizedText
    .replace(/(?:^|\n)\s*\d{1,2}[.)]\s+/g, (m) => " ".repeat(m.length))
    .replace(/(?:tanggal|tgl)\s*\d{1,2}/gi, (m) => " ".repeat(m.length))
    .replace(/(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?/gi, (m) => " ".repeat(m.length))
    .replace(/\b\d+\s*hari\s*(?:yang\s*)?lalu/gi, (m) => " ".repeat(m.length))
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, (m) => " ".repeat(m.length))
    .replace(/\b(?:[01]?\d|2[0-3])\.(?:[0-5]\d)\s*(?:wib|wita|wit)?\b/gi, (m) => " ".repeat(m.length));

  const isGift = hasGiftContext(normalizedText);
  const payment = detectPaymentMethod(normalizedText);
  const forceIncome = isLikelyIncomeText(normalizedText);
  const globalWalletId =
    detectExplicitWalletId(normalizedText, wallets, { role: forceIncome ? "any" : "source" }) ||
    opts.overrideWalletId ||
    "";

  const regex =
    /(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(k|rb|ribu|jt|juta)\b|(?:rp\.?\s*)(\d{1,3}(?:[.,]\d{3})+|\d{3,})|\b(\d{1,3}(?:\.\d{3})+)\b|\b(\d{4,9})\b/gi;
  const matches: Array<{ start: number; end: number; amount: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(maskedText)) !== null) {
    const rawVal = m[1] || m[3] || m[4] || m[5];
    if (rawVal) {
      let amount = 0;
      const unit = (m[2] || "").toLowerCase();
      if (m[4]) amount = Math.round(parseFloat(m[4].replace(/\./g, "").replace(",", ".")));
      else if (unit === "k" || unit === "rb" || unit === "ribu") amount = Math.round(parseFloat(rawVal.replace(",", ".")) * 1000);
      else if (unit === "jt" || unit === "juta") amount = Math.round(parseFloat(rawVal.replace(",", ".")) * 1_000_000);
      else amount = Math.round(parseFloat(rawVal.replace(/\./g, "").replace(",", ".")));
      if (amount > 0) matches.push({ start: m.index, end: regex.lastIndex, amount });
    }
  }
  if (!matches.length) return [];

  if (matches.length === 1) {
    return [
      parseSingleTransaction(normalizedText, matches[0].amount, targetDate, {
        isGift,
        payment,
        walletId: globalWalletId,
        wallets,
        timeKnown: baseTimeKnown,
        forceIncome,
      }),
    ];
  }

  const results: ParsedFinanceTx[] = [];
  let prevEnd = 0;
  for (let i = 0; i < matches.length; i++) {
    const nextStart = matches[i + 1] ? matches[i + 1].start : normalizedText.length;
    const afterSlice = normalizedText.slice(matches[i].end, nextStart);
    const trailingMod = afterSlice.match(
      /^\s*(?:(?:qris|gopay|ovo|dana|shopeepay|shoppepay|spay|cash|tunai|transfer|tf|bca|mandiri|bni|wondr|wonder|bank\s*saqu|saqu\s*booster|saku\s*booster|saqu\s*wishlist|saku\s*wishlist|pos\s*wishlist|saqu\s*utama|saku\s*utama|saqu\s*kos|pos\s*kos|saku\s*kos|saqu|saku|booster|bri|spaylater|paylater|spl|semua|semuanya|pagi|siang|sore|malem|malam|subuh|(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?(?:\s*(?:pagi|siang|sore|malem|malam|subuh))?|\b(?:[01]?\d|2[0-3])[.:][0-5]\d(?:\s*(?:wib|wita|wit))?)\b[\s,;.•*-]*)+/i
    );
    const chunkEnd = matches[i].end + (trailingMod ? trailingMod[0].length : 0);
    const chunk = normalizedText.slice(prevEnd, chunkEnd);
    prevEnd = chunkEnd;
    results.push(
      parseSingleTransaction(chunk, matches[i].amount, targetDate, {
        isGift,
        payment,
        walletId: globalWalletId,
        wallets,
        timeKnown: baseTimeKnown,
        forceIncome,
      })
    );
  }
  return results;
}

function normalizeParsedTransactions(
  items: Array<Record<string, unknown>>,
  text: string,
  targetDate: Date,
  baseTimeKnown: boolean,
  wallets: DiabloWallet[] = [],
  referenceDate = new Date()
): ParsedFinanceTx[] {
  const nonBalanceLines = parseSectionedLines(text)
    .filter((e) => !e.inBalanceSection)
    .map((e) => e.line)
    .join("\n");
  const scanText = nonBalanceLines || String(text || "");
  const isGift = hasGiftContext(scanText);
  const globalSourceWalletId = detectExplicitWalletId(scanText, wallets, { role: "source" });
  const globalAnyWalletId = detectExplicitWalletId(scanText, wallets);
  const allExplicitWallets = detectAllExplicitWalletIds(scanText, wallets, { role: "any" });
  const hasSharedAllCue = hasSharedAllWalletCue(scanText);
  const hasMultiWallets = allExplicitWallets.length > 1 && !hasSharedAllCue;

  return (items || [])
    .filter((it) => Number(it.amount) > 0)
    .map((it) => {
      const txType: "expense" | "income" = String(it.type || "expense").toLowerCase() === "income" ? "income" : "expense";
      const item = cleanItemName(String(it.item || "")) || (txType === "income" ? "Pemasukan" : "Pengeluaran");
      const { clause, sectionDateText } = findClauseWithSection(text, item);

      const aiDateInfo = it.dateHint ? parseNaturalDate(String(it.dateHint), referenceDate) : null;
      const clauseDateInfo = clause ? parseNaturalDate(clause, referenceDate) : null;
      const sectionDateInfo = sectionDateText ? parseNaturalDate(sectionDateText, referenceDate) : null;

      let itemDate = targetDate;
      let timeKnown = baseTimeKnown;
      if (aiDateInfo?.matchedText) {
        itemDate = aiDateInfo.date;
        timeKnown = isSameWibDay(itemDate, referenceDate) ? true : aiDateInfo.timeKnown;
      } else if (clauseDateInfo?.matchedText) {
        itemDate = clauseDateInfo.date;
        timeKnown = isSameWibDay(itemDate, referenceDate) ? true : clauseDateInfo.timeKnown;
      } else if (sectionDateInfo?.matchedText) {
        itemDate = sectionDateInfo.date;
        timeKnown = isSameWibDay(itemDate, referenceDate) ? true : sectionDateInfo.timeKnown;
      }

      const rawHint = [it.timeHint, it.item, it.notes, clause].filter(Boolean).join(" ");
      const hasExplicitClockInHint =
        /(?:jam|pukul)\s*\d{1,2}|\b(?:[01]?\d|2[0-3]):[0-5]\d\b|\b(?:[01]?\d|2[0-3])\.[0-5]\d\s*(?:wib|wita|wit)?\b/i.test(
          rawHint
        );
      const isJustNow = /\b(?:barusan|baru\s+(?:aja|saja)|sekarang)\b/i.test(clause || scanText);
      if (hasTimeHint(rawHint) && (hasExplicitClockInHint || !isJustNow)) {
        const baseWib = toWibParts(itemDate);
        const { hour, minute } = resolveTimeWib(rawHint, baseWib.hour, baseWib.minute);
        itemDate = fromWib(baseWib.year, baseWib.month, baseWib.date, hour, minute);
        timeKnown = true;
      }

      const walletRole = txType === "expense" ? "source" : "any";
      const explicitClauseWallet = detectExplicitWalletId(clause, wallets, { role: walletRole });
      const globalForType = txType === "expense" ? globalSourceWalletId : globalAnyWalletId;
      const verifiedAiWallet = it.walletId
        ? hasMultiWallets
          ? clause
            ? verifyAiWalletId(String(it.walletId), clause, wallets, walletRole)
            : ""
          : verifyAiWalletId(String(it.walletId), scanText, wallets, walletRole)
        : "";
      const walletId = explicitClauseWallet || verifiedAiWallet || (hasMultiWallets ? "" : globalForType) || "";
      const walletObj = wallets.find((w) => w.id === walletId);
      const paymentMethod = walletObj?.name || detectPaymentMethod(clause || (hasMultiWallets ? "" : scanText));

      if (txType === "income") {
        return {
          type: "income",
          amount: Math.round(Number(it.amount) || 0),
          item,
          category: "Pemasukan",
          intent: "INCOME",
          walletId,
          walletName: walletObj?.name || "",
          paymentMethod,
          createdAt: itemDate.toISOString(),
          timeKnown,
          notes: String(it.notes || ""),
        };
      }

      const known = classifyExpense(item, { isGift });
      const giftFallback = !known.matched && isGift && it.intent === "WANT";
      return {
        type: "expense",
        amount: Math.round(Number(it.amount) || 0),
        item,
        category: known.matched ? known.category : giftFallback ? "Belanja & Barang" : String(it.category || "Lainnya"),
        intent: known.matched ? known.intent : giftFallback ? "GIFT" : ((String(it.intent || "WANT") as TxIntent)),
        walletId,
        walletName: walletObj?.name || "",
        paymentMethod,
        createdAt: itemDate.toISOString(),
        timeKnown,
        notes: String(it.notes || ""),
      };
    });
}

// ============================================================================
// Deterministic Fallback Helpers (Transfers, Audit, Debt, Split-Bill)
// ============================================================================

const CASH_WITHDRAWAL_RE = /\b(?:tarik\s+(?:tunai|atm|cash|uang|duit)|ambil\s+(?:tunai|cash|uang\s+di\s+atm))\b/i;

export interface ParsedTransferOp {
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  note: string;
}

function normalizeParsedTransfers(
  transfers: Array<Record<string, unknown>>,
  text: string,
  wallets: DiabloWallet[] = []
): ParsedTransferOp[] {
  const validWalletIds = new Set(wallets.map((w) => w.id));
  const explicitSourceIds = new Set(detectAllExplicitWalletIds(text, wallets, { role: "source" }));
  const explicitAllIds = new Set(detectAllExplicitWalletIds(text, wallets));
  const cashWallet = wallets.find((w) => w.id === "cash" || /\b(?:cash|tunai)\b/i.test(w.name));
  const resolveId = (val: unknown) => {
    const s = String(val || "").trim();
    if (!s) return "";
    if (validWalletIds.has(s)) return s;
    return detectExplicitWalletId(s, wallets);
  };

  return (transfers || [])
    .filter((tr) => Math.round(Number(tr?.amount) || 0) > 0)
    .map((tr) => {
      const isCashWithdrawal = CASH_WITHDRAWAL_RE.test(`${text} ${String(tr.note || "")}`);
      const resolvedTo = resolveId(tr.toWalletId);
      let toWalletId = resolvedTo && explicitAllIds.has(resolvedTo) ? resolvedTo : "";
      if (!toWalletId && isCashWithdrawal && cashWallet && (!resolvedTo || resolvedTo === cashWallet.id)) {
        toWalletId = cashWallet.id;
      }
      const rawFrom = resolveId(tr.fromWalletId);
      const fromWalletId = rawFrom && rawFrom !== toWalletId && explicitSourceIds.has(rawFrom) ? rawFrom : "";
      return {
        fromWalletId,
        toWalletId,
        amount: Math.round(Number(tr.amount)),
        note: String(tr.note || "").trim().slice(0, 120),
      };
    })
    .filter((tr) => tr.fromWalletId || tr.toWalletId);
}

function parseLocalTransfersAndRemaining(text: string, wallets: DiabloWallet[] = []) {
  const clauses = String(text || "")
    .split(/[\n,;]+|\b(?:terus|trs|lalu|kemudian)\b/i)
    .map((c) => c.trim())
    .filter(Boolean);
  const cashWallet = wallets.find((w) => w.id === "cash" || /\b(?:cash|tunai)\b/i.test(w.name));
  const transfers: ParsedTransferOp[] = [];
  const remainingClauses: string[] = [];
  let inTransferContext = false;
  let inheritedFromWalletId = "";

  for (const clause of clauses) {
    const explicitFromClause = clause.match(
      /\b(?:dari|dr)\s+(?:rekening\s+|dompet\s+|saldo\s+)?(.+?)(?=\s+\b(?:ke|buat|untuk)\b|$)/i
    );
    if (explicitFromClause) {
      const detectedFrom = detectExplicitWalletId(explicitFromClause[1], wallets);
      if (detectedFrom) inheritedFromWalletId = detectedFrom;
    }

    const destMatch = clause.match(
      /\b(?:masuk(?:\s+ke)?|ke)\s+(?:rekening\s+|dompet\s+|saldo\s+)?(.+?)(?=\s+\b(?:buat|untuk)\b|$)/i
    );
    const toWalletId = destMatch ? detectExplicitWalletId(destMatch[1], wallets) : "";
    const isCashWithdrawal = CASH_WITHDRAWAL_RE.test(clause);
    const hasTransferVerb =
      /\b(?:ngirim|kirim|transfer|tf|pindah(?:in)?|top\s*up|topup|isi(?:\s+saldo)?|setor|tarik)\b/i.test(clause);
    const isTopupOrSetor = /\b(?:top\s*up|topup|isi(?:\s+saldo)?|setor)\b/i.test(clause);
    const isPaylaterPayoff =
      /\b(?:bayar|lunas(?:in)?|cicil)(?:\s+tagihan)?\s+(?:spaylater|shopee\s*paylater|shoppepay\s*later|paylater|spl|bnpl)\b/i.test(
        clause
      );
    const anyWalletInClause = detectExplicitWalletId(clause, wallets);

    const hasTransferIntent =
      (hasTransferVerb && Boolean(toWalletId || explicitFromClause || anyWalletInClause)) ||
      isCashWithdrawal ||
      isPaylaterPayoff ||
      (inTransferContext && Boolean(toWalletId));

    const amount = hasTransferIntent ? parseAmount(clause) : 0;
    if (hasTransferIntent && amount > 0) {
      inTransferContext = true;
      const nonSourceTarget = detectExplicitWalletId(stripSourcePrepWalletMentions(clause, wallets), wallets);
      const toW = isCashWithdrawal
        ? cashWallet?.id || toWalletId
        : toWalletId || (isPaylaterPayoff || isTopupOrSetor ? nonSourceTarget || anyWalletInClause : "");
      const sourceOnlyClause = stripDestinationWalletMentions(clause, wallets);
      const sourceCandidates = detectAllExplicitWalletIds(sourceOnlyClause, wallets);
      const fromW =
        sourceCandidates.find((id) => id !== toW) ||
        (inheritedFromWalletId && inheritedFromWalletId !== toW ? inheritedFromWalletId : "");
      const noteMatch = clause.match(/\b((?:buat|untuk)\s+[^,;]+)$/i);
      const note = noteMatch
        ? noteMatch[1].replace(/\s+(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)?\s*$/i, "").trim().slice(0, 120)
        : isCashWithdrawal
          ? "tarik tunai"
          : "";
      if (fromW || toW) {
        transfers.push({ fromWalletId: fromW, toWalletId: toW, amount, note });
        continue;
      }
    }
    inTransferContext = false;
    remainingClauses.push(clause);
  }
  return { transfers, remainingText: remainingClauses.join(", ") };
}

function hasAuditNumberToken(line: string): boolean {
  const s = String(line || "");
  if (parseAmount(s) > 0) return true;
  return /(?:=|:|\s)0(?:\s|$)/.test(s.trim());
}

function splitMultiWalletAuditSegment(segment: string, wallets: DiabloWallet[] = []) {
  const raw = String(segment || "");
  const positions: Array<{ idx: number; end: number; walletId: string }> = [];
  const overlapsExisting = (start: number, end: number) => positions.some((p) => start < p.end && end > p.idx);

  for (const w of wallets || []) {
    const cleanName = String(w.name || "").trim().toLowerCase();
    if (cleanName.length < 3) continue;
    const escaped = escapeRegExp(cleanName);
    const endBoundary = /\w$/.test(cleanName) ? "\\b" : "(?=$|\\s|[,.;:!?])";
    const m = new RegExp(`\\b${escaped}${endBoundary}`, "gi").exec(raw);
    if (m) positions.push({ idx: m.index, end: m.index + m[0].length, walletId: w.id });
  }
  for (const rule of WALLET_ALIAS_RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(raw)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const w = wallets.find(rule.match) || (rule.fallbackMatch ? wallets.find(rule.fallbackMatch) : undefined);
      if (w && !overlapsExisting(start, end)) positions.push({ idx: start, end, walletId: w.id });
    }
  }
  positions.sort((a, b) => a.idx - b.idx);
  if (positions.length <= 1) return null;

  const out: Array<{ walletId: string; actualBalance: number }> = [];
  for (let i = 0; i < positions.length; i++) {
    const slice = raw.slice(positions[i].idx, i + 1 < positions.length ? positions[i + 1].idx : raw.length);
    if (!hasAuditNumberToken(slice)) continue;
    out.push({ walletId: positions[i].walletId, actualBalance: parseAmount(slice) });
  }
  return out;
}

export function parseLocalAuditBalances(text: string, wallets: DiabloWallet[] = []) {
  if (!text || !wallets.length) return [];
  const sectioned = parseSectionedLines(text);
  const hasBalanceHeader = sectioned.some((e) => e.isBalanceHeader);
  const hasInlineAuditCue =
    /^(?:\/audit|audit\b)/i.test(String(text).trim()) ||
    /\b(?:saldo|uang(?:ku|nya|gue|gw)?|duit(?:ku|nya|gue|gw)?)\b.*?\b(?:sekarang|skrg|tinggal|asli|real)\b/i.test(text);
  if (!hasBalanceHeader && !hasInlineAuditCue) return [];

  const targetLines = hasBalanceHeader
    ? sectioned.filter((e) => e.inBalanceSection && !e.isBalanceHeader).map((e) => e.line)
    : String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const byWallet = new Map<string, number>();
  let currentGroup = "";
  for (const line of targetLines) {
    if (!line) continue;
    const isGroupHeader = /^[-*•]?\s*([a-zA-Z0-9\s]{3,40}?)\s*(?:=|:)\s*$/.test(line) && !hasAuditNumberToken(line);
    if (isGroupHeader) {
      currentGroup = line.replace(/^[-*•]?\s*/, "").replace(/\s*(?:=|:)\s*$/, "").trim();
      continue;
    }
    const multiInLine = splitMultiWalletAuditSegment(line, wallets);
    if (multiInLine && multiInLine.length > 0) {
      for (const item of multiInLine) byWallet.set(item.walletId, item.actualBalance);
      continue;
    }
    if (!hasAuditNumberToken(line)) continue;
    let walletId = detectExplicitWalletId(line, wallets);
    if (!walletId && currentGroup) walletId = detectExplicitWalletId(`${currentGroup} ${line}`, wallets);
    if (!walletId) continue;
    byWallet.set(walletId, parseAmount(line));
  }
  return Array.from(byWallet.entries()).map(([walletId, actualBalance]) => ({ walletId, actualBalance }));
}

const NON_PERSON_WORDS = new Set([
  "aku", "gue", "gw", "saya", "ku", "ke", "sama", "sm", "dan", "atau", "itu", "ini",
  "lagi", "baru", "udah", "sudah", "belum", "blm", "lunas", "bayar", "cicil",
  "pake", "pakai", "via", "dari", "dr", "utang", "hutang", "piutang", "uang", "duit",
]);

function capitalizePerson(name: string): string {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""))
    .join(" ");
}

export interface DebtUpdateOp {
  op: "add" | "set" | "upsert" | "settle" | "partial_settle" | "adjust" | "simplify" | "delete";
  type: "utang" | "piutang";
  person: string;
  amount: number | null;
  delta?: number;
  amountUnknown: boolean;
  note: string;
  walletId: string;
}

export interface TxEditOp {
  op: "edit" | "split" | "delete" | "change_wallet" | "update_meta";
  txId: string;
  itemQuery: string;
  newAmount: number;
  newWalletId?: string;
  newItem?: string;
  newIntent?: TxIntent | "";
  newCategory?: string;
  newDateHint?: string;
  note: string;
}

export interface WishlistUpdateOp {
  op: "add" | "buy" | "update" | "delete";
  wishlistId: string;
  name: string;
  price: number;
  saved?: number;
  url?: string;
  priority?: string;
  walletId: string;
  note: string;
}

export interface InstallmentUpdateOp {
  op: "pay" | "add" | "update" | "delete";
  installmentId: string;
  person: string;
  label: string;
  amount: number;
  totalAmount?: number;
  monthlyAmount?: number;
  totalMonths?: number;
  dueDay?: number;
  walletId: string;
  note: string;
}

export interface PotUpdateOp {
  op: "add";
  potId: string;
  potName: string;
  amount: number;
  fromWalletId: string;
}

export interface PaydayUpdateOp {
  op: "done";
  stepId: string;
  stepQuery: string;
}

export interface AnalyzedUserMessage {
  action:
    | "EXECUTE_OPS"
    | "AUDIT_BALANCE"
    | "BILL_PAID"
    | "BILL_QUERY"
    | "DEBT_QUERY"
    | "WALLET_QUERY"
    | "WISHLIST_QUERY"
    | "INSTALLMENT_QUERY"
    | "REKAP_QUERY"
    | "ANALISIS_QUERY"
    | "LAPORAN_QUERY"
    | "GAJIAN_QUERY"
    | "WEB_LINK"
    | "UNDO"
    | "CLARIFY"
    | "ADVISOR"
    | "LOG_TRANSACTIONS";
  transactions: ParsedFinanceTx[];
  transfers: ParsedTransferOp[];
  debtUpdates: DebtUpdateOp[];
  txEdits: TxEditOp[];
  wishlistUpdates: WishlistUpdateOp[];
  installmentUpdates: InstallmentUpdateOp[];
  potUpdates: PotUpdateOp[];
  paydayUpdates: PaydayUpdateOp[];
  profileUpdates: { monthlyIncome?: number; paydayDate?: number } | null;
  auditBalances: Array<{ walletId: string; actualBalance: number }>;
  billPayment?: { billName: string; amount: number; walletId: string };
  walletQuery?: { walletId: string; wantHistory: boolean };
  reportPeriod: "current" | "previous";
  clarifyQuestion: string;
  assistantNote: string;
}

function emptyAnalysis(action: AnalyzedUserMessage["action"]): AnalyzedUserMessage {
  return {
    action,
    transactions: [],
    transfers: [],
    debtUpdates: [],
    txEdits: [],
    wishlistUpdates: [],
    installmentUpdates: [],
    potUpdates: [],
    paydayUpdates: [],
    profileUpdates: null,
    auditBalances: [],
    reportPeriod: "current",
    clarifyQuestion: "",
    assistantNote: "",
  };
}

function parseLocalDebtPhrase(
  line: string,
  wallets: DiabloWallet[] = [],
  baseDate = new Date(),
  baseTimeKnown = true,
  fallbackWalletId = ""
): { debt: DebtUpdateOp; userTx: ParsedFinanceTx | null } | null {
  const raw = String(line || "").trim();
  if (!raw) return null;
  const isSplitCue = /\b(?:bagi\s+dua|dibagi\s+2|bagi\s+2|patungan|split)\b/i.test(raw);
  const parenMatch = raw.match(/\(([^)]+)\)/);
  const parenStr = parenMatch ? parenMatch[1].trim() : "";
  const outerStr = parenMatch ? raw.replace(/\([^)]+\)/g, " ").replace(/\s+/g, " ").trim() : raw;

  const friendWithNoteMatch = raw.match(
    /\b([a-zA-Z][a-zA-Z]{1,24})\s+(?:utang|hutang)(?:\s+ke)?\s+(?:aku|gue|gw|saya|ku)\s+([a-zA-Z][a-zA-Z\s]{0,30}?)\s+((?:rp\.?\s*)?[\d.,]+\s*(?:jt|juta|rb|ribu|k)?)(?=\s|$|[,.;!?])/i
  );
  const friendMatch =
    raw.match(/\b((?:rp\.?\s*)?[\d.,]+\s*(?:jt|juta|rb|ribu|k)?)\s+([a-zA-Z][a-zA-Z]{1,24})\s+(?:utang|hutang)(?:\s+ke)?\s+(?:aku|gue|gw|saya|ku)\b/i) ||
    friendWithNoteMatch ||
    raw.match(/\b([a-zA-Z][a-zA-Z]{1,24})\s+(?:utang|hutang)(?:\s+ke)?\s+(?:aku|gue|gw|saya|ku)\b(?:\s*(?:rp\.?\s*)?([\d.,]+\s*(?:jt|juta|rb|ribu|k)?))?/i) ||
    raw.match(/\b([a-zA-Z][a-zA-Z]{1,24})\s+piutang\b(?:\s+([a-zA-Z\s]{1,30}?))?\s+((?:rp\.?\s*)?[\d.,]+\s*(?:jt|juta|rb|ribu|k)?)\b/i) ||
    raw.match(/\b(?:bayarin|minjemin|pinjemin|pinjamin|minjamin|talangin|nalangin)\s+([a-zA-Z][a-zA-Z]{1,24})\b(?:\s*(?:rp\.?\s*)?([\d.,]+\s*(?:jt|juta|rb|ribu|k)?))?/i);

  let person = "";
  let friendAmt = 0;
  let piutangExtraNote = "";
  let matchedFriendFragment = "";

  if (friendMatch) {
    if (/^\d/.test(friendMatch[1])) {
      friendAmt = parseAmount(friendMatch[1]);
      person = friendMatch[2];
    } else if (friendMatch === friendWithNoteMatch) {
      person = friendMatch[1];
      piutangExtraNote = cleanPunctuation(friendMatch[2] || "");
      friendAmt = parseAmount(friendMatch[3]);
    } else if (/\bpiutang\b/i.test(friendMatch[0]) && friendMatch.length >= 4) {
      person = friendMatch[1];
      piutangExtraNote = cleanPunctuation(friendMatch[2] || "");
      friendAmt = parseAmount(friendMatch[3]);
    } else {
      person = friendMatch[1];
      friendAmt = friendMatch[2] ? parseAmount(friendMatch[2]) : 0;
    }
    matchedFriendFragment = friendMatch[0];
  } else if (isSplitCue) {
    const partnerMatch =
      raw.match(/\b(?:sama|sm|dengan|ama)\s+([a-zA-Z][a-zA-Z]{1,24})\b/i) ||
      raw.match(/\b([a-zA-Z][a-zA-Z]{1,24})\s+(?:utang|hutang)\b/i);
    if (partnerMatch) person = partnerMatch[1];
  }

  if (person && NON_PERSON_WORDS.has(person.toLowerCase())) person = "";

  if (!person) {
    const userOwesMatch =
      raw.match(/\b(?:aku|gue|gw|saya)\s+(?:ada\s+)?(?:utang|hutang)(?:\s+ke)?\s+([a-zA-Z][a-zA-Z]{1,24})\b/i) ||
      raw.match(/\b(?:itu\s+|jadi\s+|masuk\s+)?(?:utang|hutang)\s+ke\s+([a-zA-Z][a-zA-Z]{1,24})\b(?!\s*(?:aku|gue|gw|saya|ku)\b)/i) ||
      raw.match(/^[-*•]?\s*(?:utang|hutang)\s+(?:ke\s+)?([a-zA-Z][a-zA-Z]{1,24})\b(?!\s*(?:aku|gue|gw|saya|ku)\b)/i) ||
      raw.match(/\b(?:dibayarin|ditalangin)\s+(?:sama|sm|oleh)?\s*([a-zA-Z][a-zA-Z]{1,24})\b/i);

    if (userOwesMatch && !NON_PERSON_WORDS.has(userOwesMatch[1].toLowerCase())) {
      const owedPerson = capitalizePerson(userOwesMatch[1]);
      const amt = parseAmount(raw);
      const noteText = cleanPunctuation(
        raw
          .replace(userOwesMatch[0], " ")
          .replace(/\b(?:itu|jadi|masuk|buat|untuk|karena|krn|yg|yang)\b/gi, " ")
          .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)\b/gi, " ")
          .replace(/\b\d{1,3}(?:\.\d{3})+\b/g, " ")
          .replace(/\b\d{4,9}\b/g, " ")
          .replace(/[()]/g, " ")
      );
      return {
        debt: {
          op: "add",
          type: "utang",
          person: owedPerson,
          amount: amt > 0 ? amt : null,
          amountUnknown: !(amt > 0),
          note: noteText.slice(0, 120),
          walletId: "",
        },
        userTx: null,
      };
    }
    return null;
  }

  const capPerson = capitalizePerson(person);
  const walletId = detectExplicitWalletId(raw, wallets, { role: "source" }) || fallbackWalletId || "";
  const walletObj = wallets.find((w) => w.id === walletId);
  const strippedWithoutFriend = matchedFriendFragment ? raw.replace(matchedFriendFragment, " ") : raw;

  const userPortionRe =
    /(?:(?:aku|gue|gw|saya)\s+(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)?\b|\d{1,3}(?:\.\d{3})+|\d{4,9}))|(?:(\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)?\b|\d{1,3}(?:\.\d{3})+|\d{4,9})\s+(?:buat\s+|punya\s+|bagian\s+)?(?:aku|gue|gw|saya)\b)/i;
  const userPortionMatch = strippedWithoutFriend.match(userPortionRe);
  const explicitUserAmt = userPortionMatch ? parseAmount(userPortionMatch[1] || userPortionMatch[2]) : 0;

  const hasOuterContent = Boolean(
    cleanPunctuation(
      outerStr
        .replace(matchedFriendFragment, " ")
        .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)\b/gi, " ")
        .replace(/\b\d{1,3}(?:\.\d{3})+\b/g, " ")
        .replace(/\b\d{4,9}\b/g, " ")
        .replace(/\b(?:aku|keluarin|keluar|bayar|pake|pakai|via|dari|dr|pagi|siang|sore|malem|malam|malemnya|paginya|siangnya|sorenya|beli|jajan|terus|trs|dan|itu|aja)\b/gi, " ")
        .replace(/\b(?:bni|wondr|wonder|cash|tunai|shopeepay|spay|spaylater|paylater|spl|(?:bank\s+)?(?:saqu|saku)(?:\s*(?:utama|wishlist|booster|kos))?|dana|gotrade)\b/gi, " ")
    )
  );

  const isSplit = Boolean(isSplitCue || explicitUserAmt > 0 || (parenStr && hasOuterContent && parseAmount(outerStr) > 0));
  if (!isSplit) {
    const amt = friendAmt || parseAmount(raw);
    return {
      debt: {
        op: "add",
        type: "piutang",
        person: capPerson,
        amount: amt > 0 ? amt : null,
        amountUnknown: !(amt > 0),
        note: piutangExtraNote,
        walletId,
      },
      userTx: null,
    };
  }

  const outerAmt = parseAmount(outerStr);
  const parenBeforeEq = parenStr.includes("=") ? parseAmount(parenStr.split("=")[0]) : 0;
  const totalAmt = outerAmt || parenBeforeEq || explicitUserAmt + friendAmt;
  let finalFriendAmt = friendAmt;
  let finalUserAmt = explicitUserAmt;
  if (finalFriendAmt <= 0 && isSplitCue && totalAmt > 0) finalFriendAmt = Math.round(totalAmt / 2);
  if (totalAmt > 0 && finalFriendAmt > 0 && (finalUserAmt <= 0 || finalUserAmt + finalFriendAmt !== totalAmt) && totalAmt >= finalFriendAmt) {
    finalUserAmt = totalAmt - finalFriendAmt;
  }
  if (finalUserAmt <= 0 && totalAmt > finalFriendAmt) finalUserAmt = totalAmt - finalFriendAmt;

  const itemSourceText = outerStr
    .replace(/\b(?:aku\s+keluarin|keluarin|aku\s+bayar)\b.*$/i, " ")
    .replace(/\b(?:pake|pakai|via|dari|dr)\s+.*$/i, " ")
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)\b/gi, " ")
    .replace(/\b\d{1,3}(?:\.\d{3})+\b/g, " ")
    .replace(/\b\d{4,9}\b/g, " ");
  const itemName = cleanItemName(itemSourceText) || "patungan";

  let txDate = baseDate;
  let timeKnown = baseTimeKnown;
  if (hasTimeHint(raw)) {
    const baseWib = toWibParts(baseDate);
    const { hour, minute } = resolveTimeWib(raw, baseWib.hour, baseWib.minute);
    txDate = fromWib(baseWib.year, baseWib.month, baseWib.date, hour, minute);
    timeKnown = true;
  }

  const { category, intent } = classifyExpense(itemName, { isGift: hasGiftContext(raw) });
  const userTx: ParsedFinanceTx | null =
    finalUserAmt > 0
      ? {
          type: "expense",
          amount: finalUserAmt,
          item: itemName,
          category,
          intent,
          walletId,
          walletName: walletObj?.name || "",
          paymentMethod: walletObj?.name || detectPaymentMethod(raw),
          createdAt: txDate.toISOString(),
          timeKnown,
          notes: `Total Rp ${totalAmt.toLocaleString("id-ID")}: porsi sendiri Rp ${finalUserAmt.toLocaleString("id-ID")} + talangin ${capPerson} Rp ${finalFriendAmt.toLocaleString("id-ID")}`,
        }
      : null;

  return {
    debt: {
      op: "add",
      type: "piutang",
      person: capPerson,
      amount: finalFriendAmt > 0 ? finalFriendAmt : null,
      amountUnknown: !(finalFriendAmt > 0),
      note: itemName,
      walletId,
    },
    userTx,
  };
}

function parseLocalDebtListAndEdits(text: string, transactions: DiabloTransaction[] = []) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const debtUpdates: DebtUpdateOp[] = [];
  const txEdits: TxEditOp[] = [];
  let currentDebtType: "utang" | "piutang" | null = null;

  for (const line of lines) {
    const low = line.toLowerCase();
    if (/^(?:daftar\s+)?piutang\s*:?$/i.test(low)) {
      currentDebtType = "piutang";
      continue;
    }
    if (/^(?:daftar\s+)?(?:utang|hutang)\s*:?$/i.test(low)) {
      currentDebtType = "utang";
      continue;
    }
    if (/\b(?:bagi\s+dua|dibagi\s+2|bagi\s+2|patungan|ubah|ganti|revisi|koreksi)\b/i.test(low)) {
      const amt = parseAmount(line);
      const matchedTx = (transactions || []).find((t) => {
        const itemWords = String(t.item || "").toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
        return itemWords.length > 0 && itemWords.some((w) => low.includes(w));
      });
      if (matchedTx && amt > 0) {
        txEdits.push({
          op: /\b(?:bagi\s+dua|dibagi\s+2|bagi\s+2|patungan)\b/i.test(low) ? "split" : "edit",
          txId: matchedTx.id,
          itemQuery: matchedTx.item,
          newAmount: amt,
          note: line.slice(0, 120),
        });
        continue;
      }
    }
    if (currentDebtType) {
      const m = line.match(/^(?:\d+[.)]\s*|[-*•]\s*)?([a-zA-Z][a-zA-Z\s]{1,35}?)\s+([\d.,]+)\s*(jt|juta|rb|ribu|k)?\b/i);
      if (m) {
        const amt = parseAmount(`${m[2]}${m[3] || ""}`);
        if (amt > 0) {
          debtUpdates.push({
            op: "upsert",
            type: currentDebtType,
            person: m[1].trim(),
            amount: amt,
            amountUnknown: false,
            note: "",
            walletId: "",
          });
        }
      }
    }
  }
  return { debtUpdates, txEdits };
}

function findMatchingListEntry<T>(
  list: T[] = [],
  textLower = "",
  nameExtractor: (x: T) => string
): T | null {
  return (
    list.find((entry) => {
      const raw = String(nameExtractor(entry) || "").toLowerCase().trim();
      if (!raw) return false;
      if (textLower.includes(raw)) return true;
      const words = raw.split(/\s+/).filter((w) => w.length >= 3 && !["dana", "pos", "tabungan", "cicilan"].includes(w));
      return words.some((w) => new RegExp(`\\b${escapeRegExp(w)}\\b`, "i").test(textLower));
    }) || null
  );
}

export interface FinanceAiProfileInput {
  ownerName?: string;
  wallets?: DiabloWallet[];
  debts?: DiabloDebt[];
  installments?: DiabloInstallment[];
  wishlists?: DiabloWishlist[];
  savingsPots?: DiabloSavingsPot[];
  fixedCosts?: DiabloFixedCost[];
  paydayPlan?: DiabloPaydayPlanItem[];
  paydayChecklist?: { periodKey?: string; doneIds?: string[] };
  paydayDate?: number;
  recentChat?: Array<{ role: "user" | "assistant"; text: string; at?: string }>;
  agent?: unknown;
}

export function fallbackAnalyzeMessage(
  text: string,
  profile: FinanceAiProfileInput = {},
  transactions: DiabloTransaction[] = [],
  referenceDate = new Date()
): AnalyzedUserMessage {
  const rawText = String(text || "").trim();
  const lower = rawText.toLowerCase();
  const wallets = profile.wallets || [];
  const openDebts = (profile.debts || []).filter((d) => d.status !== "paid");
  const openInstallments = (profile.installments || []).filter((it) => it.status !== "paid");
  const openWishlists = (profile.wishlists || []).filter((w) => w.status !== "bought");
  const pots = profile.savingsPots || [];

  if (
    /^(?:tolong\s+)?(?:undo|batal(?:in|kan)?(?:\s+(?:transaksi|catatan|catetan)(?:\s+terakhir)?)?|gajadi|ga\s+jadi|hapus\s+(?:transaksi|catatan|catetan)?\s*terakhir)(?:\s+(?:dong|ya|aja|barusan))?$/i.test(
      lower
    )
  ) {
    return emptyAnalysis("UNDO");
  }
  if (/\b(?:buka\s+web|buka\s+dashboard|link\s+(?:web|login|dashboard)|minta\s+link)\b/i.test(lower)) {
    return emptyAnalysis("WEB_LINK");
  }

  const { debtUpdates, txEdits } = parseLocalDebtListAndEdits(rawText, transactions);
  if (debtUpdates.length > 0 || txEdits.length > 0) {
    return { ...emptyAnalysis("EXECUTE_OPS"), debtUpdates, txEdits };
  }

  const sectioned = parseSectionedLines(rawText);
  const hasSectionHeaders = sectioned.some((e) => e.isDayHeader || e.isBalanceHeader);
  const hasCasualDebtCreationCue =
    /\b(?:utang\s+(?:ke\s+)?(?:aku|gue|gw|saya|ku)|(?:aku|gue|gw|saya)\s+(?:ada\s+)?(?:utang|hutang)|(?:itu|jadi)\s+(?:utang|hutang)\s+ke|dibayarin|ditalangin|bayarin|minjemin|pinjemin|talangin|nalangin|bagi\s+dua)\b/i.test(
      lower
    );
  const nonEmptyLineCount = rawText.split(/\r?\n/).filter((l) => l.trim()).length;

  if (
    openDebts.length > 0 &&
    !hasSectionHeaders &&
    !hasCasualDebtCreationCue &&
    nonEmptyLineCount <= 2 &&
    /\b(?:bayar|lunas(?:in)?|tf|transfer|cicil|balikin|ganti|udah\s+bayar|baru\s+bayar)\b/i.test(lower)
  ) {
    let preferredType: "utang" | "piutang" | null = null;
    if (
      /\b(?:aku|gue|gw|saya)\s+(?:udah\s+|sudah\s+|baru\s+|mau\s+)?(?:bayar|lunas(?:in)?|tf|transfer|cicil)\b/i.test(lower) ||
      /\b(?:bayar|lunas(?:in)?|cicil)\s+(?:utang|hutang)\b/i.test(lower)
    ) {
      preferredType = "utang";
    } else if (/\b[a-z]+\s+(?:udah\s+|sudah\s+|baru\s+)?(?:bayar|lunas(?:in)?|tf|transfer|cicil|balikin)\b/i.test(lower)) {
      preferredType = "piutang";
    }
    const typedPool = preferredType ? openDebts.filter((d) => d.type === preferredType) : [];
    const matchedDebt =
      findMatchingListEntry(typedPool, lower, (d) => d.person) ||
      findMatchingListEntry(openDebts, lower, (d) => d.person);
    if (matchedDebt) {
      const amt = parseAmount(rawText);
      const isExplicitFull = /\b(?:lunas|lunasin|full|semua|beres|impas)\b/i.test(lower);
      const isPartial = amt > 0 && Number(matchedDebt.amount) > 0 && amt < Number(matchedDebt.amount) && !isExplicitFull;
      return {
        ...emptyAnalysis("EXECUTE_OPS"),
        debtUpdates: [
          {
            op: isPartial ? "partial_settle" : "settle",
            type: matchedDebt.type,
            person: matchedDebt.person,
            amount: amt || matchedDebt.amount || 0,
            amountUnknown: false,
            note: "",
            walletId: detectExplicitWalletId(rawText, wallets),
          },
        ],
      };
    }
  }

  const localAuditBalances = parseLocalAuditBalances(rawText, wallets);
  if (hasSectionHeaders || hasCasualDebtCreationCue || localAuditBalances.length > 0) {
    const compoundTxs: ParsedFinanceTx[] = [];
    const compoundTransfers: ParsedTransferOp[] = [];
    const compoundDebts: DebtUpdateOp[] = [];
    const allExplicitMsgWallets = detectAllExplicitWalletIds(rawText, wallets, { role: "source" });
    const sharedWalletId =
      hasSharedAllWalletCue(rawText) || allExplicitMsgWallets.length === 1
        ? detectExplicitWalletId(rawText, wallets, { role: "source" })
        : "";
    let inheritedDate: Date = referenceDate;
    let inheritedTimeKnown = true;
    let hasInheritedDate = false;

    for (const entry of sectioned) {
      if (entry.inBalanceSection) continue;
      const content = entry.isDayHeader ? entry.rest : entry.line;
      if (!content) continue;
      const dateInfo = entry.sectionDateText
        ? parseNaturalDate(entry.sectionDateText, referenceDate)
        : parseNaturalDate(content, referenceDate);
      if (dateInfo.matchedText) {
        inheritedDate = dateInfo.date;
        inheritedTimeKnown = isSameWibDay(dateInfo.date, referenceDate) ? true : dateInfo.timeKnown;
        hasInheritedDate = true;
      }
      const lineDate = dateInfo.matchedText
        ? dateInfo.date
        : hasInheritedDate
          ? inheritedDate
          : referenceDate;
      const lineTimeKnown = dateInfo.matchedText
        ? (isSameWibDay(lineDate, referenceDate) ? true : dateInfo.timeKnown)
        : hasInheritedDate
          ? inheritedTimeKnown
          : true;

      const { transfers: lineTransfers, remainingText: afterTr } = parseLocalTransfersAndRemaining(content, wallets);
      if (lineTransfers.length > 0) compoundTransfers.push(...lineTransfers);
      const restContent = lineTransfers.length > 0 ? afterTr : content;
      if (!restContent || !/\d/.test(restContent)) continue;

      const rawSubs = restContent.includes(",") || restContent.includes(";")
        ? restContent.split(/[,;]+/).map((c) => c.trim()).filter(Boolean)
        : [restContent];
      const subHasDebtCue =
        rawSubs.length > 1 &&
        rawSubs.some((sc) =>
          /\b(?:utang|hutang|piutang|bayarin|talangin|nalangin|minjemin|pinjemin|dibayarin|ditalangin|bagi\s+dua)\b/i.test(sc)
        );
      const clausesToProcess = subHasDebtCue ? rawSubs : [restContent];

      for (const subClause of clausesToProcess) {
        if (!subClause || !/\d/.test(subClause)) continue;
        const debtRes = parseLocalDebtPhrase(
          subClause,
          wallets,
          lineDate,
          lineTimeKnown,
          sharedWalletId
        );
        if (debtRes) {
          if (debtRes.userTx) compoundTxs.push(debtRes.userTx);
          if (debtRes.debt) compoundDebts.push(debtRes.debt);
          continue;
        }

        const lineTxs = fallbackExpenseParser(subClause, lineDate, wallets, {
          overrideWalletId: sharedWalletId,
          overrideTimeKnown: lineTimeKnown,
          parseDateRef: referenceDate,
        });
        for (const tx of lineTxs) {
          const txWibSame = isSameWibDay(tx.createdAt, referenceDate);
          compoundTxs.push({
            ...tx,
            timeKnown: txWibSame ? true : hasTimeHint(subClause) || lineTimeKnown,
          });
        }
      }
    }

    if (compoundTxs.length || compoundTransfers.length || compoundDebts.length) {
      return {
        ...emptyAnalysis("EXECUTE_OPS"),
        transactions: compoundTxs,
        transfers: compoundTransfers,
        debtUpdates: compoundDebts,
        auditBalances: localAuditBalances,
      };
    }
    if (localAuditBalances.length > 0) {
      return { ...emptyAnalysis("AUDIT_BALANCE"), auditBalances: localAuditBalances };
    }
  }

  const { transfers, remainingText } = parseLocalTransfersAndRemaining(rawText, wallets);
  if (transfers.length > 0) {
    const remTxs = remainingText && /\d/.test(remainingText) ? fallbackExpenseParser(remainingText, referenceDate, wallets) : [];
    return { ...emptyAnalysis("EXECUTE_OPS"), transfers, transactions: remTxs };
  }

  if (/\bwishlist\b/i.test(lower)) {
    const isBuyWish = /\b(?:beli|checkout|udah\s+beli|dibeli)\b/i.test(lower) && openWishlists.length > 0;
    if (isBuyWish && !/\b(?:masukin|tambah|simpan|catat|catet|add)\b/i.test(lower)) {
      const matched = findMatchingListEntry(openWishlists, lower, (w) => w.name);
      if (matched) {
        return {
          ...emptyAnalysis("EXECUTE_OPS"),
          wishlistUpdates: [
            {
              op: "buy",
              wishlistId: matched.id,
              name: matched.name,
              price: parseAmount(rawText) || matched.price || 0,
              walletId: detectExplicitWalletId(rawText, wallets, { role: "source" }),
              note: "",
            },
          ],
        };
      }
    }
    if (/\b(?:masukin|masuk|tambah(?:in|kan)?|catat|catet|simpan|add|pengen\s+beli|mau\s+beli)\b/i.test(lower)) {
      const urlMatch = rawText.match(/https?:\/\/[^\s)]+/i);
      const url = urlMatch ? urlMatch[0] : "";
      const withoutUrl = rawText.replace(/https?:\/\/[^\s)]+/gi, " ").trim();
      const price = parseAmount(withoutUrl);
      const name = cleanPunctuation(
        withoutUrl
          .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)\b/gi, " ")
          .replace(/(?:rp\.?\s*)?\b\d{1,3}(?:[.,]\d{3})+\b/gi, " ")
          .replace(/(?:rp\.?\s*)?\b\d{4,12}\b/gi, " ")
          .replace(/\b(?:eh|oiya|tolong|dong|deh|ya|aku|gue|gw|mau|pengen|beli|masukin|masuk|tambah(?:in|kan)?|catat|catet|simpan|add|ke|di|wishlist(?:ku)?|harga(?:nya)?|seharga)\b/gi, " ")
      );
      if (name) {
        return {
          ...emptyAnalysis("EXECUTE_OPS"),
          wishlistUpdates: [{ op: "add", wishlistId: "", name, price, saved: 0, url, priority: "", walletId: "", note: "" }],
        };
      }
    }
    if (!hasTimeHint(lower) && parseAmount(rawText) === 0) return emptyAnalysis("WISHLIST_QUERY");
  }

  if (/\b(?:cicilan|angsuran)\b/i.test(lower)) {
    const matchedInst = findMatchingListEntry(openInstallments, lower, (it) => `${it.person} ${it.label}`);
    if (/\b(?:cek|lihat|liat|list|daftar|sisa|berapa|tinggal)\b/i.test(lower) && parseAmount(rawText) === 0) {
      return emptyAnalysis("INSTALLMENT_QUERY");
    }
    if (matchedInst && /\b(?:bayar|udah|sudah|masuk|tf|transfer|terima|setor|lunas)\b/i.test(lower)) {
      return {
        ...emptyAnalysis("EXECUTE_OPS"),
        installmentUpdates: [
          {
            op: "pay",
            installmentId: matchedInst.id,
            person: matchedInst.person,
            label: matchedInst.label,
            amount: parseAmount(rawText) || matchedInst.monthlyAmount || 0,
            walletId: detectExplicitWalletId(rawText, wallets),
            note: "",
          },
        ],
      };
    }
  }

  if (/\b(?:nabung|tabung|setor|sisih(?:in|kan)?)\b/i.test(lower) && pots.length > 0) {
    const amt = parseAmount(rawText);
    const matchedPot = findMatchingListEntry(pots, lower, (p) => p.name);
    if (matchedPot && amt > 0) {
      return {
        ...emptyAnalysis("EXECUTE_OPS"),
        potUpdates: [
          {
            op: "add",
            potId: matchedPot.id,
            potName: matchedPot.name,
            amount: amt,
            fromWalletId: detectExplicitWalletId(rawText, wallets, { role: "source" }),
          },
        ],
      };
    }
  }

  if (/\b(?:reminder|pengingat|tagihan\s+bulan|tagihan\s+tetap|cek\s+tagihan|cek\s+surplus)\b/.test(lower) && !/\d/.test(lower)) {
    return emptyAnalysis("BILL_QUERY");
  }

  if (/\b(?:bayar|lunas(?:in)?|dibayar)\b/.test(lower) && Array.isArray(profile.fixedCosts)) {
    const matchedBill = profile.fixedCosts.find((fc) => {
      const key = String(fc.name || "").split("(")[0].trim().toLowerCase();
      return key.length >= 3 && lower.includes(key);
    });
    if (matchedBill) {
      return {
        ...emptyAnalysis("BILL_PAID"),
        billPayment: {
          billName: matchedBill.name,
          amount: parseAmount(rawText) || matchedBill.amount,
          walletId: detectExplicitWalletId(rawText, wallets),
        },
      };
    }
  }

  if (/\b(?:utang|hutang|piutang)\b/.test(lower) && (/\b(?:cek|daftar|list|siapa|apa\s+aja|berapa|lihat|liat)\b/.test(lower) || lower.includes("?"))) {
    return emptyAnalysis("DEBT_QUERY");
  }

  const explicitW = detectExplicitWalletId(rawText, wallets);
  if (explicitW && /\b(?:riwayat|history|histori|mutasi|transaksi|keluar(?:an)?|pengeluaran|pemasukan|saldo|sisa)\b/.test(lower) && !/\d/.test(lower)) {
    return {
      ...emptyAnalysis("WALLET_QUERY"),
      walletQuery: {
        walletId: explicitW,
        wantHistory: /\b(?:riwayat|history|histori|mutasi|transaksi|keluar(?:an)?|pengeluaran|pemasukan)\b/.test(lower),
      },
    };
  }

  if (
    lower.includes("?") ||
    /\b(?:aman\s+ga|oke\s+ga|boleh\s+beli|boros|gimana|layak|mending|saran|rekomendasi|kenapa|apakah|bisa\s+ga)\b/.test(lower)
  ) {
    return emptyAnalysis("ADVISOR");
  }

  const items = fallbackExpenseParser(rawText, referenceDate, wallets);
  if (items.length > 0) {
    return { ...emptyAnalysis("LOG_TRANSACTIONS"), transactions: items };
  }
  return emptyAnalysis("ADVISOR");
}

// ============================================================================
// AI Unified NLU, Receipt OCR & Financial Advisor
// ============================================================================

export async function analyzeUserMessage(
  text: string,
  profile: FinanceAiProfileInput = {},
  transactions: DiabloTransaction[] = [],
  referenceDate = new Date()
): Promise<AnalyzedUserMessage> {
  const ai = getGeminiClient();
  const wallets = Array.isArray(profile.wallets) ? profile.wallets : [];
  const openDebts = (profile.debts || []).filter((d) => d.status !== "paid");
  const openInstallments = (profile.installments || []).filter((it) => it.status !== "paid");
  const openWishlists = (profile.wishlists || []).filter((w) => w.status !== "bought");
  const savingsPots = Array.isArray(profile.savingsPots) ? profile.savingsPots : [];
  const paydayPlan = Array.isArray(profile.paydayPlan) ? profile.paydayPlan : [];
  const paydayDoneSet = new Set(profile.paydayChecklist?.doneIds || []);
  const recentTxs = Array.isArray(transactions) ? transactions.slice(0, 15) : [];
  const recentChat = Array.isArray(profile.recentChat) ? profile.recentChat.slice(-6) : [];
  const { date: targetDate, timeKnown: baseTimeKnown } = parseNaturalDate(text, referenceDate);

  if (!ai) return fallbackAnalyzeMessage(text, profile, recentTxs, referenceDate);

  const agent = normalizeAgent(profile.agent);
  const call = resolveUserCall(agent, profile.ownerName || "");

  const walletListStr = wallets.length
    ? wallets.map((w) => `${w.id} (${w.name}, role=${w.role}, saldo=${w.balance}${w.locked ? ", TERKUNCI" : ""})`).join(", ")
    : "Belum diatur";
  const debtsListStr = openDebts.length
    ? openDebts.map((d) => `${d.type.toUpperCase()} ${d.person}: ${d.amount === null ? "?" : `Rp ${d.amount}`}`).join("; ")
    : "(kosong)";
  const instListStr = openInstallments.length
    ? openInstallments.map((it) => `${it.id}: ${it.label || it.person} (${it.monthlyAmount}/bln, ${it.paidCount}/${it.totalMonths})`).join("; ")
    : "(kosong)";
  const fixedBillsStr = (profile.fixedCosts || []).length
    ? (profile.fixedCosts || []).map((fc) => `${fc.name}: Rp ${fc.amount}`).join("; ")
    : "(kosong)";
  const wishListStr = openWishlists.length
    ? openWishlists.map((w) => `${w.id}: ${w.name} (Rp ${w.price})`).join("; ")
    : "(kosong)";
  const potsStr = savingsPots.length
    ? savingsPots.map((p) => `${p.id}: ${p.name} (${p.saved}/${p.target})`).join("; ")
    : "(kosong)";
  const paydayStr = paydayPlan.length
    ? paydayPlan.map((p) => `${p.id}: ${p.label} (${paydayDoneSet.has(p.id) ? "DONE" : "TODO"})`).join("; ")
    : "(kosong)";
  const recentTxStr = recentTxs.length
    ? recentTxs.map((t) => `${t.id}: ${t.type} ${t.item} Rp${t.amount} [${t.walletId || "-"}] (${t.intent})`).join("\n")
    : "(belum ada)";
  const recentChatStr = recentChat.length
    ? recentChat.map((m) => `${m.role === "assistant" ? agent.name : call}: ${m.text}`).join("\n")
    : "(belum ada)";
  const recentContextText = recentChat.map((m) => m.text).join(" ");

  const nonBalanceLines = parseSectionedLines(text)
    .filter((e) => !e.inBalanceSection)
    .map((e) => e.line)
    .join("\n");
  const nonBalanceText = nonBalanceLines || text;

  const systemInstruction = `Kamu adalah ${agent.name} NLU, asisten finansial pribadi ${call} yang SANGAT cerdas memahami bahasa chat Indonesia santai, typo, singkatan, dan instruksi campuran.
Kembalikan 1 JSON valid (TANPA markdown fence):
{
  "action": "EXECUTE_OPS" | "AUDIT_BALANCE" | "BILL_PAID" | "BILL_QUERY" | "DEBT_QUERY" | "WALLET_QUERY" | "WISHLIST_QUERY" | "INSTALLMENT_QUERY" | "REKAP_QUERY" | "ANALISIS_QUERY" | "LAPORAN_QUERY" | "GAJIAN_QUERY" | "WEB_LINK" | "UNDO" | "CLARIFY" | "ADVISOR",
  "transactions": [ { "type": "expense"|"income", "amount": 50000, "item": "kopi", "category": "Makan Pokok"|"Jajan & Kopi"|"Transport"|"Belanja & Barang"|"Hiburan & Game"|"Tagihan"|"Investasi"|"Pemasukan"|"Lainnya", "intent": "NEED"|"WANT"|"GIFT"|"ASSET"|"INCOME", "walletId": "", "dateHint": "", "timeHint": "", "notes": "" } ],
  "transfers": [ { "fromWalletId": "", "toWalletId": "shopeepay", "amount": 21500, "note": "buat makan siang" } ],
  "debtUpdates": [ { "op": "add"|"set"|"settle"|"partial_settle"|"adjust"|"simplify"|"delete", "type": "utang"|"piutang", "person": "Andani", "amount": 100000, "delta": 0, "amountUnknown": false, "note": "", "walletId": "" } ],
  "txEdits": [ { "op": "edit"|"split"|"delete"|"change_wallet"|"update_meta", "txId": "ID_TRANSAKSI", "itemQuery": "ikan bakar", "newAmount": 68500, "newWalletId": "", "newItem": "", "newIntent": "", "newCategory": "", "newDateHint": "", "note": "" } ],
  "wishlistUpdates": [ { "op": "add"|"buy"|"update"|"delete", "wishlistId": "", "name": "", "price": 0, "saved": 0, "url": "", "priority": "", "walletId": "", "note": "" } ],
  "installmentUpdates": [ { "op": "pay"|"add"|"update"|"delete", "installmentId": "", "person": "", "label": "", "amount": 0, "totalAmount": 0, "monthlyAmount": 0, "totalMonths": 0, "dueDay": 27, "walletId": "", "note": "" } ],
  "potUpdates": [ { "op": "add", "potId": "", "potName": "", "amount": 0, "fromWalletId": "" } ],
  "paydayUpdates": [ { "op": "done", "stepId": "", "stepQuery": "" } ],
  "profileUpdates": { "monthlyIncome": 0, "paydayDate": 0 },
  "auditBalances": [ { "walletId": "bni", "actualBalance": 35000 } ],
  "billPayment": { "billName": "", "amount": 0, "walletId": "" },
  "walletQuery": { "walletId": "", "wantHistory": false },
  "reportPeriod": "current" | "previous",
  "clarifyQuestion": "",
  "assistantNote": ""
}
ATURAN:
- Untuk walletId/fromWalletId/toWalletId: isi HANYA jika disebut eksplisit di pesan user. Jika tidak disebut, WAJIB isi "".
- Untuk frasa "pake <dompet> semua" / "semua pake <dompet>", terapkan walletId tersebut ke SEMUA transactions dan debtUpdates (piutang) yang relevan.
- Untuk talangan/bayarin orang lain (mis. "bayarin andani ... alias andani utang aku bakmie 18k"): masukkan HANYA ke "debtUpdates" (op="add", type="piutang", walletId=dompet bayar), JANGAN duplikasi nominal tersebut ke "transactions" agar saldo tidak terpotong dua kali.
- Untuk split bill / patungan: porsi user ke "transactions", porsi teman ke "debtUpdates" (op="add", type="piutang", walletId=dompet bayar).
- Abaikan catatan health non-finansial (mis. "habis 4 batang rokok", "tidur jam 23", "lari 5 km") saat menamai item transaksi.
- Wariskan konteks tanggal/waktu (mis. "kemarin malem") ke baris berikutnya kecuali baris tersebut menyebut tanggal/waktu berbeda.
- Jika pesan membayar Tagihan Tetap -> action="BILL_PAID".
- Jika pesan ambigu tanpa kata kerja/tujuan -> action="CLARIFY".`;

  const prompt =
    `Persona: ${agent.name} (panggil "${call}", gaya ${agent.style})\n\n` +
    `Dompet:\n${walletListStr}\n\n` +
    `Utang/Piutang Terbuka:\n${debtsListStr}\n\n` +
    `Piutang Cicilan:\n${instListStr}\n\n` +
    `Tagihan Tetap:\n${fixedBillsStr}\n\n` +
    `Wishlist:\n${wishListStr}\n\n` +
    `Pos Tabungan:\n${potsStr}\n\n` +
    `Checklist Gajian:\n${paydayStr}\n\n` +
    `15 Transaksi Terakhir:\n${recentTxStr}\n\n` +
    `Riwayat Chat:\n${recentChatStr}\n\n` +
    `${buildSkillsPrompt(text)}\n\n` +
    `Pesan User:\n"""\n${text}\n"""`;

  for (const model of getSmartModels()) {
    if (isModelCoolingDown(model)) continue;
    try {
      const cfg: Record<string, unknown> = {
        systemInstruction,
        responseMimeType: "application/json",
        maxOutputTokens: 2800,
        temperature: 0.1,
      };
      if (/^gemini-3/i.test(model) && !/lite/i.test(model)) {
        cfg.thinkingConfig = { thinkingBudget: 0 };
      }
      const response = await withTimeout(
        ai.models.generateContent({ model, contents: prompt, config: cfg }),
        14000
      );
      const parsed = extractJsonObject(response.text);
      if (!parsed || !parsed.action) continue;

      const out = emptyAnalysis(String(parsed.action) as AnalyzedUserMessage["action"]);
      if ((parsed.action === "TRANSFER" || parsed.action === "LOG_TRANSACTIONS") && parsed.action === "TRANSFER") {
        const tr = parsed.transfer as Record<string, unknown> | undefined;
        if (tr && Number(tr.amount) > 0) {
          parsed.transfers = [tr];
          out.action = "EXECUTE_OPS";
        }
      }

      if (Array.isArray(parsed.transfers)) {
        out.transfers = normalizeParsedTransfers(parsed.transfers as Array<Record<string, unknown>>, nonBalanceText, wallets);
      }
      if (Array.isArray(parsed.transactions)) {
        out.transactions = normalizeParsedTransactions(
          parsed.transactions as Array<Record<string, unknown>>,
          text,
          targetDate,
          baseTimeKnown,
          wallets,
          referenceDate
        );
      }

      const validWalletIds = new Set(wallets.map((w) => w.id));
      const allExplicitNonBal = detectAllExplicitWalletIds(nonBalanceText, wallets, { role: "any" });
      const globalSourceWalletId = detectExplicitWalletId(nonBalanceText, wallets, { role: "source" });
      const hasSharedAll = hasSharedAllWalletCue(nonBalanceText);
      const hasMultiNonBal = allExplicitNonBal.length > 1 && !hasSharedAll;

      if (Array.isArray(parsed.debtUpdates)) {
        const hasIncCue =
          /\b(?:bayarin|minjemin|pinjemin|pinjamin|minjamin|talangin|nalangin|nambah|tambah(?:in)?|utang\s+lagi|pinjem\s+lagi|utang\s+(?:ke\s+)?(?:aku|gue|gw|saya|ku)|(?:aku|gue|gw|saya)\s+(?:ada\s+)?(?:utang|hutang)|(?:itu|jadi)\s+(?:utang|hutang)\s+ke|utang\s+aku)\b/i.test(
            nonBalanceText
          );
        const isListOrCorr =
          /\b(?:total(?:nya)?|harusnya|seharusnya|revisi|ralat|koreksi|daftar\s+(?:utang|piutang))\b/i.test(nonBalanceText) ||
          /^\s*(?:daftar\s+)?(?:utang|hutang|piutang)\s*:?\s*$/im.test(nonBalanceText);
        const VALID_DEBT_OPS = new Set(["add", "set", "upsert", "settle", "partial_settle", "adjust", "simplify", "delete"]);

        out.debtUpdates = (parsed.debtUpdates as Array<Record<string, unknown>>)
          .filter((d) => d && VALID_DEBT_OPS.has(String(d.op || "upsert").toLowerCase()))
          .map((d) => {
            let op = String(d.op || "upsert").toLowerCase() as DebtUpdateOp["op"];
            if ((op === "upsert" || op === "set") && hasIncCue && !isListOrCorr) op = "add";
            const debtType: "utang" | "piutang" = String(d.type || "utang").toLowerCase() === "piutang" ? "piutang" : "utang";
            let verifiedW = "";
            if (d.walletId) {
              if (op === "add" && debtType === "utang") verifiedW = "";
              else if (op === "add" && debtType === "piutang" && hasMultiNonBal) {
                const debtClause =
                  findClauseWithSection(nonBalanceText, String(d.note || "")).clause ||
                  findClauseWithSection(nonBalanceText, String(d.person || "")).clause;
                verifiedW = debtClause ? verifyAiWalletId(String(d.walletId), debtClause, wallets, "source") : "";
              } else {
                verifiedW = verifyAiWalletId(String(d.walletId), nonBalanceText, wallets);
              }
            }
            if (op === "add" && debtType === "piutang" && !verifiedW && (hasSharedAll || (!hasMultiNonBal && globalSourceWalletId))) {
              verifiedW = globalSourceWalletId;
            }
            return {
              op,
              type: debtType,
              person: String(d.person || "").trim(),
              amount: d.amount === null || d.amount === undefined ? null : Math.max(0, Math.round(Number(d.amount) || 0)),
              delta: d.delta !== undefined ? Math.round(Number(d.delta) || 0) : 0,
              amountUnknown: Boolean(d.amountUnknown),
              note: String(d.note || "").trim().slice(0, 120),
              walletId: verifiedW,
            };
          })
          .filter((d) => d.op === "simplify" || Boolean(d.person));

        // Safety guard: never double-deduct a piutang talangan already assigned to a wallet
        if (out.debtUpdates.length > 0 && out.transactions.length > 0) {
          const walletPiutangs = out.debtUpdates.filter(
            (d) => d.op === "add" && d.type === "piutang" && Boolean(d.walletId) && (d.amount || 0) > 0
          );
          if (walletPiutangs.length > 0) {
            out.transactions = out.transactions.filter((tx) => {
              if (tx.type !== "expense") return true;
              const hay = `${tx.item} ${tx.notes || ""}`.toLowerCase();
              const isDup = walletPiutangs.some(
                (d) =>
                  d.amount === tx.amount &&
                  (hay.includes(d.person.toLowerCase()) ||
                    /\b(?:bayarin|talangin|nalangin|utang|piutang)\b/i.test(hay))
              );
              return !isDup;
            });
          }
        }
      }

      if (Array.isArray(parsed.txEdits)) {
        const VALID_EDIT_OPS = new Set(["edit", "split", "delete", "change_wallet", "update_meta"]);
        const VALID_INTENTS = new Set(["NEED", "WANT", "GIFT", "ASSET"]);
        out.txEdits = (parsed.txEdits as Array<Record<string, unknown>>)
          .filter((e) => e && VALID_EDIT_OPS.has(String(e.op || "edit").toLowerCase()))
          .map((e) => {
            const intentUp = String(e.newIntent || "").toUpperCase().trim();
            return {
              op: String(e.op || "edit").toLowerCase() as TxEditOp["op"],
              txId: String(e.txId || "").trim(),
              itemQuery: String(e.itemQuery || "").trim(),
              newAmount: Math.max(0, Math.round(Number(e.newAmount) || 0)),
              newWalletId: e.newWalletId ? verifyAiWalletId(String(e.newWalletId), text, wallets, "any", recentContextText) : "",
              newItem: cleanPunctuation(String(e.newItem || "")),
              newIntent: (VALID_INTENTS.has(intentUp) ? intentUp : "") as TxEditOp["newIntent"],
              newCategory: String(e.newCategory || "").trim().slice(0, 40),
              newDateHint: String(e.newDateHint || "").trim().slice(0, 80),
              note: String(e.note || "").trim().slice(0, 200),
            };
          })
          .filter((e) => Boolean(e.txId || e.itemQuery));
      }

      if (Array.isArray(parsed.wishlistUpdates)) {
        const VALID_WISH_OPS = new Set(["add", "buy", "update", "delete"]);
        out.wishlistUpdates = (parsed.wishlistUpdates as Array<Record<string, unknown>>)
          .filter((w) => w && VALID_WISH_OPS.has(String(w.op || "add").toLowerCase()))
          .map((w) => ({
            op: String(w.op || "add").toLowerCase() as WishlistUpdateOp["op"],
            wishlistId: String(w.wishlistId || "").trim(),
            name: cleanPunctuation(String(w.name || "")),
            price: Math.max(0, Math.round(Number(w.price) || 0)),
            saved: Math.max(0, Math.round(Number(w.saved) || 0)),
            url: String(w.url || "").trim().slice(0, 300),
            priority: ["high", "medium", "low"].includes(String(w.priority || "").toLowerCase())
              ? String(w.priority).toLowerCase()
              : "",
            walletId: w.walletId ? verifyAiWalletId(String(w.walletId), text, wallets, "source") : "",
            note: String(w.note || "").trim().slice(0, 200),
          }))
          .filter((w) => Boolean(w.wishlistId || w.name));
      }

      if (Array.isArray(parsed.installmentUpdates)) {
        const VALID_INST_OPS = new Set(["pay", "add", "update", "delete"]);
        out.installmentUpdates = (parsed.installmentUpdates as Array<Record<string, unknown>>)
          .filter((it) => it && VALID_INST_OPS.has(String(it.op || "pay").toLowerCase()))
          .map((it) => ({
            op: String(it.op || "pay").toLowerCase() as InstallmentUpdateOp["op"],
            installmentId: String(it.installmentId || "").trim(),
            person: cleanPunctuation(String(it.person || "")),
            label: cleanPunctuation(String(it.label || "")),
            amount: Math.max(0, Math.round(Number(it.amount) || 0)),
            totalAmount: Math.max(0, Math.round(Number(it.totalAmount) || 0)),
            monthlyAmount: Math.max(0, Math.round(Number(it.monthlyAmount) || 0)),
            totalMonths: Math.max(0, Math.round(Number(it.totalMonths) || 0)),
            dueDay: Math.max(0, Math.min(28, Math.round(Number(it.dueDay) || 0))),
            walletId: it.walletId ? verifyAiWalletId(String(it.walletId), text, wallets) : "",
            note: String(it.note || "").trim().slice(0, 200),
          }))
          .filter((it) => Boolean(it.installmentId || it.person || it.label));
      }

      if (Array.isArray(parsed.potUpdates)) {
        out.potUpdates = (parsed.potUpdates as Array<Record<string, unknown>>)
          .filter((p) => p && Math.round(Number(p.amount) || 0) > 0 && Boolean(p.potId || p.potName))
          .map((p) => ({
            op: "add" as const,
            potId: String(p.potId || "").trim(),
            potName: cleanPunctuation(String(p.potName || "")),
            amount: Math.round(Number(p.amount)),
            fromWalletId: p.fromWalletId ? verifyAiWalletId(String(p.fromWalletId), text, wallets, "source") : "",
          }));
      }

      if (Array.isArray(parsed.paydayUpdates)) {
        out.paydayUpdates = (parsed.paydayUpdates as Array<Record<string, unknown>>)
          .filter((p) => p && Boolean(p.stepId || p.stepQuery))
          .map((p) => ({
            op: "done" as const,
            stepId: String(p.stepId || "").trim(),
            stepQuery: cleanPunctuation(String(p.stepQuery || "")),
          }));
      }

      const pu = parsed.profileUpdates && typeof parsed.profileUpdates === "object"
        ? (parsed.profileUpdates as Record<string, unknown>)
        : null;
      const cleanIncome = Math.max(0, Math.round(Number(pu?.monthlyIncome) || 0));
      const cleanPayday = Math.round(Number(pu?.paydayDate) || 0);
      if (cleanIncome > 0 || (cleanPayday >= 1 && cleanPayday <= 28)) {
        out.profileUpdates = {
          ...(cleanIncome > 0 ? { monthlyIncome: cleanIncome } : {}),
          ...(cleanPayday >= 1 && cleanPayday <= 28 ? { paydayDate: cleanPayday } : {}),
        };
      }

      if (out.action === "BILL_PAID" && parsed.billPayment && typeof parsed.billPayment === "object") {
        const bp = parsed.billPayment as Record<string, unknown>;
        out.billPayment = {
          billName: String(bp.billName || "").trim(),
          amount: Math.max(0, Math.round(Number(bp.amount) || 0)),
          walletId: bp.walletId ? verifyAiWalletId(String(bp.walletId), text, wallets, "source") : "",
        };
        out.transactions = [];
      }

      if (parsed.walletQuery && typeof parsed.walletQuery === "object") {
        const wq = parsed.walletQuery as Record<string, unknown>;
        out.walletQuery = {
          walletId: String(wq.walletId || "").trim(),
          wantHistory: Boolean(wq.wantHistory),
        };
      }

      if (Array.isArray(parsed.auditBalances)) {
        const auditMap = new Map<string, number>();
        for (const ab of parsed.auditBalances as Array<Record<string, unknown>>) {
          if (!ab) continue;
          const rawW = String(ab.walletId || ab.name || "").trim();
          const wid = validWalletIds.has(rawW) ? rawW : detectExplicitWalletId(rawW, wallets);
          if (!wid || ab.actualBalance === null || ab.actualBalance === undefined || ab.actualBalance === "") continue;
          const num = Number(ab.actualBalance);
          if (Number.isFinite(num)) auditMap.set(wid, Math.round(num));
        }
        out.auditBalances = Array.from(auditMap.entries()).map(([walletId, actualBalance]) => ({ walletId, actualBalance }));
      }

      if (out.action === "EXECUTE_OPS" && out.auditBalances.length === 0) {
        out.auditBalances = parseLocalAuditBalances(text, wallets);
      }

      if (out.action === ("LOG_TRANSACTIONS" as AnalyzedUserMessage["action"]) && out.transactions.length > 0) {
        out.action = "EXECUTE_OPS";
      }

      const hasAnyOp = Boolean(
        out.transactions.length ||
          out.transfers.length ||
          out.debtUpdates.length ||
          out.txEdits.length ||
          out.wishlistUpdates.length ||
          out.installmentUpdates.length ||
          out.potUpdates.length ||
          out.paydayUpdates.length ||
          out.profileUpdates
      );

      if (out.action === "EXECUTE_OPS" && !hasAnyOp) {
        if (out.auditBalances.length > 0) out.action = "AUDIT_BALANCE";
        else return fallbackAnalyzeMessage(text, profile, recentTxs, referenceDate);
      }

      out.reportPeriod = parsed.reportPeriod === "previous" ? "previous" : "current";
      out.clarifyQuestion = String(parsed.clarifyQuestion || "").trim().slice(0, 280);
      out.assistantNote = String(parsed.assistantNote || "").trim().slice(0, 160);
      return out;
    } catch (err) {
      markModelCooldown(model, err);
    }
  }

  return fallbackAnalyzeMessage(text, profile, recentTxs, referenceDate);
}

const RECEIPT_SYSTEM_PROMPT =
  "Kamu adalah Ciel Finance Receipt Parser. Ekstrak seluruh pengeluaran, pemasukan, atau transfer antar kantong (seperti 'Transfer ke Saku Booster' / 'Tabungmatik') ke JSON. k/rb = ribuan, jt = jutaan. " +
  "Jika transfer internal antar rekening sendiri: type='transfer', walletId='saqu', toWalletId='saqu_booster'. " +
  "Jika pemasukan: type='income', category='Pemasukan', intent='INCOME'. " +
  "Jika pengeluaran: type='expense', intent=NEED/WANT/GIFT/ASSET.";

export type ParsedReceiptItem =
  | ({ type: "transfer"; amount: number; item: string; fromWalletId: string; toWalletId: string; createdAt: string; timeKnown: boolean })
  | ParsedFinanceTx;

export async function parseReceiptImage(
  base64Data: string,
  mimeType = "image/jpeg",
  caption = "",
  wallets: DiabloWallet[] = []
): Promise<ParsedReceiptItem[]> {
  const ai = getGeminiClient();
  const { date: targetDate, timeKnown } = parseNaturalDate(caption || "");
  const isGift = hasGiftContext(caption || "");
  const explicitWallet = detectExplicitWalletId(caption || "", wallets);

  if (!ai) {
    if (caption) return fallbackExpenseParser(caption, new Date(), wallets);
    throw new Error("GEMINI_API_KEY wajib diisi untuk membaca foto struk/QRIS.");
  }

  const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, "");
  const safeMimeType = normalizeImageMimeType(mimeType);
  for (const model of getSmartModels()) {
    if (isModelCoolingDown(model)) continue;
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: [
            { inlineData: { data: cleanBase64, mimeType: safeMimeType } },
            {
              text:
                `${buildSkillsPrompt(caption || "")}\nBaca gambar struk/bukti QRIS/mutasi bank ini. ${caption ? `Catatan user: "${caption}".` : ""} ` +
                `Ekstrak item transaksi ke array JSON. PENTING: jika ada mutasi 'Transfer ke Saku Booster' atau 'Tabungmatik' di Bank Saqu, set type='transfer', walletId='saqu', toWalletId='saqu_booster' agar tidak salah dihitung sebagai pengeluaran!`,
            },
          ],
          config: {
            systemInstruction: RECEIPT_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            responseSchema: EXPENSE_SCHEMA,
            maxOutputTokens: 1500,
            temperature: 0.1,
          },
        }),
        12000
      );

      const parsed = JSON.parse((response.text || "[]").trim());
      const items = (Array.isArray(parsed) ? parsed : [parsed]) as Array<Record<string, unknown>>;
      return items.map((it) => {
        const rawType = String(it.type || "expense").toLowerCase();
        const item = cleanItemName(String(it.item || "")) || (rawType === "income" ? "Pemasukan" : "Pengeluaran");
        const isBoosterTransfer =
          rawType === "transfer" ||
          /\b(?:saku\s*booster|saqu\s*booster|tabungmatik)\b/i.test(`${String(it.item || "")} ${String(it.notes || "")}`);

        if (isBoosterTransfer) {
          return {
            type: "transfer" as const,
            amount: Math.round(Number(it.amount) || 0),
            item,
            fromWalletId: String(it.walletId || explicitWallet || "saqu"),
            toWalletId: String(it.toWalletId || "saqu_booster"),
            createdAt: targetDate.toISOString(),
            timeKnown,
          };
        }

        const txType: "expense" | "income" = rawType === "income" ? "income" : "expense";
        const known = classifyExpense(item, { isGift });
        const giftFallback = !known.matched && isGift && it.intent === "WANT";
        const walletObj = wallets.find((w) => w.id === explicitWallet);
        return {
          type: txType,
          amount: Math.round(Number(it.amount) || 0),
          item,
          category: txType === "income" ? "Pemasukan" : known.matched ? known.category : giftFallback ? "Belanja & Barang" : String(it.category || "Lainnya"),
          intent: txType === "income" ? "INCOME" : known.matched ? known.intent : giftFallback ? "GIFT" : ((String(it.intent || "WANT") as TxIntent)),
          walletId: explicitWallet,
          walletName: walletObj?.name || "",
          paymentMethod: walletObj?.name || String(it.paymentMethod || "QRIS"),
          createdAt: targetDate.toISOString(),
          timeKnown,
          notes: String(it.notes || ""),
        };
      });
    } catch (err) {
      markModelCooldown(model, err);
    }
  }

  if (caption) return fallbackExpenseParser(caption, new Date(), wallets);
  throw new Error("Gagal membaca struk saat ini, silakan ketik manual nominalnya.");
}

export async function askFinancialAdvisor(
  question: string,
  ov: FinanceOverview,
  recentChat: Array<{ role: string; text: string }> = []
): Promise<{ verdict: string; itemPrice: number; impactOnDailySpend: number; reply: string }> {
  const ai = getGeminiClient();
  const isPurchaseQuestion =
    /\b(?:beli|harga|aman\s+ga|boleh\s+beli|oke\s+ga|worth|mending|cukup\s+ga|checkout|wishlist|wise)\b/i.test(question);
  let extractedPrice = isPurchaseQuestion ? parseAmount(question) : 0;

  const openWishlists = (ov.wishlists || []).filter((w) => w.status !== "bought");
  if (extractedPrice < 1000 && openWishlists.length > 0) {
    const qLow = String(question || "").toLowerCase();
    const matchedWish = openWishlists.find((w) => {
      const wLow = String(w.name || "").toLowerCase();
      if (wLow && qLow.includes(wLow)) return true;
      const words = wLow.split(/\s+/).filter((x) => x.length >= 3);
      return words.some((wd) => qLow.includes(wd));
    });
    if (matchedWish && Number(matchedWish.price) >= 1000) extractedPrice = Number(matchedWish.price);
  }

  const remaining = ov.budget.remainingBudget;
  const days = Math.max(1, ov.cycle.daysRemaining);
  const currentDaily = ov.budget.safeDailySpend;
  const newDaily = Math.max(0, Math.round((remaining - extractedPrice) / days));
  const agent = normalizeAgent(ov.agent);
  const call = resolveUserCall(agent, ov.ownerName);

  const buildFallback = () => {
    if (extractedPrice >= 1000) {
      if (extractedPrice > remaining) {
        return {
          verdict: "BAHAYA",
          itemPrice: extractedPrice,
          impactOnDailySpend: newDaily,
          reply: `Tidak aman dari dana harian ${call}. Harga Rp ${extractedPrice.toLocaleString("id-ID")} melebihi sisa dana harian Rp ${remaining.toLocaleString("id-ID")}.`,
        };
      }
      return {
        verdict: extractedPrice > remaining * 0.35 || newDaily < 35000 ? "WASPADA" : "AMAN",
        itemPrice: extractedPrice,
        impactOnDailySpend: newDaily,
        reply: `Aman ${call}. Setelah Rp ${extractedPrice.toLocaleString("id-ID")}, jatah harian ${call} tersisa Rp ${newDaily.toLocaleString("id-ID")}/hari (${days} hari ke gajian).`,
      };
    }
    return {
      verdict: ov.status === "BAHAYA" ? "BAHAYA" : ov.status === "HATI_HATI" ? "WASPADA" : "AMAN",
      itemPrice: 0,
      impactOnDailySpend: currentDaily,
      reply: `Siap ${call}. Sisa dana harian bersih Rp ${remaining.toLocaleString("id-ID")} (jatah Rp ${currentDaily.toLocaleString("id-ID")}/hari, ${days} hari ke gajian).`,
    };
  };

  if (!ai) return buildFallback();

  const { systemInstruction, personaRules } = buildAdvisorPersonaInstruction(agent, ov.ownerName);
  const contextData = {
    dompetDanSaldo: ov.wallets.map(
      (w) => `${w.name}: Rp ${w.balance.toLocaleString("id-ID")} (${w.locked ? "Dana Darurat/Terkunci" : w.role})`
    ),
    sisaDanaHarianBersih: `Rp ${remaining.toLocaleString("id-ID")}`,
    tanggalGajian: ov.paydayDate,
    sisaHariKeGajian: days,
    jatahHarianSaatIni: `Rp ${currentDaily.toLocaleString("id-ID")}/hari`,
    pengeluaranHariIni: `Rp ${ov.budget.todaySpent.toLocaleString("id-ID")}`,
    pemasukanSiklusIni: `Rp ${ov.budget.totalIncomeCycle.toLocaleString("id-ID")}`,
    sisaJatahHariIni: `Rp ${ov.budget.todayRemaining.toLocaleString("id-ID")}`,
    tagihanTetapBulanan: `Rp ${ov.reminders.monthlyFixedNeeded.toLocaleString("id-ID")}`,
    estimasiHargaBarangDitanyakan: extractedPrice >= 1000 ? `Rp ${extractedPrice.toLocaleString("id-ID")}` : "Tidak ada",
    jatahHarianJikaJadiBeli: extractedPrice >= 1000 ? `Rp ${newDaily.toLocaleString("id-ID")}/hari` : "-",
    rasioNeedsVsWants: `${ov.leakDetector.needsPercent}% Needs vs ${ov.leakDetector.wantsPercent}% Wants`,
    topKategoriPengeluaran: ov.categories.slice(0, 3).map((c) => `${c.category}: Rp ${c.spent.toLocaleString("id-ID")} (${c.percent}%)`),
    utangDanPiutangTerbuka: ov.debts
      .filter((d) => d.status !== "paid")
      .map((d) => `${d.type.toUpperCase()} ${d.person}: ${d.amount === null ? "?" : `Rp ${d.amount.toLocaleString("id-ID")}`}`),
    daftarWishlist: openWishlists.map((w) => `${w.name}: Rp ${w.price.toLocaleString("id-ID")}`),
  };

  const prompt = `Pertanyaan ${call}: "${question}"
Data Keuangan ${call}: ${JSON.stringify(contextData)}
10 Transaksi Terakhir: ${JSON.stringify(ov.transactions.slice(0, 10).map((t) => `${t.type === "income" ? "[MASUK]" : "[KELUAR]"} ${t.item} Rp${t.amount} (${t.walletName || t.walletId || "-"})`))}
Riwayat Chat Terakhir: ${JSON.stringify(recentChat.slice(-6).map((m) => `${m.role === "assistant" ? agent.name : call}: ${m.text}`))}

ATURAN WAJIB:
${personaRules}
Balas JSON: {"verdict":"AMAN"|"WASPADA"|"BAHAYA","reply":"..."}`;

  for (const model of getSmartModels()) {
    if (isModelCoolingDown(model)) continue;
    try {
      const cfg: Record<string, unknown> = {
        systemInstruction,
        responseMimeType: "application/json",
        maxOutputTokens: 800,
        temperature: 0.25,
      };
      if (/^gemini-3/i.test(model) && !/lite/i.test(model)) {
        cfg.thinkingConfig = { thinkingBudget: 0 };
      }
      const response = await withTimeout(
        ai.models.generateContent({ model, contents: prompt, config: cfg }),
        9500
      );
      const resObj = extractJsonObject(response.text);
      if (resObj && typeof resObj.reply === "string" && resObj.reply.trim()) {
        return {
          verdict: String(resObj.verdict || "AMAN"),
          itemPrice: extractedPrice,
          impactOnDailySpend: newDaily,
          reply: resObj.reply.trim(),
        };
      }
    } catch (err) {
      markModelCooldown(model, err);
    }
  }

  return buildFallback();
}
