import { attemptId, emptied, isRemoved, merge, type StudySession } from "@/lib/study-room/session";

/**
 * Keeps a student's sessions. Every change is written on the device first, so closing the page loses
 * nothing, and is then sent to the account, so the session opens on any other device. If it can't be
 * sent (no connection, an ended sign-in, or the table not there yet) it waits and goes later.
 */

export type AttemptRow = {
  id: string;
  user_id: string;
  question_id: string;
  is_correct: boolean;
  mode: string;
  selected_label: string | null;
  selected_labels: string[] | null;
  attempted_at: string;
};

export type RemoteProblem = "no-table" | "signed-out" | "offline" | "refused";
export class RemoteError extends Error {
  readonly problem: RemoteProblem;
  constructor(problem: RemoteProblem, message: string = problem) {
    super(message);
    this.problem = problem;
  }
}

/** The account's side. The real one is remote.ts; tests bring their own. */
export type Remote = {
  /** Newest first, without the sessions the student removed. */
  list(q: { courseId?: string; courses?: string[]; limit: number }): Promise<StudySession[]>;
  get(id: string): Promise<StudySession | null>;
  /** Null when a session with this id is there already. */
  insert(s: StudySession): Promise<StudySession | null>;
  /** Null when somebody saved after `s.revision`. */
  update(s: StudySession): Promise<StudySession | null>;
  addAttempts(rows: AttemptRow[]): Promise<void>;
};

export type Shelf = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/** Where the last save got to. */
export type SaveState = "account" | "device" | "offline" | "signed-out";

type Local = { s: StudySession; dirty: boolean };

