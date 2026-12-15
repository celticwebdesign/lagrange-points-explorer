import { occupantsAt, spacecraftNow } from '../data/occupants';
import type { PointName, Vec3 } from '../physics/cr3bp';
import type { SystemDef } from '../physics/systems';
import type { Layout } from './layout';
import type { OverviewView } from './types';

const NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  text?: string,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
}

/** Top-down SVG version of the Explore view. Same layout data as the 3D one. */
export function createOverview2D(container: HTMLElement): OverviewView {
  const svg = el('svg', { class: 'overview-2d', preserveAspectRatio: 'xMidYMid meet' });
  container.appendChild(svg);
  const groups = new Map<PointName, SVGGElement>();
  let pickCb: ((name: PointName) => void) | null = null;

  /**
   * Physics (x, y) → SVG coordinates (y down), ×100 so font sizes and
   * strokes stay well above 1 unit (tiny SVG font sizes render badly in
   * some browsers).
   */
  const K = 100;
  const at = (p: Vec3): [number, number] => [p[0] * K, -p[1] * K];

  function show(sys: SystemDef, layout: Layout) {
    svg.replaceChildren();
    groups.clear();
    const xs = layout.points.map((p) => p.display[0]).concat(layout.primary[0], layout.secondary[0]);
    const minX = (Math.min(...xs) - 0.25) * K;
    const maxX = (Math.max(...xs) + 0.25) * K;
    svg.setAttribute('viewBox', `${minX} ${-1.15 * K} ${maxX - minX} ${2.3 * K}`);

    const [sx, sy] = at(layout.secondary);
    const [px, py] = at(layout.primary);
    svg.append(el('circle', { class: 'orbit', cx: 0, cy: 0, r: layout.secondary[0] * K }));

    for (const p of layout.points.filter((q) => q.name === 'L4' || q.name === 'L5')) {
      const [x, y] = at(p.display);
      svg.append(el('polygon', { class: 'guide', points: `${px},${py} ${sx},${sy} ${x},${y}` }));
    }
    const axisXs = layout.points.filter((q) => q.name <= 'L3').map((q) => q.display[0]);
    svg.append(
      el('line', { class: 'guide', x1: (Math.min(...axisXs) - 0.05) * K, y1: 0, x2: (Math.max(...axisXs) + 0.05) * K, y2: 0 }),
    );

    const body = (x: number, y: number, r: number, color: number, name: string) => {
      svg.append(el('circle', { cx: x, cy: y, r, fill: `#${color.toString(16).padStart(6, '0')}` }));
      svg.append(el('text', { class: 'body-label', x, y: y + r + 8 }, name));
    };
    body(px, py, 8, sys.primary.color, sys.primary.name);
    body(sx, sy, 3.5, sys.secondary.color, sys.secondary.name);

    for (const p of layout.points) {
      const [x, y] = at(p.display);
      // Trojan-style natural objects: a scatter of specks along the orbit.
      if (occupantsAt(sys.id, p.name).some((o) => o.kind === 'natural')) {
        const r0 = Math.hypot(p.display[0], p.display[1]);
        const a0 = Math.atan2(p.display[1], p.display[0]);
        for (let i = 0; i < 90; i++) {
          const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
          const a = a0 + g() * 0.35;
          const r = r0 + g() * 0.06;
          svg.append(el('circle', { class: 'speck', cx: r * Math.cos(a) * K, cy: -r * Math.sin(a) * K, r: 0.7 }));
        }
      }
      const now = spacecraftNow(sys.id, p.name).length;
      const g = el('g', { class: `pt ${p.stable ? 'stable' : 'unstable'}` });
      if (now > 0) {
        // Spacecraft there now: dots on a ring around the point.
        g.append(el('circle', { class: 'ring', cx: x, cy: y, r: 5 }));
        for (let i = 0; i < now; i++) {
          const a = (i / now) * Math.PI * 2;
          g.append(el('circle', { class: 'craft', cx: x + Math.cos(a) * 5, cy: y + Math.sin(a) * 5, r: 0.9 }));
        }
      }
      g.append(el('circle', { class: 'hit', cx: x, cy: y, r: 9 }));
      g.append(el('circle', { class: 'dot', cx: x, cy: y, r: 2.5 }));
      // L1 and L2 labels hang outwards, away from the small body between them.
      const side: Record<string, string | number> =
        p.name === 'L1' ? { style: 'text-anchor: end', x: x - 3 } : p.name === 'L2' ? { style: 'text-anchor: start', x: x + 3 } : { x };
      g.append(el('text', { class: 'pt-label', ...side, y: y - 7 }, now > 0 ? `${p.name} · ${now}` : p.name));
      g.addEventListener('click', () => pickCb?.(p.name));
      svg.append(g);
      groups.set(p.name, g);
    }
  }

  return {
    show,
    focus(name) {
      for (const [n, g] of groups) g.classList.toggle('active', n === name);
    },
    onPick: (cb) => (pickCb = cb),
    dispose() {
      container.replaceChildren();
    },
  };
}
