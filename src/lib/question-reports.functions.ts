import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type QuestionReportType = "wrong_answer" | "wrong_question" | "unclear" | "typo" | "other";
export type QuestionReportStatus = "pending" | "reviewed" | "dismissed";

export interface QuestionReport {
  id: string;
  question_id: string;
  question_stem: string | null;
  question_source: string;
  source_context: string | null;
  user_id: string | null;
  user_email: string | null;
  report_type: QuestionReportType;
  comment: string | null;
  status: QuestionReportStatus;
  admin_notes: string | null;
  created_at: string;
  /** Storage backend flag ('question_reports' table or 'support_requests' bridge) */
  table_source?: "question_reports" | "support_requests";
}

/** A report placed in the course tree (null course = question deleted or not found). */
export interface PlacedReport extends QuestionReport {
  course_id: string | null;
  subject_name: string | null;
  question_exists: boolean;
}

export interface ReportCourse {
  id: string;
  title: string;
  year: number | null;
  semester: number | null;
  published: boolean;
}

export type RemovalRequestStatus = "pending" | "approved" | "rejected";

export interface RemovalRequest {
  id: string;
  question_id: string;
  question_stem: string | null;
  course_id: string | null;
  reason: string;
  requested_by: string;
  status: RemovalRequestStatus;
  admin_notes: string | null;
  created_at: string;
}

const REPORT_CATEGORY = "question_report";
const REMOVAL_CATEGORY = "question_removal";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function hasRole(context: { supabase: any; userId: string }, role: string) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: role,
  });
  if (error) throw new Error(error.message);
  return !!data;
}

/** Admins and the QA team may review reports and edit questions. */
async function assertReviewer(context: { supabase: any; userId: string }) {
  if (await hasRole(context, "admin")) return { isAdmin: true };
  if (await hasRole(context, "qa")) return { isAdmin: false };
  throw new Error("Forbidden: admin or QA only");
}

