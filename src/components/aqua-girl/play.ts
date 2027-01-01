// Puts the water girl's pictures into an <svg> and keeps her time.
import { BOX } from "./box.ts";
import { STILL, waterGirl, type WaterGirl } from "./film.ts";
import { clamp, type Fill, type Layer } from "./pen.ts";

export const PAINT: Record<Fill, string> = {
  ink: "#121117",
  // on the page itself, so light in the dark (theme.css)
  word: "var(--t-ink, #121117)",
  bg: "#ffffff",
  white: "#ffffff",
  blue: "#2b6df0",
  sky: "#9dbdff",
  deep: "#1f55c8",
  cloth: "#dce7ff",
  seam: "#7d9ff0",
  tube: "#2b6df0",
  mist: "#cfdfff",
  red: "#e5533d",
  rose: "#ffc9bf",
};
/** Seconds she takes to draw herself in. */
const DRAW_IN = 1.1;
const NS = "http://www.w3.org/2000/svg";

/** Puts layers on the page, touching only what changed since the last picture. */
export function painter(parent: SVGElement) {
  const nodes: { path: SVGPathElement; d: string; fill: string; o: number }[] = [];
  return (layers: Layer[]) => {
    layers.forEach((layer, k) => {
      let node = nodes[k];
      if (!node) {
        const path = parent.appendChild(document.createElementNS(NS, "path"));
        node = nodes[k] = { path, d: "", fill: "", o: 1 };
      }
      if (node.d !== layer.d) node.path.setAttribute("d", (node.d = layer.d));
      const fill = PAINT[layer.fill];
      if (node.fill !== fill) node.path.setAttribute("fill", (node.fill = fill));
      if (node.o !== layer.o) node.path.setAttribute("opacity", String((node.o = layer.o)));
    });
    for (let k = layers.length; k < nodes.length; k++)
      if (nodes[k].d) nodes[k].path.setAttribute("d", (nodes[k].d = ""));
  };
}

export type Play = {
  /** The second of her round she starts from (film.ts lists them); 0 draws her in and she waves. */
  from?: number;
  /** She stands still in this second of her round and nothing moves. */
  still?: number;
  /** Another film than her own thirteen seconds: how it is made, its frame's height, its still. */
  film?: { make: (thick: number) => WaterGirl; tall: number; still: number };
  /** Told the second of her round at every picture. */
  tell?: (t: number) => void;
};

/** Plays her in an <svg>. Returns what stops her and clears it. */
export function play(
  svg: SVGSVGElement,
  { from = 0, still, film: other, tell }: Play = {},
): () => void {
  const paint = painter(svg);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the smaller she is, the fuller her pen
  const scale = (svg.clientHeight || 160) / (other?.tall ?? BOX[3]);
  const film = (other?.make ?? waterGirl)(clamp(0.44 / scale, 1, 1.45));
  if (calm || still !== undefined) {
    paint(film.scene(still ?? (from || (other?.still ?? STILL))));
    return () => svg.replaceChildren();
  }
  let clock = 0,
    last = 0,
    request = 0,
    cost = 3;
  const draw = () => {
    const t = from + Math.max(0, clock - DRAW_IN);
    tell?.(t);
    paint(film.scene(t, Math.floor(clock * 6) % 5, clamp(clock / DRAW_IN)));
  };
  draw();
  const tick = (now: number) => {
    request = requestAnimationFrame(tick);
    const step = last ? now - last : 0;
    // a slow device draws half the pictures at the same speed: the page comes first
    if (last && step < (cost > 7 ? 30 : 12)) return;
    last = now;
    clock += Math.min(step, 100) / 1000;
    const begun = performance.now();
    draw();
    cost += (performance.now() - begun - cost) * 0.08;
  };
  // she plays only while she is on the screen, and goes on from where she was
  const watch = new IntersectionObserver((entries) => {
    cancelAnimationFrame(request);
    last = 0;
    if (entries[entries.length - 1].isIntersecting) request = requestAnimationFrame(tick);
  });
  watch.observe(svg);
  return () => {
    watch.disconnect();
    cancelAnimationFrame(request);
    svg.replaceChildren();
  };
}
