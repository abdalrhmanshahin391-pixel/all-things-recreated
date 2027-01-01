// The water girl juggles the years of study: a ball of water for each, with its number on it. They go
// up from one hand, over her head, into the other and straight back across. Like film.ts, every picture
// is worked out for a moment t and the round ends where it began.
import { figure, headAt, neckOf, type Head } from "./figure.ts";
import { HAIR } from "./hair.ts";
import { TAU, bump, clamp, disc, lerp, mod, sheet, span, through, type Pt } from "./pen.ts";
import { speed, spring } from "./time.ts";
import { strand } from "./water.ts";
import type { WaterGirl } from "./film.ts";

/** Seconds between two throws. */
const BEAT = 0.68;
/** The moment that stands for her when nothing may move. */
export const STILL = 0.3;
const R = 22;

/** Her wrists at a moment: both swing out and up together, one throwing and the other catching. */
function wrist(side: number, t: number): Pt {
  const u = (1 - Math.cos((t / BEAT) * TAU)) / 2;
  return [side * lerp(58, 78, u), lerp(-100, -132, u)];
}
const held = (side: number, t: number): Pt => {
  const [x, y] = wrist(side, t);
  return [x + side * 8, y - 26];
};

/** Where a ball is, q beats after it came into the hand that throws; `slots` beats take it all round. */
function ballAt(q: number, slots: number, t: number): Pt {
  const from = held(1, BEAT / 2),
    to = held(-1, BEAT / 2);
  if (q < 0.5) return held(1, t);
  if (q < slots - 1.5) {
    const u = (q - 0.5) / (slots - 2);
    return [
      lerp(from[0], to[0], u) + 52 * Math.sin(u * TAU),
      lerp(from[1], to[1], u) - 4 * 282 * u * (1 - u),
    ];
  }
  if (q < slots - 1) return held(-1, t);
  const u = q - slots + 1,
    a = held(-1, 0),
    b = held(1, 0);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 4 * Math.sin(u * Math.PI)];
}

/** The digits, as the pen writes them: lines, and curves through points ("~"). */
const DIGITS: ("~" | Pt)[][][] = [
  [
    [
      "~",
      [1, -8.5],
      [-5, -5],
      [-5.6, 2],
      [-3, 7.5],
      [1, 8.3],
      [5, 5],
      [5.6, -2],
      [3.4, -7.5],
      [0, -8.5],
    ],
  ],
  [
    [
      [-3.6, -5],
      [1, -8.5],
      [1, 8.5],
    ],
  ],
  [
    ["~", [-5, -4.5], [-2.6, -8], [2, -8.4], [5, -5], [3.6, -0.6], [-5, 8]],
    [
      [-5, 8],
      [5.6, 8],
    ],
  ],
  [
    ["~", [-4.6, -6.6], [0, -8.6], [4.4, -5.6], [3.4, -1.6], [-0.6, -0.4]],
    ["~", [-0.6, -0.4], [4.2, 1], [5.2, 4.6], [1, 8.5], [-5, 6.2]],
  ],
  [
    [
      [2.6, 8.5],
      [2.6, -8.5],
      [-6, 3.6],
      [6.4, 3.6],
    ],
  ],
  [
    [
      [5, -8.2],
      [-3.6, -8.2],
      [-4.4, -0.8],
    ],
    ["~", [-4.4, -0.8], [0.4, -2.2], [5, 1], [4.4, 6], [0, 8.5], [-5, 6.4]],
  ],
  [
    [
      "~",
      [4, -8],
      [-2, -5],
      [-5.2, 1.6],
      [-3.6, 7],
      [1, 8.5],
      [5, 5.4],
      [4.2, 0.6],
      [0, -1],
      [-4.6, 2.4],
    ],
  ],
  [
    [
      [-5.4, -8.2],
      [5.4, -8.2],
      [-1.4, 8.5],
    ],
  ],
  [
    [
      "~",
      [0, -0.6],
      [-4.4, -4],
      [0, -8.6],
      [4.4, -4],
      [0, -0.6],
      [-5, 4],
      [0, 8.6],
      [5, 4],
      [0, -0.6],
    ],
  ],
  [
    [
      "~",
      [4.6, -2.4],
      [0, 1],
      [-4.2, -0.6],
      [-5, -5.4],
      [-1, -8.5],
      [3.6, -7],
      [5.2, -1.6],
      [2, 5],
      [-4, 8],
    ],
  ],
];

