import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import {
  countPushSubscriptions,
  deletePushSubscription,
  getVapidPublicKey,
  isVapidConfigured,
  savePushSubscription,
} from "@/lib/push";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();
  const subscriptionCount = isDemo ? 0 : await countPushSubscriptions(userId);

  return NextResponse.json({
    configured: isVapidConfigured(),
    publicKey: getVapidPublicKey(),
    subscriptionCount,
  });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
    userAgent?: string;
  };

  const endpoint = String(body.endpoint || "").trim();
  const p256dh = String(body.keys?.p256dh || "").trim();
  const auth = String(body.keys?.auth || "").trim();

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json(
      { error: "Subscription Web Push tidak lengkap (endpoint & keys wajib)." },
      { status: 400 }
    );
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      note: "Browser terpasang (Demo mode — login Telegram untuk simpan ke Neon).",
    });
  }

  const id = await savePushSubscription({
    userId: session.userId,
    endpoint,
    p256dh,
    auth,
    userAgent: body.userAgent || req.headers.get("user-agent") || "",
  });

  const subscriptionCount = await countPushSubscriptions(session.userId);
  return NextResponse.json({
    ok: true,
    isDemo: false,
    id,
    subscriptionCount,
  });
}

export async function DELETE(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  const endpoint = (
    req.nextUrl.searchParams.get("endpoint") ||
    body.endpoint ||
    ""
  ).trim();

  if (!endpoint) {
    return NextResponse.json({ error: "endpoint required" }, { status: 400 });
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true });
  }

  await deletePushSubscription(session.userId, endpoint);
  return NextResponse.json({ ok: true, isDemo: false });
}
