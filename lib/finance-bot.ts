import { generateCielText } from "./ai/provider.ts";
import { createMagicLoginToken, resolveAppUrl } from "./auth.ts";
import {
  buildMidMonthPreAuditTelegramMessage,
  buildMidMonthTelegramReport,
  buildPaydayChecklistTelegramMessage,
  buildPeriodTelegramReport,
  buildReminderTelegramMessage,
  computeAuditDiff,
  computeMidMonthAudit,
  computePeriodReport,
  findTransactionAnomaly,
  formatRupiah,
  fromWib,
  getAgentMeta,
  getPreviousPeriodKey,
  isNonDailyQuotaExcluded,
  parseAmount,
  resolveWallet,
  startOfWibDay,
  toWibParts,
  type AuditDiffItem,
  type DiabloDebt,
  type DiabloFixedCost,
  type DiabloInstallment,
  type DiabloTransaction,
  type DiabloWallet,
  type DiabloWishlist,
  type FinanceOverview,
} from "./finance.ts";
import {
  analyzeUserMessage,
  applyTimeReplyToPendingItems,
  applyWalletReplyToPendingItems,
  askFinancialAdvisor,
  cleanItemName,
  detectExplicitWalletId,
  hasExpenseNominal,
  hasTimeHint,
  parseNaturalDate,
  parseNominalString,
  parseReceiptImage,
  type ParsedFinanceTx,
} from "./finance-ai.ts";
import {
  inferMealSlotFromTextAndTime,
  isDetailedFoodForHealthCrossLog,
  matchTkpiPreset,
  parseAiFoodScanJson,
  type ParsedFoodEstimate,
} from "./nutrition.ts";
import { buildMidMonthAuditPdf } from "./pdf-report.ts";
import {
  addFinanceAdvisorHistory,
  appendFinanceChatHistory,
  clearFinanceUserData,
  deleteFinanceTransaction,
  getFinanceBotMeta,
  getFinanceOverview,
  insertChatMessage,
  insertFoodLog,
  mutateFinanceProfile,
  patchFinanceBotMeta,
  recordFinanceTransaction,
  undoLastFinanceTransaction,
  updateFinanceTransaction,
  upsertFinanceDebt,
  type FinancePendingTransfer,
  type FinancePendingTxItem,
} from "./store.ts";
import {
  answerCallbackQuery,
  clearInlineKeyboard,
  sendTelegramDocument,
  sendTelegramMessage,
} from "./telegram.ts";

const MSG_DIVIDER = "──────────────";
const PENDING_TTL_MS = 30 * 60_000;

export interface TelegramCallbackContext {
  callbackId: string;
  data: string;
  chatId: number;
  messageId?: number;
  threadId?: number;
  userId: string;
}

export interface TelegramFinanceMessageContext {
  userId: string;
  chatId: number;
  messageId: number;
  threadId?: number;
  text: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  photoBase64?: string | null;
  photoMimeType?: string;
  photoFileId?: string;
  messageTime: Date;
  source?: "telegram" | "web";
  skipFoodCrossLog?: boolean;
}

export interface LoggedDebtSummary {
  type: "utang" | "piutang";
  person: string;
  amount: number | null;
  note: string;
  walletId?: string;
}

export interface CrossLoggedFoodSummary {
  id: string;
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
}

const WEB_MANAGED_SINKS = new WeakMap<
  string[],
  {
    financeDelta: number;
    crossLoggedFoods: CrossLoggedFoodSummary[];
    debtsLogged: LoggedDebtSummary[];
  }
>();

const SKIP_FOOD_CROSSLOG_SINKS = new WeakSet<string[]>();

async function crossLogDetailedFoodsToHealth(
  userId: string,
  savedItems: DiabloTransaction[]
): Promise<{ notes: string[]; logged: CrossLoggedFoodSummary[] }> {
  const candidates = savedItems
    .filter((s) =>
      isDetailedFoodForHealthCrossLog({
        item: s.item,
        category: s.category,
        type: s.type,
        intent: s.intent,
      })
    )
    .slice(0, 2);

  if (candidates.length === 0) return { notes: [], logged: [] };

  const notes: string[] = [];
  const logged: CrossLoggedFoodSummary[] = [];

  for (const s of candidates) {
    try {
      let est: ParsedFoodEstimate | null = matchTkpiPreset(s.item);
      if (!est) {
        const ai = await generateCielText({
          prompt: `Estimasi gizi 1 porsi makanan/minuman Indonesia berdasarkan referensi TKPI Kemenkes RI.
Menu: "${s.item}"${s.notes ? ` (${s.notes})` : ""}.
Balas HANYA JSON valid tanpa markdown tambahan:
{"title":"nama menu rapi","grams":300,"calories":480,"proteinG":25,"carbsG":55,"fatG":15,"fiberG":4}`,
          maxTokens: 220,
        });
        est = parseAiFoodScanJson(ai.text);
      }
      if (!est || est.calories <= 0) continue;

      const mealSlot = inferMealSlotFromTextAndTime(
        `${s.item} ${s.notes || ""}`,
        s.createdAt,
        s.category
      );
      const savedFood = await insertFoodLog({
        userId,
        mealSlot,
        title: est.title,
        grams: est.grams,
        calories: est.calories,
        proteinG: est.proteinG,
        carbsG: est.carbsG,
        fatG: est.fatG,
        fiberG: est.fiberG,
        tkpiVerified: true,
        source: "finance_crosslog",
        notes: `Auto dari #finance (${formatRupiah(s.amount)} · ${s.walletName || "Kas"})`,
        loggedAt: s.createdAt,
      });

      logged.push({
        id: savedFood.id,
        title: savedFood.title,
        grams: savedFood.grams,
        calories: savedFood.calories,
        proteinG: savedFood.proteinG,
        carbsG: savedFood.carbsG,
        fatG: savedFood.fatG,
        fiberG: savedFood.fiberG,
        mealSlot: savedFood.mealSlot,
      });
      notes.push(
        `🍽️ Auto-catat Health: *${savedFood.title}* (~${savedFood.grams}g) · *${savedFood.calories} kcal* (P ${savedFood.proteinG}g · K ${savedFood.carbsG}g · L ${savedFood.fatG}g)`
      );
    } catch (err) {
      console.warn("[Ciel Finance->Health cross-log] skipped:", err);
    }
  }

  return { notes, logged };
}

/** Convert Telegram legacy Markdown (*bold*, _italic_) into standard Markdown for Web Chat. */
export function telegramMarkdownToStandard(text: string): string {
  return String(text || "")
    .replace(/(?<!\*)\*([^\s*\n](?:[^*\n]*[^\s*\n])?)\*(?!\*)/g, "**$1**")
    .replace(/(?<![\w])_([^\s_\n](?:[^_\n]*[^\s_\n])?)_(?![\w])/g, "*$1*");
}

function isPendingFresh(pending?: { createdAt?: string } | null): boolean {
  if (!pending?.createdAt) return true;
  const ts = new Date(pending.createdAt).getTime();
  return !Number.isNaN(ts) && Date.now() - ts <= PENDING_TTL_MS;
}

function capitalizeFirst(str: string): string {
  const s = String(str || "").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

function formatWibClock(d: Date | string): string {
  const p = toWibParts(d);
  return `${String(p.hour).padStart(2, "0")}.${String(p.minute).padStart(2, "0")}`;
}

function formatCompactRp(n: number): string {
  const abs = Math.abs(Math.round(Number(n) || 0));
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, "").replace(".", ",")}jt`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${abs}`;
}

function walletEmoji(w?: DiabloWallet | null): string {
  if (!w) return "💳";
  if (w.locked || w.role === "emergency") return "🔒";
  if (w.role === "credit") return w.balance < 0 ? "🧾" : "✨";
  const id = String(w.id || "").toLowerCase();
  if (id.includes("cash")) return "💵";
  if (id.includes("shopeepay")) return "🟠";
  if (id.includes("booster")) return "⚡";
  if (id.includes("saqu")) return "🏦";
  return "💳";
}

function formatIntentLabel(intent: string): string {
  const map: Record<string, string> = { NEED: "Need", WANT: "Want", GIFT: "Gift", ASSET: "Asset" };
  return map[String(intent || "").toUpperCase()] || "";
}

function normalizeAssistantNote(note: string): string {
  return String(note || "")
    .trim()
    .replace(/\*\*(.+?)\*\*/g, "*$1*");
}

async function buildCielFinanceUrl(userId: string, nextPath = "/finance"): Promise<string> {
  const { token } = await createMagicLoginToken(userId, 10);
  const safeNext = nextPath.startsWith("/") ? nextPath : "/finance";
  return `${resolveAppUrl()}/login?token=${encodeURIComponent(token)}&next=${encodeURIComponent(safeNext)}`;
}

async function sendFinanceReply(params: {
  chatId: number | string;
  threadId?: number;
  text: string;
  replyMarkup?: unknown;
  mirrorUserId?: string;
  mirrorBody?: string;
  sink?: string[];
}) {
  if (params.sink) params.sink.push(params.text);
  if (params.sink && WEB_MANAGED_SINKS.has(params.sink)) {
    return;
  }
  const sent = await sendTelegramMessage({
    chatId: params.chatId,
    messageThreadId: params.threadId,
    text: params.text,
    replyMarkup: params.replyMarkup,
    parseMode: "Markdown",
  });
  if (!sent.ok) {
    console.error("[Ciel Finance] Failed to deliver Telegram reply", {
      chatId: params.chatId,
      threadId: params.threadId,
      preview: params.text.slice(0, 80),
    });
  }
  if (params.mirrorUserId) {
    await insertChatMessage({
      userId: params.mirrorUserId,
      topic: "finance",
      sender: "ciel",
      source: "telegram",
      body: params.mirrorBody || telegramMarkdownToStandard(params.text),
      telegramMessageId: sent.messageId,
      telegramThreadId: params.threadId,
    }).catch(() => {});
  }
}

// ============================================================================
// Finance Lookup Helpers
// ============================================================================

function findFixedCost(ov: FinanceOverview, query: string): DiabloFixedCost | null {
  const list = ov.fixedCosts || [];
  if (!query || !list.length) return null;
  const q = query.toLowerCase().trim();
  return (
    list.find((c) => c.id === query) ||
    list.find((c) => c.name.toLowerCase() === q) ||
    list.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase().split(" ")[0])) ||
    null
  );
}

function findOpenDebt(ov: FinanceOverview, personQuery: string, preferredType?: "utang" | "piutang"): DiabloDebt | null {
  const debts = (ov.debts || []).filter((d) => d.status !== "paid");
  if (!personQuery || !debts.length) return null;
  const q = personQuery.toLowerCase().trim();
  const typed = preferredType ? debts.filter((d) => d.type === preferredType) : debts;
  const pool = typed.length > 0 ? typed : debts;
  return (
    pool.find((d) => d.id === personQuery) ||
    pool.find((d) => d.person.toLowerCase() === q) ||
    pool.find((d) => d.person.toLowerCase().includes(q) || q.includes(d.person.toLowerCase())) ||
    pool.find((d) => `${d.person} ${d.note}`.toLowerCase().includes(q)) ||
    null
  );
}

function findOpenWishlist(ov: FinanceOverview, query: string): DiabloWishlist | null {
  const list = (ov.wishlists || []).filter((w) => w.status !== "bought");
  if (!query || !list.length) return null;
  const q = query.toLowerCase().trim();
  const byExact = list.find((w) => w.id === query) || list.find((w) => w.name.toLowerCase() === q);
  if (byExact) return byExact;
  const bySub = list.find((w) => w.name.toLowerCase().includes(q) || q.includes(w.name.toLowerCase()));
  if (bySub) return bySub;
  const words = q.split(/\s+/).filter((w) => w.length >= 2);
  if (words.length > 0) {
    return (
      list.find((w) => words.every((wd) => w.name.toLowerCase().includes(wd))) ||
      list.find((w) => words.some((wd) => wd.length >= 3 && w.name.toLowerCase().includes(wd))) ||
      null
    );
  }
  return null;
}

function findOpenInstallment(ov: FinanceOverview, query: string): DiabloInstallment | null {
  const list = (ov.installments || []).filter((it) => it.status !== "paid");
  if (!query || !list.length) return null;
  const q = query.toLowerCase().trim();
  const byExact =
    list.find((it) => it.id === query) ||
    list.find((it) => it.person.toLowerCase() === q || it.label.toLowerCase() === q);
  if (byExact) return byExact;
  const bySub = list.find((it) => {
    const p = it.person.toLowerCase().trim();
    const l = it.label.toLowerCase().trim();
    const hay = `${p} ${l}`.trim();
    return hay.includes(q) || (p && q.includes(p)) || (l && q.includes(l));
  });
  if (bySub) return bySub;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length > 0) {
    return (
      list.find((it) => words.every((wd) => `${it.person} ${it.label}`.toLowerCase().includes(wd))) ||
      list.find((it) => words.some((wd) => `${it.person} ${it.label}`.toLowerCase().includes(wd))) ||
      null
    );
  }
  return null;
}

function findSavingsPot(ov: FinanceOverview, query: string) {
  const list = ov.savingsPots || [];
  if (!query || !list.length) return null;
  const q = query.toLowerCase().trim();
  const byExact = list.find((p) => p.id === query) || list.find((p) => p.name.toLowerCase() === q);
  if (byExact) return byExact;
  const bySub = list.find((p) => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase()));
  if (bySub) return bySub;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  return (
    list.find((p) => words.every((wd) => p.name.toLowerCase().includes(wd))) ||
    list.find((p) => words.some((wd) => p.name.toLowerCase().includes(wd))) ||
    null
  );
}

function findTransaction(transactions: DiabloTransaction[], query: string): DiabloTransaction | null {
  if (!query || !transactions.length) return null;
  const q = query.toLowerCase().trim();
  const byId = transactions.find((t) => t.id === query || t.id.startsWith(query));
  if (byId) return byId;
  const exact = transactions.find((t) => t.item.toLowerCase() === q);
  if (exact) return exact;
  const substr = transactions.find((t) => t.item.toLowerCase().includes(q));
  if (substr) return substr;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length > 0) {
    return (
      transactions.find((t) => words.every((w) => t.item.toLowerCase().includes(w))) ||
      transactions.find((t) => words.some((w) => t.item.toLowerCase().includes(w))) ||
      null
    );
  }
  return null;
}

// ============================================================================
// Formatted Replies
// ============================================================================

function buildWalletSummaryText(ov: FinanceOverview): string {
  const wallets = ov.wallets || [];
  const call = getAgentMeta(ov).call;
  if (!wallets.length) return `Maaf ${call}, daftar sumber dana/dompet belum diatur.`;

  const ws = ov.walletSummary;
  const sur = ov.surplusSummary;
  const dailyList = wallets.filter((w) => w.role === "daily");
  const creditList = wallets.filter((w) => w.role === "credit");
  const savingList = wallets.filter((w) => w.role === "saving");
  const emergencyList = wallets.filter((w) => w.role === "emergency" || w.locked);
  const fmtLine = (w: DiabloWallet) => `${walletEmoji(w)} ${w.name}: *${formatRupiah(w.balance)}*`;

  const sections: string[] = [];
  if (dailyList.length) {
    sections.push(
      `*Dana Harian (Jatah Siklus)*\n${dailyList.map(fmtLine).join("\n")}\n` +
        `↳ Bersih: *${formatRupiah(ws.dailyTotal)}*${ws.creditDebtTotal > 0 ? ` (potong PayLater ${formatRupiah(ws.creditDebtTotal)})` : ""}`
    );
  }
  if (creditList.length) {
    sections.push(
      `*PayLater / Kredit*\n${creditList
        .map((w) => `${walletEmoji(w)} ${w.name}: ${w.balance < 0 ? `*Tagihan ${formatRupiah(Math.abs(w.balance))}*` : "*Rp 0 (LUNAS)*"}`)
        .join("\n")}`
    );
  }
  if (savingList.length) {
    sections.push(`*Simpanan / Dana Cadangan*\n${savingList.map(fmtLine).join("\n")}`);
  }
  if (emergencyList.length) {
    sections.push(`*Dana Darurat (Tidak Disentuh)*\n${emergencyList.map(fmtLine).join("\n")}`);
  }

  const ds = ov.debtsSummary;
  let debtFooter = "";
  if (ds && (ds.openUtangCount > 0 || ds.openPiutangCount > 0)) {
    const netSign = ds.netDebtPosition >= 0 ? "+" : "";
    debtFooter =
      `\n\n🧾 *Utang & Piutang Terbuka*\n` +
      `🔴 Utang: *${formatRupiah(ds.openUtangTotal)}* (${ds.openUtangCount})\n` +
      `🟢 Piutang: *${formatRupiah(ds.openPiutangTotal)}* (${ds.openPiutangCount})\n` +
      `⚖️ Net: *${netSign}${formatRupiah(ds.netDebtPosition)}*`;
  }

  const pSur = sur?.projectedEndCycleSurplus ?? 0;
  const surplusLine = `\n📈 Proyeksi Surplus Siklus: *${pSur >= 0 ? "+" : ""}${formatRupiah(pSur)}*`;

  return (
    `💼 *Ringkasan Sumber Dana & Surplus ${call}*\n\n` +
    `${sections.join("\n\n")}\n\n` +
    `${MSG_DIVIDER}\n` +
    `💧 Total Likuid Bersih: *${formatRupiah(ws.liquidTotal)}*\n` +
    `🏦 Total Kekayaan Bersih: *${formatRupiah(ws.netWorthTotal)}*` +
    surplusLine +
    debtFooter
  );
}

