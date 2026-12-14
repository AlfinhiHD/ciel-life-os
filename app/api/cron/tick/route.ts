import { NextRequest, NextResponse } from "next/server";
import { createMagicLoginToken, resolveAppUrl } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import {
  buildMidMonthPreAuditTelegramMessage,
  buildMidMonthTelegramReport,
  buildPaydayChecklistTelegramMessage,
  buildPeriodTelegramReport,
  buildReminderTelegramMessage,
  computeMidMonthAudit,
  computePeriodReport,
  getPreviousPeriodKey,
  toWibParts as toFinanceWibParts,
} from "@/lib/finance";
import { buildMidMonthAuditPdf } from "@/lib/pdf-report";
import { isQuietHoursWib, sendWebPushToUser } from "@/lib/push";
import {
  getDashboardSnapshot,
  getFinanceBotMeta,
  getFinanceOverview,
  mutateFinanceProfile,
  patchFinanceBotMeta,
} from "@/lib/store";
import {
  buildBriefingInlineKeyboard,
  getTopicThreadMap,
  sendTelegramDocument,
  sendTelegramMessage,
} from "@/lib/telegram";
import { getWibParts } from "@/lib/time-theme";

export const maxDuration = 30;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Triggered every 15-30m by cron-job.org (Rp 0) or daily by Vercel Hobby cron.
 * Handles Ciel Life/Health briefings AND migrated Diablo Finance scheduled reminders/audits.
 */
