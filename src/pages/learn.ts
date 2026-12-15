import { MASS_RATIO_ROUTH, muFromMassRatio, triangularPointsStable, type PointName } from '../physics/cr3bp';
import { ParticleSim, type Particle, type ParticleEvent } from '../sim/particles';
import type { Frame, LessonView } from '../scene/types';
import type { ViewMode } from '../viewmode';
import { LEARN_DEEPER } from './learn-deeper';
import { DEFAULT_RATIO, RATIO_MAX, RATIO_MIN } from './learn-config';
import { $, keepFocus, type Page } from './page';


type Control = 'frame' | 'release' | 'coriolis' | 'mass' | 'quiz';

interface Step {
  title: string;
  /** Static, trusted HTML. */
  body: string;
  surface: boolean;
  /** Frame the step starts in; only the 'frame' control lets you change it. */
  frame: Frame;
  controls: Control[];
  /** Points offered by the release control. */
  release?: PointName[];
}

const STEPS: Step[] = [
  {
    title: 'Two bodies, one dance',
    body: `<p>A small body orbits a big one that is about 100 times heavier, like the Moon around Earth.</p>
<p>From a <strong>fixed view</strong>, the small body goes round and round. Now switch to the <strong>rotating view</strong>: your camera turns with the orbit, so both bodies stand still.</p>
<p>In the rotating view, five special spots stand still too. These are the <strong>Lagrange points</strong>, L1 to L5. Put something exactly on one and it keeps its place relative to the two bodies.</p>`,
    surface: false,
    frame: 'inertial',
    controls: ['frame'],
  },
  {
    title: 'A landscape of gravity',
    body: `<p>Picture gravity, plus the outward push you feel in the rotating view, as a <strong>landscape</strong>. Things roll downhill.</p>
<ul>
<li>Each body sits at the bottom of a deep <strong>well</strong>.</li>
<li>Far out, the ground slopes away. That is the outward "centrifugal" push.</li>
<li><strong>L1, L2 and L3</strong> are <strong>mountain passes</strong>: flat right on the spot, but downhill in some directions.</li>
<li><strong>L4 and L5</strong> are the <strong>tops of two hills</strong>.</li>
</ul>
<p>Bright colours are high ground; dark colours are low. Heights near the top are exaggerated so the passes and hills show up. Drag to look around.</p>`,
    surface: true,
    frame: 'rotating',
    controls: [],
  },
  {
    title: 'Drop a test particle',
    body: `<p>Drop a tiny particle next to a point and watch where it goes. Try L1, L2 or L3 first, then L4 or L5.</p>
<p>From a <strong>pass</strong> (L1 to L3), the particle soon slides away. You might expect the same from a <strong>hilltop</strong>, but at L4 and L5 the particle circles the point instead of rolling off.</p>`,
    surface: true,
    frame: 'rotating',
    controls: ['release'],
    release: ['L1', 'L2', 'L3', 'L4', 'L5'],
  },
  {
    title: 'Why the hilltops hold on',
    body: `<p>In a rotating view, anything that moves gets pushed sideways. This is the <strong>Coriolis effect</strong>, the same effect that makes hurricanes spin.</p>
<p>As the particle starts to roll off the hill, the Coriolis effect turns it sideways, again and again, so it ends up looping around the hilltop.</p>
<p>A simulation can do something the real world can't: <strong>turn the Coriolis effect off</strong>. Do that, then drop a particle at L4. It rolls straight off.</p>`,
    surface: true,
    frame: 'rotating',
    controls: ['coriolis', 'release'],
    release: ['L4', 'L5'],
  },
  {
    title: 'Size matters',
    body: `<p>The hilltop trick only works if the big body is more than about <strong>${Math.round(MASS_RATIO_ROUTH)} times heavier</strong> than the small one.</p>
<p>Sun–Earth (about 330,000×), Earth–Moon (81×) and Sun–Jupiter (1,047×) all pass. That is why Jupiter's L4 and L5 hold thousands of "Trojan" asteroids.</p>
<p>Slide the ratio below ${Math.round(MASS_RATIO_ROUTH)} and drop a particle at L4.</p>`,
    surface: true,
    frame: 'rotating',
    controls: ['mass', 'release'],
    release: ['L4', 'L5'],
  },
  {
    title: 'Check yourself',
    body: `<p>So why send spacecraft to the <strong>unstable</strong> points L1 and L2? Because of where they are. From L1, the Sun is always in view. At L2, the Sun, Earth and Moon all stay behind you, which suits a telescope. Staying put takes small, regular thruster burns, and very little fuel.</p>`,
    surface: true,
    frame: 'rotating',
    controls: ['quiz'],
  },
];

