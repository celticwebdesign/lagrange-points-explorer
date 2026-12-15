import type { PointName } from '../physics/cr3bp';
import type { ViewMode } from '../viewmode';

/** A top-level page. mount() creates its view; unmount() frees it (only one WebGL view runs at a time). */
export interface Page {
  mount(mode: ViewMode): void;
  unmount(): void;
  /** Extra hash segments, e.g. ['sun-earth', 'L2'] for #now/sun-earth/L2. */
  params?(args: string[]): void;
}

export const isPointName = (s: string | undefined): s is PointName =>
  s === 'L1' || s === 'L2' || s === 'L3' || s === 'L4' || s === 'L5';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** "the Sun", "the Moon", but plain "Earth", "Jupiter". */
export const the = (name: string) => (name === 'Sun' || name === 'Moon' ? `the ${name}` : name);

export function formatRatio(r: number): string {
  const sig = r >= 1000 ? Math.round(r / 1000) * 1000 : Math.round(r);
  return sig.toLocaleString('en-GB');
}

/**
 * Re-render part of the page without losing keyboard focus: if focus was on
 * a control inside `container`, it moves to the control at the same position
 * afterwards (the re-render replaces the elements).
 */
export function keepFocus(container: HTMLElement, render: () => void) {
  const controls = () => [...container.querySelectorAll<HTMLElement>('button, input, a[href]')];
  const active = document.activeElement as HTMLElement | null;
  const index = active && container.contains(active) ? controls().indexOf(active) : -1;
  render();
  if (index >= 0) controls()[index]?.focus();
}
