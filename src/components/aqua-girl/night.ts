// The water girl at three in the morning: she answers a question, yawns, nods off on her hand, slips,
// wakes with a start, drinks her coffee and gets the next one right. Her desk, the window and the
// question are the page's (AquaNight.tsx); here is only what moves with her. Like film.ts, every
// picture is worked out for a moment t and the round ends where it began.
import { figure, headAt, neckOf, type Face, type Head } from "./figure.ts";
import { HAIR } from "./hair.ts";
import {
  TAU,
  bump,
  clamp,
  disc,
  lerp,
  mod,
  sheet,
  smooth,
  span,
  type Layer,
  type Pt,
} from "./pen.ts";
import { speed, spring, track, type Curve, type Key } from "./time.ts";
import { strand } from "./water.ts";
import type { WaterGirl } from "./film.ts";

/** Seconds of one round. */
export const T = 24;
/** The moment that stands for her when nothing may move: she is at work on the first question. */
export const STILL = 1.4;
const YAWNS = 5.7,
  RESTS = 7.4,
  SLEEPS = 9.8,
  SLIPS = 14,
  WAKES = 14.35,
  TAKES = 16,
  DRINKS = 16.8,
  PUTS = 18.4;

/** What the page shows with her: 0 a question, 1 her choice, 2 it is right, then the next one. */
const STEPS = [0, 2.7, 3.15, 4.9, 20.3, 20.75];
export const stepAt = (time: number) => {
  const t = mod(time, T);
  return STEPS.reduce((k, from, i) => (t >= from ? i : k), 0);
};
/** The clock on her desk: it runs while she sleeps. */
export const clockAt = (time: number) => {
  const t = mod(time, T),
    m =
      t < STEPS[3]
        ? 0
        : t < SLEEPS
          ? 4
          : t < STEPS[5]
            ? 4 + Math.floor(43 * clamp((t - SLEEPS) / 4.2))
            : 51;
  return `3:${String(m).padStart(2, "0")}`;
};

/** Where her mug stands. */
const MUG: Pt = [78, -119];

