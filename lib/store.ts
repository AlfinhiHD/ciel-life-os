import crypto from "node:crypto";
import { queryRows, isNeonConfigured } from "./db.ts";
import {
  DEMO_CHAT_MESSAGES,
  DEMO_DASHBOARD_SNAPSHOT,
  DEMO_FOCUS_SESSIONS,
} from "./demo-data.ts";
import {
  buildFinanceOverview,
  computeMidMonthAudit,
  findTransactionAnomaly,
  fromWib,
  getEffectiveCycleBounds,
  getDemoFinanceOverview,
  normalizeAgent,
  parseFinanceQuickText,
  resolveWallet as resolveDiabloWallet,
  toHomeFinanceSlice,
  toWibParts,
  type AdvisorHistoryItem,
  type DiabloDebt,
  type DiabloFixedCost,
  type DiabloInstallment,
  type DiabloPaydayPlanItem,
  type DiabloSavingsPot,
  type DiabloTransaction,
  type DiabloWallet,
  type DiabloWishlist,
  type FinanceOverview,
} from "./finance.ts";
import { getLearnCatalog } from "./learn.ts";
import {
  getDefaultLearnFolders,
  sanitizeLearnFolders,
  type LearnFolder,
} from "./learn-progress.ts";
import {
  buildDateRangeDesc,
  buildDefaultPrayers,
  buildDemoHealthHistory,
  computeHealthWeeklySummary,
  hasDayAnyHealthData,
  isBedtimeOnTime,
} from "./health-report.ts";
import {
  computeCalorieBalanceSummary,
  computeDailyScore,
  computeSmokingSavings,
  estimateAdaptiveTdee,
} from "./nutrition.ts";
import { fetchDailyPrayerSchedule } from "./sholat.ts";
import { getWibParts } from "./time-theme.ts";
import {
  summarizeFocusSessions,
  type FocusSessionRecord,
  type FocusSummary,
  type PomodoroLinkType,
  type PomodoroMode,
} from "./pomodoro.ts";
import type {
  AgendaEventRecord,
  ChatMessageRecord,
  ChatTopic,
  DashboardSnapshot,
  FoodLogRecord,
  HealthHistoryDay,
  HealthWeeklySummary,
  PrayerStatusItem,
  SavedMealRecord,
  TaskCategory,
  TaskRecord,
  TaskStatus,
  WidgetLayoutItem,
} from "./types.ts";

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

export async function ensureUserExists(params: {
  userId: string;
  username?: string;
  displayName?: string;
}): Promise<void> {
  await queryRows(
    `INSERT INTO life.users (user_id, telegram_username, display_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE
     SET telegram_username = CASE WHEN EXCLUDED.telegram_username <> '' THEN EXCLUDED.telegram_username ELSE life.users.telegram_username END,
         updated_at = NOW()`,
    [params.userId, params.username || "", params.displayName || "Alfin"]
  );
}

