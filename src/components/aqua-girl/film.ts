// Thirteen seconds of the water girl. She waves; the drop on her crown jumps off and hangs in the air
// as a question; she thinks, blows on it, and it runs into a tick; the tick melts, falls back on her
// head, and her hair rings like a pond. All of it is worked out for a moment t and ends where it began.
import { HIP, drop, figure, headAt, neckOf, type Face, type Head } from "./figure.ts";
import { HAIR, type HairKind, type Spot } from "./hair.ts";
import {
  TAU,
  bump,
  clamp,
  disc,
  lerp,
  mix,
  mod,
  rot,
  sheet,
  smooth,
  span,
  trace,
  type Layer,
  type Pt,
  type Sheet,
} from "./pen.ts";
import { speed, spring, track, type Curve, type Key } from "./time.ts";
import { strand, tube } from "./water.ts";

/** Seconds of one round. */
export const T = 13;
/** The moment that stands for her when nothing may move. */
export const STILL = 1.5;
/** Her picture's frame: x, y, width, height, with her shoes standing on y = 0. */
export const BOX = [-168, -398, 362, 412] as const;
/** How much of that height is her, shoes to drop; the rest is room to hop and splash. */
export const TALL_SHARE = 0.8;

const WAVES: Pair2 = [0.75, 2.5],
  LEAPS = 3.6,
  HANGS = 4.15,
  THINKS: Pair2 = [4.6, 6.4],
  BLOWS: Pair2 = [6.95, 7.5],
  TURNS = 7.22,
  HOPS = 8.0,
  LANDS = 8.46,
  MELTS = 9.35,
  FALLS = 9.62,
  PLOP = 10.15;
type Pair2 = [number, number];
/** Where the question hangs. */
const AIR: Pt = [122, -236];
const FALL = 900;

/* ---------- a drop that becomes a question, and a tick ---------- */
type Glyph = { line: Pt[]; r: number[]; dot: [number, number, number] };
const N = 26;
/** N points at even steps along a run. */
function even(p: Pt[]): Pt[] {
  const at = [0];
  for (let i = 1; i < p.length; i++)
    at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return Array.from({ length: N }, (_, j) => {
    const s = (j / (N - 1)) * at[at.length - 1];
    let i = 1;
    while (i < p.length - 1 && at[i] < s) i++;
    return mix(p[i - 1], p[i], clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1)));
  });
}
const DROP: Glyph = {
  line: even([
    [0, -17],
    [0, 2],
  ]),
  r: Array.from({ length: N }, (_, i) => 0.6 + 10 * (i / (N - 1))),
  dot: [0, 2, 0.1],
};
const ASK: Glyph = {
  line: even(trace("M-15 -16 C-15 -34 15 -36 15 -15 C15 -3 0 -4 0 11", 2)),
  r: Array.from({ length: N }, (_, i) => 5.2 + 1.1 * Math.sin((i / (N - 1)) * Math.PI)),
  dot: [0, 27, 6.4],
};
const TICK: Glyph = {
  line: even([
    [-19, 1],
    [-6, 15],
    [21, -19],
  ]),
  r: Array.from({ length: N }, (_, i) => 5.6 + 0.9 * Math.sin((i / (N - 1)) * Math.PI)),
  dot: [-6, 15, 1],
};
function blend(a: Glyph, b: Glyph, k: number): Glyph {
  return {
    line: a.line.map((p, i) => mix(p, b.line[i], k)),
    r: a.r.map((r, i) => Math.max(0.4, lerp(r, b.r[i], k))),
    dot: [0, 1, 2].map((i) => lerp(a.dot[i], b.dot[i], k)) as Glyph["dot"],
  };
}
function glyph(S: Sheet, g: Glyph, [x, y]: Pt, turn: number, wob: number, k: number, size = 1) {
  const place = ([u, v]: Pt): Pt => {
    const [a, b] = rot(u * size * (1 + wob), v * size * (1 - wob), turn);
    return [x + a, y + b];
  };
  const fat = 0.8 * (k - 1) + 0.4;
  S.fill(
    tube(g.line.map(place), (u) => g.r[Math.round(u * (N - 1))] * size + fat),
    "blue",
  );
  if (g.dot[2] > 1.5) S.fill(disc(...place([g.dot[0], g.dot[1]]), g.dot[2] + fat), "blue");
  // light on it
  S.id = 960;
  S.line(
    g.line.slice(3, 12).map(([u, v]): Pt => place([u - 1.6, v - 1.4])),
    2.2 * k,
    0,
    "sky",
    0,
    1,
    0.3,
  );
}

