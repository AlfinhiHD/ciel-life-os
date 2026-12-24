import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFinanceCsv,
  buildFinanceOverview,
  buildMidMonthTelegramReport,
  buildPaydayChecklistTelegramMessage,
  buildPeriodCsv,
  buildReminderTelegramMessage,
  computeAuditDiff,
  computeMidMonthAudit,
  computePeriodReport,
  computeShoppingSlots,
  findTransactionAnomaly,
  isNonDailyQuotaExcluded,
  parseAmount,
  simulateWantSavings,
  toHomeFinanceSlice,
  toWibParts,
  VARIABLE_BUCKETS,
  type DiabloTransaction,
  type DiabloWallet,
} from "../lib/finance.ts";
import {
  applyTimeReplyToPendingItems,
  applyWalletReplyToPendingItems,
  fallbackAnalyzeMessage,
} from "../lib/finance-ai.ts";
import {
  isFinanceCallbackData,
  isFinanceSlashCommand,
} from "../lib/finance-bot.ts";
import { normalizeImageMimeType } from "../lib/ai/provider.ts";
import { buildMidMonthAuditPdf } from "../lib/pdf-report.ts";
import { sendTelegramMessage } from "../lib/telegram.ts";
import {
  estimateAdaptiveTdee,
  parseAiFoodScanJson,
} from "../lib/nutrition.ts";

test("computeShoppingSlots orders spending strictly Dini Hari -> Pagi -> Siang -> Sore -> Malam", () => {
  const txs: DiabloTransaction[] = [
    {
      id: "1",
      type: "expense",
      amount: 100000,
      item: "Dinner",
      category: "Makan",
      intent: "WANT",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-12-10T20:00:00+07:00",
    },
    {
      id: "2",
      type: "expense",
      amount: 50000,
      item: "Breakfast",
      category: "Makan",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-12-10T07:30:00+07:00",
    },
  ];
  const slots = computeShoppingSlots(txs);
  assert.deepEqual(
    slots.map((s) => s.label),
    ["Dini Hari", "Pagi", "Siang", "Sore", "Malam"]
  );
  assert.equal(slots[1].percent, 33);
  assert.equal(slots[4].percent, 67);
});

test("buildFinanceOverview matches Diablo formulas for daily quota, liquid vs emergency assets, and BNPL", () => {
  const now = new Date("2026-12-10T12:00:00+07:00");
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: {
      paydayDate: 25,
      monthlyIncome: 6000000,
      wallets: [
        { id: "bni", name: "BNI", balance: 2000000, role: "daily" },
        { id: "saqu", name: "Saqu", balance: 1000000, role: "saving" },
        { id: "gotrade", name: "Gotrade", balance: 5000000, role: "emergency", locked: true },
        { id: "spaylater", name: "SPayLater", balance: -200000, role: "credit" },
      ],
      fixedCosts: [{ id: "fc1", name: "Kos", amount: 900000, dueDay: 25, cycleMonths: 1 }],
      debts: [{ id: "d1", type: "piutang", person: "Budi", amount: 300000, note: "", status: "open" }],
      savingsPots: [],
    },
    transactions: [
      {
        id: "tx1",
        type: "expense",
        amount: 50000,
        item: "Token PLN",
        category: "Tagihan",
        intent: "NEED",
        walletId: "bni",
        walletName: "BNI",
        paymentMethod: "VA",
        notes: "",
        source: "web",
        createdAt: now.toISOString(),
      },
    ],
  });

  // Remaining cycle = dailyGross (2,000,000) - creditDebt (200,000) = 1,800,000
  // Days remaining Dec 10..25 = 15 -> dailyQuota = round((1,800,000 + 50,000) / 15) = 123,333
  assert.equal(ov.remainingCycle, 1800000);
  assert.equal(ov.dailyQuota, 123333);
  assert.equal(ov.spentToday, 50000);
  assert.equal(ov.safeToSpendDaily, 73333);
  // Liquid net = daily (2M) + saving (1M) - credit (200k) = 2.8M; Net assets = 2.8M + emergency (5M) = 7.8M
  assert.equal(ov.liquidNet, 2800000);
  assert.equal(ov.netAssets, 7800000);
  assert.equal(ov.debtsSummary.netDebtPosition, 300000);
  assert.equal(ov.variableRoutines.some((r) => r.key === "listrik" && r.spent === 50000), true);
  assert.match(buildFinanceCsv(ov.transactions), /Token PLN/);
  const report = computePeriodReport(ov, ov.transactions, ov.cycle.key, now);
  assert.match(buildPeriodCsv(report), /Token PLN/);
});

