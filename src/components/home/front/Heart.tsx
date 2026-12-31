import { useEffect, useRef, useState } from "react";
import {
  edgeAt,
  HEART,
  levelOf,
  loadDots,
  spread,
  type Share,
} from "@/components/home/front/heart-dots";

const NOW = "#2b6df0";
const BEFORE = "#9dbdff";
/** Room for one label, in the units of the drawing. */
const GAP = 172;

function stamp(r: number, color: string) {
  const el = document.createElement("canvas");
  el.width = el.height = Math.ceil(r * 2) + 2;
  const g = el.getContext("2d");
  if (g) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(el.width / 2, el.width / 2, r, 0, 7);
    g.fill();
  }
  return el;
}

/**
 * The heart, and beside it the years. A year lights as many dots as it has questions, over the paler
 * ones of the years before it. The picture is a plain image; only the lit dots are drawn here.
 */
export function Heart({
  shares,
  active,
  onPick,
  alt,
  label,
  countOf,
}: {
  shares: Share[];
  active: Share | null;
  onPick: (id: number) => void;
  alt: string;
  label: string;
  countOf: (n: number) => string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef({ from: 0, to: 0 });
  const [ready, setReady] = useState(false);
  const from = active?.from ?? 0;
  const to = active?.to ?? 0;

  useEffect(() => {
    let on = true;
    loadDots().then(
      () => on && setReady(true),
      () => {}, // Without the dots the drawing and the labels are still there.
    );
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!ready || !el) return;
    let frame = 0;
    let gone = false;
    let stop = () => {};
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = { ...shown.current };
    void loadDots().then((d) => {
      if (gone) return;
      const draw = () => {
        const scale = el.clientHeight / HEART.height;
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const w = Math.round(el.clientWidth * dpr);
        const h = Math.round(el.clientHeight * dpr);
        if (el.width !== w || el.height !== h) {
          el.width = w;
          el.height = h;
        }
        const g = el.getContext("2d");
        if (!g) return;
        const k = scale * dpr;
        g.clearRect(0, 0, w, h);
        const paint = (a: number, b: number, color: string) => {
          // A stamp for each size of dot: thousands of arcs in one path are slow to fill.
          const stamps = new Map<number, HTMLCanvasElement>();
          for (let i = Math.round(a); i < Math.round(b); i++) {
            const r = d.r[i]!;
            let dot = stamps.get(r);
            if (!dot) stamps.set(r, (dot = stamp(r * k * 1.18, color)));
            g.drawImage(dot, d.x[i]! * k - dot.width / 2, d.y[i]! * k - dot.height / 2);
          }
        };
        paint(0, shown.current.from, BEFORE);
        paint(shown.current.from, shown.current.to, NOW);
      };
      const t0 = performance.now();
      const step = (now: number) => {
        // A frame can carry a time from just before it was asked for.
        const t = still ? 1 : Math.min(1, Math.max(0, (now - t0) / 900));
        const ease = 1 - (1 - t) ** 3;
        shown.current = {
          from: start.from + (from - start.from) * ease,
          to: start.to + (to - start.to) * ease,
        };
        draw();
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      const size = new ResizeObserver(draw);
      size.observe(el);
      stop = () => size.disconnect();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      stop();
    };
  }, [ready, from, to]);

  const middle = shares.map((s) => levelOf((s.from + s.to) / 2));
  const places = spread(middle, GAP, HEART.height - GAP / 2);
  return (
    <div className="hp-heart">
      <div className="hp-plate">
        <img src={HEART.src} width={HEART.width} height={HEART.height} alt={alt} />
        <canvas ref={canvas} aria-hidden="true" />
        {shares.length > 0 && (
          <svg viewBox={`0 0 ${HEART.width} ${HEART.height}`} aria-hidden="true">
            {shares.map((s, i) => (
              <polyline
                key={s.id}
                data-on={s.id === active?.id ? "" : undefined}
                points={`${edgeAt(middle[i]!) + 22},${middle[i]} 1345,${middle[i]} 1425,${places[i]} 1465,${places[i]}`}
              />
            ))}
          </svg>
        )}
      </div>
      {shares.length > 0 && (
        <div className="hp-key" role="group" aria-label={label}>
          {shares.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === active?.id}
              style={{ "--at": `${(places[i]! / HEART.height) * 100}%` } as React.CSSProperties}
              onClick={() => onPick(s.id)}
              onPointerEnter={(e) => e.pointerType === "mouse" && onPick(s.id)}
            >
              <span>{s.name}</span>
              <strong dir="ltr">{countOf(s.to - s.from)}</strong>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
