// Run with: bun test src/lib/study-room (no browser, database or package needed).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attemptId,
  choose,
  dropMissing,
  finalPercent,
  finish,
  merge,
  moveTo,
  newSession,
  nextOpen,
  remark,
  seededShuffle,
  submit,
  tally,
  type StudySession,
} from "./session.ts";
import {
  countFor,
  figures,
  inTopics,
  lastUsedFirst,
  latestMarks,
  pickQuestions,
  topicProgress,
  type Attempt,
} from "./progress.ts";
import { createStudyStore, memoryShelf, RemoteError } from "./store.ts";
import type { AttemptRow, Remote, RemoteProblem, Shelf } from "./store.ts";

const make = (over: Partial<Parameters<typeof newSession>[0]> = {}, now = 1000) =>
  newSession(
    {
      id: "s1",
      userId: "u1",
      courseId: "c1",
      courseTitle: "Physiology",
      topics: ["Renal"],
      mode: "practice",
      filter: "all",
      subjectIds: ["t1"],
      questionIds: ["q1", "q2", "q3"],
      ...over,
    },
    now,
  );
const answer = (s: StudySession, q: string, o: string, right: string, now: number) =>
  submit(choose(s, q, o, false, now), q, [right], now);

test("practice: an answer is marked once and then stays", () => {
  let s = answer(make(), "q1", "a", "a", 2000);
  s = choose(s, "q1", "b", false, 3000);
  assert.deepEqual(s.answers.q1!.o, ["a"]);
  s = answer(s, "q2", "b", "c", 3000);
  assert.deepEqual(tally(s), { total: 3, answered: 2, left: 1, right: 1, wrong: 1, percent: 50 });
});

test("several right answers: all of them and nothing else", () => {
  let s = choose(make(), "q1", "a", true, 1);
  s = choose(s, "q1", "b", true, 2);
  assert.equal(submit(s, "q1", ["b", "a"], 3).answers.q1!.r, true);
  assert.equal(submit(s, "q1", ["a"], 3).answers.q1!.r, false);
  s = choose(s, "q1", "b", true, 4);
  assert.deepEqual(s.answers.q1!.o, ["a"]);
});

test("submitting nothing does nothing", () => {
  const s = make();
  assert.equal(submit(s, "q1", ["a"], 2), s);
});

test("exam: nothing is marked until the end, and an empty question costs its mark", () => {
  let s = make({ mode: "exam", minutes: 3 });
  assert.equal(s.secondsLeft, 180);
  s = choose(s, "q1", "a", false, 2);
  s = choose(s, "q1", "b", false, 3);
  s = choose(s, "q2", "x", false, 4);
  assert.equal(tally(s).percent, null);
  assert.equal(tally(s).answered, 2);
  s = finish(
    s,
    new Map([
      ["q1", ["b"]],
      ["q2", ["y"]],
      ["q3", ["z"]],
    ]),
    5,
  );
  assert.deepEqual(tally(s), { total: 3, answered: 2, left: 1, right: 1, wrong: 1, percent: 50 });
  assert.equal(finalPercent(s), 33);
  assert.equal(finish(s, new Map(), 9), s);
});

test("the next open question wraps around, and there is an end", () => {
  let s = answer(make(), "q2", "a", "a", 2);
  assert.equal(nextOpen(s, 0), 2);
  assert.equal(nextOpen(s, 2), 0);
  s = answer(answer(s, "q1", "a", "a", 3), "q3", "a", "a", 4);
  assert.equal(nextOpen(s, 1), -1);
});

test("a deleted question leaves the session and the student stays where they were", () => {
  const s = moveTo(answer(make(), "q1", "a", "a", 2), 2, 3);
  const t = dropMissing(s, new Set(["q2", "q3"]));
  assert.deepEqual(t.questionIds, ["q2", "q3"]);
  assert.equal(t.position, 1);
  assert.equal(tally(t).answered, 0);
  assert.equal(dropMissing(s, new Set(["q1", "q2", "q3"])), s);
  assert.equal(dropMissing(s, new Set()).questionIds.length, 0);
});

test("a corrected question is marked again, or asked again when the choice is gone", () => {
  const s = answer(make(), "q1", "a", "b", 5);
  assert.equal(s.answers.q1!.r, false);
  const t = remark(s, "q1", ["a", "b"], ["a"]);
  assert.equal(t.answers.q1!.r, true);
  assert.deepEqual(t.answers.q1!.o, ["a"]);
  assert.equal(remark(s, "q1", ["a", "b"], ["b"]), s);
  assert.equal(remark(s, "q1", ["b", "c"], ["b"]).answers.q1, undefined);
  assert.equal(remark(s, "q2", ["b"], ["b"]), s);
});

