import type { PointName } from '../physics/cr3bp';
import { MASS_RATIO_ROUTH, massRatioFromMu } from '../physics/cr3bp';
import { SYSTEMS, SYSTEM_ORDER, type SystemId } from '../physics/systems';
import { buildLayout, type Layout, type PointInfo } from '../scene/layout';
import type { OverviewView } from '../scene/types';
import type { ViewMode } from '../viewmode';
import { STATUS_LABEL, occupantsAt, PRESENT } from '../data/occupants';
import { $, formatRatio, isPointName, keepFocus, the, type Page } from './page';
import { cite } from './sources';

const switchEl = $('system-switch');
const noteEl = $('system-note');
const listEl = $<HTMLUListElement>('point-list');
const detailEl = $('point-detail');
const scaleEl = $('scale-note');
const viewportEl = $('explore-viewport');
const panelEl = switchEl.closest('aside')!;

let current: SystemId = 'sun-earth';
let trueScale = false;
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
    detailEl.append(h, tag, where, dist, why, occupantSection(p.name), deeper(p));
  }

  const stretched = buildLayout(sys).stretch > 1.01;
  const note = document.createElement('span');
  note.textContent = !stretched
    ? 'Schematic view: distances are to scale, body sizes are not.'
    : trueScale
      ? `True distances: L1 and L2 really are this close to ${the(sys.secondary.name)}, about ${pctOfWay(sys)}% of the way to ${the(sys.primary.name)}. Body sizes are not to scale.`
      : `Schematic view. L1 and L2 are really so close to ${the(sys.secondary.name)} that their distances from it are stretched ×${Math.round(layout.stretch)} here so you can see them. Body sizes are not to scale.`;
  scaleEl.replaceChildren(note);
  if (stretched) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'scale-toggle';
    b.textContent = 'Show true distances';
    b.setAttribute('aria-pressed', String(trueScale));
    b.addEventListener('click', () => {
      trueScale = !trueScale;
      layout = buildLayout(SYSTEMS[current], trueScale);
      keepFocus(panelEl, renderPanel);
      view?.show(SYSTEMS[current], layout);
      view?.focus(selected);
    });
    scaleEl.append(' ', b);
  }
}

/** How far L2 is from the secondary, as a percentage of the distance between the two bodies. */
function pctOfWay(sys: (typeof SYSTEMS)[SystemId]): number {
  const l2 = buildLayout(sys, true).points.find((p) => p.name === 'L2')!;
  return Math.round((l2.distanceKm / sys.distanceKm) * 100);
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Go deeper": where the point sits in the app's units, and the standard approximation for it. */
function deeper(p: PointInfo): HTMLElement {
  const sys = SYSTEMS[current];
  const mu = sys.mu;
  const d = document.createElement('details');
  d.className = 'deeper';
  const items: string[] = [
    `In the rotating frame (distance between the bodies = 1), ${p.name} sits at x = ${p.physics[0].toFixed(6)}, y = ${p.physics[1].toFixed(6)}. ${cap(the(sys.primary.name))} is at x = ${(-mu).toFixed(6).replace('-', '−')} and ${the(sys.secondary.name)} at x = ${(1 - mu).toFixed(6)}.`,
  ];
  if (p.name === 'L1' || p.name === 'L2') {
    const hill = Math.cbrt(mu / 3) * sys.distanceKm;
    items.push(
      `A quick estimate for L1 and L2 is r ≈ R ∛(μ/3), where R is the distance between the bodies. Here that gives ${formatKm(hill)}; the exact value, found numerically, is ${formatKm(p.distanceKm)}.`,
    );
  } else if (p.name === 'L3') {
    items.push(`L3 sits just a little closer to ${the(sys.primary.name)} than ${the(sys.secondary.name)} is: about R(1 − 7μ/12) away, where R is the distance between the bodies. Measured from the centre of mass it is a little further out, about R(1 + 5μ/12).`);
  } else {
    items.push(`L4 and L5 make equilateral triangles with the two bodies, 60° ahead of and behind ${the(sys.secondary.name)}. They are stable when μ(1 − μ) &lt; 1/27, the Routh criterion. Here μ = ${mu.toExponential(3)}.`);
  }
  items.push(
    p.shape === 'saddle'
      ? 'Shape of the landscape here: a saddle (curves up one way, down the other), so the point is unstable.'
      : 'Shape of the landscape here: a hilltop. It is the Coriolis effect, not the shape, that makes it stable.',
  );
  d.innerHTML = `<summary>Go deeper</summary><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul><p class="sources">${cite('wikiLagrange')} · ${cite('constants')}</p>`;
  return d;
}

/** Special notes for points with nothing there. */
const EMPTY_NOTE: Partial<Record<`${SystemId}/${PointName}`, string>> = {
  'sun-earth/L3':
    "Nothing has been sent here: L3 is always behind the Sun, so a spacecraft there couldn't talk to Earth. Stories of a hidden 'Counter-Earth' at L3 are fiction; a planet there would have been spotted, and its pull would show on the other planets.",
};

function occupantSection(point: PointName): HTMLElement {
  const sec = document.createElement('section');
  sec.className = 'occupants';
  const h = document.createElement('h4');
  h.textContent = 'What is there now';
  sec.append(h);
  const all = occupantsAt(current, point);
  const now = all.filter((o) => PRESENT.has(o.status) || o.status === 'natural');
  if (now.length) {
    const ul = document.createElement('ul');
    for (const o of now) {
      const li = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = o.name;
      li.append(name, ` (${o.agency.filter((a) => a !== '—').join(', ') || 'natural'})`);
      if (o.status !== 'operational' && o.status !== 'natural') li.append(` · ${STATUS_LABEL[o.status]}`);
      li.append(document.createElement('br'), o.purpose);
      ul.append(li);
    }
    sec.append(ul);
  } else {
    const p = document.createElement('p');
    p.textContent = EMPTY_NOTE[`${current}/${point}`] ?? 'No spacecraft are working here now.';
    sec.append(p);
  }
  const others = all.length - now.length;
  const link = document.createElement('a');
  link.href = `#now/${current}/${point}`;
  link.textContent = all.length
    ? `Details and sources${others ? `, plus ${others} past, planned or nearby` : ''} →`
    : 'See all points in the directory →';
  const p = document.createElement('p');
  p.append(link);
  sec.append(p);
  return sec;
}

function selectSystem(id: SystemId) {
  current = id;
  selected = null;
  layout = buildLayout(SYSTEMS[id], trueScale);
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
  params([system, point]) {
    if (system && system in SYSTEMS && system !== current) selectSystem(system as SystemId);
    if (isPointName(point) && point !== selected) selectPoint(point);
  },
};
