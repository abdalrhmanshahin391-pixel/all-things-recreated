-- Special topics: an admin can give a topic of a Questions course a short label (for example "Test"),
-- and the course page then makes it stand out. NULL means a normal topic.
-- Safe to run more than once.

ALTER TABLE public.subjects ADD COLUMN IF NOT EXISTS special_label text;

ALTER TABLE public.subjects DROP CONSTRAINT IF EXISTS subjects_special_label_length;
ALTER TABLE public.subjects ADD CONSTRAINT subjects_special_label_length
  CHECK (special_label IS NULL OR char_length(special_label) BETWEEN 1 AND 24);

-- Same function as before (20261027140000_course_page_rpc.sql), now also returning special_label.
CREATE OR REPLACE FUNCTION public.get_course_page(_course_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH c AS (
    SELECT * FROM public.courses WHERE id = _course_id
  ),
  g AS (
    SELECT id, name, sort_order FROM public.subject_groups
    WHERE course_id = _course_id ORDER BY sort_order
  ),
  s AS (
    SELECT s.id, s.group_id, s.name, s.sort_order, s.access_level, s.ordered, s.special_label
    FROM public.subjects s
    WHERE s.group_id IN (SELECT id FROM g)
    ORDER BY s.sort_order
  ),
  cnt AS (
    SELECT * FROM public.get_subject_question_counts(
      COALESCE((SELECT array_agg(id) FROM s), '{}'::uuid[])
    )
  )
  SELECT CASE WHEN EXISTS (SELECT 1 FROM c) THEN
    jsonb_build_object(
      'course', (SELECT to_jsonb(c) FROM c),
      'groups', COALESCE((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.sort_order) FROM g), '[]'::jsonb),
      'subjects', COALESCE((
        SELECT jsonb_agg(
          to_jsonb(s) || jsonb_build_object('question_count', COALESCE(cnt.cnt, 0))
          ORDER BY s.sort_order
        )
        FROM s LEFT JOIN cnt ON cnt.subject_id = s.id
      ), '[]'::jsonb)
    )
  ELSE NULL END;
$$;

REVOKE ALL ON FUNCTION public.get_course_page(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_course_page(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
