import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Vec3 } from '../physics/cr3bp';

/** Scene units per normalised distance unit. */
export const SCALE = 10;

/** Physics frame (x, y in the orbital plane, z up) → Three.js (y up). */
export function toScene(p: Vec3, height = p[2] * SCALE): THREE.Vector3 {
  return new THREE.Vector3(p[0] * SCALE, height, -p[1] * SCALE);
}

/** Camera distance so a sphere of `radius` fits in view at this aspect. */
export function fitDistance(camera: THREE.PerspectiveCamera, radius: number): number {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  return radius / Math.sin(Math.min(vFov, hFov) / 2);
}

export function makeStars(): THREE.Points {
  const n = 1500;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Uniform on a sphere.
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const r = 300;
    const s = Math.sqrt(1 - u * u);
    pos.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8892aa, size: 0.8, sizeAttenuation: true }));
}

export function makeLabel(text: string, className = 'label'): CSS2DObject {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  return new CSS2DObject(el);
}

/** Free GPU memory and remove CSS2D label elements under `root`. */
export function disposeGroup(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof CSS2DObject) o.element.remove();
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
}

/**
 * Keyboard camera control for a focusable stage: arrow keys turn the view
 * around its centre, + and - zoom, 0 resets. Returns a function that removes
 * the listener.
 */
export function keyboardCamera(
  el: HTMLElement,
  camera: THREE.PerspectiveCamera,
  controls: { target: THREE.Vector3; update(): void },
  reset: () => void,
  onMove?: () => void,
): () => void {
  const STEP = THREE.MathUtils.degToRad(10);
  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const offset = camera.position.clone().sub(controls.target);
    const s = new THREE.Spherical().setFromVector3(offset);
    switch (e.key) {
      case 'ArrowLeft':
        s.theta -= STEP;
        break;
      case 'ArrowRight':
        s.theta += STEP;
        break;
      case 'ArrowUp':
        s.phi = Math.max(0.05, s.phi - STEP);
        break;
      case 'ArrowDown':
        s.phi = Math.min(Math.PI - 0.05, s.phi + STEP);
        break;
      case '+':
      case '=':
        s.radius *= 0.85;
        break;
      case '-':
      case '_':
        s.radius /= 0.85;
        break;
      case '0':
        e.preventDefault();
        reset();
        return;
      default:
        return;
    }
    e.preventDefault();
    onMove?.();
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
    controls.update();
  };
  el.addEventListener('keydown', onKey);
  return () => el.removeEventListener('keydown', onKey);
}