interface Question {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

const QUIZ: Question[] = [
  {
    q: 'Why does a spacecraft at L2 need to fire its thrusters now and then?',
    options: [
      'L2 is a mountain pass, so anything there slowly drifts away',
      "The Sun's gravity is switched off at L2",
      'L2 is a valley and it has to climb out',
    ],
    answer: 0,
    explain: 'L1, L2 and L3 are passes (saddle points): balanced, but downhill in some directions.',
  },
  {
    q: "L4 and L5 are hilltops. Why don't things roll off them?",
    options: [
      'Dust there acts like friction',
      'The Coriolis effect turns a rolling object sideways into a loop',
      'They are really valleys',
    ],
    answer: 1,
    explain: 'Turn the Coriolis effect off and particles roll straight off.',
  },
  {
    q: 'Which pair could NOT have stable L4 and L5 points?',
    options: ['Sun and Jupiter (1,047×)', 'Earth and Moon (81×)', 'Two stars, one 10 times heavier than the other'],
    answer: 2,
    explain: `The big body must be more than about ${Math.round(MASS_RATIO_ROUTH)} times heavier.`,
  },
];

const viewportEl = $('learn-viewport');
const countEl = $('step-count');
const titleEl = $('step-title');
const bodyEl = $('step-body');
const deeperEl = $<HTMLDetailsElement>('learn-deeper');
const controlsEl = $('step-controls');
const statusEl = $('sim-status');
const prevBtn = $<HTMLButtonElement>('step-prev');
const nextBtn = $<HTMLButtonElement>('step-next');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sim = new ParticleSim(muFromMassRatio(DEFAULT_RATIO));
let view: LessonView | null = null;
let token = 0;
let stepIndex = 0;
let frame: Frame = 'rotating';
let ratio = DEFAULT_RATIO;
const answers: (number | null)[] = QUIZ.map(() => null);

/** 24.6, 81.3, 1,047: one decimal below 100 so values near the threshold are exact. */
function formatRatio(r: number): string {
  return r < 100 ? r.toLocaleString('en-GB', { maximumFractionDigits: 1 }) : Math.round(r).toLocaleString('en-GB');
}

const rerender = (step: Step) => keepFocus(controlsEl, () => renderControls(step));

const EVENT_TEXT: Record<ParticleEvent, (p: Particle) => string> = {
  drifted: (p) => `The particle dropped at ${p.from} has drifted away from it.`,
  looping: (p) => `The particle dropped at ${p.from} is still looping around ${p.from} after two orbits.`,
  collided: (p) => `The particle from ${p.from} fell into one of the bodies.`,
  escaped: (p) => `The particle from ${p.from} has left the system.`,
};
sim.onEvent = (p, e) => {
  statusEl.textContent = EVENT_TEXT[e](p);
};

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

function setFrame(f: Frame) {
  frame = f;
  sim.clear();
  view?.setFrame(f);
}

function setRatio(r: number) {
  ratio = r;
  sim.setMu(muFromMassRatio(r));
  view?.setMu(sim.mu);
}

function renderControls(step: Step) {
  controlsEl.replaceChildren();
  for (const c of step.controls) {
    if (c === 'frame') {
      const fixed = button('Fixed view', () => (setFrame('inertial'), rerender(step)), frame === 'inertial');
      const rot = button('Rotating view', () => (setFrame('rotating'), rerender(step)), frame === 'rotating');
      controlsEl.append(group('Camera', fixed, rot));
    }
    if (c === 'release') {
      const drops = (step.release ?? []).map((name) =>
        button(`Drop at ${name}`, () => {
          sim.release(name);
          statusEl.textContent = `Particle dropped at ${name}.`;
        }),
      );
      const clear = button('Clear', () => {
        sim.clear();
        statusEl.textContent = '';
      });
      clear.classList.add('secondary');
      controlsEl.append(group('Drop a particle', ...drops, clear));
    }
    if (c === 'coriolis') {
      const t = button(
        `Coriolis effect: ${sim.coriolis ? 'on' : 'off'}`,
        () => {
          sim.setCoriolis(!sim.coriolis);
          statusEl.textContent = sim.coriolis ? 'Coriolis effect back on.' : 'Coriolis effect off (only possible in a simulation).';
          rerender(step);
        },
        sim.coriolis,
      );
      controlsEl.append(group('Coriolis effect', t));
    }
    if (c === 'mass') controlsEl.append(massControl(step));
    if (c === 'quiz') controlsEl.append(quiz());
  }
}

function massControl(step: Step): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'mass-control';
  const id = 'mass-ratio';
  const label = document.createElement('label');
  label.htmlFor = id;
  const stable = triangularPointsStable(muFromMassRatio(ratio));
  label.innerHTML = `Big body is <strong>${formatRatio(ratio)}×</strong> heavier `;
  const tag = document.createElement('span');
  tag.className = `tag ${stable ? 'stable' : 'unstable'}`;
  tag.textContent = stable ? 'L4/L5 stable' : 'L4/L5 unstable';
  label.append(tag);

