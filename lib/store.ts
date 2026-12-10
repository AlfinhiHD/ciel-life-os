import crypto from "node:crypto";
import { queryRows, isNeonConfigured } from "./db.ts";
import {
  DEMO_CHAT_MESSAGES,
  DEMO_DASHBOARD_SNAPSHOT,
} from "./demo-data.ts";
import {
  buildFinanceOverview,
  DEMO_FINANCE_OVERVIEW,
  toHomeFinanceSlice,
  type DiabloTransaction,
  type FinanceOverview,
} from "./finance.ts";
import { getLearnCatalog } from "./learn.ts";
import {
  computeCalorieBalanceSummary,
  computeSmokingSavings,
  estimateAdaptiveTdee,
} from "./nutrition.ts";
import { fetchDailyPrayerSchedule } from "./sholat.ts";
import { getWibParts } from "./time-theme.ts";
import type {
  AgendaEventRecord,
  ChatMessageRecord,
  ChatTopic,
  DashboardSnapshot,
  FoodLogRecord,
  PrayerStatusItem,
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
    metricRows,
    smokingRows,
    habitCheckinRows,
    prayerRows,
    sleepRows,
    taskRows,
    agendaRows,
    learnLogRows,
    savedMealRows,
    widgetRows,
    financeOv,
    catalog,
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
    queryRows<{ water: string; weight_kg: string | null; waist_cm: string | null }>(
      `SELECT COALESCE(SUM(water_ml), 0)::text AS water,
              MAX(weight_kg)::text AS weight_kg,
              MAX(waist_cm)::text AS waist_cm
       FROM health.body_metrics
       WHERE user_id = $1 AND recorded_date = $2::date`,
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
    queryRows<{ habit_slug: string; cnt: string }>(
      `SELECT habit_slug, COUNT(*)::text AS cnt
       FROM health.habit_incidents
       WHERE user_id = $1 AND status = 'clean_day'
         AND occurred_date >= ($2::date - INTERVAL '6 days')
       GROUP BY habit_slug`,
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
    queryRows<{ duration_min: number }>(
      `SELECT duration_min FROM health.sleep_logs
       WHERE user_id = $1 AND sleep_date = $2::date`,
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

  const habitCounts = new Map<string, number>();
  for (const row of habitCheckinRows || []) {
    habitCounts.set(row.habit_slug, Number(row.cnt));
  }

  const learnCounts = new Map<string, number>();
  for (const row of learnLogRows || []) {
    learnCounts.set(row.course_slug, Number(row.done_cnt));
  }

  const smokingToday = Number(smokingRows?.[0]?.sticks || 0);
  const smokingQuota = smokingRows?.[0]?.quota ?? 4;
  const financeSlice = toHomeFinanceSlice(financeOv);
  const adaptiveTdeeKcal = estimateAdaptiveTdee({
    avgDailyIntakeKcal: caloriesIn || baselineTdee,
    weightDeltaKg: -0.4,
    daysObserved: 7,
  });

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
    },
    habits: {
      smokingToday,
      smokingQuota,
      smokingSavedRp: computeSmokingSavings({
        cleanDaysDeltaSticks: Math.max(0, (smokingQuota - smokingToday) * 7),
      }),
      babCleanDays: habitCounts.get("bab_no_hp") ?? 0,
      scrollCleanDays: habitCounts.get("scroll_under_30m") ?? 0,
      sleepMinutes: sleepRows?.[0]?.duration_min ?? 0,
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
    tasks: (taskRows || []).map((t) => ({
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
    })),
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
    dailyScore: 82,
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
}): Promise<FoodLogRecord> {
  const id = newId("food");
  await queryRows(
    `INSERT INTO health.food_logs
       (id, user_id, meal_slot, title, grams, calories, protein_g, carbs_g, fat_g, fiber_g, tkpi_verified, telegram_file_id, source, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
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
    loggedAt: new Date().toISOString(),
  };
}

export async function recordHabitCheckin(params: {
  userId: string;
  action: "smoking_plus" | "bab_clean" | "scroll_clean" | "sleep_clean" | "craving";
  triggerTag?: string;
  source?: string;
}): Promise<void> {
  const { isoDate } = getWibParts();
  if (params.action === "smoking_plus") {
    await queryRows(
      `INSERT INTO health.smoking_logs (id, user_id, count_delta, trigger_note)
       VALUES ($1, $2, 1, $3)`,
      [newId("smk"), params.userId, params.triggerTag || params.source || "tap"]
    );
    return;
  }

  if (params.action === "sleep_clean") {
    await queryRows(
      `INSERT INTO health.sleep_logs (id, user_id, duration_min, on_time, sleep_date)
       VALUES ($1, $2, 420, TRUE, $3::date)
       ON CONFLICT (user_id, sleep_date) DO UPDATE
       SET on_time = TRUE, duration_min = GREATEST(health.sleep_logs.duration_min, 420)`,
      [newId("slp"), params.userId, isoDate]
    );
    return;
  }

  const slug =
    params.action === "bab_clean"
      ? "bab_no_hp"
      : params.action === "scroll_clean"
        ? "scroll_under_30m"
        : "smoking_tapering";
  const status = params.action === "craving" ? "resisted" : "clean_day";

  await queryRows(
    `INSERT INTO health.habit_incidents
       (id, user_id, habit_slug, status, trigger_tag, duration_sec, occurred_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7::date)`,
    [
      newId("hab"),
      params.userId,
      slug,
      status,
      params.triggerTag || "",
      params.action === "craving" ? 180 : 0,
      isoDate,
    ]
  );

  if (status === "clean_day") {
    await queryRows(
      `INSERT INTO life.habit_checkins (id, user_id, habit_slug, checkin_date, completed, source)
       VALUES ($1, $2, $3, $4::date, TRUE, $5)
       ON CONFLICT (user_id, habit_slug, checkin_date) DO UPDATE SET completed = TRUE`,
      [newId("hc"), params.userId, slug, isoDate, params.source || "web"]
    );
  }
}

export async function togglePrayerCheckin(params: {
  userId: string;
  prayerName: PrayerStatusItem["name"];
  checkedIn: boolean;
}): Promise<void> {
  const { isoDate } = getWibParts();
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
    id: "demo_note_react",
    courseSlug: "react-dasar",
    moduleId: "2.4",
    title: "Ringkasan Ekosistem React",
    contentMd:
      "# Ringkasan Ekosistem React\n\n## Inti Materi\n- Pilih framework hanya saat app butuh routing, SSR, atau data fetching kompleks.\n- [ ] Cek ukuran bundle client sebelum tambah package\n\n> **Catatan:** Gunakan komponen server sebisa mungkin supaya payload JS tetap ramping.\n",
    panelMode: "right",
    updatedAt: "2026-12-10T10:00:00+07:00",
  },
  {
    id: "demo_note_kantor",
    courseSlug: "personal",
    moduleId: "kantor",
    title: "Catatan Harian Kantor",
    contentMd:
      "# Catatan Harian Kantor\n\n## Follow-Up Prioritas\n- [ ] Review PR & sinkron API contract\n- [ ] Catat blocker sprint sebelum standup\n",
    panelMode: "right",
    updatedAt: "2026-12-10T09:15:00+07:00",
  },
  {
    id: "demo_note_project",
    courseSlug: "personal",
    moduleId: "side-project",
    title: "Ide & Arsitektur Side-Project",
    contentMd:
      "# Ide & Arsitektur Side-Project\n\n## Blueprint Ciel OS\n- Monolith Next.js + TypeScript + Neon Postgres\n- Telegram Bot topic router sebagai fast input\n",
    panelMode: "right",
    updatedAt: "2026-12-09T21:00:00+07:00",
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
     WHERE user_id = $1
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
    return DEMO_FINANCE_OVERVIEW;
  }

  const [profRows, txRows] = await Promise.all([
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
       LIMIT 200`,
      [userId]
    ).catch(() => null),
  ]);

  const mappedTx: DiabloTransaction[] = (txRows || []).map((r) => ({
    id: r.id,
    type: r.type === "income" ? "income" : "expense",
    amount: Number(r.amount) || 0,
    item: r.item || "",
    category: r.category || "Lainnya",
    intent: r.intent || (r.type === "income" ? "INCOME" : "WANT"),
    walletId: r.wallet_id || "",
    walletName: r.wallet_name || "BNI",
    paymentMethod: r.payment_method || "QRIS",
    notes: r.notes || "",
    source: r.source || "telegram",
    timeKnown: r.time_known !== false,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return buildFinanceOverview({
    isDemo: false,
    profile: profRows?.[0]?.profile || null,
    transactions: mappedTx,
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
     ORDER BY created_at DESC LIMIT 10`,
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
}): Promise<void> {
  const { isoDate } = getWibParts();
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
