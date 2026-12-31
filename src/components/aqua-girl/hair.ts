// Three heads of water for the girl. Each shape is drawn once by hand as an outline in her head's
// drawing; what hangs is tied to a strand (water.ts) and bends, lags and settles with it.
import {
  TAU,
  clamp,
  disc,
  dist,
  lerp,
  smooth,
  through,
  trace,
  type Pt,
  type Sheet,
} from "./pen.ts";

export type HairKind = "bob" | "fountain" | "long";
/** What a head of hair knows about the moment it is drawn. */
export type Wet = {
  /** A point of her head's drawing, at a depth, on the page. */
  at: (z: number) => (p: Pt) => Pt;
  /** How far her hair is behind her head. */
  lag: Pt;
  /** Which way the water in it leans, -1..1. */
  slosh: number;
  t: number;
  T: number;
  strands: Record<string, Pt[]>;
  /** A ring running down from the crown: how strong, and how far it has gone (0..1). */
  ring: number;
  gone: number;
  /** The jet on her crown, and the drop over it (0..1). */
  jet: number;
  crown: number;
  bubbles: [number, number, number][];
  k: number;
};
/** A place on her hair: in her head's drawing, or a joint of a strand. */
export type Spot = { head: Pt } | { strand: string; joint: number };
export type Hair = {
  /** The joints of what hangs, at rest, and how loosely. */
  strands: Record<string, { rest: Pt[]; hold: number; slack: number; drag: number }>;
  /** Where the drop over her head floats. */
  drop: Pt;
  /** Where a drop lets go now and then, and the ends that throw drops when she moves fast. */
  drip: Spot;
  tips: [Spot, Spot];
  back: (S: Sheet, w: Wet) => void;
  front: (S: Sheet, w: Wet) => void;
};

