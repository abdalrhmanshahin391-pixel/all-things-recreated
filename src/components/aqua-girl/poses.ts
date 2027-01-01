// The water girl standing still in a pose, for the pictures of the inbox: asking, asleep, reading and
// so on. Each pose is how she stands and looks, and what is drawn round her or in her hands.
import { ASK, glyph, type WaterGirl } from "./film.ts";
import { HIP, drop, figure, headAt, neckOf, type Face, type Hand } from "./figure.ts";
import { HAIR } from "./hair.ts";
import { disc, rot, sheet, through, trace, type Pt, type Sheet } from "./pen.ts";
import { strand, tube } from "./water.ts";

type Draw = (S: Sheet, k: number) => void;
type Mouth = Partial<Face["mouth"]>;
type Stand = {
  /** Her head's turn in degrees, the way she faces, and up (-) or down (+). */
  head?: [number, number, number];
  lean?: number;
  /** How high her shoes are off the ground. */
  hop?: number;
  hands: [Hand, Hand];
  face?: Partial<Omit<Face, "mouth">> & { mouth?: Mouth };
  behind?: Draw;
  before?: Draw;
};

const hand = (out: number, down: number, open = 0, more: Partial<Hand> = {}): Hand => ({
  at: [out, down],
  open,
  turn: 0,
  ...more,
});
const shift = (p: Pt[], x: number, y: number, size = 1, turn = 0) =>
  p.map(([a, b]): Pt => {
    const [u, v] = rot(a * size, b * size, turn);
    return [x + u, y + v];
  });
const shut = (p: Pt[]) => [...p, p[0], p[1]];
/** A shape in the girl's own manner: filled, with an ink line round it. */
function thing(S: Sheet, p: Pt[], fill: Parameters<Sheet["fill"]>[1], k: number) {
  S.mask(p, 0, fill);
  S.line(shut(p), 4 * k, 0, "ink", 0, 1, 1);
}

const HEART = trace(
  "M0 30 C-16 18 -34 4 -34 -14 C-34 -32 -10 -38 0 -19 C10 -38 34 -32 34 -14 C34 4 16 18 0 30",
  4,
);
const CLOUD = trace(
  "M-36 16 C-54 16 -56 -8 -36 -10 C-36 -32 -6 -38 3 -20 C16 -32 38 -20 34 -5 C52 -4 52 16 34 16 L-36 16",
  4,
);
const BULB = trace(
  "M-10 22 C-10 10 -25 4 -25 -12 C-25 -28 -13 -38 0 -38 C13 -38 25 -28 25 -12 C25 4 10 10 10 22 L-10 22",
  4,
);
/** A spark with four points. */
const spark = (S: Sheet, x: number, y: number, r: number) =>
  S.mask(
    shift(
      trace("M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10", 2),
      x,
      y,
      r / 10,
    ),
    0,
    "blue",
  );
function zed(S: Sheet, x: number, y: number, r: number, k: number) {
  const w = (3 + r * 0.22) * k;
  for (const line of [
    [
      [x - r, y - r],
      [x + r, y - r],
    ],
    [
      [x + r, y - r],
      [x - r, y + r],
    ],
    [
      [x - r, y + r],
      [x + r, y + r],
    ],
  ] as Pt[][])
    S.line(line, w, 0, "blue", 0, 1, 1);
}

