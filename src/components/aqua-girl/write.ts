// The water girl writes a title on the wall with her marker (TITLES lists them), one stroke after the
// other, walking along as she goes. Then she turns round, and from time to time she waves. The words
// stay: only the part after them goes round. Like film.ts, every picture is worked out for a moment t.
// She is drawn the other way round (x is minus the page's x), so her ponytail hangs away from the words.
import { HIP, TORSO, figure, headAt, neckOf, type Face, type Head } from "./figure.ts";
import type { WRITE_BOX } from "./box.ts";
import type { WaterGirl } from "./film.ts";
import { HAIR } from "./hair.ts";
import { HEART, HEART_AT, HEART_MID, type Piece } from "./heart.ts";
import {
  TAU,
  bump,
  clamp,
  disc,
  dist,
  f1,
  ink,
  lerp,
  mix,
  mod,
  poly,
  rot,
  sheet,
  smooth,
  span,
  trace,
  type Fill,
  type Layer,
  type Pt,
} from "./pen.ts";
import { speed, spring, track, type Curve } from "./time.ts";
import { strand, tube } from "./water.ts";

/* ---------- her handwriting: how wide a letter is, and its strokes, on a line at y = 0 ---------- */
const LETTERS: Record<string, [number, ...string[]]> = {
  A: [40, "M2 0 C8 -18 14 -36 20 -52 C26 -36 32 -18 38 0", "M9 -18 C16 -19 24 -19 31 -18"],
  Q: [
    43,
    "M21 -52 C8 -52 2 -40 2 -26 C2 -10 9 1 21 1 C34 1 41 -10 41 -26 C41 -41 34 -52 20 -52",
    "M27 -13 C32 -7 37 -1 43 6",
  ],
  U: [37, "M4 -52 C4 -36 3 -24 5 -14 C8 4 29 4 33 -14 C35 -24 34 -38 34 -52"],
  m: [
    41,
    "M3 -30 C4 -20 4 -10 4 0 C4 -14 7 -31 14 -31 C22 -31 21 -14 21 0 C21 -14 24 -31 31 -31 C39 -31 38 -14 39 0",
  ],
  F: [
    31,
    "M4 -50 C4 -34 3 -16 3 0",
    "M2 -50 C12 -52 22 -52 31 -51",
    "M4 -27 C12 -28 18 -28 25 -28",
  ],
  r: [19, "M3 -30 C4 -20 4 -10 4 0 C4 -12 6 -31 19 -29"],
  e: [
    26,
    "M3 -16 C11 -15 19 -16 24 -18 C24 -27 19 -31 13 -31 C6 -31 2 -24 2 -15 C2 -5 8 1 15 1 C19 1 23 -1 26 -5",
  ],
  q: [
    28,
    "M24 -26 C20 -31 16 -31 13 -31 C6 -31 2 -24 2 -15 C2 -5 7 0 12 0 C18 0 23 -6 24 -14 C25 -20 24 -26 25 -30 C25 -14 24 4 24 20 C25 23 29 20 32 16",
  ],
  u: [28, "M3 -30 C3 -22 2 -12 4 -6 C7 2 17 2 21 -5 C24 -11 24 -22 24 -30 C24 -20 24 -8 26 0"],
  n: [27, "M3 -30 C4 -20 4 -10 4 0 C4 -14 7 -31 16 -31 C25 -31 24 -14 25 0"],
  t: [21, "M10 -46 C10 -32 9 -14 10 -6 C11 1 17 2 22 -2", "M2 -30 C8 -31 14 -31 21 -31"],
  l: [10, "M4 -53 C4 -36 3 -14 4 -5 C5 0 8 1 11 -1"],
  y: [27, "M3 -30 C3 -20 3 -8 11 -6 C19 -5 23 -16 24 -30 C24 -14 25 4 20 14 C16 21 8 21 4 15"],
  a: [
    27,
    "M23 -26 C20 -30 16 -31 13 -31 C6 -31 2 -24 2 -15 C2 -5 7 0 12 0 C18 0 23 -7 23 -15 C24 -20 23 -26 24 -30 C23 -20 23 -6 27 0",
  ],
  s: [22, "M20 -27 C15 -32 4 -32 4 -24 C4 -15 21 -18 21 -8 C21 2 7 3 1 -3"],
  k: [23, "M4 -53 C4 -36 4 -16 4 0", "M21 -30 C16 -24 10 -18 5 -14 C11 -11 17 -5 23 0"],
  d: [
    27,
    "M23 -26 C20 -30 16 -31 13 -31 C6 -31 2 -24 2 -15 C2 -5 7 0 12 0 C18 0 23 -7 23 -15 C24 -28 24 -40 24 -53 C24 -36 23 -12 26 0",
  ],
  i: [8, "M4 -30 C4 -20 3 -8 5 0", "M4 -44 C4 -43 5 -42 5 -41"],
  o: [28, "M14 -31 C6 -31 2 -24 2 -15 C2 -5 8 1 14 1 C21 1 26 -6 26 -15 C26 -25 21 -31 13 -31"],
};
/** lines: the words and how high they stand; big: the size of the letters; stops: where she ends up;
 * art: a picture in place of words. */
