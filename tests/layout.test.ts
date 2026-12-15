import { describe, expect, it } from 'vitest';
import { SYSTEMS } from '../src/physics/systems';
import { buildLayout } from '../src/scene/layout';

describe('schematic layout', () => {
  it('stretches L1/L2 only where they would be too close to see', () => {
    expect(buildLayout(SYSTEMS['sun-earth']).stretch).toBeGreaterThan(10);
    expect(buildLayout(SYSTEMS['earth-moon']).stretch).toBe(1);
  });

  it('reports true distances, not stretched ones', () => {
    const l2 = buildLayout(SYSTEMS['sun-earth']).points.find((p) => p.name === 'L2')!;
    expect(l2.distanceKm).toBeGreaterThan(1.49e6);
    expect(l2.distanceKm).toBeLessThan(1.52e6);
    expect(l2.distanceFrom).toBe('Earth');
  });

  it('marks L4/L5 stable and L1–L3 unstable in all three systems', () => {
    for (const sys of Object.values(SYSTEMS)) {
      for (const p of buildLayout(sys).points) {
        expect(p.stable).toBe(p.name === 'L4' || p.name === 'L5');
      }
    }
  });

  it('the true-scale option turns the stretch off', () => {
    const l = buildLayout(SYSTEMS['sun-earth'], true);
    expect(l.stretch).toBe(1);
    const l2 = l.points.find((p) => p.name === 'L2')!;
    expect(l2.display).toEqual(l2.physics);
  });
});
