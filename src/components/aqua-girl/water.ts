// Water that hangs from her head: strands that are pulled along, swing past and settle. Each strand
// is worked out once for the whole loop, a few times round so that its end meets its beginning.
import { clamp, dist, lerp, mod, type Pt } from "./pen.ts";

export type Strand = (t: number) => Pt[];
/** Where the strand would rest at a moment, joint by joint; the first joint is fixed to her head. */
export type Rest = (t: number) => Pt[];

export function strand(
  T: number,
  rest: Rest,
  { hold = 90, slack = 0.42, drag = 3.2, weight = 260 } = {},
): Strand {
  const HZ = 120,
    N = Math.round(T * HZ),
    h = 1 / HZ,
    first = rest(0),
    n = first.length,
    lens = first.map((p, i) => (i ? dist(p, first[i - 1]) : 0)),
    out = new Float32Array((N + 1) * n * 2);
  const at = first.map((p): Pt => [...p]),
    was = first.map((p): Pt => [...p]);
  for (let step = 0; step <= 3 * N; step++) {
    const goal = rest(mod(step * h, T));
    at[0] = [...goal[0]];
    for (let i = 1; i < n; i++) {
      // near the head the water holds its shape, towards the tip it is loose
      const k = hold * slack ** ((i - 1) / 2.2),
        fall = weight * (i / n);
      for (const a of [0, 1] as const) {
        const v = (at[i][a] - was[i][a]) / h,
          pull =
            (goal[i][a] - at[i][a]) * k * 2.4 - v * drag * (1 + 0.6 / i) + (a ? fall * 0.12 : 0);
        was[i][a] = at[i][a];
        at[i][a] += v * h + pull * h * h;
      }
    }
    for (let round = 0; round < 6; round++)
      for (let i = 1; i < n; i++) {
        const p = at[i - 1],
          q = at[i],
          d = dist(p, q) || 1e-6,
          // water stretches a little when it is thrown
          want = clamp(d, lens[i] * 0.94, lens[i] * 1.1),
          k = (d - want) / d,
          share = i === 1 ? 0 : 0.5;
        const dx = (q[0] - p[0]) * k,
          dy = (q[1] - p[1]) * k;
        p[0] += dx * share;
        p[1] += dy * share;
        q[0] -= dx * (1 - share);
        q[1] -= dy * (1 - share);
      }
    if (step >= 2 * N)
      at.forEach((p, i) => {
        out[((step - 2 * N) * n + i) * 2] = p[0];
        out[((step - 2 * N) * n + i) * 2 + 1] = p[1];
      });
  }
  return (t) => {
    const f = mod(t, T) * HZ,
      i = Math.min(N - 1, Math.floor(f)),
      k = f - i;
    return first.map((_, j): Pt => [
      lerp(out[(i * n + j) * 2], out[((i + 1) * n + j) * 2], k),
      lerp(out[(i * n + j) * 2 + 1], out[((i + 1) * n + j) * 2 + 1], k),
    ]);
  };
}

/** A round-ended tube along a run of points, with its own radius at each. */
export function tube(spine: Pt[], r: (u: number) => number, grow = 0): Pt[] {
  const n = spine.length,
    left: Pt[] = [],
    right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = spine[Math.max(0, i - 1)],
      q = spine[Math.min(n - 1, i + 1)],
      l = dist(p, q) || 1e-6,
      dx = (q[0] - p[0]) / l,
      dy = (q[1] - p[1]) / l,
      w = Math.max(0.05, r(i / (n - 1)) + grow);
    left.push([spine[i][0] + dy * w, spine[i][1] - dx * w]);
    right.push([spine[i][0] - dy * w, spine[i][1] + dx * w]);
    if (i === n - 1)
      for (let k = 1; k < 8; k++) cap(left, spine[i], dx, dy, w, -Math.PI / 2 + (k / 8) * Math.PI);
  }
  // the start's own round end
  const e = spine[0],
    s = spine[1] ?? e,
    l = dist(e, s) || 1,
    w = Math.max(0.05, r(0) + grow),
    start: Pt[] = [];
  for (let k = 1; k < 8; k++)
    cap(start, e, (e[0] - s[0]) / l, (e[1] - s[1]) / l, w, -Math.PI / 2 + (k / 8) * Math.PI);
  return [...left, ...right.reverse(), ...start];
}
function cap(out: Pt[], p: Pt, dx: number, dy: number, w: number, a: number) {
  const c = Math.cos(a),
    s = Math.sin(a);
  out.push([p[0] + (dx * c - dy * s) * w, p[1] + (dx * s + dy * c) * w]);
}
