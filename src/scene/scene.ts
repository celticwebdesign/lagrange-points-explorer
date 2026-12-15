import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { occupantsAt, spacecraftNow } from '../data/occupants';
import type { PointName } from '../physics/cr3bp';
import type { SystemDef } from '../physics/systems';
import type { Layout } from './layout';
import { SCALE, disposeGroup, fitDistance, keyboardCamera, makeStars, toScene } from './three-common';
import type { OverviewView } from './types';

export function createScene(container: HTMLElement): OverviewView {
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
  /** Radius (scene units) that the whole system view must fit inside. */
  const FIT_RADIUS = 12.5;
  const VIEW_DIR = new THREE.Vector3(0, Math.sin(0.6), Math.cos(0.6)); // about 35° above the plane
  const home = new THREE.Vector3();
  function updateHome() {
    // Fits whichever field of view is narrower, so the system fits on phones too.
    // Labels keep their pixel size, so on a narrow stage they take up more of
    // the width: leave extra room on small stages for the L2 label at the edge.
    const room = container.clientWidth < 600 ? 1.25 : 1;
    home.copy(VIEW_DIR).multiplyScalar(fitDistance(camera, FIT_RADIUS * room));
  }
  updateHome();
  camera.position.copy(home);

  const controls = new OrbitControls(camera, labels.domElement);
  controls.enableDamping = !reducedMotion;
  controls.minDistance = 2;
  controls.maxDistance = 120;

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sunLight = new THREE.PointLight(0xffffff, 2.5, 0, 0);
  scene.add(sunLight);
  scene.add(makeStars());

  // Everything that changes with the system lives in this group.
  let systemGroup = new THREE.Group();
  scene.add(systemGroup);

  const pointMeshes = new Map<PointName, THREE.Object3D>();
  const pointLabels = new Map<PointName, HTMLElement>();
  const hitTargets: THREE.Object3D[] = [];
  let pickCb: ((name: PointName) => void) | null = null;

  // Camera animation towards a target.
  const goalTarget = new THREE.Vector3();
  const goalCamera = home.clone();
  let animating = false;
  let selectedNone = true;
  let focused: PointName | null = null;

  function show(sys: SystemDef, layout: Layout) {
    disposeGroup(systemGroup);
    scene.remove(systemGroup);
    systemGroup = new THREE.Group();
    scene.add(systemGroup);
    spinners.length = 0;
    pointMeshes.clear();
    pointLabels.clear();
    hitTargets.length = 0;

    const primaryPos = toScene(layout.primary);
    const secondaryPos = toScene(layout.secondary);

    systemGroup.add(makeBody(sys.primary.name, sys.primary.color, 0.8, primaryPos));
    systemGroup.add(makeBody(sys.secondary.name, sys.secondary.color, 0.3, secondaryPos));

    // Light comes from the Sun when there is one; otherwise from off-scene.
    if (sys.primary.name === 'Sun') sunLight.position.copy(primaryPos);
    else sunLight.position.set(-200, 40, 0);

    // The secondary's orbit around the barycentre.
    const orbit = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 256 }, (_, i) => {
          const a = (i / 256) * Math.PI * 2;
          const r = layout.secondary[0] * SCALE;
          return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
        }),
      ),
      new THREE.LineBasicMaterial({ color: 0x2b3756 }),
    );
    systemGroup.add(orbit);

    // Dashed equilateral triangles to L4 and L5 (the 60° rule).
    for (const p of layout.points.filter((q) => q.name === 'L4' || q.name === 'L5')) {
      const tri = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([primaryPos, secondaryPos, toScene(p.display)]),
        new THREE.LineDashedMaterial({ color: 0x3b4a70, dashSize: 0.3, gapSize: 0.2 }),
      );
      tri.computeLineDistances();
      systemGroup.add(tri);
    }

    // Axis line through L3, primary, L1, secondary, L2.
    const xs = layout.points.filter((q) => q.name <= 'L3').map((q) => q.display[0]);
    const axis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        toScene([Math.min(...xs) - 0.05, 0, 0]),
        toScene([Math.max(...xs) + 0.05, 0, 0]),
      ]),
      new THREE.LineDashedMaterial({ color: 0x3b4a70, dashSize: 0.3, gapSize: 0.2 }),
    );
    axis.computeLineDistances();
    systemGroup.add(axis);

    for (const p of layout.points) {
      const pos = toScene(p.display);
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 16, 12),
        new THREE.MeshBasicMaterial({ color: p.stable ? 0x6fe3a5 : 0xffb36b }),
      );
      marker.position.copy(pos);
      systemGroup.add(marker);

      // Bigger invisible sphere so the point is easy to tap.
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(pos);
      hit.userData.point = p.name;
      systemGroup.add(hit);
      hitTargets.push(hit);

      // Spacecraft there now: dots circling the point on a tilted ring (a
      // stand-in for their halo orbits). Natural objects: a cloud of specks.
      const now = spacecraftNow(sys.id, p.name).length;
      if (now > 0) systemGroup.add(makeRing(pos, now));
      if (occupantsAt(sys.id, p.name).some((o) => o.kind === 'natural')) systemGroup.add(makeCloud(p.display));

      const el = document.createElement('div');
      el.className = 'label point';
      el.textContent = now > 0 ? `${p.name} · ${now}` : p.name;
      el.title = now > 0 ? `${now} spacecraft at ${p.name} now` : '';
      // The label is a tap target too: people tap the text, not the dot.
      el.addEventListener('click', () => pickCb?.(p.name));
      const label = new CSS2DObject(el);
      label.position.set(0, 0.35, 0);
      // L1 and L2 sit either side of the small body, often very close to it:
      // hang their labels outwards (L1 to the left, L2 to the right) so they
      // don't pile up on the body's own label.
      if (p.name === 'L1') label.center.set(1.1, 0.5);
      if (p.name === 'L2') label.center.set(-0.1, 0.5);
      marker.add(label);

      pointMeshes.set(p.name, marker);
      pointLabels.set(p.name, el);
    }

    focus(null);
  }

  /** Spinning groups of occupant dots, turned a little each frame. */
  const spinners: THREE.Object3D[] = [];

  function makeRing(at: THREE.Vector3, count: number): THREE.Object3D {
    const R = 0.4;
    const root = new THREE.Group();
    root.position.copy(at);
    // Ring faces along the line of the two bodies (like a halo orbit seen
    // from Earth), turned 35° so it reads as an ellipse from above.
    root.rotation.y = Math.PI / 2 - 0.6;
    const ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * Math.PI * 2;
          return new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
        }),
      ),
      new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.35 }),
    );
    root.add(ring);
    const spinner = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      dot.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      spinner.add(dot);
    }
    root.add(spinner);
    spinners.push(spinner);
    return root;
  }

  function makeCloud(center: [number, number, number]): THREE.Points {
    // Trojans spread along the orbit around L4/L5, more than across it.
    const n = 320;
    const pos = new Float32Array(n * 3);
    const r0 = Math.hypot(center[0], center[1]);
    const a0 = Math.atan2(center[1], center[0]);
    for (let i = 0; i < n; i++) {
      const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // roughly bell-shaped
      const a = a0 + g() * 0.35;
      const r = r0 + g() * 0.06;
      const v = toScene([r * Math.cos(a), r * Math.sin(a), g() * 0.02]);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe3c993, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
  }

  function focus(name: PointName | null) {
    focused = name;
    selectedNone = name === null;
    for (const [n, el] of pointLabels) el.classList.toggle('active', n === name);
    const obj = name ? pointMeshes.get(name) : null;
    if (obj) {
      goalTarget.copy(obj.position);
      // Keep the current viewing direction, but move in close.
      const dir = camera.position.clone().sub(controls.target).normalize();
      goalCamera.copy(obj.position).addScaledVector(dir, 5);
    } else {
      goalTarget.set(0, 0, 0);
      goalCamera.copy(home);
    }
    if (reducedMotion) {
      controls.target.copy(goalTarget);
      camera.position.copy(goalCamera);
      controls.update();
    } else {
      animating = true;
    }
  }

  // Picking: a click (not a drag) on a point selects it.
  const raycaster = new THREE.Raycaster();
  let downAt: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => (downAt = { x: e.clientX, y: e.clientY });
  const onUp = (e: PointerEvent) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(hitTargets, false)[0];
    if (hit && pickCb) pickCb(hit.object.userData.point as PointName);
  };
  labels.domElement.addEventListener('pointerdown', onDown);
  labels.domElement.addEventListener('pointerup', onUp);
  // A manual drag cancels any camera fly-to.
  controls.addEventListener('start', () => (animating = false));
  const unKey = keyboardCamera(container, camera, controls, () => focus(focused), () => (animating = false));

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const wasHome = camera.position.distanceTo(home) < 0.01;
    updateHome();
    if (wasHome || selectedNone) {
      goalCamera.copy(home);
      if (!animating) camera.position.copy(home);
    }
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  renderer.setAnimationLoop(() => {
    if (animating) {
      controls.target.lerp(goalTarget, 0.08);
      camera.position.lerp(goalCamera, 0.08);
      if (controls.target.distanceTo(goalTarget) < 0.01 && camera.position.distanceTo(goalCamera) < 0.01) {
        animating = false;
      }
    }
    if (!reducedMotion) for (const s of spinners) s.rotation.z += 0.01;
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  return {
    show,
    focus,
    onPick: (cb) => (pickCb = cb),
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

function makeBody(name: string, color: number, radius: number, pos: THREE.Vector3): THREE.Object3D {
  const material =
    name === 'Sun'
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), material);
  mesh.position.copy(pos);
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = name;
  const label = new CSS2DObject(el);
  label.position.set(0, -radius - 0.3, 0);
  mesh.add(label);
  return mesh;
}
