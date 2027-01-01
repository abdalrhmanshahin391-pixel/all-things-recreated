import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import type { CapturePayload } from "@/components/ExplanationPanel";
import { useLang } from "@/components/LanguageProvider";
import { SaveNoteDialog, type SaveNotePayload } from "@/components/SaveNoteDialog";
import { ROOM } from "@/components/study/room/copy";
import { storeFor, useFlags, useForgetStudy } from "@/components/study/room/data";
import { PlayView } from "@/components/study/room/PlayView";
import {
  lettersOf,
  loadSessionQuestions,
  rightIds,
  type RoomQuestion,
} from "@/components/study/room/questions";
import { ResultView } from "@/components/study/room/ResultView";
import { useQuestionTools } from "@/components/study/room/QuestionTools";
import { RoomShell } from "@/components/study/room/RoomShell";
import { RoomWait } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";
import { setFlag } from "@/lib/study-room/remote";
import {
  choose,
  dropMissing,
  finish,
  moveTo,
  newSession,
  remark,
  submit,
  type StudySession,
} from "@/lib/study-room/session";
import type { SaveState } from "@/lib/study-room/store";

const SEND_AFTER = 700;
/** The clock is written down this often, so a closed page costs the student no more than this. */
const CLOCK_KEEPS = 5;

type Trouble = "failed" | "missing" | "gone";

/**
 * One session: solving it, or reading it once it is finished. Every press is kept on the device at
 * once and sent to the account a moment later. The clock runs only while the page is in view.
 */
