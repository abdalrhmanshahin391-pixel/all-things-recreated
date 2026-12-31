import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  courseOptionsQuery,
  getYearSortPriority,
  isAllYearsCourse,
  isZeroCourse,
} from "@/lib/course-options";
import { enrichCoursesWithSemesters, fetchCourseSemestersMap } from "@/lib/course-semester-store";
import { capitalizeFirst } from "@/lib/text";

export type MyCourse = {
  id: string;
  title: string;
  year: number;
  semester: 1 | 2 | null;
  /** The course's own picture, set in the admin. */
  image: string | null;
  comingSoon: boolean;
  questions: number;
};

export type MyYear = {
  year: number;
  kind: "zero" | "year" | "all";
  /** The name set in the admin. */
  label: string;
  courses: MyCourse[];
};

export type Topic = {
  id: string;
  name: string;
  questions: number;
  /** Different questions answered at least once, and how many of them were right the last time. */
  answered: number;
  right: number;
};

export type CourseDetail = {
  /** The course's sections in order, each with its topics. */
  parts: { id: string; topics: Topic[] }[];
  topics: number;
  answered: number;
  right: number;
  saved: number;
  /** When a question of this course was last answered. */
  last: string | null;
};

export type MyCoursesDetail = {
  courses: Record<string, CourseDetail | undefined>;
  /** False when the student's own answers could not be read: the page then says nothing about them. */
  progress: boolean;
};

type CourseRow = {
  id: string;
  title: string;
  year: number | null;
  semester: number | null;
  image_url: string | null;
  coming_soon: boolean | null;
};

/** Courses the student opened or unlocked, alone or in a package. */
async function ownedCourseIds(userId: string): Promise<string[]> {
  const [direct, purchases] = await Promise.all([
    supabase.from("user_courses").select("course_id").eq("user_id", userId),
    supabase
      .from("package_purchases")
      .select("package_id")
      .or(`buyer_id.eq.${userId},member_user_ids.cs.{${userId}}`),
  ]);
  if (direct.error) throw direct.error;
  if (purchases.error) throw purchases.error;
  const ids = new Set(direct.data.map((r) => r.course_id));
  const packages = purchases.data.map((r) => r.package_id);
  if (packages.length > 0) {
    const { data, error } = await supabase
      .from("package_courses")
      .select("course_id")
      .in("package_id", packages);
    if (error) throw error;
    for (const r of data) ids.add(r.course_id);
  }
  return [...ids];
}

/** The student's question courses, one entry for each year, in study order. */
export const myCoursesQuery = (userId: string, isAdmin: boolean) =>
  queryOptions({
    queryKey: ["my-courses", userId, isAdmin],
    staleTime: 60_000,
    queryFn: async ({ client }): Promise<MyYear[]> => {
      const owned = isAdmin ? null : await ownedCourseIds(userId);
      if (owned?.length === 0) return [];
      let query = supabase
        .from("courses")
        .select("*")
        .eq("kind", "questions")
        .eq("published", true);
      if (owned) query = query.in("id", owned);
      const [res, semesters, options] = await Promise.all([
        query.order("created_at", { ascending: true }),
        fetchCourseSemestersMap(),
        client.ensureQueryData(courseOptionsQuery),
      ]);
      if (res.error) throw res.error;
      const rows = enrichCoursesWithSemesters(res.data as CourseRow[], semesters);
      if (rows.length === 0) return [];

      const counts = await supabase.rpc("get_course_real_counts", {
        _course_ids: rows.map((c) => c.id),
      });
      if (counts.error) throw counts.error;
      const questions = new Map(
        counts.data.map((r) => [r.course_id, Number(r.questions_count) || 0]),
      );

      const years = new Map<number, MyCourse[]>();
      for (const c of rows) {
        const year = c.year ?? 0;
        const list = years.get(year) ?? [];
        list.push({
          id: c.id,
          title: capitalizeFirst(c.title),
          year,
          semester: c.semester === 1 || c.semester === 2 ? c.semester : null,
          image: c.image_url,
          comingSoon: !!c.coming_soon,
          questions: questions.get(c.id) ?? 0,
        });
        years.set(year, list);
      }
      return [...years]
        .sort(([a], [b]) => getYearSortPriority(a, options) - getYearSortPriority(b, options))
        .map(([year, courses]) => ({
          year,
          kind: isZeroCourse(year, options)
            ? "zero"
            : isAllYearsCourse(year, options)
              ? "all"
              : "year",
          label: options.year.find((o) => Number(o.value) === year)?.label ?? `Year ${year}`,
          courses,
        }));
    },
  });

