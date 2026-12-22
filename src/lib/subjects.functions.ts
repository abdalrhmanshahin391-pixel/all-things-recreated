import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SubjectAccess = "paid" | "free_logged_in" | "free_public";

export const setSubjectAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { subjectId: string; accessLevel: SubjectAccess }) => {
    if (!data?.subjectId) throw new Error("subjectId required");
    if (!["paid", "free_logged_in", "free_public"].includes(data.accessLevel)) {
      throw new Error("invalid accessLevel");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("subjects")
      .update({ access_level: data.accessLevel })
      .eq("id", data.subjectId);
    if (error) throw error;
    return { ok: true };
  });

export const setSubjectOrdered = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { subjectId: string; ordered: boolean }) => {
    if (!data?.subjectId) throw new Error("subjectId required");
    if (typeof data.ordered !== "boolean") throw new Error("ordered required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin.from("subjects") as any)
      .update({ ordered: data.ordered })
      .eq("id", data.subjectId);
    if (error) throw error;
    return { ok: true };
  });


/**
 * Admin: merge one subject into another of the same course (the two may be in different sections).
 * Every question of `fromSubjectId` moves to `intoSubjectId` and goes after the questions that are already there.
 * A question whose text is already in the target (the database allows a text only once per subject) stays where it is and is counted in `skipped`.
 * With `deleteEmpty` the source subject is deleted when nothing is left in it.
 */
export const mergeSubjects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { fromSubjectId: string; intoSubjectId: string; deleteEmpty?: boolean }) => {
    if (!data?.fromSubjectId || !data?.intoSubjectId) throw new Error("fromSubjectId and intoSubjectId required");
    if (data.fromSubjectId === data.intoSubjectId) throw new Error("Choose a different subject to merge into.");
    return { fromSubjectId: data.fromSubjectId, intoSubjectId: data.intoSubjectId, deleteEmpty: data.deleteEmpty !== false };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: subs, error: subErr } = await db
      .from("subjects")
      .select("id, name, subject_groups(course_id)")
      .in("id", [data.fromSubjectId, data.intoSubjectId]);
    if (subErr) throw subErr;
    const from = (subs ?? []).find((s: any) => s.id === data.fromSubjectId);
    const into = (subs ?? []).find((s: any) => s.id === data.intoSubjectId);
    if (!from || !into) throw new Error("Subject not found. Reload the page.");
    if (!from.subject_groups?.course_id || from.subject_groups.course_id !== into.subject_groups?.course_id) {
      throw new Error("The two subjects must be in the same course.");
    }

    // read every row of a subject (the API returns at most 1000 rows per request)
    const readAll = async (subjectId: string) => {
      const rows: { id: string; stem_hash: string | null; sort_order: number | null }[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data: page, error } = await db
          .from("questions")
          .select("id, stem_hash, sort_order")
          .eq("subject_id", subjectId)
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + 999);
        if (error) throw error;
        rows.push(...(page ?? []));
        if (!page || page.length < 1000) break;
      }
      return rows;
    };
    const moving = await readAll(data.fromSubjectId);
    const existing = await readAll(data.intoSubjectId);

    const taken = new Set(existing.map((q) => q.stem_hash).filter(Boolean));
    const toMove: typeof moving = [];
    let skipped = 0;
    for (const q of moving) {
      if (q.stem_hash && taken.has(q.stem_hash)) {
        skipped++;
        continue;
      }
      if (q.stem_hash) taken.add(q.stem_hash);
      toMove.push(q);
    }

    // 1) move them, then 2) number them after the questions that were already in the target
    for (let i = 0; i < toMove.length; i += 200) {
      const chunk = toMove.slice(i, i + 200).map((q) => q.id);
      const { error } = await db.from("questions").update({ subject_id: data.intoSubjectId }).in("id", chunk);
      if (error) throw error;
    }
    const base = existing.reduce((m, q) => Math.max(m, q.sort_order ?? 0), 0);
    for (let i = 0; i < toMove.length; i += 15) {
      await Promise.all(
        toMove.slice(i, i + 15).map(async (q, k) => {
          const { error } = await db.from("questions").update({ sort_order: base + i + k + 1 }).eq("id", q.id);
          if (error) throw error;
        }),
      );
    }

    let deleted = false;
    if (data.deleteEmpty && skipped === 0) {
      const { count, error: cErr } = await db.from("questions").select("id", { count: "exact", head: true }).eq("subject_id", data.fromSubjectId);
      if (cErr) throw cErr;
      if ((count ?? 0) === 0) {
        const { error } = await db.from("subjects").delete().eq("id", data.fromSubjectId);
        if (error) throw error;
        deleted = true;
      }
    }
    return { ok: true, moved: toMove.length, skipped, deleted, fromName: from.name as string, intoName: into.name as string };
  });

