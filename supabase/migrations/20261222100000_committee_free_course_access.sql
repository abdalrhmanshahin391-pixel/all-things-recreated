-- Students could not see a subject's PDFs until they had opened its linked course:
-- linking a course to a subject limited the files to people enrolled in that course,
-- even when the course is free. A free linked course no longer limits anything.
-- A subject whose linked courses are all paid still needs enrolment in one of them.
CREATE OR REPLACE FUNCTION public.can_access_committee_subject(_subject_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
     AND public.account_active(auth.uid())
     AND (
       public.can_manage_committee(auth.uid())
       OR NOT EXISTS (
         SELECT 1 FROM public.committee_subject_courses csc
         WHERE csc.subject_id = _subject_id
       )
       OR EXISTS (
         SELECT 1 FROM public.committee_subject_courses csc
         JOIN public.courses co ON co.id = csc.course_id
         WHERE csc.subject_id = _subject_id
           AND coalesce(co.price, 0) <= 0
       )
       OR EXISTS (
         SELECT 1 FROM public.committee_subject_courses csc
         JOIN public.user_courses uc
           ON uc.course_id = csc.course_id AND uc.user_id = auth.uid()
         WHERE csc.subject_id = _subject_id
       )
     );
$$;

REVOKE ALL ON FUNCTION public.can_access_committee_subject(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_committee_subject(uuid) TO authenticated, service_role;
