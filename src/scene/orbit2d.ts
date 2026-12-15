import type { Vec3 } from '../physics/cr3bp';
import { frameOf, moverAt, reducedMotion } from './mover';
import type { OrbitCam, OrbitSceneSpec, OrbitView } from './types';

/**
 * 2D orbit viewer: the same scene drawn flat on a canvas, seen from one of
 * three directions (from Earth, from the side, from above), with a scale bar.
 */
export function createOrbit2D(container: HTMLElement): OrbitView {
  const canvas = document.createElement('canvas');
  canvas.className = 'orbit-2d';
  container.append(canvas);
  const ctx = canvas.getContext('2d')!;
  let spec: OrbitSceneSpec | null = null;
  let cam: OrbitCam = 'earth';
  let start = performance.now();
  let tickCb: ((day: number, done: boolean) => void) | null = null;
  let lastTick = 0;
  let sentDone = false;
  let raf = 0;
  const reduced = reducedMotion();

  /** Screen axes for each view: which physics axis goes right, which goes up. */
  function axes(): { right: (p: Vec3) => number; up: (p: Vec3) => number } {
    const pointX = (spec?.points[0]?.pos ?? spec?.rings?.[0]?.center)?.[0] ?? 1;
    if (cam === 'earth') {
      // Looking out from the secondary towards the point.
      const s = pointX >= 0 ? -1 : 1;
      return { right: (p) => s * p[1], up: (p) => p[2] };
    }
    if (cam === 'side') return { right: (p) => p[0], up: (p) => p[2] };
    return { right: (p) => p[0], up: (p) => p[1] };
  }

  function draw() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    if (!spec) return;

    const f = frameOf(spec);
    const ax = axes();
    const k = (Math.min(w, h) * 0.42) / f.radius; // px per km
    const cx = ax.right(f.center);
    const cy = ax.up(f.center);
    const X = (p: Vec3) => w / 2 + (ax.right(p) - cx) * k;
    const Y = (p: Vec3) => h / 2 - (ax.up(p) - cy) * k;

    const path = (pts: Vec3[], n = pts.length) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === 0) ctx.moveTo(X(pts[i]), Y(pts[i]));
        else ctx.lineTo(X(pts[i]), Y(pts[i]));
      }
      ctx.stroke();
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of spec.paths) {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = p.opacity ?? 1;
      ctx.lineWidth = p.width ?? 2;
      path(p.pts);
    }
    ctx.globalAlpha = 1;

    // Rings face the secondary body, so they are only circles when seen from it.
    ctx.font = '12px system-ui, sans-serif';
    for (const r of spec.rings ?? []) {
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.5;
      const pts: Vec3[] = Array.from({ length: 97 }, (_, i) => {
        const a = (i / 96) * Math.PI * 2;
        return [r.center[0], r.center[1] + Math.cos(a) * r.radiusKm, r.center[2] + Math.sin(a) * r.radiusKm];
      });
      path(pts);
      if (r.label && cam === 'earth') {
        ctx.fillStyle = r.color;
        ctx.textAlign = 'center';
        ctx.fillText(r.label, X(r.center), Y([r.center[0], r.center[1], r.center[2] + r.radiusKm]) - 6);
      }
    }

    for (const mk of spec.marks ?? []) {
      ctx.fillStyle = mk.color;
      ctx.beginPath();
      ctx.arc(X(mk.pos), Y(mk.pos), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    for (const b of spec.bodies) {
      const r = b.radiusKm * k;
      const enlarged = r < 5;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(X(b.pos), Y(b.pos), Math.max(r, 5), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c7d0e0';
      const text = enlarged ? `${b.label} (enlarged)` : b.label;
      // Keep the label on screen when the body sits near the edge.
      const half = ctx.measureText(text).width / 2 + 4;
      ctx.fillText(text, Math.min(Math.max(X(b.pos), half), w - half), Y(b.pos) + Math.max(r, 5) + 15);
    }
    for (const p of spec.points) {
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(X(p.pos), Y(p.pos), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(p.label, X(p.pos), Y(p.pos) - 9);
    }
    if (spec.primaryLabel && cam !== 'earth') {
      ctx.fillStyle = '#8f9bb3';
      const dir = spec.primaryLabel.dir;
      ctx.textAlign = dir < 0 ? 'left' : 'right';
      ctx.fillText(dir < 0 ? `← ${spec.primaryLabel.text}` : `${spec.primaryLabel.text} →`, dir < 0 ? 12 : w - 12, 22);
    }

    if (spec.mover) {
      const t = reduced ? spec.mover.seconds : (performance.now() - start) / 1000;
      const m = moverAt(spec.mover, t);
      ctx.strokeStyle = spec.mover.color;
      ctx.lineWidth = 2.5;
      path(spec.mover.track.pts, m.drawn);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(X(m.pos), Y(m.pos), 4, 0, Math.PI * 2);
      ctx.fill();
      const now = performance.now();
      if (tickCb && !sentDone && (m.done || now - lastTick > 200)) {
        lastTick = now;
        tickCb(m.day, m.done);
        if (m.done) sentDone = true;
      }
    }

    // Scale bar: a round number of km about a fifth of the width.
    const target = (w * 0.2) / k;
    const pow = 10 ** Math.floor(Math.log10(target));
    const km = [1, 2, 5, 10].map((m) => m * pow).filter((x) => x <= target).pop()!;
    const px = km * k;
    ctx.strokeStyle = '#c7d0e0';
    ctx.fillStyle = '#c7d0e0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, h - 18);
    ctx.lineTo(16 + px, h - 18);
    ctx.moveTo(16, h - 22);
    ctx.lineTo(16, h - 14);
    ctx.moveTo(16 + px, h - 22);
    ctx.lineTo(16 + px, h - 14);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText(`${km.toLocaleString('en-GB')} km`, 16, h - 26);
  }

  function loop() {
    draw();
    raf = requestAnimationFrame(loop);
  }
  loop();

  return {
    show(next, nextCam) {
      spec = next;
      cam = nextCam;
      start = performance.now();
      sentDone = false;
    },
    setCamera(c) {
      cam = c;
    },
    onTick: (cb) => (tickCb = cb),
    replay() {
      start = performance.now();
      sentDone = false;
      lastTick = 0;
    },
    dispose() {
      cancelAnimationFrame(raf);
      canvas.remove();
    },
  };
}
