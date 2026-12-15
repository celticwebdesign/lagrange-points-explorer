import raw from '../data/orbits.json';
import { lagrangePoints, type PointName, type State, type Vec3 } from './cr3bp';
import { flow, integrate, type Sample } from './integrate';

/** A periodic orbit from JPL's catalogue, in the catalogue's own units. */
export interface CatalogueOrbit {
  id: string;
  system: 'sun-earth' | 'earth-moon';
  point: PointName;
  family: 'halo' | 'NRHO';
  mass_ratio: number;
  lunit_km: number;
  tunit_s: number;
  state: State;
  period: number;
  jacobi: number;
  stability: number;
  api_url: string;
}

export const ORBITS = raw.orbits as CatalogueOrbit[];
export const ORBIT_SOURCE = { name: raw.source, url: raw.source_url, fetched: raw.fetched_on };
export const orbitById = (id: string) => ORBITS.find((o) => o.id === id)!;

export const DAY = 86_400;
export const toDays = (o: CatalogueOrbit, t: number) => (t * o.tunit_s) / DAY;
export const fromDays = (o: CatalogueOrbit, d: number) => (d * DAY) / o.tunit_s;
/** Velocity in normalised units → m/s. */
export const toMs = (o: CatalogueOrbit, v: number) => (v * o.lunit_km * 1000) / o.tunit_s;
export const fromMs = (o: CatalogueOrbit, ms: number) => (ms * o.tunit_s) / (o.lunit_km * 1000);

/** A path in km, relative to the secondary body (Earth or Moon), rotating frame. */
export interface Track {
  /** Positions in km. */
  pts: Vec3[];
  /** Time of each position, days from the start. */
  days: number[];
}

/** Position relative to the secondary, in km. */
export function relKm(o: CatalogueOrbit, s: State | Vec3): Vec3 {
  const k = o.lunit_km;
  return [(s[0] - (1 - o.mass_ratio)) * k, s[1] * k, s[2] * k];
}

export function pointKm(o: CatalogueOrbit, name: PointName = o.point): Vec3 {
  return relKm(o, lagrangePoints(o.mass_ratio)[name]);
}

function toTrack(o: CatalogueOrbit, run: Sample[], t0 = run[0].t): Track {
  return { pts: run.map((r) => relKm(o, r.s)), days: run.map((r) => toDays(o, Math.abs(r.t - t0))) };
}

/** One full period of the orbit. */
export function orbitTrack(o: CatalogueOrbit): Track {
  return toTrack(o, integrate(o.mass_ratio, o.state, 0, o.period, { maxStep: o.period / 300 }));
}

/** State on the reference orbit at time t (any t; the orbit repeats). */
export function referenceState(o: CatalogueOrbit, t: number): State {
  const tm = ((t % o.period) + o.period) % o.period;
  return tm === 0 ? (o.state.slice() as State) : flow(o.mass_ratio, o.state, tm);
}

/**
 * A Lissajous orbit, using the linearised motion around the point
 * (Richardson 1980): in-plane and out-of-plane motion have different
 * frequencies, so the path never quite repeats. An approximation: real
 * Lissajous orbits are computed numerically and need station-keeping too.
 */
export function lissajousTrack(o: CatalogueOrbit, ayKm: number, azKm: number, years: number): Track & { inPlaneDays: number; outOfPlaneDays: number } {
  const mu = o.mass_ratio;
  const L = lagrangePoints(mu)[o.point];
  const gamma = Math.abs(L[0] - (1 - mu));
  const sgn = o.point === 'L1' ? -1 : 1;
  // c2 for L1 (sgn -1) and L2 (sgn +1).
  const c2 = (mu + (sgn === 1 ? (1 - mu) * gamma ** 3 / (1 + gamma) ** 3 : (1 - mu) * gamma ** 3 / (1 - gamma) ** 3)) / gamma ** 3;
  const wp = Math.sqrt((2 - c2 + Math.sqrt(9 * c2 * c2 - 8 * c2)) / 2);
  const wv = Math.sqrt(c2);
  const kappa = (wp * wp + 1 + 2 * c2) / (2 * wp);
  const Lkm = relKm(o, L);
  const ax = ayKm / kappa;
  const tEnd = fromDays(o, years * 365.25);
  const n = Math.round(years * 400);
  const pts: Vec3[] = [];
  const days: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * tEnd;
    pts.push([Lkm[0] - ax * Math.cos(wp * t), Lkm[1] + ayKm * Math.sin(wp * t), Lkm[2] + azKm * Math.sin(wv * t + 0.6)]);
    days.push(toDays(o, t));
  }
  return { pts, days, inPlaneDays: toDays(o, (2 * Math.PI) / wp), outOfPlaneDays: toDays(o, (2 * Math.PI) / wv) };
}