test("parseAiFoodScanJson & estimateAdaptiveTdee handle real inputs cleanly", () => {
  const parsed = parseAiFoodScanJson(
    '```json\n{"title":"Soto Ayam","grams":350,"calories":420,"proteinG":28.4,"carbsG":45,"fatG":12,"fiberG":3}\n```'
  );
  assert.ok(parsed);
  assert.equal(parsed.calories, 420);
  assert.equal(parsed.proteinG, 28.4);
  assert.equal(parseAiFoodScanJson("not json"), null);
  assert.equal(
    estimateAdaptiveTdee({ avgDailyIntakeKcal: 1700, weightDeltaKg: -0.4, daysObserved: 7 }),
    2140
  );
  assert.equal(
    estimateAdaptiveTdee({ avgDailyIntakeKcal: 1700, weightDeltaKg: -0.2, daysObserved: 3 }),
    null
  );
});

test("computeMidMonthAudit, findTransactionAnomaly, and buildMidMonthAuditPdf work cleanly", () => {
  const now = new Date("2026-12-14T12:00:00+07:00");
  const baseProfile = {
    ownerName: "Alfin",
    paydayDate: 25,
    monthlyIncome: 6000000,
    wallets: [
      { id: "bni", name: "BNI", balance: 1500000, role: "daily" as const },
      { id: "saqu_utama", name: "Saqu Utama", balance: 3694809, role: "saving" as const },
      { id: "gotrade", name: "Gotrade", balance: 27800000, role: "emergency" as const, locked: true },
      { id: "spaylater", name: "SPayLater", balance: 0, role: "credit" as const },
    ],
    fixedCosts: [],
    debts: [{ id: "d_g", type: "piutang" as const, person: "Ganis", amount: 13267, note: "Go", status: "open" as const }],
    savingsPots: [],
    lastAuditAt: now.toISOString(),
  };
  const txs: DiabloTransaction[] = [
    {
      id: "t_k1",
      type: "expense",
      amount: 22000,
      item: "Kopi Kenangan",
      category: "Jajan & Kopi",
      intent: "WANT",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-12-10T10:15:00+07:00",
    },
    {
      id: "t_k2",
      type: "expense",
      amount: 22000,
      item: "Kopi Kenangan",
      category: "Jajan & Kopi",
      intent: "WANT",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-12-10T10:45:00+07:00",
    },
    {
      id: "t_m_now",
      type: "expense",
      amount: 32000,
      item: "Makan siang",
      category: "Makan Pokok",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-12-12T12:30:00+07:00",
    },
    {
      id: "t_m_prev",
      type: "expense",
      amount: 25000,
      item: "Makan malam",
      category: "Makan Pokok",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: "2026-11-10T19:00:00+07:00",
    },
  ];
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: baseProfile,
    transactions: txs,
  });
  const audit = computeMidMonthAudit(ov, ov.transactions, "2026-12", now);
  assert.equal(audit.kopiAudit.count, 2);
  assert.equal(audit.kopiAudit.total, 44000);
  assert.equal(audit.mostRepetitive[0]?.count, 2);
  assert.equal(audit.prevCycleComparison.hasPrevData, true);
  assert.equal(audit.prevCycleComparison.makan.prevWindowTotal, 25000);
  assert.equal(audit.integrity.anomalyDuplicates.length, 1);

  const anom = findTransactionAnomaly(txs, {
    type: "expense",
    item: "kopi kenangan",
    amount: 22000,
    createdAt: "2026-12-10T10:50:00+07:00",
  });
  assert.ok(anom);
  assert.equal(anom.item, "Kopi Kenangan");

  const sim = simulateWantSavings(audit, { cutPct: 50, rokokCutPct: 50 });
  assert.equal(sim.savedSoFar, 22000);

  const pdf = buildMidMonthAuditPdf(audit, ov);
  const pdfText = pdf.toString("latin1");
  assert.match(pdfText, /^%PDF-1\.4/);
  assert.match(pdfText, /MID-MONTH FINANCIAL AUDIT/);
  assert.doesNotMatch(pdfText, /\[UTANG\]/);
});

