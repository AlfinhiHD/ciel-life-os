import type { DashboardSnapshot } from "./types.ts";
import { getWibParts } from "./time-theme.ts";

export interface DiabloWallet {
  id: string;
  name: string;
  balance: number;
  role: "daily" | "saving" | "credit" | "emergency";
  locked?: boolean;
}

export interface DiabloFixedCost {
  id: string;
  name: string;
  amount: number;
  dueDay: number | null;
  cycleMonths: number;
  isSinkingFund?: boolean;
  nextDueDate?: string;
  activeFrom?: string;
  lastPaidAt?: string | null;
}

export interface DiabloDebt {
  id: string;
  type: "utang" | "piutang";
  person: string;
  amount: number | null;
  note: string;
  status: "open" | "paid";
  targetWalletId?: string;
  lastRemindedAt?: string | null;
  createdAt?: string;
  paidAt?: string | null;
}

export interface DiabloSavingsPot {
  id: string;
  name: string;
  monthly: number;
  target: number;
  saved: number;
  deadline?: string;
  walletId?: string;
  fixedCostId?: string;
}

export interface DiabloInstallmentHistoryItem {
  paidAt: string;
  amount: number;
  walletId?: string;
  note?: string;
}

export interface DiabloInstallment {
  id: string;
  person: string;
  label: string;
  totalAmount: number;
  monthlyAmount: number;
  paidAmount: number;
  paidCount: number;
  totalMonths: number;
  dueDay: number;
  nextDueDate?: string;
  targetWalletId?: string;
  note?: string;
  status: string;
  createdAt?: string;
  paidAt?: string | null;
  history?: DiabloInstallmentHistoryItem[];
}

export interface DiabloWishlist {
  id: string;
  name: string;
  price: number;
  saved: number;
  url?: string;
  priority: "high" | "medium" | "low" | string;
  status: "planned" | "bought" | string;
  note?: string;
  createdAt?: string;
  boughtAt?: string | null;
}

export interface DiabloPaydayPlanItem {
  id: string;
  label: string;
  type: "transfer" | "bill" | "note";
  amount: number;
  fromWalletId?: string;
  toWalletId?: string;
  billId?: string;
  note?: string;
}

export interface DiabloPaydayChecklist {
  periodKey: string;
  doneIds: string[];
}

export type DiabloAgentStyle = "butler" | "santai" | "tegas" | "genz" | "custom";

export interface DiabloAgentConfig {
  name: string;
  userCall?: string;
  style?: DiabloAgentStyle;
  customPrompt?: string;
  /** Legacy Ciel UI field preserved for backward compatibility */
  tone?: string;
}

export interface DiabloTransaction {
  id: string;
  type: "expense" | "income";
  amount: number;
  item: string;
  category: string;
  intent: "NEED" | "WANT" | "GIFT" | "ASSET" | "INCOME";
  walletId: string;
  walletName: string;
  paymentMethod: string;
  notes: string;
  source: string;
  timeKnown?: boolean;
  createdAt: string;
}

export interface AdvisorHistoryItem {
  id: string;
  question: string;
  reply: string;
  verdict: string;
  createdAt: string;
}

export interface ShoppingSlot {
  key: "diniHari" | "pagi" | "siang" | "sore" | "malam";
  label: string;
  hours: string;
  spent: number;
  count: number;
  percent: number;
}

export interface CyclePeriodSummary {
  key: string;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  startIso: string;
  endIso: string;
  isCurrent: boolean;
  txCount: number;
  expenseCount: number;
  totalExpense: number;
  totalIncome: number;
}

export interface CyclePeriodReport {
  period: {
    key: string;
    label: string;
    shortLabel: string;
    rangeLabel: string;
    startIso: string;
    endIso: string;
    isCurrent: boolean;
    totalDays: number;
    daysElapsed: number;
    daysRemaining: number;
  };
  summary: {
    totalIncome: number;
    totalExpense: number;
    dailyExpense: number;
    netCashflow: number;
    txCount: number;
    expenseCount: number;
    incomeCount: number;
    avgDailyExpense: number;
    expectedIncome: number;
    fixedTotal: number;
  };
  intents: {
    needsTotal: number;
    wantsTotal: number;
    giftsTotal: number;
    assetsTotal: number;
    needsPercent: number;
    wantsPercent: number;
    giftsPercent: number;
    assetsPercent: number;
  };
  categories: Array<{ category: string; spent: number; count: number; percent: number }>;
  hourlyStats: {
    slots: ShoppingSlot[];
    peakSlot: ShoppingSlot;
    untimedSpent: number;
    untimedCount: number;
  };
  byWallet: Array<{
    id: string;
    name: string;
    role: string;
    currentBalance: number;
    expenseTotal: number;
    incomeTotal: number;
    txCount: number;
  }>;
  topExpenses: DiabloTransaction[];
  dailyTrend: Array<{
    dateKey: string;
    label: string;
    expense: number;
    income: number;
    count: number;
  }>;
  peakDay: {
    dateKey: string;
    label: string;
    expense: number;
    income: number;
    count: number;
  } | null;
  variableBreakdown: Array<{ key: string; label: string; total: number; count: number }>;
  comparison: {
    prevKey: string;
    prevLabel: string;
    prevExpense: number;
    diff: number;
    diffPercent: number;
  } | null;
  insights: string[];
  transactions: DiabloTransaction[];
}

export interface UpcomingBillItem extends DiabloFixedCost {
  daysUntil: number | null;
  dueAmount: number;
  urgency: "INACTIVE" | "OVERDUE" | "TODAY" | "SOON" | "UPCOMING";
  dueLabel: string;
  paidInCurrentCycle: boolean;
  lastPaidLabel: string;
}

export interface OpenDebtItem extends DiabloDebt {
  ageDays: number;
  needsNag: boolean;
}

export interface UpcomingInstallmentItem extends DiabloInstallment {
  remaining: number;
  daysUntil: number | null;
  urgency: "OVERDUE" | "TODAY" | "SOON" | "UPCOMING";
  targetWalletName: string;
  dueLabel: string;
}

export interface VariableAverageItem {
  key: string;
  label: string;
  total: number;
  count: number;
  avgPerTx: number;
  avgMonthly: number;
  monthsObserved: number;
  byPeriod: Array<{ key: string; shortLabel: string; total: number; count: number }>;
}

export interface WalletSummaryItem extends DiabloWallet {
  expenseTotal: number;
  incomeTotal: number;
  txCount: number;
}

export interface WalletSummary {
  hasWallets: boolean;
  dailyGross: number;
  dailyTotal: number;
  savingTotal: number;
  creditDebtTotal: number;
  liquidGross: number;
  liquidTotal: number;
  emergencyTotal: number;
  netWorthTotal: number;
  wallets: WalletSummaryItem[];
}

export interface SurplusSummary {
  dailyNetNow: number;
  dailyNetAfterDebts: number;
  projectedEndCycleSurplus: number;
  liquidNetAfterDebts: number;
  creditDebtTotal: number;
}

export interface DebtsSummary {
  openUtangCount: number;
  openUtangTotal: number;
  openUtangUnknownCount: number;
  openPiutangCount: number;
  openPiutangTotal: number;
  openPiutangUnknownCount: number;
  netDebtPosition: number;
  items: DiabloDebt[];
}

export interface InstallmentsSummary {
  activeCount: number;
  totalRemaining: number;
  totalPaid: number;
  monthlyExpected: number;
  items: DiabloInstallment[];
}

export interface PaydayChecklistItemComputed {
  id: string;
  label: string;
  type: "transfer" | "bill" | "note";
  amount: number;
  fromWalletId?: string;
  toWalletId?: string;
  fromWalletName: string;
  toWalletName: string;
  billId?: string;
  note?: string;
  auto: boolean;
  done: boolean;
}

export interface PaydayChecklistComputed {
  periodKey: string;
  periodShort: string;
  periodRange: string;
  items: PaydayChecklistItemComputed[];
  totalPlanned: number;
  totalAutoCredit: number;
  monthlyIncome: number;
  remainingForDaily: number;
  dailyEstimate: number;
  doneCount: number;
  totalCount: number;
  allDone: boolean;
  nearestWishlist: DiabloWishlist | null;
}

export interface RemindersSummary {
  todayKey: string;
  isPayday: boolean;
  isPrePaydaySurplusCheck: boolean;
  monthlyFixedNeeded: number;
  upcomingBills: UpcomingBillItem[];
  urgentBills: UpcomingBillItem[];
  spayReminders: Array<{ walletId: string; name: string; unpaid: number }>;
  openDebts: OpenDebtItem[];
  overdueDebts: OpenDebtItem[];
  upcomingInstallments: UpcomingInstallmentItem[];
  urgentInstallments: UpcomingInstallmentItem[];
  surplusDailyNow: number;
  hasUrgentCronAction: boolean;
}

export interface FinanceBudgetMetrics {
  income: number;
  fixedTotal: number;
  savingsMonthly: number;
  disposable: number;
  spent: number;
  routineSpent?: number;
  totalAllExpenses: number;
  totalIncomeCycle: number;
  todayIncome: number;
  remaining: number;
  remainingBudget: number;
  dailyGross: number;
  creditDebtTotal: number;
  dailyBudget: number;
  safeDailySpend: number;
  todaySpent: number;
  todayAllSpent?: number;
  todayNonDailySpent?: number;
  todayLeft: number;
  todayRemaining: number;
  avgDaily: number;
  cycleBudget: number;
  cycleSpent: number;
}

export interface FinanceOverview {
  isDemo: boolean;
  referenceIso: string;
  paydayDate: number;
  cycleLabel: string;
  monthlyIncome: number;
  dailyQuota: number;
  spentToday: number;
  safeToSpendDaily: number;
  usedPct: number;
  remainingCycle: number;
  liquidNet: number;
  netAssets: number;
  wallets: DiabloWallet[];
  fixedCosts: DiabloFixedCost[];
  debts: DiabloDebt[];
  savingsPots: DiabloSavingsPot[];
  installments: DiabloInstallment[];
  wishlists: DiabloWishlist[];
  transactions: DiabloTransaction[];
  advisorHistory?: AdvisorHistoryItem[];
  intents: {
    need: number;
    want: number;
    gift: number;
    asset: number;
    totalExpense: number;
    totalIncome: number;
  };
  shoppingSlots: ShoppingSlot[];
  variableRoutines: Array<{ key: string; label: string; spent: number; count: number }>;
  agentReply: string;
  ownerName: string;
  telegramUsername?: string;
  agent: DiabloAgentConfig;
  paydayPlan: DiabloPaydayPlanItem[];
  paydayChecklist: DiabloPaydayChecklist;
  lastAuditAt?: string;
  auditSnapshots?: Array<{
    id: string;
    dateKey: string;
    periodKey: string;
    totalDiff: number;
    rokokTotal?: number;
    wantsTotal?: number;
    liquidTotal?: number;
    netWorthTotal?: number;
    netDebtPosition?: number;
    createdAt: string;
  }>;
  // Full Diablo analytics parity fields
  status: "AMAN" | "HATI_HATI" | "BAHAYA";
  cycle: {
    key: string;
    label: string;
    shortLabel: string;
    rangeLabel: string;
    start: string;
    end: string;
    totalDays: number;
    daysElapsed: number;
    daysRemaining: number;
    isEarlyPayday?: boolean;
    earlyPaydayDay?: number;
  };
  periods: CyclePeriodSummary[];
  budget: FinanceBudgetMetrics;
  walletSummary: WalletSummary;
  surplusSummary: SurplusSummary;
  debtsSummary: DebtsSummary;
  installmentsSummary: InstallmentsSummary;
  variableAverages: VariableAverageItem[];
  reminders: RemindersSummary;
  paydayChecklistComputed: PaydayChecklistComputed;
  categories: Array<{ category: string; spent: number; percent: number }>;
  leakDetector: {
    needsPercent: number;
    wantsPercent: number;
    giftsPercent: number;
    assetsPercent: number;
    wantsTotal: number;
    giftsTotal: number;
    assetsTotal: number;
    needsTotal: number;
  };
}

// ============================================================================
// Constants & Formatting Utilities (matching diablo/lib/format.js + period-report.js)
// ============================================================================

const FULL_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAY_MS = 86_400_000;
const WIB_OFFSET = 7 * 3600_000;

const COFFEE_DRINK_RE = /\b(?:kopi|coffee|latte|americano|matcha|es\s*teh|teh|boba|jus|mixue|starbucks|fore|tomoro|kenangan|janji\s*jiwa|tuku|chatime|haus)\b/i;
const COFFEE_ONLY_RE = /\b(?:kopi|coffee|latte|americano|starbucks|fore|tomoro|kenangan|janji\s*jiwa|tuku|point\s*coffee)\b/i;

export const VARIABLE_BUCKETS: Array<{ key: string; label: string; re: RegExp }> = [
  { key: "kuota", label: "Kuota & Pulsa", re: /\b(?:kuota|pulsa|paket\s*data|happy\s*\d+gb)\b/i },
  { key: "listrik", label: "Listrik / PLN", re: /\b(?:listrik|token|pln)\b/i },
  { key: "bensin", label: "Bensin", re: /\b(?:bensin|pertamax|pertalite|shell|pertamina)\b/i },
  { key: "laundry", label: "Laundry", re: /\b(?:laundry|londri)\b/i },
  {
    key: "rokok",
    label: "Rokok",
    re: /\b(?:rokok|roko|udud|udut|sebat|vape|liquid|pods?|cartridge|sampoerna|marlboro|marlong|marlboro\s*long|malboro|gudang\s*garam|surya|esse|camel|dunhill|djarum|la\s*(?:bold|ice|lights?)|magnum\s*(?:mild|filter|blue)|a\s*mild|class\s*mild|avolution|kretek|djisamsoe|samsu|gg\s*(?:mild|surya|signature|move)|garfit|garpit)\b/i,
  },
];

export function toWibParts(date: Date | string | number = new Date()) {
  const raw = new Date(date);
  const safe = Number.isNaN(raw.getTime()) ? new Date() : raw;
  const d = new Date(safe.getTime() + WIB_OFFSET);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    date: d.getUTCDate(),
    day: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

export function fromWib(year: number, month: number, date: number, hour = 0, minute = 0): Date {
  return new Date(Date.UTC(year, month, date, hour, minute) - WIB_OFFSET);
}

export function startOfWibDay(date: Date | string | number = new Date()): Date {
  const { year, month, date: day } = toWibParts(date);
  return fromWib(year, month, day, 0, 0);
}

export function formatRupiah(value: unknown): string {
  const n = Math.round(Number(value) || 0);
  return `${n < 0 ? "-" : ""}Rp ${Math.abs(n).toLocaleString("id-ID")}`;
}

const SLANG_AMOUNTS: Array<[RegExp, number]> = [
  [/\b(?:setengah\s+juta|stengah\s+juta|stgh\s+jt|stgh\s+juta)\b/, 500_000],
  [/\b(?:sejuta|satu\s+juta)\b/, 1_000_000],
  [/\b(?:gocap)\b/, 50_000],
  [/\b(?:noban)\b/, 20_000],
  [/\b(?:ceban)\b/, 10_000],
  [/\b(?:goceng)\b/, 5_000],
  [/\b(?:seceng|seribu)\b/, 1_000],
  [/\b(?:gopek)\b/, 500],
];

/** Parse nominal bebas: "25rb", "1,5jt", "Rp 1.500.000", "2jt", "gocap", "ceban" -> integer Rupiah */
export function parseAmount(input: unknown): number {
  const cleaned = String(input || "")
    .toLowerCase()
    .replace(/(?:^|\n)\s*\d{1,2}[.)]\s+/g, " ")
    .replace(/(?:tanggal|tgl)\s*\d{1,2}/g, " ")
    .replace(/(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?/g, " ")
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, " ");

  const match =
    cleaned.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)\b/) ||
    cleaned.match(/rp\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d{3,})/) ||
    cleaned.match(/\b(\d{1,3}(?:\.\d{3})+)\b/) ||
    cleaned.match(/\b(\d{4,12})\b/);

  if (match) {
    const raw = match[1];
    const unit = match[2] || "";
    let num = unit ? parseFloat(raw.replace(",", ".")) : Number(raw.replace(/[.,]/g, ""));
    if (unit === "jt" || unit === "juta") num *= 1_000_000;
    else if (unit) num *= 1_000;
    return Math.round(num) || 0;
  }

  for (const [re, val] of SLANG_AMOUNTS) {
    if (re.test(cleaned)) return val;
  }
  return 0;
}

const NON_DAILY_SOURCES = new Set([
  "audit-settle",
  "debt-settle",
  "debt-partial",
  "web-debt",
  "bill-pay",
  "wishlist-buy",
  "bank-saqu",
]);

const NON_DAILY_CATEGORIES = new Set([
  "Belanja & Barang",
  "Hiburan & Game",
  "Investasi",
]);

const NON_DAILY_LARGE_THRESHOLD = 100_000;

export function isNonDailyQuotaExcluded(tx: Partial<DiabloTransaction> | null | undefined): boolean {
  if (!tx || (tx.type || "expense") === "income") return false;
  const notes = String(tx.notes || "");
  if (/\[HARIAN\]/i.test(notes)) return false;
  if (/\[(?:NON_HARIAN|BESAR|OFF_QUOTA)\]/i.test(notes)) return true;

  const src = String(tx.source || "").toLowerCase();
  if (NON_DAILY_SOURCES.has(src)) return true;

  const intent = String(tx.intent || "").toUpperCase();
  if (intent === "ASSET") return true;

  const cat = String(tx.category || "");
  if (NON_DAILY_CATEGORIES.has(cat)) return true;

  const amt = Number(tx.amount) || 0;
  if (amt >= NON_DAILY_LARGE_THRESHOLD) return true;

  const item = String(tx.item || "");
  if (
    cat === "Tagihan" &&
    /\b(?:utang|hutang|piutang|pelunasan|cicilan|kos|wifi|internet)\b/i.test(`${item} ${notes}`)
  ) {
    return true;
  }
  return false;
}

export function formatShortDate(
  isoString: string | undefined,
  timeKnown = true,
  refNow: Date | string = new Date()
): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";

  const p = toWibParts(d);
  const timeStr = `${String(p.hour).padStart(2, "0")}.${String(p.minute).padStart(2, "0")}`;

  const refDate = new Date(refNow);
  const safeRef = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const nowP = toWibParts(safeRef);
  const yestP = toWibParts(new Date(safeRef.getTime() - DAY_MS));

  const ds = `${p.year}-${p.month}-${p.date}`;
  const dayLabel =
    ds === `${nowP.year}-${nowP.month}-${nowP.date}`
      ? "Hari ini"
      : ds === `${yestP.year}-${yestP.month}-${yestP.date}`
        ? "Kemarin"
        : `${p.date} ${SHORT_MONTHS[p.month]}`;

  return timeKnown === false ? dayLabel : `${dayLabel}, ${timeStr}`;
}

