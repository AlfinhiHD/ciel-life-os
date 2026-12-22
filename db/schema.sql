-- Ciel Life OS Multi-Schema Migration (Neon Postgres)
-- NOTE: public.* belongs to existing Diablo Finance and is intentionally untouched.

CREATE SCHEMA IF NOT EXISTS health;
CREATE SCHEMA IF NOT EXISTS life;

-- ============================================================================
-- SCHEMA: life (Users, Auth, 2-Way Mirror Chat, Tasks, Learning, Schedules)
-- ============================================================================

CREATE TABLE IF NOT EXISTS life.users (
  user_id TEXT PRIMARY KEY,
  telegram_username TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT 'Alfin',
  role TEXT NOT NULL DEFAULT 'user',
  time_theme TEXT NOT NULL DEFAULT 'auto',
  stage_mood TEXT NOT NULL DEFAULT 'caring',
  byok_gemini_key_enc TEXT NOT NULL DEFAULT '',
  ai_quota_used_today INT NOT NULL DEFAULT 0,
  ai_quota_date DATE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS life.auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code_6 TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT 'magic_link',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_life_auth_tokens_expires
  ON life.auth_tokens (expires_at DESC);

CREATE TABLE IF NOT EXISTS life.chat_messages (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'general',
  sender TEXT NOT NULL DEFAULT 'user',
  source TEXT NOT NULL DEFAULT 'web',
  body TEXT NOT NULL DEFAULT '',
  telegram_message_id BIGINT,
  telegram_thread_id BIGINT,
  telegram_file_id TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_life_chat_messages_topic_time
  ON life.chat_messages (user_id, topic, created_at DESC);

CREATE TABLE IF NOT EXISTS life.push_subscriptions (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL DEFAULT '',
  auth TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS life.tasks (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Project',
  status TEXT NOT NULL DEFAULT 'backlog',
  due_date DATE,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_course_slug TEXT NOT NULL DEFAULT '',
  linked_module_id TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_life_tasks_user_status
  ON life.tasks (user_id, status, due_date ASC NULLS LAST);

CREATE TABLE IF NOT EXISTS life.agenda_events (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT 'Event',
  due_at TIMESTAMPTZ,
  note TEXT NOT NULL DEFAULT '',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_life_agenda_events_user_due
  ON life.agenda_events (user_id, completed, due_at ASC NULLS LAST);

CREATE TABLE IF NOT EXISTS life.widget_layouts (
  user_id TEXT PRIMARY KEY,
  widgets JSONB NOT NULL DEFAULT '[]'::jsonb,
  stage_mood TEXT NOT NULL DEFAULT 'caring',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS life.schedules (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  cron_or_hhmm TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS life.reminder_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  schedule_kind TEXT NOT NULL,
  dedup_key TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'telegram',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, dedup_key)
);

CREATE TABLE IF NOT EXISTS life.prayer_checkins (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  prayer_date DATE NOT NULL,
  prayer_name TEXT NOT NULL,
  scheduled_hhmm TEXT NOT NULL DEFAULT '',
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  checked_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, prayer_date, prayer_name)
);

CREATE TABLE IF NOT EXISTS life.habit_checkins (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  habit_slug TEXT NOT NULL,
  checkin_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  source TEXT NOT NULL DEFAULT 'web',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, habit_slug, checkin_date)
);

CREATE TABLE IF NOT EXISTS life.learning_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  course_slug TEXT NOT NULL,
  module_id TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  due_date DATE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, course_slug, module_id)
);

CREATE TABLE IF NOT EXISTS life.learning_notes (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  course_slug TEXT NOT NULL,
  module_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content_md TEXT NOT NULL DEFAULT '',
  panel_mode TEXT NOT NULL DEFAULT 'right',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, course_slug, module_id)
);

