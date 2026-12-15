import type { Vec3 } from '../physics/cr3bp';
import {
  departureTrack,
  lissajousTrack,
  orbitById,
  orbitTrack,
  pointKm,
  stationKeeping,
  transferTrack,
  type CatalogueOrbit,
  type KeepingResult,
  type Track,
} from '../physics/orbits';
import type { OrbitCam, OrbitSceneSpec, OrbitView } from '../scene/types';
import type { ViewMode } from '../viewmode';
import { STEP_TEXT, type StepId } from './orbits-text';
import { $, keepFocus, type Page } from './page';

type Shape = 'halo' | 'lissajous' | 'nrho';
type Keep = 'with' | 'without';

const COLORS = { orbit: '#7cc4ff', dim: '#3b5a80', transfer: '#ffd166', drift: '#ff8a65', keep: '#6fe3a5', burn: '#6fe3a5', sun: '#ffc94a', zone: '#ff8a65' };
const EARTH = { radiusKm: 6371, color: '#3d8bff', label: 'Earth' };
const MOON = { radiusKm: 1737.4, color: '#bfbfbf', label: 'Moon' };

const viewportEl = $('orbits-viewport');
const countEl = $('orb-step-count');
const titleEl = $('orb-step-title');
const bodyEl = $('orb-step-body');
const deeperEl = $<HTMLDetailsElement>('orb-deeper');
const controlsEl = $('orb-step-controls');
const statusEl = $('orb-status');
const prevBtn = $<HTMLButtonElement>('orb-prev');
const nextBtn = $<HTMLButtonElement>('orb-next');

const STEPS: StepId[] = ['why', 'shapes', 'there', 'stay', 'end'];
let stepIndex = 0;
let shape: Shape = 'halo';
let keep: Keep = 'without';
let cam: OrbitCam = 'earth';
let view: OrbitView | null = null;
let token = 0;
let status: (day: number, done: boolean) => string = () => '';

/** Computed once, when first needed (the orbit maths takes a moment). */
const memo = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}

const L1 = () => orbitById('se-l1-halo');
const L2 = () => orbitById('se-l2-halo');
const NRHO = () => orbitById('em-l2-nrho');
const track = (o: CatalogueOrbit) => once(`track-${o.id}`, () => orbitTrack(o));
const KEEP_DAYS = 730;

