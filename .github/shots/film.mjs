// Films of the drawings on the real pages: every animation is set to a moment, and the page is photographed.
import fs from "node:fs"; import { execFileSync as run } from "node:child_process";
const { webkit } = await import(process.env.PLAYWRIGHT_MODULE);
const base = "http://127.0.0.1:5199", FPS = 30;
const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "student@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: "x.eyJleHAiOjQxMDI0NDQ4MDAsInN1YiI6IjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMSJ9.x", refresh_token: "x", token_type: "bearer", expires_in: 999999, expires_at: 4102444800, user };
const send = (name, f) => { const b = fs.readFileSync(f).toString("base64"); for (let i = 0; i * 60000 < b.length; i++) console.log("PIC", name, i, b.slice(i * 60000, (i + 1) * 60000)); };
const b = await webkit.launch();
const pages = { login: ["/login", 11], register: ["/register", 10], forgot: ["/forgot-password", 9], reset: ["/reset-password", 12], welcome: ["/welcome", 10] };
async function open(name, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1194, height: 760 }, deviceScaleFactor: 1.5, hasTouch: true, ...opts });
  const p = await ctx.newPage(); p.on("pageerror", (e) => console.log(name, "FAILED", e.message.slice(0, 200)));
  await p.route("**/auth/v1/**", (r) => r.fulfill({ json: r.request().url().includes("/user") ? user : {} }));
  await p.route("**/rest/v1/profiles**", (r) => r.fulfill({ json: { id: user.id, full_name: null, username: null, phone: null } }));
  if (name === "welcome") await p.addInitScript(([ref, s]) => localStorage.setItem(`sb-${ref}-auth-token`, s), [process.env.REF, JSON.stringify(session)]);
  return [p, ctx];
}
// the first visit prepares the dev server's files
for (const [name, [url]] of Object.entries(pages)) { const [p, c] = await open(name); await p.goto(base + url).catch(() => {}); await p.waitForTimeout(2000); await c.close(); }
// how even it runs by itself, one at a time
for (const [name, [url]] of Object.entries(pages)) {
  const [p, c] = await open(name); await p.goto(base + url); await p.waitForSelector(".au-art svg");
  const gaps = await p.evaluate(() => new Promise((done) => { const t = []; const go = (n) => { t.push(n); n - t[0] < 8000 ? requestAnimationFrame(go) : done(t); }; requestAnimationFrame(go); }));
  const part = (a, z) => { const g = gaps.filter((t) => t - gaps[0] >= a && t - gaps[0] < z); const d = g.slice(1).map((t, i) => t - g[i]).sort((x, y) => x - y); return { perSecond: Math.round((g.length * 1000) / (z - a)), slow95: Math.round(d[Math.floor(d.length * 0.95)]), worst: Math.round(d.at(-1)) }; };
  console.log(name, '"path" evenness', JSON.stringify({ drawing: part(0, 4500), after: part(5000, 8000) }));
  if (name === "login") { await p.fill("input[type=email]", "a@b.co"); await p.waitForTimeout(400); console.log('"path" while writing', JSON.stringify(await p.evaluate(() => [...new Set(document.querySelector(".au-art").getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === Infinity).map((a) => a.playbackRate))]))); }
  await c.close();
}
{ const [p, c] = await open("login", { reducedMotion: "reduce" }); await p.goto(base + "/login"); await p.waitForSelector(".au-art svg"); await p.waitForTimeout(150);
  console.log('"path" reduced motion, animations running:', await p.evaluate(() => document.querySelector(".au-art").getAnimations({ subtree: true }).length));
  fs.mkdirSync("film", { recursive: true }); await p.screenshot({ path: "film/calm.jpg", type: "jpeg", quality: 80 }); send("calm", "film/calm.jpg"); await c.close(); }
await Promise.all(Object.entries(pages).map(async ([name, [url, secs]]) => {
  const [p, c] = await open(name); const dir = `film/${name}`; fs.mkdirSync(dir, { recursive: true });
  await p.goto(base + url); await p.waitForSelector(".au-art svg"); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.evaluate(() => { window.all = document.querySelector(".au-art").getAnimations({ subtree: true }); window.all.forEach((a) => a.pause()); });
  for (let i = 0; i < secs * FPS; i++) {
    await p.evaluate((t) => window.all.forEach((a) => { a.currentTime = t; }), (i * 1000) / FPS);
    await p.screenshot({ path: `${dir}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 });
  }
  await c.close();
  run("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${dir}/%04d.jpg`, "-vf", "scale=1592:-2", "-c:v", "libx264", "-crf", "23", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `film/${name}.mp4`]);
  // a sheet of moments, the drawing's half of the page only
  const at = [0.3, 0.8, 1.3, 1.8, 2.3, 2.8, 3.4, 4, 5, 6.2, 7.2, 8.6].map((s) => Math.round(s * FPS));
  run("ffmpeg", ["-y", "-loglevel", "error", "-i", `${dir}/%04d.jpg`, "-vf", `select='${at.map((n) => `eq(n\\,${n})`).join("+")}',crop=iw*0.53:ih*0.72:0:ih*0.1,scale=560:-2,tile=4x3`, "-frames:v", "1", "-vsync", "0", "-q:v", "4", `film/${name}-sheet.jpg`]);
  send(`${name}.mp4`, `film/${name}.mp4`); send(`${name}-sheet`, `film/${name}-sheet.jpg`);
}));
await b.close();
