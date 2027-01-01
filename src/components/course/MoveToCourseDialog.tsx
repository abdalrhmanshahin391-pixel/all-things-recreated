import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "@/components/study/room/room.css";
import { getYearSortPriority, useCourseOptions, yearLabel } from "@/lib/course-options";
import { moveToCourse } from "@/lib/subjects.functions";

export type MoveSource = {
  type: "section" | "topic";
  id: string;
  name: string;
  /** Section the topic is in now; its name is suggested for a new section in another course. */
  sectionId: string;
  sectionName: string;
  topicCount: number;
  questionCount: number;
};

type CourseRow = {
  id: string;
  title: string;
  year: number | null;
  published: boolean | null;
  kind: string | null;
};

const NEW_SECTION = "__new__";
const fieldClass =
  "mt-1 w-full rounded-md border border-border bg-card px-3 py-2 text-base font-normal sm:text-sm";
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Admin: move a whole section to another Questions course, or one topic to another section of this course or another. */
export function MoveToCourseDialog({
  source,
  courseId,
  onClose,
  onDone,
}: {
  source: MoveSource | null;
  courseId: string;
  onClose: () => void;
  onDone: (targetCourseId: string) => void;
}) {
  const move = useServerFn(moveToCourse);
  const options = useCourseOptions();
  const [targetId, setTargetId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [newSection, setNewSection] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // a topic usually moves inside its own course, so that course is chosen first
    setTargetId(source?.type === "topic" ? courseId : "");
    setSectionId("");
    setNewSection("");
    setBusy(false);
  }, [source?.id, source?.type, courseId]);

  const courses = useQuery({
    queryKey: ["move-target-courses"],
    enabled: !!source,
    queryFn: async () => {
      const { data, error } = await (supabase.from("courses") as any)
        .select("id,title,year,published,kind")
        .order("year")
        .order("title");
      if (error) throw error;
      return ((data ?? []) as CourseRow[]).filter((c) => (c.kind ?? "questions") === "questions");
    },
  });
  const isTopic = source?.type === "topic";
  const sections = useQuery({
    queryKey: ["move-target-sections", targetId],
    enabled: isTopic && !!targetId,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("subject_groups")
        .select("id,name")
        .eq("course_id", targetId)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as { id: string; name: string }[];
    },
  });

  const choices = (courses.data ?? []).filter((c) => isTopic || c.id !== courseId);
  const years = [...new Set(choices.map((c) => c.year ?? 0))].sort(
    (a, b) => getYearSortPriority(a, options) - getYearSortPriority(b, options),
  );
  const target = choices.find((c) => c.id === targetId) ?? null;
  const sameCourse = targetId === courseId;
  const ready =
    !!target && (!isTopic || (sectionId === NEW_SECTION ? !!newSection.trim() : !!sectionId));

  async function run() {
    if (!source || !target || !ready || busy) return;
    setBusy(true);
    try {
      const res = await move({
        data: isTopic
          ? {
              subjectId: source.id,
              targetCourseId: target.id,
              ...(sectionId === NEW_SECTION
                ? { newGroupName: newSection.trim() }
                : { targetGroupId: sectionId }),
            }
          : { groupId: source.id, targetCourseId: target.id },
      });
      toast.success(
        sameCourse
          ? `"${res.name}" moved to its new section.`
          : `"${res.name}" moved to "${res.courseTitle}".`,
      );
      onDone(target.id);
      onClose();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not move it");
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!source} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sr sr-dialog sr-edit">
        <DialogTitle>{isTopic ? "Move this topic" : "Move this section"}</DialogTitle>
        <DialogDescription>
          <b>{source?.name}</b>: {isTopic ? "" : `${plural(source?.topicCount ?? 0, "topic")}, `}
          {plural(source?.questionCount ?? 0, "question")}.{" "}
          {isTopic
            ? "It goes to the end of the section you choose."
            : "It leaves this course and goes to the end of the other one."}
        </DialogDescription>

        <label className="block text-sm font-semibold">
          {isTopic ? "Course" : "Move to"}
          <select
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value);
              setSectionId("");
            }}
            disabled={busy || courses.isLoading}
            className={fieldClass}
          >
            <option value="">{courses.isLoading ? "Loading courses…" : "Choose a course…"}</option>
            {years.map((y) => (
              <optgroup key={y} label={yearLabel(y, options)}>
                {choices
                  .filter((c) => (c.year ?? 0) === y)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                      {c.id === courseId ? " (this course)" : ""}
                      {c.published ? "" : " (hidden)"}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {courses.isError && (
          <p className="text-sm text-destructive">
            Could not load the courses. Close this and try again.
          </p>
        )}

        {isTopic && target && (
          <label className="block text-sm font-semibold">
            Section in {target.title}
            <select
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                if (e.target.value === NEW_SECTION && !newSection && !sameCourse)
                  setNewSection(source?.sectionName ?? "");
              }}
              disabled={busy || sections.isLoading}
              className={fieldClass}
            >
              <option value="">
                {sections.isLoading ? "Loading sections…" : "Choose a section…"}
              </option>
              {(sections.data ?? [])
                .filter((g) => g.id !== source?.sectionId)
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              <option value={NEW_SECTION}>+ New section</option>
            </select>
          </label>
        )}
        {isTopic && target && sections.isError && (
          <p className="text-sm text-destructive">Could not load the sections of this course.</p>
        )}
        {isTopic && target && sectionId === NEW_SECTION && (
          <label className="block text-sm font-semibold">
            Name of the new section
            <input
              value={newSection}
              maxLength={200}
              onChange={(e) => setNewSection(e.target.value)}
              disabled={busy}
              className={fieldClass}
            />
          </label>
        )}

        {target && !sameCourse && (
          <p className="text-sm text-muted-foreground">
            Students will need access to <b>{target.title}</b> to open these questions.
            {target.published
              ? ""
              : " That course is hidden, so students will not see them until you publish it."}{" "}
            Their earlier answers and flags are kept.
          </p>
        )}

        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="sr-btn" onClick={run} disabled={!ready || busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Move
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
