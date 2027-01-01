import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { badgeIsLive } from "@/components/common/CourseBadge";
import { COPY } from "@/components/home/front/copy";
import { COURSES } from "@/components/study/room/menu-copy";
import { supabase } from "@/integrations/supabase/client";
import {
  getYearSortPriority,
  isAllYearsCourse,
  isZeroCourse,
  useCourseOptions,
  type CourseOptionGroups,
} from "@/lib/course-options";
import { enrichCoursesWithSemesters, fetchCourseSemestersMap } from "@/lib/course-semester-store";
import { capitalizeFirst } from "@/lib/text";

export type CatalogueCourse = {
  id: string;
  title: string;
  semester: 1 | 2 | null;
  /** "Major", "Minor", or whatever the admin calls it. */
  category: string | null;
  image: string | null;
  topics: number;
  questions: number;
  /** "USD 10". Null when the course is free. */
  price: string | null;
  /** The price before a running offer, and the day the offer ends. */
  was: string | null;
  offerEnds: string | null;
  badge: { label: string; color: string } | null;
  soon: boolean;
};
export type CatalogueYear = {
  year: number;
  kind: "zero" | "year" | "all";
  name: string;
  courses: CatalogueCourse[];
};

/** The columns of a course this page reads. */
type Row = {
  id: string;
  title: string;
  year: number | null;
  semester?: number | null;
  category: string | null;
  image_url: string | null;
  price: number | null;
  currency: string | null;
  badge?: string | null;
  badge_color?: string | null;
  badge_expires_at?: string | null;
  compare_at_price?: number | null;
  discount_active?: boolean | null;
  discount_ends_at?: string | null;
  coming_soon?: boolean | null;
  subjects_count: number | null;
  questions_count_mid: number | null;
  questions_count_final: number | null;
};

const SYMBOL: Record<string, string> = { USD: "USD ", EUR: "€", GBP: "£", JOD: "JD ", SAR: "SAR " };
function money(amount: number, currency: string | null): string {
  const cur = currency ?? "USD";
  return `${SYMBOL[cur] ?? `${cur} `}${amount.toFixed(0)}`;
}

export function toCourse(r: Row, now: number): CatalogueCourse {
  const price = Number(r.price) || 0;
  const before = Number(r.compare_at_price) || 0;
  const offer =
    !!r.discount_active &&
    before > price &&
    (!r.discount_ends_at || Date.parse(r.discount_ends_at) > now);
  const badge =
    r.badge && badgeIsLive(r.badge_expires_at)
      ? { label: r.badge, color: r.badge_color || "#f43f5e" }
      : offer
        ? r.discount_ends_at
          ? { label: COURSES.limitedOffer, color: "#8b5cf6" }
          : { label: COURSES.offer, color: "#f43f5e" }
        : null;
  return {
    id: r.id,
    title: capitalizeFirst(r.title),
    semester: r.semester === 1 || r.semester === 2 ? r.semester : null,
    category: r.category ? capitalizeFirst(r.category.toLowerCase()) : null,
    image: r.image_url,
    topics: Number(r.subjects_count) || 0,
    questions: (Number(r.questions_count_mid) || 0) + (Number(r.questions_count_final) || 0),
    price: price > 0 ? money(price, r.currency) : null,
    was: offer ? money(before, r.currency) : null,
    offerEnds: offer ? (r.discount_ends_at ?? null) : null,
    badge,
    soon: !!r.coming_soon,
  };
}

/** The courses under their years, in the order they are studied, named as on the home page. */
export function byYear(rows: Row[], options: CourseOptionGroups, now: number): CatalogueYear[] {
  const years = new Map<number, Row[]>();
  for (const r of rows) years.set(r.year ?? 0, [...(years.get(r.year ?? 0) ?? []), r]);
  const words = COPY.en.years;
  return [...years]
    .sort(([a], [b]) => getYearSortPriority(a, options) - getYearSortPriority(b, options) || a - b)
    .map(([year, list]) => {
      const kind = isZeroCourse(year, options)
        ? "zero"
        : isAllYearsCourse(year, options)
          ? "all"
          : "year";
      // A name written in the admin wins, as it always did on this page.
      const label = options.year.find((o) => Number(o.value) === year)?.label;
      return {
        year,
        kind,
        name:
          label || (kind === "zero" ? words.zero : kind === "all" ? words.every : `Year ${year}`),
        courses: list.map((r) => toCourse(r, now)),
      };
    });
}

/** Every published question course. Those marked "admin only" are read for an admin alone. */
export function useCatalogue(isAdmin: boolean) {
  const options = useCourseOptions();
  const query = useQuery({
    queryKey: ["study-catalogue", isAdmin],
    staleTime: 60_000,
    queryFn: async (): Promise<Row[]> => {
      let ask = supabase.from("courses").select("*").eq("published", true).eq("kind", "questions");
      if (!isAdmin) ask = ask.eq("admin_only", false);
      const [res, semesters] = await Promise.all([
        ask.order("created_at", { ascending: true }),
        fetchCourseSemestersMap(),
      ]);
      if (res.error) throw res.error;
      const rows = enrichCoursesWithSemesters((res.data ?? []) as unknown as Row[], semesters);
      if (!rows.length) return rows;
      // The counts kept on the course can be old; these are counted now.
      const { data } = await supabase.rpc("get_course_real_counts", {
        _course_ids: rows.map((r) => r.id),
      });
      const counts = new Map((data ?? []).map((r) => [r.course_id, r]));
      return rows.map((r) => {
        const n = counts.get(r.id);
        if (!n) return r;
        return {
          ...r,
          subjects_count: Number(n.subjects_count) || 0,
          questions_count_mid: Number(n.questions_count) || 0,
          questions_count_final: 0,
        };
      });
    },
  });
  const years = useMemo(
    () => (query.data ? byYear(query.data, options, Date.now()) : undefined),
    [query.data, options],
  );
  return { ...query, years };
}