type Title = { lines: [string, number][]; art?: Piece[]; big: number; stops: number };
const GAP = 6,
  /** How fast her marker goes, in the drawing's units a second. */
  PACE = 430,
  /** How far she stands from her marker, and the length of a step. */
  BESIDE = 99,
  STEP = 30,
  STARTS = 0.5,
  WIDTH = 7.4;

/** Her picture's own place, to its place on the wall. */
const onWall = ([x, y]: Pt): Pt => [x + HEART_AT[0], y + HEART_AT[1]];

type Stroke = { pts: Pt[]; from: number; to: number; id: number; fill: Fill };
function strokesOf({ lines, art = [], big }: Title): Stroke[] {
  const STROKES: Stroke[] = [];
  let t = STARTS,
    last: Pt | undefined;
  const add = (pts: Pt[], fill: Fill = "ink") => {
    // the marker leaves the wall: a hop inside a word, a run back to the next line
    if (last) {
      const far = dist(last, pts[0]);
      t += far > 90 ? 0.35 + far / 400 : 0.04 + far / 700;
    }
    const long = pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0),
      from = t;
    t += long / (PACE * big) + 0.02;
    STROKES.push({ pts, from, to: t, id: STROKES.length + 1, fill });
    last = pts[pts.length - 1];
  };
  for (const [word, y] of lines) {
    let x = 0;
    for (const letter of word) {
      const [wide, ...strokes] = LETTERS[letter];
      for (const d of strokes) add(trace(d, 4).map(([u, v]): Pt => [x + u * big, y + v * big]));
      x += (wide + GAP) * big;
    }
  }
  for (const { d, fill } of art) add(trace(d, 4).map(onWall), fill);
  return STROKES;
}
/** A place along a stroke, 0..1. */
function along({ pts }: Stroke, u: number): Pt {
  const at = clamp(u) * (pts.length - 1),
    i = Math.min(pts.length - 2, Math.floor(at));
  return mix(pts[i], pts[i + 1], at - i);
}
/** Where the tip of her marker is while she writes. */
function tipAt(STROKES: Stroke[], t: number): Pt {
  const i = STROKES.findIndex((s) => t < s.to);
  if (i < 0) return along(STROKES[STROKES.length - 1], 1);
  const s = STROKES[i];
  if (t >= s.from) return along(s, (t - s.from) / (s.to - s.from));
  if (!i) return s.pts[0];
  const before = STROKES[i - 1],
    u = smooth((t - before.to) / (s.from - before.to)),
    [x, y] = mix(along(before, 1), s.pts[0], u);
  return [x + 5 * Math.sin(u * Math.PI), y - 3 * Math.sin(u * Math.PI)];
}

