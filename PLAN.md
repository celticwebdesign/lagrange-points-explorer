# Lagrange Points Explorer: App Plan

*Drafted 14 Dec 2026.*

## Progress

- **Phase 1 (physics core and 3D shell): done, 14 Dec 2026.**
  - `src/physics/cr3bp.ts`: 3D equations of motion, RK4 integrator, point positions, Jacobi constant, and point classification (saddle or hilltop).
  - `src/physics/systems.ts`: Sun–Earth, Earth–Moon and Sun–Jupiter constants.
  - `src/scene/`: Three.js scene, loaded only when needed, with clickable points, camera fly-to and a labelled schematic stretch.
  - `tests/`: 14 tests passing.
  - Run with `npm run dev`; test with `npm test`.
- **Phase 2 (explainer and 2D fallbacks): done, 14 Dec 2026.**
  - The "What is a Lagrange point?" page (`#learn`) has six steps:
    1. Fixed vs. rotating view.
    2. The landscape of gravity.
    3. Dropping test particles.
    4. Turning the Coriolis effect off.
    5. The mass-ratio slider, with the 25× threshold.
    6. A three-question self-check.
  - A shared particle simulation (`src/sim/particles.ts`) drives both views. A status line describes what each particle does, so the animation is also available as text.
  - Every 3D view has a 2D version: an SVG drawing for Explore and a canvas for the lesson. The header's "2D view" button switches between them. 2D is the default without WebGL or with reduced motion, and the choice is remembered.
  - Landscape heights near the top are square-root stretched so the L3 dip and the L4/L5 hills are visible next to the deep wells. The lesson says so.
  - On phones, the page scrolls and the stage stays pinned at the top, so it stays visible while you press buttons further down. Swipes on the stage turn the 3D view; swipes on the panel scroll the page.
  - Keyboard focus stays on a button after pressing it, even though the panel redraws.
  - 20 tests passing.
- **Moved to later phases:**
  - Halo-orbit tests (§9): done in Phase 4.
  - Keyboard control of the 3D camera: done in Phase 5.
  - True-scale vs. schematic toggle (§4, §7): done in Phase 4 ("Show true distances" in Explore; the orbit viewer is always at true scale).
  - The collapsed "go deeper" layer (§1): done for "Getting and staying there" in Phase 4, and for the lesson and Explore in Phase 5.
  - The 2D views were only checked in Chromium: done in Phase 5. The suite passes in Firefox and WebKit, and screenshots of the 2D views match Chromium.
  - Labels overlap around the small body on narrow screens: fixed in Phase 5.
  - Testing the "done when" goal (a non-expert can explain why L4/L5 are stable) needs a real person to try the lesson.
- **Phase 3 (roster and directory): done, 15 Dec 2026.**
  - `src/data/occupants.json` holds the verified roster (see §5). Tests check every entry is complete and sourced, with valid values and dates in order.
  - The "Who's there now" page (`#now`) can be filtered by what's there now, coming soon or past, by system, point and agency. Each card gives the purpose, agency, orbit, dates, notes, the source link and when its status was checked.
  - Each point's panel in Explore lists what is there now and links to the directory. `#explore/<system>/<point>` and `#now/<system>/<point>` links open a specific point.
  - The 3D and 2D Explore views show spacecraft working at a point as dots circling it, with a count on its label ("L1 · 7"). Trojan asteroids appear as a cloud of specks along the orbit.
  - 26 tests passing.
  - **Refresh due:** about March 2027 (quarterly), or sooner after a launch, arrival or retirement. Remember PLATO's launch.
