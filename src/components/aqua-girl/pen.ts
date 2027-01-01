// The pen the water girl is drawn with: the owner's own pen from Uzywa's Emith films, so the two
// share one kind of line. Every shape is worked out for a moment t; no library and no pictures.

export type Pt = [number, number];
/** ink = lines, word = what she writes on the page, bg = her skin and shoes, blue = water, sky = light on the water, deep = water in shade,
 * mist = thin water, red and rose = the heart she draws, cloth = her scrubs, seam = lines on the scrubs, tube = her stethoscope. */
export type Fill =
  | "ink"
  | "word"
  | "bg"
  | "blue"
  | "sky"
  | "deep"
  | "cloth"
  | "seam"
  | "tube"
  | "white"
  | "mist"
  | "red"
  | "rose";
export type Layer = { d: string; fill: Fill; o: number; alone: boolean };

/* ---------- the pen: every line is worked out for a moment t, no library ---------- */
export const TAU = Math.PI * 2,
  RAD = Math.PI / 180;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix = (p: Pt, q: Pt, k: number): Pt => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
export const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const bump = (t: number, a: number, d: number) => {
  const u = (t - a) / d;
  return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI);
};
export const span = (t: number, a: number, b: number, r = 0.3) =>
  smooth((t - a) / r) * (1 - smooth((t - b) / r));
export const rot = (x: number, y: number, a: number): Pt => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
export const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
export const noise = (x: number, k: number) => {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f);
  return lerp(hash(i + k * 57.3), hash(i + 1 + k * 57.3), u);
};
export const mod = (a: number, n: number) => ((a % n) + n) % n;

export function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, out: Pt[], step = 5) {
  const n = Math.max(3, Math.ceil((dist(p0, p1) + dist(p1, p2) + dist(p2, p3)) / step));
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      u = 1 - t,
      a = u * u * u,
      b = 3 * u * u * t,
      c = 3 * u * t * t,
      d = t * t * t;
    out.push([
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    ]);
  }
}
/* "M x y C ... L ..." to a run of points */
export const DRAWN = new Map<string, Pt[]>();
export function trace(d: string, step?: number): Pt[] {
  const key = d + step;
  const known = DRAWN.get(key);
  if (known) return known;
  const out: Pt[] = [];
  let cur: Pt = [0, 0];
  for (const [, c, rest] of d.matchAll(/([MCL])([^MCL]*)/g)) {
    const v = rest
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (c === "M") {
      cur = [v[0], v[1]];
      out.push(cur);
    } else if (c === "C")
      for (let i = 0; i < v.length; i += 6) {
        const e: Pt = [v[i + 4], v[i + 5]];
        bez(cur, [v[i], v[i + 1]], [v[i + 2], v[i + 3]], e, out, step);
        cur = e;
      }
    else
      for (let i = 0; i < v.length; i += 2) {
        const e: Pt = [v[i], v[i + 1]];
        bez(cur, mix(cur, e, 0.33), mix(cur, e, 0.66), e, out, step);
        cur = e;
      }
  }
  if (DRAWN.size < 400) DRAWN.set(key, out); // lines that never change are worked out once
  return out;
}
/* a smooth curve through points */
export function through(p: Pt[], n = 7) {
  const out: Pt[] = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(p.length - 1, i + 2)];
    const lb = dist(b, c) || 1e-6,
      la = dist(a, b) || lb,
      lc = dist(c, d) || lb;
    const m = (u: Pt, w: Pt, l1: number, l2: number) => [
      ((w[0] - u[0]) * lb) / (l1 + l2),
      ((w[1] - u[1]) * lb) / (l1 + l2),
    ];
    const m1 = m(a, c, la, lb),
      m2 = m(b, d, lb, lc);
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        t2 = t * t,
        t3 = t2 * t,
        h1 = 2 * t3 - 3 * t2 + 1,
        h2 = t3 - 2 * t2 + t,
        h3 = 3 * t2 - 2 * t3,
        h4 = t3 - t2;
      out.push([
        h1 * b[0] + h2 * m1[0] + h3 * c[0] + h4 * m2[0],
        h1 * b[1] + h2 * m1[1] + h3 * c[1] + h4 * m2[1],
      ]);
    }
  }
  return out;
}
export const f1 = (v: number) => Math.round(v * 10) / 10;
export const poly = (pts: Pt[]) => "M" + pts.map((p) => f1(p[0]) + " " + f1(p[1])).join("L") + "Z";
export const soft = (pts: Pt[]) => {
  const n = pts.length,
    mid = (i: number) => {
      const a = pts[i % n],
        b = pts[(i + 1) % n];
      return f1((a[0] + b[0]) / 2) + " " + f1((a[1] + b[1]) / 2);
    };
  let d = "M" + mid(0);
  for (let i = 1; i <= n; i++)
    d += "Q" + f1(pts[i % n][0]) + " " + f1(pts[i % n][1]) + " " + mid(i);
  return d + "Z";
};
export const disc = (x: number, y: number, rx: number, ry = rx, a = 0, n = 18) => {
  const o: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const [u, v] = rot(rx * Math.cos((k / n) * TAU), ry * Math.sin((k / n) * TAU), a);
    o.push([x + u, y + v]);
  }
  return o;
};

