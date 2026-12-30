/**
 * The answer sheet behind the hero and the closing section: rows of four small bubbles
 * (A B C D). One bubble in each group is its answer; it fills when the pointer, or a slow
 * drift, comes near and empties again afterwards. Only numbers here; BubbleField draws them.
 */

export type Group = {
  /** Centre of the group. */
  x: number;
  y: number;
  /** Centre of the bubble that fills. */
  ax: number;
  /** How full it is, 0 to 1. */
  fill: number;
};

export type Field = {
  /** Centres of every bubble: x, y, x, y, … */
  bubbles: Float32Array;
  groups: Group[];
  radius: number;
};

const PITCH = 19;
const GROUP_GAP = 28;
const ROW = 32;

/** mulberry32: a small seeded random source, so the sheet is the same on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildField(width: number, height: number, seed = 7): Field {
  const span = PITCH * 3 + GROUP_GAP + PITCH;
  const cols = Math.ceil(width / span) + 1;
  const rows = Math.ceil(height / ROW) + 1;
  // Centred, so both edges are cut the same way.
  const left = (width - (cols * span - GROUP_GAP)) / 2 + PITCH / 2;
  const rng = seeded(seed);
  const bubbles = new Float32Array(cols * rows * 8);
  const groups: Group[] = [];
  let n = 0;
  for (let r = 0; r < rows; r += 1) {
    const y = r * ROW + ROW / 2;
    for (let c = 0; c < cols; c += 1) {
      const x0 = left + c * span;
      for (let i = 0; i < 4; i += 1) {
        bubbles[n++] = x0 + i * PITCH;
        bubbles[n++] = y;
      }
      groups.push({ x: x0 + PITCH * 1.5, y, ax: x0 + Math.floor(rng() * 4) * PITCH, fill: 0 });
    }
  }
  return { bubbles, groups, radius: 6 };
}

/** Where the light drifts when nobody points: a slow loop. `t` in seconds, result in fractions. */
export function drift(t: number) {
  return {
    x: 0.5 + 0.4 * Math.sin(t * 0.23) + 0.06 * Math.sin(t * 0.61 + 1.1),
    y: 0.45 + 0.34 * Math.sin(t * 0.31 + 0.7),
  };
}

/** Seconds a bubble takes to fill and to empty again. */
const FILL_S = 0.22;
const EMPTY_S = 2.8;

/** Moves every answer towards full (near the light) or empty. */
export function stepField(groups: Group[], x: number, y: number, reach: number, dt: number) {
  const near = reach * reach;
  for (const g of groups) {
    const dx = g.x - x;
    const dy = g.y - y;
    g.fill =
      dx * dx + dy * dy < near
        ? Math.min(1, g.fill + dt / FILL_S)
        : Math.max(0, g.fill - dt / EMPTY_S);
  }
}
