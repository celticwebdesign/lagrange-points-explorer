import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import {
  classifyPoint,
  lagrangePoints,
  primaryPosition,
  secondaryPosition,
  triangularPointsStable,
  type PointName,
} from '../physics/cr3bp';
import { displayHeight, heightAt, heightColor, landscapeScale, type LandscapeScale } from '../sim/landscape';
import { simTime, type ParticleSim } from '../sim/particles';
import { SCALE, disposeGroup, fitDistance, makeLabel, makeStars, toScene, keyboardCamera } from './three-common';
import type { Frame, LessonView } from './types';

/** Height of the landscape (scene units) from floor to hilltop. */
const RELIEF = 4;
/** Half-width of the landscape, normalised units. */
const EXTENT = 1.6;
const SEGMENTS = 180;
const TRAIL_MAX = 3000;

const STABLE = 0x6fe3a5;
const UNSTABLE = 0xffb36b;
const PARTICLE = 0xff5fa2;

export function createLesson3D(container: HTMLElement, sim: ParticleSim): LessonView {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.domElement.style.position = 'absolute';
  labels.domElement.style.inset = '0';
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  const controls = new OrbitControls(camera, labels.domElement);
  controls.enableDamping = !reducedMotion;
  controls.minDistance = 4;
  controls.maxDistance = 120;
  controls.maxPolarAngle = Math.PI * 0.49; // stay above the landscape

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(8, 20, 12);
  scene.add(key);
  scene.add(makeStars());

  /** Everything in the rotating frame. Spun about the vertical in the inertial view. */
  const world = new THREE.Group();
  scene.add(world);
  let statics = new THREE.Group();
  world.add(statics);
  const particleLayer = new THREE.Group();
  world.add(particleLayer);

  let mu = sim.mu;
  let frame: Frame = 'rotating';
  let surfaceOn = false;
  let theta = 0;
  let scale: LandscapeScale = landscapeScale(mu);

  /** Scene height of the ground at a physics (x, y). */
  const groundY = (x: number, y: number) => (surfaceOn ? displayHeight(heightAt(mu, x, y, scale)) * RELIEF : 0);

  function rebuild() {
    disposeGroup(statics);
    world.remove(statics);
    statics = new THREE.Group();
    world.add(statics);
    scale = landscapeScale(mu);

    const prim = primaryPosition(mu);
    const sec = secondaryPosition(mu);
    const floor = surfaceOn ? -RELIEF : 0;

    if (surfaceOn) statics.add(makeSurface());

    // Bodies sit at the bottom of their wells when the landscape is on.
    const bodies: [string, number, number, number][] = [
      ['Big body', prim[0], 0.7, 0xffc94a],
      ['Small body', sec[0], 0.3, 0x3d8bff],
    ];
    for (const [name, x, r, color] of bodies) {
      const mat =
        name === 'Big body'
          ? new THREE.MeshBasicMaterial({ color })
          : new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), mat);
      m.position.copy(toScene([x, 0, 0], floor + r));
      const label = makeLabel(name);
      label.position.set(0, r + 0.4, 0);
      m.add(label);
      statics.add(m);
    }

    if (!surfaceOn) {
      const orbit = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 200 }, (_, i) => {
            const a = (i / 200) * Math.PI * 2;
            return toScene([sec[0] * Math.cos(a), sec[0] * Math.sin(a), 0]);
          }),
        ),
        new THREE.LineBasicMaterial({ color: 0x2b3756 }),
      );
      statics.add(orbit);
    }

    const pts = lagrangePoints(mu);
    const stableTriangle = triangularPointsStable(mu);
    for (const name of Object.keys(pts) as PointName[]) {
      const p = pts[name];
      const stable = classifyPoint(mu, p) === 'hilltop' && stableTriangle;
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 12),
        new THREE.MeshBasicMaterial({ color: stable ? STABLE : UNSTABLE }),
      );
      marker.position.copy(toScene(p, groundY(p[0], p[1]) + 0.16));
      const label = makeLabel(name, 'label point static');
      label.position.set(0, 0.5, 0);
      marker.add(label);
      statics.add(marker);
    }
  }

  function makeSurface(): THREE.Mesh {
    const size = 2 * EXTENT * SCALE;
    const geo = new THREE.PlaneGeometry(size, size, SEGMENTS, SEGMENTS);
    geo.rotateX(-Math.PI / 2); // now in the x–z plane
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / SCALE;
      const y = -pos.getZ(i) / SCALE;
      const h = displayHeight(heightAt(mu, x, y, scale));
      pos.setY(i, h * RELIEF);
      colors.set(heightColor(h), i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    return new THREE.Mesh(geo, mat);
  }

  // Particles: a ball and a trail line per particle, matched to sim by id.
  // The trail is drawn as dense 3-pixel dots: WebGL lines are always 1 pixel wide.
  const drawn = new Map<number, { ball: THREE.Mesh; line: THREE.Points; buf: Float32Array }>();

  function syncParticles() {
    const live = new Set(sim.particles.map((p) => p.id));
    for (const [id, d] of drawn) {
      if (!live.has(id)) {
        particleLayer.remove(d.ball, d.line);
        disposeGroup(d.ball);
        disposeGroup(d.line);
        drawn.delete(id);
      }
    }
    for (const p of sim.particles) {
      let d = drawn.get(p.id);
      if (!d) {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 16, 12),
          // Drawn on top of the terrain so a particle is never lost behind a hill.
          new THREE.MeshBasicMaterial({ color: PARTICLE, transparent: true, depthTest: false }),
        );
        ball.renderOrder = 2;
        const buf = new Float32Array(TRAIL_MAX * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(buf, 3));
        const line = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            color: PARTICLE,
            size: 3,
            sizeAttenuation: false,
            transparent: true,
            opacity: 0.85,
            depthTest: false,
          }),
        );
        line.frustumCulled = false;
        line.renderOrder = 1;
        particleLayer.add(ball, line);
        d = { ball, line, buf };
        drawn.set(p.id, d);
      }
      const n = Math.min(p.trail.length, TRAIL_MAX);
      const start = p.trail.length - n;
      for (let i = 0; i < n; i++) {
        const [x, y] = p.trail[start + i];
        d.buf[i * 3] = x * SCALE;
        d.buf[i * 3 + 1] = groundY(x, y) + 0.1;
        d.buf[i * 3 + 2] = -y * SCALE;
      }
      d.line.geometry.attributes.position.needsUpdate = true;
      d.line.geometry.setDrawRange(0, n);
      const [x, y] = p.state;
      d.ball.position.set(x * SCALE, groundY(x, y) + 0.24, -y * SCALE);
      (d.ball.material as THREE.MeshBasicMaterial).opacity = p.alive ? 1 : 0.5;
    }
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frameCamera() {
    resize();
    const elevation = surfaceOn ? 0.75 : 0.6;
    const d = fitDistance(camera, surfaceOn ? 14 : 12);
    camera.position.set(0, Math.sin(elevation) * d, Math.cos(elevation) * d);
    controls.target.set(0, surfaceOn ? -1 : 0, 0);
    controls.update();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  rebuild();
  frameCamera();
  const unKey = keyboardCamera(container, camera, controls, frameCamera);

  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const dt = simTime(Math.min(0.05, Math.max(0, (now - last) / 1000)));
    last = now;
    if (frame === 'inertial') theta += dt;
    else sim.advance(dt);
    world.rotation.y = theta;
    syncParticles();
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  return {
    setMu(next) {
      if (next === mu) return;
      mu = next;
      rebuild();
    },
    setFrame(next) {
      frame = next;
    },
    setSurface(on) {
      // A new lesson step: start from the standard orientation.
      theta = 0;
      if (on === surfaceOn) return;
      surfaceOn = on;
      rebuild();
      frameCamera();
    },
    dispose() {
      unKey();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      controls.dispose();
      disposeGroup(scene);
      renderer.dispose();
      renderer.forceContextLoss(); // browsers cap live WebGL contexts; free this one now
      container.replaceChildren();
    },
  };
}
