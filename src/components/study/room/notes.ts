import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { capitalizeFirst } from "@/lib/text";

/** Something saved from an explanation, and what the student wrote beside it. */
export type Note = {
  id: string;
  courseId: string;
  course: string | null;
  topicId: string | null;
  topic: string | null;
  html: string;
  text: string;
  mine: string;
  at: string;
};

type Row = {
  id: string;
  course_id: string;
  snippet_html: string;
  snippet_text: string;
  user_note: string;
  created_at: string;
  courses: { id: string; title: string } | null;
  subjects: { id: string; name: string } | null;
};

const PAGE = 1000;

async function fetchNotes(userId: string): Promise<Note[]> {
  const out: Note[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("notes")
      .select(
        "id,course_id,snippet_html,snippet_text,user_note,created_at,courses(id,title),subjects(id,name)",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Row[];
    for (const r of rows) {
      out.push({
        id: r.id,
        courseId: r.course_id,
        course: r.courses ? capitalizeFirst(r.courses.title) : null,
        topicId: r.subjects?.id ?? null,
        topic: r.subjects?.name ?? null,
        html: r.snippet_html,
        text: r.snippet_text,
        mine: r.user_note,
        at: r.created_at,
      });
    }
    if (rows.length < PAGE) return out;
  }
}

/** The student's notes, and the two things that can be done to one. Both throw when they fail. */
export function useNotes(userId: string | undefined) {
  const client = useQueryClient();
  const key = ["study-notes", userId];
  const query = useQuery({ queryKey: key, enabled: !!userId, queryFn: () => fetchNotes(userId!) });
  const change = (next: (list: Note[]) => Note[]) =>
    client.setQueryData<Note[]>(key, (list) => list && next(list));
  return {
    ...query,
    write: async (id: string, words: string) => {
      const { error } = await supabase.from("notes").update({ user_note: words }).eq("id", id);
      if (error) throw error;
      change((list) => list.map((n) => (n.id === id ? { ...n, mine: words } : n)));
    },
    remove: async (id: string) => {
      const { error } = await supabase.from("notes").delete().eq("id", id);
      if (error) throw error;
      change((list) => list.filter((n) => n.id !== id));
    },
  };
}

export type NoteTopic = { key: string; topic: string | null; course: string | null; notes: Note[] };

/** Notes under their topic, the topic of the newest note first. */
export function byTopic(notes: Note[]): NoteTopic[] {
  const out = new Map<string, NoteTopic>();
  for (const n of notes) {
    const key = n.topicId ?? `course:${n.courseId}`;
    const t = out.get(key);
    if (t) t.notes.push(n);
    else out.set(key, { key, topic: n.topic, course: n.course, notes: [n] });
  }
  return [...out.values()];
}

export function findNotes(notes: Note[], words: string, courseId: string | null): Note[] {
  const q = words.trim().toLowerCase();
  return notes.filter(
    (n) =>
      (!courseId || n.courseId === courseId) &&
      (!q || [n.text, n.mine, n.topic, n.course].some((s) => s?.toLowerCase().includes(q))),
  );
}