- **Phase 4 (getting and staying there): done, 15 Dec 2026.**
  - The "Getting and staying there" page (`#orbits`) has five steps, each with a plain caption, a live status line and a sourced "Go deeper" panel:
    1. Circling, not sitting: a Sun–Earth L1 halo seen from Earth, with the Sun's disc and DSCOVR's 4° solar exclusion zone.
    2. Three kinds of orbit: halo (Sun–Earth L2), Lissajous and NRHO (Earth–Moon L2).
    3. Getting there: a coasting route from Earth onto the L2 halo.
    4. Staying there: the same small random pushes, with and without correction burns.
    5. The end of a mission: a 1 m/s push sends the craft away for good.
  - Camera buttons (From Earth, From the side, From above) in both 3D and 2D. The 2D canvas has a km scale bar.
  - **The orbits are real physics:**
    - Starting states come from JPL's Three-Body Periodic Orbits API, stored in `src/data/orbits.json` with their query URLs. They are integrated with JPL's own mass ratios, which differ slightly from the app's, using a new adaptive integrator (`src/physics/integrate.ts`).
    - The way in is the orbit's stable manifold, found by integrating backwards from points 200 km off the orbit.
    - Station-keeping aims each burn to be back on the reference orbit 21 days later (`src/physics/orbits.ts`).
    - **Approximations, stated on the page:** the Lissajous path is the linearised solution, with illustrative sizes. The station-keeping pushes are 6 cm/s every 21 days, sized so corrections cost about 1 m/s a year like ACE and WIND. Uncorrected, this simple model takes about 10 months to lose the orbit, longer than the under-180-days figure the page cites; the page says why.
  - Mission figures in the captions and panels link to pages fetched on 15 Dec 2026 (NASA, STScI, ESA, NOAA and NTRS papers). The app's own computed numbers (orbit sizes, transfer time, simulated burns) are labelled as such, and the Sun's apparent size is worked out on the page.
  - Explore has a "Show true distances" switch for Sun–Earth and Sun–Jupiter.
  - 36 tests passing, including: each catalogue orbit closes after one period; Sun–Earth halo periods are about six months; the computed way in starts just above Earth; corrections keep the craft within 100 km while no corrections lose it.
  - **Not done:**
    - No computed transfer to the Earth–Moon NRHO. CAPSTONE's four-month ballistic lunar transfer is only described in text.
    - On phones, the four-link nav wraps onto three lines: fixed in Phase 5.
    - With true distances on for Sun–Earth, the L1 and L2 markers sit on top of Earth, so they're hard to tap in the view: improved in Phase 5: their labels now hang outwards, so they no longer overlap in 3D or 2D. In 2D at phone width the tap areas are still small; the point buttons in the panel are the dependable way to pick them.
