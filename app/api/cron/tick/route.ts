import { NextRequest, NextResponse } from "next/server";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { getDashboardSnapshot } from "@/lib/store";
import {
  buildBriefingInlineKeyboard,
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import { getWibParts } from "@/lib/time-theme";

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Triggered every 15-30m by cron-job.org (Rp 0) or daily by Vercel Hobby cron.
 */
export async function GET(req: NextRequest) {
  const expected = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.get("authorization") || "";
  if (expected && auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { isoDate, hour, hhmm } = getWibParts();
  const nowMinutes = toMinutes(hhmm);
  const ownerId = (process.env.OWNER_USER_ID || "").trim();
  const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();

  if (!isNeonConfigured() || !ownerId) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "DATABASE_URL or OWNER_USER_ID unset",
      wibTime: hhmm,
    });
  }

  const snap = await getDashboardSnapshot(ownerId, false);
  const threads = getTopicThreadMap();
  const dispatched: string[] = [];

  async function sendOnce(
    dedupKey: string,
    kind: string,
    text: string,
    withButtons = false
  ) {
    const existing = await queryRows(
      `SELECT id FROM life.reminder_logs WHERE user_id = $1 AND dedup_key = $2`,
      [ownerId, dedupKey]
    );
    if (existing && existing.length > 0) return;

    if (hqGroupId) {
      await sendTelegramMessage({
        chatId: hqGroupId,
        messageThreadId: threads.briefing,
        text,
        replyMarkup: withButtons ? buildBriefingInlineKeyboard() : undefined,
      });
    }

    await queryRows(
      `INSERT INTO life.reminder_logs (id, user_id, schedule_kind, dedup_key, channel)
       VALUES ($1, $2, $3, $4, 'telegram')
       ON CONFLICT (user_id, dedup_key) DO NOTHING`,
      [`rem_${Date.now()}_${kind}`, ownerId, kind, dedupKey]
    );
    dispatched.push(dedupKey);
  }

  // 1. Morning Briefing (07:00 WIB)
  if (hour === 7) {
    const dueCourse = snap.learnSummary[0];
    await sendOnce(
      `morning:${isoDate}`,
      "morning",
      `Selamat pagi ${snap.user.displayName}! Target makan: ${snap.calories.baselineTdee} kcal · Jatah kas: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}${
        dueCourse ? ` · Belajar terdekat: ${dueCourse.title} (Due ${dueCourse.dueDate})` : ""
      }.`,
      true
    );
  }

  // 2. Wind-down reminder (22:30 WIB)
  if (nowMinutes >= 22 * 60 + 25 && nowMinutes <= 22 * 60 + 50) {
    await sendOnce(
      `wind_down:${isoDate}`,
      "wind_down",
      "Sudah 22:30 WIB! Aktifkan Grayscale / taruh HP di luar tempat tidur & klik check-in Tidur Tepat ya.",
      true
    );
  }

  // 3. End-of-Day Calorie Deficit / Surplus Report (21:00+ WIB)
  if (hour === 21) {
    const netLabel =
      snap.calories.netDelta <= 0
        ? `Defisit ${snap.calories.netDelta} kcal`
        : `Surplus +${snap.calories.netDelta} kcal`;
    await sendOnce(
      `eod_report:${isoDate}`,
      "eod_report",
      `Rekap Kalori Akhir Hari (${isoDate}):\n• Masuk: ${snap.calories.caloriesIn} kcal (Protein ${snap.calories.proteinG}g)\n• Baseline TDEE: ${snap.calories.baselineTdee} kcal\n• Strava Burn: -${snap.calories.stravaBurn} kcal\n• Hasil: ${netLabel}`,
      true
    );
  }

  // 4. Sholat 5 Waktu window check (within 15 min before/at prayer time)
  for (const p of snap.habits.prayers) {
    if (p.checkedIn) continue;
    const pMin = toMinutes(p.hhmm);
    if (pMin - nowMinutes >= -5 && pMin - nowMinutes <= 15) {
      await sendOnce(
        `sholat:${p.name}:${isoDate}`,
        "sholat",
        `Menjelang waktu ${p.shortLabel} (${p.hhmm} WIB). Jangan lupa sholat & check-in di Web Ciel.`
      );
    }
  }

  return NextResponse.json({ ok: true, dispatched, wibTime: hhmm });
}