/** Read dashboard snapshot from Neon (or isolated demo data when demo/unconfigured). */
export async function getDashboardSnapshot(
  userId: string,
  isDemo: boolean
): Promise<DashboardSnapshot> {
  if (isDemo || !isNeonConfigured()) {
    return DEMO_DASHBOARD_SNAPSHOT;
  }

  const { isoDate } = getWibParts();

  const [
    userRows,
    profileRows,
    foodRows,
    workoutRows,
    latestWorkoutRows,
    metricRows,
    weightTrendRows,
    intakeTrendRows,
    smokingRows,
    smokingTrendRows,
    smokingHabitRows,
    habitIncidentRows,
    prayerRows,
    sleepRows,
    nightRoutineRows,
    taskRows,
    agendaRows,
    learnLogRows,
    savedMealRows,
    widgetRows,
    financeOv,
    catalog,
    focusSummary,
  ] = await Promise.all([
    queryRows<{
      display_name: string;
      telegram_username: string;
      time_theme: string;
      stage_mood: "caring" | "tsundere";
    }>(
      `SELECT display_name, telegram_username, time_theme, stage_mood
       FROM life.users WHERE user_id = $1`,
      [userId]
    ),
    queryRows<{
      tdee_base_kcal: number;
      target_kcal: number;
      protein_target_g: number;
      water_target_ml: number;
      weight_kg: string;
      waist_cm: string;
      sholat_city: string;
    }>(
      `SELECT tdee_base_kcal, target_kcal, protein_target_g, water_target_ml,
              weight_kg::text, waist_cm::text, sholat_city
       FROM health.profiles WHERE user_id = $1`,
      [userId]
    ),
    queryRows<{
      id: string;
      meal_slot: FoodLogRecord["mealSlot"];
      title: string;
      grams: string;
      calories: number;
      protein_g: string;
      carbs_g: string;
      fat_g: string;
      fiber_g: string;
      tkpi_verified: boolean;
      telegram_file_id: string;
      source: string;
      logged_at: Date;
    }>(
      `SELECT id, meal_slot, title, grams::text, calories, protein_g::text,
              carbs_g::text, fat_g::text, fiber_g::text, tkpi_verified,
              telegram_file_id, source, logged_at
       FROM health.food_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date
       ORDER BY logged_at ASC`,
      [userId, isoDate]
    ),
    queryRows<{ burn: string }>(
      `SELECT COALESCE(SUM(calories_burned), 0)::text AS burn
       FROM health.workout_logs
       WHERE user_id = $1
         AND (started_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{
      id: string;
      sport_type: string;
      title: string;
      duration_sec: number;
      distance_m: string;
      avg_hr: number | null;
      calories_burned: number;
      started_at: Date;
      source: string;
    }>(
      `SELECT id, sport_type, title, duration_sec, distance_m::text, avg_hr, calories_burned, started_at, source
       FROM health.workout_logs
       WHERE user_id = $1
       ORDER BY started_at DESC
       LIMIT 1`,
      [userId]
    ),
    queryRows<{ water: string; weight_kg: string | null; waist_cm: string | null }>(
      `SELECT COALESCE(SUM(water_ml), 0)::text AS water,
              MAX(weight_kg)::text AS weight_kg,
              MAX(waist_cm)::text AS waist_cm
       FROM health.body_metrics
       WHERE user_id = $1 AND recorded_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{ weight_kg: string; recorded_date: Date }>(
      `SELECT weight_kg::text, recorded_date
       FROM health.body_metrics
       WHERE user_id = $1 AND weight_kg IS NOT NULL
         AND recorded_date >= ($2::date - INTERVAL '14 days')
       ORDER BY recorded_date ASC`,
      [userId, isoDate]
    ),
    queryRows<{ day: Date; kcal: string }>(
      `SELECT (logged_at AT TIME ZONE 'Asia/Jakarta')::date AS day, SUM(calories)::text AS kcal
       FROM health.food_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date >= ($2::date - INTERVAL '13 days')
       GROUP BY 1
       ORDER BY 1 ASC`,
      [userId, isoDate]
    ),
    queryRows<{ sticks: string; quota: number }>(
      `SELECT COALESCE(SUM(count_delta), 0)::text AS sticks,
              COALESCE(MAX(daily_quota), 4) AS quota
       FROM health.smoking_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{ day: string; sticks: string }>(
      `SELECT to_char((logged_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS day,
              COALESCE(SUM(count_delta), 0)::text AS sticks
       FROM health.smoking_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date >= ($2::date - INTERVAL '29 days')
       GROUP BY 1
       ORDER BY 1 ASC`,
      [userId, isoDate]
    ),
    queryRows<{ target_value: number }>(
      `SELECT target_value FROM health.bad_habits
       WHERE user_id = $1 AND slug = 'smoking_tapering' LIMIT 1`,
      [userId]
    ),
    queryRows<{ habit_slug: string; status: string; d: string }>(
      `SELECT habit_slug, status, to_char(occurred_date, 'YYYY-MM-DD') AS d
       FROM health.habit_incidents
       WHERE user_id = $1
         AND habit_slug IN ('bab_no_hp', 'scroll_under_30m')
         AND occurred_date >= ($2::date - INTERVAL '13 days')
       ORDER BY occurred_date ASC, created_at ASC`,
      [userId, isoDate]
    ),
    queryRows<{
      prayer_name: PrayerStatusItem["name"];
      checked_in: boolean;
    }>(
      `SELECT prayer_name, checked_in
       FROM life.prayer_checkins
       WHERE user_id = $1 AND prayer_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{ duration_min: number; bedtime_hhmm: string | null }>(
      `SELECT duration_min,
              to_char(bedtime AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS bedtime_hhmm
       FROM health.sleep_logs
       WHERE user_id = $1 AND sleep_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{ habit_slug: string; completed: boolean }>(
      `SELECT habit_slug, completed FROM life.habit_checkins
       WHERE user_id = $1 AND checkin_date = $2::date
         AND habit_slug IN ('face_wash_night', 'brush_teeth_night', 'sleep_no_hp', 'morning_workout')`,
      [userId, isoDate]
    ),
    queryRows<{
      id: string;
      title: string;
      description: string;
      category: TaskCategory;
      status: TaskStatus;
      due_date: Date | null;
      tags: string[];
      checklist: TaskRecord["checklist"];
      linked_course_slug: string;
      linked_module_id: string;
    }>(
      `SELECT id, title, description, category, status, due_date, tags, checklist,
              linked_course_slug, linked_module_id
       FROM life.tasks
       WHERE user_id = $1
       ORDER BY sort_order ASC, due_date ASC NULLS LAST`,
      [userId]
    ),
    queryRows<{
      id: string;
      title: string;
      tag: string;
      due_at: Date | null;
      note: string;
      completed: boolean;
    }>(
      `SELECT id, title, tag, due_at, note, completed
       FROM life.agenda_events
       WHERE user_id = $1
       ORDER BY completed ASC, due_at ASC NULLS LAST
       LIMIT 12`,
      [userId]
    ),
    queryRows<{ course_slug: string; done_cnt: string }>(
      `SELECT course_slug, COUNT(*) FILTER (WHERE completed)::text AS done_cnt
       FROM life.learning_logs
       WHERE user_id = $1
       GROUP BY course_slug`,
      [userId]
    ),
    queryRows<{
      id: string;
      title: string;
      calories: number;
      protein_g: string;
      carbs_g: string;
      fat_g: string;
      fiber_g: string;
      use_count: number;
    }>(
      `SELECT id, title, calories, protein_g::text, carbs_g::text, fat_g::text,
              fiber_g::text, use_count
       FROM health.saved_meals
       WHERE user_id = $1
       ORDER BY use_count DESC
       LIMIT 12`,
      [userId]
    ),
    queryRows<{ widgets: WidgetLayoutItem[] }>(
      `SELECT widgets FROM life.widget_layouts WHERE user_id = $1`,
      [userId]
    ),
    getFinanceOverview(userId, false),
    getLearnCatalog().catch(() => []),
    getFocusSummaryAndRecent(userId, false, 1)
      .then((r) => r.summary)
      .catch(() => ({
        sessionsToday: 0,
        minutesToday: 0,
        sessions7d: 0,
        minutes7d: 0,
      })),
  ]);

  const u = userRows?.[0];
  const p = profileRows?.[0];
  const meals: FoodLogRecord[] = (foodRows || []).map((r) => ({
    id: r.id,
    mealSlot: r.meal_slot,
    title: r.title,
    grams: Number(r.grams),
    calories: r.calories,
    proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g),
    fatG: Number(r.fat_g),
    fiberG: Number(r.fiber_g),
    tkpiVerified: r.tkpi_verified,
    telegramFileId: r.telegram_file_id,
    source: r.source,
    loggedAt: new Date(r.logged_at).toISOString(),
  }));

  const caloriesIn = meals.reduce((acc, m) => acc + m.calories, 0);
  const proteinG = Math.round(meals.reduce((acc, m) => acc + m.proteinG, 0));
  const carbsG = Math.round(meals.reduce((acc, m) => acc + m.carbsG, 0));
  const fatG = Math.round(meals.reduce((acc, m) => acc + m.fatG, 0));
  const fiberG = Math.round(meals.reduce((acc, m) => acc + m.fiberG, 0));

  const baselineTdee = p?.target_kcal ?? DEMO_DASHBOARD_SNAPSHOT.calories.baselineTdee;
  const stravaBurn = Number(workoutRows?.[0]?.burn || 0);
  const balance = computeCalorieBalanceSummary({
    caloriesIn,
    baselineTdee,
    stravaBurn,
  });

  const prayerCheckedMap: Partial<Record<PrayerStatusItem["name"], boolean>> = {};
  for (const row of prayerRows || []) {
    prayerCheckedMap[row.prayer_name] = row.checked_in;
  }
  const prayers = await fetchDailyPrayerSchedule(
    p?.sholat_city || "Jakarta Pusat",
    prayerCheckedMap
  );

  const dayKeys14: string[] = [];
  const baseDate = new Date(`${isoDate}T12:00:00Z`);
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(baseDate.getTime() - i * 86400000);
    dayKeys14.push(d.toISOString().slice(0, 10));
  }
  const dayStatusMap = new Map<string, string>();
  for (const row of habitIncidentRows || []) {
    dayStatusMap.set(`${row.habit_slug}:${row.d}`, row.status);
  }
  const bab14d = dayKeys14.map((d) => dayStatusMap.get(`bab_no_hp:${d}`) === "clean_day");
  const scroll14d = dayKeys14.map((d) => dayStatusMap.get(`scroll_under_30m:${d}`) === "clean_day");
  const babCleanDays = bab14d.slice(-7).filter(Boolean).length;
  const scrollCleanDays = scroll14d.slice(-7).filter(Boolean).length;

  const learnCounts = new Map<string, number>();
  for (const row of learnLogRows || []) {
    learnCounts.set(row.course_slug, Number(row.done_cnt));
  }

  const smokingToday = Math.max(0, Number(smokingRows?.[0]?.sticks || 0));
  const smokingQuota = smokingHabitRows?.[0]?.target_value ?? smokingRows?.[0]?.quota ?? 4;
  const smokingDayMap = new Map<string, number>();
  for (const row of smokingTrendRows || []) {
    smokingDayMap.set(row.day, Math.max(0, Number(row.sticks || 0)));
  }
  const earliestSmokeIso = smokingTrendRows?.[0]?.day || isoDate;
  const smokeWindowStart = new Date(`${earliestSmokeIso}T12:00:00Z`).getTime();
  const smokeTodayMs = new Date(`${isoDate}T12:00:00Z`).getTime();
  let smokingStreakDays = 0;
  let smokingStreakOpen = true;
  let smokingSavedSticks = 0;
  for (let ms = smokeTodayMs; ms >= smokeWindowStart; ms -= 86_400_000) {
    const dayKey = new Date(ms).toISOString().slice(0, 10);
    const sticks = dayKey === isoDate ? smokingToday : (smokingDayMap.get(dayKey) ?? 0);
    smokingSavedSticks += Math.max(0, smokingQuota - sticks);
    if (smokingStreakOpen && sticks <= smokingQuota) {
      smokingStreakDays += 1;
    } else {
      smokingStreakOpen = false;
    }
  }
  const financeSlice = toHomeFinanceSlice(financeOv);

  const avgIntake =
    intakeTrendRows && intakeTrendRows.length > 0
      ? Math.round(
          intakeTrendRows.reduce((a, r) => a + Number(r.kcal || 0), 0) /
            intakeTrendRows.length
        )
      : caloriesIn || baselineTdee;
  const weightDeltaKg =
    weightTrendRows && weightTrendRows.length >= 2
      ? Number(weightTrendRows[weightTrendRows.length - 1].weight_kg) -
        Number(weightTrendRows[0].weight_kg)
      : 0;
  const observedDays = intakeTrendRows?.length || 0;
  const adaptiveTdeeKcal =
    estimateAdaptiveTdee({
      avgDailyIntakeKcal: avgIntake,
      weightDeltaKg,
      daysObserved: observedDays,
    }) ?? baselineTdee;

  const lw = latestWorkoutRows?.[0];
  const latestWorkout = lw
    ? {
        id: lw.id,
        sportType: lw.sport_type,
        title: lw.title || lw.sport_type,
        durationSec: lw.duration_sec,
        distanceKm: Number((Number(lw.distance_m) / 1000).toFixed(2)),
        avgHr: lw.avg_hr,
        caloriesBurned: lw.calories_burned,
        startedAt: new Date(lw.started_at).toISOString(),
        source: lw.source,
      }
    : null;

  const sleepMinutes = sleepRows?.[0]?.duration_min ?? 0;
  const mappedTasks = (taskRows || []).map((t) => ({
    id: t.id,
    userId,
    title: t.title,
    description: t.description,
    category: t.category,
    status: t.status,
    dueDate: t.due_date ? new Date(t.due_date).toISOString().slice(0, 10) : null,
    tags: Array.isArray(t.tags) ? t.tags : [],
    checklist: Array.isArray(t.checklist) ? t.checklist : [],
    linkedCourseSlug: t.linked_course_slug || "",
    linkedModuleId: t.linked_module_id || "",
  }));

  const dailyScore = computeDailyScore({
    caloriesIn: balance.caloriesIn,
    baselineTdee: balance.baselineTdee,
    proteinG,
    proteinTargetG: p?.protein_target_g ?? 135,
    smokingToday,
    smokingQuota,
    prayersDone: prayers.filter((pr) => pr.checkedIn).length,
    babCleanDays,
    scrollCleanDays,
    sleepMinutes,
    focusTasksDone: mappedTasks.filter((t) => t.status === "done").length,
  });

  const nightFaceWash = Boolean(
    nightRoutineRows?.find((r) => r.habit_slug === "face_wash_night")?.completed
  );
  const nightBrushTeeth = Boolean(
    nightRoutineRows?.find((r) => r.habit_slug === "brush_teeth_night")?.completed
  );
  const sleepNoHp = Boolean(
    nightRoutineRows?.find((r) => r.habit_slug === "sleep_no_hp")?.completed
  );
  const morningWorkoutDone = Boolean(
    nightRoutineRows?.find((r) => r.habit_slug === "morning_workout")?.completed
  );
  const bedtimeHhmm = sleepRows?.[0]?.bedtime_hhmm || "";

  return {
    isDemo: false,
    user: {
      userId,
      displayName: u?.display_name || "Alfin",
      username: u?.telegram_username ? `@${u.telegram_username}` : "@nocelestial14",
      timeTheme: u?.time_theme || "auto",
      stageMood: u?.stage_mood || "caring",
    },
    calories: {
      caloriesIn: balance.caloriesIn,
      baselineTdee: balance.baselineTdee,
      stravaBurn: balance.stravaBurn,
      netDelta: balance.netDelta,
      adaptiveTdeeKcal,
      proteinG,
      proteinTargetG: p?.protein_target_g ?? 135,
      carbsG,
      fatG,
      fiberG,
      waterMl: Number(metricRows?.[0]?.water || 0),
      waterTargetMl: p?.water_target_ml ?? 2500,
      weightKg: Number(metricRows?.[0]?.weight_kg || p?.weight_kg || 71.4),
      waistCm: Number(metricRows?.[0]?.waist_cm || p?.waist_cm || 86),
      sholatCity: p?.sholat_city || "Jakarta Pusat",
    },
    latestWorkout,
    habits: {
      smokingToday,
      smokingQuota,
      smokingSavedRp: computeSmokingSavings({
        cleanDaysDeltaSticks: smokingSavedSticks,
      }),
      smokingStreakDays,
      babCleanDays,
      scrollCleanDays,
      sleepMinutes,
      bedtimeHhmm,
      nightFaceWash,
      nightBrushTeeth,
      sleepNoHp,
      morningWorkoutDone,
      bab14d,
      scroll14d,
      prayers,
    },
    finance: financeSlice,
    widgetLayout:
      Array.isArray(widgetRows?.[0]?.widgets) && widgetRows[0].widgets.length > 0
        ? widgetRows[0].widgets
        : DEMO_DASHBOARD_SNAPSHOT.widgetLayout,
    learnSummary: catalog.map((c) => ({
      slug: c.slug,
      title: c.title,
      dueDate: c.dueDate,
      completedCount: learnCounts.get(c.slug) ?? 0,
      totalCount: c.reportedTotalModules || c.modulesCount,
      nextModuleId: "1.1",
      voiceDrillNextPhase: c.voiceDrillNextPhase,
    })),
    tasks: mappedTasks,
    agendas: (agendaRows || []).map((a) => ({
      id: a.id,
      title: a.title,
      tag: a.tag,
      dueAt: a.due_at ? new Date(a.due_at).toISOString() : null,
      note: a.note,
      completed: a.completed,
    })),
    mealsToday: meals,
    savedMeals: (savedMealRows || []).map((s) => ({
      id: s.id,
      title: s.title,
      calories: s.calories,
      proteinG: Number(s.protein_g),
      carbsG: Number(s.carbs_g),
      fatG: Number(s.fat_g),
      fiberG: Number(s.fiber_g),
      useCount: s.use_count,
    })),
    focus: focusSummary,
    dailyScore,
    stageQuote:
      '"Fokus target hari ini: catat kalori TKPI, jaga rokok di bawah kuota, & rapikan task Kanban!"',
  };
}

export async function listChatMessages(
  userId: string,
  topic: ChatTopic | "all",
  isDemo: boolean
): Promise<ChatMessageRecord[]> {
  if (isDemo || !isNeonConfigured()) {
    return topic === "all"
      ? DEMO_CHAT_MESSAGES
      : DEMO_CHAT_MESSAGES.filter((m) => m.topic === topic);
  }
  const rows =
    topic === "all"
      ? await queryRows<{
          id: string;
          topic: ChatTopic;
          sender: ChatMessageRecord["sender"];
          source: ChatMessageRecord["source"];
          body: string;
          telegram_file_id: string;
          metadata: Record<string, unknown>;
          created_at: Date;
        }>(
          `SELECT id, topic, sender, source, body, telegram_file_id, metadata, created_at
           FROM life.chat_messages
           WHERE user_id = $1
           ORDER BY created_at ASC
           LIMIT 100`,
          [userId]
        )
      : await queryRows<{
          id: string;
          topic: ChatTopic;
          sender: ChatMessageRecord["sender"];
          source: ChatMessageRecord["source"];
          body: string;
          telegram_file_id: string;
          metadata: Record<string, unknown>;
          created_at: Date;
        }>(
          `SELECT id, topic, sender, source, body, telegram_file_id, metadata, created_at
           FROM life.chat_messages
           WHERE user_id = $1 AND topic = $2
           ORDER BY created_at ASC
           LIMIT 100`,
          [userId, topic]
        );

  return (rows || []).map((r) => ({
    id: r.id,
    topic: r.topic,
    sender: r.sender,
    source: r.source,
    body: r.body,
    telegramFileId: r.telegram_file_id || undefined,
    metadata: r.metadata,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function insertChatMessage(params: {
  userId: string;
  topic: ChatTopic;
  sender: "user" | "ciel" | "system";
  source: "web" | "telegram";
  body: string;
  telegramMessageId?: number;
  telegramThreadId?: number;
  telegramFileId?: string;
  metadata?: Record<string, unknown>;
}): Promise<ChatMessageRecord> {
  const id = newId("msg");
  await queryRows(
    `INSERT INTO life.chat_messages
       (id, user_id, topic, sender, source, body, telegram_message_id, telegram_thread_id, telegram_file_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
    [
      id,
      params.userId,
      params.topic,
      params.sender,
      params.source,
      params.body,
      params.telegramMessageId ?? null,
      params.telegramThreadId ?? null,
      params.telegramFileId || "",
      JSON.stringify(params.metadata || {}),
    ]
  );
  return {
    id,
    topic: params.topic,
    sender: params.sender,
    source: params.source,
    body: params.body,
    telegramFileId: params.telegramFileId,
    metadata: params.metadata,
    createdAt: new Date().toISOString(),
  };
}

export async function insertFoodLog(params: {
  userId: string;
  mealSlot: FoodLogRecord["mealSlot"];
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  tkpiVerified?: boolean;
  telegramFileId?: string;
  source?: string;
  notes?: string;
  loggedAt?: string | Date;
}): Promise<FoodLogRecord> {
  const id = newId("food");
  const parsedDate = params.loggedAt ? new Date(params.loggedAt) : new Date();
  const loggedAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  await queryRows(
    `INSERT INTO health.food_logs
       (id, user_id, meal_slot, title, grams, calories, protein_g, carbs_g, fat_g, fiber_g, tkpi_verified, telegram_file_id, source, notes, logged_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      id,
      params.userId,
      params.mealSlot,
      params.title,
      params.grams,
      params.calories,
      params.proteinG,
      params.carbsG,
      params.fatG,
      params.fiberG,
      params.tkpiVerified ?? true,
      params.telegramFileId || "",
      params.source || "web",
      params.notes || "",
      loggedAt,
    ]
  );
  return {
    id,
    mealSlot: params.mealSlot,
    title: params.title,
    grams: params.grams,
    calories: params.calories,
    proteinG: params.proteinG,
    carbsG: params.carbsG,
    fatG: params.fatG,
    fiberG: params.fiberG,
    tkpiVerified: params.tkpiVerified ?? true,
    telegramFileId: params.telegramFileId,
    source: params.source || "web",
    notes: params.notes,
    loggedAt: loggedAt.toISOString(),
  };
}

function normalizeWibIsoDate(raw?: string | Date | null): string {
  if (!raw) return getWibParts().isoDate;
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  const parsed = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(parsed.getTime()) ? getWibParts().isoDate : getWibParts(parsed).isoDate;
}

export async function getSmokingQuota(userId: string): Promise<number> {
  const rows = await queryRows<{ target_value: number }>(
    `SELECT target_value FROM health.bad_habits
     WHERE user_id = $1 AND slug = 'smoking_tapering' LIMIT 1`,
    [userId]
  );
  return rows?.[0]?.target_value ?? 4;
}

export async function insertSmokingLogs(params: {
  userId: string;
  entries: Array<{
    countDelta: number;
    triggerNote?: string;
    loggedAt?: Date | string;
  }>;
}): Promise<{ targetIsoDate: string; addedSticks: number; dayTotal: number; quota: number }> {
  const quota = await getSmokingQuota(params.userId);
  const firstAt = params.entries[0]?.loggedAt || new Date();
  const targetIsoDate = normalizeWibIsoDate(firstAt);
  let addedSticks = 0;

  for (const entry of params.entries) {
    const delta = Math.round(entry.countDelta);
    if (!Number.isFinite(delta) || delta === 0) continue;
    const at = entry.loggedAt ? new Date(entry.loggedAt) : new Date();
    const validAt = Number.isNaN(at.getTime()) ? new Date() : at;
    await queryRows(
      `INSERT INTO health.smoking_logs (id, user_id, count_delta, daily_quota, trigger_note, logged_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        newId("smk"),
        params.userId,
        delta,
        quota,
        (entry.triggerNote || "chat").slice(0, 200),
        validAt,
      ]
    );
    addedSticks += delta;
  }

  const totalRows = await queryRows<{ sticks: string }>(
    `SELECT COALESCE(SUM(count_delta), 0)::text AS sticks
     FROM health.smoking_logs
     WHERE user_id = $1
       AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date`,
    [params.userId, targetIsoDate]
  );
  const dayTotal = Math.max(0, Number(totalRows?.[0]?.sticks || 0));
  return { targetIsoDate, addedSticks, dayTotal, quota };
}

export async function listSmokingLogsForDate(
  userId: string,
  targetDate: string
): Promise<{
  isoDate: string;
  quota: number;
  totalSticks: number;
  items: Array<{ id: string; countDelta: number; triggerNote: string; loggedAt: string }>;
}> {
  const isoDate = normalizeWibIsoDate(targetDate);
  const [quota, rows] = await Promise.all([
    getSmokingQuota(userId),
    queryRows<{
      id: string;
      count_delta: number;
      trigger_note: string;
      logged_at: Date;
    }>(
      `SELECT id, count_delta, trigger_note, logged_at
       FROM health.smoking_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date
       ORDER BY logged_at ASC`,
      [userId, isoDate]
    ),
  ]);
  const items = (rows || []).map((r) => ({
    id: r.id,
    countDelta: r.count_delta,
    triggerNote: r.trigger_note,
    loggedAt: new Date(r.logged_at).toISOString(),
  }));
  const totalSticks = Math.max(0, items.reduce((acc, it) => acc + it.countDelta, 0));
  return { isoDate, quota, totalSticks, items };
}

export async function upsertSleepLog(params: {
  userId: string;
  sleepDate: string;
  bedtime?: Date | null;
  waketime?: Date | null;
  durationMin: number;
  onTime: boolean;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.sleepDate);
  await queryRows(
    `INSERT INTO health.sleep_logs (id, user_id, bedtime, waketime, duration_min, on_time, sleep_date)
     VALUES ($1, $2, $4, $5, $6, $7, $3::date)
     ON CONFLICT (user_id, sleep_date) DO UPDATE
     SET bedtime = COALESCE(EXCLUDED.bedtime, health.sleep_logs.bedtime),
         waketime = COALESCE(EXCLUDED.waketime, health.sleep_logs.waketime),
         duration_min = CASE
           WHEN EXCLUDED.duration_min > 0 THEN EXCLUDED.duration_min
           ELSE health.sleep_logs.duration_min
         END,
         on_time = EXCLUDED.on_time`,
    [
      newId("slp"),
      params.userId,
      isoDate,
      params.bedtime ?? null,
      params.waketime ?? null,
      Math.max(0, Math.round(params.durationMin)),
      params.onTime,
    ]
  );
}

export async function recordHabitIncidentStatus(params: {
  userId: string;
  habitSlug: "bab_no_hp" | "scroll_under_30m" | "smoking_tapering";
  status: "clean_day" | "relapsed" | "resisted";
  triggerTag?: string;
  durationSec?: number;
  occurredDate?: string;
  source?: string;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.occurredDate);
  if (params.status !== "resisted") {
    await queryRows(
      `DELETE FROM health.habit_incidents
       WHERE user_id = $1 AND habit_slug = $2 AND occurred_date = $3::date
         AND status IN ('clean_day', 'relapsed')`,
      [params.userId, params.habitSlug, isoDate]
    );
  }
  await queryRows(
    `INSERT INTO health.habit_incidents
       (id, user_id, habit_slug, status, trigger_tag, duration_sec, occurred_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7::date)`,
    [
      newId("hab"),
      params.userId,
      params.habitSlug,
      params.status,
      params.triggerTag || "",
      params.durationSec ?? (params.status === "resisted" ? 180 : 0),
      isoDate,
    ]
  );
  if (params.status === "clean_day" || params.status === "relapsed") {
    await queryRows(
      `INSERT INTO life.habit_checkins (id, user_id, habit_slug, checkin_date, completed, source)
       VALUES ($1, $2, $3, $4::date, $5, $6)
       ON CONFLICT (user_id, habit_slug, checkin_date) DO UPDATE SET completed = EXCLUDED.completed`,
      [
        newId("hc"),
        params.userId,
        params.habitSlug,
        isoDate,
        params.status === "clean_day",
        params.source || "web",
      ]
    );
  }
}

export async function getHealthDaySummary(userId: string, targetDate: string) {
  const isoDate = normalizeWibIsoDate(targetDate);
  const [
    smoking,
    foodRows,
    sleepRows,
    metricRows,
    workoutRows,
    checkinRows,
    incidentRows,
    prayerRows,
  ] = await Promise.all([
    listSmokingLogsForDate(userId, isoDate),
    queryRows<{
      id: string;
      meal_slot: FoodLogRecord["mealSlot"];
      title: string;
      calories: number;
      protein_g: string;
      logged_at: Date;
    }>(
      `SELECT id, meal_slot, title, calories, protein_g::text, logged_at
       FROM health.food_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date
       ORDER BY logged_at ASC`,
      [userId, isoDate]
    ),
    queryRows<{
      duration_min: number;
      on_time: boolean;
      bedtime_hhmm: string | null;
      waketime_hhmm: string | null;
    }>(
      `SELECT duration_min, on_time,
              to_char(bedtime AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS bedtime_hhmm,
              to_char(waketime AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS waketime_hhmm
       FROM health.sleep_logs
       WHERE user_id = $1 AND sleep_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{
      water: string;
      weight_kg: string | null;
      waist_cm: string | null;
    }>(
      `SELECT COALESCE(SUM(water_ml), 0)::text AS water,
              MAX(weight_kg)::text AS weight_kg,
              MAX(waist_cm)::text AS waist_cm
       FROM health.body_metrics
       WHERE user_id = $1 AND recorded_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{
      title: string;
      sport_type: string;
      duration_sec: number;
      calories_burned: number;
    }>(
      `SELECT title, sport_type, duration_sec, calories_burned
       FROM health.workout_logs
       WHERE user_id = $1
         AND (started_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date
       ORDER BY started_at ASC`,
      [userId, isoDate]
    ),
    queryRows<{ habit_slug: string; completed: boolean }>(
      `SELECT habit_slug, completed
       FROM life.habit_checkins
       WHERE user_id = $1 AND checkin_date = $2::date`,
      [userId, isoDate]
    ),
    queryRows<{ habit_slug: string; status: string }>(
      `SELECT habit_slug, status
       FROM health.habit_incidents
       WHERE user_id = $1 AND occurred_date = $2::date
       ORDER BY created_at ASC`,
      [userId, isoDate]
    ),
    queryRows<{ prayer_name: string; checked_in: boolean }>(
      `SELECT prayer_name, checked_in
       FROM life.prayer_checkins
       WHERE user_id = $1 AND prayer_date = $2::date`,
      [userId, isoDate]
    ),
  ]);

  const foods = (foodRows || []).map((r) => ({
    id: r.id,
    mealSlot: r.meal_slot,
    title: r.title,
    calories: r.calories,
    proteinG: Number(r.protein_g),
    loggedAt: new Date(r.logged_at).toISOString(),
  }));

  return {
    isoDate,
    smoking,
    foods,
    caloriesIn: foods.reduce((acc, f) => acc + f.calories, 0),
    proteinG: Math.round(foods.reduce((acc, f) => acc + f.proteinG, 0)),
    sleep: sleepRows?.[0]
      ? {
          durationMin: sleepRows[0].duration_min,
          onTime: sleepRows[0].on_time,
          bedtimeHhmm: sleepRows[0].bedtime_hhmm,
          waketimeHhmm: sleepRows[0].waketime_hhmm,
        }
      : null,
    waterMl: Number(metricRows?.[0]?.water || 0),
    weightKg: metricRows?.[0]?.weight_kg ? Number(metricRows[0].weight_kg) : null,
    waistCm: metricRows?.[0]?.waist_cm ? Number(metricRows[0].waist_cm) : null,
    workouts: (workoutRows || []).map((w) => ({
      title: w.title || w.sport_type,
      sportType: w.sport_type,
      durationMin: Math.round(w.duration_sec / 60),
      caloriesBurned: w.calories_burned,
    })),
    checkins: checkinRows || [],
    incidents: incidentRows || [],
    prayers: prayerRows || [],
  };
}

export async function recordHabitCheckin(params: {
  userId: string;
  action:
    | "smoking_plus"
    | "bab_clean"
    | "scroll_clean"
    | "sleep_clean"
    | "craving"
    | "face_wash_night"
    | "brush_teeth_night"
    | "sleep_no_hp"
    | "morning_workout";
  completed?: boolean;
  bedtimeHhmm?: string;
  triggerTag?: string;
  source?: string;
  targetDate?: string | Date;
  countDelta?: number;
  loggedAt?: string | Date;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.targetDate || params.loggedAt);
  if (
    params.action === "face_wash_night" ||
    params.action === "brush_teeth_night" ||
    params.action === "sleep_no_hp" ||
    params.action === "morning_workout"
  ) {
    const done = params.completed !== false;
    await queryRows(
      `INSERT INTO life.habit_checkins (id, user_id, habit_slug, checkin_date, completed, source)
       VALUES ($1, $2, $3, $4::date, $5, $6)
       ON CONFLICT (user_id, habit_slug, checkin_date) DO UPDATE SET completed = EXCLUDED.completed`,
      [newId("hc"), params.userId, params.action, isoDate, done, params.source || "web"]
    );
    return;
  }

  if (params.action === "smoking_plus") {
    const rawDelta = Math.round(params.countDelta ?? 1);
    if (!Number.isFinite(rawDelta) || rawDelta === 0) return;
    let effectiveDelta = rawDelta;
    if (effectiveDelta < 0) {
      const currentRows = await queryRows<{ sticks: string }>(
        `SELECT COALESCE(SUM(count_delta), 0)::text AS sticks
         FROM health.smoking_logs
         WHERE user_id = $1
           AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date`,
        [params.userId, isoDate]
      );
      const currentTotal = Math.max(0, Number(currentRows?.[0]?.sticks || 0));
      if (currentTotal <= 0) return;
      effectiveDelta = Math.max(-currentTotal, effectiveDelta);
    }
    const loggedAt = params.loggedAt
      ? new Date(params.loggedAt)
      : params.targetDate
        ? new Date(`${isoDate}T12:00:00+07:00`)
        : new Date();
    await insertSmokingLogs({
      userId: params.userId,
      entries: [
        {
          countDelta: effectiveDelta,
          triggerNote: params.triggerTag || params.source || "tap",
          loggedAt,
        },
      ],
    });
    return;
  }

  if (params.action === "sleep_clean") {
    const cleanTime =
      params.bedtimeHhmm && /^\d{2}:\d{2}$/.test(params.bedtimeHhmm)
        ? `${isoDate}T${params.bedtimeHhmm}:00+07:00`
        : null;
    await queryRows(
      `INSERT INTO health.sleep_logs (id, user_id, bedtime, duration_min, on_time, sleep_date)
       VALUES ($1, $2, $4::timestamptz, 420, TRUE, $3::date)
       ON CONFLICT (user_id, sleep_date) DO UPDATE
       SET on_time = TRUE,
           bedtime = COALESCE(EXCLUDED.bedtime, health.sleep_logs.bedtime),
           duration_min = GREATEST(health.sleep_logs.duration_min, 420)`,
      [newId("slp"), params.userId, isoDate, cleanTime]
    );
    return;
  }

  const slug =
    params.action === "bab_clean"
      ? "bab_no_hp"
      : params.action === "scroll_clean"
        ? "scroll_under_30m"
        : "smoking_tapering";
  const status =
    params.action === "craving"
      ? "resisted"
      : params.completed === false
        ? "relapsed"
        : "clean_day";

  await recordHabitIncidentStatus({
    userId: params.userId,
    habitSlug: slug,
    status,
    triggerTag: params.triggerTag || "",
    durationSec: params.action === "craving" ? 180 : 0,
    occurredDate: isoDate,
    source: params.source || "web",
  });
}

export async function togglePrayerCheckin(params: {
  userId: string;
  prayerName: PrayerStatusItem["name"];
  checkedIn: boolean;
  targetDate?: string | Date;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.targetDate);
  await queryRows(
    `INSERT INTO life.prayer_checkins (id, user_id, prayer_date, prayer_name, checked_in, checked_at)
     VALUES ($1, $2, $3::date, $4, $5, CASE WHEN $5 THEN NOW() ELSE NULL END)
     ON CONFLICT (user_id, prayer_date, prayer_name) DO UPDATE
     SET checked_in = EXCLUDED.checked_in,
         checked_at = CASE WHEN EXCLUDED.checked_in THEN NOW() ELSE NULL END`,
    [newId("pray"), params.userId, isoDate, params.prayerName, params.checkedIn]
  );
}

export async function upsertTask(params: {
  userId: string;
  id?: string;
  title: string;
  description?: string;
  category: TaskCategory;
  status: TaskStatus;
  dueDate?: string | null;
  tags?: string[];
  checklist?: TaskRecord["checklist"];
  linkedCourseSlug?: string;
  linkedModuleId?: string;
}): Promise<TaskRecord> {
  const id = params.id || newId("task");
  await queryRows(
    `INSERT INTO life.tasks (id, user_id, title, description, category, status, due_date, tags, checklist, linked_course_slug, linked_module_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::jsonb, $9::jsonb, $10, $11)
     ON CONFLICT (user_id, id) DO UPDATE
     SET title = EXCLUDED.title,
         description = EXCLUDED.description,
         category = EXCLUDED.category,
         status = EXCLUDED.status,
         due_date = EXCLUDED.due_date,
         tags = EXCLUDED.tags,
         checklist = EXCLUDED.checklist,
         linked_course_slug = EXCLUDED.linked_course_slug,
         linked_module_id = EXCLUDED.linked_module_id,
         updated_at = NOW()`,
    [
      id,
      params.userId,
      params.title,
      params.description || "",
      params.category,
      params.status,
      params.dueDate || null,
      JSON.stringify(params.tags || []),
      JSON.stringify(params.checklist || []),
      params.linkedCourseSlug || "",
      params.linkedModuleId || "",
    ]
  );
  return {
    id,
    userId: params.userId,
    title: params.title,
    description: params.description || "",
    category: params.category,
    status: params.status,
    dueDate: params.dueDate || null,
    tags: params.tags || [],
    checklist: params.checklist || [],
    linkedCourseSlug: params.linkedCourseSlug || "",
    linkedModuleId: params.linkedModuleId || "",
  };
}

export async function createAgendaEvent(params: {
  userId: string;
  title: string;
  tag: string;
  dueAt?: string | null;
  note?: string;
}): Promise<AgendaEventRecord> {
  const id = newId("ag");
  await queryRows(
    `INSERT INTO life.agenda_events (id, user_id, title, tag, due_at, note)
     VALUES ($1, $2, $3, $4, $5::timestamptz, $6)`,
    [id, params.userId, params.title, params.tag, params.dueAt || null, params.note || ""]
  );
  return {
    id,
    title: params.title,
    tag: params.tag,
    dueAt: params.dueAt || null,
    note: params.note || "",
    completed: false,
  };
}

export interface LearningNoteRecord {
  id: string;
  courseSlug: string;
  moduleId: string;
  title: string;
  contentMd: string;
  panelMode: "right" | "bottom";
  updatedAt: string;
}

const DEMO_LEARNING_NOTES: LearningNoteRecord[] = [
  {
    id: "demo_note_1",
    courseSlug: "react-web-apps",
    moduleId: "catatan-1",
    title: "Catatan 1",
    contentMd:
      "# Catatan 1\n\n## Inti Materi\n- Tulis ringkasan atau tempel penjelasan Mini-Ciel di sini.\n- Klik **+ Baru** kapan saja untuk membuat halaman catatan tambahan.\n",
    panelMode: "right",
    updatedAt: "2026-12-10T10:00:00+07:00",
  },
];

export async function listLearningNotes(
  userId: string,
  isDemo: boolean
): Promise<LearningNoteRecord[]> {
  if (isDemo || !isNeonConfigured()) {
    return DEMO_LEARNING_NOTES;
  }
  const rows = await queryRows<{
    id: string;
    course_slug: string;
    module_id: string;
    title: string;
    content_md: string;
    panel_mode: "right" | "bottom";
    updated_at: Date;
  }>(
    `SELECT id, course_slug, module_id, title, content_md, panel_mode, updated_at
     FROM life.learning_notes
     WHERE user_id = $1 AND course_slug <> '__custom_course__'
     ORDER BY updated_at DESC
     LIMIT 50`,
    [userId]
  );
  return (rows || []).map((r) => ({
    id: r.id,
    courseSlug: r.course_slug,
    moduleId: r.module_id,
    title: r.title || `Catatan ${r.module_id}`,
    contentMd: r.content_md || "",
    panelMode: r.panel_mode === "bottom" ? "bottom" : "right",
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function getLearningNote(params: {
  userId: string;
  courseSlug: string;
  moduleId: string;
}): Promise<{ contentMd: string; panelMode: "right" | "bottom" }> {
  const rows = await queryRows<{ content_md: string; panel_mode: "right" | "bottom" }>(
    `SELECT content_md, panel_mode FROM life.learning_notes
     WHERE user_id = $1 AND course_slug = $2 AND module_id = $3`,
    [params.userId, params.courseSlug, params.moduleId]
  );
  return {
    contentMd:
      rows?.[0]?.content_md ||
      `# Ringkasan ${params.courseSlug} · Bab ${params.moduleId}\n\n- Tulis intisari atau tempel jawaban Mini-Ciel di sini...\n`,
    panelMode: rows?.[0]?.panel_mode === "bottom" ? "bottom" : "right",
  };
}

export async function saveLearningNote(params: {
  id?: string;
  userId: string;
  courseSlug: string;
  moduleId: string;
  title: string;
  contentMd: string;
  panelMode: "right" | "bottom";
}): Promise<LearningNoteRecord> {
  if (params.id) {
    const updated = await queryRows<{
      id: string;
      course_slug: string;
      module_id: string;
      title: string;
      content_md: string;
      panel_mode: "right" | "bottom";
      updated_at: Date;
    }>(
      `UPDATE life.learning_notes
       SET title = $3,
           content_md = $4,
           panel_mode = $5,
           updated_at = NOW()
       WHERE user_id = $1 AND id = $2
       RETURNING id, course_slug, module_id, title, content_md, panel_mode, updated_at`,
      [
        params.userId,
        params.id,
        params.title,
        params.contentMd,
        params.panelMode,
      ]
    );
    if (updated && updated[0]) {
      const r = updated[0];
      return {
        id: r.id,
        courseSlug: r.course_slug,
        moduleId: r.module_id,
        title: r.title,
        contentMd: r.content_md,
        panelMode: r.panel_mode === "bottom" ? "bottom" : "right",
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    }
  }

  const inserted = await queryRows<{
    id: string;
    course_slug: string;
    module_id: string;
    title: string;
    content_md: string;
    panel_mode: "right" | "bottom";
    updated_at: Date;
  }>(
    `INSERT INTO life.learning_notes
       (id, user_id, course_slug, module_id, title, content_md, panel_mode, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (user_id, course_slug, module_id) DO UPDATE
     SET title = EXCLUDED.title,
         content_md = EXCLUDED.content_md,
         panel_mode = EXCLUDED.panel_mode,
         updated_at = NOW()
     RETURNING id, course_slug, module_id, title, content_md, panel_mode, updated_at`,
    [
      params.id || newId("note"),
      params.userId,
      params.courseSlug,
      params.moduleId,
      params.title,
      params.contentMd,
      params.panelMode,
    ]
  );

  const row = inserted?.[0];
  return {
    id: row?.id || params.id || newId("note"),
    courseSlug: row?.course_slug || params.courseSlug,
    moduleId: row?.module_id || params.moduleId,
    title: row?.title || params.title,
    contentMd: row?.content_md ?? params.contentMd,
    panelMode: row?.panel_mode === "bottom" ? "bottom" : params.panelMode,
    updatedAt: row?.updated_at
      ? new Date(row.updated_at).toISOString()
      : new Date().toISOString(),
  };
}

export async function deleteLearningNote(
  userId: string,
  noteId: string
): Promise<void> {
  await queryRows(
    `DELETE FROM life.learning_notes WHERE user_id = $1 AND id = $2`,
    [userId, noteId]
  );
}

/** Read live Diablo Finance overview from Neon public.* without altering Diablo schema. */
export async function getFinanceOverview(
  userId: string,
  isDemo: boolean
): Promise<FinanceOverview> {
  if (isDemo || !isNeonConfigured()) {
    return getDemoFinanceOverview();
  }

  const [profRows, txRows, advRows] = await Promise.all([
    queryRows<{ profile: Record<string, unknown> }>(
      `SELECT profile FROM public.user_profiles WHERE user_id = $1`,
      [userId]
    ).catch(() => null),
    queryRows<{
      id: string;
      type: "expense" | "income";
      amount: string;
      item: string;
      category: string;
      intent: DiabloTransaction["intent"];
      wallet_id: string;
      wallet_name: string;
      payment_method: string;
      notes: string;
      source: string;
      time_known: boolean;
      created_at: Date;
    }>(
      `SELECT id, type, amount::text, item, category, intent, wallet_id, wallet_name,
              payment_method, notes, source, time_known, created_at
       FROM public.transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 500`,
      [userId]
    ).catch(() => null),
    queryRows<{
      id: string;
      question: string;
      reply: string;
      verdict: string;
      created_at: Date;
    }>(
      `SELECT id, question, reply, verdict, created_at
       FROM public.advisor_history
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [userId]
    ).catch(() => null),
  ]);

  const rawProfile =
    profRows?.[0]?.profile && typeof profRows[0].profile === "object"
      ? { ...profRows[0].profile }
      : {};
  if (String(userId) === "1128526190") {
    if (!rawProfile.ownerName) rawProfile.ownerName = "Alfin";
    if (!rawProfile.telegramUsername) rawProfile.telegramUsername = "nocelestial14";
  }

  const mappedTx: DiabloTransaction[] = (txRows || []).map((r) => ({
    id: r.id,
    type: r.type === "income" ? "income" : "expense",
    amount: Number(r.amount) || 0,
    item: r.item || "",
    category: r.category || (r.type === "income" ? "Pemasukan" : "Lainnya"),
    intent: r.intent || (r.type === "income" ? "INCOME" : "WANT"),
    walletId: r.wallet_id || "",
    walletName: r.wallet_name || "",
    paymentMethod: r.payment_method || "QRIS",
    notes: r.notes || "",
    source: r.source || "telegram",
    timeKnown: r.time_known !== false,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  const mappedAdv: AdvisorHistoryItem[] = (advRows || []).map((a) => ({
    id: a.id,
    question: a.question || "",
    reply: a.reply || "",
    verdict: a.verdict || "",
    createdAt: new Date(a.created_at).toISOString(),
  }));

  return buildFinanceOverview({
    isDemo: false,
    profile: rawProfile,
    transactions: mappedTx,
    advisorHistory: mappedAdv,
  });
}

export async function saveWidgetLayout(
  userId: string,
  widgets: WidgetLayoutItem[]
): Promise<void> {
  await queryRows(
    `INSERT INTO life.widget_layouts (user_id, widgets, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET widgets = EXCLUDED.widgets, updated_at = NOW()`,
    [userId, JSON.stringify(widgets)]
  );
}

export async function listQuizAttempts(
  userId: string,
  courseSlug: string,
  isDemo: boolean
): Promise<Array<{ id: string; quizId: string; scorePct: number; passed: boolean; createdAt: string }>> {
  if (isDemo || !isNeonConfigured()) {
    return [
      { id: "demo_q1", quizId: "2.6", scorePct: 100, passed: true, createdAt: "2026-12-09T19:14:22+07:00" },
      { id: "demo_q2", quizId: "2.6", scorePct: 75, passed: true, createdAt: "2026-12-08T21:05:10+07:00" },
    ];
  }
  const rows = await queryRows<{
    id: string;
    quiz_id: string;
    score_pct: number;
    passed: boolean;
    created_at: Date;
  }>(
    `SELECT id, quiz_id, score_pct, passed, created_at
     FROM life.quiz_attempts
     WHERE user_id = $1 AND course_slug = $2
     ORDER BY created_at DESC LIMIT 30`,
    [userId, courseSlug]
  );
  return (rows || []).map((r) => ({
    id: r.id,
    quizId: r.quiz_id,
    scorePct: r.score_pct,
    passed: r.passed,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function recordBodyMetric(params: {
  userId: string;
  waterMl?: number;
  weightKg?: number;
  waistCm?: number;
  targetDate?: string | Date;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.targetDate);
  await queryRows(
    `INSERT INTO health.body_metrics (id, user_id, weight_kg, waist_cm, water_ml, recorded_date)
     VALUES ($1, $2, $3, $4, $5, $6::date)`,
    [
      newId("bm"),
      params.userId,
      params.weightKg ?? null,
      params.waistCm ?? null,
      params.waterMl ?? 0,
      isoDate,
    ]
  );
}

export async function halveFoodLog(userId: string, foodId: string): Promise<void> {
  await queryRows(
    `UPDATE health.food_logs
     SET grams = ROUND(grams / 2.0, 1),
         calories = GREATEST(1, ROUND(calories / 2.0)::int),
         protein_g = ROUND(protein_g / 2.0, 1),
         carbs_g = ROUND(carbs_g / 2.0, 1),
         fat_g = ROUND(fat_g / 2.0, 1),
         fiber_g = ROUND(fiber_g / 2.0, 1),
         title = CASE WHEN title LIKE '%(1/2 porsi)%' THEN title ELSE title || ' (1/2 porsi)' END
     WHERE user_id = $1 AND id = $2`,
    [userId, foodId]
  );
}

export async function addSavedMealFromFood(userId: string, foodId: string): Promise<void> {
  await queryRows(
    `INSERT INTO health.saved_meals (id, user_id, title, calories, protein_g, carbs_g, fat_g, fiber_g, use_count)
     SELECT $3, user_id, title, calories, protein_g, carbs_g, fat_g, fiber_g, 1
     FROM health.food_logs
     WHERE user_id = $1 AND id = $2`,
    [userId, foodId, newId("sm")]
  );
}

export async function deleteFoodLog(userId: string, foodId: string): Promise<void> {
  await queryRows(
    `DELETE FROM health.food_logs WHERE user_id = $1 AND id = $2`,
    [userId, foodId]
  );
}

export async function getHealthRangeSummary(params: {
  userId: string;
  endDate?: string;
  daysCount?: number;
  isDemo?: boolean;
}): Promise<{
  endIsoDate: string;
  baselineTdee: number;
  smokingQuota: number;
  days: HealthHistoryDay[];
  summary: HealthWeeklySummary;
}> {
  const endIsoDate = normalizeWibIsoDate(params.endDate);
  const safeDays = Math.max(1, Math.min(31, Math.round(params.daysCount ?? 7)));

  if (params.isDemo || !isNeonConfigured()) {
    const days = buildDemoHealthHistory(endIsoDate, safeDays);
    return {
      endIsoDate,
      baselineTdee: DEMO_DASHBOARD_SNAPSHOT.calories.baselineTdee,
      smokingQuota: DEMO_DASHBOARD_SNAPSHOT.habits.smokingQuota,
      days,
      summary: computeHealthWeeklySummary(days),
    };
  }

  const datesDesc = buildDateRangeDesc(endIsoDate, safeDays);
  const startIsoDate = datesDesc[datesDesc.length - 1];

  const [
    profileRows,
    smokingQuota,
    smokingRows,
    foodRows,
    sleepRows,
    metricRows,
    workoutRows,
    checkinRows,
    incidentRows,
    prayerRows,
  ] = await Promise.all([
    queryRows<{ target_kcal: number; sholat_city: string }>(
      `SELECT target_kcal, sholat_city FROM health.profiles WHERE user_id = $1`,
      [params.userId]
    ),
    getSmokingQuota(params.userId),
    queryRows<{
      day: string;
      count_delta: number;
      trigger_note: string;
    }>(
      `SELECT to_char((logged_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS day,
              count_delta, trigger_note
       FROM health.smoking_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $2::date AND $3::date
       ORDER BY logged_at ASC`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      id: string;
      day: string;
      meal_slot: FoodLogRecord["mealSlot"];
      title: string;
      grams: string;
      calories: number;
      protein_g: string;
      carbs_g: string;
      fat_g: string;
      fiber_g: string;
      tkpi_verified: boolean;
      telegram_file_id: string | null;
      source: string;
      notes: string | null;
      logged_at: Date;
    }>(
      `SELECT id,
              to_char((logged_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS day,
              meal_slot, title, grams::text, calories, protein_g::text, carbs_g::text,
              fat_g::text, fiber_g::text, tkpi_verified, telegram_file_id, source, notes, logged_at
       FROM health.food_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $2::date AND $3::date
       ORDER BY logged_at ASC`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      duration_min: number;
      bedtime_hhmm: string | null;
    }>(
      `SELECT to_char(sleep_date, 'YYYY-MM-DD') AS day,
              duration_min,
              to_char(bedtime AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS bedtime_hhmm
       FROM health.sleep_logs
       WHERE user_id = $1
         AND sleep_date BETWEEN $2::date AND $3::date`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      water_ml: number;
      weight_kg: string | null;
      waist_cm: string | null;
    }>(
      `SELECT to_char(recorded_date, 'YYYY-MM-DD') AS day,
              COALESCE(SUM(water_ml), 0)::int AS water_ml,
              (ARRAY_AGG(weight_kg ORDER BY created_at DESC) FILTER (WHERE weight_kg IS NOT NULL))[1]::text AS weight_kg,
              (ARRAY_AGG(waist_cm ORDER BY created_at DESC) FILTER (WHERE waist_cm IS NOT NULL))[1]::text AS waist_cm
       FROM health.body_metrics
       WHERE user_id = $1
         AND recorded_date BETWEEN $2::date AND $3::date
       GROUP BY 1`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      cnt: number;
      mins: number;
      kcal: number;
    }>(
      `SELECT to_char((started_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS day,
              COUNT(*)::int AS cnt,
              COALESCE(ROUND(SUM(duration_sec) / 60.0), 0)::int AS mins,
              COALESCE(SUM(calories_burned), 0)::int AS kcal
       FROM health.workout_logs
       WHERE user_id = $1
         AND (started_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $2::date AND $3::date
       GROUP BY 1`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      habit_slug: string;
      completed: boolean;
    }>(
      `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS day, habit_slug, completed
       FROM life.habit_checkins
       WHERE user_id = $1
         AND checkin_date BETWEEN $2::date AND $3::date`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      habit_slug: string;
      status: string;
    }>(
      `SELECT to_char(occurred_date, 'YYYY-MM-DD') AS day, habit_slug, status
       FROM health.habit_incidents
       WHERE user_id = $1
         AND habit_slug IN ('bab_no_hp', 'scroll_under_30m')
         AND occurred_date BETWEEN $2::date AND $3::date
       ORDER BY occurred_date ASC, created_at ASC`,
      [params.userId, startIsoDate, endIsoDate]
    ),
    queryRows<{
      day: string;
      prayer_name: PrayerStatusItem["name"];
      checked_in: boolean;
    }>(
      `SELECT to_char(prayer_date, 'YYYY-MM-DD') AS day, prayer_name, checked_in
       FROM life.prayer_checkins
       WHERE user_id = $1
         AND prayer_date BETWEEN $2::date AND $3::date`,
      [params.userId, startIsoDate, endIsoDate]
    ),
  ]);

  const scheduleTemplate = await fetchDailyPrayerSchedule(
    profileRows?.[0]?.sholat_city || "Jakarta Pusat",
    {}
  );

  const smokeCountMap = new Map<string, number>();
  const smokeNoteMap = new Map<string, string>();
  for (const row of smokingRows || []) {
    smokeCountMap.set(row.day, (smokeCountMap.get(row.day) ?? 0) + row.count_delta);
    const cleaned = (row.trigger_note || "").trim();
    if (cleaned && !["tap", "web", "manual_edit", "chat"].includes(cleaned)) {
      smokeNoteMap.set(row.day, cleaned);
    }
  }

  const foodMap = new Map<string, FoodLogRecord[]>();
  for (const row of foodRows || []) {
    const arr = foodMap.get(row.day) ?? [];
    arr.push({
      id: row.id,
      mealSlot: row.meal_slot,
      title: row.title,
      grams: Number(row.grams),
      calories: row.calories,
      proteinG: Number(row.protein_g),
      carbsG: Number(row.carbs_g),
      fatG: Number(row.fat_g),
      fiberG: Number(row.fiber_g),
      tkpiVerified: row.tkpi_verified,
      telegramFileId: row.telegram_file_id ?? undefined,
      source: row.source,
      notes: row.notes ?? undefined,
      loggedAt: new Date(row.logged_at).toISOString(),
    });
    foodMap.set(row.day, arr);
  }

  const sleepMap = new Map<string, { durationMin: number; bedtimeHhmm: string }>();
  for (const row of sleepRows || []) {
    sleepMap.set(row.day, {
      durationMin: row.duration_min ?? 0,
      bedtimeHhmm: row.bedtime_hhmm || "",
    });
  }

  const metricMap = new Map<
    string,
    { waterMl: number; weightKg: number | null; waistCm: number | null }
  >();
  for (const row of metricRows || []) {
    metricMap.set(row.day, {
      waterMl: Number(row.water_ml || 0),
      weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
      waistCm: row.waist_cm != null ? Number(row.waist_cm) : null,
    });
  }

  const workoutMap = new Map<string, { count: number; mins: number; kcal: number }>();
  for (const row of workoutRows || []) {
    workoutMap.set(row.day, {
      count: row.cnt,
      mins: row.mins,
      kcal: row.kcal,
    });
  }

  const checkinMap = new Map<string, boolean>();
  for (const row of checkinRows || []) {
    checkinMap.set(`${row.day}:${row.habit_slug}`, row.completed);
  }

  const incidentMap = new Map<string, string>();
  for (const row of incidentRows || []) {
    incidentMap.set(`${row.day}:${row.habit_slug}`, row.status);
  }

  const prayerMap = new Map<string, Partial<Record<PrayerStatusItem["name"], boolean>>>();
  for (const row of prayerRows || []) {
    const existing = prayerMap.get(row.day) ?? {};
    existing[row.prayer_name] = row.checked_in;
    prayerMap.set(row.day, existing);
  }

  const days: HealthHistoryDay[] = datesDesc.map((day) => {
    const meals = foodMap.get(day) ?? [];
    const caloriesIn = meals.reduce((acc, m) => acc + m.calories, 0);
    const proteinG = Math.round(meals.reduce((acc, m) => acc + m.proteinG, 0));
    const carbsG = Math.round(meals.reduce((acc, m) => acc + m.carbsG, 0));
    const fatG = Math.round(meals.reduce((acc, m) => acc + m.fatG, 0));
    const sleep = sleepMap.get(day);
    const metrics = metricMap.get(day);
    const workout = workoutMap.get(day);
    const dayPrayersMap = prayerMap.get(day) ?? {};
    const prayers = scheduleTemplate.length
      ? scheduleTemplate.map((p) => ({
          name: p.name,
          shortLabel: p.shortLabel,
          hhmm: p.hhmm,
          checkedIn: Boolean(dayPrayersMap[p.name]),
        }))
      : buildDefaultPrayers(dayPrayersMap);

    const babInc = incidentMap.get(`${day}:bab_no_hp`);
    const scrollInc = incidentMap.get(`${day}:scroll_under_30m`);

    const baseDay: Omit<HealthHistoryDay, "hasAnyData"> = {
      date: day,
      smokingCount: Math.max(0, smokeCountMap.get(day) ?? 0),
      smokingQuota,
      smokeNote: smokeNoteMap.get(day) ?? "",
      caloriesIn,
      proteinG,
      carbsG,
      fatG,
      meals,
      waterMl: metrics?.waterMl ?? 0,
      weightKg: metrics?.weightKg ?? null,
      waistCm: metrics?.waistCm ?? null,
      bedtimeHhmm: sleep?.bedtimeHhmm ?? "",
      sleepMinutes: sleep?.durationMin ?? 0,
      workoutMinutes: workout?.mins ?? 0,
      workoutCalories: workout?.kcal ?? 0,
      workoutCount: workout?.count ?? 0,
      habits: {
        morningWorkoutDone: Boolean(checkinMap.get(`${day}:morning_workout`)),
        babClean:
          babInc != null
            ? babInc === "clean_day"
            : Boolean(checkinMap.get(`${day}:bab_no_hp`)),
        scrollClean:
          scrollInc != null
            ? scrollInc === "clean_day"
            : Boolean(checkinMap.get(`${day}:scroll_under_30m`)),
        nightFaceWash: Boolean(checkinMap.get(`${day}:face_wash_night`)),
        nightBrushTeeth: Boolean(checkinMap.get(`${day}:brush_teeth_night`)),
        sleepNoHp: Boolean(checkinMap.get(`${day}:sleep_no_hp`)),
      },
      prayers,
    };

    return {
      ...baseDay,
      hasAnyData: hasDayAnyHealthData(baseDay),
    };
  });

  const baselineTdee =
    profileRows?.[0]?.target_kcal ?? DEMO_DASHBOARD_SNAPSHOT.calories.baselineTdee;

  return {
    endIsoDate,
    baselineTdee,
    smokingQuota,
    days,
    summary: computeHealthWeeklySummary(days),
  };
}

export async function saveHealthDayEdit(params: {
  userId: string;
  date: string;
  smokingCount: number;
  smokeNote?: string;
  waterMl?: number | null;
  weightKg?: number | null;
  waistCm?: number | null;
  bedtimeHhmm?: string;
  habits: HealthHistoryDay["habits"];
  prayers?: Array<{ name: PrayerStatusItem["name"]; checkedIn: boolean }>;
}): Promise<void> {
  const isoDate = normalizeWibIsoDate(params.date);
  const targetSmoke = Math.max(0, Math.round(params.smokingCount));
  const cleanNote = (params.smokeNote || "").trim().slice(0, 200);

  const existingRange = await getHealthRangeSummary({
    userId: params.userId,
    endDate: isoDate,
    daysCount: 1,
    isDemo: false,
  });
  const existingDay = existingRange.days[0];

  // 1. Reconcile smoking logs for target date without erasing intraday timestamps
  const currentSmokeRows = await queryRows<{ id: string; count_delta: number }>(
    `SELECT id, count_delta
     FROM health.smoking_logs
     WHERE user_id = $1
       AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date
     ORDER BY logged_at DESC`,
    [params.userId, isoDate]
  );
  const currentSmokeTotal = Math.max(
    0,
    (currentSmokeRows || []).reduce((acc, r) => acc + r.count_delta, 0)
  );
  if (targetSmoke === 0 && (currentSmokeRows || []).length > 0) {
    await queryRows(
      `DELETE FROM health.smoking_logs
       WHERE user_id = $1
         AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = $2::date`,
      [params.userId, isoDate]
    );
  } else {
    const diff = targetSmoke - currentSmokeTotal;
    if (diff !== 0) {
      await insertSmokingLogs({
        userId: params.userId,
        entries: [
          {
            countDelta: diff,
            triggerNote: cleanNote || "manual_edit",
            loggedAt: new Date(`${isoDate}T12:00:00+07:00`),
          },
        ],
      });
    } else if (
      targetSmoke > 0 &&
      cleanNote &&
      cleanNote !== (existingDay?.smokeNote ?? "") &&
      currentSmokeRows?.[0]?.id
    ) {
      await queryRows(
        `UPDATE health.smoking_logs SET trigger_note = $3 WHERE user_id = $1 AND id = $2`,
        [params.userId, currentSmokeRows[0].id, cleanNote]
      );
    }
  }

  // 2. Habits (checkin-only habits upsert when true or previously recorded)
  const checkinPairs: Array<[
    "morning_workout" | "face_wash_night" | "brush_teeth_night" | "sleep_no_hp",
    boolean,
    boolean
  ]> = [
    [
      "morning_workout",
      params.habits.morningWorkoutDone,
      existingDay?.habits.morningWorkoutDone ?? false,
    ],
    [
      "face_wash_night",
      params.habits.nightFaceWash,
      existingDay?.habits.nightFaceWash ?? false,
    ],
    [
      "brush_teeth_night",
      params.habits.nightBrushTeeth,
      existingDay?.habits.nightBrushTeeth ?? false,
    ],
    [
      "sleep_no_hp",
      params.habits.sleepNoHp,
      existingDay?.habits.sleepNoHp ?? false,
    ],
  ];
  for (const [action, nextVal, prevVal] of checkinPairs) {
    if (nextVal !== prevVal || nextVal) {
      await recordHabitCheckin({
        userId: params.userId,
        action,
        completed: nextVal,
        targetDate: isoDate,
        source: "history_edit",
      });
    }
  }

  if (params.habits.babClean !== (existingDay?.habits.babClean ?? false)) {
    await recordHabitIncidentStatus({
      userId: params.userId,
      habitSlug: "bab_no_hp",
      status: params.habits.babClean ? "clean_day" : "relapsed",
      occurredDate: isoDate,
      source: "history_edit",
    });
  }
  if (params.habits.scrollClean !== (existingDay?.habits.scrollClean ?? false)) {
    await recordHabitIncidentStatus({
      userId: params.userId,
      habitSlug: "scroll_under_30m",
      status: params.habits.scrollClean ? "clean_day" : "relapsed",
      occurredDate: isoDate,
      source: "history_edit",
    });
  }

  // 3. Bedtime / Sleep
  const bedtime = (params.bedtimeHhmm || "").trim();
  if (/^\d{2}:\d{2}$/.test(bedtime)) {
    const onTime = isBedtimeOnTime(bedtime);
    await upsertSleepLog({
      userId: params.userId,
      sleepDate: isoDate,
      bedtime: new Date(`${isoDate}T${bedtime}:00+07:00`),
      durationMin: Math.max(existingDay?.sleepMinutes ?? 0, onTime ? 420 : 360),
      onTime,
    });
  } else if (!bedtime && existingDay?.bedtimeHhmm) {
    await queryRows(
      `DELETE FROM health.sleep_logs WHERE user_id = $1 AND sleep_date = $2::date`,
      [params.userId, isoDate]
    );
  }

  // 4. Water & Body Metrics (preserve weight/waist on existing rows while updating water cleanly)
  const prevWater = existingDay?.waterMl ?? 0;
  const nextWater =
    params.waterMl != null && Number.isFinite(params.waterMl)
      ? Math.max(0, Math.round(params.waterMl))
      : prevWater;
  const weightChanged =
    params.weightKg != null &&
    Number.isFinite(params.weightKg) &&
    params.weightKg > 0 &&
    params.weightKg !== existingDay?.weightKg;
  const waistChanged =
    params.waistCm != null &&
    Number.isFinite(params.waistCm) &&
    params.waistCm > 0 &&
    params.waistCm !== existingDay?.waistCm;

  if (nextWater !== prevWater || weightChanged || waistChanged) {
    if (nextWater !== prevWater) {
      await queryRows(
        `UPDATE health.body_metrics SET water_ml = 0 WHERE user_id = $1 AND recorded_date = $2::date`,
        [params.userId, isoDate]
      );
    }
    if ((nextWater > 0 && nextWater !== prevWater) || weightChanged || waistChanged) {
      await recordBodyMetric({
        userId: params.userId,
        waterMl: nextWater !== prevWater ? nextWater : 0,
        weightKg: weightChanged ? params.weightKg ?? undefined : undefined,
        waistCm: waistChanged ? params.waistCm ?? undefined : undefined,
        targetDate: isoDate,
      });
    }
  }

  // 5. Prayers (only persist changed or checked items so untouched days stay clean)
  if (Array.isArray(params.prayers)) {
    const prevMap = new Map(
      (existingDay?.prayers || []).map((p) => [p.name, p.checkedIn])
    );
    for (const p of params.prayers) {
      const prev = prevMap.get(p.name) ?? false;
      if (p.checkedIn !== prev) {
        await togglePrayerCheckin({
          userId: params.userId,
          prayerName: p.name,
          checkedIn: p.checkedIn,
          targetDate: isoDate,
        });
      }
    }
  }
}

// ============================================================================
// Native Diablo Finance (shared Neon public.user_profiles + public.transactions)
// ============================================================================

async function readRawDiabloProfile(userId: string): Promise<Record<string, unknown>> {
  const rows = await queryRows<{ profile: Record<string, unknown> }>(
    `SELECT profile FROM public.user_profiles WHERE user_id = $1`,
    [userId]
  );
  if (rows?.[0]?.profile && typeof rows[0].profile === "object") {
    return { ...rows[0].profile };
  }
  const fallback = getDemoFinanceOverview();
  return {
    ownerName: "Alfin",
    monthlyIncome: fallback.monthlyIncome,
    paydayDate: fallback.paydayDate,
    wallets: fallback.wallets,
    fixedCosts: fallback.fixedCosts,
    debts: fallback.debts,
    savingsPots: fallback.savingsPots,
    installments: fallback.installments,
    wishlists: fallback.wishlists,
    paydayPlan: fallback.paydayPlan,
    paydayChecklist: fallback.paydayChecklist,
    agent: fallback.agent,
  };
}

function advanceDateStr(yyyyMmDd?: string, cycleMonths = 1, fallbackDueDay: number | null = null): string {
  const nowParts = getWibParts();
  let y = Number(nowParts.isoDate.slice(0, 4));
  let m = Number(nowParts.isoDate.slice(5, 7)) - 1;
  let d = fallbackDueDay || Number(nowParts.isoDate.slice(8, 10));

  if (/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd || "")) {
    const parts = yyyyMmDd!.split("-").map(Number);
    y = parts[0];
    m = parts[1] - 1;
    d = parts[2];
  }
  const next = new Date(Date.UTC(y, m + Math.max(1, cycleMonths), Math.min(28, d)));
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(next.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

function syncPotsWithWallets(wallets: DiabloWallet[], pots: DiabloSavingsPot[]): DiabloSavingsPot[] {
  if (!Array.isArray(wallets) || !Array.isArray(pots) || pots.length === 0) return pots;
  return pots.map((pot) => {
    const potLow = String(pot.name || "").toLowerCase();
    const matched = wallets.find((w) => {
      const wLow = w.name.toLowerCase();
      if (pot.walletId && pot.walletId === w.id) return true;
      if (w.id === "saqu_booster" && potLow.includes("booster")) return true;
      if (w.id === "saqu" && potLow.includes("saqu") && !potLow.includes("booster")) return true;
      if (w.id === "gotrade" && (potLow.includes("gotrade") || potLow.includes("darurat"))) return true;
      return wLow === potLow;
    });
    if (!matched) return pot;
    return { ...pot, saved: Math.max(0, Number(matched.balance) || 0), walletId: matched.id };
  });
}

async function resolveActivePeriodKey(
  userId: string,
  prof: Record<string, unknown>,
  now: Date = new Date()
): Promise<string> {
  const payday = Number(prof.paydayDate) || 25;
  const monthlyIncome = Number(prof.monthlyIncome) || 0;
  const incomeRows = await queryRows<{
    id: string;
    type: string;
    amount: string;
    item: string;
    created_at: Date;
  }>(
    `SELECT id, type, amount::text, item, created_at
     FROM public.transactions
     WHERE user_id = $1 AND type = 'income' AND created_at >= ($2::timestamptz - INTERVAL '45 days')`,
    [userId, now.toISOString()]
  ).catch(() => null);
  const recentIncomes: DiabloTransaction[] = (incomeRows || []).map((r) => ({
    id: r.id,
    type: "income",
    amount: Number(r.amount) || 0,
    item: r.item || "",
    category: "Pemasukan",
    intent: "INCOME",
    walletId: "",
    walletName: "",
    paymentMethod: "",
    notes: "",
    source: "",
    createdAt: new Date(r.created_at).toISOString(),
  }));
  return getEffectiveCycleBounds(now, payday, recentIncomes, monthlyIncome, now).key;
}

async function writeRawDiabloProfile(
  userId: string,
  profile: Record<string, unknown>
): Promise<void> {
  await queryRows(
    `INSERT INTO public.user_profiles (user_id, profile, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET profile = EXCLUDED.profile, updated_at = NOW()`,
    [userId, JSON.stringify(profile)]
  );
}

function adjustWalletBalance(
  wallets: DiabloWallet[],
  walletId: string,
  delta: number
): DiabloWallet[] {
  if (!walletId || !Number.isFinite(delta) || delta === 0) return wallets;
  return wallets.map((w) =>
    w.id === walletId
      ? { ...w, balance: Math.round((Number(w.balance) || 0) + delta) }
      : w
  );
}

export async function recordFinanceTransaction(params: {
  userId: string;
  text?: string;
  walletId?: string;
  type?: "expense" | "income";
  amount?: number;
  item?: string;
  category?: string;
  intent?: DiabloTransaction["intent"];
  paymentMethod?: string;
  notes?: string;
  source?: string;
  createdAt?: string | Date;
  timeKnown?: boolean;
  adjustWallet?: boolean;
  allowEmptyWallet?: boolean;
}): Promise<{
  ok: boolean;
  transaction?: DiabloTransaction;
  anomaly?: ReturnType<typeof findTransactionAnomaly>;
  reply: string;
}> {
  const prof = await readRawDiabloProfile(params.userId);
  const wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  const explicitWallet = params.walletId ? resolveDiabloWallet(wallets, params.walletId) : undefined;
  const defaultWallet =
    params.allowEmptyWallet && !params.walletId
      ? undefined
      : explicitWallet || wallets.find((w) => w.role === "daily" && !w.locked) || wallets[0];

  const parsed =
    params.text && !params.amount
      ? parseFinanceQuickText(params.text, wallets, params.walletId)
      : {
          type: params.type || ("expense" as const),
          amount: Math.round(Number(params.amount) || 0),
          item: (params.item || params.text || "Transaksi").trim(),
          category: params.category || (params.type === "income" ? "Pemasukan" : "Lainnya"),
          intent:
            params.intent ||
            (params.type === "income" ? ("INCOME" as const) : ("WANT" as const)),
          walletId: explicitWallet?.id || defaultWallet?.id || (params.allowEmptyWallet ? "" : "bni"),
          walletName: explicitWallet?.name || defaultWallet?.name || (params.allowEmptyWallet ? "" : "BNI"),
        };

  if (!parsed || parsed.amount <= 0) {
    return {
      ok: false,
      reply: "Nominal transaksi belum terbaca (contoh: 'kopi susu 22k pakai BNI').",
    };
  }

  const id = newId("tx");
  const parsedDate = params.createdAt ? new Date(params.createdAt) : new Date();
  const createdAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const timeKnown = params.timeKnown !== false;
  const paymentMethod = params.paymentMethod || parsed.walletName || "QRIS";
  let anomaly: ReturnType<typeof findTransactionAnomaly> = null;
  if (parsed.type === "expense") {
    const recentRows = await queryRows<{
      id: string;
      type: string;
      amount: string;
      item: string;
      wallet_name: string;
      created_at: Date;
    }>(
      `SELECT id, type, amount::text, item, wallet_name, created_at
       FROM public.transactions
       WHERE user_id = $1 AND type = 'expense' AND created_at >= NOW() - INTERVAL '2 hours'
       ORDER BY created_at DESC LIMIT 40`,
      [params.userId]
    ).catch(() => null);
    const mappedRecent: DiabloTransaction[] = (recentRows || []).map((r) => ({
      id: r.id,
      type: "expense",
      amount: Number(r.amount) || 0,
      item: r.item || "",
      category: "",
      intent: "WANT",
      walletId: "",
      walletName: r.wallet_name || "-",
      paymentMethod: r.wallet_name || "-",
      notes: "",
      source: "",
      timeKnown: true,
      createdAt: new Date(r.created_at).toISOString(),
    }));
    anomaly = findTransactionAnomaly(mappedRecent, {
      id,
      type: parsed.type,
      amount: parsed.amount,
      item: parsed.item,
      createdAt: createdAt.toISOString(),
    });
  }

  await queryRows(
    `INSERT INTO public.transactions
       (id, user_id, type, amount, item, category, intent, wallet_id, wallet_name, payment_method, notes, source, time_known, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      id,
      params.userId,
      parsed.type,
      parsed.amount,
      parsed.item,
      parsed.category,
      parsed.intent,
      parsed.walletId,
      parsed.walletName,
      paymentMethod,
      params.notes || "",
      params.source || "ciel_web",
      timeKnown,
      createdAt,
    ]
  );

  if (params.adjustWallet !== false && parsed.walletId) {
    const delta = parsed.type === "income" ? parsed.amount : -parsed.amount;
    const nextWallets = adjustWalletBalance(wallets, parsed.walletId, delta);
    const pots = (Array.isArray(prof.savingsPots) ? prof.savingsPots : []) as DiabloSavingsPot[];
    await writeRawDiabloProfile(params.userId, {
      ...prof,
      wallets: nextWallets,
      savingsPots: syncPotsWithWallets(nextWallets, pots),
    });
  }

  const tx: DiabloTransaction = {
    id,
    type: parsed.type,
    amount: parsed.amount,
    item: parsed.item,
    category: parsed.category,
    intent: parsed.intent,
    walletId: parsed.walletId,
    walletName: parsed.walletName,
    paymentMethod,
    notes: params.notes || "",
    source: params.source || "ciel_web",
    timeKnown,
    createdAt: createdAt.toISOString(),
  };

  return {
    ok: true,
    transaction: tx,
    anomaly,
    reply:
      `${parsed.type === "income" ? "+" : "-"}Rp ${parsed.amount.toLocaleString("id-ID")} · ${parsed.item} (${parsed.walletName || paymentMethod}) dicatat ke Ciel Finance.` +
      (anomaly
        ? `\n⚠️ Anomali: "${anomaly.item}" Rp ${anomaly.amount.toLocaleString("id-ID")} sudah tercatat ${anomaly.hourLabel} WIB (${anomaly.walletName}). Jika dobel, hapus di Riwayat.`
        : ""),
  };
}

export async function deleteFinanceTransaction(
  userId: string,
  txId: string
): Promise<{ ok: boolean; reply: string }> {
  const rows = await queryRows<{
    id: string;
    type: string;
    amount: string;
    wallet_id: string;
    item: string;
  }>(
    `DELETE FROM public.transactions WHERE user_id = $1 AND id = $2
     RETURNING id, type, amount::text, wallet_id, item`,
    [userId, txId]
  );
  const removed = rows?.[0];
  if (!removed) {
    return { ok: false, reply: "Transaksi tidak ditemukan." };
  }
  const amt = Number(removed.amount) || 0;
  const restoreDelta = removed.type === "income" ? -amt : amt;
  const prof = await readRawDiabloProfile(userId);
  const wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  await writeRawDiabloProfile(userId, {
    ...prof,
    wallets: adjustWalletBalance(wallets, removed.wallet_id, restoreDelta),
  });
  return { ok: true, reply: `Transaksi "${removed.item}" dihapus & saldo dompet dikembalikan.` };
}

export async function updateFinanceTransaction(params: {
  userId: string;
  txId: string;
  walletId?: string;
  intent?: DiabloTransaction["intent"];
  amount?: number;
  item?: string;
  category?: string;
  notes?: string;
  createdAt?: string | Date;
  timeKnown?: boolean;
  adjustWallet?: boolean;
}): Promise<{ ok: boolean; reply: string; transaction?: DiabloTransaction }> {
  const rows = await queryRows<{
    id: string;
    type: string;
    amount: string;
    item: string;
    category: string;
    wallet_id: string;
    wallet_name: string;
    payment_method: string;
    notes: string;
    source: string;
    time_known: boolean;
    created_at: Date;
    intent: DiabloTransaction["intent"];
  }>(
    `SELECT id, type, amount::text, item, category, wallet_id, wallet_name, payment_method, notes, source, time_known, created_at, intent
     FROM public.transactions WHERE user_id = $1 AND id = $2`,
    [params.userId, params.txId]
  );
  const current = rows?.[0];
  if (!current) return { ok: false, reply: "Transaksi tidak ditemukan." };

  const prof = await readRawDiabloProfile(params.userId);
  let wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  let nextWalletId = current.wallet_id;
  let nextWalletName = current.wallet_name;
  const oldAmount = Number(current.amount) || 0;
  const nextAmount =
    params.amount !== undefined && Number(params.amount) > 0
      ? Math.round(Number(params.amount))
      : oldAmount;

  let walletsChanged = false;
  if (params.walletId && params.walletId !== current.wallet_id) {
    const targetW = resolveDiabloWallet(wallets, params.walletId);
    if (targetW) {
      if (params.adjustWallet !== false) {
        const undoOld = current.type === "income" ? -oldAmount : oldAmount;
        const applyNew = current.type === "income" ? nextAmount : -nextAmount;
        wallets = adjustWalletBalance(wallets, current.wallet_id, undoOld);
        wallets = adjustWalletBalance(wallets, targetW.id, applyNew);
        walletsChanged = true;
      }
      nextWalletId = targetW.id;
      nextWalletName = targetW.name;
    }
  } else if (nextAmount !== oldAmount && current.wallet_id && params.adjustWallet !== false) {
    const diff = oldAmount - nextAmount;
    const walletDelta = current.type === "income" ? -diff : diff;
    wallets = adjustWalletBalance(wallets, current.wallet_id, walletDelta);
    walletsChanged = true;
  }

  if (walletsChanged) {
    const pots = (Array.isArray(prof.savingsPots) ? prof.savingsPots : []) as DiabloSavingsPot[];
    await writeRawDiabloProfile(params.userId, {
      ...prof,
      wallets,
      savingsPots: syncPotsWithWallets(wallets, pots),
    });
  }

  const ORDER: DiabloTransaction["intent"][] = ["NEED", "WANT", "GIFT", "ASSET"];
  let nextIntent = current.intent;
  if (params.intent) {
    nextIntent = params.intent;
  } else if (
    !params.walletId &&
    params.amount === undefined &&
    params.category === undefined &&
    params.notes === undefined &&
    params.createdAt === undefined &&
    params.timeKnown === undefined &&
    current.type !== "income"
  ) {
    const idx = ORDER.indexOf(current.intent);
    nextIntent = ORDER[(idx + 1) % ORDER.length];
  }

  const nextItem = params.item !== undefined ? params.item.trim().slice(0, 80) || current.item : current.item;
  const nextCategory = params.category !== undefined ? params.category.trim().slice(0, 40) || current.category : current.category;
  const nextNotes = params.notes !== undefined ? params.notes.trim().slice(0, 200) : current.notes;
  const nextTimeKnown = params.timeKnown !== undefined ? params.timeKnown : current.time_known !== false;
  const nextCreatedAt = params.createdAt ? new Date(params.createdAt) : new Date(current.created_at);
  const safeCreatedAt = Number.isNaN(nextCreatedAt.getTime()) ? new Date(current.created_at) : nextCreatedAt;
  const nextPayMethod = nextWalletName || current.payment_method || "QRIS";

  await queryRows(
    `UPDATE public.transactions
     SET wallet_id = $3, wallet_name = $4, payment_method = $5, intent = $6, amount = $7, item = $8,
         category = $9, notes = $10, time_known = $11, created_at = $12
     WHERE user_id = $1 AND id = $2`,
    [
      params.userId,
      params.txId,
      nextWalletId,
      nextWalletName,
      nextPayMethod,
      nextIntent,
      nextAmount,
      nextItem,
      nextCategory,
      nextNotes,
      nextTimeKnown,
      safeCreatedAt,
    ]
  );

  return {
    ok: true,
    reply: "Transaksi diperbarui.",
    transaction: {
      id: current.id,
      type: current.type === "income" ? "income" : "expense",
      amount: nextAmount,
      item: nextItem,
      category: nextCategory,
      intent: nextIntent,
      walletId: nextWalletId,
      walletName: nextWalletName,
      paymentMethod: nextPayMethod,
      notes: nextNotes,
      source: current.source,
      timeKnown: nextTimeKnown,
      createdAt: safeCreatedAt.toISOString(),
    },
  };
}

export async function moveFinanceTransactionDate(params: {
  userId: string;
  txId: string;
  date?: string;
  time?: string;
  createdAt?: string;
}): Promise<{ ok: boolean; reply: string }> {
  const rows = await queryRows<{
    id: string;
    item: string;
    created_at: Date;
  }>(
    `SELECT id, item, created_at FROM public.transactions WHERE user_id = $1 AND id = $2`,
    [params.userId, params.txId]
  );
  const current = rows?.[0];
  if (!current) return { ok: false, reply: "Transaksi tidak ditemukan." };

  let nextDate: Date | null = null;
  if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date.trim())) {
    const [y, m, d] = params.date.trim().split("-").map(Number);
    const curWib = toWibParts(current.created_at || Date.now());
    let hh = curWib.hour;
    let mm = curWib.minute;
    if (params.time && /^\d{1,2}:\d{2}$/.test(params.time.trim())) {
      const [th, tm] = params.time.trim().split(":").map(Number);
      hh = Math.min(23, Math.max(0, th));
      mm = Math.min(59, Math.max(0, tm));
    }
    nextDate = fromWib(y, m - 1, d, hh, mm);
  } else if (params.createdAt) {
    const parsed = new Date(params.createdAt);
    if (!Number.isNaN(parsed.getTime())) nextDate = parsed;
  }

  if (!nextDate || Number.isNaN(nextDate.getTime())) {
    return { ok: false, reply: "Tanggal target tidak valid (YYYY-MM-DD)." };
  }

  await queryRows(
    `UPDATE public.transactions
     SET created_at = $3, time_known = TRUE
     WHERE user_id = $1 AND id = $2`,
    [params.userId, params.txId, nextDate]
  );

  const nextWib = toWibParts(nextDate);
  const label = `${String(nextWib.date).padStart(2, "0")}/${String(nextWib.month + 1).padStart(2, "0")}/${nextWib.year} ${String(nextWib.hour).padStart(2, "0")}:${String(nextWib.minute).padStart(2, "0")} WIB`;
  return { ok: true, reply: `Waktu "${current.item}" dipindah ke ${label}.` };
}

export async function mutateFinanceProfile(
  userId: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; reply: string }> {
  const action = String(payload.action || "");
  const prof = await readRawDiabloProfile(userId);
  const wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  const fixedCosts = (Array.isArray(prof.fixedCosts) ? prof.fixedCosts : []) as DiabloFixedCost[];
  const debts = (Array.isArray(prof.debts) ? prof.debts : []) as DiabloDebt[];
  const savingsPots = (Array.isArray(prof.savingsPots) ? prof.savingsPots : []) as DiabloSavingsPot[];
  const installments = (Array.isArray(prof.installments) ? prof.installments : []) as DiabloInstallment[];
  const wishlists = (Array.isArray(prof.wishlists) ? prof.wishlists : []) as DiabloWishlist[];
  const paydayPlan = (Array.isArray(prof.paydayPlan) ? prof.paydayPlan : []) as DiabloPaydayPlanItem[];
  const fmtRp = (n: number) => `${n < 0 ? "-" : ""}Rp ${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;

  if (action === "update_wallets") {
    const nextWallets = Array.isArray(payload.wallets) ? (payload.wallets as DiabloWallet[]) : wallets;
    await writeRawDiabloProfile(userId, {
      ...prof,
      wallets: nextWallets,
      savingsPots: syncPotsWithWallets(nextWallets, savingsPots),
    });
    return { ok: true, reply: "Daftar sumber dana diperbarui." };
  }

  if (action === "transfer_wallet") {
    const amt = Math.round(Number(payload.amount) || 0);
    if (amt <= 0) return { ok: false, reply: "Nominal transfer harus lebih dari 0." };
    const fromW = resolveDiabloWallet(wallets, String(payload.fromWalletId || ""));
    const toW = resolveDiabloWallet(wallets, String(payload.toWalletId || ""));
    if (!fromW || !toW || fromW.id === toW.id) {
      return { ok: false, reply: "Dompet asal dan tujuan tidak valid atau sama." };
    }
    let nextWallets = adjustWalletBalance(wallets, fromW.id, -amt);
    nextWallets = adjustWalletBalance(nextWallets, toW.id, amt);
    await writeRawDiabloProfile(userId, {
      ...prof,
      wallets: nextWallets,
      savingsPots: syncPotsWithWallets(nextWallets, savingsPots),
    });
    return { ok: true, reply: `Berhasil pindah ${fmtRp(amt)} (${fromW.name} -> ${toW.name}).` };
  }

  if (action === "audit_apply") {
    const items = Array.isArray(payload.items)
      ? (payload.items as Array<{ walletId: string; actual: number }>)
      : [];
    const map = new Map(items.map((it) => [String(it.walletId), Math.round(Number(it.actual) || 0)]));
    let totalDiff = 0;
    const nextWallets = wallets.map((w) => {
      if (!map.has(w.id)) return w;
      const actual = map.get(w.id)!;
      totalDiff += actual - (Number(w.balance) || 0);
      return { ...w, balance: actual };
    });
    const now = new Date();
    const nowIso = now.toISOString();
    const wib = toWibParts(now);
    const dateKey = `${wib.year}-${String(wib.month + 1).padStart(2, "0")}-${String(wib.date).padStart(2, "0")}`;
    const periodKey = await resolveActivePeriodKey(userId, prof, now);
    const dailyGross = nextWallets.filter((w) => w.role === "daily").reduce((a, w) => a + (Number(w.balance) || 0), 0);
    const savingTotal = nextWallets.filter((w) => w.role === "saving").reduce((a, w) => a + (Number(w.balance) || 0), 0);
    const creditDebt = nextWallets.filter((w) => w.role === "credit").reduce((a, w) => a + Math.abs(Math.min(0, Number(w.balance) || 0)), 0);
    const emergencyTotal = nextWallets.filter((w) => w.locked || w.role === "emergency").reduce((a, w) => a + (Number(w.balance) || 0), 0);
    const liquidTotal = dailyGross + savingTotal - creditDebt;
    const openDebts = debts.filter((d) => d.status !== "paid");
    const netDebtPosition =
      openDebts.filter((d) => d.type === "piutang").reduce((a, d) => a + (Number(d.amount) || 0), 0) -
      openDebts.filter((d) => d.type === "utang").reduce((a, d) => a + (Number(d.amount) || 0), 0);
    const prevSnapshots = Array.isArray(prof.auditSnapshots) ? (prof.auditSnapshots as Record<string, unknown>[]) : [];
    const nextSnapshot = {
      id: newId("aud"),
      dateKey,
      periodKey,
      totalDiff,
      liquidTotal,
      netWorthTotal: liquidTotal + emergencyTotal,
      netDebtPosition,
      createdAt: nowIso,
    };

    await writeRawDiabloProfile(userId, {
      ...prof,
      wallets: nextWallets,
      savingsPots: syncPotsWithWallets(nextWallets, savingsPots),
      pendingAuditAdjustment: null,
      lastAuditAt: nowIso,
      auditSnapshots: [...prevSnapshots, nextSnapshot].slice(-24),
    });
    return { ok: true, reply: "Audit saldo diterapkan & waktu sinkron tercatat." };
  }

  if (action === "record_mid_audit") {
    const overview = await getFinanceOverview(userId, false);
    const periodKey = typeof payload.period === "string" && payload.period ? payload.period : null;
    const audit = computeMidMonthAudit(overview, overview.transactions, periodKey);
    const prevSnapshots = Array.isArray(prof.auditSnapshots) ? (prof.auditSnapshots as Record<string, unknown>[]) : [];
    const entry = {
      id: newId("mid"),
      dateKey: audit.todayKey,
      periodKey: audit.period.key,
      totalDiff: audit.integrity.lastSnapshot?.totalDiff ?? 0,
      rokokTotal: audit.rokokAudit.total,
      wantsTotal: audit.wantSimulation.currentWantsTotal,
      liquidTotal: audit.wallets.liquidTotal,
      netWorthTotal: audit.wallets.netWorthTotal,
      netDebtPosition: audit.obligations.netDebtPosition,
      createdAt: new Date().toISOString(),
    };
    await writeRawDiabloProfile(userId, {
      ...prof,
      lastMidMonthReportPeriod: audit.period.key || prof.lastMidMonthReportPeriod,
      auditSnapshots: [...prevSnapshots, entry].slice(-24),
    });
    return { ok: true, reply: `Snapshot Mid-Month Audit ${audit.period.shortLabel} tersimpan.` };
  }

  if (action === "pay_bill") {
    const billId = String(payload.billId || "");
    const fc = fixedCosts.find((c) => c.id === billId);
    if (!fc) return { ok: false, reply: "Tagihan tidak ditemukan." };
    const payAmount =
      payload.amount !== undefined && Number(payload.amount) > 0
        ? Math.round(Number(payload.amount))
        : fc.isSinkingFund && (fc.cycleMonths || 1) > 1
          ? Math.round(fc.amount * fc.cycleMonths)
          : Math.round(fc.amount);
    const nextDueDate = advanceDateStr(fc.nextDueDate, fc.cycleMonths || 1, fc.dueDay);
    const nextFixed = fixedCosts.map((c) =>
      c.id === fc.id ? { ...c, nextDueDate, lastPaidAt: new Date().toISOString() } : c
    );
    await writeRawDiabloProfile(userId, { ...prof, fixedCosts: nextFixed });
    if (payload.logTx !== false && payAmount > 0 && payload.walletId) {
      const w = resolveDiabloWallet(wallets, String(payload.walletId));
      if (w) {
        await recordFinanceTransaction({
          userId,
          type: "expense",
          amount: payAmount,
          item: `Bayar ${fc.name.split("(")[0].trim()}`,
          category: "Tagihan",
          intent: "NEED",
          walletId: w.id,
          source: "bill-pay",
        });
      }
    }
    return { ok: true, reply: `Tagihan "${fc.name.split("(")[0].trim()}" dibayar ${fmtRp(payAmount)}.` };
  }

  if (action === "update_pots") {
    const nextPots = Array.isArray(payload.pots) ? (payload.pots as DiabloSavingsPot[]) : savingsPots;
    await writeRawDiabloProfile(userId, { ...prof, savingsPots: nextPots });
    return { ok: true, reply: "Pos tabungan diperbarui." };
  }

  if (action === "topup_pot" || action === "add_to_pot") {
    const potId = String(payload.potId || "");
    const potName = String(payload.name || "").toLowerCase();
    const amount = Math.max(0, Math.round(Number(payload.amount) || 0));
    if (amount <= 0) return { ok: false, reply: "Nominal top-up pos tidak valid." };
    const targetPot = savingsPots.find((p) => p.id === potId || (potName && p.name.toLowerCase() === potName));
    if (!targetPot) return { ok: false, reply: "Pos tabungan tidak ditemukan." };
    const nextPots = savingsPots.map((p) =>
      p.id === targetPot.id ? { ...p, saved: (Number(p.saved) || 0) + amount } : p
    );
    const nextWallets = targetPot.walletId
      ? adjustWalletBalance(wallets, targetPot.walletId, amount)
      : wallets;
    await writeRawDiabloProfile(userId, { ...prof, savingsPots: nextPots, wallets: nextWallets });
    return { ok: true, reply: `Pos "${targetPot.name}" ditambah +${fmtRp(amount)}.` };
  }

  if (action === "add_pot") {
    const name = String(payload.name || "").trim();
    const target = Math.max(0, Math.round(Number(payload.target) || 1000000));
    const saved = Math.max(0, Math.round(Number(payload.saved) || 0));
    const monthly = Math.max(0, Math.round(Number(payload.monthly) || 0));
    if (!name) return { ok: false, reply: "Nama pos wajib diisi." };
    const newPot: DiabloSavingsPot = { id: newId("pot"), name, target, monthly, saved };
    await writeRawDiabloProfile(userId, { ...prof, savingsPots: [...savingsPots, newPot] });
    return { ok: true, reply: `Pos tabungan "${name}" dibuat.` };
  }

  if (action === "settle_debt") {
    const debtId = String(payload.debtId || "");
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return { ok: false, reply: "Catatan utang/piutang tidak ditemukan." };
    if (debt.status === "paid") return { ok: false, reply: "Catatan ini sudah dilunasi." };

    const prevAmount = Number(debt.amount) || 0;
    const finalAmount = Number(payload.amount) > 0 ? Math.round(Number(payload.amount)) : prevAmount;
    const wallet = payload.walletId ? resolveDiabloWallet(wallets, String(payload.walletId)) : undefined;
    const isPartial = prevAmount > 0 && finalAmount > 0 && finalAmount < prevAmount;
    const nowIso = new Date().toISOString();

    const nextDebts = debts.map((d) => {
      if (d.id !== debt.id) return d;
      if (isPartial) {
        const remaining = prevAmount - finalAmount;
        const stepNote = `− Bayar ${fmtRp(finalAmount)}`;
        const nextNote = d.note ? `${d.note} ${stepNote}` : `${fmtRp(prevAmount)} ${stepNote}`;
        return { ...d, amount: remaining, note: nextNote };
      }
      return {
        ...d,
        status: "paid" as const,
        paidAt: nowIso,
        ...(finalAmount > 0 ? { amount: finalAmount } : {}),
        ...(wallet ? { targetWalletId: wallet.id } : {}),
      };
    });
    await writeRawDiabloProfile(userId, { ...prof, debts: nextDebts });

    if (payload.logTx !== false && finalAmount > 0 && (wallet || !payload.walletId)) {
      const isPiutang = debt.type === "piutang";
      await recordFinanceTransaction({
        userId,
        type: isPiutang ? "income" : "expense",
        amount: finalAmount,
        item: isPartial
          ? isPiutang
            ? `Cicil piutang ${debt.person}`
            : `Cicil utang ${debt.person}`
          : isPiutang
            ? `Pelunasan piutang ${debt.person}`
            : `Bayar utang ${debt.person}`,
        category: isPiutang ? "Pemasukan" : "Tagihan",
        intent: isPiutang ? "INCOME" : "NEED",
        walletId: wallet?.id,
        notes: debt.note || "",
        source: "web-debt",
      });
    }
    return {
      ok: true,
      reply: isPartial
        ? `Cicilan ${debt.person} ${fmtRp(finalAmount)} dicatat.`
        : `Utang/piutang ${debt.person} ditandai lunas.`,
    };
  }

  if (action === "add_debt") {
    const person = String(payload.person || "").trim();
    const rawAmt = payload.amount;
    const amount = rawAmt === null || rawAmt === undefined || rawAmt === "" || Number(rawAmt) <= 0
      ? null
      : Math.round(Number(rawAmt));
    const type = payload.type === "piutang" ? "piutang" : "utang";
    if (!person) return { ok: false, reply: "Nama wajib diisi." };
    const nextDebt: DiabloDebt = {
      id: newId("debt"),
      type,
      person,
      amount,
      note: String(payload.note || "").trim().slice(0, 300),
      status: "open",
      createdAt: new Date().toISOString(),
      paidAt: null,
    };
    await writeRawDiabloProfile(userId, { ...prof, debts: [nextDebt, ...debts] });
    return { ok: true, reply: `${type === "piutang" ? "Piutang" : "Utang"} ${person} dicatat.` };
  }

  if (action === "delete_debt") {
    const debtId = String(payload.debtId || "");
    await writeRawDiabloProfile(userId, { ...prof, debts: debts.filter((d) => d.id !== debtId) });
    return { ok: true, reply: "Catatan utang/piutang dihapus." };
  }

  if (action === "adjust_debt") {
    const debtId = String(payload.debtId || "");
    const cleanDelta = Math.round(Number(payload.delta) || 0);
    const found = debts.find((d) => d.id === debtId && d.status !== "paid");
    if (!found || cleanDelta === 0) {
      return { ok: false, reply: "Utang/piutang atau nominal penyesuaian tidak valid." };
    }
    const prevAmount = Number(found.amount) || 0;
    const nextSigned = prevAmount + cleanDelta;
    const sign = cleanDelta < 0 ? "−" : "+";
    const cleanReason = String(payload.reason || "").trim();
    const stepText = `${sign} ${fmtRp(Math.abs(cleanDelta))}${cleanReason ? ` (${cleanReason})` : ""}`;
    const baseNote = found.note ? `${found.note} ${stepText}` : `${fmtRp(prevAmount)} ${stepText}`;
    const nowIso = new Date().toISOString();

    const nextDebts = debts.map((d) => {
      if (d.id !== debtId) return d;
      if (nextSigned === 0) {
        return { ...d, status: "paid" as const, paidAt: nowIso, note: `${baseNote} = Impas (Rp 0)` };
      }
      if (nextSigned > 0) {
        return { ...d, amount: nextSigned, note: baseNote };
      }
      const nextType = d.type === "piutang" ? ("utang" as const) : ("piutang" as const);
      const prevLabel = d.type === "piutang" ? "Piutang" : "Utang";
      const nextLabel = nextType === "piutang" ? "Piutang" : "Utang";
      const nextNote = `${prevLabel} ${fmtRp(prevAmount)}${d.note ? ` (${d.note})` : ""} ${stepText} → Sisa ${nextLabel} ${fmtRp(Math.abs(nextSigned))}`;
      return { ...d, type: nextType, amount: Math.abs(nextSigned), note: nextNote };
    });
    await writeRawDiabloProfile(userId, { ...prof, debts: nextDebts });
    return { ok: true, reply: `Nominal ${found.person} disesuaikan.` };
  }

  if (action === "simplify_debts") {
    const groups = new Map<string, number[]>();
    debts.forEach((d, idx) => {
      if (d.status === "paid" || d.amount === null || Number(d.amount) <= 0) return;
      const key = String(d.person || "").toLowerCase().trim();
      if (!key) return;
      const arr = groups.get(key) || [];
      arr.push(idx);
      groups.set(key, arr);
    });
    const nextDebts = debts.map((d) => ({ ...d }));
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const indices of groups.values()) {
      const piutangIdx = indices.filter((i) => nextDebts[i].type === "piutang");
      const utangIdx = indices.filter((i) => nextDebts[i].type === "utang");
      const hasBoth = piutangIdx.length > 0 && utangIdx.length > 0;
      if (!hasBoth && indices.length <= 1) continue;
      changed = true;
      const piutangs = piutangIdx.map((i) => nextDebts[i]);
      const utangs = utangIdx.map((i) => nextDebts[i]);
      const totalP = piutangs.reduce((a, d) => a + Number(d.amount), 0);
      const totalU = utangs.reduce((a, d) => a + Number(d.amount), 0);
      const net = totalP - totalU;
      if (net > 0) {
        const keep = piutangIdx[0];
        nextDebts[keep].amount = net;
        nextDebts[keep].note = hasBoth
          ? `Piutang ${fmtRp(totalP)} − Utang ${fmtRp(totalU)}`
          : piutangs.map((d) => `${fmtRp(Number(d.amount))}${d.note ? ` (${d.note})` : ""}`).join(" + ");
        for (const i of indices) {
          if (i === keep) continue;
          nextDebts[i].status = "paid";
          nextDebts[i].paidAt = nowIso;
        }
      } else if (net < 0) {
        const keep = utangIdx[0];
        nextDebts[keep].amount = Math.abs(net);
        nextDebts[keep].note = hasBoth
          ? `Utang ${fmtRp(totalU)} − Piutang ${fmtRp(totalP)}`
          : utangs.map((d) => `${fmtRp(Number(d.amount))}${d.note ? ` (${d.note})` : ""}`).join(" + ");
        for (const i of indices) {
          if (i === keep) continue;
          nextDebts[i].status = "paid";
          nextDebts[i].paidAt = nowIso;
        }
      } else {
        for (const i of indices) {
          nextDebts[i].status = "paid";
          nextDebts[i].paidAt = nowIso;
          nextDebts[i].note = `Impas (${fmtRp(totalP)} − ${fmtRp(totalU)} = Rp 0)`;
        }
      }
    }
    if (changed) {
      await writeRawDiabloProfile(userId, { ...prof, debts: nextDebts });
    }
    return { ok: true, reply: changed ? "Utang & piutang disederhanakan." : "Tidak ada catatan yang perlu disederhanakan." };
  }

  if (action === "add_installment") {
    const person = String(payload.person || payload.label || "").trim();
    const totalAmount = Math.max(0, Math.round(Number(payload.totalAmount) || 0));
    const monthlyAmount = Math.max(1, Math.round(Number(payload.monthlyAmount) || 0));
    const dueDay = Math.min(28, Math.max(1, Math.round(Number(payload.dueDay) || 27)));
    const totalMonths = Math.max(
      1,
      Math.round(Number(payload.totalMonths) || (monthlyAmount > 0 && totalAmount > 0 ? Math.ceil(totalAmount / monthlyAmount) : 6))
    );
    if (!person || totalAmount <= 0) return { ok: false, reply: "Nama & total cicilan wajib diisi." };
    const nextInst: DiabloInstallment = {
      id: newId("inst"),
      person,
      label: String(payload.label || `Cicilan ${person}`),
      totalAmount,
      monthlyAmount: monthlyAmount || Math.round(totalAmount / totalMonths),
      paidAmount: 0,
      paidCount: 0,
      totalMonths,
      dueDay,
      nextDueDate: advanceDateStr(undefined, 0, dueDay),
      targetWalletId: String(payload.targetWalletId || ""),
      note: String(payload.note || "").trim().slice(0, 300),
      status: "active",
      history: [],
      createdAt: new Date().toISOString(),
    };
    await writeRawDiabloProfile(userId, { ...prof, installments: [nextInst, ...installments] });
    return { ok: true, reply: `Cicilan "${nextInst.label}" ditambahkan.` };
  }

  if (action === "update_installment") {
    const instId = String(payload.installmentId || "");
    const patch = (payload.patch || {}) as Record<string, unknown>;
    const nextList = installments.map((it) => {
      if (it.id !== instId) return it;
      const totalAmount = patch.totalAmount !== undefined ? Math.round(Number(patch.totalAmount) || 0) : it.totalAmount;
      const monthlyAmount = patch.monthlyAmount !== undefined ? Math.round(Number(patch.monthlyAmount) || 0) : it.monthlyAmount;
      const totalMonths = patch.totalMonths !== undefined ? Math.max(1, Math.round(Number(patch.totalMonths) || 1)) : it.totalMonths;
      const dueDay = patch.dueDay !== undefined ? Math.min(28, Math.max(1, Math.round(Number(patch.dueDay) || 27))) : it.dueDay;
      return {
        ...it,
        ...(patch.person !== undefined ? { person: String(patch.person).trim() || it.person } : {}),
        ...(patch.label !== undefined ? { label: String(patch.label).trim() || it.label } : {}),
        totalAmount,
        monthlyAmount,
        totalMonths,
        dueDay,
        ...(patch.targetWalletId !== undefined ? { targetWalletId: String(patch.targetWalletId || "") } : {}),
        ...(patch.note !== undefined ? { note: String(patch.note || "").trim().slice(0, 300) } : {}),
      };
    });
    await writeRawDiabloProfile(userId, { ...prof, installments: nextList });
    return { ok: true, reply: "Cicilan berjangka diperbarui." };
  }

  if (action === "delete_installment") {
    const instId = String(payload.installmentId || "");
    await writeRawDiabloProfile(userId, {
      ...prof,
      installments: installments.filter((it) => it.id !== instId),
    });
    return { ok: true, reply: "Cicilan berjangka dihapus." };
  }

  if (action === "pay_installment") {
    const instId = String(payload.installmentId || "");
    const found = installments.find((i) => i.id === instId);
    if (!found) return { ok: false, reply: "Cicilan tidak ditemukan." };
    const remaining = Math.max(0, found.totalAmount - found.paidAmount);
    const payAmt = Number(payload.amount) > 0 ? Math.round(Number(payload.amount)) : Math.min(remaining, found.monthlyAmount || remaining);
    if (payAmt <= 0) return { ok: false, reply: "Nominal cicilan tidak valid." };
    const wallet = payload.walletId
      ? resolveDiabloWallet(wallets, String(payload.walletId))
      : found.targetWalletId
        ? resolveDiabloWallet(wallets, found.targetWalletId)
        : undefined;
    const nowIso = new Date().toISOString();
    const nextPaidAmount = Math.min(found.totalAmount, found.paidAmount + payAmt);
    const nextPaidCount = found.paidCount + 1;
    const isDone = found.totalAmount > 0 && nextPaidAmount >= found.totalAmount;
    const nextDueDate = isDone ? found.nextDueDate : advanceDateStr(found.nextDueDate, 1, found.dueDay);

    const nextInsts = installments.map((i) => {
      if (i.id !== instId) return i;
      return {
        ...i,
        paidCount: nextPaidCount,
        paidAmount: nextPaidAmount,
        nextDueDate,
        status: isDone ? "paid" : "active",
        paidAt: isDone ? nowIso : null,
        history: [
          ...(i.history || []),
          { paidAt: nowIso, amount: payAmt, walletId: wallet?.id || found.targetWalletId || "", note: String(payload.note || "") },
        ].slice(-36),
      };
    });
    await writeRawDiabloProfile(userId, { ...prof, installments: nextInsts });

    if (wallet && payAmt > 0) {
      if (payload.logTx !== false) {
        await recordFinanceTransaction({
          userId,
          type: "income",
          amount: payAmt,
          item: `${found.label || `Cicilan ${found.person}`} (${nextPaidCount}/${found.totalMonths})`,
          category: "Pemasukan",
          intent: "INCOME",
          walletId: wallet.id,
          notes: String(payload.note || found.note || ""),
          source: "web-installment",
        });
      } else {
        const nextWallets = adjustWalletBalance(wallets, wallet.id, payAmt);
        const latestProf = await readRawDiabloProfile(userId);
        await writeRawDiabloProfile(userId, { ...latestProf, wallets: nextWallets });
      }
    }
    return { ok: true, reply: `Cicilan ${found.label || found.person} diterima ${fmtRp(payAmt)}.` };
  }

  if (action === "add_wishlist") {
    const name = String(payload.name || "").trim();
    const price = Math.max(0, Math.round(Number(payload.price) || 0));
    const saved = Math.max(0, Math.round(Number(payload.saved) || 0));
    const priority = String(payload.priority || "medium");
    if (!name) return { ok: false, reply: "Nama barang wishlist wajib diisi." };
    const nextItem: DiabloWishlist = {
      id: newId("wish"),
      name,
      price,
      saved,
      url: String(payload.url || "").trim().slice(0, 300),
      priority,
      status: "planned",
      note: String(payload.note || "").trim().slice(0, 200),
      createdAt: new Date().toISOString(),
      boughtAt: null,
    };
    await writeRawDiabloProfile(userId, { ...prof, wishlists: [nextItem, ...wishlists] });
    return { ok: true, reply: `Wishlist "${name}" ditambahkan.` };
  }

  if (action === "update_wishlist") {
    const wid = String(payload.wishlistId || "");
    const patch = (payload.patch || {}) as Record<string, unknown>;
    const nextWish = wishlists.map((w) => {
      if (w.id !== wid) return w;
      return {
        ...w,
        ...(patch.name !== undefined ? { name: String(patch.name).trim() || w.name } : {}),
        ...(patch.price !== undefined ? { price: Math.max(0, Math.round(Number(patch.price) || 0)) } : {}),
        ...(patch.saved !== undefined ? { saved: Math.max(0, Math.round(Number(patch.saved) || 0)) } : {}),
        ...(patch.url !== undefined ? { url: String(patch.url || "").trim().slice(0, 300) } : {}),
        ...(patch.priority !== undefined ? { priority: String(patch.priority) } : {}),
        ...(patch.note !== undefined ? { note: String(patch.note || "").trim().slice(0, 200) } : {}),
      };
    });
    await writeRawDiabloProfile(userId, { ...prof, wishlists: nextWish });
    return { ok: true, reply: "Wishlist diperbarui." };
  }

  if (action === "delete_wishlist") {
    const wid = String(payload.wishlistId || "");
    await writeRawDiabloProfile(userId, {
      ...prof,
      wishlists: wishlists.filter((w) => w.id !== wid),
    });
    return { ok: true, reply: "Item wishlist dihapus." };
  }

  if (action === "topup_wishlist" || action === "buy_wishlist") {
    const wid = String(payload.wishlistId || "");
    const item = wishlists.find((w) => w.id === wid);
    if (!item) return { ok: false, reply: "Wishlist tidak ditemukan." };
    const payAmt = payload.amount !== undefined && Number(payload.amount) > 0
      ? Math.round(Number(payload.amount))
      : item.price;
    const nowIso = new Date().toISOString();
    const nextWish = wishlists.map((w) => {
      if (w.id !== wid) return w;
      if (action === "buy_wishlist") {
        return { ...w, saved: w.price, status: "bought", boughtAt: w.boughtAt || nowIso };
      }
      return { ...w, saved: Math.min(w.price || payAmt, (Number(w.saved) || 0) + payAmt) };
    });
    await writeRawDiabloProfile(userId, { ...prof, wishlists: nextWish });
    if (action === "buy_wishlist") {
      if (payload.logTx !== false && payAmt > 0 && payload.walletId) {
        await recordFinanceTransaction({
          userId,
          type: "expense",
          amount: payAmt,
          item: item.name,
          category: "Belanja & Barang",
          intent: "WANT",
          walletId: String(payload.walletId),
          notes: item.url ? `Wishlist (${item.url})` : "Wishlist",
          source: "wishlist-buy",
        });
      }
      return { ok: true, reply: `Wishlist "${item.name}" dibeli!` };
    }
    return { ok: true, reply: `Dana wishlist "${item.name}" ditambah +${fmtRp(payAmt)}.` };
  }

  if (action === "save_payday_plan") {
    const items = Array.isArray(payload.items) ? (payload.items as DiabloPaydayPlanItem[]) : [];
    await writeRawDiabloProfile(userId, { ...prof, paydayPlan: items });
    return { ok: true, reply: "Template alokasi gajian tersimpan." };
  }

  if (action === "complete_payday_step") {
    const stepId = String(payload.stepId || "");
    const applyWallet = payload.applyWallet !== false;
    const periodKey = await resolveActivePeriodKey(userId, prof);
    const defaultDailyId = wallets.find((w) => w.role === "daily" && !w.locked)?.id || "bni";

    if (stepId.startsWith("auto_credit_")) {
      const creditId = stepId.replace("auto_credit_", "");
      const creditW = wallets.find((w) => w.id === creditId && w.role === "credit" && w.balance < 0);
      if (creditW && applyWallet) {
        await mutateFinanceProfile(userId, {
          action: "transfer_wallet",
          fromWalletId: defaultDailyId,
          toWalletId: creditW.id,
          amount: Math.abs(Math.round(creditW.balance)),
        });
      }
      return { ok: true, reply: "Tagihan PayLater diselesaikan." };
    }

    const step = paydayPlan.find((it) => it.id === stepId);
    if (!step) return { ok: false, reply: "Item checklist tidak ditemukan." };
    if (applyWallet) {
      if (step.type === "transfer" && step.fromWalletId && step.toWalletId && step.amount > 0) {
        const res = await mutateFinanceProfile(userId, {
          action: "transfer_wallet",
          fromWalletId: step.fromWalletId,
          toWalletId: step.toWalletId,
          amount: step.amount,
        });
        if (!res.ok) return res;
      } else if (step.type === "bill" && step.billId) {
        await mutateFinanceProfile(userId, {
          action: "pay_bill",
          billId: step.billId,
          walletId: step.fromWalletId || defaultDailyId,
          amount: step.amount,
          logTx: true,
        });
      }
    }
    const latestProf = await readRawDiabloProfile(userId);
    const raw = (latestProf.paydayChecklist as { periodKey?: string; doneIds?: string[] }) || {};
    const prevIds = raw.periodKey === periodKey && Array.isArray(raw.doneIds) ? raw.doneIds : [];
    const nextDone = prevIds.includes(stepId) ? prevIds : [...prevIds, stepId];
    await writeRawDiabloProfile(userId, { ...latestProf, paydayChecklist: { periodKey, doneIds: nextDone } });
    return { ok: true, reply: `"${step.label}" ditandai selesai.` };
  }

  if (action === "uncheck_payday_step") {
    const stepId = String(payload.stepId || "");
    const periodKey = await resolveActivePeriodKey(userId, prof);
    const raw = (prof.paydayChecklist as { periodKey?: string; doneIds?: string[] }) || {};
    const prevIds = raw.periodKey === periodKey && Array.isArray(raw.doneIds) ? raw.doneIds : [];
    await writeRawDiabloProfile(userId, {
      ...prof,
      paydayChecklist: { periodKey, doneIds: prevIds.filter((x) => x !== stepId) },
    });
    return { ok: true, reply: "Checklist dibatalkan." };
  }

  if (action === "toggle_payday_step") {
    const stepId = String(payload.stepId || "");
    const raw = (prof.paydayChecklist as { periodKey?: string; doneIds?: string[] }) || {};
    const periodKey = await resolveActivePeriodKey(userId, prof);
    const prevIds = raw.periodKey === periodKey && Array.isArray(raw.doneIds) ? raw.doneIds : [];
    const exists = prevIds.includes(stepId);
    const nextDone = exists ? prevIds.filter((x) => x !== stepId) : [...prevIds, stepId];
    await writeRawDiabloProfile(userId, {
      ...prof,
      paydayChecklist: { periodKey, doneIds: nextDone },
    });
    return { ok: true, reply: exists ? "Checklist dibatalkan." : "Langkah gajian ditandai selesai." };
  }

  if (action === "update_profile" || action === "update_settings") {
    const patch = (payload.profile && typeof payload.profile === "object" ? payload.profile : payload) as Record<string, unknown>;
    const monthlyIncome = Number(patch.monthlyIncome);
    const paydayDate = Number(patch.paydayDate);
    const ownerName = typeof patch.ownerName === "string" ? patch.ownerName.trim() : undefined;
    const nextFixed = Array.isArray(patch.fixedCosts) ? (patch.fixedCosts as DiabloFixedCost[]) : fixedCosts;
    const nextAgent = patch.agent !== undefined ? normalizeAgent(patch.agent) : prof.agent;
    await writeRawDiabloProfile(userId, {
      ...prof,
      ...(Number.isFinite(monthlyIncome) && monthlyIncome >= 0 ? { monthlyIncome: Math.round(monthlyIncome) } : {}),
      ...(Number.isFinite(paydayDate) && paydayDate >= 1 && paydayDate <= 28 ? { paydayDate: Math.round(paydayDate) } : {}),
      ...(ownerName !== undefined ? { ownerName } : {}),
      ...(nextAgent ? { agent: nextAgent } : {}),
      fixedCosts: nextFixed,
      wallets,
    });
    return { ok: true, reply: "Pengaturan pundi-pundi dan personalisasi agen berhasil disimpan." };
  }

  if (action === "add_fixed_cost") {
    const name = String(payload.name || "").trim();
    const amount = Math.max(0, Math.round(Number(payload.amount) || 0));
    const dueDay = Number(payload.dueDay) || 10;
    const cycleMonths = Number(payload.cycleMonths) || 1;
    if (!name || amount <= 0) return { ok: false, reply: "Nama & nominal tagihan wajib diisi." };
    const nextCost: DiabloFixedCost = {
      id: newId("fc"),
      name,
      amount,
      dueDay: Math.min(31, Math.max(1, Math.round(dueDay))),
      cycleMonths: Math.min(12, Math.max(1, Math.round(cycleMonths))),
      isSinkingFund: cycleMonths > 1,
    };
    await writeRawDiabloProfile(userId, { ...prof, fixedCosts: [...fixedCosts, nextCost] });
    return { ok: true, reply: `Tagihan "${name}" ditambahkan.` };
  }

  if (action === "delete_fixed_cost") {
    const costId = String(payload.costId || "");
    await writeRawDiabloProfile(userId, {
      ...prof,
      fixedCosts: fixedCosts.filter((c) => c.id !== costId),
    });
    return { ok: true, reply: "Tagihan tetap dihapus." };
  }

  return { ok: false, reply: `Aksi finance tidak dikenal: ${action}` };
}

// ============================================================================
// Saved Meals, Workouts, Learning Logs, Tasks/Agendas Delete & Onboarding Habits
// ============================================================================

export async function listSavedMeals(
  userId: string,
  isDemo: boolean
): Promise<SavedMealRecord[]> {
  if (isDemo || !isNeonConfigured()) {
    return DEMO_DASHBOARD_SNAPSHOT.savedMeals;
  }
  const rows = await queryRows<{
    id: string;
    title: string;
    calories: number;
    protein_g: string;
    carbs_g: string;
    fat_g: string;
    fiber_g: string;
    use_count: number;
  }>(
    `SELECT id, title, calories, protein_g::text, carbs_g::text, fat_g::text, fiber_g::text, use_count
     FROM health.saved_meals WHERE user_id = $1 ORDER BY use_count DESC, created_at DESC LIMIT 24`,
    [userId]
  );
  return (rows || []).map((r) => ({
    id: r.id,
    title: r.title,
    calories: r.calories,
    proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g),
    fatG: Number(r.fat_g),
    fiberG: Number(r.fiber_g),
    useCount: r.use_count,
  }));
}

export async function createSavedMeal(params: {
  userId: string;
  title: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}): Promise<SavedMealRecord> {
  const id = newId("sm");
  await queryRows(
    `INSERT INTO health.saved_meals (id, user_id, title, calories, protein_g, carbs_g, fat_g, fiber_g, use_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,1)`,
    [
      id,
      params.userId,
      params.title,
      Math.round(params.calories),
      params.proteinG,
      params.carbsG,
      params.fatG,
      params.fiberG,
    ]
  );
  return {
    id,
    title: params.title,
    calories: Math.round(params.calories),
    proteinG: params.proteinG,
    carbsG: params.carbsG,
    fatG: params.fatG,
    fiberG: params.fiberG,
    useCount: 1,
  };
}

export async function deleteSavedMeal(userId: string, mealId: string): Promise<void> {
  await queryRows(
    `DELETE FROM health.saved_meals WHERE user_id = $1 AND id = $2`,
    [userId, mealId]
  );
}

export async function logSavedMeal(params: {
  userId: string;
  savedMealId: string;
  mealSlot?: FoodLogRecord["mealSlot"];
}): Promise<FoodLogRecord | null> {
  const rows = await queryRows<{
    id: string;
    title: string;
    calories: number;
    protein_g: string;
    carbs_g: string;
    fat_g: string;
    fiber_g: string;
  }>(
    `SELECT id, title, calories, protein_g::text, carbs_g::text, fat_g::text, fiber_g::text
     FROM health.saved_meals WHERE user_id = $1 AND id = $2`,
    [params.userId, params.savedMealId]
  );
  const m = rows?.[0];
  if (!m) return null;
  await queryRows(
    `UPDATE health.saved_meals SET use_count = use_count + 1 WHERE user_id = $1 AND id = $2`,
    [params.userId, params.savedMealId]
  );
  return insertFoodLog({
    userId: params.userId,
    mealSlot: params.mealSlot || "lunch",
    title: m.title,
    grams: 300,
    calories: m.calories,
    proteinG: Number(m.protein_g),
    carbsG: Number(m.carbs_g),
    fatG: Number(m.fat_g),
    fiberG: Number(m.fiber_g),
    source: "saved_meal",
  });
}

export async function listWorkouts(userId: string, isDemo: boolean) {
  if (isDemo || !isNeonConfigured()) {
    return [
      {
        id: "demo_wo_1",
        sportType: "Run",
        title: "Lari Pagi · Outdoor Run",
        durationSec: 1874,
        distanceKm: 5.2,
        avgHr: 152,
        caloriesBurned: 320,
        startedAt: new Date().toISOString(),
        source: "strava",
      },
    ];
  }
  const rows = await queryRows<{
    id: string;
    sport_type: string;
    title: string;
    duration_sec: number;
    distance_m: string;
    avg_hr: number | null;
    calories_burned: number;
    started_at: Date;
    source: string;
  }>(
    `SELECT id, sport_type, title, duration_sec, distance_m::text, avg_hr, calories_burned, started_at, source
     FROM health.workout_logs WHERE user_id = $1 ORDER BY started_at DESC LIMIT 15`,
    [userId]
  );
  return (rows || []).map((r) => ({
    id: r.id,
    sportType: r.sport_type,
    title: r.title || r.sport_type,
    durationSec: r.duration_sec,
    distanceKm: Number((Number(r.distance_m) / 1000).toFixed(2)),
    avgHr: r.avg_hr,
    caloriesBurned: r.calories_burned,
    startedAt: new Date(r.started_at).toISOString(),
    source: r.source,
  }));
}

export async function insertWorkoutLog(params: {
  userId: string;
  source?: string;
  externalId?: string;
  sportType: string;
  title: string;
  durationSec: number;
  distanceM: number;
  avgHr?: number | null;
  caloriesBurned: number;
  startedAt?: Date;
}) {
  if (params.externalId) {
    const existing = await queryRows<{ id: string }>(
      `SELECT id FROM health.workout_logs WHERE user_id = $1 AND external_id = $2`,
      [params.userId, params.externalId]
    );
    if (existing && existing.length > 0) {
      return { id: existing[0].id, duplicate: true };
    }
  }
  const id = newId("wo");
  await queryRows(
    `INSERT INTO health.workout_logs
       (id, user_id, source, external_id, sport_type, title, duration_sec, distance_m, avg_hr, calories_burned, started_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      id,
      params.userId,
      params.source || "manual",
      params.externalId || "",
      params.sportType || "Run",
      params.title || params.sportType || "Workout",
      Math.max(0, Math.round(params.durationSec)),
      Math.max(0, Number(params.distanceM)),
      params.avgHr ?? null,
      Math.max(0, Math.round(params.caloriesBurned)),
      params.startedAt || new Date(),
    ]
  );
  return { id, duplicate: false };
}

let learningFoldersTableReady = false;

async function ensureLearningFoldersTable(): Promise<void> {
  if (learningFoldersTableReady) return;
  await queryRows(
    `CREATE TABLE IF NOT EXISTS life.learning_folders (
       user_id TEXT PRIMARY KEY,
       folders JSONB NOT NULL DEFAULT '[]'::jsonb,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
     )`
  );
  learningFoldersTableReady = true;
}

export async function listLearnFolders(
  userId: string,
  isDemo: boolean
): Promise<LearnFolder[]> {
  if (isDemo || !isNeonConfigured()) {
    return getDefaultLearnFolders();
  }
  await ensureLearningFoldersTable();
  const rows = await queryRows<{ folders: unknown }>(
    `SELECT folders FROM life.learning_folders WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  if (!rows || rows.length === 0) {
    return getDefaultLearnFolders();
  }
  return sanitizeLearnFolders(rows[0].folders);
}

export async function saveLearnFolders(
  userId: string,
  folders: LearnFolder[]
): Promise<LearnFolder[]> {
  const clean = sanitizeLearnFolders(folders);
  await ensureLearningFoldersTable();
  await queryRows(
    `INSERT INTO life.learning_folders (user_id, folders, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET folders = EXCLUDED.folders,
         updated_at = NOW()`,
    [userId, JSON.stringify(clean)]
  );
  return clean;
}

let focusSessionsTableReady = false;

async function ensureFocusSessionsTable(): Promise<void> {
  if (focusSessionsTableReady) return;
  await queryRows(
    `CREATE TABLE IF NOT EXISTS life.focus_sessions (
       id TEXT NOT NULL,
       user_id TEXT NOT NULL,
       mode TEXT NOT NULL DEFAULT 'focus',
       planned_min INT NOT NULL DEFAULT 25,
       actual_min INT NOT NULL DEFAULT 0,
       status TEXT NOT NULL DEFAULT 'completed',
       linked_type TEXT NOT NULL DEFAULT 'free',
       linked_id TEXT NOT NULL DEFAULT '',
       label TEXT NOT NULL DEFAULT '',
       started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       PRIMARY KEY (user_id, id)
     )`
  );
  await queryRows(
    `CREATE INDEX IF NOT EXISTS idx_life_focus_sessions_user_time
       ON life.focus_sessions (user_id, ended_at DESC)`
  );
  focusSessionsTableReady = true;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export async function insertFocusSession(params: {
  userId: string;
  mode: PomodoroMode;
  plannedMin: number;
  actualMin: number;
  status: "completed" | "cancelled";
  linkedType: PomodoroLinkType;
  linkedId?: string;
  label?: string;
  startedAt: string;
  endedAt: string;
}): Promise<FocusSessionRecord> {
  await ensureFocusSessionsTable();
  const id = newId("pomo");
  const linkedId = (params.linkedId || "").trim().slice(0, 120);
  const label = (params.label || "").trim().slice(0, 140);
  await queryRows(
    `INSERT INTO life.focus_sessions
       (id, user_id, mode, planned_min, actual_min, status, linked_type, linked_id, label, started_at, ended_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)`,
    [
      id,
      params.userId,
      params.mode,
      params.plannedMin,
      params.actualMin,
      params.status,
      params.linkedType,
      linkedId,
      label,
      params.startedAt,
      params.endedAt,
    ]
  );
  return {
    id,
    mode: params.mode,
    plannedMin: params.plannedMin,
    actualMin: params.actualMin,
    status: params.status,
    linkedType: params.linkedType,
    linkedId,
    label,
    startedAt: params.startedAt,
    endedAt: params.endedAt,
  };
}

export async function getFocusSummaryAndRecent(
  userId: string,
  isDemo: boolean,
  limit = 8
): Promise<{ summary: FocusSummary; recent: FocusSessionRecord[] }> {
  if (isDemo || !isNeonConfigured()) {
    return {
      summary: DEMO_DASHBOARD_SNAPSHOT.focus || {
        sessionsToday: 2,
        minutesToday: 50,
        sessions7d: 9,
        minutes7d: 250,
      },
      recent: DEMO_FOCUS_SESSIONS.slice(0, limit),
    };
  }
  await ensureFocusSessionsTable();
  const { isoDate } = getWibParts();
  const start7d = shiftIsoDate(isoDate, -6);

  const [statRows, recentRows] = await Promise.all([
    queryRows<{
      mode: string;
      actual_min: number;
      status: string;
      wib_date: string;
    }>(
      `SELECT mode, actual_min, status,
              to_char((ended_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS wib_date
       FROM life.focus_sessions
       WHERE user_id = $1
         AND (ended_at AT TIME ZONE 'Asia/Jakarta')::date >= $2::date
       ORDER BY ended_at DESC`,
      [userId, start7d]
    ),
    queryRows<{
      id: string;
      mode: PomodoroMode;
      planned_min: number;
      actual_min: number;
      status: "completed" | "cancelled";
      linked_type: PomodoroLinkType;
      linked_id: string;
      label: string;
      started_at: Date;
      ended_at: Date;
    }>(
      `SELECT id, mode, planned_min, actual_min, status, linked_type, linked_id, label, started_at, ended_at
       FROM life.focus_sessions
       WHERE user_id = $1
       ORDER BY ended_at DESC
       LIMIT $2`,
      [userId, Math.max(1, Math.min(30, limit))]
    ),
  ]);

  const summary = summarizeFocusSessions(
    (statRows || []).map((r) => ({
      mode: r.mode,
      actualMin: Number(r.actual_min) || 0,
      status: r.status,
      wibDate: r.wib_date,
    })),
    isoDate,
    start7d
  );

  const recent: FocusSessionRecord[] = (recentRows || []).map((r) => ({
    id: r.id,
    mode: r.mode,
    plannedMin: Number(r.planned_min) || 25,
    actualMin: Number(r.actual_min) || 0,
    status: r.status,
    linkedType: r.linked_type,
    linkedId: r.linked_id || "",
    label: r.label || "",
    startedAt: new Date(r.started_at).toISOString(),
    endedAt: new Date(r.ended_at).toISOString(),
  }));

  return { summary, recent };
}

export async function listBestQuizScoresByCourse(
  userId: string,
  isDemo: boolean
): Promise<Record<string, Record<string, number>>> {
  if (isDemo || !isNeonConfigured()) {
    return { "react-web-apps": { "2.6": 100 } };
  }
  const rows = await queryRows<{
    course_slug: string;
    quiz_id: string;
    best_score: number;
  }>(
    `SELECT course_slug, quiz_id, MAX(score_pct)::int AS best_score
     FROM life.quiz_attempts
     WHERE user_id = $1
     GROUP BY course_slug, quiz_id`,
    [userId]
  );
  const grouped: Record<string, Record<string, number>> = {};
  for (const r of rows || []) {
    if (!grouped[r.course_slug]) grouped[r.course_slug] = {};
    grouped[r.course_slug][r.quiz_id] = Number(r.best_score || 0);
  }
  return grouped;
}

export async function listCompletedModules(
  userId: string,
  courseSlug: string,
  isDemo: boolean
): Promise<string[]> {
  if (isDemo || !isNeonConfigured()) {
    return courseSlug === "react-web-apps" ? ["2.1"] : [];
  }
  const rows = await queryRows<{ module_id: string }>(
    `SELECT module_id FROM life.learning_logs
     WHERE user_id = $1 AND course_slug = $2 AND completed = TRUE`,
    [userId, courseSlug]
  );
  return (rows || []).map((r) => r.module_id);
}

export async function listCompletedModulesByCourse(
  userId: string,
  isDemo: boolean
): Promise<Record<string, string[]>> {
  if (isDemo || !isNeonConfigured()) {
    return { "react-web-apps": ["2.1"] };
  }
  const rows = await queryRows<{ course_slug: string; module_id: string }>(
    `SELECT course_slug, module_id FROM life.learning_logs
     WHERE user_id = $1 AND completed = TRUE`,
    [userId]
  );
  const grouped: Record<string, string[]> = {};
  for (const r of rows || []) {
    if (!grouped[r.course_slug]) grouped[r.course_slug] = [];
    grouped[r.course_slug].push(r.module_id);
  }
  return grouped;
}

export async function setModuleCompleted(params: {
  userId: string;
  courseSlug: string;
  moduleId: string;
  completed: boolean;
  dueDate?: string | null;
}): Promise<void> {
  await queryRows(
    `INSERT INTO life.learning_logs (id, user_id, course_slug, module_id, completed, due_date, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6::date, CASE WHEN $5 THEN NOW() ELSE NULL END)
     ON CONFLICT (user_id, course_slug, module_id) DO UPDATE
     SET completed = EXCLUDED.completed,
         completed_at = CASE WHEN EXCLUDED.completed THEN NOW() ELSE NULL END`,
    [
      newId("ll"),
      params.userId,
      params.courseSlug,
      params.moduleId,
      params.completed,
      params.dueDate || null,
    ]
  );
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  await queryRows(
    `DELETE FROM life.tasks WHERE user_id = $1 AND id = $2`,
    [userId, taskId]
  );
}

export async function deleteAgendaEvent(userId: string, agendaId: string): Promise<void> {
  await queryRows(
    `DELETE FROM life.agenda_events WHERE user_id = $1 AND id = $2`,
    [userId, agendaId]
  );
}

export async function saveOnboardingHabits(params: {
  userId: string;
  displayName?: string;
  smokingQuota?: number;
  babTargetDays?: number;
  scrollLimitMin?: number;
  sleepTargetTime?: string;
}): Promise<void> {
  if (params.displayName?.trim()) {
    await queryRows(
      `UPDATE life.users SET display_name = $2, updated_at = NOW() WHERE user_id = $1`,
      [params.userId, params.displayName.trim().slice(0, 50)]
    );
  }
  const habits: Array<{ slug: string; title: string; mode: string; target: number; unit: string }> = [
    {
      slug: "smoking_tapering",
      title: "Tapering Rokok",
      mode: "quota",
      target: Math.max(0, Math.round(params.smokingQuota ?? 4)),
      unit: "batang/hari",
    },
    {
      slug: "bab_no_hp",
      title: "BAB Tanpa Bawa HP",
      mode: "tapering",
      target: Math.min(7, Math.max(1, Math.round(params.babTargetDays ?? 5))),
      unit: "hari/minggu",
    },
    {
      slug: "scroll_under_30m",
      title: `Stop Doomscroll < ${params.scrollLimitMin ?? 30} Menit`,
      mode: "tapering",
      target: 5,
      unit: "hari/minggu",
    },
    {
      slug: "sleep_target",
      title: `Tidur Sebelum ${params.sleepTargetTime || "22:30"} WIB`,
      mode: "awareness",
      target: 7,
      unit: "jam/malam",
    },
  ];
  for (const h of habits) {
    await queryRows(
      `INSERT INTO health.bad_habits (id, user_id, slug, title, mode, target_value, target_unit, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)
       ON CONFLICT (user_id, slug) DO UPDATE
       SET title = EXCLUDED.title, target_value = EXCLUDED.target_value, active = TRUE`,
      [newId("bh"), params.userId, h.slug, h.title, h.mode, h.target, h.unit]
    );
  }
}

export interface StoredCustomCourseBundle {
  catalog: import("@/lib/learn").LearnCatalogEntry;
  course: import("@/lib/learn").LearnCourseDetail;
  files: Record<string, string>;
}

const CUSTOM_COURSE_SENTINEL = "__custom_course__";

export async function listCustomCourseBundles(
  userId: string,
  isDemo: boolean
): Promise<StoredCustomCourseBundle[]> {
  if (isDemo || !isNeonConfigured()) return [];
  const rows = await queryRows<{ content_md: string }>(
    `SELECT content_md FROM life.learning_notes
     WHERE user_id = $1 AND course_slug = $2
     ORDER BY updated_at DESC`,
    [userId, CUSTOM_COURSE_SENTINEL]
  );
  const result: StoredCustomCourseBundle[] = [];
  for (const r of rows || []) {
    try {
      const parsed = JSON.parse(r.content_md) as StoredCustomCourseBundle;
      if (parsed?.catalog?.slug && parsed?.course?.tracks) {
        result.push(parsed);
      }
    } catch {
      // Skip malformed bundle
    }
  }
  return result;
}

export async function getCustomCourseBundle(
  userId: string,
  slug: string,
  isDemo: boolean
): Promise<StoredCustomCourseBundle | null> {
  if (isDemo || !isNeonConfigured()) return null;
  const rows = await queryRows<{ content_md: string }>(
    `SELECT content_md FROM life.learning_notes
     WHERE user_id = $1 AND course_slug = $2 AND module_id = $3
     LIMIT 1`,
    [userId, CUSTOM_COURSE_SENTINEL, slug]
  );
  const raw = rows?.[0]?.content_md;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredCustomCourseBundle;
  } catch {
    return null;
  }
}

export async function saveCustomCourseBundle(
  userId: string,
  bundle: StoredCustomCourseBundle
): Promise<void> {
  await queryRows(
    `INSERT INTO life.learning_notes
       (id, user_id, course_slug, module_id, title, content_md, panel_mode, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'right', NOW())
     ON CONFLICT (user_id, course_slug, module_id) DO UPDATE
     SET title = EXCLUDED.title,
         content_md = EXCLUDED.content_md,
         updated_at = NOW()`,
    [
      newId("cc"),
      userId,
      CUSTOM_COURSE_SENTINEL,
      bundle.catalog.slug,
      bundle.catalog.title,
      JSON.stringify(bundle),
    ]
  );
}

// ============================================================================
// Finance Telegram Bot & Cron Helpers (shared Neon public.*)
// ============================================================================

export interface FinancePendingTxItem {
  id?: string;
  type: "expense" | "income";
  amount: number;
  item: string;
  category: string;
  intent: DiabloTransaction["intent"];
  walletId: string;
  walletName?: string;
  paymentMethod?: string;
  createdAt: string;
  timeKnown: boolean;
  notes?: string;
  source?: string;
}

export interface FinancePendingTransfer {
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  note?: string;
}

export interface FinanceBotMeta {
  pendingPastExpense: {
    items: FinancePendingTxItem[];
    settleDebtId?: string | null;
    partialDebtSettlement?: { debtId: string; payAmount: number; reason?: string } | null;
    debtSettlements?: Array<{ debtId: string; isPartial?: boolean; payAmount?: number; reason?: string }>;
    payBillId?: string | null;
    pendingAuditBalances?: Array<{ walletId: string; actualBalance: number }>;
    createdAt: string;
  } | null;
  pendingWalletSelection: {
    mode?: string;
    items: FinancePendingTxItem[];
    transfers?: FinancePendingTransfer[];
    settleDebtId?: string | null;
    partialDebtSettlement?: { debtId: string; payAmount: number; reason?: string } | null;
    debtSettlements?: Array<{ debtId: string; isPartial?: boolean; payAmount?: number; reason?: string }>;
    payBillId?: string | null;
    pendingAuditBalances?: Array<{ walletId: string; actualBalance: number }>;
    createdAt: string;
  } | null;
  pendingAuditAdjustment: {
    items: Array<{ walletId: string; walletName: string; actual: number }>;
    createdAt: string;
  } | null;
  recentChat: Array<{ role: "user" | "assistant"; text: string; at: string }>;
  lastReminderDate: string;
  lastCycleReportPeriod: string;
  lastMidMonthPromptDate: string;
  lastMidMonthReportPeriod: string;
  telegramName: string;
}

export async function getFinanceBotMeta(userId: string): Promise<FinanceBotMeta> {
  const prof = await readRawDiabloProfile(userId);
  return {
    pendingPastExpense: (prof.pendingPastExpense as FinanceBotMeta["pendingPastExpense"]) || null,
    pendingWalletSelection: (prof.pendingWalletSelection as FinanceBotMeta["pendingWalletSelection"]) || null,
    pendingAuditAdjustment: (prof.pendingAuditAdjustment as FinanceBotMeta["pendingAuditAdjustment"]) || null,
    recentChat: Array.isArray(prof.recentChat)
      ? (prof.recentChat as FinanceBotMeta["recentChat"]).slice(-8)
      : [],
    lastReminderDate: String(prof.lastReminderDate || ""),
    lastCycleReportPeriod: String(prof.lastCycleReportPeriod || ""),
    lastMidMonthPromptDate: String(prof.lastMidMonthPromptDate || ""),
    lastMidMonthReportPeriod: String(prof.lastMidMonthReportPeriod || ""),
    telegramName: String(prof.telegramName || ""),
  };
}

export async function patchFinanceBotMeta(
  userId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const prof = await readRawDiabloProfile(userId);
  await writeRawDiabloProfile(userId, { ...prof, ...patch });
}

export async function appendFinanceChatHistory(
  userId: string,
  userText: string,
  assistantText = ""
): Promise<void> {
  const u = String(userText || "").trim().slice(0, 280);
  const a = String(assistantText || "").trim().slice(0, 280);
  if (!u && !a) return;
  const prof = await readRawDiabloProfile(userId);
  const prev = Array.isArray(prof.recentChat)
    ? (prof.recentChat as FinanceBotMeta["recentChat"])
    : [];
  const now = new Date().toISOString();
  const next = [...prev];
  if (u) next.push({ role: "user", text: u, at: now });
  if (a) next.push({ role: "assistant", text: a, at: now });
  await writeRawDiabloProfile(userId, { ...prof, recentChat: next.slice(-8) });
}

export async function listFinanceUserIds(): Promise<string[]> {
  if (!isNeonConfigured()) return [];
  const rows = await queryRows<{ user_id: string }>(
    `SELECT user_id FROM public.user_profiles ORDER BY user_id`
  ).catch(() => null);
  return (rows || []).map((r) => String(r.user_id)).filter(Boolean);
}

export async function addFinanceAdvisorHistory(
  userId: string,
  entry: { question: string; reply: string; verdict: string }
): Promise<void> {
  await queryRows(
    `INSERT INTO public.advisor_history (id, user_id, question, reply, verdict, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())`,
    [newId("adv"), userId, entry.question, entry.reply, entry.verdict]
  );
}

export async function undoLastFinanceTransaction(
  userId: string
): Promise<DiabloTransaction | null> {
  const rows = await queryRows<{
    id: string;
    type: string;
    amount: string;
    item: string;
    category: string;
    intent: DiabloTransaction["intent"];
    wallet_id: string;
    wallet_name: string;
    payment_method: string;
    notes: string;
    source: string;
    time_known: boolean;
    created_at: Date;
  }>(
    `SELECT id, type, amount::text, item, category, intent, wallet_id, wallet_name,
            payment_method, notes, source, time_known, created_at
     FROM public.transactions
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId]
  );
  const r = rows?.[0];
  if (!r) return null;
  await deleteFinanceTransaction(userId, r.id);
  return {
    id: r.id,
    type: r.type === "income" ? "income" : "expense",
    amount: Number(r.amount) || 0,
    item: r.item || "",
    category: r.category || "Lainnya",
    intent: r.intent || "WANT",
    walletId: r.wallet_id || "",
    walletName: r.wallet_name || "",
    paymentMethod: r.payment_method || "QRIS",
    notes: r.notes || "",
    source: r.source || "telegram",
    timeKnown: r.time_known !== false,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function clearFinanceUserData(userId: string): Promise<void> {
  await queryRows(`DELETE FROM public.transactions WHERE user_id = $1`, [userId]);
  await queryRows(`DELETE FROM public.advisor_history WHERE user_id = $1`, [userId]);
  await writeRawDiabloProfile(userId, {
    ownerName: "",
    monthlyIncome: 0,
    paydayDate: 25,
    wallets: [],
    fixedCosts: [],
    debts: [],
    savingsPots: [],
    installments: [],
    wishlists: [],
    paydayPlan: [],
    paydayChecklist: { periodKey: "", doneIds: [] },
    pendingPastExpense: null,
    pendingWalletSelection: null,
    pendingAuditAdjustment: null,
  });
}

export async function upsertFinanceDebt(
  userId: string,
  params: {
    type: "utang" | "piutang";
    person: string;
    amount: number | null;
    note?: string;
    targetWalletId?: string;
    additive?: boolean;
  }
): Promise<{
  mode: "added" | "added_amount" | "updated" | "unchanged";
  prevAmount: number | null;
  addedAmount?: number;
  debt: DiabloDebt;
}> {
  const prof = await readRawDiabloProfile(userId);
  const debts = (Array.isArray(prof.debts) ? prof.debts : []) as DiabloDebt[];
  const q = params.person.toLowerCase().trim();
  const existing = debts.find(
    (d) =>
      d.status !== "paid" &&
      d.type === params.type &&
      (d.person.toLowerCase() === q || d.person.toLowerCase().includes(q) || q.includes(d.person.toLowerCase()))
  );
  const cleanAmt = params.amount && params.amount > 0 ? Math.round(params.amount) : null;

  if (existing) {
    const prevAmount = existing.amount;
    if (params.additive && cleanAmt !== null) {
      const nextAmount = (Number(existing.amount) || 0) + cleanAmt;
      const mergedNote =
        existing.note && params.note && !existing.note.toLowerCase().includes(params.note.toLowerCase())
          ? `${existing.note}; ${params.note}`
          : params.note || existing.note;
      const updatedDebt: DiabloDebt = {
        ...existing,
        amount: nextAmount,
        note: mergedNote,
        ...(params.targetWalletId ? { targetWalletId: params.targetWalletId } : {}),
      };
      await writeRawDiabloProfile(userId, {
        ...prof,
        debts: debts.map((d) => (d.id === existing.id ? updatedDebt : d)),
      });
      return { mode: "added_amount", prevAmount, addedAmount: cleanAmt, debt: updatedDebt };
    }
    const nextAmount = cleanAmt === null ? existing.amount : cleanAmt;
    const updatedDebt: DiabloDebt = {
      ...existing,
      amount: nextAmount,
      ...(params.note ? { note: params.note } : {}),
      ...(params.targetWalletId ? { targetWalletId: params.targetWalletId } : {}),
    };
    await writeRawDiabloProfile(userId, {
      ...prof,
      debts: debts.map((d) => (d.id === existing.id ? updatedDebt : d)),
    });
    return {
      mode: prevAmount === nextAmount ? "unchanged" : "updated",
      prevAmount,
      debt: updatedDebt,
    };
  }

  const newDebt: DiabloDebt = {
    id: newId("debt"),
    type: params.type,
    person: params.person.trim().slice(0, 60) || "Anonim",
    amount: cleanAmt,
    note: String(params.note || "").trim().slice(0, 300),
    status: "open",
    targetWalletId: String(params.targetWalletId || "").trim().slice(0, 40),
    lastRemindedAt: null,
    createdAt: new Date().toISOString(),
    paidAt: null,
  };
  await writeRawDiabloProfile(userId, { ...prof, debts: [newDebt, ...debts] });
  return { mode: "added", prevAmount: null, debt: newDebt };
}
