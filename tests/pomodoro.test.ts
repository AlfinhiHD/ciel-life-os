import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  POMODORO_PRESETS,
  clampPomodoroDurations,
  computeRemainingSeconds,
  createDefaultPomodoroState,
  formatCountdown,
  formatDocumentTitle,
  getDurationMinutesForMode,
  getNextPomodoroMode,
  sanitizePomodoroState,
  summarizeFocusSessions,
} from "../lib/pomodoro.ts";

test("clampPomodoroDurations and getDurationMinutesForMode bound values safely", () => {
  const clamped = clampPomodoroDurations({
    focusMin: 999,
    shortBreakMin: 0,
    longBreakMin: 2,
    cyclesBeforeLong: 1,
  });
  assert.deepEqual(clamped, {
    focusMin: 180,
    shortBreakMin: 1,
    longBreakMin: 5,
    cyclesBeforeLong: 2,
  });

  const deep = POMODORO_PRESETS.deep;
  assert.equal(getDurationMinutesForMode("focus", deep), 50);
  assert.equal(getDurationMinutesForMode("short_break", deep), 10);
  assert.equal(getDurationMinutesForMode("long_break", deep), 20);
});

test("formatCountdown formats MM:SS accurately across boundaries", () => {
  assert.equal(formatCountdown(0), "00:00");
  assert.equal(formatCountdown(59), "00:59");
  assert.equal(formatCountdown(1500), "25:00");
  assert.equal(formatCountdown(3665), "61:05");
  assert.equal(formatCountdown(-10), "00:00");
});

test("computeRemainingSeconds uses endsAt timestamp while running", () => {
  const now = 1_700_000_000_000;
  assert.equal(
    computeRemainingSeconds({ status: "running", endsAt: now + 62_100, remainingSec: 999 }, now),
    63
  );
  assert.equal(
    computeRemainingSeconds({ status: "running", endsAt: now - 5_000, remainingSec: 120 }, now),
    0
  );
  assert.equal(
    computeRemainingSeconds({ status: "paused", endsAt: now + 60_000, remainingSec: 420 }, now),
    420
  );
  assert.equal(
    computeRemainingSeconds({ status: "idle", endsAt: null, remainingSec: 1500 }, now),
    1500
  );
});

test("getNextPomodoroMode rotates through short breaks and long break after 4 focus cycles", () => {
  assert.equal(getNextPomodoroMode("focus", 1, 4), "short_break");
  assert.equal(getNextPomodoroMode("short_break", 1, 4), "focus");
  assert.equal(getNextPomodoroMode("focus", 2, 4), "short_break");
  assert.equal(getNextPomodoroMode("focus", 3, 4), "short_break");
  assert.equal(getNextPomodoroMode("focus", 4, 4), "long_break");
  assert.equal(getNextPomodoroMode("long_break", 4, 4), "focus");
});

test("sanitizePomodoroState recovers safely from malformed data and preserves valid running state", () => {
  const def = createDefaultPomodoroState();
  assert.deepEqual(sanitizePomodoroState(null), def);
  assert.deepEqual(sanitizePomodoroState("corrupt"), def);

  const now = 1_700_000_000_000;
  const restored = sanitizePomodoroState(
    {
      mode: "focus",
      preset: "deep",
      durations: { focusMin: 50, shortBreakMin: 10, longBreakMin: 20, cyclesBeforeLong: 4 },
      status: "running",
      plannedMin: 50,
      remainingSec: 3000,
      endsAt: now + 90_000,
      startedAt: "2026-12-22T01:00:00.000Z",
      completedFocusCount: 2,
      link: { linkedType: "course", linkedId: "react-web-apps", label: "React 2.4" },
      soundEnabled: false,
      autoStartBreak: true,
    },
    now
  );
  assert.equal(restored.status, "running");
  assert.equal(restored.remainingSec, 90);
  assert.equal(restored.preset, "deep");
  assert.equal(restored.link.linkedType, "course");
  assert.equal(restored.soundEnabled, false);
  assert.equal(restored.autoStartBreak, true);

  const noEndsAt = sanitizePomodoroState({ status: "running", endsAt: null, remainingSec: 300 }, now);
  assert.equal(noEndsAt.status, "paused");
  assert.equal(noEndsAt.remainingSec, 300);
});

test("formatDocumentTitle handles idle, running, and paused states without emojis", () => {
  assert.equal(formatDocumentTitle({ mode: "focus", status: "idle" }, 1500, "Home · Ciel"), "Home · Ciel");
  assert.equal(
    formatDocumentTitle({ mode: "focus", status: "running" }, 1455, "Home · Ciel"),
    "24:15 · Fokus — Ciel"
  );
  assert.equal(
    formatDocumentTitle({ mode: "short_break", status: "paused" }, 180, "Home · Ciel"),
    "Jeda 03:00 · Istirahat — Ciel"
  );
});

test("summarizeFocusSessions counts only completed focus sessions in WIB date range", () => {
  const summary = summarizeFocusSessions(
    [
      { mode: "focus", actualMin: 25, status: "completed", wibDate: "2026-12-22" },
      { mode: "focus", actualMin: 50, status: "completed", wibDate: "2026-12-22" },
      { mode: "short_break", actualMin: 5, status: "completed", wibDate: "2026-12-22" },
      { mode: "focus", actualMin: 12, status: "cancelled", wibDate: "2026-12-22" },
      { mode: "focus", actualMin: 25, status: "completed", wibDate: "2026-12-16" },
      { mode: "focus", actualMin: 40, status: "completed", wibDate: "2026-12-15" },
    ],
    "2026-12-22",
    "2026-12-16"
  );
  assert.deepEqual(summary, {
    sessionsToday: 2,
    minutesToday: 75,
    sessions7d: 3,
    minutes7d: 100,
  });
});

test("db/schema.sql defines life.focus_sessions and index without altering public.*", () => {
  const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS life\.focus_sessions/);
  assert.match(sql, /CREATE INDEX IF NOT EXISTS idx_life_focus_sessions_user_time/);
  assert.doesNotMatch(sql, /ALTER TABLE public\./i);
  assert.doesNotMatch(sql, /DROP TABLE public\./i);
});
