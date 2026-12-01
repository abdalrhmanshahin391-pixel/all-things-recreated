import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FolderOpen,
  Inbox,
  Languages,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { SiteHeader } from "@/components/SiteHeader";
import {
  useCourseOptions,
  yearLabel,
  hasSemesterSupport,
  getYearSortPriority,
  semesterLabel,
} from "@/lib/course-options";
import {
  getReportsOverview,
  setReportsStatus,
  deleteQuestionReport,
  getQuestionDetails,
  saveQuestionEdits,
  deleteQuestionFromReport,
  requestQuestionRemoval,
  resolveRemovalRequest,
  type PlacedReport,
  type ReportCourse,
  type RemovalRequest,
  type QuestionReportStatus,
  type QuestionReportType,
  type QuestionDetails,
} from "@/lib/question-reports.functions";

/** y = year, sem = semester, c = course id, q = question id to open in the editor. */
type Search = { y?: string; sem?: string; c?: string; view?: "removals"; q?: string };

export const Route = createFileRoute("/admin/question-reports")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    y: typeof s.y === "string" || typeof s.y === "number" ? String(s.y) : undefined,
    sem: typeof s.sem === "string" || typeof s.sem === "number" ? String(s.sem) : undefined,
    c: typeof s.c === "string" ? s.c : undefined,
    view: s.view === "removals" ? "removals" : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Question Reports — Admin" },
      { name: "description", content: "Review and fix questions reported by students." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: QuestionReportsPage,
});

const OVERVIEW_KEY = ["question-reports-overview"];
const UNASSIGNED = "unassigned";