/* an ink line: thin where the pen lands and lifts, fuller in the middle; the part a..b of it */
export function ink(
  src: Pt[],
  w: number,
  id: number,
  seed: number,
  a = 0,
  b = 1,
  amp = 1,
  taper = 0.55,
) {
  if (b - a < 0.004 || w < 0.25 || src.length < 2) return "";
  const pts = src.map((p, i): Pt => [
    p[0] + amp * noise(i * 0.085, id * 3 + seed * 101),
    p[1] + amp * noise(i * 0.085, id * 3 + 1 + seed * 101),
  ]);
  const n = pts.length,
    at = [0];
  for (let i = 1; i < n; i++) at.push(at[i - 1] + dist(pts[i], pts[i - 1]));
  const L = at[n - 1],
    s0 = a * L,
    s1 = b * L,
    run: [number, number, number][] = [];
  const cut = (s: number): [number, number, number] => {
    let i = 1;
    while (i < n - 1 && at[i] < s) i++;
    const k = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k), s];
  };
  run.push(cut(s0));
  for (let i = 0; i < n; i++)
    if (at[i] > s0 + 0.5 && at[i] < s1 - 0.5) run.push([pts[i][0], pts[i][1], at[i]]);
  run.push(cut(s1));
  const left: Pt[] = [],
    right: Pt[] = [],
    m = run.length,
    soften = Math.min(16, L * 0.4) || 1;
  type End = [number, number, number, number, number];
  let e0: End = [0, 0, 1, 0, 0],
    e1: End = e0,
    pd: Pt | undefined;
  for (let i = 0; i < m; i++) {
    const p = run[i],
      q = run[Math.max(0, i - 1)],
      r = run[Math.min(m - 1, i + 1)];
    let dx = r[0] - q[0],
      dy = r[1] - q[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const end = Math.min(p[2] - s0, s1 - p[2]);
    const h =
      (w / 2) *
      (taper + (1 - taper) * smooth(end / soften)) *
      (1 + 0.13 * noise(p[2] * 0.03, id * 7 + 2));
    const turn = pd ? Math.atan2(pd[0] * dy - pd[1] * dx, pd[0] * dx + pd[1] * dy) : 0;
    if (pd && Math.abs(turn) > 0.45)
      for (const k of [0.33, 0.66]) {
        const [u, v] = rot(pd[0], pd[1], turn * k),
          [mx, my] = mix([q[0], q[1]], [p[0], p[1]], k);
        if (turn > 0) left.push([mx + v * h, my - u * h]);
        else right.push([mx - v * h, my + u * h]);
      }
    pd = [dx, dy];
    left.push([p[0] + dy * h, p[1] - dx * h]);
    right.push([p[0] - dy * h, p[1] + dx * h]);
    if (!i) e0 = [p[0], p[1], dx, dy, h];
    if (i === m - 1) e1 = [p[0], p[1], dx, dy, h];
  }
  const cap = ([x, y, dx, dy, h]: End, s: number) =>
    [-50, 0, 50].map((g): Pt => {
      const [u, v] = rot(dx * s, dy * s, g * RAD);
      return [x + u * h, y + v * h];
    });
  return soft([...left, ...cap(e1, 1), ...right.reverse(), ...cap(e0, -1)]);
}

/* ---------- a sheet of paper: scenes put layers on it ---------- */
/* intro 0..1 is how far the picture has drawn itself; each line has its own place o in that order */
export function sheet(seed: number, intro: number, amp: number) {
  const layers: Layer[] = [];
  const on = (o: number, d = 0.22) => (intro >= 1 ? 1 : smooth((intro - o * (1 - d)) / d));
  const add = (d: string, fill: Fill, op = 1, alone = false) => {
    if (!d) return;
    const p = layers[layers.length - 1];
    if (!alone && p && !p.alone && p.fill === fill && p.o === 1 && op === 1) p.d += d;
    else layers.push({ d, fill, o: Math.round(op * 100) / 100, alone });
  };
  const S = {
    layers,
    id: 0,
    on,
    add,
    /** An ink line, as far as it has been drawn. */
    line(pts: Pt[], w: number, o = 0, fill: Fill = "ink", a = 0, b = 1, taper?: number) {
      add(ink(pts, w, ++S.id, seed, a, a + (b - a) * on(o), amp, taper), fill);
    },
    /** A filled shape with straight sides; "bg" hides what is behind it. */
    mask(pts: Pt[], o = 0, fill: Fill = "bg") {
      const k = on(o, 0.3);
      if (k > 0.02) add(poly(pts), fill, k, true);
    },
    /** A filled shape with eased corners. */
    fill(pts: Pt[], fill: Fill, o = 0) {
      const k = on(o, 0.3);
      if (k > 0.02) add(soft(pts), fill, k, true);
    },
  };
  return S;
}
export type Sheet = ReturnType<typeof sheet>;
