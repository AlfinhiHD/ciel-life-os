import { NextRequest, NextResponse } from "next/server";
import { isNeonConfigured } from "@/lib/db";
import { sendWebPushToUser } from "@/lib/push";
import { insertWorkoutLog } from "@/lib/store";
import { getTopicThreadMap, sendTelegramMessage } from "@/lib/telegram";

function getVerifyToken(): string {
  return (process.env.STRAVA_VERIFY_TOKEN || "ciel_strava_verify").trim();
}

async function resolveStravaAccessToken(): Promise<string> {
  const direct = (process.env.STRAVA_ACCESS_TOKEN || "").trim();
  if (direct) return direct;

  const clientId = (process.env.STRAVA_CLIENT_ID || "").trim();
  const clientSecret = (process.env.STRAVA_CLIENT_SECRET || "").trim();
  const refreshToken = (process.env.STRAVA_REFRESH_TOKEN || "").trim();
  if (!clientId || !clientSecret || !refreshToken) return "";

  try {
    const res = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return "";
    const json = (await res.json()) as { access_token?: string };
    return (json.access_token || "").trim();
  } catch {
    return "";
  }
}

/** Official Strava Webhook Subscription Validation Endpoint */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge") || "";

  if (mode === "subscribe" && token === getVerifyToken()) {
    return NextResponse.json({ "hub.challenge": challenge });
  }
  return NextResponse.json({ error: "Invalid Strava verify_token" }, { status: 403 });
}

/** Receives Huawei Watch Fit 5 -> Strava Activity Webhook events */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    object_type?: string;
    aspect_type?: string;
    object_id?: number | string;
    activity?: {
      name?: string;
      type?: string;
      elapsed_time?: number;
      distance?: number;
      average_heartrate?: number;
      calories?: number;
      start_date?: string;
    };
  };

  const ownerId = (process.env.OWNER_USER_ID || "").trim();
  if (!ownerId) {
    return NextResponse.json({ ok: true, skipped: "OWNER_USER_ID unset" });
  }

  let act = body.activity;

  if (!act && body.object_type === "activity" && body.aspect_type === "create" && body.object_id) {
    const accessToken = await resolveStravaAccessToken();
    if (accessToken) {
      const res = await fetch(
        `https://www.strava.com/api/v3/activities/${encodeURIComponent(String(body.object_id))}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(7000),
        }
      ).catch(() => null);
      if (res?.ok) {
        act = (await res.json()) as typeof act;
      }
    }
  } else if (act) {
    const auth = req.headers.get("authorization") || "";
    const verifyHdr = req.headers.get("x-strava-verify-token") || "";
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const authorized =
      (cronSecret && auth === `Bearer ${cronSecret}`) ||
      verifyHdr === getVerifyToken();
    if (!authorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (!act) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const title = String(act.name || act.type || "Watch Fit 5 Workout");
  const sportType = String(act.type || "Run");
  const durationSec = Math.max(0, Math.round(Number(act.elapsed_time) || 0));
  const distanceM = Math.max(0, Number(act.distance) || 0);
  const avgHr = act.average_heartrate ? Math.round(Number(act.average_heartrate)) : null;
  const caloriesBurned = Math.max(0, Math.round(Number(act.calories) || 0));

  if (isNeonConfigured()) {
    await insertWorkoutLog({
      userId: ownerId,
      source: "strava",
      externalId: body.object_id ? `strava_${body.object_id}` : "",
      sportType,
      title,
      durationSec,
      distanceM,
      avgHr,
      caloriesBurned,
      startedAt: act.start_date ? new Date(act.start_date) : new Date(),
    });
  }

  const distKm = (distanceM / 1000).toFixed(2);
  const mins = Math.round(durationSec / 60);
  const msgText = `Strava Sync (Watch Fit 5): ${title}\n• ${distKm} km · ${mins} mnt${avgHr ? ` · HR ${avgHr} bpm` : ""} · ~${caloriesBurned} kcal burn.\n(Dicatat terpisah; jatah makan harian tidak dinaikkan otomatis.)`;

  const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
  const threads = getTopicThreadMap();
  if (hqGroupId) {
    await sendTelegramMessage({
      chatId: hqGroupId,
      messageThreadId: threads.health,
      text: msgText,
    });
  }

  await sendWebPushToUser(ownerId, {
    title: "Strava · Watch Fit 5 Sync",
    body: `${title}: ${distKm} km (${mins}m)${caloriesBurned ? ` · ${caloriesBurned} kcal` : ""}`,
    url: "/health#craving",
    tag: "strava-sync",
  }).catch(() => {});

  return NextResponse.json({ ok: true, saved: true, title });
}
