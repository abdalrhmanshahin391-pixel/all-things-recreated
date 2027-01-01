import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, ChevronDown, Flag } from "lucide-react";
import { ChemText } from "@/components/ChemText";
import { ExplanationPanel, type CapturePayload } from "@/components/ExplanationPanel";
import { ProtectedContent } from "@/components/protect/ProtectedContent";
import { ArabicToggle } from "@/components/quiz/ArabicToggle";
import { QuestionImage } from "@/components/quiz/QuestionImage";
import { ReportQuestionModal } from "@/components/ReportQuestionModal";
import { ROOM } from "@/components/study/room/copy";
import type { RoomGroup, RoomTopic } from "@/components/study/room/CourseView";
import { READ as c } from "@/components/study/room/menu-copy";
import { Arrow } from "@/components/study/room/parts";
import type { RoomQuestion } from "@/components/study/room/questions";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { useQuestionTranslation } from "@/hooks/useQuestionTranslation";
import { remapExplanationLetters } from "@/lib/question-format";
import "@/components/study/room/read.css";

/** This many questions are put on the page at once; the next ones follow as the end comes near. */
const STEP = 20;

/**
 * Read with answers: a past paper that came back marked, one topic at a time. The answers can be
 * covered, as with a card held over the page, and uncovered one by one.
 */
