// Puts the water girl's pictures into an <svg> and keeps her time.
import { BOX, STILL, waterGirl } from "./film.ts";
import { type HairKind } from "./hair.ts";
import { clamp, type Fill, type Layer } from "./pen.ts";

export const PAINT: Record<Fill, string> = {
  ink: "#121117",
  bg: "#ffffff",
  white: "#ffffff",
  blue: "#2b6df0",
  sky: "#9dbdff",
  deep: "#1f55c8",
  cloth: "#dce7ff",
  seam: "#7d9ff0",
  tube: "#2b6df0",
  mist: "#cfdfff",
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

/** Plays her in an <svg>. Returns what stops her. */
export function play(svg: SVGSVGElement, hair?: HairKind): () => void {
  const paint = painter(svg);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the smaller she is, the fuller her pen
  const scale = (svg.clientHeight || 160) / BOX[3];
  const film = waterGirl(clamp(0.44 / scale, 1, 1.45), hair);
  if (still) {
    paint(film.scene(STILL));
    return () => svg.replaceChildren();
  }
  let clock = 0,
    last = 0,
    request = 0,
    cost = 3;
  const draw = () =>
    paint(
      film.scene(Math.max(0, clock - DRAW_IN), Math.floor(clock * 6) % 5, clamp(clock / DRAW_IN)),
    );
  draw();
  const tick = (now: number) => {
    request = requestAnimationFrame(tick);
    const step = last ? now - last : 0;
    // a slow device draws half the pictures at the same speed: the page comes first
    if (last && step < (cost > 7 ? 30 : 12)) return;
    last = now;
    clock += Math.min(step, 100) / 1000;
    const from = performance.now();
    draw();
    cost += (performance.now() - from - cost) * 0.08;
  };
  const watch = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(request);
    last = 0;
    if (entry.isIntersecting) request = requestAnimationFrame(tick);
  });
  watch.observe(svg);
  return () => {
    watch.disconnect();
    cancelAnimationFrame(request);
    svg.replaceChildren();
  };
}
