import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateHealthTargets,
  calculateMifflinBmr,
  computeCalorieBalanceSummary,
  computeSmokingSavings,
  hasVisceralWaistRisk,
  inferMealSlotFromTextAndTime,
  isDetailedFoodForHealthCrossLog,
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

  // Bare "kopi" must NOT assume Kopi Susu Oat Less Sugar
  assert.equal(matchTkpiPreset("pagi ini beli kopi 15.540 spay"), null);
  assert.equal(matchTkpiPreset("beli kopi americano 20k"), null);
  const kopiOat = matchTkpiPreset("minum kopi susu oat less sugar");
  assert.ok(kopiOat);
  assert.equal(kopiOat.calories, 135);

  assert.equal(
    computeSmokingSavings({ cleanDaysDeltaSticks: 87, pricePerPack: 34000, sticksPerPack: 16 }),
    184875
  );
});

test("isDetailedFoodForHealthCrossLog & inferMealSlotFromTextAndTime cross-log only detailed meals", () => {
  assert.equal(
    isDetailedFoodForHealthCrossLog({
      item: "Nasi ayam thai basil dengan telur",
      category: "Makan Pokok",
      type: "expense",
      intent: "NEED",
    }),
    true
  );
  assert.equal(
    isDetailedFoodForHealthCrossLog({
      item: "Es kopi susu gula aren",
      category: "Jajan & Kopi",
      type: "expense",
      intent: "WANT",
    }),
    true
  );
  assert.equal(
    isDetailedFoodForHealthCrossLog({
      item: "Kopi americano",
      category: "Jajan & Kopi",
      type: "expense",
      intent: "WANT",
    }),
    true
  );

  // Generic entries & non-food / gift entries must NOT auto-log fake calories
  assert.equal(isDetailedFoodForHealthCrossLog({ item: "makan malam", category: "Makan Pokok" }), false);
  assert.equal(isDetailedFoodForHealthCrossLog({ item: "makan siang", category: "Makan Pokok" }), false);
  assert.equal(isDetailedFoodForHealthCrossLog({ item: "Kopi", category: "Jajan & Kopi" }), false);
  assert.equal(isDetailedFoodForHealthCrossLog({ item: "Rokok Surya", category: "Jajan & Kopi" }), false);
  assert.equal(isDetailedFoodForHealthCrossLog({ item: "Bensin Pertamax", category: "Transport" }), false);
  assert.equal(
    isDetailedFoodForHealthCrossLog({
      item: "Traktir ayam bakar",
      category: "Makan Pokok",
      intent: "GIFT",
    }),
    false
  );

  assert.equal(
    inferMealSlotFromTextAndTime("sarapan bubur ayam", "2026-12-16T08:00:00+07:00", "Makan Pokok"),
    "breakfast"
  );
  assert.equal(
    inferMealSlotFromTextAndTime("Nasi ayam thai basil dengan telur", "2026-12-16T13:25:00+07:00", "Makan Pokok"),
    "lunch"
  );
  assert.equal(
    inferMealSlotFromTextAndTime("Es kopi susu gula aren", "2026-12-16T13:25:00+07:00", "Jajan & Kopi"),
    "snack"
  );
  assert.equal(
    inferMealSlotFromTextAndTime("Sate ayam 10 tusuk", "2026-12-16T19:30:00+07:00", "Makan Pokok"),
    "dinner"
  );
});
