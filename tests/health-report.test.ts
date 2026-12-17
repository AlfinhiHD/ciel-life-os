import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultPrayers,
  buildDemoHealthHistory,
  computeHealthWeeklySummary,
  hasDayAnyHealthData,
  isBedtimeOnTime,
  shiftWibIsoDate,
} from "../lib/health-report.ts";
import type { HealthHistoryDay } from "../lib/types.ts";

test("shiftWibIsoDate and isBedtimeOnTime handle WIB boundaries cleanly", () => {
  assert.equal(shiftWibIsoDate("2026-12-01", -1), "2026-11-30");
  assert.equal(shiftWibIsoDate("2026-12-17", -6), "2026-12-11");
  assert.equal(isBedtimeOnTime("22:30"), true);
  assert.equal(isBedtimeOnTime("23:30"), true);
  assert.equal(isBedtimeOnTime("23:45"), false);
  assert.equal(isBedtimeOnTime("00:25"), false);
  assert.equal(isBedtimeOnTime(""), false);
});

test("computeHealthWeeklySummary aggregates over-quota days, non-empty averages, sleep, workouts, and habits", () => {
  const mkDay = (
    date: string,
    patch: Partial<Omit<HealthHistoryDay, "date" | "hasAnyData">>
  ): HealthHistoryDay => {
    const base: Omit<HealthHistoryDay, "hasAnyData"> = {
      date,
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
      ...patch,
    };
    return { ...base, hasAnyData: hasDayAnyHealthData(base) };
  };

  const days: HealthHistoryDay[] = [
    mkDay("2026-12-17", {
      smokingCount: 5,
      smokingQuota: 4,
      caloriesIn: 2000,
      proteinG: 100,
      bedtimeHhmm: "00:15",
      sleepMinutes: 340,
      workoutCount: 1,
      workoutMinutes: 35,
      habits: {
        morningWorkoutDone: true,
        babClean: true,
        scrollClean: false,
        nightFaceWash: true,
        nightBrushTeeth: true,
        sleepNoHp: false,
      },
    }),
    mkDay("2026-12-16", {
      smokingCount: 2,
      smokingQuota: 4,
      caloriesIn: 1800,
      proteinG: 120,
      bedtimeHhmm: "22:45",
      sleepMinutes: 430,
      habits: {
        morningWorkoutDone: false,
        babClean: true,
        scrollClean: true,
        nightFaceWash: true,
        nightBrushTeeth: true,
        sleepNoHp: true,
      },
    }),
    mkDay("2026-12-15", {}), // blank day should not drag down calorie avg
  ];

  const summary = computeHealthWeeklySummary(days);
  assert.equal(summary.startDate, "2026-12-15");
  assert.equal(summary.endDate, "2026-12-17");
  assert.equal(summary.daysCount, 3);
  assert.equal(summary.loggedDaysCount, 2);
  assert.equal(summary.smokingTotal, 7);
  assert.equal(summary.smokingQuotaTotal, 12);
  assert.equal(summary.smokingOverDays, 1);
  assert.equal(summary.avgCaloriesIn, 1900);
  assert.equal(summary.avgProteinG, 110);
  assert.equal(summary.sleepLoggedNights, 2);
  assert.equal(summary.sleepOnTimeNights, 1);
  assert.equal(summary.workoutCount, 1);
  assert.equal(summary.workoutMinutes, 35);

  const babRate = summary.habitRates.find((h) => h.key === "babClean");
  assert.ok(babRate);
  assert.equal(babRate.doneCount, 2);
  assert.equal(babRate.pct, 67);
});

test("buildDemoHealthHistory generates 7 descending days with at least one over-quota and one blank editable day", () => {
  const days = buildDemoHealthHistory("2026-12-17", 7);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-12-17");
  assert.equal(days[6].date, "2026-12-11");
  assert.ok(days.some((d) => !d.hasAnyData));
  assert.ok(days.some((d) => d.smokingCount > d.smokingQuota));
});
