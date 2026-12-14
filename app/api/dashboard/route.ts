import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { calculateHealthTargets } from "@/lib/nutrition";
import { getDashboardSnapshot, saveOnboardingHabits } from "@/lib/store";
import type { HealthProfileInput } from "@/lib/types";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo;
  const snapshot = await getDashboardSnapshot(userId, isDemo);
  return NextResponse.json(snapshot);
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    action?: "update_theme" | "save_onboarding" | "log_food";
    timeTheme?: string;
    stageMood?: "caring" | "tsundere";
    displayName?: string;
    profile?: Partial<HealthProfileInput>;
    habits?: {
      smokingQuota?: number;
      babTargetDays?: number;
      scrollLimitMin?: number;
      sleepTargetTime?: string;
    };
    byokGeminiKey?: string;
  };

  if (!session || session.isDemo || !isNeonConfigured()) {
    const res = NextResponse.json({
      ok: true,
      isDemo: true,
      note: "Mode simulasi: tema & pengaturan tersimpan di browser.",
    });
    if (body.action === "update_theme" && body.timeTheme) {
      res.cookies.set("ciel_time_theme", body.timeTheme, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }
    return res;
  }

  if (body.action === "update_theme") {
    await queryRows(
      `UPDATE life.users
       SET time_theme = COALESCE($2, time_theme),
           stage_mood = COALESCE($3, stage_mood),
           updated_at = NOW()
       WHERE user_id = $1`,
      [session.userId, body.timeTheme || null, body.stageMood || null]
    );
    const res = NextResponse.json({ ok: true });
    if (body.timeTheme) {
      res.cookies.set("ciel_time_theme", body.timeTheme, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }
    return res;
  }

  if (body.action === "save_onboarding" && body.profile) {
    const input: HealthProfileInput = {
      age: Number(body.profile.age || 25),
      sex: body.profile.sex === "female" ? "female" : "male",
      heightCm: Number(body.profile.heightCm || 172),
      weightKg: Number(body.profile.weightKg || 71.4),
      waistCm: Number(body.profile.waistCm || 86),
      neckCm: body.profile.neckCm ? Number(body.profile.neckCm) : null,
      activityLevel: body.profile.activityLevel || "light",
      goalMode: body.profile.goalMode || "cut",
      sholatCity: body.profile.sholatCity || "Jakarta Pusat",
    };
    const t = calculateHealthTargets(input);
    await queryRows(
      `INSERT INTO health.profiles
         (user_id, age, sex, height_cm, weight_kg, waist_cm, neck_cm, activity_level,
          goal_mode, goal_delta_kcal, bmr_kcal, tdee_base_kcal, target_kcal,
          protein_target_g, fat_target_g, carbs_target_g, fiber_target_g, water_target_ml, sholat_city, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET age = EXCLUDED.age, sex = EXCLUDED.sex, height_cm = EXCLUDED.height_cm,
           weight_kg = EXCLUDED.weight_kg, waist_cm = EXCLUDED.waist_cm, neck_cm = EXCLUDED.neck_cm,
           activity_level = EXCLUDED.activity_level, goal_mode = EXCLUDED.goal_mode,
           goal_delta_kcal = EXCLUDED.goal_delta_kcal, bmr_kcal = EXCLUDED.bmr_kcal,
           tdee_base_kcal = EXCLUDED.tdee_base_kcal, target_kcal = EXCLUDED.target_kcal,
           protein_target_g = EXCLUDED.protein_target_g, fat_target_g = EXCLUDED.fat_target_g,
           carbs_target_g = EXCLUDED.carbs_target_g, fiber_target_g = EXCLUDED.fiber_target_g,
           water_target_ml = EXCLUDED.water_target_ml, sholat_city = EXCLUDED.sholat_city, updated_at = NOW()`,
      [
        session.userId,
        input.age,
        input.sex,
        input.heightCm,
        input.weightKg,
        input.waistCm,
        input.neckCm ?? null,
        input.activityLevel,
        input.goalMode,
        t.goalDeltaKcal,
        t.bmrKcal,
        t.tdeeBaseKcal,
        t.targetKcal,
        t.proteinTargetG,
        t.fatTargetG,
        t.carbsTargetG,
        t.fiberTargetG,
        t.waterTargetMl,
        input.sholatCity,
      ]
    );
    await queryRows(
      `UPDATE life.users SET onboarding_done = TRUE, updated_at = NOW() WHERE user_id = $1`,
      [session.userId]
    );
    await saveOnboardingHabits({
      userId: session.userId,
      displayName: body.displayName,
      smokingQuota: body.habits?.smokingQuota,
      babTargetDays: body.habits?.babTargetDays,
      scrollLimitMin: body.habits?.scrollLimitMin,
      sleepTargetTime: body.habits?.sleepTargetTime,
    });
    return NextResponse.json({ ok: true, targets: t });
  }

  return NextResponse.json({ error: "Invalid dashboard action" }, { status: 400 });
}
