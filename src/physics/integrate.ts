import { derivative, type State } from './cr3bp';

/**
 * Adaptive Dormand–Prince 5(4) integrator for the CR3BP. Used for the
 * catalogue orbits, which pass close to the Moon (NRHO) and are very
 * unstable (Sun–Earth halos), so a fixed step isn't accurate enough.
 */
const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];

export interface Sample {
  t: number;
  s: State;
}

export interface IntegrateOptions {
  tol?: number;
  /** Largest step, so the output has enough points to draw smoothly. */
  maxStep?: number;
}

/** Integrate from t0 to t1 (either direction). Returns every accepted step, ending exactly at t1. */
export function integrate(mu: number, s0: State, t0: number, t1: number, opts: IntegrateOptions = {}): Sample[] {
  const tol = opts.tol ?? 1e-12;
  const dir = Math.sign(t1 - t0) || 1;
  const maxStep = opts.maxStep ?? Math.abs(t1 - t0) / 50;
  let h = Math.min(maxStep, Math.abs(t1 - t0) / 100) * dir;
  let t = t0;
  let s = s0.slice() as State;
  const out: Sample[] = [{ t, s }];
  const k: number[][] = new Array(7);
  let guard = 0;
  while ((t1 - t) * dir > 1e-15 && guard++ < 2_000_000) {
    if ((t + h - t1) * dir > 0) h = t1 - t;
    for (let i = 0; i < 7; i++) {
      const si = s.slice() as State;
      for (let j = 0; j < i; j++) for (let n = 0; n < 6; n++) si[n] += h * A[i][j] * k[j][n];
      k[i] = derivative(mu, si);
    }
    const s5 = s.slice() as State;
    let err = 0;
    for (let n = 0; n < 6; n++) {
      let d5 = 0;
      let d4 = 0;
      for (let i = 0; i < 7; i++) {
        d5 += B5[i] * k[i][n];
        d4 += B4[i] * k[i][n];
      }
      s5[n] += h * d5;
      const sc = tol + tol * Math.max(Math.abs(s[n]), Math.abs(s5[n]));
      err = Math.max(err, Math.abs(h * (d5 - d4)) / sc);
    }
    if (err <= 1) {
      t += h;
      s = s5;
      out.push({ t, s });
    }
    const factor = err === 0 ? 5 : Math.min(5, Math.max(0.2, 0.9 * err ** -0.2));
    h = dir * Math.min(Math.abs(h * factor), maxStep);
  }
  return out;
}

/** State at time t1 only. */
export const flow = (mu: number, s0: State, dt: number, tol = 1e-12): State => {
  const r = integrate(mu, s0, 0, dt, { tol, maxStep: Math.abs(dt) });
  return r[r.length - 1].s;
};