const TYPE_META: Record<QuestionReportType, { en: string; ar: string; cls: string }> = {
  wrong_answer: { en: "Wrong answer", ar: "إجابة خاطئة", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25" },
  wrong_question: { en: "Flawed question", ar: "سؤال معيب", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25" },
  unclear: { en: "Unclear wording", ar: "صياغة غير واضحة", cls: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/25" },
  typo: { en: "Typo / translation", ar: "خطأ إملائي / ترجمة", cls: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25" },
  other: { en: "Other", ar: "أخرى", cls: "bg-muted text-muted-foreground border-border" },
};

type Tally = { pendingQ: number; totalQ: number; reports: number };

function tally(reports: PlacedReport[]): Tally {
  const all = new Set<string>();
  const pending = new Set<string>();
  for (const r of reports) {
    all.add(r.question_id);
    if (r.status === "pending") pending.add(r.question_id);
  }
  return { pendingQ: pending.size, totalQ: all.size, reports: reports.length };
}

type QuestionGroup = {
  questionId: string;
  stem: string;
  subject: string | null;
  exists: boolean;
  courseId: string | null;
  reports: PlacedReport[];
  pending: number;
  latest: number;
};

function groupByQuestion(reports: PlacedReport[]): QuestionGroup[] {
  const map = new Map<string, QuestionGroup>();
  for (const r of reports) {
    let g = map.get(r.question_id);
    if (!g) {
      g = {
        questionId: r.question_id,
        stem: r.question_stem || "",
        subject: r.subject_name,
        exists: r.question_exists,
        courseId: r.course_id,
        reports: [],
        pending: 0,
        latest: 0,
      };
      map.set(r.question_id, g);
    }
    g.reports.push(r);
    if (!g.stem && r.question_stem) g.stem = r.question_stem;
    if (r.status === "pending") g.pending++;
    g.latest = Math.max(g.latest, new Date(r.created_at).getTime());
  }
  return [...map.values()].sort((a, b) => b.pending - a.pending || b.latest - a.latest);
}

function fmtDate(iso: string, ar: boolean) {
  return new Date(iso).toLocaleDateString(ar ? "ar" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* ───────────────────────────── Page ───────────────────────────── */

function QuestionReportsPage() {
  const { isRealAdmin, isQa, loading: authLoading } = useAuth();
  const canView = isRealAdmin || isQa;
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  const options = useCourseOptions();

  const [isArabic, setIsArabic] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem("admin_question_reports_lang") === "ar";
    } catch {
      return false;
    }
  });
  const t = (en: string, ar: string) => (isArabic ? ar : en);

  const [editing, setEditing] = useState<QuestionGroup | null>(null);

  useEffect(() => {
    if (!authLoading && !canView) guardRedirect(navigate as any);
  }, [authLoading, canView, navigate]);

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: OVERVIEW_KEY,
    enabled: canView,
    staleTime: 30_000,
    queryFn: () => getReportsOverview(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY });

  function toggleLanguage() {
    setIsArabic((prev) => {
      try {
        localStorage.setItem("admin_question_reports_lang", prev ? "en" : "ar");
      } catch {}
      return !prev;
    });
  }

  const reports = data?.reports ?? [];
  const courses = data?.courses ?? [];
  const removals = data?.removalRequests ?? [];
  const isAdmin = !!data?.isAdmin;

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const reportsByCourse = useMemo(() => {
    const m = new Map<string, PlacedReport[]>();
    for (const r of reports) {
      const key = r.course_id && courseById.has(r.course_id) ? r.course_id : UNASSIGNED;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(r);
    }
    return m;
  }, [reports, courseById]);

  const yearOf = (c: ReportCourse) => String(c.year ?? 0);
  const semOf = (c: ReportCourse) =>
    hasSemesterSupport(c.year ?? 0, options) ? String(c.semester === 1 || c.semester === 2 ? c.semester : 0) : "all";

  // Courses shown in the tree: published ones, plus hidden ones that have reports.
  const visibleCourses = useMemo(
    () => courses.filter((c) => c.published || reportsByCourse.has(c.id)),
    [courses, reportsByCourse],
  );

  const reportsFor = (list: ReportCourse[]) => list.flatMap((c) => reportsByCourse.get(c.id) ?? []);

  const years = useMemo(() => {
    const ys = [...new Set(visibleCourses.map(yearOf))];
    return ys.sort((a, b) => {
      const pa = getYearSortPriority(Number(a), options);
      const pb = getYearSortPriority(Number(b), options);
      return pa - pb || Number(a) - Number(b);
    });
  }, [visibleCourses, options]);

  // Deep link (?q=<question id>, e.g. from the support inbox): jump to its course and open it.
  useEffect(() => {
    if (!data || !search.q) return;
    const own = reports.filter((r) => r.question_id === search.q);
    const g = groupByQuestion(own)[0];
    const crs = g?.courseId ? courseById.get(g.courseId) : undefined;
    navigate({
      search: crs
        ? { y: yearOf(crs), sem: semOf(crs) === "all" ? undefined : semOf(crs), c: crs.id }
        : g
          ? { y: UNASSIGNED }
          : {},
      replace: true,
    });
    if (g) setEditing(g);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, search.q]);

  const pendingRemovals = removals.filter((r) => r.status === "pending");
  const removalFor = (qid: string) => removals.find((r) => r.question_id === qid && r.status === "pending");

  const go = (next: Search) => navigate({ search: next });

  /* ── Level resolution ── */
  const y = search.y;
  const sem = search.sem;
  const c = search.c;
  const yearCourses = y && y !== UNASSIGNED ? visibleCourses.filter((x) => yearOf(x) === y) : [];
  const yearHasSem = y && y !== UNASSIGNED ? hasSemesterSupport(Number(y), options) : false;
  const course = c ? courseById.get(c) : undefined;

  let level: "years" | "semesters" | "courses" | "questions" | "removals" = "years";
  if (search.view === "removals") level = "removals";
  else if (y === UNASSIGNED || c) level = "questions";
  else if (y && (sem || !yearHasSem)) level = "courses";
  else if (y) level = "semesters";

  const semCourses =
    level === "courses" ? (yearHasSem ? yearCourses.filter((x) => semOf(x) === sem) : yearCourses) : [];

  const yName = (yv: string) => yearLabel(Number(yv), options);
  const semName = (s: string) =>
    s === "0" ? t("No semester set", "بدون فصل") : semesterLabel(Number(s), isArabic ? "ar" : "en") ?? s;

  /* ── Breadcrumb ── */
  const crumbs: Array<{ label: string; to?: Search }> = [{ label: t("All years", "كل السنوات"), to: {} }];
  if (level === "removals") crumbs.push({ label: t("Removal requests", "طلبات الحذف") });
  if (y === UNASSIGNED) crumbs.push({ label: t("Not linked to a course", "غير مرتبطة بكورس") });
  else if (y) {
    crumbs.push({ label: yName(y), to: { y } });
    if (yearHasSem && sem) crumbs.push({ label: semName(sem), to: { y, sem } });
    if (course) crumbs.push({ label: course.title });
  }
  crumbs[crumbs.length - 1].to = undefined;

  /* ── Scope tally ── */
  const scopeReports =
    level === "years" || level === "removals"
      ? reports
      : level === "semesters"
        ? reportsFor(yearCourses)
        : level === "courses"
          ? reportsFor(semCourses)
          : y === UNASSIGNED
            ? reportsByCourse.get(UNASSIGNED) ?? []
            : reportsByCourse.get(c!) ?? [];
  const scope = tally(scopeReports);
  const scopeName = crumbs.length > 1 ? crumbs[crumbs.length - 1].label : t("All years", "كل السنوات");

  return (
    <div className="min-h-screen bg-muted/40 text-foreground" dir={isArabic ? "rtl" : "ltr"}>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-28 pb-24">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {isRealAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground mb-2"
              >
                <ArrowLeft size={13} className={isArabic ? "rotate-180" : ""} />
                {t("Administration", "لوحة الإدارة")}
              </Link>
            )}
            <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: "var(--font-heading)" }}>
              {t("Question reports", "بلاغات الأسئلة")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground max-w-xl">
              {t(
                "Pick a year, semester and course to see the questions students flagged, then fix them in place.",
                "اختر السنة ثم الفصل ثم الكورس لترى الأسئلة التي أبلغ عنها الطلاب وتصلحها مباشرة.",
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(level === "removals" ? {} : { view: "removals" })}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-semibold transition-colors ${
                level === "removals"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-muted"
              }`}
            >
              <ShieldAlert size={14} />
              {t("Removal requests", "طلبات الحذف")}
              {pendingRemovals.length > 0 && (
                <span className="rounded-full bg-rose-600 text-white px-1.5 min-w-5 text-[11px] leading-5 text-center">
                  {pendingRemovals.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border bg-card px-3.5 py-2 text-xs font-semibold hover:bg-muted"
            >
              <Languages size={14} className="text-primary" />
              {isArabic ? "English" : "عربي"}
            </button>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label={t("Refresh", "تحديث")}
              className="inline-flex items-center justify-center rounded-xl border-2 border-border bg-card p-2 hover:bg-muted disabled:opacity-60"
            >
              <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Breadcrumb + scope stats */}
        <div className="mt-8 rounded-2xl border-2 border-border bg-card px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm min-w-0">
            {crumbs.map((cr, i) => (
              <span key={i} className="inline-flex items-center gap-1 min-w-0">
                {i > 0 && <ChevronRight size={14} className={`text-muted-foreground shrink-0 ${isArabic ? "rotate-180" : ""}`} />}
                {cr.to ? (
                  <button
                    type="button"
                    onClick={() => go(cr.to!)}
                    className="rounded-md px-1.5 py-0.5 text-muted-foreground hover:text-foreground hover:bg-muted truncate"
                  >
                    {cr.label}
                  </button>
                ) : (
                  <span className="px-1.5 py-0.5 font-semibold text-foreground truncate">{cr.label}</span>
                )}
              </span>
            ))}
          </nav>
          {level !== "removals" && (
            <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-label={scopeName}>
              <Stat value={scope.pendingQ} label={t("pending questions", "سؤال معلّق")} tone={scope.pendingQ ? "alert" : "ok"} />
              <Stat value={scope.totalQ} label={t("reported questions", "سؤال مُبلّغ عنه")} />
              <Stat value={scope.reports} label={t("reports", "بلاغ")} />
            </div>
          )}
        </div>

        {/* Body */}
        {!canView || isLoading ? (
          <div className="mt-16 flex flex-col items-center text-muted-foreground">
            <Loader2 className="w-7 h-7 animate-spin text-primary mb-3" />
            <span className="text-sm">{t("Loading reports…", "جاري تحميل البلاغات…")}</span>
          </div>
        ) : error ? (
          <div className="mt-10 rounded-2xl border-2 border-rose-500/30 bg-rose-500/5 p-6 text-sm text-rose-700 dark:text-rose-300">
            {t("Reports could not be loaded: ", "تعذّر تحميل البلاغات: ")}
            {(error as Error).message}
          </div>
        ) : level === "years" ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {years.map((yv) => {
              const list = visibleCourses.filter((x) => yearOf(x) === yv);
              const tl = tally(reportsFor(list));
              const coursesWith = list.filter((x) => (reportsByCourse.get(x.id) ?? []).length > 0).length;
              return (
                <ScopeCard
                  key={yv}
                  title={yName(yv)}
                  tally={tl}
                  meta={
                    tl.totalQ
                      ? t(`${coursesWith} of ${list.length} courses have reports`, `${coursesWith} من ${list.length} كورس عليها بلاغات`)
                      : t(`${list.length} courses, no reports`, `${list.length} كورس، لا بلاغات`)
                  }
                  onClick={() => go({ y: yv })}
                  t={t}
                />
              );
            })}
            {(reportsByCourse.get(UNASSIGNED) ?? []).length > 0 && (
              <ScopeCard
                title={t("Not linked to a course", "غير مرتبطة بكورس")}
                tally={tally(reportsByCourse.get(UNASSIGNED)!)}
                meta={t("Deleted questions or unknown course", "أسئلة محذوفة أو كورس غير معروف")}
                onClick={() => go({ y: UNASSIGNED })}
                muted
                t={t}
              />
            )}
          </div>
        ) : level === "semesters" ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {["1", "2", "0"].map((s) => {
              const list = yearCourses.filter((x) => semOf(x) === s);
              if (s === "0" && list.length === 0) return null;
              const tl = tally(reportsFor(list));
              return (
                <ScopeCard
                  key={s}
                  title={semName(s)}
                  tally={tl}
                  meta={t(`${list.length} courses`, `${list.length} كورس`)}
                  onClick={() => go({ y, sem: s })}
                  muted={s === "0"}
                  t={t}
                />
              );
            })}
          </div>
        ) : level === "courses" ? (
          semCourses.length === 0 ? (
            <Empty title={t("No courses here", "لا توجد كورسات هنا")} body={t("This semester has no question courses.", "لا يوجد في هذا الفصل كورسات أسئلة.")} />
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...semCourses]
                .map((x) => ({ x, tl: tally(reportsByCourse.get(x.id) ?? []) }))
                .sort((a, b) => b.tl.pendingQ - a.tl.pendingQ || b.tl.totalQ - a.tl.totalQ || a.x.title.localeCompare(b.x.title))
                .map(({ x, tl }) => (
                  <ScopeCard
                    key={x.id}
                    title={x.title}
                    tally={tl}
                    meta={!x.published ? t("Hidden course", "كورس مخفي") : undefined}
                    onClick={() => go({ y, sem, c: x.id })}
                    muted={tl.totalQ === 0}
                    t={t}
                  />
                ))}
            </div>
          )
        ) : level === "questions" ? (
          <QuestionList
            key={c ?? y}
            reports={scopeReports}
            isArabic={isArabic}
            isAdmin={isAdmin}
            t={t}
            removalFor={removalFor}
            onEdit={setEditing}
            onChanged={refresh}
          />
        ) : (
          <RemovalList
            requests={removals}
            courseById={courseById}
            isAdmin={isAdmin}
            isArabic={isArabic}
            t={t}
            onOpen={(req) => {
              const g = groupByQuestion(reports.filter((r) => r.question_id === req.question_id))[0];
              setEditing(
                g ?? {
                  questionId: req.question_id,
                  stem: req.question_stem || "",
                  subject: null,
                  exists: true,
                  courseId: req.course_id,
                  reports: [],
                  pending: 0,
                  latest: 0,
                },
              );
            }}
            onChanged={refresh}
          />
        )}
      </main>

      {editing && (
        <QuestionEditor
          group={editing}
          isAdmin={isAdmin}
          isArabic={isArabic}
          t={t}
          pendingRemoval={removalFor(editing.questionId)}
          onClose={() => setEditing(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

type T = (en: string, ar: string) => string;

function Stat({ value, label, tone }: { value: number; label: string; tone?: "alert" | "ok" }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span
        className={`text-base font-semibold tabular-nums ${
          tone === "alert" ? "text-rose-600 dark:text-rose-400" : tone === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"
        }`}
      >
        {value}
      </span>
      {label}
    </span>
  );
}

function ScopeCard({
  title,
  tally: tl,
  meta,
  onClick,
  muted,
  t,
}: {
  title: string;
  tally: Tally;
  meta?: string;
  onClick: () => void;
  muted?: boolean;
  t: T;
}) {
  const hot = tl.pendingQ > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative text-start rounded-2xl border-2 bg-card p-5 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        hot ? "border-rose-500/40" : "border-border"
      } ${muted && !hot ? "opacity-70" : ""}`}
    >
      {hot && <span aria-hidden className="absolute inset-y-4 start-0 w-1 rounded-e-full bg-rose-500" />}
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold leading-snug text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
          {title}
        </h2>
        <div className="text-end shrink-0">
          <div
            className={`text-3xl font-semibold leading-none tabular-nums ${
              hot ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground/60"
            }`}
          >
            {tl.pendingQ}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">{t("pending", "معلّق")}</div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {tl.totalQ > 0 ? (
          <>
            <span>
              <span className="font-semibold text-foreground tabular-nums">{tl.totalQ}</span> {t("reported questions", "سؤال مُبلّغ عنه")}
            </span>
            <span>
              <span className="font-semibold text-foreground tabular-nums">{tl.reports}</span> {t("reports", "بلاغ")}
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <Check size={13} /> {t("No reports", "لا بلاغات")}
          </span>
        )}
        {meta && <span className="basis-full">{meta}</span>}
      </div>
    </button>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-8 rounded-2xl border-2 border-dashed border-border bg-card/60 p-12 text-center">
      <Inbox className="mx-auto w-9 h-9 text-muted-foreground/50 mb-3" />
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">{body}</p>
    </div>
  );
}