test("two devices: every answer survives and the first submission stands", () => {
  const start = make();
  const phone = answer(answer(start, "q1", "a", "a", 10), "q2", "a", "b", 20);
  const ipad = moveTo(answer(answer(start, "q1", "z", "a", 15), "q3", "a", "a", 16), 2, 30);
  for (const m of [merge(phone, ipad), merge(ipad, phone)]) {
    assert.deepEqual(m.answers.q1!.o, ["a"]);
    assert.equal(tally(m).answered, 3);
    assert.equal(m.position, 2);
  }
});

test("two devices: an exam that ended has ended", () => {
  const start = make({ mode: "exam", minutes: 1 });
  const ended = finish(choose(start, "q1", "a", false, 5), new Map([["q1", ["a"]]]), 10);
  const m = merge(choose(start, "q2", "b", false, 50), ended);
  assert.equal(m.status, "finished");
  assert.equal(m.answers.q2, undefined);
});

test("options keep their places on every device, and ids for answers repeat", () => {
  const items = ["a", "b", "c", "d", "e"];
  assert.deepEqual(seededShuffle(items, "s1:q1"), seededShuffle(items, "s1:q1"));
  assert.deepEqual([...seededShuffle(items, "s1:q1")].sort(), items);
  const firsts = new Map<string, number>();
  for (let i = 0; i < 5000; i++) {
    const f = seededShuffle(items, `s:${i}`)[0]!;
    firsts.set(f, (firsts.get(f) ?? 0) + 1);
  }
  for (const n of firsts.values()) assert.ok(n > 850 && n < 1150, `uneven: ${n}`);
  assert.match(
    attemptId("s1", "q1"),
    /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  const ids = new Set(Array.from({ length: 50000 }, (_, i) => attemptId("s", `q${i}`)));
  assert.equal(ids.size, 50000);
});

const day = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();
const at = (questionId: string, right: boolean, t: number, subjectId: string | null = "t1") =>
  ({ questionId, right, at: t, subjectId }) satisfies Attempt;

test("figures come from the answers and nothing else", () => {
  const now = day(31);
  assert.deepEqual(figures([], now), { questions: 0, today: 0, percent: null, days: 0 });
  const f = figures(
    [
      at("q1", false, day(29)),
      at("q1", true, day(30)),
      at("q2", true, day(31, 1)),
      at("q3", true, day(27)),
    ],
    now,
  );
  assert.deepEqual(f, { questions: 3, today: 1, percent: 75, days: 3 });
  assert.equal(figures([at("q1", true, day(30))], now).days, 1);
  assert.equal(figures([at("q1", true, day(29))], now).days, 0);
});

test("progress goes by the latest answer, and counts for each filter agree with it", () => {
  const attempts = [
    at("q1", false, 1),
    at("q1", true, 2),
    at("q2", true, 1),
    at("q2", false, 3),
    at("q9", true, 1, null),
  ];
  const p = topicProgress(
    attempts,
    [{ questionId: "q1", subjectId: "t1" }],
    new Map([["q9", "t2"]]),
  );
  assert.deepEqual(p.get("t1"), { done: 2, right: 1, wrong: 1, flagged: 1 });
  assert.deepEqual(p.get("t2"), { done: 1, right: 1, wrong: 0, flagged: 0 });
  assert.equal(countFor("new", 10, p.get("t1")), 8);
  assert.equal(countFor("wrong", 10, p.get("t1")), 1);
  assert.equal(countFor("flagged", 10, undefined), 0);
});

test("picking: filters, how many, and topics that keep their order", () => {
  const candidates = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `q${i}`, subjectId: "t1", order: i })),
    { id: "case3", subjectId: "case", order: 3 },
    { id: "case1", subjectId: "case", order: 1 },
    { id: "case2", subjectId: "case", order: 2 },
  ];
  const base = {
    candidates,
    inOrder: new Set(["case"]),
    marks: latestMarks([at("q1", false, 1), at("q2", true, 1)]),
    flagged: new Set(["q5"]),
  };
  for (let i = 0; i < 200; i++) {
    const all = pickQuestions({ ...base, filter: "all", count: 100 });
    assert.equal(new Set(all).size, 23);
    const p = all.indexOf("case1");
    assert.deepEqual(all.slice(p, p + 3), ["case1", "case2", "case3"]);
  }
  assert.equal(pickQuestions({ ...base, filter: "all", count: 7 }).length, 7);
  assert.deepEqual(pickQuestions({ ...base, filter: "wrong", count: 7 }), ["q1"]);
  assert.deepEqual(pickQuestions({ ...base, filter: "flagged", count: 7 }), ["q5"]);
  const fresh = pickQuestions({ ...base, filter: "new", count: 100 });
  assert.equal(fresh.length, 21);
  assert.ok(!fresh.includes("q1") && !fresh.includes("q2"));
  assert.deepEqual(pickQuestions({ ...base, candidates: [], filter: "all", count: 7 }), []);
});