/**
 * The way in: integrate backwards in time from the halo, starting a tiny
 * distance off it. Running time backwards, the orbit's stable direction
 * becomes the one that grows, so these paths trace the "stable manifold":
 * the routes that coast onto the orbit with no big braking burn. Keep the
 * one that passes closest to Earth: that is where a launch would put you.
 */
export function transferTrack(o: CatalogueOrbit, offsetKm = 200, maxDays = 400, tries = 48): Track & { closestKm: number; joinIndex: number } {
  const mu = o.mass_ratio;
  const d = offsetKm / o.lunit_km;
  const tBack = -fromDays(o, maxDays);
  let best: { run: Sample[]; closest: number; at: number; t0: number } | null = null;
  for (let i = 0; i < tries; i++) {
    const t0 = (i / tries) * o.period;
    const s = referenceState(o, t0);
    for (const sign of [-1, 1]) {
      const s1 = s.slice() as State;
      s1[0] += sign * d;
      const run = integrate(mu, s1, 0, tBack, { tol: 1e-11, maxStep: o.period / 200 });
      let closest = Infinity;
      let at = 0;
      for (let j = 0; j < run.length; j++) {
        const r = Math.hypot(run[j].s[0] - (1 - mu), run[j].s[1], run[j].s[2]) * o.lunit_km;
        if (r < closest) {
          closest = r;
          at = j;
        }
      }
      if (!best || closest < best.closest) best = { run, closest, at, t0 };
    }
  }
  // Forward in time, from the "launch" to arrival.
  let part = best!.run.slice(0, best!.at + 1).reverse();
  // Start just above the ground (300 km up) rather than at the closest pass,
  // which may lie inside the Earth.
  const LAUNCH_KM = 6371 + 300;
  const up = part.findIndex((r) => Math.hypot(r.s[0] - (1 - mu), r.s[1], r.s[2]) * o.lunit_km >= LAUNCH_KM);
  if (up > 0) part = part.slice(up - 1);
  const track = toTrack(o, part, part[0].t);
  // Where it has joined the orbit: within 2% of the orbit's size of it.
  const ref = orbitTrack(o).pts;
  const size = Math.max(...ref.map((p) => Math.abs(p[1])));
  const joinIndex = track.pts.findIndex((p) => Math.min(...ref.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))) < size * 0.02);
  return { ...track, closestKm: best!.closest, joinIndex: joinIndex < 0 ? track.pts.length - 1 : joinIndex };
}

/** Deterministic pseudo-random numbers, so the demo looks the same every time. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Burn {
  day: number;
  pos: Vec3;
  dvMs: number;
}

export interface KeepingResult {
  track: Track;
  burns: Burn[];
  /** Total correction delta-v per year, m/s. */
  dvPerYear: number;
  /** Largest distance from the reference orbit, km. */
  maxOffKm: number;
  /** Distance from the reference orbit at the end of each interval. */
  checks: { day: number; offKm: number }[];
}

/**
 * Station-keeping demo. Every `intervalDays`, the craft gets a small random
 * push (standing in for sunlight pressure, thruster leaks and tracking
 * errors, `noiseMs` m/s, default 6 cm/s: sized so the corrections cost about
 * 1 m/s a year, like ACE and WIND). With `correct`, it then makes a burn aimed to be
 * back on the reference orbit one interval later (aim found by Newton's
 * method). Without, it just coasts.
 */
