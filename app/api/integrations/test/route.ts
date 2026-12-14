import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { sendWebPushToUser } from "@/lib/push";
import { getTopicThreadMap, sendTelegramMessage } from "@/lib/telegram";
import { getWibParts } from "@/lib/time-theme";

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    target?: "telegram" | "push" | "cron";
  };
  const target = body.target || "telegram";

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      message: `Simulasi test ${target} (Demo Mode — login Telegram untuk kirim test live).`,
    });
  }

  if (target === "telegram") {
    const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
    const threads = getTopicThreadMap();
    if (!hqGroupId) {
      return NextResponse.json({
        ok: false,
        message: "TELEGRAM_HQ_GROUP_ID belum diset di environment.",
      });
    }
    const { hhmm } = getWibParts();
    const sent = await sendTelegramMessage({
      chatId: hqGroupId,
      messageThreadId: threads.briefing,
      text: `[Ciel Test · ${hhmm} WIB] Ping dari Web Ciel -> Ciel HQ & Huawei Watch Fit 5 berhasil terkirim!`,
    });
    return NextResponse.json({
      ok: sent.ok,
      message: sent.ok
        ? "Notif test terkirim ke Telegram Ciel HQ (#briefing) & Watch!"
        : "Gagal mengirim ke Telegram API (cek token/group ID).",
    });
  }

  if (target === "push") {
    const res = await sendWebPushToUser(session.userId, {
      title: "Ciel Life OS · Test Push",
      body: "Web Push VAPID aktif! Notif sholat, habit, & deadline siap masuk.",
      url: "/settings",
      tag: "ciel-test-push",
    });
    return NextResponse.json({
      ok: res.sent > 0,
      sent: res.sent,
      failed: res.failed,
      pruned: res.pruned,
      message:
        res.sent > 0
          ? `Web Push terkirim ke ${res.sent} browser/perangkat.`
          : "Belum ada perangkat tersubscribe Web Push. Klik Aktifkan Push lebih dulu.",
    });
  }

  const { hhmm } = getWibParts();
  return NextResponse.json({
    ok: true,
    wibTime: hhmm,
    message: `Cron endpoint siap di /api/cron/tick (waktu server ${hhmm} WIB).`,
  });
}
