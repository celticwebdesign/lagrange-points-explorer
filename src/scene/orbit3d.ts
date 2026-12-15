import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { Vec3 } from '../physics/cr3bp';
import { frameOf, moverAt, reducedMotion } from './mover';
import { disposeGroup, fitDistance, keyboardCamera, makeLabel, makeStars } from './three-common';
import type { OrbitCam, OrbitSceneSpec, OrbitView } from './types';

/** Scene size of the framed box's half-width. */
const R = 8;
/** Smallest drawn body radius, scene units (bodies are usually far too small to see). */
const MIN_BODY = 0.12;

export function createOrbit3D(container: HTMLElement): OrbitView {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.style.position = 'absolute';
  labels.domElement.style.inset = '0';
  container.append(labels.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.add(makeStars());
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 2000);
  const controls = new OrbitControls(camera, labels.domElement);
  controls.enableDamping = true;
  controls.addEventListener('start', () => (flying = false));

  let group = new THREE.Group();
  scene.add(group);
  let spec: OrbitSceneSpec | null = null;
  let cam: OrbitCam = 'earth';
  let S = 1; // scene units per km
  let center = new THREE.Vector3();
  const lineMats: LineMaterial[] = [];
  let moverMesh: THREE.Mesh | null = null;
  /** "To the Sun" hint: pointless when looking straight along that line. */
  let hintLabel: THREE.Object3D | null = null;
  let moverLine: Line2 | null = null;
  let start = performance.now();
  let tickCb: ((day: number, done: boolean) => void) | null = null;
  let lastTick = 0;
  let sentDone = false;
  let flying = false;
  const goalPos = new THREE.Vector3();
  const goalTarget = new THREE.Vector3();
  const reduced = reducedMotion();

  /** Physics (x, y, z) km → scene (x, z up, -y). */
  const v = (p: Vec3) => new THREE.Vector3(p[0] * S, p[2] * S, -p[1] * S).sub(center);

  function line(pts: Vec3[], color: string, width = 2, opacity = 1): Line2 {
    const g = new LineGeometry();
    const flat: number[] = [];
    for (const p of pts) {
      const q = v(p);
      flat.push(q.x, q.y, q.z);
    }
    g.setPositions(flat);
    const m = new LineMaterial({ color: new THREE.Color(color), linewidth: width, transparent: opacity < 1, opacity });
    m.resolution.set(container.clientWidth, container.clientHeight);
    lineMats.push(m);
    const l = new Line2(g, m);
    l.computeLineDistances();
    return l;
  }

  function show(next: OrbitSceneSpec, nextCam: OrbitCam) {
    spec = next;
    cam = nextCam;
    scene.remove(group);
    disposeGroup(group);
    group = new THREE.Group();
    scene.add(group);
    lineMats.length = 0;

    const f = frameOf(spec);
    S = R / f.radius;
    center = new THREE.Vector3(f.center[0] * S, f.center[2] * S, -f.center[1] * S);

    for (const b of spec.bodies) {
      const r = b.radiusKm * S;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(r, MIN_BODY), 32, 24),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(b.color), roughness: 0.9 }),
      );
      mesh.position.copy(v(b.pos));
      const label = makeLabel(r < MIN_BODY ? `${b.label} (enlarged)` : b.label, 'label body');
      label.position.set(0, Math.max(r, MIN_BODY) + 0.3, 0);
      mesh.add(label);
      group.add(mesh);
    }
    // Light comes from the Sun's side.
    sun.position.set(spec.primaryLabel?.dir ?? -1, 0.3, 0).multiplyScalar(100);

    for (const p of spec.points) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0xffb36b }));
      m.position.copy(v(p.pos));
      const label = makeLabel(p.label, 'label point static');
      label.position.set(0, 0.3, 0);
      m.add(label);
      group.add(m);
    }
    for (const p of spec.paths) group.add(line(p.pts, p.color, p.width ?? 2, p.opacity ?? 1));
    for (const r of spec.rings ?? []) {
      const pts: Vec3[] = Array.from({ length: 97 }, (_, i) => {
        const a = (i / 96) * Math.PI * 2;
        return [r.center[0], r.center[1] + Math.cos(a) * r.radiusKm, r.center[2] + Math.sin(a) * r.radiusKm];
      });
      const l = line(pts, r.color, 1.5, 0.9);
      group.add(l);
      if (r.label) {
        const label = makeLabel(r.label, 'label ring');
        label.element.style.color = r.color;
        label.center.set(0.5, 1.2); // sit just above the ring, not on it
        label.position.copy(v([r.center[0], r.center[1], r.center[2] + r.radiusKm]));
        group.add(label);
      }
    }
    for (const mk of spec.marks ?? []) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(mk.color) }));
      m.position.copy(v(mk.pos));
      group.add(m);
    }
    hintLabel = null;
    if (spec.primaryLabel) {
      const label = makeLabel(spec.primaryLabel.dir < 0 ? `← ${spec.primaryLabel.text}` : `${spec.primaryLabel.text} →`, 'label hint');
      label.position.copy(v([f.center[0] + spec.primaryLabel.dir * f.radius * 1.3, f.center[1], f.center[2]]));
      group.add(label);
      hintLabel = label;
    }

    moverMesh = null;
    moverLine = null;
    if (spec.mover) {
      moverLine = line(spec.mover.track.pts, spec.mover.color, 2.5);
      group.add(moverLine);
      moverMesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      group.add(moverMesh);
    }
    replay();
    setCamera(cam, true);
  }

  function cameraGoal(c: OrbitCam) {
    const d = fitDistance(camera, R * 1.15);
    const target = new THREE.Vector3(0, 0, 0);
    const pointX = (spec?.points[0]?.pos ?? spec?.rings?.[0]?.center)?.[0] ?? 1;
    let pos: THREE.Vector3;
    if (c === 'earth') {
      // From the secondary body's side, looking out along the line to the point.
      pos = new THREE.Vector3(-Math.sign(pointX || 1) * d, 0, 0);
    } else if (c === 'side') {
      pos = new THREE.Vector3(0, 0, d);
    } else {
      pos = new THREE.Vector3(0, d, 0.001 * d);
    }
    return { pos, target };
  }

  function setCamera(c: OrbitCam, instant = false) {
    cam = c;
    if (hintLabel) hintLabel.visible = c !== 'earth';
    const g = cameraGoal(c);
    goalPos.copy(g.pos);
    goalTarget.copy(g.target);
    if (instant || reduced) {
      camera.position.copy(goalPos);
      controls.target.copy(goalTarget);
      flying = false;
    } else flying = true;
    controls.update();
  }

  function replay() {
    start = performance.now();
    sentDone = false;
    lastTick = 0;
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const m of lineMats) m.resolution.set(w, h);
    if (!flying) setCamera(cam, true);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  const unKey = keyboardCamera(container, camera, controls, () => setCamera(cam, true), () => (flying = false));

  renderer.setAnimationLoop(() => {
    if (spec?.mover && moverMesh && moverLine) {
      const t = reduced ? spec.mover.seconds : (performance.now() - start) / 1000;
      const m = moverAt(spec.mover, t);
      moverMesh.position.copy(v(m.pos));
      (moverLine.geometry as LineGeometry).instanceCount = Math.max(0, m.drawn - 1);
      const now = performance.now();
      if (tickCb && !sentDone && (m.done || now - lastTick > 200)) {
        lastTick = now;
        tickCb(m.day, m.done);
        if (m.done) sentDone = true;
      }
    }
    if (flying) {
      camera.position.lerp(goalPos, 0.1);
      controls.target.lerp(goalTarget, 0.1);
      if (camera.position.distanceTo(goalPos) < 0.01) flying = false;
    }
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  return {
    show,
    setCamera: (c) => setCamera(c),
    onTick: (cb) => (tickCb = cb),
    replay,
    dispose() {
      unKey();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      controls.dispose();
      disposeGroup(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      labels.domElement.remove();
    },
  };
}