function buildDebtsListText(ov: FinanceOverview): string {
  const call = getAgentMeta(ov).call;
  const debts = (ov.debts || []).filter((d) => d.status !== "paid");
  const utang = debts.filter((d) => d.type === "utang");
  const piutang = debts.filter((d) => d.type === "piutang");

  if (!debts.length) {
    return `🧾 *Catatan Utang & Piutang*\n\nTidak ada utang maupun piutang terbuka, ${call}. Bersih!`;
  }

  const fmtDebt = (d: DiabloDebt, idx: number) => {
    const amtStr = d.amount === null ? `_nominal belum jelas (?)_` : `*${formatRupiah(d.amount)}*`;
    const noteStr = d.note ? ` — ${d.note}` : "";
    return `${idx + 1}. *${d.person}*: ${amtStr}${noteStr}`;
  };

  const utangTotal = utang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const utangUnknown = utang.filter((d) => d.amount === null).length;
  const piutangTotal = piutang.reduce((a, d) => a + (Number(d.amount) || 0), 0);
  const net = piutangTotal - utangTotal;

  let text = `🧾 *Catatan Utang & Piutang Terbuka*\n\n`;
  text += `🔴 *Utang ${call} (${utang.length})*\n`;
  text += utang.length ? utang.map(fmtDebt).join("\n") : "• _Tidak ada_";
  if (utang.length) {
    text += `\n↳ Total Utang: *${formatRupiah(utangTotal)}*${utangUnknown > 0 ? ` (+ ${utangUnknown} belum pasti)` : ""}`;
  }
  text += `\n\n🟢 *Piutang / Uang di Orang (${piutang.length})*\n`;
  text += piutang.length ? piutang.map(fmtDebt).join("\n") : "• _Tidak ada_";
  if (piutang.length) {
    text += `\n↳ Total Piutang: *${formatRupiah(piutangTotal)}*`;
  }
  text += `\n\n${MSG_DIVIDER}\n⚖️ Net (Piutang − Utang): *${net >= 0 ? "+" : ""}${formatRupiah(net)}*`;
  text += `\n\n💡 Tips: Ketik santai untuk lunas, misal \`andani udah bayar 74.33k masuk bni\` atau \`bayar utang fahri 50k pake cash\`.`;
  return text;
}

function buildDebtsReplyMarkup(ov: FinanceOverview) {
  const debts = (ov.debts || []).filter((d) => d.status !== "paid");
  if (!debts.length) return undefined;

  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const actionDebts = debts.slice(0, 6);
  for (let i = 0; i < actionDebts.length; i += 2) {
    rows.push(
      actionDebts.slice(i, i + 2).map((d) => {
        const amtLabel = (d.amount || 0) > 0 ? ` (${formatCompactRp(d.amount!)})` : "";
        const prefix = d.type === "piutang" ? "💚 Terima:" : "🔻 Bayar:";
        return {
          text: `${prefix} ${String(d.person || "").slice(0, 12)}${amtLabel}`,
          callback_data: `debt_lunas:${d.id}`,
        };
      })
    );
  }

  const byPerson = new Map<string, DiabloDebt[]>();
  for (const d of debts) {
    if (d.amount === null || Number(d.amount) <= 0) continue;
    const key = d.person.toLowerCase().trim();
    if (!key) continue;
    const arr = byPerson.get(key) || [];
    arr.push(d);
    byPerson.set(key, arr);
  }
  const canSimplify = Array.from(byPerson.values()).some(
    (list) => (list.some((x) => x.type === "utang") && list.some((x) => x.type === "piutang")) || list.length > 1
  );
  if (canSimplify) {
    rows.push([{ text: "⚖️ Impaskan Utang & Piutang", callback_data: "debt_simplify" }]);
  }
  return rows.length > 0 ? { inline_keyboard: rows } : undefined;
}

function buildInstallmentsText(ov: FinanceOverview): string {
  const call = getAgentMeta(ov).call;
  const all = ov.installments || [];
  const active = all.filter((it) => it.status !== "paid");
  const paidCount = all.filter((it) => it.status === "paid").length;
  if (!active.length) {
    return `📆 *Catatan Piutang Cicilan ${call}*\n\nTidak ada piutang cicilan aktif saat ini.${paidCount > 0 ? ` _(${paidCount} cicilan sudah lunas)_` : ""}`;
  }
  const totalRemaining = active.reduce((a, it) => a + Math.max(0, it.totalAmount - it.paidAmount), 0);
  const lines = active.map((it, idx) => {
    const rem = Math.max(0, it.totalAmount - it.paidAmount);
    const targetW = ov.wallets.find((w) => w.id === it.targetWalletId);
    return (
      `${idx + 1}. *${it.label || it.person}* (${it.person})\n` +
      `   ↳ *${formatRupiah(it.monthlyAmount)}*/bln • ${it.paidCount}/${it.totalMonths} bln\n` +
      `   ↳ Sisa *${formatRupiah(rem)}* • Tgl ${it.dueDay}${targetW ? ` → ${targetW.name}` : ""}`
    );
  });
  return (
    `📆 *Piutang Cicilan Aktif (${active.length})*\n\n` +
    `${lines.join("\n")}\n\n${MSG_DIVIDER}\n` +
    `Total Sisa Cicilan: *${formatRupiah(totalRemaining)}*` +
    (paidCount > 0 ? `\nCicilan Lunas: *${paidCount}*` : "")
  );
}

function buildWishlistText(ov: FinanceOverview): string {
  const call = getAgentMeta(ov).call;
  const all = ov.wishlists || [];
  const planned = all.filter((w) => w.status !== "bought");
  const boughtCount = all.filter((w) => w.status === "bought").length;
  if (!planned.length) {
    return (
      `🛍️ *Wishlist Belanja ${call}*\n\n` +
      `Belum ada wishlist aktif saat ini.${boughtCount > 0 ? ` _(${boughtCount} item sudah dibeli)_` : ""}\n\n` +
      `💡 Tambah via chat: \`tambah wishlist Huawei Watch Fit 5 1.74jt https://...\``
    );
  }
  const total = planned.reduce((a, w) => a + (Number(w.price) || 0), 0);
  const prioIcon = (p: string) => (p === "high" ? "🔥 " : p === "low" ? "🌱 " : "");
  const lines = planned.map((w, idx) => {
    const priceStr = w.price > 0 ? `*${formatRupiah(w.price)}*` : "_harga belum diisi_";
    const savedStr = w.saved > 0 ? ` • terkumpul ${formatRupiah(w.saved)}` : "";
    const linkStr = w.url && /^https?:\/\//i.test(w.url) ? ` — [Link](${w.url})` : "";
    return `${idx + 1}. ${prioIcon(w.priority)}*${w.name}*: ${priceStr}${savedStr}${linkStr}`;
  });
  return (
    `🛍️ *Wishlist Belanja ${call} (${planned.length})*\n\n${lines.join("\n")}\n\n${MSG_DIVIDER}\n` +
    `Total Estimasi: *${formatRupiah(total)}*` +
    (boughtCount > 0 ? `\nSudah Dibeli: *${boughtCount} item*` : "") +
    `\n\n💡 Tips: Ketik \`tambah wishlist <nama> <harga> <link>\` atau \`beli wishlist <nama>\`.`
  );
}

function buildWalletHistoryText(wallet: DiabloWallet, transactions: DiabloTransaction[]): string {
  const wTxs = transactions.filter((t) => t.walletId === wallet.id);
  const expTotal = wTxs.filter((t) => t.type !== "income").reduce((a, t) => a + t.amount, 0);
  const incTotal = wTxs.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0);
  if (!wTxs.length) {
    return `${walletEmoji(wallet)} *Riwayat Dana: ${wallet.name}*\nSaldo saat ini: *${formatRupiah(wallet.balance)}*\n\n_Belum ada transaksi tercatat di dana ini._`;
  }
  const recent = wTxs.slice(0, 12).map((t) => {
    const isInc = t.type === "income";
    const dStr = new Date(t.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
    return `${isInc ? "💚" : "🔻"} ${capitalizeFirst(t.item)} — ${isInc ? `*+${formatRupiah(t.amount)}*` : `*${formatRupiah(t.amount)}*`} _(${dStr})_`;
  });
  return (
    `${walletEmoji(wallet)} *Riwayat Dana: ${wallet.name}*\n\n` +
    `Saldo saat ini: *${formatRupiah(wallet.balance)}*\nTotal Keluar: *${formatRupiah(expTotal)}*` +
    (incTotal > 0 ? `\nTotal Masuk: *+${formatRupiah(incTotal)}*` : "") +
    `\nJumlah Transaksi: *${wTxs.length}*\n\n${MSG_DIVIDER}\n*Transaksi Terakhir*\n${recent.join("\n")}` +
    (wTxs.length > 12 ? `\n_...dan ${wTxs.length - 12} transaksi lainnya di Web Ciel._` : "")
  );
}

// ============================================================================
// Prompts & Transaction Workflows
// ============================================================================

async function sendPendingPastExpensePrompt(
  chatId: number,
  threadId: number | undefined,
  items: FinancePendingTxItem[],
  userCall: string,
  sink?: string[]
) {
  const dayKeys = [
    ...new Set(
      items.map((it) =>
        new Date(it.createdAt || Date.now()).toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "short",
          timeZone: "Asia/Jakarta",
        })
      )
    ),
  ];
  const dateSubtitle = dayKeys.length === 1 ? dayKeys[0] : "Tanggal lampau";
  const itemLines = items.map((s) => {
    const isInc = s.type === "income";
    const icon = isInc ? "💚" : "🔻";
    const amtStr = isInc ? `*+${formatRupiah(s.amount)}*` : `*${formatRupiah(s.amount)}*`;
    const dStr = new Date(s.createdAt || Date.now()).toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Jakarta",
    });
    const meta = [s.category, isInc ? "" : formatIntentLabel(s.intent), dayKeys.length > 1 ? dStr : "", s.timeKnown !== false ? `${formatWibClock(s.createdAt)} WIB` : "_belum ada jam_"]
      .filter(Boolean)
      .join(" • ");
    return `${icon} ${capitalizeFirst(s.item)} — ${amtStr}\n↳ ${meta}`;
  });
  const text =
    `⏳ *Jam transaksinya kapan, ${userCall}?*\n🗓 ${dateSubtitle}\n\n${itemLines.join("\n")}\n\n` +
    `Pilih waktu di bawah atau balas jamnya (misal: \`malem\`, \`jam 20.00\`).`;
  await sendFinanceReply({
    chatId,
    threadId,
    text,
    sink,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: "🌅 Pagi (08.30)", callback_data: "past_time:08:30" },
          { text: "☀️ Siang (12.30)", callback_data: "past_time:12:30" },
        ],
        [
          { text: "🌇 Sore (16.30)", callback_data: "past_time:16:30" },
          { text: "🌙 Malam (20.30)", callback_data: "past_time:20:30" },
        ],
        [{ text: "❌ Batal Catat", callback_data: "past_time:cancel" }],
      ],
    },
  });
}

async function sendWalletSelectionPrompt(
  chatId: number,
  threadId: number | undefined,
  items: FinancePendingTxItem[],
  ov: FinanceOverview,
  extraLabel = "",
  sink?: string[]
) {
  const userCall = getAgentMeta(ov).call;
  const missingItems = items.filter((it) => !it.walletId);
  const targetItems = missingItems.length > 0 ? missingItems : items;
  const allIncome = targetItems.every((it) => it.type === "income");
  const allExpense = targetItems.every((it) => it.type !== "income");
  const activeWallets = ov.wallets.filter((w) => !w.locked && (!allIncome || w.role !== "credit"));

  const header =
    extraLabel ||
    (allIncome
      ? `💰 *Masuk ke dana yang mana, ${userCall}?*`
      : allExpense
        ? `💳 *Pakai sumber dana yang mana, ${userCall}?*`
        : `💳 *Pilih sumber/tujuan dana, ${userCall}:*`);

  const hasAnyAssigned = items.some((x) => Boolean(x.walletId || x.walletName));
  const itemLines = items.map((s) => {
    const isInc = s.type === "income";
    const wName = s.walletName || (s.walletId ? resolveWallet(ov.wallets, s.walletId)?.name || s.walletId : "");
    const metaParts = [s.category];
    if (wName) metaParts.push(`${wName} ✅`);
    else if (hasAnyAssigned) metaParts.push("⏳ pilih dana");
    return `${isInc ? "💚" : "🔻"} ${capitalizeFirst(s.item)} — ${isInc ? `*+${formatRupiah(s.amount)}*` : `*${formatRupiah(s.amount)}*`}\n↳ ${metaParts.join(" • ")}`;
  });

  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < activeWallets.length; i += 2) {
    rows.push(
      activeWallets.slice(i, i + 2).map((w) => ({
        text: `${walletEmoji(w)} ${w.name} (${formatCompactRp(w.balance)})`,
        callback_data: `pick_wallet:${w.id}`,
      }))
    );
  }
  rows.push([{ text: "❌ Batal", callback_data: "pick_wallet:cancel" }]);

  const hintText =
    targetItems.length > 1
      ? `Pilih tombol di bawah (untuk semua), atau balas per item (misal: \`laundry cash, hokben saqu\`).`
      : allIncome
        ? `Pilih tombol di bawah, atau balas nama dananya (misal: \`bni\`, \`cash\`, \`saqu\`, \`shopeepay\`).`
        : `Pilih tombol di bawah, atau balas nama dananya (misal: \`bni\`, \`cash\`, \`saqu\`, \`spaylater\`).`;

  await sendFinanceReply({
    chatId,
    threadId,
    text: `${header}\n\n${itemLines.join("\n")}\n\n${hintText}`,
    replyMarkup: { inline_keyboard: rows },
    sink,
  });
}

async function sendTransferWalletPrompt(
  chatId: number,
  threadId: number | undefined,
  pendingTransfers: FinancePendingTransfer[],
  ov: FinanceOverview,
  pendingItems: FinancePendingTxItem[] = [],
  sink?: string[]
) {
  const userCall = getAgentMeta(ov).call;
  const missingSide = pendingTransfers.every((t) => !t.fromWalletId) ? "from" : "to";
  const excludedIds = new Set(
    pendingTransfers.map((t) => (missingSide === "from" ? t.toWalletId : t.fromWalletId)).filter(Boolean)
  );
  const unlocked = ov.wallets.filter((w) => !w.locked);
  let activeWallets =
    missingSide === "from"
      ? unlocked.filter((w) => w.role !== "credit" && !excludedIds.has(w.id))
      : unlocked.filter((w) => !excludedIds.has(w.id));
  if (!activeWallets.length) activeWallets = missingSide === "from" ? unlocked.filter((w) => w.role !== "credit") : unlocked;

  const walletName = (id: string) => {
    const w = ov.wallets.find((x) => x.id === id);
    return w ? `${walletEmoji(w)} *${w.name}*` : `_${id}_`;
  };
  const transferLines = pendingTransfers.map((tr) => {
    const fromLabel = tr.fromWalletId ? walletName(tr.fromWalletId) : "_(pilih asal)_";
    const toLabel = tr.toWalletId ? walletName(tr.toWalletId) : "_(pilih tujuan)_";
    return `🔁 ${fromLabel} → ${toLabel}\n↳ *${formatRupiah(tr.amount)}*${tr.note ? ` • ${tr.note}` : ""}`;
  });
  const itemLines = pendingItems.map(
    (s) =>
      `${s.type === "income" ? "💚" : "🔻"} ${capitalizeFirst(s.item)} — ${s.type === "income" ? `*+${formatRupiah(s.amount)}*` : `*${formatRupiah(s.amount)}*`}\n↳ ${[s.category, s.walletName].filter(Boolean).join(" • ")}`
  );

  const header =
    missingSide === "from"
      ? `🏦 *Transfer dari sumber dana mana, ${userCall}?*`
      : `🏦 *Masuk ke dompet tujuan mana, ${userCall}?*`;

  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < activeWallets.length; i += 2) {
    rows.push(
      activeWallets.slice(i, i + 2).map((w) => ({
        text: `${walletEmoji(w)} ${w.name} (${formatCompactRp(w.balance)})`,
        callback_data: `pick_wallet:${w.id}`,
      }))
    );
  }
  rows.push([{ text: "❌ Batal", callback_data: "pick_wallet:cancel" }]);

  await sendFinanceReply({
    chatId,
    threadId,
    text: `${header}\n\n${[...transferLines, ...itemLines].join("\n")}\n\nPilih tombol di bawah, atau balas nama dananya.`,
    replyMarkup: { inline_keyboard: rows },
    sink,
  });
}

async function sendAuditBalancePrompt(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  ov: FinanceOverview,
  auditBalances: Array<{ walletId?: string; name?: string; actualBalance: number }>,
  userCall: string,
  sink?: string[]
) {
  const audit = computeAuditDiff(ov.wallets, auditBalances);
  if (!audit.items.length) {
    await sendFinanceReply({
      chatId,
      threadId,
      text: `Maaf ${userCall}, nama dompet tidak dikenali untuk diaudit.`,
      sink,
    });
    return { ok: true, mode: "audit_empty" };
  }

  const lines = audit.items.map((it: AuditDiffItem) => {
    const icon = it.diff === 0 ? "✅" : it.diff > 0 ? "🟢" : "🔴";
    const diffStr = it.diff === 0 ? "Klop" : `${it.diff > 0 ? "Surplus +" : "Gap "}${formatRupiah(it.diff)}`;
    return `${icon} *${it.walletName}* — ${diffStr}\n↳ Catatan ${formatRupiah(it.recorded)} → Real *${formatRupiah(it.actual)}*`;
  });

  const hasAnyDiff = audit.items.some((it) => it.diff !== 0);
  const totalLabel =
    audit.totalDiff === 0
      ? "✅ Total 100% klop *(Gap Rp 0)*"
      : audit.totalDiff > 0
        ? `🟢 Total Surplus: *+${formatRupiah(audit.totalDiff)}*`
        : `🔴 Total Gap / Minus: *${formatRupiah(audit.totalDiff)}*`;

  let markup: unknown;
  if (hasAnyDiff) {
    await patchFinanceBotMeta(userId, {
      pendingAuditAdjustment: {
        items: audit.items.map((it) => ({ walletId: it.walletId, walletName: it.walletName, actual: it.actual })),
        createdAt: new Date().toISOString(),
      },
    });
    markup = {
      inline_keyboard: [
        [
          { text: "✅ Sesuaikan Saldo Sekarang", callback_data: "audit_apply" },
          { text: "❌ Biarkan Dulu", callback_data: "audit_cancel" },
        ],
      ],
    };
  }

  await sendFinanceReply({
    chatId,
    threadId,
    text: `🔍 *Hasil Audit Saldo ${userCall}*\n\n${lines.join("\n")}\n\n${MSG_DIVIDER}\n${totalLabel}`,
    replyMarkup: markup,
    mirrorUserId: userId,
    sink,
  });
  return { ok: true, mode: "audit_result" };
}