test("isNonDailyQuotaExcluded lowers daily quota without distorting todaySpent for expensive/debt items", () => {
  const now = new Date("2026-12-14T13:50:00+07:00");
  // remaining daily = 260,596 (already deducted 175,300 debt settle + 27,110 daily), 11 days left
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: {
      paydayDate: 25,
      monthlyIncome: 6000000,
      wallets: [
        { id: "bni", name: "BNI", balance: 212012, role: "daily" },
        { id: "cash", name: "Cash", balance: 10000, role: "daily" },
        { id: "shopeepay", name: "ShopeePay", balance: 38584, role: "daily" },
      ],
      fixedCosts: [],
      debts: [],
      savingsPots: [],
    },
    transactions: [
      {
        id: "t1",
        type: "expense",
        amount: 12260,
        item: "kopi",
        category: "Jajan & Kopi",
        intent: "WANT",
        walletId: "shopeepay",
        walletName: "ShopeePay",
        paymentMethod: "ShopeePay",
        notes: "",
        source: "telegram",
        createdAt: "2026-12-14T08:30:00+07:00",
      },
      {
        id: "t2",
        type: "expense",
        amount: 14850,
        item: "makan siang",
        category: "Makan Pokok",
        intent: "NEED",
        walletId: "shopeepay",
        walletName: "ShopeePay",
        paymentMethod: "ShopeePay",
        notes: "",
        source: "telegram",
        createdAt: "2026-12-14T12:36:00+07:00",
      },
      {
        id: "t3",
        type: "expense",
        amount: 175300,
        item: "utang Andani",
        category: "Tagihan",
        intent: "NEED",
        walletId: "bni",
        walletName: "BNI",
        paymentMethod: "BNI",
        notes: "",
        source: "audit-settle",
        createdAt: "2026-12-14T11:57:00+07:00",
      },
    ],
  });

  assert.equal(isNonDailyQuotaExcluded({ item: "sepatu", amount: 350000, category: "Belanja & Barang" }), true);
  assert.equal(isNonDailyQuotaExcluded({ item: "jajan kecil", amount: 15000, category: "Jajan & Kopi" }), false);
  assert.equal(ov.spentToday, 27110);
  assert.equal(ov.budget.todayNonDailySpent, 175300);
  assert.equal(ov.budget.todayAllSpent, 202410);
  assert.equal(ov.dailyQuota, 26155);
  assert.equal(ov.safeToSpendDaily, -955);
});

test("parseAmount, computeAuditDiff, and Telegram message builders work cleanly", () => {
  assert.equal(parseAmount("15k"), 15000);
  assert.equal(parseAmount("2,5jt"), 2500000);
  assert.equal(parseAmount("Rp 36.600"), 36600);

  const wallets: DiabloWallet[] = [
    { id: "bni", name: "BNI", balance: 250000, role: "daily" },
    { id: "gopay", name: "GoPay", balance: 100000, role: "daily" },
    { id: "cash", name: "Cash", balance: 50000, role: "daily" },
  ];
  const diff = computeAuditDiff(wallets, [
    { walletId: "bni", actualBalance: 250000 },
    { walletId: "gopay", actualBalance: 85000 },
    { name: "Cash", actualBalance: 60000 },
  ]);
  assert.equal(diff.items.length, 3);
  assert.equal(diff.items[0].status, "KLOP");
  assert.equal(diff.items[1].status, "MINUS");
  assert.equal(diff.items[1].diff, -15000);
  assert.equal(diff.items[2].status, "SURPLUS");
  assert.equal(diff.totalDiff, -5000);

  const now = new Date("2026-12-25T09:00:00+07:00");
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: {
      paydayDate: 25,
      monthlyIncome: 6000000,
      wallets,
      fixedCosts: [{ id: "fc1", name: "Kos", amount: 1500000, dueDay: 26, paidAmount: 0 }],
      debts: [{ id: "d1", type: "piutang", person: "Dita", amount: 150000, note: "", status: "open" }],
      savingsPots: [{ id: "pot1", name: "Dana Darurat", monthly: 500000, saved: 500000, target: 3000000 }],
      paydayPlan: [
        { id: "p1", label: "Kos Bulanan", amount: 1500000, type: "bill", fromWalletId: "bni" },
        { id: "p2", label: "Tabungan Darurat", amount: 1000000, type: "transfer", fromWalletId: "bni", toWalletId: "dana" },
      ],
    },
    transactions: [
      {
        id: "t1",
        type: "expense",
        amount: 25000,
        item: "kopi",
        category: "Jajan & Kopi",
        intent: "WANT",
        walletId: "gopay",
        walletName: "GoPay",
        paymentMethod: "GoPay",
        notes: "",
        source: "telegram",
        createdAt: "2026-12-14T10:00:00+07:00",
      },
    ],
  });

  const rem = buildReminderTelegramMessage(ov, { onlyUrgent: true });
  assert.equal(rem.hasContent, true);
  assert.match(rem.text, /Hari Ini Gajian/);
  assert.match(rem.text, /Kos/);

  const paydayMsg = buildPaydayChecklistTelegramMessage(ov, "https://ciel.example/finance?tab=tabungan");
  assert.equal(paydayMsg.hasContent, true);
  assert.match(paydayMsg.text, /Checklist Bagi Gaji/);
  assert.ok(paydayMsg.replyMarkup?.inline_keyboard?.some((row) => row.some((btn) => btn.callback_data === "payday_done:p1")));

  const audit = computeMidMonthAudit(ov, [], null, new Date("2026-12-14T10:00:00+07:00"));
  const midMsg = buildMidMonthTelegramReport(audit);
  assert.match(midMsg.text, /Mid-Month Audit/);
});

