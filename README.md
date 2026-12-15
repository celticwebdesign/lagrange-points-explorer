# Lagrange Points Explorer

An interactive guide to the Lagrange points: what they are, what is at them now, and how spacecraft get there and stay there.

**Live site:** https://lagrange-points-explorer.netlify.app

## What's in it

- **Explore:** the Sun–Earth, Earth–Moon and Sun–Jupiter systems in 3D (or 2D), with all five Lagrange points. Pick a point to see where it is, why it is stable or not, and what is there now. A switch shows true distances instead of the stretched schematic.
- **What is a Lagrange point?** A six-step lesson: the rotating frame, the "landscape" of gravity, test particles you drop at each point, what happens without the Coriolis effect, the 25× mass-ratio rule for L4 and L5, and a short self-check.
- **Getting and staying there:** real halo, Lissajous and near-rectilinear halo orbits, a coasting route from Earth onto a halo orbit, station-keeping with and without correction burns, and what happens at the end of a mission.
- **Who's there now:** a directory of 31 spacecraft, missions and natural objects at the Lagrange points, each with its status, dates and a source link. Last checked 15 December 2026.
- **Glossary and sources:** plain-language definitions, and every source behind the site's facts and figures.

Each step has a "Go deeper" panel with the equations and the sources.

## The physics

Everything is computed in the browser using the circular restricted three-body problem (two bodies on circular orbits, plus a third too small to pull on them):

- Point positions are found numerically. Stability comes from the curvature of the effective potential and the Routh criterion.
- The lesson's particles are integrated with a fourth-order Runge–Kutta (RK4) integrator.
- The orbit viewer starts from JPL's [Three-Body Periodic Orbits catalogue](https://ssd-api.jpl.nasa.gov/doc/periodic_orbits.html) and integrates it with an adaptive Dormand–Prince 5(4) integrator.
- The route onto the halo orbit is its stable manifold. Station-keeping uses Newton targeting.

Approximations are stated on the pages where they are used.

## Accessibility

- Every 3D view has a 2D version. 2D is the default when WebGL is unavailable or the system asks for reduced motion.
- All controls work by keyboard. In 3D, select the picture with Tab, then use the arrow keys to turn it, + and − to zoom, and 0 to reset.
- Each animation has a status line that describes it in words.
- Automated axe checks find no WCAG 2.2 AA problems, and Lighthouse scores 100 for accessibility.

## Running it locally

Needs Node 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Build for production (output in `dist/`):

```bash
npm run build
```

## Tests

| Command | What it checks |
|---|---|
| `npm test` | Physics and data unit tests (Vitest): point positions, stability, orbit closure and periods, transfers, station-keeping, and that every roster entry is complete and sourced. |
| `npm run test:e2e` | Browser tests (Playwright) against the built site, in desktop and phone Chromium: every page loads without errors, the 2D fallbacks work, 3D code loads only when needed, keyboard control works, and axe finds no WCAG 2.2 AA problems. |
| `npm run test:e2e:all` | The same in Firefox, WebKit (Safari's engine) and iPhone emulation as well. |
| `npm run test:lighthouse` | Lighthouse scores for every page, on desktop and phone. |

The browser tests need Playwright's browsers: `npx playwright install chromium` (add `firefox webkit` for `test:e2e:all`).

## Project layout

```
src/
  physics/   Three-body maths: point positions, integrators, catalogue orbits, transfers, station-keeping
  sim/       Particle simulation and potential landscape for the lesson
  scene/     3D views (Three.js, loaded only when needed) and their 2D versions
  pages/     The five pages, their text, "Go deeper" panels and source list
  data/      Roster of occupants and JPL orbit data
tests/       Unit tests, plus e2e/ and lighthouse/ browser suites
PLAN.md      Design plan, progress notes and verification checklist
```

## Keeping the roster current

The roster in `src/data/occupants.json` is curated by hand, not pulled live, so that every entry has a checked source. It needs refreshing about every three months, and after any launch, arrival or retirement. The next refresh is due around March 2027. See §5 of [PLAN.md](PLAN.md) for the procedure.

## Deploying

The site is hosted on Netlify (settings in `netlify.toml`). Every push to `main` is built and deployed automatically. To deploy by hand from a linked checkout:

```bash
netlify deploy --prod --build
```

## Built with

[Vite](https://vite.dev), [TypeScript](https://www.typescriptlang.org) and [Three.js](https://threejs.org). There are no other runtime dependencies.

## Licence

The code is released under the [MIT licence](LICENSE). Mission facts and figures come from the sources linked in the app; those pages keep their own terms.