async function executeAndConfirmTransfers(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  transfers: FinancePendingTransfer[],
  opts: { clearPending?: boolean; sink?: string[] } = {}
) {
  const succeeded: Array<{ fromWallet: DiabloWallet; toWallet: DiabloWallet; amount: number; note: string }> = [];
  const errors: string[] = [];
  const affectedIds: string[] = [];

  let ov = await getFinanceOverview(userId, false);
  for (const tr of transfers) {
    const res = await mutateFinanceProfile(userId, {
      action: "transfer_wallet",
      fromWalletId: tr.fromWalletId,
      toWalletId: tr.toWalletId,
      amount: tr.amount,
    });
    if (!res.ok) {
      errors.push(res.reply);
      continue;
    }
    ov = await getFinanceOverview(userId, false);
    const fromW = ov.wallets.find((w) => w.id === tr.fromWalletId)!;
    const toW = ov.wallets.find((w) => w.id === tr.toWalletId)!;
    if (fromW && toW) {
      succeeded.push({ fromWallet: fromW, toWallet: toW, amount: tr.amount, note: tr.note || "" });
      if (!affectedIds.includes(fromW.id)) affectedIds.push(fromW.id);
      if (!affectedIds.includes(toW.id)) affectedIds.push(toW.id);
    }
  }

  if (opts.clearPending) {
    await patchFinanceBotMeta(userId, { pendingWalletSelection: null });
  }

  if (!succeeded.length) {
    await sendFinanceReply({
      chatId,
      threadId,
      text: `Maaf ${getAgentMeta(ov).call}, pindah dana gagal: ${errors[0] || "data transfer tidak valid."}`,
      mirrorUserId: userId,
      sink: opts.sink,
    });
    return { succeeded, errors, overview: ov };
  }

  let reply = "";
  if (succeeded.length === 1 && !errors.length) {
    const r = succeeded[0];
    const isPaylaterPayoff = r.toWallet.role === "credit";
    reply =
      `${isPaylaterPayoff ? "✅ *Tagihan PayLater Dibayar*" : "🔁 *Pindah Dana Berhasil*"}\n\n` +
      `${walletEmoji(r.fromWallet)} ${r.fromWallet.name} → ${walletEmoji(r.toWallet)} ${r.toWallet.name}\n` +
      `Nominal: *${formatRupiah(r.amount)}*` +
      (r.note ? `\nCatatan: ${r.note}` : "") +
      `\n\n${MSG_DIVIDER}\n` +
      `${walletEmoji(r.fromWallet)} Saldo ${r.fromWallet.name}: *${formatRupiah(r.fromWallet.balance)}*\n` +
      `${walletEmoji(r.toWallet)} Saldo ${r.toWallet.name}: *${formatRupiah(r.toWallet.balance)}*`;
  } else {
    const transferLines = succeeded.map(
      (r) =>
        `🔁 ${walletEmoji(r.fromWallet)} ${r.fromWallet.name} → ${walletEmoji(r.toWallet)} ${r.toWallet.name} — *${formatRupiah(r.amount)}*` +
        (r.note ? `\n↳ ${r.note}` : "")
    );
    const balanceLines = affectedIds
      .map((id) => ov.wallets.find((w) => w.id === id))
      .filter((w): w is DiabloWallet => Boolean(w))
      .map((w) => `${walletEmoji(w)} ${w.name}: *${formatRupiah(w.balance)}*`);
    reply =
      `🔁 *Pindah Dana Berhasil*\n\n${transferLines.join("\n")}\n\n${MSG_DIVIDER}\n*Saldo Terbaru*\n${balanceLines.join("\n")}` +
      (errors.length ? `\n\n⚠️ ${errors.join("; ")}` : "");
  }

  await sendFinanceReply({ chatId, threadId, text: reply, mirrorUserId: userId, sink: opts.sink });
  return { succeeded, errors, overview: ov };
}

