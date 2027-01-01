import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import "@/components/auth/drawing.css";

const SVG = "http://www.w3.org/2000/svg";
const BOX = "0 0 640 560";
/** The heart moves about five litres a minute, which is all of the blood: one trip takes a minute. */
const TRIP = 60_000;
/** When a drawing is finished, in milliseconds. */
const DRAWN = 4800;

/**
 * A drawing of the sign-in screens and the home page (/public/sign-in). It draws itself once when its screen opens, line by
 * line, and then moves a little: the timing is in the file, the movements are in drawing.css. Each group of
 * the file becomes a picture of its own, laid over the others, so that a beating heart is not painted
 * again at every beat. For anyone who asked for less motion it is simply there.
 */
export function Drawing({ name, alt }: { name: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const file = `/sign-in/${name}.svg`;
  preload(file, { as: "fetch", crossOrigin: "anonymous" });

  useEffect(() => {
    const art = box.current;
    if (!art) return;
    let gone = false;
    // if the file can't be fetched, the page is as it was without it
    fetch(file)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(file))))
      .then(
        (text) => {
          if (gone) return;
          const drawn = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
          art.replaceChildren(
            ...Array.from(drawn.children, (layer) => {
              const svg = document.createElementNS(SVG, "svg");
              svg.setAttribute("viewBox", BOX);
              svg.setAttribute("class", `au-${layer.getAttribute("class")}`);
              svg.append(...Array.from(layer.childNodes, (n) => document.importNode(n, true)));
              return svg;
            }),
          );
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          sendCells(art);
          count(art);
        },
        () => undefined,
      );
    // while something is being written, what goes on beside it slows down
    const pace = (e: FocusEvent) => {
      const writing = e.type === "focusin" && (e.target as Element).matches(".au-input");
      for (const a of art.getAnimations?.({ subtree: true }) ?? []) {
        if (a.effect?.getTiming().iterations === Infinity) a.updatePlaybackRate(writing ? 0.4 : 1);
      }
    };
    document.addEventListener("focusin", pace);
    document.addEventListener("focusout", pace);
    return () => {
      gone = true;
      document.removeEventListener("focusin", pace);
      document.removeEventListener("focusout", pace);
      art.replaceChildren();
    };
  }, [file]);

  return <div ref={box} className="au-art" role="img" aria-label={alt} />;
}

/** The blood cells of the heart leave where they were drawn and go round their line, red out, blue home. */
function sendCells(art: Element) {
  const way = art.querySelector<SVGPathElement>(".way");
  if (!way) return;
  const steps = 240;
  const long = way.getTotalLength();
  const points = Array.from({ length: steps }, (_, i) =>
    way.getPointAtLength((long * (i + 0.5)) / steps),
  );
  const ramp = (from: number, to: number, at: number) =>
    Math.min(1, Math.max(0, (at - from) / (to - from)));
  const timing = { duration: TRIP, iterations: Infinity, delay: DRAWN };

  for (const cell of art.querySelectorAll<SVGGElement>(".cell")) {
    const first = Math.round(Number(cell.dataset.at) * steps - 0.5);
    const home = points[first];
    const round = Array.from({ length: steps + 1 }, (_, i) => (first + i) % steps);
    cell.animate(
      round.map((i) => ({
        transform: `translate(${points[i].x - home.x}px, ${points[i].y - home.y}px)`,
        // inside the heart it is out of sight, on its way from the end of the line to its beginning
        opacity: Math.min(ramp(1, 6, i), ramp(steps - 2, steps - 6, i)),
      })),
      timing,
    );
    const blue = round.map((i) => ramp(0.53, 0.68, i / steps));
    cell.querySelector(".red")?.animate({ opacity: blue.map((b) => 1 - b) }, timing);
    cell.querySelector(".blue")?.animate({ opacity: blue }, timing);
  }
}

/** The bones of the hand are counted and the ridges of the finger are read: each takes on a colour in turn. */
function count(art: Element) {
  const light = { "au-bones": "#5f91f7", "au-ridges": "#123a96" };
  for (const [layer, colour] of Object.entries(light)) {
    for (const part of art.querySelectorAll<SVGElement>(`.${layer} [data-turn]`)) {
      const turn = Number(part.dataset.turn);
      if (!turn && layer === "au-bones") continue; // the forearm is not one of the 27
      const fill = part.getAttribute("fill") ?? "";
      part.animate(
        [
          { fill, offset: 0 },
          { fill: colour, offset: 0.025 },
          { fill, offset: 0.09 },
          { fill, offset: 1 },
        ],
        { duration: 9000, iterations: Infinity, delay: DRAWN + turn * 120 },
      );
    }
  }
}
