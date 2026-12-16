import test from "node:test";
import assert from "node:assert/strict";
import { parseFinanceQuickText, type DiabloWallet } from "../lib/finance.ts";
import { scoreShadowingTranscript } from "../lib/learn.ts";
import { computeDailyScore } from "../lib/nutrition.ts";
import { isQuietHoursWib } from "../lib/push.ts";

const SAMPLE_WALLETS: DiabloWallet[] = [
  { id: "bni", name: "BNI (Rekening Gaji)", balance: 1850000, role: "daily" },
  { id: "saqu", name: "Saqu Utama", balance: 2960000, role: "saving" },
  { id: "cash", name: "ShopeePay & Cash", balance: 1250000, role: "daily" },
  { id: "later", name: "SPayLater / PayLater", balance: -240000, role: "credit" },
];

test("parseFinanceQuickText parses k/rb/jt, wallet matches, income & intent accurately", () => {
  const meal = parseFinanceQuickText("Makan siang ayam bakar 25k pakai ShopeePay", SAMPLE_WALLETS);
  assert.ok(meal);
  assert.equal(meal.type, "expense");
  assert.equal(meal.amount, 25000);
  assert.equal(meal.intent, "NEED");
  assert.equal(meal.walletId, "cash");

  const income = parseFinanceQuickText("Refund talangan makan Budi 150rb masuk BNI", SAMPLE_WALLETS);
  assert.ok(income);
  assert.equal(income.type, "income");
  assert.equal(income.amount, 150000);
  assert.equal(income.intent, "INCOME");
  assert.equal(income.walletId, "bni");

  const invest = parseFinanceQuickText("Nabung ETF Gotrade 1.5jt lewat Saqu", SAMPLE_WALLETS);
  assert.ok(invest);
  assert.equal(invest.amount, 1500000);
  assert.equal(invest.intent, "ASSET");
  assert.equal(invest.walletId, "saqu");

  const kopiDot = parseFinanceQuickText("pagi ini beli kopi 15.540 spay", SAMPLE_WALLETS);
  assert.ok(kopiDot);
  assert.equal(kopiDot.type, "expense");
  assert.equal(kopiDot.amount, 15540);
  assert.equal(kopiDot.walletId, "cash");
  assert.equal(kopiDot.item, "pagi ini beli kopi");

  assert.equal(parseFinanceQuickText("cuma ngobrol tanpa nominal", SAMPLE_WALLETS), null);
});

test("computeDailyScore stays bounded 0..100 and rewards positive habits", () => {
  const low = computeDailyScore({
    caloriesIn: 0,
    baselineTdee: 2050,
    proteinG: 0,
    proteinTargetG: 135,
    smokingToday: 8,
    smokingQuota: 4,
    prayersDone: 0,
    babCleanDays: 0,
    scrollCleanDays: 0,
    sleepMinutes: 240,
    focusTasksDone: 0,
  });
  const high = computeDailyScore({
    caloriesIn: 1900,
    baselineTdee: 2050,
    proteinG: 140,
    proteinTargetG: 135,
    smokingToday: 1,
    smokingQuota: 4,
    prayersDone: 5,
    babCleanDays: 7,
    scrollCleanDays: 7,
    sleepMinutes: 450,
    focusTasksDone: 3,
  });
  assert.ok(low >= 0 && low <= 100);
  assert.equal(high, 100);
  assert.ok(high > low);
});

test("scoreShadowingTranscript computes accurate English word overlap", () => {
  const full = scoreShadowingTranscript(
    "Today I'm implementing the Markdown notes panel.",
    "today I'm implementing the markdown notes panel"
  );
  assert.equal(full.accuracyPct, 100);
  assert.equal(full.missedWords.length, 0);

  const partial = scoreShadowingTranscript(
    "Yesterday I finalized the Postgres migration",
    "yesterday finalized migration"
  );
  assert.equal(partial.accuracyPct, 50);
  assert.deepEqual(partial.missedWords, ["i", "the", "postgres"]);
});

test("isQuietHoursWib detects 23:00-04:30 WIB vs daytime WIB accurately", () => {
  // 23:30 WIB = 16:30 UTC
  assert.equal(isQuietHoursWib(new Date("2026-12-10T16:30:00Z")), true);
  // 03:15 WIB = 20:15 UTC prev day
  assert.equal(isQuietHoursWib(new Date("2026-12-10T20:15:00Z")), true);
  // 10:00 WIB = 03:00 UTC
  assert.equal(isQuietHoursWib(new Date("2026-12-10T03:00:00Z")), false);
});
