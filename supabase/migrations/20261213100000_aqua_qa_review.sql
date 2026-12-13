-- AQUA summaries go through QA (final approval in the AquaQadmin panel) before students can see them.
--
-- Only resources inside an AQUA category (committee_categories.section = 'aqua') are reviewed; the university
-- sections ('resources', 'books') publish as before.
--
--   published  students see it (every resource that exists today stays published)
--   pending    waiting for QA: only the committee, admins and the qa role see it
--   returned   QA sent it back with a reason: still hidden from students until it is changed and approved
--
-- A person can never set the status: the trigger below puts any new or changed AQUA summary into 'pending'.
-- Only the server (service role), when the panel reports QA's decision, moves it to 'published' or 'returned'.

ALTER TABLE public.committee_resources
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'published',
  -- goes up by one every time the summary is (re)sent to QA, so an old decision never applies to newer content
  ADD COLUMN IF NOT EXISTS review_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS review_submitted_by uuid,
  ADD COLUMN IF NOT EXISTS review_submitted_at timestamptz,
  -- when the panel accepted the summary into Final approval (null: not sent yet, or sending failed)
  ADD COLUMN IF NOT EXISTS review_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS review_send_error text,
  ADD COLUMN IF NOT EXISTS review_reason text,
  ADD COLUMN IF NOT EXISTS review_reviewer text,
  ADD COLUMN IF NOT EXISTS review_decided_at timestamptz,
  -- the report PDF QA attached when returning it (a file in the Drive "QA PDFs" folder)
  ADD COLUMN IF NOT EXISTS review_report_drive_id text,
  ADD COLUMN IF NOT EXISTS review_report_name text;

ALTER TABLE public.committee_resources DROP CONSTRAINT IF EXISTS committee_resources_review_status_check;
ALTER TABLE public.committee_resources ADD CONSTRAINT committee_resources_review_status_check
  CHECK (review_status IN ('published', 'pending', 'returned'));

CREATE INDEX IF NOT EXISTS committee_resources_review_idx
  ON public.committee_resources (review_status) WHERE review_status <> 'published';

-- Who may see summaries that are not published yet.
CREATE OR REPLACE FUNCTION public.can_see_aqua_review(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND (
    public.can_manage_committee(_user_id) OR public.has_role(_user_id, 'qa'::public.app_role)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.can_see_aqua_review(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_aqua_review(uuid) TO authenticated, service_role;

-- Restrictive: it is added (AND) to every read policy of the table, whatever they say.
DROP POLICY IF EXISTS "unpublished summaries only for the review team" ON public.committee_resources;
CREATE POLICY "unpublished summaries only for the review team" ON public.committee_resources
  AS RESTRICTIVE FOR SELECT
  USING (review_status = 'published' OR public.can_see_aqua_review(auth.uid()));

-- Put new and changed AQUA summaries into 'pending'.
CREATE OR REPLACE FUNCTION public.committee_resources_review_gate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _is_aqua boolean;
  _changed boolean;
BEGIN
  -- the server (service role) and migrations act without a signed-in user: they set the status themselves
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT c.section = 'aqua' INTO _is_aqua FROM public.committee_categories c WHERE c.id = NEW.category_id;
  _is_aqua := coalesce(_is_aqua, false) AND NEW.kind IN ('pdf', 'link', 'video');

  IF TG_OP = 'UPDATE' THEN
    -- a person never sets the review columns
    NEW.review_status := OLD.review_status;
    NEW.review_revision := OLD.review_revision;
    NEW.review_submitted_by := OLD.review_submitted_by;
    NEW.review_submitted_at := OLD.review_submitted_at;
    NEW.review_sent_at := OLD.review_sent_at;
    NEW.review_send_error := OLD.review_send_error;
    NEW.review_reason := OLD.review_reason;
    NEW.review_reviewer := OLD.review_reviewer;
    NEW.review_decided_at := OLD.review_decided_at;
    NEW.review_report_drive_id := OLD.review_report_drive_id;
    NEW.review_report_name := OLD.review_report_name;
    IF NOT _is_aqua THEN
      RETURN NEW;
    END IF;
    -- moving it up or down the list is not a change of content
    _changed := NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.kind IS DISTINCT FROM OLD.kind
      OR NEW.url IS DISTINCT FROM OLD.url
      OR NEW.file_path IS DISTINCT FROM OLD.file_path
      OR NEW.drive_file_id IS DISTINCT FROM OLD.drive_file_id
      OR NEW.category_id IS DISTINCT FROM OLD.category_id;
    IF NOT _changed THEN
      RETURN NEW;
    END IF;
  ELSE
    IF NOT _is_aqua THEN
      NEW.review_status := 'published';
      RETURN NEW;
    END IF;
    NEW.review_revision := 0;
  END IF;

  NEW.review_status := 'pending';
  NEW.review_revision := NEW.review_revision + 1;
  NEW.review_submitted_by := auth.uid();
  NEW.review_submitted_at := now();
  NEW.review_sent_at := NULL;
  NEW.review_send_error := NULL;
  NEW.review_reason := NULL;
  NEW.review_reviewer := NULL;
  NEW.review_decided_at := NULL;
  NEW.review_report_drive_id := NULL;
  NEW.review_report_name := NULL;
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------------
-- Attachments for QA: a note and extra PDFs the member adds to help QA check a summary.
-- They live in their own table so students never read them, even once the summary is published,
-- and they are deleted (row and Drive files) when QA approves the summary.
-- files: [{ "drive_file_id": "...", "name": "...", "size": 123 }] in a private Drive folder (QA PDFs / Member attachments)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.committee_resource_qa_extras (
  resource_id uuid PRIMARY KEY REFERENCES public.committee_resources(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 4000),
  files jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(files) = 'array' AND jsonb_array_length(files) <= 5),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.committee_resource_qa_extras ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.committee_resource_qa_extras TO authenticated;
GRANT ALL ON public.committee_resource_qa_extras TO service_role;

DROP POLICY IF EXISTS "qa extras read by the review team" ON public.committee_resource_qa_extras;
CREATE POLICY "qa extras read by the review team" ON public.committee_resource_qa_extras
  FOR SELECT TO authenticated USING (public.can_see_aqua_review(auth.uid()));
DROP POLICY IF EXISTS "qa extras written by the committee" ON public.committee_resource_qa_extras;
CREATE POLICY "qa extras written by the committee" ON public.committee_resource_qa_extras
  FOR ALL TO authenticated
  USING (public.can_manage_committee(auth.uid()))
  WITH CHECK (public.can_manage_committee(auth.uid()));

DROP TRIGGER IF EXISTS committee_resources_review_gate ON public.committee_resources;
CREATE TRIGGER committee_resources_review_gate
  BEFORE INSERT OR UPDATE ON public.committee_resources
  FOR EACH ROW EXECUTE FUNCTION public.committee_resources_review_gate();
