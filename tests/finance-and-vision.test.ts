import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFinanceCsv,
  buildFinanceOverview,
  computeShoppingSlots,
  type DiabloTransaction,
} from "../lib/finance.ts";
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

test("buildFinanceOverview calculates quotas, net assets, and CSV output accurately", () => {
  const now = new Date("2026-12-10T12:00:00+07:00");
  const ov = buildFinanceOverview({
    isDemo: true,
    now,
    profile: {
      paydayDate: 25,
      monthlyIncome: 6000000,
      wallets: [{ id: "bni", name: "BNI", balance: 2000000, role: "daily" }],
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

  assert.equal(ov.dailyQuota, 170000);
  assert.equal(ov.spentToday, 50000);
  assert.equal(ov.safeToSpendDaily, 120000);
  assert.equal(ov.netAssets, 2300000);
  assert.equal(ov.variableRoutines.some((r) => r.key === "listrik" && r.spent === 50000), true);
  assert.match(buildFinanceCsv(ov.transactions), /Token PLN/);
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