/**
 * Admin: move a whole section to another Questions course, or one topic to another section of any Questions course.
 * Only the parent changes, so questions, answers, pictures, flags and students' results stay attached.
 * A topic goes to an existing section of the target course (which may be its own course) (`targetGroupId`) or to a new one (`newGroupName`).
 */
export const moveToCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { groupId?: string; subjectId?: string; targetCourseId: string; targetGroupId?: string; newGroupName?: string }) => {
      if (!data?.targetCourseId) throw new Error("Choose a course.");
      if (Boolean(data.groupId) === Boolean(data.subjectId)) throw new Error("Choose one section or one topic to move.");
      const newGroupName = data.newGroupName?.trim().slice(0, 200) ?? "";
      if (data.subjectId && !data.targetGroupId && !newGroupName) throw new Error("Choose a section in the other course.");
      return { ...data, newGroupName };
    },
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: course, error: courseErr } = await db.from("courses").select("id, title, kind").eq("id", data.targetCourseId).maybeSingle();
    if (courseErr) throw courseErr;
    if (!course) throw new Error("That course was not found. Reload the page.");
    if ((course.kind ?? "questions") !== "questions") throw new Error("Questions can only move to a Questions course.");

    const nextOrder = async (table: "subject_groups" | "subjects", column: "course_id" | "group_id", id: string) => {
      const { data: last, error } = await db
        .from(table)
        .select("sort_order")
        .eq(column, id)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (last?.sort_order ?? 0) + 1;
    };

    if (data.groupId) {
      const { data: group, error } = await db.from("subject_groups").select("id, name, course_id").eq("id", data.groupId).maybeSingle();
      if (error) throw error;
      if (!group) throw new Error("That section was not found. Reload the page.");
      if (group.course_id === course.id) throw new Error("The section is already in this course.");
      const sort_order = await nextOrder("subject_groups", "course_id", course.id);
      const { error: moveErr } = await db.from("subject_groups").update({ course_id: course.id, sort_order }).eq("id", group.id);
      if (moveErr) throw moveErr;
      return { name: group.name as string, courseTitle: course.title as string };
    }

    const { data: subject, error: subErr } = await db
      .from("subjects")
      .select("id, name, group_id")
      .eq("id", data.subjectId)
      .maybeSingle();
    if (subErr) throw subErr;
    if (!subject) throw new Error("That topic was not found. Reload the page.");
    if (data.targetGroupId && subject.group_id === data.targetGroupId) throw new Error("The topic is already in this section.");

    let groupId = data.targetGroupId;
    let createdGroupId: string | null = null;
    if (groupId) {
      const { data: group, error } = await db.from("subject_groups").select("id").eq("id", groupId).eq("course_id", course.id).maybeSingle();
      if (error) throw error;
      if (!group) throw new Error("That section is not in the chosen course. Choose it again.");
    } else {
      const sort_order = await nextOrder("subject_groups", "course_id", course.id);
      const { data: created, error } = await db
        .from("subject_groups")
        .insert({ course_id: course.id, name: data.newGroupName, sort_order })
        .select("id")
        .single();
      if (error) throw error;
      groupId = createdGroupId = created.id as string;
    }

    try {
      const sort_order = await nextOrder("subjects", "group_id", groupId!);
      const { error: moveErr } = await db.from("subjects").update({ group_id: groupId, sort_order }).eq("id", subject.id);
      if (moveErr) throw moveErr;
    } catch (e) {
      // do not leave behind the empty section made for this move
      if (createdGroupId) await db.from("subject_groups").delete().eq("id", createdGroupId);
      throw e;
    }
    return { name: subject.name as string, courseTitle: course.title as string };
  });

/**
 * Admin: rename a section or a topic, and set or clear a topic's special label. Only the fields that are sent change.
 * Import tools find a topic by its name inside its section (and a section inside its course), so two of the same name are refused.
 */
