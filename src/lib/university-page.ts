import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  courseOptionsQuery,
  getYearSortPriority,
  isAllYearsCourse,
  isZeroCourse,
} from "@/lib/course-options";
import { capitalizeFirst } from "@/lib/text";
import type { UniversityTile } from "@/lib/university-tiles";

/** What the pages of the universities read: the list, one university, its cards, and its years. */
export type University = {
  id: string;
  name: string;
  slug: string;
  short_name: string | null;
  description: string | null;
  city: string | null;
  country: string | null;
  logo_url: string | null;
  storage_path: string | null;
  cover_path: string | null;
  lectures_visible: boolean;
  is_closed: boolean;
  closed_note_en: string | null;
  closed_note_ar: string | null;
  tags: unknown;
};

/** What the admin wrote about a closed university, when it says more than the tag does. */
export function closedNote(uni: University, lang: string) {
  const note = ((lang === "ar" && uni.closed_note_ar) || uni.closed_note_en || "").trim();
  return /^coming soon[.!]?$/i.test(note) ? "" : note;
}

const FIELDS =
  "id,name,slug,short_name,description,city,country,logo_url,storage_path,cover_path,lectures_visible,is_closed,closed_note_en,closed_note_ar,tags";

export type NextHub = "courses" | "lectures" | "committee";

/** `?next=` says which card a visitor came for. */
export function readNext(search: Record<string, unknown>): { next?: NextHub } {
  const n = search.next;
  return n === "courses" || n === "lectures" || n === "committee" ? { next: n } : {};
}

export const universitiesQuery = queryOptions({
  queryKey: ["public-universities"],
  queryFn: async (): Promise<University[]> => {
    const { data, error } = await supabase
      .from("universities")
      .select(FIELDS)
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw error;
    return (data ?? []) as University[];
  },
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnMount: false,
});

export function universityQuery(slug: string) {
  return queryOptions({
    queryKey: ["university", slug],
    queryFn: async (): Promise<University | null> => {
      const { data, error } = await supabase
        .from("universities")
        .select(FIELDS)
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data as University | null;
    },
    staleTime: 5 * 60_000,
  });
}

/** Open courses and coming ones apart, so the same number is said everywhere. */
export function universityCountsQuery(id: string) {
  return queryOptions({
    queryKey: ["university-counts", id, "open"],
    queryFn: async () => {
      const [courses, resources] = await Promise.all([
        supabase
          .from("courses")
          .select("coming_soon")
          .eq("university_id", id)
          .eq("published", true)
          .eq("kind", "questions")
          .eq("admin_only", false),
        supabase
          .from("committee_years")
          .select("id", { count: "exact", head: true })
          .eq("university_id", id),
      ]);
      const rows = courses.data ?? [];
      const soon = rows.filter((c) => c.coming_soon).length;
      return { courses: rows.length - soon, soon, resources: resources.count ?? 0 };
    },
    staleTime: 2 * 60_000,
  });
}

export function universityTilesQuery(id: string) {
  return queryOptions({
    queryKey: ["university-tiles", id],
    queryFn: async (): Promise<UniversityTile[]> => {
      const { data, error } = await supabase
        .from("university_tiles" as never)
        .select("*")
        .eq("university_id", id)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as UniversityTile[];
    },
    staleTime: 60_000,
  });
}

/** One year of a university: its question courses, and the resources kept for the same year. */
export type UniversityYear = {
  /** Unlike the courses' own numbers, the zero course is 0 here, as it is in the resources. */
  key: string;
  kind: "zero" | "year" | "all";
  number: number;
  /** The name set in the admin. */
  label: string;
  /** The year's number on the courses page (its section there is #year-N); null with no course. */
  coursesYear: number | null;
  courses: { id: string; title: string; open: boolean }[];
  /** Questions in the open courses. Null when they could not be counted. */
  questions: number | null;
  /** The year's number in the resources; null when it has none, or they are closed. */
  resourcesYear: number | null;
};

export function universityYearsQuery(id: string) {
  return queryOptions({
    queryKey: ["university-years", id],
    staleTime: 5 * 60_000,
    queryFn: async ({ client }): Promise<UniversityYear[]> => {
      const [courses, resources, options] = await Promise.all([
        supabase
          .from("courses")
          .select("id,title,year,coming_soon")
          .eq("university_id", id)
          .eq("published", true)
          .eq("kind", "questions")
          .eq("admin_only", false)
          .order("created_at", { ascending: true }),
        supabase
          .from("committee_years")
          .select("year_number,display_name,is_closed")
          .eq("university_id", id),
        client.ensureQueryData(courseOptionsQuery),
      ]);
      if (courses.error) throw courses.error;
      const rows = courses.data ?? [];

      const counts = new Map<string, number>();
      let counted = rows.length > 0;
      if (counted) {
        const { data, error } = await supabase.rpc("get_course_real_counts", {
          _course_ids: rows.map((c) => c.id),
        });
        counted = !error;
        for (const r of data ?? []) counts.set(r.course_id, Number(r.questions_count) || 0);
      }

      const years = new Map<string, UniversityYear & { order: number }>();
      for (const c of rows) {
        const n = c.year ?? 0;
        const kind = isZeroCourse(n, options)
          ? "zero"
          : isAllYearsCourse(n, options)
            ? "all"
            : "year";
        const key = kind === "year" ? `year-${n}` : kind;
        let year = years.get(key);
        if (!year) {
          year = {
            key,
            kind,
            number: kind === "year" ? n : 0,
            label: options.year.find((o) => Number(o.value) === n)?.label ?? `Year ${n}`,
            coursesYear: n,
            courses: [],
            questions: counted ? 0 : null,
            resourcesYear: null,
            order: getYearSortPriority(n, options),
          };
          years.set(key, year);
        }
        const open = !c.coming_soon;
        year.courses.push({ id: c.id, title: capitalizeFirst(c.title), open });
        if (open && year.questions !== null) year.questions += counts.get(c.id) ?? 0;
      }
      for (const r of resources.data ?? []) {
        const n = r.year_number;
        const key = n === 0 ? "zero" : `year-${n}`;
        const at = r.is_closed ? null : n;
        const year = years.get(key);
        if (year) year.resourcesYear = at;
        else
          years.set(key, {
            key,
            kind: n === 0 ? "zero" : "year",
            number: n,
            label: r.display_name,
            coursesYear: null,
            courses: [],
            questions: null,
            resourcesYear: at,
            order: n,
          });
      }
      return [...years.values()]
        .sort((a, b) => a.order - b.order)
        .map(({ order: _order, ...year }) => year);
    },
  });
}

/** The first line this site had for YSMU; what the space holds is said in its place. Any other line from the admin shows as it is. */
const OLD_LINE = "The flagship medical university — original content collection.";
const NEW_LINE =
  "Solved exam questions, summaries and books, from the Zero Course to the sixth year.";
export const universityLine = (description: string | null | undefined) =>
  description?.trim() === OLD_LINE ? NEW_LINE : description || null;