/** For a browser that blocks storage: the page itself remembers, until it is closed. */
export function memoryShelf(): Shelf {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

export type StudyStore = ReturnType<typeof createStudyStore>;

export function createStudyStore(opts: { userId: string; remote: Remote; shelf: Shelf }) {
  const { userId, remote, shelf } = opts;
  const prefix = `aqua-study:${userId}:`;
  const outKey = `aqua-study-out:${userId}`;
  const spare = memoryShelf();
  let noTable = false;
  const queue = new Map<string, Promise<SaveState>>();
  let sending: Promise<void> | null = null;

  function read(key: string): string | null {
    try {
      return spare.getItem(key) ?? shelf.getItem(key);
    } catch {
      return spare.getItem(key);
    }
  }
  function write(key: string, value: string) {
    for (;;) {
      try {
        shelf.setItem(key, value);
        spare.removeItem(key);
        return;
      } catch {
        // Full: the oldest finished session on this device makes room. Blocked: the page remembers.
        const oldest = localAll()
          .filter((x) => x.s.status === "finished" && prefix + x.s.id !== key)
          .sort((a, b) => a.s.touchedAt - b.s.touchedAt)[0];
        if (!oldest || spare.getItem(prefix + oldest.s.id) !== null) {
          spare.setItem(key, value);
          return;
        }
        remove(prefix + oldest.s.id);
      }
    }
  }
  function remove(key: string) {
    spare.removeItem(key);
    try {
      shelf.removeItem(key);
    } catch {
      /* nothing was stored */
    }
  }

  function local(id: string): Local | null {
    try {
      const x = JSON.parse(read(prefix + id) ?? "null") as Local | null;
      return x?.s?.id === id && Array.isArray(x.s.questionIds) ? x : null;
    } catch {
      return null;
    }
  }
  function keep(s: StudySession, dirty: boolean) {
    write(prefix + s.id, JSON.stringify({ s, dirty } satisfies Local));
  }
  function localAll(): Local[] {
    const ids = new Set<string>();
    for (const place of [spare, shelf]) {
      try {
        for (let i = 0; i < place.length; i++) {
          const k = place.key(i);
          if (k?.startsWith(prefix)) ids.add(k.slice(prefix.length));
        }
      } catch {
        /* storage blocked */
      }
    }
    return [...ids].map(local).filter((x): x is Local => x !== null);
  }

  function outbox(): AttemptRow[] {
    try {
      const x = JSON.parse(read(outKey) ?? "[]");
      return Array.isArray(x) ? x : [];
    } catch {
      return [];
    }
  }

  /** Notes answers for the student's own figures, and for "wrong before" and "not answered yet". */
  function record(s: StudySession, questionIds: string[], letters: Map<string, string[]>) {
    const rows: AttemptRow[] = [];
    for (const id of questionIds) {
      const a = s.answers[id];
      if (!a?.s) continue;
      const chosen = letters.get(id) ?? null;
      rows.push({
        id: attemptId(s.id, id),
        user_id: userId,
        question_id: id,
        is_correct: a.r === true,
        mode: s.mode === "exam" ? "exam" : "session",
        selected_label: chosen?.join(",") || null,
        selected_labels: chosen,
        attempted_at: new Date(a.at).toISOString(),
      });
    }
    if (!rows.length) return;
    const old = outbox().filter((r) => !rows.some((n) => n.id === r.id));
    write(outKey, JSON.stringify([...old, ...rows]));
  }

  async function sendOne(rows: AttemptRow[]) {
    await remote.addAttempts(rows);
    const sent = new Set(rows.map((r) => r.id));
    const left = outbox().filter((r) => !sent.has(r.id));
    if (left.length) write(outKey, JSON.stringify(left));
    else remove(outKey);
  }

  function sendAttempts(): Promise<void> {
    sending ??= (async () => {
      const rows = outbox();
      for (let i = 0; i < rows.length; i += 100) {
        const part = rows.slice(i, i + 100);
        try {
          await sendOne(part);
        } catch (e) {
          if (!(e instanceof RemoteError) || e.problem !== "refused") throw e;
          // One of them can't be stored, most likely a question deleted since. Let the others through.
          for (const row of part) {
            try {
              await sendOne([row]);
            } catch (one) {
              if (!(one instanceof RemoteError) || one.problem !== "refused") throw one;
              const left = outbox().filter((r) => r.id !== row.id);
              write(outKey, JSON.stringify(left));
            }
          }
        }
      }
    })().finally(() => {
      sending = null;
    });
    return sending;
  }

  /**
   * Remembers a change on the device. Call push() to send it. If answers from another device came in
   * since the screen last looked, they are kept too.
   */
  function save(s: StudySession) {
    const before = local(s.id)?.s;
    if (before && isRemoved(before)) return;
    keep(before && before.revision > s.revision ? merge(before, s) : s, true);
  }

  async function pushNow(id: string): Promise<SaveState> {
    try {
      await sendAttempts();
      for (let round = 0; round < 5; round++) {
        const mine = local(id);
        if (!mine?.dirty) return noTable && mine ? "device" : "account";
        if (noTable) return "device";
        const saved = mine.s.revision
          ? await remote.update(mine.s)
          : await remote.insert({ ...mine.s, revision: 1 });
        if (saved) {
          // More may have been answered while it was on its way.
          const now = local(id);
          const changed = !!now && JSON.stringify(now.s) !== JSON.stringify(mine.s);
          if (changed) {
            keep({ ...now.s, revision: saved.revision }, true);
            continue;
          }
          if (saved.status === "finished") remove(prefix + id);
          else keep({ ...mine.s, revision: saved.revision }, false);
          return "account";
        }
        // Somebody else, the student's other device, saved first: put the two together and go again.
        const theirs = await remote.get(id);
        const now = local(id) ?? mine;
        if (theirs) keep(merge({ ...now.s, revision: 0 }, theirs), true);
        else keep({ ...now.s, revision: 0 }, true);
      }
      return "offline";
    } catch (e) {
      const problem = e instanceof RemoteError ? e.problem : "offline";
      if (problem === "no-table") {
        noTable = true;
        return "device";
      }
      if (problem === "signed-out") return "signed-out";
      return "offline";
    }
  }

  /** Sends a session to the account, one save at a time. Never throws. */
  function push(id: string): Promise<SaveState> {
    const run = (queue.get(id) ?? Promise.resolve()).then(() => pushNow(id));
    queue.set(id, run);
    void run.finally(() => {
      if (queue.get(id) === run) queue.delete(id);
    });
    return run;
  }

  /** Sends whatever still waits on this device. */
  async function pushAll(): Promise<void> {
    for (const x of localAll()) if (x.dirty) await push(x.s.id);
    if (outbox().length) await sendAttempts().catch(() => {});
  }

  /** The newest state of a session, from the device and the account together. Null when neither has it. */
  async function latest(id: string): Promise<StudySession | null> {
    const mine = local(id);
    if (noTable) return mine?.s ?? null;
    let theirs: StudySession | null;
    try {
      theirs = await remote.get(id);
    } catch (e) {
      if (e instanceof RemoteError && e.problem === "no-table") noTable = true;
      if (mine) return mine.s;
      if (noTable) return null;
      throw e;
    }
    const now = local(id);
    if (!theirs) return now?.s ?? null;
    if (!now?.dirty) {
      if (theirs.status === "finished") remove(prefix + id);
      else keep(theirs, false);
      return theirs;
    }
    const both = merge({ ...now.s, revision: 0 }, theirs);
    keep(both, true);
    return both;
  }

  async function open(id: string): Promise<StudySession | null> {
    const s = await latest(id);
    return s && !isRemoved(s) ? s : null;
  }

  /**
   * Takes a session off the student's lists, on every device. Their answers stay in the figures.
   * Without a connection it leaves this device now and the account later; it throws only when the
   * session is not on this device and can't be reached.
   */
  async function discard(id: string): Promise<void> {
    const s = local(id)?.s ?? (await latest(id));
    if (!s) return;
    keep(emptied(s, Date.now()), true);
    if ((await push(id)) === "device") remove(prefix + id);
  }

  /** The last sessions, newest first, with those still waiting on this device. */
  async function recent(
    /** `courses`: only sessions of these courses. */
    q: { courseId?: string; courses?: string[]; limit?: number } = {},
  ): Promise<StudySession[]> {
    if (q.courses && !(q.courseId ? q.courses.includes(q.courseId) : q.courses.length)) return [];
    const limit = q.limit ?? 10;
    const byId = new Map<string, StudySession>();
    // Already in the account before asking: if its list leaves one out, it was removed elsewhere.
    let sent = new Set<string>();
    if (!noTable) {
      const clean = localAll().filter((x) => !x.dirty && x.s.revision > 0);
      try {
        for (const s of await remote.list({ courseId: q.courseId, courses: q.courses, limit }))
          byId.set(s.id, s);
        sent = new Set(clean.map((x) => x.s.id));
      } catch (e) {
        if (e instanceof RemoteError && e.problem === "no-table") noTable = true;
      }
    }
    for (const { s, dirty } of localAll()) {
      if (q.courseId && s.courseId !== q.courseId) continue;
      if (q.courses && !q.courses.includes(s.courseId)) continue;
      const theirs = byId.get(s.id);
      if (!theirs) {
        if (dirty || !sent.has(s.id)) byId.set(s.id, s);
      } else if (dirty) byId.set(s.id, merge(s, theirs));
    }
    return [...byId.values()]
      .filter((s) => !isRemoved(s))
      .sort((a, b) => b.touchedAt - a.touchedAt)
      .slice(0, limit);
  }

  return {
    userId,
    save,
    push,
    pushAll,
    open,
    discard,
    recent,
    record,
    /** Answers that have not reached the account yet, so the figures can count them now. */
    waiting: outbox,
    peek: (id: string) => {
      const s = local(id)?.s;
      return s && !isRemoved(s) ? s : null;
    },
    get onDeviceOnly() {
      return noTable;
    },
  };
}
