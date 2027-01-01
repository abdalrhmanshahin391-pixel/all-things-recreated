// The water girl at the door. Not a film: she answers what happens in the form, so every value is on
// a spring that runs live. She is drawn by her own component (aqua-girl); only her manner is here.
import {
  HIP,
  drop,
  figure,
  headAt,
  neckOf,
  type Face,
  type Head,
} from "@/components/aqua-girl/figure.ts";
import { ASK, DROP, TICK, blend, glyph } from "@/components/aqua-girl/film.ts";
import { HAIR, type Spot } from "@/components/aqua-girl/hair.ts";
import {
  TAU,
  clamp,
  dist,
  lerp,
  mod,
  sheet,
  smooth,
  type Layer,
  type Pt,
} from "@/components/aqua-girl/pen.ts";

/**
 * wait: at rest. hello: waves. read: follows what is typed. hide: hands over her eyes, a password is
 * being written. peek: the password is shown, so she looks too. ask: something is wrong or under way,
 * the drop over her head is a question. yes: it is done, the drop is a tick.
 */
export type Mood = "wait" | "hello" | "read" | "hide" | "peek" | "ask" | "yes";

type Pose = {
  weight: number;
  lean: number;
  roll: number;
  yaw: number;
  pitch: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lo: number;
  ro: number;
  browL: number;
  browR: number;
  grin: number;
  lid: number;
  joy: number;
  gazeX: number;
  gazeY: number;
  tuck: number;
};
const REST: Pose = {
  weight: -3,
  lean: 0,
  roll: 3,
  yaw: 0.1,
  pitch: 0,
  lx: 35,
  ly: 81,
  rx: 34,
  ry: 82,
  lo: 0,
  ro: 0,
  browL: 0,
  browR: 0,
  grin: 0,
  lid: 0,
  joy: 0,
  gazeX: 0.2,
  gazeY: 0,
  tuck: 0,
};
const POSES: Record<Mood, Pose> = {
  wait: REST,
  hello: {
    ...REST,
    weight: 4,
    lean: -4,
    roll: -7,
    yaw: -0.3,
    lx: 66,
    ly: -30,
    lo: 1,
    grin: 0.8,
    joy: 1,
    browL: 3,
    browR: 3,
  },
  read: {
    ...REST,
    weight: 3,
    lean: 4,
    roll: 5,
    yaw: 0.65,
    pitch: 0.35,
    gazeX: 1,
    gazeY: 0.5,
    browL: 2,
    browR: 2,
  },
  hide: {
    ...REST,
    weight: 0,
    lean: -1,
    roll: 0,
    yaw: 0,
    pitch: 0.2,
    lx: 17,
    ly: -45,
    rx: 17,
    ry: -45,
    lo: 0.35,
    ro: 0.35,
    lid: 1,
    browL: 4,
    browR: 4,
  },
  peek: {
    ...REST,
    weight: 2,
    lean: 2,
    roll: 5,
    yaw: 0.25,
    pitch: 0.2,
    lx: 17,
    ly: -45,
    rx: 27,
    ry: -14,
    lo: 0.35,
    ro: 0.5,
    gazeX: 0.9,
    gazeY: 0.4,
    browL: 4,
    browR: 7,
    grin: 0.35,
  },
  ask: {
    ...REST,
    weight: -5,
    lean: -3,
    roll: 11,
    yaw: 0.7,
    pitch: -0.4,
    lx: 11,
    ly: -3,
    rx: 74,
    ry: -8,
    ro: 0.75,
    tuck: 1,
    gazeX: 1,
    gazeY: -0.7,
    browL: 0.5,
    browR: 6,
  },
  yes: {
    ...REST,
    weight: 0,
    lean: 0,
    roll: -5,
    yaw: 0.25,
    pitch: -0.4,
    lx: 64,
    ly: -36,
    rx: 64,
    ry: -34,
    lo: 1,
    ro: 1,
    grin: 0.9,
    joy: 1,
    browL: 5,
    browR: 5,
  },
};
/** How quick each part is, and how far it swings past. */
const LIVE: Record<keyof Pose, [hz: number, damp: number]> = {
  weight: [1.5, 0.7],
  lean: [1.9, 0.6],
  roll: [2.2, 0.55],
  yaw: [2.4, 0.7],
  pitch: [2.8, 0.6],
  lx: [3, 0.66],
  ly: [3, 0.66],
  rx: [2.8, 0.66],
  ry: [2.8, 0.66],
  lo: [3, 0.8],
  ro: [3, 0.8],
  browL: [4, 0.6],
  browR: [4, 0.6],
  grin: [4, 0.75],
  lid: [5, 1],
  joy: [6, 1],
  gazeX: [5, 0.9],
  gazeY: [5, 0.9],
  tuck: [3, 0.9],
};
const PARTS = Object.keys(LIVE) as (keyof Pose)[];

