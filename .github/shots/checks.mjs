// Presses the real controls against the sample data and looks at what was asked of the database.
export default async function checks({ open, anat }) {
  const say = (n, ok, x = "") => console.log("INFO check", ok ? "ok  " : "FAIL", n, x);
  const writes = async () => (await fetch("http://127.0.0.1:5600/writes")).json(); await fetch("http://127.0.0.1:5600/reset");
  const step = async (n, f) => { const before = (await writes()).length; try { const r = await f(); const w = (await writes()).slice(before); say(n, r !== false, JSON.stringify(w).slice(0, 260)); } catch (e) { say(n, false, e.message.split("\n")[0].slice(0, 200)); } };
  const btn = (p, t) => p.getByRole("button", { name: t }).first();
  { const [ctx, p] = await open({ url: "/committee", who: "admin", size: "land" }); p.on("dialog", (d) => d.accept());
    await step("add a year", async () => { await btn(p, /add year/i).click(); const d = p.locator(".cm-dialog"); await d.locator("input").first().fill("Seventh Year"); const num = d.locator("input[type=number]"); if (await num.count()) await num.first().fill("7"); await d.locator(".cm-save").click(); await p.waitForTimeout(900); return (await p.getByText("Seventh Year").count()) > 0; });
    await step("switch to AQUA", async () => { await p.getByRole("tab", { name: /aqua/i }).first().click(); await p.waitForTimeout(1200); return (await p.locator(".cm-main[data-night]").count()) === 1; });
    await step("open a year in AQUA", async () => { const t = p.getByRole("switch").first(); const n = await p.getByRole("switch").count(); await t.click(); await p.waitForTimeout(800); return n > 0; });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: "/committee/0", who: "admin", size: "land" }); p.on("dialog", (d) => d.accept());
    await step("add a subject", async () => { await btn(p, /add subject/i).click(); await p.locator(".cm-dialog input").first().fill("New Subject"); await p.locator(".cm-dialog .cm-save").click(); await p.waitForTimeout(900); return (await p.getByText("New Subject").count()) > 0; });
    await step("edit a subject", async () => { await p.getByRole("button", { name: /^edit/i }).nth(1).click(); await p.waitForTimeout(300); await p.locator(".cm-dialog .cm-save").click(); await p.waitForTimeout(700); });
    await step("delete a subject", async () => { await p.getByRole("button", { name: /^delete/i }).last().click(); await p.waitForTimeout(500); const d = p.locator(".cm-dialog .cm-danger"); if (await d.count()) await d.click(); await p.waitForTimeout(700); });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: `/committee/1/${anat.id}`, who: "admin", size: "land" }); p.on("dialog", (d) => d.accept());
    await step("add a section", async () => { await btn(p, /(add|new) section/i).click(); await p.locator(".cm-dialog input").first().fill("Slides"); await p.locator(".cm-dialog .cm-save").click(); await p.waitForTimeout(800); return (await p.locator(".cm-tabs button", { hasText: "Slides" }).count()) > 0; });
    await step("move a file down", async () => { await p.locator(".cm-tabs button", { hasText: "Books" }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: /more tools/i }).first().click(); await p.locator(".cm-file-tools button", { hasText: /down/i }).first().click(); await p.waitForTimeout(700); });
    await step("turn a file's view off", async () => { await p.locator(".cm-file-tools button", { hasText: /view|preview/i }).first().click(); await p.waitForTimeout(700); });
    await step("add a link", async () => { await btn(p, /add item/i).click(); const d = p.locator(".cm-dialog"); await d.getByRole("button", { name: /^link/i }).first().click(); await d.locator("input").first().fill("A new link"); await d.getByPlaceholder("https://...").fill("https://example.com/a"); await d.locator(".cm-save").click(); await p.waitForTimeout(900); return (await p.getByText("A new link").count()) > 0; });
    await step("delete a file", async () => { const t = p.getByRole("button", { name: /more tools/i }).last(); await t.click(); await p.locator(".cm-file-tools .cm-danger").last().click(); await p.waitForTimeout(400); await p.locator(".cm-dialog .cm-danger").click(); await p.waitForTimeout(800); });
    await step("hide best sources", async () => { await btn(p, /hide|turn off/i).click(); await p.waitForTimeout(700); });
    await step("link a course", async () => { await btn(p, /link a course/i).click(); await p.waitForTimeout(500); return (await p.locator(".cm-dialog").count()) === 1; });
    await step("save a linked course", async () => { const d = p.locator(".cm-dialog"); const s = d.locator("select").first(); if (await s.count()) await s.selectOption({ index: 1 }); else await d.locator("button").nth(1).click(); await d.locator(".cm-save").click(); await p.waitForTimeout(700); });
    await step("Escape shuts a dialog", async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(300); return (await p.locator(".cm-dialog").count()) === 0; });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: "/committee/study-plan", who: "admin", size: "land" }); p.on("dialog", (d) => d.accept());
    await step("move a subject of the plan", async () => { await btn(p, /edit/i).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Move down" }).first().click(); await p.waitForTimeout(700); });
    await step("add a subject to the plan", async () => { await btn(p, /add subject/i).click(); await p.locator(".cm-dialog input").first().fill("Ethics"); await p.locator(".cm-dialog .cm-save").click(); await p.waitForTimeout(800); return (await p.getByText("Ethics").count()) > 0; });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: "/committee/manage-team", who: "admin", size: "land" }); p.on("dialog", (d) => d.accept());
    await step("find and add a member", async () => { await p.locator(".cm-search input, input[type=search]").first().fill("new"); await p.waitForTimeout(900); await p.getByText("New Student").first().click(); await p.waitForTimeout(700); });
    await step("remove a member", async () => { await p.getByRole("button", { name: /remove/i }).last().click(); await p.waitForTimeout(700); });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: "/committee", who: "student", size: "land" });
    await step("a year opens from its card", async () => { await p.getByText("First Year").first().click(); await p.waitForTimeout(1500); return p.url().endsWith("/committee/1"); });
    await step("a semester, then a subject", async () => { await p.getByText("Semester 1").first().click(); await p.waitForTimeout(700); await p.getByText("Human Anatomy").first().click(); await p.waitForTimeout(1500); return p.url().includes("/committee/1/"); });
    await step("back to the year", async () => { await p.locator(".cm-back").first().click(); await p.waitForTimeout(1200); return (await p.locator(".cm-top").count()) === 1; });
    await step("a closed year does not open", async () => { await p.goto("http://127.0.0.1:5199/committee"); await p.waitForTimeout(1500); await p.getByText("Sixth Year").first().click({ force: true }); await p.waitForTimeout(800); return p.url().endsWith("/committee"); });
    await ctx.close(); }
  { const [ctx, p] = await open({ url: `/committee/1/${anat.id}`, who: "student", size: "phone" });
    await step("a student sees no tools", async () => (await p.getByRole("button", { name: /more tools|^edit|^delete|add file|add subject/i }).count()) === 0);
    await step("View opens the preview", async () => { await p.locator(".cm-item").first().getByRole("button", { name: /view/i }).click(); await p.waitForTimeout(900); return (await p.locator('[role=dialog], .fixed.inset-0').count()) > 0; });
    await ctx.close(); }
}