async function saveAndConfirmTransactions(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  items: FinancePendingTxItem[],
  ov: FinanceOverview,
  opts: {
    settleDebtId?: string | null;
    partialDebtSettlement?: { debtId: string; payAmount: number; reason?: string } | null;
    debtSettlements?: Array<{ debtId: string; isPartial?: boolean; payAmount?: number; reason?: string }>;
    payBillId?: string | null;
    extraNote?: string;
    pendingAuditBalances?: Array<{ walletId: string; actualBalance: number }>;
    sink?: string[];
  } = {}
): Promise<DiabloTransaction[]> {
  const savedItems: DiabloTransaction[] = [];
  const userCall = getAgentMeta(ov).call;

  for (const item of items) {
    if (item.id) {
      const upd = await updateFinanceTransaction({
        userId,
        txId: item.id,
        createdAt: item.createdAt,
        timeKnown: true,
        ...(item.walletId ? { walletId: item.walletId } : {}),
      });
      if (upd.transaction) savedItems.push(upd.transaction);
    } else {
      const resolvedW = item.walletId ? resolveWallet(ov.wallets, item.walletId) : undefined;
      const rec = await recordFinanceTransaction({
        userId,
        type: item.type,
        amount: item.amount,
        item: item.item,
        category: item.category,
        intent: item.intent,
        walletId: resolvedW?.id || item.walletId || "",
        paymentMethod: resolvedW?.name || item.paymentMethod || "QRIS",
        notes: item.notes || "",
        source: item.source || "telegram",
        createdAt: item.createdAt,
        timeKnown: true,
        allowEmptyWallet: true,
      });
      if (rec.transaction) savedItems.push(rec.transaction);
    }
  }

  const settlementList =
    Array.isArray(opts.debtSettlements) && opts.debtSettlements.length > 0
      ? opts.debtSettlements
      : opts.partialDebtSettlement?.debtId && opts.partialDebtSettlement.payAmount > 0
        ? [{ ...opts.partialDebtSettlement, isPartial: true }]
        : opts.settleDebtId
          ? [{ debtId: opts.settleDebtId, isPartial: false }]
          : [];

  const debtNotes: string[] = [];
  for (const ds of settlementList) {
    if (!ds?.debtId) continue;
    if (ds.isPartial && (ds.payAmount || 0) > 0) {
      await mutateFinanceProfile(userId, {
        action: "adjust_debt",
        debtId: ds.debtId,
        delta: -(ds.payAmount || 0),
        reason: ds.reason || "cicil/bayar sebagian",
      });
      const fresh = await getFinanceOverview(userId, false);
      const d = fresh.debts.find((x) => x.id === ds.debtId);
      if (d?.status === "paid") {
        debtNotes.push(`🏷 ${d.type === "piutang" ? "Piutang" : "Utang"} *${d.person}* kini *LUNAS* (sisa Rp 0).`);
      } else if (d) {
        debtNotes.push(`🏷 Cicilan dicatat — sisa ${d.type} *${d.person}*: *${formatRupiah(d.amount || 0)}*`);
      }
    } else {
      await mutateFinanceProfile(userId, {
        action: "settle_debt",
        debtId: ds.debtId,
        logTx: false,
      });
      const fresh = await getFinanceOverview(userId, false);
      const d = fresh.debts.find((x) => x.id === ds.debtId);
      debtNotes.push(d ? `🏷 Status ${d.type} *${d.person}* ditandai *LUNAS*.` : "🏷 Status utang/piutang ditandai *LUNAS*.");
    }
  }

  if (opts.payBillId) {
    await mutateFinanceProfile(userId, { action: "pay_bill", billId: opts.payBillId, logTx: false });
  }

  await patchFinanceBotMeta(userId, { pendingPastExpense: null, pendingWalletSelection: null });

  const freshOv = await getFinanceOverview(userId, false);
  const uniqueDayKeys = [
    ...new Set(
      savedItems.map((s) => {
        const p = toWibParts(s.createdAt);
        return `${p.year}-${p.month}-${p.date}`;
      })
    ),
  ];
  const isMultiDay = uniqueDayKeys.length > 1;
  const nowWib = toWibParts(new Date());
  const txDate = new Date(savedItems[0]?.createdAt || Date.now());
  const txWib = toWibParts(txDate);
  const isSameDay =
    !isMultiDay && txWib.year === nowWib.year && txWib.month === nowWib.month && txWib.date === nowWib.date;

  const uniqueClocks = [...new Set(savedItems.map((s) => formatWibClock(s.createdAt)))];
  const dayStr = txDate.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  });
  const showItemTime = isMultiDay || uniqueClocks.length > 1;

  const lines = savedItems.map((s) => {
    const isInc = s.type === "income";
    const itemDateStr = isMultiDay
      ? `${new Date(s.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })} `
      : "";
    const itemTimeStr = showItemTime ? `${itemDateStr}${formatWibClock(s.createdAt)} WIB` : "";
    const meta = [s.category, isInc ? "" : formatIntentLabel(s.intent), s.walletName, itemTimeStr].filter(Boolean).join(" • ");
    return `${isInc ? "💚" : "🔻"} ${capitalizeFirst(s.item)} — ${isInc ? `*+${formatRupiah(s.amount)}*` : `*${formatRupiah(s.amount)}*`}\n↳ ${meta}`;
  });

  const dateSubtitle = isMultiDay
    ? "Rekap Multi-Hari"
    : isSameDay
      ? uniqueClocks.length === 1
        ? `Hari ini • ${uniqueClocks[0]} WIB`
        : "Hari ini"
      : uniqueClocks.length === 1
        ? `${dayStr} • ${uniqueClocks[0]} WIB`
        : dayStr;

  const touchedWalletIds = [...new Set(savedItems.map((s) => s.walletId).filter(Boolean))];
  const walletBalanceLines = touchedWalletIds
    .map((wid) => freshOv.wallets.find((w) => w.id === wid))
    .filter((w): w is DiabloWallet => Boolean(w))
    .map((w) => `${walletEmoji(w)} Saldo ${w.name}: *${formatRupiah(w.balance)}*`);

  const todayRem = freshOv.budget.todayRemaining;
  const todaySpentStr = formatRupiah(freshOv.budget.todaySpent);
  const todayNonDailySpent = freshOv.budget.todayNonDailySpent || 0;
  const safeDailyStr = formatRupiah(freshOv.budget.safeDailySpend);

  const hasIncome = savedItems.some((s) => s.type === "income");
  const hasDailyOrCredit = savedItems.some((s) => {
    if (s.type === "income") return false;
    const w = freshOv.wallets.find((x) => x.id === s.walletId);
    return !w || w.role === "daily" || w.role === "credit";
  });
  const savedNonDailyAmount = savedItems
    .filter((s) => {
      if (s.type === "income") return false;
      const w = freshOv.wallets.find((x) => x.id === s.walletId);
      return (!w || w.role === "daily" || w.role === "credit") && isNonDailyQuotaExcluded(s);
    })
    .reduce((a, s) => a + s.amount, 0);

  let footerNote = walletBalanceLines.length ? `${walletBalanceLines.join("\n")}\n` : "";
  if (hasIncome) {
    footerNote += `✨ Dana harian bersih: *${formatRupiah(freshOv.budget.remainingBudget)}*\n🎯 Jatah aman: *${safeDailyStr}/hari*`;
  } else if (isSameDay && hasDailyOrCredit) {
    const nonDailyNote =
      savedNonDailyAmount > 0
        ? `📦 Non-harian (*${formatRupiah(savedNonDailyAmount)}*) menyesuaikan saldo & jatah aman.\n`
        : todayNonDailySpent > 0
          ? `📦 Non-harian hari ini: *${formatRupiah(todayNonDailySpent)}*\n`
          : "";
    footerNote +=
      nonDailyNote +
      `🧾 Belanja harian hari ini: *${todaySpentStr}*\n` +
      (todayRem < 0
        ? `⚠️ Jatah hari ini minus *${formatRupiah(Math.abs(todayRem))}* (jatah: *${safeDailyStr}/hr*)`
        : `📉 Sisa hari ini: *${formatRupiah(todayRem)}*\n🎯 Jatah aman: *${safeDailyStr}/hari*`);
  } else {
    footerNote += `📉 Dana harian bersih: *${formatRupiah(freshOv.budget.remainingBudget)}*\n🎯 Jatah aman: *${safeDailyStr}/hari*`;
  }

  const isWebSink = Boolean(opts.sink && WEB_MANAGED_SINKS.has(opts.sink));
  if (isWebSink && opts.sink) {
    const metaSink = WEB_MANAGED_SINKS.get(opts.sink);
    if (metaSink) {
      metaSink.financeDelta += savedItems.reduce(
        (sum, s) => sum + (s.type === "income" ? s.amount : -s.amount),
        0
      );
    }
  }

  let replyMarkup: unknown;
  let switchHint = "";
  const unlockedWallets = freshOv.wallets.filter((w) => !w.locked);
  if (!isWebSink && savedItems.length === 1 && unlockedWallets.length > 1) {
    const tx = savedItems[0];
    const otherWallets = unlockedWallets.filter((w) => w.id !== tx.walletId && (tx.type !== "income" || w.role !== "credit"));
    if (otherWallets.length > 0) {
      const switchRows = [];
      for (let i = 0; i < otherWallets.length; i += 2) {
        switchRows.push(
          otherWallets.slice(i, i + 2).map((w) => ({
            text: `🔄 ${w.name}`,
            callback_data: `switch_wallet:${tx.id}:${w.id}`,
          }))
        );
      }
      replyMarkup = { inline_keyboard: switchRows };
      switchHint = `\n\n_Salah dana? Pindahkan di bawah:_`;
    }
  }

  const savedIds = new Set(savedItems.map((s) => s.id));
  const priorTxs = ov.transactions.filter((t) => !savedIds.has(t.id));
  const anomalyWarnings: string[] = [];
  for (const s of savedItems) {
    const match = findTransactionAnomaly(priorTxs, s);
    if (match && !anomalyWarnings.some((w) => w.includes(match.item))) {
      anomalyWarnings.push(
        `⚠️ *Anomali Duplikat:* *${s.item}* (${formatRupiah(s.amount)}) identik dengan catatan jam ${match.hourLabel} (${match.walletName}). Jika dobel, balas \`/undo\`.`
      );
    }
  }

  const skipCrossLog = Boolean(opts.sink && SKIP_FOOD_CROSSLOG_SINKS.has(opts.sink));
  const healthCross = skipCrossLog
    ? { notes: [] as string[], logged: [] as CrossLoggedFoodSummary[] }
    : await crossLogDetailedFoodsToHealth(userId, savedItems);
  if (isWebSink && opts.sink && healthCross.logged.length > 0) {
    const metaSink = WEB_MANAGED_SINKS.get(opts.sink);
    if (metaSink) {
      metaSink.crossLoggedFoods.push(...healthCross.logged);
    }
  }

  const cleanExtraNote = opts.extraNote ? normalizeAssistantNote(opts.extraNote) : "";
  const extraNotes = [
    ...debtNotes,
    opts.payBillId ? "🏷 Tagihan rutin ditandai *LUNAS* & jadwal maju ke siklus berikutnya." : "",
    ...healthCross.notes,
    ...anomalyWarnings,
    cleanExtraNote ? `💬 ${cleanExtraNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const ack =
    `✅ *Siap ${userCall}, tercatat*${savedItems.length > 1 ? ` (${savedItems.length} transaksi)` : ""}\n` +
    `🗓 ${dateSubtitle}\n\n${lines.join("\n")}` +
    `${extraNotes ? `\n\n${extraNotes}` : ""}` +
    `\n\n${MSG_DIVIDER}\n${footerNote}${switchHint}`;

  await sendFinanceReply({ chatId, threadId, text: ack, replyMarkup, mirrorUserId: userId, sink: opts.sink });

  if (opts.pendingAuditBalances?.length) {
    await sendAuditBalancePrompt(userId, chatId, threadId, freshOv, opts.pendingAuditBalances, userCall, opts.sink);
  }
  return savedItems;
}

async function processParsedTransactions(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  items: FinancePendingTxItem[],
  ov: FinanceOverview,
  opts: {
    settleDebtId?: string | null;
    partialDebtSettlement?: { debtId: string; payAmount: number; reason?: string } | null;
    debtSettlements?: Array<{ debtId: string; isPartial?: boolean; payAmount?: number; reason?: string }>;
    payBillId?: string | null;
    customPrompt?: string;
    extraNote?: string;
    pendingAuditBalances?: Array<{ walletId: string; actualBalance: number }>;
    sink?: string[];
  } = {}
) {
  if (items.some((s) => s.timeKnown === false)) {
    await patchFinanceBotMeta(userId, {
      pendingPastExpense: {
        items,
        settleDebtId: opts.settleDebtId || null,
        partialDebtSettlement: opts.partialDebtSettlement || null,
        debtSettlements: opts.debtSettlements || [],
        payBillId: opts.payBillId || null,
        pendingAuditBalances: opts.pendingAuditBalances || [],
        createdAt: new Date().toISOString(),
      },
    });
    await sendPendingPastExpensePrompt(chatId, threadId, items, getAgentMeta(ov).call, opts.sink);
    return { mode: "logger_pending_time", count: items.length };
  }

  const hasActiveWallets = ov.wallets.some((w) => !w.locked);
  if (hasActiveWallets && items.some((s) => !s.walletId)) {
    await patchFinanceBotMeta(userId, {
      pendingWalletSelection: {
        items,
        settleDebtId: opts.settleDebtId || null,
        partialDebtSettlement: opts.partialDebtSettlement || null,
        debtSettlements: opts.debtSettlements || [],
        payBillId: opts.payBillId || null,
        pendingAuditBalances: opts.pendingAuditBalances || [],
        createdAt: new Date().toISOString(),
      },
    });
    await sendWalletSelectionPrompt(chatId, threadId, items, ov, opts.customPrompt || "", opts.sink);
    return { mode: "logger_pending_wallet", count: items.length };
  }

  const saved = await saveAndConfirmTransactions(userId, chatId, threadId, items, ov, opts);
  return { mode: "logger_saved", count: saved.length };
}

async function completePendingTransferSelection(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  pending: NonNullable<Awaited<ReturnType<typeof getFinanceBotMeta>>["pendingWalletSelection"]>,
  wallet: DiabloWallet,
  ov: FinanceOverview,
  sink?: string[]
) {
  const transfers = pending.transfers || [];
  const hasCollision = transfers.some(
    (tr) => (!tr.fromWalletId && tr.toWalletId === wallet.id) || (!tr.toWalletId && tr.fromWalletId === wallet.id)
  );
  if (hasCollision) {
    await sendFinanceReply({
      chatId,
      threadId,
      text: `Maaf ${getAgentMeta(ov).call}, dompet asal dan tujuan tidak boleh sama (*${wallet.name}*). Pilih dompet lain ya.`,
      sink,
    });
    return { ok: false, sameWallet: true };
  }

  const filledTransfers = transfers.map((tr) => ({
    ...tr,
    fromWalletId: tr.fromWalletId || wallet.id,
    toWalletId: tr.toWalletId || wallet.id,
  }));

  const hasItems = Boolean(pending.items?.length);
  const trRes = await executeAndConfirmTransfers(userId, chatId, threadId, filledTransfers, {
    clearPending: !hasItems,
    sink,
  });

  if (hasItems) {
    const resolvedItems = pending.items.map((it) =>
      it.walletId ? it : { ...it, walletId: wallet.id, walletName: wallet.name, paymentMethod: wallet.name }
    );
    await saveAndConfirmTransactions(userId, chatId, threadId, resolvedItems, trRes.overview, {
      settleDebtId: pending.settleDebtId || null,
      partialDebtSettlement: pending.partialDebtSettlement || null,
      debtSettlements: pending.debtSettlements || [],
      payBillId: pending.payBillId || null,
      pendingAuditBalances: pending.pendingAuditBalances || [],
      sink,
    });
  } else if (pending.pendingAuditBalances?.length) {
    await sendAuditBalancePrompt(userId, chatId, threadId, trRes.overview, pending.pendingAuditBalances, getAgentMeta(trRes.overview).call, sink);
  }
  return { ok: true, sameWallet: false };
}

// ============================================================================
// High-Level Command Replies
// ============================================================================

async function sendWebLinkReply(userId: string, chatId: number, threadId: number | undefined, call: string, sink?: string[]) {
  const loginUrl = await buildCielFinanceUrl(userId, "/finance");
  await sendFinanceReply({
    chatId,
    threadId,
    text: `Siap ${call}, ini tautan langsung ke Ciel Finance Dashboard (berlaku 10 menit):\n\n👉 [Buka Ciel Finance](${loginUrl})`,
    replyMarkup: { inline_keyboard: [[{ text: "🔑 Buka Ciel Finance", url: loginUrl }]] },
    sink,
  });
}

async function sendMidMonthAuditReply(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  ov: FinanceOverview,
  opts: { forceReport?: boolean; withPdf?: boolean; sink?: string[] } = {}
) {
  const audit = computeMidMonthAudit(ov, ov.transactions);
  const webUrl = await buildCielFinanceUrl(userId, `/finance?tab=laporan&period=${encodeURIComponent(audit.period.key)}`);
  if (!opts.forceReport && !audit.preAuditChecklist.isReady) {
    const pre = buildMidMonthPreAuditTelegramMessage(ov, audit, webUrl);
    await sendFinanceReply({ chatId, threadId, text: pre.text, replyMarkup: pre.replyMarkup, mirrorUserId: userId, sink: opts.sink });
    return { mode: "mid_audit_pre_checklist" };
  }
  const { text, replyMarkup } = buildMidMonthTelegramReport(audit, webUrl);
  await sendFinanceReply({ chatId, threadId, text, replyMarkup, mirrorUserId: userId, sink: opts.sink });
  if (chatId && opts.withPdf !== false) {
    const pdfBuf = buildMidMonthAuditPdf(audit, ov);
    await sendTelegramDocument({
      chatId,
      messageThreadId: threadId,
      buffer: pdfBuf,
      filename: `ciel-mid-month-audit-${audit.period.key}.pdf`,
      caption: `📄 Mid-Month Audit Report (${audit.period.shortLabel})`,
    });
  }
  await mutateFinanceProfile(userId, { action: "record_mid_audit", period: audit.period.key }).catch(() => {});
  return { mode: "mid_audit_report" };
}

async function sendLaporanReply(
  userId: string,
  chatId: number,
  threadId: number | undefined,
  ov: FinanceOverview,
  periodChoice: "current" | "previous" = "current",
  sink?: string[]
) {
  let report = computePeriodReport(ov, ov.transactions);
  if (periodChoice === "previous" || report.summary.txCount === 0) {
    const prevKey = getPreviousPeriodKey(report.period.key);
    const prevReport = computePeriodReport(ov, ov.transactions, prevKey);
    if (periodChoice === "previous" || prevReport.summary.txCount > 0) report = prevReport;
  }
  const reportUrl = await buildCielFinanceUrl(userId, `/finance?tab=laporan&period=${encodeURIComponent(report.period.key)}`);
  const { text, replyMarkup } = buildPeriodTelegramReport(report, reportUrl);
  await sendFinanceReply({ chatId, threadId, text, replyMarkup, mirrorUserId: userId, sink });
}

async function sendFinanceRekapReply(userId: string, chatId: number, threadId: number | undefined, ov: FinanceOverview, sink?: string[]) {
  const walletLines = ov.wallets.map((w) => `${walletEmoji(w)} ${w.name}: *${formatRupiah(w.balance)}*`).join("\n");
  const totalIncome = ov.budget.totalIncomeCycle || 0;
  const todayNonDaily = ov.budget.todayNonDailySpent || 0;
  const loginUrl = await buildCielFinanceUrl(userId, "/finance");
  const text =
    `📜 *Status Kas (${ov.cycle.daysRemaining} Hari ke Gajian)*\n\n` +
    `• Sisa Dana Harian Bersih: *${formatRupiah(ov.budget.remainingBudget)}*\n` +
    `• Jatah Aman Harian: *${formatRupiah(ov.budget.safeDailySpend)}/hari*\n` +
    `• Pengeluaran Harian Hari Ini: *${formatRupiah(ov.budget.todaySpent)}*${todayNonDaily > 0 ? ` (+${formatRupiah(todayNonDaily)} non-harian)` : ""}\n` +
    (totalIncome > 0 ? `• Pemasukan Siklus Ini: *+${formatRupiah(totalIncome)}*\n` : "") +
    `• Needs vs Wants: *${ov.leakDetector.needsPercent}% vs ${ov.leakDetector.wantsPercent}%*\n\n` +
    (walletLines ? `${MSG_DIVIDER}\n*Rincian Sumber Dana*\n${walletLines}\n\n` : "") +
    `_${ov.agentReply}_`;

  await sendFinanceReply({
    chatId,
    threadId,
    text,
    replyMarkup: { inline_keyboard: [[{ text: "🔑 Buka Ciel Finance", url: loginUrl }]] },
    mirrorUserId: userId,
    sink,
  });
}

async function sendAnalisisReply(userId: string, chatId: number, threadId: number | undefined, ov: FinanceOverview, call: string, sink?: string[]) {
  const statusIcon = ov.status === "AMAN" ? "🟢" : ov.status === "HATI_HATI" ? "🟡" : "🔴";
  const statusLabel = ov.status === "AMAN" ? "Aman" : ov.status === "HATI_HATI" ? "Hati-hati" : "Bahaya";
  const topCats = ov.categories.slice(0, 4).map((c) => `• ${c.category}: *${formatRupiah(c.spent)}* (${c.percent}%)`).join("\n");
  const varLines = ov.variableAverages
    .filter((v) => v.total > 0)
    .map((v) => `• ${v.label}: rata-rata *${formatRupiah(v.avgMonthly)}/bln*`)
    .join("\n");
  const loginUrl = await buildCielFinanceUrl(userId, "/finance?tab=laporan");
  const text =
    `📊 *Laporan Analisis Finansial ${call}*\n\n${statusIcon} Status: *${statusLabel}*\n_${ov.agentReply}_\n\n${MSG_DIVIDER}\n` +
    `💰 *Siklus (${ov.cycle.daysRemaining} Hari ke Gajian)*\n` +
    `• Sisa Dana Harian Bersih: *${formatRupiah(ov.budget.remainingBudget)}*\n` +
    `• Terpakai Harian: *${formatRupiah(ov.budget.spent)}*\n` +
    `• Jatah Aman: *${formatRupiah(ov.budget.safeDailySpend)}/hari*\n\n` +
    `🛍️ *Kategori Terbesar*\n${topCats || "• _Belum ada pengeluaran._"}` +
    (varLines ? `\n\n⚡ *Rata-rata Rutin Variabel*\n${varLines}` : "");

  await sendFinanceReply({
    chatId,
    threadId,
    text,
    replyMarkup: { inline_keyboard: [[{ text: "🔑 Buka Laporan Lengkap", url: loginUrl }]] },
    mirrorUserId: userId,
    sink,
  });
}

async function sendGajianReply(userId: string, chatId: number, threadId: number | undefined, ov: FinanceOverview, sink?: string[]) {
  const webUrl = await buildCielFinanceUrl(userId, "/finance?tab=tabungan&subTab=gajian");
  const { text, replyMarkup } = buildPaydayChecklistTelegramMessage(ov, webUrl);
  await sendFinanceReply({ chatId, threadId, text, replyMarkup, mirrorUserId: userId, sink });
}

async function sendWishlistViewReply(userId: string, chatId: number, threadId: number | undefined, ov: FinanceOverview, sink?: string[]) {
  const wishUrl = await buildCielFinanceUrl(userId, "/finance?tab=tabungan&subTab=wishlist");
  await sendFinanceReply({
    chatId,
    threadId,
    text: buildWishlistText(ov),
    replyMarkup: { inline_keyboard: [[{ text: "🛍️ Kelola Wishlist di Web", url: wishUrl }]] },
    mirrorUserId: userId,
    sink,
  });
}

async function sendWishlistBuyPrompt(chatId: number, threadId: number | undefined, matched: DiabloWishlist, ov: FinanceOverview, sink?: string[]) {
  const unlocked = ov.wallets.filter((w) => !w.locked);
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < unlocked.length; i += 2) {
    rows.push(
      unlocked.slice(i, i + 2).map((w) => ({
        text: `${walletEmoji(w)} ${w.name}`,
        callback_data: `buy_wish:${matched.id}:${w.id}`,
      }))
    );
  }
  rows.push([{ text: "✅ Tandai Dibeli (Tanpa Potong Saldo)", callback_data: `buy_wish:${matched.id}:none` }]);
  rows.push([{ text: "❌ Batal", callback_data: "buy_wish:cancel" }]);
  await sendFinanceReply({
    chatId,
    threadId,
    text: `🛍️ *Beli Wishlist: ${matched.name}* (${formatRupiah(matched.price)})\nPilih sumber dana untuk mencatat pengeluarannya:`,
    replyMarkup: { inline_keyboard: rows },
    sink,
  });
}

// ============================================================================
// Callback Query Handler
// ============================================================================

const FINANCE_CALLBACK_PREFIXES = [
  "past_time:",
  "pick_wallet:",
  "switch_wallet:",
  "audit_cancel",
  "audit_apply",
  "midaudit_generate",
  "midaudit_pdf",
  "pay_bill:",
  "debt_lunas:",
  "inst_pay:",
  "debt_simplify",
  "split_refund:",
  "split_debt:",
  "split_ignore",
  "buy_wish:",
  "payday_done:",
];

export function isFinanceCallbackData(data: string): boolean {
  return FINANCE_CALLBACK_PREFIXES.some((p) => (p.endsWith(":") ? data.startsWith(p) : data === p));
}

export async function handleFinanceTelegramCallback(ctx: TelegramCallbackContext): Promise<boolean> {
  const { callbackId, data, chatId, messageId, threadId, userId } = ctx;
  if (!isFinanceCallbackData(data)) return false;

  const [ov, meta] = await Promise.all([getFinanceOverview(userId, false), getFinanceBotMeta(userId)]);
  const call = getAgentMeta(ov).call;

  if (data === "past_time:cancel") {
    await patchFinanceBotMeta(userId, { pendingPastExpense: null });
    await answerCallbackQuery(callbackId, "Catatan dibatalkan");
    await sendFinanceReply({ chatId, threadId, text: `Siap ${call}, catatan transaksi tertunda dibatalkan.` });
    return true;
  }

  if (data.startsWith("past_time:")) {
    const [hStr, mStr] = data.replace("past_time:", "").split(":");
    const hour = parseInt(hStr, 10);
    const minute = parseInt(mStr, 10) || 0;
    const pending = meta.pendingPastExpense;
    let pendingItems = pending?.items || [];
    if (!pendingItems.length) {
      const untimed = ov.transactions.filter((t) => t.timeKnown === false && t.source !== "bank-saqu");
      if (untimed.length > 0) {
        const latestDay = toWibParts(untimed[0].createdAt);
        pendingItems = untimed
          .filter((t) => {
            const p = toWibParts(t.createdAt);
            return p.year === latestDay.year && p.month === latestDay.month && p.date === latestDay.date;
          })
          .map((t) => ({ ...t, timeKnown: false }));
      }
    }
    if (!pendingItems.length) {
      await answerCallbackQuery(callbackId, "Tidak ada catatan tertunda");
      return true;
    }
    const resolved = pendingItems.map((it) => {
      if (it.timeKnown !== false) return it;
      const w = toWibParts(it.createdAt);
      return { ...it, createdAt: fromWib(w.year, w.month, w.date, hour, minute).toISOString(), timeKnown: true };
    });
    await patchFinanceBotMeta(userId, { pendingPastExpense: null });
    await answerCallbackQuery(callbackId, "Waktu dicatat!");
    await processParsedTransactions(userId, chatId, threadId, resolved, ov, {
      settleDebtId: pending?.settleDebtId || null,
      partialDebtSettlement: pending?.partialDebtSettlement || null,
      debtSettlements: pending?.debtSettlements || [],
      payBillId: pending?.payBillId || null,
      pendingAuditBalances: pending?.pendingAuditBalances || [],
    });
    return true;
  }

  if (data === "pick_wallet:cancel") {
    await patchFinanceBotMeta(userId, { pendingWalletSelection: null });
    await clearInlineKeyboard(chatId, messageId);
    await answerCallbackQuery(callbackId, "Dibatalkan");
    await sendFinanceReply({ chatId, threadId, text: `Siap ${call}, catatan transaksi telah dibatalkan.` });
    return true;
  }

  if (data.startsWith("pick_wallet:")) {
    const chosenId = data.replace("pick_wallet:", "");
    const pending = meta.pendingWalletSelection;
    if (!pending?.items?.length && !pending?.transfers?.length) {
      await answerCallbackQuery(callbackId, "Catatan sudah tersimpan / kedaluwarsa");
      return true;
    }
    const wallet = resolveWallet(ov.wallets, chosenId);
    if (!wallet) {
      await answerCallbackQuery(callbackId, "Dompet tidak ditemukan");
      return true;
    }
    if (pending.mode === "transfer" && pending.transfers?.length) {
      const res = await completePendingTransferSelection(userId, chatId, threadId, pending, wallet, ov);
      if (res.sameWallet) {
        await answerCallbackQuery(callbackId, "Dompet asal & tujuan sama");
        return true;
      }
      await clearInlineKeyboard(chatId, messageId);
      await answerCallbackQuery(callbackId, "Transfer dicatat!");
      return true;
    }
    const resolvedItems = pending.items.map((it) =>
      it.walletId ? it : { ...it, walletId: wallet.id, walletName: wallet.name, paymentMethod: wallet.name }
    );
    await clearInlineKeyboard(chatId, messageId);
    await answerCallbackQuery(callbackId, `Masuk ke ${wallet.name}!`);
    await saveAndConfirmTransactions(userId, chatId, threadId, resolvedItems, ov, {
      settleDebtId: pending.settleDebtId || null,
      partialDebtSettlement: pending.partialDebtSettlement || null,
      debtSettlements: pending.debtSettlements || [],
      payBillId: pending.payBillId || null,
      pendingAuditBalances: pending.pendingAuditBalances || [],
    });
    return true;
  }

  if (data.startsWith("switch_wallet:")) {
    const [, txId, targetWalletId] = data.split(":");
    const tx = ov.transactions.find((t) => t.id === txId);
    const targetW = resolveWallet(ov.wallets, targetWalletId);
    if (!tx || !targetW) {
      await answerCallbackQuery(callbackId, "Transaksi/dompet tidak ditemukan");
      return true;
    }
    await updateFinanceTransaction({ userId, txId, walletId: targetW.id });
    const fresh = await getFinanceOverview(userId, false);
    await answerCallbackQuery(callbackId, `Dipindahkan ke ${targetW.name}!`);
    const summary = fresh.wallets
      .filter((w) => !w.locked)
      .map((w) => `${walletEmoji(w)} ${w.name}: *${formatRupiah(w.balance)}*`)
      .join("\n");
    await sendFinanceReply({
      chatId,
      threadId,
      text: `🔄 Siap ${call}, *${tx.item}* (${formatRupiah(tx.amount)}) dipindahkan ke *${targetW.name}*.\n\n${MSG_DIVIDER}\n*Saldo Terbaru*\n${summary}`,
      mirrorUserId: userId,
    });
    return true;
  }

  if (data === "audit_cancel") {
    await patchFinanceBotMeta(userId, { pendingAuditAdjustment: null });
    await answerCallbackQuery(callbackId, "Saldo tidak diubah");
    await sendFinanceReply({ chatId, threadId, text: `Siap ${call}, saldo catatan dibiarkan apa adanya.` });
    return true;
  }

  if (data === "audit_apply") {
    const pendingItems = meta.pendingAuditAdjustment?.items || [];
    if (!pendingItems.length) {
      await answerCallbackQuery(callbackId, "Tidak ada penyesuaian audit tertunda");
      return true;
    }
    await mutateFinanceProfile(userId, { action: "audit_apply", items: pendingItems });
    await answerCallbackQuery(callbackId, "Saldo disesuaikan!");
    const lines = pendingItems.map((it) => `• *${it.walletName}*: ${formatRupiah(it.actual)}`).join("\n");
    await sendFinanceReply({
      chatId,
      threadId,
      text: `✅ Siap ${call}, saldo telah disesuaikan ke angka real:\n${lines}\n\n_Semua gap kini sudah 0._`,
      replyMarkup: { inline_keyboard: [[{ text: "📊 Terbitkan Mid-Month Report + PDF", callback_data: "midaudit_generate" }]] },
      mirrorUserId: userId,
    });
    return true;
  }

  if (data === "midaudit_generate") {
    await answerCallbackQuery(callbackId, "Menyusun Mid-Month Report & PDF...");
    await sendMidMonthAuditReply(userId, chatId, threadId, ov, { forceReport: true, withPdf: true });
    return true;
  }

  if (data === "midaudit_pdf") {
    const audit = computeMidMonthAudit(ov, ov.transactions);
    const pdfBuf = buildMidMonthAuditPdf(audit, ov);
    await answerCallbackQuery(callbackId, "Mengirim file PDF Audit...");
    await sendTelegramDocument({
      chatId,
      messageThreadId: threadId,
      buffer: pdfBuf,
      filename: `ciel-mid-month-audit-${audit.period.key}.pdf`,
      caption: `📄 Mid-Month Audit Report (${audit.period.shortLabel})`,
    });
    return true;
  }

  if (data.startsWith("pay_bill:")) {
    const fcId = data.replace("pay_bill:", "");
    const fc = findFixedCost(ov, fcId);
    if (!fc) {
      await answerCallbackQuery(callbackId, "Tagihan tidak ditemukan");
      return true;
    }
    const payAmt = fc.isSinkingFund && (fc.cycleMonths || 1) > 1 ? fc.amount * fc.cycleMonths : fc.amount;
    await answerCallbackQuery(callbackId, "Pilih dana pembayaran");
    await processParsedTransactions(
      userId,
      chatId,
      threadId,
      [
        {
          type: "expense",
          amount: payAmt,
          item: `Bayar ${fc.name.split("(")[0].trim()}`,
          category: "Tagihan",
          intent: "NEED",
          walletId: "",
          createdAt: new Date().toISOString(),
          timeKnown: true,
          source: "telegram-bill",
        },
      ],
      ov,
      {
        payBillId: fc.id,
        customPrompt: `📌 *Bayar tagihan ${fc.name.split("(")[0].trim()} pakai dana mana, ${call}?*`,
      }
    );
    return true;
  }

  if (data.startsWith("debt_lunas:")) {
    const debtId = data.replace("debt_lunas:", "");
    const debt = ov.debts.find((d) => d.id === debtId && d.status !== "paid");
    if (!debt) {
      await answerCallbackQuery(callbackId, "Utang/piutang sudah lunas atau tidak ditemukan");
      return true;
    }
    if (!debt.amount || debt.amount <= 0) {
      await answerCallbackQuery(callbackId, "Sebutkan nominalnya dulu");
      await sendFinanceReply({
        chatId,
        threadId,
        text: `Nominal *${debt.person}* belum diisi ${call}. Ketik misal: \`udah bayar ${debt.person} 50k pake cash\`.`,
      });
      return true;
    }
    const isPiutang = debt.type === "piutang";
    await answerCallbackQuery(callbackId, "Pilih sumber/tujuan dana");
    await processParsedTransactions(
      userId,
      chatId,
      threadId,
      [
        {
          type: isPiutang ? "income" : "expense",
          amount: debt.amount,
          item: isPiutang ? `Pelunasan piutang ${debt.person}` : `Bayar utang ${debt.person}`,
          category: isPiutang ? "Pemasukan" : "Tagihan",
          intent: isPiutang ? "INCOME" : "NEED",
          walletId: "",
          createdAt: new Date().toISOString(),
          timeKnown: true,
          notes: debt.note || "",
          source: "telegram-debt",
        },
      ],
      ov,
      {
        settleDebtId: debt.id,
        customPrompt: isPiutang
          ? `💚 *Pelunasan piutang ${debt.person} masuk ke dana mana, ${call}?*`
          : `🔻 *Bayar utang ${debt.person} pakai dana mana, ${call}?*`,
      }
    );
    return true;
  }

  if (data.startsWith("inst_pay:")) {
    const instId = data.replace("inst_pay:", "");
    const inst = ov.installments.find((x) => x.id === instId && x.status !== "paid");
    if (!inst) {
      await answerCallbackQuery(callbackId, "Cicilan tidak ditemukan atau sudah lunas");
      return true;
    }
    const wallet = resolveWallet(ov.wallets, inst.targetWalletId || "saqu_utama");
    const res = await mutateFinanceProfile(userId, {
      action: "pay_installment",
      installmentId: instId,
      walletId: wallet?.id || "",
      logTx: true,
    });
    if (!res.ok) {
      await answerCallbackQuery(callbackId, "Gagal mencatat cicilan");
      return true;
    }
    await clearInlineKeyboard(chatId, messageId);
    const fresh = await getFinanceOverview(userId, false);
    const updated = fresh.installments.find((x) => x.id === instId);
    const remaining = updated ? Math.max(0, updated.totalAmount - updated.paidAmount) : 0;
    const targetW = fresh.wallets.find((w) => w.id === (wallet?.id || inst.targetWalletId));
    await answerCallbackQuery(callbackId, "Cicilan tercatat!");
    if (updated) {
      await sendFinanceReply({
        chatId,
        threadId,
        text:
          `✅ *Cicilan Masuk Tercatat!*\n` +
          `• *${updated.label || updated.person}*: *+${formatRupiah(inst.monthlyAmount)}*\n` +
          `• Progress: *${updated.paidCount}/${updated.totalMonths} bln*` +
          (updated.status === "paid" ? " *(LUNAS!)*" : ` • Sisa pokok: *${formatRupiah(remaining)}*`) +
          (targetW ? `\n• Saldo ${targetW.name}: *${formatRupiah(targetW.balance)}*` : ""),
        mirrorUserId: userId,
      });
    }
    return true;
  }

  if (data === "debt_simplify") {
    const res = await mutateFinanceProfile(userId, { action: "simplify_debts" });
    await clearInlineKeyboard(chatId, messageId);
    const fresh = await getFinanceOverview(userId, false);
    await answerCallbackQuery(callbackId, res.reply);
    await sendFinanceReply({
      chatId,
      threadId,
      text: `⚖️ ${res.reply}\n\n${buildDebtsListText(fresh)}`,
      replyMarkup: buildDebtsReplyMarkup(fresh),
      mirrorUserId: userId,
    });
    return true;
  }

  if (data.startsWith("split_refund:")) {
    const [, walletId, amtStr] = data.split(":");
    const amt = Math.round(Number(amtStr) || 0);
    const targetW = ov.wallets.find((w) => w.id === walletId);
    if (!targetW || amt <= 0) {
      await answerCallbackQuery(callbackId, "Data split/dompet tidak valid");
      return true;
    }
    const nextWallets = ov.wallets.map((w) => (w.id === targetW.id ? { ...w, balance: w.balance + amt } : w));
    await mutateFinanceProfile(userId, { action: "update_wallets", wallets: nextWallets });
    await clearInlineKeyboard(chatId, messageId);
    await answerCallbackQuery(callbackId, `+${formatCompactRp(amt)} ke ${targetW.name}`);
    await sendFinanceReply({
      chatId,
      threadId,
      text: `✅ Siap ${call}, patungan *+${formatRupiah(amt)}* dikembalikan ke ${walletEmoji(targetW)} *${targetW.name}*.\n• Saldo kini: *${formatRupiah(targetW.balance + amt)}*`,
      mirrorUserId: userId,
    });
    return true;
  }

  if (data.startsWith("split_debt:")) {
    const [, txId, amtStr] = data.split(":");
    const amt = Math.round(Number(amtStr) || 0);
    if (amt <= 0) {
      await answerCallbackQuery(callbackId, "Nominal tidak valid");
      return true;
    }
    const tx = ov.transactions.find((t) => t.id === txId);
    const label = tx?.item ? `Patungan ${tx.item}` : "Patungan";
    await mutateFinanceProfile(userId, {
      action: "add_debt",
      type: "piutang",
      person: label,
      amount: amt,
      note: tx ? `Split bill dari ${tx.item}` : "Split bill",
    });
    await clearInlineKeyboard(chatId, messageId);
    await answerCallbackQuery(callbackId, "Piutang patungan dicatat!");
    await sendFinanceReply({
      chatId,
      threadId,
      text: `🧾 Siap ${call}, dicatat ke *Piutang*:\n• Nama: *${label}*\n• Nominal: *${formatRupiah(amt)}*`,
      mirrorUserId: userId,
    });
    return true;
  }

  if (data === "split_ignore") {
    await clearInlineKeyboard(chatId, messageId);
    await answerCallbackQuery(callbackId, "Saldo dibiarkan tetap");
    return true;
  }

  if (data.startsWith("buy_wish:")) {
    const [, wishId, walletIdOrNone] = data.split(":");
    if (wishId === "cancel") {
      await clearInlineKeyboard(chatId, messageId);
      await answerCallbackQuery(callbackId, "Pembelian wishlist dibatalkan");
      return true;
    }
    const wish = ov.wishlists.find((w) => w.id === wishId);
    if (!wish) {
      await answerCallbackQuery(callbackId, "Item wishlist tidak ditemukan");
      return true;
    }
    const isNoLog = !walletIdOrNone || walletIdOrNone === "none";
    await mutateFinanceProfile(userId, {
      action: "buy_wishlist",
      wishlistId: wishId,
      walletId: isNoLog ? "" : walletIdOrNone,
      logTx: !isNoLog,
    });
    await clearInlineKeyboard(chatId, messageId);
    const fresh = await getFinanceOverview(userId, false);
    const w = !isNoLog ? fresh.wallets.find((x) => x.id === walletIdOrNone) : undefined;
    await answerCallbackQuery(callbackId, `Wishlist ${wish.name} ditandai dibeli!`);
    await sendFinanceReply({
      chatId,
      threadId,
      text:
        `🛍️ *Wishlist Terbeli!*\n• Item: *${wish.name}*\n• Nominal: *${formatRupiah(wish.price)}*` +
        (w ? `\n• Sumber Dana: ${walletEmoji(w)} *${w.name}* → Sisa *${formatRupiah(w.balance)}*` : `\n• _(Ditandai dibeli tanpa potong saldo)_`),
      mirrorUserId: userId,
    });
    return true;
  }

  if (data.startsWith("payday_done:")) {
    const stepId = data.slice("payday_done:".length).trim();
    const res = await mutateFinanceProfile(userId, {
      action: "complete_payday_step",
      stepId,
      applyWallet: true,
    });
    if (!res.ok) {
      await answerCallbackQuery(callbackId, res.reply);
      return true;
    }
    const fresh = await getFinanceOverview(userId, false);
    const step = fresh.paydayChecklistComputed.items.find((x) => x.id === stepId);
    await answerCallbackQuery(callbackId, step ? `✅ ${step.label} selesai!` : "Selesai!");
    const webUrl = await buildCielFinanceUrl(userId, "/finance?tab=tabungan&subTab=gajian");
    const updatedMsg = buildPaydayChecklistTelegramMessage(fresh, webUrl);
    const pc = fresh.paydayChecklistComputed;
    await sendFinanceReply({
      chatId,
      threadId,
      text:
        `✅ *${step?.label || stepId}* (${formatRupiah(step?.amount || 0)}) selesai!\n\n` +
        `📊 Progres Bagi Gaji: *${pc.doneCount}/${pc.totalCount} selesai*` +
        (pc.allDone ? `\n🎉 *Semua alokasi gaji bulan ini sudah beres, ${call}!*` : ""),
      replyMarkup: updatedMsg.replyMarkup,
      mirrorUserId: userId,
    });
    return true;
  }

  return false;
}

