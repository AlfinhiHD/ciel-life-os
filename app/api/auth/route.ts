import { NextRequest, NextResponse } from "next/server";
import {
  consumeMagicLoginToken,
  DEMO_COOKIE,
  DEMO_USER_ID,
  isAllowedTelegramUser,
  readSessionFromRequest,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
} from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { ensureUserExists } from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, isDemo: false });
  }
  return NextResponse.json({
    authenticated: true,
    userId: session.userId,
    isDemo: session.isDemo,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: "demo" | "verify_token" | "logout";
    token?: string;
  };

  if (body.action === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE);
    res.cookies.delete(DEMO_COOKIE);
    return res;
  }

  if (body.action === "demo") {
    const res = NextResponse.json({
      ok: true,
      userId: DEMO_USER_ID,
      isDemo: true,
    });
    res.cookies.set(DEMO_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    res.cookies.set(SESSION_COOKIE, signSession(DEMO_USER_ID), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  }

  if (body.action === "verify_token") {
    const rawToken = String(body.token || "").trim();
    if (!rawToken) {
      return NextResponse.json(
        { error: "Token login diperlukan." },
        { status: 400 }
      );
    }

    if (!isNeonConfigured()) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL belum disetel di environment. Gunakan Try Live Demo untuk mode lokal.",
        },
        { status: 503 }
      );
    }

    const userId = await consumeMagicLoginToken(rawToken);
    if (!userId || !isAllowedTelegramUser(userId)) {
      return NextResponse.json(
        { error: "Token tidak valid atau sudah kedaluwarsa." },
        { status: 401 }
      );
    }

    await ensureUserExists({ userId });
    const res = NextResponse.json({ ok: true, userId, isDemo: false });
    res.cookies.delete(DEMO_COOKIE);
    res.cookies.set(SESSION_COOKIE, signSession(userId), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  }

  return NextResponse.json({ error: "Aksi auth tidak dikenal." }, { status: 400 });
}
