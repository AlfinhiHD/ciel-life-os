import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import {
  recordBodyMetric,
  recordHabitCheckin,
  togglePrayerCheckin,
} from "@/lib/store";
import type { PrayerStatusItem } from "@/lib/types";

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    kind?:
      | "smoking_plus"
      | "bab_clean"
      | "scroll_clean"
      | "sleep_clean"
      | "craving"
      | "prayer"
      | "water_plus"
      | "body_metric"
      | "face_wash_night"
      | "brush_teeth_night"
      | "sleep_no_hp"
      | "morning_workout";
    prayerName?: PrayerStatusItem["name"];
    checkedIn?: boolean;
    completed?: boolean;
    bedtimeHhmm?: string;
    triggerTag?: string;
    waterMl?: number;
    weightKg?: number;
    waistCm?: number;
    date?: string;
    countDelta?: number;
  };

  if (!body.kind) {
    return NextResponse.json({ error: "kind is required" }, { status: 400 });
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true, kind: body.kind });
  }

  if (body.kind === "prayer") {
    if (!body.prayerName) {
      return NextResponse.json({ error: "prayerName is required" }, { status: 400 });
    }
    await togglePrayerCheckin({
      userId: session.userId,
      prayerName: body.prayerName,
      checkedIn: Boolean(body.checkedIn),
      targetDate: body.date,
    });
    return NextResponse.json({ ok: true, isDemo: false });
  }

  if (body.kind === "water_plus" || body.kind === "body_metric") {
    await recordBodyMetric({
      userId: session.userId,
      waterMl: body.kind === "water_plus" ? body.waterMl || 250 : body.waterMl,
      weightKg: body.weightKg,
      waistCm: body.waistCm,
      targetDate: body.date,
    });
    return NextResponse.json({ ok: true, isDemo: false });
  }

  await recordHabitCheckin({
    userId: session.userId,
    action: body.kind,
    completed: body.completed,
    bedtimeHhmm: body.bedtimeHhmm,
    triggerTag: body.triggerTag,
    source: "web",
    targetDate: body.date,
    countDelta: body.countDelta,
  });
  return NextResponse.json({ ok: true, isDemo: false });
}
