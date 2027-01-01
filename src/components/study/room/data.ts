import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RoomGroup } from "@/components/study/room/CourseView";
import type { RoomCourse } from "@/components/study/room/DashboardView";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { coursePageKey, fetchCoursePage } from "@/lib/course-page";
import { inTopics, topicProgress, type Attempt } from "@/lib/study-room/progress";
import { accountRemote, fetchAttempts, fetchFlags } from "@/lib/study-room/remote";
import { createStudyStore, memoryShelf, type Shelf, type StudyStore } from "@/lib/study-room/store";
import { capitalizeFirst } from "@/lib/text";

const stores = new Map<string, StudyStore>();

/** One store for each person signed in on this page, so every screen sees the same sessions. */
export function storeFor(userId: string): StudyStore {
  let s = stores.get(userId);
  if (!s) {
    let shelf: Shelf;
    try {
      shelf = window.localStorage;
    } catch {
      shelf = memoryShelf();
    }
    s = createStudyStore({ userId, remote: accountRemote(userId), shelf });
    stores.set(userId, s);
  }
  return s;
}

const attemptsKey = (userId: string | undefined) => ["study-attempts", userId] as const;
const flagsKey = (userId: string | undefined) => ["study-flags", userId] as const;
export const ownedKey = (userId: string | undefined) => ["study-owned", userId] as const;
const sessionsKey = (userId: string | undefined) => ["study-sessions", userId] as const;

/** Every answer the student gave, with those still on their way to the account. */
export function useAttempts(userId: string | undefined) {
  return useQuery({
    queryKey: attemptsKey(userId),
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<Attempt[]> => {
      const waiting = storeFor(userId!).waiting();
      const stored = await fetchAttempts(userId!);
      return [
        ...stored,
        ...waiting.map((r) => ({
          questionId: r.question_id,
          right: r.is_correct,
          at: Date.parse(r.attempted_at),
          subjectId: null,
        })),
      ];
    },
  });
}

export function useFlags(userId: string | undefined) {
  return useQuery({
    queryKey: flagsKey(userId),
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: () => fetchFlags(userId!),
  });
}

type Owned = {
  /** Every course the student has now, alone or in a package. */
  ids: string[];
  /** Some come from a package, where the database may not name the topic of an answer. */
  shared: boolean;
};

/**
 * The courses the student has now. What they did in a course that was taken from them stays in the
 * database but is shown nowhere, and is back the day they get the course again. So it is asked each
 * time a page opens.
 */
export function useOwned(userId: string | undefined) {
  return useQuery({
    queryKey: ownedKey(userId),
    enabled: !!userId,
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: () => fetchOwned(userId!),
  });
}

/** The last ten sessions, in every course or in one. Courses the student lost are left out. Whatever waited on this device is sent first. */
export function useRecentSessions(userId: string | undefined, courseId?: string) {
  const { isAdmin } = useAuth();
  const owned = useOwned(userId);
  const courses = isAdmin ? undefined : owned.data?.ids;
  return useQuery({
    queryKey: [...sessionsKey(userId), courseId ?? "all", courses ?? "any"],
    enabled: !!userId && (isAdmin || !!courses),
    queryFn: async () => {
      const store = storeFor(userId!);
      await store.pushAll();
      const list = await store.recent({ courseId, courses });
      return { list, onDeviceOnly: store.onDeviceOnly };
    },
  });
}

/** Takes a session off the lists; the lists are read again before it is said to be done. */
export function useRemoveSession(userId: string | undefined) {
  const client = useQueryClient();
  return useMemo(
    () => async (id: string) => {
      if (!userId) return;
      await storeFor(userId).discard(id);
      await client.invalidateQueries({ queryKey: sessionsKey(userId) });
    },
    [client, userId],
  );
}

