import { capitalizeFirst } from "@/lib/text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { coursePageKey, fetchCoursePage, fetchPoolCounts, poolCountsKey } from "@/lib/course-page";
import { SiteHeader } from "@/components/SiteHeader";
import { ChallengeAdminCard } from "@/components/challenge/ChallengeAdminCard";
import { ChallengeDashboard } from "@/components/challenge/ChallengeDashboard";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ChallengeBanner, ChallengeTag } from "@/components/challenge/ChallengeBanner";
import { challengeIsVisible, useChallengeStatusState } from "@/components/challenge/useChallengeStatus";
import { restrictedSubjectIds } from "@/lib/challenge";
import {
  BookOpen,
  Timer,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Lock,
  ShieldCheck,
  FileText,
  Stethoscope,
  Pill,
  Heart,
  Sparkles,
  Flag,
  XCircle,
  ArrowRight, Clock, ArrowUp, ArrowDown, FolderInput, Merge, Pencil, Star } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useServerFn } from "@tanstack/react-start";
import { reorderSections, reorderSubjects, setSubjectAccess, setSubjectOrdered, type SubjectAccess } from "@/lib/subjects.functions";
import { AdminBackupControls } from "@/components/course/AdminBackupControls";
import { CourseSessionGuide, LiveTourButtonTrigger } from "@/components/course/CourseSessionGuide";
import { LiveCourseTour } from "@/components/course/LiveCourseTour";
import { useLang } from "@/components/LanguageProvider";
import { ensureFreeEnrollment } from "@/lib/course-access";
import { toast } from "sonner";
import { ProtectionNotice } from "@/components/protect/ProtectionNotice";
import { exportSectionQuestionsForNotebookLmServerFn } from "@/lib/course-export.functions";
import { NotebookLmExportModal } from "@/components/course/NotebookLmExportModal";
import { MergeSubjectDialog } from "@/components/course/MergeSubjectDialog";
import { EditTopicDialog, SpecialBadge, type EditSource } from "@/components/course/EditTopicDialog";
import { CourseRoom } from "@/components/study/room/CourseRoom";
import { RoomWait } from "@/components/study/room/RoomWait";
import { MoveToCourseDialog, type MoveSource } from "@/components/course/MoveToCourseDialog";

