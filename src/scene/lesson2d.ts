import {
  classifyPoint,
  lagrangePoints,
  primaryPosition,
  secondaryPosition,
  triangularPointsStable,
  type PointName,
} from '../physics/cr3bp';
import { displayHeight, heightAt, heightColor, landscapeScale } from '../sim/landscape';
import { simTime, type ParticleSim } from '../sim/particles';
import type { Frame, LessonView } from './types';

/** Half-width of the drawn area, normalised units. */
const EXTENT = 1.6;
const MAP_PIXELS = 240;

/**
 * Flat (top-down) version of the lesson stage, on a canvas. The landscape
 * is shown as a colour map: bright = high.
 */
export function createLesson2D(container: HTMLElement, sim: ParticleSim): LessonView {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;

  const map = document.createElement('canvas');
  map.width = map.height = MAP_PIXELS;

  let mu = sim.mu;
  let frame: Frame = 'rotating';
  let surfaceOn = false;
  let theta = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;

  function renderMap() {
    const scale = landscapeScale(mu);
    const mctx = map.getContext('2d')!;
    const img = mctx.createImageData(MAP_PIXELS, MAP_PIXELS);
    for (let j = 0; j < MAP_PIXELS; j++) {
      for (let i = 0; i < MAP_PIXELS; i++) {
        const x = -EXTENT + ((i + 0.5) / MAP_PIXELS) * 2 * EXTENT;
        const y = EXTENT - ((j + 0.5) / MAP_PIXELS) * 2 * EXTENT;
        const hgt = displayHeight(heightAt(mu, x, y, scale));
        const [r, g, b] = heightColor(hgt);
        const o = (j * MAP_PIXELS + i) * 4;
        img.data[o] = r * 255;
        img.data[o + 1] = g * 255;
        img.data[o + 2] = b * 255;
        img.data[o + 3] = 255;
      }
    }
    mctx.putImageData(img, 0, 0);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio, 2);
    w = container.clientWidth;
    h = container.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  /** Pixels per normalised unit. */
  const unit = () => Math.min(w, h) / (2 * EXTENT + 0.2);

  /** Physics (rotating frame) → screen, applying the inertial-view spin. */
  function project(x: number, y: number): [number, number] {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const X = x * c - y * s;
    const Y = x * s + y * c;
    return [w / 2 + X * unit(), h / 2 - Y * unit()];
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    const u = unit();

    if (surfaceOn) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-theta);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(map, -EXTENT * u, -EXTENT * u, 2 * EXTENT * u, 2 * EXTENT * u);
      ctx.restore();
    }

    const prim = primaryPosition(mu);
    const sec = secondaryPosition(mu);

    if (!surfaceOn) {
      ctx.strokeStyle = '#2b3756';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, sec[0] * u, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bodies.
    const bodies: [string, number, number, string][] = [
      ['Big body', prim[0], 16, '#ffc94a'],
      ['Small body', sec[0], 7, '#3d8bff'],
    ];
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const [name, x, r, color] of bodies) {
      const [sx, sy] = project(x, 0);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      drawLabel(name, sx, sy + r + 16, '#e8ecf5');
    }

    // Particles (trails first, then balls).
    for (const p of sim.particles) {
      ctx.strokeStyle = 'rgba(255, 95, 162, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      p.trail.forEach(([x, y], i) => {
        const [sx, sy] = project(x, y);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      const [sx, sy] = project(p.state[0], p.state[1]);
      ctx.fillStyle = p.alive ? '#ff5fa2' : 'rgba(255, 95, 162, 0.5)';
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lagrange points.
    const pts = lagrangePoints(mu);
    const stableTriangle = triangularPointsStable(mu);
    for (const name of Object.keys(pts) as PointName[]) {
      const p = pts[name];
      const stable = classifyPoint(mu, p) === 'hilltop' && stableTriangle;
      const [sx, sy] = project(p[0], p[1]);
      ctx.fillStyle = stable ? '#6fe3a5' : '#ffb36b';
      ctx.strokeStyle = '#05070d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawLabel(name, sx, sy - 12, '#7cc4ff');
    }
  }

  function drawLabel(text: string, x: number, y: number, color: string) {
    const m = ctx.measureText(text);
    ctx.fillStyle = 'rgba(5, 7, 13, 0.65)';
    ctx.fillRect(x - m.width / 2 - 4, y - 11, m.width + 8, 16);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 2);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  renderMap();

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    const dt = simTime(Math.min(0.05, Math.max(0, (now - last) / 1000)));
    last = now;
    if (frame === 'inertial') theta += dt;
    else sim.advance(dt);
    draw();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    setMu(next) {
      if (next === mu) return;
      mu = next;
      renderMap();
    },
    setFrame(next) {
      frame = next;
    },
    setSurface(on) {
      // A new lesson step: start from the standard orientation.
      theta = 0;
      surfaceOn = on;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      container.replaceChildren();
    },
  };
}