test("fallbackAnalyzeMessage, pending replies, and finance-bot routing helpers work cleanly", () => {
  const wallets: DiabloWallet[] = [
    { id: "bni", name: "BNI", balance: 500000, role: "daily" },
    { id: "shopeepay", name: "ShopeePay", balance: 150000, role: "daily" },
    { id: "cash", name: "Cash", balance: 100000, role: "daily" },
  ];
  const ref = new Date("2026-12-14T14:00:00+07:00");
  const profile = {
    wallets,
    debts: [{ id: "d1", type: "utang" as const, person: "Raka", amount: 50000, note: "", status: "open" as const }],
    wishlists: [{ id: "w1", name: "Keyboard Mechanical", price: 450000, saved: 0, priority: "medium", status: "planned" as const }],
    savingsPots: [],
    fixedCosts: [],
  };

  assert.equal(fallbackAnalyzeMessage("undo", profile, [], ref).action, "UNDO");

  const multi = fallbackAnalyzeMessage("topup shopeepay 100k dari bni\nbeli kopi 22k pake shopeepay", profile, [], ref);
  assert.equal(multi.action, "EXECUTE_OPS");
  assert.equal(multi.transfers.length, 1);
  assert.equal(multi.transfers[0].amount, 100000);
  assert.equal(multi.transactions.length, 1);
  assert.equal(multi.transactions[0].amount, 22000);

  const kopiSpay = fallbackAnalyzeMessage("pagi ini beli kopi 15.540 spay", profile, [], ref);
  assert.equal(kopiSpay.action, "LOG_TRANSACTIONS");
  assert.equal(kopiSpay.transactions.length, 1);
  assert.equal(kopiSpay.transactions[0].amount, 15540);
  assert.equal(kopiSpay.transactions[0].walletId, "shopeepay");
  assert.equal(kopiSpay.transactions[0].item.toLowerCase(), "kopi");

  const thaiBasil = fallbackAnalyzeMessage(
    "siang makan siang nasi ayam thai basil dengan telur 14.610 spay",
    profile,
    [],
    ref
  );
  assert.equal(thaiBasil.action, "LOG_TRANSACTIONS");
  assert.equal(thaiBasil.transactions.length, 1);
  assert.equal(thaiBasil.transactions[0].amount, 14610);
  assert.equal(thaiBasil.transactions[0].walletId, "shopeepay");
  assert.equal(thaiBasil.transactions[0].item.toLowerCase(), "nasi ayam thai basil dengan telur");

  const debtSettle = fallbackAnalyzeMessage("aku udah bayar utang Raka 50k dari bni", profile, [], ref);
  assert.equal(debtSettle.action, "EXECUTE_OPS");
  assert.equal(debtSettle.debtUpdates[0]?.op, "settle");
  assert.equal(debtSettle.debtUpdates[0]?.walletId, "bni");

  const wishBuy = fallbackAnalyzeMessage("udah beli wishlist Keyboard Mechanical pake bni", profile, [], ref);
  assert.equal(wishBuy.action, "EXECUTE_OPS");
  assert.equal(wishBuy.wishlistUpdates[0]?.op, "buy");
  assert.equal(wishBuy.wishlistUpdates[0]?.walletId, "bni");

  const auditRes = fallbackAnalyzeMessage("audit saldo\nbni 490000\ncash 100000", profile, [], ref);
  assert.equal(auditRes.action, "AUDIT_BALANCE");
  assert.equal(auditRes.auditBalances.length, 2);

  const walletApplied = applyWalletReplyToPendingItems(
    [
      { item: "Kopi", walletId: "", walletName: "", paymentMethod: "" },
      { item: "Parkir", walletId: "", walletName: "", paymentMethod: "" },
    ],
    "kopi pake shopeepay, sisanya cash",
    wallets
  );
  assert.equal(walletApplied.allResolved, true);
  assert.equal(walletApplied.items[0].walletId, "shopeepay");
  assert.equal(walletApplied.items[1].walletId, "cash");

  const timeApplied = applyTimeReplyToPendingItems(
    [{ item: "Makan siang", createdAt: "2026-12-13T12:00:00+07:00", timeKnown: false }],
    "jam 13:30"
  );
  assert.equal(timeApplied[0].timeKnown, true);

  assert.equal(isFinanceCallbackData("payday_done:p1"), true);
  assert.equal(isFinanceCallbackData("split_refund:d1"), true);
  assert.equal(isFinanceCallbackData("past_time:cancel"), true);
  assert.equal(isFinanceCallbackData("health_checkin:done"), false);

  assert.equal(isFinanceSlashCommand("/saldo"), true);
  assert.equal(isFinanceSlashCommand("/dashboard@ciel_de_velours_bot"), true);
  assert.equal(isFinanceSlashCommand("/help"), false);

  assert.equal(normalizeImageMimeType("application/octet-stream", "photos/file_12.jpg"), "image/jpeg");
  assert.equal(normalizeImageMimeType("application/octet-stream", "docs/struk.png"), "image/png");
  assert.equal(normalizeImageMimeType("image/webp; charset=binary"), "image/webp");
});

