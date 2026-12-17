import { createFileRoute } from "@tanstack/react-router";
import { Zip, ZipPassThrough } from "fflate";

/**
 * Admin only: the whole section (committee category) as one .zip — folders stay folders, PDFs come from
 * Google Drive or storage, links become .url shortcuts. Streamed, so a big section is never held in memory.
 */
type Row = {
  id: string;
  parent_resource_id: string | null;
  title: string;
  kind: "pdf" | "link" | "folder";
  file_path: string | null;
  url: string | null;
  drive_file_id: string | null;
  drive_download_link: string | null;
  sort_order: number;
};

const clean = (s: string) => (s || "untitled").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "untitled";

export const Route = createFileRoute("/api/committee-section-zip")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const reqUrl = new URL(request.url);
        const token = request.headers.get("authorization")?.replace(/^Bearer /, "") || "";
        const categoryId = reqUrl.searchParams.get("category") ?? "";
        if (!token) return Response.json({ error: "Sign in required" }, { status: 401 });
        const { data: auth } = await supabaseAdmin.auth.getUser(token);
        if (!auth?.user) return Response.json({ error: "Sign in required" }, { status: 401 });
        const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
        if (!isAdmin) return Response.json({ error: "Admin only" }, { status: 403 });

        const { data: cat } = await supabaseAdmin.from("committee_categories").select("id, name").eq("id", categoryId).maybeSingle();
        if (!cat) return Response.json({ error: "Section not found" }, { status: 404 });
        const { data: rows, error } = await supabaseAdmin
          .from("committee_resources")
          .select("id, parent_resource_id, title, kind, file_path, url, drive_file_id, drive_download_link, sort_order")
          .eq("category_id", categoryId)
          .order("sort_order");
        if (error) return Response.json({ error: error.message }, { status: 500 });

        // folder paths inside the zip; names made unique per folder
        const list = (rows ?? []) as Row[];
        const byParent = new Map<string | null, Row[]>();
        for (const r of list) byParent.set(r.parent_resource_id, [...(byParent.get(r.parent_resource_id) ?? []), r]);
        const root = clean(cat.name);
        const entries: { path: string; row: Row }[] = [];
        const walk = (parent: string | null, dir: string, seen = new Set<string>()) => {
          for (const r of byParent.get(parent) ?? []) {
            const ext = r.kind === "folder" ? "" : r.kind === "link" ? ".url" : /\.[a-z0-9]{2,5}$/i.test(r.title) ? "" : ".pdf";
            let name = clean(r.title) + ext, i = 2;
            while (seen.has(name.toLowerCase())) name = `${clean(r.title)} (${i++})${ext}`;
            seen.add(name.toLowerCase());
            const path = `${dir}/${name}`;
            entries.push({ path: r.kind === "folder" ? `${path}/` : path, row: r });
            if (r.kind === "folder") walk(r.id, path);
          }
        };
        walk(null, root);

        const { driveReadStream } = await import("@/lib/committee-drive.server");
        const enc = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            const zip = new Zip((err, chunk, final) => {
              if (err) return controller.error(err);
              controller.enqueue(chunk);
              if (final) controller.close();
            });
            const addBytes = (path: string, bytes: Uint8Array) => { const f = new ZipPassThrough(path); zip.add(f); f.push(bytes, true); };
            const failed: string[] = [];
            for (const { path, row } of entries) {
              try {
                if (row.kind === "folder") { addBytes(path, new Uint8Array(0)); continue; }
                if (row.kind === "link") { addBytes(path, enc.encode(`[InternetShortcut]\r\nURL=${row.url ?? ""}\r\n`)); continue; }
                let res: Response | null = null;
                if (row.drive_file_id) res = await driveReadStream(row.drive_file_id);
                else if (row.file_path) {
                  const { data } = await supabaseAdmin.storage.from("committee-files").createSignedUrl(row.file_path, 600);
                  if (data?.signedUrl) res = await fetch(data.signedUrl);
                } else if (row.url || row.drive_download_link) res = await fetch((row.url || row.drive_download_link)!);
                if (!res?.ok || !res.body) throw new Error(`no file (${res?.status ?? "missing"})`);
                const f = new ZipPassThrough(path);
                zip.add(f);
                const reader = res.body.getReader();
                for (;;) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  f.push(value);
                }
                f.push(new Uint8Array(0), true);
              } catch (e) {
                failed.push(`${path}: ${(e as Error).message}`);
              }
            }
            if (failed.length) addBytes(`${root}/_not downloaded.txt`, enc.encode(failed.join("\r\n")));
            zip.end();
          },
        });
        return new Response(body, {
          headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(root)}.zip`,
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