export const Route = createFileRoute("/courses/$courseId/")({
  validateSearch: (s: Record<string, unknown>): { manage?: 1 } =>
    s.manage === 1 || s.manage === "1" ? { manage: 1 } : {},
  loader: async ({ params }) => {
    try {
      const { data } = await supabase
        .from("courses")
        .select("title,year")
        .eq("id", params.courseId)
        .maybeSingle();
      return { title: (data?.title as string | undefined) ?? null, year: (data?.year as number | undefined) ?? null };
    } catch {
      return { title: null, year: null };
    }
  },
  head: ({ params, loaderData }) => {
    const name = loaderData?.title ?? "Course";
    const title = `${name} — AquaQBank`;
    const description = loaderData?.title
      ? `${name}${loaderData.year ? ` (year ${loaderData.year})` : ""} question bank on AquaQBank Academy for medical students, with midterm and final practice questions.`
      : "AquaQBank Academy medical question bank course.";
    const url = `https://aquaqbank.com/courses/${params.courseId}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { name: "robots", content: "noindex, nofollow" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Course",
            name,
            description,
            url,
            provider: { "@type": "Organization", name: "AquaQBank", url: "https://aquaqbank.com/" },
          }),
        },
      ],
    };
  },
  component: CoursePage,
});

/**
 * A signed-in student gets the study room. Visitors see what the course holds, and an admin who
 * opens "Edit this course" (?manage=1) gets the page with the editing tools.
 */
function CoursePage() {
  const { courseId } = Route.useParams();
  const { manage } = Route.useSearch();
  const { user, isAdmin, loading } = useAuth();
  if (loading) return <RoomWait words="" />;
  if (user && !(isAdmin && manage)) return <CourseRoom courseId={courseId} />;
  return <CourseDetailPage />;
}

type Course = {
  id: string;
  title: string;
  year: number;
  price: number;
  currency?: string;
  paddle_price_id?: string | null;
  coming_soon?: boolean;
  exam_type: string;
  image_url: string | null;
  subjects_count: number;
  questions_count_mid: number;
  questions_count_final: number;
  published: boolean;
  compare_at_price?: number | null;
  discount_active?: boolean | null;
  discount_ends_at?: string | null;
  badge?: string | null;
  badge_color?: string | null;
  badge_expires_at?: string | null;
};

type Group = { id: string; name: string; sort_order: number };
type Subject = {
  id: string;
  group_id: string;
  name: string;
  sort_order: number;
  question_count: number;
  access_level: SubjectAccess;
  ordered: boolean;
  special_label: string | null;
};

function CourseDetailPage() {
  const { courseId } = Route.useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  // Challenge mode: the banner and the "Challenge" tag on the groups it draws from share one lookup.
  const { status: challengeStatus, refresh: refreshChallenge } = useChallengeStatusState(courseId);
  const challengeSubjects = useMemo(
    () => new Set(challengeIsVisible(challengeStatus) ? challengeStatus.subjectIds : []),
    [challengeStatus],
  );
  // Challenge groups the student has not finished or ignored yet: kept out of normal sessions and never mixed with other groups.
  const restricted = useMemo(() => new Set(restrictedSubjectIds(challengeStatus)), [challengeStatus]);
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [liveTourOpen, setLiveTourOpen] = useState(false);
  const [challengeDashOpen, setChallengeDashOpen] = useState(false);
  const updateAccess = useServerFn(setSubjectAccess);
  const updateOrdered = useServerFn(setSubjectOrdered);
  const reorderFn = useServerFn(reorderSubjects);
  const reorderSectionsFn = useServerFn(reorderSections);
  const [savingSections, setSavingSections] = useState(false);

  const [course, setCourse] = useState<Course | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [flaggedBySubject, setFlaggedBySubject] = useState<Record<string, number>>({});
  const [incorrectBySubject, setIncorrectBySubject] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [enrolled, setEnrolled] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [timed, setTimed] = useState(false);
  const [durationMin, setDurationMin] = useState(60);
  const [pool, setPool] = useState<"all" | "flagged" | "incorrect">("all");
  const [adminSelected, setAdminSelected] = useState<Set<string>>(new Set());
  const [adminBusy, setAdminBusy] = useState(false);
  const [mergeSource, setMergeSource] = useState<Subject | null>(null);
  const queryClient = useQueryClient();
  const [moveSource, setMoveSource] = useState<MoveSource | null>(null);
  const [editSource, setEditSource] = useState<EditSource | null>(null);

  const exportForNotebookLm = useServerFn(exportSectionQuestionsForNotebookLmServerFn);
  const [notebookModalOpen, setNotebookModalOpen] = useState(false);
  const [notebookExportData, setNotebookExportData] = useState<{
    groupName: string;
    text: string;
    questionCount: number;
    loading: boolean;
  }>({
    groupName: "",
    text: "",
    questionCount: 0,
    loading: false,
  });

  async function handleOpenNotebookLm(group: Group) {
    setNotebookExportData({
      groupName: group.name,
      text: "",
      questionCount: 0,
      loading: true,
    });
    setNotebookModalOpen(true);

    try {
      const res = await exportForNotebookLm({
        data: {
          courseId,
          groupId: group.id,
        },
      });

      setNotebookExportData({
        groupName: res.groupName,
        text: res.text,
        questionCount: res.questionCount,
        loading: false,
      });
    } catch (err: any) {
      console.error("Failed to export questions for NotebookLM:", err);
      toast.error(err?.message || "Failed to load questions for this section.");
      setNotebookExportData((prev) => ({ ...prev, loading: false }));
    }
  }

  // One request for the course, its groups and its subjects. A copy is kept for a few minutes, so
  // coming back to the page (or opening it from a card that was hovered) shows it straight away.
  const pageQuery = useQuery({
    queryKey: coursePageKey(courseId),
    queryFn: () => fetchCoursePage(courseId),
    staleTime: isAdmin ? 0 : 5 * 60_000,
  });
  const pageData = pageQuery.data;

  useEffect(() => {
    if (pageQuery.isPending) {
      setLoading(true);
      return;
    }
    const c = pageData?.course ?? null;
    // If this is a lectures-kind course, send the user to the lectures page.
    if (c && c.kind === "lectures") {
      navigate({ to: "/lectures/$courseId", params: { courseId: c.id }, replace: true });
      return;
    }
    setCourse(c as Course | null);
    const gs = pageData?.groups ?? [];
    setGroups(gs);
    // a refresh (after a move, for example) keeps the open sections open
    setOpenGroups((prev) => Object.fromEntries(gs.map((x) => [x.id, prev[x.id] ?? false])));
    setSubjects(pageData?.subjects ?? []);
    setLoading(false);
  }, [pageData, pageQuery.isPending, courseId]);

  // The student's flagged / wrong-answer counts, worked out in the database; they never hold up the page.
  const poolQuery = useQuery({
    queryKey: poolCountsKey(user?.id, courseId),
    enabled: !!user?.id && subjects.length > 0,
    queryFn: () => fetchPoolCounts(user!.id, subjects.map((s) => s.id)),
  });

  useEffect(() => {
    setFlaggedBySubject(poolQuery.data?.flagged ?? {});
    setIncorrectBySubject(poolQuery.data?.incorrect ?? {});
  }, [poolQuery.data]);

  useEffect(() => {
    if (!user?.id) {
      setEnrolled(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_courses")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle();
      if (!data && course && (Number(course.price) || 0) <= 0) {
        await ensureFreeEnrollment(user.id, courseId, "questions");
        if (!cancelled) setEnrolled(true);
        return;
      }
      if (!cancelled) setEnrolled(!!data);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, courseId, course?.price]);

  const isFree = (course?.price ?? 0) <= 0;

  /** A discount counts only while it is switched on, cheaper than the original, and not expired. */
  const discountLive =
    !!course &&
    !!course.discount_active &&
    !!course.compare_at_price &&
    Number(course.compare_at_price) > Number(course.price ?? 0) &&
    (!course.discount_ends_at || new Date(course.discount_ends_at).getTime() > Date.now());
  const wasPrice = discountLive ? Number(course!.compare_at_price) : null;
  const isSubjectLocked = (s: Subject) => {
    if (isAdmin) return false;
    if (s.access_level === "free_public") return false;
    if (!user) return true;
    if (s.access_level === "free_logged_in") return false;
    if (enrolled || isFree) return false;
    return true;
  };

  const countFor = (s: Subject) =>
    pool === "flagged"
      ? (flaggedBySubject[s.id] ?? 0)
      : pool === "incorrect"
        ? (incorrectBySubject[s.id] ?? 0)
        : s.question_count;

  const totalQuestions = useMemo(
    () =>
      subjects
        .filter((s) => selected.size === 0 || selected.has(s.id))
        .filter((s) => selected.size > 0 || !restricted.has(s.id)) // "all questions" leaves the challenge group out for now
        .filter((s) => !isSubjectLocked(s))
        .reduce((a, s) => a + countFor(s), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjects, selected, pool, flaggedBySubject, incorrectBySubject, enrolled, isAdmin, user, restricted],
  );

  const totalSubjectsCount = subjects.length;
  const totalQuestionsCount = useMemo(
    () => subjects.reduce((a, s) => a + s.question_count, 0),
    [subjects],
  );

  const anySelectedLocked = useMemo(() => {
    if (selected.size === 0) {
      return subjects.some((s) => isSubjectLocked(s));
    }
    return subjects.filter((s) => selected.has(s.id)).some((s) => isSubjectLocked(s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects, selected, enrolled, isAdmin, user]);

  const toggleSubject = (s: Subject) => {
    if (isSubjectLocked(s)) {
      if (!user) {
        navigate({ to: "/login" });
      } else {
        navigate({ to: "/courses/$courseId/checkout", params: { courseId } });
      }
      return;
    }
    const next = new Set(selected);
    if (next.has(s.id)) {
      next.delete(s.id);
      setSelected(next);
      return;
    }
    // The challenge group is its own thing: it is never selected together with other groups.
    if (restricted.size) {
      const picked = [...next];
      if (restricted.has(s.id) && picked.some((id) => !restricted.has(id))) {
        toast.info(
          "The challenge group can't be combined with other groups, so it is selected on its own.",
        );
        setSelected(new Set([s.id]));
        return;
      }
      if (!restricted.has(s.id) && picked.some((id) => restricted.has(id))) {
        toast.info(
          "The challenge group was removed from your selection: it can't be combined with other groups.",
        );
        setSelected(new Set([...picked.filter((id) => !restricted.has(id)), s.id]));
        return;
      }
    }
    next.add(s.id);
    setSelected(next);
  };

  const firstFreeSubject = useMemo(
    () => subjects.find((s) => !isSubjectLocked(s)) || subjects[0],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjects, enrolled, isFree, user],
  );

  const handleStartLiveTour = () => {
    if (firstFreeSubject) {
      setOpenGroups((prev) => ({ ...prev, [firstFreeSubject.group_id]: true }));
      if (!enrolled) {
        setSelected(new Set([firstFreeSubject.id]));
      }
    }
    setLiveTourOpen(true);
  };

  const startSession = (mode: "study" | "session" | "exam") => {
    const chosenSubjects = selected.size
      ? subjects.filter((s) => selected.has(s.id))
      : subjects.filter((s) => !isSubjectLocked(s));

    if (!chosenSubjects.length) {
      toast.error(isArabic ? "يرجى اختيار مادة متاحة أولاً" : "Please select at least one available topic first");
      return;
    }

    if (!isAdmin && !user && chosenSubjects.some((s) => s.access_level !== "free_public")) {
      navigate({ to: "/login" });
      return;
    }

    if (!isAdmin && !isFree && !enrolled && chosenSubjects.some((s) => s.access_level === "paid")) {
      navigate({ to: "/courses/$courseId/checkout", params: { courseId } });
      return;
    }

    // On a paid course nothing ticked means only the topics that are open to this person, never "all"
    const subjectIds = selected.size
      ? Array.from(selected).join(",")
      : showPaywall
        ? chosenSubjects.map((s) => s.id).join(",")
        : "all";
    navigate({
      to: "/courses/$courseId/run",
      params: { courseId },
      search: {
        mode,
        subjects: subjectIds,
        timed: timed && mode === "exam" ? 1 : 0,
        duration: timed && mode === "exam" ? durationMin : 0,
        pool,
        t: Date.now(),
      },
    });
  };

  /** Admin: move a subject one place up or down inside its section. */
  const handleMoveSubject = async (groupId: string, subjectId: string, direction: -1 | 1) => {
    const prev = subjects;
    const inGroup = subjects.filter((s) => s.group_id === groupId);
    const from = inGroup.findIndex((s) => s.id === subjectId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= inGroup.length) return;
    const reordered = [...inGroup];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    const numbered = reordered.map((s, i) => ({ ...s, sort_order: i + 1 }));
    // keep every other subject where it is; the section's subjects take their places in the new order
    let k = 0;
    setSubjects((cur) => cur.map((s) => (s.group_id === groupId ? numbered[k++] : s)));
    try {
      await reorderFn({ data: { groupId, subjectIds: numbered.map((s) => s.id) } });
    } catch (e: any) {
      setSubjects(prev);
      toast.error(e?.message ?? "Could not change the order");
    }
  };

  /** Admin: move a whole section one place up or down in the course. */
  const handleMoveSection = async (groupId: string, direction: -1 | 1) => {
    const from = groups.findIndex((g) => g.id === groupId);
    const to = from + direction;
    if (savingSections || from < 0 || to < 0 || to >= groups.length) return;
    const prev = groups;
    const next = [...groups];
    [next[from], next[to]] = [next[to], next[from]];
    setGroups(next.map((g, i) => ({ ...g, sort_order: i + 1 })));
    setSavingSections(true);
    try {
      await reorderSectionsFn({ data: { courseId, groupIds: next.map((g) => g.id) } });
    } catch (e: any) {
      setGroups(prev);
      toast.error(e?.message ?? "Could not change the order of the sections");
    } finally {
      setSavingSections(false);
    }
  };

  /** Admin: show a saved name or label at once, then read the page again. */
  const handleEdited = (saved: EditSource) => {
    if (saved.type === "section") setGroups((cur) => cur.map((g) => (g.id === saved.id ? { ...g, name: saved.name } : g)));
    else setSubjects((cur) => cur.map((s) => (s.id === saved.id ? { ...s, name: saved.name, special_label: saved.specialLabel } : s)));
    void pageQuery.refetch();
  };

  const handleToggleOrdered = async (subjectId: string, next: boolean) => {
    const prev = subjects;
    setSubjects((cur) => cur.map((s) => (s.id === subjectId ? { ...s, ordered: next } : s)));
    try {
      await updateOrdered({ data: { subjectId, ordered: next } });
      toast.success(next ? "Questions will stay in order" : "Order lock removed");
    } catch (e: any) {
      setSubjects(prev);
      toast.error(e?.message ?? "Failed to update");
    }
  };

  const handleSetAccess = async (subjectId: string, level: SubjectAccess) => {
    const prev = subjects;
    setSubjects((cur) =>
      cur.map((s) => (s.id === subjectId ? { ...s, access_level: level } : s)),
    );
    try {
      await updateAccess({ data: { subjectId, accessLevel: level } });
      toast.success("Access updated");
    } catch (e: any) {
      setSubjects(prev);
      toast.error(e?.message ?? "Failed to update access");
    }
  };

  const handleBulkSetAccess = async (level: SubjectAccess) => {
    const ids = Array.from(adminSelected);
    if (ids.length === 0) {
      toast.error("Select at least one topic first");
      return;
    }
    setAdminBusy(true);
    const prev = subjects;
    setSubjects((cur) =>
      cur.map((s) => (adminSelected.has(s.id) ? { ...s, access_level: level } : s)),
    );
    try {
      await Promise.all(
        ids.map((id) => updateAccess({ data: { subjectId: id, accessLevel: level } })),
      );
      toast.success(`Updated ${ids.length} topic${ids.length > 1 ? "s" : ""} → ${level.replace("_", " ")}`);
      setAdminSelected(new Set());
    } catch (e: any) {
      setSubjects(prev);
      toast.error(e?.message ?? "Bulk update failed");
    } finally {
      setAdminBusy(false);
    }
  };

  const toggleAdminSelected = (id: string) => {
    setAdminSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAdminSelectAll = () => {
    if (adminSelected.size === subjects.length) {
      setAdminSelected(new Set());
    } else {
      setAdminSelected(new Set(subjects.map((s) => s.id)));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader variant="light" />
        <main className="mx-auto max-w-7xl px-6 pt-28 pb-24">
          <div className="h-10 w-64 rounded-lg bg-muted animate-pulse mb-6" />
          <div className="h-32 rounded-2xl bg-muted animate-pulse mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
            <div className="h-80 rounded-2xl bg-muted animate-pulse" />
          </div>
        </main>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader variant="light" />
        <div className="pt-32 text-center text-muted-foreground">Course not found.</div>
      </div>
    );
  }

  if (course.coming_soon && !isAdmin) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader variant="light" />
        <div className="mx-auto max-w-md px-6 pt-32 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-amber-400/20 text-amber-500">
            <Clock size={30} />
          </div>
          <h1 className="mt-5 text-2xl font-black">{capitalizeFirst(course.title)}</h1>
          <p className="mt-2 text-muted-foreground">Coming soon. This course will open for students shortly.</p>
          <p dir="rtl" className="mt-1 text-muted-foreground">قريباً. سيُفتح هذا الكورس للطلاب قريباً.</p>
          <Link to="/courses" className="mt-6 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
            Back to courses
          </Link>
        </div>
      </div>
    );
  }

  const groupedSubjects = groups.map((g) => ({
    group: g,
    items: subjects.filter((s) => s.group_id === g.id),
  }));

  const showPaywall = !enrolled && !isAdmin && !isFree && (course.paddle_price_id || (course.price ?? 0) > 0);
  const locked = showPaywall;
  // Topics the admin made free stay open on a paid course: the list is not veiled and practising them never asks for payment.
  const freeTopicCount = subjects.filter((s) => !isSubjectLocked(s)).length;
  const hasFreeTopics = locked && freeTopicCount > 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader variant="light" />
      <main className="mx-auto max-w-7xl px-6 md:px-10 pt-24 pb-24">
        {/* Header band */}
        <section className="relative overflow-hidden rounded-lg bg-card border border-border px-6 md:px-10 py-8 md:py-10 mb-8 shadow-[var(--shadow-card)]">
          {isAdmin && (
            <div className="absolute right-6 bottom-6 z-10">
              <AdminBackupControls
                courseId={courseId}
                courseTitle={course.title}
                onImported={() => window.location.reload()}
              />
            </div>
          )}

          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            ← All courses
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground bg-background border border-border rounded-full px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              Year {course.year}{(course as any).semester ? ` · Sem ${(course as any).semester}` : ""} · {course.exam_type ?? "Mid + Final"}
            </span>
            {enrolled && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-accent bg-accent/10 border border-accent/30 rounded-full px-3 py-1">
                <ShieldCheck className="w-3 h-3" /> Enrolled
              </span>
            )}
          </div>
          <h1 className="mt-4 text-4xl md:text-5xl font-semibold tracking-tight capitalize text-foreground">
            {capitalizeFirst(course.title)}
          </h1>

          <p className="mt-2 text-muted-foreground max-w-xl">
            Curated exam-ready bank — covering all topics, with
            step-by-step explanations.
          </p>

          {/* Stat chips */}
          <div className="mt-6 flex flex-wrap gap-2">
            <StatPill icon={<BookOpen className="w-3.5 h-3.5" />} label="Topics" value={String(totalSubjectsCount || course.subjects_count || 0)} />
            <StatPill icon={<FileText className="w-3.5 h-3.5" />} label="Questions" value={String(totalQuestionsCount || (course.questions_count_mid + course.questions_count_final))} />
          </div>
        </section>

        {/* Lock banner */}
        {showPaywall && (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 md:p-6 mb-8 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative w-12 h-12 shrink-0 aurora-ring">
                  <div className="relative z-10 w-12 h-12 rounded-full bg-background border border-border grid place-items-center shadow-sm">
                    <Lock className="w-5 h-5 text-primary" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-foreground">
                    You're not subscribed to this course yet
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {hasFreeTopics
                      ? "Some topics are free to practise. Locked topics and the rest of the question bank open when you unlock the course."
                      : "Preview the curriculum below. Unlock full question banks and study mode in one click."}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/packages"
                  className="px-4 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:border-primary hover:text-primary transition-colors"
                >
                  See packages
                </Link>
                <button
                  onClick={() => navigate({ to: "/courses/$courseId/checkout", params: { courseId } })}
                  className="magnetic-cta inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold text-sm"
                >
                  <span className="relative z-10 inline-flex items-center gap-2">
                    {discountLive && (
                      <span className="inline-flex items-center text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full text-white"
                        style={{ background: course!.discount_ends_at ? "#8b5cf6" : "#f43f5e" }}>
                        {course!.discount_ends_at ? "LIMITED" : "HOT OFFER"}
                      </span>
                    )}
                    {discountLive && <s className="text-white/60 font-medium">${wasPrice!.toFixed(0)}</s>}
                    Unlock · ${Number(course?.price ?? 0).toFixed(0)}
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>
            <div className="mt-3 text-[11px] uppercase tracking-widest text-muted-foreground font-semibold">
              Secure · Paddle MoR · Instant access
            </div>
          </div>
        )}

        <ProtectionNotice className="mb-6" />

        {/* Course Session Guide Banner */}
        <CourseSessionGuide
          showInlineBanner={true}
          onStartTour={handleStartLiveTour}
          className="mb-8"
        />

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
          {/* LEFT — curriculum */}
          <section className="min-w-0">
            {isAdmin && (
              <div className="mb-4 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold uppercase tracking-widest text-indigo-700">Admin</span>
                    <span className="text-muted-foreground">
                      {adminSelected.size} of {subjects.length} ticked
                    </span>
                    <button
                      onClick={toggleAdminSelectAll}
                      className="ml-2 text-[11px] underline text-muted-foreground hover:text-foreground"
                    >
                      {adminSelected.size === subjects.length ? "Clear all" : "Select all"}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground mr-1">Set topics:</span>
                    <button disabled={adminBusy} onClick={() => handleBulkSetAccess("free_public")} className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-200 disabled:opacity-50">Free</button>
                    <button disabled={adminBusy} onClick={() => handleBulkSetAccess("free_logged_in")} className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-sky-100 text-sky-700 ring-1 ring-sky-300 hover:bg-sky-200 disabled:opacity-50">Free + login</button>
                    <button disabled={adminBusy} onClick={() => handleBulkSetAccess("paid")} className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300 hover:bg-indigo-200 disabled:opacity-50">Paid</button>
                  </div>
                </div>
              </div>
            )}

            <ChallengeBanner courseId={courseId} status={challengeStatus} onShowDashboard={isAdmin ? () => setChallengeDashOpen(true) : undefined} />
            {isAdmin && (
              <Dialog open={challengeDashOpen} onOpenChange={setChallengeDashOpen}>
                <DialogContent aria-describedby={undefined} className="block h-[100dvh] max-w-5xl overflow-y-auto p-0 sm:h-[88vh]">
                  <DialogTitle className="sr-only">Challenge dashboard</DialogTitle>
                  <ChallengeDashboard courseId={courseId} onSaved={refreshChallenge} />
                </DialogContent>
              </Dialog>
            )}

            <div className="flex items-end justify-between mb-4">
              <div>
                <h2 className="text-2xl font-semibold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>Topics</h2>
                <p className="mt-1 text-sm text-muted-foreground">{selected.size === 0 ? "Nothing ticked: every open topic is included." : `${selected.size} selected`}</p>
              </div>
              {groupedSubjects.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setOpenGroups(Object.fromEntries(groups.map((g) => [g.id, true])))}
                    className="rounded-full border border-border px-3 py-1.5 font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    Expand all
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setOpenGroups(Object.fromEntries(groups.map((g) => [g.id, false])))}
                    className="rounded-full border border-border px-3 py-1.5 font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    Collapse all
                  </button>
                </div>
              )}
            </div>

            <div className={`relative space-y-3 ${locked && !hasFreeTopics ? "lock-veil" : ""}`}>
              {groupedSubjects.length === 0 && (
                <div className="medical-card p-8 text-center text-muted-foreground text-sm">
                  No topics yet for this course.
                </div>
              )}
              {groupedSubjects.map(({ group, items }, gi) => {
                const open = Boolean(openGroups[group.id]);
                const selectedCount = items.filter((s) => selected.has(s.id)).length;
                const GroupIcon = [Stethoscope, Pill, Heart, BookOpen][gi % 4];
                return (
                  <div key={group.id}>
                    <div className="flex items-center gap-1.5">
                    {isAdmin && groups.length > 1 && (
                      <span className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          aria-label={`Move section ${group.name} up`}
                          title="Move this section up"
                          disabled={gi === 0 || savingSections}
                          onClick={() => handleMoveSection(group.id, -1)}
                          className="grid h-8 w-8 touch-manipulation place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move section ${group.name} down`}
                          title="Move this section down"
                          disabled={gi === groups.length - 1 || savingSections}
                          onClick={() => handleMoveSection(group.id, 1)}
                          className="grid h-8 w-8 touch-manipulation place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenGroups((p) => ({ ...p, [group.id]: !p[group.id] }))}
                      className="group flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[var(--shadow-card)] transition-all duration-200 hover:border-primary/35"
                      aria-expanded={open}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`${isAdmin ? "hidden sm:grid" : "grid"} h-10 w-10 shrink-0 place-items-center rounded-xl bg-[color:var(--primary-soft)] text-primary`}>
                          <GroupIcon className="h-5 w-5" strokeWidth={1.8} />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <div className={`${isAdmin ? "break-words sm:truncate" : "truncate"} min-w-0 max-w-full text-base font-semibold text-foreground md:text-lg`} style={{ fontFamily: "var(--font-heading)" }}>{group.name}</div>
                            {/* Also on the section, so the challenge is visible while the section is closed. */}
                            {items.some((s) => challengeSubjects.has(s.id)) && <ChallengeTag />}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {selectedCount} of {items.length} topics selected
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3">
                        {isAdmin && <button
                          type="button"
                          title="Rename this section"
                          aria-label={`Rename section ${group.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditSource({ type: "section", id: group.id, name: group.name, specialLabel: null });
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-3"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Rename</span>
                        </button>}
                        {isAdmin && <button
                          type="button"
                          title="Copy section questions for NotebookLM (without answers)"
                          aria-label={`Copy the questions of ${group.name} for NotebookLM`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenNotebookLm(group);
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">NotebookLM</span>
                        </button>}
                        {isAdmin && <button
                          type="button"
                          title="Move this whole section to another course"
                          aria-label={`Move section ${group.name} to another course`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMoveSource({
                              type: "section",
                              id: group.id,
                              name: group.name,
                              sectionId: group.id,
                              sectionName: group.name,
                              topicCount: items.length,
                              questionCount: items.reduce((n, s) => n + s.question_count, 0),
                            });
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <FolderInput className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Move</span>
                        </button>}
                        <span className={`hidden text-xs font-medium text-muted-foreground ${isAdmin ? "" : "sm:inline-flex"}`}>
                          {items.length} {items.length === 1 ? "topic" : "topics"}
                        </span>
                        {open
                          ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </button>
                    </div>

                    {open && (
                      <div className="mt-2 space-y-1.5">
                        {items.length === 0 && (
                          <div className="px-6 py-3 text-xs text-muted-foreground italic">No topics in this section.</div>
                        )}
                        {items.map((s, idx) => {
                          const sLocked = isSubjectLocked(s);
                          const isSelected = selected.has(s.id);
                          const flaggedCount = flaggedBySubject[s.id] ?? 0;
                          const wrongCount = incorrectBySubject[s.id] ?? 0;
                          const isTourSubject = !enrolled && firstFreeSubject ? s.id === firstFreeSubject.id : s.id === subjects[0]?.id;
                          return (
                            <div
                              key={s.id}
                              className="subject-row"
                              data-locked={sLocked}
                              data-special={s.special_label ? "true" : undefined}
                              data-tour={isTourSubject ? "tour-subject" : undefined}
                            >
                              <span className="text-[11px] font-bold text-muted-foreground tabular-nums w-6">
                                {s.special_label ? <Star className="h-4 w-4 fill-accent text-accent" aria-hidden /> : String(idx + 1).padStart(2, "0")}
                              </span>
                              {isAdmin && (
                                <span className="inline-flex flex-col shrink-0" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    aria-label="Move up"
                                    title="Move this topic up"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveSubject(group.id, s.id, -1)}
                                    className="grid h-5 w-7 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25 touch-manipulation"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Move down"
                                    title="Move this topic down"
                                    disabled={idx === items.length - 1}
                                    onClick={() => handleMoveSubject(group.id, s.id, 1)}
                                    className="grid h-5 w-7 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25 touch-manipulation"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </span>
                              )}
                              {sLocked ? (
                                <span className="w-5 h-5 rounded-md bg-muted grid place-items-center">
                                  <Lock className="w-3 h-3 text-muted-foreground" />
                                </span>
                              ) : (
                                <input
                                  type="checkbox"
                                  className="cb-indigo"
                                  checked={isSelected}
                                  onChange={() => toggleSubject(s)}
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => toggleSubject(s)}
                                className="flex-1 text-left min-w-[10rem]"
                              >
                                <div className={`flex min-w-0 items-center gap-x-2 gap-y-1 ${s.special_label ? "flex-wrap" : ""}`}>
                                  <div className={`font-semibold text-foreground ${s.special_label ? "min-w-0 break-words" : "truncate"}`}>{s.name}</div>
                                  {s.special_label && <SpecialBadge label={s.special_label} />}
                                  {challengeSubjects.has(s.id) && <ChallengeTag />}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {s.question_count} {s.question_count === 1 ? "question" : "questions"}
                                  {!sLocked && user && (flaggedCount > 0 || wrongCount > 0) && (
                                    <span className="ml-2 inline-flex items-center gap-2">
                                      {flaggedCount > 0 && (
                                        <span className="inline-flex items-center gap-1 text-rose-600">
                                          <Flag className="w-3 h-3" /> {flaggedCount}
                                        </span>
                                      )}
                                      {wrongCount > 0 && (
                                        <span className="inline-flex items-center gap-1 text-amber-600">
                                          <XCircle className="w-3 h-3" /> {wrongCount}
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </button>

                              {!sLocked && user && flaggedCount > 0 && (
                                <Link
                                  to="/summaries/new"
                                  search={{ source: "flags", courseId, subjectId: s.id }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 px-2 py-1 rounded-full bg-rose-50 hover:bg-rose-100 shrink-0"
                                  title="Make a summary from your red-flagged questions in this topic"
                                >
                                  <Sparkles className="w-3 h-3" /> Flag summary
                                </Link>
                              )}


                              {isAdmin ? (
                                <div className="flex flex-wrap items-center gap-2 pl-3 ml-auto border-l border-border max-w-full">
                                  <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600">Admin</span>
                                  <label className="inline-flex items-center gap-1 cursor-pointer" title="Tick to include in bulk access change">
                                    <input
                                      type="checkbox"
                                      aria-label="Admin bulk select"
                                      checked={adminSelected.has(s.id)}
                                      onChange={() => toggleAdminSelected(s.id)}
                                      className="cb-indigo"
                                    />
                                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">Bulk</span>
                                  </label>
                                  <AccessStatePill value={s.access_level} />
                                  <AccessToggle value={s.access_level} onChange={(v) => handleSetAccess(s.id, v)} />
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleToggleOrdered(s.id, !s.ordered); }}
                                    title="Keep these questions together and in order (cases)"
                                    className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-1 border transition-colors ${
                                      s.ordered
                                        ? "bg-indigo-600 text-white border-indigo-600"
                                        : "bg-card text-muted-foreground border-border hover:border-indigo-300"
                                    }`}
                                  >
                                    In order
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setEditSource({ type: "topic", id: s.id, name: s.name, specialLabel: s.special_label }); }}
                                    title="Rename this topic or make it special"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-1 border bg-card text-muted-foreground border-border hover:border-indigo-300 transition-colors"
                                  >
                                    <Pencil className="h-3 w-3" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setMergeSource(s); }}
                                    title="Move all the questions of this topic into another topic"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-1 border bg-card text-muted-foreground border-border hover:border-indigo-300 transition-colors"
                                  >
                                    <Merge className="h-3 w-3" /> Merge
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setMoveSource({ type: "topic", id: s.id, name: s.name, sectionId: group.id, sectionName: group.name, topicCount: 1, questionCount: s.question_count });
                                    }}
                                    title="Move this topic to another section or course"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-1 border bg-card text-muted-foreground border-border hover:border-indigo-300 transition-colors"
                                  >
                                    <FolderInput className="h-3 w-3" /> Move
                                  </button>
                                </div>
                              ) : sLocked ? (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-muted border border-border rounded-full px-2 py-1">
                                  Locked
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-muted-foreground tabular-nums shrink-0">
                                  {countFor(s)} Q
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT — session panel */}
          <aside className="lg:sticky lg:top-24 self-start">
            {isAdmin && <ChallengeAdminCard on={challengeStatus?.state === "preview"} onOpen={() => setChallengeDashOpen(true)} />}
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-2 px-5 pt-5">
                <span className="text-xl font-semibold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                  {isArabic ? "ابدأ التدريب" : "Start practising"}
                </span>
                <div className="flex items-center gap-1.5">
                  <LiveTourButtonTrigger onClick={handleStartLiveTour} isArabic={isArabic} />
                </div>
              </div>

              {locked && !liveTourOpen && (anySelectedLocked && (selected.size > 0 || !hasFreeTopics)) ? (
                <div className="p-6 text-center">
                  <div className="mx-auto w-12 h-12 aurora-ring mb-4">
                    <div className="relative z-10 w-12 h-12 rounded-full bg-card border border-indigo-200 grid place-items-center mx-auto">
                      <Lock className="w-5 h-5 text-indigo-600" />
                    </div>
                  </div>
                  <div className="font-bold text-foreground">Subscribe to start sessions</div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Pick study, session, or exam mode after unlocking the course.
                  </p>
                  <div className="mt-3 text-xs text-muted-foreground font-semibold">
                    {totalSubjectsCount} topics · {totalQuestionsCount} questions
                  </div>
                  <button
                    onClick={() => navigate({ to: "/courses/$courseId/checkout", params: { courseId } })}
                    className="magnetic-cta mt-5 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold text-sm"
                  >
                    <span className="relative z-10 inline-flex items-center gap-2">
                      {discountLive && (
                        <span className="inline-flex items-center text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full text-white"
                          style={{ background: course!.discount_ends_at ? "#8b5cf6" : "#f43f5e" }}>
                          {course!.discount_ends_at ? "LIMITED" : "HOT OFFER"}
                        </span>
                      )}
                      {discountLive && <s className="text-white/60 font-medium">${wasPrice!.toFixed(0)}</s>}
                      Unlock · ${Number(course.price ?? 0).toFixed(0)} <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>
              ) : (
                <>
                  {showPaywall && (
                    <div className="px-5 pt-4">
                      <button
                        type="button"
                        onClick={() => navigate({ to: "/courses/$courseId/checkout", params: { courseId } })}
                        className="magnetic-cta w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold text-sm"
                      >
                        <span className="relative z-10 inline-flex items-center gap-2">
                          {isArabic ? "اشترِ الكورس كاملاً" : "Buy full course"} · ${Number(course.price ?? 0).toFixed(0)}
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </button>
                      <p className="mt-2 text-center text-xs text-muted-foreground">
                        {isArabic ? "المواضيع المقفلة تحتاج شراء الكورس." : "Locked topics need the full course."}
                      </p>
                    </div>
                  )}
                  {/* Selection summary */}
                  {(() => {
                    const estMin = Math.max(1, Math.round(totalQuestions * 0.9));
                    return (
                      <div className="px-5 pb-4 pt-5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-5xl font-semibold leading-none tabular-nums text-primary" style={{ fontFamily: "var(--font-heading)" }}>
                            {totalQuestions.toLocaleString()}
                          </span>
                          <span className="text-sm font-medium text-muted-foreground">{isArabic ? "Ø³Ø¤Ø§Ù„" : "questions"}</span>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {selected.size === 0 ? (isArabic ? "ÙƒÙ„ Ø§Ù„Ù…ÙˆØ§Ø¯ Ø§Ù„Ù…ØªØ§Ø­Ø©" : "all open topics") : `${selected.size} / ${totalSubjectsCount} ${isArabic ? "Ù…ÙˆØ§Ø¯" : "topics"}`}
                          {" · "}
                          {timed ? `${durationMin} min` : `~${estMin} min`}
                        </p>
                      </div>
                    );
                  })()}

                  <div className="space-y-4 border-t border-border px-5 py-4 text-sm">
                    <div data-tour="tour-timed" className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Timer className="h-4 w-4 text-primary" />
                          <span className="font-semibold text-foreground">
                            {isArabic ? "Ø§Ù…ØªØ­Ø§Ù† Ø¨ÙˆÙ‚Øª Ù…Ø­Ø¯Ø¯" : "Timed exam"}
                          </span>
                        </div>
                        <button
                          onClick={() => setTimed((v) => !v)}
                          className={`relative h-6 w-11 rounded-full transition-colors ${timed ? "bg-primary" : "bg-border"}`}
                          aria-label="Toggle timed mode"
                          aria-pressed={timed}
                        >
                          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-card shadow transition-transform ${timed ? "translate-x-5" : ""}`} />
                        </button>
                      </div>
                      {timed && (
                        <div className="flex flex-wrap gap-1.5">
                          {[15, 30, 60, 90, 120].map((m) => (
                            <button
                              key={m}
                              onClick={() => setDurationMin(m)}
                              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                                durationMin === m
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                              }`}
                            >
                              {m < 60 ? `${m}m` : `${m / 60}h${m % 60 ? ` ${m % 60}m` : ""}`}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div data-tour="tour-pool">
                      <div className="mb-1.5 text-xs font-semibold text-muted-foreground">
                        {isArabic ? "Ù…Ø¬Ù…ÙˆØ¹Ø© Ø§Ù„Ø£Ø³Ø¦Ù„Ø©" : "Questions"}
                      </div>
                      <div className="segmented w-full">
                        {(["all", "flagged", "incorrect"] as const).map((p) => (
                          <button
                            key={p}
                            onClick={() => setPool(p)}
                            data-active={pool === p}
                            className="flex-1"
                          >
                            {p === "all" ? (isArabic ? "Ø§Ù„ÙƒÙ„" : "All") : p === "flagged" ? (isArabic ? "Ø§Ù„Ù…Ø¹Ù„Ù…Ø©" : "Flagged") : (isArabic ? "Ø§Ù„Ø£Ø®Ø·Ø§Ø¡" : "Wrong")}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div data-tour="tour-modes" className="space-y-2 border-t border-border bg-[color:var(--cream)] px-4 py-4">
                    <div className="px-1 text-xs font-semibold text-muted-foreground">{isArabic ? "Ø§Ø®ØªØ± Ø§Ù„Ø·Ø±ÙŠÙ‚Ø©" : "Choose how to practise"}</div>
                    {([
                      { m: "study" as const, Icon: BookOpen, t: isArabic ? "Ù†Ù…Ø· Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹Ø©" : "Study", d: isArabic ? "Ø§Ù„Ø¥Ø¬Ø§Ø¨Ø§Øª ØªØ¸Ù‡Ø± ÙˆØ£Ù†Øª ØªÙ‚Ø±Ø£" : "Answers shown as you read", featured: false },
                      { m: "session" as const, Icon: Sparkles, t: isArabic ? "Ù†Ù…Ø· Ø§Ù„ØªØ¯Ø±ÙŠØ¨" : "Session", d: isArabic ? "Ø£Ø¬Ø¨ØŒ Ø«Ù… Ø§Ù‚Ø±Ø£ Ø§Ù„Ø´Ø±Ø­" : "Answer, then read the explanation", featured: true },
                      { m: "exam" as const, Icon: Timer, t: isArabic ? "Ù†Ù…Ø· Ø§Ù„Ø§Ù…ØªØ­Ø§Ù†" : "Exam", d: isArabic ? "ÙƒÙ„ Ø§Ù„Ø£Ø³Ø¦Ù„Ø© Ø«Ù… Ø§Ù„ØªØ³Ù„ÙŠÙ…" : "Answer everything, then submit", featured: false },
                    ]).map(({ m, Icon, t, d, featured }) => (
                      <button
                        key={m}
                        onClick={() => startSession(m)}
                        className={`group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-start transition-all duration-200 hover:-translate-y-0.5 ${
                          featured
                            ? "border-primary bg-primary text-primary-foreground shadow-[0_16px_28px_-18px_rgba(19,41,75,0.8)]"
                            : "border-border bg-card text-foreground hover:border-primary/40 hover:shadow-[0_12px_24px_-18px_rgba(19,41,75,0.5)]"
                        }`}
                      >
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${featured ? "bg-white/10 text-[color:var(--gold)]" : "bg-[color:var(--primary-soft)] text-primary"}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold leading-tight">{t}</span>
                          <span className={`mt-0.5 block text-xs ${featured ? "text-white/70" : "text-muted-foreground"}`}>{d}</span>
                        </span>
                        <ArrowRight className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${featured ? "text-[color:var(--gold)]" : "text-muted-foreground"}`} />
                      </button>
                    ))}
                    <button
                      onClick={() => { setSelected(new Set()); setTimed(false); }}
                      className="mx-auto mt-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> {isArabic ? "Ø¥Ø¹Ø§Ø¯Ø© Ø¶Ø¨Ø·" : "Reset selection"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>

        <LiveCourseTour
          isOpen={liveTourOpen}
          onClose={() => setLiveTourOpen(false)}
          isArabic={isArabic}
          isEnrolled={enrolled}
          freeSubjectName={firstFreeSubject?.name}
          onSelectFreeSubject={() => {
            if (firstFreeSubject) {
              setSelected(new Set([firstFreeSubject.id]));
            }
          }}
        />

        {isAdmin && (
          <MergeSubjectDialog
            source={mergeSource}
            groups={groups}
            subjects={subjects}
            onClose={() => setMergeSource(null)}
            onDone={() => {
              setAdminSelected(new Set());
              setSelected(new Set());
              void pageQuery.refetch();
            }}
          />
        )}
        {isAdmin && (
          <EditTopicDialog source={editSource} onClose={() => setEditSource(null)} onSaved={handleEdited} />
        )}
        {isAdmin && (
          <MoveToCourseDialog
            source={moveSource}
            courseId={courseId}
            onClose={() => setMoveSource(null)}
            onDone={(targetCourseId) => {
              setAdminSelected(new Set());
              setSelected(new Set());
              void queryClient.invalidateQueries({ queryKey: coursePageKey(targetCourseId) });
              void pageQuery.refetch();
            }}
          />
        )}
        <NotebookLmExportModal
          open={notebookModalOpen}
          onOpenChange={setNotebookModalOpen}
          courseTitle={course?.title ?? "Course"}
          groupName={notebookExportData.groupName}
          text={notebookExportData.text}
          questionCount={notebookExportData.questionCount}
          loading={notebookExportData.loading}
        />
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground truncate">{value}</span>
    </div>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="inline-flex items-center gap-2 bg-card border border-border rounded-full pl-3 pr-4 py-1.5 shadow-sm">
      <span className="text-indigo-600">{icon}</span>
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className="text-sm font-bold text-foreground tabular-nums">{value}</span>
    </div>
  );
}

function AccessStatePill({ value }: { value: SubjectAccess }) {
  const map: Record<SubjectAccess, { label: string; cls: string; dot: string }> = {
    free_public: { label: "Free", cls: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
    free_logged_in: { label: "Free + login", cls: "bg-sky-50 text-sky-700 border-sky-200", dot: "bg-sky-500" },
    paid: { label: "Paid", cls: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" },
  };
  const v = map[value];
  return (
    <span className={`hidden lg:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${v.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${v.dot}`} />
      {v.label}
    </span>
  );
}

function AccessToggle({
  value,
  onChange,
}: {
  value: SubjectAccess;
  onChange: (v: SubjectAccess) => void;
}) {
  const opts: { key: SubjectAccess; label: string; cls: string }[] = [
    { key: "free_public", label: "Free", cls: "bg-emerald-100 text-emerald-700 ring-emerald-300" },
    { key: "free_logged_in", label: "Free + login", cls: "bg-sky-100 text-sky-700 ring-sky-300" },
    { key: "paid", label: "Paid", cls: "bg-indigo-100 text-indigo-700 ring-indigo-300" },
  ];
  return (
    <div className="flex items-center gap-1 rounded-md bg-muted ring-1 ring-border p-0.5">
      {opts.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={(e) => { e.stopPropagation(); onChange(o.key); }}
          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ring-1 transition-colors ${
            value === o.key ? o.cls : "ring-transparent text-muted-foreground hover:text-foreground hover:bg-card"
          }`}
          title={`Set access: ${o.label}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

