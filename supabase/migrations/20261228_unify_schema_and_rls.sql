-- =============================================================================
-- AI Coach Pro — Schema Unification & Row-Level Security (RLS) Migration
-- Review and run in Supabase Dashboard -> SQL Editor.
-- All statements are designed to be idempotent and non-destructive.
-- =============================================================================

-- 1) Canonical Pomodoro Duration Column (`duration_minutes`)
-- Backfills from legacy `duration_min` if present, then enforces default.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'pomodoro_sessions'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'pomodoro_sessions'
        AND column_name = 'duration_minutes'
    ) THEN
      ALTER TABLE public.pomodoro_sessions
        ADD COLUMN duration_minutes integer NOT NULL DEFAULT 25;
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'pomodoro_sessions'
        AND column_name = 'duration_min'
    ) THEN
      UPDATE public.pomodoro_sessions
      SET duration_minutes = COALESCE(duration_minutes, duration_min, 25)
      WHERE duration_minutes IS NULL OR duration_minutes = 0;

      -- Uncomment once all deployed clients only write `duration_minutes`:
      -- ALTER TABLE public.pomodoro_sessions DROP COLUMN duration_min;
    END IF;
  END IF;
END $$;

-- 2) Canonical Chat Storage (`chat_messages`)
-- App code is now unified on `public.chat_messages`.
-- If a legacy `public.messages` table still exists, copy rows safely before retiring it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'messages'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'chat_messages'
  ) THEN
    INSERT INTO public.chat_messages (user_id, role, content, created_at)
    SELECT m.user_id, COALESCE(m.role, 'user'), COALESCE(m.content, ''), COALESCE(m.created_at, now())
    FROM public.messages m
    WHERE NOT EXISTS (
      SELECT 1 FROM public.chat_messages c
      WHERE c.user_id = m.user_id
        AND c.content = m.content
        AND c.created_at = COALESCE(m.created_at, now())
    );
    -- Uncomment after verifying row counts:
    -- DROP TABLE public.messages;
  END IF;
END $$;

-- 3) Attachments Clarity
-- DB table canonical name: `public.task_attachments`
-- Storage buckets:
--   - `task-attachments` (used by taskService.uploadAttachment)
--   - `attachments` (used by Notes.tsx; keep until existing URLs are migrated)
COMMENT ON TABLE public.task_attachments IS 'Canonical attachment metadata table linked to public.tasks.';

-- 4) Planning Model Documentation (`goals` -> `long_term_plans` -> `monthly_plans`)
-- Keep clear ownership:
--   - `goals`: Primary user goals with milestones, progress, and timeframe.
--   - `long_term_plans`: Optional multi-quarter/annual narrative plans linked to user.
--   - `monthly_plans`: Monthly sprint summaries & AI focus areas keyed by (user_id, month).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'goals'
  ) THEN
    COMMENT ON TABLE public.goals IS 'Primary user goals containing milestones and linked tasks.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'monthly_plans'
  ) THEN
    COMMENT ON TABLE public.monthly_plans IS 'Monthly strategic sprint plans unique per (user_id, month).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'long_term_plans'
  ) THEN
    COMMENT ON TABLE public.long_term_plans IS 'Multi-quarter / annual strategic roadmaps owned by user_id.';
  END IF;
END $$;

-- 5) Strict Row-Level Security (RLS) for user-owned tables
-- Ensures every authenticated user can only access their own records.
DO $$
DECLARE
  tbl text;
  user_tables text[] := ARRAY[
    'life_profiles',
    'tasks',
    'habits',
    'habit_logs',
    'notes',
    'note_sections',
    'favorites',
    'goals',
    'long_term_plans',
    'monthly_plans',
    'projects',
    'daily_schedule',
    'chat_messages',
    'pomodoro_sessions',
    'daily_trackers',
    'books',
    'calendar_events',
    'insights',
    'notifications',
    'user_xp'
  ];
BEGIN
  FOREACH tbl IN ARRAY user_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'user_id'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_owner_all', tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
        tbl || '_owner_all',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 6) Project Sessions RLS (owned via parent `projects.user_id`)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'sessions'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'projects'
  ) THEN
    ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS sessions_owner_all ON public.sessions;
    CREATE POLICY sessions_owner_all ON public.sessions
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = sessions.project_id AND p.user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = sessions.project_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;
