import test from "node:test";
import assert from "node:assert/strict";
import { parseHealthChatMessage, resolveHealthDate } from "../lib/health-chat.ts";
import { toWibParts } from "../lib/finance.ts";

const REF_NOW = new Date("2026-12-17T11:30:00+07:00");

test("resolveHealthDate resolves kemarin, hari ini, N hari lalu, tgl, and ISO dates in WIB", () => {
  assert.equal(resolveHealthDate("hari ini", REF_NOW).isoDate, "2026-12-17");
  assert.equal(resolveHealthDate("kemarin", REF_NOW).isoDate, "2026-12-16");
  assert.equal(resolveHealthDate("kemaren lusa", REF_NOW).isoDate, "2026-12-15");
  assert.equal(resolveHealthDate("3 hari lalu", REF_NOW).isoDate, "2026-12-14");
  assert.equal(resolveHealthDate("tgl 15", REF_NOW).isoDate, "2026-12-15");
  assert.equal(resolveHealthDate("2026-12-12", REF_NOW).isoDate, "2026-12-12");
});

test("parseHealthChatMessage parses smoking queries, count backfill, time list, and avoids money false positives", () => {
  const q1 = parseHealthChatMessage("list rokok kemarin", REF_NOW);
  assert.ok(q1 && q1.kind === "query_smoking");
  assert.equal(q1.date.isoDate, "2026-12-16");

  const q2 = parseHealthChatMessage("/rokok kemarin", REF_NOW);
  assert.ok(q2 && q2.kind === "query_smoking");
  assert.equal(q2.date.isoDate, "2026-12-16");

  const qSum = parseHealthChatMessage("rekap health kemarin", REF_NOW);
  assert.ok(qSum && qSum.kind === "query_summary");
  assert.equal(qSum.date.isoDate, "2026-12-16");

  // Question should pass through to AI
  assert.equal(parseHealthChatMessage("apakah rokok 3 batang sehari bahaya?", REF_NOW), null);

  // Money purchase must not log 34 sticks
  assert.equal(parseHealthChatMessage("kemarin beli rokok surya 34k bni", REF_NOW), null);

  // Simple smoking count backfill
  const pCount = parseHealthChatMessage("kemarin rokok 3 batang habis makan", REF_NOW);
  assert.ok(pCount && pCount.kind === "log_actions");
  assert.equal(pCount.smokingEntries.length, 1);
  assert.equal(pCount.smokingEntries[0].isoDate, "2026-12-16");
  assert.equal(pCount.smokingEntries[0].countDelta, 3);
  assert.match(pCount.smokingEntries[0].triggerNote, /habis makan/i);
  assert.equal(pCount.foodRequests.length, 0);

  // Timed list backfill
  const pTimes = parseHealthChatMessage("list rokok ku kemarin: jam 09:00, 14:30, 21:00 (2 batang)", REF_NOW);
  assert.ok(pTimes && pTimes.kind === "log_actions");
  assert.equal(pTimes.smokingEntries.length, 3);
  assert.deepEqual(
    pTimes.smokingEntries.map((e) => [toWibParts(e.loggedAt).hour, toWibParts(e.loggedAt).minute, e.countDelta]),
    [
      [9, 0, 1],
      [14, 30, 1],
      [21, 0, 2],
    ]
  );

  // Period breakdown
  const pPeriods = parseHealthChatMessage("kemarin rokok pagi 1, siang 2, malam 1", REF_NOW);
  assert.ok(pPeriods && pPeriods.kind === "log_actions");
  assert.equal(
    pPeriods.smokingEntries.reduce((sum, e) => sum + e.countDelta, 0),
    4
  );

  // Zero-smoking clean day
  const pClean = parseHealthChatMessage("kemarin bebas rokok", REF_NOW);
  assert.ok(pClean && pClean.kind === "log_actions");
  assert.equal(pClean.smokingEntries.length, 0);
  assert.ok(pClean.habits.some((h) => h.kind === "smoking_clean" && h.isoDate === "2026-12-16"));

  // Negative correction
  const pCorr = parseHealthChatMessage("koreksi rokok kemarin -1", REF_NOW);
  assert.ok(pCorr && pCorr.kind === "log_actions");
  assert.equal(pCorr.smokingEntries[0].countDelta, -1);
});