export async function GET(req: NextRequest) {
  const expected = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.get("authorization") || "";
  if (expected && auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const force = req.nextUrl.searchParams.get("force") === "1";
  const typeParam = req.nextUrl.searchParams.get("type") || "";
  const { isoDate, hour, hhmm } = getWibParts();
  const nowMinutes = toMinutes(hhmm);
  const quietHours = isQuietHoursWib();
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

  async function sendOnce(params: {
    dedupKey: string;
    kind: string;
    title: string;
    text: string;
    url?: string;
    threadId?: number;
    withButtons?: boolean;
    allowDuringQuiet?: boolean;
  }) {
    if (!force && quietHours && !params.allowDuringQuiet) return;

    if (!force) {
      const existing = await queryRows(
        `SELECT id FROM life.reminder_logs WHERE user_id = $1 AND dedup_key = $2`,
        [ownerId, params.dedupKey]
      );
      if (existing && existing.length > 0) return;
    }

    if (hqGroupId) {
      await sendTelegramMessage({
        chatId: hqGroupId,
        messageThreadId: params.threadId ?? threads.briefing,
        text: params.text,
        replyMarkup: params.withButtons ? buildBriefingInlineKeyboard() : undefined,
      });
    }

    await sendWebPushToUser(ownerId, {
      title: params.title,
      body: params.text,
      url: params.url || "/",
      tag: params.dedupKey,
    }).catch(() => {});

    await queryRows(
      `INSERT INTO life.reminder_logs (id, user_id, schedule_kind, dedup_key, channel)
       VALUES ($1, $2, $3, $4, 'telegram+push')
       ON CONFLICT (user_id, dedup_key) DO NOTHING`,
      [`rem_${Date.now()}_${params.kind}`, ownerId, params.kind, params.dedupKey]
    );
    dispatched.push(params.dedupKey);
  }

  const skipHealthReminders = ["midaudit", "midaudit-report", "report", "finance"].includes(typeParam);

  if (!skipHealthReminders) {
    // 1. Morning Briefing & Olahraga Pagi (06:30 - 07:59 WIB)
    if (hour === 6 || hour === 7) {
      const dueCourse = snap.learnSummary[0];
      await sendOnce({
        dedupKey: `morning:${isoDate}`,
        kind: "morning",
        title: `Morning Briefing & Olahraga · ${snap.user.displayName}`,
        text: `Selamat pagi ${snap.user.displayName}! Jangan lupa olahraga pagi & check-in di Ciel Health. Target makan: ${snap.calories.baselineTdee} kcal${
          dueCourse ? ` · Belajar terdekat: ${dueCourse.title} (Due ${dueCourse.dueDate})` : ""
        }.`,
        url: "/health",
        withButtons: true,
      });
    }

    // 2. Night hygiene + Wind-down reminders (22:00 & 22:30 WIB)
    if (nowMinutes >= 22 * 60 && nowMinutes < 22 * 60 + 25) {
      if (!snap.habits.nightFaceWash || !snap.habits.nightBrushTeeth || !snap.habits.sleepNoHp) {
        await sendOnce({
          dedupKey: `night_hygiene:${isoDate}`,
          kind: "night_hygiene",
          title: "Rutinitas Sebelum Tidur · 22:00 WIB",
          text: "Waktunya bersiap tidur: cuci muka, gosok gigi, taruh HP di luar tempat tidur, & catat jam tidurmu di Ciel Health!",
          url: "/health",
          withButtons: true,
        });
      }
    }

    if (nowMinutes >= 22 * 60 + 25 && nowMinutes <= 22 * 60 + 50) {
      await sendOnce({
        dedupKey: `wind_down:${isoDate}`,
        kind: "wind_down",
        title: "Wind-Down 22:30 WIB",
        text: "Sudah 22:30 WIB! Pastikan sudah cuci muka, gosok gigi, tidur tanpa HP, aktifkan Grayscale & catat jam tidur.",
        url: "/health",
        withButtons: true,
      });
    }

    // 3. End-of-Day Calorie Deficit / Surplus Report (21:00 WIB)
    if (hour === 21) {
      const netLabel =
        snap.calories.netDelta <= 0
          ? `Defisit ${snap.calories.netDelta} kcal`
          : `Surplus +${snap.calories.netDelta} kcal`;
      await sendOnce({
        dedupKey: `eod_report:${isoDate}`,
        kind: "eod_report",
        title: "Rekap Kalori Akhir Hari",
        text: `Rekap Kalori Akhir Hari (${isoDate}):\n• Masuk: ${snap.calories.caloriesIn} kcal (Protein ${snap.calories.proteinG}g)\n• Baseline TDEE: ${snap.calories.baselineTdee} kcal\n• Strava Burn: -${snap.calories.stravaBurn} kcal\n• Hasil: ${netLabel}`,
        url: "/health",
        withButtons: true,
      });
    }

    // 4. Sholat 5 Waktu window check (15 min before to 5 min past prayer time)
    for (const p of snap.habits.prayers) {
      if (p.checkedIn) continue;
      const pMin = toMinutes(p.hhmm);
      if (pMin - nowMinutes >= -5 && pMin - nowMinutes <= 15) {
        await sendOnce({
          dedupKey: `sholat:${p.name}:${isoDate}`,
          kind: "sholat",
          title: `Waktu Sholat ${p.shortLabel} (${p.hhmm})`,
          text: `Menjelang waktu ${p.shortLabel} (${p.hhmm} WIB). Jangan lupa sholat & check-in di Web Ciel.`,
          url: "/",
          allowDuringQuiet: true,
        });
      }
    }

    // 5. Agenda & Deadline due within next 24h
    const nowMs = Date.now();
    for (const ag of snap.agendas) {
      if (ag.completed || !ag.dueAt) continue;
      const diffHours = (new Date(ag.dueAt).getTime() - nowMs) / 3_600_000;
      if (diffHours >= 0 && diffHours <= 24) {
        await sendOnce({
          dedupKey: `agenda:${ag.id}:${isoDate}`,
          kind: "agenda",
          title: `Agenda [${ag.tag}]`,
          text: `Pengingat Agenda [${ag.tag}]: "${ag.title}" jatuh tempo dalam ${Math.max(1, Math.round(diffHours))} jam lagi!`,
          url: "/",
        });
      }
    }

    // 6. Ciel Learn course due today / tomorrow (morning window)
    if (hour >= 8 && hour <= 10) {
      for (const c of snap.learnSummary) {
        const dueMs = new Date(`${c.dueDate}T23:59:59+07:00`).getTime();
        const daysLeft = Math.ceil((dueMs - nowMs) / 86_400_000);
        if (daysLeft >= 0 && daysLeft <= 1) {
          await sendOnce({
            dedupKey: `learn_due:${c.slug}:${isoDate}`,
            kind: "learn_due",
            title: "Deadline Belajar Ciel Learn",
            text: `Deadline Belajar (${daysLeft === 0 ? "Hari ini" : "Besok"}): ${c.title} (${c.completedCount}/${c.totalCount} materi selesai).`,
            url: `/learn?slug=${encodeURIComponent(c.slug)}`,
          });
        }
      }
    }
  }

  // 7. Migrated Diablo Finance Scheduled Jobs (runs >= 08:00 WIB or on ?force=1)
  if (force || (!quietHours && hour >= 8)) {
    const [ov, fMeta] = await Promise.all([
      getFinanceOverview(ownerId, false),
      getFinanceBotMeta(ownerId),
    ]);
    const rem = ov.reminders;
    const wibNow = toFinanceWibParts(new Date());
    const financeTargetChat = hqGroupId || ownerId;
    const financeThreadId = hqGroupId ? threads.finance : undefined;
    const appBase = resolveAppUrl();

    const buildLink = async (nextPath: string) => {
      const { token } = await createMagicLoginToken(ownerId, 10);
      return `${appBase}/login?token=${encodeURIComponent(token)}&next=${encodeURIComponent(nextPath)}`;
    };

    // 7a. Mid-Month Audit Tgl 14
    const isMidMonthDay = wibNow.date === 14;
    const isForceMidAudit = force && (typeParam === "midaudit" || typeParam === "midaudit-report");
    if (isMidMonthDay || isForceMidAudit) {
      const midAudit = computeMidMonthAudit(ov, ov.transactions);
      const periodKey = ov.cycle.key;
      const alreadyMidReport = fMeta.lastMidMonthReportPeriod === periodKey;
      const alreadyMidPrompt = fMeta.lastMidMonthPromptDate === rem.todayKey;

      if (
        (typeParam === "midaudit-report" && force) ||
        (isMidMonthDay && midAudit.preAuditChecklist.isReady && !alreadyMidReport)
      ) {
        const webUrl = await buildLink(`/finance?tab=laporan&period=${encodeURIComponent(periodKey)}`);
        const { text, replyMarkup } = buildMidMonthTelegramReport(midAudit, webUrl);
        const sent = await sendTelegramMessage({
          chatId: financeTargetChat,
          messageThreadId: financeThreadId,
          text,
          replyMarkup,
          parseMode: "Markdown",
        });
        if (sent.ok) {
          const pdfBuf = buildMidMonthAuditPdf(midAudit, ov);
          await sendTelegramDocument({
            chatId: financeTargetChat,
            messageThreadId: financeThreadId,
            buffer: pdfBuf,
            filename: `ciel-mid-month-audit-${periodKey}.pdf`,
            caption: `📄 Mid-Month Audit Report (${midAudit.period.shortLabel})`,
          });
          await mutateFinanceProfile(ownerId, { action: "record_mid_audit", period: periodKey }).catch(() => {});
          dispatched.push(`finance_midaudit_report:${periodKey}`);
        }
      } else if (
        (isMidMonthDay && !alreadyMidPrompt && !alreadyMidReport) ||
        (force && typeParam === "midaudit")
      ) {
        const webUrl = await buildLink(`/finance?tab=laporan&period=${encodeURIComponent(periodKey)}`);
        const preMsg = buildMidMonthPreAuditTelegramMessage(ov, midAudit, webUrl);
        if (preMsg.hasContent) {
          const sent = await sendTelegramMessage({
            chatId: financeTargetChat,
            messageThreadId: financeThreadId,
            text: preMsg.text,
            replyMarkup: preMsg.replyMarkup,
            parseMode: "Markdown",
          });
          if (sent.ok) {
            await patchFinanceBotMeta(ownerId, { lastMidMonthPromptDate: rem.todayKey });
            dispatched.push(`finance_midaudit_prompt:${rem.todayKey}`);
          }
        }
      }
    }

    // 7b. Cycle Closing Report (Tgl 25)
    const prevPeriodKey = getPreviousPeriodKey(ov.cycle.key);
    const shouldSendCycleReport =
      (rem.isPayday && fMeta.lastCycleReportPeriod !== prevPeriodKey) ||
      (force && typeParam === "report");

    if (shouldSendCycleReport) {
      const prevReport = computePeriodReport(ov, ov.transactions, prevPeriodKey);
      if (prevReport.summary.txCount > 0 || force) {
        const reportUrl = await buildLink(`/finance?tab=laporan&period=${encodeURIComponent(prevPeriodKey)}`);
        const { text, replyMarkup } = buildPeriodTelegramReport(prevReport, reportUrl);
        const sent = await sendTelegramMessage({
          chatId: financeTargetChat,
          messageThreadId: financeThreadId,
          text,
          replyMarkup,
          parseMode: "Markdown",
        });
        if (sent.ok) {
          await patchFinanceBotMeta(ownerId, { lastCycleReportPeriod: prevPeriodKey });
          dispatched.push(`finance_cycle_report:${prevPeriodKey}`);
        }
      }
    }

    // 7c. Daily Urgent Finance Reminders (bills, SPayLater, overdue debts, installments) + Payday Checklist
    const skipDailyFinance = typeParam === "midaudit" || typeParam === "midaudit-report" || typeParam === "report";
    const shouldRunDailyFinance =
      !skipDailyFinance &&
      (force || (fMeta.lastReminderDate !== rem.todayKey && rem.hasUrgentCronAction));

    if (shouldRunDailyFinance) {
      const { text, replyMarkup, hasContent } = buildReminderTelegramMessage(ov, { onlyUrgent: !force });
      let sentAny = false;
      if (hasContent) {
        const sent = await sendTelegramMessage({
          chatId: financeTargetChat,
          messageThreadId: financeThreadId,
          text,
          replyMarkup,
          parseMode: "Markdown",
        });
        if (sent.ok) {
          sentAny = true;
          dispatched.push(`finance_reminder:${rem.todayKey}`);
          await sendWebPushToUser(ownerId, {
            title: "Ciel Finance · Pengingat Tagihan & Utang",
            body: text.replace(/[*_`]/g, "").slice(0, 140),
            url: "/finance",
            tag: `finance_rem_${rem.todayKey}`,
          }).catch(() => {});
        }
      }

      if (rem.isPayday && ov.paydayChecklistComputed.items.length > 0) {
        const gajianUrl = await buildLink("/finance?tab=tabungan&subTab=gajian");
        const pcMsg = buildPaydayChecklistTelegramMessage(ov, gajianUrl);
        if (pcMsg.hasContent) {
          const sentPc = await sendTelegramMessage({
            chatId: financeTargetChat,
            messageThreadId: financeThreadId,
            text: pcMsg.text,
            replyMarkup: pcMsg.replyMarkup,
            parseMode: "Markdown",
          });
          if (sentPc.ok) {
            sentAny = true;
            dispatched.push(`finance_payday:${rem.todayKey}`);
          }
        }
      }

      if (sentAny) {
        await patchFinanceBotMeta(ownerId, { lastReminderDate: rem.todayKey });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    dispatched,
    quietHours,
    wibTime: hhmm,
  });
}