/** After solving: the figures and lists are read again the next time they are shown. */
export function useForgetStudy(userId: string | undefined) {
  const client = useQueryClient();
  return useMemo(
    () => () => {
      void client.invalidateQueries({ queryKey: attemptsKey(userId) });
      void client.invalidateQueries({ queryKey: flagsKey(userId) });
      void client.invalidateQueries({ queryKey: sessionsKey(userId) });
    },
    [client, userId],
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (table: string) => (supabase.from as any)(table);

async function fetchOwned(userId: string): Promise<Owned> {
  const [direct, lectures, packages] = await Promise.all([
    from("user_courses").select("course_id").eq("user_id", userId),
    from("user_lecture_courses").select("course_id").eq("user_id", userId),
    from("package_purchases")
      .select("package_id")
      .or(`buyer_id.eq.${userId},member_user_ids.cs.{${userId}}`),
  ]);
  const problem = direct.error ?? lectures.error ?? packages.error;
  if (problem) throw problem;
  const ids = new Set<string>(
    [...(direct.data ?? []), ...(lectures.data ?? [])].map(
      (r: { course_id: string }) => r.course_id,
    ),
  );
  const packageIds = ((packages.data ?? []) as { package_id: string }[]).map((r) => r.package_id);
  if (packageIds.length) {
    const { data, error } = await from("package_courses")
      .select("course_id")
      .in("package_id", packageIds);
    if (error) throw error;
    for (const r of (data ?? []) as { course_id: string }[]) ids.add(r.course_id);
  }
  return { ids: [...ids].sort(), shared: packageIds.length > 0 };
}

/** Which course each topic of these courses is in. */
async function fetchTopicOwners(courseIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let at = 0; ; at += 1000) {
    const { data, error } = await from("subjects")
      .select("id,subject_groups!inner(course_id)")
      .in("subject_groups.course_id", courseIds)
      .order("id")
      .range(at, at + 999);
    if (error) throw error;
    const rows = (data ?? []) as { id: string; subject_groups: { course_id: string } }[];
    for (const t of rows) out.set(t.id, t.subject_groups.course_id);
    if (rows.length < 1000) return out;
  }
}

/** The student's question courses, with how many questions each holds and which topics are whose. */
async function fetchMyCourses(ids: string[]) {
  const owner = ids.length ? await fetchTopicOwners(ids) : new Map<string, string>();
  const allTopics = new Set(owner.keys());
  const none = { courses: [], allTopics };
  if (!ids.length) return none;
  const { data, error } = await from("courses")
    .select("id,title,image_url,year")
    .eq("kind", "questions")
    .eq("published", true)
    .in("id", ids)
    .order("year");
  if (error) throw error;
  const courses = (data ?? []) as {
    id: string;
    title: string;
    image_url: string | null;
    year: number | null;
  }[];
  if (!courses.length) return none;
  const list = courses.map((x) => x.id);
  const counts = await supabase.rpc("get_course_real_counts", { _course_ids: list });
  const size = new Map(
    ((counts.data ?? []) as { course_id: string; questions_count: number }[]).map((r) => [
      r.course_id,
      Number(r.questions_count) || 0,
    ]),
  );
  const mine = courses.map((x) => ({
    id: x.id,
    title: capitalizeFirst(x.title),
    image: x.image_url,
    year: x.year,
    questions: size.get(x.id) ?? 0,
    topics: [...owner].filter(([, c]) => c === x.id).map(([t]) => t),
  }));
  return { courses: mine, allTopics };
}

export function useMyCourses(userId: string | undefined, attempts: Attempt[] | undefined) {
  const { isAdmin } = useAuth();
  const owned = useOwned(userId);
  const ids = owned.data?.ids;
  const query = useQuery({
    queryKey: ["study-my-courses", userId, ids],
    enabled: !!userId && !!ids,
    staleTime: 5 * 60_000,
    queryFn: () => fetchMyCourses(ids!),
  });
  const courses = useMemo((): RoomCourse[] | undefined => {
    if (!query.data) return undefined;
    const done = topicProgress(attempts ?? [], []);
    return query.data.courses.map(({ topics, ...x }) => {
      const sum = (key: "done" | "right" | "wrong") =>
        Math.min(
          x.questions,
          topics.reduce((n, t) => n + (done.get(t)?.[key] ?? 0), 0),
        );
      return { ...x, done: sum("done"), right: sum("right"), wrong: sum("wrong") };
    });
  }, [query.data, attempts]);
  const shared = owned.data?.shared ?? false;
  /** The answers the figures may count: those of the courses the student has now. */
  const answers = useMemo(() => {
    if (isAdmin) return attempts;
    return attempts && query.data && inTopics(attempts, query.data.allTopics, shared);
  }, [isAdmin, attempts, query.data, shared]);
  return { courses, answers, isError: query.isError || (owned.isError && !ids) };
}

/** Which topic each of these questions is in, for a topic the database won't name to this student. */
async function fetchTopicOf(topicIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let at = 0; ; at += 1000) {
    const { data, error } = await from("questions")
      .select("id,subject_id")
      .in("subject_id", topicIds)
      .order("id")
      .range(at, at + 999);
    if (error) return out;
    for (const r of (data ?? []) as { id: string; subject_id: string }[]) {
      out.set(r.id, r.subject_id);
    }
    if ((data ?? []).length < 1000) return out;
  }
}

/** A course as the study room shows it, with the student's progress in every topic. */
export function useRoomCourse(userId: string | undefined, courseId: string) {
  const page = useQuery({
    queryKey: coursePageKey(courseId),
    queryFn: () => fetchCoursePage(courseId),
    staleTime: 5 * 60_000,
  });
  const attempts = useAttempts(userId);
  const flags = useFlags(userId);
  const topicIds = useMemo(() => (page.data?.subjects ?? []).map((s) => s.id), [page.data]);
  // Answers waiting on the device have no topic yet; the list of questions gives it.
  const unknown = (attempts.data ?? []).some((a) => a.subjectId === null);
  const topicOf = useQuery({
    queryKey: ["study-topic-of", courseId],
    enabled: unknown && topicIds.length > 0,
    staleTime: 5 * 60_000,
    queryFn: () => fetchTopicOf(topicIds),
  });
  // A course the student doesn't have shows nothing of what they once did in it.
  const { isAdmin } = useAuth();
  const has = useOwned(userId).data?.ids.includes(courseId) ?? false;
  const show = isAdmin || has;
  const progress = useMemo(
    () =>
      topicProgress(
        show ? (attempts.data ?? []) : [],
        show ? (flags.data ?? []) : [],
        topicOf.data,
      ),
    [show, attempts.data, flags.data, topicOf.data],
  );
  const groups = useMemo((): RoomGroup[] => {
    const subjects = page.data?.subjects ?? [];
    return (page.data?.groups ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      topics: subjects
        .filter((s) => s.group_id === g.id)
        .map((s) => ({
          id: s.id,
          name: s.name,
          label: s.special_label,
          questions: s.question_count,
        })),
    }));
  }, [page.data]);
  const inOrder = useMemo(
    () => new Set((page.data?.subjects ?? []).filter((s) => s.ordered).map((s) => s.id)),
    [page.data],
  );
  return { page, attempts, flags, progress, groups, inOrder };
}

/** Sends what still waits when the connection returns or the student comes back to the page. */
export function useSendWaiting(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    const send = () => void storeFor(userId).pushAll();
    window.addEventListener("online", send);
    return () => window.removeEventListener("online", send);
  }, [userId]);
}
