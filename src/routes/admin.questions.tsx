import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deleteQuestionsInSteps } from "@/lib/delete-in-steps";
import { ArrowRightLeft, CheckCircle2, FolderPlus, ListPlus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { QuestionListEditor } from "@/components/admin/QuestionListEditor";
import { QuestionImagePicker } from "@/components/admin/QuestionImagePicker";
import { useCourseOptions, yearLabel, getYearSortPriority } from "@/lib/course-options";

export const Route = createFileRoute("/admin/questions")({
  head: () => ({ meta: [
    { title: "Manage Questions — AquaQBank Admin" },
    { name: "description", content: "Create, edit, reorganise and improve course questions and explanations." },
    { property: "og:title", content: "Manage Questions — AquaQBank Admin" },
    { property: "og:description", content: "Create, edit, reorganise and improve course questions and explanations." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: AdminQuestionsPage,
});

type Course = { id: string; title: string; year: number; kind: string; university_id: string | null };
type SubjectGroup = { id: string; course_id: string; name: string; sort_order: number };
type Subject = { id: string; group_id: string; name: string; sort_order: number };
type University = { id: string; name: string; short_name: string | null };

const LETTERS = "ABCDEFGHIJ".split("");
type NewChoice = { text: string; is_correct: boolean };
const emptyChoices = (): NewChoice[] => [
  { text: "", is_correct: true },
  { text: "", is_correct: false },
  { text: "", is_correct: false },
  { text: "", is_correct: false },
];

function AdminQuestionsPage() {
  const queryClient = useQueryClient();
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const options = useCourseOptions();
  const [courses, setCourses] = useState<Course[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [universityId, setUniversityId] = useState<string>("");
  const [groups, setGroups] = useState<SubjectGroup[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courseId, setCourseId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [stem, setStem] = useState("");
  const [explanation, setExplanation] = useState("");
  const [choices, setChoices] = useState<NewChoice[]>(emptyChoices);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [multi, setMulti] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    else if (!loading && user && !isAdmin) guardRedirect(navigate);
  }, [loading, user, isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const [coursesRes, uniRes] = await Promise.all([
        supabase
          .from("courses")
          .select("id,title,year,kind,university_id")
          .eq("kind", "questions")
          .order("year", { ascending: true })
          .order("title", { ascending: true }),
        supabase
          .from("universities")
          .select("id,name,short_name")
          .eq("is_active", true)
          .order("sort_order"),
      ]);
      if (coursesRes.error) { setError(coursesRes.error.message); return; }
      const list = (coursesRes.data as Course[]) ?? [];
      setCourses(list);
      const uniList = (uniRes.data as University[]) ?? [];
      setUniversities(uniList);
      const firstUni = uniList[0]?.id ?? "";
      setUniversityId(firstUni);
      const firstCourse = list.find((c) => c.university_id === firstUni) ?? list[0];
      if (firstCourse) setCourseId(firstCourse.id);
    })();
  }, [isAdmin]);

  // When university changes, narrow course selection.
  useEffect(() => {
    if (!universityId) return;
    const inUni = courses.filter((c) => c.university_id === universityId);
    if (inUni.length && !inUni.some((c) => c.id === courseId)) {
      setCourseId(inUni[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universityId, courses]);

  const filteredCourses = useMemo(() => {
    const list = universityId ? courses.filter((c) => c.university_id === universityId) : courses;
    return [...list].sort(
      (a, b) =>
        getYearSortPriority(a.year, options) - getYearSortPriority(b.year, options) ||
        a.title.localeCompare(b.title),
    );
  }, [courses, universityId, options]);


  async function loadGroups(nextCourseId: string) {
    setGroupId(""); setSubjectId(""); setSubjects([]);
    const { data, error: err } = await (supabase.from as any)("subject_groups")
      .select("id,course_id,name,sort_order")
      .eq("course_id", nextCourseId)
      .order("sort_order");
    if (err) { setError(err.message); return; }
    const loaded = (data ?? []) as SubjectGroup[];
    setGroups(loaded);
    if (loaded[0]) setGroupId(loaded[0].id);
  }

  async function loadSubjects(nextGroupId: string) {
    setSubjectId("");
    if (!nextGroupId) { setSubjects([]); return; }
    const { data, error: err } = await (supabase.from as any)("subjects")
      .select("id,group_id,name,sort_order")
      .eq("group_id", nextGroupId)
      .order("sort_order");
    if (err) { setError(err.message); return; }
    const loaded = (data ?? []) as Subject[];
    setSubjects(loaded);
    if (loaded[0]) setSubjectId(loaded[0].id);
  }

  useEffect(() => { if (courseId) loadGroups(courseId); }, [courseId]);
  useEffect(() => { loadSubjects(groupId); }, [groupId]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId),
    [courses, courseId],
  );

  /** Says what was done. The course's own page is read again, so it shows it too. */
  function done(text: string) {
    setMessage(text);
    void queryClient.invalidateQueries();
  }

  /** A refused change raises no error, it just changes nothing. */
  async function patch(table: "subjects" | "subject_groups", id: string, values: Record<string, unknown>) {
    const { data, error: err } = await (supabase.from as any)(table).update(values).eq("id", id).select("id");
    if (err) return err.message as string;
    return data?.length ? null : "Nothing was changed: you may not have permission. Sign in again and try once more.";
  }

  /** The questions go a few at a time, so the site keeps answering; then what held them. */
  async function removeAll(table: "subjects" | "subject_groups", id: string, topicIds: string[]) {
    await deleteQuestionsInSteps(supabase, topicIds, (n, total) => {
      if (total) setMessage(`Deleting questions: ${n} of ${total}. Keep this page open.`);
    });
    const { data, error: err } = await (supabase.from as any)(table).delete().eq("id", id).select("id");
    if (err) throw new Error(err.message);
    if (!data?.length) throw new Error("You may not have permission.");
  }

  async function addGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !newGroup.trim()) return;
    setSaving(true); setError(null); setMessage(null);
    try {
      const { data, error: err } = await (supabase.from as any)("subject_groups")
        .insert({ course_id: courseId, name: newGroup.trim(), sort_order: groups.length + 1 })
        .select("id")
        .single();
      if (err) throw err;
      setNewGroup("");
      await loadGroups(courseId);
      setGroupId(data.id as string);
      done("Section created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create section.");
    } finally { setSaving(false); }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!groupId || !newSubject.trim()) return;
    setSaving(true); setError(null); setMessage(null);
    try {
      const { data, error: err } = await (supabase.from as any)("subjects")
        .insert({ group_id: groupId, name: newSubject.trim(), sort_order: subjects.length + 1 })
        .select("id")
        .single();
      if (err) throw err;
      setNewSubject("");
      await loadSubjects(groupId);
      setSubjectId(data.id as string);
      done("Subject created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create subject.");
    } finally { setSaving(false); }
  }

  async function renameGroup() {
    if (!groupId) return;
    const current = groups.find((g) => g.id === groupId)?.name ?? "";
    const next = window.prompt("Rename section", current);
    if (!next || next.trim() === current) return;
    setError(null); setMessage(null);
    const err = await patch("subject_groups", groupId, { name: next.trim() });
    if (err) { setError(err); return; }
    await loadGroups(courseId);
    setGroupId(groupId);
    done("Section renamed.");
  }

  async function deleteGroup() {
    if (!groupId || deleting) return;
    const current = groups.find((g) => g.id === groupId)?.name ?? "";
    if (!window.confirm(`Delete section "${current}" and ALL its subjects + questions?`)) return;
    setError(null); setMessage(null);
    setDeleting(true);
    try {
      const { data: subs, error: subsErr } = await (supabase.from as any)("subjects").select("id").eq("group_id", groupId);
      if (subsErr) throw new Error(subsErr.message);
      await removeAll("subject_groups", groupId, (subs ?? []).map((s: any) => s.id));
    } catch (e: any) {
      setMessage(null);
      setError(`The section was not fully deleted: ${e?.message ?? e} Wait a minute and delete it again to finish.`);
      return;
    } finally {
      setDeleting(false);
    }
    setGroupId(""); setSubjectId(""); setSubjects([]);
    await loadGroups(courseId);
    done("Section deleted.");
  }

  async function renameSubject() {
    if (!subjectId) return;
    const current = subjects.find((s) => s.id === subjectId)?.name ?? "";
    const next = window.prompt("Rename subject", current);
    if (!next || next.trim() === current) return;
    setError(null); setMessage(null);
    const err = await patch("subjects", subjectId, { name: next.trim() });
    if (err) { setError(err); return; }
    await loadSubjects(groupId);
    setSubjectId(subjectId);
    done("Subject renamed.");
  }

  async function moveSubject() {
    if (!subjectId) return;
    const current = subjects.find((s) => s.id === subjectId)?.name ?? "";
    const others = groups.filter((g) => g.id !== groupId);
    if (others.length === 0) {
      setError("Create another section in this course first.");
      return;
    }
    const lines = others.map((g, i) => `${i + 1}. ${g.name}`).join("\n");
    const pick = window.prompt(
      `Move "${current}" to which section?\n\n${lines}\n\nType the number (1-${others.length}):`,
      "1",
    );
    if (!pick) return;
    const idx = parseInt(pick.trim(), 10) - 1;
    const target = others[idx];
    if (!target) { setError("Invalid section number."); return; }
    if (!window.confirm(`Move "${current}" → "${target.name}"?\nAll its questions will move with it.`)) return;
    setError(null); setMessage(null);
    const err = await patch("subjects", subjectId, { group_id: target.id });
    if (err) { setError(err); return; }
    // Refresh source list & jump to target section so the user sees the move.
    setSubjectId("");
    setGroupId(target.id);
    await loadSubjects(target.id);
    done(`Subject moved to "${target.name}".`);
  }

  async function deleteSubject() {
    if (!subjectId || deleting) return;
    const current = subjects.find((s) => s.id === subjectId)?.name ?? "";
    if (!window.confirm(`Delete subject "${current}" and ALL its questions?`)) return;
    setError(null); setMessage(null);
    setDeleting(true);
    try {
      await removeAll("subjects", subjectId, [subjectId]);
    } catch (e: any) {
      setMessage(null);
      setError(`The subject was not fully deleted: ${e?.message ?? e} Wait a minute and delete it again to finish.`);
      return;
    } finally {
      setDeleting(false);
    }
    setSubjectId("");
    await loadSubjects(groupId);
    done("Subject deleted.");
  }

  async function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setMessage(null);
    const clean = choices.filter((c) => c.text.trim());
    if (!subjectId || (!stem.trim() && !imagePath) || clean.length < 2) {
      setError("Choose a subject, write the question (or add a picture), and fill at least two answers.");
      return;
    }
    const uniq = new Set(clean.map((c) => c.text.trim().toLowerCase()));
    if (uniq.size !== clean.length) { setError("The answers must be different."); return; }
    const correctCount = clean.filter((c) => c.is_correct).length;
    if (correctCount < 1) { setError("Mark at least one answer as right."); return; }
    if (multi && correctCount < 2) { setError("Mark at least two right answers, or turn off “More than one answer”."); return; }
    setSaving(true);
    try {
      const { count } = await (supabase.from as any)("questions")
        .select("id", { count: "exact", head: true })
        .eq("subject_id", subjectId);
      const { data: question, error: qErr } = await (supabase.from as any)("questions")
        .insert({
          subject_id: subjectId,
          stem: stem.trim(),
          explanation: explanation.trim() || null,
          sort_order: (count ?? 0) + 1,
          answer_mode: multi ? "multiple" : "single",
          image_url: imagePath,
        })
        .select("id").single();
      if (qErr) throw qErr;
      const optionRows = clean.map((c, i) => ({
        question_id: question.id,
        label: LETTERS[i] ?? String(i + 1),
        text: c.text.trim(),
        is_correct: !!c.is_correct,
        sort_order: i + 1,
      }));
      const { error: oErr } = await (supabase.from as any)("question_options").insert(optionRows);
      if (oErr) {
        // a question without choices is never left behind
        await (supabase.from as any)("questions").delete().eq("id", question.id);
        throw oErr;
      }
      setStem(""); setExplanation("");
      setChoices(emptyChoices());
      setMulti(false);
      setImagePath(null);
      done("Question and choices saved.");
    } catch (err) {
      setError((err as { message?: string })?.message || "Could not save question.");
    } finally { setSaving(false); }
  }

  if (loading || !user || !isAdmin) return <div className="min-h-screen bg-background" />;

  return (
    <>
      <main className="fp-wrap pt-4 pb-24">
        <h1 className="mt-4 mb-8 text-4xl md:text-5xl font-semibold">Add quizzes</h1>

        {error && <Notice tone="error" text={error} onClose={() => setError(null)} />}
        {message && <Notice tone="success" text={message} onClose={() => setMessage(null)} />}

        <section className="rounded-2xl border border-border bg-card p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <ListPlus className="w-5 h-5 text-amber-700" />
            <h2 className="font-semibold text-lg">Choose course, section & subject</h2>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-4">
            <label className="space-y-2">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">University</span>
              <select
                value={universityId}
                onChange={(e) => setUniversityId(e.target.value)}
                className="w-full rounded-lg border border-amber-200 bg-card px-4 py-3 text-sm outline-none focus:border-primary"
              >
                {universities.length === 0 && <option value="">No universities</option>}
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Course</span>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary"
              >
                {filteredCourses.length === 0 && <option value="">No courses in this university</option>}
                {filteredCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {yearLabel(c.year, options)} · {c.title} (Q-bank)
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="flex items-center justify-between text-xs font-semibold first-letter:uppercase text-muted-foreground">
                <span>Section (group)</span>
                {groupId && (
                  <span className="flex items-center gap-1">
                    <button type="button" onClick={renameGroup} title="Rename section" className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-amber-700">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={deleteGroup} title="Delete section" className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-rose-700">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </span>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary"
              >
                {groups.length === 0 && <option value="">Create a section first</option>}
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="flex items-center justify-between text-xs font-semibold first-letter:uppercase text-muted-foreground">
                <span>Subject</span>
                {subjectId && (
                  <span className="flex items-center gap-1">
                    <button type="button" onClick={renameSubject} title="Rename subject" className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-amber-700">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={moveSubject} title="Move to another section" className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-primary">
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={deleteSubject} title="Delete subject" className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-rose-700">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </span>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary"
              >
                {subjects.length === 0 && <option value="">Create a subject first</option>}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
          </div>

          <form onSubmit={addGroup} className="mt-5 flex flex-col sm:flex-row gap-3">
            <input
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              placeholder={`New section${selectedCourse ? ` for ${selectedCourse.title}` : ""} (e.g. Cardiopulmonary)`}
              className="flex-1 rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={saving || !courseId || !newGroup.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border text-foreground px-5 py-3 text-sm font-semibold hover:bg-muted disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4" /> Create section
            </button>
          </form>

          <form onSubmit={addSubject} className="mt-3 flex flex-col sm:flex-row gap-3">
            <input
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="New subject (e.g. Myocardial Infarction)"
              className="flex-1 rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={saving || !groupId || !newSubject.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Create subject
            </button>
          </form>
        </section>

        <form onSubmit={addQuestion} className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Save className="w-5 h-5 text-emerald-700" />
            <h2 className="font-semibold text-lg">Question and choices</h2>
          </div>
          <label className="block space-y-2 mb-4">
            <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Question</span>
            <textarea
              value={stem}
              onChange={(e) => setStem(e.target.value)}
              placeholder="Write the quiz question here"
              className="min-h-32 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </label>

          <div className="mb-4">
            <QuestionImagePicker path={imagePath} onChange={setImagePath} />
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">
              {multi ? "Answers · tick every right one" : "Answers · pick the right one"}
            </span>
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={multi}
                onChange={(e) => {
                  const on = e.target.checked;
                  setMulti(on);
                  if (!on) {
                    setChoices((curr) => {
                      const first = curr.findIndex((c) => c.is_correct);
                      return curr.map((c, j) => ({ ...c, is_correct: j === (first === -1 ? 0 : first) }));
                    });
                  }
                }}
                className="accent-primary"
              />
              More than one answer
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {choices.map((c, i) => (
              <div key={i} className="rounded-xl border border-border bg-muted p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">
                    Answer {LETTERS[i] ?? i + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type={multi ? "checkbox" : "radio"}
                        name={multi ? undefined : "correct-answer"}
                        checked={c.is_correct}
                        onChange={() =>
                          setChoices((curr) =>
                            multi
                              ? curr.map((x, j) => (j === i ? { ...x, is_correct: !x.is_correct } : x))
                              : curr.map((x, j) => ({ ...x, is_correct: j === i })),
                          )
                        }
                        className="accent-primary"
                      />
                      Right
                    </label>
                    <button
                      type="button"
                      onClick={() => setChoices((curr) => curr.filter((_, j) => j !== i))}
                      disabled={choices.length <= 2}
                      title="Remove this answer"
                      className="p-1 rounded-md text-muted-foreground hover:text-rose-700 hover:bg-muted disabled:opacity-25"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  value={c.text}
                  onChange={(e) =>
                    setChoices((curr) => curr.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                  }
                  placeholder={`Choice ${LETTERS[i] ?? i + 1}`}
                  className="w-full rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
                />
              </div>
            ))}
          </div>

          {choices.length < LETTERS.length && (
            <button
              type="button"
              onClick={() => setChoices((curr) => [...curr, { text: "", is_correct: false }])}
              className="mb-4 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
            >
              <Plus className="w-3.5 h-3.5" /> Add choice
            </button>
          )}


          <label className="block space-y-2 mb-5">
            <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Explanation</span>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Optional explanation shown after answering"
              className="min-h-24 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </label>

          <button
            type="submit"
            disabled={saving || !subjectId}
            className="w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            Save question
          </button>
        </form>
        {subjectId && (
          <div className="mt-6">
            <QuestionListEditor subjectId={subjectId} />
          </div>
        )}
      </main>
    </>
  );
}

function Notice({ tone, text, onClose }: { tone: "success" | "error"; text: string; onClose: () => void }) {
  const isSuccess = tone === "success";
  return (
    <div
      className={`mb-6 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
        isSuccess
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-rose-200 bg-rose-50 text-rose-700"
      }`}
    >
      <span className="inline-flex items-center gap-2">
        {isSuccess && <CheckCircle2 className="w-4 h-4" />}
        {text}
      </span>
      <button onClick={onClose} className="opacity-70 hover:opacity-100" type="button">
        <X size={16} />
      </button>
    </div>
  );
}