// ============================================================================
// Finance Slash Commands & Message Routing
// ============================================================================

const FINANCE_GLOBAL_COMMANDS = [
  "/saldo",
  "/surplus",
  "/reminder",
  "/tagihan",
  "/utang",
  "/piutang",
  "/audit",
  "/midaudit",
  "/midreport",
  "/audit14",
  "/laporan",
  "/report",
  "/analisis",
  "/analysis",
  "/gajian",
  "/wishlist",
  "/nabung",
  "/undo",
  "/setgaji",
  "/tanya",
  "/dashboard",
];

export function isFinanceSlashCommand(text: string): boolean {
  const firstToken = text.trim().split(/\s+/)[0].toLowerCase().split("@")[0];
  return FINANCE_GLOBAL_COMMANDS.includes(firstToken);
}

export function hasFinanceOrDebtSignal(text: string): boolean {
  return (
    isFinanceSlashCommand(text) ||
    hasExpenseNominal(text) ||
    /\b(?:utang|hutang|piutang|bayarin|talangin|nalangin|minjemin|pinjemin|dibayarin|ditalangin)\b/i.test(
      text
    )
  );
}

export async function handleFinanceTelegramMessage(
  ctx: TelegramFinanceMessageContext,
  externalSink?: string[]
): Promise<void> {
  const { userId, chatId, messageId, threadId, text, photoBase64, photoMimeType, photoFileId, messageTime } = ctx;
  const lower = text.toLowerCase();
  const hasNominal = hasExpenseNominal(text);
  const sentSink: string[] = externalSink || [];
  if (ctx.skipFoodCrossLog) {
    SKIP_FOOD_CROSSLOG_SINKS.add(sentSink);
  }
  try {

  // Record user message to Ciel 2-way mirror chat (Web route inserts its own userMessage)
  if (ctx.source !== "web") {
    await insertChatMessage({
      userId,
      topic: "finance",
      sender: "user",
      source: "telegram",
      body: text || "[Foto struk/mutasi]",
      telegramMessageId: messageId,
      telegramThreadId: threadId,
      telegramFileId: photoFileId,
    }).catch(() => {});
  }

  const [ov, meta] = await Promise.all([getFinanceOverview(userId, false), getFinanceBotMeta(userId)]);
  const tgName = [ctx.firstName, ctx.lastName].filter(Boolean).join(" ");
  if ((!ov.ownerName || !meta.telegramName || !ov.telegramUsername) && (tgName || ctx.username)) {
    await patchFinanceBotMeta(userId, {
      ownerName: ov.ownerName || tgName || (userId === "1128526190" ? "Alfin" : ""),
      telegramName: meta.telegramName || tgName,
      telegramUsername: ov.telegramUsername || ctx.username || (userId === "1128526190" ? "nocelestial14" : ""),
    }).catch(() => {});
  }
  const agentMeta = getAgentMeta(ov);
  const userCall = agentMeta.call;

  const finalizeHistory = async () => {
    if (text && sentSink.length > 0) {
      await appendFinanceChatHistory(userId, text, sentSink[sentSink.length - 1]).catch(() => {});
    }
  };

  // 1. Web dashboard quick command
  if (
    text === "/web" ||
    text.startsWith("/web@") ||
    text === "/dashboard" ||
    text.startsWith("/dashboard@") ||
    /^(?:web|website|dashboard|buka\s+web|buka\s+dashboard|link\s+(?:web|dashboard))$/i.test(lower)
  ) {
    await sendWebLinkReply(userId, chatId, threadId, userCall, sentSink);
    await finalizeHistory();
    return;
  }

  // 2. /undo or cancel active pending action
  const hasActivePending =
    (isPendingFresh(meta.pendingWalletSelection) &&
      Boolean(meta.pendingWalletSelection?.items?.length || meta.pendingWalletSelection?.transfers?.length)) ||
    (isPendingFresh(meta.pendingPastExpense) && Boolean(meta.pendingPastExpense?.items?.length)) ||
    Boolean(meta.pendingAuditAdjustment);

  if (
    text === "/undo" ||
    text.startsWith("/undo@") ||
    /^(?:tolong\s+)?(?:undo|batal(?:in|kan)?(?:\s+(?:transaksi|catatan|catetan)(?:\s+terakhir)?)?|hapus\s+(?:transaksi|catatan|catetan)\s+terakhir|salah\s+catat)(?:\s+(?:dong|ya|aja|deh|lah|tuan))?$/i.test(
      lower
    ) ||
    (hasActivePending &&
      /^(?:tolong\s+)?(?:gajadi|ga\s*jadi|gak\s*jadi|nggak\s*jadi|cancel|skip)(?:\s+(?:aja|deh|ya|dong|lah|tuan))?$/i.test(
        lower
      ))
  ) {
    if (hasActivePending) {
      await patchFinanceBotMeta(userId, { pendingPastExpense: null, pendingWalletSelection: null, pendingAuditAdjustment: null });
      await sendFinanceReply({ chatId, threadId, text: `Siap ${userCall}, aksi tertunda dibatalkan.`, mirrorUserId: userId, sink: sentSink });
      await finalizeHistory();
      return;
    }
    const removed = await undoLastFinanceTransaction(userId);
    const reply = removed
      ? `Siap ${userCall}. Catatan terakhir (*${removed.item}* - ${formatRupiah(removed.amount)}${removed.walletName ? ` • ${removed.walletName}` : ""}) telah dibatalkan & saldo dikembalikan.`
      : `Maaf ${userCall}, tidak ada transaksi yang bisa dibatalkan.`;
    await sendFinanceReply({ chatId, threadId, text: reply, mirrorUserId: userId, sink: sentSink });
    await finalizeHistory();
    return;
  }

  // 3. /nabung <pos> <nominal>
  if (lower.startsWith("/nabung")) {
    const raw = text.replace(/^\/nabung(?:@\S+)?\s*/i, "").trim();
    const match = raw.match(/^(.+?)\s+([\d.,]+)\s*(jt|juta|rb|ribu|k)?$/i);
    if (!match) {
      const potsList = ov.savingsPots.map((p) => `• *${p.name}*`).join("\n");
      await sendFinanceReply({
        chatId,
        threadId,
        text: `Siap ${userCall}. Format menabung:\n\`/nabung <nama pos> <nominal>\` atau ketik santai \`nabung 300rb buat liburan\`.\n\nPos tabungan saat ini:\n${potsList || "- Belum ada pos"}`,
        sink: sentSink,
      });
      await finalizeHistory();
      return;
    }
    const potName = match[1].trim();
    const amount = parseNominalString(match[2], match[3]);
    const targetPot = findSavingsPot(ov, potName);
    if (!targetPot || amount <= 0) {
      await sendFinanceReply({
        chatId,
        threadId,
        text: `Maaf ${userCall}, pos "${potName}" tidak ditemukan atau nominal tidak valid.`,
        sink: sentSink,
      });
      await finalizeHistory();
      return;
    }
    await mutateFinanceProfile(userId, { action: "add_to_pot", potId: targetPot.id, amount });
    const fresh = await getFinanceOverview(userId, false);
    const updatedPot = fresh.savingsPots.find((p) => p.id === targetPot.id) || targetPot;
    const pct = updatedPot.target > 0 ? Math.min(100, Math.round((updatedPot.saved / updatedPot.target) * 100)) : 0;
    await sendFinanceReply({
      chatId,
      threadId,
      text: `💰 *Setoran Tabungan Berhasil!*\n• Pos: *${updatedPot.name}*\n• Setoran: *+${formatRupiah(amount)}*\n• Terkumpul: *${formatRupiah(updatedPot.saved)}* / ${formatRupiah(updatedPot.target)} (${pct}%)`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  // 4. /reset
  if (text === "/reset" || text.startsWith("/reset@")) {
    await clearFinanceUserData(userId);
    const loginUrl = await buildCielFinanceUrl(userId, "/finance");
    await sendFinanceReply({
      chatId,
      threadId,
      text: `Siap ${userCall}. Seluruh data finance dibersihkan. Atur ulang lewat \`/setgaji 8jt 25\` atau Web Ciel Finance.`,
      replyMarkup: { inline_keyboard: [[{ text: "⚙️ Atur Pundi-pundi", url: loginUrl }]] },
      sink: sentSink,
    });
    return;
  }

  // 5. /setgaji
  const isSetGajiCmd = lower.startsWith("/setgaji");
  const naturalGajiMatch = text.match(/^(?:atur\s+|set\s+)?(?:gaji|budget|pendapatan|penghasilan)(?:ku)?\s+([\d.,]+)\s*(jt|juta|rb|ribu|k)?(?:\s+(?:tanggal|tgl)?\s*(\d{1,2}))?$/i);
  if (isSetGajiCmd || naturalGajiMatch) {
    const match = isSetGajiCmd
      ? text.replace(/^\/setgaji(?:@\S+)?\s*/i, "").trim().match(/^([\d.,]+)\s*(jt|juta|rb|ribu|k)?(?:\s+(\d{1,2}))?/i)
      : naturalGajiMatch;
    if (!match) {
      await sendFinanceReply({ chatId, threadId, text: `Format: \`/setgaji <nominal> <tgl_gajian>\``, sink: sentSink });
      return;
    }
    const num = parseNominalString(match[1], match[2]);
    const nextPayday = match[3] ? Math.min(28, Math.max(1, Number(match[3]))) : ov.paydayDate || 25;
    await patchFinanceBotMeta(userId, { monthlyIncome: num, paydayDate: nextPayday });
    await sendFinanceReply({
      chatId,
      threadId,
      text: `Siap ${userCall}. Pendapatan diperbarui menjadi *${formatRupiah(num)}* (Gajian tanggal *${nextPayday}*).`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  // Clear expired pending states (>30m)
  let pendingWalletSel = meta.pendingWalletSelection;
  let pendingPastExp = meta.pendingPastExpense;
  if (pendingWalletSel && !isPendingFresh(pendingWalletSel)) {
    pendingWalletSel = null;
    await patchFinanceBotMeta(userId, { pendingWalletSelection: null });
  }
  if (pendingPastExp && !isPendingFresh(pendingPastExp)) {
    pendingPastExp = null;
    await patchFinanceBotMeta(userId, { pendingPastExpense: null });
  }

  // 6. Pending wallet text reply
  if ((pendingWalletSel?.items?.length || pendingWalletSel?.transfers?.length) && !hasNominal && !photoBase64) {
    const looksLikeQuery =
      text.includes("?") ||
      /^(?:cek|lihat|liat|tanya|berapa|hapus|pindahin|rekap|laporan|analisis)\b/i.test(lower) ||
      /\bberapa\b/i.test(lower);
    if (!looksLikeQuery && pendingWalletSel) {
      if (pendingWalletSel.mode === "transfer" && pendingWalletSel.transfers?.length) {
        const cleanedWalletText = text
          .replace(/^(?:pake|pakai|dari|dr|masuk(?:\s+ke)?|ke|via|pindah(?:\s+ke)?)\s+/i, "")
          .replace(/\s+(?:aja|deh|ya|dong|lah|nih|bos|tuan|kak|bro)$/i, "")
          .trim();
        const matchedW = resolveWallet(ov.wallets, cleanedWalletText);
        if (matchedW) {
          await completePendingTransferSelection(userId, chatId, threadId, pendingWalletSel, matchedW, ov, sentSink);
          await finalizeHistory();
          return;
        }
      } else if (pendingWalletSel.items?.length) {
        const wRes = applyWalletReplyToPendingItems(pendingWalletSel.items, text, ov.wallets);
        if (wRes.matchedAny) {
          if (!wRes.allResolved) {
            await patchFinanceBotMeta(userId, {
              pendingWalletSelection: { ...pendingWalletSel, items: wRes.items, createdAt: new Date().toISOString() },
            });
            await sendWalletSelectionPrompt(chatId, threadId, wRes.items, ov, "", sentSink);
            await finalizeHistory();
            return;
          }
          await saveAndConfirmTransactions(userId, chatId, threadId, wRes.items, ov, {
            settleDebtId: pendingWalletSel.settleDebtId || null,
            partialDebtSettlement: pendingWalletSel.partialDebtSettlement || null,
            debtSettlements: pendingWalletSel.debtSettlements || [],
            payBillId: pendingWalletSel.payBillId || null,
            pendingAuditBalances: pendingWalletSel.pendingAuditBalances || [],
            sink: sentSink,
          });
          await finalizeHistory();
          return;
        }
      }
    }
  }

  // 7. Pending past time text reply
  const isTimeReplyCandidate =
    !hasNominal &&
    !photoBase64 &&
    hasTimeHint(text) &&
    !lower.includes("?") &&
    !/(?:berapa|boros|keluar|habis|rekap|analisis)/i.test(lower);
  if (isTimeReplyCandidate && pendingPastExp?.items?.length) {
    const updatedItems = applyTimeReplyToPendingItems(pendingPastExp.items, text);
    if (updatedItems.some((it) => it.timeKnown === false)) {
      await patchFinanceBotMeta(userId, {
        pendingPastExpense: { ...pendingPastExp, items: updatedItems, createdAt: new Date().toISOString() },
      });
      await sendPendingPastExpensePrompt(chatId, threadId, updatedItems, userCall, sentSink);
      await finalizeHistory();
      return;
    }
    await patchFinanceBotMeta(userId, { pendingPastExpense: null });
    await processParsedTransactions(userId, chatId, threadId, updatedItems, ov, {
      settleDebtId: pendingPastExp.settleDebtId || null,
      partialDebtSettlement: pendingPastExp.partialDebtSettlement || null,
      debtSettlements: pendingPastExp.debtSettlements || [],
      payBillId: pendingPastExp.payBillId || null,
      pendingAuditBalances: pendingPastExp.pendingAuditBalances || [],
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  // 8. Slash & fast queries (/saldo, /reminder, /utang, /audit, /midaudit, /laporan, /rekap, /analisis, /gajian, /wishlist)
  if (
    text === "/saldo" ||
    text.startsWith("/saldo@") ||
    text === "/surplus" ||
    text.startsWith("/surplus@") ||
    ["saldo", "cek saldo", "cek surplus", "surplus", "cek dana", "dompet"].includes(lower)
  ) {
    const loginUrl = await buildCielFinanceUrl(userId, "/finance");
    await sendFinanceReply({
      chatId,
      threadId,
      text: buildWalletSummaryText(ov),
      replyMarkup: { inline_keyboard: [[{ text: "🔑 Buka Ciel Finance", url: loginUrl }]] },
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  if (
    text === "/reminder" ||
    text.startsWith("/reminder@") ||
    text === "/tagihan" ||
    text.startsWith("/tagihan@") ||
    ["reminder", "cek reminder", "cek tagihan", "tagihan", "tagihan bulanan"].includes(lower)
  ) {
    const { text: remText, replyMarkup } = buildReminderTelegramMessage(ov, { onlyUrgent: false });
    await sendFinanceReply({ chatId, threadId, text: remText, replyMarkup, mirrorUserId: userId, sink: sentSink });
    await finalizeHistory();
    return;
  }

  if (
    text === "/utang" ||
    text.startsWith("/utang@") ||
    text === "/piutang" ||
    text.startsWith("/piutang@") ||
    ["utang", "piutang", "utang piutang", "cek utang", "cek piutang", "cek utang piutang"].includes(lower)
  ) {
    await sendFinanceReply({
      chatId,
      threadId,
      text: buildDebtsListText(ov),
      replyMarkup: buildDebtsReplyMarkup(ov),
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  if (text === "/audit" || text.startsWith("/audit@")) {
    await sendFinanceReply({
      chatId,
      threadId,
      text:
        `🔍 *Audit Saldo (Cek Surplus / Gap)*\n\n` +
        `Cukup ketik saldo asli di HP ${userCall} sekarang, contoh:\n` +
        `\`audit bni 35k cash 273k saqu 1.313jt spaylater 0\`\n\n` +
        `${agentMeta.name} akan langsung membandingkan saldo catatan vs saldo real.`,
      sink: sentSink,
    });
    return;
  }

  if (
    !hasNominal &&
    (text === "/midaudit" ||
      text.startsWith("/midaudit@") ||
      text === "/midreport" ||
      text.startsWith("/midreport@") ||
      text === "/audit14" ||
      text.startsWith("/audit14@") ||
      /\b(?:mid[\s-]?month|midly\s*month|audit\s*(?:tgl|tanggal)\s*14|laporan\s*(?:tgl|tanggal)\s*14|pdf\s*audit|audit\s*pdf|simulasi\s*(?:hemat\s*)?want|audit\s*rokok)\b/i.test(
        lower
      ))
  ) {
    const forceReport = /\b(?:pdf|report|laporan|rokok|simulasi|terbit)\b/i.test(lower) || lower.startsWith("/midreport");
    await sendMidMonthAuditReply(userId, chatId, threadId, ov, { forceReport, withPdf: true, sink: sentSink });
    await finalizeHistory();
    return;
  }

  if (
    text === "/laporan" ||
    text.startsWith("/laporan@") ||
    text === "/report" ||
    text.startsWith("/report@") ||
    ["laporan", "laporan bulanan", "report bulanan", "laporan periode", "report sheet", "rekap bulanan"].includes(lower)
  ) {
    await sendLaporanReply(userId, chatId, threadId, ov, "current", sentSink);
    await finalizeHistory();
    return;
  }

  if (
    text === "/rekap" ||
    text.startsWith("/rekap@") ||
    ["rekap", "rekap dong", "cek rekap", "status keuangan"].includes(lower)
  ) {
    await sendFinanceRekapReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }

  if (
    text === "/analisis" ||
    text.startsWith("/analisis@") ||
    text === "/analysis" ||
    ["analisis", "analisis ku", "analisis dong", "paling boros di mana", "paling boros dimana", "evaluasi keuangan"].includes(lower)
  ) {
    await sendAnalisisReply(userId, chatId, threadId, ov, userCall, sentSink);
    await finalizeHistory();
    return;
  }

  if (
    text === "/gajian" ||
    text.startsWith("/gajian@") ||
    ["gajian", "bagi gaji", "checklist gajian", "todo gajian", "alokasi gaji"].includes(lower)
  ) {
    await sendGajianReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }

  if (
    text === "/wishlist" ||
    /^\/wishlist@\S+$/i.test(text) ||
    ["wishlist", "cek wishlist", "daftar wishlist", "list wishlist", "lihat wishlist"].includes(lower)
  ) {
    await sendWishlistViewReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }

  const slashAddWish = text.match(/^\/wishlist(?:@\S+)?\s+(?:tambah|add)\s+(.+)$/is);
  if (slashAddWish) {
    const rawBody = slashAddWish[1].trim();
    const urlMatch = rawBody.match(/https?:\/\/[^\s)]+/i);
    const url = urlMatch ? urlMatch[0] : "";
    const withoutUrl = rawBody.replace(/https?:\/\/[^\s)]+/gi, " ").trim();
    const price = parseAmount(withoutUrl);
    const cleanName = withoutUrl
      .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)\b/gi, " ")
      .replace(/(?:rp\.?\s*)?\b\d{1,3}(?:[.,]\d{3})+\b/gi, " ")
      .replace(/(?:rp\.?\s*)?\b\d{4,12}\b/gi, " ")
      .replace(/[=()]/g, " ")
      .replace(/\b(?:harga|harganya|seharga|senilai|rp)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanName) {
      await sendFinanceReply({ chatId, threadId, text: `Format: \`/wishlist tambah Huawei Watch Fit 5 1.74jt https://...\``, sink: sentSink });
      return;
    }
    await mutateFinanceProfile(userId, { action: "add_wishlist", name: cleanName, price, url });
    await sendFinanceReply({
      chatId,
      threadId,
      text: `🛍️ *Wishlist Ditambahkan!*\n• Item: *${cleanName}*\n• Estimasi Harga: *${price > 0 ? formatRupiah(price) : "Belum diisi"}*${url ? `\n• Link: ${url}` : ""}`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  const slashBuyWish = text.match(/^\/wishlist(?:@\S+)?\s+beli\s+(.+)$/i);
  if (slashBuyWish) {
    const queryPart = slashBuyWish[1].trim();
    const explicitWalletId = detectExplicitWalletId(queryPart, ov.wallets, { role: "source" });
    const cleanQuery = queryPart
      .replace(/\b(?:pake|pakai|via|dari|dengan)\s+(?:bank\s+saqu|saqu\s*utama|saqu|bni|wondr|cash|tunai|shopeepay|spaylater|paylater)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const matched = findOpenWishlist(ov, cleanQuery);
    if (!matched) {
      await sendFinanceReply({
        chatId,
        threadId,
        text: `Item wishlist "${cleanQuery || queryPart}" tidak ditemukan.\n\n${buildWishlistText(ov)}`,
        sink: sentSink,
      });
      return;
    }
    if (explicitWalletId) {
      await mutateFinanceProfile(userId, { action: "buy_wishlist", wishlistId: matched.id, walletId: explicitWalletId, logTx: true });
      const fresh = await getFinanceOverview(userId, false);
      const w = fresh.wallets.find((x) => x.id === explicitWalletId);
      await sendFinanceReply({
        chatId,
        threadId,
        text: `🛍️ *Wishlist Terbeli!*\n• Item: *${matched.name}*\n• Nominal: *${formatRupiah(matched.price)}*${w ? `\n• Sumber Dana: ${walletEmoji(w)} *${w.name}* → Sisa *${formatRupiah(w.balance)}*` : ""}`,
        mirrorUserId: userId,
        sink: sentSink,
      });
      await finalizeHistory();
      return;
    }
    await sendWishlistBuyPrompt(chatId, threadId, matched, ov, sentSink);
    await finalizeHistory();
    return;
  }

  // 9. Receipt / QRIS / Bank Mutation Photo OCR
  if (photoBase64) {
    try {
      const items = await parseReceiptImage(photoBase64, photoMimeType || "image/jpeg", text, ov.wallets);
      const transferItems = items.filter((it): it is Extract<typeof it, { type: "transfer" }> => it.type === "transfer" && it.amount > 0);
      const regularItems: FinancePendingTxItem[] = items
        .filter((it): it is ParsedFinanceTx => it.type !== "transfer")
        .map((it) => ({ ...it, source: "telegram-photo" }));

      let latestOv = ov;
      if (transferItems.length > 0) {
        const trLines: string[] = [];
        for (const tr of transferItems) {
          const res = await mutateFinanceProfile(userId, {
            action: "transfer_wallet",
            fromWalletId: tr.fromWalletId || "saqu",
            toWalletId: tr.toWalletId || "saqu_booster",
            amount: tr.amount,
          });
          if (res.ok) {
            latestOv = await getFinanceOverview(userId, false);
            const fromW = latestOv.wallets.find((w) => w.id === (tr.fromWalletId || "saqu"));
            const toW = latestOv.wallets.find((w) => w.id === (tr.toWalletId || "saqu_booster"));
            trLines.push(`• ${walletEmoji(fromW)} *${fromW?.name || tr.fromWalletId}* → ${walletEmoji(toW)} *${toW?.name || tr.toWalletId}*: *${formatRupiah(tr.amount)}*`);
          }
        }
        if (trLines.length > 0) {
          await sendFinanceReply({
            chatId,
            threadId,
            text: `🔁 *Transfer Internal Terdeteksi dari Mutasi* _(bukan pengeluaran)_:\n${trLines.join("\n")}`,
            mirrorUserId: userId,
            sink: sentSink,
          });
        }
      }

      if (regularItems.length > 0) {
        await processParsedTransactions(userId, chatId, threadId, regularItems, latestOv, { sink: sentSink });
      }
      await finalizeHistory();
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await sendFinanceReply({ chatId, threadId, text: `Maaf ${userCall}, struk gagal dibaca: ${msg}`, sink: sentSink });
      return;
    }
  }

  // 10. Fast Today / Past Day queries
  const isAnalyticalQuestion =
    /\b(?:boros|paling|kenapa|mengapa|aman|mending|saran|rekomendasi|worth|cukup\s+ga|gimana|evaluasi|banding|bandingin|ngaruh)\b/i.test(
      lower
    );

  if (
    !hasNominal &&
    !isAnalyticalQuestion &&
    (lower.includes("kemarin") || lower.includes("kemaren") || lower.includes("tgl ") || lower.includes("tanggal ")) &&
    /(?:keluar|habis|berapa|belanja|rekap)/i.test(lower)
  ) {
    const { date: targetDate } = parseNaturalDate(text);
    const startOfDay = startOfWibDay(targetDate);
    const endOfDay = new Date(startOfDay.getTime() + 86_400_000);
    const dayTxs = ov.transactions.filter((t) => {
      const d = new Date(t.createdAt);
      return d >= startOfDay && d < endOfDay;
    });
    const daySpent = dayTxs.filter((t) => t.type !== "income").reduce((sum, t) => sum + t.amount, 0);
    const dateName = targetDate.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
    const lines = dayTxs
      .map((t) => `${t.type === "income" ? "💚" : "🔻"} ${capitalizeFirst(t.item)} — ${t.type === "income" ? `*+${formatRupiah(t.amount)}*` : `*${formatRupiah(t.amount)}*`} (${t.walletName || t.category})`)
      .join("\n");
    await sendFinanceReply({
      chatId,
      threadId,
      text: !dayTxs.length ? `Pada *${dateName}*, ${userCall} tidak mencatat transaksi.` : `📊 *Transaksi ${dateName}*\n\n${lines}\n\n${MSG_DIVIDER}\nTotal Keluar: *${formatRupiah(daySpent)}*`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  if (
    !hasNominal &&
    !isAnalyticalQuestion &&
    ((lower.includes("hari ini") && /(?:keluar|habis|berapa|belanja)/i.test(lower)) ||
      lower.includes("udah keluar berapa") ||
      lower.includes("pengeluaran hari ini"))
  ) {
    const startToday = startOfWibDay(new Date());
    const todayTxs = ov.transactions.filter((t) => new Date(t.createdAt) >= startToday);
    const lines = todayTxs
      .map((t) => `${t.type === "income" ? "💚" : "🔻"} ${capitalizeFirst(t.item)} — ${t.type === "income" ? `*+${formatRupiah(t.amount)}*` : `*${formatRupiah(t.amount)}*`} (${t.walletName || t.category})${t.type !== "income" && isNonDailyQuotaExcluded(t) ? " [non-harian]" : ""}`)
      .join("\n");
    const nonDailyNote =
      (ov.budget.todayNonDailySpent || 0) > 0
        ? `\nNon-Harian Hari Ini: *${formatRupiah(ov.budget.todayNonDailySpent || 0)}* (potong jatah)`
        : "";
    await sendFinanceReply({
      chatId,
      threadId,
      text: !todayTxs.length
        ? `Hari ini ${userCall} belum mencatat transaksi. Jatah aman: *${formatRupiah(ov.budget.safeDailySpend)}*.`
        : `📊 *Transaksi Hari Ini*\n\n${lines}\n\n${MSG_DIVIDER}\nBelanja Harian Hari Ini: *${formatRupiah(ov.budget.todaySpent)}*${nonDailyNote}\nSisa Jatah Hari Ini: *${formatRupiah(ov.budget.todayRemaining)}*`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  // 11. Smart Unified NLU Engine
  const analysis = await analyzeUserMessage(
    text,
    { ...ov, recentChat: meta.recentChat },
    ov.transactions,
    messageTime
  );

  if (analysis.action === "EXECUTE_OPS") {
    const { debtUpdates, txEdits, transactions: newTxs, transfers: rawTransfers, wishlistUpdates, installmentUpdates, potUpdates, paydayUpdates, profileUpdates } = analysis;
    const hasOtherNonTransferOps = Boolean(
      txEdits.length || newTxs.length || wishlistUpdates.length || installmentUpdates.length || potUpdates.length || paydayUpdates.length || profileUpdates
    );

    if (
      debtUpdates.length === 1 &&
      (debtUpdates[0].op === "settle" || debtUpdates[0].op === "partial_settle") &&
      rawTransfers.length === 0 &&
      !hasOtherNonTransferOps
    ) {
      const d = debtUpdates[0];
      const matched = findOpenDebt(ov, d.person, d.type);
      if (!matched) {
        await sendFinanceReply({
          chatId,
          threadId,
          text: `Tidak ditemukan utang/piutang terbuka atas nama *${d.person}*.\n\n${buildDebtsListText(ov)}`,
          sink: sentSink,
        });
        await finalizeHistory();
        return;
      }
      const finalAmount = (d.amount || 0) > 0 ? d.amount! : matched.amount || 0;
      if (finalAmount <= 0) {
        await sendFinanceReply({ chatId, threadId, text: `Nominal *${matched.person}* belum diisi ${userCall}. Sebutkan nominalnya juga ya.`, sink: sentSink });
        await finalizeHistory();
        return;
      }
      const isExplicitFull = /\b(?:lunas|lunasin|full|semua|beres|impas|ikhlas)\b/i.test(text);
      const isPartial =
        (d.op === "partial_settle" || (Number(matched.amount) > 0 && finalAmount < Number(matched.amount) && !isExplicitFull)) &&
        Number(matched.amount) > 0 &&
        finalAmount < Number(matched.amount);
      const isPiutang = matched.type === "piutang";
      const explicitW = d.walletId ? resolveWallet(ov.wallets, d.walletId) : undefined;
      await processParsedTransactions(
        userId,
        chatId,
        threadId,
        [
          {
            type: isPiutang ? "income" : "expense",
            amount: finalAmount,
            item: isPartial
              ? isPiutang
                ? `Cicil piutang ${matched.person}`
                : `Cicil utang ${matched.person}`
              : isPiutang
                ? `Pelunasan piutang ${matched.person}`
                : `Bayar utang ${matched.person}`,
            category: isPiutang ? "Pemasukan" : "Tagihan",
            intent: isPiutang ? "INCOME" : "NEED",
            walletId: explicitW?.id || "",
            walletName: explicitW?.name || "",
            paymentMethod: explicitW?.name || "QRIS",
            createdAt: messageTime.toISOString(),
            timeKnown: true,
            notes: matched.note || "",
            source: "telegram-debt",
          },
        ],
        ov,
        {
          settleDebtId: isPartial ? null : matched.id,
          partialDebtSettlement: isPartial ? { debtId: matched.id, payAmount: finalAmount } : null,
          extraNote: analysis.assistantNote,
          customPrompt: isPiutang
            ? `💚 *${isPartial ? "Cicilan" : "Pelunasan"} piutang ${matched.person} masuk ke dana mana, ${userCall}?*`
            : `🔻 *${isPartial ? "Cicil" : "Bayar"} utang ${matched.person} pakai dana mana, ${userCall}?*`,
          sink: sentSink,
        }
      );
      await finalizeHistory();
      return;
    }

    let curOv = ov;
    const summaryLines: string[] = [];
    const splitButtons: Array<Array<{ text: string; callback_data: string }>> = [];
    const pendingWishBuys: DiabloWishlist[] = [];
    const pendingDebtTxs: FinancePendingTxItem[] = [];
    const pendingDebtSettlements: Array<{ debtId: string; isPartial?: boolean; payAmount?: number; reason?: string }> = [];

    const readyTransfers: FinancePendingTransfer[] = [];
    const pendingTransfers: FinancePendingTransfer[] = [];
    for (const tr of rawTransfers.filter((t) => t.amount > 0)) {
      const fromW = tr.fromWalletId ? resolveWallet(curOv.wallets, tr.fromWalletId) : undefined;
      const toW = tr.toWalletId ? resolveWallet(curOv.wallets, tr.toWalletId) : undefined;
      if (fromW && toW) {
        if (fromW.id === toW.id) summaryLines.push(`⚠️ Dompet asal dan tujuan sama (*${fromW.name}*).`);
        else readyTransfers.push({ fromWalletId: fromW.id, toWalletId: toW.id, amount: tr.amount, note: tr.note || "" });
      } else if (fromW || toW) {
        pendingTransfers.push({ fromWalletId: fromW?.id || "", toWalletId: toW?.id || "", amount: tr.amount, note: tr.note || "" });
      }
    }

    const auditBalances = analysis.auditBalances || [];
    if (readyTransfers.length > 0 && !pendingTransfers.length && !debtUpdates.length && !hasOtherNonTransferOps) {
      const trRes = await executeAndConfirmTransfers(userId, chatId, threadId, readyTransfers, { sink: sentSink });
      if (auditBalances.length > 0) {
        await sendAuditBalancePrompt(userId, chatId, threadId, trRes.overview, auditBalances, userCall, sentSink);
      }
      await finalizeHistory();
      return;
    }

    if (readyTransfers.length > 0) {
      for (const tr of readyTransfers) {
        const res = await mutateFinanceProfile(userId, { action: "transfer_wallet", fromWalletId: tr.fromWalletId, toWalletId: tr.toWalletId, amount: tr.amount });
        if (!res.ok) summaryLines.push(`⚠️ Pindah dana gagal: ${res.reply}`);
        else {
          curOv = await getFinanceOverview(userId, false);
          const fw = curOv.wallets.find((w) => w.id === tr.fromWalletId);
          const tw = curOv.wallets.find((w) => w.id === tr.toWalletId);
          summaryLines.push(`🔁 *${fw?.name || tr.fromWalletId}* → *${tw?.name || tr.toWalletId}*: *${formatRupiah(tr.amount)}*${tr.note ? ` _(${tr.note})_` : ""}`);
        }
      }
    }

    // Debt updates
    for (const d of debtUpdates) {
      if (d.op === "simplify") {
        const sRes = await mutateFinanceProfile(userId, { action: "simplify_debts" });
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`⚖️ ${sRes.reply}`);
        continue;
      }
      if (!d.person) continue;
      if (d.op === "delete") {
        const matched = findOpenDebt(curOv, d.person, d.type);
        if (matched) {
          await mutateFinanceProfile(userId, { action: "delete_debt", debtId: matched.id });
          curOv = await getFinanceOverview(userId, false);
          summaryLines.push(`🗑️ Hapus ${matched.type} *${matched.person}*`);
        } else summaryLines.push(`⚠️ ${d.type} *${d.person}* tidak ditemukan.`);
      } else if (d.op === "adjust") {
        const matched = findOpenDebt(curOv, d.person, d.type);
        if (matched && d.delta) {
          await mutateFinanceProfile(userId, { action: "adjust_debt", debtId: matched.id, delta: d.delta, reason: d.note });
          curOv = await getFinanceOverview(userId, false);
          const updated = curOv.debts.find((x) => x.id === matched.id);
          summaryLines.push(
            updated?.status === "paid"
              ? `✅ Sesuaikan ${matched.type} *${matched.person}*: *LUNAS (Rp 0)*`
              : `✏️ Sesuaikan ${matched.type} *${matched.person}*: → *${formatRupiah(updated?.amount || 0)}*`
          );
        } else summaryLines.push(`⚠️ ${d.type} *${d.person}* tidak ditemukan atau selisih 0.`);
      } else if (d.op === "partial_settle" || d.op === "settle") {
        const matched = findOpenDebt(curOv, d.person, d.type);
        if (!matched) {
          summaryLines.push(`⚠️ ${d.type} *${d.person}* tidak ditemukan.`);
          continue;
        }
        const payAmt = (d.amount || 0) > 0 ? d.amount! : matched.amount || 0;
        const isExplicitFull = /\b(?:lunas|lunasin|full|semua|beres|impas|ikhlas)\b/i.test(text);
        const isPartial =
          (d.op === "partial_settle" || (payAmt > 0 && Number(matched.amount) > 0 && payAmt < Number(matched.amount) && !isExplicitFull)) &&
          payAmt > 0 &&
          Number(matched.amount) > 0 &&
          payAmt < Number(matched.amount);
        const explicitW = d.walletId ? resolveWallet(curOv.wallets, d.walletId) : undefined;
        const hasActiveWallets = curOv.wallets.some((w) => !w.locked);
        const isPiutang = matched.type === "piutang";

        if (!explicitW && payAmt > 0 && hasActiveWallets) {
          pendingDebtTxs.push({
            type: isPiutang ? "income" : "expense",
            amount: payAmt,
            item: isPartial ? `${isPiutang ? "Cicil piutang" : "Cicil utang"} ${matched.person}` : `${isPiutang ? "Pelunasan piutang" : "Bayar utang"} ${matched.person}`,
            category: isPiutang ? "Pemasukan" : "Tagihan",
            intent: isPiutang ? "INCOME" : "NEED",
            walletId: "",
            createdAt: messageTime.toISOString(),
            timeKnown: true,
            notes: matched.note || "",
            source: "telegram-debt",
          });
          pendingDebtSettlements.push({ debtId: matched.id, isPartial, payAmount: payAmt, reason: d.note || "cicil" });
        } else {
          await mutateFinanceProfile(userId, {
            action: "settle_debt",
            debtId: matched.id,
            amount: payAmt,
            walletId: explicitW?.id || "",
            logTx: Boolean(explicitW && payAmt > 0),
          });
          curOv = await getFinanceOverview(userId, false);
          const updated = curOv.debts.find((x) => x.id === matched.id);
          summaryLines.push(
            isPartial
              ? `✅ Cicil ${matched.type} *${matched.person}* (${formatRupiah(payAmt)}) → Sisa *${formatRupiah(updated?.amount || 0)}*`
              : `✅ Lunas ${matched.type} *${matched.person}* (${payAmt ? formatRupiah(payAmt) : "?"})`
          );
        }
      } else {
        const amt = d.amountUnknown || !d.amount || d.amount <= 0 ? null : d.amount;
        const res = await upsertFinanceDebt(userId, {
          type: d.type || "utang",
          person: d.person,
          amount: amt,
          note: d.note || "",
          additive: d.op === "add",
        });
        curOv = await getFinanceOverview(userId, false);
        let walletNote = "";
        if (d.op === "add" && res.debt.type === "piutang" && amt && amt > 0 && d.walletId) {
          const srcW = resolveWallet(curOv.wallets, d.walletId);
          if (srcW && !srcW.locked) {
            const nextWallets = curOv.wallets.map((w) => (w.id === srcW.id ? { ...w, balance: w.balance - amt } : w));
            await mutateFinanceProfile(userId, { action: "update_wallets", wallets: nextWallets });
            curOv = await getFinanceOverview(userId, false);
            walletNote = ` _(potong ${srcW.name} → sisa ${formatRupiah(srcW.balance - amt)})_`;
            if (WEB_MANAGED_SINKS.has(sentSink)) {
              WEB_MANAGED_SINKS.get(sentSink)!.financeDelta -= amt;
            }
          }
        }
        if (WEB_MANAGED_SINKS.has(sentSink)) {
          WEB_MANAGED_SINKS.get(sentSink)!.debtsLogged.push({
            type: res.debt.type,
            person: res.debt.person,
            amount: amt,
            note: d.note || "",
            walletId: d.walletId || undefined,
          });
        }
        const tag = res.debt.type === "piutang" ? "🟢 Piutang" : "🔴 Utang";
        const nextStr = res.debt.amount === null ? "_nominal ?_" : `*${formatRupiah(res.debt.amount)}*`;
        summaryLines.push(`${tag} *${res.debt.person}*: ${nextStr}${walletNote}`);
      }
    }

    // Transaction edits (edit / split / delete / change_wallet / update_meta)
    for (const e of txEdits) {
      const targetTx = findTransaction(curOv.transactions, e.txId || e.itemQuery);
      if (!targetTx) {
        summaryLines.push(`⚠️ Transaksi "${e.itemQuery || e.txId || "?"}" tidak ditemukan.`);
        continue;
      }
      if (e.op === "delete") {
        await deleteFinanceTransaction(userId, targetTx.id);
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`🗑️ Hapus *${targetTx.item}* (${formatRupiah(targetTx.amount)})`);
      } else if (e.op === "change_wallet" && e.newWalletId) {
        const w = resolveWallet(curOv.wallets, e.newWalletId);
        if (w) {
          await updateFinanceTransaction({ userId, txId: targetTx.id, walletId: w.id });
          curOv = await getFinanceOverview(userId, false);
          summaryLines.push(`🔄 Pindah dana *${targetTx.item}*: ${targetTx.walletName || "-"} → *${w.name}*`);
        }
      } else if (e.op === "split" && e.newAmount > 0) {
        const diff = targetTx.amount - e.newAmount;
        await updateFinanceTransaction({
          userId,
          txId: targetTx.id,
          amount: e.newAmount,
          item: e.newItem || undefined,
          notes: e.note || `Bagi dua dari ${formatRupiah(targetTx.amount)}`,
          adjustWallet: false,
        });
        summaryLines.push(`✂️ Split *${targetTx.item}*: ${formatRupiah(targetTx.amount)} → *${formatRupiah(e.newAmount)}* _(porsi ${userCall})_`);
        if (diff > 0) {
          summaryLines.push(`   ↳ Selisih *${formatRupiah(diff)}* belum mengubah saldo ${targetTx.walletName || "dompet"}:`);
          if (targetTx.walletId) {
            splitButtons.push([{ text: `✅ Udah dibayar (+${formatRupiah(diff)} → ${targetTx.walletName || targetTx.walletId})`, callback_data: `split_refund:${targetTx.walletId}:${diff}` }]);
          }
          splitButtons.push([{ text: `🧾 Belum bayar (Catat Piutang ${formatRupiah(diff)})`, callback_data: `split_debt:${targetTx.id}:${diff}` }]);
          splitButtons.push([{ text: "👌 Biarkan Saldo Tetap", callback_data: "split_ignore" }]);
        }
      } else {
        await updateFinanceTransaction({
          userId,
          txId: targetTx.id,
          amount: e.newAmount > 0 ? e.newAmount : undefined,
          item: e.newItem ? cleanItemName(e.newItem) : undefined,
          intent: e.newIntent || undefined,
          category: e.newCategory || undefined,
          notes: e.note || undefined,
          walletId: e.newWalletId || undefined,
          createdAt: e.newDateHint ? parseNaturalDate(e.newDateHint, messageTime).date.toISOString() : undefined,
          timeKnown: e.newDateHint ? true : undefined,
        });
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`✏️ Update *${e.newItem || targetTx.item}* (${formatRupiah(e.newAmount > 0 ? e.newAmount : targetTx.amount)})`);
      }
    }

    // Wishlist updates
    for (const w of wishlistUpdates) {
      if (w.op === "add") {
        await mutateFinanceProfile(userId, { action: "add_wishlist", name: w.name, price: w.price, saved: w.saved || 0, url: w.url || "", priority: w.priority || "medium", note: w.note || "" });
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`🛍️ Tambah Wishlist *${w.name}*: *${w.price > 0 ? formatRupiah(w.price) : "harga belum diisi"}*`);
      } else {
        const matched = findOpenWishlist(curOv, w.wishlistId || w.name);
        if (!matched) {
          summaryLines.push(`⚠️ Wishlist "${w.name || w.wishlistId}" tidak ditemukan.`);
          continue;
        }
        if (w.op === "delete") {
          await mutateFinanceProfile(userId, { action: "delete_wishlist", wishlistId: matched.id });
          summaryLines.push(`🗑️ Hapus Wishlist *${matched.name}*`);
        } else if (w.op === "update") {
          await mutateFinanceProfile(userId, {
            action: "update_wishlist",
            wishlistId: matched.id,
            patch: { ...(w.price > 0 ? { price: w.price } : {}), ...(w.saved ? { saved: w.saved } : {}), ...(w.priority ? { priority: w.priority } : {}), ...(w.url ? { url: w.url } : {}), ...(w.note ? { note: w.note } : {}) },
          });
          summaryLines.push(`✏️ Update Wishlist *${matched.name}*`);
        } else if (w.op === "buy") {
          const explicitW = w.walletId ? resolveWallet(curOv.wallets, w.walletId) : undefined;
          if (explicitW) {
            await mutateFinanceProfile(userId, { action: "buy_wishlist", wishlistId: matched.id, walletId: explicitW.id, amount: w.price > 0 ? w.price : matched.price, logTx: true });
            summaryLines.push(`🛍️ Beli Wishlist *${matched.name}* (${formatRupiah(w.price > 0 ? w.price : matched.price)} • ${explicitW.name})`);
          } else {
            pendingWishBuys.push(matched);
          }
        }
        curOv = await getFinanceOverview(userId, false);
      }
    }

    // Installment updates
    for (const it of installmentUpdates) {
      if (it.op === "add") {
        const totalAmount = it.totalAmount || (it.monthlyAmount || it.amount) * Math.max(1, it.totalMonths || 1);
        await mutateFinanceProfile(userId, {
          action: "add_installment",
          person: it.person || "Anonim",
          label: it.label || `Cicilan ${it.person || "Anonim"}`,
          totalAmount,
          monthlyAmount: it.monthlyAmount || it.amount,
          totalMonths: it.totalMonths || 1,
          dueDay: it.dueDay || 27,
          targetWalletId: it.walletId || "",
          note: it.note || "",
        });
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`📆 Tambah Cicilan *${it.label || it.person}*`);
      } else {
        const matched = findOpenInstallment(curOv, it.installmentId || it.person || it.label);
        if (!matched) {
          summaryLines.push(`⚠️ Cicilan "${it.label || it.person || it.installmentId}" tidak ditemukan.`);
          continue;
        }
        if (it.op === "delete") {
          await mutateFinanceProfile(userId, { action: "delete_installment", installmentId: matched.id });
          summaryLines.push(`🗑️ Hapus Cicilan *${matched.label || matched.person}*`);
        } else if (it.op === "update") {
          await mutateFinanceProfile(userId, {
            action: "update_installment",
            installmentId: matched.id,
            patch: { ...(it.monthlyAmount ? { monthlyAmount: it.monthlyAmount } : {}), ...(it.totalAmount ? { totalAmount: it.totalAmount } : {}), ...(it.dueDay ? { dueDay: it.dueDay } : {}), ...(it.note ? { note: it.note } : {}) },
          });
          summaryLines.push(`✏️ Update Cicilan *${matched.label || matched.person}*`);
        } else {
          const payW = it.walletId || matched.targetWalletId ? resolveWallet(curOv.wallets, it.walletId || matched.targetWalletId) : undefined;
          await mutateFinanceProfile(userId, { action: "pay_installment", installmentId: matched.id, amount: it.amount > 0 ? it.amount : undefined, walletId: payW?.id || "", logTx: true, note: it.note });
          curOv = await getFinanceOverview(userId, false);
          const upd = curOv.installments.find((x) => x.id === matched.id);
          summaryLines.push(`✅ Cicilan *${matched.label || matched.person}* diterima (${upd ? `${upd.paidCount}/${upd.totalMonths}` : ""})`);
        }
      }
    }

    // Savings Pot updates
    for (const p of potUpdates) {
      const targetPot = findSavingsPot(curOv, p.potId || p.potName);
      if (!targetPot) {
        summaryLines.push(`⚠️ Pos tabungan "${p.potName || p.potId}" tidak ditemukan.`);
        continue;
      }
      await mutateFinanceProfile(userId, { action: "add_to_pot", potId: targetPot.id, amount: p.amount });
      if (p.fromWalletId) {
        const fromW = resolveWallet(curOv.wallets, p.fromWalletId);
        if (fromW && fromW.id !== targetPot.walletId) {
          const fresh = await getFinanceOverview(userId, false);
          await mutateFinanceProfile(userId, {
            action: "update_wallets",
            wallets: fresh.wallets.map((w) => (w.id === fromW.id ? { ...w, balance: w.balance - p.amount } : w)),
          });
        }
      }
      curOv = await getFinanceOverview(userId, false);
      const updPot = curOv.savingsPots.find((x) => x.id === targetPot.id) || targetPot;
      summaryLines.push(`💰 Nabung *${updPot.name}*: *+${formatRupiah(p.amount)}* → Terkumpul *${formatRupiah(updPot.saved)}*`);
    }

    // Payday checklist updates
    if (paydayUpdates.length > 0) {
      const pcItems = curOv.paydayChecklistComputed.items;
      for (const pd of paydayUpdates) {
        const q = (pd.stepQuery || pd.stepId || "").toLowerCase().trim();
        const step =
          pcItems.find((x) => x.id === pd.stepId) ||
          pcItems.find((x) => q && x.label.toLowerCase().includes(q)) ||
          pcItems.find((x) => q.split(/\s+/).filter((w) => w.length >= 3).some((w) => x.label.toLowerCase().includes(w)));
        if (!step) {
          summaryLines.push(`⚠️ Item checklist gajian "${pd.stepQuery || pd.stepId}" tidak ditemukan.`);
          continue;
        }
        await mutateFinanceProfile(userId, { action: "complete_payday_step", stepId: step.id, applyWallet: true });
        summaryLines.push(`✅ Checklist Gajian *${step.label}* (${formatRupiah(step.amount)}) selesai!`);
      }
      curOv = await getFinanceOverview(userId, false);
    }

    // Profile updates
    if (profileUpdates) {
      const patch: Record<string, number> = {};
      if ((profileUpdates.monthlyIncome || 0) > 0) patch.monthlyIncome = profileUpdates.monthlyIncome!;
      if ((profileUpdates.paydayDate || 0) >= 1 && (profileUpdates.paydayDate || 0) <= 28) patch.paydayDate = profileUpdates.paydayDate!;
      if (Object.keys(patch).length > 0) {
        await patchFinanceBotMeta(userId, patch);
        curOv = await getFinanceOverview(userId, false);
        summaryLines.push(`⚙️ Profil diperbarui: Gaji *${formatRupiah(curOv.monthlyIncome)}* (Gajian tgl *${curOv.paydayDate}*)`);
      }
    }

    if (summaryLines.length > 0) {
      const cleanNote = analysis.assistantNote ? normalizeAssistantNote(analysis.assistantNote) : "";
      await sendFinanceReply({
        chatId,
        threadId,
        text: `✅ *Siap ${userCall}, perubahan sudah ${agentMeta.selfRef} catat:*\n\n${summaryLines.join("\n")}${cleanNote ? `\n\n💬 ${cleanNote}` : ""}`,
        replyMarkup: splitButtons.length ? { inline_keyboard: splitButtons } : undefined,
        mirrorUserId: userId,
        sink: sentSink,
      });
    }

    for (const w of pendingWishBuys) {
      await sendWishlistBuyPrompt(chatId, threadId, w, curOv, sentSink);
    }

    const allNewTxs: FinancePendingTxItem[] = [...pendingDebtTxs, ...newTxs];

    if (pendingTransfers.length > 0) {
      let pendingItems: FinancePendingTxItem[] = [];
      let activeOv = curOv;
      if (allNewTxs.length > 0) {
        const allReady = allNewTxs.every((s) => s.walletId && s.timeKnown !== false);
        if (allReady) {
          await saveAndConfirmTransactions(userId, chatId, threadId, allNewTxs, curOv, { debtSettlements: pendingDebtSettlements, sink: sentSink });
          activeOv = await getFinanceOverview(userId, false);
        } else {
          pendingItems = allNewTxs;
        }
      }
      await patchFinanceBotMeta(userId, {
        pendingWalletSelection: {
          mode: "transfer",
          transfers: pendingTransfers,
          items: pendingItems,
          debtSettlements: pendingItems.length > 0 ? pendingDebtSettlements : [],
          pendingAuditBalances: auditBalances,
          createdAt: new Date().toISOString(),
        },
      });
      await sendTransferWalletPrompt(chatId, threadId, pendingTransfers, activeOv, pendingItems, sentSink);
      await finalizeHistory();
      return;
    }

    if (allNewTxs.length > 0) {
      await processParsedTransactions(userId, chatId, threadId, allNewTxs, curOv, {
        debtSettlements: pendingDebtSettlements,
        extraNote: summaryLines.length === 0 ? analysis.assistantNote : "",
        pendingAuditBalances: auditBalances,
        sink: sentSink,
      });
      await finalizeHistory();
      return;
    }

    if (auditBalances.length > 0) {
      await sendAuditBalancePrompt(userId, chatId, threadId, curOv, auditBalances, userCall, sentSink);
    }
    await finalizeHistory();
    return;
  }

  if (analysis.action === "AUDIT_BALANCE" && analysis.auditBalances.length > 0) {
    await sendAuditBalancePrompt(userId, chatId, threadId, ov, analysis.auditBalances, userCall, sentSink);
    await finalizeHistory();
    return;
  }

  if (analysis.action === "BILL_PAID" && analysis.billPayment?.billName) {
    const bp = analysis.billPayment;
    const fc = findFixedCost(ov, bp.billName);
    if (!fc) {
      await sendFinanceReply({ chatId, threadId, text: `Maaf ${userCall}, tagihan "${bp.billName}" tidak ditemukan di daftar fixed costs.`, sink: sentSink });
      return;
    }
    const payAmt = bp.amount > 0 ? bp.amount : fc.isSinkingFund && (fc.cycleMonths || 1) > 1 ? fc.amount * fc.cycleMonths : fc.amount;
    const explicitW = bp.walletId ? resolveWallet(ov.wallets, bp.walletId) : undefined;
    await processParsedTransactions(
      userId,
      chatId,
      threadId,
      [
        {
          type: "expense",
          amount: payAmt,
          item: `Bayar ${fc.name.split("(")[0].trim()}`,
          category: "Tagihan",
          intent: "NEED",
          walletId: explicitW?.id || "",
          walletName: explicitW?.name || "",
          paymentMethod: explicitW?.name || "QRIS",
          createdAt: messageTime.toISOString(),
          timeKnown: true,
          source: "telegram-bill",
        },
      ],
      ov,
      {
        payBillId: fc.id,
        customPrompt: `📌 *Bayar tagihan ${fc.name.split("(")[0].trim()} pakai dana mana, ${userCall}?*`,
        sink: sentSink,
      }
    );
    await finalizeHistory();
    return;
  }

  if (analysis.action === "BILL_QUERY") {
    const { text: remText, replyMarkup } = buildReminderTelegramMessage(ov, { onlyUrgent: false });
    await sendFinanceReply({ chatId, threadId, text: remText, replyMarkup, mirrorUserId: userId, sink: sentSink });
    await finalizeHistory();
    return;
  }
  if (analysis.action === "DEBT_QUERY") {
    await sendFinanceReply({ chatId, threadId, text: buildDebtsListText(ov), replyMarkup: buildDebtsReplyMarkup(ov), mirrorUserId: userId, sink: sentSink });
    await finalizeHistory();
    return;
  }
  if (analysis.action === "WALLET_QUERY") {
    const targetW = analysis.walletQuery?.walletId ? resolveWallet(ov.wallets, analysis.walletQuery.walletId) : undefined;
    await sendFinanceReply({
      chatId,
      threadId,
      text: targetW ? buildWalletHistoryText(targetW, ov.transactions) : buildWalletSummaryText(ov),
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }
  if (analysis.action === "WISHLIST_QUERY") {
    await sendWishlistViewReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "INSTALLMENT_QUERY") {
    await sendFinanceReply({ chatId, threadId, text: buildInstallmentsText(ov), mirrorUserId: userId, sink: sentSink });
    await finalizeHistory();
    return;
  }
  if (analysis.action === "REKAP_QUERY") {
    await sendFinanceRekapReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "ANALISIS_QUERY") {
    await sendAnalisisReply(userId, chatId, threadId, ov, userCall, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "LAPORAN_QUERY") {
    await sendLaporanReply(userId, chatId, threadId, ov, analysis.reportPeriod, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "GAJIAN_QUERY") {
    await sendGajianReply(userId, chatId, threadId, ov, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "WEB_LINK") {
    await sendWebLinkReply(userId, chatId, threadId, userCall, sentSink);
    await finalizeHistory();
    return;
  }
  if (analysis.action === "UNDO") {
    const removed = await undoLastFinanceTransaction(userId);
    await sendFinanceReply({
      chatId,
      threadId,
      text: removed ? `Siap ${userCall}. Catatan terakhir (*${removed.item}* - ${formatRupiah(removed.amount)}) dibatalkan.` : `Tidak ada transaksi yang bisa dibatalkan.`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }
  if (analysis.action === "CLARIFY") {
    await sendFinanceReply({
      chatId,
      threadId,
      text: analysis.clarifyQuestion || `Boleh perjelas sedikit maksudnya ${userCall}? Mau dicatat sebagai pengeluaran, pemasukan, transfer, atau utang/piutang?`,
      mirrorUserId: userId,
      sink: sentSink,
    });
    await finalizeHistory();
    return;
  }

  // Fallback: Advisor
  const cleanQuestion = text.replace(/^\/(?:tanya|ask|advisor)\s*/i, "").trim() || text;
  const advResult = await askFinancialAdvisor(cleanQuestion, ov, meta.recentChat);
  await addFinanceAdvisorHistory(userId, { question: cleanQuestion, reply: advResult.reply, verdict: advResult.verdict }).catch(() => {});
  await sendFinanceReply({ chatId, threadId, text: advResult.reply, mirrorUserId: userId, sink: sentSink });
  await finalizeHistory();
  } finally {
    if (ctx.skipFoodCrossLog) {
      SKIP_FOOD_CROSSLOG_SINKS.delete(sentSink);
    }
  }
}

export async function handleFinanceWebMessage(params: {
  userId: string;
  text: string;
  messageTime?: Date;
  skipFoodCrossLog?: boolean;
}): Promise<{
  replyText: string;
  rawTelegramText: string;
  financeDelta: number;
  crossLoggedFoods: CrossLoggedFoodSummary[];
  debtsLogged: LoggedDebtSummary[];
}> {
  const sink: string[] = [];
  const state = {
    financeDelta: 0,
    crossLoggedFoods: [] as CrossLoggedFoodSummary[],
    debtsLogged: [] as LoggedDebtSummary[],
  };
  WEB_MANAGED_SINKS.set(sink, state);
  try {
    await handleFinanceTelegramMessage(
      {
        userId: params.userId,
        chatId: 0,
        messageId: 0,
        text: params.text,
        messageTime: params.messageTime || new Date(),
        source: "web",
        skipFoodCrossLog: params.skipFoodCrossLog,
      },
      sink
    );
  } finally {
    WEB_MANAGED_SINKS.delete(sink);
  }
  const rawTelegramText = sink.join("\n\n").trim();
  const replyText = telegramMarkdownToStandard(rawTelegramText);
  return {
    replyText,
    rawTelegramText,
    financeDelta: state.financeDelta,
    crossLoggedFoods: state.crossLoggedFoods,
    debtsLogged: state.debtsLogged,
  };
}
