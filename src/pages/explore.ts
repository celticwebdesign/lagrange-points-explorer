import type { PointName } from '../physics/cr3bp';
import { MASS_RATIO_ROUTH, massRatioFromMu } from '../physics/cr3bp';
import { SYSTEMS, SYSTEM_ORDER, type SystemId } from '../physics/systems';
import { buildLayout, type Layout, type PointInfo } from '../scene/layout';
import type { OverviewView } from '../scene/types';
import type { ViewMode } from '../viewmode';
import { $, formatRatio, keepFocus, the, type Page } from './page';

const switchEl = $('system-switch');
const noteEl = $('system-note');
const listEl = $<HTMLUListElement>('point-list');
const detailEl = $('point-detail');
const scaleEl = $('scale-note');
const viewportEl = $('explore-viewport');
const panelEl = switchEl.closest('aside')!;

let current: SystemId = 'sun-earth';
let layout: Layout = buildLayout(SYSTEMS[current]);
let selected: PointName | null = null;
let view: OverviewView | null = null;
/** Bumped on every mount/unmount, so a slow import can't attach a stale view. */
let token = 0;

const WHERE: Record<PointName, string> = {
  L1: 'On the line between the two bodies, a little in front of the smaller one.',
  L2: 'On the line between the two bodies, a little beyond the smaller one.',
  L3: 'On the far side of the bigger body, almost exactly opposite the smaller one.',
  L4: '60° ahead of the smaller body in its orbit.',
  L5: '60° behind the smaller body in its orbit.',
};

function formatKm(km: number): string {
  if (km >= 1e6) return `${(km / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 2 })} million km`;
  return `${(Math.round(km / 100) * 100).toLocaleString('en-GB')} km`;
}

function describeStability(p: PointInfo): string {
  const sys = SYSTEMS[current];
  if (p.shape === 'saddle') {
    return 'Like a mountain pass: balanced one way, downhill the other. Anything parked here slowly drifts off, so spacecraft make small correction burns to stay.';
  }
  if (p.stable) {
    return `Like the top of a hill, yet stable: the Coriolis effect turns a falling object sideways into a loop around the point. This works because ${the(sys.primary.name)} is about ${formatRatio(massRatioFromMu(sys.mu))} times heavier than ${the(sys.secondary.name)}; it only needs to be ${Math.round(MASS_RATIO_ROUTH)} times heavier. Dust and asteroids can collect here naturally.`;
  }
  return 'A hilltop that is not stable for this mass ratio: objects slide off.';
}

function renderSwitch() {
  switchEl.replaceChildren(
    ...SYSTEM_ORDER.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = SYSTEMS[id].name;
      b.setAttribute('aria-pressed', String(id === current));
      b.addEventListener('click', () => selectSystem(id));
      return b;
    }),
  );
}

function renderPanel() {
  const sys = SYSTEMS[current];
  noteEl.textContent = sys.note;
  listEl.replaceChildren(
    ...layout.points.map((p) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.setAttribute('aria-pressed', String(p.name === selected));
      b.setAttribute('aria-label', `${p.name}: show details`);
      b.addEventListener('click', () => selectPoint(p.name === selected ? null : p.name));
      li.append(b);
      return li;
    }),
  );

  const p = layout.points.find((q) => q.name === selected);
  detailEl.hidden = !p;
  if (p) {
    const stableTag = p.shape === 'saddle' || !p.stable ? ['unstable', 'Unstable'] : ['stable', 'Stable'];
    detailEl.innerHTML = '';
    const h = document.createElement('h3');
    h.textContent = `${sys.name} ${p.name}`;
    const tag = document.createElement('span');
    tag.className = `tag ${stableTag[0]}`;
    tag.textContent = stableTag[1];
    const where = document.createElement('p');
    where.textContent = WHERE[p.name];
    const dist = document.createElement('p');
    dist.textContent = `${formatKm(p.distanceKm)} from ${the(p.distanceFrom)}.`;
    const why = document.createElement('p');
    why.textContent = describeStability(p);
    detailEl.append(h, tag, where, dist, why);
  }

  scaleEl.textContent =
    layout.stretch > 1.01
      ? `Schematic view. L1 and L2 are really so close to ${the(sys.secondary.name)} that their distances from it are stretched ×${Math.round(layout.stretch)} here so you can see them. Body sizes are not to scale.`
      : 'Schematic view: distances are to scale, body sizes are not.';
}

function selectSystem(id: SystemId) {
  current = id;
  selected = null;
  layout = buildLayout(SYSTEMS[id]);
  keepFocus(panelEl, () => {
    renderSwitch();
    renderPanel();
  });
  view?.show(SYSTEMS[id], layout);
}

function selectPoint(name: PointName | null) {
  selected = name;
  keepFocus(panelEl, renderPanel);
  view?.focus(name);
}

async function createView(mode: ViewMode): Promise<OverviewView> {
  // Each view's code (and Three.js) loads only when first used.
  if (mode === '3d') return (await import('../scene/scene')).createScene(viewportEl);
  return (await import('../scene/overview2d')).createOverview2D(viewportEl);
}

renderSwitch();
renderPanel();

export const explorePage: Page = {
  mount(mode) {
    const mine = ++token;
    createView(mode).then((v) => {
      if (mine !== token) return v.dispose();
      view = v;
      view.onPick((name) => selectPoint(name));
      view.show(SYSTEMS[current], layout);
      view.focus(selected);
    });
  },
  unmount() {
    token++;
    view?.dispose();
    view = null;
  },
};
