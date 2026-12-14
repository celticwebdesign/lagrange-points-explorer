import { effectivePotential, lagrangePoints } from '../physics/cr3bp';

/**
 * The effective potential, rescaled into a drawable "landscape" height.
 *
 *   0    = the height of the L4/L5 hilltops (the highest points)
 *  -1/3  = the height of the L1 pass
 *  -1    = floor; the wells around the bodies and the outer slopes are cut off here
 *
 * Scaling by the L1–L4 gap keeps the passes and hills visible whatever the
 * mass ratio.
 */
export interface LandscapeScale {
  top: number;
  span: number;
}

export const LANDSCAPE_MAX = 0.05;

export function landscapeScale(mu: number): LandscapeScale {
  const p = lagrangePoints(mu);
  const top = effectivePotential(mu, ...p.L4);
  const l1 = effectivePotential(mu, ...p.L1);
  return { top, span: 3 * (top - l1) };
}

export function heightAt(mu: number, x: number, y: number, scale: LandscapeScale): number {
  const u = effectivePotential(mu, x, y, 0);
  const h = (u - scale.top) / scale.span;
  return Math.max(-1, Math.min(LANDSCAPE_MAX, h));
}

/**
 * Height as drawn: a square-root stretch that exaggerates small differences
 * near the top, so the L3 dip and the L4/L5 hills are visible next to the
 * deep wells. Order is preserved; only the vertical spacing changes.
 */
export function displayHeight(h: number): number {
  return h < 0 ? -Math.sqrt(-h) : h;
}

const STOPS: [number, [number, number, number]][] = [
  [-1, [0.04, 0.06, 0.16]],
  [-0.6, [0.09, 0.22, 0.5]],
  [-0.3, [0.13, 0.5, 0.58]],
  [-0.1, [0.5, 0.74, 0.45]],
  [0.05, [1.0, 0.86, 0.45]],
];

/** Colour (r, g, b in 0–1) for a landscape height: dark low, bright high. */
export function heightColor(h: number): [number, number, number] {
  if (h <= STOPS[0][0]) return STOPS[0][1];
  for (let i = 1; i < STOPS.length; i++) {
    const [h1, c1] = STOPS[i];
    const [h0, c0] = STOPS[i - 1];
    if (h <= h1) {
      const t = (h - h0) / (h1 - h0);
      return [c0[0] + t * (c1[0] - c0[0]), c0[1] + t * (c1[1] - c0[1]), c0[2] + t * (c1[2] - c0[2])];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
