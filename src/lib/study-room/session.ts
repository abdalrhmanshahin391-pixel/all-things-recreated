/**
 * A study session: the questions a student picked, what they answered and where they stopped.
 * Everything here is plain data in, plain data out, so the rules can be tested without a browser
 * or a database (see session.test.ts).
 */

/** practice: the answer and its explanation show after each question. exam: they show at the end. */
export type StudyMode = "practice" | "exam";
export type StudyFilter = "all" | "new" | "wrong" | "flagged";

export type SavedAnswer = {
  /** Ids of the options chosen, never their letters: the letters belong to one screen. */
  o: string[];
  /** Submitted. In an exam every answer is submitted when the exam ends. */
  s: boolean;
  /** Right or wrong, once submitted. */
  r: boolean | null;
  at: number;
};

export type StudySession = {
  id: string;
  userId: string;
  courseId: string;
  courseTitle: string;
  /** What it is about: the names of its topics, or empty for the whole course. */
  topics: string[];
  mode: StudyMode;
  filter: StudyFilter;
  subjectIds: string[];
  questionIds: string[];
  answers: Record<string, SavedAnswer>;
  /** Index of the question on screen. */
  position: number;
  /** Null when there is no time limit. The clock stops while the student is away. */
  secondsTotal: number | null;
  secondsLeft: number | null;
  status: "open" | "finished";
  startedAt: number;
  touchedAt: number;
  finishedAt: number | null;
  /** Goes up by one with every save that reached the account; 0 means none has. */
  revision: number;
};

export const MAX_QUESTIONS = 200;

export function newSession(
  input: Pick<
    StudySession,
    | "id"
    | "userId"
    | "courseId"
    | "courseTitle"
    | "topics"
    | "mode"
    | "filter"
    | "subjectIds"
    | "questionIds"
  > & { minutes?: number | null },
  now: number,
): StudySession {
  const { minutes, ...rest } = input;
  const seconds = rest.mode === "exam" && minutes ? Math.round(minutes * 60) : null;
  return {
    ...rest,
    questionIds: rest.questionIds.slice(0, MAX_QUESTIONS),
    answers: {},
    position: 0,
    secondsTotal: seconds,
    secondsLeft: seconds,
    status: "open",
    startedAt: now,
    touchedAt: now,
    finishedAt: null,
    revision: 0,
  };
}

export type Tally = {
  total: number;
  answered: number;
  left: number;
  right: number;
  wrong: number;
  /** Right answers out of those marked so far, 0 to 100. Null while nothing is marked. */
  percent: number | null;
};

export function tally(s: Pick<StudySession, "questionIds" | "answers" | "mode">): Tally {
  let answered = 0;
  let right = 0;
  let wrong = 0;
  for (const id of s.questionIds) {
    const a = s.answers[id];
    if (!a) continue;
    if (a.s || (s.mode === "exam" && a.o.length > 0)) answered++;
    if (a.s && a.r === true) right++;
    if (a.s && a.r === false) wrong++;
  }
  const total = s.questionIds.length;
  const marked = right + wrong;
  return {
    total,
    answered,
    left: total - answered,
    right,
    wrong,
    percent: marked ? Math.round((right / marked) * 100) : null,
  };
}

/** An exam is marked out of all its questions, so one left empty costs its mark. */
export function finalPercent(s: StudySession): number {
  const t = tally(s);
  if (s.mode === "practice") return t.percent ?? 0;
  return t.total ? Math.round((t.right / t.total) * 100) : 0;
}

/** Choosing an option. A submitted question can't be changed. */
export function choose(
  s: StudySession,
  questionId: string,
  optionId: string,
  multiple: boolean,
  now: number,
): StudySession {
  const before = s.answers[questionId];
  if (s.status === "finished" || before?.s || !s.questionIds.includes(questionId)) return s;
  const chosen = before?.o ?? [];
  const o = !multiple
    ? [optionId]
    : chosen.includes(optionId)
      ? chosen.filter((x) => x !== optionId)
      : [...chosen, optionId];
  return {
    ...s,
    answers: { ...s.answers, [questionId]: { o, s: false, r: null, at: now } },
    touchedAt: now,
  };
}

export function isRight(chosen: string[], correct: string[]): boolean {
  return (
    chosen.length > 0 &&
    chosen.length === correct.length &&
    correct.every((id) => chosen.includes(id))
  );
}

/** Practice: mark one question. */
export function submit(
  s: StudySession,
  questionId: string,
  correct: string[],
  now: number,
): StudySession {
  const a = s.answers[questionId];
  if (s.status === "finished" || s.mode !== "practice" || !a?.o.length || a.s) return s;
  return {
    ...s,
    answers: {
      ...s.answers,
      [questionId]: { o: a.o, s: true, r: isRight(a.o, correct), at: now },
    },
    touchedAt: now,
  };
}

export function moveTo(s: StudySession, position: number, now: number): StudySession {
  const p = Math.max(0, Math.min(s.questionIds.length - 1, position));
  return p === s.position ? s : { ...s, position: p, touchedAt: now };
}

