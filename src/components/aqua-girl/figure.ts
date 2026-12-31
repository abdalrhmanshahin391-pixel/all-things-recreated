// The water girl herself, from any pose: a small student in scrubs whose hair is water. Seen from
// the front her hair is AquaQBank's mark, a round drop with a tail, and her face is the space in it.
import {
  RAD,
  TAU,
  clamp,
  disc,
  dist,
  lerp,
  mix,
  rot,
  smooth,
  through,
  trace,
  type Pt,
  type Sheet,
} from "./pen.ts";
import { type Hair, type Wet } from "./hair.ts";
import { tube } from "./water.ts";

/** Her height standing, shoes to crown, in the drawing's units. */
export const TALL = 322;
export const TORSO = 74,
  HIP = 86,
  ARM = 37,
  LEG = 38;
const PEN = 4.1;

export type Pair = [number, number];
/** Where her head is: the root of her neck, its turn (degrees), and which way she faces (-1..1). */
export type Head = { x: number; y: number; roll: number; yaw: number; pitch: number };
export type Hand = {
  /** From the middle of her shoulders: outward and down. */
  at: Pt;
  /** 0 loose, 1 fingers spread. */
  open: number;
  /** Degrees the hand turns from the way her forearm points. */
  turn: number;
  /** Her elbow tucked in under her hand, 0..1, as when she holds her chin. */
  tuck?: number;
  /** In front of her face and hair. */
  front?: boolean;
};
export type Face = {
  look: Pair;
  lid: number;
  /** Eyes closed in a smile. */
  joy: number;
  brow: Pair;
  frown: number;
  blush: number;
  puff: number;
  wide: number;
  /** open 0..1, w width, lift smile, o a round mouth. */
  mouth: { open: number; w: number; lift: number; o: number };
};
export type Stance = {
  hip: Pt;
  lean: number;
  stretch: number;
  breath: number;
  feet: [Pt, Pt];
  hang: number;
  hands: [Hand, Hand];
  hem: number;
  steth: number;
  head: Head;
  face: Face;
  hair: Hair;
  wet: Omit<Wet, "at" | "k">;
};

/** Her head's own drawing: x, y from the middle of her face; z is depth, 0 her ears, 1 her face. */
export function headAt(h: Head) {
  return (z: number) =>
    ([x, y]: Pt): Pt => {
      const [u, v] = rot(
        x * (1 - 0.05 * Math.abs(h.yaw) * z) + h.yaw * 10 * z,
        y - 52 + h.pitch * 8 * z,
        h.roll * RAD,
      );
      return [h.x + u, h.y + v];
    };
}
/** Where her neck is for a hip and a lean: her head hangs on it. */
export const neckOf = (hip: Pt, lean: number, stretch: number, breath: number): Pt => {
  const [u, v] = rot(0, -(TORSO + 5) * stretch, lean * RAD);
  return [hip[0] + u, hip[1] + v - breath];
};

