import type { PointName } from '../physics/cr3bp';
import type { SystemDef } from '../physics/systems';
import type { Layout } from './layout';

/** The Explore page's system view (3D or 2D). */
export interface OverviewView {
  show(sys: SystemDef, layout: Layout): void;
  focus(name: PointName | null): void;
  onPick(cb: (name: PointName) => void): void;
  dispose(): void;
}

/** Rotating: the camera turns with the two bodies. Inertial: it doesn't. */
export type Frame = 'rotating' | 'inertial';

/** The lesson's stage (3D or 2D). Particles come from a shared ParticleSim. */
export interface LessonView {
  setMu(mu: number): void;
  setFrame(frame: Frame): void;
  setSurface(on: boolean): void;
  dispose(): void;
}
