import { useState } from "react";
import { Check, X } from "lucide-react";

/**
 * A real Anatomy question from the bank, working as it does in a session: pick, submit, and the
 * explanation opens. In English in both languages, as students see it.
 */
const STEM =
  "A soccer player is struck on the front of his lower leg and feels severe, sharp pain over the shin. Which feature best explains it?";
const OPTIONS = [
  { key: "A", text: "Blood supply entering at the posterior border" },
  { key: "B", text: "Nerve entrapment in the sulcus malleolaris" },
  { key: "C", text: "Thick muscular fascia over the lateral surface" },
  { key: "D", text: "Absence of muscle covering the medial surface and anterior border" },
];
const RIGHT = "D";
const WHY =
  "The anterior border and medial surface of the tibia have no muscle over them, so a direct blow reaches the periosteum, which is rich in nerves.";

export function LiveQuestion() {
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <div className="fp-q" dir="ltr" lang="en">
      <p className="fp-q-top">Anatomy</p>
      <p id="fp-q-stem" className="fp-q-stem">
        {STEM}
      </p>
      <div role="group" aria-labelledby="fp-q-stem" className="fp-q-options">
        {OPTIONS.map((o) => {
          const right = done && o.key === RIGHT;
          const wrong = done && o.key === picked && o.key !== RIGHT;
          return (
            <button
              key={o.key}
              type="button"
              disabled={done}
              aria-pressed={picked === o.key}
              data-state={
                right ? "right" : wrong ? "wrong" : picked === o.key ? "picked" : undefined
              }
              onClick={() => setPicked(o.key)}
            >
              <span>
                {right ? (
                  <Check size={16} strokeWidth={3} aria-label="Correct" />
                ) : wrong ? (
                  <X size={16} strokeWidth={3} aria-label="Wrong" />
                ) : (
                  o.key
                )}
              </span>
              {o.text}
            </button>
          );
        })}
      </div>
      <div role="status">
        {done && (
          <p className="fp-q-why">
            <b>{picked === RIGHT ? "Correct." : `The answer is ${RIGHT}.`}</b> {WHY}
          </p>
        )}
      </div>
      <button
        type="button"
        className="fp-q-submit"
        disabled={!picked && !done}
        onClick={() => {
          if (done) setPicked(null);
          setDone(!done);
        }}
      >
        {done ? "Try again" : "Submit answer"}
      </button>
    </div>
  );
}
