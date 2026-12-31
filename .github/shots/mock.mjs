// A small stand-in for the database service, kept in memory. Answers on 127.0.0.1:5600 only.
import http from "node:http"; import db, { ME, uni } from "./data.mjs";
const first = structuredClone(db); let c = 0; const writes = [];
const rpc = { get_course_real_counts: () => db.courses.map((x) => ({ course_id: x.id, questions: 1006, questions_count: 1006, subjects: 1, subjects_count: 1, total: 1006 })), has_role: () => true, can_manage_committee: () => true,
  committee_team_list: () => [["head", "Sample Head", true], ["anatomy", "Sample Student Two", false], ["histo", "Sample Student Three", false]].map(([username, full_name, is_head], i) => ({ user_id: "u" + i, username, full_name, email: username + "@example.com", is_head })),
  head_search_users: () => [{ id: "h1", username: "newone", full_name: "New Student", email: "new@example.com" }, { id: "h2", username: "newtwo", full_name: "Newer Student", email: "newer@example.com" }] };
const val = (x) => (x === "null" ? null : x === "true" ? true : x === "false" ? false : x);
const same = (a, b) => String(a) === String(b);
function pass(row, k, cond) {
  const not = cond.startsWith("not."); if (not) cond = cond.slice(4);
  const i = cond.indexOf("."); const op = cond.slice(0, i), v = cond.slice(i + 1); let r = true;
  if (op === "eq") r = same(row[k], v); else if (op === "neq") r = !same(row[k], v); else if (op === "is") r = (row[k] ?? null) === val(v);
  else if (op === "in") r = v.slice(1, -1).split(",").map((s) => s.replace(/^"|"$/g, "")).some((s) => same(row[k], s));
  else if (op === "ilike" || op === "like") r = String(row[k] ?? "").toLowerCase().includes(v.replace(/[%*]/g, "").toLowerCase());
  else if (op === "gte") r = row[k] >= v; else if (op === "gt") r = row[k] > v; else if (op === "lte") r = row[k] <= v; else if (op === "lt") r = row[k] < v;
  return not ? !r : r;
}
http.createServer(async (q, s) => {
  const u = new URL(q.url, "http://x"); let body = ""; for await (const p of q) body += p;
  const cors = { "access-control-allow-origin": q.headers.origin || "*", "access-control-allow-headers": q.headers["access-control-request-headers"] || "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
  const send = (code, x, h = {}) => { s.writeHead(code, { "content-type": "application/json", ...cors, ...h }); s.end(x === undefined ? "" : JSON.stringify(x)); };
  if (q.method === "OPTIONS") return send(200);
  if (u.pathname === "/reset") { for (const k in db) db[k] = structuredClone(first[k] ?? []); writes.length = 0; return send(200, 1); }
  if (u.pathname === "/writes") return send(200, writes);
  if (u.pathname.startsWith("/auth/v1/user")) return send(200, { id: ME, aud: "authenticated", role: "authenticated", email: "student@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
  if (u.pathname.startsWith("/auth/")) return send(200, {});
  if (u.pathname.startsWith("/storage/")) return send(200, { signedURL: "/object/sample.pdf?token=x", signedUrl: "/x" });
  const m = u.pathname.match(/^\/rest\/v1\/(rpc\/)?(\w+)/); if (!m) return send(404, { message: "no" });
  if (m[1]) { if (!rpc[m[2]]) writes.push(["rpc", m[2], body]); return send(200, rpc[m[2]] ? rpc[m[2]]() : null); }
  const t = (db[m[2]] ??= []); const f = [...u.searchParams].filter(([k]) => !["select", "order", "limit", "offset", "columns", "on_conflict", "or", "and"].includes(k) && !k.includes("."));
  let rows = t.filter((r) => f.every(([k, v]) => pass(r, k, v)));
  if (q.method !== "GET" && q.method !== "HEAD") {
    const b = body ? JSON.parse(body) : null; writes.push([q.method, m[2], u.search, b]);
    if (q.method === "POST") { rows = [b].flat().map((x) => { const at = m[2] === "committee_aqua_state" ? t.find((r) => r.node_type === x.node_type && r.node_id === x.node_id) : null; if (at) return Object.assign(at, x); const r = { id: `99999999-0000-4000-8000-${String(++c).padStart(12, "0")}`, is_closed: false, sort_order: 99, ...x }; t.push(r); return r; }); }
    if (q.method === "PATCH") rows.forEach((r) => Object.assign(r, b));
    if (q.method === "DELETE") db[m[2]] = t.filter((r) => !rows.includes(r));
  }
  for (const o of (u.searchParams.get("order") || "").split(",").filter(Boolean).reverse()) { const [k, d] = o.split("."); rows = [...rows].sort((a, b) => ((a[k] > b[k]) - (a[k] < b[k])) * (d === "desc" ? -1 : 1)); }
  const total = rows.length; if (u.searchParams.get("limit")) rows = rows.slice(0, +u.searchParams.get("limit"));
  const sel = u.searchParams.get("select") || "";
  if (sel.includes("committee_resources(")) rows = rows.map((r) => ({ ...r, committee_resources: db.committee_resources.filter((x) => x.category_id === r.id) }));
  if (/courses?:?.*\(/.test(sel) && m[2] === "committee_subject_courses") rows = rows.map((r) => ({ ...r, course: db.courses.find((x) => x.id === r.course_id) ?? null }));
  if (/universities\(|university:/.test(sel)) rows = rows.map((r) => ({ ...r, university: uni, universities: uni }));
  const h = { "content-range": `0-${Math.max(0, rows.length - 1)}/${total}` };
  if ((q.headers.accept || "").includes("pgrst.object")) return rows.length === 1 ? send(200, rows[0], h) : send(406, { code: "PGRST116", details: `The result contains ${rows.length} rows`, message: "JSON object requested, multiple (or no) rows returned" });
  send(q.method === "POST" ? 201 : 200, rows, h);
}).listen(5600, "127.0.0.1");
