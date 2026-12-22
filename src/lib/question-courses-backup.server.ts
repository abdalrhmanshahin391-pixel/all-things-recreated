/**
 * Server-only engine for the "all Questions courses" backup. The browser calls it in small steps
 * (one course outline, then pages of questions), so a big bank never has to fit in one request.
 * Rows keep their ids: a restored question is the same question for flags, notes and links.
 */
export const QUESTION_PAGE = 400;
const ID_CHUNK = 100;
const ROW_PAGE = 1000;

type Row = Record<string, any>;
export type QuestionPage = { questions: Row[]; options: Row[]; translations: Row[]; next: string | null };
export type CourseOutline = { course: Row; groups: Row[]; subjects: Row[]; questionCount: number };
export type RestoreCounts = { added: number; updated: number; kept: number; failed: string[] };

const chunks = <T,>(list: T[], size: number) => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/** Every row whose `column` is one of `ids`, past the 1000-rows-per-request limit. */
async function readByIds(db: any, table: string, column: string, ids: string[], select = "*"): Promise<Row[]> {
  const parts = await Promise.all(
    chunks(ids, ID_CHUNK).map(async (part) => {
      const rows: Row[] = [];
      for (let from = 0; ; from += ROW_PAGE) {
        const { data, error } = await db.from(table).select(select).in(column, part).order("id").range(from, from + ROW_PAGE - 1);
        if (error) throw new Error(`${table}: ${error.message}`);
        rows.push(...(data ?? []));
        if (!data || data.length < ROW_PAGE) return rows;
      }
    }),
  );
  return parts.flat();
}

export async function listQuestionCourses(db: any): Promise<{ id: string; title: string; year: number }[]> {
  const { data, error } = await db.from("courses").select("id,title,year,kind").order("year").order("title");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[])
    .filter((c) => (c.kind ?? "questions") === "questions")
    .map((c) => ({ id: c.id, title: c.title, year: c.year }));
}

const IN_COURSE = "subjects!inner(subject_groups!inner(course_id))";

export async function readCourseOutline(db: any, courseId: string): Promise<CourseOutline> {
  const [course, groups, count] = await Promise.all([
    db.from("courses").select("*").eq("id", courseId).single(),
    readByIds(db, "subject_groups", "course_id", [courseId]),
    db.from("questions").select(`id,${IN_COURSE}`, { count: "exact", head: true }).eq("subjects.subject_groups.course_id", courseId),
  ]);
  if (course.error) throw new Error(course.error.message);
  if (count.error) throw new Error(count.error.message);
  const subjects = await readByIds(db, "subjects", "group_id", groups.map((g) => g.id));
  return { course: course.data, groups, subjects, questionCount: count.count ?? 0 };
}

export async function readQuestionPage(db: any, courseId: string, after: string | null): Promise<QuestionPage> {
  let query = db.from("questions").select(`*,${IN_COURSE}`).eq("subjects.subject_groups.course_id", courseId).order("id").limit(QUESTION_PAGE);
  if (after) query = query.gt("id", after);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  // stem_hash is worked out by the database and cannot be written back
  const questions = ((data ?? []) as Row[]).map(({ subjects: _s, stem_hash: _h, ...q }) => q);
  const ids = questions.map((q) => q.id as string);
  const [options, translations] = await Promise.all([
    readByIds(db, "question_options", "question_id", ids),
    readByIds(db, "question_translations", "question_id", ids),
  ]);
  return { questions, options, translations, next: questions.length === QUESTION_PAGE ? ids[ids.length - 1] : null };
}

/** Which of these courses are on the site now. */
export async function existingCourseIds(db: any, ids: string[]): Promise<string[]> {
  return (await readByIds(db, "courses", "id", ids, "id")).map((r) => r.id);
}

