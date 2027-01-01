import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Pencil, X } from "lucide-react";
import type { CapturePayload } from "@/components/ExplanationPanel";
import { ProtectedContent } from "@/components/protect/ProtectedContent";
import { ProtectionNotice } from "@/components/protect/ProtectionNotice";
import { ROOM } from "@/components/study/room/copy";
import type { RoomTopic } from "@/components/study/room/CourseView";
import { STUDY as c } from "@/components/study/room/menu-copy";
import { Bar, Cells } from "@/components/study/room/parts";
import { QuestionBody } from "@/components/study/room/QuestionBody";
import type { RoomQuestion } from "@/components/study/room/questions";
import { RoomBlank } from "@/components/study/room/RoomWait";

/** Study mode: one question on the screen, with its answer and explanation already there. */
export function StudyView({
  course,
  topics,
  topic,
  at,
  questions,
  failed,
  flags,
  canEdit,
  onGo,
  onFlag,
  onNote,
  onRetry,
}: {
  course: { id: string; title: string };
  /** The topics being studied, in the course's order. */
  topics: RoomTopic[];
  topic: RoomTopic;
  at: number;
  /** The questions of this topic; undefined while they are being read. */
  questions?: RoomQuestion[];
  failed: boolean;
  flags: Set<string>;
  /** An admin, or a QBank member who may edit this course. */
  canEdit: boolean;
  /** `at` is the question's place in the topic; "last" for its last one. */
  onGo: (topicId: string, at: number | "last") => void;
  onFlag: (questionId: string) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
  onRetry: () => void;
}) {
  const p = ROOM.en.play;
  const [map, setMap] = useState(false);
  const total = questions?.length ?? 0;
  const q = questions?.[at];
  const place = topics.indexOf(topic);
  const [before, after]: (RoomTopic | undefined)[] = [topics[place - 1], topics[place + 1]];
  const flagged = !!q && flags.has(q.id);

  // A new question opens at its top, even after a long explanation.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else window.scrollTo(0, 0);
  }, [topic.id, at]);

  useEffect(() => {
    if (!map) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMap(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [map]);

  const back =
    at > 0 ? () => onGo(topic.id, at - 1) : before ? () => onGo(before.id, "last") : undefined;
  const more = at + 1 < total;
  const next = more ? () => onGo(topic.id, at + 1) : after ? () => onGo(after.id, 0) : undefined;

  return (
    <div className="sr">
      <header className="sr-play-top">
        <div className="sr-play-in">
          <Link
            to="/courses/$courseId"
            params={{ courseId: course.id }}
            className="sr-round"
            aria-label={c.toCourse}
            title={c.toCourse}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <div className="sr-play-title">
            <b>
              <bdi>{topic.name}</bdi>
            </b>
            <small>
              {c.title}
              {total > 0 && ` · ${p.question(at + 1, total)}`}
              {topics.length > 1 && ` · ${c.topicOf(place + 1, topics.length)}`}
            </small>
          </div>
        </div>
        <Bar value={total ? at + 1 : 0} of={total} />
      </header>

      <main className="sr-play">
        <div className="sr-q">
          <ProtectionNotice className="mb-5" />
          {failed ? (
            <div className="sr-wait" role="alert">
              <p>{c.failed}</p>
              <button type="button" className="sr-btn" onClick={onRetry}>
                {p.retry}
              </button>
            </div>
          ) : !questions ? (
            <RoomBlank />
          ) : !q ? (
            <p className="sr-empty">{c.empty}</p>
          ) : (
            <ProtectedContent context="quiz" scope="card" consentScope={`course:${course.id}`}>
              <QuestionBody
                key={q.id}
                q={q}
                lang="en"
                courseId={course.id}
                chosen={[]}
                shown
                study
                onNote={onNote}
                tools={
                  <button
                    type="button"
                    className="sr-tool"
                    aria-pressed={flagged}
                    onClick={() => onFlag(q.id)}
                  >
                    <Flag size={16} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
                    {flagged ? p.flagged : p.flag}
                  </button>
                }
              />
            </ProtectedContent>
          )}
        </div>

        <aside
          className={map ? "sr-map sr-map-open" : "sr-map"}
          role={map ? "dialog" : undefined}
          aria-modal={map ? true : undefined}
          aria-labelledby="sr-map-title"
        >
          <div className="sr-map-head">
            <h2 id="sr-map-title">{p.map}</h2>
            <button
              type="button"
              className="sr-round"
              onClick={() => setMap(false)}
              aria-label={ROOM.en.nav.close}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {topics.length > 1 && (
            <label className="sr-field" style={{ marginTop: 14 }}>
              <span>{c.topic}</span>
              <select value={topic.id} onChange={(e) => onGo(e.target.value, 0)}>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Cells at={at} open={map}>
            {(questions ?? []).map((x, i) => (
              <li key={x.id}>
                <button
                  type="button"
                  data-flag={flags.has(x.id) ? "" : undefined}
                  aria-current={i === at ? "true" : undefined}
                  aria-label={`${p.question(i + 1, total)}${flags.has(x.id) ? `, ${p.flagged}` : ""}`}
                  onClick={() => {
                    onGo(topic.id, i);
                    setMap(false);
                  }}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </Cells>
          <Link
            to="/courses/$courseId/new"
            params={{ courseId: course.id }}
            search={{ topics: topic.id }}
            className="sr-btn sr-btn-quiet"
          >
            {c.practise}
          </Link>
          {canEdit && (
            <Link
              to="/courses/$courseId/run"
              params={{ courseId: course.id }}
              search={{
                mode: "study",
                subjects: topic.id,
                timed: 0,
                duration: 0,
                pool: "all",
                t: undefined,
                tools: 1,
              }}
              className="sr-link"
              style={{ marginTop: 14 }}
            >
              <Pencil size={17} aria-hidden="true" />
              {c.edit}
            </Link>
          )}
        </aside>
      </main>

      <footer className="sr-foot">
        <div>
          <button
            type="button"
            className="sr-round"
            disabled={!back}
            style={back ? undefined : { opacity: 0.35 }}
            onClick={back}
            aria-label={p.previous}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          {next ? (
            <button
              type="button"
              className="sr-btn"
              disabled={!questions && !failed}
              onClick={next}
            >
              {more ? p.next : c.next}
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          ) : (
            <Link to="/courses/$courseId" params={{ courseId: course.id }} className="sr-btn">
              {p.last}
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            className="sr-round sr-map-button"
            onClick={() => setMap(true)}
            aria-label={p.map}
            aria-haspopup="dialog"
          >
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