CREATE TABLE IF NOT EXISTS life.quiz_attempts (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  course_slug TEXT NOT NULL,
  quiz_id TEXT NOT NULL,
  score_pct INT NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS life.learning_folders (
  user_id TEXT PRIMARY KEY,
  folders JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS life.focus_sessions (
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
);

CREATE INDEX IF NOT EXISTS idx_life_focus_sessions_user_time
  ON life.focus_sessions (user_id, ended_at DESC);

-- ============================================================================
-- SCHEMA: health (Anthropometry, Nutrition, Habits, Smoking, Sleep, Workouts)
-- ============================================================================

CREATE TABLE IF NOT EXISTS health.profiles (
  user_id TEXT PRIMARY KEY,
  age INT NOT NULL DEFAULT 25,
  sex TEXT NOT NULL DEFAULT 'male',
  height_cm NUMERIC(5,2) NOT NULL DEFAULT 172,
  weight_kg NUMERIC(5,2) NOT NULL DEFAULT 71.4,
  waist_cm NUMERIC(5,2) NOT NULL DEFAULT 86,
  neck_cm NUMERIC(5,2),
  activity_level TEXT NOT NULL DEFAULT 'light',
  goal_mode TEXT NOT NULL DEFAULT 'cut',
  goal_delta_kcal INT NOT NULL DEFAULT -400,
  bmr_kcal INT NOT NULL DEFAULT 1660,
  tdee_base_kcal INT NOT NULL DEFAULT 2450,
  target_kcal INT NOT NULL DEFAULT 2050,
  protein_target_g INT NOT NULL DEFAULT 135,
  fat_target_g INT NOT NULL DEFAULT 55,
  carbs_target_g INT NOT NULL DEFAULT 250,
  fiber_target_g INT NOT NULL DEFAULT 30,
  water_target_ml INT NOT NULL DEFAULT 2500,
  sholat_city TEXT NOT NULL DEFAULT 'Jakarta Pusat',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health.food_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  meal_slot TEXT NOT NULL DEFAULT 'lunch',
  title TEXT NOT NULL,
  grams NUMERIC(7,1) NOT NULL DEFAULT 0,
  calories INT NOT NULL DEFAULT 0,
  protein_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  fiber_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  tkpi_verified BOOLEAN NOT NULL DEFAULT TRUE,
  telegram_file_id TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'web',
  notes TEXT NOT NULL DEFAULT '',
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_health_food_logs_user_time
  ON health.food_logs (user_id, logged_at DESC);

CREATE TABLE IF NOT EXISTS health.saved_meals (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  calories INT NOT NULL DEFAULT 0,
  protein_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  fiber_g NUMERIC(6,1) NOT NULL DEFAULT 0,
  use_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS health.workout_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT NOT NULL DEFAULT '',
  sport_type TEXT NOT NULL DEFAULT 'Run',
  title TEXT NOT NULL DEFAULT '',
  duration_sec INT NOT NULL DEFAULT 0,
  distance_m NUMERIC(10,2) NOT NULL DEFAULT 0,
  avg_hr INT,
  calories_burned INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_health_workout_logs_user_time
  ON health.workout_logs (user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS health.body_metrics (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  weight_kg NUMERIC(5,2),
  waist_cm NUMERIC(5,2),
  water_ml INT NOT NULL DEFAULT 0,
  recorded_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_health_body_metrics_user_date
  ON health.body_metrics (user_id, recorded_date DESC);

CREATE TABLE IF NOT EXISTS health.smoking_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  count_delta INT NOT NULL DEFAULT 1,
  daily_quota INT NOT NULL DEFAULT 4,
  price_per_pack INT NOT NULL DEFAULT 34000,
  sticks_per_pack INT NOT NULL DEFAULT 16,
  trigger_note TEXT NOT NULL DEFAULT '',
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_health_smoking_logs_user_time
  ON health.smoking_logs (user_id, logged_at DESC);

CREATE TABLE IF NOT EXISTS health.bad_habits (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'tapering',
  target_value INT NOT NULL DEFAULT 5,
  target_unit TEXT NOT NULL DEFAULT 'hari/minggu',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, slug)
);

CREATE TABLE IF NOT EXISTS health.habit_incidents (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  habit_slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'resisted',
  trigger_tag TEXT NOT NULL DEFAULT '',
  duration_sec INT NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  occurred_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_health_habit_incidents_user_date
  ON health.habit_incidents (user_id, occurred_date DESC);

CREATE TABLE IF NOT EXISTS health.sleep_logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  bedtime TIMESTAMPTZ,
  waketime TIMESTAMPTZ,
  duration_min INT NOT NULL DEFAULT 0,
  on_time BOOLEAN NOT NULL DEFAULT FALSE,
  sleep_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, sleep_date)
);