export function figure(S: Sheet, b: Stance, k = 1) {
  const pen = PEN * k,
    at = headAt(b.head),
    wet: Wet = { ...b.wet, at, k };
  const up = (x: number, y: number, f = 1): Pt => {
    const [u, v] = rot(x, y * b.stretch, b.lean * RAD * f);
    return [b.hip[0] + u, b.hip[1] + v];
  };
  const Q = (x: number, y: number): Pt => {
    const p = up(x, y - TORSO);
    return [p[0], p[1] - b.breath];
  };
  /** A limb: one ink skin round all its parts, then the parts themselves. */
  const skin = (parts: Pt[][], inner: Pt[][]) => {
    for (const p of parts) S.fill(p, "ink");
    for (const p of inner) S.fill(p, "bg");
  };

  /* ---------- her hair behind her, and the drop over it ---------- */
  b.hair.back(S, wet);
  if (wet.crown > 0.02) {
    const [x, y] = b.hair.drop;
    S.fill(
      drop(at(-0.35)([x, y - 18 * (wet.jet - 0.24)]), 7.6 * wet.crown, b.head.roll * RAD),
      "blue",
    );
  }

  /* ---------- legs and shoes ---------- */
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1,
      A = b.feet[i],
      H = up(s * 13, -4, 0.4),
      far = dist(H, A) || 1,
      d = Math.min(far, LEG * 2 - 0.5),
      bend = Math.sqrt(LEG * LEG - (d * d) / 4) * lerp(0.22, 0.9, clamp((66 - d) / 22)),
      n: Pt = [((A[1] - H[1]) / far) * s, (-(A[0] - H[0]) / far) * s],
      K: Pt = [(H[0] + A[0]) / 2 + n[0] * bend, (H[1] + A[1]) / 2 + n[1] * bend];
    S.id = 100 + 20 * i;
    const F = ([x, y]: Pt): Pt => {
      const [u, v] = rot(s * x, y, s * b.hang * 32 * RAD);
      return [A[0] + u, A[1] + v];
    };
    const ankle = tube([mix(K, A, 0.7), F([0, 2])], () => 7.5);
    const ankle2 = tube([mix(K, A, 0.7), F([0, 2])], () => 7.5, -3.4);
    const shoe = through(
      [
        [-11, 1],
        [-12, 9],
        [-10.5, 14],
        [4, 14.6],
        [18, 14.4],
        [23.5, 12],
        [23, 5.5],
        [14, 0],
        [6, -5],
        [-8, -5],
        [-11, 1],
      ],
      5,
    );
    skin([ankle], [ankle2]);
    S.fill(shoe.map(F), "bg");
    S.line(shoe.map(F), 3.9 * k);
    S.line([F([-10, 9.4]), F([6, 9.8]), F([22, 9.4])], 3 * k, 0, "blue");
    // wide scrub trousers
    const end = mix(K, A, 0.86);
    const trouser = through([up(s * 13, -14, 0.5), H, K, end], 5),
      wide = (u: number) => lerp(15.5, 12.5, u) + 1.6 * u * u;
    S.fill(tube(trouser, wide, 1.8 * k), "ink");
    S.fill(tube(trouser, wide, -1.8 * k), "cloth");
    S.line(
      [
        [end[0] - 12.5, end[1] + 7.5],
        [end[0], end[1] + 9],
        [end[0] + 12.5, end[1] + 7.5],
      ],
      2.4 * k,
      0,
      "seam",
    );
  }

  /* ---------- neck and scrub top ---------- */
  S.id = 200;
  const throat = [b.head.x, b.head.y] as Pt,
    neck: Pt[] = [mix(throat, at(0)([0, 40]), 0.6), Q(0, 6)];
  skin([tube(neck, () => 10)], [tube(neck, () => 10, -3.6)]);
  const side = (s: number): Pt[] => [
    Q(s * 12, -1),
    Q(s * 24, 4),
    Q(s * 27, 20),
    up(s * 26.5, -38),
    up(s * 29, -14),
    up(s * (31 + b.hem), 4 - b.hem * 0.5),
  ];
  S.fill(
    [...through(side(-1), 5), up(-14, 7), up(0, 8), up(14, 7), ...through(side(1), 5).reverse()],
    "cloth",
  );
  for (const s of [-1, 1]) S.line(through(side(s), 6), 3.8 * k);
  S.line(
    through(
      [
        up(-31 - b.hem, 4 - b.hem * 0.5),
        up(-14, 7),
        up(0, 8),
        up(14, 7),
        up(31 + b.hem, 4 - b.hem * 0.5),
      ],
      6,
    ),
    3.7 * k,
  );
  const V: Pt[] = [Q(-11, -4), Q(-6, 9), Q(0, 20), Q(6, 9), Q(11, -4)];
  S.fill([...V, Q(0, -8)], "bg");
  S.line([V[0], V[1], V[2]], 2.6 * k, 0, "ink");
  S.line([V[2], V[3], V[4]], 2.6 * k, 0, "ink");
  // the hem, a pocket, her stethoscope

  S.line([Q(9, 40), Q(9, 54), Q(21, 53), Q(21, 39), Q(9, 40)], 2.1 * k, 0, "seam");
  const sw = b.steth,
    hangs = through([Q(-14, -3), Q(-17, 14), Q(-11 + sw * 0.5, 34), Q(-6 + sw, 46)], 6),
    other = through(
      [Q(14, -3), Q(15, 10), Q(9 + sw * 0.4, 28), Q(-4 + sw * 0.8, 38), Q(-6 + sw, 46)],
      6,
    );
  S.line(hangs, 4 * k, 0, "tube", 0, 1, 1);
  S.line(other, 4 * k, 0, "tube", 0, 1, 1);
  S.fill(disc(...Q(-6 + sw, 51), 7.4), "tube");
  S.fill(disc(...Q(-6 + sw, 51), 3.4), "bg");

  /* ---------- arms: loose and round, one skin with the hand ---------- */
  const arm = (i: 0 | 1) => {
    const s = i ? 1 : -1,
      h = b.hands[i],
      P = Q(s * 23, 11),
      W0 = Q(s * h.at[0], h.at[1]),
      far = dist(P, W0) || 1,
      d = clamp(far, 8, ARM * 2 - 0.4),
      W = mix(P, W0, d / far),
      dir: Pt = [(W0[0] - P[0]) / far, (W0[1] - P[1]) / far],
      n: Pt = [dir[1], -dir[0]],
      // elbows hang down and out
      pole = n[0] * s * 0.62 + n[1] * 0.78,
      bend =
        Math.min(Math.sqrt(ARM * ARM - (d * d) / 4), 26 + d * 0.25) *
        Math.sign(pole) *
        smooth(Math.abs(pole) * 2.6),
      E = mix(
        [(P[0] + W[0]) / 2 + n[0] * bend, (P[1] + W[1]) / 2 + n[1] * bend],
        Q(s * 27, 44),
        h.tuck ?? 0,
      );
    const line = through([P, mix(P, E, 0.55), mix(mix(P, W, 0.5), E, 0.9), mix(E, W, 0.45), W], 6),
      R = (u: number) => lerp(8.6, 6.6, u);
    const g = Math.atan2(W[1] - E[1], W[0] - E[0]) + h.turn * RAD * s,
      M = (x: number, y: number): Pt => {
        const [u, v] = rot(x, y * s, g);
        return [W[0] + u, W[1] + v];
      };
    const o = h.open;
    const fingers = [-24, 0, 23].map((a, j) => {
      const len = [13, 15, 12.5][j] * lerp(0.5, 1, o),
        c = Math.cos(a * o * RAD),
        q = Math.sin(a * o * RAD),
        root = M(8 + 2 * c, (j - 1) * lerp(4, 5.4, o));
      return [root, M(8 + 2 * c + c * len, (j - 1) * lerp(4, 5.4, o) + q * len)];
    });
    const ta = lerp(-34, -82, o) * RAD,
      tl = lerp(8, 12, o),
      thumb = [M(4, -4), M(4 + Math.cos(ta) * tl, -4 + Math.sin(ta) * tl)];
    const palm = M(7, 0),
      f = lerp(5, 4.7, o),
      out = 1.7 * k,
      cut = -1.7 * k;
    const shape = (grow: number) => [
      tube(line, R, grow),
      disc(palm[0], palm[1], 9 + grow),
      ...fingers.map((l) => tube(l, () => f, grow)),
      tube(thumb, () => 4.5, grow),
    ];
    skin(shape(out), shape(cut));
    // a short wide sleeve
    const cut2 = through([Q(s * 17, 9), P, mix(P, line[12], 0.86)], 5);
    S.fill(
      tube(cut2, (u) => lerp(10, 12.4, u), 1.9 * k),
      "ink",
    );
    // it grows out of her shoulder: no line where it leaves the top
    S.fill(
      tube(
        through([Q(s * 9, 13), ...cut2.filter((_, q) => q % 4 === 2)], 4),
        (u) => lerp(8, 12.4, u ** 0.6),
        -1.9 * k,
      ),
      "cloth",
    );
    const a = cut2[cut2.length - 1],
      z = cut2[cut2.length - 3],
      l = dist(a, z) || 1,
      nx = (a[1] - z[1]) / l,
      ny = -(a[0] - z[0]) / l,
      on = 6;
    S.id = 340 + 10 * i;
    S.line(
      [-1, 0, 1].map((q): Pt => [
        a[0] + nx * q * 9.4 + ((a[0] - z[0]) / l) * (on + (q ? 0 : 1.6)),
        a[1] + ny * q * 9.4 + ((a[1] - z[1]) / l) * (on + (q ? 0 : 1.6)),
      ]),
      2.1 * k,
      0,
      "seam",
    );
  };
  for (const i of [0, 1] as const) if (!b.hands[i].front) arm(i);

  /* ---------- her face ---------- */
  const f = b.face;
  S.id = 400;
  const puff = f.puff * 5;
  const jaw = trace(
    `M-43 -20 C${-47 - puff} 2 ${-45 - puff} 24 ${-31 - puff * 0.6} 36 C-20 45 -9 48 0 48 C9 48 20 45 ${31 + puff * 0.6} 36 C${45 + puff} 24 ${47 + puff} 2 43 -20`,
    4,
  ).map(at(0.35));
  S.fill([...jaw, at(0.35)([20, -44]), at(0.35)([-20, -44])], "bg");
  S.line(jaw, pen);
  eyes(S, f, at(1), k);
  S.id = 460;
  S.line(trace("M1 13 C-1.6 16 -0.6 18.6 2.6 17.8", 1.5).map(at(1.25)), 2.9 * k);
  mouth(S, f.mouth, at(1), k);

  b.hair.front(S, wet);

  for (const i of [0, 1] as const) if (b.hands[i].front) arm(i);
}

