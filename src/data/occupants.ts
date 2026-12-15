import type { PointName } from '../physics/cr3bp';
import type { SystemId } from '../physics/systems';
import raw from './occupants.json';

export type Status =
  | 'operational'
  | 'commissioning'
  | 'en-route'
  | 'retired'
  | 'departed'
  | 'planned'
  | 'cancelled'
  | 'near-but-not-at'
  | 'natural';

export type OrbitType = 'halo' | 'lissajous' | 'quasi-halo' | 'NRHO' | 'tadpole' | 'horseshoe' | 'other';

export interface Occupant {
  id: string;
  name: string;
  kind: 'spacecraft' | 'natural';
  agency: string[];
  system: SystemId;
  point: PointName;
  orbit_type: OrbitType;
  status: Status;
  /** "YYYY", "YYYY-MM" or "YYYY-MM-DD", or null if not applicable/unknown. */
  launched: string | null;
  arrived: string | null;
  ended: string | null;
  purpose: string;
  notes: string;
  source_url: string;
  /** confirmed: a 2026 source states the status. likely: last known status, no recent report found. */
  confidence: 'confirmed' | 'likely';
  verified_on: string;
}

export const STATUS_LABEL: Record<Status, string> = {
  operational: 'Operating',
  commissioning: 'Arrived, being tested',
  'en-route': 'On its way',
  retired: 'Retired',
  departed: 'Moved away',
  planned: 'Planned',
  cancelled: 'Paused / cancelled',
  'near-but-not-at': 'Nearby, not at the point',
  natural: 'Natural object',
};

export const ORBIT_LABEL: Record<OrbitType, string> = {
  halo: 'Halo orbit',
  lissajous: 'Lissajous orbit',
  'quasi-halo': 'Quasi-halo orbit',
  NRHO: 'Near-rectilinear halo orbit (NRHO)',
  tadpole: 'Tadpole orbit',
  horseshoe: 'Horseshoe orbit',
  other: 'Orbit around the point',
};

/** Order statuses are listed in: what's there now first. */
export const STATUS_ORDER: Status[] = [
  'operational',
  'commissioning',
  'natural',
  'en-route',
  'planned',
  'retired',
  'near-but-not-at',
  'departed',
  'cancelled',
];

/** Statuses that count as "there now" (drawn as markers at the point). */
export const PRESENT: ReadonlySet<Status> = new Set<Status>(['operational', 'commissioning']);

export const CHECKED_ON: string = raw.checked_on;
export const OCCUPANTS: Occupant[] = raw.occupants as Occupant[];

export function occupantsAt(system: SystemId, point: PointName): Occupant[] {
  return OCCUPANTS.filter((o) => o.system === system && o.point === point).sort(
    (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name),
  );
}

/** Spacecraft operating at a point now. */
export const spacecraftNow = (system: SystemId, point: PointName) =>
  occupantsAt(system, point).filter((o) => o.kind === 'spacecraft' && PRESENT.has(o.status));

/** "14 December 2026" from "2026-12-14"; "2026" and "2026-06" are formatted to match. */
export function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  if (!m) return String(y);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return day ? `${day} ${month} ${y}` : `${month} ${y}`;
}
