import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useRise } from "@/components/home/use-rise";

const LINES = [
  "Explanations on every answer, not just a score",
  "Progress saved per subject so you always know what is left",
  "Lecture notes and past papers beside the questions",
];

/** The filled bubble of each row of the drawn answer sheet, two columns of eight. */
const SHEET = [
  [1, 3, 0, 2, 2, 1, 3, 0],
  [2, 0, 1, 3, 1, 0, 2, 3],
];
const LETTERS = ["A", "B", "C", "D"];

/** "Every question counts": an answer sheet that fills in, row by row, when you reach it. */
export function EveryQuestionSection() {
  const { ref, state } = useRise<HTMLDivElement>();
  return (
    <section className="aq-sec aq-sec-grey" dir="ltr" lang="en">
      <div ref={ref} data-rise={state} className="aq-wrap aq-row" data-flip>
        <div className="aq-copy">
          <p className="aq-label aq-rise">Real results</p>
          <h2 className="aq-h2 aq-rise">Every question counts.</h2>
          <p className="aq-lead aq-rise">
            Each question you answer builds on the last — closing gaps, sharpening recall and turning
            revision into steady, measurable progress before the exam.
          </p>
          <ul className="aq-ticks">
            {LINES.map((line) => (
              <li key={line} className="aq-rise">
                <span>
                  <Check size={15} strokeWidth={3} aria-hidden="true" />
                </span>
                {line}
              </li>
            ))}
          </ul>
          <Link to="/courses" className="aq-btn aq-rise">
            Start practising <ArrowRight size={18} strokeWidth={2.4} />
          </Link>
        </div>
        <div className="aq-media aq-rise" aria-hidden="true">
          <div className="aq-sheet">
            {SHEET.map((col, c) => (
              <div key={c}>
                {col.map((answer, r) => (
                  <p key={r}>
                    <span>{c * col.length + r + 1}</span>
                    {LETTERS.map((letter, i) => (
                      <i
                        key={letter}
                        data-on={i === answer || undefined}
                        style={{ "--n": c * col.length + r } as CSSProperties}
                      >
                        {letter}
                      </i>
                    ))}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