/** A drop of water, its point up; `a` turns it. */
export function drop([x, y]: Pt, r: number, a = 0, long = 1.75): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 26; i++) {
    const g = (i / 26) * TAU,
      up = Math.max(0, -Math.cos(g)) ** 3, // the pointed side
      [u, v] = rot(Math.sin(g) * r * (1 - 0.62 * up), Math.cos(g) * r * (1 + (long - 1) * up), a);
    out.push([x + u, y + v]);
  }
  return out;
}

function eyes(S: Sheet, f: Face, at: (p: Pt) => Pt, k: number) {
  [-19.5, 19.5].forEach((ex, i) => {
    const s = i ? 1 : -1,
      ey = 6;
    S.id = 410 + 12 * i;
    const lift = f.brow[i];
    S.line(
      (
        [
          [ex - 8 * s, -8 + f.frown * 4],
          [ex, -10.5],
          [ex + 8.5 * s, -8 - f.frown * 2],
        ] as Pt[]
      )
        .map(([x, y]): Pt => [x, y - lift])
        .map(at),
      2.9 * k,
    );
    for (const q of f.blush > 0.03 ? [0] : [])
      S.add(
        poly2(disc(ex + 9 * s + q, 21, 7.2, 3.9, 0, 16).map(at)),
        "sky",
        0.55 * clamp(f.blush),
        true,
      );
    if (f.joy > 0.5) {
      const h = 9 * smooth((f.joy - 0.5) * 2);
      S.line(
        trace(
          `M${ex - 8.5} ${ey + 3} C${ex - 5} ${ey + 3 - h} ${ex + 5} ${ey + 3 - h} ${ex + 8.5} ${ey + 3}`,
          2,
        ).map(at),
        4 * k,
      );
      return;
    }
    const x = ex + f.look[0] * 5.5,
      y = ey + f.look[1] * 4.5,
      shut = clamp(f.lid),
      rx = 6 * (1 + 0.1 * f.wide),
      ry = 8.8 * (1 + 0.14 * f.wide) * (1 - 0.92 * shut);
    if (shut > 0.8) {
      S.line(
        trace(
          `M${ex - 8} ${ey + 2} C${ex - 4} ${ey + 5.5} ${ex + 4} ${ey + 5.5} ${ex + 8} ${ey + 2}`,
          2,
        ).map(at),
        3.6 * k,
      );
      return;
    }
    S.fill(disc(x, y + 2 * shut, rx, ry, 0, 20).map(at), "ink");
    // one lash, like the end of a pen stroke
    S.line(
      (
        [
          [ex + 5.6 * s, ey - 5 + 5 * shut],
          [ex + 9 * s, ey - 7 + 6 * shut],
          [ex + 10.5 * s, ey - 8.6 + 7 * shut],
        ] as Pt[]
      ).map(at),
      2.5 * k,
    );
    if (shut < 0.45) S.fill(disc(x + 2.1, y - 3.2, 2.3, 2.7, 0, 12).map(at), "white");
  });
}
const poly2 = (p: Pt[]) =>
  "M" + p.map((q) => `${Math.round(q[0] * 10) / 10} ${Math.round(q[1] * 10) / 10}`).join("L") + "Z";

