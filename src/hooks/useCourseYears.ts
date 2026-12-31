import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  courseOptionsQuery,
  getYearSortPriority,
  isAllYearsCourse,
  isZeroCourse,
} from "@/lib/course-options";
import { enrichCoursesWithSemesters, fetchCourseSemestersMap } from "@/lib/course-semester-store";
import { capitalizeFirst } from "@/lib/text";

export type CourseYear = {
  /** The year's number in the database; the zero course has a number of its own. */
  year: number;
  kind: "zero" | "year" | "all";
  /** The name set in the admin. */
  label: string;
  /** The names of its open courses, or of the coming ones while none is open. */
  courses: string[];
  /** Null when the count could not be read. */
  questions: number | null;
  /** Set only when every open course belongs to the same semester. */
  semester: 1 | 2 | null;
  open: boolean;
};

type Row = {
  id: string;
  title: string;
  year: number | null;
  semester: number | null;
  coming_soon: boolean | null;
};

/** The published question courses a visitor may see, one entry for each year, in study order. */
export const courseYearsQuery = queryOptions({
  queryKey: ["home-course-years"],
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  queryFn: async ({ client }): Promise<CourseYear[]> => {
    const [res, semesters, options] = await Promise.all([
      supabase
        .from("courses")
        .select("*")
        .eq("published", true)
        .eq("kind", "questions")
        .eq("admin_only", false)
        .order("created_at", { ascending: true }),
      fetchCourseSemestersMap(),
      client.ensureQueryData(courseOptionsQuery),
    ]);
    if (res.error) throw res.error;
    const rows = enrichCoursesWithSemesters((res.data ?? []) as Row[], semesters);
    if (rows.length === 0) return [];

    const counts = new Map<string, number>();
    const { data, error } = await supabase.rpc("get_course_real_counts", {
      _course_ids: rows.map((c) => c.id),
    });
    for (const r of data ?? []) counts.set(r.course_id, Number(r.questions_count) || 0);

    const years = new Map<number, Row[]>();
    for (const c of rows) years.set(c.year ?? 0, [...(years.get(c.year ?? 0) ?? []), c]);

    return [...years]
      .sort(([a], [b]) => getYearSortPriority(a, options) - getYearSortPriority(b, options))
      .map(([year, all]) => {
        const ready = all.filter((c) => !c.coming_soon);
        const open = ready.length > 0;
        const semester = ready[0]?.semester;
        const same = ready.every((c) => c.semester === semester);
        return {
          year,
          kind: isZeroCourse(year, options)
            ? "zero"
            : isAllYearsCourse(year, options)
              ? "all"
              : "year",
          label: options.year.find((o) => Number(o.value) === year)?.label ?? `Year ${year}`,
          courses: (open ? ready : all).map((c) => capitalizeFirst(c.title)),
          questions: error ? null : ready.reduce((sum, c) => sum + (counts.get(c.id) ?? 0), 0),
          semester: same && (semester === 1 || semester === 2) ? semester : null,
          open,
        };
      });
  },
});

export function useCourseYears() {
  const { data } = useQuery(courseYearsQuery);
  return data ?? [];
}
