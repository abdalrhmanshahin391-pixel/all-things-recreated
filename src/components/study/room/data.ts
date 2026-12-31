import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RoomGroup } from "@/components/study/room/CourseView";
import type { RoomCourse } from "@/components/study/room/DashboardView";
import { supabase } from "@/integrations/supabase/client";
import { coursePageKey, fetchCoursePage } from "@/lib/course-page";
import { topicProgress, type Attempt } from "@/lib/study-room/progress";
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

/** The last ten sessions, in every course or in one. Whatever waited on this device is sent first. */
export function useRecentSessions(userId: string | undefined, courseId?: string) {
  return useQuery({
    queryKey: [...sessionsKey(userId), courseId ?? "all"],
    enabled: !!userId,
    queryFn: async () => {
      const store = storeFor(userId!);
      await store.pushAll();
      const list = await store.recent({ courseId });
      return { list, onDeviceOnly: store.onDeviceOnly };
    },
  });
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

/** The student's question courses, with how many questions each holds and which topics are whose. */
async function fetchMyCourses(userId: string) {
  const [direct, packages] = await Promise.all([
    from("user_courses").select("course_id").eq("user_id", userId),
    from("package_purchases")
      .select("package_id")
      .or(`buyer_id.eq.${userId},member_user_ids.cs.{${userId}}`),
  ]);
  if (direct.error) throw direct.error;
  const ids = new Set<string>(
    ((direct.data ?? []) as { course_id: string }[]).map((r) => r.course_id),
  );
  const packageIds = ((packages.data ?? []) as { package_id: string }[]).map((r) => r.package_id);
  if (packageIds.length) {
    const { data } = await from("package_courses").select("course_id").in("package_id", packageIds);
    for (const r of (data ?? []) as { course_id: string }[]) ids.add(r.course_id);
  }
  if (!ids.size) return [];
  const { data, error } = await from("courses")
    .select("id,title,image_url,year")
    .eq("kind", "questions")
    .eq("published", true)
    .in("id", [...ids])
    .order("year");
  if (error) throw error;
  const courses = (data ?? []) as {
    id: string;
    title: string;
    image_url: string | null;
    year: number | null;
  }[];
  if (!courses.length) return [];
  const list = courses.map((x) => x.id);
  const [counts, topics] = await Promise.all([
    supabase.rpc("get_course_real_counts", { _course_ids: list }),
    from("subjects")
      .select("id,subject_groups!inner(course_id)")
      .in("subject_groups.course_id", list),
  ]);
  const size = new Map(
    ((counts.data ?? []) as { course_id: string; questions_count: number }[]).map((r) => [
      r.course_id,
      Number(r.questions_count) || 0,
    ]),
  );
  const owner = new Map(
    ((topics.data ?? []) as { id: string; subject_groups: { course_id: string } }[]).map((t) => [
      t.id,
      t.subject_groups.course_id,
    ]),
  );
  return courses.map((x) => ({
    id: x.id,
    title: capitalizeFirst(x.title),
    image: x.image_url,
    year: x.year,
    questions: size.get(x.id) ?? 0,
    topics: [...owner].filter(([, c]) => c === x.id).map(([t]) => t),
  }));
}

export function useMyCourses(userId: string | undefined, attempts: Attempt[] | undefined) {
  const query = useQuery({
    queryKey: ["study-my-courses", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: () => fetchMyCourses(userId!),
  });
  const courses = useMemo((): RoomCourse[] | undefined => {
    if (!query.data) return undefined;
    const done = topicProgress(attempts ?? [], []);
    return query.data.map(({ topics, ...x }) => ({
      ...x,
      done: Math.min(
        x.questions,
        topics.reduce((n, t) => n + (done.get(t)?.done ?? 0), 0),
      ),
    }));
  }, [query.data, attempts]);
  return { ...query, courses };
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
  const progress = useMemo(
    () => topicProgress(attempts.data ?? [], flags.data ?? [], topicOf.data),
    [attempts.data, flags.data, topicOf.data],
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
