import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * The AquaQadmin panel reports QA's decision on an AQUA summary here.
 *
 * POST /api/qa-decision      x-qa-publish-key: <the secret QA_PUBLISH_KEY>
 *   { resource_id, revision, decision: "approved" | "returned", reason?, reviewer?, report?: { drive_file_id, name } }
 *   -> { ok: true, applied: boolean, status }
 *
 * A decision applies only to the revision QA looked at: if the summary was changed after it was sent,
 * the old decision is ignored (applied: false) and the new revision waits for its own review.
 * Sending the same decision twice is harmless.
 */

const body = z.object({
  resource_id: z.string().uuid(),
  revision: z.number().int().min(0),
  decision: z.enum(["approved", "returned"]),
  reason: z.string().max(2000).optional().default(""),
  reviewer: z.string().max(200).optional().default(""),
  report: z
    .object({
      drive_file_id: z.string().regex(/^[A-Za-z0-9_-]{10,200}$/),
      name: z.string().max(200).optional().default("report.pdf"),
    })
    .nullable()
    .optional(),
});

const jsonError = (message: string, status: number) => Response.json({ error: message }, { status });

export const Route = createFileRoute("/api/qa-decision")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { sameSecret, announceSummary } = await import("@/lib/aqua-review.server");
        const secret = process.env["QA_PUBLISH_KEY"];
        if (!secret) return jsonError("QA is not set up: QA_PUBLISH_KEY is missing.", 500);
        if (!sameSecret(request.headers.get("x-qa-publish-key") ?? "", secret)) return jsonError("Unauthorized", 401);

        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return jsonError("Bad request", 400);
        const d = parsed.data;
        if (d.decision === "returned" && !d.reason.trim()) return jsonError("A returned summary needs a reason", 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        const { data: row, error } = await db
          .from("committee_resources")
          .select("id, title, review_status, review_revision, category_id")
          .eq("id", d.resource_id)
          .maybeSingle();
        if (error) return jsonError(error.message, 500);
        // deleted on the website meanwhile: nothing to publish, and the panel may close the item
        if (!row) return Response.json({ ok: true, applied: false, status: "deleted" });
        if (Number(row.review_revision) !== d.revision) {
          return Response.json({ ok: true, applied: false, status: "changed" });
        }

        const target = d.decision === "approved" ? "published" : "returned";
        if (row.review_status === target) {
          if (target === "published") {
            const { deleteExtras } = await import("@/lib/aqua-review.server");
            await deleteExtras(db, d.resource_id).catch(() => undefined);
          }
          return Response.json({ ok: true, applied: true, status: target });
        }
        if (row.review_status !== "pending") {
          return Response.json({ ok: true, applied: false, status: row.review_status });
        }

        const now = new Date().toISOString();
        const { error: upError } = await db
          .from("committee_resources")
          .update({
            review_status: target,
            review_decided_at: now,
            review_reviewer: d.reviewer.trim() || null,
            review_reason: target === "returned" ? d.reason.trim().slice(0, 2000) : null,
            review_report_drive_id: target === "returned" ? (d.report?.drive_file_id ?? null) : null,
            review_report_name: target === "returned" ? (d.report?.name ?? null) : null,
          })
          .eq("id", d.resource_id)
          .eq("review_revision", d.revision)
          .eq("review_status", "pending");
        if (upError) return jsonError(upError.message, 500);

        if (target === "published") {
          // the note and extra PDFs were only for QA: delete them now
          const { deleteExtras } = await import("@/lib/aqua-review.server");
          await deleteExtras(db, d.resource_id).catch((e: unknown) => console.warn("deleteExtras failed", e));
          // the page of the subject, for the notification (best effort)
          let path = "/committee";
          try {
            const { data: cat } = await db.from("committee_categories").select("subject_id").eq("id", row.category_id).maybeSingle();
            const { data: subject } = cat
              ? await db.from("committee_subjects").select("id, year_id").eq("id", cat.subject_id).maybeSingle()
              : { data: null };
            const { data: year } = subject
              ? await db.from("committee_years").select("year_number").eq("id", subject.year_id).maybeSingle()
              : { data: null };
            if (subject && year) path = `/committee/${year.year_number}/${subject.id}`;
          } catch {
            /* keep the default path */
          }
          await announceSummary(db, String(row.title ?? ""), path);
        }
        return Response.json({ ok: true, applied: true, status: target });
      },
    },
  },
});
