// Pictures of the footer in real browsers, and checks for cut or overlapping text.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE);
const out = "pics"; mkdirSync(out, { recursive: true });
const base = "http://localhost:8080";
const SIZES = { "ipad-landscape": [1194, 834, true], "ipad-portrait": [834, 1194, true], phone: [390, 844, true], computer: [1440, 900, false] };
const problems = [];
async function open(ctx, path) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", path, e.message.slice(0, 200)));
  page.on("console", (m) => /hydrat/i.test(m.text()) && console.log("HYDRATION", path, m.text().slice(0, 300)));
  await page.goto(base + path, { waitUntil: "load", timeout: 90000 });
  await page.waitForSelector(".sf", { timeout: 60000 });
  // The art says it is on the screen only once the page's code runs.
  const t = Date.now();
  let live = false;
  while (!live && Date.now() - t < 60000) { await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(400); live = await page.evaluate(() => !!document.querySelector(".sf-art[data-live]")); }
  console.log(live ? "live" : "PROBLEM not live", path, Date.now() - t);
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const check = (page, name) => page.evaluate((name) => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push("sideways scroll " + document.documentElement.scrollWidth);
  const els = [...document.querySelectorAll(".sf a, .sf button, .sf h2, .sf h3, .sf p, .sf-sign, .sf-art")];
  const box = els.map((e) => [e, e.getBoundingClientRect()]);
  for (const [e, b] of box) {
    if (b.left < -1 || b.right > innerWidth + 1) bad.push("out of the page: " + (e.textContent || e.className.baseVal));
    if (e.matches("a,button") && (b.height < 43.5)) bad.push("small target: " + e.textContent + " " + b.height);
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline") bad.push("cut: " + e.textContent);
    for (const [f, d] of box) if (e !== f && !e.contains(f) && !f.contains(e) && b.left < d.right - 1 && d.left < b.right - 1 && b.top < d.bottom - 1 && d.top < b.bottom - 1) bad.push("overlap: " + e.textContent.slice(0, 30) + " / " + f.textContent.slice(0, 30));
  }
  const fonts = [...document.querySelectorAll(".sf h2,.sf h3,.sf a,.sf p")].map((e) => getComputedStyle(e).fontFamily.split(",")[0]);
  return { name, bad: [...new Set(bad)], fonts: [...new Set(fonts)], links: [...document.querySelectorAll(".sf a")].map((a) => a.textContent.trim() + "=" + a.getAttribute("href")).join(" "), copy: document.querySelector(".sf-copy").textContent, height: Math.round(document.querySelector(".sf").getBoundingClientRect().height) };
}, name);
async function one(kind, engine) {
  const browser = await engine.launch();
  { const c = await browser.newContext({ viewport: { width: 1194, height: 834 } }); await (await open(c, "/about")).close(); await c.close(); }
  await Promise.all(Object.entries(SIZES).map(async ([size, [width, height, touch]]) => {
    if (kind === "chromium" && size !== "computer") return;
    if (kind === "webkit" && size === "computer") return;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: touch, isMobile: kind === "webkit" && size === "phone" });
    const about = await open(ctx, "/about");
    const r = await check(about, size); console.log(JSON.stringify(r)); problems.push(...r.bad.map((b) => size + ": " + b));
    await about.evaluate(() => scrollTo(0, 1e6)); await about.waitForTimeout(1200);
    await about.locator(".sf").screenshot({ path: `${out}/${size}-footer.jpg`, type: "jpeg", quality: 82 });
    await about.evaluate(() => scrollTo(0, 1e6)); await about.waitForTimeout(700);
    await about.screenshot({ path: `${out}/${size}-screen.jpg`, type: "jpeg", quality: 82 });
    for (const path of size === "ipad-landscape" ? ["/", "/room-shot"] : size === "phone" ? ["/"] : []) {
      const p = await open(ctx, path);
      await p.evaluate(() => { const f = document.querySelector(".sf"); scrollTo(0, scrollY + f.getBoundingClientRect().top - innerHeight * 0.55); });
      await p.waitForTimeout(900);
      await p.screenshot({ path: `${out}/${size}-at-${path.slice(1) || "home"}.jpg`, type: "jpeg", quality: 82 });
      await p.close();
    }
    if (size === "phone") for (const w of [320, 375]) { await about.setViewportSize({ width: w, height: 700 }); await about.waitForTimeout(300); const q = await check(about, "w" + w); console.log(JSON.stringify(q)); problems.push(...q.bad.map((b) => w + ": " + b)); }
    if (size === "ipad-portrait") { await about.evaluate(() => scrollTo(0, 1e6)); await about.waitForTimeout(300); await about.locator(".sf-up").tap(); await about.waitForTimeout(3000); console.log("back to top, webkit tap ->", await about.evaluate(() => scrollY)); }
    if (size === "ipad-landscape") for (const w of [640, 768, 1024]) { await about.setViewportSize({ width: w, height: 834 }); await about.waitForTimeout(300); const q = await check(about, "w" + w); console.log(JSON.stringify({ name: q.name, bad: q.bad })); problems.push(...q.bad.map((b) => w + ": " + b)); }
    if (size === "computer") {
      const art = about.locator(".sf-art");
      await about.setViewportSize({ width, height });
      for (let i = 0; i < 10; i++) { await art.screenshot({ path: `${out}/beat-${i}.jpg`, type: "jpeg", quality: 82, animations: "allow" }); await about.waitForTimeout(350); }
      await about.evaluate(() => scrollTo(0, 1e6)); await about.waitForTimeout(300);
      await about.locator(".sf-up").click(); const ys = [];
      for (let i = 0; i < 12; i++) { ys.push(await about.evaluate(() => Math.round(scrollY))); await about.waitForTimeout(250); }
      console.log("back to top ->", ys.join(" "), await about.evaluate(() => [matchMedia("(prefers-reduced-motion: reduce)").matches, document.scrollingElement.tagName, getComputedStyle(document.body).overflowY, getComputedStyle(document.documentElement).overflowY].join()));
      await about.evaluate(() => scrollTo(0, 1e6)); await about.evaluate(() => scrollTo({ top: 0, behavior: "smooth" })); await about.waitForTimeout(2500);
      console.log("back to top, plain smooth ->", await about.evaluate(() => scrollY));
    }
    await ctx.close();
  }));
  await browser.close();
}
await one(process.env.ENGINE, process.env.ENGINE === "webkit" ? webkit : chromium);
console.log(problems.length ? "PROBLEMS\n" + problems.join("\n") : "NO PROBLEMS");
for (const f of readdirSync(out)) { const b = readFileSync(`${out}/${f}`).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`PIC ${f} ${b.slice(i, i + 6000)}`); }