/** An account in memory that behaves like the table: one revision more per save, old ones refused. */
function account() {
  const rows = new Map<string, StudySession>();
  const attempts = new Map<string, AttemptRow>();
  const state = { problem: null as RemoteProblem | null, deleted: new Set<string>() };
  const check = () => {
    if (state.problem) throw new RemoteError(state.problem);
  };
  const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  const remote: Remote = {
    async list({ courseId, courses, limit }) {
      check();
      return [...rows.values()]
        .filter(
          (s) =>
            (!courseId || s.courseId === courseId) &&
            (!courses || courses.includes(s.courseId)) &&
            s.questionIds.length > 0,
        )
        .sort((a, b) => b.touchedAt - a.touchedAt)
        .slice(0, limit)
        .map(copy);
    },
    async get(id) {
      check();
      const s = rows.get(id);
      return s ? copy(s) : null;
    },
    async insert(s) {
      check();
      if (rows.has(s.id)) return null;
      rows.set(s.id, copy(s));
      return copy(s);
    },
    async update(s) {
      check();
      if (rows.get(s.id)?.revision !== s.revision) return null;
      const next = { ...copy(s), revision: s.revision + 1 };
      rows.set(s.id, next);
      return copy(next);
    },
    async addAttempts(list) {
      check();
      if (list.some((r) => state.deleted.has(r.question_id))) throw new RemoteError("refused");
      for (const r of list) if (!attempts.has(r.id)) attempts.set(r.id, copy(r));
    },
  };
  return { remote, rows, attempts, state };
}
const open = (remote: Remote, shelf: Shelf = memoryShelf()) =>
  createStudyStore({ userId: "u1", remote, shelf });

test("leaving and coming back, on this device and on another", async () => {
  const a = account();
  const shelf = memoryShelf();
  const first = open(a.remote, shelf);
  const s = moveTo(answer(make(), "q1", "a", "a", 2000), 1, 2100);
  first.save(s);
  first.record(s, ["q1"], new Map([["q1", ["B"]]]));
  assert.equal(await first.push("s1"), "account");
  const again = await open(a.remote, shelf).open("s1");
  const elsewhere = await open(a.remote).open("s1");
  for (const x of [again!, elsewhere!]) {
    assert.equal(x.position, 1);
    assert.equal(tally(x).answered, 1);
  }
  assert.equal(a.attempts.size, 1);
  assert.equal([...a.attempts.values()][0]!.selected_label, "B");
});

test("closed before anything was sent: the device still has it and sends it next time", async () => {
  const a = account();
  const shelf = memoryShelf();
  const s = answer(make(), "q1", "a", "a", 2000);
  const first = open(a.remote, shelf);
  first.save(s);
  first.record(s, ["q1"], new Map());
  const later = open(a.remote, shelf);
  assert.equal(tally((await later.recent())[0]!).answered, 1);
  await later.pushAll();
  assert.equal(a.rows.size, 1);
  assert.equal(a.attempts.size, 1);
});

test("no connection, then a connection: nothing lost and nothing twice", async () => {
  const a = account();
  const st = open(a.remote);
  a.state.problem = "offline";
  let s = answer(make(), "q1", "a", "a", 2000);
  st.save(s);
  st.record(s, ["q1"], new Map());
  assert.equal(await st.push("s1"), "offline");
  s = answer(s, "q2", "a", "b", 2500);
  st.save(s);
  st.record(s, ["q2"], new Map());
  a.state.problem = null;
  await st.pushAll();
  await st.pushAll();
  assert.equal(tally(a.rows.get("s1")!).answered, 2);
  assert.equal(a.attempts.size, 2);
  assert.equal(st.waiting().length, 0);
});

