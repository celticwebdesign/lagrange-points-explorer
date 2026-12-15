import type { Vec3 } from '../physics/cr3bp';
import type { OrbitSceneSpec } from './types';

export interface MoverAt {
  /** Position, km. */
  pos: Vec3;
  /** How many points of the main track to draw (it is drawn as the craft goes). */
  drawn: number;
  /** Days since the start of the main track. */
  day: number;
  done: boolean;
}

type Track = { pts: Vec3[]; days: number[] };

/** Position along a track at a given day (linear between samples). */
function at(track: Track, day: number): { pos: Vec3; i: number } {
  const d = track.days;
  let lo = 0;
  let hi = d.length - 1;
  if (day <= d[0]) return { pos: track.pts[0], i: 0 };
  if (day >= d[hi]) return { pos: track.pts[hi], i: hi };
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (d[mid] <= day) lo = mid;
    else hi = mid;
  }
  const f = (day - d[lo]) / (d[hi] - d[lo] || 1);
  const a = track.pts[lo];
  const b = track.pts[hi];
  return { pos: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], i: hi };
}

/** Where the mover is `t` seconds after the start. */
export function moverAt(m: NonNullable<OrbitSceneSpec['mover']>, t: number): MoverAt {
  const total = m.track.days[m.track.days.length - 1];
  if (t < m.seconds) {
    const day = (t / m.seconds) * total;
    const { pos, i } = at(m.track, day);
    return { pos, drawn: i + 1, day, done: false };
  }
  const n = m.track.pts.length;
  if (!m.loop) return { pos: m.track.pts[n - 1], drawn: n, day: total, done: true };
  const loopDays = m.loop.days[m.loop.days.length - 1];
  const extra = (((t - m.seconds) / m.loop.seconds) % 1) * loopDays;
  // Start the loop at the point nearest to where the track ended.
  const end = m.track.pts[n - 1];
  let k = 0;
  let best = Infinity;
  m.loop.pts.forEach((p, j) => {
    const dd = Math.hypot(p[0] - end[0], p[1] - end[1], p[2] - end[2]);
    if (dd < best) {
      best = dd;
      k = j;
    }
  });
  const d0 = m.loop.days[k];
  return { pos: at(m.loop, (d0 + extra) % loopDays).pos, drawn: n, day: total, done: true };
}

/** Bounding box centre and half-size (km) of everything in the scene. */
export function frameOf(spec: OrbitSceneSpec): { center: Vec3; radius: number } {
  const pts: Vec3[] = spec.frame ?? [...spec.paths.flatMap((p) => p.pts), ...spec.bodies.map((b) => b.pos), ...(spec.mover ? spec.mover.track.pts : [])];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of pts)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const radius = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 || 1;
  return { center, radius };
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
