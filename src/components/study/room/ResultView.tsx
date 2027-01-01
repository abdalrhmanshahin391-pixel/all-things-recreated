import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import type { CapturePayload } from "@/components/ExplanationPanel";
import { ProtectedContent } from "@/components/protect/ProtectedContent";
import { num, ROOM } from "@/components/study/room/copy";
import { Arrow, Figure, sessionName, type RoomLang } from "@/components/study/room/parts";
import { QuestionBody } from "@/components/study/room/QuestionBody";
import type { RoomQuestion } from "@/components/study/room/questions";
import { finalPercent, tally, type StudySession } from "@/lib/study-room/session";

type Mark = "right" | "wrong" | "empty";

export function ResultView({
  lang,
  session: s,
  questions,
  timeUp,
  onAgain,
  onNote,
}: {
  lang: RoomLang;
  session: StudySession;
  questions: Map<string, RoomQuestion>;
  timeUp: boolean;
  /** A new session made of the questions answered wrong. */
  onAgain: (questionIds: string[]) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
}) {
  const all = ROOM[lang];
  const c = all.result;
  const t = tally(s);
  const marks: { id: string; n: number; mark: Mark }[] = s.questionIds.map((id, i) => {
    const a = s.answers[id];
    return { id, n: i + 1, mark: !a?.s ? "empty" : a.r ? "right" : "wrong" };
  });
  const wrong = marks.filter((m) => m.mark === "wrong").map((m) => m.id);
  const [show, setShow] = useState<"all" | "wrong" | "empty">(wrong.length ? "wrong" : "all");
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const list = marks.filter((m) => show === "all" || m.mark === show);

  return (
    <>
      <div className="sr-head">
        <div>
          <h1>{c[s.mode]}</h1>
          <p>
            {timeUp && `${all.play.timeUp} `}
            <bdi>{sessionName(s, all)}</bdi> · <bdi>{s.courseTitle}</bdi>
          </p>
        </div>
      </div>
      <div className="sr-score" style={{ marginTop: 28 }}>
        <div>
          <b>
            <bdi>{finalPercent(s)}%</bdi>
          </b>
        </div>
        <dl className="sr-figures" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginTop: 0 }}>
          <Figure label={c.right} value={t.right} />
          <Figure label={c.wrong} value={t.wrong} />
          <Figure label={c.empty} value={t.left} />
        </dl>
      </div>
      <div className="sr-score-go">
        {wrong.length > 0 && (
          <button type="button" className="sr-btn" onClick={() => onAgain(wrong)}>
            {c.again(wrong.length)}
            <Arrow />
          </button>
        )}
        <Link
          to="/courses/$courseId/new"
          params={{ courseId: s.courseId }}
          className={wrong.length ? "sr-btn sr-btn-quiet" : "sr-btn"}
        >
          {c.new}
        </Link>
        <Link to="/courses/$courseId" params={{ courseId: s.courseId }} className="sr-link">
          {c.course}
        </Link>
      </div>

      <section className="sr-block" aria-labelledby="sr-review-title">
        <h2 id="sr-review-title">{c.review}</h2>
        <div className="sr-tabs">
          {(["all", "wrong", "empty"] as const).map((k) => {
            const n = k === "all" ? marks.length : marks.filter((m) => m.mark === k).length;
            return (
              <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>
                {c.show[k]} <bdi>{num(n)}</bdi>
              </button>
            );
          })}
        </div>
        {list.length === 0 ? (
          <p className="sr-empty">{c.nothing}</p>
        ) : (
          <ProtectedContent context="exam" scope="page" consentScope={`course:${s.courseId}`}>
            <ul className="sr-review">
              {list.map(({ id, n, mark }) => {
                const q = questions.get(id)!;
                return (
                  <li key={id}>
                    <details
                      open={opened.has(id)}
                      onToggle={(e) => {
                        const isOpen = e.currentTarget.open;
                        setOpened((old) => {
                          if (old.has(id) === isOpen) return old;
                          const next = new Set(old);
                          if (isOpen) next.add(id);
                          else next.delete(id);
                          return next;
                        });
                      }}
                    >
                      <summary data-mark={mark}>
                        <span aria-label={`${n}, ${c[mark]}`}>
                          {mark === "right" ? (
                            <Check size={15} strokeWidth={3} aria-hidden="true" />
                          ) : mark === "wrong" ? (
                            <X size={15} strokeWidth={3} aria-hidden="true" />
                          ) : (
                            n
                          )}
                        </span>
                        <span>
                          <bdi>{q.stem.trim() || all.play.question(n, t.total)}</bdi>
                        </span>
                      </summary>
                      {/* Drawn only when opened: a long session would load every picture at once. */}
                      {opened.has(id) && (
                        <div>
                          <QuestionBody
                            q={q}
                            lang={lang}
                            courseId={s.courseId}
                            chosen={s.answers[id]?.o ?? []}
                            shown
                            onNote={onNote}
                          />
                        </div>
                      )}
                    </details>
                  </li>
                );
              })}
            </ul>
          </ProtectedContent>
        )}
      </section>
    </>
  );
}
