import { useState } from "react";
import { Check, X, Lightbulb } from "lucide-react";

/**
 * The real sample question on the home page. Press an answer: a wrong one says to try again, the
 * right one turns green, as in the question bank, and opens its explanation.
 * The question and the explanation are the real Anatomy content that students see in a session.
 */
const OPTIONS: { key: string; text: string; correct?: boolean }[] = [
  { key: "A", text: "Blood supply entering at the posterior border" },
  { key: "B", text: "Nerve entrapment in the sulcus malleolaris" },
  { key: "C", text: "Thick muscular fascia over the lateral surface" },
  {
    key: "D",
    text: "Absence of muscle covering the medial surface and anterior border",
    correct: true,
  },
];

const EXPLANATION =
  "The anterior border and medial surface of the tibia have no muscle over them, so a direct blow reaches the periosteum, which is rich in nerves.";

export function QuestionDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  const choice = OPTIONS.find((o) => o.key === picked) ?? null;
  const right = !!choice?.correct;

  return (
    <div className="aq-frame">
      <div className="aq-q">
        <p className="aq-q-top">
          <span>Anatomy · Question 1</span>
          <span className="aq-q-try">Try it</span>
        </p>
        <p id="aq-q-stem" className="aq-q-stem">
          A soccer player is struck on the front of his lower leg and feels severe, sharp pain over
          the shin. Which feature best explains it?
        </p>
        <div role="group" aria-labelledby="aq-q-stem" className="aq-q-options">
          {OPTIONS.map((o) => {
            const on = picked === o.key;
            const state = on ? (o.correct ? "right" : "wrong") : undefined;
            return (
              <button
                key={o.key}
                type="button"
                className="aq-q-option"
                data-state={state}
                aria-pressed={on}
                onClick={() => setPicked(o.key)}
              >
                <span className="aq-q-letter">
                  {state === "right" ? (
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                  ) : state === "wrong" ? (
                    <X size={16} strokeWidth={3} aria-hidden="true" />
                  ) : (
                    o.key
                  )}
                </span>
                <span className="aq-q-text">{o.text}</span>
                {state && (
                  <span className="aq-q-verdict">
                    {state === "right" ? "Correct" : "Try again"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {right ? (
          <div className="aq-q-why">
            <Lightbulb size={20} strokeWidth={2} aria-hidden="true" />
            <p>{EXPLANATION}</p>
          </div>
        ) : (
          <p className="aq-q-hint">Pick an answer</p>
        )}
        <p className="sr-only" role="status">
          {choice ? (right ? `Correct. ${EXPLANATION}` : "Try again") : ""}
        </p>
      </div>
    </div>
  );
}
