import { describe, expect, it } from 'vitest';
import { lagrangePoints, muFromMassRatio, primaryPosition, type PointName } from '../src/physics/cr3bp';
import { heightAt, landscapeScale } from '../src/sim/landscape';
import { ParticleSim, simTime, type ParticleEvent } from '../src/sim/particles';

/** The lesson's default system: big body ~100× the small one. */
const LESSON_MU = 0.01;

function run(mu: number, from: PointName, orbits: number, coriolis = true): Set<ParticleEvent> {
  const sim = new ParticleSim(mu);
  sim.setCoriolis(coriolis);
  const events = new Set<ParticleEvent>();
  sim.onEvent = (_, e) => events.add(e);
  sim.release(from);
  // Advance in frame-sized chunks, as the views do (60 fps).
  const frame = simTime(1 / 60);
  const frames = Math.round((orbits * 2 * Math.PI) / frame);
  for (let i = 0; i < frames; i++) sim.advance(frame);
  return events;
}

describe('test particles in the lesson', () => {
  it('L1, L2 and L3 particles drift away', () => {
    for (const p of ['L1', 'L2', 'L3'] as const) {
      expect(run(LESSON_MU, p, 6).has('drifted'), p).toBe(true);
    }
  });

  it('L4 and L5 particles keep looping around their point', () => {
    for (const p of ['L4', 'L5'] as const) {
      const ev = run(LESSON_MU, p, 6);
      expect(ev.has('drifted'), p).toBe(false);
      expect(ev.has('looping'), p).toBe(true);
    }
  });

  it('without the Coriolis effect an L4 particle rolls off the hilltop', () => {
    expect(run(LESSON_MU, 'L4', 3, false).has('drifted')).toBe(true);
  });

  it('below the ~25× mass ratio an L4 particle drifts away', () => {
    expect(run(muFromMassRatio(9), 'L4', 10).has('drifted')).toBe(true);
  });

  it('keeps at most 8 particles', () => {
    const sim = new ParticleSim(LESSON_MU);
    for (let i = 0; i < 12; i++) sim.release('L4');
    expect(sim.particles.length).toBe(8);
  });
});

describe('landscape heights', () => {
  it('puts L4/L5 at the top, L1 at one third down, and the wells on the floor', () => {
    const mu = LESSON_MU;
    const s = landscapeScale(mu);
    const pts = lagrangePoints(mu);
    expect(heightAt(mu, pts.L4[0], pts.L4[1], s)).toBeCloseTo(0, 10);
    expect(heightAt(mu, pts.L5[0], pts.L5[1], s)).toBeCloseTo(0, 10);
    expect(heightAt(mu, pts.L1[0], pts.L1[1], s)).toBeCloseTo(-1 / 3, 10);
    const l2 = heightAt(mu, pts.L2[0], pts.L2[1], s);
    const l3 = heightAt(mu, pts.L3[0], pts.L3[1], s);
    // Order of the passes: L1 lowest, then L2, then L3, all below the hilltops.
    expect(l2).toBeGreaterThan(-1 / 3);
    expect(l3).toBeGreaterThan(l2);
    expect(l3).toBeLessThan(0);
    const prim = primaryPosition(mu);
    expect(heightAt(mu, prim[0] + 0.01, 0, s)).toBe(-1);
  });
});