const km = (n: number) => `${Math.round(n).toLocaleString('en-GB')} km`;
const bigKm = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million km` : km(Math.round(n / 1000) * 1000));
const dist = (p: Vec3) => Math.hypot(p[0], p[1], p[2]);

function sizeKm(t: Track) {
  const ext = (i: number) => Math.max(...t.pts.map((p) => p[i])) - Math.min(...t.pts.map((p) => p[i]));
  return { x: ext(0), y: ext(1), z: ext(2) };
}

/** Build the scene, default camera and status text for the current step. */
function build(id: StepId): { spec: OrbitSceneSpec; cam: OrbitCam; status: (day: number, done: boolean) => string } {
  if (id === 'why') {
    const o = L1();
    const t = track(o);
    const p = pointKm(o);
    // The Sun's disc as seen from Earth, drawn at L1's distance.
    const d = Math.abs(p[0]);
    const sunR = d * Math.tan(695_700 / 149_597_870.7); // angular radius ≈ R☉ / 1 au
    const s = sizeKm(t);
    return {
      cam: 'earth',
      spec: {
        bodies: [],
        // No point marker here: it would hide the small Sun disc, which is centred on L1.
        points: [],
        paths: [{ pts: t.pts, color: COLORS.orbit, opacity: 0.5 }],
        rings: [
          { center: p, radiusKm: sunR, color: COLORS.sun, label: 'L1, in front of the Sun' },
          // DSCOVR's 4° solar exclusion zone (see "Go deeper").
          { center: p, radiusKm: d * Math.tan((4 * Math.PI) / 180), color: COLORS.zone, label: 'Radio no-go zone' },
        ],
        primaryLabel: { text: 'To the Sun', dir: -1 },
        mover: { track: t, seconds: 12, color: COLORS.orbit, loop: { ...t, seconds: 12 } },
      },
      status: () =>
        `Seen from Earth, this orbit is about ${bigKm(s.y)} wide and ${bigKm(s.z)} tall, and loops well clear of the Sun's disc.`,
    };
  }

  if (id === 'shapes') {
    if (shape === 'nrho') {
      const o = NRHO();
      const t = track(o);
      const near = Math.min(...t.pts.map(dist));
      const far = Math.max(...t.pts.map(dist));
      const days = t.days[t.days.length - 1];
      return {
        cam: 'side',
        spec: {
          bodies: [{ pos: [0, 0, 0], ...MOON }],
          points: [{ pos: pointKm(o), label: 'Earth–Moon L2' }],
          paths: [{ pts: t.pts, color: COLORS.orbit, opacity: 0.5 }],
          primaryLabel: { text: 'To Earth', dir: -1 },
          mover: { track: t, seconds: 8, color: COLORS.orbit, loop: { ...t, seconds: 8 } },
        },
        status: () =>
          `One loop takes ${days.toFixed(1)} days. It swoops to ${km(Math.round(near / 100) * 100)} from the Moon's centre, then climbs to ${bigKm(far)} away.`,
      };
    }
    const o = L2();
    const p = pointKm(o);
    if (shape === 'lissajous') {
      const l = once('liss', () => lissajousTrack(o, 700_000, 370_000, 4));
      return {
        cam: 'earth',
        spec: {
          bodies: [],
          points: [{ pos: p, label: 'L2' }],
          paths: [],
          primaryLabel: { text: 'To Earth and the Sun', dir: -1 },
          mover: { track: l, seconds: 16, color: COLORS.orbit },
          frame: l.pts,
        },
        status: (day, done) =>
          done
            ? `Four years drawn: side to side takes ${l.inPlaneDays.toFixed(0)} days, up and down ${l.outOfPlaneDays.toFixed(0)} days, so the path never repeats.`
            : `Year ${(day / 365.25).toFixed(1)}: the path keeps shifting.`,
      };
    }
    const t = track(o);
    const s = sizeKm(t);
    return {
      cam: 'earth',
      spec: {
        bodies: [],
        points: [{ pos: p, label: 'L2' }],
        paths: [{ pts: t.pts, color: COLORS.orbit, opacity: 0.5 }],
        primaryLabel: { text: 'To Earth and the Sun', dir: -1 },
        mover: { track: t, seconds: 12, color: COLORS.orbit, loop: { ...t, seconds: 12 } },
      },
      status: () =>
        `One loop takes ${Math.round(t.days[t.days.length - 1])} days. The orbit is about ${bigKm(s.y)} across and ${bigKm(s.z)} tall.`,
    };
  }

  if (id === 'there') {
    const o = L2();
    const t = track(o);
    const tr = once('transfer', () => transferTrack(o));
    const toJoin: Track = { pts: tr.pts.slice(0, tr.joinIndex + 1), days: tr.days.slice(0, tr.joinIndex + 1) };
    const joinDay = toJoin.days[toJoin.days.length - 1];
    return {
      cam: 'top',
      spec: {
        bodies: [{ pos: [0, 0, 0], ...EARTH }],
        points: [{ pos: pointKm(o), label: 'L2' }],
        paths: [{ pts: t.pts, color: COLORS.dim }],
        primaryLabel: { text: 'To the Sun', dir: -1 },
        mover: { track: toJoin, seconds: 10, color: COLORS.transfer, loop: { ...t, seconds: 10 } },
      },
      status: (day, done) => {
        const at = toJoin.pts[Math.min(toJoin.days.findIndex((d) => d >= day), toJoin.pts.length - 1)] ?? toJoin.pts[0];
        return done
          ? `Day ${Math.round(joinDay)}: it has settled onto the orbit around L2, with no big braking burn.`
          : `Day ${Math.round(day)}: ${bigKm(dist(at))} from Earth, coasting.`;
      },
    };
  }

  if (id === 'stay') {
    const o = L2();
    const t = track(o);
    const r = once(`keep-${keep}`, () => stationKeeping(o, KEEP_DAYS, { correct: keep === 'with' })) as KeepingResult;
    const common = {
      bodies: [],
      points: [{ pos: pointKm(o), label: 'L2' }],
      primaryLabel: { text: 'To Earth and the Sun', dir: -1 as const },
      frame: t.pts,
    };
    if (keep === 'with') {
      return {
        cam: 'earth',
        spec: {
          ...common,
          paths: [{ pts: t.pts, color: COLORS.dim }],
          marks: r.burns.map((b) => ({ pos: b.pos, color: COLORS.burn })),
          mover: { track: r.track, seconds: 14, color: COLORS.keep },
        },
        status: (day, done) => {
          const burns = r.burns.filter((b) => b.day <= day);
          const total = burns.reduce((a, b) => a + b.dvMs, 0);
          const shown = done ? r.burns : burns;
          return `Day ${Math.round(done ? KEEP_DAYS : day)}: ${shown.length} small burns so far, ${(done ? r.burns.reduce((a, b) => a + b.dvMs, 0) : total).toFixed(1)} m/s in total (simulated). Never more than ${km(Math.max(1, Math.ceil(r.maxOffKm)))} off course.`;
        },
      };
    }
    // Stop drawing once it is a million km off course: it's gone.
    const GONE_KM = 1e6;
    const gone = r.checks.find((c) => c.offKm > GONE_KM);
    const end = gone ? r.track.days.findIndex((d) => d >= gone.day) + 1 : r.track.pts.length;
    const drift: Track = { pts: r.track.pts.slice(0, end), days: r.track.days.slice(0, end) };
    return {
      cam: 'earth',
      spec: {
        ...common,
        paths: [{ pts: t.pts, color: COLORS.dim }],
        mover: { track: drift, seconds: 14, color: COLORS.drift },
      },
      status: (day, done) => {
        if (done && gone) return `Day ${Math.round(gone.day)}: over a million km off course. In this simulation, uncorrected pushes lost the orbit in about ${Math.round(gone.day / 30.44)} months.`;
        const c = [...r.checks].reverse().find((x) => x.day <= day);
        if (!c || c.offKm < 1000) return `Day ${Math.round(day)}: still on course, for now.`;
        return `Day ${Math.round(day)}: ${bigKm(c.offKm)} off course.`;
      },
    };
  }

  // End of mission.
  const o = L2();
  const t = track(o);
  const dep = once('depart', () => departureTrack(o, 1, 365));
  return {
    cam: 'top',
    spec: {
      bodies: [{ pos: [0, 0, 0], ...EARTH }],
      points: [{ pos: pointKm(o), label: 'L2' }],
      paths: [{ pts: t.pts, color: COLORS.dim }],
      primaryLabel: { text: 'To the Sun', dir: -1 },
      mover: { track: dep, seconds: 12, color: COLORS.drift },
      frame: [...t.pts, [0, 0, 0]],
    },
    status: (day) => {
      const i = Math.min(dep.days.findIndex((d) => d >= day), dep.pts.length - 1);
      const p = dep.pts[i < 0 ? dep.pts.length - 1 : i];
      return `Day ${Math.round(day)}: ${bigKm(dist(p))} from Earth, and leaving for good.`;
    },
  };
}