export function SessionRoom({
  courseId,
  sessionId,
  userId,
}: {
  courseId: string;
  sessionId: string;
  userId: string;
}) {
  const { lang } = useLang();
  const navigate = useNavigate();
  const store = useMemo(() => storeFor(userId), [userId]);
  const forget = useForgetStudy(userId);
  const [session, setSession] = useState<StudySession | null>(null);
  const [questions, setQuestions] = useState<Map<string, RoomQuestion> | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [saved, setSaved] = useState<SaveState | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [paused, setPaused] = useState(false);
  const [note, setNote] = useState<SaveNotePayload | null>(null);
  const [round, setRound] = useState(0);
  const now = useRef<StudySession | null>(null);
  const loaded = useRef<Map<string, RoomQuestion> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const alive = useRef(true);

  /** Puts a session on the screen, without the questions the team has deleted. */
  const show = useCallback((s: StudySession) => {
    const there = loaded.current;
    const next = there ? dropMissing(s, new Set(there.keys())) : s;
    now.current = next;
    if (alive.current) setSession(next);
  }, []);

  const send = useCallback(async () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const state = await store.push(sessionId);
    // The save may have brought answers given on another device.
    const both = store.peek(sessionId);
    if (both) show(both);
    if (alive.current) setSaved(state);
    return state;
  }, [store, sessionId, show]);

  const keep = useCallback(
    (next: StudySession, soon = true) => {
      if (next === now.current) return;
      store.save(next);
      show(store.peek(sessionId) ?? next);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void send(), soon ? SEND_AFTER : 0);
    },
    [store, sessionId, show, send],
  );

  // Opening it: the newest state from the device and the account, then its questions.
  useEffect(() => {
    alive.current = true;
    let left = false;
    setTrouble(null);
    void (async () => {
      try {
        const s = await store.open(sessionId);
        if (left) return;
        if (!s) return setTrouble("missing");
        const found = await loadSessionQuestions(s.courseId, s.id, s.questionIds);
        if (left) return;
        if (!s.questionIds.some((id) => found.has(id))) return setTrouble("gone");
        loaded.current = found;
        setQuestions(found);
        show(store.peek(sessionId) ?? s);
        void send();
      } catch (e) {
        console.error("[study-room] could not open the session", e);
        if (!left) setTrouble("failed");
      }
    })();
    return () => {
      left = true;
      alive.current = false;
    };
  }, [store, sessionId, round, show, send]);

  // Leaving the page by a link: what waited for its moment goes now, and the lists are read again.
  useEffect(
    () => () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
      const s = now.current;
      if (s?.status === "open" && s.secondsLeft !== null) store.save(s);
      void store.push(sessionId).then(forget);
    },
    [store, sessionId, forget],
  );

  const end = useCallback(
    (byClock: boolean) => {
      const s = now.current;
      const there = loaded.current;
      if (!s || !there || s.status === "finished") return;
      const done = finish(s, new Map([...there].map(([id, q]) => [id, rightIds(q)])), Date.now());
      store.record(
        done,
        done.questionIds,
        new Map(
          done.questionIds.map((id) => [id, lettersOf(there.get(id)!, done.answers[id]?.o ?? [])]),
        ),
      );
      setTimeUp(byClock);
      keep(done, false);
      window.scrollTo(0, 0);
    },
    [store, keep],
  );

  // An admin corrects, moves or deletes the question on screen; the session goes on from there.
  const { isAdmin } = useAuth();
  const tools = useQuestionTools({
    courseId: session?.courseId ?? courseId,
    enabled: isAdmin,
    onChanged: async (id) => {
      const s = now.current;
      if (!s || !loaded.current) return;
      const q = (await loadSessionQuestions(s.courseId, s.id, [id])).get(id);
      if (!q) throw new Error("It could not be read again.");
      if (!alive.current) return;
      loaded.current = new Map(loaded.current).set(id, q);
      setQuestions(loaded.current);
      keep(
        remark(
          now.current!,
          id,
          q.options.map((o) => o.id),
          rightIds(q),
        ),
      );
    },
    onDeleted: (id) => {
      if (!now.current || !loaded.current) return;
      const rest = new Map(loaded.current);
      rest.delete(id);
      const next = dropMissing(now.current, new Set(rest.keys()));
      if (!next.questionIds.length) return setTrouble("gone");
      loaded.current = rest;
      setQuestions(rest);
      keep(next);
    },
  });

  // The clock.
  const running =
    !!questions &&
    !paused &&
    !tools.open &&
    session?.status === "open" &&
    session.secondsLeft !== null;
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    let spent = 0;
    const tick = window.setInterval(() => {
      const at = Date.now();
      // A sleeping computer or a hidden page is not solving time.
      const step = document.hidden ? 0 : Math.min(at - last, 1500);
      last = at;
      spent += step;
      const s = now.current;
      if (!s || s.secondsLeft === null || spent < 1000) return;
      const seconds = Math.floor(spent / 1000);
      spent -= seconds * 1000;
      const next = { ...s, secondsLeft: Math.max(0, s.secondsLeft - seconds) };
      if (next.secondsLeft === 0) {
        now.current = next;
        end(true);
        return;
      }
      if (next.secondsLeft % CLOCK_KEEPS === 0) store.save(next);
      show(next);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [running, end, show, store]);

  // Going away sends what is here; coming back brings what another device did meanwhile.
  useEffect(() => {
    if (!questions) return;
    const keepClock = () => {
      const s = now.current;
      if (s?.status === "open" && s.secondsLeft !== null) store.save(s);
    };
    const change = () => {
      if (document.hidden) {
        keepClock();
        void send();
        return;
      }
      void store
        .open(sessionId)
        .then((s) => {
          if (s && now.current?.status === "open") show(s);
          return send();
        })
        .catch(() => {});
    };
    const online = () => void send();
    document.addEventListener("visibilitychange", change);
    window.addEventListener("pagehide", keepClock);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("pagehide", keepClock);
      window.removeEventListener("online", online);
    };
  }, [questions, store, sessionId, send, show]);

  // Flags: shown at once, taken back if the account refused.
  const stored = useFlags(userId);
  const [changed, setChanged] = useState<Map<string, boolean>>(new Map());
  const flags = useMemo(() => {
    const all = new Set((stored.data ?? []).map((f) => f.questionId));
    for (const [id, on] of changed) {
      if (on) all.add(id);
      else all.delete(id);
    }
    return all;
  }, [stored.data, changed]);
  const flag = (id: string) => {
    const on = !flags.has(id);
    setChanged((m) => new Map(m).set(id, on));
    setFlag(userId, id, on).catch(() => {
      setChanged((m) => new Map(m).set(id, !on));
      toast.error(ROOM[lang].play.flagFailed);
    });
  };

  const c = ROOM[lang];
  if (trouble) {
    return (
      <RoomWait words={c.play[trouble]}>
        {trouble === "failed" && (
          <button type="button" className="sr-btn" onClick={() => setRound((n) => n + 1)}>
            {c.play.retry}
          </button>
        )}
        <Link to="/dashboard" className="sr-btn sr-btn-quiet">
          {c.nav.dashboard}
        </Link>
      </RoomWait>
    );
  }
  if (!session || !questions) return <RoomWait words={c.play.loading} />;

  const takeNote = (q: RoomQuestion, n: CapturePayload) =>
    setNote({ courseId, subjectId: q.subjectId, questionId: q.id, ...n });
  const notes = (
    <SaveNoteDialog
      open={!!note}
      payload={note}
      userId={userId}
      onClose={() => setNote(null)}
      onSaved={() => setNote(null)}
    />
  );

  if (session.status === "finished") {
    const again = (ids: string[]) => {
      const s = newSession(
        {
          id: crypto.randomUUID(),
          userId,
          courseId: session.courseId,
          courseTitle: session.courseTitle,
          topics: session.topics,
          mode: "practice",
          filter: "wrong",
          subjectIds: session.subjectIds,
          questionIds: ids,
        },
        Date.now(),
      );
      store.save(s);
      void store.push(s.id);
      navigate({
        to: "/courses/$courseId/session/$sessionId",
        params: { courseId: session.courseId, sessionId: s.id },
      });
    };
    return (
      <RoomShell place="session" course={{ id: session.courseId, title: session.courseTitle }}>
        {(saved === "offline" || saved === "signed-out") && (
          <p className="sr-note sr-note-page" role="status">
            {c.play.save[saved]}
            {saved === "signed-out" && (
              <Link to="/login" search={{ next: `/courses/${courseId}/session/${sessionId}` }}>
                {c.play.signIn}
              </Link>
            )}
          </p>
        )}
        <ResultView
          lang={lang}
          session={session}
          questions={questions}
          timeUp={timeUp}
          onAgain={again}
          onNote={takeNote}
        />
        {notes}
      </RoomShell>
    );
  }

  return (
    <>
      <PlayView
        lang={lang}
        session={session}
        questions={questions}
        flags={flags}
        saved={saved}
        onChoose={(q, optionId) =>
          keep(choose(now.current!, q.id, optionId, q.multiple, Date.now()))
        }
        onSubmit={(q) => {
          const next = submit(now.current!, q.id, rightIds(q), Date.now());
          if (next === now.current) return;
          store.record(next, [q.id], new Map([[q.id, lettersOf(q, next.answers[q.id]!.o)]]));
          keep(next);
        }}
        onMove={(position) => keep(moveTo(now.current!, position, Date.now()))}
        onFlag={flag}
        paused={paused}
        onPause={() => {
          // what is here, and the time that is left, go to the account now
          if (now.current) store.save(now.current);
          setPaused(true);
          void send();
        }}
        onResume={() => setPaused(false)}
        onFinish={() => end(false)}
        onLeave={() => navigate({ to: "/dashboard" })}
        onNote={takeNote}
        adminTools={tools.buttons}
      />
      {notes}
      {tools.windows}
    </>
  );
}
