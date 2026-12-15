import { explorePage } from './pages/explore';
import { learnPage } from './pages/learn';
import { nowPage } from './pages/now';
import { orbitsPage } from './pages/orbits';
import { glossaryPage } from './pages/glossary';
import { $, type Page } from './pages/page';
import { initialViewMode, saveViewMode, webglAvailable, type ViewMode } from './viewmode';

const PAGES: Record<string, { page: Page; el: HTMLElement; title: string }> = {
  explore: { page: explorePage, el: $('page-explore'), title: 'Explore' },
  learn: { page: learnPage, el: $('page-learn'), title: 'What is a Lagrange point?' },
  orbits: { page: orbitsPage, el: $('page-orbits'), title: 'Getting and staying there' },
  glossary: { page: glossaryPage, el: $('page-glossary'), title: 'Glossary and sources' },
  now: { page: nowPage, el: $('page-now'), title: "Who's there now" },
};

let mode: ViewMode = initialViewMode();
let current: string | null = null;

const toggle = $<HTMLButtonElement>('view-toggle');

function renderToggle() {
  toggle.setAttribute('aria-pressed', String(mode === '2d'));
  toggle.disabled = !webglAvailable;
  if (!webglAvailable) toggle.title = '3D is not available in this browser, so the 2D view is always on';
}

/**
 * The stage is a labelled picture. In 3D it is also focusable, so the
 * keyboard can turn and zoom the camera.
 */
function describeStage(el: HTMLElement) {
  const stage = el.querySelector<HTMLElement>('.viewport');
  if (!stage) return;
  stage.setAttribute('role', 'img');
  const base = stage.dataset.label ?? '';
  if (mode === '3d') {
    stage.tabIndex = 0;
    stage.setAttribute('aria-label', `${base} 3D view: arrow keys turn it, plus and minus zoom, 0 resets.`);
  } else {
    stage.removeAttribute('tabindex');
    stage.setAttribute('aria-label', base);
  }
}

function route() {
  // #page or #page/arg/arg, e.g. #now/sun-earth/L2
  const [head, ...args] = location.hash.replace('#', '').split('/');
  const name = head in PAGES ? head : 'explore';
  if (name === current) {
    PAGES[name].page.params?.(args);
    return;
  }
  if (current) {
    PAGES[current].page.unmount();
    PAGES[current].el.hidden = true;
  }
  current = name;
  const { page, el, title } = PAGES[name];
  el.hidden = false;
  document.title = `${title} · Lagrange Points Explorer`;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-page]')) {
    if (a.dataset.page === name) {
      a.setAttribute('aria-current', 'page');
      // On phones the menu can scroll sideways: keep the current page in view.
      const bar = a.parentElement!;
      if (bar.scrollWidth > bar.clientWidth) {
        const left = a.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
        bar.scrollLeft = left - (bar.clientWidth - a.offsetWidth) / 2;
      }
    } else a.removeAttribute('aria-current');
  }
  describeStage(el);
  page.mount(mode);
  page.params?.(args);
  window.scrollTo(0, 0);
}

toggle.addEventListener('click', () => {
  mode = mode === '3d' ? '2d' : '3d';
  saveViewMode(mode);
  renderToggle();
  if (current) {
    PAGES[current].page.unmount();
    describeStage(PAGES[current].el);
    PAGES[current].page.mount(mode);
  }
});

window.addEventListener('hashchange', route);
renderToggle();
route();
