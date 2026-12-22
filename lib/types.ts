import type { FocusSessionRecord, FocusSummary } from "./pomodoro";

export type { FocusSessionRecord, FocusSummary };

export type ChatTopic = "briefing" | "health" | "finance" | "learn" | "general";

export type TaskCategory = "Kantor" | "Project" | "Learn" | "Personal" | "Deadline";
export type TaskStatus = "backlog" | "focus" | "review" | "done";

export interface TaskChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: TaskCategory;
  status: TaskStatus;
  dueDate: string | null;
  tags: string[];
  checklist: TaskChecklistItem[];
  linkedCourseSlug: string;
  linkedModuleId: string;
}

export interface AgendaEventRecord {
  id: string;
  title: string;
  tag: string;
  dueAt: string | null;
  note: string;
  completed: boolean;
}

export interface ChatMessageRecord {
  id: string;
  topic: ChatTopic;
  sender: "user" | "ciel" | "system";
  source: "web" | "telegram";
  body: string;
  telegramFileId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface HealthProfileInput {
  age: number;
  sex: "male" | "female";
  heightCm: number;
  weightKg: number;
  waistCm: number;
  neckCm?: number | null;
  activityLevel: "sedentary" | "light" | "moderate" | "active";
  goalMode: "cut" | "recomp" | "bulk";
  sholatCity: string;
}

export interface HealthTargets {
  bmrKcal: number;
  tdeeBaseKcal: number;
  goalDeltaKcal: number;
  targetKcal: number;
  proteinTargetG: number;
  fatTargetG: number;
  carbsTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  waistRiskFlag: boolean;
  estimatedBodyFatPct: number | null;
}

export interface FoodLogRecord {
  id: string;
  mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
  title: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  tkpiVerified: boolean;
  telegramFileId?: string;
  source: string;
  notes?: string;
  loggedAt: string;
}

export interface SavedMealRecord {
  id: string;
  title: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  useCount: number;
}

export interface PrayerStatusItem {
  name: "subuh" | "dzuhur" | "ashar" | "maghrib" | "isya";
  shortLabel: string;
  hhmm: string;
  checkedIn: boolean;
}

export type WidgetId =
  | "calories"
  | "learn"
  | "finance"
  | "kanban"
  | "habits"
  | "agenda";

export interface WidgetLayoutItem {
  id: WidgetId;
  visible: boolean;
}

export interface DashboardSnapshot {
  isDemo: boolean;
  user: {
    userId: string;
    displayName: string;
    username: string;
    timeTheme: string;
    stageMood: "caring" | "tsundere";
  };
  calories: {
    caloriesIn: number;
    baselineTdee: number;
    stravaBurn: number;
    netDelta: number;
    adaptiveTdeeKcal?: number | null;
    proteinG: number;
    proteinTargetG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    waterMl: number;
    waterTargetMl: number;
    weightKg: number;
    waistCm: number;
    sholatCity?: string;
  };
  latestWorkout?: {
    id: string;
    sportType: string;
    title: string;
    durationSec: number;
    distanceKm: number;
    avgHr: number | null;
    caloriesBurned: number;
    startedAt: string;
    source: string;
  } | null;
  habits: {
    smokingToday: number;
    smokingQuota: number;
    smokingSavedRp: number;
    smokingStreakDays?: number;
    babCleanDays: number;
    scrollCleanDays: number;
    sleepMinutes: number;
    bedtimeHhmm?: string;
    nightFaceWash?: boolean;
    nightBrushTeeth?: boolean;
    sleepNoHp?: boolean;
    morningWorkoutDone?: boolean;
    bab14d?: boolean[];
    scroll14d?: boolean[];
    prayers: PrayerStatusItem[];
  };
  widgetLayout?: WidgetLayoutItem[];
  finance: {
    safeToSpendDaily: number;
    spentToday: number;
    todayNonDailySpent?: number;
    todayIncome?: number;
    dailyQuota: number;
    usedPct: number;
    remainingCycle: number;
    projectedEndCycleSurplus?: number;
    daysRemaining?: number;
    paydayDate?: number;
    isEarlyPayday?: boolean;
    earlyPaydayDay?: number;
    liquidNet?: number;
    creditDebtTotal?: number;
    netDebtPosition?: number;
    openDebtsCount?: number;
    agentName?: string;
    agentReply?: string;
    walletsPreview?: Array<{
      id: string;
      name: string;
      balance: number;
      role: "daily" | "saving" | "credit" | "emergency";
      locked?: boolean;
    }>;
    debtsSummary: Array<{ label: string; amount: number }>;
    paydayLabel: string;
  };
  learnSummary: Array<{
    slug: string;
    title: string;
    dueDate: string;
    completedCount: number;
    totalCount: number;
    nextModuleId: string;
    voiceDrillNextPhase: boolean;
  }>;
  tasks: TaskRecord[];
  agendas: AgendaEventRecord[];
  mealsToday: FoodLogRecord[];
  savedMeals: SavedMealRecord[];
  focus?: FocusSummary;
  dailyScore: number;
  stageQuote: string;
}

export interface HealthHistoryDay {
  date: string;
  smokingCount: number;
  smokingQuota: number;
  smokeNote: string;
  caloriesIn: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  meals: FoodLogRecord[];
  waterMl: number;
  weightKg: number | null;
  waistCm: number | null;
  bedtimeHhmm: string;
  sleepMinutes: number;
  workoutMinutes: number;
  workoutCalories: number;
  workoutCount: number;
  habits: {
    morningWorkoutDone: boolean;
    babClean: boolean;
    scrollClean: boolean;
    nightFaceWash: boolean;
    nightBrushTeeth: boolean;
    sleepNoHp: boolean;
  };
  prayers: PrayerStatusItem[];
  hasAnyData: boolean;
}

export interface HealthWeeklySummary {
  startDate: string;
  endDate: string;
  daysCount: number;
  loggedDaysCount: number;
  smokingTotal: number;
  smokingQuotaTotal: number;
  smokingOverDays: number;
  avgCaloriesIn: number;
  avgProteinG: number;
  sleepLoggedNights: number;
  sleepOnTimeNights: number;
  workoutCount: number;
  workoutMinutes: number;
  habitRates: Array<{
    key: keyof HealthHistoryDay["habits"];
    label: string;
    doneCount: number;
    pct: number;
  }>;
  overallHabitPct: number;
}