test("the sign-in ends in the middle: it is said, kept, and sent after signing in again", async () => {
  const a = account();
  const shelf = memoryShelf();
  const st = open(a.remote, shelf);
  st.save(make());
  assert.equal(await st.push("s1"), "account");
  a.state.problem = "signed-out";
  const s = answer(st.peek("s1")!, "q1", "a", "a", 2000);
  st.save(s);
  st.record(s, ["q1"], new Map());
  assert.equal(await st.push("s1"), "signed-out");
  a.state.problem = null;
  const back = open(a.remote, shelf);
  assert.equal(tally((await back.open("s1"))!).answered, 1);
  assert.equal(await back.push("s1"), "account");
  assert.equal(tally(a.rows.get("s1")!).answered, 1);
});

test("another student on the same device sees none of it", async () => {
  const a = account();
  const shelf = memoryShelf();
  const st = open(a.remote, shelf);
  st.save(make());
  const other = createStudyStore({ userId: "u2", remote: account().remote, shelf });
  assert.equal(other.peek("s1"), null);
  assert.deepEqual(await other.recent(), []);
});

test("two devices open at once: both answers reach the account and both screens", async () => {
  const a = account();
  const phone = open(a.remote);
  const ipad = open(a.remote);
  phone.save(make());
  await phone.push("s1");
  let onPhone = (await phone.open("s1"))!;
  const onIpad = answer((await ipad.open("s1"))!, "q2", "a", "a", 3000);
  onPhone = answer(onPhone, "q1", "a", "a", 2900);
  phone.save(onPhone);
  ipad.save(onIpad);
  assert.equal(await phone.push("s1"), "account");
  assert.equal(await ipad.push("s1"), "account");
  assert.equal(tally(a.rows.get("s1")!).answered, 2);
  // The phone's screen still holds its old copy. Its next answer must not undo the iPad's.
  onPhone = answer(onPhone, "q3", "a", "a", 4000);
  phone.save(onPhone);
  await phone.push("s1");
  assert.equal(tally(a.rows.get("s1")!).answered, 3);
  assert.equal(tally(phone.peek("s1")!).answered, 3);
});

test("answering while a save is on its way", async () => {
  const a = account();
  const st = open(a.remote);
  let s = answer(make(), "q1", "a", "a", 2000);
  st.save(s);
  const going = st.push("s1");
  await Promise.resolve();
  s = answer(s, "q2", "a", "a", 2100);
  st.save(s);
  assert.equal(await going, "account");
  assert.equal(await st.push("s1"), "account");
  assert.equal(tally(a.rows.get("s1")!).answered, 2);
});

test("before the table exists it works on the device, and moves to the account when it does", async () => {
  const a = account();
  const shelf = memoryShelf();
  const sent: string[] = [];
  const noTable = () => Promise.reject(new RemoteError("no-table"));
  const early = open(
    {
      list: noTable,
      get: noTable,
      insert: noTable,
      update: noTable,
      addAttempts: async (r) => void sent.push(...r.map((x) => x.question_id)),
    },
    shelf,
  );
  const s = answer(make(), "q1", "a", "a", 2000);
  early.save(s);
  early.record(s, ["q1"], new Map());
  assert.equal(await early.push("s1"), "device");
  assert.equal(tally((await early.open("s1"))!).answered, 1);
  assert.equal((await early.recent()).length, 1);
  assert.deepEqual(sent, ["q1"]);
  assert.equal(early.onDeviceOnly, true);
  await open(a.remote, shelf).pushAll();
  assert.equal(tally(a.rows.get("s1")!).answered, 1);
});

test("a question deleted since does not hold the other answers back", async () => {
  const a = account();
  const st = open(a.remote);
  a.state.deleted.add("q2");
  let s = answer(make(), "q1", "a", "a", 1);
  s = answer(answer(s, "q2", "a", "a", 2), "q3", "a", "a", 3);
  st.record(s, ["q1", "q2", "q3"], new Map());
  await st.pushAll();
  assert.equal(a.attempts.size, 2);
  assert.equal(st.waiting().length, 0);
});

