/** General physics and constants sources, each fetched and checked on 15 Dec 2026. */
export const SOURCES = {
  nasa: { text: 'NASA: What is a Lagrange point?', url: 'https://science.nasa.gov/resource/what-is-a-lagrange-point/' },
  wikiLagrange: { text: 'Wikipedia: Lagrange point', url: 'https://en.wikipedia.org/wiki/Lagrange_point' },
  jacobi: { text: 'Wikipedia: Jacobi integral', url: 'https://en.wikipedia.org/wiki/Jacobi_integral' },
  constants: { text: 'JPL: astrodynamic parameters (masses and the au)', url: 'https://ssd.jpl.nasa.gov/astro_par.html' },
  horseshoe: { text: 'Wikipedia: Horseshoe orbit (and tadpole orbits)', url: 'https://en.wikipedia.org/wiki/Horseshoe_orbit' },
  deltav: { text: 'Wikipedia: Delta-v', url: 'https://en.wikipedia.org/wiki/Delta-v' },
} as const;

export type SourceKey = keyof typeof SOURCES;

export const GENERAL_SOURCES = Object.values(SOURCES);

/** A link to a source, for "Go deeper" panels. */
export const cite = (k: SourceKey) => `<a href="${SOURCES[k].url}" target="_blank" rel="noopener">${SOURCES[k].text}</a>`;
