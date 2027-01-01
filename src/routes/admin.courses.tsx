import { withTimeLimit, PADDLE_PRICE_WARNING } from "@/lib/time-limit";
import { EmptyCourseCopy } from "@/components/admin/EmptyCourseCopy";
import { PaymentsCheck } from "@/components/admin/PaymentsCheck";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { deleteQuestionsInSteps } from "@/lib/delete-in-steps";
import { guardRedirect } from "@/lib/guard-redirect";
import { autoNotify } from "@/lib/push.functions";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  Trash2,
  BookOpen,
  Users as UsersIcon,
  X,
  Check,
  Pencil,
  Upload,
  Eye,
  EyeOff,
  Save,
  RefreshCw,
  Loader2, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/image-compress";
import { useAuth, type Profile } from "@/hooks/useAuth";
import { coursePhoto } from "@/components/home/front/photos";
import { publicCourseImageUrl, resolveCourseImageUrl } from "@/lib/course-image";
import {
  useCourseOptions,
  isAllYearsCourse,
  isZeroCourse,
  yearLabel,
  getYearSortPriority,
  hasSemesterSupport,
} from "@/lib/course-options";
import { CourseOptionsManager } from "@/components/admin/CourseOptionsManager";
import {
  syncPaddleCoursePrice,
  syncAllCoursesToPaddle,
} from "@/utils/payments.functions";
import { toast } from "sonner";
import {
  fetchCourseSemestersMap,
  enrichCoursesWithSemesters,
  persistCourseSemester,
} from "@/lib/course-semester-store";

function CourseThumb({ value, className }: { value: string | null; className?: string }) {
  // The bucket is public: use the fixed public URL (no request to storage). Only if the picture fails to load do we ask for a signed one,
  // so opening this page with many courses no longer makes one storage query per course.
  const [url, setUrl] = useState<string | null>(() => publicCourseImageUrl(value));
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    setUrl(publicCourseImageUrl(value));
    setSigned(false);
  }, [value]);
  const ours = coursePhoto(value);
  if (ours) {
    return <img src={ours.src} alt="" className={className} style={{ objectPosition: ours.focus }} />;
  }
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      className={className}
      onError={() => {
        if (signed) return;
        setSigned(true);
        void resolveCourseImageUrl(value).then((u) => u && setUrl(u));
      }}
    />
  );
}

export const Route = createFileRoute("/admin/courses")({
  head: () => ({ meta: [{ title: "Courses Control — AquaQBank" }] }),
  component: AdminCoursesPage,
});

type Course = {
  id: string;
  title: string;
  year: number;
  semester?: number | null;
  price: number;
  paddle_price_id?: string | null;
  category: string;
  exam_type: string;
  image_url: string | null;
  subjects_count: number;
  questions_count_mid: number;
  questions_count_final: number;
  published: boolean;
  /** Present once the coming_soon migration has been applied. */
  coming_soon?: boolean;
  created_at: string;
  kind: "questions" | "lectures";
  university_id: string | null;
};

type University = { id: string; name: string; short_name: string | null };


type Enrollment = { id: string; user_id: string; course_id: string };

type KindFilter = "all" | "questions" | "lectures";