/** `numbers` are the years; `lit` says which of them stands out just now, if any. */
export const juggler =
  (numbers: number[], lit: () => number | null) =>
  (k = 1): WaterGirl => {
    const slots = Math.max(numbers.length, 5),
      T = slots * BEAT * 2;
    const turns = (t: number, n: number, late = 0) => Math.sin(((t - late) / T) * TAU * n);
    const hipAt = (t: number): Pt => [2.4 * turns(t, 2), -86 + 2.2 * Math.cos((t / BEAT) * TAU)];
    const lean = (t: number) => 1.6 * turns(t, 2, 0.2),
      breath = (t: number) => 0.9 * turns(t, 4);
    const headOf = (t: number): Head => {
      const [x, y] = neckOf(hipAt(t), lean(t), 1, breath(t));
      return { x, y, roll: 4 * turns(t, 2, 0.4), yaw: 0.3 * turns(t, 2, 0.1), pitch: -0.5 };
    };
    const strands = Object.entries(HAIR.strands).map(
      ([name, { rest, ...loose }]) =>
        [name, strand(T, (t) => rest.map(headAt(headOf(t))(-0.35)), loose)] as const,
    );
    const crownX = (t: number) => headAt(headOf(t))(-0.35)([0, -60])[0],
      lag = spring(T, (t) => clamp(-speed(crownX, t) * 0.035, -11, 11), 2.6, 0.3),
      slosh = spring(T, (t) => clamp(-headOf(t).roll / 19, -1.3, 1.3), 1.5, 0.16),
      steth = spring(T, (t) => clamp(-speed((u) => hipAt(u)[0], t) * 0.12, -7, 7), 1.7, 0.2);

    function scene(time: number, seed = 0, intro = 1) {
      const t = mod(time, T),
        S = sheet(seed, intro, 0.35),
        hip = hipAt(t),
        joy = span(t, T * 0.56, T * 0.56 + 1.5, 0.15);
      /** A place on the page, outward and down from her shoulders. */
      const mine = (side: number): Pt => {
        const [x, y] = wrist(side, t);
        return [side * (x - hip[0] - 1.29 * lean(t)), y - hip[1] + 74 + breath(t)];
      };
      figure(
        S,
        {
          hip,
          lean: lean(t),
          stretch: 1,
          breath: breath(t),
          feet: [
            [-16, -15],
            [16, -15],
          ],
          hang: 0,
          hands: [
            { at: mine(-1), open: 0.7, turn: 0 },
            { at: mine(1), open: 0.7, turn: 0 },
          ],
          hem: 0,
          steth: steth(t),
          head: headOf(t),
          face: {
            look: [0.55 * turns(t, 2, 0.1), -0.9],
            lid: Math.max(...[0.12, 0.41, 0.9].map((a) => bump(t, a * T, 0.18))),
            joy,
            brow: [3, 3],
            frown: 0,
            blush: 0.85,
            puff: 0,
            wide: 0.25 * (1 - joy),
            mouth: { open: lerp(0.45, 0.9, joy), w: 0.95, lift: 1, o: 0 },
          },
          hair: HAIR,
          wet: {
            strands: Object.fromEntries(strands.map(([name, f]) => [name, f(t)])),
            slosh: slosh(t),
            lag: [lag(t), 0],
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

      const on = lit();
      numbers.forEach((n, i) => {
        const at = ballAt(mod(t / BEAT - i, slots), slots, t),
          out = n === on,
          r = (out ? R + 5 : R) + 0.8 * k,
          o = 0.3 + (0.5 * i) / slots,
          size = (r / R) * 1.12;
        S.fill(disc(at[0], at[1], r + 2.2 * k, r + 2.2 * k, 0, 28), "ink", o);
        S.fill(disc(at[0], at[1], r, r, 0, 28), out ? "white" : "blue", o);
        if (!out) S.fill(disc(at[0] - r * 0.52, at[1] - r * 0.56, 3.6, 2.5, -0.7, 10), "sky", o);
        S.id = 800 + 10 * i;
        for (const stroke of DIGITS[n] ?? []) {
          const bends = stroke[0] === "~",
            points = stroke
              .filter((p): p is Pt => p !== "~")
              .map(([x, y]): Pt => [at[0] + x * size, at[1] + y * size]);
          S.line(
            bends ? through(points) : points,
            3.5 * size,
            o,
            out ? "blue" : "white",
            0,
            1,
            0.9,
          );
        }
      });
      return S.layers;
    }
    return { scene };
  };
