import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import type {
  FocusSessionRecord,
  PomodoroLinkType,
  PomodoroMode,
} from "@/lib/pomodoro";
import { getFocusSummaryAndRecent, insertFocusSession } from "@/lib/store";

function parseMode(raw: unknown): PomodoroMode {
  return raw === "short_break" || raw === "long_break" ? raw : "focus";
}

function parseLinkType(raw: unknown): PomodoroLinkType {
  return raw === "task" || raw === "course" ? raw : "free";
}

function parseStatus(raw: unknown): "completed" | "cancelled" {
  return raw === "cancelled" ? "cancelled" : "completed";
}

function clampMinutes(raw: unknown, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(240, Math.max(0, Math.round(num)));
}

function parseIsoOrNow(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) {
    const ms = Date.parse(raw);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const isDemo = !session || session.isDemo || !isNeonConfigured();
  const userId = session?.userId || DEMO_USER_ID;

  try {
    const data = await getFocusSummaryAndRecent(userId, isDemo, 10);
    return NextResponse.json({
      isDemo,
      summary: data.summary,
      recent: data.recent,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Gagal memuat riwayat fokus.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const mode = parseMode(body.mode);
  const status = parseStatus(body.status);
  const plannedMin = Math.max(1, clampMinutes(body.plannedMin, 25));
  const actualMin = clampMinutes(body.actualMin, status === "completed" ? plannedMin : 0);
  const linkedType = parseLinkType(body.linkedType);
  const linkedId = typeof body.linkedId === "string" ? body.linkedId.trim().slice(0, 120) : "";
  const label = typeof body.label === "string" ? body.label.trim().slice(0, 140) : "";
  const endedAt = parseIsoOrNow(body.endedAt);
  const startedAt = parseIsoOrNow(
    body.startedAt || new Date(Date.parse(endedAt) - Math.max(1, actualMin) * 60_000).toISOString()
  );

  const isDemo = !session || session.isDemo || !isNeonConfigured();
  if (isDemo) {
    const synthetic: FocusSessionRecord = {
      id: `demo_pomo_${Date.now()}`,
      mode,
      plannedMin,
      actualMin,
      status,
      linkedType,
      linkedId,
      label,
      startedAt,
      endedAt,
    };
    return NextResponse.json({
      ok: true,
      isDemo: true,
      session: synthetic,
      summary: null,
    });
  }

  try {
    const saved = await insertFocusSession({
      userId: session.userId,
      mode,
      plannedMin,
      actualMin,
      status,
      linkedType,
      linkedId,
      label,
      startedAt,
      endedAt,
    });
    const data = await getFocusSummaryAndRecent(session.userId, false, 10);
    return NextResponse.json({
      ok: true,
      isDemo: false,
      session: saved,
      summary: data.summary,
      recent: data.recent,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Gagal menyimpan sesi fokus.",
      },
      { status: 500 }
    );
  }
}
