import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, isOwnerUser, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { getLearnCatalog } from "@/lib/learn";
import { countPushSubscriptions, getVapidPublicKey, isVapidConfigured } from "@/lib/push";
import { getTelegramBotToken, getTopicThreadMap } from "@/lib/telegram";

let cachedBotMeta: { username: string; fetchedAt: number } | null = null;

async function getTelegramBotUsername(): Promise<string> {
  const token = getTelegramBotToken();
  if (!token) return "CielBot";
  const now = Date.now();
  if (cachedBotMeta && now - cachedBotMeta.fetchedAt < 10 * 60 * 1000) {
    return cachedBotMeta.username;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        result?: { username?: string };
      };
      if (json.ok && json.result?.username) {
        cachedBotMeta = { username: json.result.username, fetchedAt: now };
        return cachedBotMeta.username;
      }
    }
  } catch {
    // Keep fallback
  }
  return cachedBotMeta?.username || "CielBot";
}

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo;
  const neonCfg = isNeonConfigured();

  const [botUsername, catalog, pingRow, diabloCheck, subCount, sholatRows, woRows] =
    await Promise.all([
      getTelegramBotUsername(),
      getLearnCatalog().catch(() => []),
      neonCfg ? queryRows<{ ok: number }>(`SELECT 1 AS ok`).catch(() => null) : Promise.resolve(null),
      neonCfg && !isDemo
        ? queryRows<{ wallets_n: number }>(
            `SELECT jsonb_array_length(COALESCE(profile->'wallets', '[]'::jsonb)) AS wallets_n
             FROM public.user_profiles WHERE user_id = $1`,
            [userId]
          ).catch(() => null)
        : neonCfg
          ? queryRows<{ cnt: string }>(
              `SELECT COUNT(*)::text AS cnt FROM public.user_profiles`
            ).catch(() => null)
          : Promise.resolve(null),
      neonCfg && !isDemo ? countPushSubscriptions(userId) : Promise.resolve(0),
      neonCfg && !isDemo
        ? queryRows<{ sholat_city: string }>(
            `SELECT sholat_city FROM health.profiles WHERE user_id = $1`,
            [userId]
          ).catch(() => null)
        : Promise.resolve(null),
      neonCfg && !isDemo
        ? queryRows<{ title: string; source: string; started_at: Date }>(
            `SELECT title, source, started_at FROM health.workout_logs
             WHERE user_id = $1 ORDER BY started_at DESC LIMIT 1`,
            [userId]
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

  const threads = getTopicThreadMap();
  const topicsConfigured = Object.values(threads).filter(Boolean).length;
  const neonConnected = Boolean(pingRow && pingRow.length > 0);
  const sharedDiabloConnected = Boolean(diabloCheck && diabloCheck.length > 0);
  const walletsCount =
    !isDemo && diabloCheck?.[0] && "wallets_n" in diabloCheck[0]
      ? Number((diabloCheck[0] as { wallets_n: number }).wallets_n || 0)
      : 0;

  return NextResponse.json({
    neon: {
      configured: neonCfg,
      connected: neonConnected,
    },
    telegram: {
      configured: Boolean(getTelegramBotToken()),
      botUsername,
      botUrl: `https://t.me/${botUsername}`,
      hqGroupConfigured: Boolean((process.env.TELEGRAM_HQ_GROUP_ID || "").trim()),
      topicsConfigured,
    },
    ai: {
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || "").trim()),
      geminiModel: (process.env.GEMINI_MODEL || "gemini-3-flash-preview").trim(),
      groqConfigured: Boolean((process.env.GROQ_API_KEY || "").trim()),
      openRouterConfigured: Boolean((process.env.OPENROUTER_API_KEY || "").trim()),
    },
    diablo: {
      sharedDbConnected: sharedDiabloConnected,
      walletsCount,
      bridgeUrlConfigured: false,
    },
    webPush: {
      vapidConfigured: isVapidConfigured(),
      publicKey: getVapidPublicKey(),
      subscriptionCount: subCount,
    },
    strava: {
      configured: Boolean(
        (process.env.STRAVA_ACCESS_TOKEN || "").trim() ||
          ((process.env.STRAVA_CLIENT_ID || "").trim() &&
            (process.env.STRAVA_REFRESH_TOKEN || "").trim())
      ),
      webhookPath: "/api/strava/webhook",
      lastWorkout: woRows?.[0]
        ? {
            title: woRows[0].title,
            source: woRows[0].source,
            startedAt: new Date(woRows[0].started_at).toISOString(),
          }
        : null,
    },
    sholat: {
      city: sholatRows?.[0]?.sholat_city || "Jakarta Pusat",
      apiProvider: "MyQuran / Kemenag",
    },
    learn: {
      coursesCount: catalog.length,
      repoUrl: "https://github.com/AlfinhiHD/ciel-learn",
    },
    cron: {
      secretConfigured: Boolean((process.env.CRON_SECRET || "").trim()),
      endpoint: "/api/cron/tick",
    },
    session: {
      authenticated: Boolean(session && !session.isDemo),
      isDemo,
      userId,
      isOwner: isOwnerUser(userId),
    },
  });
}
