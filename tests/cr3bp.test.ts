import { describe, expect, it } from 'vitest';
import {
  MASS_RATIO_ROUTH,
  classifyPoint,
  derivative,
  jacobiConstant,
  lagrangePoints,
  propagate,
  secondaryPosition,
  primaryPosition,
  triangularPointsStable,
  type State,
  type Vec3,
} from '../src/physics/cr3bp';
import { SYSTEMS, SYSTEM_ORDER } from '../src/physics/systems';

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const atRest = (p: Vec3): State => [p[0], p[1], p[2], 0, 0, 0];

describe('Lagrange point positions', () => {
  it('Sun–Earth L1 and L2 are about 1.5 million km from Earth', () => {
    const { mu, distanceKm } = SYSTEMS['sun-earth'];
    const pts = lagrangePoints(mu);
    const earth = secondaryPosition(mu);
    const l1Km = dist(pts.L1, earth) * distanceKm;
    const l2Km = dist(pts.L2, earth) * distanceKm;
    expect(l1Km).toBeGreaterThan(1.48e6);
    expect(l1Km).toBeLessThan(1.51e6);
    expect(l2Km).toBeGreaterThan(1.49e6);
    expect(l2Km).toBeLessThan(1.52e6);
    // L1 is slightly closer to Earth than L2.
    expect(l1Km).toBeLessThan(l2Km);
  });

  it('Earth–Moon L2 is about 64,500 km beyond the Moon and L1 about 58,000 km in front', () => {
    const { mu, distanceKm } = SYSTEMS['earth-moon'];
    const pts = lagrangePoints(mu);
    const moon = secondaryPosition(mu);
    expect(dist(pts.L2, moon) * distanceKm).toBeGreaterThan(63_500);
    expect(dist(pts.L2, moon) * distanceKm).toBeLessThan(65_500);
    expect(dist(pts.L1, moon) * distanceKm).toBeGreaterThan(57_000);
    expect(dist(pts.L1, moon) * distanceKm).toBeLessThan(59_000);
  });

  it('L1 lies between the bodies, L2 beyond the secondary, L3 opposite', () => {
    for (const id of SYSTEM_ORDER) {
      const { mu } = SYSTEMS[id];
      const pts = lagrangePoints(mu);
      expect(pts.L1[0]).toBeGreaterThan(-mu);
      expect(pts.L1[0]).toBeLessThan(1 - mu);
      expect(pts.L2[0]).toBeGreaterThan(1 - mu);
      expect(pts.L3[0]).toBeLessThan(-mu);
    }
  });

  it('L4 and L5 form equilateral triangles with the two bodies (60°)', () => {
    for (const id of SYSTEM_ORDER) {
      const { mu } = SYSTEMS[id];
      const pts = lagrangePoints(mu);
      for (const p of [pts.L4, pts.L5]) {
        expect(dist(p, primaryPosition(mu))).toBeCloseTo(1, 12);
        expect(dist(p, secondaryPosition(mu))).toBeCloseTo(1, 12);
      }
    }
  });

  it('a body at rest at each point feels no net force in the rotating frame', () => {
    for (const id of SYSTEM_ORDER) {
      const { mu } = SYSTEMS[id];
      for (const p of Object.values(lagrangePoints(mu))) {
        const [, , , ax, ay, az] = derivative(mu, atRest(p));
        expect(Math.hypot(ax, ay, az)).toBeLessThan(1e-9);
      }
    }
  });
});

describe('Shape of the effective potential', () => {
  it('L1, L2 and L3 are saddle points; L4 and L5 are hilltops', () => {
    for (const id of SYSTEM_ORDER) {
      const { mu } = SYSTEMS[id];
      const pts = lagrangePoints(mu);
      expect(classifyPoint(mu, pts.L1)).toBe('saddle');
      expect(classifyPoint(mu, pts.L2)).toBe('saddle');
      expect(classifyPoint(mu, pts.L3)).toBe('saddle');
      expect(classifyPoint(mu, pts.L4)).toBe('hilltop');
      expect(classifyPoint(mu, pts.L5)).toBe('hilltop');
    }
  });
});

describe('Stability of L4 and L5 (Routh criterion)', () => {
  it('the threshold mass ratio is about 25', () => {
    expect(MASS_RATIO_ROUTH).toBeCloseTo(24.96, 2);
  });

  it('all three systems are above the threshold', () => {
    for (const id of SYSTEM_ORDER) expect(triangularPointsStable(SYSTEMS[id].mu)).toBe(true);
    expect(triangularPointsStable(0.1)).toBe(false);
  });
});

describe('Integrator (RK4)', () => {
  const twoPi = 2 * Math.PI;

  it('a particle released near Sun–Jupiter L4 stays nearby for 1,000 orbits', () => {
    const { mu } = SYSTEMS['sun-jupiter'];
    const l4 = lagrangePoints(mu).L4;
    const start: State = [l4[0] + 1e-3, l4[1], 0, 0, 0, 0];
    const c0 = jacobiConstant(mu, start);
    let maxDrift = 0;
    const end = propagate(mu, start, 0.01, Math.round((1000 * twoPi) / 0.01), (s) => {
      maxDrift = Math.max(maxDrift, dist([s[0], s[1], s[2]], l4));
    });
    expect(maxDrift).toBeLessThan(0.05);
    // Energy-like Jacobi constant is conserved: a check on the integrator.
    expect(Math.abs(jacobiConstant(mu, end) - c0)).toBeLessThan(1e-9);
  });

  it('a particle released near Sun–Jupiter L1 drifts away within one orbit', () => {
    const { mu } = SYSTEMS['sun-jupiter'];
    const l1 = lagrangePoints(mu).L1;
    const start: State = [l1[0] + 1e-6, 0, 0, 0, 0, 0];
    let escapedAt = Infinity;
    propagate(mu, start, 0.001, Math.round(twoPi / 0.001), (s, t) => {
      if (dist([s[0], s[1], s[2]], l1) > 0.01) {
        escapedAt = t;
        return false;
      }
    });
    expect(escapedAt).toBeLessThan(twoPi);
  });

  it('below the threshold (mass ratio 9), a particle near L4 drifts away', () => {
    const mu = 0.1;
    const l4 = lagrangePoints(mu).L4;
    const start: State = [l4[0] + 1e-3, l4[1], 0, 0, 0, 0];
    let escaped = false;
    propagate(mu, start, 0.005, Math.round((50 * twoPi) / 0.005), (s) => {
      if (dist([s[0], s[1], s[2]], l4) > 0.2) {
        escaped = true;
        return false;
      }
    });
    expect(escaped).toBe(true);
  });
});