test("the last ten, newest first, finished and unfinished, by course", async () => {
  const a = account();
  const st = open(a.remote);
  for (let i = 0; i < 14; i++) {
    const s = make({ id: `s${i}`, courseId: i % 2 ? "c1" : "c2" }, 1000 + i);
    st.save(i === 13 ? finish(s, new Map(), 1013) : s);
    await st.push(`s${i}`);
  }
  const all = await st.recent();
  assert.equal(all.length, 10);
  assert.equal(all[0]!.id, "s13");
  assert.equal(all[0]!.status, "finished");
  assert.equal((await st.recent({ courseId: "c2" })).length, 7);
});

test("a full or blocked storage never stops the student", async () => {
  const a = account();
  const full = memoryShelf();
  const st = open(a.remote, {
    ...full,
    get length() {
      return 0;
    },
    setItem() {
      throw new Error("full");
    },
  });
  const s = answer(make(), "q1", "a", "a", 2);
  st.save(s);
  assert.equal(tally(st.peek("s1")!).answered, 1);
  assert.equal(await st.push("s1"), "account");
});

test("the dashboard shows only started courses, the one used last first", () => {
  const courses = [
    { id: "a", done: 0 },
    { id: "b", done: 3 },
    { id: "c", done: 0 },
    { id: "d", done: 9 },
  ];
  const sessions = [
    { courseId: "c", touchedAt: 50 },
    { courseId: "b", touchedAt: 20 },
    { courseId: "b", touchedAt: 80 },
  ];
  assert.deepEqual(
    lastUsedFirst(courses, sessions).map((x) => x.id),
    ["b", "c", "d"],
  );
  assert.deepEqual(lastUsedFirst(courses.slice(0, 1), []), []);
});

test("a removed session leaves every device, and its answers still count", async () => {
  const a = account();
  const here = open(a.remote);
  const there = open(a.remote);
  const s = answer(make(), "q1", "a", "a", 2000);
  here.save(s);
  here.record(s, ["q1"], new Map());
  await here.push("s1");
  const other = (await there.open("s1"))!;
  await here.discard("s1");
  assert.equal(await here.open("s1"), null);
  assert.deepEqual(await here.recent(), []);
  // The other device still holds it, only read there or even answered further.
  assert.deepEqual(await there.recent(), []);
  there.save(answer(other, "q2", "a", "a", 3000));
  await there.pushAll();
  assert.deepEqual(await there.recent(), []);
  assert.equal(await there.open("s1"), null);
  assert.deepEqual(a.rows.get("s1")!.questionIds, []);
  assert.equal(a.attempts.size, 1);
});

test("removing without a connection: gone here now, and from the account later", async () => {
  const a = account();
  const st = open(a.remote);
  st.save(answer(make(), "q1", "a", "a", 2000));
  await st.push("s1");
  a.state.problem = "offline";
  await st.discard("s1");
  assert.deepEqual(await st.recent(), []);
  st.save(answer(make(), "q2", "a", "a", 3000));
  assert.deepEqual(await st.recent(), []);
  // Nothing of it on this device and no connection: it says so.
  await assert.rejects(open(a.remote).discard("s1"));
  a.state.problem = null;
  await st.pushAll();
  assert.deepEqual(a.rows.get("s1")!.questionIds, []);
  assert.deepEqual(await open(a.remote).recent(), []);
});

test("a course taken from the student: its sessions are left out, and come back with it", async () => {
  const st = open(account().remote);
  st.save(answer(make(), "q1", "a", "a", 2000));
  st.save(answer(make({ id: "s2", courseId: "c2" }), "q1", "a", "a", 3000));
  await st.pushAll();
  const ids = async (courses?: string[]) => (await st.recent({ courses })).map((s) => s.id);
  assert.deepEqual(await ids(["c1", "c2"]), ["s2", "s1"]);
  assert.deepEqual(await ids(["c1"]), ["s1"]);
  assert.deepEqual(await ids([]), []);
  assert.deepEqual(await st.recent({ courseId: "c2", courses: ["c1"] }), []);
  assert.deepEqual(await ids(["c1", "c2"]), ["s2", "s1"]);
});

test("the figures count only answers in the topics of the student's own courses", () => {
  const a = (questionId: string, subjectId: string | null): Attempt => ({
    questionId,
    right: true,
    at: 1000,
    subjectId,
  });
  const all = [a("q1", "t1"), a("q2", "t2"), a("q3", null)];
  const kept = (unknown: boolean) =>
    inTopics(all, new Set(["t1"]), unknown).map((x) => x.questionId);
  assert.deepEqual(kept(false), ["q1"]);
  assert.deepEqual(kept(true), ["q1", "q3"]);
});
