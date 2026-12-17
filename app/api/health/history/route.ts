import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { getWibParts } from "@/lib/time-theme";
import {
  addSavedMealFromFood,
  deleteFoodLog,
  getHealthRangeSummary,
  halveFoodLog,
  insertFoodLog,
  saveHealthDayEdit,
} from "@/lib/store";
import type { FoodLogRecord, HealthHistoryDay, PrayerStatusItem } from "@/lib/types";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const endParam = req.nextUrl.searchParams.get("end")?.trim() || "";
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(endParam)
    ? endParam
    : getWibParts().isoDate;
  const daysRaw = Number(req.nextUrl.searchParams.get("days") || "7");
  const daysCount = Number.isFinite(daysRaw)
    ? Math.max(1, Math.min(31, Math.round(daysRaw)))
    : 7;

  const data = await getHealthRangeSummary({
    userId,
    endDate,
    daysCount,
    isDemo,
  });

  return NextResponse.json({
    ok: true,
    isDemo,
    ...data,
  });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    action?: "save_day" | "halve_food" | "delete_food" | "add_meal" | "save_favorite_from_food";
    date?: string;
    foodId?: string;
    smokingCount?: number;
    smokeNote?: string;
    waterMl?: number | null;
    weightKg?: number | null;
    waistCm?: number | null;
    bedtimeHhmm?: string;
    habits?: HealthHistoryDay["habits"];
    prayers?: Array<{ name: PrayerStatusItem["name"]; checkedIn: boolean }>;
    mealSlot?: FoodLogRecord["mealSlot"];
    title?: string;
    calories?: number;
    grams?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    fiberG?: number;
  };

  if (!body.action) {
    return NextResponse.json({ error: "action is required" }, { status: 400 });
  }

  if (body.action === "halve_food" || body.action === "delete_food" || body.action === "save_favorite_from_food") {
    if (!body.foodId) {
      return NextResponse.json({ error: "foodId is required" }, { status: 400 });
    }
    if (isDemo) {
      return NextResponse.json({ ok: true, isDemo: true });
    }
    if (body.action === "halve_food") {
      await halveFoodLog(session.userId, body.foodId);
    } else if (body.action === "delete_food") {
      await deleteFoodLog(session.userId, body.foodId);
    } else {
      await addSavedMealFromFood(session.userId, body.foodId);
    }
    return NextResponse.json({ ok: true, isDemo: false });
  }

  if (body.action === "add_meal") {
    const title = String(body.title || "").trim();
    const calories = Math.round(Number(body.calories) || 0);
    if (!title || calories <= 0) {
      return NextResponse.json(
        { error: "Nama makanan dan kalori wajib diisi." },
        { status: 400 }
      );
    }
    const isoDate =
      body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getWibParts().isoDate;
    const mealSlot = body.mealSlot || "lunch";
    const grams = Math.max(10, Number(body.grams) || 250);
    const proteinG =
      body.proteinG != null && Number.isFinite(Number(body.proteinG))
        ? Number(body.proteinG)
        : Math.round((calories * 0.22) / 4);
    const carbsG =
      body.carbsG != null && Number.isFinite(Number(body.carbsG))
        ? Number(body.carbsG)
        : Math.round((calories * 0.48) / 4);
    const fatG =
      body.fatG != null && Number.isFinite(Number(body.fatG))
        ? Number(body.fatG)
        : Math.round((calories * 0.3) / 9);
    const fiberG =
      body.fiberG != null && Number.isFinite(Number(body.fiberG))
        ? Number(body.fiberG)
        : 4;
    const loggedAt = new Date(`${isoDate}T12:30:00+07:00`);

    if (isDemo) {
      const mockMeal: FoodLogRecord = {
        id: `demo_food_${Date.now()}`,
        mealSlot,
        title,
        grams,
        calories,
        proteinG,
        carbsG,
        fatG,
        fiberG,
        tkpiVerified: false,
        source: "history_edit",
        loggedAt: loggedAt.toISOString(),
      };
      return NextResponse.json({ ok: true, isDemo: true, foodLog: mockMeal });
    }

    const foodLog = await insertFoodLog({
      userId: session.userId,
      mealSlot,
      title,
      grams,
      calories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      tkpiVerified: false,
      source: "history_edit",
      loggedAt,
    });
    return NextResponse.json({ ok: true, isDemo: false, foodLog });
  }

  if (body.action === "save_day") {
    const isoDate =
      body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getWibParts().isoDate;
    if (!body.habits) {
      return NextResponse.json({ error: "habits object is required" }, { status: 400 });
    }
    if (isDemo) {
      return NextResponse.json({ ok: true, isDemo: true, date: isoDate });
    }
    await saveHealthDayEdit({
      userId: session.userId,
      date: isoDate,
      smokingCount: Number(body.smokingCount ?? 0),
      smokeNote: body.smokeNote,
      waterMl: body.waterMl,
      weightKg: body.weightKg,
      waistCm: body.waistCm,
      bedtimeHhmm: body.bedtimeHhmm,
      habits: body.habits,
      prayers: body.prayers,
    });
    return NextResponse.json({ ok: true, isDemo: false, date: isoDate });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