export function groupTransactionsByDate(
  transactions: DiabloTransaction[] = [],
  refNow: Date | string = new Date()
): Array<[string, DiabloTransaction[]]> {
  const groups: Record<string, DiabloTransaction[]> = {};
  const refDate = new Date(refNow);
  const safeRef = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const nowP = toWibParts(safeRef);
  const yestP = toWibParts(new Date(safeRef.getTime() - DAY_MS));
  const todayStr = `${nowP.year}-${nowP.month}-${nowP.date}`;
  const yestStr = `${yestP.year}-${yestP.month}-${yestP.date}`;

  for (const tx of transactions) {
    const p = toWibParts(tx.createdAt || safeRef);
    const ds = `${p.year}-${p.month}-${p.date}`;
    let label = `${p.date} ${SHORT_MONTHS[p.month]} ${p.year}`;
    if (ds === todayStr) label = "Hari Ini";
    else if (ds === yestStr) label = "Kemarin";

    if (!groups[label]) groups[label] = [];
    groups[label].push(tx);
  }

  return Object.entries(groups);
}

// ============================================================================
// Agent Persona Engine (matching diablo/lib/agent-persona.js)
// ============================================================================

export const DEFAULT_AGENT: Required<Pick<DiabloAgentConfig, "name" | "userCall" | "style" | "customPrompt">> = {
  name: "Diablo",
  userCall: "Tuan",
  style: "butler",
  customPrompt: "",
};

export const AGENT_STYLE_OPTIONS: Array<{
  id: DiabloAgentStyle;
  label: string;
  desc: string;
  selfRef: string;
  promptRule: string;
}> = [
  {
    id: "butler",
    label: "Butler Elegan",
    desc: "Sopan, setia, tertata rapi, dan penuh hormat.",
    selfRef: "hamba",
    promptRule:
      "Gunakan gaya pelayan pribadi (butler) yang sopan, berwibawa, loyal, tenang, dan tertata. Sebut dirimu 'hamba'.",
  },
  {
    id: "santai",
    label: "Teman Santai",
    desc: "Akrab, kasual, enak diajak ngobrol harian.",
    selfRef: "aku",
    promptRule:
      "Gunakan gaya teman dekat yang akrab, santai, hangat, dan suportif dengan bahasa Indonesia kasual. Sebut dirimu 'aku'.",
  },
  {
    id: "tegas",
    label: "Coach Tegas",
    desc: "Blak-blakan, fokus angka, langsung tegur kalau boros.",
    selfRef: "saya",
    promptRule:
      "Gunakan gaya penasihat keuangan yang tegas, objektif, blak-blakan, dan langsung mengingatkan saat pengeluaran mulai bocor. Sebut dirimu 'saya'.",
  },
  {
    id: "genz",
    label: "Bestie Santuy",
    desc: "Ringan, ekspresif, pakai gaya bahasa anak muda.",
    selfRef: "gue",
    promptRule:
      "Gunakan gaya bahasa santuy ala anak muda Jakarta yang relevan, ringan, jujur, dan tetap cerdas soal duit. Sebut dirimu 'gue'.",
  },
  {
    id: "custom",
    label: "Gaya Sendiri",
    desc: "Atur karakter dan cara ngomong sesuai instruksi kamu.",
    selfRef: "aku",
    promptRule:
      "Ikuti instruksi kepribadian khusus dari pengguna secara konsisten sambil tetap menjaga akurasi angka.",
  },
];

const VALID_STYLES = new Set<string>(AGENT_STYLE_OPTIONS.map((s) => s.id));

function mapLegacyToneToStyle(tone?: string): DiabloAgentStyle {
  const low = String(tone || "").toLowerCase();
  if (low.includes("tegas")) return "tegas";
  if (low.includes("santai") || low.includes("ramah")) return "santai";
  return "butler";
}

export function normalizeAgent(raw: unknown): DiabloAgentConfig & {
  name: string;
  userCall: string;
  style: DiabloAgentStyle;
  customPrompt: string;
} {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const name = String(src.name || "").trim().slice(0, 32) || DEFAULT_AGENT.name;
  const userCallRaw = String(src.userCall || "").trim().slice(0, 24);
  const userCall = userCallRaw || DEFAULT_AGENT.userCall;
  const styleRaw = String(src.style || "").trim().toLowerCase();
  const style: DiabloAgentStyle = VALID_STYLES.has(styleRaw)
    ? (styleRaw as DiabloAgentStyle)
    : src.tone
      ? mapLegacyToneToStyle(String(src.tone))
      : DEFAULT_AGENT.style;
  const customPrompt = String(src.customPrompt || "").trim().slice(0, 260);
  const opt = AGENT_STYLE_OPTIONS.find((s) => s.id === style) || AGENT_STYLE_OPTIONS[0];
  return {
    name,
    userCall,
    style,
    customPrompt,
    tone: String(src.tone || opt.label),
  };
}

export function resolveUserCall(agent: unknown, ownerName = ""): string {
  const norm = normalizeAgent(agent);
  const cleanOwner = String(ownerName || "").trim();
  if (norm.userCall === "{nama}" || !norm.userCall) {
    return cleanOwner || "Tuan";
  }
  return norm.userCall;
}

export function buildStatusMessage(
  agent: unknown,
  ownerName: string,
  params: {
    status: "AMAN" | "HATI_HATI" | "BAHAYA";
    remaining: number;
    todayLeft: number;
    avgDaily: number;
  }
): string {
  const norm = normalizeAgent(agent);
  const call = resolveUserCall(norm, ownerName);
  const { status, remaining, todayLeft, avgDaily } = params;

  if (status === "BAHAYA") {
    const minusStr = formatRupiah(-remaining);
    if (norm.style === "santai") return `Waduh ${call}, dana harian bersih lagi minus ${minusStr}. Cek tagihan PayLater atau rem jajan dulu ya.`;
    if (norm.style === "tegas") return `Perhatian ${call}: dana harian bersih minus ${minusStr}. Stop pengeluaran konsumtif dan cek tagihan PayLater.`;
    if (norm.style === "genz") return `Waduh ${call}, saldo harian lagi minus ${minusStr} nih. Rem dulu check-out sama cek tagihan PayLater ya.`;
    if (norm.style === "custom") return `${call}, dana harian bersih saat ini minus ${minusStr}. Mohon tinjau tagihan PayLater dan belanja.`;
    return `Maaf ${call}, dana harian bersih minus ${minusStr} (cek tagihan PayLater/belanja).`;
  }

  if (todayLeft < 0) {
    const overStr = formatRupiah(-todayLeft);
    if (norm.style === "santai") return `Pelan-pelan ${call}, jatah hari ini sudah lewat ${overStr}. Istirahat belanja dulu sampai besok ya.`;
    if (norm.style === "tegas") return `Jatah hari ini lewat ${overStr}, ${call}. Tahan semua transaksi tambahan sampai besok.`;
    if (norm.style === "genz") return `Jatah hari ini udah kebablasan ${overStr} nih ${call}. Puasa jajan dulu sampai besok ya.`;
    if (norm.style === "custom") return `${call}, jatah hari ini sudah terlewati ${overStr}. Sebaiknya tunda belanja sampai besok.`;
    return `Maaf ${call}, jatah hari ini sudah lewat ${overStr}. Mohon tahan dulu belanjanya.`;
  }

  if (status === "HATI_HATI") {
    const avgStr = formatRupiah(avgDaily);
    if (norm.style === "santai") return `${call}, rata-rata keluar ${avgStr}/hari lumayan kencang nih dibanding sisa dana harian.`;
    if (norm.style === "tegas") return `${call}, laju belanja ${avgStr}/hari terlalu cepat untuk sisa siklus ini. Kurangi porsi WANT.`;
    if (norm.style === "genz") return `${call}, rate jajan ${avgStr}/hari agak ngegas nih buat sisa dana bulan ini.`;
    if (norm.style === "custom") return `${call}, rata-rata belanja ${avgStr}/hari cukup cepat dibanding sisa dana harian.`;
    return `Siap ${call}, rata-rata belanja ${avgStr}/hari agak kencang dibanding sisa dana harian.`;
  }

  if (norm.style === "santai") return `Aman ${call}, cashflow harian masih terkendali. Pertahankan ritmenya.`;
  if (norm.style === "tegas") return `Kondisi aman, ${call}. Jaga disiplin jatah harian agar target tetap tercapai.`;
  if (norm.style === "genz") return `Aman terkendali ${call}, dompet masih napas lega. Gas pertahanin.`;
  if (norm.style === "custom") return `${call}, kondisi keuangan harian masih aman. Pertahankan.`;
  return `Siap ${call}, keuangan masih aman. Pertahankan.`;
}

export function buildAgentPreview(agent: unknown, ownerName = ""): string {
  const norm = normalizeAgent(agent);
  const call = resolveUserCall(norm, ownerName);
  const baseQuote = buildStatusMessage(norm, ownerName, {
    status: "AMAN",
    remaining: 950000,
    todayLeft: 65000,
    avgDaily: 52000,
  });
  if (norm.style === "custom" && norm.customPrompt) {
    return `${baseQuote} (Karakter aktif: ${norm.name} menyapa ${call})`;
  }
  return baseQuote;
}

export function getAgentMeta(profile: { agent?: unknown; ownerName?: string } = {}) {
  const norm = normalizeAgent(profile?.agent);
  const call = resolveUserCall(norm, profile?.ownerName || "");
  const opt = AGENT_STYLE_OPTIONS.find((s) => s.id === norm.style) || AGENT_STYLE_OPTIONS[0];
  return {
    name: norm.name,
    call,
    selfRef: opt.selfRef,
    style: norm.style,
    customPrompt: norm.customPrompt,
  };
}

export function buildAdvisorPersonaInstruction(agent: unknown, ownerName = "") {
  const norm = normalizeAgent(agent);
  const call = resolveUserCall(norm, ownerName);
  const opt = AGENT_STYLE_OPTIONS.find((s) => s.id === norm.style) || AGENT_STYLE_OPTIONS[0];
  const customLine = norm.customPrompt
    ? `4. Instruksi gaya tambahan dari user: "${norm.customPrompt}".`
    : "";

  const systemInstruction =
    `Kamu adalah ${norm.name}, asisten finansial pribadi ${call}. ` +
    `${opt.promptRule} ` +
    `${norm.customPrompt ? `Instruksi tambahan: ${norm.customPrompt}. ` : ""}` +
    `Jawab ringkas dan akurat (maksimal 2-3 kalimat). Balas JSON valid.`;

  const personaRules = [
    `1. Panggil pengguna dengan sebutan "${call}". Sebut dirimu "${opt.selfRef}" (atau nama "${norm.name}").`,
    `2. ${opt.promptRule}`,
    "3. Dana Darurat yang terkunci tidak boleh disarankan disentuh untuk belanja konsumtif.",
    customLine,
    "5. Jawab sesuai konteks pertanyaan; jangan mengarang angka belanja jika tidak sedang membahas pembelian barang.",
  ]
    .filter(Boolean)
    .join("\n");

  return { systemInstruction, personaRules, agent: norm, call };
}

// ============================================================================
// Cycle & Period Report Engine (matching diablo/lib/period-report.js)
// ============================================================================

