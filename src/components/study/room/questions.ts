import { supabase } from "@/integrations/supabase/client";
import { loadCourseRunQuestionsServerFn } from "@/lib/course-enrollment.functions";
import { ensureCombinedStemWithStatements, remapExplanationLetters } from "@/lib/question-format";
import type { Candidate } from "@/lib/study-room/progress";
import { seededShuffle } from "@/lib/study-room/session";

export type RoomOption = {
  id: string;
  /** The letter on this session's screen, after the options were mixed. */
  label: string;
  /** Its letter in the stored order, which the explanation was written for. */
  origLabel: string;
  text: string;
  right: boolean;
};
export type RoomQuestion = {
  id: string;
  subjectId: string;
  stem: string;
  explanation: string | null;
  image: string | null;
  multiple: boolean;
  options: RoomOption[];
};

type RawQuestion = {
  id: string;
  subject_id: string;
  stem: string;
  explanation: string | null;
  image_url: string | null;
  answer_mode: string | null;
  sort_order: number | null;
  question_options:
    { id: string; label: string; text: string; is_correct: boolean; sort_order: number }[] | null;
};

/** The options in this session's own order: mixed, but the same every time it is opened, anywhere. */
export function forSession(q: RawQuestion, sessionId: string): RoomQuestion {
  const stored = [...(q.question_options ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const multiple = q.answer_mode === "multiple";
  const mixed = multiple ? stored : seededShuffle(stored, `${sessionId}:${q.id}`);
  const options = mixed.map((o, i) => ({
    id: o.id,
    label: multiple ? o.label : String.fromCharCode(65 + i),
    origLabel: o.label,
    text: o.text,
    right: o.is_correct,
  }));
  return {
    id: q.id,
    subjectId: q.subject_id,
    stem: ensureCombinedStemWithStatements(q.stem, q.explanation, options),
    explanation: q.explanation ? remapExplanationLetters(q.explanation, options) : null,
    image: q.image_url,
    multiple,
    options,
  };
}

export const rightIds = (q: RoomQuestion) => q.options.filter((o) => o.right).map((o) => o.id);
/** The stored letters of the chosen options, which mean the same whatever order the screen had. */
export const lettersOf = (q: RoomQuestion, optionIds: string[]) =>
  q.options.filter((o) => optionIds.includes(o.id)).map((o) => o.origLabel);

const SELECT =
  "id,subject_id,stem,explanation,image_url,answer_mode,sort_order,question_options(id,label,text,is_correct,sort_order)";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const questions = () => (supabase.from as any)("questions");

/**
 * The questions of a saved session. The server knows every way into a course; where it can't be
 * reached, the student's own sign-in is asked. Throws only when both fail.
 */
export async function loadSessionQuestions(
  courseId: string,
  sessionId: string,
  questionIds: string[],
): Promise<Map<string, RoomQuestion>> {
  let raw: RawQuestion[] = [];
  try {
    const res = await loadCourseRunQuestionsServerFn({
      data: { courseId, subjectIds: [], questionIds },
    });
    if (res?.ok) raw = res.questions as RawQuestion[];
  } catch (e) {
    console.warn("[study-room] the server did not give the questions, asking directly", e);
  }
  if (!raw.length) {
    for (let i = 0; i < questionIds.length; i += 100) {
      const { data, error } = await questions()
        .select(SELECT)
        .in("id", questionIds.slice(i, i + 100));
      if (error) throw error;
      raw.push(...((data ?? []) as RawQuestion[]));
    }
  }
  return new Map(raw.map((q) => [q.id, forSession(q, sessionId)]));
}

/** Which questions the chosen topics hold, without their text. */
export async function loadCandidates(
  courseId: string,
  topics: { id: string; questions: number }[],
): Promise<Candidate[]> {
  const ids = topics.map((t) => t.id);
  const expected = topics.reduce((n, t) => n + t.questions, 0);
  const out: Candidate[] = [];
  const add = (q: { id: string; subject_id: string; sort_order: number | null }) =>
    out.push({ id: q.id, subjectId: q.subject_id, order: Number(q.sort_order) || 0 });
  for (let from = 0; ; from += 1000) {
    const { data, error } = await questions()
      .select("id,subject_id,sort_order")
      .in("subject_id", ids)
      .order("id")
      .range(from, from + 999);
    if (error) break;
    (data ?? []).forEach(add);
    if ((data ?? []).length < 1000) break;
  }
  if (out.length > 0 || expected === 0) return out;
  // Someone whose access the database does not see by itself, such as a member of a shared package.
  const res = await loadCourseRunQuestionsServerFn({ data: { courseId, subjectIds: ids } });
  (res?.questions ?? []).forEach(add);
  return out;
}

/**
 * The questions of one topic, in the team's order, to be read with their answers. The options are
 * mixed as in a session, the same way every time, so the right one is not always the first.
 */
export async function loadTopic(courseId: string, topicId: string): Promise<RoomQuestion[]> {
  let raw: RawQuestion[] = [];
  try {
    const res = await loadCourseRunQuestionsServerFn({ data: { courseId, subjectIds: [topicId] } });
    if (res?.ok) raw = res.questions as RawQuestion[];
  } catch (e) {
    console.warn("[study-room] the server did not give the topic, asking directly", e);
  }
  if (!raw.length) {
    const { data, error } = await questions()
      .select(SELECT)
      .eq("subject_id", topicId)
      .order("sort_order");
    if (error) throw error;
    raw = (data ?? []) as RawQuestion[];
  }
  return [...raw]
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))
    .map((q) => forSession(q, "read"));
}
