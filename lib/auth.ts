import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { queryRows } from "./db.ts";

export const SESSION_COOKIE = "ciel_session";
export const DEMO_COOKIE = "ciel_demo";
export const DEMO_USER_ID = "demo";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "ciel-dev-only-secret-override-in-production-env"
  );
}

function hmacSign(value: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function isAllowedTelegramUser(uid: string): boolean {
  const raw = (process.env.TELEGRAM_ALLOWED_USER_IDS || "").trim();
  if (!raw) return true;
  const allowed = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(String(uid));
}

export function isOwnerUser(uid: string): boolean {
  const owner = (process.env.OWNER_USER_ID || "").trim();
  return Boolean(owner && String(uid) === owner);
}

export function signSession(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: String(userId),
      exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    })
  ).toString("base64url");
  return `${payload}.${hmacSign(payload)}`;
}

export function verifySessionCookieValue(cookieVal?: string | null): string | null {
  if (!cookieVal) return null;
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = hmacSign(payload);
  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string; exp?: number };
    if (!parsed.uid || !parsed.exp || parsed.exp <= Date.now()) {
      return null;
    }
    if (parsed.uid !== DEMO_USER_ID && !isAllowedTelegramUser(parsed.uid)) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

export function readSessionFromRequest(req: NextRequest): {
  userId: string;
  isDemo: boolean;
} | null {
  const raw = req.cookies.get(SESSION_COOKIE)?.value;
  const uid = verifySessionCookieValue(raw);
  if (uid) {
    return { userId: uid, isDemo: uid === DEMO_USER_ID };
  }
  if (req.cookies.get(DEMO_COOKIE)?.value === "1") {
    return { userId: DEMO_USER_ID, isDemo: true };
  }
  return null;
}

export async function createMagicLoginToken(
  userId: string,
  ttlMinutes = 10
): Promise<{ token: string; code6: string }> {
  const token = `ciel_${crypto.randomBytes(20).toString("hex")}`;
  const code6 = String(crypto.randomInt(100000, 999999));
  const tokenHash = hashToken(token);

  await queryRows(
    `INSERT INTO life.auth_tokens (token_hash, user_id, code_6, purpose, expires_at)
     VALUES ($1, $2, $3, 'magic_link', NOW() + ($4 || ' minutes')::interval)`,
    [tokenHash, userId, code6, String(ttlMinutes)]
  );

  return { token, code6 };
}

export async function consumeMagicLoginToken(
  rawTokenOrCode: string
): Promise<string | null> {
  const clean = rawTokenOrCode.trim();
  if (!clean) return null;
  const tokenHash = hashToken(clean);

  const rows = await queryRows<{ user_id: string }>(
    `UPDATE life.auth_tokens
     SET consumed_at = NOW()
     WHERE consumed_at IS NULL
       AND expires_at > NOW()
       AND (token_hash = $1 OR code_6 = $2)
     RETURNING user_id`,
    [tokenHash, clean]
  );

  return rows?.[0]?.user_id ?? null;
}

export function resolveAppUrl(): string {
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
}
