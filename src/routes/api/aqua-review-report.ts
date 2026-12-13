import { createFileRoute } from "@tanstack/react-router";

/**
 * The report PDF QA attached when it returned an AQUA summary (it lives in the Drive "QA PDFs" folder, not shared).
 *   GET /api/aqua-review-report?id=<committee resource id>     Authorization: Bearer <session token>
 * Only the people who see summaries under review (committee, admins, qa) can open it.
 */

const jsonError = (message: string, status: number) => Response.json({ error: message }, { status });

export const Route = createFileRoute("/api/aqua-review-report")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        if (!authorization.startsWith("Bearer ")) return jsonError("Unauthorized", 401);
        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError("Missing id", 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        const { data: auth, error: authError } = await db.auth.getUser(authorization.slice(7));
        if (authError || !auth?.user) return jsonError("Unauthorized", 401);
        const { data: allowed } = await db.rpc("can_see_aqua_review", { _user_id: auth.user.id });
        if (!allowed) return jsonError("Forbidden", 403);

        const { data: row } = await db
          .from("committee_resources")
          .select("review_report_drive_id, review_report_name")
          .eq("id", id)
          .maybeSingle();
        if (!row?.review_report_drive_id) return jsonError("There is no report", 404);
        try {
          const drive = await import("@/lib/committee-drive.server");
          const source = await drive.driveReadStream(row.review_report_drive_id);
          const name = String(row.review_report_name || "report.pdf").replace(/[^\w.\- ]+/g, "_");
          return new Response(source.body, {
            headers: {
              "content-type": "application/pdf",
              "cache-control": "private, no-store",
              "content-disposition": `inline; filename="${name}"`,
            },
          });
        } catch (error) {
          console.error("aqua-review-report read failed", error);
          return jsonError("Could not read the report", 502);
        }
      },
    },
  },
});