/** Turns a picture of her round: every place in its path is an x and a y. */
const turn = (l: Layer): Layer => ({
  ...l,
  d: l.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${-x} ${y}`),
});

/** After the last letter she stands by her words: this many seconds go round. */
const ROUND = 9;

/** thick: a fuller pen where she is drawn smaller. */
function writingGirl(title: Title, STROKES: Stroke[], thick = 1): WaterGirl {
  /** She has written the last letter; then she turns round and rests. */
  const DONE = STROKES[STROKES.length - 1].to,
    RESTS = DONE + 1.6,
    T = Math.ceil(RESTS + ROUND + 3);
  const k = thick,
    follow = (f: Curve, hz: number, d: number): Curve => spring(T, (t) => f(mod(t, T)), hz, d),
    // the end of the loop leads back to its beginning, unseen
    writes = (t: number) => (t < DONE + 0.15 || t > T - 1.5 ? 1 : 0),
    tip = (t: number): Pt => {
      const [x, y] = t > T - 1.5 ? STROKES[0].pts[0] : tipAt(STROKES, t);
      return [-x, y];
    },
    waves = (t: number) => span(t, RESTS + 0.5, RESTS + 2.6, 0.3);

  const walk = follow((t) => (writes(t) ? tip(t + 0.18)[0] - BESIDE : -title.stops), 1.7, 0.95),
    /** How low her marker is: 0 the first line, 1 the last. */
    low = follow((t) => (writes(t) ? clamp((tip(t)[1] + 225) / 165) : 0.3), 1.8, 0.9),
    turned = follow((t) => 1 - writes(t), 1.9, 0.7),
    raise = follow(waves, 2.8, 0.65);
  const pace = (t: number) => clamp(Math.abs(speed(walk, t)) / 260);

  const hipAt = (t: number): Pt => {
    const u = turned(t);
    return [
      walk(t),
      -HIP +
        lerp(lerp(-6, 24, low(t)), 0, u) -
        3 * pace(t) * Math.abs(Math.sin((walk(t) / STEP) * TAU)) +
        0.8 * Math.sin(t * 2.1) * u,
    ];
  };
  const lean = follow(
      (t) => (writes(t) ? 5 + 3 * low(t) : 2.5 * Math.sin((t - RESTS) * 0.7)),
      1.6,
      0.7,
    ),
    roll = follow(
      (t) => (writes(t) ? 5 : 7 * waves(t) + 3 * Math.sin((t - RESTS) * 0.7)),
      2.2,
      0.55,
    ),
    yaw = follow((t) => (writes(t) ? 0.8 : 0.15), 2.2, 0.7),
    pitch = follow((t) => (writes(t) ? lerp(-0.75, 0.55, low(t)) : 0), 2.4, 0.65);
  const breath = (t: number) => 0.9 * Math.sin(t * 2.3);
  const headOf = (t: number): Head => {
    const [x, y] = neckOf(hipAt(t), lean(t), 1, breath(t));
    return { x, y, roll: roll(t) + lean(t) * 0.6, yaw: yaw(t), pitch: pitch(t) };
  };
  const strands = Object.entries(HAIR.strands).map(
    ([name, { rest, ...loose }]) =>
      [name, strand(T, (t) => rest.map(headAt(headOf(t))(-0.35)), loose)] as const,
  );
  const crownX = (t: number) => headAt(headOf(t))(-0.35)([0, -60])[0],
    lagX = spring(T, (t) => clamp(-speed(crownX, t) * 0.035, -11, 11), 2.6, 0.3),
    slosh = spring(
      T,
      (t) => clamp(-headOf(t).roll / 19 - speed(crownX, t) * 0.0035, -1.3, 1.3),
      1.5,
      0.16,
    ),
    steth = spring(T, (t) => clamp(-speed((u) => hipAt(u)[0], t) * 0.06, -7, 7), 1.7, 0.2);

  /** Her feet go in turn, so they stand on the ground while she walks over them. */
  const foot = (t: number, i: 0 | 1): Pt => {
    const q = walk(t) / STEP + i / 2,
      u = clamp(mod(q, 1) * 2);
    return [
      STEP * (Math.floor(q) + smooth(u) - i / 2 - 0.25) + (i ? 8 : -8),
      -15 - 7 * Math.sin(u * Math.PI),
    ];
  };

  /** What is written by now; a finished letter is worked out once. */
  const written = new Map<number, string>();
  const width = title.art ? 5.2 * k : WIDTH * Math.sqrt(title.big);
  const words = (t: number, fill: Fill) =>
    STROKES.map((s) => {
      if (t <= s.from || s.fill !== fill) return "";
      const whole = t >= s.to,
        known = whole && written.get(s.id);
      if (known) return known;
      const d = ink(s.pts, width, s.id, 0, 0, clamp((t - s.from) / (s.to - s.from)), 0.5, 0.8);
      if (whole) written.set(s.id, d);
      return d;
    }).join("");
  /** The colours of her picture, each with the moment its line is closed. */
  const washes = (title.art ?? []).flatMap(({ wash }, i) =>
    wash ? [{ d: poly(trace(wash[0], 4).map(onWall)), fill: wash[1], from: STROKES[i].to }] : [],
  );
  const page = (t: number): Layer[] => {
    if (!title.art) return [{ d: words(t, "ink"), fill: "word", o: 1, alone: true }];
    const layers: Layer[] = [
      ...washes.map((w) => ({
        d: t > w.from ? w.d : "",
        fill: w.fill,
        o: Math.round(smooth((t - w.from) / 0.5) * 100) / 100,
        alone: true,
      })),
      { d: words(t, "red"), fill: "red", o: 1, alone: true },
      { d: words(t, "ink"), fill: "word", o: 1, alone: true },
    ];
    // when it is finished it beats, twice in quick succession like a real one
    const u = mod(t - RESTS, 1),
      beat = t > RESTS ? bump(u, 0, 0.26) + 0.55 * bump(u, 0.28, 0.24) : 0;
    if (!beat) return layers;
    const [cx, cy] = onWall([...HEART_MID]),
      big = 1 + 0.035 * beat;
    return layers.map((l) => ({
      ...l,
      d: l.d.replace(
        /(-?[\d.]+) (-?[\d.]+)/g,
        (_, x, y) => `${f1(cx + (x - cx) * big)} ${f1(cy + (y - cy) * big)}`,
      ),
    }));
  };

  function scene(time: number, seed = 0, intro = 1): Layer[] {
    const t = time < RESTS ? time : RESTS + mod(time - RESTS, ROUND),
      S = sheet(seed, intro, 0.35),
      head = headOf(t),
      hip = hipAt(t),
      free = turned(t),
      wave = raise(t),
      swing = Math.sin(t * TAU * 1.9) * waves(t),
      at = tip(t);

    /* ---------- her marker: from the wall to her hand, or held down beside her ---------- */
    const shoulder = (x: number, y: number): Pt => {
      const [u, v] = rot(x, y - TORSO, lean(t) * (Math.PI / 180));
      return [hip[0] + u, hip[1] + v - breath(t)];
    };
    const slope = lerp(lerp(1.02, -0.3, low(t)), -0.9, free),
      way: Pt = [-Math.cos(slope), Math.sin(slope)],
      LONG = 44,
      root = shoulder(23, 11),
      held: Pt = [at[0] + way[0] * LONG, at[1] + way[1] * LONG],
      aside: Pt = [root[0] + 17, root[1] + 64];
    let grip = mix(held, aside, clamp(free));
    const far = dist(root, grip);
    if (far > 78) grip = mix(root, grip, 78 / far);
    const arm = dist(root, grip) || 1,
      wrist = mix(root, grip, Math.max(0, arm - 7) / arm),
      back = rot(wrist[0] - hip[0], wrist[1] - hip[1] + breath(t), -lean(t) * (Math.PI / 180));

    const glad = clamp(free * 1.3 - 0.2),
      look: Face = {
        look: [lerp(0.95, 0, free), lerp(lerp(-0.7, 0.7, low(t)), 0, free)],
        lid: Math.max(
          ...[1.7, 4.2, 6.8, 9.4, RESTS + 0.1, RESTS + 4.1, RESTS + 6.6].map((a) =>
            bump(t, a, 0.18),
          ),
        ),
        joy: waves(t),
        brow: [1 + 2 * wave, 1 + 2 * wave],
        frown: 0.35 * (1 - glad),
        blush: 0.8,
        puff: 0,
        wide: 0,
        mouth: {
          open: 0.85 * waves(t),
          w: lerp(0.65, 1, glad),
          lift: lerp(0.5, 1, glad),
          o: 0,
        },
      };
    figure(
      S,
      {
        hip,
        lean: lean(t),
        stretch: 1,
        breath: breath(t),
        feet: [foot(t, 0), foot(t, 1)],
        hang: 0,
        hands: [
          {
            at: [
              lerp(36 + 6 * pace(t) * Math.sin((walk(t) / STEP) * Math.PI), 64 + 7 * swing, wave),
              lerp(80, -30, wave),
            ],
            open: wave,
            turn: 14 * swing,
          },
          { at: [back[0], back[1] + TORSO], open: 0, turn: 0, front: true },
        ],
        hem: 0,
        steth: steth(t),
        head,
        face: look,
        hair: HAIR,
        wet: {
          strands: Object.fromEntries(strands.map(([name, f]) => [name, f(t)])),
          slosh: slosh(t),
          lag: [lagX(t), 0],
          t,
          T,
          ring: 0,
          gone: 0,
          jet: 0.24,
          crown: 1,
        },
      },
      k,
    );

    /* ---------- the marker in her hand, and her thumb over it ---------- */
    const on = (d: number): Pt => [grip[0] - way[0] * d, grip[1] - way[1] * d],
      out = 1.8 * k;
    S.fill(
      tube([on(20), on(LONG)], (u) => lerp(4, 1.6, u), out * 0.6),
      "word",
    );
    S.fill(
      tube([on(-18), on(22)], () => 5.6, out),
      "word",
    );
    S.fill(
      tube([on(-18), on(22)], () => 5.6, -out),
      "blue",
    );
    S.fill(
      tube([on(9), on(14)], () => 5.6, -out),
      "white",
    );
    const thumb: Pt[] = [
      [grip[0] - 5, grip[1] + 3],
      [grip[0] + 2, grip[1] - 1],
    ];
    S.fill(
      tube(thumb, () => 5, out),
      "ink",
    );
    S.fill(
      tube(thumb, () => 5, -out),
      "bg",
    );
    S.fill(disc(grip[0] - 6, grip[1] + 4, 3.6), "bg");
    return [...page(t), ...S.layers.map(turn)];
  }
  return { scene };
}

/** still: the moment that stands for her when nothing may move: all written, and she waves. */
function film(title: Title) {
  const strokes = strokesOf(title);
  return {
    make: (thick: number) => writingGirl(title, strokes, thick),
    still: strokes[strokes.length - 1].to + 3.2,
  };
}
export const TITLES: Record<keyof typeof WRITE_BOX, ReturnType<typeof film>> = {
  faq: film({
    lines: [
      ["Frequently", -196],
      ["asked", -131],
      ["questions", -68],
    ],
    big: 1,
    stops: 390,
  }),
  aqua: film({
    lines: [
      ["AQUA", -176],
      ["summaries", -74],
    ],
    big: 1.45,
    stops: 496,
  }),
  heart: film({ lines: [], art: HEART, big: 1, stops: 288 }),
};