export const editSectionOrTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { type: "section" | "topic"; id: string; name?: string; specialLabel?: string | null }) => {
    if (!data?.id) throw new Error("id required");
    if (data.type !== "section" && data.type !== "topic") throw new Error("type required");
    const name = data.name === undefined ? undefined : String(data.name).replace(/\s+/g, " ").trim();
    if (name !== undefined && (!name || name.length > 200)) throw new Error("Write a name of up to 200 characters.");
    let specialLabel = data.specialLabel;
    if (specialLabel !== undefined) {
      if (data.type !== "topic") throw new Error("Only a topic can be special.");
      specialLabel = specialLabel === null ? null : String(specialLabel).replace(/\s+/g, " ").trim();
      if (specialLabel !== null && (!specialLabel || specialLabel.length > 24)) throw new Error("Write a label of up to 24 characters.");
    }
    if (name === undefined && specialLabel === undefined) throw new Error("Nothing to change.");
    return { type: data.type, id: data.id, name, specialLabel };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const table = data.type === "section" ? "subject_groups" : "subjects";
    const parent = data.type === "section" ? "course_id" : "group_id";

    const { data: row, error: readErr } = await db.from(table).select(`id, ${parent}`).eq("id", data.id).maybeSingle();
    if (readErr) throw new Error(readErr.message);
    if (!row) throw new Error(`That ${data.type} was not found. Reload the page.`);

    const patch: Record<string, string | null> = {};
    if (data.name !== undefined) {
      const { data: siblings, error } = await db.from(table).select("id, name").eq(parent, row[parent]).neq("id", data.id);
      if (error) throw new Error(error.message);
      const wanted = data.name.toLowerCase();
      if ((siblings ?? []).some((s: any) => String(s.name).trim().toLowerCase() === wanted)) {
        throw new Error(data.type === "section" ? "This course already has a section with that name." : "This section already has a topic with that name.");
      }
      patch.name = data.name;
    }
    if (data.specialLabel !== undefined) patch.special_label = data.specialLabel;

    const { error } = await db.from(table).update(patch).eq("id", data.id);
    if (error) {
      if (/special_label/.test(error.message ?? "") && ["PGRST204", "42703"].includes(error.code)) {
        throw new Error("Special topics are not installed yet. In Lovable, run the SQL from supabase/migrations/20261222120000_special_topics.sql, then try again.");
      }
      throw new Error(error.message);
    }
    return { ok: true };
  });

/** Admin: put the sections of one course in a new order. `groupIds` is every section, first to last. */
export const reorderSections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { courseId: string; groupIds: string[] }) => {
    if (!data?.courseId) throw new Error("courseId required");
    if (!Array.isArray(data.groupIds) || !data.groupIds.length || data.groupIds.length > 500) throw new Error("groupIds required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: rows, error: readErr } = await db.from("subject_groups").select("id").eq("course_id", data.courseId);
    if (readErr) throw readErr;
    const inCourse = new Set((rows ?? []).map((r: any) => r.id as string));
    const ids = [...new Set(data.groupIds)].filter((id) => inCourse.has(id));
    if (ids.length !== inCourse.size) throw new Error("The list does not match the sections of this course. Reload the page.");
    for (let i = 0; i < ids.length; i++) {
      const { error } = await db.from("subject_groups").update({ sort_order: i + 1 }).eq("id", ids[i]);
      if (error) throw error;
    }
    return { ok: true };
  });

/** Admin: put the subjects (topics) of one section in a new order. `subjectIds` is the whole section, first to last. */
export const reorderSubjects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { groupId: string; subjectIds: string[] }) => {
    if (!data?.groupId) throw new Error("groupId required");
    if (!Array.isArray(data.subjectIds) || !data.subjectIds.length || data.subjectIds.length > 500) throw new Error("subjectIds required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // only subjects that really belong to this section, each once
    const { data: rows, error: readErr } = await (supabaseAdmin.from("subjects") as any).select("id").eq("group_id", data.groupId);
    if (readErr) throw readErr;
    const inGroup = new Set((rows ?? []).map((r: any) => r.id as string));
    const ids = [...new Set(data.subjectIds)].filter((id) => inGroup.has(id));
    if (ids.length !== inGroup.size) throw new Error("The list does not match the subjects of this section. Reload the page.");
    for (let i = 0; i < ids.length; i++) {
      const { error } = await (supabaseAdmin.from("subjects") as any).update({ sort_order: i + 1 }).eq("id", ids[i]);
      if (error) throw error;
    }
    return { ok: true };
  });