export function getCycleBounds(periodKeyOrDate: string | Date = new Date(), paydayDate = 25) {
  const payday = Math.min(28, Math.max(1, Number(paydayDate) || 25));
  let start: Date;
  let end: Date;

  if (typeof periodKeyOrDate === "string" && /^\d{4}-\d{2}$/.test(periodKeyOrDate.trim())) {
    const [y, m1] = periodKeyOrDate.trim().split("-").map(Number);
    const m0 = m1 - 1;
    if (payday >= 15) {
      start = fromWib(y, m0 - 1, payday, 0, 0);
      end = fromWib(y, m0, payday, 0, 0);
    } else {
      start = fromWib(y, m0, payday, 0, 0);
      end = fromWib(y, m0 + 1, payday, 0, 0);
    }
  } else {
    const d = periodKeyOrDate instanceof Date ? periodKeyOrDate : new Date(periodKeyOrDate || Date.now());
    const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
    const p = toWibParts(safeDate);
    const startMonth = p.date < payday ? p.month - 1 : p.month;
    start = fromWib(p.year, startMonth, payday, 0, 0);
    end = fromWib(p.year, startMonth + 1, payday, 0, 0);
  }

  const startP = toWibParts(start);
  const endP = toWibParts(end);
  const refP = payday >= 15 ? endP : startP;
  const key = `${refP.year}-${String(refP.month + 1).padStart(2, "0")}`;

  return {
    key,
    label: `Periode ${FULL_MONTHS[refP.month]} ${refP.year}`,
    shortLabel: `${SHORT_MONTHS[refP.month]} ${refP.year}`,
    rangeLabel: `${startP.date} ${SHORT_MONTHS[startP.month]} – ${endP.date} ${SHORT_MONTHS[endP.month]} ${endP.year}`,
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function getPreviousPeriodKey(periodKey: string): string {
  const [y, m1] = String(periodKey || "").split("-").map(Number);
  if (!y || !m1) return getCycleBounds(new Date()).key;
  const d = new Date(Date.UTC(y, m1 - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getNextPeriodKey(periodKey: string): string {
  const [y, m1] = String(periodKey || "").split("-").map(Number);
  if (!y || !m1) return getCycleBounds(new Date()).key;
  const d = new Date(Date.UTC(y, m1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const SALARY_INCOME_RE = /\b(?:gaji|gajian|salary|payroll)\b/i;
const EARLY_PAYDAY_WINDOW_DAYS = 14;

function findEarlyPaydayStart(
  transactions: DiabloTransaction[] = [],
  nominalBoundary: Date,
  monthlyIncome = 0,
  maxDate?: Date
): Date | null {
  const boundaryMs = nominalBoundary.getTime();
  const windowStartMs = boundaryMs - EARLY_PAYDAY_WINDOW_DAYS * DAY_MS;
  const capMs = maxDate ? maxDate.getTime() : Infinity;
  const minAmount = monthlyIncome > 0 ? monthlyIncome * 0.5 : 1;

  let bestMs = -1;
  for (const tx of transactions || []) {
    if (!tx || tx.type !== "income") continue;
    if (!SALARY_INCOME_RE.test(String(tx.item || ""))) continue;
    if ((Number(tx.amount) || 0) < minAmount) continue;
    const tMs = new Date(tx.createdAt).getTime();
    if (Number.isNaN(tMs)) continue;
    if (tMs >= windowStartMs && tMs < boundaryMs && tMs <= capMs && tMs > bestMs) {
      bestMs = tMs;
    }
  }
  return bestMs >= 0 ? startOfWibDay(bestMs) : null;
}

export function getEffectiveCycleBounds(
  periodKeyOrDate: string | Date = new Date(),
  paydayDate = 25,
  transactions: DiabloTransaction[] = [],
  monthlyIncome = 0,
  now?: Date
): ReturnType<typeof getCycleBounds> & { isEarlyPayday: boolean; earlyPaydayDay?: number } {
  const payday = Math.min(28, Math.max(1, Number(paydayDate) || 25));

  if (typeof periodKeyOrDate === "string" && /^\d{4}-\d{2}$/.test(periodKeyOrDate.trim())) {
    const raw = getCycleBounds(periodKeyOrDate.trim(), payday);
    const earlyStart = findEarlyPaydayStart(transactions, raw.start, monthlyIncome, now);
    const start = earlyStart || raw.start;
    const earlyEndCandidate = findEarlyPaydayStart(transactions, raw.end, monthlyIncome, now);
    const end = earlyEndCandidate && earlyEndCandidate > start ? earlyEndCandidate : raw.end;
    const startP = toWibParts(start);
    const endP = toWibParts(end);
    return {
      ...raw,
      rangeLabel: `${startP.date} ${SHORT_MONTHS[startP.month]} – ${endP.date} ${SHORT_MONTHS[endP.month]} ${endP.year}`,
      start,
      end,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      isEarlyPayday: Boolean(earlyStart),
      earlyPaydayDay: earlyStart ? startP.date : undefined,
    };
  }

  const d = periodKeyOrDate instanceof Date ? periodKeyOrDate : new Date(periodKeyOrDate || Date.now());
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const raw = getCycleBounds(safeDate, payday);
  const earlyNextStart = findEarlyPaydayStart(transactions, raw.end, monthlyIncome, now);
  if (earlyNextStart && safeDate >= earlyNextStart) {
    return getEffectiveCycleBounds(getNextPeriodKey(raw.key), payday, transactions, monthlyIncome, now);
  }
  return getEffectiveCycleBounds(raw.key, payday, transactions, monthlyIncome, now);
}

export function listAvailablePeriods(
  transactions: DiabloTransaction[] = [],
  paydayDate = 25,
  now: Date = new Date(),
  monthlyIncome = 0
): CyclePeriodSummary[] {
  const curr = getEffectiveCycleBounds(now, paydayDate, transactions, monthlyIncome, now);
  const prev = getEffectiveCycleBounds(getPreviousPeriodKey(curr.key), paydayDate, transactions, monthlyIncome, now);
  const map = new Map<string, CyclePeriodSummary>();

  for (const seed of [curr, prev]) {
    map.set(seed.key, {
      key: seed.key,
      label: seed.label,
      shortLabel: seed.shortLabel,
      rangeLabel: seed.rangeLabel,
      startIso: seed.startIso,
      endIso: seed.endIso,
      isCurrent: seed.key === curr.key,
      txCount: 0,
      expenseCount: 0,
      totalExpense: 0,
      totalIncome: 0,
    });
  }

  for (const tx of transactions || []) {
    if (!tx?.createdAt) continue;
    const b = getEffectiveCycleBounds(tx.createdAt, paydayDate, transactions, monthlyIncome, now);
    if (!map.has(b.key)) {
      map.set(b.key, {
        key: b.key,
        label: b.label,
        shortLabel: b.shortLabel,
        rangeLabel: b.rangeLabel,
        startIso: b.startIso,
        endIso: b.endIso,
        isCurrent: b.key === curr.key,
        txCount: 0,
        expenseCount: 0,
        totalExpense: 0,
        totalIncome: 0,
      });
    }
    const item = map.get(b.key)!;
    const amt = Number(tx.amount) || 0;
    item.txCount += 1;
    if (tx.type === "income") {
      item.totalIncome += amt;
    } else {
      item.expenseCount += 1;
      item.totalExpense += amt;
    }
  }

  return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
}

export function computeShoppingSlots(txList: DiabloTransaction[]): ShoppingSlot[] {
  const slots: ShoppingSlot[] = [
    { key: "diniHari", label: "Dini Hari", hours: "00:00 - 05:00", spent: 0, count: 0, percent: 0 },
    { key: "pagi", label: "Pagi", hours: "05:00 - 11:00", spent: 0, count: 0, percent: 0 },
    { key: "siang", label: "Siang", hours: "11:00 - 15:00", spent: 0, count: 0, percent: 0 },
    { key: "sore", label: "Sore", hours: "15:00 - 18:00", spent: 0, count: 0, percent: 0 },
    { key: "malam", label: "Malam", hours: "18:00 - 24:00", spent: 0, count: 0, percent: 0 },
  ];

  let totalTimed = 0;
  for (const t of txList) {
    if ((t.type || "expense") !== "expense" || t.timeKnown === false) continue;
    const amt = Number(t.amount) || 0;
    totalTimed += amt;
    const hour = toWibParts(t.createdAt).hour;
    const idx = hour < 5 ? 0 : hour < 11 ? 1 : hour < 15 ? 2 : hour < 18 ? 3 : 4;
    slots[idx].spent += amt;
    slots[idx].count += 1;
  }

  for (const s of slots) {
    s.percent = totalTimed > 0 ? Math.round((s.spent / totalTimed) * 100) : 0;
  }
  return slots;
}

export function computePeriodReport(
  profile: { paydayDate?: number; monthlyIncome?: number; fixedCosts?: DiabloFixedCost[]; wallets?: DiabloWallet[] },
  transactions: DiabloTransaction[] = [],
  periodKey: string | null = null,
  now: Date = new Date()
): CyclePeriodReport {
  const payday = Math.min(28, Math.max(1, Number(profile?.paydayDate) || 25));
  const expectedIncome = Number(profile?.monthlyIncome) || 0;
  const bounds = periodKey
    ? getEffectiveCycleBounds(periodKey, payday, transactions, expectedIncome, now)
    : getEffectiveCycleBounds(now, payday, transactions, expectedIncome, now);
  const isCurrent = now >= bounds.start && now < bounds.end;

  const totalDays = Math.max(1, Math.round((bounds.end.getTime() - bounds.start.getTime()) / DAY_MS));
  const daysElapsed = isCurrent
    ? Math.max(1, Math.ceil((now.getTime() - bounds.start.getTime()) / DAY_MS))
    : totalDays;
  const daysRemaining = isCurrent
    ? Math.max(1, Math.round((bounds.end.getTime() - startOfWibDay(now).getTime()) / DAY_MS))
    : 0;

  const periodTx = (transactions || [])
    .filter((t) => {
      const d = new Date(t?.createdAt);
      return !Number.isNaN(d.getTime()) && d >= bounds.start && d < bounds.end;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const expenses = periodTx.filter((t) => (t.type || "expense") !== "income");
  const incomes = periodTx.filter((t) => t.type === "income");

  const wallets = Array.isArray(profile?.wallets) ? profile.wallets : [];
  const dailyAndCreditIds = new Set(
    wallets.filter((w) => w.role === "daily" || w.role === "credit").map((w) => w.id)
  );
  const hasDailyWallets = wallets.some((w) => w.role === "daily");

  const totalIncome = incomes.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const totalExpense = expenses.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const dailyExpense = hasDailyWallets
    ? expenses
        .filter((t) => !t.walletId || dailyAndCreditIds.has(t.walletId))
        .reduce((a, t) => a + (Number(t.amount) || 0), 0)
    : totalExpense;

  const netCashflow = totalIncome - totalExpense;
  const avgDailyExpense = Math.round(totalExpense / daysElapsed);
  const fixedTotal = (profile?.fixedCosts || []).reduce((a, c) => a + (Number(c.amount) || 0), 0);

  let needsTotal = 0;
  let wantsTotal = 0;
  let giftsTotal = 0;
  let assetsTotal = 0;
  const catMap: Record<string, { category: string; spent: number; count: number }> = {};

  for (const t of expenses) {
    const amt = Number(t.amount) || 0;
    const cat = t.category || "Lainnya";
    if (!catMap[cat]) catMap[cat] = { category: cat, spent: 0, count: 0 };
    catMap[cat].spent += amt;
    catMap[cat].count += 1;

    const intent = String(t.intent || "WANT").toUpperCase();
    if (intent === "NEED") needsTotal += amt;
    else if (intent === "GIFT") giftsTotal += amt;
    else if (intent === "ASSET") assetsTotal += amt;
    else wantsTotal += amt;
  }

  const pct = (part: number) => (totalExpense > 0 ? Math.round((part / totalExpense) * 100) : 0);
  const wantsPercent = pct(wantsTotal);
  const giftsPercent = pct(giftsTotal);
  const assetsPercent = pct(assetsTotal);
  const needsPercent = totalExpense > 0 ? Math.max(0, 100 - wantsPercent - giftsPercent - assetsPercent) : 0;

  const categories = Object.values(catMap)
    .map((c) => ({ ...c, percent: pct(c.spent) }))
    .sort((a, b) => b.spent - a.spent);

  const slots = computeShoppingSlots(expenses);
  let untimedSpent = 0;
  let untimedCount = 0;
  for (const t of expenses) {
    if (t.timeKnown === false) {
      untimedSpent += Number(t.amount) || 0;
      untimedCount += 1;
    }
  }
  const sortedSlots = [...slots].sort((a, b) => b.spent - a.spent);
  const peakSlot = sortedSlots[0]?.spent > 0
    ? sortedSlots[0]
    : { key: "malam" as const, label: "Belum terdeteksi", hours: "-", spent: 0, percent: 0, count: 0 };

  const byWallet = wallets.map((w) => {
    const wTx = periodTx.filter((t) => t.walletId === w.id);
    const expenseTotal = wTx
      .filter((t) => (t.type || "expense") !== "income")
      .reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const incomeTotal = wTx
      .filter((t) => t.type === "income")
      .reduce((a, t) => a + (Number(t.amount) || 0), 0);
    return {
      id: w.id,
      name: w.name,
      role: w.role,
      currentBalance: w.balance,
      expenseTotal,
      incomeTotal,
      txCount: wTx.length,
    };
  });

  const topExpenses = [...expenses]
    .sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
    .slice(0, 5);

  const dayMap = new Map<string, { dateKey: string; label: string; expense: number; income: number; count: number }>();
  for (const t of periodTx) {
    const p = toWibParts(t.createdAt);
    const key = `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.date).padStart(2, "0")}`;
    if (!dayMap.has(key)) {
      dayMap.set(key, {
        dateKey: key,
        label: `${p.date} ${SHORT_MONTHS[p.month]}`,
        expense: 0,
        income: 0,
        count: 0,
      });
    }
    const row = dayMap.get(key)!;
    const amt = Number(t.amount) || 0;
    row.count += 1;
    if (t.type === "income") row.income += amt;
    else row.expense += amt;
  }
  const dailyTrend = Array.from(dayMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const peakDay =
    [...dailyTrend].filter((d) => d.expense > 0).sort((a, b) => b.expense - a.expense)[0] || null;

  const variableBreakdown = VARIABLE_BUCKETS.map((b) => {
    const matched = expenses.filter((t) => b.re.test(`${t.item || ""} ${t.notes || ""}`));
    const total = matched.reduce((a, t) => a + (Number(t.amount) || 0), 0);
    return { key: b.key, label: b.label, total, count: matched.length };
  });

  const prevKey = getPreviousPeriodKey(bounds.key);
  const prevBounds = getEffectiveCycleBounds(prevKey, payday, transactions, expectedIncome, now);
  const prevExpenses = (transactions || []).filter((t) => {
    if (t?.type === "income") return false;
    const d = new Date(t?.createdAt);
    return !Number.isNaN(d.getTime()) && d >= prevBounds.start && d < prevBounds.end;
  });
  let comparison: CyclePeriodReport["comparison"] = null;
  if (prevExpenses.length > 0) {
    const prevExpense = prevExpenses.reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const diff = totalExpense - prevExpense;
    const diffPercent = prevExpense > 0 ? Math.round((diff / prevExpense) * 100) : 0;
    comparison = {
      prevKey,
      prevLabel: prevBounds.shortLabel,
      prevExpense,
      diff,
      diffPercent,
    };
  }

  const insights: string[] = [];
  if (expenses.length === 0 && incomes.length === 0) {
    insights.push("Belum ada transaksi tercatat pada periode ini.");
  } else {
    if (categories[0]) {
      insights.push(
        `Pos paling boros: ${categories[0].category} sebesar ${formatRupiah(categories[0].spent)} (${categories[0].percent}% dari pengeluaran).`
      );
    }
    if (totalExpense > 0) {
      if (wantsPercent > 30) {
        insights.push(
          `Porsi WANT cukup tinggi (${wantsPercent}% / ${formatRupiah(wantsTotal)}). Pertimbangkan rem jajan & keinginan siklus berikutnya.`
        );
      } else {
        insights.push(
          `Kontrol keinginan cukup terjaga: WANT ${wantsPercent}% (${formatRupiah(wantsTotal)}) dan NEED ${needsPercent}%.`
        );
      }
    }
    if (peakSlot.spent > 0) {
      insights.push(
        `Jam paling boros terjadi di waktu ${peakSlot.label} (${peakSlot.hours}) dengan total ${formatRupiah(peakSlot.spent)} (${peakSlot.percent}%).`
      );
    }
    if (peakDay) {
      insights.push(
        `Pengeluaran harian tertinggi pada ${peakDay.label}: ${formatRupiah(peakDay.expense)}.`
      );
    }
    if (comparison) {
      const dir = comparison.diff > 0 ? "naik" : comparison.diff < 0 ? "turun" : "sama dengan";
      insights.push(
        comparison.diff === 0
          ? `Total pengeluaran sama persis dengan periode ${comparison.prevLabel}.`
          : `Total pengeluaran ${dir} ${Math.abs(comparison.diffPercent)}% (${formatRupiah(Math.abs(comparison.diff))}) dibanding ${comparison.prevLabel}.`
      );
    }
  }

  return {
    period: {
      key: bounds.key,
      label: bounds.label,
      shortLabel: bounds.shortLabel,
      rangeLabel: bounds.rangeLabel,
      startIso: bounds.startIso,
      endIso: bounds.endIso,
      isCurrent,
      totalDays,
      daysElapsed,
      daysRemaining,
    },
    summary: {
      totalIncome,
      totalExpense,
      dailyExpense,
      netCashflow,
      txCount: periodTx.length,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      avgDailyExpense,
      expectedIncome,
      fixedTotal,
    },
    intents: {
      needsTotal,
      wantsTotal,
      giftsTotal,
      assetsTotal,
      needsPercent,
      wantsPercent,
      giftsPercent,
      assetsPercent,
    },
    categories,
    hourlyStats: {
      slots,
      peakSlot,
      untimedSpent,
      untimedCount,
    },
    byWallet,
    topExpenses,
    dailyTrend,
    peakDay,
    variableBreakdown,
    comparison,
    insights,
    transactions: periodTx,
  };
}

// ============================================================================
// Net Monthly Savings & Routine Variable Averages (matching diablo)
// ============================================================================

const SINKING_STOP_WORDS = new Set([
  "pos",
  "bank",
  "nabung",
  "bayar",
  "bln",
  "bulan",
  "bulanan",
  "per",
  "dan",
  "dari",
  "untuk",
  "utama",
  "saku",
  "dana",
]);

function extractTopicTokens(text: string): string[] {
  return String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !SINKING_STOP_WORDS.has(w));
}

export function computeNetMonthlySavings(
  fixedCosts: DiabloFixedCost[] = [],
  savingsPots: DiabloSavingsPot[] = []
) {
  const bills = Array.isArray(fixedCosts) ? fixedCosts : [];
  const pots = Array.isArray(savingsPots) ? savingsPots : [];

  const sinkingBills = bills
    .filter((fc) => (fc?.isSinkingFund || Number(fc?.cycleMonths) > 1) && Number(fc?.amount) > 0)
    .map((fc) => ({
      id: fc.id,
      name: fc.name || "",
      amount: Number(fc.amount) || 0,
      tokens: new Set(extractTopicTokens(fc.name)),
    }));

  let totalSavings = 0;
  const excludedSinkingPots: Array<{
    potId: string;
    potName: string;
    monthly: number;
    billId: string;
    billName: string;
  }> = [];

  for (const pot of pots) {
    const monthly = Number(pot?.monthly) || 0;
    if (monthly <= 0) continue;

    const potTokens = extractTopicTokens(pot?.name || "");
    const matchedBill = sinkingBills.find((b) => {
      if (pot?.fixedCostId && pot.fixedCostId === b.id) return true;
      if (b.amount !== monthly) return false;
      return potTokens.some((tok) => b.tokens.has(tok));
    });

    if (matchedBill) {
      excludedSinkingPots.push({
        potId: pot.id || "",
        potName: pot.name || "",
        monthly,
        billId: matchedBill.id || "",
        billName: matchedBill.name,
      });
    } else {
      totalSavings += monthly;
    }
  }

  return { totalSavings, excludedSinkingPots };
}

export function computeVariableAverages(
  transactions: DiabloTransaction[] = [],
  paydayDate = 25,
  now: Date = new Date(),
  monthlyIncome = 0
): VariableAverageItem[] {
  const payday = Math.min(28, Math.max(1, Number(paydayDate) || 25));
  const currentBounds = getEffectiveCycleBounds(now, payday, transactions, monthlyIncome, now);
  const daysElapsed = Math.max(1, Math.ceil((now.getTime() - currentBounds.start.getTime()) / DAY_MS));
  const currentCycle = currentBounds.key;

  const expenses = (transactions || []).filter((t) => (t.type || "expense") !== "income");
  const pastCycles = new Set(
    expenses
      .map((t) => getEffectiveCycleBounds(t.createdAt || now, payday, transactions, monthlyIncome, now).key)
      .filter((k) => k < currentCycle)
  );
  const baseCycles = Math.max(1, pastCycles.size + (pastCycles.size === 0 || daysElapsed >= 15 ? 1 : 0));

  return VARIABLE_BUCKETS.map((b) => {
    const matched = expenses.filter((t) => b.re.test(`${t.item || ""} ${t.notes || ""}`));
    const total = matched.reduce((a, t) => a + (Number(t.amount) || 0), 0);

    const periodMap = new Map<string, { key: string; shortLabel: string; total: number; count: number }>();
    for (const t of matched) {
      const cb = getEffectiveCycleBounds(t.createdAt || now, payday, transactions, monthlyIncome, now);
      if (!periodMap.has(cb.key)) {
        periodMap.set(cb.key, { key: cb.key, shortLabel: cb.shortLabel, total: 0, count: 0 });
      }
      const entry = periodMap.get(cb.key)!;
      entry.total += Number(t.amount) || 0;
      entry.count += 1;
    }

    const byPeriod = Array.from(periodMap.values())
      .sort((a, z) => z.key.localeCompare(a.key))
      .slice(0, 4);
    const monthsObserved = Math.max(baseCycles, periodMap.size);

    return {
      key: b.key,
      label: b.label,
      total,
      count: matched.length,
      avgPerTx: matched.length > 0 ? Math.round(total / matched.length) : 0,
      avgMonthly: Math.round(total / monthsObserved),
      monthsObserved,
      byPeriod,
    };
  });
}

// ============================================================================
// Reminders & Payday Checklist (matching diablo/lib/store.js)
// ============================================================================

function wibDateKey(date: Date = new Date()): string {
  const p = toWibParts(date);
  return `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.date).padStart(2, "0")}`;
}

function diffDaysWib(targetYyyyMmDd: string | undefined, now: Date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetYyyyMmDd || "")) return null;
  const [y, m, d] = targetYyyyMmDd!.split("-").map(Number);
  const targetMs = fromWib(y, m - 1, d, 0, 0).getTime();
  const todayMs = startOfWibDay(now).getTime();
  return Math.round((targetMs - todayMs) / DAY_MS);
}

export function computeReminders(
  profile: {
    paydayDate?: number;
    wallets?: DiabloWallet[];
    fixedCosts?: DiabloFixedCost[];
    debts?: DiabloDebt[];
    installments?: DiabloInstallment[];
  },
  surplusDailyNow = 0,
  now: Date = new Date(),
  cycleStartOverride?: Date,
  cycleEndOverride?: Date
): RemindersSummary {
  const wib = toWibParts(now);
  const todayKey = wibDateKey(now);
  const payday = Math.min(28, Math.max(1, Number(profile?.paydayDate) || 25));
  const cycleStartMonth = wib.date < payday ? wib.month - 1 : wib.month;
  const currentCycleStart = cycleStartOverride || fromWib(wib.year, cycleStartMonth, payday, 0, 0);
  const currentCycleEnd = cycleEndOverride || fromWib(wib.year, cycleStartMonth + 1, payday, 0, 0);

  const upcomingBills: UpcomingBillItem[] = [];
  for (const fc of profile?.fixedCosts || []) {
    const paidDate = fc.lastPaidAt ? new Date(fc.lastPaidAt) : null;
    const paidInCurrentCycle = Boolean(paidDate && !Number.isNaN(paidDate.getTime()) && paidDate >= currentCycleStart);
    const paidP = paidDate && !Number.isNaN(paidDate.getTime()) ? toWibParts(paidDate) : null;
    const lastPaidLabel = paidP ? `${paidP.date} ${SHORT_MONTHS[paidP.month]}` : "";

    if (fc.activeFrom && todayKey < fc.activeFrom) {
      const daysUntilActive = diffDaysWib(fc.activeFrom, now);
      upcomingBills.push({
        ...fc,
        daysUntil: daysUntilActive,
        dueAmount: fc.amount,
        urgency: "INACTIVE",
        dueLabel: `Aktif ${fc.activeFrom}`,
        paidInCurrentCycle,
        lastPaidLabel,
      });
      continue;
    }

    let dueDateStr = fc.nextDueDate || "";
    if (!dueDateStr && fc.dueDay) {
      const y = wib.year;
      let m = wib.month;
      if (wib.date > fc.dueDay) m += 1;
      const dObj = new Date(Date.UTC(y, m, Math.min(28, fc.dueDay)));
      dueDateStr = `${dObj.getUTCFullYear()}-${String(dObj.getUTCMonth() + 1).padStart(2, "0")}-${String(dObj.getUTCDate()).padStart(2, "0")}`;
    }

    const daysUntil = diffDaysWib(dueDateStr, now);
    const dueAmount = fc.isSinkingFund && (fc.cycleMonths || 1) > 1
      ? fc.amount * fc.cycleMonths
      : fc.amount;

    let urgency: UpcomingBillItem["urgency"] = "UPCOMING";
    if (daysUntil !== null && daysUntil < 0) urgency = "OVERDUE";
    else if (daysUntil === 0) urgency = "TODAY";
    else if (daysUntil !== null && daysUntil <= 3) urgency = "SOON";

    upcomingBills.push({
      ...fc,
      nextDueDate: dueDateStr,
      daysUntil,
      dueAmount,
      urgency,
      paidInCurrentCycle,
      lastPaidLabel,
      dueLabel:
        daysUntil === null
          ? "-"
          : daysUntil < 0
            ? `Lewat ${Math.abs(daysUntil)} hari`
            : daysUntil === 0
              ? "Hari ini!"
              : `H-${daysUntil}`,
    });
  }
  upcomingBills.sort((a, b) => (a.daysUntil ?? 999) - (b.daysUntil ?? 999));

  const creditWallets = (profile?.wallets || []).filter((w) => w.role === "credit" && w.balance < 0);
  const spayReminders = creditWallets.map((w) => ({
    walletId: w.id,
    name: w.name,
    unpaid: Math.abs(w.balance),
  }));

  const openDebts: OpenDebtItem[] = (profile?.debts || [])
    .filter((d) => d.status !== "paid")
    .map((d) => {
      const ageDays = Math.max(0, Math.floor((now.getTime() - new Date(d.createdAt || now).getTime()) / DAY_MS));
      const needsNag = ageDays >= 3;
      return { ...d, ageDays, needsNag };
    });

  const isPayday = todayKey === wibDateKey(currentCycleStart);
  const isPrePaydaySurplusCheck = diffDaysWib(wibDateKey(currentCycleEnd), now) === 1;
  const monthlyFixedNeeded = (profile?.fixedCosts || [])
    .filter((fc) => !fc.activeFrom || todayKey >= fc.activeFrom)
    .reduce((a, fc) => a + (Number(fc.amount) || 0), 0);

  const urgentBills = upcomingBills.filter((b) => ["OVERDUE", "TODAY", "SOON"].includes(b.urgency));
  const overdueDebts = openDebts.filter((d) => d.needsNag);

  const upcomingInstallments: UpcomingInstallmentItem[] = [];
  for (const inst of profile?.installments || []) {
    if (inst.status === "paid") continue;
    const remaining = Math.max(0, (Number(inst.totalAmount) || 0) - (Number(inst.paidAmount) || 0));
    if (remaining <= 0) continue;

    let dueDateStr = inst.nextDueDate || "";
    if (!dueDateStr && inst.dueDay) {
      const y = wib.year;
      let m = wib.month;
      if (wib.date > inst.dueDay) m += 1;
      const dObj = new Date(Date.UTC(y, m, Math.min(28, inst.dueDay)));
      dueDateStr = `${dObj.getUTCFullYear()}-${String(dObj.getUTCMonth() + 1).padStart(2, "0")}-${String(dObj.getUTCDate()).padStart(2, "0")}`;
    }

    const daysUntil = diffDaysWib(dueDateStr, now);
    let urgency: UpcomingInstallmentItem["urgency"] = "UPCOMING";
    if (daysUntil !== null && daysUntil < 0) urgency = "OVERDUE";
    else if (daysUntil === 0) urgency = "TODAY";
    else if (daysUntil !== null && daysUntil <= 2) urgency = "SOON";

    const targetWallet = (profile?.wallets || []).find((w) => w.id === inst.targetWalletId) || null;
    upcomingInstallments.push({
      ...inst,
      remaining,
      nextDueDate: dueDateStr,
      daysUntil,
      urgency,
      targetWalletName: targetWallet?.name || "",
      dueLabel:
        daysUntil === null
          ? "-"
          : daysUntil < 0
            ? `Lewat ${Math.abs(daysUntil)} hari`
            : daysUntil === 0
              ? "Hari ini!"
              : `H-${daysUntil}`,
    });
  }
  upcomingInstallments.sort((a, b) => (a.daysUntil ?? 999) - (b.daysUntil ?? 999));
  const urgentInstallments = upcomingInstallments.filter((x) =>
    ["OVERDUE", "TODAY", "SOON"].includes(x.urgency)
  );

  const hasUrgentCronAction =
    isPayday ||
    isPrePaydaySurplusCheck ||
    urgentBills.length > 0 ||
    urgentInstallments.length > 0 ||
    overdueDebts.length > 0 ||
    (spayReminders.length > 0 && (wib.date >= 25 || wib.date <= 1));

  return {
    todayKey,
    isPayday,
    isPrePaydaySurplusCheck,
    monthlyFixedNeeded,
    upcomingBills,
    urgentBills,
    spayReminders,
    openDebts,
    overdueDebts,
    upcomingInstallments,
    urgentInstallments,
    surplusDailyNow,
    hasUrgentCronAction,
  };
}

export function computePaydayChecklist(
  profile: {
    paydayDate?: number;
    monthlyIncome?: number;
    wallets?: DiabloWallet[];
    paydayPlan?: DiabloPaydayPlanItem[];
    paydayChecklist?: DiabloPaydayChecklist;
    wishlists?: DiabloWishlist[];
  },
  upcomingBills: UpcomingBillItem[],
  totalDays: number,
  now: Date = new Date(),
  boundsOverride?: ReturnType<typeof getCycleBounds>
): PaydayChecklistComputed {
  const payday = Math.min(28, Math.max(1, Number(profile?.paydayDate) || 25));
  const bounds = boundsOverride || getCycleBounds(now, payday);
  const periodKey = bounds.key;
  const doneSet = new Set(
    profile?.paydayChecklist?.periodKey === periodKey ? profile.paydayChecklist.doneIds || [] : []
  );

  const wallets = profile?.wallets || [];
  const walletName = (id?: string) => wallets.find((w) => w.id === id)?.name || "";
  const defaultDailyId = wallets.find((w) => w.role === "daily" && !w.locked)?.id || "bni";

  const autoItems: PaydayChecklistItemComputed[] = wallets
    .filter((w) => w.role === "credit" && Number(w.balance) < 0)
    .map((w) => ({
      id: `auto_credit_${w.id}`,
      label: `Lunasi ${w.name}`,
      type: "transfer" as const,
      amount: Math.abs(Math.round(Number(w.balance))),
      fromWalletId: defaultDailyId,
      toWalletId: w.id,
      fromWalletName: walletName(defaultDailyId),
      toWalletName: w.name,
      billId: "",
      note: "Lunasi tagihan berjalan sebelum belanja",
      auto: true,
      done: false,
    }));

  const planItems: PaydayChecklistItemComputed[] = (profile?.paydayPlan || []).map((it) => {
    const matchedBill = it.type === "bill" && it.billId ? upcomingBills.find((b) => b.id === it.billId) : null;
    const isDone = doneSet.has(it.id) || Boolean(matchedBill?.paidInCurrentCycle);
    return {
      ...it,
      fromWalletName: walletName(it.fromWalletId),
      toWalletName: walletName(it.toWalletId),
      auto: false,
      done: isDone,
    };
  });

  const items = [...autoItems, ...planItems];
  const totalPlanned = planItems.reduce((a, it) => a + (Number(it.amount) || 0), 0);
  const totalAutoCredit = autoItems.reduce((a, it) => a + (Number(it.amount) || 0), 0);
  const monthlyIncome = Number(profile?.monthlyIncome) || 0;
  const remainingForDaily = Math.max(0, monthlyIncome - totalPlanned);
  const safeTotalDays = Math.max(1, totalDays || 30);
  const dailyEstimate = Math.round(remainingForDaily / safeTotalDays);
  const doneCount = items.filter((it) => it.done).length;
  const totalCount = items.length;

  const prioRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const nearestWishlist =
    (profile?.wishlists || [])
      .filter((w) => w.status !== "bought" && Number(w.price) > 0)
      .sort(
        (a, b) =>
          (prioRank[a.priority] ?? 1) - (prioRank[b.priority] ?? 1) || Number(a.price) - Number(b.price)
      )[0] || null;

  return {
    periodKey,
    periodShort: bounds.shortLabel,
    periodRange: bounds.rangeLabel,
    items,
    totalPlanned,
    totalAutoCredit,
    monthlyIncome,
    remainingForDaily,
    dailyEstimate,
    doneCount,
    totalCount,
    allDone: totalCount > 0 && doneCount === totalCount,
    nearestWishlist,
  };
}

// ============================================================================
// Main Analytics Builder (exact port of diablo/lib/store.js computeAnalytics)
// ============================================================================

export function buildFinanceOverview(params: {
  isDemo: boolean;
  profile?: Record<string, unknown> | null;
  transactions?: DiabloTransaction[];
  advisorHistory?: AdvisorHistoryItem[];
  now?: Date;
}): FinanceOverview {
  const now = params.now || new Date();
  const wib = toWibParts(now);
  const prof = (params.profile || {}) as Record<string, unknown>;
  const transactions = Array.isArray(params.transactions) ? params.transactions : [];
  const advisorHistory = Array.isArray(params.advisorHistory) ? params.advisorHistory : [];

  const payday = Math.min(28, Math.max(1, Number(prof.paydayDate) || 25));
  const income = Number(prof.monthlyIncome) || 0;
  const currentPeriod = getEffectiveCycleBounds(now, payday, transactions, income, now);
  const cycleStart = currentPeriod.start;
  const cycleEnd = currentPeriod.end;
  const startOfToday = startOfWibDay(now);

  const totalDays = Math.max(1, Math.round((cycleEnd.getTime() - cycleStart.getTime()) / DAY_MS));
  const daysElapsed = Math.max(1, Math.ceil((now.getTime() - cycleStart.getTime()) / DAY_MS));
  const daysRemaining = Math.max(1, Math.round((cycleEnd.getTime() - startOfToday.getTime()) / DAY_MS));

  const wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  const fixedCosts = (Array.isArray(prof.fixedCosts) ? prof.fixedCosts : []) as DiabloFixedCost[];
  const debts = (Array.isArray(prof.debts) ? prof.debts : []) as DiabloDebt[];
  const savingsPots = (Array.isArray(prof.savingsPots) ? prof.savingsPots : []) as DiabloSavingsPot[];
  const installments = (Array.isArray(prof.installments) ? prof.installments : []) as DiabloInstallment[];
  const wishlists = (Array.isArray(prof.wishlists) ? prof.wishlists : []) as DiabloWishlist[];

  const fixedTotal = fixedCosts.reduce((a, c) => a + (Number(c.amount) || 0), 0);
  const { totalSavings: savingsMonthly } = computeNetMonthlySavings(fixedCosts, savingsPots);

  const dailyWallets = wallets.filter((w) => w.role === "daily");
  const creditWallets = wallets.filter((w) => w.role === "credit");
  const hasDailyWallets = dailyWallets.length > 0;
  const dailyWalletIds = new Set([...dailyWallets.map((w) => w.id), ...creditWallets.map((w) => w.id)]);

  const cycleTx = transactions.filter((t) => {
    const d = new Date(t.createdAt);
    return !Number.isNaN(d.getTime()) && d >= cycleStart && d < cycleEnd;
  });
  const cycleExpenses = cycleTx.filter((t) => (t.type || "expense") !== "income");
  const cycleIncomes = cycleTx.filter((t) => t.type === "income");

  const dailyCycleExpenses = hasDailyWallets
    ? cycleExpenses.filter((t) => !t.walletId || dailyWalletIds.has(t.walletId))
    : cycleExpenses;

  const spent = dailyCycleExpenses.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const totalAllExpenses = cycleExpenses.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const totalIncomeCycle = cycleIncomes.reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const todayDailyAll = dailyCycleExpenses.filter((t) => new Date(t.createdAt) >= startOfToday);
  const todayAllSpent = todayDailyAll.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const todaySpent = todayDailyAll
    .filter((t) => !isNonDailyQuotaExcluded(t))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const todayNonDailySpent = Math.max(0, todayAllSpent - todaySpent);
  const todayIncome = cycleIncomes
    .filter((t) => new Date(t.createdAt) >= startOfToday)
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const dailyGross = dailyWallets.reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const creditDebtTotal = creditWallets.reduce((a, w) => a + Math.abs(Math.min(0, Number(w.balance) || 0)), 0);

  let disposable: number;
  let remaining: number;
  if (hasDailyWallets) {
    remaining = dailyGross - creditDebtTotal;
    disposable = remaining + spent;
  } else {
    disposable = income - fixedTotal - savingsMonthly + totalIncomeCycle;
    remaining = disposable - spent;
  }

  const dailyBudget = Math.max(0, Math.round((remaining + todaySpent) / daysRemaining));
  const todayLeft = dailyBudget - todaySpent;
  const routineSpent = dailyCycleExpenses
    .filter((t) => !isNonDailyQuotaExcluded(t))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const avgDaily = Math.round(routineSpent / daysElapsed);

  const byCategory: Record<string, number> = {};
  let wantsTotal = 0;
  let giftsTotal = 0;
  let assetsTotal = 0;
  let needsTotal = 0;
  for (const t of dailyCycleExpenses) {
    const amt = Number(t.amount) || 0;
    byCategory[t.category || "Lainnya"] = (byCategory[t.category || "Lainnya"] || 0) + amt;
    const intentUpper = String(t.intent || "WANT").toUpperCase();
    if (intentUpper === "NEED") needsTotal += amt;
    else if (intentUpper === "GIFT") giftsTotal += amt;
    else if (intentUpper === "ASSET") assetsTotal += amt;
    else wantsTotal += amt;
  }
  const categories = Object.entries(byCategory)
    .map(([category, amount]) => ({
      category,
      spent: amount,
      percent: spent > 0 ? Math.round((amount / spent) * 100) : 0,
    }))
    .sort((a, b) => b.spent - a.spent);

  let status: FinanceOverview["status"] = "AMAN";
  if (remaining < 0) status = "BAHAYA";
  else if (todayLeft < 0 || (spent > 0 && avgDaily * daysRemaining > remaining)) status = "HATI_HATI";

  const agent = normalizeAgent(prof.agent);
  const ownerName = String(prof.ownerName || prof.telegramName || "Alfin");
  const message = buildStatusMessage(agent, ownerName, {
    status,
    remaining,
    todayLeft,
    avgDaily,
  });

  const wantsPct = spent > 0 ? Math.round((wantsTotal / spent) * 100) : 0;
  const giftsPct = spent > 0 ? Math.round((giftsTotal / spent) * 100) : 0;
  const assetsPct = spent > 0 ? Math.round((assetsTotal / spent) * 100) : 0;
  const needsPct = spent > 0 ? Math.max(0, 100 - wantsPct - giftsPct - assetsPct) : 100;

  const hourlySlots = computeShoppingSlots(dailyCycleExpenses);

  const byWallet: WalletSummaryItem[] = wallets.map((w) => {
    const wTx = transactions.filter((t) => t.walletId === w.id);
    const expenseTotal = wTx
      .filter((t) => (t.type || "expense") !== "income")
      .reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const incomeTotal = wTx
      .filter((t) => t.type === "income")
      .reduce((a, t) => a + (Number(t.amount) || 0), 0);
    return { ...w, expenseTotal, incomeTotal, txCount: wTx.length };
  });

  const savingTotal = wallets
    .filter((w) => w.role === "saving")
    .reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const liquidGross = dailyGross + savingTotal;
  const liquidTotal = liquidGross - creditDebtTotal;
  const emergencyTotal = wallets
    .filter((w) => w.locked || w.role === "emergency")
    .reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const netWorthTotal = liquidTotal + emergencyTotal;

  const openDebts = debts.filter((d) => d.status !== "paid");
  const openUtang = openDebts.filter((d) => d.type === "utang");
  const openPiutang = openDebts.filter((d) => d.type === "piutang");
  const openUtangTotal = openUtang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const openPiutangTotal = openPiutang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const netDebtPosition = openPiutangTotal - openUtangTotal;

  const activeInstallments = installments.filter((it) => it.status !== "paid");
  const installmentsSummary: InstallmentsSummary = {
    activeCount: activeInstallments.length,
    totalRemaining: activeInstallments.reduce(
      (a, it) => a + Math.max(0, (Number(it.totalAmount) || 0) - (Number(it.paidAmount) || 0)),
      0
    ),
    totalPaid: installments.reduce((a, it) => a + (Number(it.paidAmount) || 0), 0),
    monthlyExpected: activeInstallments.reduce((a, it) => a + (Number(it.monthlyAmount) || 0), 0),
    items: activeInstallments,
  };

  const debtsSummary: DebtsSummary = {
    openUtangCount: openUtang.length,
    openUtangTotal,
    openUtangUnknownCount: openUtang.filter((d) => d.amount === null).length,
    openPiutangCount: openPiutang.length,
    openPiutangTotal,
    openPiutangUnknownCount: openPiutang.filter((d) => d.amount === null).length,
    netDebtPosition,
    items: openDebts,
  };

  const remainingFullDays = Math.max(0, daysRemaining - 1);
  const projectedEndCycleSurplus = Math.round(remaining - avgDaily * remainingFullDays);
  const surplusSummary: SurplusSummary = {
    dailyNetNow: remaining,
    dailyNetAfterDebts: remaining + netDebtPosition,
    projectedEndCycleSurplus,
    liquidNetAfterDebts: liquidTotal + netDebtPosition,
    creditDebtTotal,
  };

  const periods = listAvailablePeriods(transactions, payday, now, income);
  const variableAverages = computeVariableAverages(transactions, payday, now, income);

  const paydayPlan = (Array.isArray(prof.paydayPlan) ? prof.paydayPlan : []) as DiabloPaydayPlanItem[];
  const rawChecklist = prof.paydayChecklist as Partial<DiabloPaydayChecklist> | undefined;
  const paydayChecklist: DiabloPaydayChecklist = {
    periodKey: String(rawChecklist?.periodKey || ""),
    doneIds: Array.isArray(rawChecklist?.doneIds) ? rawChecklist!.doneIds.map(String) : [],
  };

  const reminders = computeReminders(
    { paydayDate: payday, wallets, fixedCosts, debts, installments },
    remaining,
    now,
    cycleStart,
    cycleEnd
  );
  const paydayChecklistComputed = computePaydayChecklist(
    { paydayDate: payday, monthlyIncome: income, wallets, paydayPlan, paydayChecklist, wishlists },
    reminders.upcomingBills,
    totalDays,
    now,
    currentPeriod
  );

  const usedPct =
    dailyBudget > 0
      ? Math.min(100, Math.round((todaySpent / dailyBudget) * 100))
      : todayLeft < 0
        ? 100
        : 0;

  return {
    isDemo: params.isDemo,
    referenceIso: now.toISOString(),
    paydayDate: payday,
    cycleLabel: `Siklus tgl ${payday} · ${currentPeriod.shortLabel}`,
    monthlyIncome: income,
    dailyQuota: dailyBudget,
    spentToday: todaySpent,
    safeToSpendDaily: todayLeft,
    usedPct,
    remainingCycle: remaining,
    liquidNet: liquidTotal,
    netAssets: netWorthTotal,
    wallets,
    fixedCosts,
    debts,
    savingsPots,
    installments,
    wishlists,
    transactions,
    advisorHistory,
    intents: {
      need: needsTotal,
      want: wantsTotal,
      gift: giftsTotal,
      asset: assetsTotal,
      totalExpense: totalAllExpenses,
      totalIncome: totalIncomeCycle,
    },
    shoppingSlots: hourlySlots,
    variableRoutines: variableAverages
      .filter((v) => v.total > 0 || v.key !== "laundry")
      .map((v) => ({ key: v.key, label: v.label, spent: v.total, count: v.count })),
    agentReply: message,
    ownerName,
    telegramUsername: typeof prof.telegramUsername === "string" ? prof.telegramUsername : "",
    agent,
    paydayPlan,
    paydayChecklist,
    lastAuditAt: typeof prof.lastAuditAt === "string" ? prof.lastAuditAt : "",
    auditSnapshots: Array.isArray(prof.auditSnapshots)
      ? (prof.auditSnapshots as FinanceOverview["auditSnapshots"])
      : [],
    status,
    cycle: {
      key: currentPeriod.key,
      label: currentPeriod.label,
      shortLabel: currentPeriod.shortLabel,
      rangeLabel: currentPeriod.rangeLabel,
      start: cycleStart.toISOString(),
      end: cycleEnd.toISOString(),
      totalDays,
      daysElapsed,
      daysRemaining,
      isEarlyPayday: currentPeriod.isEarlyPayday,
      earlyPaydayDay: currentPeriod.earlyPaydayDay,
    },
    periods,
    budget: {
      income,
      fixedTotal,
      savingsMonthly,
      disposable,
      spent,
      routineSpent,
      totalAllExpenses,
      totalIncomeCycle,
      todayIncome,
      remaining,
      remainingBudget: remaining,
      dailyGross,
      creditDebtTotal,
      dailyBudget,
      safeDailySpend: dailyBudget,
      todaySpent,
      todayAllSpent,
      todayNonDailySpent,
      todayLeft,
      todayRemaining: todayLeft,
      avgDaily,
      cycleBudget: disposable,
      cycleSpent: spent,
    },
    walletSummary: {
      hasWallets: wallets.length > 0,
      dailyGross,
      dailyTotal: remaining,
      savingTotal,
      creditDebtTotal,
      liquidGross,
      liquidTotal,
      emergencyTotal,
      netWorthTotal,
      wallets: byWallet,
    },
    surplusSummary,
    debtsSummary,
    installmentsSummary,
    variableAverages,
    reminders,
    paydayChecklistComputed,
    categories,
    leakDetector: {
      needsPercent: needsPct,
      wantsPercent: wantsPct,
      giftsPercent: giftsPct,
      assetsPercent: assetsPct,
      wantsTotal,
      giftsTotal,
      assetsTotal,
      needsTotal,
    },
  };
}

// ============================================================================
// Demo Fixture (rich realistic Diablo preview)
// ============================================================================

const DEMO_PROFILE_DATA = {
  ownerName: "Alfin",
  paydayDate: 25,
  monthlyIncome: 5991625,
  agent: { name: "Diablo", userCall: "Tuan", style: "butler", customPrompt: "" },
  wallets: [
    { id: "bni", name: "BNI", balance: 1261723, role: "daily" },
    { id: "cash", name: "Cash", balance: 3000, role: "daily" },
    { id: "shopeepay", name: "ShopeePay", balance: 549, role: "daily" },
    { id: "spaylater", name: "SPayLater", balance: -627471, role: "credit" },
    { id: "saqu", name: "Bank Saqu (Pos Kos)", balance: 663000, role: "saving" },
    { id: "saqu_utama", name: "Bank Saqu (Utama)", balance: 3678769, role: "saving" },
    { id: "saqu_booster", name: "Saqu Booster", balance: 143000, role: "saving" },
    { id: "gotrade", name: "Gotrade (Dana Darurat)", balance: 31250000, role: "emergency", locked: true },
    { id: "rdpu", name: "RDPU (Dana Darurat)", balance: 1250000, role: "emergency", locked: true },
    { id: "saqu_wishlist", name: "Saqu Wishlist", balance: 1776738, role: "saving" },
    { id: "dana", name: "DANA (Tagihan)", balance: 85470, role: "saving" },
  ],
  fixedCosts: [
    { id: "fc_spotify", name: "Spotify", amount: 30000, dueDay: 28, cycleMonths: 1, nextDueDate: "2026-12-28" },
    { id: "fc_gemini", name: "Google Gemini Pro", amount: 85470, dueDay: 19, cycleMonths: 1, nextDueDate: "2027-01-19" },
    { id: "fc_kos", name: "Kos (Nabung 600rb/bln -> 1.8jt per 3 bln)", amount: 600000, dueDay: 5, cycleMonths: 3, isSinkingFund: true, nextDueDate: "2027-02-05" },
    { id: "fc_wifi", name: "WiFi (Mulai 18 Mar 2027)", amount: 111000, dueDay: 19, cycleMonths: 1, activeFrom: "2027-03-18", nextDueDate: "2027-03-19" },
  ],
  savingsPots: [
    { id: "pot1", name: "Dana Darurat", monthly: 500000, target: 35000000, saved: 32500000, walletId: "gotrade" },
    { id: "pot2", name: "Pos Kos (3 Bln)", monthly: 600000, target: 1800000, saved: 663000, walletId: "saqu", fixedCostId: "fc_kos" },
    { id: "pot3", name: "Setup & Wishlist", monthly: 400000, target: 3000000, saved: 1776738, walletId: "saqu_wishlist" },
  ],
  debts: [
    { id: "d1", type: "piutang", person: "Ganis", amount: 16000, note: "Talangan makan", status: "open", createdAt: "2026-12-08T12:00:00+07:00" },
    { id: "d2", type: "utang", person: "Andani", amount: 141300, note: "Titip belanja", status: "open", createdAt: "2026-12-09T18:00:00+07:00" },
  ],
  installments: [
    {
      id: "inst1",
      person: "Andani",
      label: "Cicilan Andani",
      totalAmount: 10000000,
      monthlyAmount: 1000000,
      paidAmount: 1000000,
      paidCount: 1,
      totalMonths: 10,
      dueDay: 27,
      nextDueDate: "2026-12-27",
      targetWalletId: "saqu_utama",
      status: "active",
    },
  ],
  wishlists: [
    { id: "w1", name: "Nemesis Coolingpad AX3", price: 633242, saved: 200000, priority: "medium", status: "planned", note: "Tunggu gajian" },
  ],
  paydayPlan: [
    { id: "pd1", label: "Pos Kos 3 Bulanan", type: "transfer", amount: 600000, fromWalletId: "bni", toWalletId: "saqu", note: "Sinking fund kos" },
    { id: "pd2", label: "Tabungan Utama", type: "transfer", amount: 1000000, fromWalletId: "bni", toWalletId: "saqu_utama", note: "Tabungan rutin" },
  ],
};

export function getDemoFinanceOverview(now: Date = new Date()): FinanceOverview {
  const { isoDate } = getWibParts(now);
  const demoTxs: DiabloTransaction[] = [
    {
      id: "tx_demo_1",
      type: "expense",
      amount: 15300,
      item: "Ayam Geprek + Es Teh",
      category: "Makan",
      intent: "NEED",
      walletId: "shopeepay",
      walletName: "ShopeePay",
      paymentMethod: "ShopeePay",
      notes: "",
      source: "telegram",
      timeKnown: true,
      createdAt: `${isoDate}T12:15:00+07:00`,
    },
    {
      id: "tx_demo_2",
      type: "expense",
      amount: 16000,
      item: "Kopi Susu Gula Aren",
      category: "Minuman",
      intent: "WANT",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      timeKnown: true,
      createdAt: `${isoDate}T09:10:00+07:00`,
    },
    {
      id: "tx_demo_3",
      type: "income",
      amount: 150000,
      item: "Refund Talangan",
      category: "Pemasukan",
      intent: "INCOME",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "",
      source: "telegram",
      timeKnown: true,
      createdAt: new Date(now.getTime() - DAY_MS).toISOString(),
    },
    {
      id: "tx_demo_4",
      type: "expense",
      amount: 100000,
      item: "Token Listrik PLN",
      category: "Tagihan",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "VA",
      notes: "",
      source: "web",
      timeKnown: true,
      createdAt: new Date(now.getTime() - 2 * DAY_MS).toISOString(),
    },
    {
      id: "tx_demo_5",
      type: "expense",
      amount: 60000,
      item: "Kuota Paket Data",
      category: "Tagihan",
      intent: "NEED",
      walletId: "shopeepay",
      walletName: "ShopeePay",
      paymentMethod: "ShopeePay",
      notes: "",
      source: "web",
      timeKnown: true,
      createdAt: new Date(now.getTime() - 4 * DAY_MS).toISOString(),
    },
  ];

  return buildFinanceOverview({
    isDemo: true,
    profile: DEMO_PROFILE_DATA,
    transactions: demoTxs,
    now,
  });
}

export const DEMO_FINANCE_OVERVIEW: FinanceOverview = getDemoFinanceOverview(
  new Date("2026-12-11T12:30:00+07:00")
);

// ============================================================================
// CSV Export (full Diablo sheet + backwards-compatible buildFinanceCsv)
// ============================================================================

function csvEscape(val: unknown): string {
  const s = String(val ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildPeriodCsv(report: CyclePeriodReport): string {
  const rows: string[] = [];
  const push = (...cols: unknown[]) => rows.push(cols.map(csvEscape).join(","));

  push("LAPORAN KEUANGAN CIEL & DIABLO FINANCE");
  push("Periode", report.period.label);
  push("Rentang Siklus", report.period.rangeLabel);
  push("Total Pemasukan", report.summary.totalIncome);
  push("Total Pengeluaran", report.summary.totalExpense);
  push("Arus Kas Bersih", report.summary.netCashflow);
  push("Rata-Rata Pengeluaran/Hari", report.summary.avgDailyExpense);
  push(
    "Kategori Paling Boros",
    report.categories[0] ? `${report.categories[0].category} (${report.categories[0].spent})` : "-"
  );
  push(
    "Jam Paling Boros",
    report.hourlyStats.peakSlot?.spent > 0
      ? `${report.hourlyStats.peakSlot.label} (${report.hourlyStats.peakSlot.hours})`
      : "-"
  );
  push("");

  push("RINGKASAN PER KATEGORI");
  push("Kategori", "Total (Rp)", "Jumlah Transaksi", "Persentase (%)");
  for (const c of report.categories) {
    push(c.category, c.spent, c.count, `${c.percent}%`);
  }
  push("");

  push("POLA JAM BELANJA");
  push("Slot Waktu", "Rentang Jam", "Total (Rp)", "Jumlah Transaksi", "Persentase (%)");
  for (const s of report.hourlyStats.slots) {
    push(s.label, s.hours, s.spent, s.count, `${s.percent}%`);
  }
  push("");

  push("DAFTAR TRANSAKSI");
  push("Tanggal WIB", "Jam WIB", "Tipe", "Item", "Kategori", "Status", "Sumber Dana", "Nominal (Rp)", "Catatan");
  for (const t of report.transactions) {
    const p = toWibParts(t.createdAt);
    const dateStr = `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.date).padStart(2, "0")}`;
    const timeStr =
      t.timeKnown === false
        ? "-"
        : `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
    const tipe = t.type === "income" ? "Pemasukan" : "Pengeluaran";
    push(
      dateStr,
      timeStr,
      tipe,
      t.item,
      t.category || "-",
      t.type === "income" ? "INCOME" : t.intent || "WANT",
      t.walletName || t.paymentMethod || "-",
      Number(t.amount) || 0,
      t.notes || ""
    );
  }

  return "\uFEFF" + rows.join("\r\n");
}

export function buildFinanceCsv(txs: DiabloTransaction[]): string {
  const header = "id,tanggal_wib,tipe,nominal,item,kategori,intent,dompet,metode";
  const rows = txs.map((t) => {
    const clean = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
    const dateStr = getWibParts(new Date(t.createdAt)).isoDate;
    return [t.id, dateStr, t.type, t.amount, clean(t.item), clean(t.category), t.intent, clean(t.walletName), clean(t.paymentMethod)].join(",");
  });
  return [header, ...rows].join("\n");
}

// ============================================================================
// Wallet Alias & Quick Log Text Parser
// ============================================================================

export function resolveWallet(wallets: DiabloWallet[] = [], query?: string | null): DiabloWallet | undefined {
  if (!query || wallets.length === 0) return undefined;
  const q = String(query).toLowerCase().trim();
  if (!q) return undefined;

  const exact = wallets.find((w) => w.id.toLowerCase() === q || w.name.toLowerCase() === q);
  if (exact) return exact;

  if (/\b(?:spaylater|shopee\s*paylater|paylater|spl|bnpl)\b/.test(q)) {
    return wallets.find((w) => w.id === "spaylater" || w.id === "later" || w.role === "credit" || w.name.toLowerCase().includes("paylater"));
  }
  if (/\b(?:shopeepay|shopee\s*pay|spay)\b/.test(q)) {
    return wallets.find((w) => w.id === "shopeepay" || (w.name.toLowerCase().includes("shopeepay") && w.role !== "credit"));
  }
  if (/\b(?:booster|saqu\s*booster)\b/.test(q)) {
    return wallets.find((w) => w.id.includes("booster") || w.name.toLowerCase().includes("booster"));
  }
  if (/\b(?:gotrade|darurat|invest|saham)\b/.test(q)) {
    return wallets.find((w) => w.id.includes("gotrade") || w.name.toLowerCase().includes("gotrade") || w.role === "emergency");
  }
  if (/\b(?:saqu\s*wishlist|saku\s*wishlist|wishlist)\b/.test(q)) {
    return wallets.find((w) => w.id === "saqu_wishlist" || w.name.toLowerCase().includes("wishlist"));
  }
  if (/\b(?:saqu\s*kos|pos\s*kos|saku\s*kos)\b/.test(q)) {
    return wallets.find((w) => w.id === "saqu" || w.name.toLowerCase().includes("pos kos"));
  }
  if (/\b(?:saqu\s*utama|bank\s*saqu|saqu|saku)\b/.test(q)) {
    return (
      wallets.find((w) => w.id === "saqu_utama" || w.name.toLowerCase().includes("utama")) ||
      wallets.find((w) => w.id === "saqu" || (w.name.toLowerCase().includes("saqu") && !w.name.toLowerCase().includes("booster")))
    );
  }
  if (/\b(?:bni|wondr)\b/.test(q)) {
    return wallets.find((w) => w.id === "bni" || w.name.toLowerCase().includes("bni"));
  }
  if (/\b(?:cash|tunai|dompet)\b/.test(q)) {
    return wallets.find((w) => w.id === "cash" || w.name.toLowerCase().includes("cash"));
  }
  if (/\bdana\b/.test(q)) {
    return wallets.find((w) => w.id === "dana" || w.name.toLowerCase().includes("dana"));
  }

  return wallets.find((w) => w.name.toLowerCase().includes(q) || q.includes(w.name.toLowerCase()));
}

export function parseFinanceQuickText(
  text: string,
  wallets: DiabloWallet[] = [],
  preferredWalletId?: string
): {
  type: "expense" | "income";
  amount: number;
  item: string;
  category: string;
  intent: DiabloTransaction["intent"];
  walletId: string;
  walletName: string;
} | null {
  const clean = text.trim();
  if (!clean) return null;

  let amount = 0;
  const jtMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/i);
  const kMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:k|rb|ribu)\b/i);
  const rpMatch = clean.match(/\b(\d{1,3}(?:\.\d{3})+|\d{4,})\b/);

  if (jtMatch) amount = Math.round(Number(jtMatch[1].replace(",", ".")) * 1_000_000);
  else if (kMatch) amount = Math.round(Number(kMatch[1].replace(",", ".")) * 1000);
  else if (rpMatch) amount = Math.round(Number(rpMatch[1].replace(/\./g, "")));

  if (!Number.isFinite(amount) || amount <= 0) return null;

  const lower = clean.toLowerCase();
  const isIncome =
    /\b(gaji|refund|dapet|dapat|masuk|bonus|bayaran|freelance|income|terima|setor)\b/i.test(lower);

  let intent: DiabloTransaction["intent"] = isIncome ? "INCOME" : "WANT";
  let category = isIncome ? "Pemasukan" : "Jajan & Kopi";
  if (!isIncome) {
    if (
      /\b(makan|nasi|ayam|telur|sarapan|siang|malam|kos|listrik|pln|token|kuota|pulsa|internet|bensin|pertamax|pertalite|tagihan|laundry|transport|ojol|grab|gojek|obat)\b/i.test(
        lower
      )
    ) {
      intent = "NEED";
      category = /\b(kos|listrik|pln|token|kuota|pulsa|internet|tagihan)\b/i.test(lower)
        ? "Tagihan"
        : /\b(bensin|pertamax|pertalite|transport|ojol|grab|gojek)\b/i.test(lower)
          ? "Transport"
          : "Makan Pokok";
    } else if (
      /\b(invest|investasi|saham|rdpu|etf|gotrade|emas|nabung|tabungan|reksadana|sinking|top\s*up\s*pos)\b/i.test(
        lower
      )
    ) {
      intent = "ASSET";
      category = "Investasi";
    } else if (/\b(kado|donasi|sedekah|traktir|gift|hadiah|amal)\b/i.test(lower)) {
      intent = "GIFT";
      category = "Berbagi";
    }
  }

  let matchedWallet: DiabloWallet | undefined;
  if (preferredWalletId) {
    matchedWallet = resolveWallet(wallets, preferredWalletId);
  }
  if (!matchedWallet) {
    const aliasChecks: Array<[RegExp, string]> = [
      [/\b(?:spaylater|paylater|later)\b/i, "spaylater"],
      [/\b(?:shopeepay|shopee\s*pay|spay)\b/i, "shopeepay"],
      [/\bsaqu\b/i, "saqu"],
      [/\bbni\b/i, "bni"],
      [/\b(?:cash|tunai)\b/i, "cash"],
      [/\bdana\b/i, "dana"],
    ];
    for (const [textRe, alias] of aliasChecks) {
      if (textRe.test(lower)) {
        matchedWallet = resolveWallet(wallets, alias);
        if (matchedWallet) break;
      }
    }
  }
  if (!matchedWallet) {
    matchedWallet = wallets.find(
      (w) => lower.includes(w.id.toLowerCase()) || lower.includes(w.name.toLowerCase())
    );
  }
  if (!matchedWallet) {
    matchedWallet = wallets.find((w) => w.role === "daily" && !w.locked) || wallets[0];
  }

  const strippedItem = clean
    .replace(/\b(?:pakai|via|lewat|pake|dari|masuk|ke)\s+[a-z0-9_.\s()-]+$/i, "")
    .replace(/\b(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|k|rb|ribu)?\b/gi, "")
    .replace(/\b\d{1,3}(?:\.\d{3})+\b/g, "")
    .replace(/\b(?:spaylater|paylater|shopeepay|shopee\s*pay|spay|saqu|bni|cash|tunai|dana)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    type: isIncome ? "income" : "expense",
    amount,
    item: strippedItem || clean.slice(0, 60),
    category,
    intent,
    walletId: matchedWallet?.id || "bni",
    walletName: matchedWallet?.name || "BNI",
  };
}

export function findTransactionAnomaly(
  transactions: DiabloTransaction[] = [],
  candidate: Partial<DiabloTransaction> = {}
) {
  const normItem = String(candidate?.item || "").trim().toLowerCase();
  const amt = Number(candidate?.amount) || 0;
  if (!normItem || amt <= 0 || (candidate?.type || "expense") === "income") return null;

  const refDate = new Date(candidate?.createdAt || Date.now());
  if (Number.isNaN(refDate.getTime())) return null;
  const refParts = toWibParts(refDate);
  const refDay = `${refParts.year}-${String(refParts.month + 1).padStart(2, "0")}-${String(refParts.date).padStart(2, "0")}`;

  for (const t of transactions || []) {
    if ((t?.type || "expense") === "income") continue;
    if (candidate?.id && t.id === candidate.id) continue;
    if (String(t.item || "").trim().toLowerCase() !== normItem) continue;
    if ((Number(t.amount) || 0) !== amt) continue;

    const td = new Date(t.createdAt || 0);
    if (Number.isNaN(td.getTime())) continue;
    const tParts = toWibParts(td);
    const tDay = `${tParts.year}-${String(tParts.month + 1).padStart(2, "0")}-${String(tParts.date).padStart(2, "0")}`;
    const sameHour = tDay === refDay && tParts.hour === refParts.hour;
    const withinOneHour = Math.abs(refDate.getTime() - td.getTime()) <= 3600_000;

    if (sameHour || withinOneHour) {
      return {
        existingId: t.id,
        item: t.item,
        amount: amt,
        walletName: t.walletName || t.paymentMethod || "-",
        hourLabel: `${String(tParts.hour).padStart(2, "0")}.${String(tParts.minute).padStart(2, "0")}`,
      };
    }
  }
  return null;
}

export function simulateWantSavings(
  audit: {
    period?: { daysElapsed?: number; totalDays?: number; daysRemaining?: number; isCurrent?: boolean };
    wallets?: { dailyNet?: number; liquidTotal?: number };
    pacing?: { projectedEndCycleSurplus?: number };
    wantSimulation?: { currentWantsTotal?: number; rokokInWantTotal?: number };
  },
  { cutPct = 50, rokokCutPct = null }: { cutPct?: number; rokokCutPct?: number | null } = {}
) {
  const safeCut = Math.min(100, Math.max(0, Number(cutPct) || 0));
  const safeRokokCut =
    rokokCutPct === null || rokokCutPct === undefined
      ? safeCut
      : Math.min(100, Math.max(0, Number(rokokCutPct) || 0));

  const wantsTotal = Number(audit?.wantSimulation?.currentWantsTotal) || 0;
  const rokokInWant = Number(audit?.wantSimulation?.rokokInWantTotal) || 0;
  const otherWants = Math.max(0, wantsTotal - rokokInWant);

  const daysElapsed = Math.max(1, Number(audit?.period?.daysElapsed) || 1);
  const totalDays = Math.max(1, Number(audit?.period?.totalDays) || 30);
  const daysRemaining = Math.max(0, Number(audit?.period?.daysRemaining) || 0);
  const remainingFullDays = Math.max(0, daysRemaining - 1);

  const savedSoFar = Math.round(rokokInWant * (safeRokokCut / 100)) + Math.round(otherWants * (safeCut / 100));
  const rokokPerDay = rokokInWant / daysElapsed;
  const otherPerDay = otherWants / daysElapsed;
  const savedForward = Math.round(
    (rokokPerDay * (safeRokokCut / 100) + otherPerDay * (safeCut / 100)) * remainingFullDays
  );
  const savedFullCycle = audit?.period?.isCurrent
    ? Math.round((rokokPerDay * (safeRokokCut / 100) + otherPerDay * (safeCut / 100)) * totalDays)
    : savedSoFar;

  const dailyNetNow = Number(audit?.wallets?.dailyNet) || 0;
  const projectedEndCycleSurplus = Number(audit?.pacing?.projectedEndCycleSurplus) || 0;
  const liquidTotal = Number(audit?.wallets?.liquidTotal) || 0;

  return {
    cutPct: safeCut,
    rokokCutPct: safeRokokCut,
    savedSoFar,
    savedForward,
    savedFullCycle,
    annualizedSaving: savedFullCycle * 12,
    newDailyNet: dailyNetNow + savedSoFar,
    newLiquidTotal: liquidTotal + savedSoFar,
    newProjectedSurplus: projectedEndCycleSurplus + savedFullCycle,
  };
}

export function computeMidMonthAudit(
  profile: Partial<FinanceOverview> = {},
  transactions: DiabloTransaction[] = [],
  periodKey: string | null = null,
  now: Date = new Date()
) {
  const report = computePeriodReport(profile, transactions, periodKey, now);
  const rokokBucket = VARIABLE_BUCKETS.find((b) => b.key === "rokok");
  const rokokRe = rokokBucket?.re || /\brokok\b/i;

  const wallets = Array.isArray(profile?.wallets) ? profile.wallets : [];
  const dailyWallets = wallets.filter((w) => w.role === "daily");
  const creditWallets = wallets.filter((w) => w.role === "credit");
  const savingWallets = wallets.filter((w) => w.role === "saving");
  const emergencyWallets = wallets.filter((w) => w.locked || w.role === "emergency");
  const hasDailyWallets = dailyWallets.length > 0;

  const dailyGross = dailyWallets.reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const creditDebtTotal = creditWallets.reduce(
    (a, w) => a + Math.abs(Math.min(0, Number(w.balance) || 0)),
    0
  );
  const savingTotal = savingWallets.reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const emergencyTotal = emergencyWallets.reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const liquidGross = dailyGross + savingTotal;
  const liquidTotal = liquidGross - creditDebtTotal;
  const netWorthTotal = liquidTotal + emergencyTotal;

  const { totalSavings: netSavingsMonthly } = computeNetMonthlySavings(
    profile?.fixedCosts,
    profile?.savingsPots
  );
  const dailyNet = hasDailyWallets
    ? dailyGross - creditDebtTotal
    : report.summary.expectedIncome -
      report.summary.fixedTotal -
      netSavingsMonthly +
      report.summary.totalIncome -
      report.summary.totalExpense;

  const wibNow = toWibParts(now);
  const todayKey = `${wibNow.year}-${String(wibNow.month + 1).padStart(2, "0")}-${String(wibNow.date).padStart(2, "0")}`;
  const startOfToday = startOfWibDay(now);
  const expenses = report.transactions.filter((t) => (t.type || "expense") !== "income");
  const dailyIds = new Set([...dailyWallets.map((w) => w.id), ...creditWallets.map((w) => w.id)]);
  const dailyExpenses = hasDailyWallets
    ? expenses.filter((t) => !t.walletId || dailyIds.has(t.walletId))
    : expenses;

  const todayAllExpenses = report.period.isCurrent
    ? dailyExpenses.filter((t) => new Date(t.createdAt) >= startOfToday)
    : [];
  const todaySpent = todayAllExpenses
    .filter((t) => !isNonDailyQuotaExcluded(t))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const daysElapsed = Math.max(1, report.period.daysElapsed);
  const daysRemaining = Math.max(0, report.period.daysRemaining);
  const totalDays = Math.max(1, report.period.totalDays);
  const elapsedPct = Math.min(100, Math.round((daysElapsed / totalDays) * 100));

  const routineCycleSpent = dailyExpenses
    .filter((t) => !isNonDailyQuotaExcluded(t))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const avgDailyCycle = Math.round(routineCycleSpent / daysElapsed);
  const dailyBudget = report.period.isCurrent
    ? Math.max(0, Math.round((dailyNet + todaySpent) / Math.max(1, daysRemaining)))
    : 0;
  const todayRemaining = dailyBudget - todaySpent;
  const safeDailyFromTomorrow = report.period.isCurrent
    ? Math.max(0, Math.round(dailyNet / Math.max(1, daysRemaining)))
    : 0;
  const remainingFullDays = Math.max(0, daysRemaining - 1);
  const projectedEndCycleSurplus = report.period.isCurrent
    ? Math.round(dailyNet - avgDailyCycle * remainingFullDays)
    : report.summary.netCashflow;

  let pacingStatus: "HEMAT" | "ON_TRACK" | "BOROS" | "DEFISIT" = "ON_TRACK";
  if (dailyNet < 0) pacingStatus = "DEFISIT";
  else if (projectedEndCycleSurplus < 0 || report.intents.wantsPercent > 30) pacingStatus = "BOROS";
  else if (report.intents.wantsPercent <= 20 && projectedEndCycleSurplus > 0) pacingStatus = "HEMAT";

  const openDebts = (profile?.debts || []).filter((d) => d.status !== "paid");
  const openUtang = openDebts.filter((d) => d.type === "utang");
  const openPiutang = openDebts.filter((d) => d.type === "piutang");
  const openUtangTotal = openUtang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const openPiutangTotal = openPiutang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const unknownDebtsCount = openDebts.filter((d) => d.amount === null || d.amount === undefined).length;
  const netDebtPosition = openPiutangTotal - openUtangTotal;
  const liquidNetAfterDebts = liquidTotal + netDebtPosition;
  const dailyNetAfterDebts = dailyNet + netDebtPosition;

  const debtPersonGroups = new Map<string, DiabloDebt[]>();
  for (const d of openDebts) {
    if (d.amount === null || Number(d.amount) <= 0) continue;
    const key = String(d.person || "").toLowerCase().trim();
    if (!key) continue;
    const list = debtPersonGroups.get(key) || [];
    list.push(d);
    debtPersonGroups.set(key, list);
  }
  const canSimplifyDebts = Array.from(debtPersonGroups.values()).some(
    (list) => (list.some((x) => x.type === "utang") && list.some((x) => x.type === "piutang")) || list.length > 1
  );

  const cycleStartDate = new Date(report.period.startIso);
  const unpaidBills = (profile?.fixedCosts || [])
    .filter((fc) => Number(fc.amount) > 0 && (!fc.activeFrom || todayKey >= fc.activeFrom))
    .filter((fc) => {
      const paidDate = fc.lastPaidAt ? new Date(fc.lastPaidAt) : null;
      return !(paidDate && !Number.isNaN(paidDate.getTime()) && paidDate >= cycleStartDate);
    })
    .map((fc) => ({
      id: fc.id,
      name: fc.name,
      amount: fc.isSinkingFund && (fc.cycleMonths || 1) > 1 ? fc.amount * fc.cycleMonths : fc.amount,
      monthlyAmount: Number(fc.amount) || 0,
      nextDueDate: fc.nextDueDate || "",
      dueDay: fc.dueDay || null,
    }));

  const activeInstallments = (profile?.installments || [])
    .filter((it) => it.status !== "paid")
    .map((it) => ({
      ...it,
      remaining: Math.max(0, (Number(it.totalAmount) || 0) - (Number(it.paidAmount) || 0)),
    }))
    .filter((it) => it.remaining > 0);

  // Rokok
  const rokokItems = expenses.filter((t) => rokokRe.test(`${t.item || ""} ${t.notes || ""}`));
  const rokokTotal = rokokItems.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const rokokInWantTotal = rokokItems
    .filter((t) => String(t.intent || "WANT").toUpperCase() === "WANT")
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const rokokCount = rokokItems.length;
  const rokokAvgPerTx = rokokCount > 0 ? Math.round(rokokTotal / rokokCount) : 0;
  const rokokAvgPerDay = Math.round(rokokTotal / daysElapsed);
  const rokokProjectedCycle = report.period.isCurrent
    ? Math.round((rokokTotal / daysElapsed) * totalDays)
    : rokokTotal;

  const prevBounds = getEffectiveCycleBounds(
    getPreviousPeriodKey(report.period.key),
    profile?.paydayDate || 25,
    transactions,
    Number(profile?.monthlyIncome) || 0,
    now
  );
  const prevTotalDays = Math.max(1, Math.round((prevBounds.end.getTime() - prevBounds.start.getTime()) / DAY_MS));
  const prevSameWindowEnd = new Date(
    Math.min(prevBounds.end.getTime(), prevBounds.start.getTime() + daysElapsed * DAY_MS)
  );
  const prevAllExpenses = (transactions || []).filter((t) => {
    if ((t?.type || "expense") === "income") return false;
    const d = new Date(t?.createdAt);
    return !Number.isNaN(d.getTime()) && d >= prevBounds.start && d < prevBounds.end;
  });
  const prevSameWindowExpenses = prevAllExpenses.filter((t) => new Date(t.createdAt) < prevSameWindowEnd);
  const prevRokokTotal = prevAllExpenses
    .filter((t) => rokokRe.test(`${t.item || ""} ${t.notes || ""}`))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const rokokAudit = {
    total: rokokTotal,
    count: rokokCount,
    avgPerTx: rokokAvgPerTx,
    avgPerDay: rokokAvgPerDay,
    projectedCycleTotal: rokokProjectedCycle,
    annualizedTotal: rokokProjectedCycle * 12,
    percentOfExpense:
      report.summary.totalExpense > 0 ? Math.round((rokokTotal / report.summary.totalExpense) * 100) : 0,
    percentOfWants:
      report.intents.wantsTotal > 0 ? Math.round((rokokTotal / report.intents.wantsTotal) * 100) : 0,
    prevTotal: prevRokokTotal,
    diffVsPrev: prevRokokTotal > 0 ? rokokTotal - prevRokokTotal : 0,
    save50Cycle: Math.round(rokokProjectedCycle * 0.5),
    save100Cycle: rokokProjectedCycle,
    items: rokokItems,
  };

  // Kopi & Repetitif
  const kopiItems = expenses.filter((t) => COFFEE_ONLY_RE.test(`${t.item || ""} ${t.notes || ""}`));
  const kopiOnlyTotal = kopiItems.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const kopiCount = kopiItems.length;
  const kopiAudit = {
    total: kopiOnlyTotal,
    count: kopiCount,
    avgPerTx: kopiCount > 0 ? Math.round(kopiOnlyTotal / kopiCount) : 0,
    percentOfExpense:
      report.summary.totalExpense > 0 ? Math.round((kopiOnlyTotal / report.summary.totalExpense) * 100) : 0,
    percentOfWants:
      report.intents.wantsTotal > 0 ? Math.round((kopiOnlyTotal / report.intents.wantsTotal) * 100) : 0,
    projectedCycleTotal: report.period.isCurrent
      ? Math.round((kopiOnlyTotal / daysElapsed) * totalDays)
      : kopiOnlyTotal,
  };

  const repMap = new Map<string, { key: string; label: string; count: number; total: number; category: string }>();
  for (const t of expenses) {
    const rawItem = String(t.item || "").trim();
    const norm = rawItem.toLowerCase();
    if (!norm) continue;
    const amt = Number(t.amount) || 0;
    if (!repMap.has(norm)) {
      repMap.set(norm, {
        key: norm,
        label: rawItem.charAt(0).toUpperCase() + rawItem.slice(1),
        count: 0,
        total: 0,
        category: t.category || "Lainnya",
      });
    }
    const row = repMap.get(norm)!;
    row.count += 1;
    row.total += amt;
  }
  const mostRepetitive = Array.from(repMap.values())
    .sort((a, b) => b.count - a.count || b.total - a.total)
    .slice(0, 5)
    .map((r) => ({
      ...r,
      avgPerTx: Math.round(r.total / r.count),
      percentOfExpense:
        report.summary.totalExpense > 0 ? Math.round((r.total / report.summary.totalExpense) * 100) : 0,
      percentOfWants:
        report.intents.wantsTotal > 0 ? Math.round((r.total / report.intents.wantsTotal) * 100) : 0,
    }));

  // Banding Bulan Lalu (Same-Window tgl 25-14 & Rata-rata Makan)
  const sumCat = (arr: DiabloTransaction[], catName: string) =>
    arr.filter((t) => t.category === catName).reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const sumMatch = (arr: DiabloTransaction[], re: RegExp) =>
    arr.filter((t) => re.test(`${t.item || ""} ${t.notes || ""}`)).reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const sumWant = (arr: DiabloTransaction[]) =>
    arr.filter((t) => String(t.intent || "WANT").toUpperCase() === "WANT").reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const sumAll = (arr: DiabloTransaction[]) => arr.reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const currMakanTotal = sumCat(expenses, "Makan Pokok");
  const prevWinMakanTotal = sumCat(prevSameWindowExpenses, "Makan Pokok");
  const prevFullMakanTotal = sumCat(prevAllExpenses, "Makan Pokok");
  const currMakanDaily = Math.round(currMakanTotal / daysElapsed);
  const prevWinMakanDaily = Math.round(prevWinMakanTotal / daysElapsed);
  const prevFullMakanDaily = Math.round(prevFullMakanTotal / prevTotalDays);
  const makanDiffWinPct =
    prevWinMakanTotal > 0 ? Math.round(((currMakanTotal - prevWinMakanTotal) / prevWinMakanTotal) * 100) : 0;
  const makanDiffFullAvgPct =
    prevFullMakanDaily > 0 ? Math.round(((currMakanDaily - prevFullMakanDaily) / prevFullMakanDaily) * 100) : 0;

  const prevStartP = toWibParts(prevBounds.start);
  const prevWinEndP = toWibParts(new Date(prevSameWindowEnd.getTime() - 1));
  const prevWindowRangeLabel = `${prevStartP.date} ${SHORT_MONTHS[prevStartP.month]} - ${prevWinEndP.date} ${SHORT_MONTHS[prevWinEndP.month]}`;

  const makeCompareRow = (key: string, label: string, current: number, prevWindow: number, prevFull: number) => {
    const diffWindow = current - prevWindow;
    const diffWindowPct = prevWindow > 0 ? Math.round((diffWindow / prevWindow) * 100) : 0;
    const pctOfPrevFull = prevFull > 0 ? Math.round((current / prevFull) * 100) : 0;
    return { key, label, current, prevWindow, prevFull, diffWindow, diffWindowPct, pctOfPrevFull };
  };

  const prevCycleComparison = {
    hasPrevData: prevAllExpenses.length > 0,
    prevLabel: prevBounds.shortLabel,
    prevWindowRangeLabel,
    daysCompared: daysElapsed,
    prevTotalDays,
    makan: {
      currentTotal: currMakanTotal,
      currentDailyAvg: currMakanDaily,
      prevWindowTotal: prevWinMakanTotal,
      prevWindowDailyAvg: prevWinMakanDaily,
      prevFullTotal: prevFullMakanTotal,
      prevFullDailyAvg: prevFullMakanDaily,
      diffWinPct: makanDiffWinPct,
      diffFullAvgPct: makanDiffFullAvgPct,
      isAbovePrevAvg: prevFullMakanDaily > 0 ? currMakanDaily > prevFullMakanDaily : false,
      projectedCycleMakan: report.period.isCurrent ? Math.round(currMakanDaily * totalDays) : currMakanTotal,
    },
    rows: [
      makeCompareRow("total", "Total Pengeluaran", sumAll(expenses), sumAll(prevSameWindowExpenses), sumAll(prevAllExpenses)),
      makeCompareRow("makan", "Makan Pokok", currMakanTotal, prevWinMakanTotal, prevFullMakanTotal),
      makeCompareRow("kopi", "Kopi", kopiOnlyTotal, sumMatch(prevSameWindowExpenses, COFFEE_ONLY_RE), sumMatch(prevAllExpenses, COFFEE_ONLY_RE)),
      makeCompareRow("rokok", "Rokok", rokokTotal, sumMatch(prevSameWindowExpenses, rokokRe), prevRokokTotal),
      makeCompareRow("want", "Total WANT", report.intents.wantsTotal, sumWant(prevSameWindowExpenses), sumWant(prevAllExpenses)),
    ],
  };

  // WANT simulation
  const wantExpenses = expenses.filter((t) => String(t.intent || "WANT").toUpperCase() === "WANT");
  let kopiTotal = 0;
  let kopiDrinkCount = 0;
  let jajanTotal = 0;
  let jajanCount = 0;
  let belanjaHiburanTotal = 0;
  let belanjaHiburanCount = 0;

  for (const t of wantExpenses) {
    const amt = Number(t.amount) || 0;
    const hay = `${t.item || ""} ${t.notes || ""}`;
    if (rokokRe.test(hay)) continue;
    if (COFFEE_DRINK_RE.test(hay)) {
      kopiTotal += amt;
      kopiDrinkCount += 1;
    } else if ((t.category || "") === "Jajan & Kopi") {
      jajanTotal += amt;
      jajanCount += 1;
    } else {
      belanjaHiburanTotal += amt;
      belanjaHiburanCount += 1;
    }
  }

  const wantsTotal = report.intents.wantsTotal;
  const projectedCycleWants = report.period.isCurrent
    ? Math.round((wantsTotal / daysElapsed) * totalDays)
    : wantsTotal;

  const baseAuditForSim = {
    period: report.period,
    wallets: { dailyNet, liquidTotal },
    pacing: { projectedEndCycleSurplus },
    wantSimulation: { currentWantsTotal: wantsTotal, rokokInWantTotal },
  };

  const wantSimulation = {
    currentWantsTotal: wantsTotal,
    rokokInWantTotal,
    projectedCycleWants,
    wantsPercent: report.intents.wantsPercent,
    annualizedWants: projectedCycleWants * 12,
    breakdown: [
      { key: "rokok", label: "Rokok", total: rokokInWantTotal, count: rokokCount },
      { key: "kopi", label: "Kopi & Minuman", total: kopiTotal, count: kopiDrinkCount },
      { key: "jajan", label: "Jajan & Snack", total: jajanTotal, count: jajanCount },
      { key: "belanja", label: "Belanja & Hiburan", total: belanjaHiburanTotal, count: belanjaHiburanCount },
    ].filter((x) => x.total > 0 || x.key === "rokok"),
    scenarios: [
      {
        key: "cut_30",
        label: "Rem Santai (-30% WANT)",
        description: "Kurangi jajan, kopi, dan rokok sekitar sepertiga.",
        ...simulateWantSavings(baseAuditForSim, { cutPct: 30 }),
      },
      {
        key: "cut_50",
        label: "Rem Disiplin (-50% WANT)",
        description: "Pangkas separuh pengeluaran WANT.",
        ...simulateWantSavings(baseAuditForSim, { cutPct: 50 }),
      },
      {
        key: "stop_rokok_rem_50",
        label: "Stop Rokok + Rem WANT Lain 50%",
        description: "Nol rokok, kopi & jajan dikurangi setengah.",
        ...simulateWantSavings(baseAuditForSim, { cutPct: 50, rokokCutPct: 100 }),
      },
    ],
  };

  // Duplicate & Same-Hour Anomaly Detector
  const dupGroups = new Map<string, DiabloTransaction[]>();
  for (const t of expenses) {
    const tp = toWibParts(t.createdAt || now);
    const dk = `${tp.year}-${String(tp.month + 1).padStart(2, "0")}-${String(tp.date).padStart(2, "0")}`;
    const normItem = String(t.item || "").trim().toLowerCase();
    const amt = Number(t.amount) || 0;
    if (!normItem || amt <= 0) continue;
    const sig = `${dk}|${normItem}|${amt}`;
    if (!dupGroups.has(sig)) dupGroups.set(sig, []);
    dupGroups.get(sig)!.push(t);
  }
  const possibleDuplicates = Array.from(dupGroups.values())
    .filter((arr) => arr.length > 1)
    .map((arr) => {
      const sorted = [...arr].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const first = sorted[0];
      const p = toWibParts(first.createdAt || now);
      let sameHour = false;
      for (let i = 1; i < sorted.length; i++) {
        const prevD = new Date(sorted[i - 1].createdAt);
        const curD = new Date(sorted[i].createdAt);
        const prevP = toWibParts(prevD);
        const curP = toWibParts(curD);
        if (prevP.hour === curP.hour || Math.abs(curD.getTime() - prevD.getTime()) <= 3600_000) {
          sameHour = true;
          break;
        }
      }
      return {
        item: first.item,
        amount: Number(first.amount) || 0,
        walletId: first.walletId || "",
        walletName: first.walletName || first.paymentMethod || "-",
        dateLabel: `${p.date} ${SHORT_MONTHS[p.month]}`,
        hourLabel: `${String(p.hour).padStart(2, "0")}.${String(p.minute).padStart(2, "0")}`,
        sameHour,
        severity: sameHour ? "HIGH" : "MEDIUM",
        count: sorted.length,
        extraAmount: (sorted.length - 1) * (Number(first.amount) || 0),
        ids: sorted.map((x) => x.id),
      };
    });
  const anomalyDuplicates = possibleDuplicates.filter((d) => d.sameHour);

  const unassignedWalletCount = report.transactions.filter((t) => !t.walletId).length;
  const untimedCount = report.transactions.filter((t) => t.timeKnown === false).length;

  const snapshots = Array.isArray(profile?.auditSnapshots) ? profile.auditSnapshots : [];
  const lastSnapshot = snapshots.find((s) => s.periodKey === report.period.key) || snapshots[0] || null;
  const lastAuditMs = profile?.lastAuditAt ? new Date(profile.lastAuditAt).getTime() : NaN;
  let syncedRecently = false;
  if (!Number.isNaN(lastAuditMs)) {
    const la = toWibParts(new Date(lastAuditMs));
    const laKey = `${la.year}-${String(la.month + 1).padStart(2, "0")}-${String(la.date).padStart(2, "0")}`;
    syncedRecently = laKey === todayKey || now.getTime() - lastAuditMs <= 48 * 3600_000;
  }

  const preAuditSteps = [
    {
      id: "sync_wallets",
      label: "Sync Saldo Semua Dompet",
      done: syncedRecently,
      detail: syncedRecently
        ? `Terakhir sync ${todayKey}`
        : "Cocokkan saldo BNI, Cash, ShopeePay, SPayLater & Saqu dengan angka real HP.",
    },
    {
      id: "settle_debts",
      label: "Bereskan Utang & Piutang",
      done: openUtang.length === 0 && unknownDebtsCount === 0,
      detail:
        openUtang.length === 0 && openPiutang.length === 0
          ? "Semua utang & piutang bersih."
          : `Utang ${formatRupiah(openUtangTotal)} (${openUtang.length}) · Piutang ${formatRupiah(openPiutangTotal)} (${openPiutang.length})`,
    },
    {
      id: "check_paylater",
      label: "Cek Tagihan SPayLater",
      done: creditDebtTotal === 0,
      detail:
        creditDebtTotal === 0
          ? "SPayLater Rp 0 (Lunas)."
          : `Tagihan berjalan ${formatRupiah(creditDebtTotal)} (memotong dana harian bersih).`,
    },
  ];

  return {
    period: report.period,
    todayKey,
    summary: report.summary,
    intents: report.intents,
    categories: report.categories,
    topExpenses: report.topExpenses,
    variableBreakdown: report.variableBreakdown,
    comparison: report.comparison,
    pacing: {
      daysElapsed,
      daysRemaining,
      totalDays,
      elapsedPct,
      avgDailyCycle,
      dailyBudget,
      todaySpent,
      todayRemaining,
      safeDailyFromTomorrow,
      projectedEndCycleSurplus,
      pacingStatus,
    },
    wallets: {
      dailyGross,
      creditDebtTotal,
      dailyNet,
      savingTotal,
      liquidGross,
      liquidTotal,
      emergencyTotal,
      netWorthTotal,
      dailyWallets,
      creditWallets,
      savingWallets,
      emergencyWallets,
    },
    obligations: {
      openUtang,
      openPiutang,
      openUtangTotal,
      openPiutangTotal,
      unknownDebtsCount,
      netDebtPosition,
      liquidNetAfterDebts,
      dailyNetAfterDebts,
      canSimplifyDebts,
      unpaidBills,
      activeInstallments,
    },
    rokokAudit,
    kopiAudit,
    mostRepetitive,
    prevCycleComparison,
    wantSimulation,
    integrity: {
      possibleDuplicates,
      anomalyDuplicates,
      duplicateExtraTotal: possibleDuplicates.reduce((a, d) => a + d.extraAmount, 0),
      unassignedWalletCount,
      untimedCount,
      lastSnapshot,
    },
    preAuditChecklist: {
      syncedRecently,
      lastAuditAt: profile?.lastAuditAt || "",
      isReady: syncedRecently && openUtang.length === 0 && unknownDebtsCount === 0,
      steps: preAuditSteps,
    },
    transactions: report.transactions,
  };
}

export type MidMonthAuditReport = ReturnType<typeof computeMidMonthAudit>;

export interface AuditDiffItem {
  walletId: string;
  walletName: string;
  role: DiabloWallet["role"];
  recorded: number;
  actual: number;
  diff: number;
  status: "KLOP" | "SURPLUS" | "MINUS";
}

export function computeAuditDiff(
  wallets: DiabloWallet[],
  reportedList: Array<{ walletId?: string; name?: string; actualBalance: number }> = []
): { items: AuditDiffItem[]; totalDiff: number } {
  const items: AuditDiffItem[] = [];
  for (const r of reportedList) {
    const w = resolveWallet(wallets, r.walletId || r.name);
    if (!w) continue;
    const actual = Math.round(Number(r.actualBalance) || 0);
    const recorded = Number(w.balance) || 0;
    const diff = actual - recorded;
    items.push({
      walletId: w.id,
      walletName: w.name,
      role: w.role,
      recorded,
      actual,
      diff,
      status: diff === 0 ? "KLOP" : diff > 0 ? "SURPLUS" : "MINUS",
    });
  }
  return { items, totalDiff: items.reduce((a, x) => a + x.diff, 0) };
}

function compactAmtShort(n: number): string {
  const abs = Math.abs(Math.round(Number(n) || 0));
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, "").replace(".", ",")}jt`;
  }
  if (abs >= 1_000) return `${Math.round(abs / 1_000)}rb`;
  return String(abs);
}

export function buildPeriodTelegramReport(report: CyclePeriodReport, webUrl = "") {
  const s = report.summary;
  const i = report.intents;
  const topCats = report.categories
    .slice(0, 3)
    .map((c, idx) => `${idx + 1}. *${c.category}*: ${formatRupiah(c.spent)} (${c.percent}%)`)
    .join("\n");
  const topItems = report.topExpenses
    .slice(0, 3)
    .map((t, idx) => `${idx + 1}. *${t.item}*: ${formatRupiah(t.amount)} _(${t.walletName || t.category})_`)
    .join("\n");

  const deltaLine = report.comparison
    ? `\n• vs ${report.comparison.prevLabel}: *${report.comparison.diff > 0 ? "+" : ""}${report.comparison.diffPercent}%* (${report.comparison.diff >= 0 ? "+" : "-"}${formatRupiah(Math.abs(report.comparison.diff))})`
    : "";

  const netSign = s.netCashflow >= 0 ? "+" : "-";
  const peakSlot = report.hourlyStats.peakSlot;
  const peakSlotLine =
    peakSlot && peakSlot.spent > 0
      ? `⏰ *Jam Paling Boros:* ${peakSlot.label} (${peakSlot.hours}) — *${formatRupiah(peakSlot.spent)}* (${peakSlot.percent}%)`
      : "";
  const peakDayLine = report.peakDay
    ? `📅 *Hari Terboros:* ${report.peakDay.label} — *${formatRupiah(report.peakDay.expense)}*`
    : "";
  const mainInsight = report.insights[0] ? `\n\n💡 _${report.insights[0]}_` : "";

  const text =
    `📊 *Laporan ${report.period.label}*\n` +
    `🗓️ _${report.period.rangeLabel}_\n\n` +
    `💰 *Ringkasan Arus Kas (${s.txCount} transaksi)*\n` +
    `• Pemasukan: *+${formatRupiah(s.totalIncome)}*\n` +
    `• Pengeluaran: *${formatRupiah(s.totalExpense)}*\n` +
    `• Arus Kas Bersih: *${netSign}${formatRupiah(Math.abs(s.netCashflow))}*\n` +
    `• Rata-rata/Hari: *${formatRupiah(s.avgDailyExpense)}*` +
    deltaLine +
    `\n\n🎯 *Komposisi Pengeluaran*\n` +
    `• NEED: *${i.needsPercent}%* (${formatRupiah(i.needsTotal)})\n` +
    `• WANT: *${i.wantsPercent}%* (${formatRupiah(i.wantsTotal)})\n` +
    (i.giftsTotal > 0 ? `• GIFT: *${i.giftsPercent}%* (${formatRupiah(i.giftsTotal)})\n` : "") +
    (i.assetsTotal > 0 ? `• ASSET: *${i.assetsPercent}%* (${formatRupiah(i.assetsTotal)})\n` : "") +
    `\n🔥 *Top Kategori Boros:*\n${topCats || "• _Belum ada pengeluaran._"}` +
    (peakSlotLine || peakDayLine ? `\n\n${[peakSlotLine, peakDayLine].filter(Boolean).join("\n")}` : "") +
    (topItems ? `\n\n💸 *Pengeluaran Terbesar:*\n${topItems}` : "") +
    mainInsight;

  const replyMarkup = webUrl
    ? { inline_keyboard: [[{ text: "📊 Buka Laporan & Download Sheet", url: webUrl }]] }
    : undefined;

  return { text, replyMarkup };
}

export function buildMidMonthTelegramReport(audit: MidMonthAuditReport, webUrl = "") {
  const s = audit.summary;
  const p = audit.pacing;
  const w = audit.wallets;
  const ob = audit.obligations;
  const r = audit.rokokAudit;
  const k = audit.kopiAudit;
  const ws = audit.wantSimulation;
  const cmp = audit.prevCycleComparison;

  const cut50 = ws.scenarios.find((x) => x.key === "cut_50") || ws.scenarios[0];
  const stopRokok = ws.scenarios.find((x) => x.key === "stop_rokok_rem_50");

  const statusBadge =
    p.pacingStatus === "HEMAT"
      ? "🟢 Hemat"
      : p.pacingStatus === "ON_TRACK"
        ? "🔵 Terkendali"
        : p.pacingStatus === "BOROS"
          ? "🟡 Waspada Boros"
          : "🔴 Defisit Harian";

  const debtLines: string[] = [];
  for (const d of ob.openUtang || []) {
    debtLines.push(`• Utang ke *${d.person}*: *${d.amount === null ? "?" : formatRupiah(d.amount)}*`);
  }
  for (const d of ob.openPiutang || []) {
    debtLines.push(`• Piutang *${d.person}*: *${d.amount === null ? "?" : formatRupiah(d.amount)}*`);
  }

  const topExp = audit.topExpenses[0];
  const topRep = (audit.mostRepetitive || [])[0];
  const makanCmp = cmp?.makan;
  const makanCmpText =
    cmp?.hasPrevData && makanCmp
      ? `• Makan Pokok: *${formatRupiah(makanCmp.currentTotal)}* (${formatRupiah(makanCmp.currentDailyAvg)}/hr) — ` +
        (makanCmp.isAbovePrevAvg
          ? `*di atas* rata-rata ${cmp.prevLabel} (${formatRupiah(makanCmp.prevFullDailyAvg)}/hr)`
          : `*aman di bawah* rata-rata ${cmp.prevLabel} (${formatRupiah(makanCmp.prevFullDailyAvg)}/hr)`) +
        `\n  ↳ Periode sama ${cmp.prevWindowRangeLabel}: ${formatRupiah(makanCmp.prevWindowTotal)} (${makanCmp.diffWinPct >= 0 ? "+" : ""}${makanCmp.diffWinPct}%)`
      : "";

  const dupLine =
    audit.integrity.possibleDuplicates.length > 0
      ? `\n\n⚠️ *Anomali Duplikat (${audit.integrity.possibleDuplicates.length} item):*\n` +
        audit.integrity.possibleDuplicates
          .slice(0, 3)
          .map((d) => `• ${d.item} ${formatRupiah(d.amount)} (${d.count}x • ${d.dateLabel}${d.sameHour ? ` jam ${d.hourLabel}` : ""})`)
          .join("\n")
      : "";

  const text =
    `📑 *Mid-Month Audit — ${audit.period.shortLabel}*\n` +
    `🗓️ _Hari ${p.daysElapsed}/${p.totalDays} • Sisa ${p.daysRemaining} hr ke gajian_ • ${statusBadge}\n\n` +
    `💼 *Saldo & Utang*\n` +
    `• Dana Harian Bersih: *${formatRupiah(w.dailyNet)}* (Bruto ${formatRupiah(w.dailyGross)}${w.creditDebtTotal > 0 ? ` − SPayLater ${formatRupiah(w.creditDebtTotal)}` : ""})\n` +
    `• Likuid Bersih (+Tabungan): *${formatRupiah(w.liquidTotal)}*\n` +
    `• Kekayaan Bersih: *${formatRupiah(w.netWorthTotal)}*\n` +
    (debtLines.length > 0 ? `${debtLines.join("\n")}\n` : `• Utang & Piutang: *Lunas (Rp 0)*\n`) +
    `\n💸 *Arus Kas & Banding Bulan Lalu*\n` +
    `• Masuk: *+${formatRupiah(s.totalIncome)}* | Keluar: *${formatRupiah(s.totalExpense)}* (${formatRupiah(p.avgDailyCycle)}/hr)\n` +
    `• Jatah Sisa Siklus: *${formatRupiah(p.safeDailyFromTomorrow)}/hr*\n` +
    (makanCmpText ? `${makanCmpText}\n` : "") +
    `\n🔥 *Pengeluaran Utama*\n` +
    (topExp ? `• Paling Mahal: *${topExp.item}* — *${formatRupiah(topExp.amount)}*\n` : "") +
    (topRep ? `• Paling Repetitif: *${topRep.label}* (${topRep.count}x) — *${formatRupiah(topRep.total)}* (${topRep.percentOfExpense}% belanja)\n` : "") +
    (k && k.count > 0 ? `• Kopi: *${k.count}x* — *${formatRupiah(k.total)}* (${k.percentOfExpense}% total | ${k.percentOfWants}% WANT)\n` : "") +
    `• Rokok: *${r.count}x* — *${formatRupiah(r.total)}* (${r.percentOfExpense}% total | proyeksi ${formatRupiah(r.projectedCycleTotal)}/bln)\n\n` +
    `💡 *Simulasi Hemat WANT (${formatRupiah(ws.currentWantsTotal)} / ${ws.wantsPercent}%)*\n` +
    (cut50 ? `• Rem 50% WANT → hemat *${formatRupiah(cut50.savedSoFar)}* s/d kini (*${formatRupiah(cut50.savedFullCycle)}*/bln)\n` : "") +
    (stopRokok ? `• Stop Rokok + Rem Kopi/Jajan 50% → hemat *${formatRupiah(stopRokok.savedSoFar)}* (*${formatRupiah(stopRokok.savedFullCycle)}*/bln)` : "") +
    dupLine;

  const buttons: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [
    [{ text: "📄 Kirim File PDF Audit", callback_data: "midaudit_pdf" }],
  ];
  if (webUrl) {
    buttons.push([{ text: "📊 Buka Audit & Simulasi di Web", url: webUrl }]);
  }

  return { text, replyMarkup: { inline_keyboard: buttons } };
}

export function buildReminderTelegramMessage(
  ov: FinanceOverview,
  options: { onlyUrgent?: boolean } = {}
) {
  const { onlyUrgent = false } = options;
  const rem = ov.reminders;
  if (!rem) {
    return { text: "Tidak ada data reminder.", replyMarkup: undefined, hasContent: false };
  }

  const sections: string[] = [];
  const buttons: Array<Array<{ text: string; callback_data: string }>> = [];

  if (rem.isPayday) {
    const activeBills = rem.upcomingBills.filter((b) => b.urgency !== "INACTIVE" && b.amount > 0);
    const billLines = activeBills
      .map((b) => `  • ${b.name}: *${formatRupiah(b.amount)}*`)
      .join("\n");
    const paydayDayNum =
      ov.cycle?.isEarlyPayday && ov.cycle.earlyPaydayDay ? ov.cycle.earlyPaydayDay : ov.paydayDate || 25;
    sections.push(
      `🎉 *Hari Ini Gajian (Tgl ${paydayDayNum})!*\n` +
      `Sisihkan dulu kewajiban tetap *${formatRupiah(rem.monthlyFixedNeeded)}* sebelum belanja:\n${billLines}`
    );
  }

  if (rem.isPrePaydaySurplusCheck && rem.surplusDailyNow > 0) {
    sections.push(
      `✨ *Cek Surplus Akhir Siklus (Besok Gajian!)*\n` +
      `Sisa dana harian bersih: *+${formatRupiah(rem.surplusDailyNow)}*.\n` +
      `_Pertimbangkan pindahkan surplus ke Bank Saqu / Investasi setelah besok gajian._`
    );
  }

  const billsToShow = onlyUrgent
    ? rem.urgentBills
    : rem.upcomingBills.filter((b) => b.amount > 0 || b.urgency === "INACTIVE");

  if (billsToShow.length > 0) {
    const lines = billsToShow.map((b) => {
      const icon = b.urgency === "OVERDUE" ? "🚨" : b.urgency === "TODAY" ? "🔔" : b.urgency === "SOON" ? "⏰" : b.urgency === "INACTIVE" ? "💤" : "📅";
      const amt = b.dueAmount > 0 ? formatRupiah(b.dueAmount) : "Lunas";
      return `${icon} *${b.name}*: ${amt} _(${b.dueLabel}${b.nextDueDate ? ` • ${b.nextDueDate}` : ""})_`;
    });
    sections.push(`📌 *Tagihan Tetap & Jadwal:*\n${lines.join("\n")}`);

    for (const b of rem.urgentBills.slice(0, 3)) {
      const shortName = b.name.split("(")[0].trim().slice(0, 18);
      buttons.push([{ text: `✅ Sudah Bayar ${shortName}`, callback_data: `pay_bill:${b.id}` }]);
    }
  }

  if (rem.spayReminders.length > 0) {
    const spLines = rem.spayReminders
      .map((s) => `⚠️ *${s.name}*: belum lunas *${formatRupiah(s.unpaid)}*`)
      .join("\n");
    sections.push(`💳 *Tagihan PayLater Berjalan:*\n${spLines}`);
  }

  const debtsToShow = onlyUrgent ? rem.overdueDebts : rem.openDebts;
  if (debtsToShow.length > 0) {
    const dLines = debtsToShow.map((d) => {
      const icon = d.type === "utang" ? "🔴" : "🟢";
      const amtStr = d.amount === null ? "nominal ?" : `*${formatRupiah(d.amount)}*`;
      const ageStr = d.ageDays > 0 ? ` • ${d.ageDays} hari` : "";
      return `${icon} ${d.type === "utang" ? "Utang" : "Piutang"} *${d.person}*: ${amtStr}${ageStr}`;
    });
    sections.push(`🧾 *Utang & Piutang Belum Lunas (${debtsToShow.length}):*\n${dLines.join("\n")}`);

    for (const d of debtsToShow.slice(0, 3)) {
      buttons.push([
        { text: `✅ Lunas: ${d.person.slice(0, 14)}`, callback_data: `debt_lunas:${d.id}` },
      ]);
    }
  }

  const instToShow = onlyUrgent
    ? rem.urgentInstallments || []
    : rem.upcomingInstallments || [];
  if (instToShow.length > 0) {
    const iLines = instToShow.map((inst) => {
      const icon =
        inst.urgency === "OVERDUE"
          ? "🚨"
          : inst.urgency === "TODAY"
            ? "🔔"
            : inst.urgency === "SOON"
              ? "⏰"
              : "📆";
      const dueTxt = `${inst.dueLabel}${inst.nextDueDate ? ` • ${inst.nextDueDate}` : ""}`;
      const targetTxt = inst.targetWalletName ? ` → ${inst.targetWalletName}` : "";
      return (
        `${icon} *${inst.label || inst.person}* — *${formatRupiah(inst.monthlyAmount)}*\n` +
        `↳ ${inst.paidCount}/${inst.totalMonths} bln • Sisa ${formatRupiah(inst.remaining)}${targetTxt} • _${dueTxt}_`
      );
    });
    sections.push(`📆 *Piutang Cicilan Bulanan:*\n${iLines.join("\n")}`);

    for (const inst of (rem.urgentInstallments || []).slice(0, 3)) {
      const shortName = (inst.label || inst.person || "Cicilan").slice(0, 18);
      buttons.push([
        { text: `✅ Terima Cicilan ${shortName}`, callback_data: `inst_pay:${inst.id}` },
      ]);
    }
  }

  if (sections.length === 0) {
    return {
      text: `✨ *Semua Aman, ${resolveUserCall(ov.agent, ov.ownerName)}!*\nTidak ada tagihan jatuh tempo dekat maupun utang/piutang yang mendesak saat ini.`,
      replyMarkup: undefined,
      hasContent: false,
    };
  }

  const agentName = normalizeAgent(ov.agent).name;
  const title = onlyUrgent
    ? `🔔 *Pengingat Harian ${agentName} (${rem.todayKey})*`
    : `🔔 *Ringkasan Tagihan & Pengingat ${agentName}*`;

  return {
    text: `${title}\n\n${sections.join("\n\n")}`,
    replyMarkup: buttons.length > 0 ? { inline_keyboard: buttons } : undefined,
    hasContent: true,
  };
}

export function buildPaydayChecklistTelegramMessage(ov: FinanceOverview, webUrl = "") {
  const pc = ov.paydayChecklistComputed;
  if (!pc || !Array.isArray(pc.items) || pc.items.length === 0) {
    return {
      text: `Template checklist bagi gaji belum diatur ${resolveUserCall(ov.agent, ov.ownerName)}. Atur dulu di tab *Tabungan* web.`,
      replyMarkup: webUrl ? { inline_keyboard: [[{ text: "📋 Atur di Web", url: webUrl }]] } : undefined,
      hasContent: false,
    };
  }

  const lines = pc.items.map((it, idx) => {
    const icon = it.done ? "✅" : "⬜";
    const route =
      it.type === "transfer" && it.fromWalletName && it.toWalletName
        ? ` _(${it.fromWalletName} → ${it.toWalletName})_`
        : it.type === "bill" && it.fromWalletName
          ? ` _(${it.fromWalletName})_`
          : "";
    const noteStr = it.note ? `\n    ↳ _${it.note}_` : "";
    return `${idx + 1}. ${icon} *${it.label}*${route}: *${formatRupiah(it.amount)}*${noteStr}`;
  });

  const wishHint = pc.nearestWishlist
    ? `\n\n🛍️ *Wishlist Terdekat:* ${pc.nearestWishlist.name} (*${formatRupiah(pc.nearestWishlist.price)}*)`
    : "";

  const text =
    `💸 *Checklist Bagi Gaji (${pc.periodShort})*\n` +
    `🗓️ _${pc.periodRange}_ • Progres: *${pc.doneCount}/${pc.totalCount} selesai*\n\n` +
    `${lines.join("\n")}\n\n` +
    `──────────────\n` +
    `• Gaji Rutinan: *${formatRupiah(pc.monthlyIncome)}*\n` +
    `• Total Alokasi: *${formatRupiah(pc.totalPlanned)}*\n` +
    `• Sisa Dana Harian: *${formatRupiah(pc.remainingForDaily)}*\n` +
    `• Estimasi Harian: *~${formatRupiah(pc.dailyEstimate)}/hari*` +
    wishHint +
    `\n\n_Klik tombol di bawah setelah transfer di m-banking agar saldo dompet otomatis ikut tercatat:_`;

  const buttons: Array<Array<{ text: string; callback_data?: string; url?: string }>> = pc.items
    .filter((it) => !it.done)
    .slice(0, 6)
    .map((it) => [
      {
        text: `✅ ${it.label.slice(0, 22)} (${compactAmtShort(it.amount)})`,
        callback_data: `payday_done:${it.id}`,
      },
    ]);

  if (webUrl) {
    buttons.push([{ text: "📋 Buka Checklist di Web", url: webUrl }]);
  }

  return {
    text,
    replyMarkup: buttons.length > 0 ? { inline_keyboard: buttons } : undefined,
    hasContent: true,
  };
}

export function buildMidMonthPreAuditTelegramMessage(
  ov: FinanceOverview,
  audit: MidMonthAuditReport,
  webUrl = ""
) {
  const ob = audit.obligations;
  const pre = audit.preAuditChecklist;
  const w = audit.wallets;

  const stepLines = pre.steps.map(
    (st, idx) => `${idx + 1}. ${st.done ? "✅" : "⬜"} *${st.label}*\n    ↳ _${st.detail}_`
  );

  const walletPreview = (ov.wallets || [])
    .filter((x) => !x.locked)
    .slice(0, 6)
    .map((x) => `• ${x.name}: *${formatRupiah(x.balance)}*`)
    .join("\n");

  const debtItems = [...(ob.openUtang || []), ...(ob.openPiutang || [])];
  const debtListText =
    debtItems.length > 0
      ? `\n\n🧾 *Daftar Utang/Piutang Terbuka:*\n` +
        debtItems
          .slice(0, 6)
          .map(
            (d) =>
              `${d.type === "utang" ? "🔴 Utang" : "🟢 Piutang"} *${d.person}*: ${
                d.amount === null ? "_?_" : `*${formatRupiah(d.amount)}*`
              }`
          )
          .join("\n")
      : "";

  const text =
    `🗓️ *Checklist Pra-Audit Tanggal 14 (${audit.period.shortLabel})*\n` +
    `_${audit.period.rangeLabel} • Hari ke-${audit.pacing.daysElapsed}/${audit.pacing.totalDays}_\n\n` +
    `${stepLines.join("\n")}` +
    (walletPreview ? `\n\n💳 *Saldo Tercatat Saat Ini:*\n${walletPreview}` : "") +
    (w.creditDebtTotal > 0 ? `\n⚠️ Tagihan SPayLater: *${formatRupiah(w.creditDebtTotal)}*` : "") +
    debtListText +
    `\n\n💡 _Kirim \`audit bni ... cash ... spaylater ...\` untuk sync saldo, lalu klik tombol di bawah untuk menerbitkan Mid-Month Report + PDF._`;

  const buttons: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [];
  if (ob.canSimplifyDebts) {
    buttons.push([{ text: "⚖️ Impaskan Utang & Piutang", callback_data: "debt_simplify" }]);
  }
  for (const d of debtItems.filter((x) => (x.amount || 0) > 0).slice(0, 3)) {
    const prefix = d.type === "piutang" ? "💚 Terima:" : "🔻 Lunasi:";
    buttons.push([
      {
        text: `${prefix} ${String(d.person || "").slice(0, 14)} (${compactAmtShort(d.amount || 0)})`,
        callback_data: `debt_lunas:${d.id}`,
      },
    ]);
  }
  buttons.push([{ text: "📊 Terbitkan Mid-Month Report + PDF", callback_data: "midaudit_generate" }]);
  if (webUrl) {
    buttons.push([{ text: "🔍 Buka Audit & Sync di Web", url: webUrl }]);
  }

  return {
    text,
    replyMarkup: { inline_keyboard: buttons },
    hasContent: true,
  };
}

function walletPreviewPriority(w: DiabloWallet): number {
  const isLocked = Boolean(w.locked || w.role === "emergency");
  if (isLocked) return 4;
  if (w.role === "credit" && w.balance < 0) return 0;
  if (w.role === "daily") return 1;
  if (w.role === "saving") return 2;
  if (w.role === "credit") return 3;
  return 4;
}

export function toHomeFinanceSlice(ov: FinanceOverview): DashboardSnapshot["finance"] {
  const openNumericDebts = ov.debts.filter((d) => d.status !== "paid" && (d.amount || 0) > 0);
  const walletsPreview = [...ov.wallets]
    .sort((a, b) => walletPreviewPriority(a) - walletPreviewPriority(b))
    .map((w) => ({
      id: w.id,
      name: w.name,
      balance: w.balance,
      role: w.role,
      locked: Boolean(w.locked || w.role === "emergency"),
    }));

  return {
    safeToSpendDaily: ov.budget?.todayRemaining ?? ov.safeToSpendDaily,
    spentToday: ov.budget?.todaySpent ?? ov.spentToday,
    todayNonDailySpent: ov.budget?.todayNonDailySpent ?? 0,
    todayIncome: ov.budget?.todayIncome ?? 0,
    dailyQuota: ov.budget?.safeDailySpend ?? ov.dailyQuota,
    usedPct: ov.usedPct,
    remainingCycle: ov.budget?.remainingBudget ?? ov.remainingCycle,
    projectedEndCycleSurplus: ov.surplusSummary?.projectedEndCycleSurplus ?? 0,
    daysRemaining: ov.cycle?.daysRemaining ?? 0,
    paydayDate: ov.paydayDate,
    isEarlyPayday: Boolean(ov.cycle?.isEarlyPayday),
    earlyPaydayDay: ov.cycle?.earlyPaydayDay,
    liquidNet: ov.walletSummary?.liquidTotal ?? ov.liquidNet,
    creditDebtTotal: ov.budget?.creditDebtTotal ?? ov.walletSummary?.creditDebtTotal ?? 0,
    netDebtPosition: ov.debtsSummary?.netDebtPosition ?? 0,
    openDebtsCount: openNumericDebts.length,
    agentName: ov.agent?.name || "Diablo",
    agentReply: ov.agentReply,
    walletsPreview,
    paydayLabel: ov.cycleLabel,
    debtsSummary: openNumericDebts.slice(0, 3).map((d) => ({
      label: d.type === "piutang" ? `+${d.person}` : `-${d.person}`,
      amount: d.type === "piutang" ? Number(d.amount) || 0 : -(Number(d.amount) || 0),
    })),
  };
}
