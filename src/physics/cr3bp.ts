/**
 * Circular restricted three-body problem (CR3BP) in three dimensions.
 *
 * Units are the standard "normalised" ones:
 *   - distance between the two big bodies = 1
 *   - total mass of the two big bodies    = 1
 *   - angular speed of the rotating frame = 1 (so one orbit takes 2π time units)
 *
 * The frame rotates with the two bodies. The primary (bigger body) sits at
 * (-mu, 0, 0) and the secondary at (1 - mu, 0, 0), where mu is the
 * secondary's share of the total mass. x and y span the orbital plane; z is
 * out of the plane.
 */

export type Vec3 = [number, number, number];

/** Position and velocity in the rotating frame: [x, y, z, vx, vy, vz]. */
export type State = [number, number, number, number, number, number];

export type PointName = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

export interface LagrangePoint {
  name: PointName;
  position: Vec3;
}

/** mu = m2 / (m1 + m2), from the mass ratio m1 / m2. */
export function muFromMassRatio(massRatio: number): number {
  return 1 / (1 + massRatio);
}

/** m1 / m2, from mu. */
export function massRatioFromMu(mu: number): number {
  return (1 - mu) / mu;
}

export function primaryPosition(mu: number): Vec3 {
  return [-mu, 0, 0];
}

export function secondaryPosition(mu: number): Vec3 {
  return [1 - mu, 0, 0];
}

function distances(mu: number, x: number, y: number, z: number): [number, number] {
  const r1 = Math.hypot(x + mu, y, z);
  const r2 = Math.hypot(x - 1 + mu, y, z);
  return [r1, r2];
}

/**
 * Pseudo-potential Omega = (x² + y²)/2 + (1 - mu)/r1 + mu/r2.
 * The acceleration of a body at rest in the rotating frame is grad(Omega).
 */
export function pseudoPotential(mu: number, x: number, y: number, z: number): number {
  const [r1, r2] = distances(mu, x, y, z);
  return 0.5 * (x * x + y * y) + (1 - mu) / r1 + mu / r2;
}

/**
 * Effective potential U = -Omega: gravity plus the centrifugal term, as an
 * "energy landscape". Lower is "downhill". L1–L3 are saddle points of U and
 * L4/L5 are maxima (hilltops) of U in the orbital plane.
 */
export function effectivePotential(mu: number, x: number, y: number, z: number): number {
  return -pseudoPotential(mu, x, y, z);
}

/** Jacobi constant C = 2·Omega − v². It is conserved along any trajectory. */
export function jacobiConstant(mu: number, s: State): number {
  const [x, y, z, vx, vy, vz] = s;
  return 2 * pseudoPotential(mu, x, y, z) - (vx * vx + vy * vy + vz * vz);
}

/**
 * Time derivative of the state: the CR3BP equations of motion.
 * `coriolis = false` removes the Coriolis terms (2·vy, −2·vx). That is not
 * real physics; the lesson uses it to show why L4/L5 are stable.
 */
export function derivative(mu: number, s: State, coriolis = true): State {
  const [x, y, z, vx, vy, vz] = s;
  const [r1, r2] = distances(mu, x, y, z);
  const k1 = (1 - mu) / (r1 * r1 * r1);
  const k2 = mu / (r2 * r2 * r2);
  const c = coriolis ? 2 : 0;
  const ax = c * vy + x - k1 * (x + mu) - k2 * (x - 1 + mu);
  const ay = -c * vx + y - k1 * y - k2 * y;
  const az = -k1 * z - k2 * z;
  return [vx, vy, vz, ax, ay, az];
}

