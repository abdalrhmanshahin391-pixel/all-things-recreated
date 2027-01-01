import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { ChemText } from "@/components/ChemText";
import { ExplanationPanel, type CapturePayload } from "@/components/ExplanationPanel";
import { ArabicToggle } from "@/components/quiz/ArabicToggle";
import { QuestionImage } from "@/components/quiz/QuestionImage";
import { ReportQuestionModal } from "@/components/ReportQuestionModal";
import { ROOM } from "@/components/study/room/copy";
import type { RoomLang } from "@/components/study/room/parts";
import type { RoomQuestion } from "@/components/study/room/questions";
import { useQuestionTranslation } from "@/hooks/useQuestionTranslation";
import { remapExplanationLetters } from "@/lib/question-format";

/** One question as it is solved, and later as it is looked back at. */
export function QuestionBody({
  q,
  lang,
  courseId,
  chosen,
  shown,
  onChoose,
  onNote,
  tools,
}: {
  q: RoomQuestion;
  lang: RoomLang;
  courseId: string;
  chosen: string[];
  /** The answer and its explanation are on screen. */
  shown: boolean;
  onChoose?: (optionId: string) => void;
  onNote: (q: RoomQuestion, note: CapturePayload) => void;
  tools?: ReactNode;
}) {
  const c = ROOM[lang];
  const [inArabic, setInArabic] = useState(false);
  const translated = useQuestionTranslation(q.id, inArabic);
  const t = inArabic ? translated.data : null;
  const right = q.options.filter((o) => o.right);
  const correct =
    chosen.length === right.length &&
    right.every((o) => chosen.includes(o.id)) &&
    chosen.length > 0;
  const explanation = t?.explanation
    ? remapExplanationLetters(t.explanation, q.options)
    : q.explanation;
  // The question goes the way it is written, whatever language the page is in.
  const words =
    t || /[\u0600-\u06FF]/.test(q.stem)
      ? ({ dir: "rtl", lang: "ar" } as const)
      : ({ dir: "ltr", lang: "en" } as const);

  return (
    <article>
      <div className="sr-q-tools">
        {tools}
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
      </div>
      {q.image && (
        <div className="sr-q-photo">
          <QuestionImage path={q.image} />
        </div>
      )}
      {(q.stem.trim() || !q.image) && (
        <div className="sr-stem" {...words}>
          <ChemText text={t?.stem ?? q.stem} />
        </div>
      )}
      {q.multiple && !shown && <p className="sr-q-hint">{c.play.several}</p>}
      <div className="sr-options" role="group" {...words}>
        {q.options.map((o) => {
          const picked = chosen.includes(o.id);
          const state = shown
            ? o.right
              ? "right"
              : picked
                ? "wrong"
                : undefined
            : picked
              ? "picked"
              : undefined;
          return (
            <button
              key={o.id}
              type="button"
              className="sr-option"
              data-state={state}
              aria-pressed={picked}
              disabled={shown || !onChoose}
              onClick={() => onChoose?.(o.id)}
            >
              <span>
                {state === "right" ? (
                  <Check size={17} strokeWidth={3} aria-label={c.result.right} />
                ) : state === "wrong" ? (
                  <X size={17} strokeWidth={3} aria-label={c.result.wrong} />
                ) : (
                  o.label
                )}
              </span>
              <span>
                <ChemText text={t?.options[o.id] ?? o.text} />
              </span>
              {shown && picked && <small>{c.result.yours}</small>}
            </button>
          );
        })}
      </div>
      {shown && (
        <div className="sr-why" role="status">
          {chosen.length === 0 ? (
            <p>{c.result.noAnswer}</p>
          ) : correct ? (
            <p data-right="true">{c.play.correct}</p>
          ) : (
            <p data-right="false">{c.play.wrong(right.map((o) => o.label).join(", "))}</p>
          )}
          {explanation ? (
            <div {...words}>
              <ExplanationPanel explanation={explanation} onCapture={(n) => onNote(q, n)} />
            </div>
          ) : (
            <p className="sr-muted">{c.play.noExplanation}</p>
          )}
        </div>
      )}
    </article>
  );
}