async function assertAdminRole(context: { supabase: any; userId: string }) {
  if (!(await hasRole(context, "admin"))) throw new Error("Forbidden: admin only");
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function actorName(context: any) {
  return ((context.claims as any)?.email as string | undefined) || "reviewer";
}

function stamp(context: any, what: string) {
  const d = new Date().toISOString().slice(0, 16).replace("T", " ");
  return `${what} by ${actorName(context)} on ${d} UTC`;
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function parseMeta(message: string | null | undefined): Record<string, any> | null {
  const m = message?.match(/__META__:(.+)$/s);
  if (!m) return null;
  try {
    return JSON.parse(m[1].trim());
  } catch {
    return null;
  }
}

function ticketStatus(status: QuestionReportStatus) {
  return status === "reviewed" ? "resolved" : status === "dismissed" ? "closed" : "new";
}

function reportStatus(ticket: string | null | undefined): QuestionReportStatus {
  return ticket === "resolved" || ticket === "reviewed"
    ? "reviewed"
    : ticket === "closed" || ticket === "dismissed"
      ? "dismissed"
      : "pending";
}

/**
 * Submit a question report by a student or user.
 * Uses context.supabase with authenticated user token.
 * If dedicated 'question_reports' table has not been created yet in Postgres,
 * automatically falls back to 'support_requests' with category='question_report'
 * so that student reports are NEVER lost or blocked.
 */
export const submitQuestionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      questionId: string;
      questionStem?: string;
      questionSource?: string;
      sourceContext?: string;
      reportType: QuestionReportType;
      comment?: string;
    }) => {
      if (!d.questionId?.trim()) throw new Error("Question ID is required");
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const userEmail = (context.claims as any)?.email || null;

    // 1. Try dedicated question_reports table
    try {
      const { data: inserted, error: insertErr } = await (sb.from as any)("question_reports")
        .insert({
          question_id: data.questionId,
          question_stem: data.questionStem?.slice(0, 1000) || null,
          question_source: data.questionSource || "course",
          source_context: data.sourceContext || null,
          user_id: context.userId,
          user_email: userEmail,
          report_type: data.reportType || "wrong_answer",
          comment: data.comment?.trim()?.slice(0, 2000) || null,
          status: "pending",
          created_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (!insertErr && inserted?.id) {
        return { ok: true, reportId: inserted.id };
      }
    } catch (e) {
      // Fall through to support_requests bridge
    }

    // 2. Fallback to support_requests table (always exists in Supabase schema)
    try {
      const payloadMeta = JSON.stringify({
        questionId: data.questionId,
        questionStem: data.questionStem?.slice(0, 500) || null,
        reportType: data.reportType,
        source: data.questionSource || "course",
        sourceContext: data.sourceContext || null,
      });

      const messageBody = [
        `[Question Report: ${data.reportType}]`,
        data.questionStem ? `Question: "${data.questionStem}"` : null,
        data.comment ? `Student Comment: ${data.comment}` : null,
        data.sourceContext ? `Course Context: ${data.sourceContext}` : null,
        `__META__:${payloadMeta}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const { error: ticketErr } = await (sb.from as any)("support_requests")
        .insert({
          user_id: context.userId,
          name: userEmail ? userEmail.split("@")[0] : "Student",
          email: userEmail || "student@aquaqbank.com",
          category: REPORT_CATEGORY,
          subject: `Question Report: ${data.reportType} (Q# ${data.questionId.slice(0, 18)})`,
          message: messageBody,
          status: "new",
          admin_notes: "",
        });

      if (ticketErr) {
        console.error("Support requests fallback error:", ticketErr);
        throw new Error(ticketErr.message || "Failed to submit report");
      }

      return { ok: true };
    } catch (err: any) {
      console.error("Failed to submit question report:", err);
      throw new Error(err?.message || "Failed to submit question report");
    }
  });

/** Every report from both storages, newest first. */
async function loadAllReports(db: any): Promise<QuestionReport[]> {
  const all: QuestionReport[] = [];

  try {
    const { data: rows, error } = await db
      .from("question_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (!error && Array.isArray(rows)) {
      for (const r of rows) all.push({ ...r, table_source: "question_reports" });
    }
  } catch {
    // table not created — reports live in support_requests
  }

  const { data: tickets, error: tErr } = await db
    .from("support_requests")
    .select("id,user_id,email,message,status,admin_notes,created_at")
    .eq("category", REPORT_CATEGORY)
    .order("created_at", { ascending: false })
    .limit(5000);
  if (tErr) throw new Error(tErr.message);

  for (const t of tickets ?? []) {
    const meta = parseMeta(t.message);
    let comment: string | null = null;
    const commentMatch = t.message?.match(/Student Comment:\s*(.+?)(?:\n\n|\n__META__|$)/s);
    if (commentMatch) comment = commentMatch[1].trim();
    else if (!meta) comment = t.message;

    all.push({
      id: t.id,
      question_id: meta?.questionId || "unknown",
      question_stem: meta?.questionStem || null,
      question_source: meta?.source || "course",
      source_context: meta?.sourceContext || null,
      user_id: t.user_id,
      user_email: t.email,
      report_type: (meta?.reportType as QuestionReportType) || "wrong_answer",
      comment,
      status: reportStatus(t.status),
      admin_notes: t.admin_notes || null,
      created_at: t.created_at,
      table_source: "support_requests",
    });
  }

  all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return all;
}

/** question id → { course_id, subject_name } for every question that still exists. */
async function placeQuestions(db: any, questionIds: string[]) {
  const ids = [...new Set(questionIds.filter((id) => UUID_RE.test(id)))];
  const qSubject = new Map<string, string>();
  for (const part of chunk(ids, 150)) {
    const { data } = await db.from("questions").select("id,subject_id").in("id", part);
    for (const q of data ?? []) qSubject.set(q.id, q.subject_id);
  }

  const subjectIds = [...new Set([...qSubject.values()].filter(Boolean))];
  const subject = new Map<string, { name: string; group_id: string | null }>();
  for (const part of chunk(subjectIds, 150)) {
    const { data } = await db.from("course_subjects").select("id,name,group_id").in("id", part);
    for (const s of data ?? []) subject.set(s.id, { name: s.name, group_id: s.group_id });
  }

  const groupIds = [...new Set([...subject.values()].map((s) => s.group_id).filter(Boolean))] as string[];
  const groupCourse = new Map<string, string>();
  for (const part of chunk(groupIds, 150)) {
    const { data } = await db.from("course_subject_groups").select("id,course_id").in("id", part);
    for (const g of data ?? []) groupCourse.set(g.id, g.course_id);
  }

  const placed = new Map<string, { course_id: string | null; subject_name: string | null }>();
  for (const [qid, sid] of qSubject) {
    const s = subject.get(sid);
    placed.set(qid, {
      course_id: s?.group_id ? groupCourse.get(s.group_id) ?? null : null,
      subject_name: s?.name ?? null,
    });
  }
  return placed;
}

async function loadRemovalRequests(db: any): Promise<RemovalRequest[]> {
  const { data, error } = await db
    .from("support_requests")
    .select("id,email,message,status,admin_notes,created_at")
    .eq("category", REMOVAL_CATEGORY)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) return [];
  return (data ?? []).map((t: any) => {
    const meta = parseMeta(t.message) ?? {};
    return {
      id: t.id,
      question_id: meta.questionId || "unknown",
      question_stem: meta.questionStem || null,
      course_id: meta.courseId || null,
      reason: meta.reason || "",
      requested_by: t.email || "QA",
      status: t.status === "resolved" ? "approved" : t.status === "closed" ? "rejected" : "pending",
      admin_notes: t.admin_notes || null,
      created_at: t.created_at,
    } as RemovalRequest;
  });
}