/** The database hands out at most this many rows at a time. */
const PAGE = 1000;

/** Reads a list to its end, page by page. The query must come in a fixed order. */
async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) return all;
  }
}

type TopicRow = {
  id: string;
  name: string;
  sort_order: number;
  subject_groups: { id: string; course_id: string; sort_order: number };
};

export type AnswerRow = {
  question_id: string;
  is_correct: boolean;
  attempted_at: string;
  questions: { subject_id: string } | null;
};
export type SavedRow = { questions: { subject_id: string } | null };

/** Puts topics and the student's answers (newest first) together, course by course. */
export function buildDetail(
  topics: TopicRow[],
  counts: Map<string, number>,
  answers: AnswerRow[],
  saved: SavedRow[],
): MyCoursesDetail["courses"] {
  const courses: Record<string, CourseDetail | undefined> = {};
  const place = new Map<string, { topic: Topic; course: CourseDetail }>();
  const inOrder = [...topics].sort(
    (a, b) =>
      a.subject_groups.sort_order - b.subject_groups.sort_order ||
      a.subject_groups.id.localeCompare(b.subject_groups.id) ||
      a.sort_order - b.sort_order,
  );
  for (const row of inOrder) {
    const questions = counts.get(row.id) ?? 0;
    if (questions === 0) continue;
    const course = (courses[row.subject_groups.course_id] ??= {
      parts: [],
      topics: 0,
      answered: 0,
      right: 0,
      saved: 0,
      last: null,
    });
    let part = course.parts.at(-1);
    if (part?.id !== row.subject_groups.id) {
      part = { id: row.subject_groups.id, topics: [] };
      course.parts.push(part);
    }
    const topic: Topic = {
      id: row.id,
      name: capitalizeFirst(row.name),
      questions,
      answered: 0,
      right: 0,
    };
    part.topics.push(topic);
    course.topics += 1;
    place.set(row.id, { topic, course });
  }

  const seen = new Set<string>();
  for (const a of answers) {
    const at = a.questions && place.get(a.questions.subject_id);
    if (!at || seen.has(a.question_id)) continue;
    seen.add(a.question_id);
    at.course.last ??= a.attempted_at;
    at.topic.answered += 1;
    at.course.answered += 1;
    if (a.is_correct) {
      at.topic.right += 1;
      at.course.right += 1;
    }
  }
  for (const s of saved) {
    const at = s.questions && place.get(s.questions.subject_id);
    if (at) at.course.saved += 1;
  }
  return courses;
}

/** What is inside those courses, and what the student has done in them. */
export const myCoursesDetailQuery = (userId: string, courseIds: string[]) =>
  queryOptions({
    queryKey: ["my-courses-detail", userId, courseIds],
    enabled: courseIds.length > 0,
    queryFn: async (): Promise<MyCoursesDetail> => {
      const readTopics = async () => {
        const rows = await readAll<TopicRow>((from, to) =>
          supabase
            .from("subjects")
            .select("id,name,sort_order,subject_groups!inner(id,course_id,sort_order)")
            .in("subject_groups.course_id", courseIds)
            .order("id")
            .range(from, to),
        );
        const counts = new Map<string, number>();
        for (let i = 0; i < rows.length; i += PAGE) {
          const { data, error } = await supabase.rpc("get_subject_question_counts", {
            _subject_ids: rows.slice(i, i + PAGE).map((r) => r.id),
          });
          if (error) throw error;
          for (const r of data) counts.set(r.subject_id, Number(r.cnt) || 0);
        }
        return { rows, counts };
      };
      const readMine = async () => {
        const [answers, saved] = await Promise.all([
          readAll<AnswerRow>((from, to) =>
            supabase
              .from("question_attempts")
              .select("question_id,is_correct,attempted_at,questions(subject_id)")
              .eq("user_id", userId)
              // A question left blank in a finished session is stored too, without an answer.
              .not("selected_label", "is", null)
              .order("attempted_at", { ascending: false })
              .order("id")
              .range(from, to),
          ),
          readAll<SavedRow>((from, to) =>
            supabase
              .from("question_flags")
              .select("questions(subject_id)")
              .eq("user_id", userId)
              .order("question_id")
              .range(from, to),
          ),
        ]);
        return { answers, saved };
      };
      const [topics, mine] = await Promise.all([readTopics(), readMine().catch(() => null)]);
      return {
        courses: buildDetail(topics.rows, topics.counts, mine?.answers ?? [], mine?.saved ?? []),
        progress: mine !== null,
      };
    },
  });