export function stationKeeping(o: CatalogueOrbit, days: number, opts: { correct: boolean; intervalDays?: number; noiseMs?: number; seed?: number }): KeepingResult {
  const mu = o.mass_ratio;
  const interval = fromDays(o, opts.intervalDays ?? 21);
  const noise = fromMs(o, opts.noiseMs ?? 0.06);
  const rand = rng(opts.seed ?? 7);
  const tEnd = fromDays(o, days);
  let t = 0;
  let s = o.state.slice() as State;
  const pts: Vec3[] = [relKm(o, s)];
  const ds: number[] = [0];
  const burns: Burn[] = [];
  let totalDv = 0;
  let maxOff = 0;
  const checks: { day: number; offKm: number }[] = [];

  while (t < tEnd - 1e-12) {
    // Random push.
    const u = 2 * rand() - 1;
    const a = 2 * Math.PI * rand();
    const r = Math.sqrt(1 - u * u);
    s[3] += noise * r * Math.cos(a);
    s[4] += noise * r * Math.sin(a);
    s[5] += noise * u;

    const dt = Math.min(interval, tEnd - t);
    if (opts.correct && dt === interval) {
      const target = referenceState(o, t + dt);
      const miss = (v: State) => {
        const e = flow(mu, v, dt, 1e-11);
        return [e[0] - target[0], e[1] - target[1], e[2] - target[2]];
      };
      let v = s.slice() as State;
      for (let iter = 0; iter < 3; iter++) {
        const m0 = miss(v);
        if (Math.hypot(...m0) * o.lunit_km < 0.01) break;
        const h = 1e-9;
        const J: number[][] = [[], [], []];
        for (let c = 0; c < 3; c++) {
          const vp = v.slice() as State;
          vp[3 + c] += h;
          const mp = miss(vp);
          for (let rI = 0; rI < 3; rI++) J[rI][c] = (mp[rI] - m0[rI]) / h;
        }
        const dv = solve3(J, m0.map((x) => -x));
        for (let c = 0; c < 3; c++) v[3 + c] += dv[c];
      }
      const dvMs = toMs(o, Math.hypot(v[3] - s[3], v[4] - s[4], v[5] - s[5]));
      totalDv += dvMs;
      burns.push({ day: toDays(o, t), pos: relKm(o, s), dvMs });
      s = v;
    }

    const run = integrate(mu, s, t, t + dt, { tol: 1e-11, maxStep: o.period / 200 });
    for (let i = 1; i < run.length; i++) {
      pts.push(relKm(o, run[i].s));
      ds.push(toDays(o, run[i].t));
    }
    const ref = referenceState(o, t + dt);
    s = run[run.length - 1].s;
    const off = Math.hypot(s[0] - ref[0], s[1] - ref[1], s[2] - ref[2]) * o.lunit_km;
    maxOff = Math.max(maxOff, off);
    t += dt;
    checks.push({ day: toDays(o, t), offKm: off });
    if (Math.hypot(s[0] - (1 - mu), s[1], s[2]) * o.lunit_km > 6e6) break; // long gone
  }
  return { track: { pts, days: ds }, burns, dvPerYear: (totalDv / days) * 365.25, maxOffKm: maxOff, checks };
}

/** End of mission: a push away from Earth, then a coast. */
export function departureTrack(o: CatalogueOrbit, pushMs: number, days: number): Track {
  const s = o.state.slice() as State;
  // Push straight away from Earth (along +x for L2, -x for L1).
  s[3] += fromMs(o, pushMs) * (o.point === 'L2' ? 1 : -1);
  return toTrack(o, integrate(o.mass_ratio, s, 0, fromDays(o, days), { tol: 1e-11, maxStep: o.period / 200 }));
}

function solve3(A: number[][], b: number[]): number[] {
  const det = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  return [0, 1, 2].map((c) => det(A.map((row, r) => row.map((x, j) => (j === c ? b[r] : x)))) / D);
}