/**
 * Everything the reports page needs in one call: all reports placed into the
 * course tree, the courses (with semester), and QA removal requests.
 */
export const getReportsOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      reports: PlacedReport[];
      courses: ReportCourse[];
      removalRequests: RemovalRequest[];
      isAdmin: boolean;
    }> => {
      const { isAdmin } = await assertReviewer(context);
      const db = await adminClient();

      const reports = await loadAllReports(db);
      const placed = await placeQuestions(
        db,
        reports.map((r) => r.question_id),
      );

      const { data: courseRows, error: cErr } = await db
        .from("courses")
        .select("*")
        .eq("kind", "questions");
      if (cErr) throw new Error(cErr.message);

      const semMap = new Map<string, number>();
      const { data: semRows } = await db
        .from("site_content")
        .select("key,value_en")
        .like("key", "course_semester_%");
      for (const row of semRows ?? []) {
        const v = Number(row.value_en);
        if (v === 1 || v === 2) semMap.set(String(row.key).replace("course_semester_", ""), v);
      }

      const courses: ReportCourse[] = (courseRows ?? []).map((c: any) => ({
        id: c.id,
        title: c.title,
        year: typeof c.year === "number" ? c.year : c.year == null ? null : Number(c.year),
        semester: c.semester === 1 || c.semester === 2 ? c.semester : semMap.get(c.id) ?? null,
        published: !!c.published,
      }));

      return {
        reports: reports.map((r) => {
          const p = placed.get(r.question_id);
          return {
            ...r,
            course_id: p?.course_id ?? null,
            subject_name: p?.subject_name ?? null,
            question_exists: !!p,
          };
        }),
        courses,
        removalRequests: await loadRemovalRequests(db),
        isAdmin,
      };
    },
  );

/** Set the status (and optionally a note) on one or more reports. */
export const setReportsStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ids: string[]; status?: QuestionReportStatus; adminNotes?: string }) => {
    if (!Array.isArray(d?.ids) || d.ids.length === 0) throw new Error("Report ID is required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertReviewer(context);
    const db = await adminClient();

    const ticket: Record<string, any> = {};
    if (data.status) ticket.status = ticketStatus(data.status);
    if (data.adminNotes !== undefined) ticket.admin_notes = data.adminNotes;
    if (Object.keys(ticket).length === 0) return { ok: true };

    const { error } = await db.from("support_requests").update(ticket).in("id", data.ids);
    if (error) throw new Error(error.message);

    try {
      const qr: Record<string, any> = {};
      if (data.status) qr.status = data.status;
      if (data.adminNotes !== undefined) qr.admin_notes = data.adminNotes;
      await db.from("question_reports").update(qr).in("id", data.ids);
    } catch {}

    return { ok: true };
  });

