import { describe, expect, it } from 'vitest';
import raw from '../src/data/orbits.json';
import { integrate } from '../src/physics/integrate';
import { lagrangePoints, type State } from '../src/physics/cr3bp';

describe('JPL catalogue orbits', () => {
  for (const o of raw.orbits) {
    it(`${o.id} closes on itself after one period`, () => {
      const s0 = o.state as State;
      const run = integrate(o.mass_ratio, s0, 0, o.period, { tol: 1e-13 });
      const end = run[run.length - 1].s;
      const posErrKm = Math.hypot(end[0] - s0[0], end[1] - s0[1], end[2] - s0[2]) * o.lunit_km;
      const sizeKm = Math.max(...run.map((r) => Math.abs(r.s[2]))) * o.lunit_km;
      expect(posErrKm / sizeKm).toBeLessThan(1e-4);
      expect(run[run.length - 1].t).toBeCloseTo(o.period, 12);
    });
  }

  it('Sun–Earth halo periods are about six months', () => {
    for (const o of raw.orbits.filter((q) => q.system === 'sun-earth')) {
      const days = (o.period * o.tunit_s) / 86400;
      expect(days).toBeGreaterThan(170);
      expect(days).toBeLessThan(185);
    }
  });

  it('the NRHO period is about 6.5 days', () => {
    const o = raw.orbits.find((q) => q.id === 'em-l2-nrho')!;
    expect((o.period * o.tunit_s) / 86400).toBeCloseTo(6.55, 1);
  });

  it('each orbit circles its own Lagrange point', () => {
    for (const o of raw.orbits) {
      const L = lagrangePoints(o.mass_ratio)[o.point as 'L1' | 'L2'];
      const run = integrate(o.mass_ratio, o.state as State, 0, o.period, { tol: 1e-12 });
      const mean = [0, 1, 2].map((i) => run.reduce((a, r) => a + r.s[i], 0) / run.length);
      // The orbit's centre is near the point (within a quarter of the orbit's size),
      // except the NRHO, which leans towards the Moon.
      const size = Math.max(...run.map((r) => Math.hypot(r.s[0] - L[0], r.s[1] - L[1], r.s[2] - L[2])));
      if (o.family !== 'NRHO') expect(Math.abs(mean[0] - L[0])).toBeLessThan(size * 0.25);
      expect(Math.abs(mean[1])).toBeLessThan(size * 0.25);
    }
  });
});

import { lissajousTrack, orbitById, stationKeeping, transferTrack } from '../src/physics/orbits';

describe('getting there and staying there', () => {
  const l2 = orbitById('se-l2-halo');

  it('the computed way in starts just above the Earth and joins the orbit', () => {
    const tr = transferTrack(l2);
    expect(tr.closestKm).toBeLessThan(6371 + 300);
    expect(Math.hypot(...tr.pts[0])).toBeLessThan(7000);
    expect(tr.joinIndex).toBeGreaterThan(0);
    const daysToJoin = tr.days[tr.joinIndex];
    expect(daysToJoin).toBeGreaterThan(20);
    expect(daysToJoin).toBeLessThan(200);
  });

  it('small corrections keep the craft on its orbit; without them it drifts away', () => {
    const keep = stationKeeping(l2, 365, { correct: true });
    const drift = stationKeeping(l2, 365, { correct: false });
    expect(keep.maxOffKm).toBeLessThan(200);
    // Close to the ~1 m/s a year that ACE and WIND spend.
    expect(keep.dvPerYear).toBeGreaterThan(0.5);
    expect(keep.dvPerYear).toBeLessThan(2.5);
    expect(drift.maxOffKm).toBeGreaterThan(100_000);
  });

  it('a Lissajous orbit has two different periods', () => {
    const l = lissajousTrack(l2, 700_000, 300_000, 1);
    expect(Math.abs(l.inPlaneDays - l.outOfPlaneDays)).toBeGreaterThan(3);
  });
});
