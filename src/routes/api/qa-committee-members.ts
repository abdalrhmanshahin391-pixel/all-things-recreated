import { createFileRoute } from "@tanstack/react-router";

/**
 * The AquaQadmin panel lists the website's committee accounts here, so its owner can link each panel member
 * to the account they use on the website (their returned AQUA summaries then reach them in the panel).
 *
 * GET /api/qa-committee-members      x-qa-publish-key: <the secret QA_PUBLISH_KEY>
 *   -> { members: [{ id, name, email, roles }] }
 */

const jsonError = (message: string, status: number) => Response.json({ error: message }, { status });
const ROLES = ["admin", "committee", "committee_head", "qa"];

export const Route = createFileRoute("/api/qa-committee-members")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sameSecret } = await import("@/lib/aqua-review.server");
        const secret = process.env["QA_PUBLISH_KEY"];
        if (!secret) return jsonError("QA is not set up: QA_PUBLISH_KEY is missing.", 500);
        if (!sameSecret(request.headers.get("x-qa-publish-key") ?? "", secret)) return jsonError("Unauthorized", 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        const { data: roles, error } = await db.from("user_roles").select("user_id, role").in("role", ROLES);
        if (error) return jsonError(error.message, 500);
        const byUser = new Map<string, string[]>();
        for (const r of (roles ?? []) as { user_id: string; role: string }[]) {
          byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]);
        }
        // the English committee is a list of account ids kept in site_content
        const { data: en } = await db.from("site_content").select("value_en").eq("key", "committee_en_user_ids").maybeSingle();
        for (const id of String(en?.value_en ?? "").match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []) {
          byUser.set(id, [...(byUser.get(id) ?? []), "committee_en"]);
        }
        const ids = [...byUser.keys()];
        const members: { id: string; name: string; email: string; roles: string[] }[] = [];
        for (let i = 0; i < ids.length; i += 200) {
          const { data: people } = await db
            .from("profiles")
            .select("id, full_name, username, email")
            .in("id", ids.slice(i, i + 200));
          for (const p of (people ?? []) as { id: string; full_name: string; username: string; email: string }[]) {
            members.push({
              id: p.id,
              name: String(p.full_name || p.username || p.email || "").trim(),
              email: String(p.email ?? ""),
              roles: byUser.get(p.id) ?? [],
            });
          }
        }
        members.sort((a, b) => a.name.localeCompare(b.name));
        return Response.json({ members }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
