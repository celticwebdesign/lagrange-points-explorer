/** One entry per page (hash route), with the heading each page must show. */
export const PAGES = [
  { name: 'explore', path: '/#explore', heading: 'Explore the Lagrange points' },
  { name: 'learn', path: '/#learn', heading: 'Two bodies, one dance' },
  { name: 'orbits', path: '/#orbits', heading: 'Circling, not sitting' },
  { name: 'now', path: '/#now', heading: "Who's there now" },
  { name: 'glossary', path: '/#glossary', heading: 'Glossary and sources' },
] as const;

/** Chunks that hold Three.js or the 3D views: never needed in 2D mode or on text pages. */
export const THREE_D_CHUNK = /\/assets\/(three-common|scene|lesson3d|orbit3d)-[\w-]+\.js$/;
