import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateHealthTargets,
  calculateMifflinBmr,
  computeCalorieBalanceSummary,
  computeSmokingSavings,
  hasVisceralWaistRisk,
  matchTkpiPreset,
} from "../lib/nutrition.ts";

test("calculateMifflinBmr returns deterministic male & female BMR", () => {
  const maleBmr = calculateMifflinBmr({
    age: 25,
    sex: "male",
    heightCm: 172,
    weightKg: 71.4,
  });
  const femaleBmr = calculateMifflinBmr({
    age: 25,
    sex: "female",
    heightCm: 160,
    weightKg: 55,
  });
  assert.equal(maleBmr, 1669);
  assert.equal(femaleBmr, 1264);
});

test("calculateHealthTargets enforces WHO waist risk and ISSN protein", () => {
  const safeTargets = calculateHealthTargets({
    age: 25,
    sex: "male",
    heightCm: 172,
    weightKg: 71.4,
    waistCm: 86,
    neckCm: 37,
    activityLevel: "light",
    goalMode: "cut",
    sholatCity: "Jakarta Pusat",
  });
  assert.equal(safeTargets.waistRiskFlag, false);
  assert.ok(safeTargets.proteinTargetG >= 130 && safeTargets.proteinTargetG <= 145);
  assert.ok(safeTargets.estimatedBodyFatPct !== null);
  assert.equal(hasVisceralWaistRisk("male", 92), true);
  assert.equal(hasVisceralWaistRisk("female", 81), true);
});

test("computeCalorieBalanceSummary isolates baseline TDEE from Strava burn", () => {
  const summary = computeCalorieBalanceSummary({
    caloriesIn: 1485,
    baselineTdee: 2050,
    stravaBurn: 320,
  });
  assert.equal(summary.netDelta, -885);
  assert.equal(summary.isDeficit, true);
});

test("matchTkpiPreset & computeSmokingSavings return accurate deterministic values", () => {
  const ayam = matchTkpiPreset("makan siang ayam bakar dada + kangkung 25k");
  assert.ok(ayam);
  assert.equal(ayam.calories, 565);
  assert.equal(ayam.proteinG, 42);
  assert.equal(
    computeSmokingSavings({ cleanDaysDeltaSticks: 87, pricePerPack: 34000, sticksPerPack: 16 }),
    184875
  );
});