/** thick: a fuller pen where she is drawn smaller. */
export function nightGirl(thick = 1): WaterGirl {
  const k = thick,
    sp = (keys: Key[], hz: number, d: number): Curve => spring(T, track(T, keys), hz, d),
    follow = (f: Curve, hz: number, d: number): Curve => spring(T, (t) => f(mod(t, T)), hz, d);

  /* ---------- how she carries herself ---------- */
  /** Her cheek on her hand. */
  const rests = (t: number) => span(t, RESTS, SLIPS - 0.05, 0.5);
  /** How far sleep has her: it comes in waves, she catches herself twice. */
  const sleepy = track(T, [
    [0, 0],
    [RESTS, 0.1],
    [8.5, 0.55],
    [8.8, 0.3],
    [9.5, 0.8],
    [9.8, 0.62],
    [10.7, 1],
    [SLIPS, 1],
    [WAKES, 0],
  ]);
  const start = (t: number) => span(t, WAKES, WAKES + 0.5, 0.12);
  const drinks = (t: number) => span(t, DRINKS, PUTS - 0.3, 0.35);
  const yawn = (t: number) => span(t, YAWNS, YAWNS + 1, 0.35);
  const glad = (t: number) => Math.max(span(t, 3.25, 4.6, 0.2), span(t, 20.85, 23, 0.2));
  const works = (t: number) => (t < 5.4 || t > 19 ? 1 : 0);

  const sink = follow(
      (t) => 13 * rests(t) + 5 * sleepy(t) * rests(t) - 9 * start(t) - 4 * yawn(t) - 3 * glad(t),
      2.2,
      0.55,
    ),
    lean = follow((t) => -5 * rests(t) - 2 * drinks(t), 1.8, 0.75),
    roll = follow(
      (t) =>
        t > SLIPS && t < WAKES
          ? -30
          : -9 * rests(t) -
            7 * sleepy(t) * rests(t) +
            5 * span(t, 15, 15.8, 0.3) +
            3 * Math.sin(t * 7) * glad(t),
      2.6,
      0.5,
    ),
    yaw = follow(
      (t) =>
        0.12 +
        0.3 * span(t, 0.3, 2.6, 0.4) +
        0.75 * span(t, 14.95, 16, 0.25) -
        0.2 * rests(t) +
        0.3 * span(t, 19.2, 20.2, 0.3),
      2,
      0.75,
    ),
    pitch = follow(
      (t) =>
        t > SLIPS && t < WAKES
          ? 1.7
          : 0.35 * works(t) * (1 - glad(t)) +
            0.95 * sleepy(t) * rests(t) -
            0.95 * yawn(t) -
            0.7 * start(t) -
            0.75 * drinks(t),
      2.4,
      0.6,
    );
  /** Her hands: on the keys behind the lid, one to her cheek, one to her mug. */
  const cheek = follow(rests, 2.6, 0.8),
    jump = follow(start, 3, 0.6);
  const cup = sp(
      [
        [0, 0],
        [TAKES, 0],
        [DRINKS, 1],
        [PUTS - 0.3, 1],
        [PUTS + 0.45, 0],
      ],
      2.6,
      0.85,
    ),
    toCup = sp(
      [
        [0, 0],
        [TAKES - 0.75, 0],
        [TAKES - 0.15, 1],
        [PUTS + 0.6, 1],
        [PUTS + 1.1, 0],
      ],
      2.8,
      0.85,
    );

  const hipAt = (t: number): Pt => [-6 * cheek(t), -92 + sink(t)];
  const breath = (t: number) => lerp(0.9, 2, rests(t)) * Math.sin((t / T) * TAU * 7);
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
    steth = spring(
      T,
      (t) => clamp(-speed((u) => hipAt(u)[0] - lean(u) * 1.4, t) * 0.12, -7, 7),
      1.7,
      0.2,
    );

  /** The mug's middle, and how far it is tipped. */
  const mugAt = (t: number): { at: Pt; tip: number } => {
    const u = cup(t),
      mouth = headAt(headOf(t))(1.1)([5, 40]),
      tip = drinks(t) * 0.42;
    return {
      at: [
        lerp(MUG[0], mouth[0] + 4, u) + 14 * Math.sin(Math.PI * clamp(u)),
        lerp(MUG[1], mouth[1], u),
      ],
      tip: -tip,
    };
  };

  function scene(time: number, seed = 0, intro = 1): Layer[] {
    const t = mod(time, T),
      S = sheet(seed, intro, 0.35),
      head = headOf(t),
      hip = hipAt(t),
      zz = rests(t) * sleepy(t),
      mug = mugAt(t),
      held = toCup(t);
    /** A place on the page in her shoulders' own measure (she leans too little for more). */
    const mine = ([x, y]: Pt): Pt => [x - hip[0] - 1.29 * lean(t), y - hip[1] + 74];
    const keys = (side: number): Pt => [
      17 + 3 * Math.sin(t * 5 + side * 2) * works(t),
      55 - 4 * Math.max(0, Math.sin(t * 17 + side * 1.7)) * works(t),
    ];
    const l = keys(0),
      r = keys(1),
      c = cheek(t),
      j = jump(t),
      face = headAt(head)(0.5)([-39, 38]),
      onFace = mine(face),
      onMug = mine([mug.at[0] + 5, mug.at[1] + 4]);
    const left: Pt = [
        lerp(lerp(l[0], -onFace[0], c), 52, j * (1 - c)),
        lerp(lerp(l[1], onFace[1], c), 20, j * (1 - c)),
      ],
      right: Pt = [
        lerp(lerp(r[0], onMug[0], held), 52, j * (1 - held)),
        lerp(lerp(r[1], onMug[1], held), 20, j * (1 - held)),
      ];

    /* ---------- her sleep goes up to the window ---------- */
    for (let i = 0; i < 4; i++) {
      const s = t - SLEEPS - 0.7 - i * 0.95;
      if (s < 0 || s > 2.4 || t > WAKES + 0.3) continue;
      const u = s / 2.4,
        z = lerp(5, 11, u),
        x = 26 + 34 * u + 5 * Math.sin(s * 3),
        y = -296 - 66 * u,
        w = 3.4 * k * smooth(s / 0.3) * smooth((2.4 - s) / 0.5) * smooth((WAKES + 0.3 - t) / 0.3);
      S.id = 700 + 3 * i;
      for (const line of [
        [
          [x - z, y - z],
          [x + z, y - z],
        ],
        [
          [x + z, y - z],
          [x - z, y + z],
        ],
        [
          [x - z, y + z],
          [x + z, y + z],
        ],
      ] as Pt[][])
        S.line(line, w, 0, "white", 0, 1, 0.9);
    }

    const happy = glad(t),
      drink = drinks(t),
      y = yawn(t),
      wide = start(t);
    const look: Face = {
      look: [
        0.35 * works(t) * Math.sin(t * 2.6) + 0.9 * span(t, 14.9, 16.4, 0.15),
        0.75 * works(t) * (1 - happy) + 0.6 * span(t, 14.9, 16.4, 0.15),
      ],
      lid: Math.max(
        y,
        drink,
        t > SLIPS && t < WAKES ? 1 : 0,
        clamp(zz * 1.15 + 0.35 * rests(t) * (1 - zz)),
        ...[1.1, 2.4, 5.1, 15.6, 19.6, 23.3].map((a) => bump(t, a, 0.18)),
      ),
      joy: Math.max(happy, 0),
      brow: [1 + 5 * wide + 3 * y + 3 * happy - zz, 1 + 5 * wide + 3 * y + 3 * happy - zz],
      frown: 0.35 * works(t) * (1 - happy) * span(t, 0.2, 2.6, 0.3),
      blush: 0.8,
      puff: 0,
      wide,
      mouth: {
        open: 0.9 * happy,
        w: lerp(0.8, 1, happy),
        lift: lerp(lerp(0.45, 0.1, rests(t)), 1, happy),
        o: Math.max(1.15 * y, 0.6 * wide, 0.32 * zz),
      },
    };
    figure(
      S,
      {
        hip,
        lean: lean(t),
        stretch: 1,
        breath: breath(t),
        feet: [
          [-15, -15],
          [17, -15],
        ],
        hang: 0,
        hands: [
          { at: left, open: 0.8 * j, turn: 0, tuck: c, front: c > 0.35 },
          { at: right, open: 0.8 * j * (1 - held), turn: 0, front: held > 0.5 && cup(t) > 0.3 },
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
          jet: 0.24 + 0.4 * wide,
          crown: 1,
        },
      },
      k,
    );

    /* ---------- her mug, in front of her hand ---------- */
    const [mx, my] = mug.at,
      cos = Math.cos(mug.tip),
      sin = Math.sin(mug.tip),
      M = ([x, y2]: Pt): Pt => [mx + x * cos - y2 * sin, my + x * sin + y2 * cos],
      body: Pt[] = [
        [-13, -15],
        [0, -15],
        [13, -15],
        [13, 0],
        [12, 14],
        [9, 17],
        [0, 17],
        [-9, 17],
        [-12, 14],
        [-13, 0],
      ];
    S.id = 760;
    S.line(
      (
        [
          [12, -8],
          [21, -8],
          [22, 2],
          [17, 8],
          [11, 8],
        ] as Pt[]
      ).map(M),
      4.4 * k,
    );
    S.mask(body.map(M), 0, "white");
    S.line([...body, body[0], body[1]].map(M), 3.6 * k);
    S.fill(disc(0, 1, 4.4, 5.2).map(M), "blue");
    // steam, while it stands
    const still = 1 - smooth(cup(t) * 4);
    for (let i = 0; i < 2; i++) {
      const rise = mod(t * 0.45 + i * 0.5, 1),
        line = Array.from({ length: 9 }, (_, q): Pt => [
          mx - 5 + 10 * i + 3 * Math.sin(q * 0.8 + t * 2.2 + i * 2),
          my - 22 - 12 * rise - q * 2.4,
        ]);
      S.line(line, 2.6 * k * still * Math.sin(rise * Math.PI), 0, "sky", 0, 1, 0.3);
    }
    return S.layers;
  }
  return { scene };
}
