// Pictures and simple measurements of the sign-in screens. Nothing is sent to the accounts service:
// every call to it is answered here.
import fs from "node:fs";
// The pictures travel in the log, in pieces: PIC <name> <piece> <base64>
function send(name, buf) { const b = buf.toString("base64"); for (let i = 0; i * 60000 < b.length; i++) console.log("PIC", name, i, b.slice(i * 60000, (i + 1) * 60000)); }
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE);
const base = process.env.BASE || "http://127.0.0.1:5199"; const out = process.env.OUT || "shots";
fs.mkdirSync(out, { recursive: true });
const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "student@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: "x.eyJleHAiOjQxMDI0NDQ4MDAsInN1YiI6IjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMSJ9.x", refresh_token: "x", token_type: "bearer", expires_in: 999999, expires_at: 4102444800, user };
const sizes = {
  "ipad-land": [webkit, 1194, 720, 2], "ipad-port": [webkit, 820, 1066, 2],
  phone: [webkit, 390, 664, 3], small: [webkit, 375, 553, 2], computer: [chromium, 1440, 820, 2],
};
const pages = {
  login: { url: "/login" },
  "login-saved-error": { url: "/login", saved: true, act: async (p) => { await p.fill('input[type=password]', "wrong-one"); await p.click("button[type=submit]"); await p.waitForSelector(".au-error"); await p.click(".au-eye"); } },
  register: { url: "/register" },
  forgot: { url: "/forgot-password" },
  "forgot-sent": { url: "/forgot-password", act: async (p) => { await p.fill("input[type=email]", "student@example.com"); await p.click("button[type=submit]"); await p.waitForSelector(".au-done"); } },
  reset: { url: "/reset-password" },
  welcome: { url: "/welcome", signed: true },
  callback: { url: "/auth/callback", wait: 1100 },
  support: { url: "/support", wait: 3500 },
};
const only = (process.env.ONLY || "").split(",").filter(Boolean);
const browsers = new Map(); let bad = 0;
const jobs = [];
for (const [size, [type, w, h, scale]] of Object.entries(sizes)) for (const [name, page] of Object.entries(pages)) {
  if (only.length && !only.includes(name)) continue;
  jobs.push({ size, type, w, h, scale, name, ...page });
}
for (const t of [webkit, chromium]) browsers.set(t, await t.launch());
// the dev server prepares its files at the first visit
{ const p = await browsers.get(chromium).newPage(); for (const j of Object.values(pages)) { if (only.length && !only.includes("support")) continue; await p.goto(base + j.url).catch(() => {}); await p.waitForTimeout(2500); } await p.close(); }
async function run(j) {
  const ctx = await browsers.get(j.type).newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: j.scale, hasTouch: j.size !== "computer" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  await p.route("**/auth/v1/**", (r) => {
    const u = r.request().url();
    if (u.includes("/token")) return r.fulfill({ status: 400, json: { error: "invalid_grant", error_description: "Invalid login credentials", msg: "Invalid login credentials" } });
    if (u.includes("/user")) return r.fulfill({ json: user });
    return r.fulfill({ json: {} });
  });
  await p.route("**/rest/v1/profiles**", (r) => r.fulfill({ json: { id: user.id, full_name: null, username: null, phone: null } }));
  if (j.signed) await p.addInitScript(([ref, s]) => localStorage.setItem(`sb-${ref}-auth-token`, s), [process.env.REF, JSON.stringify(session)]);
  if (j.saved) await p.addInitScript(() => localStorage.setItem("aqua-remember-email", "student@example.com"));
  await p.goto(base + j.url, { waitUntil: "load" });
  await p.waitForTimeout(j.wait ?? 3200);
  if (j.act) { await j.act(p).catch((e) => errs.push("act: " + e.message.slice(0, 200))); await p.waitForTimeout(500); }
  const m = await p.evaluate(() => {
    const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.right, r.bottom + scrollY].map(Math.round); };
    return { path: location.pathname, over: document.documentElement.scrollWidth - innerWidth, high: document.documentElement.scrollHeight, font: document.fonts.check("600 16px Inter"),
      art: q(".au-figure img"), loaded: document.querySelector(".au-figure img")?.naturalWidth, fact: q(".au-fact"), head: q(".au-head"), h1: q(".au-head h1"), body: q(".au-body"), button: q(".au-body .fp-btn"), foot: q(".au-foot"), last: [...document.body.children].map((e) => e.tagName + "." + String(e.className).slice(0, 40) + ":" + e.offsetHeight).slice(-8), kids: [...(document.querySelector(".fp")?.parentElement?.children ?? [])].map((e) => e.tagName + "." + String(e.className?.baseVal ?? e.className).slice(0, 50) + ":" + e.offsetHeight) };
  });
  send(`${out}/${j.name}--${j.size}`, await p.screenshot({ type: "jpeg", quality: 84 }));
  if (m.high > j.h + 4) send(`${out}/${j.name}--${j.size}--full`, await p.screenshot({ type: "jpeg", quality: 74, fullPage: true }));
  if (m.over > 0 || errs.length) bad++;
  console.log(j.name, j.size, JSON.stringify(m), errs.join(" | "));
  await ctx.close();
}
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); await run(j).catch((e) => { bad++; console.log(j.name, j.size, "FAILED", e.message.slice(0, 300)); }); } }));
for (const b of browsers.values()) await b.close();
console.log("problems:", bad);
