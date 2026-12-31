// Pictures of the committee pages in real browsers, against sample data. The real database is never reached.
import { anat, chem } from "./data.mjs"; import db from "./data.mjs";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE); const base = "http://127.0.0.1:5199";
function send(name, buf) { const b = buf.toString("base64"); let s = ""; for (let i = 0; i * 60000 < b.length; i++) s += `PIC ${name} ${i} ${b.slice(i * 60000, (i + 1) * 60000)}\n`; process.stdout.write(s); }
const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "student@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = JSON.stringify({ access_token: "eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjQxMDI0NDQ4MDAsInN1YiI6IjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMSJ9.x", refresh_token: "x", token_type: "bearer", expires_in: 999999, expires_at: 4102444800, user });
const sizes = { land: [webkit, 1194, 834, 2], port: [webkit, 820, 1180, 2], phone: [webkit, 390, 844, 2], small: [webkit, 375, 667, 1], wide: [chromium, 1440, 900, 1.3] };
const A = "admin", S = "student", X = "out"; const all = Object.keys(sizes);
const tab = (t) => (p) => p.locator(".cm-tabs button", { hasText: t }).click();
const press = (t) => (p) => p.getByRole("button", { name: t }).first().click();
const pages = {
  years: ["/committee", S, all], "years-admin": ["/committee", A, ["land", "phone"]], "years-aqua": ["/committee?keep=true", S, all, null, 1], "years-aqua-admin": ["/committee?keep=true", A, ["land", "phone"], null, 1],
  "years-add": ["/committee", A, ["land", "phone"], press(/add year/i)],
  year0: ["/committee/0", S, all], "year0-admin": ["/committee/0", A, ["land"]],
  year1: ["/committee/1", S, all], "year1-admin": ["/committee/1", A, ["land", "phone"]], "year1-aqua": ["/committee/1", S, all, null, 1], "year1-aqua-admin": ["/committee/1", A, ["land"], null, 1],
  year2: ["/committee/2", S, ["land", "phone", "port"]], "year2-admin": ["/committee/2", A, ["land"]], "year2-aqua": ["/committee/2", S, ["land", "phone"], null, 1],
  subject: [`/committee/1/${anat.id}`, S, all], "subject-chem": [`/committee/0/${chem.id}`, S, ["land"]], "subject-admin": [`/committee/1/${anat.id}`, A, ["land", "phone"]],
  "subject-folder": [`/committee/1/${anat.id}`, S, ["land", "phone"], async (p) => { await tab("Lectures")(p); await p.waitForTimeout(300); await p.getByText("Bones and joints").first().click(); }],
  "subject-search": [`/committee/1/${anat.id}`, S, ["land", "phone"], async (p) => { await p.locator(".cm-search input").fill("arm"); }],
  "subject-tools": [`/committee/1/${anat.id}`, A, ["land", "phone"], async (p) => { await p.getByRole("button", { name: /more tools/i }).nth(1).click(); }],
  "subject-addfile": [`/committee/1/${anat.id}`, A, ["land", "phone"], press(/add item/i)],
  "subject-aqua": [`/committee/1/${anat.id}`, S, all, null, 1], "subject-aqua-admin": [`/committee/1/${anat.id}`, A, ["land", "phone"], null, 1],
  "subject-out": [`/committee/1/${anat.id}`, X, ["land", "phone"]],
  plan: ["/committee/study-plan", S, all], "plan-admin": ["/committee/study-plan", A, ["land"], press(/edit/i)], team: ["/committee/team", S, ["land", "phone", "port"]], "team-admin": ["/committee/team", A, ["land"]], manage: ["/committee/manage-team", A, ["land", "phone"]],
};
const only = (process.env.ONLY || "").split(",").filter(Boolean); const jobs = [];
for (const [name, [url, who, at, act, night]] of Object.entries(pages)) for (const size of at) if (!only.length || only.some((o) => name === o || `${name}--${size}` === o)) jobs.push({ name, url, who, size, act, night });
process.on("unhandledRejection", (e) => console.log("INFO unhandled", String(e.message).slice(0, 200))); const br = new Map(); for (const t of [webkit, chromium]) br.set(t, await t.launch()); let bad = 0;
async function open(j) {
  const [type, width, height, deviceScaleFactor] = sizes[j.size];
  const ctx = await br.get(type).newContext({ viewport: { width, height }, deviceScaleFactor, hasTouch: j.size !== "wide" }); const p = await ctx.newPage(); p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(40000); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message.slice(0, 220))); p.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon/.test(m.text()) && p.errs.push("console: " + m.text().slice(0, 260)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => (/fonts\.|googleapis|gstatic|images|qrserver/.test(r.request().url()) ? r.continue() : r.abort()));
  if (j.size === "phone" || j.size === "small") await p.addInitScript((v) => localStorage.setItem("ysmu-orientation-tip-dismissed", v), String(Date.now()));
  if (j.who !== "admin") { await p.route("**/rest/v1/committee_resources?**", async (r) => { const a = await r.fetch().catch(() => null); if (!a) return; const b = await a.json().catch(() => null); return r.fulfill({ response: a, json: Array.isArray(b) ? b.filter((x) => (x.review_status ?? "published") === "published") : b }); }); await p.route("**/rest/v1/user_roles**", (r) => r.fulfill({ json: [], headers: { "access-control-allow-origin": "*" } })); await p.route("**/rest/v1/rpc/has_role**", (r) => r.fulfill({ json: false, headers: { "access-control-allow-origin": "*" } })); }
  await p.addInitScript(([s, night, who]) => { if (who !== "out") localStorage.setItem("sb-127-auth-token", s); localStorage.setItem("aqb.adminMode", "1"); if (night) localStorage.setItem("aqb.committeeVersion", "aqua"); localStorage.setItem("ysmu:lastUniversitySlug", "ysmu"); }, [session, j.night, j.who]);
  await p.goto(base + j.url, { waitUntil: "load" }); await p.waitForTimeout(2600); return [ctx, p];
}
async function run(j) {
  const [ctx, p] = await open(j);
  if (j.act) { await j.act(p).catch((e) => p.errs.push("act: " + e.message.slice(0, 200))); await p.waitForTimeout(700); }
  await p.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; })); await p.waitForTimeout(400); const high = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < high; y += 700) { await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(60); } await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5000 }).catch(() => {}); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const vw = innerWidth, cut = [], small = []; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
    for (const e of document.querySelectorAll(".cm *")) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if ((r.right > vw + 1 || r.left < -1) && !e.closest(".cm-tabs,[data-scroll],svg,.cm-photo,.cm-over")) cut.push(String(e.className?.baseVal ?? e.className).slice(0, 40) + ":" + Math.round(r.right)); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "hidden" && e.textContent.trim()) cut.push("clip " + String(e.className).slice(0, 30) + " " + e.textContent.trim().slice(0, 30)); }
    for (const e of document.querySelectorAll(".cm-main button, .cm-main a")) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.height < 36) small.push((e.getAttribute("aria-label") || e.textContent).trim().slice(0, 20) + ":" + Math.round(r.width) + "x" + Math.round(r.height)); }
    return { path: location.pathname, over: document.documentElement.scrollWidth - vw, high: document.documentElement.scrollHeight, cut: [...new Set(cut)].slice(0, 6), small: [...new Set(small)].slice(0, 6), font: document.fonts.check("600 16px Inter") };
  });
  if (j.size !== "small") send(`${j.name}--${j.size}`, await p.screenshot({ type: "jpeg", quality: 72, fullPage: !/add/.test(j.name) }));
  if (m.over > 0 || p.errs.length) bad++; console.log("INFO", j.name, j.size, JSON.stringify(m), p.errs.join(" | ")); await ctx.close();
}
{ const [ctx, p] = await open({ url: "/committee", who: S, size: "wide" }); for (const u of ["/committee/1", `/committee/1/${anat.id}`, "/committee/study-plan", "/committee/team", "/committee/manage-team"]) { await p.goto(base + u); await p.waitForTimeout(1500); } await ctx.close(); }
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); await run(j).catch((e) => { bad++; console.log("INFO", j.name, j.size, "FAILED", e.message.slice(0, 300)); }); } }));
if (process.env.CHECKS !== "0") { const { default: checks } = await import("./checks.mjs"); await checks({ open, base, anat, chem, db }).catch((e) => console.log("INFO checks FAILED", e.message.slice(0, 400))); }
for (const b of br.values()) await b.close(); console.log("INFO problems", bad);
