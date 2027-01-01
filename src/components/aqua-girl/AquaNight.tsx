// The night before the exam: the water girl at her desk (night.ts), in front of her window. The room and
// the question are here from the first paint; she is fetched after it, and plays only while she is on
// the screen.
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { NIGHT_BOX } from "./box.ts";
import "./night.css";

/** What she is solving, in the language the exams are in. */
const QUESTIONS = [
  {
    ask: ["Which nerve supplies", "the diaphragm?"],
    options: ["Vagus", "Phrenic", "Accessory"],
    right: 1,
  },
  {
    ask: ["Which vitamin is low", "in scurvy?"],
    options: ["Vitamin A", "Vitamin K", "Vitamin C"],
    right: 2,
  },
];
const STARS = [
  [-176, -300, 1.6],
  [-108, -366, 1.3],
  [-60, -350, 1.8],
  [-10, -372, 1.3],
  [52, -334, 1.5],
  [66, -276, 1.2],
  [-184, -238, 1.3],
  [226, -372, 1.5],
  [150, -376, 1.2],
];
/** The books under tomorrow: title, x, width, colour. */
const BOOKS = [
  ["Anatomy", -186, 92, "#2b6df0"],
  ["Pathology", -180, 84, "#ffffff"],
  ["Physiology", -188, 88, "#121117"],
] as const;

/** The stylesheet of the page sets her size. */
export function AquaNight({ alt, className }: { alt: string; className?: string }) {
  const art = useRef<SVGSVGElement>(null);
  const [step, setStep] = useState(0);
  const [clock, setClock] = useState("3:00");
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | undefined;
    // if she can't be fetched, the room is there without her
    void Promise.all([import("./play.ts"), import("./night.ts")]).then(
      ([{ play }, { nightGirl, stepAt, clockAt, STILL }]) => {
        if (!gone && art.current)
          stop = play(art.current, {
            film: { make: nightGirl, tall: NIGHT_BOX[3], still: STILL },
            tell: (t) => {
              setStep(stepAt(t));
              setClock(clockAt(t));
            },
          });
      },
      () => undefined,
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  const which = step < 3 ? 0 : 1,
    { ask, options, right } = QUESTIONS[which],
    state = ["", "picked", "right"][step % 3];
  const frame = { viewBox: NIGHT_BOX.join(" "), "aria-hidden": true, focusable: false } as const;
  return (
    <div className={`an ${className ?? ""}`} role="img" aria-label={alt}>
      <svg {...frame}>
        <defs>
          <linearGradient id="an-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d1433" />
            <stop offset="1" stopColor="#24408f" />
          </linearGradient>
          <linearGradient id="an-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe7a3" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffe7a3" stopOpacity="0.25" />
          </linearGradient>
          <clipPath id="an-pane">
            <rect x={-194} y={-386} width={452} height={296} rx={20} />
          </clipPath>
        </defs>
        <g clipPath="url(#an-pane)">
          <rect x={-194} y={-386} width={452} height={296} fill="url(#an-sky)" />
          {STARS.map(([x, y, r], i) => (
            <circle
              key={i}
              className="an-star"
              style={{ animationDelay: `${-i * 0.7}s` }}
              cx={x}
              cy={y}
              r={r}
            />
          ))}
          <path className="an-moon" d="M-150 -362 A22 22 0 1 0 -131 -329 A18 18 0 0 1 -150 -362Z" />
          <path
            fill="#0d1433"
            d="M-194 -90 V-168 H-166 V-196 H-132 V-150 H-100 V-176 H-72 V-140 H60 V-158 H92 V-134 H118 V-182 H156 V-150 H186 V-172 H222 V-142 H258 V-90Z"
          />
          <path
            className="an-lit"
            d="M-158 -186h6v8h-6z M-146 -170h6v8h-6z M-90 -166h6v8h-6z M126 -172h6v8h-6z M140 -156h6v8h-6z M196 -162h6v8h-6z M208 -146h6v8h-6z"
          />
          <path className="an-bars" d="M34 -386 V-90 M-194 -236 H258" />
          <path d="M189 -168 L146 -92 H254 L225 -168Z" fill="url(#an-glow)" />
        </g>
        <rect className="an-frame" x={-194} y={-386} width={452} height={296} rx={20} />
      </svg>

      <svg ref={art} className="an-girl" {...frame} />

      <svg {...frame}>
        {/* the lamp */}
        <g className="an-line">
          <path d="M240 -108 L246 -160 L214 -186" fill="none" />
          <path
            d="M188 -166 C186 -186 200 -198 216 -192 C228 -187 230 -176 226 -164Z"
            fill="#2b6df0"
          />
          <path d="M222 -102 C222 -112 258 -112 258 -102Z" fill="#2b6df0" />
        </g>
        {/* the clock */}
        <rect className="an-line" x={112} y={-130} width={58} height={29} rx={7} fill="#121117" />
        <text className="an-clock" x={141} y={-115}>
          {clock}
        </text>
        {/* her laptop, from behind */}
        <rect className="an-line" x={-46} y={-154} width={92} height={55} rx={7} fill="#ffffff" />
        <g transform="translate(-20 -147)" color="#121117">
          <LogoMark size={40} />
        </g>
        {/* the books */}
        {BOOKS.map(([title, x, w, fill], i) => (
          <g key={title}>
            <rect
              className="an-line"
              x={x}
              y={-119 - i * 19}
              width={w}
              height={19}
              rx={3.5}
              fill={fill}
            />
            <text
              className="an-title"
              x={x + w / 2}
              y={-109 - i * 19}
              fill={fill === "#ffffff" ? "#121117" : "#ffffff"}
            >
              {title}
            </text>
          </g>
        ))}
        {/* the desk */}
        <rect className="an-line" x={-200} y={-100} width={464} height={18} rx={7} fill="#ffffff" />
        <path className="an-line" d="M-172 -82 V-60 M236 -82 V-60" />

        {/* the question on her screen */}
        <g key={which} className="an-card" data-state={state}>
          <path
            className="an-paper"
            d="M98 -360 H234 A14 14 0 0 1 248 -346 V-226 A14 14 0 0 1 234 -212 H98 A14 14 0 0 1 84 -226 V-240 L66 -222 L84 -262 V-346 A14 14 0 0 1 98 -360Z"
          />
          <text className="an-ask" x={98} y={-337}>
            {ask[0]}
          </text>
          <text className="an-ask" x={98} y={-320}>
            {ask[1]}
          </text>
          {options.map((option, i) => (
            <g key={option} className="an-option" data-hers={i === right || undefined}>
              <rect x={96} y={-307 + i * 29} width={140} height={24} rx={7} />
              <text x={107} y={-294.5 + i * 29}>
                {option}
              </text>
              {i === right && (
                <path className="an-tick" d={`M216 ${-295 + i * 29} l4.5 4.5 l8 -9`} />
              )}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
