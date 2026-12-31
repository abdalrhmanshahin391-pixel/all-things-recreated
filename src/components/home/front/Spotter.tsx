import { useState } from "react";
import { Check, X } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { HEART, LAD } from "@/components/home/front/heart-dots";

/** Where each letter stands beside the drawing, and the point its line leads to. */
const MARKS = [
  { key: "A", at: [-95, 470], to: [440, 540] },
  { key: "B", at: [1375, 620], to: [880, 660] },
  { key: "C", at: [1375, 1240], to: [858, 1240] },
  { key: "D", at: [-95, 1330], to: [372, 1330] },
] as const;
const RIGHT = "C";

/**
 * One question asked the way the anatomy room asks it: letters on a specimen. The right letter fills
 * its artery like dye in an angiogram. Every letter has its own explanation.
 */
export function Spotter() {
  const { lang } = useLang();
  const c = COPY[lang].spotter;
  const [picked, setPicked] = useState<keyof typeof c.why | null>(null);
  const right = picked === RIGHT;
  return (
    <section className="fp-night hp-spot" aria-labelledby="hp-spot-title">
      <div className="fp-wrap hp-spot-in">
        <div className="hp-spot-words">
          <h2 id="hp-spot-title">{c.question}</h2>
          <div role="status">
            {picked ? (
              <>
                <p className="hp-spot-verdict" data-right={right ? "" : undefined}>
                  <span>
                    {right ? (
                      <Check size={18} strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <X size={18} strokeWidth={3} aria-hidden="true" />
                    )}
                  </span>
                  {c.why[picked].name}
                </p>
                <p className="hp-spot-why">{c.why[picked].text}</p>
              </>
            ) : (
              <p className="hp-spot-why">{c.ask}</p>
            )}
          </div>
          {right && <p className="hp-spot-last">{c.last}</p>}
        </div>
        <div className="hp-spot-plate" data-right={right ? "" : undefined}>
          <div className="hp-spot-heart" role="img" aria-label={c.heart} />
          <svg viewBox={`0 0 ${HEART.width} ${HEART.height}`} aria-hidden="true">
            <defs>
              <mask
                id="hp-dye"
                maskUnits="userSpaceOnUse"
                x="700"
                y="900"
                width="500"
                height="1100"
              >
                <path className="hp-dye" d={LAD.axis} pathLength={1} />
              </mask>
            </defs>
            <path className="hp-lad" d={LAD.shape} mask="url(#hp-dye)" />
            {MARKS.map((m) => (
              <g key={m.key} data-on={picked === m.key ? "" : undefined}>
                <line x1={m.at[0]} y1={m.at[1]} x2={m.to[0]} y2={m.to[1]} />
                <circle cx={m.to[0]} cy={m.to[1]} r="9" />
              </g>
            ))}
          </svg>
          <div role="group" aria-labelledby="hp-spot-title">
            {MARKS.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={picked === m.key}
                data-state={picked !== m.key ? undefined : right ? "right" : "wrong"}
                style={{
                  left: `${(m.at[0] / HEART.width) * 100}%`,
                  top: `${(m.at[1] / HEART.height) * 100}%`,
                }}
                onClick={() => setPicked(m.key)}
              >
                {m.key}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
