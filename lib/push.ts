import crypto from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { isNeonConfigured, queryRows } from "./db.ts";
import { getWibParts } from "./time-theme.ts";

let vapidConfiguredForKey = "";

export function getVapidPublicKey(): string {
  return (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
}

export function isVapidConfigured(): boolean {
  return Boolean(
    getVapidPublicKey() && (process.env.VAPID_PRIVATE_KEY || "").trim()
  );
}

function ensureVapidDetails(): boolean {
  const pub = getVapidPublicKey();
  const priv = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (
    process.env.VAPID_SUBJECT || "mailto:alfin@example.com"
  ).trim();
  if (!pub || !priv) return false;
  if (vapidConfiguredForKey !== pub) {
    setVapidDetails(subject, pub, priv);
    vapidConfiguredForKey = pub;
  }
  return true;
}

/** Quiet hours between 23:00 and 04:30 WIB to suppress non-urgent notifications. */
export function isQuietHoursWib(date: Date = new Date()): boolean {
  const { hour, minute } = getWibParts(date);
  const mins = hour * 60 + minute;
  return mins >= 23 * 60 || mins < 4 * 60 + 30;
}

function subscriptionIdForEndpoint(endpoint: string): string {
  return `ps_${crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 16)}`;
}

export async function savePushSubscription(params: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<string> {
  const id = subscriptionIdForEndpoint(params.endpoint);
  await queryRows(
    `INSERT INTO life.push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, id) DO UPDATE
     SET endpoint = EXCLUDED.endpoint,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth,
         user_agent = EXCLUDED.user_agent`,
    [
      id,
      params.userId,
      params.endpoint,
      params.p256dh,
      params.auth,
      (params.userAgent || "").slice(0, 200),
    ]
  );
  return id;
}

export async function deletePushSubscription(
  userId: string,
  endpoint: string
): Promise<void> {
  await queryRows(
    `DELETE FROM life.push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
    [userId, endpoint]
  );
}

export async function countPushSubscriptions(userId: string): Promise<number> {
  if (!isNeonConfigured()) return 0;
  const rows = await queryRows<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM life.push_subscriptions WHERE user_id = $1`,
    [userId]
  );
  return Number(rows?.[0]?.cnt || 0);
}

export async function sendWebPushToUser(
  userId: string,
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<{ sent: number; failed: number; pruned: number }> {
  if (!ensureVapidDetails() || !isNeonConfigured()) {
    return { sent: 0, failed: 0, pruned: 0 };
  }

  const rows = await queryRows<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }>(
    `SELECT id, endpoint, p256dh, auth
     FROM life.push_subscriptions
     WHERE user_id = $1`,
    [userId]
  );

  if (!rows || rows.length === 0) {
    return { sent: 0, failed: 0, pruned: 0 };
  }

  let sent = 0;
  let failed = 0;
  let pruned = 0;
  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "ciel-push",
    icon: "/assets/ciel-avatar.png",
  });

  for (const sub of rows) {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        serialized,
        { TTL: 3600 }
      );
      sent += 1;
    } catch (err) {
      const statusCode =
        typeof err === "object" && err && "statusCode" in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        await queryRows(
          `DELETE FROM life.push_subscriptions WHERE user_id = $1 AND id = $2`,
          [userId, sub.id]
        ).catch(() => {});
        pruned += 1;
      } else {
        failed += 1;
      }
    }
  }

  return { sent, failed, pruned };
}