test("buildReminderTelegramMessage omits Snooze button on overdue debts", () => {
  const ov = buildFinanceOverview({
    isDemo: false,
    now: new Date("2026-12-15T08:00:00+07:00"),
    profile: {
      monthlyIncome: 5000000,
      paydayDate: 25,
      wallets: [{ id: "bni", name: "BNI", balance: 500000, role: "daily" }],
      debts: [
        {
          id: "d_ganis",
          type: "piutang",
          person: "Ganis",
          amount: 13267,
          note: "",
          status: "open",
          createdAt: "2026-12-08T08:00:00+07:00",
        },
      ],
    },
    transactions: [],
  });

  const rem = buildReminderTelegramMessage(ov, { onlyUrgent: true });
  assert.equal(rem.hasContent, true);
  const allButtons = (rem.replyMarkup?.inline_keyboard || []).flat();
  assert.ok(allButtons.some((b) => b.callback_data === "debt_lunas:d_ganis"));
  assert.equal(
    allButtons.some((b) => /snooze/i.test(b.text) || String(b.callback_data || "").startsWith("debt_snooze:")),
    false
  );
});

test("sendTelegramMessage retries transient network failures and falls back on 400", async () => {
  const origFetch = globalThis.fetch;
  const origToken = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = "test-token";

  try {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) throw new DOMException("Timed out", "TimeoutError");
      return new Response(JSON.stringify({ ok: true, result: { message_id: 777 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const retryOk = await sendTelegramMessage({
      chatId: -100123,
      messageThreadId: 5,
      text: "Halo *tes*",
      parseMode: "Markdown",
    });
    assert.deepEqual(retryOk, { ok: true, messageId: 777 });
    assert.equal(calls, 2);

    const bodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = (async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
      bodies.push(parsed);
      if (parsed.parse_mode) {
        return new Response(JSON.stringify({ ok: false, description: "Bad Request: can't parse entities" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: 778 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const fallbackOk = await sendTelegramMessage({
      chatId: -100123,
      text: "Unbalanced *markdown",
      parseMode: "Markdown",
    });
    assert.deepEqual(fallbackOk, { ok: true, messageId: 778 });
    assert.equal(bodies.length, 2);
    assert.equal(bodies[0].parse_mode, "Markdown");
    assert.equal(bodies[1].parse_mode, undefined);
    assert.equal(bodies[1].text, "Unbalanced markdown");
  } finally {
    globalThis.fetch = origFetch;
    if (origToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = origToken;
  }
});

test("toHomeFinanceSlice forwards hero vault metrics, debt totals across >3 items, and prioritizes wallets", () => {
  const now = new Date("2026-12-21T10:00:00+07:00");
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: {
      ownerName: "Alfin",
      paydayDate: 25,
      monthlyIncome: 6000000,
      agent: { name: "Diablo", userCall: "Tuan", style: "butler" },
      wallets: [
        { id: "gotrade", name: "Gotrade", balance: 31000000, role: "emergency", locked: true },
        { id: "saqu", name: "Bank Saqu", balance: 3000000, role: "saving" },
        { id: "bni", name: "BNI", balance: 2000000, role: "daily" },
        { id: "spay_zero", name: "PayLater Lunas", balance: 0, role: "credit" },
        { id: "cash", name: "Cash", balance: 150000, role: "daily" },
        { id: "spay_debt", name: "SPayLater", balance: -250000, role: "credit" },
      ],
      fixedCosts: [],
      debts: [
        { id: "d1", type: "piutang", person: "Andani", amount: 5000, note: "", status: "open" },
        { id: "d2", type: "piutang", person: "Ganis", amount: 13000, note: "", status: "open" },
        { id: "d3", type: "utang", person: "Raka", amount: 10000, note: "", status: "open" },
        { id: "d4", type: "utang", person: "Budi", amount: 20000, note: "", status: "open" },
        { id: "d5", type: "piutang", person: "Lunas", amount: 50000, note: "", status: "paid" },
      ],
      savingsPots: [],
    },
    transactions: [
      {
        id: "tx_daily",
        type: "expense",
        amount: 6500,
        item: "Es teh",
        category: "Makan Pokok",
        intent: "NEED",
        walletId: "bni",
        walletName: "BNI",
        paymentMethod: "QRIS",
        notes: "",
        source: "web",
        createdAt: "2026-12-21T09:00:00+07:00",
      },
      {
        id: "tx_nondaily",
        type: "expense",
        amount: 150000,
        item: "Baju",
        category: "Belanja & Barang",
        intent: "WANT",
        walletId: "bni",
        walletName: "BNI",
        paymentMethod: "QRIS",
        notes: "",
        source: "web",
        createdAt: "2026-12-21T09:30:00+07:00",
      },
    ],
  });

  const slice = toHomeFinanceSlice(ov);
  assert.equal(slice.safeToSpendDaily, ov.budget.todayRemaining);
  assert.equal(slice.spentToday, 6500);
  assert.equal(slice.todayNonDailySpent, 150000);
  assert.equal(slice.dailyQuota, ov.budget.safeDailySpend);
  assert.equal(slice.usedPct, ov.usedPct);
  assert.equal(slice.remainingCycle, ov.budget.remainingBudget);
  assert.equal(slice.projectedEndCycleSurplus, ov.surplusSummary.projectedEndCycleSurplus);
  assert.equal(slice.daysRemaining, ov.cycle.daysRemaining);
  assert.equal(slice.paydayDate, 25);
  assert.equal(slice.liquidNet, ov.walletSummary.liquidTotal);
  assert.equal(slice.creditDebtTotal, 250000);
  assert.equal(slice.agentName, "Diablo");
  assert.equal(slice.agentReply, ov.agentReply);
  assert.equal(slice.openDebtsCount, 4);
  assert.equal(slice.debtsSummary.length, 3);
  assert.equal(slice.netDebtPosition, 5000 + 13000 - 10000 - 20000);
  assert.deepEqual(
    slice.walletsPreview?.map((w) => w.id),
    ["spay_debt", "bni", "cash", "saqu", "spay_zero", "gotrade"]
  );
  assert.equal(slice.walletsPreview?.find((w) => w.id === "gotrade")?.locked, true);
});

test("early payday rolls cycle forward cleanly, resets prior-cycle paid bills, and ignores non-salary income", () => {
  const baseProfile = {
    ownerName: "Alfin",
    paydayDate: 25,
    monthlyIncome: 6174554,
    wallets: [{ id: "bni", name: "BNI", balance: 2509675, role: "daily" as const }],
    fixedCosts: [
      {
        id: "fc_spotify",
        name: "Spotify",
        amount: 30000,
        dueDay: 28,
        cycleMonths: 1,
        nextDueDate: "2026-12-28",
        lastPaidAt: "2026-11-25T09:34:53.080Z",
      },
      {
        id: "fc_recent",
        name: "Test Paid",
        amount: 10000,
        dueDay: 20,
        cycleMonths: 1,
        nextDueDate: "2027-01-20",
        lastPaidAt: "2026-12-18T09:00:00.000Z",
      },
    ],
    debts: [],
    savingsPots: [],
  };

  const txs: DiabloTransaction[] = [
    {
      id: "tx_prev_dec16",
      type: "expense",
      amount: 15000,
      item: "Makan lama",
      category: "Makan Pokok",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "BNI",
      notes: "",
      source: "telegram",
      createdAt: "2026-12-16T12:00:00+07:00",
    },
    {
      id: "tx_salary_early",
      type: "income",
      amount: 6174554,
      item: "Gajian Bulanan (Des)",
      category: "Pemasukan",
      intent: "INCOME",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "",
      source: "sync-audit",
      createdAt: "2026-12-17T08:00:00.000Z",
    },
    {
      id: "tx_today",
      type: "expense",
      amount: 6500,
      item: "Admin transfer",
      category: "Tagihan",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "",
      source: "sync-audit",
      createdAt: "2026-12-21T00:50:00+07:00",
    },
  ];

  const nowDec21 = new Date("2026-12-21T13:45:00+07:00");
  const ov = buildFinanceOverview({ isDemo: true, profile: baseProfile, transactions: txs, now: nowDec21 });
  const slice = toHomeFinanceSlice(ov);

  assert.equal(ov.cycle.key, "2027-01");
  assert.equal(ov.cycle.isEarlyPayday, true);
  assert.equal(ov.cycle.earlyPaydayDay, 17);
  assert.equal(ov.cycle.rangeLabel, "17 Des – 25 Jan 2027");
  assert.equal(ov.cycle.daysRemaining, 35);
  assert.equal(ov.dailyQuota, 71891);
  assert.equal(ov.safeToSpendDaily, 65391);
  assert.equal(ov.usedPct, 9);

  assert.equal(slice.isEarlyPayday, true);
  assert.equal(slice.earlyPaydayDay, 17);
  assert.equal(slice.daysRemaining, 35);
  assert.equal(slice.dailyQuota, 71891);
  assert.equal(slice.safeToSpendDaily, 65391);

  assert.equal(ov.reminders.upcomingBills.find((b) => b.id === "fc_spotify")?.paidInCurrentCycle, false);
  assert.equal(ov.reminders.upcomingBills.find((b) => b.id === "fc_recent")?.paidInCurrentCycle, true);

  assert.equal(ov.periods[0].key, "2027-01");
  assert.equal(ov.periods[0].isCurrent, true);
  assert.equal(ov.periods[0].rangeLabel, "17 Des – 25 Jan 2027");
  assert.equal(ov.periods[1].key, "2026-12");
  assert.equal(ov.periods[1].rangeLabel, "25 Nov – 17 Des 2026");
  const prevReport = computePeriodReport(ov, txs, "2026-12", nowDec21);
  assert.deepEqual(
    prevReport.transactions.map((t) => t.id),
    ["tx_prev_dec16"]
  );

  // Early payday day itself triggers payday reminder with Tgl 17
  const ovDec17 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2026-12-17T16:00:00+07:00"),
  });
  assert.equal(ovDec17.reminders.isPayday, true);
  assert.equal(ovDec17.reminders.isPrePaydaySurplusCheck, false);
  assert.match(buildReminderTelegramMessage(ovDec17, { onlyUrgent: true }).text, /Hari Ini Gajian \(Tgl 17\)/);

  // Nominal H-1 (Dec 24) and nominal payday (Dec 25) stay quiet when early payday already happened
  const ovDec24 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2026-12-24T08:00:00+07:00"),
  });
  assert.equal(ovDec24.reminders.isPayday, false);
  assert.equal(ovDec24.reminders.isPrePaydaySurplusCheck, false);

  const ovDec25 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2026-12-25T08:00:00+07:00"),
  });
  assert.equal(ovDec25.reminders.isPayday, false);
  assert.equal(ovDec25.reminders.isPrePaydaySurplusCheck, false);
  assert.doesNotMatch(
    buildReminderTelegramMessage(ovDec25, { onlyUrgent: true }).text,
    /Hari Ini Gajian|Besok Gajian/
  );

  // Continuity past nominal Dec 25 boundary
  const ovDec26 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2026-12-26T10:00:00+07:00"),
  });
  assert.equal(ovDec26.cycle.key, "2027-01");
  assert.equal(ovDec26.cycle.rangeLabel, "17 Des – 25 Jan 2027");

  // Actual H-1 next payday (Jan 24) triggers pre-payday surplus check
  const ovJan24 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2027-01-24T08:00:00+07:00"),
  });
  assert.equal(ovJan24.reminders.isPayday, false);
  assert.equal(ovJan24.reminders.isPrePaydaySurplusCheck, true);

  // Normal reset on Jan 25
  const ovJan25 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: txs,
    now: new Date("2027-01-25T10:00:00+07:00"),
  });
  assert.equal(ovJan25.cycle.key, "2027-02");
  assert.equal(ovJan25.cycle.rangeLabel, "25 Jan – 25 Feb 2027");
  assert.equal(ovJan25.cycle.isEarlyPayday, false);
  assert.equal(ovJan25.reminders.isPayday, true);
  assert.equal(ovJan25.reminders.isPrePaydaySurplusCheck, false);

  // Non-salary income or <50% amount mentioning gajian must NOT trigger early payday
  const nonSalaryTxs: DiabloTransaction[] = [
    {
      id: "tx_installment",
      type: "income",
      amount: 1000000,
      item: "Cicilan Andani (2/10)",
      category: "Pemasukan",
      intent: "INCOME",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "Tunggu gajian",
      source: "web",
      createdAt: "2026-12-17T09:00:00.000Z",
    },
    {
      id: "tx_small_gajian",
      type: "income",
      amount: 500000,
      item: "Bonus gajian kecil",
      category: "Pemasukan",
      intent: "INCOME",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "",
      source: "web",
      createdAt: "2026-12-18T09:00:00.000Z",
    },
  ];
  const ovNoRollover = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: nonSalaryTxs,
    now: nowDec21,
  });
  assert.equal(ovNoRollover.cycle.key, "2026-12");
  assert.equal(ovNoRollover.cycle.isEarlyPayday, false);

  const ovNoRolloverDec24 = buildFinanceOverview({
    isDemo: true,
    profile: baseProfile,
    transactions: nonSalaryTxs,
    now: new Date("2026-12-24T08:00:00+07:00"),
  });
  assert.equal(ovNoRolloverDec24.reminders.isPayday, false);
  assert.equal(ovNoRolloverDec24.reminders.isPrePaydaySurplusCheck, true);
});