/** The next question without an answer, looking forward and then from the start. -1 when none is left. */
export function nextOpen(s: StudySession, from: number): number {
  const n = s.questionIds.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    const a = s.answers[s.questionIds[i]!];
    if (!(a?.s || (s.mode === "exam" && a?.o.length))) return i;
  }
  return -1;
}

/**
 * Ends the session. In an exam this is when the answers are marked; `correct` gives the right
 * options of each question. A question with no answer stays without one.
 */
export function finish(s: StudySession, correct: Map<string, string[]>, now: number): StudySession {
  if (s.status === "finished") return s;
  let answers = s.answers;
  if (s.mode === "exam") {
    answers = {};
    for (const [id, a] of Object.entries(s.answers)) {
      if (!a.o.length) continue;
      const right = correct.get(id);
      answers[id] = { o: a.o, s: true, r: right ? isRight(a.o, right) : false, at: a.at };
    }
  }
  return { ...s, answers, status: "finished", finishedAt: now, touchedAt: now };
}

/** Questions the team deleted since the session began: they leave it, so its count stays true. */
export function dropMissing(s: StudySession, present: Set<string>): StudySession {
  if (s.questionIds.every((id) => present.has(id))) return s;
  const current = s.questionIds[s.position];
  const questionIds = s.questionIds.filter((id) => present.has(id));
  const answers = Object.fromEntries(Object.entries(s.answers).filter(([id]) => present.has(id)));
  const at = current && present.has(current) ? questionIds.indexOf(current) : s.position;
  return {
    ...s,
    questionIds,
    answers,
    position: Math.max(0, Math.min(questionIds.length - 1, at)),
  };
}

/**
 * A question was corrected while the session is open. An answer that was marked is marked again; one
 * whose choice is no longer there is asked again.
 */
export function remark(
  s: StudySession,
  questionId: string,
  options: string[],
  correct: string[],
): StudySession {
  const a = s.answers[questionId];
  if (!a) return s;
  if (!a.o.every((id) => options.includes(id))) {
    const answers = { ...s.answers };
    delete answers[questionId];
    return { ...s, answers };
  }
  const r = a.s ? isRight(a.o, correct) : null;
  return r === a.r ? s : { ...s, answers: { ...s.answers, [questionId]: { ...a, r } } };
}

/**
 * A session the student removed: finished and empty. The account keeps this much of it, so that
 * another device, which may still hold the whole session, learns that it is gone.
 */
export function emptied(s: StudySession, now: number): StudySession {
  return {
    ...s,
    questionIds: [],
    answers: {},
    position: 0,
    status: "finished",
    finishedAt: s.finishedAt ?? now,
  };
}
export const isRemoved = (s: Pick<StudySession, "status" | "questionIds">) =>
  s.status === "finished" && s.questionIds.length === 0;

/**
 * The same session changed on two devices. Nothing a student answered is lost: a submitted answer
 * beats one only chosen, the first submission stands, and otherwise the later choice does. An exam
 * that ended on one device has ended.
 */
export function merge(a: StudySession, b: StudySession): StudySession {
  const later = b.touchedAt > a.touchedAt ? b : a;
  const revision = Math.max(a.revision, b.revision);
  const removed = [a, b].find(isRemoved);
  if (removed) return { ...removed, revision };
  const ended = [a, b]
    .filter((x) => x.status === "finished")
    .sort((x, y) => (x.finishedAt ?? 0) - (y.finishedAt ?? 0))[0];
  if (ended && ended.mode === "exam") return { ...ended, revision };

  const answers: Record<string, SavedAnswer> = { ...a.answers };
  for (const [id, y] of Object.entries(b.answers)) {
    const x = answers[id];
    if (!x) answers[id] = y;
    else if (x.s && y.s) answers[id] = y.at < x.at ? y : x;
    else if (x.s !== y.s) answers[id] = x.s ? x : y;
    else answers[id] = y.at > x.at ? y : x;
  }
  const seconds = [a.secondsLeft, b.secondsLeft].filter((x): x is number => x !== null);
  return {
    ...later,
    answers,
    secondsLeft: seconds.length ? Math.min(...seconds) : null,
    status: ended ? "finished" : "open",
    finishedAt: ended?.finishedAt ?? null,
    revision,
  };
}

/** Numbers that are always the same for the same words, so a session looks the same on every device. */
export function hash128(text: string): [number, number, number, number] {
  let a = 1779033703;
  let b = 3144134277;
  let c = 1013904242;
  let d = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067);
  b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213);
  d = Math.imul(b ^ (d >>> 19), 2716044179);
  a ^= b ^ c ^ d;
  return [a >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
}

/**
 * One id for one answer in one session. Sending the same answer twice, after a lost connection or
 * from a second device, then stores it once.
 */
export function attemptId(sessionId: string, questionId: string): string {
  const h = hash128(`${sessionId}:${questionId}`)
    .map((n) => n.toString(16).padStart(8, "0"))
    .join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`;
}

/** Shuffles the same way every time for the same seed. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let [x] = hash128(seed);
  const next = () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