/* ---------- outlines tied to a strand ---------- */
const fine = (joints: Pt[]) => through(joints, 8);
/** Each point of a shape remembers its place beside the strand at rest, and keeps it as the strand moves. */
function tie(shape: Pt[], rest: Pt[]) {
  const line = fine(rest),
    n = line.length;
  const way = (l: Pt[], i: number): Pt => {
    const a = l[Math.max(0, i - 2)],
      b = l[Math.min(l.length - 1, i + 2)],
      d = dist(a, b) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };
  const held = shape.map((p) => {
    let best = 0,
      near = Infinity;
    for (let i = 0; i < n; i++) {
      const d = dist(p, line[i]);
      if (d < near) {
        near = d;
        best = i;
      }
    }
    const [dx, dy] = way(line, best),
      x = p[0] - line[best][0],
      y = p[1] - line[best][1];
    return { i: best, along: x * dx + y * dy, off: x * dy - y * dx };
  });
  /** `ripple` pushes the edge out where a wave passes; `from` keeps only what is below that far down. */
  return (
    joints: Pt[],
    ripple: (u: number, side: number) => number = () => 0,
    from?: { u: number; wave: (off: number) => number },
  ): Pt[] => {
    const now = fine(joints);
    let kept = held;
    if (from) {
      const cut = Math.round(from.u * (n - 1)),
        near = held.filter((h) => Math.abs(h.i - cut) <= 2).map((h) => h.off),
        low = Math.min(...near),
        high = Math.max(...near);
      kept = held.map((h) => {
        const off = clamp(h.off, low, high),
          i = clamp(Math.round(cut + from.wave(off)), 0, n - 1);
        return h.i < i ? { i, along: 0, off } : h;
      });
    }
    const raw = kept.map(({ i, along, off }): Pt => {
      const [dx, dy] = way(now, i),
        o = off + ripple(i / (n - 1), Math.sign(off));
      return [now[i][0] + dx * along + dy * o, now[i][1] + dy * along - dx * o];
    });
    // even out the step from one joint to the next
    return raw.map((p, i): Pt => {
      if (!i || i === raw.length - 1) return p;
      const a = raw[i - 1],
        b = raw[i + 1];
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  };
}

const PEN = 4;
const beat = (w: Wet, n: number) => (w.t / w.T) * TAU * n;
/** A shape on her head: it trails a little, and the ring and the jet pass through its top. */
function worn(w: Wet, z: number, shape: Pt[], loose = 1): Pt[] {
  const at = w.at(z);
  return shape.map(([x, y]) => {
    const a = Math.atan2(x, -(y + 8)),
      far = Math.abs(a) / Math.PI,
      gone = far - w.gone * 1.15,
      r = Math.hypot(x, y + 8) || 1,
      top = smooth((r - 40) / 20);
    const push =
      top *
      (w.ring * 5.5 * Math.sin(gone * 17) * Math.exp(-((gone / 0.22) ** 2)) +
        (w.jet > 0.24 ? w.jet - 0.24 : 0.4 * (w.jet - 0.24)) *
          15 *
          Math.exp(-((far / 0.055) ** 2)) +
        0.7 * Math.sin(4 * a - beat(w, 6)));
    const p = at([x + (x / r) * push, y + ((y + 8) / r) * push]),
      hang = loose * (0.12 + 0.88 * smooth((y + 40) / 90));
    return [p[0] + w.lag[0] * hang, p[1] + w.lag[1] * hang * 0.8];
  });
}
/** Light that runs along a line of water. */
function run(
  S: Sheet,
  w: Wet,
  path: Pt[],
  wide: number,
  from: number,
  times: number,
  size: number,
  id: number,
) {
  const u = (((w.t / w.T) * times + from) % 1) * (1 + size) - size,
    a = clamp(u),
    z = clamp(u + size);
  S.id = id;
  if (z - a > 0.05)
    S.line(path, wide * w.k * Math.min(1, (z - a) / (size * 0.6)), 0, "sky", a, z, 0.2);
}
function bubbles(S: Sheet, w: Wet, z: number, fill: "blue" | "bg") {
  for (const [x, y, r] of w.bubbles) {
    if (r < 0.5) continue;
    const [p] = worn(w, z, [[x, y]]);
    S.fill(disc(p[0], p[1], r + w.k, r + w.k, 0, 14), "sky");
    S.fill(disc(p[0], p[1], Math.max(0.3, r - w.k), Math.max(0.3, r - w.k), 0, 12), fill);
  }
}
/** A small white plus, her clip. */
function clip(S: Sheet, w: Wet, [x, y]: Pt, size = 6.4) {
  const at = w.at(0.8);
  S.id = 560;
  for (const d of [
    [
      [x - size, y + 0.5],
      [x, y],
      [x + size, y - 0.5],
    ],
    [
      [x - 0.5, y - size],
      [x, y],
      [x + 0.5, y + size],
    ],
  ] as Pt[][])
    S.line(d.map(at), 5 * w.k, 0, "white", 0, 1, 1);
}
/** A ring of light round her crown, wavy like water. */
function halo(S: Sheet, w: Wet) {
  const ring: Pt[] = Array.from({ length: 30 }, (_, i) => {
    const x = lerp(-50, 50, i / 29);
    return [x, -44 + (x * x) / 190 + 2.4 * Math.sin(x * 0.24 - beat(w, 6))];
  });
  S.id = 540;
  S.line(worn(w, 0.35, ring, 0.3), 5 * w.k, 0, "sky", 0, 0.42, 0.2);
  S.line(worn(w, 0.35, ring, 0.3), 5 * w.k, 0, "sky", 0.56, 0.96, 0.2);
}
/** The line over her crown again, on top of her fringe. */
function rim(S: Sheet, w: Wet, top: Pt[], loose: number, z = -0.3) {
  S.id = 550;
  S.line(worn(w, z, top, loose), PEN * w.k, 0, "ink", 0, 1, 0.8);
}
/** What hangs runs out paler, one wave over another. */
function ends(
  S: Sheet,
  w: Wet,
  part: (from: { u: number; wave: (off: number) => number }) => Pt[],
  n: number,
) {
  const wave = (m: number) => (off: number) => 1.9 * Math.sin(off * 0.33 - beat(w, m));
  S.fill(part({ u: 0.7, wave: wave(n - 3) }), "sky");
  S.fill(part({ u: 0.85, wave: wave(n) }), "mist");
}
/** Bubbles that rise through what hangs. */
function rise(S: Sheet, w: Wet, path: Pt[], from: number) {
  for (const [n, size, at] of [
    [3, 3.4, 0],
    [4, 2.4, 0.4],
    [3, 2.8, 0.7],
  ]) {
    const u = 1 - (((w.t / w.T) * n + from + at) % 1),
      p = path[Math.round(u * (path.length - 1))],
      r = size * smooth((1 - u) / 0.15) * smooth(u / 0.2),
      x = p[0] + 5 * Math.sin(u * 14 + at * 9);
    if (r < 0.6) continue;
    S.fill(disc(x, p[1], r + w.k, r + w.k, 0, 14), "sky");
    S.fill(disc(x, p[1], Math.max(0.3, r - w.k), Math.max(0.3, r - w.k), 0, 12), "blue");
  }
}
const flip = (p: Pt[]): Pt[] => p.map(([x, y]) => [-x, y]);

/* ---------- 1. a short bob with the sea in it ---------- */
const BOB = (() => {
  const outline = trace(
    `M-30 38 C-40 50 -62 56 -84 40 C-72 41 -66 30 -66 6 C-70 -40 -46 -73 0 -73 C46 -73 70 -40 66 6 C66 30 72 41 84 40 C62 56 40 50 30 38 C16 44 -16 44 -30 38`,
    4,
  );
  const lock = trace(
    "M-46 -30 C-56 -10 -52 14 -58 30 C-60 37 -64 41 -70 42 C-54 48 -40 38 -39 20 C-38 8 -40 0 -36 -10",
    3,
  );
  const fringe = trace(
    "M-51 -8 C-46 -16 -36 -15 -30 -7 C-26 -18 -11 -20 -5 -10 C1 -20 16 -19 21 -8 C27 -16 43 -16 51 -8 C50 -40 30 -62 0 -63 C-30 -62 -50 -40 -51 -8",
    3,
  );
  const edge = trace(
    "M-51 -8 C-46 -16 -36 -15 -30 -7 C-26 -18 -11 -20 -5 -10 C1 -20 16 -19 21 -8 C27 -16 43 -16 51 -8",
    3,
  );
  const top = trace("M-66 6 C-70 -40 -46 -73 0 -73 C46 -73 70 -40 66 6", 4);
  return { outline, lock, fringe, edge, top };
})();
/** The part of a shape under the water's surface. */
function under(shape: Pt[], level: (x: number) => number): Pt[] {
  return shape.map(([x, y]) => [x, Math.max(y, level(x))]);
}
const bob: Hair = {
  strands: {},
  drop: [0, -91],
  drip: { head: [78, 44] },
  tips: [{ head: [-84, 40] }, { head: [84, 40] }],
  back(S, w) {
    S.id = 900;
    S.fill(worn(w, -0.3, BOB.outline), "blue");
    surf(S, w, -0.3, BOB.outline, 1);
    bubbles(S, w, -0.3, "blue");
    S.fill(trace("M-42 14 C-40 42 -24 44 0 44 C24 44 40 42 42 14", 4).map(w.at(-0.1)), "deep");
    S.id = 905;
    const line = worn(w, -0.3, BOB.outline);
    S.line([...line, line[0], line[1]], PEN * w.k, 0, "ink", 0, 1, 1);
  },
  front(S, w) {
    for (const [i, side] of [BOB.lock, flip(BOB.lock)].entries()) {
      S.fill(worn(w, 0.45, side), "blue");
      surf(S, w, 0.45, side, 1);
      S.id = 530 + i;
      S.line(
        worn(w, 0.45, side.slice(Math.round(side.length * 0.52))),
        PEN * 0.86 * w.k,
        0,
        "ink",
        0,
        1,
        0.5,
      );
    }
    S.fill(worn(w, 0.7, BOB.fringe, 0.5), "blue");
    S.id = 520;
    S.line(worn(w, 0.7, BOB.edge, 0.5), PEN * 0.86 * w.k, 0, "ink", 0, 1, 0.5);
    halo(S, w);
    rim(S, w, BOB.top, 1);
    clip(S, w, [34, -30]);
  },
};
/** Its ends: one wave over another, paler each time, level while her head tips. */
function surf(S: Sheet, w: Wet, z: number, shape: Pt[], loose: number) {
  const wave = (y: number, n: number) => (x: number) =>
    y +
    x * 0.34 * w.slosh +
    2.8 * Math.sin(x * 0.13 - beat(w, n)) +
    1.2 * Math.sin(x * 0.24 + beat(w, n + 3)) -
    9 * w.ring * Math.cos(x * 0.1) * Math.sin(w.gone * 14);
  S.fill(worn(w, z, under(shape, wave(12, 8)), loose), "sky");
  S.fill(worn(w, z, under(shape, wave(27, 11)), loose), "mist");
}

/* ---------- 2. tied up high, and falling like a fountain ---------- */
const PLUME: Pt[] = [
  [-6, -62],
  [-12, -88],
  [-34, -101],
  [-62, -94],
  [-80, -70],
  [-86, -42],
  [-88, -14],
  [-95, 10],
  [-106, 28],
];
const FALL = {
  shape: trace(
    "M5 -62 C8 -94 -14 -120 -50 -117 C-88 -113 -106 -78 -105 -42 C-104 -12 -110 12 -126 27 C-106 30 -92 16 -88 -4 C-85 14 -88 30 -97 45 C-76 36 -66 12 -68 -16 C-70 -46 -62 -76 -42 -80 C-28 -82 -19 -74 -18 -62",
    4,
  ),
  one: trace(
    "M-6 -76 C-10 -98 -30 -108 -52 -104 C-80 -98 -92 -70 -93 -40 C-94 -18 -98 0 -108 16",
    4,
  ),
  two: trace("M-14 -80 C-24 -94 -44 -94 -58 -82 C-74 -68 -78 -42 -78 -14 C-78 4 -80 18 -86 30", 4),
};
const plume = tie(FALL.shape, PLUME),
  plumeOne = tie(FALL.one, PLUME),
  plumeTwo = tie(FALL.two, PLUME);
const TIED = {
  top: trace("M-49 12 C-57 -8 -56 -42 -34 -58 C-14 -71 18 -71 36 -57 C57 -40 58 -8 49 12", 4),
  cap: trace(
    "M-42 26 C-60 4 -60 -40 -34 -58 C-14 -71 18 -71 36 -57 C60 -38 59 4 42 26 C20 34 -20 34 -42 26",
    4,
  ),
  fringe: trace(
    "M-46 6 C-46 -4 -42 -12 -34 -18 C-14 -22 8 -34 20 -50 C24 -34 34 -22 44 -14 C47 -8 47 0 46 6 C50 -8 50 -38 32 -53 C16 -64 -16 -64 -32 -53 C-50 -38 -50 -8 -46 6",
    3,
  ),
  edge: trace(
    "M-46 6 C-46 -4 -42 -12 -34 -18 C-14 -22 8 -34 20 -50 C24 -34 34 -22 44 -14 C47 -8 47 0 46 6",
    3,
  ),
  wisp: trace(
    "M-47 -12 C-52 4 -44 16 -50 30 C-52 36 -56 39 -60 40 C-48 43 -40 34 -41 22 C-42 10 -42 0 -40 -10",
    3,
  ),
};
const fountain: Hair = {
  strands: { plume: { rest: PLUME, hold: 230, slack: 0.66, drag: 4 } },
  drop: [22, -92],
  drip: { strand: "plume", joint: 8 },
  tips: [
    { strand: "plume", joint: 8 },
    { strand: "plume", joint: 7 },
  ],
  back(S, w) {
    const wave = (u: number, s: number) => u * 1.8 * Math.sin(u * 16 - beat(w, 13) + s);
    const j = w.strands.plume;
    S.id = 900;
    const shape = plume(j, wave);
    S.fill(shape, "blue");
    ends(S, w, (from) => plume(j, wave, from), 12);
    run(S, w, plumeOne(j), 4.4, 0, 6, 0.5, 902);
    run(S, w, plumeOne(j), 4.4, 0.5, 6, 0.4, 904);
    run(S, w, plumeTwo(j), 3.4, 0.25, 7, 0.45, 906);
    rise(S, w, plumeTwo(j), 0.2);
    S.id = 908;
    S.line(shape, PEN * w.k, 0, "ink", 0, 1, 0.8);
    const cap = worn(w, -0.2, TIED.cap, 0.4);
    S.fill(cap, "blue");
    S.id = 910;
    S.line([...cap, cap[0], cap[1]], PEN * w.k, 0, "ink", 0, 1, 1);
  },
  front(S, w) {
    for (const [i, side] of [TIED.wisp, flip(TIED.wisp)].entries()) {
      S.fill(worn(w, 0.5, side), "blue");
      S.id = 530 + i;
      S.line(worn(w, 0.5, side), PEN * 0.8 * w.k, 0, "ink", 0, 1, 0.5);
    }
    S.fill(worn(w, 0.7, TIED.fringe, 0.3), "blue");
    S.id = 520;
    S.line(worn(w, 0.7, TIED.edge, 0.3), PEN * 0.9 * w.k, 0, "ink", 0, 1, 0.5);
    S.line(
      worn(w, 0.6, trace("M4 -56 C-10 -40 -28 -32 -42 -26", 3), 0.2),
      3 * w.k,
      0,
      "sky",
      0,
      1,
      0.2,
    );
    S.line(
      worn(w, 0.6, trace("M-8 -60 C-20 -50 -34 -44 -46 -36", 3), 0.2),
      3 * w.k,
      0,
      "sky",
      0,
      1,
      0.2,
    );
    S.line(
      worn(w, 0.6, trace("M26 -52 C32 -42 40 -34 48 -28", 3), 0.2),
      3 * w.k,
      0,
      "sky",
      0,
      1,
      0.2,
    );
    rim(S, w, TIED.top, 0.4, -0.2);
    // the band that holds it
    S.id = 545;
    const band = [
      [-21, -62],
      [-7, -68],
      [8, -63],
    ].map((p) => w.at(-0.2)(p as Pt));
    S.line(through(band, 5), 11 * w.k, 0, "ink", 0, 1, 1);
    S.line(through(band, 5), 5.4 * w.k, 0, "white", 0, 1, 1);
  },
};

/* ---------- 3. long, parted in the middle, like two streams ---------- */
const STREAM: Pt[] = [
  [-46, -20],
  [-53, 8],
  [-52, 34],
  [-49, 58],
  [-55, 82],
  [-65, 104],
  [-66, 124],
  [-58, 142],
];
const LONG = {
  side: trace(
    "M-14 -64 C-46 -60 -63 -34 -67 0 C-69 24 -60 36 -64 58 C-68 80 -90 92 -86 118 C-84 134 -70 144 -50 146 C-60 134 -58 124 -46 112 C-26 92 -40 72 -34 48 C-28 24 -22 0 -14 -66",
    4,
  ),
  one: trace(
    "M-34 -50 C-60 -34 -60 0 -58 14 C-54 34 -50 44 -54 62 C-58 84 -78 94 -76 116 C-75 126 -70 132 -64 136",
    4,
  ),
  two: trace("M-44 20 C-42 40 -40 50 -44 66 C-48 82 -60 92 -62 106", 4),
  cap: trace("M-66 14 C-76 -36 -46 -73 0 -73 C46 -73 76 -36 66 14 C40 40 -40 40 -66 14", 4),
  crown: trace("M-66 10 C-74 -36 -46 -73 0 -73 C46 -73 74 -36 66 10", 4),
  curtain: trace(
    "M2 -52 C-6 -34 -24 -22 -38 -4 C-44 6 -44 18 -50 30 C-60 14 -60 -20 -46 -42 C-34 -58 -16 -62 2 -62",
    3,
  ),
  edge: trace("M2 -52 C-6 -34 -24 -22 -38 -4 C-44 6 -44 18 -50 30", 3),
};
/** Its line starts where the line over her crown ends. */
const LONG_FROM = LONG.side.findIndex((p) => p[1] > 4);
const leftSide = tie(LONG.side, STREAM),
  leftOne = tie(LONG.one, STREAM),
  leftTwo = tie(LONG.two, STREAM),
  rightSide = tie(flip(LONG.side), flip(STREAM)),
  rightOne = tie(flip(LONG.one), flip(STREAM)),
  rightTwo = tie(flip(LONG.two), flip(STREAM));
const long: Hair = {
  strands: {
    left: { rest: STREAM, hold: 190, slack: 0.68, drag: 4.2 },
    right: { rest: flip(STREAM), hold: 175, slack: 0.68, drag: 4 },
  },
  drop: [0, -91],
  drip: { strand: "right", joint: 7 },
  tips: [
    { strand: "left", joint: 7 },
    { strand: "right", joint: 7 },
  ],
  back(S, w) {
    const wave = (n: number) => (u: number, s: number) =>
      smooth(u * 1.6) * 2 * Math.sin(u * 13 - beat(w, n) + s);
    for (const [i, [j, side, one, two, n]] of (
      [
        [w.strands.left, leftSide, leftOne, leftTwo, 11],
        [w.strands.right, rightSide, rightOne, rightTwo, 12],
      ] as const
    ).entries()) {
      const shape = side(j, wave(n));
      S.fill(shape, "blue");
      ends(S, w, (from) => side(j, wave(n), from), n);
      run(S, w, one(j), 4.4, i * 0.3, 5, 0.5, 900 + 10 * i);
      run(S, w, one(j), 4.4, 0.5 + i * 0.3, 5, 0.38, 903 + 10 * i);
      run(S, w, two(j), 3.4, 0.7 + i * 0.4, 7, 0.55, 906 + 10 * i);
      rise(S, w, one(j), i * 0.5);
      S.id = 908 + 10 * i;
      S.line(shape.slice(LONG_FROM, -14), PEN * w.k, 0, "ink", 0, 1, 0.6);
    }
    S.fill(worn(w, -0.3, LONG.cap, 0.5), "blue");
    S.fill(trace("M-42 14 C-40 48 -26 56 0 56 C26 56 40 48 42 14", 4).map(w.at(-0.1)), "deep");
    S.id = 930;
    S.line(worn(w, -0.3, LONG.crown, 0.5), PEN * w.k, 0, "ink", 0, 1, 0.8);
  },
  front(S, w) {
    for (const [i, m] of [0, 1].entries()) {
      const f = (p: Pt[]) => worn(w, 0.65, m ? flip(p) : p, 0.6);
      S.fill(f(LONG.curtain), "blue");
      S.id = 520 + 6 * i;
      S.line(f(LONG.edge), PEN * 0.9 * w.k, 0, "ink", 0, 1, 0.5);
    }
    halo(S, w);
    rim(S, w, LONG.crown, 0.5);
    clip(S, w, [38, -22]);
  },
};

export const HAIR: Record<HairKind, Hair> = { bob, fountain, long };