test("parseHealthChatMessage parses multi-line health backfill (sleep, habits, water, weight, workout, prayer, food)", () => {
  const msg = [
    "kemarin:",
    "- rokok 2 batang (stres kerja)",
    "- tidur jam 23:15 bangun 06:00",
    "- tidur tanpa hp, cuci muka, gosok gigi",
    "- bab tanpa hp, scroll aman",
    "- air 2L, berat 71.2 kg, perut 85 cm",
    "- lari 5 km 30 menit",
    "- sholat lengkap",
    "- makan siang ayam bakar + kangkung",
  ].join("\n");

  const parsed = parseHealthChatMessage(msg, REF_NOW);
  assert.ok(parsed && parsed.kind === "log_actions");
  assert.equal(parsed.primaryDate.isoDate, "2026-12-16");

  assert.equal(parsed.smokingEntries.length, 1);
  assert.equal(parsed.smokingEntries[0].countDelta, 2);

  assert.equal(parsed.sleepEntries.length, 1);
  assert.equal(parsed.sleepEntries[0].durationMin, 405);
  assert.equal(parsed.sleepEntries[0].onTime, false);

  const habitKinds = new Set(parsed.habits.map((h) => h.kind));
  assert.ok(habitKinds.has("sleep_no_hp"));
  assert.ok(habitKinds.has("face_wash_night"));
  assert.ok(habitKinds.has("brush_teeth_night"));
  assert.ok(habitKinds.has("bab_clean"));
  assert.ok(habitKinds.has("scroll_clean"));

  assert.equal(parsed.metrics.length, 1);
  assert.equal(parsed.metrics[0].waterMl, 2000);
  assert.equal(parsed.metrics[0].weightKg, 71.2);
  assert.equal(parsed.metrics[0].waistCm, 85);

  assert.equal(parsed.workouts.length, 1);
  assert.equal(parsed.workouts[0].sportType, "Run");
  assert.equal(parsed.workouts[0].distanceM, 5000);
  assert.equal(parsed.workouts[0].durationSec, 1800);

  assert.equal(parsed.prayers.length, 1);
  assert.equal(parsed.prayers[0].prayers.length, 5);

  assert.equal(parsed.foodRequests.length, 1);
  assert.equal(parsed.foodRequests[0].isoDate, "2026-12-16");
  assert.equal(parsed.foodRequests[0].presetEstimate?.calories, 565);

  // Casual food opinion should NOT auto-log
  assert.equal(parseHealthChatMessage("aku suka makan ayam goreng", REF_NOW), null);
});

test("parseHealthChatMessage parses multi-domain marlong + smoking + bakmie + andani talangan cleanly", () => {
  const ref = new Date("2026-12-22T14:00:00+07:00");
  const msg = [
    "kemarin malem aku beli marlong isi 12 37.2k dan kemarin aku habis 4 batang rokok",
    "terus makan malam bakmie jawa + kulit 22k + 2 kerupuk 2k, sama bayarin andani dulu alias andani utang aku bakmie 18k pake cash semua",
  ].join("\n");

  const parsed = parseHealthChatMessage(msg, ref);
  assert.ok(parsed && parsed.kind === "log_actions");
  assert.equal(parsed.primaryDate.isoDate, "2026-12-21");

  // Smoking: +4 sticks yesterday, triggerNote must NOT echo "habis 4 batang rokok"
  assert.equal(parsed.smokingEntries.length, 1);
  assert.equal(parsed.smokingEntries[0].isoDate, "2026-12-21");
  assert.equal(parsed.smokingEntries[0].countDelta, 4);
  assert.equal(parsed.smokingEntries[0].triggerNote, "chat_backfill");

  // Food: ONLY user's bakmie jawa + kulit + 2 kerupuk (NOT marlong, NOT Andani's bakmie)
  assert.equal(parsed.foodRequests.length, 1);
  assert.equal(parsed.foodRequests[0].isoDate, "2026-12-21");
  assert.equal(parsed.foodRequests[0].mealSlot, "dinner");
  assert.match(parsed.foodRequests[0].query, /bakmie jawa/i);
  assert.match(parsed.foodRequests[0].query, /kulit/i);
  assert.match(parsed.foodRequests[0].query, /kerupuk/i);
  assert.doesNotMatch(parsed.foodRequests[0].query, /andani|marlong|cash|semua/i);
});

test("parseHealthChatMessage auto-logs bare food + portion cues while skipping questions and opinions", () => {
  const ref = new Date("2026-12-24T10:46:00+07:00");

  const martabak = parseHealthChatMessage("martabak sapi keju 3 biji", ref);
  assert.ok(martabak && martabak.kind === "log_actions");
  assert.equal(martabak.primaryDate.isoDate, "2026-12-24");
  assert.equal(martabak.foodRequests.length, 1);
  assert.equal(martabak.foodRequests[0].query, "martabak sapi keju 3 biji");

  const potong = parseHealthChatMessage("ayam goreng 2 potong", ref);
  assert.ok(potong && potong.kind === "log_actions");
  assert.equal(potong.foodRequests.length, 1);
  assert.match(potong.foodRequests[0].query, /ayam goreng 2 potong/i);

  const butir = parseHealthChatMessage("telur rebus 3 butir", ref);
  assert.ok(butir && butir.kind === "log_actions");
  assert.equal(butir.foodRequests.length, 1);

  // Bare food mention without meal/date/portion cue, question, or opinion must NOT auto-log
  assert.equal(parseHealthChatMessage("martabak sapi keju", ref), null);
  assert.equal(parseHealthChatMessage("berapa kalori martabak sapi keju 3 biji", ref), null);
  assert.equal(parseHealthChatMessage("martabak sapi keju 3 biji enak banget", ref), null);
});
