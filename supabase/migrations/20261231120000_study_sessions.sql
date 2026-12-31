-- Study sessions: what a student was solving, their answers and where they stopped, so a session can
-- be left and continued on any device. Adds one table. Changes nothing that exists.
--
-- Safe to run twice. To undo it: DROP TABLE public.study_sessions; (this deletes the saved sessions).

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  course_title text NOT NULL DEFAULT '' CHECK (length(course_title) <= 300),
  topics text[] NOT NULL DEFAULT '{}',
  mode text NOT NULL CHECK (mode IN ('practice', 'exam')),
  filter text NOT NULL DEFAULT 'all' CHECK (filter IN ('all', 'new', 'wrong', 'flagged')),
  subject_ids uuid[] NOT NULL DEFAULT '{}',
  question_ids uuid[] NOT NULL CHECK (cardinality(question_ids) <= 200),
  -- { question id: { o: chosen option ids, s: submitted, r: right, at: when } }
  answers jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(answers) = 'object' AND pg_column_size(answers) <= 200000),
  position int NOT NULL DEFAULT 0 CHECK (position >= 0),
  seconds_total int CHECK (seconds_total > 0),
  seconds_left int CHECK (seconds_left >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'finished')),
  started_at timestamptz NOT NULL DEFAULT now(),
  touched_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  -- one more with every save, so a save from an older copy on another device is noticed
  revision int NOT NULL DEFAULT 1
);

-- The last sessions of a student, in all courses and in one.
CREATE INDEX IF NOT EXISTS study_sessions_recent_idx
  ON public.study_sessions (user_id, touched_at DESC);
CREATE INDEX IF NOT EXISTS study_sessions_course_idx
  ON public.study_sessions (user_id, course_id, touched_at DESC);

-- Each student reaches only their own rows. Nobody deletes them from the browser.
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_sessions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.study_sessions TO authenticated;
GRANT ALL ON public.study_sessions TO service_role;

DROP POLICY IF EXISTS "own study sessions select" ON public.study_sessions;
CREATE POLICY "own study sessions select" ON public.study_sessions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "own study sessions insert" ON public.study_sessions;
CREATE POLICY "own study sessions insert" ON public.study_sessions
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "own study sessions update" ON public.study_sessions;
CREATE POLICY "own study sessions update" ON public.study_sessions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

-- The API sees the new table straight away.
NOTIFY pgrst, 'reload schema';
