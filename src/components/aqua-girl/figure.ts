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
export type Water = {
  /** Her long wave, and the short one at the other side: joints in the page. */
  tail: Pt[];
  /** A thinner stream under it. */
  wisp: Pt[];
  lock: Pt[];
  /** How far her hair is behind her head. */
  lag: Pt;
  /** Seconds, and the loop's length, for waves that end where they began. */
  t: number;
  T: number;
  /** A ring running down from the crown: how strong, and how far it has gone (0..1). */
  ring: number;
  gone: number;
  /** 0..1 a drop growing under the bend of her long wave. */
  swell: number;
  /** The little jet on her crown: how high it stands, and whether its drop is on it (0..1). */
  jet: number;
  crown: number;
  /** Bubbles in her hair: x, y in her head's drawing, and their size. */
  bubbles: [number, number, number][];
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
  water: Water;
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

/** The joints of her hair at rest, in her head's drawing. */
export const REST = {
  tail: [
    [28, -24],
    [47, -4],
    [61, 19],
    [70, 44],
    [76, 69],
    [86, 92],
    [104, 106],
    [124, 102],
    [133, 86],
    [126, 73],
    [115, 76],
  ] as Pt[],
  wisp: [
    [58, 16],
    [68, 44],
    [72, 72],
    [75, 98],
    [84, 121],
    [98, 130],
  ] as Pt[],
  lock: [
    [-34, -20],
    [-46, 2],
    [-56, 24],
    [-68, 42],
    [-86, 48],
    [-98, 38],
    [-94, 27],
  ] as Pt[],
};

export function figure(S: Sheet, b: Stance, k = 1) {
  const pen = PEN * k,
    at = headAt(b.head),
    w = b.water,
    beat = (n: number) => (w.t / w.T) * TAU * n; // n whole waves in a loop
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

  /* ---------- her hair behind her: a round drop, and the waves that run off it ---------- */
  const back = at(-0.35),
    cap: Pt[] = [];
  const CROWN = 26;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU,
      top = Math.cos(a), // 1 at the crown
      side = Math.sin(a),
      far = Math.abs(a > Math.PI ? TAU - a : a) / Math.PI,
      gone = far - w.gone * 1.25;
    const r =
      68 +
      3 * side +
      1.5 * Math.sin(3 * a - beat(5)) +
      1.1 * Math.sin(5 * a + beat(7)) +
      w.ring * 7 * Math.sin(gone * CROWN) * Math.exp(-((gone / 0.2) ** 2)) +
      // the jet rises out of the crown
      w.jet * 17 * Math.exp(-((far / 0.05) ** 2)) +
      w.jet * 4 * Math.exp(-((far / 0.1) ** 2)) -
      (top < -0.35 ? 14 * smooth((-top - 0.35) / 0.65) : 0);
    const loose = 0.3 + 0.7 * smooth((0.6 - top) / 1.4);
    const p = back([side * r, -10 - top * r]);
    cap.push([p[0] + w.lag[0] * loose, p[1] + w.lag[1] * loose]);
  }
  const flow = (joints: Pt[], amp: number, waves: number) => {
    const line = through(joints, 6),
      n = line.length;
    return line.map((p, i): Pt => {
      const u = i / (n - 1),
        q = line[Math.max(0, i - 1)],
        r = line[Math.min(n - 1, i + 1)],
        l = dist(q, r) || 1,
        a = amp * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) * Math.sin(u * 7 - beat(waves));
      return [p[0] + ((r[1] - q[1]) / l) * a, p[1] - ((r[0] - q[0]) / l) * a];
    });
  };
  const tail = flow(w.tail, 3, 11),
    lock = flow(w.lock, 2.2, 11);
  // fuller where a wave passes; a drop gathers under the bend
  const TAIL = (u: number) =>
    (u < 0.55
      ? lerp(28, 11.5, smooth(u / 0.55) * 0.5 + (u / 0.55) * 0.5)
      : lerp(11.5, 2.4, (u - 0.55) / 0.45)) *
      (1 + 0.11 * Math.min(1, u * 3) * Math.sin(u * 15 - beat(13))) +
    3 * w.swell * Math.exp(-(((u - 0.62) / 0.08) ** 2));
  S.fill(tube(tail, TAIL), "blue");
  const wisp = flow(w.wisp, 2.4, 13);
  S.fill(
    tube(wisp, (u) => lerp(13, 2, u) * (1 + 0.12 * Math.sin(u * 12 - beat(15)))),
    "blue",
  );
  S.fill(
    tube(lock, (u) => lerp(27, 2.4, u ** 0.8)),
    "blue",
  );
  S.fill(cap, "blue");
  if (w.crown > 0.02) {
    const p = back([1.5 * Math.sin(beat(5)), -10 - 68 - 18 * w.jet - 8.5]);
    S.fill(drop(p, 8 * w.crown, b.head.roll * RAD), "blue");
  }
  // light running down the water, from the crown to the ends
  const over = (d: Pt[]): Pt[] =>
    d.map((p) => back(p)).map((p): Pt => [p[0] + w.lag[0] * 0.5, p[1] + w.lag[1] * 0.5]);
  const run = (path: Pt[], wide: number, from: number, n: number, size: number, id: number) => {
    const u = (((w.t / w.T) * n + from) % 1) * (1 + size) - size,
      a = clamp(u),
      z = clamp(u + size);
    S.id = id;
    if (z - a > 0.04)
      S.line(path, wide * k * Math.min(1, (z - a) / (size * 0.6)), 0, "sky", a, z, 0.2);
  };
  const aside = (line: Pt[], off: number) =>
    line.map((p, i): Pt => {
      const q = line[Math.max(0, i - 1)],
        r = line[Math.min(line.length - 1, i + 1)],
        l = dist(q, r) || 1,
        o = off * lerp(1, 0.1, i / (line.length - 1));
      return [p[0] + ((r[1] - q[1]) / l) * o, p[1] - ((r[0] - q[0]) / l) * o];
    });
  const longRun = through(
    [
      ...over([
        [26, -62],
        [50, -42],
      ]),
      ...aside(tail, 11).filter((_, i) => i > 8 && i % 5 === 0),
      tail[tail.length - 1],
    ],
    5,
  );
  const lowRun = through(
    [...over([[60, -14]]), ...aside(tail, -8).filter((_, i) => i > 14 && i % 5 === 0)],
    5,
  );
  const leftRun = through(
    [
      ...over([
        [-34, -56],
        [-56, -30],
      ]),
      ...aside(lock, -9).filter((_, i) => i > 9 && i % 5 === 0),
    ],
    5,
  );
  run(longRun, 4.2, 0, 5, 0.4, 900);
  run(longRun, 4.2, 0.5, 5, 0.3, 905);
  run(lowRun, 3.2, 0.3, 6, 0.36, 910);
  run(leftRun, 3.6, 0.2, 6, 0.42, 915);
  // bubbles rise through it
  w.bubbles.forEach(([x, y, r]) => {
    if (r < 0.4) return;
    const p = back([x, y]),
      c: Pt = [p[0] + w.lag[0] * 0.5, p[1] + w.lag[1] * 0.5];
    S.fill(disc(...c, r + 1.3 * k, r + 1.3 * k, 0, 14), "sky");
    S.fill(disc(...c, Math.max(0.3, r - 0.9 * k), Math.max(0.3, r - 0.9 * k), 0, 12), "blue");
  });
  // the shade inside, behind her neck
  S.fill(
    trace("M-46 18 C-44 44 -30 54 0 54 C30 54 46 44 48 18 C30 4 -30 4 -46 18").map(at(-0.1)),
    "deep",
  );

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

  /* ---------- her fringe: a wave that breaks over her forehead ---------- */
  const sway = (i: number) => 1.3 * Math.sin(beat(5) + i * 1.3);
  const front = at(0.75);
  const lagged = (p: Pt, y: number): Pt => {
    const loose = clamp((y + 60) / 90) * 0.6;
    return [p[0] + w.lag[0] * loose, p[1] + w.lag[1] * loose * 0.6];
  };
  const F = (d: Pt[]) => through(d, 6).map((p) => lagged(front(p), p[1]));
  // it pours: round where it hangs, hollow where it has let go
  const edge: Pt[] = [
    [-50, 16],
    [-47, 27 + sway(0)],
    [-41, 28 + sway(0)],
    [-37, 18 + sway(0)],
    [-34, 2],
    [-26, -10],
    [-17, -11 + sway(2)],
    [-9, -7 + sway(2)],
    [-1, -10 + sway(2)],
    [5, -21],
    [15, -28],
    [25, -22],
    [32, -9],
    [36, 6 + sway(4)],
    [40, 16 + sway(4)],
    [46, 16 + sway(4)],
    [50, 6],
  ];
  const roof: Pt[] = [
    [56, -10],
    [50, -36],
    [24, -58],
    [-16, -62],
    [-46, -42],
    [-56, -10],
  ];
  S.fill([...F(edge), ...roof.map((p) => lagged(front(p), p[1]))], "blue");
  S.id = 520;
  const glint = 0.06 * Math.sin(beat(3));
  S.line(
    F([
      [-51, -22],
      [-45, -40],
      [-31, -54],
      [-12, -61],
    ]),
    4.6 * k,
    0,
    "sky",
    0.08 + glint,
    0.78 + glint,
    0.3,
  );
  S.line(
    F([
      [14, -37],
      [0, -21],
      [-12, -17],
      [-27, -19],
      [-39, -4],
    ]),
    2.9 * k,
    0,
    "sky",
    0,
    0.9,
    0.2,
  );
  // a small white plus holds it
  const [cx, cy] = [36, -44];
  const plus = (d: Pt[]) => S.line(d.map(front), 5.6 * k, 0, "white", 0, 1, 1);
  plus([
    [cx - 7.5, cy + 0.6],
    [cx, cy],
    [cx + 7.5, cy - 0.6],
  ]);
  plus([
    [cx - 0.6, cy - 7.5],
    [cx, cy],
    [cx + 0.6, cy + 7.5],
  ]);

  for (const i of [0, 1] as const) if (b.hands[i].front) arm(i);
  return { bend: tail[Math.round(tail.length * 0.62)] };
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
