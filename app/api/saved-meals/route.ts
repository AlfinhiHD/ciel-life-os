import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import {
  createSavedMeal,
  deleteSavedMeal,
  listSavedMeals,
  logSavedMeal,
} from "@/lib/store";
import type { FoodLogRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();
  const savedMeals = await listSavedMeals(userId, isDemo);
  return NextResponse.json({ savedMeals, isDemo });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    action?: "create" | "log_saved_meal";
    savedMealId?: string;
    mealSlot?: FoodLogRecord["mealSlot"];
    title?: string;
    calories?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    fiberG?: number;
  };

  const isDemo = !session || session.isDemo || !isNeonConfigured();

  if (body.action === "log_saved_meal") {
    if (!body.savedMealId) {
      return NextResponse.json({ error: "savedMealId required" }, { status: 400 });
    }
    if (isDemo) {
      return NextResponse.json({ ok: true, isDemo: true });
    }
    const foodLog = await logSavedMeal({
      userId: session.userId,
      savedMealId: body.savedMealId,
      mealSlot: body.mealSlot,
    });
    if (!foodLog) {
      return NextResponse.json({ error: "Menu favorit tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, isDemo: false, foodLog });
  }

  const title = String(body.title || "").trim();
  const calories = Number(body.calories) || 0;
  if (!title || calories <= 0) {
    return NextResponse.json({ error: "Judul dan kalori menu wajib diisi." }, { status: 400 });
  }

  if (isDemo) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      savedMeal: {
        id: `sm_demo_${Date.now()}`,
        title,
        calories: Math.round(calories),
        proteinG: Number(body.proteinG) || 0,
        carbsG: Number(body.carbsG) || 0,
        fatG: Number(body.fatG) || 0,
        fiberG: Number(body.fiberG) || 0,
        useCount: 1,
      },
    });
  }

  const savedMeal = await createSavedMeal({
    userId: session.userId,
    title,
    calories,
    proteinG: Number(body.proteinG) || 0,
    carbsG: Number(body.carbsG) || 0,
    fatG: Number(body.fatG) || 0,
    fiberG: Number(body.fiberG) || 0,
  });
  return NextResponse.json({ ok: true, isDemo: false, savedMeal });
}

export async function DELETE(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true });
  }
  await deleteSavedMeal(session.userId, id);
  return NextResponse.json({ ok: true, isDemo: false });
}