/** A weight on a spring, moved on a step at a time. */
class Spring {
  v = 0;
  constructor(
    public x: number,
    private hz: number,
    private damp: number,
  ) {}
  to(goal: number, h: number) {
    const w = TAU * this.hz;
    this.v += ((goal - this.x) * w * w - 2 * this.damp * w * this.v) * h;
    this.x += this.v * h;
    return this.x;
  }
}

/** Where the question and the tick hang, beside her head. */
const AIR: Pt = [122, -236];
/** Seconds after which the light in her hair is where it was (hair.ts counts its waves on it). */
const ROUND = 13;
const STEP = 1 / 120;
const FALL = 900;

export type Greeter = {
  mood: (m: Mood) => void;
  /** Where in the field the writing is, 0 its start, 1 its end. */
  look: (x: number) => void;
  /** Moves her on by some seconds and gives the picture. */
  step: (seconds: number) => void;
  picture: (seed?: number, intro?: number) => Layer[];
};

/** thick: a fuller pen where she is drawn smaller. */
export function greeter(thick = 1): Greeter {
  const k = thick,
    live = Object.fromEntries(PARTS.map((p) => [p, new Spring(REST[p], ...LIVE[p])])) as Record<
      keyof Pose,
      Spring
    >;
  let mood: Mood = "wait",
    since = 0,
    t = 0,
    seen = 0.3,
    blinkAt = 1.4;
  /** 0 the drop sits over her head, 1 it hangs in the air; then what it has become. */
  const out = new Spring(0, 1.7, 0.9),
    toAsk = new Spring(0, 3, 0.45),
    toTick = new Spring(0, 3.2, 0.5),
    crouch = new Spring(0, 4.4, 0.55),
    lagX = new Spring(0, 2.6, 0.35),
    lagY = new Spring(0, 2.8, 0.35),
    slosh = new Spring(0, 1.5, 0.2),
    hem = new Spring(0, 3, 0.4),
    steth = new Spring(0, 1.7, 0.25);

  const air = () => {
    const u = (since - 0.32) / 0.46;
    return mood === "yes" && u > 0 && u < 1 ? 4 * u * (1 - u) : 0;
  };
  const crouched = () =>
    mood !== "yes" ? 0 : since < 0.3 ? 1 : since < 0.76 ? -0.2 : since < 0.9 ? 1 : 0;
  const hipAt = (): Pt => [live.weight.x, -HIP + 26 * clamp(crouch.x, -0.4, 1.2) - 36 * air()];
  const stretch = () => 1 - 0.045 * clamp(crouch.x, -1, 1) + 0.03 * air();
  const breath = () => 0.9 * Math.sin(t * 1.9);
  const headOf = (): Head => {
    const [x, y] = neckOf(hipAt(), live.lean.x, stretch(), breath());
    return {
      x,
      y,
      roll: live.roll.x + live.lean.x * 0.6,
      yaw: live.yaw.x,
      pitch: live.pitch.x,
    };
  };

  /* ---------- her hair: the same loose joints as in the film, moved on as time goes ---------- */
  const names = Object.keys(HAIR.strands);
  const goals = () => {
    const at = headAt(headOf())(-0.35);
    return Object.fromEntries(names.map((n) => [n, HAIR.strands[n].rest.map(at)]));
  };
  const hair = Object.fromEntries(
    Object.entries(goals()).map(([n, p]) => [
      n,
      { at: p.map((q): Pt => [...q]), was: p.map((q): Pt => [...q]) },
    ]),
  );
  const swing = (h: number) => {
    const goal = goals();
    for (const n of names) {
      const { at, was } = hair[n],
        { rest, hold, slack, drag } = HAIR.strands[n];
      at[0] = [...goal[n][0]];
      for (let i = 1; i < at.length; i++) {
        const stiff = hold * slack ** ((i - 1) / 2.2),
          fall = 260 * (i / at.length);
        for (const a of [0, 1] as const) {
          const v = (at[i][a] - was[i][a]) / h,
            pull =
              (goal[n][i][a] - at[i][a]) * stiff * 2.4 -
              v * drag * (1 + 0.6 / i) +
              (a ? fall * 0.12 : 0);
          was[i][a] = at[i][a];
          at[i][a] += v * h + pull * h * h;
        }
      }
      for (let round = 0; round < 6; round++)
        for (let i = 1; i < at.length; i++) {
          const p = at[i - 1],
            q = at[i],
            d = dist(p, q) || 1e-6,
            len = dist(rest[i], rest[i - 1]),
            pull = (d - clamp(d, len * 0.94, len * 1.1)) / d,
            share = i === 1 ? 0 : 0.5,
            dx = (q[0] - p[0]) * pull,
            dy = (q[1] - p[1]) * pull;
          p[0] += dx * share;
          p[1] += dy * share;
          q[0] -= dx * (1 - share);
          q[1] -= dy * (1 - share);
        }
    }
  };
  const spot = (s: Spot): Pt =>
    "head" in s ? headAt(headOf())(-0.35)(s.head) : hair[s.strand].at[s.joint];

  /* ---------- small drops that let go of her hair ---------- */
  type Bead = { at: Pt; v: Pt; r: number; age: number };
  let beads: Bead[] = [],
    dripAt = 0.8,
    dripped = 0;
  const throws = (at: Pt, list: [number, number, number][]) =>
    list.forEach(([vx, vy, r]) => beads.push({ at: [...at], v: [vx, vy], r, age: 0 }));

  let crown = headAt(headOf())(-0.35)([0, -60]),
    hip = hipAt();

  function tickOn(h: number) {
    t += h;
    since += h;
    const pose = POSES[mood],
      // a wave of the hand, and arms that shake for joy
      wave = mood === "hello" ? Math.sin(t * TAU * 2) * smooth(since / 0.4) : 0,
      cheer = mood === "yes" ? Math.sin(t * TAU * 2.3) * smooth((since - 0.7) / 0.3) : 0;
    for (const p of PARTS) {
      let goal = pose[p];
      if (p === "lx") goal += 7 * wave;
      if (p === "ly") goal -= 4 * cheer;
      if (p === "ry") goal += 4 * cheer;
      if (mood === "read" || mood === "peek") {
        if (p === "gazeX") goal = lerp(0.35, 1, seen);
        if (p === "yaw") goal = lerp(goal - 0.25, goal + 0.1, seen);
      }
      // at rest she looks about a little
      if (mood === "wait" && p === "gazeX") goal = 0.55 * Math.sin(t * 0.5) ** 3 + 0.15;
      if (mood === "wait" && p === "weight") goal = 4 * Math.sin(t * 0.42);
      live[p].to(goal, h);
    }
    crouch.to(crouched(), h);
    const away = mood === "ask" || mood === "yes" ? 1 : 0;
    out.to(away, h);
    toAsk.to(away && out.x > 0.7 ? 1 : 0, h);
    toTick.to(mood === "yes" && out.x > 0.8 ? 1 : 0, h);

    const head = headOf(),
      now = headAt(head)(-0.35)([0, -60]),
      vx = (now[0] - crown[0]) / h,
      vy = (now[1] - crown[1]) / h,
      hipNow = hipAt();
    lagX.to(clamp(-vx * 0.035, -11, 11), h);
    lagY.to(clamp(-vy * 0.03, -12, 12), h);
    slosh.to(clamp(-head.roll / 19 - vx * 0.0035, -1.3, 1.3), h);
    hem.to(clamp(((hipNow[1] - hip[1]) / h) * 0.012, -3, 5), h);
    steth.to(clamp((-(hipNow[0] - hip[0]) / h) * 0.12, -7, 7), h);
    crown = now;
    hip = hipNow;
    swing(h);

    if (t > dripAt) {
      const side = dripped++ % 2;
      dripAt = t + 1.1 + 0.5 * (dripped % 3);
      throws(spot(HAIR.tips[side]), [[(side ? 1 : -1) * 14, -26, 2.7 + 0.35 * (dripped % 3)]]);
    }
    beads = beads.filter((b) => b.age < 1.1);
    for (const b of beads) {
      b.age += h;
      b.v[1] += FALL * h;
      b.at[0] += b.v[0] * h;
      b.at[1] += b.v[1] * h;
    }
    if (t > blinkAt + 0.18) blinkAt = t + 2.2 + 1.9 * Math.abs(Math.sin(t * 7.3));
  }

  let left = 0;
  return {
    mood(m) {
      if (m === mood) return;
      mood = m;
      since = 0;
    },
    look(x) {
      seen = clamp(x);
    },
    step(seconds) {
      for (left += Math.min(seconds, 0.1); left >= STEP; left -= STEP) tickOn(STEP);
    },
    picture(seed = 0, intro = 1) {
      const S = sheet(seed, intro, 0.35),
        P = Object.fromEntries(PARTS.map((p) => [p, live[p].x])) as Pose,
        head = headOf(),
        off = air(),
        down = clamp(crouch.x, 0, 1),
        blink = t > blinkAt ? Math.sin((clamp((t - blinkAt) / 0.18) * TAU) / 2) : 0,
        // hands are in front of her once they pass her chin
        up = (y: number, x: number) => y < 6 && x < 34;
      const foot = (s: number): Pt => [
        s * (15 + 2 * down) + s * 3 * off,
        -15 - 36 * off - 9 * off * (s > 0 ? 1 : 0.4),
      ];
      const face: Face = {
        look: [P.gazeX, P.gazeY],
        lid: Math.max(blink, P.lid),
        joy: P.lid > 0.5 ? 0 : P.joy,
        brow: [P.browL, P.browR],
        frown: 0.3 * clamp(P.tuck),
        blush: 0.75 + 0.25 * P.joy,
        puff: 0,
        wide: 0.5 * clamp(out.v / 4),
        mouth: {
          open: clamp(P.grin),
          w: lerp(1, 0.62, clamp(P.tuck)),
          lift: lerp(1, -0.35, clamp(P.tuck)),
          o: 0.4 * clamp(out.v / 4),
        },
      };
      figure(
        S,
        {
          hip: hipAt(),
          lean: P.lean,
          stretch: stretch(),
          breath: breath(),
          feet: [foot(-1), foot(1)],
          hang: off,
          hands: [
            {
              at: [P.lx, P.ly],
              open: clamp(P.lo),
              turn: mood === "hello" ? 14 * Math.sin(t * TAU * 2) : 8 * clamp(P.tuck),
              front: up(P.ly, P.lx),
              tuck: clamp(P.tuck),
            },
            { at: [P.rx, P.ry], open: clamp(P.ro), turn: 0, front: up(P.ry, P.rx) },
          ],
          hem: hem.x,
          steth: steth.x,
          head,
          face,
          hair: HAIR,
          wet: {
            strands: Object.fromEntries(names.map((n) => [n, hair[n].at])),
            slosh: slosh.x,
            lag: [lagX.x, lagY.x],
            t: mod(t, ROUND),
            T: ROUND,
            ring: 0,
            gone: 1,
            jet: 0.24,
            crown: 1 - smooth((out.x - 0.02) / 0.1),
          },
        },
        k,
      );
      if (out.x > 0.03) {
        const u = clamp(out.x, 0, 1.06),
          from = headAt(head)(-0.35)(HAIR.drop),
          at: Pt = [
            lerp(from[0], AIR[0], u),
            lerp(from[1], AIR[1], u) - 4 * 26 * u * (1 - u) + 3 * Math.sin(t * 2.6) * u,
          ],
          ask = clamp(toAsk.x, -0.1, 1.12),
          size = lerp(0.72, 1, smooth(u));
        if (ask < 0.03) S.fill(drop(at, 11 * size, 0), "blue");
        else
          glyph(
            S,
            blend(blend(DROP, ASK, ask), TICK, clamp(toTick.x, -0.05, 1.12)),
            at,
            0.07 * Math.sin(t * 2.6 + 1),
            0.05 * Math.sin(t * 9) * (1 - u),
            k,
            size,
          );
      }
      for (const b of beads) {
        const r = b.r * (1 - smooth((b.age - 0.42) / 0.3)) * smooth(b.age / 0.1);
        if (b.at[1] > -r || r < 0.5) continue;
        S.fill(
          drop(
            b.at,
            r,
            Math.atan2(b.v[0], -b.v[1]) + Math.PI,
            1.35 + Math.min(0.5, Math.abs(b.v[1]) / 700),
          ),
          "blue",
        );
      }
      return S.layers;
    },
  };
}
