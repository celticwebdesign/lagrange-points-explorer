import {
  lagrangePoints,
  primaryPosition,
  rk4Step,
  secondaryPosition,
  type PointName,
  type State,
  type Vec3,
} from '../physics/cr3bp';

/** Real seconds for one orbit of the two bodies (2π time units). */
export const ORBIT_SECONDS = 10;
/** Convert real seconds to simulation time units. */
export const simTime = (seconds: number) => (seconds * 2 * Math.PI) / ORBIT_SECONDS;

const MAX_STEP = 0.002;
const MAX_TRAIL = 3000;
const MAX_PARTICLES = 8;
const ESCAPE_RADIUS = 2.5;
export const DRIFT_DISTANCE = 0.3;
/** Collision radii in normalised units (roughly the drawn body sizes). */
const PRIMARY_RADIUS = 0.06;
const SECONDARY_RADIUS = 0.02;

export type ParticleEvent = 'drifted' | 'looping' | 'collided' | 'escaped';

export interface Particle {
  id: number;
  from: PointName;
  origin: Vec3;
  state: State;
  /** Positions in the rotating frame, oldest first. */
  trail: Vec3[];
  alive: boolean;
  age: number;
  reported: Set<ParticleEvent>;
}

/**
 * Test particles moving under the two bodies' gravity, in the rotating
 * frame. Shared by the 3D and 2D lesson views.
 */
export class ParticleSim {
  particles: Particle[] = [];
  coriolis = true;
  onEvent: ((p: Particle, e: ParticleEvent) => void) | null = null;
  private nextId = 1;

  constructor(public mu: number) {}

  setMu(mu: number) {
    this.mu = mu;
    this.clear();
  }

  setCoriolis(on: boolean) {
    this.coriolis = on;
    this.clear();
  }

  clear() {
    this.particles = [];
  }

  /**
   * Drop a particle at rest near a point, nudged by `nudge` so its
   * stability or instability shows:
   *   - L1–L3: along the line through the bodies (the unstable direction)
   *   - L4/L5: along the orbit, which gives the classic tadpole loop. (A
   *     sideways nudge at rest sends it into a much bigger horseshoe path.)
   */
  release(name: PointName, nudge = name === 'L4' || name === 'L5' ? 0.06 : 0.01): Particle {
    const origin = lagrangePoints(this.mu)[name];
    let ux = 1;
    let uy = 0;
    if (name === 'L4' || name === 'L5') {
      // Unit vector along the orbit (perpendicular to the radius), ahead.
      const r = Math.hypot(origin[0], origin[1]);
      ux = -origin[1] / r;
      uy = origin[0] / r;
    } else if (name === 'L3') {
      ux = -1;
    }
    const start: State = [origin[0] + ux * nudge, origin[1] + uy * nudge, 0, 0, 0, 0];
    const p: Particle = {
      id: this.nextId++,
      from: name,
      origin,
      state: start,
      trail: [[start[0], start[1], start[2]]],
      alive: true,
      age: 0,
      reported: new Set(),
    };
    this.particles.push(p);
    if (this.particles.length > MAX_PARTICLES) this.particles.shift();
    return p;
  }

  /** Advance all particles by `dt` simulation time units. */
  advance(dt: number) {
    if (dt <= 0) return;
    const n = Math.ceil(dt / MAX_STEP);
    const h = dt / n;
    const prim = primaryPosition(this.mu);
    const sec = secondaryPosition(this.mu);
    for (const p of this.particles) {
      if (!p.alive) continue;
      for (let i = 0; i < n; i++) {
        p.state = rk4Step(this.mu, p.state, h, this.coriolis);
        const [x, y, z] = p.state;
        if (Math.hypot(x - prim[0], y, z) < PRIMARY_RADIUS || Math.hypot(x - sec[0], y, z) < SECONDARY_RADIUS) {
          this.finish(p, 'collided');
          break;
        }
        if (Math.hypot(x, y, z) > ESCAPE_RADIUS) {
          this.finish(p, 'escaped');
          break;
        }
      }
      p.age += dt;
      p.trail.push([p.state[0], p.state[1], p.state[2]]);
      if (p.trail.length > MAX_TRAIL) p.trail.splice(0, p.trail.length - MAX_TRAIL);

      const d = Math.hypot(p.state[0] - p.origin[0], p.state[1] - p.origin[1], p.state[2] - p.origin[2]);
      if (d > DRIFT_DISTANCE) this.report(p, 'drifted');
      else if (p.age > 4 * Math.PI && p.alive) this.report(p, 'looping');
    }
  }

  private finish(p: Particle, e: ParticleEvent) {
    p.alive = false;
    this.report(p, 'drifted');
    this.report(p, e);
  }

  private report(p: Particle, e: ParticleEvent) {
    if (p.reported.has(e)) return;
    // "Looping" is only true if it never drifted.
    if (e === 'looping' && p.reported.has('drifted')) return;
    p.reported.add(e);
    this.onEvent?.(p, e);
  }
}
