import { supabase } from "@/integrations/supabase/client";
import type { Attempt, Flag } from "@/lib/study-room/progress";
import { RemoteError, type AttemptRow, type Remote } from "@/lib/study-room/store";
import type { SavedAnswer, StudySession } from "@/lib/study-room/session";

/** The study_sessions row. It is not in the generated types until the migration has run. */
type Row = {
  id: string;
  user_id: string;
  course_id: string;
  course_title: string;
  topics: string[];
  mode: StudySession["mode"];
  filter: StudySession["filter"];
  subject_ids: string[];
  question_ids: string[];
  answers: Record<string, SavedAnswer>;
  position: number;
  seconds_total: number | null;
  seconds_left: number | null;
  status: StudySession["status"];
  started_at: string;
  touched_at: string;
  finished_at: string | null;
  revision: number;
};

export function toRow(s: StudySession): Row {
  const time = (ms: number) => new Date(ms).toISOString();
  return {
    id: s.id,
    user_id: s.userId,
    course_id: s.courseId,
    course_title: s.courseTitle,
    topics: s.topics,
    mode: s.mode,
    filter: s.filter,
    subject_ids: s.subjectIds,
    question_ids: s.questionIds,
    answers: s.answers,
    position: s.position,
    seconds_total: s.secondsTotal,
    seconds_left: s.secondsLeft,
    status: s.status,
    started_at: time(s.startedAt),
    touched_at: time(s.touchedAt),
    finished_at: s.finishedAt === null ? null : time(s.finishedAt),
    revision: s.revision,
  };
}

export function fromRow(r: Row): StudySession {
  return {
    id: r.id,
    userId: r.user_id,
    courseId: r.course_id,
    courseTitle: r.course_title,
    topics: r.topics,
    mode: r.mode,
    filter: r.filter,
    subjectIds: r.subject_ids,
    questionIds: r.question_ids,
    answers: r.answers ?? {},
    position: r.position,
    secondsTotal: r.seconds_total,
    secondsLeft: r.seconds_left,
    status: r.status,
    startedAt: Date.parse(r.started_at),
    touchedAt: Date.parse(r.touched_at),
    finishedAt: r.finished_at ? Date.parse(r.finished_at) : null,
    revision: r.revision,
  };
}

type Answer<T> = {
  data: T | null;
  error: { code?: string; message?: string } | null;
  status?: number;
};

/** What went wrong, in the few kinds the store can do something about. */
export function problemOf(error: { code?: string; message?: string }, status?: number) {
  const code = error.code ?? "";
  if (code === "PGRST205" || code === "42P01") return "no-table" as const;
  if (status === 401 || ["PGRST301", "PGRST302", "PGRST303"].includes(code)) {
    return "signed-out" as const;
  }
  if (!status || status >= 500 || status === 408 || status === 429) return "offline" as const;
  return "refused" as const;
}

async function ask<T>(call: PromiseLike<Answer<T>>): Promise<T | null> {
  let res: Answer<T>;
  try {
    res = await call;
  } catch (e) {
    throw new RemoteError("offline", String(e));
  }
  if (res.error) throw new RemoteError(problemOf(res.error, res.status), res.error.message);
  return res.data;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (name: string) => (supabase.from as any)(name);

/** Asks for every page of a list, since the database gives 1,000 rows at a time. */
async function all<T>(page: (from: number, to: number) => PromiseLike<Answer<T[]>>): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const rows = (await ask(page(from, from + size - 1))) ?? [];
    out.push(...rows);
    if (rows.length < size) return out;
  }
}

/** The student's account, through the site's own sign-in: the database only shows them their rows. */
export function accountRemote(userId: string): Remote {
  return {
    async list({ courseId, courses, limit }) {
      let q = table("study_sessions").select("*").eq("user_id", userId).neq("question_ids", "{}");
      if (courseId) q = q.eq("course_id", courseId);
      if (courses) q = q.in("course_id", courses);
      const rows = await ask<Row[]>(q.order("touched_at", { ascending: false }).limit(limit));
      return (rows ?? []).map(fromRow);
    },
    async get(id) {
      const row = await ask<Row>(table("study_sessions").select("*").eq("id", id).maybeSingle());
      return row ? fromRow(row) : null;
    },
    async insert(s) {
      const rows = await ask<Row[]>(
        table("study_sessions")
          .upsert(toRow(s), { onConflict: "id", ignoreDuplicates: true })
          .select("*"),
      );
      return rows?.[0] ? fromRow(rows[0]) : null;
    },
    async update(s) {
      const row = toRow(s);
      const rows = await ask<Row[]>(
        table("study_sessions")
          .update({
            question_ids: row.question_ids,
            answers: row.answers,
            position: row.position,
            seconds_left: row.seconds_left,
            status: row.status,
            touched_at: row.touched_at,
            finished_at: row.finished_at,
            revision: s.revision + 1,
          })
          .eq("id", s.id)
          .eq("revision", s.revision)
          .select("*"),
      );
      return rows?.[0] ? fromRow(rows[0]) : null;
    },
    async addAttempts(rows: AttemptRow[]) {
      await ask(
        table("question_attempts").upsert(rows, { onConflict: "id", ignoreDuplicates: true }),
      );
    },
  };
}

export async function fetchAttempts(userId: string): Promise<Attempt[]> {
  type R = {
    question_id: string;
    is_correct: boolean;
    attempted_at: string;
    questions: { subject_id: string } | null;
  };
  const rows = await all<R>((from, to) =>
    table("question_attempts")
      .select("question_id,is_correct,attempted_at,questions(subject_id)")
      .eq("user_id", userId)
      .order("attempted_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  return rows.map((r) => ({
    questionId: r.question_id,
    right: r.is_correct,
    at: Date.parse(r.attempted_at),
    subjectId: r.questions?.subject_id ?? null,
  }));
}

export async function fetchFlags(userId: string): Promise<Flag[]> {
  type R = { question_id: string; questions: { subject_id: string } | null };
  const rows = await all<R>((from, to) =>
    table("question_flags")
      .select("question_id,questions(subject_id)")
      .eq("user_id", userId)
      .order("question_id")
      .range(from, to),
  );
  return rows.map((r) => ({
    questionId: r.question_id,
    subjectId: r.questions?.subject_id ?? null,
  }));
}

export async function setFlag(userId: string, questionId: string, on: boolean): Promise<void> {
  const flags = table("question_flags");
  await ask(
    on
      ? flags.upsert(
          { user_id: userId, question_id: questionId },
          { onConflict: "user_id,question_id", ignoreDuplicates: true },
        )
      : flags.delete().eq("user_id", userId).eq("question_id", questionId),
  );
}