function button(label: string, onClick: () => void, pressed?: boolean): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', onClick);
  return b;
}

function group(label: string, ...children: HTMLElement[]): HTMLElement {
  const g = document.createElement('div');
  g.className = 'control-group';
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  g.append(...children);
  return g;
}

const CAMS: [OrbitCam, string][] = [
  ['earth', 'From Earth'],
  ['side', 'From the side'],
  ['top', 'From above'],
];

function renderControls() {
  const id = STEPS[stepIndex];
  const parts: HTMLElement[] = [];
  if (id === 'shapes') {
    const opts: [Shape, string][] = [
      ['halo', 'Halo'],
      ['lissajous', 'Lissajous'],
      ['nrho', 'NRHO (Moon)'],
    ];
    parts.push(group('Orbit shape', ...opts.map(([s, label]) => button(label, () => ((shape = s), load()), shape === s))));
  }
  if (id === 'stay') {
    parts.push(
      group(
        'Station-keeping',
        button('Without corrections', () => ((keep = 'without'), load(true)), keep === 'without'),
        button('With corrections', () => ((keep = 'with'), load(true)), keep === 'with'),
      ),
    );
  }
  parts.push(
    group(
      'Camera',
      ...CAMS.map(([c, label]) =>
        button(label, () => {
          cam = c;
          view?.setCamera(c);
          keepFocus(controlsEl, renderControls);
        }, cam === c),
      ),
    ),
  );
  if (id === 'there' || id === 'stay' || id === 'end' || (id === 'shapes' && shape === 'lissajous')) {
    parts.push(group('Animation', button('Replay', () => view?.replay())));
  }
  controlsEl.replaceChildren(...parts);
}

/** Show the current step's scene. After a control change, keep the camera the user picked. */
function load(controlChange = false) {
  const b = build(STEPS[stepIndex]);
  if (!controlChange) cam = b.cam;
  status = b.status;
  statusEl.setAttribute('aria-live', 'polite');
  statusEl.textContent = b.status(0, false);
  view?.show(b.spec, cam);
  keepFocus(controlsEl, renderControls);
}

function goTo(i: number) {
  stepIndex = Math.max(0, Math.min(STEPS.length - 1, i));
  const id = STEPS[stepIndex];
  const text = STEP_TEXT[id];
  countEl.textContent = `Step ${stepIndex + 1} of ${STEPS.length}`;
  titleEl.textContent = text.title;
  bodyEl.innerHTML = text.body;
  deeperEl.innerHTML = `<summary>Go deeper</summary>${text.deeper}`;
  deeperEl.open = false;
  prevBtn.disabled = stepIndex === 0;
  nextBtn.disabled = stepIndex === STEPS.length - 1;
  load();
}

prevBtn.addEventListener('click', () => goTo(stepIndex - 1));
nextBtn.addEventListener('click', () => goTo(stepIndex + 1));

let started = false;

async function createView(mode: ViewMode): Promise<OrbitView> {
  if (mode === '3d') return (await import('../scene/orbit3d')).createOrbit3D(viewportEl);
  return (await import('../scene/orbit2d')).createOrbit2D(viewportEl);
}

export const orbitsPage: Page = {
  mount(mode) {
    const mine = ++token;
    if (!started) {
      started = true;
      goTo(0);
    }
    createView(mode).then((v) => {
      if (mine !== token) return v.dispose();
      view = v;
      // The running day count is visible but not read out; screen readers
      // hear the start and the end of each animation.
      view.onTick((day, done) => {
        const text = status(day, done);
        statusEl.setAttribute('aria-live', done ? 'polite' : 'off');
        if (statusEl.textContent !== text) statusEl.textContent = text;
      });
      load(true);
    });
  },
  unmount() {
    token++;
    view?.dispose();
    view = null;
  },
};