- **Phase 5 (polish): done, 15 Dec 2026, apart from the checks listed under "Not done".**
  - **Glossary and sources** (`#glossary`): 20 terms in plain language, then every source behind the site, gathered automatically from the roster, the orbit panels and a short list of physics references (`src/pages/sources.ts`).
  - **"Go deeper"** panels on all six lesson steps (the equations behind each animation) and on every Explore point (its position in the app's units, the standard estimate next to the exact value, and why it is or isn't stable). Numbers come from the app's own physics code.
  - **Keyboard and screen readers:** each stage is a labelled picture. In 3D it can be focused: arrow keys turn the view, + and − zoom, 0 resets (`keyboardCamera` in `src/scene/three-common.ts`). 2D stages stay out of the tab order.
  - **Phones:** the header fits on two rows, with short menu names (Explore, Basics, Orbits, Now, Glossary). The short names are also used up to 1180 px wide, so the header stays on one row on laptops. The L1 and L2 labels hang outwards so they don't pile onto the small body, and the 3D view leaves room for them on small stages.
  - **Roster refresh, 15 Dec 2026:** a source-by-source check of all 31 entries. Fixed: WMAP (science ended 20 Aug 2010, left L2 on 8 Sep 2010; the old 28 Oct date was unsupported), Lucy (flyby 11 Aug 2027 US time), 2010 TK7 (named 706765 Ushas on 30 Nov 2026), 2020 XL5 (about 1 km, leaves L4 in about 4,000 years), Aditya-L1 (dropped an out-of-date line about proposals). Notes for ACE, Wind, Webb, Spektr-RG, SOLAR-1, CAPSTONE, Gateway and PLATO cut back to what their one cited page says. Better sources for ACE, DSCOVR, Wind, IMAP, Gaia, WMAP, Vigil, CAPSTONE and Gateway. Each changed source was re-read directly (not only through a summary) on 15 Dec 2026.
  - **Browser test suite** (Playwright 1.66, axe 4.13, Lighthouse 12.8, chosen to run on Node 20), against the built site on port 4179:
    - `npm run test:e2e`: every page in 3D and 2D loads without console errors; 2D appears without WebGL and with reduced motion; no Three.js code loads in 2D mode or on the text pages; keyboard walks through Explore, the lesson and the orbit steps; the 3D stages take focus, and in Explore the camera is shown to turn, zoom and reset (checked by hand in the lesson and orbit views); axe finds no WCAG 2.2 AA problems on any page, with a point selected, and on every lesson and orbit step with "Go deeper" open. Desktop and phone (Pixel 7) Chromium: 65 checks pass.
    - `npm run test:lighthouse`: each page, desktop and phone. Measured 100 for accessibility, best practices and SEO everywhere, performance 96–100. Floors: 100, 100, 100 and 90.
    - `npm run test:e2e:all` adds Firefox, desktop Safari (WebKit) and an iPhone: all pass. WebKit is Safari's engine, not Safari itself, so a check on a real iPhone is still worthwhile.
  - Added a favicon and robots.txt.
  - 36 unit tests passing.
  - **Not done (needs a person or a device):**
    - Smoothness on a real mid-range phone (§9 Mobile).
    - A by-hand check of colour contrast inside the drawings (canvas and WebGL, which axe can't see) and of small touch targets (the 2D point markers, "Source" links).
    - The Phase 2 goal: a non-expert using the lesson.
    - LISA Pathfinder's source gives its switch-off but not its arrival date; ESA's arrival page would cover it, but each entry has one source.
    - Some sources could only be read through a summarising fetch tool. Spot-check the roster by hand at the next refresh (about March 2027).

## 1. Purpose and audience

An interactive web app that teaches:

1. **What Lagrange points are**: the five places where a small body can keep a fixed position relative to two large bodies.
2. **What is at them right now**: spacecraft, natural objects (Trojans) and planned missions.
3. **How spacecraft get there and stay there**: transfer trajectories, orbit insertion, halo and Lissajous orbits, and station-keeping.

**Audience:** curious non-specialists, such as secondary-school pupils upward, space fans and teachers. Each topic has two layers:

- **Simple:** one short paragraph and an animation.
- **Go deeper:** the equations, numbers and mission specifics, collapsed by default.

**Platform assumption:** a static, responsive website that works on desktop and mobile, with no login and no backend. It can be wrapped as an app later if needed.

## 2. Systems in scope

| System | Why it's included | Priority |
|---|---|---|
| **Sun–Earth** | Where the space telescopes and solar observatories are (L1, L2) | Core |
| **Earth–Moon** | Lunar relay satellites, NRHO, and the Artemis-era plans | Core |
| **Sun–Jupiter** | The best example of *natural* occupants: thousands of Trojan asteroids, visited by the Lucy mission | Core (natural showcase) |
| Earth Trojans (Sun–Earth L4) | Asteroids 2010 TK7 and 2020 XL5, as a nice "Earth has them too" fact | Secondary: a card, not a full system |
| Mars and Neptune Trojans | Interesting but niche | Out of scope for v1; mention in "go deeper" only |

## 3. Screens

1. **Home / overview**: an animated Sun–Earth system with L1–L5 marked. Tapping a point opens its panel. A system switcher changes between Sun–Earth, Earth–Moon and Sun–Jupiter.
2. **What is a Lagrange point?**: a guided explainer of 4–6 steps, built around the interactive pieces in §4.
3. **Who's there now**: a directory of every point, filterable by system, point, status and agency. Each entry gets a card (see §5). The page shows a visible line: **"Roster checked: <date>"**.
4. **Getting there**: launch, then transfer, then insertion, with animated trajectories (see §6).
5. **Staying there**: halo and Lissajous orbits, why they are unstable, station-keeping, and end of mission (see §6).
6. **Glossary and sources**: every claim links to an agency or mission page.

## 4. Interactive teaching pieces

| Piece | What it shows | Key teaching point |
|---|---|---|
| **Rotating vs. inertial frame toggle** | The same system drawn two ways | The points are "fixed" only in the frame that rotates with the two bodies |
| **Effective-potential map** | A contour or height map of gravity plus centrifugal potential | L1–L3 are **saddle points**. L4 and L5 are **hilltops (maxima)**, not valleys |
| **Release a test particle** | A restricted three-body simulation: drop a particle near any point and watch it move | Near L1, L2 or L3 it drifts away (unstable). Near L4 or L5 it loops in a stable "tadpole" or "horseshoe" path, held in place by the Coriolis effect |
| **Mass-ratio slider** | Change the ratio of the two big masses | L4/L5 are stable only if the big mass is more than about **25 times** the small one. Sun–Earth and Sun–Jupiter pass this test; Earth–Moon (about 81) also passes |
| **True-scale vs. schematic toggle** | Real distances against an exaggerated diagram | At true scale, Sun–Earth L1 and L2 are only about 1.5 million km from Earth: about 1% of the way to the Sun |
| **3D halo-orbit viewer** | Real halo, Lissajous and NRHO shapes in 3D. Drag to orbit the camera; snap buttons for "view from Earth" and "side view" | Spacecraft *circle* the point; they don't sit on it. From Earth's side, the orbit keeps them clear of the solar disc, which matters for radio |
| **3D potential landscape** | The effective potential drawn as a 3D surface, with a ball you can roll on it | You can *see* that L1–L3 are mountain passes and L4/L5 are hilltops, and that only the Coriolis effect keeps a ball on the hilltops |
| **3D system overview** | The home-page scene: bodies, the five points and the occupant markers, in 3D | Places the points in space. Tapping a point flies the camera to it and opens its panel |

**3D fallback:** every 3D view has a 2D equivalent (SVG or Canvas). The 2D version is used automatically when WebGL is unavailable or reduced motion is on, and a user can switch to it by hand. This keeps the app accessible and usable on low-end phones.

## 5. Occupants: data model and current roster

### Data model

All occupants live in one curated file, `src/data/occupants.json` (typed in `src/data/occupants.ts`):

```json
{
  "id": "jwst",
  "name": "James Webb Space Telescope",
  "agency": ["NASA", "ESA", "CSA"],
  "system": "sun-earth",
  "point": "L2",
  "orbit_type": "halo",
  "status": "operational",
  "launched": "2021-12-25",
  "arrived": "2022-01-24",
  "ended": null,
  "kind": "spacecraft",
  "purpose": "Infrared astronomy",
  "notes": "",
  "source_url": "https://science.nasa.gov/mission/webb/",
  "confidence": "confirmed",
  "verified_on": "2026-12-15"
}
```

**`status` values:**

- `operational`
- `commissioning`: arrived, still being checked out
- `en-route`
- `retired`: no longer used; may still be near the point
- `departed`: moved off the point at end of mission
- `planned`
- `cancelled`: stopped or paused before launch
- `near-but-not-at`: for craft often *described* as being at a point but actually in a different orbit
- `natural`: asteroids and other natural objects

`kind` is `spacecraft` or `natural`. `confidence` is `confirmed` (a recent source states the status) or `likely` (last known status, not fully confirmed); the app labels `likely` entries.

**`orbit_type` values:** `halo`, `lissajous`, `quasi-halo`, `NRHO`, `tadpole`, `horseshoe` or `other`.

### Why the data is curated, not live

No feed says "what's at L2". JPL Horizons gives *positions* (useful for animating real trajectories later) but not a roster. The roster is therefore a hand-checked dataset with a `verified_on` date on every entry and an "as of" date on the page.

**Refresh procedure (every quarter, or after a launch or retirement):**

1. Check each entry against its agency or mission page.
2. Update `status` and `verified_on`.
3. Bump the roster date.

### Roster

The roster lives in `src/data/occupants.json`: 31 entries, each with a source link. On 15 Dec 2026 the **current status** of every entry was checked against agency pages, NOAA notices, Wikipedia and news reports. Launch and arrival dates and orbit types were cross-checked against Wikipedia's "List of objects at Lagrange points" and agency pages where those gave them; a few still rest on general knowledge. Entries whose status is not fully confirmed are marked `"confidence": "likely"` and labelled "last known status" in the app: ACE, DSCOVR, Carruthers, Queqiao and Gateway.

Not listed, because their status could not be confirmed: the Chang'e 5 and Chang'e 6 orbiters (both visited Sun–Earth Lagrange points), Chang'e 5-T1, THEMIS/ARTEMIS and EQUULEUS (Earth–Moon L2). Worth checking at the next refresh.

Changes from the first draft, found when checking:
- **DSCOVR** is retired from NOAA service. NOAA ended its support on 30 June 2026 (NWS notice SCN 26-66) after SOLAR-1 took over. Unresolved: whether it was switched off or moved away from L1.
- **ACE**: NOAA's formal support also ended on 30 June 2026, but its data still feed NOAA's solar-wind display as a backup.
- **Lunar Gateway** was "paused" by NASA in March 2026. News reports say that in December 2026 Congress let NASA move its funds to other Artemis work. Unresolved: it is "paused", not formally cancelled, so it is listed as paused/cancelled.
- **CAPSTONE**: NASA's mission ended in June 2026. Advanced Space still flies it in the NRHO.
- **Carruthers** is at L1 and began science in spring 2026.
- **Spektr-RG** has had its operations extended by five years. Only ART-XC works (eROSITA has been in safe mode since 2022).
- **PLATO** slipped to about April 2027. **Ariel** is planned for 2029 and **Vigil** for 2031.
- **Chang'e-7** (its relay is in lunar orbit, not at a Lagrange point) had not launched as of these checks, so it is not listed.
- **Jupiter Trojans**: about 9,700 known at L4 and 5,900 at L5 (February 2026).

Status values: `operational`, `commissioning`, `en-route`, `retired`, `departed`, `planned`, `cancelled`, `near-but-not-at`, `natural`. These replace the first list in the data model above: `retired-in-place` became `retired`, and `commissioning`, `cancelled` and `natural` were added.

## 6. "Getting there" and "Staying there" content

### Getting there

1. **Launch:** a heavy launcher puts the craft on a highly elliptical, high-energy trajectory. Examples: Ariane 5 for JWST and Falcon Heavy for Roman.
2. **Transfer:** two kinds, shown side by side.
   - **Direct transfer:** about 1 month to Sun–Earth L2, with mid-course correction burns.
   - **Low-energy or ballistic transfer:** slower but cheaper, because it "surfs" the natural flow paths into the point (the *stable manifold*). CAPSTONE took about 4 months to reach the Moon this way.
3. **Insertion:** often there is no big braking burn. The craft is aimed onto the stable manifold and coasts into its orbit. Explain why under-burning is safer than over-burning: a craft can thrust *towards* the Sun but must never point its telescope at it, which is why JWST deliberately under-burned.

### Staying there

1. **Why "orbit a point"?** The points are unstable for L1–L3, and parking exactly on L1 would put the craft in line with the Sun's radio noise. Show halo orbits (periodic), Lissajous orbits (quasi-periodic) and NRHO side by side.
2. **Station-keeping:**
   - It means small burns every few weeks to correct drift.
   - The budget is only **a few m/s per year**, but the burns are *mandatory*: miss them and the craft drifts off within months.
   - Animate a craft with and without corrections.
3. **Lifetime:** propellant for station-keeping is usually what limits a mission. JWST's efficient launch left it fuel for well beyond 10 years.
4. **End of mission:** craft are moved off the point into a safe heliocentric orbit (Gaia, Planck), not left there.

**Figures:** every figure here (delta-v, periods, transfer times) gets a source link and is checked again at build time.

## 7. Technology

**Recommendation:** Vite + TypeScript, plain HTML and CSS, and no framework.

- **Three.js** for the 3D views: the system overview, potential landscape and halo-orbit viewer. Use OrbitControls for the camera, and load the 3D code only on pages that need it so the first page stays fast.
- **SVG** for the 2D diagrams and fallbacks: crisp, accessible and easy to label.
- **Canvas 2D** for the 2D test-particle simulation and potential map.
- **One shared physics module** drives both 2D and 3D: a Runge–Kutta (RK4) integrator of the circular restricted three-body problem in **three dimensions**, so halo orbits come out of real physics.
- **The Lagrange-point positions are computed, not hard-coded.** L1–L3 are solved numerically from the mass ratio, so the mass-ratio slider is real physics.
- **Halo orbit shapes:** take starting conditions from JPL's three-body periodic-orbit catalogue (confirm the current tool or API at build time), then integrate them in the app. Computing them from scratch needs extra numerical code and isn't worth it for v1.
- **Scale:** true scale is unreadable in 3D (Earth is a dot 1.5 million km from L2). The 3D scenes use a schematic scale by default, clearly labelled, with the true-scale toggle from §4.
- **Hosting:** any static host. The data is JSON in the repository.

## 8. Milestones

| Phase | Deliverable | Done when |
|---|---|---|
| **1. Physics core and 3D shell** | 3D CR3BP module (point positions, integrator, potential) and a bare Three.js scene that shows the bodies and five points from that module | Unit tests pass (see §9); the 3D scene runs smoothly on a mid-range phone |
| **2. Explainer** | Home page with the 3D overview, plus "What is a Lagrange point?" with the frame toggle, 3D potential landscape, test particle and mass slider, each with its 2D fallback | A non-expert can explain why L4/L5 are stable after using it |
| **3. Roster** | `occupants.json` fully verified, the "Who's there now" directory, point panels, and occupant markers in the 3D scene | Every entry has a `source_url` and `verified_on`; the page shows the "as of" date |
| **4. Getting and staying there** | 3D halo, Lissajous and NRHO viewer, plus transfer and station-keeping animations in 3D | Each animation has a plain caption and a sourced "go deeper" panel |
| **5. Polish** | Glossary, mobile layout, accessibility, performance | Checks in §9 pass |

## 9. Verification

- **Physics checks**, as automated tests:
  - Sun–Earth L1 and L2 at about 1.5 million km from Earth.
  - Earth–Moon L2 at about 64,500 km beyond the Moon.
  - L4/L5 at 60° and forming equilateral triangles.
  - The stability threshold appears near a mass ratio of 25.
  - A particle released at L4 in the Sun–Jupiter system stays bounded for 1,000 orbits, while one at L1 escapes.
  - A halo orbit from the JPL catalogue closes on itself after one period, within a small tolerance.
  - Sun–Earth L1 and L2 halo orbits have periods of about 6 months.
- **Content checks:** every occupant and every figure has a source link. Run the refresh procedure in §5 before launch.
- **Accessibility:**
  - Keyboard access to every point and control.
  - Text alternatives for each animation.
  - A reduced-motion mode.
  - Colour-contrast checks.
  - Lighthouse and axe checks in the Playwright suite.
- **Mobile:** the simulations run smoothly on a mid-range phone and the touch targets are large enough.
- **3D:**
  - The 2D fallback appears when WebGL is turned off or reduced motion is on.
  - Every 3D view can be operated by keyboard (rotate, zoom, select a point).
  - The 3D code is loaded only on pages that use it.

## 10. Open questions

- **3D:** decided 14 Dec 2026. 3D is included from the start, with 2D fallbacks.
- **Name and branding:** "Lagrange Points Explorer" is a working title.
- **Live positions later?** A future phase could pull real trajectories from JPL Horizons to plot where JWST and other craft actually are along their halo orbits.
