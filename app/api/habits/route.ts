import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { recordHabitCheckin, togglePrayerCheckin } from "@/lib/store";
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
      | "prayer";
    prayerName?: PrayerStatusItem["name"];
    checkedIn?: boolean;
    triggerTag?: string;
  };

  if (!body.kind) {
    return NextResponse.json({ error: "kind is required" }, { status: 400 });
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true, kind: body.kind });
  }

  if (body.kind === "prayer" && body.prayerName) {
    await togglePrayerCheckin({
      userId: session.userId,
      prayerName: body.prayerName,
      checkedIn: Boolean(body.checkedIn),
    });
    return NextResponse.json({ ok: true, isDemo: false });
  }

  if (body.kind !== "prayer") {
    await recordHabitCheckin({
      userId: session.userId,
      action: body.kind,
      triggerTag: body.triggerTag,
      source: "web",
    });
    return NextResponse.json({ ok: true, isDemo: false });
  }

  return NextResponse.json({ error: "Invalid habit action" }, { status: 400 });
}