export type WaterGirl = {
  scene: (time: number, seed?: number, intro?: number) => Layer[];
};

/** thick: a fuller pen where she is drawn smaller. */
export function waterGirl(thick = 1, kind: HairKind = "bob"): WaterGirl {
  const k = thick,
    sp = (keys: Key[], hz: number, d: number): Curve => spring(T, track(T, keys), hz, d);

  /* ---------- how she carries herself ---------- */
  const crouch = sp(
    [
      [0, 0],
      [3.2, 0],
      [HOPS - 0.5, 0],
      [HOPS - 0.22, 1],
      [HOPS, -0.25],
      [LANDS - 0.03, 0],
      [LANDS + 0.1, 1],
      [LANDS + 0.42, 0],
      [PLOP - 0.02, 0],
      [PLOP + 0.1, 0.55],
      [PLOP + 0.5, 0],
    ],
    4.4,
    0.55,
  );
  const air = (t: number) => {
    const u = (t - HOPS) / (LANDS - HOPS);
    return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u);
  };
  const weight = sp(
    [
      [0, -3],
      [0.8, 4],
      [2.4, 4],
      [3.1, -2],
      [4.7, -5],
      [6.3, -5],
      [6.8, -7],
      [7.15, 3],
      [HOPS, 0],
      [9.2, 0],
      [PLOP, 0],
      [11, 3],
      [12.2, -3],
    ],
    1.5,
    0.7,
  );
  const lean = sp(
    [
      [0, 0],
      [0.9, -4],
      [2.3, -4],
      [3, 1],
      [4.7, -3],
      [6.3, -3],
      [6.85, -6],
      [7.1, 6],
      [7.6, 4],
      [HOPS, 0],
      [9.4, 0],
      [11, 2],
      [12, 0],
    ],
    1.9,
    0.55,
  );
  const roll = sp(
    [
      [0, 3],
      [0.8, -9],
      [1.5, -5],
      [2.1, -9],
      [2.7, 0],
      [3.3, -2],
      [4.3, 3],
      [4.8, 13],
      [5.7, 11],
      [6.3, 13],
      [6.85, -4],
      [7.15, 5],
      [HOPS, 0],
      [8.7, -7],
      [9.1, -5],
      [9.6, 2],
      [PLOP, 0],
      [10.95, 0],
      [11.1, 9],
      [11.26, -10],
      [11.42, 9],
      [11.58, -7],
      [11.75, 0],
      [12.4, 3],
    ],
    2.4,
    0.5,
  );
  const yaw = sp(
    [
      [0, 0],
      [0.8, -0.35],
      [2.4, -0.3],
      [3, 0],
      [3.9, 0.3],
      [4.4, 0.75],
      [6.4, 0.7],
      [6.9, 0.6],
      [7.6, 0.75],
      [8, 0.3],
      [8.8, 0.3],
      [9.5, 0.3],
      [9.9, 0],
      [12.5, 0],
    ],
    2.6,
    0.65,
  );
  const pitch = sp(
    [
      [0, 0],
      [3, 0],
      [3.3, 0.5],
      [LEAPS, -0.9],
      [4.2, -0.5],
      [5.2, -0.35],
      [6.8, -0.9],
      [7.1, -0.1],
      [7.7, -0.4],
      [HOPS + 0.1, -0.6],
      [LANDS + 0.1, 0.6],
      [9, -0.3],
      [9.8, -1],
      [PLOP, -0.4],
      [PLOP + 0.12, 1.3],
      [10.7, 0.2],
      [11.8, 0],
    ],
    3.2,
    0.55,
  );
  /* hands: [time, left out, left down, right out, right down] */
  const HANDS: [number, number, number, number, number][] = [
    [0, 35, 81, 34, 82],
    [0.5, 36, 80, 34, 82],
    [0.85, 66, -30, 36, 80],
    [2.35, 66, -30, 36, 80],
    [2.8, 38, 78, 34, 82],
    [3.7, 40, 76, 42, 76],
    [4.25, 38, 66, 74, -12],
    [4.65, 11, -3, 74, -10],
    [6.3, 11, -3, 72, -4],
    [6.75, 42, 62, 60, 42],
    [7.15, 38, 66, 52, 62],
    [HOPS - 0.4, 38, 72, 42, 72],
    [HOPS - 0.2, 52, 62, 52, 62],
    [HOPS + 0.12, 60, -46, 60, -44],
    [LANDS + 0.35, 66, -38, 66, -34],
    [9.1, 64, -34, 64, -32],
    [9.55, 42, 74, 42, 74],
    [PLOP + 0.1, 54, 56, 54, 56],
    [10.7, 38, 78, 38, 78],
    [11.2, 46, 70, 46, 70],
    [12, 35, 81, 34, 82],
  ];
  const hand = [1, 2, 3, 4].map((j) =>
    sp(
      HANDS.map((h): Key => [h[0], h[j]]),
      3.4,
      0.62,
    ),
  );
  const lookX = track(T, [
      [0, 0],
      [0.6, 0],
      [0.75, -0.4],
      [2.4, -0.3],
      [2.6, 0],
      [3.7, 0],
      [3.9, 0.7],
      [4.2, 1],
      [6.5, 1],
      [7.6, 1],
      [8.1, 0.3],
      [9.2, 0.6],
      [9.75, 0.6],
      [PLOP, 0],
      [12.9, 0],
    ]),
    lookY = track(T, [
      [0, 0],
      [3.1, 0],
      [3.25, -1],
      [4, -1],
      [4.2, -0.6],
      [5.1, -0.6],
      [5.3, -0.9],
      [6.5, -0.6],
      [8, -0.4],
      [9.2, -0.7],
      [9.9, -1],
      [PLOP, -1],
      [PLOP + 0.6, 0],
    ]);
  const browL = sp(
      [
        [0, 0],
        [0.8, 3],
        [2.4, 1],
        [3.2, 5],
        [4.4, 4],
        [4.8, 0.5],
        [6.3, 0.5],
        [6.8, 3],
        [7.5, 5],
        [9, 3],
        [9.8, 6],
        [PLOP + 0.1, -2],
        [10.6, 2],
        [12, 0],
      ],
      4,
      0.6,
    ),
    browR = sp(
      [
        [0, 0],
        [0.8, 3],
        [2.4, 1],
        [3.2, 5],
        [4.4, 4],
        [4.8, 6],
        [6.3, 6],
        [6.8, 3],
        [7.5, 5],
        [9, 3],
        [9.8, 6],
        [PLOP + 0.1, -2],
        [10.6, 2],
        [12, 0],
      ],
      4,
      0.6,
    );
  const grin = sp(
    [
      [0, 0],
      [0.7, 0],
      [0.95, 0.85],
      [2.2, 0.7],
      [2.6, 0],
      [3.5, 0],
      [3.7, 0.35],
      [4.3, 0.2],
      [4.6, 0],
      [7.6, 0],
      [7.85, 0.9],
      [9.1, 0.8],
      [9.5, 0.2],
      [PLOP, 0.1],
      [10.5, 0],
      [10.7, 0.9],
      [11.6, 0.6],
      [12, 0],
    ],
    5,
    0.7,
  );
  const jet = sp(
    [
      [0, 0.24],
      [3.1, 0.24],
      [3.3, -0.15],
      [LEAPS, 1.5],
      [LEAPS + 0.25, -0.35],
      [4.3, 0.05],
      [9.5, 0.05],
      [PLOP - 0.02, 0.05],
      [PLOP + 0.06, -1.1],
      [PLOP + 0.42, 1.25],
      [PLOP + 0.8, 0.1],
      [11.6, 0.24],
    ],
    3.6,
    0.42,
  );

  /* ---------- the parts that hang on the rest ---------- */
  const hipAt = (t: number): Pt => [
    weight(t),
    -HIP + 26 * clamp(crouch(t), -0.4, 1.2) - 36 * air(t),
  ];
  const stretch = (t: number) => 1 - 0.045 * clamp(crouch(t), -1, 1) + 0.03 * air(t);
  const breath = (t: number) => 0.9 * Math.sin((t / T) * TAU * 4) + 2.2 * span(t, 6.6, 6.98, 0.25);
  const headOf = (t: number): Head => {
    const [x, y] = neckOf(hipAt(t), lean(t), stretch(t), breath(t));
    return { x, y, roll: roll(t) + lean(t) * 0.6, yaw: yaw(t), pitch: pitch(t) };
  };
  const hair = HAIR[kind],
    strands = Object.entries(hair.strands).map(
      ([name, { rest, ...loose }]) =>
        [name, strand(T, (t) => rest.map(headAt(headOf(t))(-0.35)), loose)] as const,
    );
  /** Where a place on her hair is at a moment. */
  const spot = (s: Spot, t: number): Pt =>
    "head" in s
      ? headAt(headOf(t))(-0.35)(s.head)
      : strands.find(([name]) => name === s.strand)![1](t)[s.joint];
  const crownAt = (t: number) => headAt(headOf(t))(-0.35)([0, -60]);
  const lagX = spring(
      T,
      (t) => clamp(-speed((u) => crownAt(u)[0], t, 0.02) * 0.035, -11, 11),
      2.6,
      0.3,
    ),
    lagY = spring(T, (t) => clamp(-speed((u) => headOf(u).y, t, 0.02) * 0.03, -12, 12), 2.8, 0.3),
    // the water in her hair stays level while her head tips
    slosh = spring(
      T,
      (t) => clamp(-headOf(t).roll / 19 - speed((u) => crownAt(u)[0], t, 0.02) * 0.0035, -1.3, 1.3),
      1.5,
      0.16,
    ),
    hem = spring(T, (t) => clamp(speed((u) => hipAt(u)[1], t, 0.02) * 0.012, -3, 5), 3, 0.35),
    steth = spring(
      T,
      (t) => clamp(-speed((u) => hipAt(u)[0] - lean(u) * 1.4, t, 0.02) * 0.12, -7, 7),
      1.7,
      0.2,
    );

  /* ---------- water that leaves her ---------- */
  type Bead = { t: number; at: Pt; v: Pt; r: number; lands: boolean };
  const beads: Bead[] = [];
  const throws = (t: number, at: Pt, list: [number, number, number][]) =>
    list.forEach(([vx, vy, r]) => beads.push({ t, at, v: [vx, vy], r, lands: false }));
  const DRIPS = [0.35, 5.5, 12.35];
  for (const t of DRIPS) beads.push({ t, at: spot(hair.drip, t), v: [0, 10], r: 4.2, lands: true });
  // and small ones all the time: it is water
  for (let i = 0; i < 14; i++) {
    const t = (i / 14) * T + 0.2;
    beads.push({
      t,
      at: spot(hair.tips[i % 2], t),
      v: [(i % 2 ? 1 : -1) * (12 + 9 * (i % 3)), -24 - 10 * (i % 4)],
      r: 2.7 + 0.35 * (i % 3),
      lands: false,
    });
  }
  const crownUp = crownAt(LEAPS);
  throws(
    LEAPS + 0.02,
    [crownUp[0], crownUp[1] - 22],
    [
      [-60, -170, 3],
      [44, -130, 2.5],
    ],
  );
  throws(TURNS + 0.12, AIR, [
    [90, -190, 3.2],
    [130, -60, 2.6],
    [40, -230, 2.4],
    [110, 40, 2.8],
  ]);
  const wet = crownAt(PLOP);
  throws(
    PLOP + 0.02,
    [wet[0], wet[1] - 12],
    [
      [-150, -210, 3.6],
      [-85, -280, 4.2],
      [-20, -320, 3],
      [70, -290, 4],
      [140, -220, 3.4],
    ],
  );
  // she lands, and later shakes her head: the ends of her hair let drops go
  const [leftTip, rightTip] = hair.tips;
  throws(LANDS + 0.12, spot(leftTip, LANDS + 0.12), [
    [-60, -190, 3.2],
    [-110, -130, 2.6],
  ]);
  throws(LANDS + 0.12, spot(rightTip, LANDS + 0.12), [
    [60, -190, 3.4],
    [110, -130, 2.8],
  ]);
  throws(11.2, spot(rightTip, 11.2), [
    [120, -160, 3],
    [70, -220, 2.6],
  ]);
  throws(11.36, spot(leftTip, 11.36), [
    [-130, -150, 3],
    [-80, -210, 2.6],
  ]);

  const glyphAt = (t: number): Pt => {
    const bob = 3 * Math.sin((t - HANGS) * 2.6) * span(t, HANGS, MELTS, 0.4);
    if (t < HANGS) {
      const u = clamp((t - LEAPS) / (HANGS - LEAPS)),
        a = headAt(headOf(LEAPS))(-0.35)([hair.drop[0], hair.drop[1] - 18 * (jet(LEAPS) - 0.24)]);
      return [
        lerp(a[0], AIR[0], smooth(u) * 0.4 + u * 0.6),
        lerp(a[1], AIR[1], u) - 4 * 40 * u * (1 - u),
      ];
    }
    if (t < FALLS) return [AIR[0] + 5 * span(t, BLOWS[0], BLOWS[1], 0.2), AIR[1] + bob];
    const u = clamp((t - FALLS) / (PLOP - FALLS)),
      z = crownAt(PLOP);
    return [lerp(AIR[0], z[0], u), lerp(AIR[1], z[1] - 4, u) - 4 * 62 * u * (1 - u)];
  };
  const toAsk = spring(
      T,
      track(T, [
        [0, 0],
        [HANGS - 0.12, 0],
        [HANGS + 0.16, 1],
        [MELTS + 1.5, 1],
        [MELTS + 2, 0],
      ]),
      3,
      0.42,
    ),
    toTick = spring(
      T,
      track(T, [
        [0, 0],
        [TURNS, 0],
        [TURNS + 0.16, 1],
        [MELTS + 1.5, 1],
        [MELTS + 2, 0],
      ]),
      3.2,
      0.45,
    ),
    toDrop = track(T, [
      [0, 0],
      [MELTS, 0],
      [MELTS + 0.26, 1],
      [MELTS + 1.5, 1],
      [MELTS + 2, 0],
    ]);

  function scene(time: number, seed = 0, intro = 1): Layer[] {
    const t = mod(time, T),
      S = sheet(seed, intro, 0.35),
      down = clamp(crouch(t), -0.4, 1.2),
      off = air(t),
      hip = hipAt(t),
      at = headOf(t),
      wave = span(t, WAVES[0] + 0.2, WAVES[1] - 0.25, 0.15) * Math.sin(t * TAU * 2),
      cheer = span(t, LANDS + 0.1, 9.05, 0.12) * Math.sin(t * TAU * 2.3);
    const blink = Math.max(
        ...[0.25, 2.68, 3.1, 4.5, 5.25, 6.6, 7.62, 9.45, 11.9, 12.55].map((a) => bump(t, a, 0.18)),
      ),
      shut = Math.max(
        blink,
        span(t, PLOP - 0.05, PLOP + 0.42, 0.06),
        0.35 * span(t, BLOWS[0], BLOWS[1], 0.1),
      ),
      joy = Math.max(
        span(t, 1.0, 2.2, 0.12),
        span(t, 7.95, 9.05, 0.12),
        span(t, PLOP + 0.5, 11.75, 0.12),
      ),
      blow = span(t, BLOWS[0], BLOWS[1], 0.09);

    // rings on the ground where a drop fell
    for (const b of beads) {
      if (!b.lands) continue;
      const v = b.v[1],
        h = -b.at[1],
        flight = (-v + Math.sqrt(v * v + 2 * FALL * h)) / FALL,
        u = mod(t - b.t - flight, T) / 0.75;
      if (u < 1) {
        S.id = 700;
        const r = 5 + 24 * (1 - (1 - u) ** 2),
          ring = disc(b.at[0], 0, r, r * 0.26, 0, 26);
        S.line([...ring, ring[0], ring[1]], 3.4 * k * (1 - u), 0, "blue", 0, 1, 1);
      }
    }
    const foot = (s: number): Pt => [
      s * (15 + 2 * clamp(down)) + (off > 0 ? s * 3 * off : 0),
      -15 - 36 * off - (off > 0 ? 9 * off * (s > 0 ? 1 : 0.4) : 0),
    ];
    const ringT = mod(t - PLOP, T);
    const face: Face = {
      look: [lookX(t), lookY(t)],
      lid: shut,
      joy,
      brow: [browL(t), browR(t)],
      frown: span(t, THINKS[0], THINKS[1], 0.2) * 0.3,
      blush: 0.75 + 0.25 * joy,
      puff: span(t, 6.68, 6.98, 0.16),
      wide: span(t, LEAPS - 0.2, HANGS + 0.4, 0.15) * 0.8 + span(t, 9.6, PLOP - 0.1, 0.1) * 0.8,
      mouth: {
        open: clamp(grin(t)) * (1 - 0.25 * Math.abs(wave)),
        w: lerp(1, 0.62, span(t, THINKS[0], THINKS[1], 0.2)),
        lift: lerp(
          1,
          -0.35,
          Math.max(span(t, THINKS[0], THINKS[1], 0.2), span(t, PLOP - 0.05, PLOP + 0.4, 0.08)),
        ),
        o: Math.max(
          blow,
          0.45 * span(t, 6.68, 6.98, 0.1),
          0.5 * span(t, LEAPS - 0.05, LEAPS + 0.35, 0.1),
        ),
      },
    };
    figure(
      S,
      {
        hip,
        lean: lean(t),
        stretch: stretch(t),
        breath: breath(t),
        feet: [foot(-1), foot(1)],
        hang: off,
        hands: [
          {
            at: [hand[0](t) + 7 * wave, hand[1](t) - 4 * cheer],
            open: Math.max(
              span(t, 0.65, 2.55, 0.18),
              span(t, HOPS, 9.2, 0.12),
              0.5 * span(t, PLOP, PLOP + 0.5, 0.1),
            ),
            turn: 14 * wave + 8 * span(t, 4.45, 6.5, 0.25),
            front: t > 4.3 && t < 6.62,
            tuck: span(t, 4.25, 6.45, 0.3),
          },
          {
            at: [hand[2](t), hand[3](t) + 4 * cheer],
            open: Math.max(
              0.75 * span(t, 4.05, 6.6, 0.2),
              span(t, HOPS, 9.2, 0.12),
              0.5 * span(t, PLOP, PLOP + 0.5, 0.1),
            ),
            turn: 0,
          },
        ],
        hem: hem(t),
        steth: steth(t),
        head: at,
        face,
        hair,
        wet: {
          strands: Object.fromEntries(strands.map(([name, at]) => [name, at(t)])),
          slosh: slosh(t),
          lag: [lagX(t), lagY(t)],
          t,
          T,
          ring: ringT < 1.3 ? (1 - ringT / 1.3) ** 1.4 : 0,
          gone: ringT / 1.1,
          jet: jet(t),
          crown: t < LEAPS ? 1 : smooth((t - PLOP - 0.4) / 0.3),
          bubbles: BUBBLES.map(([x, y, r, n, from]) => {
            const u = mod((t / T) * n + from, 1);
            return [
              x + 3.5 * Math.sin(u * TAU * 1.5),
              y - 52 * u,
              r * smooth(u / 0.15) * smooth((1 - u) / 0.12),
            ];
          }),
        },
      },
      k,
    );

    // she blows bubbles at it; they burst on the question
    for (const [i, [start, r, aside]] of BREATH.entries()) {
      const u = (t - BLOWS[0] - start) / 0.36;
      if (u <= 0 || u >= 1) continue;
      const m = headAt(at)(1.2)([14, 28]),
        go = 1 - (1 - u) ** 1.5,
        x = lerp(m[0], AIR[0] - 16, go),
        y = lerp(m[1], AIR[1] + 10 + aside, go) + 5 * Math.sin(u * 5 + i),
        size = r * (0.45 + 0.55 * smooth(u / 0.5)) * (1 + 0.35 * smooth((u - 0.85) / 0.15));
      S.fill(disc(x, y, size + 1.3 * k), "blue");
      S.fill(disc(x, y, size - 1.2 * k), "bg");
      S.fill(disc(x + size * 0.32, y - size * 0.34, size * 0.22, size * 0.22, 0, 10), "sky");
    }
    // the drop, the question, the tick
    if (t >= LEAPS && t < PLOP) {
      const g = blend(
          blend(blend(DROP, ASK, clamp(toAsk(t), -0.1, 1.12)), TICK, clamp(toTick(t), -0.05, 1.12)),
          DROP,
          toDrop(t),
        ),
        v = [glyphAt(t + 0.02), glyphAt(t - 0.02)],
        fly = t < HANGS || t > FALLS,
        way = Math.atan2(v[0][0] - v[1][0], -(v[0][1] - v[1][1])),
        fade = t < HANGS ? 1 - smooth((t - HANGS + 0.2) / 0.2) : smooth((t - FALLS) / 0.12);
      const falling = fly ? way + Math.PI : 0,
        turn = fly
          ? Math.atan2(Math.sin(falling), Math.cos(falling)) * fade
          : 0.07 * Math.sin((t - HANGS) * 2.6 + 1) + 0.22 * blow;
      const wob =
        0.07 * Math.sin((t - HANGS) * 9) * Math.exp(-Math.max(0, t - HANGS) * 1.6) +
        0.05 * blow * Math.sin(t * 60);
      const size = lerp(0.72, 1, smooth((t - LEAPS) / 0.3));
      if (toDrop(t) > 0.96 || (t < HANGS && toAsk(t) < 0.03))
        S.fill(drop(glyphAt(t), 11 * size, turn), "blue");
      else glyph(S, g, glyphAt(t), turn, wob, k, size);
    }
    // drops in the air
    for (const b of beads) {
      const u = mod(t - b.t, T);
      if (u > 1.1) continue;
      const p: Pt = [b.at[0] + b.v[0] * u, b.at[1] + b.v[1] * u + (FALL * u * u) / 2],
        r = b.r * (b.lands ? 1 : 1 - smooth((u - 0.42) / 0.3)) * (0.9 + 0.1 * k) * smooth(u / 0.1);
      if (p[1] > -r || r < 0.5) continue;
      const vy = b.v[1] + FALL * u,
        a = Math.atan2(b.v[0], -vy) + Math.PI;
      S.fill(drop(p, r, a, 1.35 + Math.min(0.5, Math.abs(vy) / 700)), "blue");
    }
    return S.layers;
  }
  return { scene };
}
/* when after she starts to blow, size, how far off the middle it goes */
const BREATH: [number, number, number][] = [
  [0, 6, 6],
  [0.09, 8.5, -8],
  [0.17, 5, 10],
  [0.25, 7.5, 0],
  [0.34, 5.5, -10],
];
/* x, y, size, times round in a loop, where it starts */
const BUBBLES: [number, number, number, number, number][] = [
  [-56, 10, 3, 4, 0.1],
  [58, 8, 3.4, 3, 0.55],
  [-22, -20, 2.4, 5, 0.7],
];