async function writeOutlineRows(db: any, table: string, rows: Row[], overwrite: boolean) {
  for (const part of chunks(rows, 200)) {
    const { error } = await db.from(table).upsert(part, { onConflict: "id", ignoreDuplicates: !overwrite });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

/** Puts back the course, its sections and topics. A course that still exists keeps its current price, name and settings. */
export async function restoreOutline(
  db: any,
  data: { course: Row; groups: Row[]; subjects: Row[]; overwrite: boolean },
): Promise<{ courseCreated: boolean }> {
  const { course } = data;
  if (!course?.id || (course.kind ?? "questions") !== "questions") throw new Error("This is not a Questions course.");
  const exists = (await existingCourseIds(db, [course.id])).length > 0;
  if (!exists) {
    const { error } = await db.from("courses").insert(course);
    if (error) throw new Error(`course: ${error.message}`);
  }
  const groups = data.groups.filter((g) => g.course_id === course.id);
  const groupIds = new Set(groups.map((g) => g.id));
  await writeOutlineRows(db, "subject_groups", groups, data.overwrite);
  await writeOutlineRows(db, "subjects", data.subjects.filter((s) => groupIds.has(s.group_id)), data.overwrite);
  return { courseCreated: !exists };
}

/**
 * Puts back one batch of questions with their answers and translations.
 * overwrite=false: only questions that are gone. overwrite=true: also turns edited ones back to the backup.
 * Nothing that was added after the backup is deleted.
 */
export async function restoreQuestions(
  db: any,
  data: { questions: Row[]; options: Row[]; translations: Row[]; overwrite: boolean },
): Promise<RestoreCounts> {
  const failed: string[] = [];
  const questions = data.questions.map(({ stem_hash: _h, ...q }) => q as Row);
  const ids = questions.map((q) => q.id as string);
  const wanted = new Set(ids);
  const optionsOf = new Map<string, Row[]>();
  for (const o of data.options) if (wanted.has(o.question_id)) optionsOf.set(o.question_id, [...(optionsOf.get(o.question_id) ?? []), o]);

  const [presentRows, currentOptions] = await Promise.all([
    readByIds(db, "questions", "id", ids, "id"),
    readByIds(db, "question_options", "question_id", ids, "id,question_id"),
  ]);
  const present = new Set(presentRows.map((r) => r.id as string));
  const answered = new Set(currentOptions.map((o) => o.question_id as string));

  // 1) the questions
  const toWrite = data.overwrite ? questions : questions.filter((q) => !present.has(q.id));
  const written = new Set<string>();
  let kept = questions.length - toWrite.length;
  if (toWrite.length) {
    const { error } = await db.from("questions").upsert(toWrite, { onConflict: "id", ignoreDuplicates: false });
    if (!error) toWrite.forEach((q) => written.add(q.id));
    else {
      // one bad row must not stop the others
      for (const q of toWrite) {
        const one = await db.from("questions").upsert(q, { onConflict: "id", ignoreDuplicates: false });
        if (!one.error) written.add(q.id);
        else if (one.error.code === "23505") kept++; // the same question is already in this topic
        else failed.push(`${String(q.stem ?? "").slice(0, 60)}: ${one.error.message}`);
      }
    }
  }

  // 2) the answers; also for a question left without answers by a restore that was cut off
  const needAnswers = ids.filter((id) => written.has(id) || (present.has(id) && !answered.has(id)));
  for (const part of chunks(needAnswers, ID_CHUNK)) {
    const rows = part.flatMap((id) => optionsOf.get(id) ?? []);
    if (!rows.length) continue;
    const { error } = await db.from("question_options").upsert(rows, { onConflict: "id", ignoreDuplicates: false });
    if (error) throw new Error(`answers: ${error.message}`);
  }
  // an edit may have replaced the answers with new rows: keep only the ones from the backup
  if (data.overwrite) {
    const good = new Set(data.options.map((o) => o.id as string));
    const extra = currentOptions.filter((o) => written.has(o.question_id) && optionsOf.has(o.question_id) && !good.has(o.id)).map((o) => o.id as string);
    for (const part of chunks(extra, ID_CHUNK)) {
      const { error } = await db.from("question_options").delete().in("id", part);
      if (error) throw new Error(`answers: ${error.message}`);
    }
  }

  // 3) translations last: the database clears them whenever a question or an answer changes
  const redo = new Set(needAnswers);
  const translations = data.translations.filter((t) => redo.has(t.question_id)).map(({ id: _id, ...t }) => t);
  for (const part of chunks(translations, 200)) {
    const { error } = await db.from("question_translations").upsert(part, { onConflict: "question_id,lang", ignoreDuplicates: false });
    if (error) failed.push(`translations: ${error.message}`);
  }

  const added = [...written].filter((id) => !present.has(id)).length;
  return { added, updated: written.size - added, kept, failed };
}
