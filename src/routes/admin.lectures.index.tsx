import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { uploadLargeFile } from "@/lib/resumable-upload";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Save,
  PlayCircle,
  ListChecks,
  Upload,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  X,
  Video,
  Pencil,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { QuizQuestionModal, type EditingQuestion } from "@/components/lectures/QuizQuestionModal";
import { GrantAccessCard } from "@/components/lectures/GrantAccessCard";

export const Route = createFileRoute("/admin/lectures/")({
  validateSearch: (s: Record<string, unknown>) => ({
    courseId: typeof s.courseId === "string" ? s.courseId : "",
  }),
  head: () => ({ meta: [{ title: "Lectures admin — AquaQBank" }] }),
  component: AdminLecturesPage,
});

type Course = {
  id: string;
  title: string;
  year: number;
  semester?: number | null;
  published: boolean;
  university_id: string;
  intro_video_url: string | null;
  intro_video_storage_path: string | null;
  intro_free: boolean;
};
type Subject = { id: string; course_id: string; title: string; position: number; hidden?: boolean };
type Item = {
  id: string;
  subject_id: string;
  kind: "lecture" | "quiz";
  title: string;
  position: number;
  video_url: string | null;
  video_storage_path: string | null;
  pdf_url: string | null;
  pdf_storage_path: string | null;
  is_free: boolean;
};
type Quiz = { id: string; item_id: string };
type Question = {
  id: string;
  quiz_id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  published: boolean;
};
type QOption = { id: string; question_id: string; position: number; body: string; is_correct: boolean };