/** Delete a report record (admin only). */
export const deleteQuestionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => {
    if (!d.id) throw new Error("Report ID is required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdminRole(context);
    const db = await adminClient();
    try {
      await db.from("question_reports").delete().eq("id", data.id);
    } catch {}
    const { error } = await db.from("support_requests").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface QuestionOptionItem {
  id: string;
  label: string;
  text: string;
  is_correct: boolean;
  sort_order: number;
}

export interface QuestionDetails {
  id: string;
  stem: string;
  explanation: string | null;
  answer_mode: "single" | "multiple";
  image_url: string | null;
  subject_id: string | null;
  subject_name?: string | null;
  course_id?: string | null;
  course_title?: string | null;
  options: QuestionOptionItem[];
}

/** Fetch the live question for review and editing. */
export const getQuestionDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { questionId: string }) => {
    if (!d?.questionId?.trim()) throw new Error("Question ID is required");
    return d;
  })
  .handler(async ({ data, context }): Promise<{ question: QuestionDetails | null; notFound?: boolean }> => {
    await assertReviewer(context);
    if (!UUID_RE.test(data.questionId)) return { question: null, notFound: true };
    const db = await adminClient();

    const { data: qRow, error: qErr } = await db
      .from("questions")
      .select("id, stem, explanation, answer_mode, subject_id, image_url")
      .eq("id", data.questionId)
      .maybeSingle();
    if (qErr) throw new Error(qErr.message);
    if (!qRow) return { question: null, notFound: true };

    const { data: optRows, error: oErr } = await db
      .from("question_options")
      .select("id, label, text, is_correct, sort_order")
      .eq("question_id", data.questionId)
      .order("sort_order", { ascending: true });
    if (oErr) throw new Error(oErr.message);

    let subject_name: string | null = null;
    let course_id: string | null = null;
    let course_title: string | null = null;
    if (qRow.subject_id) {
      const { data: sRow } = await db
        .from("course_subjects")
        .select("id, name, group_id")
        .eq("id", qRow.subject_id)
        .maybeSingle();
      subject_name = sRow?.name ?? null;
      if (sRow?.group_id) {
        const { data: gRow } = await db
          .from("course_subject_groups")
          .select("course_id")
          .eq("id", sRow.group_id)
          .maybeSingle();
        course_id = gRow?.course_id ?? null;
        if (course_id) {
          const { data: cRow } = await db.from("courses").select("title").eq("id", course_id).maybeSingle();
          course_title = cRow?.title ?? null;
        }
      }
    }

    return {
      question: {
        id: qRow.id,
        stem: qRow.stem,
        explanation: qRow.explanation,
        answer_mode: qRow.answer_mode === "multiple" ? "multiple" : "single",
        image_url: qRow.image_url ?? null,
        subject_id: qRow.subject_id,
        subject_name,
        course_id,
        course_title,
        options: (optRows ?? []).map((o: any) => ({
          id: o.id,
          label: o.label,
          text: o.text ?? "",
          is_correct: !!o.is_correct,
          sort_order: o.sort_order ?? 0,
        })),
      },
    };
  });

/**
 * Save a reviewed question: stem, explanation, answer mode and the full option
 * list in display order. Options without an id are added; existing options not
 * in the list are removed; labels are re-lettered A, B, C… in order.
 */
export const saveQuestionEdits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      questionId: string;
      stem: string;
      explanation?: string | null;
      answerMode: "single" | "multiple";
      options: Array<{ id?: string | null; text: string; is_correct: boolean }>;
      resolveReportIds?: string[];
    }) => {
      if (!d?.questionId?.trim()) throw new Error("Question ID is required");
      if (!d.stem?.trim()) throw new Error("The question text cannot be empty");
      const opts = (d.options ?? []).filter((o) => o.text?.trim());
      if (opts.length !== (d.options ?? []).length) throw new Error("Every option needs text");
      if (opts.length < 2) throw new Error("A question needs at least two options");
      if (opts.length > 26) throw new Error("Too many options");
      const correct = opts.filter((o) => o.is_correct).length;
      if (correct < 1) throw new Error("Mark at least one correct option");
      if (d.answerMode === "single" && correct !== 1) {
        throw new Error("A single-answer question needs exactly one correct option");
      }
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    await assertReviewer(context);
    const db = await adminClient();

    const { data: existing, error: exErr } = await db
      .from("question_options")
      .select("id")
      .eq("question_id", data.questionId);
    if (exErr) throw new Error(exErr.message);
    const existingIds = new Set<string>((existing ?? []).map((o: any) => o.id));
    const keptIds = new Set(data.options.map((o) => o.id).filter((id): id is string => !!id && existingIds.has(id)));

    const { error: qErr } = await db
      .from("questions")
      .update({
        stem: data.stem.trim(),
        explanation: data.explanation?.trim() || null,
        answer_mode: data.answerMode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.questionId);
    if (qErr) throw new Error(`Failed to update question: ${qErr.message}`);

    const removed = [...existingIds].filter((id) => !keptIds.has(id));
    if (removed.length) {
      const { error } = await db.from("question_options").delete().in("id", removed);
      if (error) throw new Error(`Failed to remove options: ${error.message}`);
    }

    for (let i = 0; i < data.options.length; i++) {
      const o = data.options[i];
      const row = {
        label: String.fromCharCode(65 + i),
        text: o.text.trim(),
        is_correct: !!o.is_correct,
        sort_order: i,
      };
      if (o.id && keptIds.has(o.id)) {
        const { error } = await db.from("question_options").update(row).eq("id", o.id);
        if (error) throw new Error(`Failed to update option ${row.label}: ${error.message}`);
      } else {
        const { error } = await db.from("question_options").insert({ ...row, question_id: data.questionId });
        if (error) throw new Error(`Failed to add option ${row.label}: ${error.message}`);
      }
    }

    if (data.resolveReportIds?.length) {
      const note = stamp(context, "Question edited");
      await db
        .from("support_requests")
        .update({ status: "resolved", admin_notes: note })
        .in("id", data.resolveReportIds);
      try {
        await db.from("question_reports").update({ status: "reviewed", admin_notes: note }).in("id", data.resolveReportIds);
      } catch {}
    }

    return { ok: true };
  });

