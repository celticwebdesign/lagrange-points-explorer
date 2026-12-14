import { muFromMassRatio } from './cr3bp';

export type SystemId = 'sun-earth' | 'earth-moon' | 'sun-jupiter';

export interface Body {
  name: string;
  /** Mean radius in km (for true-scale views). */
  radiusKm: number;
  color: number;
}

export interface SystemDef {
  id: SystemId;
  name: string;
  primary: Body;
  secondary: Body;
  /** Secondary's share of total mass. */
  mu: number;
  /** Distance between the two bodies, km. */
  distanceKm: number;
  /** Orbital period of the secondary, days. */
  periodDays: number;
  note: string;
}

/*
 * Mass ratios and distances (standard values; see the IAU/JPL constants):
 *   Sun / (Earth + Moon) = 328 900.56     1 au = 149 597 870.7 km
 *   Earth / Moon         = 81.300 57      mean distance 384 400 km
 *   Sun / Jupiter        = 1 047.3486     semi-major axis 5.2044 au
 *
 * For Sun–Earth the secondary is the Earth–Moon pair (their barycentre),
 * which is the usual choice for mission design.
 */
export const SYSTEMS: Record<SystemId, SystemDef> = {
  'sun-earth': {
    id: 'sun-earth',
    name: 'Sun – Earth',
    primary: { name: 'Sun', radiusKm: 695_700, color: 0xffc94a },
    secondary: { name: 'Earth', radiusKm: 6_371, color: 0x3d8bff },
    mu: muFromMassRatio(328_900.56),
    distanceKm: 149_597_870.7,
    periodDays: 365.256,
    note: 'Home of the space telescopes (L2) and solar observatories (L1).',
  },
  'earth-moon': {
    id: 'earth-moon',
    name: 'Earth – Moon',
    primary: { name: 'Earth', radiusKm: 6_371, color: 0x3d8bff },
    secondary: { name: 'Moon', radiusKm: 1_737.4, color: 0xbfbfbf },
    mu: muFromMassRatio(81.30057),
    distanceKm: 384_400,
    periodDays: 27.3217,
    note: 'Used for relay satellites that can see the far side of the Moon.',
  },
  'sun-jupiter': {
    id: 'sun-jupiter',
    name: 'Sun – Jupiter',
    primary: { name: 'Sun', radiusKm: 695_700, color: 0xffc94a },
    secondary: { name: 'Jupiter', radiusKm: 69_911, color: 0xd9a066 },
    mu: muFromMassRatio(1_047.3486),
    distanceKm: 5.2044 * 149_597_870.7,
    periodDays: 4_332.59,
    note: 'Thousands of Trojan asteroids gather around L4 and L5.',
  },
};

export const SYSTEM_ORDER: SystemId[] = ['sun-earth', 'earth-moon', 'sun-jupiter'];