function AdminLecturesPage() {
  const { user, isAdmin, isRealAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { courseId: initialCourseId } = Route.useSearch();

  const [courses, setCourses] = useState<Course[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string>(initialCourseId);
  const [staffCourseIds, setStaffCourseIds] = useState<string[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [options, setOptions] = useState<QOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<{ quizId: string; initial: EditingQuestion | null; position: number } | null>(
    null,
  );

  const activeCourse = courses.find((c) => c.id === activeCourseId) ?? null;
  const isStaff = (staffCourseIds?.length ?? 0) > 0;
  const canOwnerEdit = isRealAdmin || isAdmin;

  // Who is staff on which lecture courses
  useEffect(() => {
    if (loading || !user) return;
    let cancelled = false;
    (async () => {
      const { data } = await (supabase.from as any)("lecture_staff")
        .select("course_id")
        .eq("user_id", user.id);
      if (!cancelled) setStaffCourseIds(((data ?? []) as { course_id: string }[]).map((r) => r.course_id));
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    else if (!loading && user && !isAdmin && staffCourseIds !== null && staffCourseIds.length === 0)
      guardRedirect(navigate);
  }, [loading, user, isAdmin, staffCourseIds, navigate]);

  async function loadCourses(staffIds: string[]) {
    let q = supabase
      .from("courses")
      .select("id,title,year,semester,published,university_id,intro_video_url,intro_video_storage_path,intro_free")
      .eq("kind", "lectures")
      .order("year")
      .order("title");
    if (!isAdmin) q = q.in("id", staffIds.length ? staffIds : ["00000000-0000-0000-0000-000000000000"]);
    const { data } = await q;
    const list = ((data ?? []) as unknown as Course[]);
    setCourses(list);
    setActiveCourseId((prev) => (prev && list.some((c) => c.id === prev) ? prev : (list[0]?.id ?? "")));
  }

  useEffect(() => {
    if (staffCourseIds === null) return;
    if (isAdmin || staffCourseIds.length) loadCourses(staffCourseIds);
  }, [isAdmin, staffCourseIds]);


  async function refreshSyllabus(cid: string) {
    const { data: subs } = await (supabase.from as any)("lecture_subjects")
      .select("id,course_id,title,position,hidden")
      .eq("course_id", cid)
      .order("position");
    const subjList = (subs ?? []) as Subject[];
    setSubjects(subjList);

    if (!subjList.length) {
      setItems([]);
      setQuizzes([]);
      setQuestions([]);
      setOptions([]);
      return;
    }
    const { data: its } = await (supabase.from as any)("lecture_items")
      .select("id,subject_id,kind,title,position,video_url,video_storage_path,pdf_url,pdf_storage_path,is_free")
      .in("subject_id", subjList.map((s) => s.id))
      .order("position");
    const itList = (its ?? []) as Item[];
    setItems(itList);

    const quizItemIds = itList.filter((i) => i.kind === "quiz").map((i) => i.id);
    if (!quizItemIds.length) {
      setQuizzes([]);
      setQuestions([]);
      setOptions([]);
      return;
    }
    const { data: qz } = await (supabase.from as any)("lecture_quizzes")
      .select("id,item_id")
      .in("item_id", quizItemIds);
    let qzList = (qz ?? []) as Quiz[];

    // Self-heal: any quiz item missing its lecture_quizzes row gets one inserted
    const missing = quizItemIds.filter((id) => !qzList.some((q) => q.item_id === id));
    if (missing.length) {
      await (supabase.from as any)("lecture_quizzes").insert(missing.map((id) => ({ item_id: id })));
      const { data: qz2 } = await (supabase.from as any)("lecture_quizzes")
        .select("id,item_id")
        .in("item_id", quizItemIds);
      qzList = (qz2 ?? []) as Quiz[];
    }
    setQuizzes(qzList);

    if (!qzList.length) {
      setQuestions([]);
      setOptions([]);
      return;
    }
    const { data: qs } = await (supabase.from as any)("lecture_quiz_questions")
      .select("id,quiz_id,position,prompt,explanation,published")
      .in("quiz_id", qzList.map((q) => q.id))
      .order("position");
    const qsList = (qs ?? []) as Question[];
    setQuestions(qsList);

    if (!qsList.length) {
      setOptions([]);
      return;
    }
    const { data: ops } = await (supabase.from as any)("lecture_quiz_options")
      .select("id,question_id,position,body,is_correct")
      .in("question_id", qsList.map((q) => q.id))
      .order("position");
    setOptions((ops ?? []) as QOption[]);
  }

  useEffect(() => {
    if (activeCourseId) refreshSyllabus(activeCourseId);
  }, [activeCourseId]);

  const itemsBySubject = useMemo(() => {
    const m = new Map<string, Item[]>();
    items.forEach((i) => {
      if (!m.has(i.subject_id)) m.set(i.subject_id, []);
      m.get(i.subject_id)!.push(i);
    });
    return m;
  }, [items]);

  const questionsByQuiz = useMemo(() => {
    const m = new Map<string, Question[]>();
    questions.forEach((q) => {
      if (!m.has(q.quiz_id)) m.set(q.quiz_id, []);
      m.get(q.quiz_id)!.push(q);
    });
    return m;
  }, [questions]);

  const optionsByQuestion = useMemo(() => {
    const m = new Map<string, QOption[]>();
    options.forEach((o) => {
      if (!m.has(o.question_id)) m.set(o.question_id, []);
      m.get(o.question_id)!.push(o);
    });
    return m;
  }, [options]);

  // --- Subject ops ---
  async function addSubject(title: string) {
    if (!title.trim() || !activeCourseId) return;
    const course = courses.find((c) => c.id === activeCourseId);
    if (!course) return;
    setBusy(true);
    const position = subjects.length;
    const { error } = await (supabase.from as any)("lecture_subjects")
      .insert({
        course_id: activeCourseId,
        university_id: course.university_id,
        title: title.trim(),
        position,
      });
    setBusy(false);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function renameSubject(id: string, title: string) {
    const { error } = await (supabase.from as any)("lecture_subjects").update({ title }).eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function toggleSubjectHidden(id: string, next: boolean) {
    const { error } = await (supabase.from as any)("lecture_subjects").update({ hidden: next }).eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function deleteSubject(id: string) {
    if (!confirm("Delete this subject and all its lectures and quizzes?")) return;
    const { error } = await (supabase.from as any)("lecture_subjects").delete().eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function reorderSubject(id: string, dir: -1 | 1) {
    const idx = subjects.findIndex((s) => s.id === id);
    const target = idx + dir;
    if (target < 0 || target >= subjects.length) return;
    const a = subjects[idx];
    const b = subjects[target];
    await (supabase.from as any)("lecture_subjects").update({ position: b.position }).eq("id", a.id);
    await (supabase.from as any)("lecture_subjects").update({ position: a.position }).eq("id", b.id);
    refreshSyllabus(activeCourseId);
  }

  // --- Item ops ---
  async function uploadTo(bucket: string, subjectId: string, file: File): Promise<string | null> {
    const key = `${subjectId}/${crypto.randomUUID()}-${file.name}`;
    try {
      await uploadLargeFile(bucket, key, file);
    } catch (e: any) {
      setError(e?.message || "Upload failed");
      return null;
    }
    return key;
  }

  async function addLecture(
    subjectId: string,
    title: string,
    videoUrl: string,
    file: File | null,
    pdfUrl: string,
    pdfFile: File | null,
  ) {
    if (!title.trim()) return;
    setBusy(true);
    const sublist = itemsBySubject.get(subjectId) ?? [];
    const position = sublist.length;
    let storagePath: string | null = null;
    if (file) {
      storagePath = await uploadTo("lecture-videos", subjectId, file);
      if (!storagePath) {
        setBusy(false);
        return;
      }
    }
    let pdfPath: string | null = null;
    if (pdfFile) {
      pdfPath = await uploadTo("lecture-pdfs", subjectId, pdfFile);
      if (!pdfPath) {
        setBusy(false);
        return;
      }
    }
    const { error } = await (supabase.from as any)("lecture_items").insert({
      subject_id: subjectId,
      kind: "lecture",
      title: title.trim(),
      position,
      video_url: videoUrl.trim() || null,
      video_storage_path: storagePath,
      pdf_url: pdfUrl.trim() || null,
      pdf_storage_path: pdfPath,
    });
    setBusy(false);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }

  async function setItemPdf(item: Item, pdfUrl: string, pdfFile: File | null) {
    setBusy(true);
    let pdfPath: string | null = item.pdf_storage_path;
    if (pdfFile) {
      const key = await uploadTo("lecture-pdfs", item.subject_id, pdfFile);
      if (!key) {
        setBusy(false);
        return;
      }
      pdfPath = key;
    }
    const { error } = await (supabase.from as any)("lecture_items")
      .update({ pdf_url: pdfUrl.trim() || null, pdf_storage_path: pdfPath })
      .eq("id", item.id);
    setBusy(false);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }

  async function removeItemPdf(item: Item) {
    if (!confirm("Remove the PDF from this lecture?")) return;
    setBusy(true);
    if (item.pdf_storage_path) {
      await supabase.storage.from("lecture-pdfs").remove([item.pdf_storage_path]);
    }
    const { error } = await (supabase.from as any)("lecture_items")
      .update({ pdf_url: null, pdf_storage_path: null })
      .eq("id", item.id);
    setBusy(false);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }

  async function addQuiz(subjectId: string, title: string) {
    if (!title.trim()) return;
    setBusy(true);
    const sublist = itemsBySubject.get(subjectId) ?? [];
    const position = sublist.length;
    const { data, error } = await (supabase.from as any)("lecture_items")
      .insert({ subject_id: subjectId, kind: "quiz", title: title.trim(), position })
      .select("id")
      .maybeSingle();
    if (error || !data) {
      setBusy(false);
      setError(error?.message ?? "Failed to create quiz");
      return;
    }
    const { error: qErr } = await (supabase.from as any)("lecture_quizzes").insert({ item_id: data.id });
    setBusy(false);
    if (qErr) setError(qErr.message);
    refreshSyllabus(activeCourseId);
  }

  async function deleteItem(id: string) {
    if (!confirm("Delete this item?")) return;
    const { error } = await (supabase.from as any)("lecture_items").delete().eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function reorderItem(subjectId: string, id: string, dir: -1 | 1) {
    const list = (itemsBySubject.get(subjectId) ?? []).slice().sort((a, b) => a.position - b.position);
    const idx = list.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const a = list[idx];
    const b = list[target];
    await (supabase.from as any)("lecture_items").update({ position: b.position }).eq("id", a.id);
    await (supabase.from as any)("lecture_items").update({ position: a.position }).eq("id", b.id);
    refreshSyllabus(activeCourseId);
  }
  async function renameItem(id: string, title: string) {
    const { error } = await (supabase.from as any)("lecture_items").update({ title }).eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }
  async function toggleItemFree(id: string, next: boolean) {
    const { error } = await (supabase.from as any)("lecture_items").update({ is_free: next }).eq("id", id);
    if (error) setError(error.message);
    else refreshSyllabus(activeCourseId);
  }

  async function deleteQuestion(id: string) {
    if (!confirm("Delete this question?")) return;
    await (supabase.from as any)("lecture_quiz_questions").delete().eq("id", id);
    refreshSyllabus(activeCourseId);
  }

  // --- Course intro video ---
  async function setIntro(url: string, file: File | null, intro_free: boolean) {
    if (!activeCourse) return;
    setBusy(true);
    let storagePath: string | null = activeCourse.intro_video_storage_path;
    if (file) {
      const key = `intro/${activeCourse.id}-${crypto.randomUUID()}-${file.name}`;
      try {
        await uploadLargeFile("lecture-videos", key, file);
      } catch (e: any) {
        setBusy(false);
        setError(e?.message || "Upload failed");
        return;
      }
      storagePath = key;
    }
    const { error } = await (supabase.from("courses") as any)
      .update({
        intro_video_url: url.trim() || null,
        intro_video_storage_path: storagePath,
        intro_free,
      })
      .eq("id", activeCourse.id);
    setBusy(false);
    if (error) setError(error.message);
    else loadCourses(staffCourseIds ?? []);
  }

  if (loading || !user || staffCourseIds === null || (!isAdmin && !isStaff))
    return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-6xl px-6 pt-32 pb-20">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl md:text-5xl font-semibold mb-2">
              {isAdmin ? "Lectures admin" : "Course editor"}
            </h1>
            <p className="text-muted-foreground text-sm">
              Build the syllabus for each lecture course: subjects, lecture videos, PDFs and quizzes.
            </p>
          </div>
          <Link
            to={isAdmin ? "/admin/courses" : "/admin/lecture-centre"}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" /> {isAdmin ? "Back to courses" : "Back to my courses"}
          </Link>
        </div>


        {error && (
          <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-700 hover:text-rose-700">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Course picker */}
        <div className="mb-8">
          <label className="text-xs font-semibold first-letter:uppercase text-muted-foreground mb-2 block">
            Lecture course
          </label>
          <select
            value={activeCourseId}
            onChange={(e) => setActiveCourseId(e.target.value)}
            className="w-full md:w-96 rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary"
          >
            {courses.length === 0 && <option value="">No lecture courses yet</option>}
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                Y{c.year}{c.semester ? ` (Sem ${c.semester})` : ""} · {c.title}
              </option>
            ))}
          </select>
        </div>

        {activeCourse && (
          <div className={`grid gap-6 items-start ${canOwnerEdit ? "lg:grid-cols-[1fr_360px]" : ""}`}>
            <div className="space-y-8 min-w-0">
              {canOwnerEdit && <IntroEditor course={activeCourse} onSave={setIntro} busy={busy} />}


              <section className="rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-lg">Subjects ({subjects.length})</h2>
                  <SubjectAdder onAdd={addSubject} busy={busy} />
                </div>

                {subjects.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    No subjects yet. Create one like "Myocardial Infarction".
                  </div>
                ) : (
                  <div className="space-y-3">
                    {subjects.map((s, i) => (
                      <SubjectBlock
                        key={s.id}
                        subject={s}
                        index={i}
                        total={subjects.length}
                        items={itemsBySubject.get(s.id) ?? []}
                        quizzes={quizzes}
                        questionsByQuiz={questionsByQuiz}
                        optionsByQuestion={optionsByQuestion}
                        onRename={(t) => renameSubject(s.id, t)}
                        onDelete={() => deleteSubject(s.id)}
                        onToggleHidden={(next) => toggleSubjectHidden(s.id, next)}
                        onReorder={(d) => reorderSubject(s.id, d)}
                        onAddLecture={(t, u, f, pu, pf) => addLecture(s.id, t, u, f, pu, pf)}
                        onAddQuiz={(t) => addQuiz(s.id, t)}
                        onDeleteItem={deleteItem}
                        onReorderItem={(id, d) => reorderItem(s.id, id, d)}
                        onRenameItem={renameItem}
                        onToggleFree={toggleItemFree}
                        onSetItemPdf={setItemPdf}
                        onRemoveItemPdf={removeItemPdf}
                        onEditQuestion={(quizId, q, position) => setModal({ quizId, initial: q, position })}
                        onDeleteQuestion={deleteQuestion}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            {canOwnerEdit && (
              <div className="space-y-6">
                <GrantAccessCard courseId={activeCourse.id} />
              </div>
            )}

          </div>
        )}
      </main>

      {modal && (
        <QuizQuestionModal
          quizId={modal.quizId}
          initial={modal.initial}
          position={modal.position}
          onClose={() => setModal(null)}
          onSaved={() => refreshSyllabus(activeCourseId)}
        />
      )}
    </div>
  );
}

function IntroEditor({
  course,
  onSave,
  busy,
}: {
  course: Course;
  onSave: (url: string, file: File | null, intro_free: boolean) => void;
  busy: boolean;
}) {
  const [url, setUrl] = useState(course.intro_video_url ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [free, setFree] = useState(course.intro_free);

  useEffect(() => {
    setUrl(course.intro_video_url ?? "");
    setFree(course.intro_free);
    setFile(null);
  }, [course.id, course.intro_free, course.intro_video_url]);

  return (
    <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
      <div className="flex items-center gap-2 mb-3">
        <Video className="text-emerald-700" size={18} />
        <h2 className="font-semibold text-lg">Intro / preview video</h2>
        {(course.intro_video_url || course.intro_video_storage_path) && (
          <CheckCircle2 className="text-emerald-700" size={16} />
        )}
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Shown on the course hero. Click the hero plays this video in a modal.
      </p>
      <div className="grid md:grid-cols-2 gap-3">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a URL (YouTube, Vimeo, or .mp4)"
          className="rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
        />
        <label className="rounded-lg border border-dashed border-border bg-muted px-4 py-3 text-sm cursor-pointer hover:border-foreground/30 flex items-center gap-2">
          <Upload size={14} />
          <span className="truncate">{file ? file.name : "Or upload an MP4 file…"}</span>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </label>
      </div>
      <label className="mt-4 flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
        <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} className="accent-primary" />
        Free intro — allow anyone (including signed-out users) to play this video
      </label>
      <button
        onClick={() => onSave(url, file, free)}
        disabled={busy}
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm px-5 py-2.5"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={14} />} Save intro video
      </button>
    </section>
  );
}

function SubjectAdder({ onAdd, busy }: { onAdd: (title: string) => void; busy: boolean }) {
  const [title, setTitle] = useState("");
  return (
    <div className="flex gap-2">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="New subject (e.g. Myocardial Infarction)"
        className="rounded-lg border border-border bg-card px-3 py-2 text-sm placeholder:text-muted-foreground outline-none focus:border-primary w-72"
      />
      <button
        onClick={() => {
          if (title.trim()) {
            onAdd(title);
            setTitle("");
          }
        }}
        disabled={busy || !title.trim()}
        className="rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm px-4 inline-flex items-center gap-1"
      >
        <Plus size={14} /> Add
      </button>
    </div>
  );
}

function SubjectBlock(props: {
  subject: Subject;
  index: number;
  total: number;
  items: Item[];
  quizzes: Quiz[];
  questionsByQuiz: Map<string, Question[]>;
  optionsByQuestion: Map<string, QOption[]>;
  onRename: (t: string) => void;
  onDelete: () => void;
  onToggleHidden: (next: boolean) => void;
  onReorder: (d: -1 | 1) => void;
  onAddLecture: (t: string, url: string, file: File | null, pdfUrl: string, pdfFile: File | null) => void;
  onAddQuiz: (t: string) => void;
  onDeleteItem: (id: string) => void;
  onReorderItem: (id: string, d: -1 | 1) => void;
  onRenameItem: (id: string, title: string) => void;
  onToggleFree: (id: string, next: boolean) => void;
  onSetItemPdf: (item: Item, pdfUrl: string, pdfFile: File | null) => void;
  onRemoveItemPdf: (item: Item) => void;
  onEditQuestion: (quizId: string, q: EditingQuestion | null, position: number) => void;
  onDeleteQuestion: (id: string) => void;
}) {
  const { subject, index, total, items, quizzes, questionsByQuiz, optionsByQuestion } = props;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(subject.title);
  const [open, setOpen] = useState(true);
  const [showLectureForm, setShowLectureForm] = useState(false);
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [newLecTitle, setNewLecTitle] = useState("");
  const [newLecUrl, setNewLecUrl] = useState("");
  const [newLecFile, setNewLecFile] = useState<File | null>(null);
  const [newLecPdfUrl, setNewLecPdfUrl] = useState("");
  const [newLecPdfFile, setNewLecPdfFile] = useState<File | null>(null);
  const [newQuizTitle, setNewQuizTitle] = useState("");

  const sortedItems = items.slice().sort((a, b) => a.position - b.position);

  return (
    <div className="rounded-xl border border-border bg-muted">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <div className="flex flex-col">
          <button onClick={() => props.onReorder(-1)} disabled={index === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
            <ChevronUp size={12} />
          </button>
          <button onClick={() => props.onReorder(1)} disabled={index === total - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
            <ChevronDown size={12} />
          </button>
        </div>
        <span className="grid place-items-center h-7 w-7 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-xs">
          {index + 1}
        </span>
        {editing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== subject.title) props.onRename(title.trim());
              setEditing(false);
            }}
            autoFocus
            className="flex-1 rounded border border-border bg-muted px-2 py-1 text-sm"
          />
        ) : (
          <button onClick={() => setEditing(true)} className="flex-1 text-left font-semibold text-foreground">
            {subject.title}
          </button>
        )}
        <button
          onClick={() => props.onToggleHidden(!subject.hidden)}
          className="text-xs px-2 py-1 rounded border border-border text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          title={subject.hidden ? "Hidden from students — click to show" : "Visible — click to hide"}
        >
          {subject.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
          {subject.hidden ? "Hidden" : "Visible"}
        </button>
        <button onClick={() => setOpen((v) => !v)} className="text-xs text-muted-foreground hover:text-foreground px-2">
          {open ? "Collapse" : "Expand"}
        </button>
        <button onClick={props.onDelete} className="text-rose-700 hover:text-rose-700 p-1">
          <Trash2 size={14} />
        </button>
      </div>

      {open && (
        <div className="p-4 space-y-3">
          {sortedItems.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-3">No lectures or quizzes yet.</div>
          ) : (
            sortedItems.map((it, i) => (
              <ItemBlock
                key={it.id}
                item={it}
                index={i}
                total={sortedItems.length}
                quiz={quizzes.find((q) => q.item_id === it.id) ?? null}
                questions={questionsByQuiz}
                options={optionsByQuestion}
                onDelete={() => props.onDeleteItem(it.id)}
                onReorder={(d) => props.onReorderItem(it.id, d)}
                onRename={(t) => props.onRenameItem(it.id, t)}
                onToggleFree={(next) => props.onToggleFree(it.id, next)}
                onSetPdf={(url, file) => props.onSetItemPdf(it, url, file)}
                onRemovePdf={() => props.onRemoveItemPdf(it)}
                onEditQuestion={props.onEditQuestion}
                onDeleteQuestion={props.onDeleteQuestion}
              />
            ))
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => {
                setShowLectureForm((v) => !v);
                setShowQuizForm(false);
              }}
              className="text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 inline-flex items-center gap-1"
            >
              <Plus size={12} /> Add lecture
            </button>
            <button
              onClick={() => {
                setShowQuizForm((v) => !v);
                setShowLectureForm(false);
              }}
              className="text-xs font-semibold px-3 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/10 inline-flex items-center gap-1"
            >
              <Plus size={12} /> Add quiz
            </button>
          </div>

          {showLectureForm && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 space-y-2">
              <input
                value={newLecTitle}
                onChange={(e) => setNewLecTitle(e.target.value)}
                placeholder="Lecture title (e.g. Pathophysiology of MI)"
                className="w-full rounded border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <input
                value={newLecUrl}
                onChange={(e) => setNewLecUrl(e.target.value)}
                placeholder="Video URL (YouTube / Vimeo / .mp4) — optional if uploading"
                className="w-full rounded border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <label className="block rounded border border-dashed border-border px-3 py-2 text-xs text-muted-foreground cursor-pointer hover:border-foreground/30">
                <Upload size={12} className="inline mr-1" />
                {newLecFile ? newLecFile.name : "Or upload an MP4…"}
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setNewLecFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <div className="pt-1 text-xs font-semibold first-letter:uppercase text-muted-foreground">
                PDF (notes / slides) — optional
              </div>
              <input
                value={newLecPdfUrl}
                onChange={(e) => setNewLecPdfUrl(e.target.value)}
                placeholder="PDF link — optional if uploading"
                className="w-full rounded border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <label className="block rounded border border-dashed border-border px-3 py-2 text-xs text-muted-foreground cursor-pointer hover:border-foreground/30">
                <Upload size={12} className="inline mr-1" />
                {newLecPdfFile ? newLecPdfFile.name : "Or upload a PDF…"}
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setNewLecPdfFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <button
                onClick={() => {
                  props.onAddLecture(newLecTitle, newLecUrl, newLecFile, newLecPdfUrl, newLecPdfFile);
                  setNewLecTitle("");
                  setNewLecUrl("");
                  setNewLecFile(null);
                  setNewLecPdfUrl("");
                  setNewLecPdfFile(null);
                  setShowLectureForm(false);
                }}
                disabled={
                  !newLecTitle.trim() ||
                  (!newLecUrl.trim() && !newLecFile && !newLecPdfUrl.trim() && !newLecPdfFile)
                }
                className="rounded-md bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground text-xs font-semibold px-3 py-2"
              >
                Save lecture
              </button>
            </div>
          )}

          {showQuizForm && (
            <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 space-y-2">
              <input
                value={newQuizTitle}
                onChange={(e) => setNewQuizTitle(e.target.value)}
                placeholder="Quiz title (e.g. MI quick check)"
                className="w-full rounded border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <button
                onClick={() => {
                  props.onAddQuiz(newQuizTitle);
                  setNewQuizTitle("");
                  setShowQuizForm(false);
                }}
                disabled={!newQuizTitle.trim()}
                className="rounded-md bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground text-xs font-semibold px-3 py-2"
              >
                Create quiz
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ItemBlock({
  item,
  index,
  total,
  quiz,
  questions,
  options,
  onDelete,
  onReorder,
  onRename,
  onToggleFree,
  onSetPdf,
  onRemovePdf,
  onEditQuestion,
  onDeleteQuestion,
}: {
  item: Item;
  index: number;
  total: number;
  quiz: Quiz | null;
  questions: Map<string, Question[]>;
  options: Map<string, QOption[]>;
  onDelete: () => void;
  onReorder: (d: -1 | 1) => void;
  onRename: (t: string) => void;
  onToggleFree: (next: boolean) => void;
  onSetPdf: (url: string, file: File | null) => void;
  onRemovePdf: () => void;
  onEditQuestion: (quizId: string, q: EditingQuestion | null, position: number) => void;
  onDeleteQuestion: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [expandQuiz, setExpandQuiz] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(item.pdf_url ?? "");
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const isLec = item.kind === "lecture";
  const hasPdf = !!(item.pdf_url || item.pdf_storage_path);
  const Icon = isLec ? PlayCircle : ListChecks;
  const tint = isLec ? "text-emerald-700 bg-emerald-50" : "text-primary bg-primary/10";

  const quizQuestions = quiz ? (questions.get(quiz.id) ?? []).slice().sort((a, b) => a.position - b.position) : [];

  return (
    <div className="rounded-lg border border-border bg-muted">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex flex-col">
          <button onClick={() => onReorder(-1)} disabled={index === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
            <ChevronUp size={11} />
          </button>
          <button onClick={() => onReorder(1)} disabled={index === total - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
            <ChevronDown size={11} />
          </button>
        </div>
        <span className={`grid place-items-center h-7 w-7 rounded-md ${tint}`}>
          <Icon size={14} />
        </span>
        {editing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== item.title) onRename(title.trim());
              setEditing(false);
            }}
            autoFocus
            className="flex-1 rounded border border-border bg-muted px-2 py-1 text-sm"
          />
        ) : (
          <button onClick={() => setEditing(true)} className="flex-1 text-left text-sm text-foreground truncate">
            {item.title}
            <span className="ml-2 text-xs first-letter:uppercase text-muted-foreground">{item.kind}</span>
          </button>
        )}

        <label
          title="Free for everyone"
          className={`inline-flex items-center gap-1 text-xs font-semibold first-letter:uppercase px-2 py-1 rounded-full cursor-pointer select-none border ${
            item.is_free
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-muted text-muted-foreground border-border hover:text-muted-foreground"
          }`}
        >
          <input
            type="checkbox"
            checked={item.is_free}
            onChange={(e) => onToggleFree(e.target.checked)}
            className="sr-only"
          />
          {item.is_free ? "Free" : "Paid"}
        </label>

        {isLec && (
          <button
            onClick={() => setPdfOpen((v) => !v)}
            className={`text-xs font-semibold first-letter:uppercase px-2 py-1 rounded-full border ${
              hasPdf
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-muted text-muted-foreground border-border hover:text-muted-foreground"
            }`}
          >
            {hasPdf ? "PDF" : "Add PDF"}
          </button>
        )}

        {!isLec && quiz && (
          <button onClick={() => setExpandQuiz((v) => !v)} className="text-xs text-primary hover:text-primary px-2">
            {expandQuiz ? "Hide questions" : `Questions (${quizQuestions.length})`}
          </button>
        )}
        <button onClick={onDelete} className="text-rose-700 hover:text-rose-700 p-1">
          <Trash2 size={12} />
        </button>
      </div>

      {isLec && pdfOpen && (
        <div className="border-t border-border p-3 space-y-2">
          <input
            value={pdfUrl}
            onChange={(e) => setPdfUrl(e.target.value)}
            placeholder="PDF link"
            className="w-full rounded border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <label className="block rounded border border-dashed border-border px-3 py-2 text-xs text-muted-foreground cursor-pointer hover:border-foreground/30">
            <Upload size={12} className="inline mr-1" />
            {pdfFile
              ? pdfFile.name
              : item.pdf_storage_path
                ? "Replace uploaded PDF…"
                : "Or upload a PDF…"}
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => {
                onSetPdf(pdfUrl, pdfFile);
                setPdfFile(null);
                setPdfOpen(false);
              }}
              disabled={!pdfUrl.trim() && !pdfFile && !item.pdf_storage_path}
              className="rounded-md bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground text-xs font-semibold px-3 py-2"
            >
              Save PDF
            </button>
            {hasPdf && (
              <button
                onClick={() => {
                  onRemovePdf();
                  setPdfOpen(false);
                }}
                className="rounded-md border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-semibold px-3 py-2"
              >
                Remove PDF
              </button>
            )}
          </div>
        </div>
      )}

      {!isLec && quiz && expandQuiz && (
        <div className="border-t border-border p-3 space-y-2">
          {quizQuestions.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-2">No questions yet.</div>
          ) : (
            quizQuestions.map((q, i) => {
              const opts = (options.get(q.id) ?? []).slice().sort((a, b) => a.position - b.position);
              return (
                <div
                  key={q.id}
                  className="rounded-md border border-border bg-muted p-3 flex items-start gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold first-letter:uppercase mb-1">
                      <span className="text-muted-foreground">Q{i + 1}</span>
                      {q.published ? (
                        <span className="text-emerald-700 inline-flex items-center gap-0.5">
                          <Eye size={10} /> Published
                        </span>
                      ) : (
                        <span className="text-amber-700 inline-flex items-center gap-0.5">
                          <EyeOff size={10} /> Draft
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-foreground whitespace-pre-wrap">{q.prompt}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {opts.length} choice{opts.length === 1 ? "" : "s"} ·{" "}
                      {opts.find((o) => o.is_correct)
                        ? `Correct: ${String.fromCharCode(65 + (opts.find((o) => o.is_correct)?.position ?? 0))}`
                        : "No correct answer set"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() =>
                        onEditQuestion(
                          quiz.id,
                          {
                            id: q.id,
                            prompt: q.prompt,
                            explanation: q.explanation,
                            published: q.published,
                            options: opts.map((o) => ({ id: o.id, body: o.body, is_correct: o.is_correct })),
                          },
                          q.position,
                        )
                      }
                      className="text-xs px-2 py-1 rounded-md bg-muted hover:bg-muted text-foreground inline-flex items-center gap-1"
                    >
                      <Pencil size={11} /> Edit
                    </button>
                    <button onClick={() => onDeleteQuestion(q.id)} className="text-rose-700 p-1">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
          <button
            onClick={() => onEditQuestion(quiz.id, null, quizQuestions.length)}
            className="w-full rounded-md border border-dashed border-primary/30 text-primary hover:bg-primary/10 text-xs font-semibold py-2 inline-flex items-center justify-center gap-1"
          >
            <Plus size={12} /> Add question
          </button>
        </div>
      )}
    </div>
  );
}