const STANDS = {
  ask: {
    head: [11, 0.35, -0.3],
    lean: 2,
    hands: [hand(64, 26, 0.9, { turn: 18 }), hand(64, 26, 0.9, { turn: 18 })],
    face: { look: [0.8, -0.7], brow: [5, 7], frown: -0.4, mouth: { w: 0.55, lift: -0.3 } },
    before: (S, k) => glyph(S, ASK, [122, -262], 0.12, 0, k, 1.5),
  },
  excited: {
    head: [-5, 0, -0.5],
    hop: 30,
    hands: [hand(44, -14, 0, { front: true }), hand(44, -14, 0, { front: true })],
    face: { wide: 1, brow: [6, 6], blush: 1, mouth: { open: 1, w: 1.15 } },
    behind: (S) => {
      spark(S, 104, -290, 23);
      spark(S, 142, -232, 14);
      spark(S, 96, -196, 10);
      spark(S, -140, -286, 13);
      spark(S, -136, -142, 16);
    },
  },
  sleep: {
    head: [17, 0.1, 0.5],
    lean: 3,
    hands: [hand(34, 82), hand(41, -5, 0, { front: true, tuck: 1, turn: 10 })],
    face: { lid: 1, brow: [-1, -1], mouth: { w: 0.5, lift: 0.5 } },
    before: (S, k) => {
      zed(S, 92, -262, 9, k);
      zed(S, 122, -302, 13, k);
      zed(S, 160, -350, 18, k);
    },
  },
  read: {
    head: [-3, 0, 0.9],
    hands: [hand(43, 42), hand(43, 42)],
    face: { look: [0, 1], lid: 0.25, brow: [1, 1], mouth: { w: 0.7, lift: 0.8 } },
    before: (S, k) => {
      const y = -128;
      for (const s of [-1, 1]) {
        const at = (p: Pt[]) => p.map(([a, b]): Pt => [a * s, y + b]);
        thing(
          S,
          at([
            [0, -33],
            [24, -41],
            [46, -39],
            [47, 27],
            [24, 26],
            [0, 33],
          ]),
          "white",
          k,
        );
        thing(
          S,
          at([
            [0, -20],
            [25, -27],
            [52, -26],
            [52, 32],
            [25, 31],
            [0, 38],
          ]),
          "blue",
          k,
        );
        // her thumbs on its edges
        S.fill(disc(s * 51, y + 10, 8.5 + k, 6.2 + k), "ink");
        S.fill(disc(s * 51, y + 10, 8.5 - k, 6.2 - k), "bg");
      }
      S.fill(drop([27, y + 5], 9, 0), "white");
    },
  },
  idea: {
    head: [6, 0.5, -0.4],
    hands: [hand(38, 78), hand(62, -14, 0)],
    face: { look: [0.8, -0.8], wide: 0.6, brow: [5, 6], mouth: { open: 0.8, w: 0.9 } },
    before: (S, k) => {
      // one finger up
      const up: Pt[] = [
        [70, -182],
        [73, -207],
      ];
      S.fill(
        tube(up, () => 5.4, 1.7 * k),
        "ink",
      );
      S.fill(
        tube([[69, -176], ...up.slice(1)] as Pt[], () => 5.4, -1.7 * k),
        "bg",
      );
      const [x, y] = [128, -284];
      for (const a of [-100, -55, -10, 35, 80].map((d) => ((d - 80) * Math.PI) / 180))
        S.line(
          [
            [x + 40 * Math.cos(a), y - 12 + 40 * Math.sin(a)],
            [x + 54 * Math.cos(a), y - 12 + 54 * Math.sin(a)],
          ],
          5.5 * k,
          0,
          "blue",
          0,
          1,
          1,
        );
      thing(S, shift(BULB, x, y), "mist", k);
      S.line(
        [
          [x - 6, y + 20],
          [x - 8, y - 8],
          [x, y - 1],
          [x + 8, y - 8],
          [x + 6, y + 20],
        ],
        3.2 * k,
        0,
        "blue",
      );
      thing(
        S,
        [
          [x - 10, y + 23],
          [x + 10, y + 23],
          [x + 8, y + 36],
          [x - 8, y + 36],
        ],
        "blue",
        k,
      );
    },
  },
  announce: {
    head: [-4, 0.8, -0.3],
    lean: -3,
    hands: [hand(44, 58, 0.2), hand(54, 2, 0)],
    face: { joy: 0, brow: [5, 5], look: [0.6, -0.2], mouth: { open: 0.7, w: 0.8 } },
    before: (S, k) => {
      const turn = -0.3,
        at = (p: Pt[]) => shift(p, 42, -184, 1, turn);
      thing(
        S,
        at([
          [12, 8],
          [25, 8],
          [22, 32],
          [11, 32],
        ]),
        "white",
        k,
      );
      thing(
        S,
        at(
          through(
            [
              [0, -11],
              [30, -17],
              [70, -40],
              [70, 40],
              [30, 17],
              [0, 11],
            ],
            1,
          ),
        ),
        "blue",
        k,
      );
      thing(S, at(disc(70, 0, 11, 41, 0, 30)), "mist", k);
      thing(S, at(disc(0, 0, 5.5, 12, 0, 18)), "white", k);
      for (const [a, far] of [
        [-0.42, 62],
        [0, 66],
        [0.42, 62],
      ])
        S.line(
          at([
            [34 + far * Math.cos(a), far * Math.sin(a) * 1.5],
            [34 + (far + 20) * Math.cos(a), (far + 20) * Math.sin(a) * 1.5],
          ]),
          6 * k,
          0,
          "blue",
          0,
          1,
          1,
        );
    },
  },
  love: {
    head: [7, 0, 0.1],
    hands: [hand(28, 52), hand(28, 52)],
    face: { joy: 1, blush: 1, brow: [3, 3], mouth: { w: 1, lift: 1.3 } },
    before: (S, k) => {
      const heart = shift(HEART, 0, -128, 1.12);
      thing(S, heart, "red", k);
      S.line(shift(trace("M-24 -10 C-25 -19 -19 -24 -12 -23", 2), 0, -128, 1.12), 4 * k, 0, "rose");
      for (const s of [-1, 1]) {
        S.fill(disc(s * 27, -103, 9 + 1.8 * k, 8 + 1.8 * k), "ink");
        S.fill(disc(s * 27, -103, 9 - 1.8 * k, 8 - 1.8 * k), "bg");
      }
      S.fill(shift(HEART, 112, -262, 0.5, 0.2), "red");
      S.fill(shift(HEART, 138, -312, 0.32, -0.15), "red");
    },
  },
  sad: {
    head: [9, -0.1, 0.9],
    lean: 1,
    hands: [hand(30, 83), hand(30, 83)],
    face: { look: [0, 0.8], brow: [1, 1], frown: -1.5, blush: 0.5, mouth: { w: 0.75, lift: -1.1 } },
    before: (S, k) => {
      thing(S, shift(CLOUD, 126, -302, 1.05), "mist", k);
      for (const [x, y] of [
        [100, -262],
        [126, -246],
        [152, -262],
      ])
        S.fill(drop([x, y], 6.5, 0), "blue");
    },
  },
  alert: {
    head: [-3, 0, -0.2],
    hands: [
      hand(44, -14, 0.5, { front: true, tuck: 0.3 }),
      hand(44, -14, 0.5, { front: true, tuck: 0.3 }),
    ],
    face: { wide: 1.4, brow: [8, 8], frown: -0.5, mouth: { o: 1 } },
    before: (S, k) => {
      const fat = 0.8 * (k - 1);
      S.fill(
        tube(
          [
            [122, -318],
            [122, -292],
            [122, -262],
          ],
          (v) => 11.5 - 5 * v + fat,
        ),
        "blue",
      );
      S.fill(disc(122, -234, 9.5 + fat), "blue");
    },
  },
} satisfies Record<string, Stand>;

