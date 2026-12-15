import {
  classifyPoint,
  lagrangePoints,
  primaryPosition,
  secondaryPosition,
  triangularPointsStable,
  type PointName,
  type PointShape,
  type Vec3,
} from '../physics/cr3bp';
import type { SystemDef } from '../physics/systems';

/**
 * Turns physics positions (normalised CR3BP units) into a schematic layout
 * for drawing. Everything stays true to the physics except one labelled
 * exaggeration: when L1/L2 sit too close to the secondary to see, their
 * distance from it is stretched by `stretch`.
 */

/** Smallest on-screen gap between the secondary and L1/L2, in normalised units. */
const MIN_VISIBLE_GAP = 0.15;

export interface PointInfo {
  name: PointName;
  /** True position, normalised units. */
  physics: Vec3;
  /** Position to draw, normalised units (may be stretched). */
  display: Vec3;
  shape: PointShape;
  stable: boolean;
  /** Distance from the secondary in km (L1, L2) or from the primary (L3–L5). */
  distanceKm: number;
  distanceFrom: string;
}

export interface Layout {
  primary: Vec3;
  secondary: Vec3;
  points: PointInfo[];
  /** Stretch factor applied to L1/L2 gaps (1 = true scale). */
  stretch: number;
}

/** `trueScale`: draw every distance at true scale, with no stretch. */
export function buildLayout(sys: SystemDef, trueScale = false): Layout {
  const { mu } = sys;
  const pts = lagrangePoints(mu);
  const primary = primaryPosition(mu);
  const secondary = secondaryPosition(mu);
  const gap = Math.min(secondary[0] - pts.L1[0], pts.L2[0] - secondary[0]);
  const stretch = !trueScale && gap < MIN_VISIBLE_GAP ? MIN_VISIBLE_GAP / gap : 1;
  const stableTriangle = triangularPointsStable(mu);

  const points: PointInfo[] = (Object.keys(pts) as PointName[]).map((name) => {
    const p = pts[name];
    const nearSecondary = name === 'L1' || name === 'L2';
    const display: Vec3 = nearSecondary
      ? [secondary[0] + (p[0] - secondary[0]) * stretch, p[1], p[2]]
      : [...p];
    const from = nearSecondary ? secondary : primary;
    const distanceKm = Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) * sys.distanceKm;
    const shape = classifyPoint(mu, p);
    return {
      name,
      physics: p,
      display,
      shape,
      stable: shape === 'hilltop' && stableTriangle,
      distanceKm,
      distanceFrom: nearSecondary ? sys.secondary.name : sys.primary.name,
    };
  });

  return { primary, secondary, points, stretch };
}
