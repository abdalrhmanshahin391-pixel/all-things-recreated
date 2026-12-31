// Time for the water girl's film: values that ease between keys, and springs that lag and swing past.
import { TAU, clamp, lerp, mod } from "./pen.ts";

/* ---------- time: keys that ease, and springs that lag and overshoot ---------- */
/* keys: [t, value] rows for one loop of length T. Between keys the value eases, never overshoots. */
export type Key = [number, number];
export type Curve = (t: number) => number;
export function track(T: number, keys: Key[]): Curve {
  const n = keys.length,
    at = (i: number) => {
      const k = Math.floor(i / n),
        r = keys[mod(i, n)];
      return [r[0] + k * T, r[1]];
    };
  return (t) => {
    t = mod(t, T);
    let i = n - 1;
    while (i >= 0 && keys[i][0] > t) i--;
    const A = at(i - 1),
      B = at(i),
      C = at(i + 1),
      D = at(i + 2),
      dt = C[0] - B[0],
      u = clamp((t - B[0]) / dt),
      u2 = u * u,
      u3 = u2 * u;
    const s1 = (B[1] - A[1]) / (B[0] - A[0]),
      s2 = (C[1] - B[1]) / dt,
      s3 = (D[1] - C[1]) / (D[0] - C[0]);
    const m = (p: number, q: number) => (p * q <= 0 ? 0 : (2 * p * q) / (p + q));
    return (
      (2 * u3 - 3 * u2 + 1) * B[1] +
      (u3 - 2 * u2 + u) * dt * m(s1, s2) +
      (3 * u2 - 2 * u3) * C[1] +
      (u3 - u2) * dt * m(s2, s3)
    );
  };
}
/* a weight on a spring pulled along by goal(t): hz = how quick, damp < 1 = it swings past. Worked out once, loops cleanly. */
export function spring(T: number, goal: Curve, hz: number, damp: number): Curve {
  const N = Math.round(T * 120),
    h = T / N,
    w = TAU * hz,
    out = new Float32Array(N + 1);
  let x = goal(0),
    v = 0;
  for (let i = 0; i <= 3 * N; i++) {
    if (i >= 2 * N) out[i - 2 * N] = x;
    for (let k = 0; k < 2; k++) {
      v += (((goal((i + k / 2) * h) - x) * w * w - 2 * damp * w * v) * h) / 2;
      x += (v * h) / 2;
    }
  }
  return (t) => {
    const p = mod(t, T) / h,
      i = Math.min(N - 1, Math.floor(p));
    return lerp(out[i], out[i + 1], p - i);
  };
}
export const speed = (f: Curve, t: number, h = 0.02) => (f(t + h) - f(t - h)) / (2 * h);
