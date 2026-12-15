import type { PointName, Vec3 } from '../physics/cr3bp';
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

/** Where the orbit viewer's camera looks from. */
export type OrbitCam = 'earth' | 'side' | 'top';

export interface OrbitPath {
  /** km, relative to the secondary body, rotating frame. */
  pts: Vec3[];
  color: string;
  /** Line width in CSS pixels. */
  width?: number;
  opacity?: number;
}

export interface OrbitSceneSpec {
  bodies: { pos: Vec3; radiusKm: number; color: string; label: string }[];
  points: { pos: Vec3; label: string }[];
  paths: OrbitPath[];
  /** Small marks, e.g. where correction burns happened. */
  marks?: { pos: Vec3; color: string }[];
  /** Circles facing the secondary body, e.g. the Sun's disc as seen from Earth. */
  rings?: { center: Vec3; radiusKm: number; color: string; label?: string }[];
  /** Which way the primary (Sun or Earth) lies along x. */
  primaryLabel?: { text: string; dir: -1 | 1 };
  /** A craft that moves along `track` in `seconds`, drawing its path as it goes, then circles `loop`. */
  mover?: { track: { pts: Vec3[]; days: number[] }; seconds: number; color: string; loop?: { pts: Vec3[]; days: number[]; seconds: number } };
  /** Camera framing: the box to fit, km. Defaults to all paths and bodies. */
  frame?: Vec3[];
}

/** The orbits page's stage (3D or 2D). */
export interface OrbitView {
  show(spec: OrbitSceneSpec, cam: OrbitCam): void;
  setCamera(cam: OrbitCam): void;
  /** Called a few times a second while the mover moves: elapsed days, and whether it has finished. */
  onTick(cb: (day: number, done: boolean) => void): void;
  replay(): void;
  dispose(): void;
}