function mouth(S: Sheet, m: Face["mouth"], at: (p: Pt) => Pt, k: number) {
  S.id = 480;
  const cy = 28;
  if (m.o > 0.08) {
    S.fill(disc(1, cy, 2.2 + 3.2 * m.o, 2.4 + 4.2 * m.o, 0, 18).map(at), "ink");
    return;
  }
  const w = 10 * m.w,
    y = cy - 1.6 * m.lift;
  if (m.open < 0.1) {
    S.line(
      trace(
        `M${-w} ${y} C${-w * 0.45} ${cy + 4.4 * m.lift} ${w * 0.45} ${cy + 4.4 * m.lift} ${w} ${y - 0.8}`,
        2,
      ).map(at),
      3.3 * k,
    );
    return;
  }
  const dn = 4 + 15 * m.open;
  const lip = trace(
    `M${-w} ${y} C${-w * 0.4} ${cy + 1.4} ${w * 0.4} ${cy + 1.4} ${w} ${y} C${w * 0.85} ${cy + dn} ${-w * 0.85} ${cy + dn} ${-w} ${y}`,
    2,
  ).map(at);
  S.fill(lip, "ink");
  S.line(lip, 2.6 * k);
  if (m.open > 0.35) S.fill(disc(0, cy + dn * 0.62, w * 0.42, dn * 0.17, 0, 14).map(at), "sky");
}