test("fallbackAnalyzeMessage maps multi-domain marlong + smoking + bakmie + andani piutang on cash yesterday night", () => {
  const ref = new Date("2026-12-22T14:00:00+07:00");
  const wallets: DiabloWallet[] = [
    { id: "cash", name: "Cash", balance: 150000, role: "daily" },
    { id: "bni", name: "BNI", balance: 1000000, role: "daily" },
    { id: "saqu", name: "Bank Saqu", balance: 500000, role: "saving" },
  ];
  const msg = [
    "kemarin malem aku beli marlong isi 12 37.2k dan kemarin aku habis 4 batang rokok",
    "terus makan malam bakmie jawa + kulit 22k + 2 kerupuk 2k, sama bayarin andani dulu alias andani utang aku bakmie 18k pake cash semua",
  ].join("\n");

  const res = fallbackAnalyzeMessage(msg, { wallets }, [], ref);
  assert.equal(res.action, "EXECUTE_OPS");
  assert.equal(res.transactions.length, 3);

  const marlong = res.transactions.find((t) => /marlong/i.test(t.item));
  assert.ok(marlong, "marlong tx missing");
  assert.equal(marlong.amount, 37200);
  assert.equal(marlong.category, "Jajan & Kopi");
  assert.equal(marlong.intent, "WANT");
  assert.equal(marlong.walletId, "cash");
  assert.doesNotMatch(marlong.item, /habis|batang|rokok/i);
  assert.match(marlong.item, /12/);
  const rokokBucket = VARIABLE_BUCKETS.find((b) => b.key === "rokok");
  assert.ok(rokokBucket?.re.test(marlong.item));

  const bakmie = res.transactions.find((t) => /bakmie/i.test(t.item));
  assert.ok(bakmie, "bakmie tx missing");
  assert.equal(bakmie.amount, 22000);
  assert.equal(bakmie.category, "Makan Pokok");
  assert.equal(bakmie.intent, "NEED");
  assert.equal(bakmie.walletId, "cash");

  const kerupuk = res.transactions.find((t) => /kerupuk/i.test(t.item));
  assert.ok(kerupuk, "kerupuk tx missing");
  assert.equal(kerupuk.amount, 2000);
  assert.equal(kerupuk.category, "Makan Pokok");
  assert.equal(kerupuk.intent, "NEED");
  assert.equal(kerupuk.walletId, "cash");

  for (const tx of res.transactions) {
    const w = toWibParts(tx.createdAt);
    assert.equal(`${w.year}-${String(w.month + 1).padStart(2, "0")}-${String(w.date).padStart(2, "0")}`, "2026-12-21");
    assert.equal(w.hour, 20);
    assert.equal(w.minute, 30);
    assert.equal(tx.timeKnown, true);
  }

  assert.equal(res.debtUpdates.length, 1);
  const piutang = res.debtUpdates[0];
  assert.equal(piutang.op, "add");
  assert.equal(piutang.type, "piutang");
  assert.equal(piutang.person, "Andani");
  assert.equal(piutang.amount, 18000);
  assert.match(piutang.note, /bakmie/i);
  assert.equal(piutang.walletId, "cash");
});
