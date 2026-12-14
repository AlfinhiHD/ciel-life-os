import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { insertWorkoutLog, listWorkouts } from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();
  const workouts = await listWorkouts(userId, isDemo);
  return NextResponse.json({ workouts, isDemo });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    sportType?: string;
    title?: string;
    durationMin?: number;
    distanceKm?: number;
    avgHr?: number | null;
    caloriesBurned?: number;
  };

  const sportType = String(body.sportType || "Run").trim();
  const title = String(body.title || `${sportType} · Watch Fit 5`).trim();
  const durationSec = Math.max(60, Math.round((Number(body.durationMin) || 30) * 60));
  const distanceKm = Math.max(0, Number(body.distanceKm) || 0);
  const caloriesBurned = Math.max(0, Math.round(Number(body.caloriesBurned) || 250));
  const avgHr = body.avgHr ? Math.round(Number(body.avgHr)) : null;

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      workout: {
        id: `demo_wo_${Date.now()}`,
        sportType,
        title,
        durationSec,
        distanceKm,
        avgHr,
        caloriesBurned,
        startedAt: new Date().toISOString(),
        source: "manual",
      },
    });
  }

  const saved = await insertWorkoutLog({
    userId: session.userId,
    source: "manual",
    sportType,
    title,
    durationSec,
    distanceM: Math.round(distanceKm * 1000),
    avgHr,
    caloriesBurned,
  });

  return NextResponse.json({
    ok: true,
    isDemo: false,
    workout: {
      id: saved.id,
      sportType,
      title,
      durationSec,
      distanceKm,
      avgHr,
      caloriesBurned,
      startedAt: new Date().toISOString(),
      source: "manual",
    },
  });
}