export type Pose = keyof typeof STANDS;

/** A film of one picture: she stands in `name` and nothing moves. */
export const posed =
  (name: Pose) =>
  (thick = 1): WaterGirl => ({
    scene(_time, seed = 0, intro = 1) {
      const stand: Stand = STANDS[name],
        S = sheet(seed, intro, 0.35),
        hop = stand.hop ?? 0,
        lean = stand.lean ?? 0,
        hip: Pt = [0, -HIP - hop],
        [roll, yaw, pitch] = stand.head ?? [0, 0, 0],
        [x, y] = neckOf(hip, lean, 1, 0),
        head = { x, y, roll, yaw, pitch };
      const { plume } = HAIR.strands,
        rest = plume.rest.map(headAt(head)(-0.35)),
        hangs = strand(2, () => rest, plume)(0);
      const foot = (s: number): Pt => [s * (hop ? 19 : 15), -15 - hop * (s > 0 ? 1.15 : 0.9)];
      stand.behind?.(S, thick);
      figure(
        S,
        {
          hip,
          lean,
          stretch: 1,
          breath: 0,
          feet: [foot(-1), foot(1)],
          hang: hop ? 0.8 : 0,
          hands: stand.hands,
          hem: 0,
          steth: 0,
          head,
          face: {
            look: [0, 0],
            lid: 0,
            joy: 0,
            brow: [0, 0],
            frown: 0,
            blush: 0.8,
            puff: 0,
            wide: 0,
            ...stand.face,
            mouth: { open: 0, w: 1, lift: 1, o: 0, ...stand.face?.mouth },
          },
          hair: HAIR,
          wet: {
            strands: { plume: hangs },
            slosh: -roll / 19,
            lag: [0, 0],
            t: 1,
            T: 13,
            ring: 0,
            gone: 0,
            jet: 0.24,
            crown: 1,
          },
        },
        thick,
      );
      stand.before?.(S, thick);
      return S.layers;
    },
  });
