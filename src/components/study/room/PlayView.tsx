import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Pause, Play, X } from "lucide-react";
import type { CapturePayload } from "@/components/ExplanationPanel";
import { ProtectedContent } from "@/components/protect/ProtectedContent";
import { ProtectionNotice } from "@/components/protect/ProtectionNotice";
import { clock, ROOM } from "@/components/study/room/copy";
import { Bar, Cells, sessionName, type RoomLang } from "@/components/study/room/parts";
import { QuestionBody } from "@/components/study/room/QuestionBody";
import type { RoomQuestion } from "@/components/study/room/questions";
import { nextOpen, tally, type StudySession } from "@/lib/study-room/session";
import type { SaveState } from "@/lib/study-room/store";

export function PlayView({
  lang,
  session: s,
  questions,
  flags,
  saved,
  onChoose,
  onSubmit,
  onMove,
  onFlag,
  paused,
  onPause,
  onResume,
  onFinish,
  onLeave,
  onNote,
  adminTools,
}: {
  lang: RoomLang;
  session: StudySession;
  questions: Map<string, RoomQuestion>;
  flags: Set<string>;
  /** Null until the first save has an answer. */
  saved: SaveState | null;
  onChoose: (q: RoomQuestion, optionId: string) => void;
  onSubmit: (q: RoomQuestion) => void;
  onMove: (position: number) => void;
  onFlag: (questionId: string) => void;
  /** the clock is stopped and the questions are covered */
  paused: boolean;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onLeave: () => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
  /** An admin's buttons for the question on screen. */
  adminTools?: (q: RoomQuestion) => ReactNode;
}) {
  const c = ROOM[lang].play;
  const [map, setMap] = useState(false);
  const [asking, setAsking] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const id = s.questionIds[s.position]!;
  const q = questions.get(id)!;
  const a = s.answers[id];
  const t = tally(s);
  const exam = s.mode === "exam";
  const shown = !exam && !!a?.s;
  const last = s.position === s.questionIds.length - 1;
  const open = nextOpen(s, s.position);
  const done = open === -1;

  // A new question opens at its top, even after a long explanation.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    top.current?.scrollIntoView({ block: "start" });
  }, [s.position]);

  useEffect(() => {
    if (!map && !asking) return;
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMap(false);
      setAsking(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [map, asking]);

  const finish = () => {
    setMap(false);
    if (t.left > 0 || exam) setAsking(true);
    else onFinish();
  };
  const next = () => {
    if (!last) onMove(s.position + 1);
    else if (!done && open !== s.position) onMove(open);
    else finish();
  };
  const nextIsFinish = last && (done || open === s.position);
  const flagged = flags.has(id);
  const low = s.secondsLeft !== null && s.secondsTotal && s.secondsLeft <= s.secondsTotal * 0.1;

  return (
    <div className="sr">
      <header className="sr-play-top">
        <div className="sr-play-in">
          <button
            type="button"
            className="sr-round"
            onClick={onLeave}
            aria-label={c.leave}
            title={c.leave}
          >
            <ArrowLeft size={20} aria-hidden="true" className="sr-turn" />
          </button>
          <div className="sr-play-title">
            <b>
              <bdi>{sessionName(s, ROOM[lang])}</bdi>
            </b>
            <small>
              {c.question(s.position + 1, t.total)}
              {saved && saved !== "signed-out" && saved !== "offline" && ` · ${c.save[saved]}`}
            </small>
          </div>
          {s.secondsLeft !== null && (
            <span className="sr-timer" dir="ltr" data-low={low ? "" : undefined}>
              {clock(s.secondsLeft)}
            </span>
          )}
        </div>
        <Bar value={t.answered} of={t.total} />
        {(saved === "signed-out" || saved === "offline") && (
          <p className="sr-note" role="status">
            {c.save[saved]}
            {saved === "signed-out" && (
              <Link to="/login" search={{ next: `/courses/${s.courseId}/session/${s.id}` }}>
                {c.signIn}
              </Link>
            )}
          </p>
        )}
      </header>

      <main className="sr-play">
        <div ref={top} className="sr-q">
          <ProtectionNotice className="mb-5" />
          <ProtectedContent context="quiz" scope="card" consentScope={`course:${s.courseId}`}>
            <QuestionBody
              key={id}
              q={q}
              lang={lang}
              courseId={s.courseId}
              chosen={a?.o ?? []}
              shown={shown}
              onChoose={(o) => onChoose(q, o)}
              onNote={onNote}
              tools={
                <>
                  <button
                    type="button"
                    className="sr-tool"
                    aria-pressed={flagged}
                    onClick={() => onFlag(id)}
                  >
                    <Flag size={16} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
                    {flagged ? c.flagged : c.flag}
                  </button>
                  {adminTools?.(q)}
                </>
              }
            />
          </ProtectedContent>
        </div>

        <aside
          className={map ? "sr-map sr-map-open" : "sr-map"}
          role={map ? "dialog" : undefined}
          aria-modal={map ? true : undefined}
          aria-labelledby="sr-map-title"
        >
          <div className="sr-map-head">
            <h2 id="sr-map-title">{c.map}</h2>
            <button
              type="button"
              className="sr-round"
              onClick={() => setMap(false)}
              aria-label={ROOM[lang].nav.close}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <Cells at={s.position} open={map}>
            {s.questionIds.map((qid, i) => {
              const x = s.answers[qid];
              const state = x?.s ? (x.r ? "right" : "wrong") : x?.o.length ? "answered" : undefined;
              const word =
                state === "right" || state === "wrong" ? `, ${ROOM[lang].result[state]}` : "";
              return (
                <li key={qid}>
                  <button
                    type="button"
                    data-state={state}
                    data-flag={flags.has(qid) ? "" : undefined}
                    aria-current={i === s.position ? "true" : undefined}
                    aria-label={`${c.question(i + 1, t.total)}${word}${flags.has(qid) ? `, ${c.flagged}` : ""}`}
                    onClick={() => {
                      onMove(i);
                      setMap(false);
                    }}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </Cells>
          <button type="button" className="sr-btn sr-btn-quiet" onClick={finish}>
            {exam ? c.finishExam : c.finish}
          </button>
          <button
            type="button"
            className="sr-btn sr-btn-quiet sr-pause"
            onClick={() => {
              setMap(false);
              onPause();
            }}
          >
            <Pause size={18} aria-hidden="true" />
            {exam ? c.pauseExam : c.pause}
          </button>
        </aside>
      </main>

      <footer className="sr-foot">
        <div>
          <button
            type="button"
            className="sr-round"
            disabled={s.position === 0}
            style={s.position === 0 ? { opacity: 0.35 } : undefined}
            onClick={() => onMove(s.position - 1)}
            aria-label={c.previous}
          >
            <ArrowLeft size={20} aria-hidden="true" className="sr-turn" />
          </button>
          {!exam && !shown ? (
            <>
              <button
                type="button"
                className="sr-btn"
                disabled={!a?.o.length}
                onClick={() => onSubmit(q)}
              >
                {c.submit}
              </button>
              <button type="button" className="sr-round" onClick={next} aria-label={c.skip}>
                <ArrowRight size={20} aria-hidden="true" className="sr-turn" />
              </button>
            </>
          ) : (
            <button type="button" className="sr-btn" onClick={next}>
              {nextIsFinish ? c.last : c.next}
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" className="sr-turn" />
            </button>
          )}
          <button
            type="button"
            className="sr-round sr-map-button"
            onClick={() => setMap(true)}
            aria-label={c.map}
            aria-haspopup="dialog"
          >
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
        </div>
      </footer>

      {paused && (
        <div className="sr-veil sr-veil-paused">
          <div className="sr-ask" role="dialog" aria-modal="true" aria-labelledby="sr-paused-title">
            <h2 id="sr-paused-title">{exam ? c.pausedExam : c.paused}</h2>
            <p>
              {c.question(s.position + 1, t.total)}
              {s.secondsLeft !== null && (
                <>
                  {" · "}
                  {c.timeLeft(clock(s.secondsLeft))}
                </>
              )}
              <br />
              {c.pausedText}
            </p>
            <div>
              <button type="button" className="sr-btn" autoFocus onClick={onResume}>
                <Play size={18} aria-hidden="true" />
                {c.resume}
              </button>
              <button type="button" className="sr-btn sr-btn-quiet" onClick={onLeave}>
                {c.leaveNow}
              </button>
            </div>
          </div>
        </div>
      )}

      {asking && (
        <div className="sr-veil" onClick={() => setAsking(false)}>
          <div
            className="sr-ask"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sr-ask-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="sr-ask-title">{exam ? c.finishExam : c.finish}</h2>
            {t.left > 0 && (
              <p>
                {c.unanswered(t.left)} {c.later}
              </p>
            )}
            <div>
              <button
                type="button"
                className="sr-btn"
                onClick={() => {
                  setAsking(false);
                  onFinish();
                }}
              >
                {c.yes}
              </button>
              <button
                type="button"
                className="sr-btn sr-btn-quiet"
                autoFocus
                onClick={() => setAsking(false)}
              >
                {c.keepGoing}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