/** One classic fourth-order Runge–Kutta step. */
export function rk4Step(mu: number, s: State, dt: number, coriolis = true): State {
  const a = derivative(mu, s, coriolis);
  const b = derivative(mu, add(s, a, dt / 2), coriolis);
  const c = derivative(mu, add(s, b, dt / 2), coriolis);
  const d = derivative(mu, add(s, c, dt), coriolis);
  const out = new Array(6) as State;
  for (let i = 0; i < 6; i++) {
    out[i] = s[i] + (dt / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
  }
  return out;
}

function add(s: State, ds: State, h: number): State {
  return [
    s[0] + h * ds[0],
    s[1] + h * ds[1],
    s[2] + h * ds[2],
    s[3] + h * ds[3],
    s[4] + h * ds[4],
    s[5] + h * ds[5],
  ];
}

/**
 * Integrate for `steps` steps of size `dt`. If `onStep` returns false the
 * integration stops early. Returns the final state.
 */
export function propagate(
  mu: number,
  start: State,
  dt: number,
  steps: number,
  onStep?: (s: State, t: number) => boolean | void,
): State {
  let s = start;
  for (let i = 1; i <= steps; i++) {
    s = rk4Step(mu, s, dt);
    if (onStep && onStep(s, i * dt) === false) break;
  }
  return s;
}

/** x-component of the force on the x-axis (y = z = 0); its zeros are L1–L3. */
function collinearForce(mu: number, x: number): number {
  const d1 = x + mu;
  const d2 = x - 1 + mu;
  return x - ((1 - mu) * d1) / Math.abs(d1 * d1 * d1) - (mu * d2) / Math.abs(d2 * d2 * d2);
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo);
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (mid === lo || mid === hi) break;
    const fm = f(mid);
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * The five Lagrange points for a given mu (0 < mu <= 0.5). L1–L3 are found
 * numerically (bisection, which cannot fail on these brackets); L4 and L5
 * form equilateral triangles with the two bodies.
 */
export function lagrangePoints(mu: number): Record<PointName, Vec3> {
  if (!(mu > 0 && mu <= 0.5)) throw new RangeError(`mu must be in (0, 0.5], got ${mu}`);
  const f = (x: number) => collinearForce(mu, x);
  const eps = 1e-12;
  const xs = 1 - mu; // secondary
  const xp = -mu; // primary
  const l1 = bisect(f, xp + eps, xs - eps);
  const l2 = bisect(f, xs + eps, 2);
  const l3 = bisect(f, -2, xp - eps);
  const h = Math.sqrt(3) / 2;
  return {
    L1: [l1, 0, 0],
    L2: [l2, 0, 0],
    L3: [l3, 0, 0],
    L4: [0.5 - mu, h, 0],
    L5: [0.5 - mu, -h, 0],
  };
}

/**
 * Routh's critical mass parameter: L4/L5 are linearly stable only when
 * mu < MU_ROUTH, i.e. when the primary is more than ~24.96 times the
 * secondary.
 */
export const MU_ROUTH = 0.5 * (1 - Math.sqrt(23 / 27));
export const MASS_RATIO_ROUTH = massRatioFromMu(MU_ROUTH);

export function triangularPointsStable(mu: number): boolean {
  return mu < MU_ROUTH;
}

/**
 * Hessian of the effective potential U in the orbital plane (x, y), by
 * central differences. Used to classify each point (saddle vs. hilltop).
 */
export function planarHessian(mu: number, p: Vec3, h = 1e-5): [[number, number], [number, number]] {
  const U = (x: number, y: number) => effectivePotential(mu, x, y, p[2]);
  const [x, y] = p;
  const uxx = (U(x + h, y) - 2 * U(x, y) + U(x - h, y)) / (h * h);
  const uyy = (U(x, y + h) - 2 * U(x, y) + U(x, y - h)) / (h * h);
  const uxy = (U(x + h, y + h) - U(x + h, y - h) - U(x - h, y + h) + U(x - h, y - h)) / (4 * h * h);
  return [
    [uxx, uxy],
    [uxy, uyy],
  ];
}

export type PointShape = 'saddle' | 'hilltop' | 'valley';

/** Shape of the effective-potential landscape at a point, in the orbital plane. */
export function classifyPoint(mu: number, p: Vec3): PointShape {
  const [[a, b], [, d]] = planarHessian(mu, p);
  const det = a * d - b * b;
  if (det < 0) return 'saddle';
  return a < 0 ? 'hilltop' : 'valley';
}