async function deleteQuestionEverywhere(db: any, questionId: string) {
  await db.from("question_options").delete().eq("question_id", questionId);
  for (const table of ["user_answers", "bookmarks", "exam_questions"]) {
    try {
      await db.from(table).delete().eq("question_id", questionId);
    } catch {}
  }
  const { error } = await db.from("questions").delete().eq("id", questionId);
  if (error) throw new Error(`Failed to delete question: ${error.message}`);
}

/** Close every open report and removal request that points at a question. */
async function closeAllForQuestion(db: any, questionId: string, note: string) {
  const { data: rows } = await db
    .from("support_requests")
    .select("id,message,status")
    .in("category", [REPORT_CATEGORY, REMOVAL_CATEGORY])
    .neq("status", "resolved")
    .ilike("message", `%${questionId}%`);
  const ids = (rows ?? []).filter((r: any) => parseMeta(r.message)?.questionId === questionId).map((r: any) => r.id);
  if (ids.length) {
    await db.from("support_requests").update({ status: "resolved", admin_notes: note }).in("id", ids);
  }
  try {
    await db
      .from("question_reports")
      .update({ status: "reviewed", admin_notes: note })
      .eq("question_id", questionId)
      .neq("status", "reviewed");
  } catch {}
}

/** Permanently delete a question (admin only) and close its reports. */
export const deleteQuestionFromReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { questionId: string }) => {
    if (!d?.questionId?.trim()) throw new Error("Question ID is required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdminRole(context);
    const db = await adminClient();
    await deleteQuestionEverywhere(db, data.questionId);
    await closeAllForQuestion(db, data.questionId, stamp(context, "Question deleted"));
    return { ok: true, deletedQuestionId: data.questionId };
  });

/** QA asks an admin to delete a question. */
export const requestQuestionRemoval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { questionId: string; questionStem?: string | null; courseId?: string | null; reason: string }) => {
    if (!d?.questionId?.trim()) throw new Error("Question ID is required");
    if (!d.reason?.trim()) throw new Error("Write why the question should be removed");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertReviewer(context);
    const db = await adminClient();

    const { data: open } = await db
      .from("support_requests")
      .select("id,message")
      .eq("category", REMOVAL_CATEGORY)
      .eq("status", "new")
      .ilike("message", `%${data.questionId}%`);
    if ((open ?? []).some((r: any) => parseMeta(r.message)?.questionId === data.questionId)) {
      throw new Error("A removal request for this question is already waiting");
    }

    const email = actorName(context);
    const meta = JSON.stringify({
      questionId: data.questionId,
      questionStem: data.questionStem?.slice(0, 500) || null,
      courseId: data.courseId || null,
      reason: data.reason.trim().slice(0, 1500),
    });
    const { error } = await db.from("support_requests").insert({
      user_id: context.userId,
      name: email.split("@")[0],
      email,
      category: REMOVAL_CATEGORY,
      subject: `Removal request (Q# ${data.questionId.slice(0, 18)})`,
      message: `Reason: ${data.reason.trim().slice(0, 1500)}\n\n__META__:${meta}`,
      status: "new",
      admin_notes: "",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin approves (deletes the question) or rejects a QA removal request. */
export const resolveRemovalRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; approve: boolean }) => {
    if (!d?.id) throw new Error("Request ID is required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdminRole(context);
    const db = await adminClient();
    const { data: row, error } = await db
      .from("support_requests")
      .select("id,message")
      .eq("id", data.id)
      .eq("category", REMOVAL_CATEGORY)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Removal request not found");

    if (!data.approve) {
      await db
        .from("support_requests")
        .update({ status: "closed", admin_notes: stamp(context, "Rejected") })
        .eq("id", data.id);
      return { ok: true };
    }

    const qid = parseMeta(row.message)?.questionId;
    if (!qid || !UUID_RE.test(qid)) throw new Error("This request has no valid question");
    const { data: exists } = await db.from("questions").select("id").eq("id", qid).maybeSingle();
    if (exists) await deleteQuestionEverywhere(db, qid);
    const note = stamp(context, "Approved and deleted");
    await db.from("support_requests").update({ status: "resolved", admin_notes: note }).eq("id", data.id);
    await closeAllForQuestion(db, qid, stamp(context, "Question deleted"));
    return { ok: true };
  });
