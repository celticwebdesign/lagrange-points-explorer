import { describe, expect, it } from 'vitest';
import { CHECKED_ON, OCCUPANTS, ORBIT_LABEL, STATUS_LABEL, formatDate, occupantsAt, spacecraftNow } from '../src/data/occupants';
import { SYSTEMS } from '../src/physics/systems';

const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/;

describe('occupants data', () => {
  it('has unique ids', () => {
    const ids = OCCUPANTS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every entry is complete, valid and sourced', () => {
    for (const o of OCCUPANTS) {
      const ctx = o.id;
      expect(o.name, ctx).toBeTruthy();
      expect(o.purpose, ctx).toBeTruthy();
      expect(o.notes, ctx).toBeTruthy();
      expect(Object.keys(SYSTEMS), ctx).toContain(o.system);
      expect(['L1', 'L2', 'L3', 'L4', 'L5'], ctx).toContain(o.point);
      expect(Object.keys(STATUS_LABEL), ctx).toContain(o.status);
      expect(Object.keys(ORBIT_LABEL), ctx).toContain(o.orbit_type);
      expect(['spacecraft', 'natural'], ctx).toContain(o.kind);
      expect(o.kind === 'natural', ctx).toBe(o.status === 'natural');
      expect(o.source_url, ctx).toMatch(/^https:\/\//);
      expect(o.verified_on, ctx).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const d of [o.launched, o.arrived, o.ended]) if (d !== null) expect(d, ctx).toMatch(DATE);
      if (o.status === 'departed' || o.status === 'retired') expect(o.ended, `${ctx} needs an end date`).not.toBeNull();
    }
  });

  it('dates are in order (launched ≤ arrived ≤ ended)', () => {
    for (const o of OCCUPANTS) {
      const seq = [o.launched, o.arrived, o.ended].filter((d): d is string => d !== null);
      for (let i = 1; i < seq.length; i++) expect(seq[i] >= seq[i - 1].slice(0, seq[i].length), o.id).toBe(true);
    }
  });

  it('nothing was verified after the roster date', () => {
    for (const o of OCCUPANTS) expect(o.verified_on <= CHECKED_ON, o.id).toBe(true);
  });

  it('lists what is there now first', () => {
    const l2 = occupantsAt('sun-earth', 'L2');
    expect(l2[0].status).toBe('operational');
    expect(l2[l2.length - 1].status).toBe('departed');
    expect(spacecraftNow('sun-earth', 'L2').map((o) => o.id)).toContain('jwst');
    expect(spacecraftNow('sun-earth', 'L2').map((o) => o.id)).not.toContain('gaia');
  });

  it('formats partial dates', () => {
    expect(formatDate('2026-12-08')).toBe('8 December 2026');
    expect(formatDate('2026-06')).toBe('June 2026');
    expect(formatDate('2026')).toBe('2026');
  });
});