function AdminCoursesPage() {
  const { user, isAdmin, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const options = useCourseOptions();

  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courseQuery, setCourseQuery] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [universities, setUniversities] = useState<University[]>([]);
  const [uniFilter, setUniFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");

  // new course form
  const [title, setTitle] = useState("");
  const [year, setYear] = useState<number>(1);
  const [semester, setSemester] = useState<number | null>(null);
  const [price, setPrice] = useState<string>("");
  const [paddlePriceId, setPaddlePriceId] = useState<string>("");
  const [examType, setExamType] = useState<string>("MINI-OSCE");
  const [kind, setKind] = useState<"questions" | "lectures">("questions");
  const [universityId, setUniversityId] = useState<string>("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);

  async function handleSyncAllPaddle() {
    setBulkSyncing(true);
    setError(null);
    try {
      const res = await syncAllCoursesToPaddle({ data: { environment: "live" } });
      const syncedCount = (res as any)?.synced ?? (res as any)?.reconciled ?? 0;
      const totalCount = (res as any)?.total ?? 0;
      toast.success(`Successfully synced ${syncedCount} of ${totalCount} courses to Paddle!`);
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || "Bulk Paddle sync failed");
      setError(e?.message || "Failed to sync courses to Paddle");
    } finally {
      setBulkSyncing(false);
    }
  }

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    else if (!loading && user && !isAdmin) guardRedirect(navigate);
  }, [loading, user, isAdmin, navigate]);

  // The Paddle sync used to start by itself every time this page opened: it called Paddle (several requests per course, one after the other)
  // for every paid course without a Paddle price, which froze the page for minutes. It now runs only from the "Sync all" button.

  /** After a change: this page is read again, and so is every page of the site that shows courses. */
  function changed() {
    void queryClient.invalidateQueries();
    return refresh();
  }

  async function refresh() {
    const [c, u, e, un, semMap] = await Promise.all([
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_courses").select("id,user_id,course_id"),
      supabase.from("universities").select("id,name,short_name").eq("is_active", true).order("sort_order"),
      fetchCourseSemestersMap(),
    ]);
    if (c.error) setError(c.error.message);
    else {
      const list = (c.data as Course[]) ?? [];
      enrichCoursesWithSemesters(list, semMap);
      setCourses(list);
    }
    if (!u.error) setUsers((u.data as Profile[]) ?? []);
    if (!e.error) setEnrollments((e.data as Enrollment[]) ?? []);
    if (!un.error) {
      const list = (un.data as University[]) ?? [];
      setUniversities(list);
      if (!universityId && list[0]) setUniversityId(list[0].id);
    }
  }

  // Keep the pickers on a valid option whenever the admin edits the lists.
  useEffect(() => {
    if (options.exam_type[0] && !options.exam_type.some((o) => o.value === examType)) {
      setExamType(options.exam_type[0].value);
    }
    if (options.year[0] && !options.year.some((o) => Number(o.value) === year)) {
      setYear(Number(options.year[0].value) || 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  useEffect(() => {
    if (isAdmin) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);


  const filteredCourses = useMemo(() => {
    const q = courseQuery.trim().toLowerCase();
    let list = courses;
    if (kindFilter !== "all") list = list.filter((c) => (c.kind ?? "questions") === kindFilter);
    if (uniFilter !== "all") list = list.filter((c) => c.university_id === uniFilter);
    if (yearFilter !== "all") {
      list = list.filter((c) => {
        if (yearFilter === "zero") return isZeroCourse(c.year, options);
        if (yearFilter === "all_years") return isAllYearsCourse(c.year, options);
        return String(c.year) === yearFilter;
      });
    }
    if (semesterFilter !== "all") {
      list = list.filter((c) => {
        if (semesterFilter === "none") return !c.semester;
        return String(c.semester) === semesterFilter;
      });
    }
    if (q) {
      list = list.filter(
        (c) => c.title.toLowerCase().includes(q) || String(c.year).includes(q),
      );
    }
    return [...list].sort((a, b) => {
      const pA = getYearSortPriority(a.year, options);
      const pB = getYearSortPriority(b.year, options);
      if (pA !== pB) return pA - pB;
      return a.title.localeCompare(b.title);
    });
  }, [courses, courseQuery, kindFilter, uniFilter, yearFilter, semesterFilter, options]);



  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q),
    );
  }, [users, userQuery]);

  function enrollmentsFor(uid: string) {
    return enrollments.filter((e) => e.user_id === uid);
  }

  async function addCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (!universityId) {
      setError("Pick a university for this course.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const payload: any = {
      title: title.trim(),
      year,
      semester: hasSemesterSupport(year, options) ? (Number(semester) || null) : null,
      price: Number(price) || 0,
      paddle_price_id: paddlePriceId.trim() || null,
      // Not shown any more, but the column still wants a word.
      category: "major",
      exam_type: kind === "lectures" ? "LECTURES" : examType,
      kind,
      university_id: universityId,
      created_by: user!.id,
    };

    if (payload.price > 0 && !payload.paddle_price_id) {
      try {
        // Adding a course must never wait on Paddle for long: give it 12 seconds, then save the course and sync later from "Sync all".
        const syncRes: any = await Promise.race([
          syncPaddleCoursePrice({
            data: {
              title: payload.title,
              price: payload.price,
              environment: "live",
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Paddle sync timed out")), 12000)),
        ]);
        if (syncRes?.paddlePriceId) {
          payload.paddle_price_id = syncRes.paddlePriceId;
        }
      } catch (syncErr) {
        console.warn("Auto-sync to Paddle failed:", syncErr);
      }
    }

    let insertPayload = { ...payload };
    let { data: insertedData, error } = await (supabase.from("courses") as any)
      .insert(insertPayload)
      .select("id")
      .maybeSingle();

    if (error && (error.message?.toLowerCase().includes("semester") || (error as any).code === "PGRST204")) {
      console.warn("Retrying course insert without semester column (migration pending):", error);
      delete insertPayload.semester;
      const retry = await (supabase.from("courses") as any)
        .insert(insertPayload)
        .select("id")
        .maybeSingle();
      if (!retry.error) {
        error = null;
        insertedData = retry.data;
      } else {
        error = retry.error;
      }
    }

    if (!error && !insertedData?.id) error = { message: "The course was not added. Sign in again as an admin and try once more." };
    if (!error && insertedData?.id && hasSemesterSupport(year, options) && semester) {
      await persistCourseSemester(insertedData.id, semester);
    }
    setSubmitting(false);
    if (error) {
      setError(error.message);
      toast.error(error.message);
      return;
    }
    toast.success(`"${payload.title}" was added. Students can't see it until you publish it.`, { duration: 8000 });
    setTitle("");
    setPrice("");
    setPaddlePriceId("");
    setYear(Number(options.year[0]?.value) || 1);
    setSemester(null);
    setExamType(options.exam_type[0]?.value ?? "MINI-OSCE");
    setKind("questions");
    await changed();
    // The new course opens, to be given its cover and published.
    const { data: added } = await supabase.from("courses").select("*").eq("id", insertedData.id).maybeSingle();
    if (added) setEditingCourse({ ...(added as unknown as Course), semester: payload.semester });
  }



  async function deleteCourse(course: Course) {
    if (deleting) return;
    if (!confirm(`Delete "${course.title}" with all its topics and questions, for everyone? This can't be undone.`)) return;
    setError(null);
    setDeleting("Deleting…");
    try {
      // The questions go a few at a time: in one go they kept the whole site waiting, or the delete was refused.
      const { data: topics, error: topicsErr } = await (supabase.from as any)("subjects")
        .select("id,subject_groups!inner(course_id)")
        .eq("subject_groups.course_id", course.id);
      if (topicsErr) throw new Error(topicsErr.message);
      await deleteQuestionsInSteps(supabase, (topics ?? []).map((t: any) => t.id), (done, total) => {
        if (total) setDeleting(`Deleting ${done} of ${total} questions. Keep this page open.`);
      });
      const { data: gone, error } = await supabase.from("courses").delete().eq("id", course.id).select("id");
      if (error) throw new Error(error.message);
      if (!gone?.length) throw new Error("You may not have permission.");
      toast.success(`"${course.title}" was deleted.`);
      setEditingCourse(null);
    } catch (e: any) {
      const text = `The course was not fully deleted: ${e?.message ?? e} Wait a minute and delete it again to finish.`;
      setError(text);
      toast.error(text, { duration: 10000 });
    } finally {
      setDeleting(null);
      void changed();
    }
  }

  async function grantCourse(uid: string, cid: string) {
    const { error } = await supabase
      .from("user_courses")
      .insert({ user_id: uid, course_id: cid, granted_by: user!.id });
    if (error) setError(error.message);
    else refresh();
  }

  async function revokeCourse(uid: string, cid: string) {
    const { error } = await supabase
      .from("user_courses")
      .delete()
      .eq("user_id", uid)
      .eq("course_id", cid);
    if (error) setError(error.message);
    else refresh();
  }

  if (loading || !user || !isAdmin) return <><div className="min-h-screen" /></>;

  return (
    <>
    <div className="min-h-screen text-foreground">
      <main className="mx-auto max-w-6xl px-6 pt-32 pb-20">
        <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-4xl md:text-5xl font-semibold mb-2">Courses Control</h1>
            <p className="text-muted-foreground">
              Create courses, upload covers, set details and publish them for students.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncAllPaddle}
            disabled={bulkSyncing}
            className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {bulkSyncing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Syncing with Paddle…
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" /> Sync All with Paddle
              </>
            )}
          </button>
        </div>

        <PaymentsCheck />

        {error && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <p className="font-semibold text-rose-700">{error}</p>
                {error.toLowerCase().includes("semester") && (
                  <div className="rounded-lg bg-muted border border-border p-3 text-xs text-foreground space-y-2">
                    <p className="font-medium text-amber-700">
                      The Supabase database requires the 'semester' column migration to be executed once in your Supabase SQL Editor:
                    </p>
                    <code className="block bg-muted p-2 rounded text-emerald-700 font-mono text-xs select-all overflow-x-auto">
                      ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS semester smallint CHECK (semester IN (1, 2) OR semester IS NULL); NOTIFY pgrst, 'reload schema';
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          "ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS semester smallint CHECK (semester IN (1, 2) OR semester IS NULL);\nGRANT ALL (semester) ON public.courses TO authenticated;\nGRANT SELECT (semester) ON public.courses TO anon;\nNOTIFY pgrst, 'reload schema';"
                        );
                        toast.success("SQL command copied to clipboard! Paste and run it in Supabase SQL Editor.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold transition"
                    >
                      Copy SQL to Clipboard
                    </button>
                  </div>
                )}
              </div>
              <button onClick={() => setError(null)} className="text-rose-700 hover:text-rose-700 p-1">
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        <CourseOptionsManager setError={setError} />

        {/* Add course */}
        <section className="rounded-2xl border border-border bg-card p-6 mb-10">
          <div className="flex items-center gap-2 mb-4">
            <Plus size={18} className="text-emerald-700" />
            <h2 className="font-semibold text-lg">Add New Course</h2>
          </div>
          {/* Type segmented control — choose where this course shows up */}
          <div className="mb-4 inline-flex rounded-lg border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setKind("questions")}
              className={`px-4 py-2 text-xs font-semibold first-letter:uppercase rounded-md transition-colors ${
                kind === "questions" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Questions course
            </button>
            <button
              type="button"
              onClick={() => setKind("lectures")}
              className={`px-4 py-2 text-xs font-semibold first-letter:uppercase rounded-md transition-colors ${
                kind === "lectures" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Lectures course
            </button>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            {kind === "questions"
              ? "Appears on the Courses page. Has subjects, mid/final question counts, and exam type."
              : "Appears on the new Lectures page. Just title, year, price, image — lecture videos come next."}
          </p>
          <form onSubmit={addCourse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <select
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="md:col-span-12 rounded-lg border border-amber-200 bg-card px-3 py-3 text-sm outline-none focus:border-primary"
              required
            >
              <option value="">— Pick a university —</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>


            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Course title (e.g. Anatomy I)"
              className="md:col-span-4 rounded-lg border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
              required
            />
            <select
              value={year}
              onChange={(e) => {
                const yVal = Number(e.target.value);
                setYear(yVal);
                if (!hasSemesterSupport(yVal, options)) setSemester(null);
              }}
              className="md:col-span-2 rounded-lg border border-border bg-card px-3 py-3 text-sm outline-none focus:border-primary"
            >
              {[...options.year]
                .sort(
                  (a, b) =>
                    getYearSortPriority(Number(a.value), options) -
                    getYearSortPriority(Number(b.value), options),
                )
                .map((o) => (
                  <option key={o.id} value={Number(o.value)}>
                    {o.label}
                  </option>
                ))}
            </select>
            {hasSemesterSupport(year, options) && (
              <select
                value={semester ?? ""}
                onChange={(e) => setSemester(e.target.value ? Number(e.target.value) : null)}
                className="md:col-span-2 rounded-lg border border-emerald-200 bg-card px-3 py-3 text-sm outline-none focus:border-primary text-emerald-700"
              >
                <option value="">Sem: Unassigned</option>
                <option value="1">1st Semester (الفصل الأول)</option>
                <option value="2">2nd Semester (الفصل الثاني)</option>
              </select>
            )}
            {kind === "questions" && (
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="md:col-span-2 rounded-lg border border-border bg-card px-3 py-3 text-sm outline-none focus:border-primary"
              >
                {options.exam_type.map((o) => (
                  <option key={o.id} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            <div className="md:col-span-2 relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                $
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-border bg-card pl-7 pr-3 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
                required
              />
            </div>
            <input
              value={paddlePriceId}
              onChange={(e) => setPaddlePriceId(e.target.value)}
              placeholder="Payment price ID (required for paid courses)"
              className="md:col-span-4 rounded-lg border border-border bg-card px-3 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={submitting}
              className="md:col-span-12 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm py-3 transition-colors"
            >
              {submitting ? "Adding…" : "Add Course"}
            </button>
          </form>
        </section>

        {/* All courses */}
        <section className="mb-12">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h2 className="text-xl font-semibold">
              {filteredCourses.length} {filteredCourses.length === 1 ? "Course" : "Courses"}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Type</span>
              <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
                {(["all", "questions", "lectures"] as KindFilter[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKindFilter(k)}
                    className={`capitalize px-3 py-1 rounded transition-colors ${
                      kindFilter === k ? "bg-card text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {k === "all" ? "All" : k === "questions" ? "Questions" : "Lectures"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">University</span>
              <select
                value={uniFilter}
                onChange={(e) => setUniFilter(e.target.value)}
                className="min-w-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs outline-none focus:border-primary"
              >
                <option value="all">All universities</option>
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div className="flex max-w-full items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Year</span>
              <div className="inline-flex max-w-full overflow-x-auto whitespace-nowrap rounded-lg border border-border bg-muted p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setYearFilter("all")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    yearFilter === "all" ? "bg-card text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setYearFilter("zero")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    yearFilter === "zero"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Zero Course
                </button>
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYearFilter(String(y))}
                    className={`px-2 py-1 rounded transition-colors ${
                      yearFilter === String(y)
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Y{y}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setYearFilter("all_years")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    yearFilter === "all_years"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All Years
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Semester</span>
              <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSemesterFilter("all")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    semesterFilter === "all" ? "bg-card text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSemesterFilter("1")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    semesterFilter === "1" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sem 1
                </button>
                <button
                  type="button"
                  onClick={() => setSemesterFilter("2")}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    semesterFilter === "2" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sem 2
                </button>
              </div>
            </div>
          </div>
          <div className="relative mb-4">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={courseQuery}
              onChange={(e) => setCourseQuery(e.target.value)}
              placeholder="Search courses by title or year…"
              className="w-full rounded-xl border border-border bg-card pl-11 pr-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </div>


          {filteredCourses.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No courses yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCourses.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setEditingCourse(c)}
                  className="group text-left rounded-xl border border-border bg-card p-4 hover:border-foreground/30 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 rounded-lg bg-muted overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {c.image_url ? (
                        <CourseThumb value={c.image_url} className="h-full w-full object-cover" />
                      ) : (
                        <div className="text-muted-foreground">
                          <BookOpen size={20} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="font-semibold leading-snug truncate">{c.title}</div>
                        {c.published ? (
                          <Eye size={14} className="text-emerald-700 shrink-0" />
                        ) : (
                          <EyeOff size={14} className="text-muted-foreground shrink-0" />
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                        {!c.published && (
                          <span className="rounded-full bg-foreground px-2 py-0.5 font-semibold text-background">Hidden</span>
                        )}
                        {c.coming_soon && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">Coming soon</span>
                        )}
                        {(c.kind ?? "questions") === "lectures" ? (
                          <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 font-semibold first-letter:uppercase">
                            Lectures
                          </span>
                        ) : (
                          <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-semibold first-letter:uppercase">
                            Questions
                          </span>
                        )}
                        {(c.kind ?? "questions") === "questions" && (
                          <>
                            <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-medium">
                              {c.exam_type}
                            </span>
                          </>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            isZeroCourse(c.year, options)
                              ? "bg-primary/10 text-primary border border-primary/30"
                              : isAllYearsCourse(c.year, options)
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-primary/10 text-primary"
                          }`}
                        >
                          {isZeroCourse(c.year, options)
                            ? "Zero Course"
                            : isAllYearsCourse(c.year, options)
                              ? "All Years"
                              : `Y${c.year}`}
                        </span>
                        {c.semester === 1 && (
                          <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 font-medium">
                            Sem 1
                          </span>
                        )}
                        {c.semester === 2 && (
                          <span className="rounded-full bg-primary/10 text-primary border border-primary/30 px-2 py-0.5 font-medium">
                            Sem 2
                          </span>
                        )}
                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 font-medium">
                          ${Number(c.price).toFixed(2)}
                        </span>
                        {c.paddle_price_id && c.paddle_price_id.startsWith("pri_") ? (
                          <span
                            className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 font-medium"
                            title={`Paddle Price ID: ${c.paddle_price_id}`}
                          >
                            ✓ Paddle Synced
                          </span>
                        ) : Number(c.price) > 0 ? (
                          <span className="rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 font-medium">
                            Not in Paddle
                          </span>
                        ) : null}
                        {c.university_id && (
                          <span className="rounded-full bg-muted text-foreground px-2 py-0.5 font-medium">
                            {universities.find((u) => u.id === c.university_id)?.short_name ??
                              universities.find((u) => u.id === c.university_id)?.name ??
                              "Uni"}
                          </span>
                        )}
                        {!c.university_id && (
                          <span className="rounded-full bg-rose-50 text-rose-700 px-2 py-0.5 font-medium">
                            No university
                          </span>
                        )}
                      </div>


                    </div>
                    <Pencil size={14} className="text-muted-foreground group-hover:text-foreground shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Users + assignments */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <UsersIcon size={18} className="text-primary" />
            <h2 className="font-semibold text-lg">User Access</h2>
          </div>
          <div className="relative mb-4">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search users by name, username or email…"
              className="w-full rounded-xl border border-border bg-card pl-11 pr-4 py-3 text-sm placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-border bg-card max-h-[480px] overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No users found.</div>
              ) : (
                <ul className="divide-y divide-border">
                  {filteredUsers.map((u) => {
                    const count = enrollmentsFor(u.id).length;
                    const active = selectedUser?.id === u.id;
                    return (
                      <li key={u.id}>
                        <button
                          onClick={() => setSelectedUser(u)}
                          className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                            active ? "bg-muted" : "hover:bg-muted"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">
                              {u.full_name || u.username}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">@{u.username}</div>
                          </div>
                          <span className="shrink-0 rounded-full bg-muted text-foreground px-2 py-0.5 text-xs">
                            {count}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="lg:col-span-3 rounded-xl border border-border bg-card p-5 min-h-[480px]">
              {!selectedUser ? (
                <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                  Select a user to manage their course access.
                </div>
              ) : (
                <>
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs first-letter:uppercase text-muted-foreground">
                        Managing access for
                      </div>
                      <div className="text-lg font-semibold">
                        {selectedUser.full_name || selectedUser.username}
                      </div>
                      <div className="text-xs text-muted-foreground">{selectedUser.email}</div>
                    </div>
                    <button
                      onClick={() => setSelectedUser(null)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="text-xs first-letter:uppercase text-muted-foreground mb-2">
                    Courses ({enrollmentsFor(selectedUser.id).length} granted)
                  </div>
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {courses.length === 0 ? (
                      <div className="text-sm text-muted-foreground">No courses to assign yet.</div>
                    ) : (
                      courses.map((c) => {
                        const has = enrollmentsFor(selectedUser.id).some(
                          (e) => e.course_id === c.id,
                        );
                        return (
                          <div
                            key={c.id}
                            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                              has
                                ? "border-emerald-200 bg-emerald-50"
                                : "border-border bg-muted"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate flex items-center gap-2">
                                {has && <Check size={14} className="text-emerald-700 shrink-0" />}
                                {c.title}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {yearLabel(c.year, options)} · ${Number(c.price).toFixed(2)}
                              </div>
                            </div>
                            {has ? (
                              <button
                                onClick={() => revokeCourse(selectedUser.id, c.id)}
                                className="shrink-0 inline-flex items-center gap-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-primary-foreground text-xs font-semibold px-3 py-1.5 transition-colors"
                              >
                                <Trash2 size={13} /> Remove
                              </button>
                            ) : (
                              <button
                                onClick={() => grantCourse(selectedUser.id, c.id)}
                                className="shrink-0 inline-flex items-center gap-1.5 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold px-3 py-1.5 transition-colors"
                              >
                                <Plus size={13} /> Add
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

      </main>

      {editingCourse && (
        <EditCourseModal
          key={editingCourse.id}
          course={editingCourse}
          onClose={() => setEditingCourse(null)}
          onSaved={() => {
            setEditingCourse(null);
            void changed();
          }}
          onDelete={() => deleteCourse(editingCourse)}
          deleting={deleting}
          setError={setError}
        />
      )}
    </div>
    </>
  );
}

function EditCourseModal({
  course,
  onClose,
  onSaved,
  onDelete,
  deleting,
  setError: setPageError,
}: {
  course: Course;
  onClose: () => void;
  onSaved: () => void;
  onDelete: () => void;
  /** How far the delete has come, while it runs. */
  deleting: string | null;
  setError: (m: string | null) => void;
}) {
  // The page's own message is behind this window, so it is also said here.
  const [problem, setProblem] = useState<string | null>(null);
  const setError = (m: string | null) => {
    setProblem(m);
    setPageError(m);
  };
  const [title, setTitle] = useState(course.title);
  const [price, setPrice] = useState(String(course.price));
  const [paddlePriceId, setPaddlePriceId] = useState(course.paddle_price_id ?? "");
  const [year, setYear] = useState(course.year);
  const [semester, setSemester] = useState<number | null>(course.semester ?? null);
  const options = useCourseOptions();
  const [examType, setExamType] = useState(course.exam_type);
  const [subjects, setSubjects] = useState(String(course.subjects_count));
  const [qMid, setQMid] = useState(String(course.questions_count_mid));
  const [qFinal, setQFinal] = useState(String(course.questions_count_final));
  const [imageUrl, setImageUrl] = useState(course.image_url);
  const published = course.published;
  const [comingSoon, setComingSoon] = useState(!!course.coming_soon);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncingPaddle, setSyncingPaddle] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleAutoGeneratePrice() {
    if (Number(price) <= 0) {
      setError("Please set a price greater than 0 first.");
      return;
    }
    setSyncingPaddle(true);
    setError(null);
    try {
      const res = await syncPaddleCoursePrice({
        data: {
          courseId: course.id,
          title: title.trim(),
          price: Number(price),
          environment: "live",
        },
      });
      if (res.paddlePriceId) {
        setPaddlePriceId(res.paddlePriceId);
        toast.success(`Paddle price generated: ${res.paddlePriceId}`);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to generate Paddle price");
    } finally {
      setSyncingPaddle(false);
    }
  }

  async function uploadImage(file: File) {
    setUploading(true);
    setError(null);
    try {
      const img = await compressImage(file, { maxEdge: 1600 });
      const path = `${course.id}/${Date.now()}.${img.ext}`;
      const { error: upErr } = await supabase.storage
        .from("course-images")
        .upload(path, img.file, { cacheControl: "31536000", upsert: true, contentType: img.contentType });
      if (upErr) throw upErr;
      // Store the storage path (bucket is private — UI resolves a signed URL).
      setImageUrl(path);
    } catch (e: any) {
      setError(e?.message || "The picture could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function save(nextPublished?: boolean) {
    if (!title.trim()) {
      setError("Write the name of the course first.");
      return;
    }
    setSaving(true);
    setError(null);
    const finalPublished = nextPublished ?? published;
    let finalPaddlePriceId = paddlePriceId.trim() || null;

    const priceChanged = Number(price) !== Number(course.price);
    let paddleFailed = false;
    // A new name alone needs nothing from Paddle: the product is matched by course id.
    if (Number(price) > 0 && (!finalPaddlePriceId || priceChanged)) {
      try {
        const res = await withTimeLimit(syncPaddleCoursePrice({
          data: {
            courseId: course.id,
            title: title.trim(),
            price: Number(price),
            environment: "live",
          },
        }));
        if (res.paddlePriceId) {
          finalPaddlePriceId = res.paddlePriceId;
          setPaddlePriceId(finalPaddlePriceId || "");
        }
      } catch (err) {
        console.warn("Auto-sync on save failed:", err);
        paddleFailed = true;
      }
    }

    const updatePayload: Record<string, any> = {
      title: title.trim(),
      price: Number(price) || 0,
      paddle_price_id: finalPaddlePriceId,
      year,
      semester: hasSemesterSupport(year, options) ? (Number(semester) || null) : null,
      exam_type: examType,
      subjects_count: Number(subjects) || 0,
      questions_count_mid: Number(qMid) || 0,
      questions_count_final: Number(qFinal) || 0,
      image_url: imageUrl,
      published: finalPublished,
      // Only sent when changed, so saving still works before the coming_soon migration is applied.
      ...(comingSoon !== !!course.coming_soon ? { coming_soon: comingSoon } : {}),
    };

    let { data: saved, error } = await supabase
      .from("courses")
      .update(updatePayload as any)
      .eq("id", course.id)
      .select("id");

    if (error && (error.message?.toLowerCase().includes("semester") || (error as any).code === "PGRST204")) {
      console.warn("Retrying course update without semester column (migration pending):", error);
      const fallbackPayload = { ...updatePayload };
      delete fallbackPayload.semester;
      const retry = await supabase
        .from("courses")
        .update(fallbackPayload as any)
        .eq("id", course.id)
        .select("id");
      if (!retry.error) {
        error = null;
        saved = retry.data;
        toast.warning(
          "Course updated! Note: The 'semester' column needs to be added to your Supabase database in SQL Editor to store semester choices.",
          { duration: 8000 }
        );
      } else {
        error = retry.error;
      }
    }

    // A refused change raises no error, it just changes nothing.
    if (!error && !saved?.length) {
      setSaving(false);
      setError("Nothing was saved: your account may not have permission. Sign in again as an admin and try once more.");
      return;
    }

    const effectiveSem = hasSemesterSupport(year, options) ? (Number(semester) || null) : null;
    try {
      if (effectiveSem !== (course.semester ?? null)) await persistCourseSemester(course.id, effectiveSem);
    } catch (e) {
      console.warn("persistCourseSemester failed:", e);
    }

    setSaving(false);
    if (error) {
      setError(
        error.message?.includes("coming_soon")
          ? "The Coming soon option needs a database update first. Ask Lovable to apply the migration 20261005120000_course_coming_soon.sql, then try again."
          : error.message,
      );
      return;
    }
    if (paddleFailed) toast.warning(PADDLE_PRICE_WARNING, { duration: 10000 });
    else
      toast.success(
        nextPublished === true
          ? comingSoon
            ? "Published. Students see it as Coming soon."
            : "Published. Students can see the course now."
          : nextPublished === false
            ? "Unpublished. Students can't see the course now."
            : "Saved.",
      );
    if (nextPublished === true && !comingSoon) void tellStudents(title.trim());
    onSaved();
  }

  /** The "new course" notification, once there is a course to open, if it is turned on in Notifications. */
  async function tellStudents(name: string) {
    const { data: settings } = await (supabase.from as any)("notification_settings")
      .select("on_new_course")
      .eq("id", true)
      .maybeSingle();
    if (!settings?.on_new_course) return;
    if (!confirm(`"${name}" is published. Send students the "New course available" notification?`)) return;
    try {
      await autoNotify({
        data: {
          kind: "on_new_course",
          title_en: "New course available",
          body_en: name,
          title_ar: "دورة جديدة متاحة",
          body_ar: name,
          url: "/courses",
        },
      });
      toast.success("Students were notified.");
    } catch {
      toast.error("The course is published, but the notification was not sent.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={saving || deleting ? undefined : onClose}
    >
      <div
        className="bg-card border border-border rounded-2xl w-full max-w-2xl my-8 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div>
            <div className="text-xs first-letter:uppercase text-muted-foreground">Editing course</div>
            <h3 className="text-lg font-semibold">{course.title}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Image */}
          <div>
            <label className="text-xs first-letter:uppercase text-muted-foreground mb-2 block">
              Cover image
            </label>
            <div className="flex items-center gap-4">
              <div className="h-24 w-32 rounded-lg bg-muted overflow-hidden flex items-center justify-center border border-border">
                {imageUrl ? (
                  <CourseThumb value={imageUrl} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs text-muted-foreground">No image</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadImage(f);
                  }}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-md bg-muted hover:bg-muted disabled:opacity-50 text-foreground text-sm px-4 py-2 transition-colors"
                >
                  <Upload size={14} /> {uploading ? "Uploading…" : "Upload image"}
                </button>
                {imageUrl && (
                  <button
                    onClick={() => setImageUrl(null)}
                    className="text-xs text-rose-700 hover:text-rose-700 text-left"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Title">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Price ($)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <div className="col-span-2">
            <Field label="Payment price ID">
              <div className="flex items-center gap-2">
                <input
                  value={paddlePriceId}
                  onChange={(e) => setPaddlePriceId(e.target.value)}
                  placeholder="Leave empty to auto-generate"
                  className="min-w-0 flex-1 min-w-0 rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={handleAutoGeneratePrice}
                  disabled={syncingPaddle || Number(price) <= 0}
                  className="px-2.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40"
                  title="Generate or sync price in Paddle"
                >
                  {syncingPaddle ? "Syncing…" : "Auto-Generate"}
                </button>
              </div>
              {Number(price) > 0 && !paddlePriceId.trim() && (
                <p className="mt-1 text-xs text-emerald-700">
                  Will be automatically generated in Paddle upon saving.
                </p>
              )}
            </Field>
            </div>
            <Field label="Year">
              <select
                value={year}
                onChange={(e) => {
                  const yVal = Number(e.target.value);
                  setYear(yVal);
                  if (!hasSemesterSupport(yVal, options)) setSemester(null);
                }}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {options.year.some((o) => Number(o.value) === year) ? null : (
                  <option value={year}>
                    {yearLabel(year, options)}
                  </option>
                )}
                {[...options.year]
                  .sort(
                    (a, b) =>
                      getYearSortPriority(Number(a.value), options) -
                      getYearSortPriority(Number(b.value), options),
                  )
                  .map((o) => (
                    <option key={o.id} value={Number(o.value)}>
                      {o.label}
                    </option>
                  ))}
              </select>
            </Field>
            {hasSemesterSupport(year, options) && (
              <Field label="Semester">
                <select
                  value={semester ?? ""}
                  onChange={(e) => setSemester(e.target.value ? Number(e.target.value) : null)}
                  className="w-full rounded-lg border border-emerald-200 bg-card px-3 py-2 text-sm outline-none focus:border-primary text-emerald-700"
                >
                  <option value="">Not specified / None</option>
                  <option value="1">1st Semester (الفصل الأول)</option>
                  <option value="2">2nd Semester (الفصل الثاني)</option>
                </select>
              </Field>
            )}
            <Field label="Exam type / badge">
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {options.exam_type.map((o) => (
                  <option key={o.id} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Subjects">
              <input
                type="number"
                min="0"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Mid questions">
              <input
                type="number"
                min="0"
                value={qMid}
                onChange={(e) => setQMid(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Final questions">
              <input
                type="number"
                min="0"
                value={qFinal}
                onChange={(e) => setQFinal(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
          </div>

          <div className="rounded-lg border border-border bg-muted p-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-medium flex items-center gap-2">
                {published ? (
                  <>
                    <Eye size={16} className="text-emerald-700" /> Published
                  </>
                ) : (
                  <>
                    <EyeOff size={16} className="text-muted-foreground" /> Unpublished
                  </>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {published
                  ? "Visible to everyone on the Courses page."
                  : "Hidden from students. Only you can see it here."}
              </div>
            </div>
          </div>

          <label className="rounded-lg border border-border bg-muted p-3 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-sm font-medium flex items-center gap-2">
                <Clock size={16} className={comingSoon ? "text-amber-700" : "text-muted-foreground"} /> Coming soon
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {comingSoon
                  ? "Students see the course with a Coming soon label and cannot open or buy it. Admins still can."
                  : "Open for students. Turn on to show the course as Coming soon."}
              </div>
            </div>
            <input
              type="checkbox"
              checked={comingSoon}
              onChange={(e) => setComingSoon(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-primary"
            />
          </label>
        </div>

        {(problem || deleting) && (
          <p
            role={problem ? "alert" : "status"}
            className={`border-t px-5 py-3 text-sm font-medium ${problem ? "border-rose-200 bg-rose-50 text-rose-700" : "border-border bg-muted text-foreground"}`}
          >
            {problem ?? deleting}
          </p>
        )}
        <div className="border-t border-border p-5 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onDelete}
            disabled={!!deleting || saving}
            className="inline-flex items-center gap-2 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold px-4 py-2 transition-colors"
          >
            <Trash2 size={14} /> Delete course
          </button>
          {(course.kind ?? "questions") === "questions" && <EmptyCourseCopy course={course} onCreated={onSaved} />}
          <div className="flex items-center gap-2">
            <button
              onClick={() => save()}
              disabled={saving || uploading || !!deleting}
              className="inline-flex items-center gap-2 rounded-md bg-muted hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50"
            >
              <Save size={14} /> {saving ? "Saving…" : "Save"}
            </button>
            {published ? (
              <button
                onClick={() => save(false)}
                disabled={saving || uploading || !!deleting}
                className="inline-flex items-center gap-2 rounded-md bg-rose-700 hover:bg-rose-800 text-primary-foreground text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50"
              >
                <EyeOff size={14} /> Unpublish
              </button>
            ) : (
              <button
                onClick={() => save(true)}
                disabled={saving || uploading || !!deleting}
                className="inline-flex items-center gap-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50"
              >
                <Eye size={14} /> Publish
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs first-letter:uppercase text-muted-foreground mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}
