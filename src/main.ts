import { explorePage } from './pages/explore';
import { learnPage } from './pages/learn';
import { $, type Page } from './pages/page';
import { initialViewMode, saveViewMode, webglAvailable, type ViewMode } from './viewmode';

const PAGES: Record<string, { page: Page; el: HTMLElement; title: string }> = {
  explore: { page: explorePage, el: $('page-explore'), title: 'Explore' },
  learn: { page: learnPage, el: $('page-learn'), title: 'What is a Lagrange point?' },
};

let mode: ViewMode = initialViewMode();
let current: string | null = null;

const toggle = $<HTMLButtonElement>('view-toggle');

function renderToggle() {
  toggle.setAttribute('aria-pressed', String(mode === '2d'));
  toggle.disabled = !webglAvailable;
  if (!webglAvailable) toggle.title = '3D is not available in this browser, so the 2D view is always on';
}

function route() {
  const name = location.hash.replace('#', '') in PAGES ? location.hash.replace('#', '') : 'explore';
  if (name === current) return;
  if (current) {
    PAGES[current].page.unmount();
    PAGES[current].el.hidden = true;
  }
  current = name;
  const { page, el, title } = PAGES[name];
  el.hidden = false;
  document.title = `${title} · Lagrange Points Explorer`;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-page]')) {
    if (a.dataset.page === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  page.mount(mode);
}

toggle.addEventListener('click', () => {
  mode = mode === '3d' ? '2d' : '3d';
  saveViewMode(mode);
  renderToggle();
  if (current) {
    PAGES[current].page.unmount();
    PAGES[current].page.mount(mode);
  }
});

window.addEventListener('hashchange', route);
renderToggle();
route();
