import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const QC_BACKUP_FORMAT = "aquaqbank-question-courses-backup";

/** Admin check, then the service client: every step of this backup reads or writes whole courses. */
async function adminDb(context: { supabase: any; userId: string }): Promise<any> {
  const { assertAdmin } = await import("./site-backup.server");
  await assertAdmin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const listQuestionCoursesForBackup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).listQuestionCourses(db);
  });

export const backupCourseOutline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { courseId: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).readCourseOutline(db, data.courseId);
  });

export const backupQuestionPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { courseId: string; after: string | null }) => d)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).readQuestionPage(db, data.courseId, data.after);
  });

export const findExistingCourses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ids: string[] }) => d)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).existingCourseIds(db, data.ids);
  });

export const restoreCourseOutline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { course: any; groups: any[]; subjects: any[]; overwrite: boolean }) => d)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).restoreOutline(db, data);
  });

export const restoreQuestionBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { questions: any[]; options: any[]; translations: any[]; overwrite: boolean }) => {
    if (!Array.isArray(d?.questions) || d.questions.length > 500) throw new Error("Too many questions in one step.");
    return d;
  })
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    return (await import("./question-courses-backup.server")).restoreQuestions(db, data);
  });