  // Logarithmic slider: position 0–1000 → ratio RATIO_MIN–RATIO_MAX.
  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.min = '0';
  input.max = '1000';
  const toPos = (r: number) => Math.round((1000 * Math.log(r / RATIO_MIN)) / Math.log(RATIO_MAX / RATIO_MIN));
  const fromPos = (v: number) => RATIO_MIN * Math.pow(RATIO_MAX / RATIO_MIN, v / 1000);
  input.value = String(toPos(ratio));
  input.setAttribute('aria-valuetext', `${formatRatio(ratio)} times heavier`);
  input.addEventListener('input', () => {
    const r = fromPos(Number(input.value));
    setRatio(r < 100 ? Math.round(r * 10) / 10 : Math.round(r));
    // Update the label in place so the slider keeps focus.
    const ok = triangularPointsStable(sim.mu);
    label.querySelector('strong')!.textContent = `${formatRatio(ratio)}×`;
    tag.className = `tag ${ok ? 'stable' : 'unstable'}`;
    tag.textContent = ok ? 'L4/L5 stable' : 'L4/L5 unstable';
    input.setAttribute('aria-valuetext', `${formatRatio(ratio)} times heavier`);
  });

  const presets = group(
    'Presets',
    ...[
      ['Earth–Moon', 81.3],
      ['Sun–Jupiter', 1047.35],
      ['Threshold', Math.round(MASS_RATIO_ROUTH)],
      ['10×', 10],
    ].map(([name, r]) =>
      button(`${name}`, () => {
        setRatio(r as number);
        rerender(step);
      }),
    ),
  );
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Close to the threshold, even a small nudge can make a particle escape.';
  wrap.append(label, input, presets, note);
  return wrap;
}

function quiz(): HTMLElement {
  const form = document.createElement('form');
  form.className = 'quiz';
  form.addEventListener('submit', (e) => e.preventDefault());
  QUIZ.forEach((item, qi) => {
    const fs = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = `${qi + 1}. ${item.q}`;
    fs.append(legend);
    item.options.forEach((opt, oi) => {
      const lab = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = `q${qi}`;
      radio.checked = answers[qi] === oi;
      radio.addEventListener('change', () => {
        answers[qi] = oi;
        showFeedback();
      });
      lab.append(radio, ` ${opt}`);
      fs.append(lab);
    });
    const fb = document.createElement('p');
    fb.className = 'feedback';
    fb.setAttribute('aria-live', 'polite');
    fs.append(fb);
    form.append(fs);

    function showFeedback() {
      const a = answers[qi];
      if (a === null) return;
      const right = a === item.answer;
      fb.className = `feedback ${right ? 'right' : 'wrong'}`;
      fb.textContent = right ? `Correct. ${item.explain}` : 'Not quite. Have another look, or try the steps again.';
    }
    showFeedback();
  });
  const back = document.createElement('p');
  back.innerHTML = 'Next: <a href="#explore">see the real Lagrange points</a> of the Sun, Earth, Moon and Jupiter.';
  form.append(back);
  return form;
}

function goTo(i: number) {
  stepIndex = Math.max(0, Math.min(STEPS.length - 1, i));
  const step = STEPS[stepIndex];
  countEl.textContent = `Step ${stepIndex + 1} of ${STEPS.length}`;
  titleEl.textContent = step.title;
  bodyEl.innerHTML = step.body;
  deeperEl.querySelector('div')!.innerHTML = LEARN_DEEPER[stepIndex] ?? '';
  deeperEl.open = false;
  statusEl.textContent = '';
  prevBtn.disabled = stepIndex === 0;
  nextBtn.disabled = stepIndex === STEPS.length - 1;

  // Each step starts from a clean, known state.
  if (!step.controls.includes('mass') && ratio !== DEFAULT_RATIO) setRatio(DEFAULT_RATIO);
  if (!step.controls.includes('coriolis') && !sim.coriolis) sim.setCoriolis(true);
  setFrame(step.frame === 'inertial' && reducedMotion ? 'rotating' : step.frame);
  view?.setSurface(step.surface);
  renderControls(step);
}

prevBtn.addEventListener('click', () => goTo(stepIndex - 1));
nextBtn.addEventListener('click', () => goTo(stepIndex + 1));
goTo(0);

async function createView(mode: ViewMode): Promise<LessonView> {
  if (mode === '3d') return (await import('../scene/lesson3d')).createLesson3D(viewportEl, sim);
  return (await import('../scene/lesson2d')).createLesson2D(viewportEl, sim);
}

export const learnPage: Page = {
  mount(mode) {
    const mine = ++token;
    createView(mode).then((v) => {
      if (mine !== token) return v.dispose();
      view = v;
      view.setMu(sim.mu);
      view.setFrame(frame);
      view.setSurface(STEPS[stepIndex].surface);
    });
  },
  unmount() {
    token++;
    view?.dispose();
    view = null;
  },
};
