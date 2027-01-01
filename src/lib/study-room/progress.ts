import type { StudyFilter } from "@/lib/study-room/session";

/** One stored answer of the student, as it comes from question_attempts. */
export type Attempt = {
  questionId: string;
  right: boolean;
  at: number;
  /** Null when the database won't say, for a topic opened through a package. */
  subjectId: string | null;
};

/**
 * The answers given in the student's own courses, whose topics are `topics`. An answer without a
 * topic stays only where that is no sign of a course they no longer have (`keepUnknown`).
 */
export function inTopics(attempts: Attempt[], topics: Set<string>, keepUnknown: boolean) {
  return attempts.filter((a) => (a.subjectId === null ? keepUnknown : topics.has(a.subjectId)));
}

export type Flag = { questionId: string; subjectId: string | null };

/** The latest answer to each question: true for right, false for wrong. */
export function latestMarks(attempts: Attempt[]): Map<string, boolean> {
  const seen = new Map<string, Attempt>();
  for (const a of attempts) {
    const b = seen.get(a.questionId);
    if (!b || a.at > b.at) seen.set(a.questionId, a);
  }
  return new Map([...seen].map(([id, a]) => [id, a.right]));
}

export type TopicProgress = { done: number; right: number; wrong: number; flagged: number };

/** What the student did in each topic. `subjectOf` fills in topics the database left out. */
export function topicProgress(
  attempts: Attempt[],
  flags: Flag[],
  subjectOf: Map<string, string> = new Map(),
): Map<string, TopicProgress> {
  const out = new Map<string, TopicProgress>();
  const at = (id: string) => {
    let t = out.get(id);
    if (!t) out.set(id, (t = { done: 0, right: 0, wrong: 0, flagged: 0 }));
    return t;
  };
  const topic = new Map<string, string>(subjectOf);
  for (const a of attempts) if (a.subjectId) topic.set(a.questionId, a.subjectId);
  for (const [id, right] of latestMarks(attempts)) {
    const s = topic.get(id);
    if (!s) continue;
    const t = at(s);
    t.done++;
    if (right) t.right++;
    else t.wrong++;
  }
  for (const f of flags) {
    const s = f.subjectId ?? topic.get(f.questionId);
    if (s) at(s).flagged++;
  }
  return out;
}

export type Figures = {
  /** Different questions answered at least once. */
  questions: number;
  today: number;
  /** Right answers out of all answers, 0 to 100. Null before the first one. */
  percent: number | null;
  /** Days in a row with an answer, counting today or, until the first answer today, yesterday. */
  days: number;
};

/** Midnight at the start of that day where the student is. */
export function dayOf(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function dayBefore(day: number): number {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime();
}

export function figures(attempts: Attempt[], now: number): Figures {
  const today = dayOf(now);
  const days = new Set(attempts.map((a) => dayOf(a.at)));
  let run = 0;
  for (let d = days.has(today) ? today : dayBefore(today); days.has(d); d = dayBefore(d)) run++;
  const right = attempts.filter((a) => a.right).length;
  return {
    questions: new Set(attempts.map((a) => a.questionId)).size,
    today: attempts.filter((a) => dayOf(a.at) === today).length,
    percent: attempts.length ? Math.round((right / attempts.length) * 100) : null,
    days: run,
  };
}

/** How many questions of a topic a filter leaves. */
export function countFor(filter: StudyFilter, total: number, p: TopicProgress | undefined): number {
  if (filter === "all") return total;
  if (filter === "new") return Math.max(0, total - (p?.done ?? 0));
  if (filter === "wrong") return Math.min(total, p?.wrong ?? 0);
  return Math.min(total, p?.flagged ?? 0);
}

export type Candidate = { id: string; subjectId: string; order: number };

/**
 * The questions of a new session, in the order they will be asked: mixed, except that a topic the
 * team marked "in order" (cases that lead into each other) stays together and in its order.
 */
export function pickQuestions(input: {
  candidates: Candidate[];
  inOrder: Set<string>;
  marks: Map<string, boolean>;
  flagged: Set<string>;
  filter: StudyFilter;
  count: number;
  random?: () => number;
}): string[] {
  const { candidates, inOrder, marks, flagged, filter, count, random = Math.random } = input;
  const units: string[][] = [];
  const blocks = new Map<string, Candidate[]>();
  for (const q of candidates) {
    if (filter === "new" && marks.has(q.id)) continue;
    if (filter === "wrong" && marks.get(q.id) !== false) continue;
    if (filter === "flagged" && !flagged.has(q.id)) continue;
    if (!inOrder.has(q.subjectId)) units.push([q.id]);
    else if (blocks.has(q.subjectId)) blocks.get(q.subjectId)!.push(q);
    else blocks.set(q.subjectId, [q]);
  }
  for (const b of blocks.values()) {
    units.push(b.sort((x, y) => x.order - y.order).map((q) => q.id));
  }
  for (let i = units.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [units[i], units[j]] = [units[j]!, units[i]!];
  }
  return units.flat().slice(0, Math.max(0, count));
}

/** The courses the student has started, the one used last first; the rest are left out. */
export function lastUsedFirst<C extends { id: string; done: number }>(
  courses: C[],
  sessions: { courseId: string; touchedAt: number }[],
): C[] {
  const used = new Map<string, number>();
  for (const s of sessions) {
    used.set(s.courseId, Math.max(used.get(s.courseId) ?? 0, s.touchedAt));
  }
  return courses
    .filter((c) => c.done > 0 || used.has(c.id))
    .sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0) || b.done - a.done);
}
