/** 3D (WebGL) or 2D (SVG/canvas) rendering, shared by all pages. */
export type ViewMode = '3d' | '2d';

const KEY = 'lpe-view';

export const webglAvailable: boolean = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

/**
 * Starting mode: 2D if WebGL is missing; otherwise the user's saved choice;
 * otherwise 2D if they prefer reduced motion, else 3D.
 */
export function initialViewMode(): ViewMode {
  if (!webglAvailable) return '2d';
  const saved = localStorage.getItem(KEY);
  if (saved === '2d' || saved === '3d') return saved;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '2d' : '3d';
}

export function saveViewMode(mode: ViewMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Private browsing: the choice just isn't remembered.
  }
}