function StatusPill({ status, t }: { status: QuestionReportStatus; t: T }) {
  if (status === "pending")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
        <Clock size={11} /> {t("Pending", "معلّق")}
      </span>
    );
  if (status === "reviewed")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 size={11} /> {t("Reviewed", "تمت المراجعة")}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
      <XCircle size={11} /> {t("Dismissed", "مستبعد")}
    </span>
  );
}

/* ───────────────────────── Question list ───────────────────────── */

function QuestionList({
  reports,
  isArabic,
  isAdmin,
  t,
  removalFor,
  onEdit,
  onChanged,
}: {
  reports: PlacedReport[];
  isArabic: boolean;
  isAdmin: boolean;
  t: T;
  removalFor: (qid: string) => RemovalRequest | undefined;
  onEdit: (g: QuestionGroup) => void;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<QuestionReportStatus | "all">("pending");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  const groups = useMemo(() => groupByQuestion(reports), [reports]);
  const counts = useMemo(() => {
    const has = (g: QuestionGroup, s: QuestionReportStatus) => g.reports.some((r) => r.status === s);
    return {
      pending: groups.filter((g) => has(g, "pending")).length,
      reviewed: groups.filter((g) => has(g, "reviewed")).length,
      dismissed: groups.filter((g) => has(g, "dismissed")).length,
      all: groups.length,
    };
  }, [groups]);

  const needle = q.trim().toLowerCase();
  const shown = groups.filter((g) => {
    if (tab !== "all" && !g.reports.some((r) => r.status === tab)) return false;
    if (!needle) return true;
    return (
      g.stem.toLowerCase().includes(needle) ||
      (g.subject ?? "").toLowerCase().includes(needle) ||
      g.reports.some((r) => (r.comment ?? "").toLowerCase().includes(needle) || (r.user_email ?? "").toLowerCase().includes(needle))
    );
  });

  async function setStatus(ids: string[], status: QuestionReportStatus, key: string) {
    if (!ids.length) return;
    setBusy(key);
    try {
      await setReportsStatus({ data: { ids, status } });
      toast.success(
        status === "reviewed" ? t("Marked as reviewed", "تم التعليم كمُراجع") : status === "dismissed" ? t("Dismissed", "تم الاستبعاد") : t("Reopened", "أعيد فتحه"),
      );
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function removeReport(id: string) {
    if (!window.confirm(t("Delete this report record?", "حذف سجل هذا البلاغ؟"))) return;
    setBusy(id);
    try {
      await deleteQuestionReport({ data: { id } });
      toast.success(t("Report deleted", "تم حذف البلاغ"));
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || "Failed");
    } finally {
      setBusy(null);
    }
  }

  const tabs: Array<[QuestionReportStatus | "all", string]> = [
    ["pending", t("Pending", "معلّق")],
    ["reviewed", t("Reviewed", "تمت المراجعة")],
    ["dismissed", t("Dismissed", "مستبعد")],
    ["all", t("All", "الكل")],
  ];

  return (
    <div className="mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border-2 border-border bg-card p-1" role="tablist">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label} <span className="tabular-nums opacity-75">{counts[key]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Search question, subject, comment, email", "ابحث في السؤال، المادة، التعليق، البريد")}
            className="w-full rounded-xl border-2 border-border bg-card py-2 ps-9 pe-3 text-sm focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty
          title={tab === "pending" && !needle ? t("Nothing pending", "لا شيء معلّق") : t("No questions match", "لا أسئلة مطابقة")}
          body={
            tab === "pending" && !needle
              ? t("Every report in this course has been handled.", "كل بلاغات هذا الكورس تمت معالجتها.")
              : t("Try another tab or search.", "جرّب تبويباً أو بحثاً آخر.")
          }
        />
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((g) => {
            const expanded = open.has(g.questionId);
            const pendingIds = g.reports.filter((r) => r.status === "pending").map((r) => r.id);
            const types = [...new Set(g.reports.map((r) => r.report_type))];
            const removal = removalFor(g.questionId);
            const k = g.questionId;
            return (
              <li key={k} className={`rounded-2xl border-2 bg-card ${g.pending ? "border-rose-500/30" : "border-border"}`}>
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold tabular-nums ${
                        g.pending ? "bg-rose-600 text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {g.reports.length === 1 ? t("1 report", "بلاغ واحد") : t(`${g.reports.length} reports`, `${g.reports.length} بلاغات`)}
                      {g.pending > 0 && g.pending < g.reports.length && ` · ${g.pending} ${t("pending", "معلّق")}`}
                    </span>
                    {types.map((ty) => {
                      const m = TYPE_META[ty] ?? TYPE_META.other;
                      return (
                        <span key={ty} className={`rounded-full border px-2 py-0.5 font-medium ${m.cls}`}>
                          {isArabic ? m.ar : m.en}
                        </span>
                      );
                    })}
                    {g.subject && <span className="text-muted-foreground">{g.subject}</span>}
                    {!g.exists && (
                      <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                        {t("Question no longer exists", "السؤال لم يعد موجوداً")}
                      </span>
                    )}
                    {removal && (
                      <span className="rounded-full border border-rose-500/30 px-2 py-0.5 font-medium text-rose-700 dark:text-rose-300">
                        {t("Removal requested", "طُلب حذفه")}
                      </span>
                    )}
                    <span className="ms-auto text-muted-foreground">{fmtDate(new Date(g.latest).toISOString(), isArabic)}</span>
                  </div>

                  <p className="mt-3 text-[15px] leading-relaxed text-foreground line-clamp-3" dir="auto">
                    {g.stem || <span className="italic text-muted-foreground">{t("(question text not saved with the report)", "(نص السؤال غير محفوظ مع البلاغ)")}</span>}
                  </p>

                  {/* Latest comment preview */}
                  {!expanded && g.reports.find((r) => r.comment) && (
                    <p className="mt-2 text-sm text-muted-foreground line-clamp-2" dir="auto">
                      “{g.reports.find((r) => r.comment)!.comment}”
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!g.exists}
                      onClick={() => onEdit(g)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                    >
                      <Pencil size={13} /> {t("Edit question", "تعديل السؤال")}
                    </button>
                    {pendingIds.length > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled={busy === k}
                          onClick={() => setStatus(pendingIds, "reviewed", k)}
                          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-emerald-600/40 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} /> {t("Mark reviewed", "تعليم كمُراجع")}
                        </button>
                        <button
                          type="button"
                          disabled={busy === k}
                          onClick={() => setStatus(pendingIds, "dismissed", k)}
                          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <XCircle size={13} /> {t("Dismiss", "استبعاد")}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy === k}
                        onClick={() => setStatus(g.reports.map((r) => r.id), "pending", k)}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <Clock size={13} /> {t("Reopen", "إعادة فتح")}
                      </button>
                    )}
                    {busy === k && <Loader2 size={14} className="animate-spin text-muted-foreground" />}
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setOpen((prev) => {
                          const n = new Set(prev);
                          n.has(k) ? n.delete(k) : n.add(k);
                          return n;
                        })
                      }
                      className="ms-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted"
                    >
                      {expanded ? t("Hide reports", "إخفاء البلاغات") : t("Show reports", "عرض البلاغات")}
                      <ChevronDown size={14} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <ul className="border-t border-border divide-y divide-border">
                    {g.reports.map((r) => {
                      const m = TYPE_META[r.report_type] ?? TYPE_META.other;
                      return (
                        <li key={r.id} className="px-4 sm:px-5 py-3 text-sm">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <StatusPill status={r.status} t={t} />
                            <span className={`rounded-full border px-2 py-0.5 font-medium ${m.cls}`}>{isArabic ? m.ar : m.en}</span>
                            <span className="text-muted-foreground truncate max-w-[14rem]" title={r.user_email ?? ""}>
                              {r.user_email || t("Anonymous", "مجهول")}
                            </span>
                            <span className="text-muted-foreground">{fmtDate(r.created_at, isArabic)}</span>
                            <span className="ms-auto inline-flex items-center gap-1">
                              {r.status === "pending" ? (
                                <button
                                  type="button"
                                  disabled={busy === r.id}
                                  onClick={() => setStatus([r.id], "dismissed", r.id)}
                                  className="rounded-lg px-2 py-1 text-muted-foreground hover:text-foreground hover:bg-muted"
                                >
                                  {t("Dismiss", "استبعاد")}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy === r.id}
                                  onClick={() => setStatus([r.id], "pending", r.id)}
                                  className="rounded-lg px-2 py-1 text-muted-foreground hover:text-foreground hover:bg-muted"
                                >
                                  {t("Reopen", "إعادة فتح")}
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  disabled={busy === r.id}
                                  onClick={() => removeReport(r.id)}
                                  aria-label={t("Delete report", "حذف البلاغ")}
                                  className="rounded-lg p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </span>
                          </div>
                          {r.comment ? (
                            <p className="mt-2 text-foreground" dir="auto">“{r.comment}”</p>
                          ) : (
                            <p className="mt-2 text-xs italic text-muted-foreground">{t("No comment written", "لم يكتب تعليقاً")}</p>
                          )}
                          {r.admin_notes && (
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              <span className="font-semibold">{t("Note: ", "ملاحظة: ")}</span>
                              {r.admin_notes}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ───────────────────────── Question editor ───────────────────────── */

type DraftOption = { key: string; id: string | null; text: string; is_correct: boolean };
let keySeq = 0;
const newKey = () => `n${++keySeq}`;

function QuestionEditor({
  group,
  isAdmin,
  isArabic,
  t,
  pendingRemoval,
  onClose,
  onChanged,
}: {
  group: QuestionGroup;
  isAdmin: boolean;
  isArabic: boolean;
  t: T;
  pendingRemoval?: RemovalRequest;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [q, setQ] = useState<QuestionDetails | null>(null);
  const [stem, setStem] = useState("");
  const [explanation, setExplanation] = useState("");
  const [mode, setMode] = useState<"single" | "multiple">("single");
  const [opts, setOpts] = useState<DraftOption[]>([]);
  const [initial, setInitial] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [requested, setRequested] = useState(!!pendingRemoval);

  const snapshot = (s: string, e: string, m: string, o: DraftOption[]) =>
    JSON.stringify([s, e, m, o.map((x) => [x.id, x.text, x.is_correct])]);
  const dirty = !!q && snapshot(stem, explanation, mode, opts) !== initial;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getQuestionDetails({ data: { questionId: group.questionId } });
        if (cancelled) return;
        if (!res.question) {
          setNotFound(true);
          return;
        }
        const d = res.question;
        const o = d.options.map((x) => ({ key: x.id, id: x.id, text: x.text, is_correct: x.is_correct }));
        setQ(d);
        setStem(d.stem);
        setExplanation(d.explanation ?? "");
        setMode(d.answer_mode);
        setOpts(o);
        setInitial(snapshot(d.stem, d.explanation ?? "", d.answer_mode, o));
      } catch (e: any) {
        if (!cancelled) {
          toast.error(e?.message || "Failed to load question");
          setNotFound(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.questionId]);

  function close() {
    if (dirty && !window.confirm(t("Discard your unsaved changes?", "تجاهل التعديلات غير المحفوظة؟"))) return;
    onClose();
  }

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  });

  const correctCount = opts.filter((o) => o.is_correct).length;
  const problem = !stem.trim()
    ? t("The question text is empty.", "نص السؤال فارغ.")
    : opts.length < 2
      ? t("Add at least two options.", "أضف خيارين على الأقل.")
      : opts.some((o) => !o.text.trim())
        ? t("Every option needs text.", "كل خيار يحتاج نصاً.")
        : correctCount === 0
          ? t("Mark the correct option.", "حدّد الخيار الصحيح.")
          : mode === "single" && correctCount > 1
            ? t("Single-answer questions have exactly one correct option.", "سؤال الإجابة الواحدة له خيار صحيح واحد فقط.")
            : null;

  function toggleCorrect(i: number) {
    setOpts((prev) =>
      prev.map((o, j) => (mode === "single" ? { ...o, is_correct: j === i } : j === i ? { ...o, is_correct: !o.is_correct } : o)),
    );
  }
  function move(i: number, d: -1 | 1) {
    setOpts((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const n = [...prev];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }
  function switchMode(m: "single" | "multiple") {
    setMode(m);
    if (m === "single") {
      const first = opts.findIndex((o) => o.is_correct);
      setOpts((prev) => prev.map((o, j) => ({ ...o, is_correct: j === first })));
    }
  }

  const pendingIds = group.reports.filter((r) => r.status === "pending").map((r) => r.id);

  async function save(resolve: boolean) {
    if (!q || problem) return;
    setSaving(true);
    try {
      await saveQuestionEdits({
        data: {
          questionId: q.id,
          stem,
          explanation,
          answerMode: mode,
          options: opts.map((o) => ({ id: o.id, text: o.text, is_correct: o.is_correct })),
          resolveReportIds: resolve ? pendingIds : undefined,
        },
      });
      toast.success(resolve ? t("Saved and reports closed", "تم الحفظ وإغلاق البلاغات") : t("Question saved", "تم حفظ السؤال"));
      onChanged();
      if (resolve) onClose();
      else {
        // Reload so new options get their ids.
        const res = await getQuestionDetails({ data: { questionId: q.id } });
        if (res.question) {
          const d = res.question;
          const o = d.options.map((x) => ({ key: x.id, id: x.id, text: x.text, is_correct: x.is_correct }));
          setQ(d);
          setOpts(o);
          setInitial(snapshot(d.stem, d.explanation ?? "", d.answer_mode, o));
          setStem(d.stem);
          setExplanation(d.explanation ?? "");
          setMode(d.answer_mode);
        }
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function del() {
    if (!q) return;
    if (
      !window.confirm(
        t(
          "Delete this question for good? Its options, students' answers to it and bookmarks are removed too. This cannot be undone.",
          "حذف هذا السؤال نهائياً؟ ستُحذف خياراته وإجابات الطلاب عليه والمحفوظات أيضاً. لا يمكن التراجع.",
        ),
      )
    )
      return;
    setDeleting(true);
    try {
      await deleteQuestionFromReport({ data: { questionId: q.id } });
      toast.success(t("Question deleted", "تم حذف السؤال"));
      onChanged();
      onClose();
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  async function sendRemoval() {
    if (!q || !reason.trim()) return;
    setSending(true);
    try {
      await requestQuestionRemoval({
        data: { questionId: q.id, questionStem: q.stem, courseId: q.course_id ?? group.courseId, reason },
      });
      toast.success(t("Removal request sent to the admin", "تم إرسال طلب الحذف للأدمن"));
      setRequested(true);
      setAsking(false);
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || "Failed to send");
    } finally {
      setSending(false);
    }
  }

  const busy = saving || deleting;

  return (
    <div className="fixed inset-0 z-50 flex" dir={isArabic ? "rtl" : "ltr"} role="dialog" aria-modal="true" aria-label={t("Edit question", "تعديل السؤال")}>
      <button type="button" aria-label={t("Close", "إغلاق")} className="flex-1 bg-black/50 backdrop-blur-[2px]" onClick={close} />
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-background border-s-2 border-border shadow-2xl">
        {/* Head */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-heading)" }}>
              {t("Edit question", "تعديل السؤال")}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground truncate">
              {[q?.course_title, q?.subject_name].filter(Boolean).join(" › ") || group.questionId}
            </p>
          </div>
          <button type="button" onClick={close} aria-label={t("Close", "إغلاق")} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* What students said */}
          {group.reports.length > 0 && (
            <section className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <AlertCircle size={14} />
                {t(`What students reported (${group.reports.length})`, `ما أبلغ عنه الطلاب (${group.reports.length})`)}
              </h3>
              <ul className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
                {group.reports.map((r) => {
                  const m = TYPE_META[r.report_type] ?? TYPE_META.other;
                  return (
                    <li key={r.id} className="text-sm">
                      <span className="text-xs font-semibold text-foreground">{isArabic ? m.ar : m.en}</span>
                      {r.comment && <span className="text-muted-foreground" dir="auto"> — {r.comment}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {loading ? (
            <div className="py-16 flex flex-col items-center text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
              <span className="text-sm">{t("Loading question…", "جاري تحميل السؤال…")}</span>
            </div>
          ) : notFound || !q ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm">
              {t(
                "This question is no longer in the question bank. Close its reports from the list.",
                "هذا السؤال لم يعد موجوداً في بنك الأسئلة. أغلق بلاغاته من القائمة.",
              )}
            </div>
          ) : (
            <>
              <section>
                <label htmlFor="qr-stem" className="block text-sm font-semibold mb-1.5">
                  {t("Question", "نص السؤال")}
                </label>
                <textarea
                  id="qr-stem"
                  dir="auto"
                  rows={Math.min(10, Math.max(3, Math.ceil(stem.length / 70) + 1))}
                  value={stem}
                  onChange={(e) => setStem(e.target.value)}
                  className="w-full rounded-xl border-2 border-border bg-card p-3 text-[15px] leading-relaxed focus:outline-none focus:border-primary"
                />
                {q.image_url && (
                  <img src={q.image_url} alt="" className="mt-2 max-h-56 rounded-lg border border-border object-contain" />
                )}
              </section>

              <section>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-semibold">{t("Options", "الخيارات")}</h3>
                  <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs" role="radiogroup" aria-label={t("Answer type", "نوع الإجابة")}>
                    {(["single", "multiple"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={mode === m}
                        onClick={() => switchMode(m)}
                        className={`rounded-md px-2.5 py-1 font-semibold ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                      >
                        {m === "single" ? t("One correct", "إجابة واحدة") : t("Several correct", "عدة إجابات")}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mb-3 text-xs text-muted-foreground">
                  {t("Tap a letter to mark the correct answer. Letters are reassigned in order when you save.", "اضغط على الحرف لتحديد الإجابة الصحيحة. تُعاد الحروف بالترتيب عند الحفظ.")}
                </p>
                <ol className="space-y-2">
                  {opts.map((o, i) => (
                    <li
                      key={o.key}
                      className={`flex items-start gap-2 rounded-xl border-2 p-2 ${
                        o.is_correct ? "border-emerald-500/60 bg-emerald-500/5" : "border-border bg-card"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCorrect(i)}
                        aria-pressed={o.is_correct}
                        aria-label={t(`Option ${String.fromCharCode(65 + i)} correct`, `الخيار ${String.fromCharCode(65 + i)} صحيح`)}
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${
                          o.is_correct ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground hover:bg-muted/70"
                        }`}
                      >
                        {o.is_correct ? <Check size={15} /> : String.fromCharCode(65 + i)}
                      </button>
                      <textarea
                        dir="auto"
                        rows={Math.min(5, Math.max(1, Math.ceil(o.text.length / 60)))}
                        value={o.text}
                        onChange={(e) => setOpts((prev) => prev.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                        placeholder={t("Option text", "نص الخيار")}
                        className="flex-1 resize-none bg-transparent py-1.5 text-sm leading-relaxed focus:outline-none"
                      />
                      <div className="flex shrink-0 items-center">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("Move up", "تحريك للأعلى")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30">
                          <ArrowUp size={14} />
                        </button>
                        <button type="button" disabled={i === opts.length - 1} onClick={() => move(i, 1)} aria-label={t("Move down", "تحريك للأسفل")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30">
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={opts.length <= 2}
                          onClick={() => setOpts((prev) => prev.filter((_, j) => j !== i))}
                          aria-label={t("Remove option", "حذف الخيار")}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  disabled={opts.length >= 10}
                  onClick={() => setOpts((prev) => [...prev, { key: newKey(), id: null, text: "", is_correct: false }])}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-foreground disabled:opacity-40"
                >
                  <Plus size={14} /> {t("Add option", "إضافة خيار")}
                </button>
              </section>

              <section>
                <label htmlFor="qr-expl" className="block text-sm font-semibold mb-1.5">
                  {t("Explanation", "الشرح")}
                </label>
                <textarea
                  id="qr-expl"
                  dir="auto"
                  rows={Math.min(14, Math.max(4, Math.ceil(explanation.length / 70) + 1))}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  className="w-full rounded-xl border-2 border-border bg-card p-3 text-sm leading-relaxed focus:outline-none focus:border-primary"
                />
              </section>

              {/* QA removal request */}
              {!isAdmin && (
                <section className="rounded-xl border border-border bg-card p-3.5">
                  {requested ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock size={14} /> {t("Removal requested — waiting for an admin.", "تم طلب الحذف — بانتظار الأدمن.")}
                    </p>
                  ) : asking ? (
                    <div className="space-y-2">
                      <label htmlFor="qr-reason" className="block text-sm font-semibold">
                        {t("Why should this question be removed?", "لماذا يجب حذف هذا السؤال؟")}
                      </label>
                      <textarea
                        id="qr-reason"
                        dir="auto"
                        rows={3}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full rounded-lg border-2 border-border bg-background p-2.5 text-sm focus:outline-none focus:border-primary"
                      />
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setAsking(false)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted">
                          {t("Cancel", "إلغاء")}
                        </button>
                        <button
                          type="button"
                          disabled={!reason.trim() || sending}
                          onClick={sendRemoval}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          {sending ? t("Sending…", "جاري الإرسال…") : t("Send removal request", "إرسال طلب الحذف")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAsking(true)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:underline"
                    >
                      <ShieldAlert size={14} /> {t("Ask an admin to remove this question", "اطلب من الأدمن حذف هذا السؤال")}
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {q && !notFound && (
          <div className="border-t border-border px-5 py-3.5 space-y-2">
            {problem && dirty && (
              <p className="text-xs text-rose-700 dark:text-rose-300" role="alert">
                {problem}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isAdmin ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={del}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white hover:border-rose-600 disabled:opacity-50"
                >
                  {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  {t("Delete question", "حذف السؤال")}
                </button>
              ) : (
                <span />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || !dirty || !!problem}
                  onClick={() => save(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-primary px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {t("Save", "حفظ")}
                </button>
                {pendingIds.length > 0 && (
                  <button
                    type="button"
                    disabled={busy || !!problem}
                    onClick={() => save(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    <CheckCircle2 size={13} />
                    {pendingIds.length === 1
                      ? t("Save and close the report", "حفظ وإغلاق البلاغ")
                      : t(`Save and close ${pendingIds.length} reports`, `حفظ وإغلاق ${pendingIds.length} بلاغات`)}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Removal requests ───────────────────────── */

function RemovalList({
  requests,
  courseById,
  isAdmin,
  isArabic,
  t,
  onOpen,
  onChanged,
}: {
  requests: RemovalRequest[];
  courseById: Map<string, ReportCourse>;
  isAdmin: boolean;
  isArabic: boolean;
  t: T;
  onOpen: (r: RemovalRequest) => void;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const shown = requests.filter((r) => tab === "all" || r.status === tab);

  async function decide(r: RemovalRequest, approve: boolean) {
    if (
      approve &&
      !window.confirm(
        t(
          "Approve and delete this question for good? Its options, students' answers and bookmarks are removed too.",
          "الموافقة وحذف السؤال نهائياً؟ ستُحذف خياراته وإجابات الطلاب والمحفوظات أيضاً.",
        ),
      )
    )
      return;
    setBusy(r.id);
    try {
      await resolveRemovalRequest({ data: { id: r.id, approve } });
      toast.success(approve ? t("Question deleted", "تم حذف السؤال") : t("Request rejected", "تم رفض الطلب"));
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || "Failed");
    } finally {
      setBusy(null);
    }
  }

  const tabs: Array<[typeof tab, string]> = [
    ["pending", t("Waiting", "بانتظار القرار")],
    ["approved", t("Deleted", "تم الحذف")],
    ["rejected", t("Rejected", "مرفوض")],
    ["all", t("All", "الكل")],
  ];

  return (
    <div className="mt-6">
      <p className="text-sm text-muted-foreground max-w-2xl">
        {isAdmin
          ? t("The QA team asks here for questions to be deleted. Open the question to check it, then approve or reject.", "هنا يطلب فريق QA حذف أسئلة. افتح السؤال لتتحقق منه، ثم وافق أو ارفض.")
          : t("Your requests to delete questions. An admin approves or rejects each one.", "طلباتك لحذف الأسئلة. يوافق الأدمن على كل طلب أو يرفضه.")}
      </p>
      <div className="mt-4 inline-flex flex-wrap rounded-xl border-2 border-border bg-card p-1" role="tablist">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label} <span className="tabular-nums opacity-75">{key === "all" ? requests.length : requests.filter((r) => r.status === key).length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Empty title={t("No requests", "لا طلبات")} body={t("Nothing in this list.", "لا شيء في هذه القائمة.")} />
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((r) => (
            <li key={r.id} className="rounded-2xl border-2 border-border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={`rounded-full border px-2 py-0.5 font-semibold ${
                    r.status === "pending"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : r.status === "approved"
                        ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                        : "border-border bg-muted"
                  }`}
                >
                  {r.status === "pending" ? t("Waiting", "بانتظار القرار") : r.status === "approved" ? t("Deleted", "تم الحذف") : t("Rejected", "مرفوض")}
                </span>
                {r.course_id && courseById.get(r.course_id) && (
                  <span className="inline-flex items-center gap-1">
                    <FolderOpen size={12} /> {courseById.get(r.course_id)!.title}
                  </span>
                )}
                <span>{r.requested_by}</span>
                <span className="ms-auto">{fmtDate(r.created_at, isArabic)}</span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed line-clamp-3" dir="auto">
                {r.question_stem || r.question_id}
              </p>
              <p className="mt-2 text-sm" dir="auto">
                <span className="font-semibold">{t("Reason: ", "السبب: ")}</span>
                {r.reason}
              </p>
              {r.admin_notes && <p className="mt-1 text-xs text-muted-foreground">{r.admin_notes}</p>}
              {r.status === "pending" && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(r)}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    <Pencil size={13} /> {t("Open question", "فتح السؤال")}
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        disabled={busy === r.id}
                        onClick={() => decide(r, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        <Trash2 size={13} /> {t("Approve and delete", "موافقة وحذف")}
                      </button>
                      <button
                        type="button"
                        disabled={busy === r.id}
                        onClick={() => decide(r, false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <X size={13} /> {t("Reject", "رفض")}
                      </button>
                    </>
                  )}
                  {busy === r.id && <Loader2 size={14} className="animate-spin text-muted-foreground" />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
