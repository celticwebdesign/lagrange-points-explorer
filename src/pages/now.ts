import {
  CHECKED_ON,
  OCCUPANTS,
  ORBIT_LABEL,
  PRESENT,
  STATUS_LABEL,
  STATUS_ORDER,
  formatDate,
  type Occupant,
  type Status,
} from '../data/occupants';
import type { PointName } from '../physics/cr3bp';
import { SYSTEMS, SYSTEM_ORDER, type SystemId } from '../physics/systems';
import { $, isPointName, type Page } from './page';

/** "Show" filter groups, by status. */
const SHOW: Record<string, { label: string; statuses: Status[] }> = {
  now: { label: 'There now', statuses: ['operational', 'commissioning', 'natural'] },
  coming: { label: 'Coming soon', statuses: ['en-route', 'planned'] },
  past: { label: 'Past or nearby', statuses: ['departed', 'retired', 'cancelled', 'near-but-not-at'] },
  all: { label: 'Everything', statuses: STATUS_ORDER },
};

const POINTS: PointName[] = ['L1', 'L2', 'L3', 'L4', 'L5'];
const AGENCIES = [...new Set(OCCUPANTS.flatMap((o) => o.agency).filter((a) => a !== '—'))].sort();

const EMPTY_POINT: Partial<Record<`${SystemId}/${PointName}`, string>> = {
  'sun-earth/L3': 'Nothing has been sent to L3: it is always behind the Sun, so a spacecraft there could not talk to Earth.',
};

const filters = { system: 'all', point: 'all', show: 'now', agency: 'all' };

const formEl = $<HTMLFormElement>('now-filters');
const resultsEl = $('now-results');
const countEl = $('now-count');
$('now-checked').textContent = formatDate(CHECKED_ON);

function select(name: keyof typeof filters, label: string, options: [string, string][]): HTMLElement {
  const wrap = document.createElement('label');
  wrap.className = 'filter';
  const span = document.createElement('span');
  span.textContent = label;
  const sel = document.createElement('select');
  sel.name = name;
  for (const [value, text] of options) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    sel.append(o);
  }
  sel.value = filters[name];
  sel.addEventListener('change', () => {
    filters[name] = sel.value;
    render();
  });
  wrap.append(span, sel);
  return wrap;
}

function renderFilters() {
  formEl.replaceChildren(
    select('show', 'Show', Object.entries(SHOW).map(([k, v]) => [k, v.label])),
    select('system', 'System', [['all', 'All systems'], ...SYSTEM_ORDER.map((id): [string, string] => [id, SYSTEMS[id].name])]),
    select('point', 'Point', [['all', 'All points'], ...POINTS.map((p): [string, string] => [p, p])]),
    select('agency', 'Agency', [['all', 'All agencies'], ...AGENCIES.map((a): [string, string] => [a, a])]),
  );
}

function matches(o: Occupant): boolean {
  return (
    SHOW[filters.show].statuses.includes(o.status) &&
    (filters.system === 'all' || o.system === filters.system) &&
    (filters.point === 'all' || o.point === filters.point) &&
    (filters.agency === 'all' || o.agency.includes(filters.agency))
  );
}

function tagClass(s: Status): string {
  if (PRESENT.has(s)) return 'now';
  if (s === 'natural') return 'natural';
  if (s === 'planned' || s === 'en-route') return 'coming';
  return 'past';
}

function card(o: Occupant): HTMLElement {
  const art = document.createElement('article');
  art.className = 'occupant-card';
  art.id = `occ-${o.id}`;

  const h = document.createElement('h4');
  h.textContent = o.name;
  const tag = document.createElement('span');
  tag.className = `status ${tagClass(o.status)}`;
  tag.textContent = STATUS_LABEL[o.status];
  const purpose = document.createElement('p');
  purpose.className = 'purpose';
  purpose.textContent = o.purpose;

  const dl = document.createElement('dl');
  const fact = (k: string, v: string | null) => {
    if (!v) return;
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  };
  const agencies = o.agency.filter((a) => a !== '—');
  if (agencies.length) fact(agencies.length > 1 ? 'Agencies' : 'Agency', agencies.join(', '));
  fact('Orbit', ORBIT_LABEL[o.orbit_type]);
  fact('Launched', o.launched && formatDate(o.launched));
  fact('Arrived', o.arrived && formatDate(o.arrived));
  fact(o.status === 'cancelled' ? 'Status since' : 'Ended', o.ended && formatDate(o.ended));

  const notes = document.createElement('p');
  notes.textContent = o.notes;

  const foot = document.createElement('p');
  foot.className = 'card-foot';
  const a = document.createElement('a');
  a.href = o.source_url;
  a.rel = 'noopener';
  a.target = '_blank';
  a.textContent = 'Source';
  foot.append(a, ` · Status checked ${formatDate(o.verified_on)}`);
  if (o.confidence === 'likely') foot.append(' (last known status; not fully confirmed)');

  art.append(h, tag, purpose, dl, notes, foot);
  return art;
}

function render() {
  const shown = OCCUPANTS.filter(matches);
  countEl.textContent = `Showing ${shown.length} of ${OCCUPANTS.length}`;
  resultsEl.replaceChildren();

  for (const sysId of SYSTEM_ORDER) {
    if (filters.system !== 'all' && filters.system !== sysId) continue;
    const sys = SYSTEMS[sysId];
    const section = document.createElement('section');
    section.className = 'system-group';
    const h2 = document.createElement('h2');
    h2.textContent = sys.name;
    section.append(h2);
    let any = false;

    for (const point of POINTS) {
      if (filters.point !== 'all' && filters.point !== point) continue;
      const here = shown
        .filter((o) => o.system === sysId && o.point === point)
        .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name));
      const note = EMPTY_POINT[`${sysId}/${point}`];
      if (!here.length && !(note && filters.agency === 'all')) continue;
      any = true;

      const h3 = document.createElement('h3');
      h3.id = `now-${sysId}-${point}`;
      const link = document.createElement('a');
      link.href = `#explore/${sysId}/${point}`;
      link.textContent = 'see it in Explore';
      link.className = 'view-link';
      link.setAttribute('aria-label', `See ${sys.name} ${point} in Explore`);
      h3.append(`${point} `, link);
      section.append(h3);
      if (here.length) {
        const grid = document.createElement('div');
        grid.className = 'occupant-grid';
        grid.append(...here.map(card));
        section.append(grid);
      } else if (note) {
        const p = document.createElement('p');
        p.className = 'empty';
        p.textContent = note;
        section.append(p);
      }
    }
    if (any) resultsEl.append(section);
  }

  if (!resultsEl.children.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Nothing matches these filters. Try "Everything" under Show.';
    resultsEl.append(p);
  }
}

renderFilters();
render();

export const nowPage: Page = {
  mount() {},
  unmount() {},
  params([system, point]) {
    // A deep link (#now/sun-earth/L2) shows everything at that point.
    if (system && system in SYSTEMS) {
      filters.system = system;
      filters.point = isPointName(point) ? point : 'all';
      filters.show = 'all';
      filters.agency = 'all';
    }
    renderFilters();
    render();
  },
};
