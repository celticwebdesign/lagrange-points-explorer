import { OCCUPANTS, CHECKED_ON, formatDate } from '../data/occupants';
import { MASS_RATIO_ROUTH, lagrangePoints } from '../physics/cr3bp';
import { ORBIT_SOURCE } from '../physics/orbits';
import { SYSTEMS } from '../physics/systems';
import { $, type Page } from './page';
import { STEP_TEXT } from './orbits-text';
import { GENERAL_SOURCES } from './sources';

/** Distance of Sun–Earth L1 and L2 from Earth, computed by the app. */
const se = SYSTEMS['sun-earth'];
const pts = lagrangePoints(se.mu);
const l2km = (pts.L2[0] - (1 - se.mu)) * se.distanceKm;
const millionKm = (km: number) => `${(km / 1e6).toFixed(1)} million km`;

interface Term {
  term: string;
  /** Trusted HTML. */
  def: string;
  see?: { href: string; text: string };
}

const TERMS: Term[] = [
  {
    term: 'Lagrange point',
    def: `One of five places near two orbiting bodies (such as the Sun and Earth) where a small object can keep the same position relative to both. Named after the mathematician Joseph-Louis Lagrange. Labelled L1 to L5.`,
    see: { href: '#learn', text: 'What is a Lagrange point?' },
  },
  {
    term: 'L1, L2 and L3',
    def: `The three points on the line through the two bodies. L1 lies between them, L2 just beyond the smaller body, and L3 on the far side of the bigger one. For the Sun and Earth, L1 and L2 are each about ${millionKm(l2km)} from Earth. All three are unstable.`,
    see: { href: '#explore', text: 'Explore' },
  },
  {
    term: 'L4 and L5',
    def: `The two points that make equilateral triangles with the two bodies: 60° ahead of and 60° behind the smaller body in its orbit. They are stable when the bigger body is more than about ${MASS_RATIO_ROUTH.toFixed(0)} times heavier than the smaller one.`,
  },
  {
    term: 'Rotating frame',
    def: 'A point of view that turns with the two bodies, so both appear to stand still. The Lagrange points are fixed only in this view.',
  },
  {
    term: 'Effective potential',
    def: 'Gravity from both bodies plus the outward "centrifugal" push you feel in the rotating frame, drawn as a landscape of hills and valleys. The lesson shows it in 3D.',
  },
  {
    term: 'Saddle point',
    def: 'A spot that is flat but goes uphill in some directions and downhill in others, like a mountain pass. L1, L2 and L3 are saddle points, which is why things drift away from them.',
  },
  {
    term: 'Coriolis effect',
    def: 'In a rotating frame, anything that moves is pushed sideways. It is what keeps objects looping around L4 and L5 instead of rolling off the hilltops.',
  },
  {
    term: 'Mass ratio (and the 25× rule)',
    def: `How many times heavier the bigger body is than the smaller one. L4 and L5 are stable only if the ratio is above about ${MASS_RATIO_ROUTH.toFixed(2)} (the Routh criterion). Sun–Earth, Earth–Moon and Sun–Jupiter all pass.`,
  },
  {
    term: 'Trojan',
    def: "An asteroid (or moon) that shares a planet's orbit, gathered around its L4 or L5 point. Jupiter has thousands; Earth has two known ones.",
    see: { href: '#now', text: "Who's there now" },
  },
  {
    term: 'Tadpole and horseshoe orbits',
    def: 'The paths objects follow near L4 and L5, as seen in the rotating frame. A tadpole orbit loops around one point; a horseshoe orbit sweeps around L4, L3 and L5.',
  },
  {
    term: 'Halo orbit',
    def: 'A repeating loop around L1, L2 or L3, where side-to-side and up-and-down motion take the same time. Webb flies one around Sun–Earth L2.',
    see: { href: '#orbits', text: 'Getting and staying there' },
  },
  {
    term: 'Lissajous orbit',
    def: 'Like a halo orbit, but side to side and up and down take slightly different times, so the path never quite repeats.',
  },
  {
    term: 'NRHO (near-rectilinear halo orbit)',
    def: "A long, thin halo orbit around the Earth–Moon L2 point that swoops close over the Moon's pole. Chosen for NASA's planned Gateway station, and tested by the small CAPSTONE spacecraft.",
  },
  {
    term: 'Stable manifold',
    def: 'The bundle of paths that coast onto an unstable orbit by themselves. Missions to L1 and L2 ride them, so they need no big braking burn on arrival.',
  },
  {
    term: 'Station-keeping',
    def: 'Small, regular thruster burns that keep a spacecraft on its orbit. Around L1 and L2 they are essential: without them a craft drifts away within months.',
  },
  {
    term: 'Delta-v (Δv)',
    def: "A change in a spacecraft's velocity, usually given in metres per second. Fuel budgets are measured in delta-v.",
  },
  {
    term: 'Solar exclusion zone',
    def: "A region around the Sun, as seen from Earth, that a spacecraft's radio link must avoid because of the Sun's radio noise. For DSCOVR it covered everything within 4° of the Sun.",
  },
  {
    term: 'Heliocentric orbit',
    def: 'An orbit around the Sun. Spacecraft leaving L1 or L2 at the end of a mission are moved into one.',
  },
  {
    term: 'Circular restricted three-body problem (CR3BP)',
    def: 'The simplified physics model this app uses: two big bodies on circular orbits around each other, and a third body so small it does not pull on them.',
  },
  {
    term: 'Jacobi constant',
    def: 'A quantity that stays the same for an object moving in the CR3BP, like energy in the rotating frame. It sets which regions the object can reach.',
  },
];

function sourceList(): HTMLElement {
  const wrap = document.createElement('div');
  const section = (title: string, items: { text: string; url: string }[]) => {
    const h = document.createElement('h3');
    h.textContent = title;
    const ul = document.createElement('ul');
    ul.className = 'source-list';
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.url)) continue;
      seen.add(it.url);
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = it.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = it.text;
      li.append(a);
      ul.append(li);
    }
    wrap.append(h, ul);
  };

  section('Physics and constants', GENERAL_SOURCES);

  // Every link in the "Getting and staying there" panels.
  const orbitLinks: { text: string; url: string }[] = [{ text: `${ORBIT_SOURCE.name} (orbit starting points)`, url: ORBIT_SOURCE.url }];
  const tmp = document.createElement('div');
  for (const step of Object.values(STEP_TEXT)) {
    tmp.innerHTML = step.deeper;
    for (const a of tmp.querySelectorAll('a')) orbitLinks.push({ text: `${a.textContent} (${step.title})`, url: a.href });
  }
  section('Getting and staying there', orbitLinks);

  section(
    `Who's there now (checked ${formatDate(CHECKED_ON)})`,
    OCCUPANTS.map((o) => ({ text: o.name, url: o.source_url })),
  );
  return wrap;
}

const listEl = $('glossary-list');
for (const t of TERMS) {
  const dt = document.createElement('dt');
  dt.textContent = t.term;
  const dd = document.createElement('dd');
  dd.innerHTML = t.def;
  if (t.see) {
    const a = document.createElement('a');
    a.href = t.see.href;
    a.textContent = t.see.text;
    dd.append(' See: ', a, '.');
  }
  listEl.append(dt, dd);
}
$('glossary-sources').append(sourceList());

export const glossaryPage: Page = {
  mount() {},
  unmount() {},
};