export function ReadView({
  course,
  groups,
  kept,
  topic,
  questions,
  failed,
  flags,
  covered,
  canEdit,
  onTopic,
  onCover,
  onFlag,
  onNote,
  onRetry,
}: {
  course: { id: string; title: string };
  groups: RoomGroup[];
  /** Topics kept for the course challenge until the student plays or ignores it. */
  kept: Set<string>;
  topic: RoomTopic | null;
  /** Undefined while they are being read. */
  questions?: RoomQuestion[];
  failed: boolean;
  flags: Set<string>;
  covered: boolean;
  /** An admin, or a QBank member who may edit this course. */
  canEdit: boolean;
  onTopic: (id: string) => void;
  onCover: (covered: boolean) => void;
  onFlag: (questionId: string) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
  onRetry: () => void;
}) {
  const list = groups.flatMap((g) => g.topics).filter((t) => t.questions > 0 && !kept.has(t.id));
  const at = topic ? list.findIndex((t) => t.id === topic.id) : -1;
  const [before, after] = [list[at - 1], at >= 0 ? list[at + 1] : undefined];
  const shownGroups = groups
    .map((g) => ({ ...g, topics: g.topics.filter((t) => t.questions > 0) }))
    .filter((g) => g.topics.length > 0);

  return (
    <>
      <div className="sr-head rd-head">
        <div>
          <h1>{c.title}</h1>
          <p>{c.text}</p>
        </div>
      </div>
      {!topic ? (
        <p className="sr-empty">{c.noTopics}</p>
      ) : (
        <div className="rd">
          <div className="rd-rail">
            <div className="rd-bar">
              <label className="sr-field rd-pick">
                <span className="sr-only">{c.topics}</span>
                <select value={topic.id} onChange={(e) => onTopic(e.target.value)}>
                  {shownGroups.map((g) => (
                    <optgroup key={g.id} label={g.name}>
                      {g.topics.map((t) => (
                        <option key={t.id} value={t.id} disabled={kept.has(t.id)}>
                          {t.name} ({t.questions})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="rd-cover">
                <input
                  type="checkbox"
                  role="switch"
                  checked={covered}
                  onChange={(e) => onCover(e.target.checked)}
                />
                {c.cover}
              </label>
            </div>

            <nav className="rd-topics" aria-label={c.topics}>
              {shownGroups.map((g) => (
                <div key={g.id}>
                  {shownGroups.length > 1 && (
                    <h3>
                      <bdi>{g.name}</bdi>
                    </h3>
                  )}
                  <ul>
                    {g.topics.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          aria-current={t.id === topic.id ? "true" : undefined}
                          disabled={kept.has(t.id)}
                          title={kept.has(t.id) ? c.challenge : undefined}
                          onClick={() => onTopic(t.id)}
                        >
                          <bdi>{t.name}</bdi>
                          <em>{t.questions}</em>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="rd-paper">
            <div className="rd-topic">
              <h2>
                <bdi>{topic.name}</bdi>
                {topic.label && <small className="sr-tag">{topic.label}</small>}
              </h2>
              <p>
                {at >= 0 && list.length > 1 && <span>{c.topicOf(at + 1, list.length)}</span>}
                <span>{c.questions(topic.questions)}</span>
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
                  >
                    {c.edit}
                  </Link>
                )}
              </p>
            </div>
            {failed ? (
              <div className="rd-none" role="alert">
                <p>{c.failed}</p>
                <button type="button" className="sr-btn" onClick={onRetry}>
                  {c.retry}
                </button>
              </div>
            ) : !questions ? (
              <RoomBlank />
            ) : questions.length === 0 ? (
              <div className="rd-none">
                <p>{c.empty}</p>
              </div>
            ) : (
              <Paper
                key={topic.id}
                course={course}
                questions={questions}
                flags={flags}
                covered={covered}
                onFlag={onFlag}
                onNote={onNote}
              />
            )}

            <div className="rd-end">
              {before && (
                <button type="button" className="sr-link" onClick={() => onTopic(before.id)}>
                  <ArrowLeft size={18} strokeWidth={2.4} aria-hidden="true" className="sr-turn" />
                  {c.previous}
                </button>
              )}
              <Link
                to="/courses/$courseId/new"
                params={{ courseId: course.id }}
                search={{ topics: topic.id }}
                className="sr-btn sr-btn-quiet"
              >
                {c.practise}
              </Link>
              {after && (
                <button type="button" className="sr-btn" onClick={() => onTopic(after.id)}>
                  {c.next}
                  <Arrow />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <p className="sr-legal">{ROOM.en.legal}</p>
    </>
  );
}

function Paper({
  course,
  questions,
  flags,
  covered,
  onFlag,
  onNote,
}: {
  course: { id: string };
  questions: RoomQuestion[];
  flags: Set<string>;
  covered: boolean;
  onFlag: (questionId: string) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
}) {
  const [upTo, setUpTo] = useState(STEP);
  const end = useRef<HTMLDivElement>(null);
  const more = upTo < questions.length;
  useEffect(() => {
    const el = end.current;
    if (!el || !more) return;
    const near = new IntersectionObserver(
      (seen) => seen.some((x) => x.isIntersecting) && setUpTo((n) => n + STEP),
      { rootMargin: "1200px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, [more, upTo]);
  return (
    // One wrapper for the whole paper, so its agreement is asked once and not in every question.
    <ProtectedContent context="quiz" scope="card" consentScope={`course:${course.id}`}>
      <ol className="rd-list">
        {questions.slice(0, upTo).map((q, i) => (
          <Question
            // Covering the page again covers what was uncovered one by one.
            key={`${q.id}:${covered}`}
            q={q}
            n={i + 1}
            courseId={course.id}
            flagged={flags.has(q.id)}
            covered={covered}
            onFlag={onFlag}
            onNote={onNote}
          />
        ))}
      </ol>
      {more && <div ref={end} aria-hidden="true" style={{ height: 200 }} />}
    </ProtectedContent>
  );
}

function Question({
  q,
  n,
  courseId,
  flagged,
  covered,
  onFlag,
  onNote,
}: {
  q: RoomQuestion;
  n: number;
  courseId: string;
  flagged: boolean;
  covered: boolean;
  onFlag: (questionId: string) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
}) {
  const [open, setOpen] = useState(!covered);
  const [why, setWhy] = useState(false);
  const [inArabic, setInArabic] = useState(false);
  const translated = useQuestionTranslation(q.id, inArabic);
  const t = inArabic ? translated.data : null;
  const explanation = t?.explanation
    ? remapExplanationLetters(t.explanation, q.options)
    : q.explanation;
  // The question goes the way it is written, whatever language the page is in.
  const words =
    t || /[\u0600-\u06FF]/.test(q.stem)
      ? ({ dir: "rtl", lang: "ar" } as const)
      : ({ dir: "ltr", lang: "en" } as const);
  const p = ROOM.en.play;
  return (
    <li className="rd-q">
      <span className="rd-n" aria-hidden="true">
        {n}
      </span>
      <article aria-label={`${n}`}>
        {q.image && (
          <div className="sr-q-photo">
            <QuestionImage path={q.image} />
          </div>
        )}
        {(q.stem.trim() || !q.image) && (
          <div className="rd-stem" {...words}>
            <ChemText text={t?.stem ?? q.stem} />
          </div>
        )}
        {q.multiple && <p className="rd-hint">{c.several}</p>}
        <ul className="rd-options" {...words}>
          {q.options.map((o) => (
            <li key={o.id} data-right={open && o.right ? "" : undefined}>
              <b>{o.label}</b>
              <span>
                <ChemText text={t?.options[o.id] ?? o.text} />
              </span>
              {open && o.right && <Check size={20} strokeWidth={3} aria-label={c.marked} />}
            </li>
          ))}
        </ul>
        <div className="rd-tools">
          {!open ? (
            <button type="button" className="rd-main" onClick={() => setOpen(true)}>
              {c.answer}
            </button>
          ) : explanation ? (
            <button
              type="button"
              className="rd-main"
              aria-expanded={why}
              onClick={() => setWhy((v) => !v)}
            >
              {why ? c.hide : c.explain}
              <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          ) : (
            <span>{c.noExplanation}</span>
          )}
          <span className="rd-side">
            <button
              type="button"
              className="sr-tool"
              aria-pressed={flagged}
              onClick={() => onFlag(q.id)}
            >
              <Flag size={16} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
              {flagged ? p.flagged : p.flag}
            </button>
            <ArabicToggle
              on={inArabic}
              onToggle={() => setInArabic((v) => !v)}
              loading={translated.loading}
              error={translated.error}
            />
            <ReportQuestionModal
              questionId={q.id}
              questionStem={q.stem}
              source="course"
              sourceContext={courseId}
            />
          </span>
        </div>
        {open && why && explanation && (
          <div className="rd-why" {...words}>
            <ExplanationPanel explanation={explanation} onCapture={(note) => onNote(q, note)} />
          </div>
        )}
      </article>
    </li>
  );
}
