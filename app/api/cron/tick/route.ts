import { NextRequest, NextResponse } from "next/server";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { getDashboardSnapshot } from "@/lib/store";
import {
  buildBriefingInlineKeyboard,
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import { getWibParts } from "@/lib/time-theme";

/**
 * Triggered every 15-30m by cron-job.org (Rp 0) with Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(req: NextRequest) {
  const expected = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.get("authorization") || "";
  if (expected && auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { isoDate, hour, minute, hhmm } = getWibParts();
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

  const slotKey =
    hour === 7
      ? `morning:${isoDate}`
      : hour >= 21 && minute >= 0
        ? `eod_report:${isoDate}`
        : null;

  if (!slotKey) {
    return NextResponse.json({ ok: true, slot: "idle", wibTime: hhmm });
  }

  const existing = await queryRows(
    `SELECT id FROM life.reminder_logs WHERE user_id = $1 AND dedup_key = $2`,
    [ownerId, slotKey]
  );
  if (existing && existing.length > 0) {
    return NextResponse.json({ ok: true, deduped: slotKey });
  }

  const snap = await getDashboardSnapshot(ownerId, false);
  const netLabel =
    snap.calories.netDelta <= 0
      ? `Defisit ${snap.calories.netDelta} kcal`
      : `Surplus +${snap.calories.netDelta} kcal`;

  const message =
    slotKey.startsWith("morning")
      ? `Selamat pagi ${snap.user.displayName}! Target makan: ${snap.calories.baselineTdee} kcal · Jatah kas aman: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}.`
      : `Rekap Kalori Akhir Hari (${isoDate}):\n• Masuk: ${snap.calories.caloriesIn} kcal (Protein ${snap.calories.proteinG}g)\n• Baseline TDEE: ${snap.calories.baselineTdee} kcal\n• Strava Burn: -${snap.calories.stravaBurn} kcal\n• Hasil: ${netLabel}`;

  if (hqGroupId) {
    const threads = getTopicThreadMap();
    await sendTelegramMessage({
      chatId: hqGroupId,
      messageThreadId: threads.briefing,
      text: message,
      replyMarkup: buildBriefingInlineKeyboard(),
    });
  }

  await queryRows(
    `INSERT INTO life.reminder_logs (id, user_id, schedule_kind, dedup_key, channel)
     VALUES ($1, $2, $3, $4, 'telegram')
     ON CONFLICT (user_id, dedup_key) DO NOTHING`,
    [`rem_${Date.now()}`, ownerId, slotKey.split(":")[0], slotKey]
  );

  return NextResponse.json({ ok: true, dispatched: slotKey, wibTime: hhmm });
}
