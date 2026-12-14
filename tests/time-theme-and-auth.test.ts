import test from "node:test";
import assert from "node:assert/strict";
import {
  FONT_SCALE_OPTIONS,
  normalizeFontScale,
  normalizeLiveMotion,
  normalizeStageMood,
  normalizeStageView,
  reorderWidgetItems,
  resolveTimeTheme,
} from "../lib/time-theme.ts";
import { signSession, verifySessionCookieValue } from "../lib/auth.ts";
import { sortCoursesByDueDate } from "../lib/learn.ts";

test("resolveTimeTheme maps all 4 WIB day phases accurately", () => {
  assert.equal(
    resolveTimeTheme("auto", new Date("2026-12-10T07:30:00+07:00")).key,
    "morning"
  );
  assert.equal(
    resolveTimeTheme("auto", new Date("2026-12-10T13:10:00+07:00")).key,
    "daylight"
  );
  assert.equal(
    resolveTimeTheme("auto", new Date("2026-12-10T17:15:00+07:00")).key,
    "sunset"
  );
  assert.equal(
    resolveTimeTheme("auto", new Date("2026-12-10T19:20:00+07:00")).key,
    "night"
  );
  assert.equal(resolveTimeTheme("morning").key, "morning");
  const lucarioMorning = resolveTimeTheme("lucario", new Date("2026-12-10T07:30:00+07:00"));
  assert.equal(lucarioMorning.key, "lucario");
  assert.equal(lucarioMorning.mode, "dark");
  assert.equal(lucarioMorning.greeting, "Selamat Pagi");

  const lucarioLightNight = resolveTimeTheme("lucario-light", new Date("2026-12-10T21:00:00+07:00"));
  assert.equal(lucarioLightNight.key, "lucario-light");
  assert.equal(lucarioLightNight.mode, "light");
  assert.equal(lucarioLightNight.greeting, "Selamat Malam");
});

test("signSession and verifySessionCookieValue reject tampered values", () => {
  const signed = signSession("1128526190");
  assert.equal(verifySessionCookieValue(signed), "1128526190");
  assert.equal(verifySessionCookieValue(`${signed}tamper`), null);
  assert.equal(verifySessionCookieValue("invalid"), null);
});

test("sortCoursesByDueDate sorts ascending by nearest dueDate", () => {
  const sorted = sortCoursesByDueDate([
    { slug: "english-speaking", dueDate: "2026-12-16" },
    { slug: "react-web-apps", dueDate: "2026-12-11" },
    { slug: "postgres-neon-sql", dueDate: "2026-12-14" },
  ]);
  assert.deepEqual(
    sorted.map((s) => s.slug),
    ["react-web-apps", "postgres-neon-sql", "english-speaking"]
  );
});

test("normalizeFontScale validates scale keys and preserves default normal", () => {
  assert.equal(normalizeFontScale("compact"), "compact");
  assert.equal(normalizeFontScale("LARGE"), "large");
  assert.equal(normalizeFontScale("xl"), "xl");
  assert.equal(normalizeFontScale("unknown"), "normal");
  assert.equal(normalizeFontScale(null), "normal");
  assert.equal(FONT_SCALE_OPTIONS.length, 4);
});

test("stage preference normalizers and widget reordering helpers behave deterministically", () => {
  assert.equal(normalizeStageMood("tsundere"), "tsundere");
  assert.equal(normalizeStageMood("caring"), "caring");
  assert.equal(normalizeStageMood("anything"), "caring");

  assert.equal(normalizeStageView("cutout"), "cutout");
  assert.equal(normalizeStageView("scene"), "scene");
  assert.equal(normalizeStageView(undefined), "scene");

  assert.equal(normalizeLiveMotion("off"), false);
  assert.equal(normalizeLiveMotion("false"), false);
  assert.equal(normalizeLiveMotion("on"), true);
  assert.equal(normalizeLiveMotion(undefined), true);

  const items = [
    { id: "calories", visible: true },
    { id: "learn", visible: true },
    { id: "finance", visible: false },
  ];
  const reordered = reorderWidgetItems(items, "finance", "calories");
  assert.deepEqual(
    reordered.map((x) => x.id),
    ["finance", "calories", "learn"]
  );
  assert.equal(reorderWidgetItems(items, "learn", "learn"), items);
  assert.equal(reorderWidgetItems(items, "missing", "learn"), items);
});
