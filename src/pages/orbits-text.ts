import { ORBIT_SOURCE } from '../physics/orbits';

export type StepId = 'why' | 'shapes' | 'there' | 'stay' | 'end';

/** Static, trusted HTML for each step: a plain caption and a "go deeper" panel with sources. */
/** Source note shared by every step that draws a catalogue orbit. */
export const JPL_NOTE = `<p class="sources">Orbit starting points: <a href="${ORBIT_SOURCE.url}" target="_blank" rel="noopener">${ORBIT_SOURCE.name}</a>, fetched ${ORBIT_SOURCE.fetched}. The app integrates them with the same physics as the rest of the site (circular restricted three-body problem), using JPL's own mass ratios.</p>`;

export const STEP_TEXT: Record<StepId, { title: string; body: string; deeper: string }> = {
  why: {
    title: 'Circling, not sitting',
    body: `<p>Spacecraft at a Lagrange point don't park on the exact spot. They fly <strong>loops around it</strong>, each loop taking about six months.</p>
<p>One reason is radio. Seen from Earth, a craft sitting exactly on L1 would be right in front of the Sun, and the Sun's radio noise would drown out its signal. The loop keeps it off to one side of the Sun's disc.</p>
<p>The small yellow circle is the Sun's disc as seen from Earth. The orange ring is the zone around it that radio links must avoid. The orbit, drawn at true size, stays well outside both.</p>`,
    deeper: `<ul>
<li>Webb's orbit around L2 takes about 6 months per loop (<a href="https://science.nasa.gov/mission/webb/orbit/" target="_blank" rel="noopener">NASA</a>). Its distance from L2 varies between 250,000 and 832,000 km (<a href="https://jwst-docs.stsci.edu/jwst-observatory-characteristics/jwst-orbit" target="_blank" rel="noopener">STScI</a>).</li>
<li>DSCOVR, at L1, had to stay outside a <strong>4° solar exclusion zone</strong> around the Sun as seen from Earth, to avoid radio interference from the Sun (NASA paper by Long et al., <a href="https://ntrs.nasa.gov/citations/20220011043" target="_blank" rel="noopener">NTRS</a>; <a href="https://www.nesdis.noaa.gov/our-satellites/currently-flying/dscovr-deep-space-climate-observatory" target="_blank" rel="noopener">NOAA</a>). The orange ring shows that zone at L1's distance.</li>
<li>The Sun (radius about 696,000 km) seen from 150 million km away covers about half a degree. At L1's distance, 1.5 million km from Earth, that is a circle about 14,000 km across: the yellow circle.</li>
<li>The orbit drawn here is a halo orbit around Sun–Earth L1 from JPL's catalogue. Its period is about 178 days.</li>
</ul>` + JPL_NOTE,
  },
  shapes: {
    title: 'Three kinds of orbit',
    body: `<p><strong>Halo:</strong> a loop that repeats exactly. It goes side to side and up and down in the same time, so it closes on itself, like a halo seen from Earth.</p>
<p><strong>Lissajous:</strong> side to side and up and down take slightly different times, so the path slowly shifts and never repeats. It traces a woven pattern.</p>
<p><strong>NRHO (near-rectilinear halo orbit):</strong> a long, thin halo around the Earth–Moon L2 point. It swoops close over the Moon's pole, then climbs far out. It was chosen for NASA's Gateway station (paused in 2026) and tested by CAPSTONE from 2022.</p>`,
    deeper: `<ul>
<li>In a halo orbit the side-to-side and up-and-down motions have the same period. In a Lissajous orbit they differ, so the path never closes. NASA's long-running L1 missions show both: "The SOHO orbit is a quasiperiodic halo orbit… For ACE and WIND, the frequencies… are unequal, giving rise to the characteristic Lissajous motion" (Roberts, <a href="https://ntrs.nasa.gov/api/citations/20110008638/downloads/20110008638.pdf" target="_blank" rel="noopener">NTRS</a>; see also <a href="https://en.wikipedia.org/wiki/Halo_orbit" target="_blank" rel="noopener">Wikipedia: Halo orbit</a>).</li>
<li>The Lissajous path here uses the <em>linearised</em> motion around L2 (the standard first approximation), with illustrative sizes of 700,000 × 370,000 km. It shows the idea but is only an approximation: real Lissajous orbits are computed numerically.</li>
<li>The NRHO chosen for Gateway is in a 9:2 resonance with the Moon (9 loops every 2 lunar months), with a period of about 6.5 days, a closest approach of about 3,500 km and a farthest point of about 71,000 km from the Moon's centre (Davis et al., AAS 22-545, <a href="https://ntrs.nasa.gov/api/citations/20220010495/downloads/AAS_Charlotte_DavSchWilSprMigHow.pdf" target="_blank" rel="noopener">NTRS</a>). The NRHO drawn here is a close neighbour from JPL's catalogue, with a period of 6.55 days.</li>
<li>CAPSTONE tested this kind of orbit for Gateway. It launched on 28 June 2022 and took about four months on a fuel-saving "ballistic lunar transfer", arriving on 13 November 2022 (<a href="https://www.nasa.gov/news-release/capstone-forges-new-path-for-nasas-future-artemis-moon-missions/" target="_blank" rel="noopener">NASA</a>).</li>
</ul>` + JPL_NOTE,
  },
  there: {
    title: 'Getting there',
    body: `<p>The rocket does the hard work in the first few minutes: it pushes the spacecraft out of low orbit, fast enough to coast most of the way.</p>
<p>After that the craft mostly <strong>coasts</strong>. Gravity from Earth and the Sun bends its path, and if it is aimed well it glides onto its orbit around L2 without a big braking burn. Small burns along the way fine-tune the aim.</p>
<p>The yellow path was found by running the physics backwards from the orbit. Real missions like Webb and Euclid took about a month to get there.</p>`,
    deeper: `<ul>
<li>Webb took about 30 days to reach its orbit, with its last course-correction burn on 24 January 2022 (<a href="https://ntrs.nasa.gov/api/citations/20220010207/downloads/MCC%20Paper.pdf" target="_blank" rel="noopener">Petersen et al., NTRS</a>; <a href="https://science.nasa.gov/mission/webb/orbit/" target="_blank" rel="noopener">NASA</a>).</li>
<li>ESA's Euclid also took about 30 days, and "no insertion manoeuvre is needed to reach the chosen orbit" (<a href="https://sci.esa.int/web/euclid/-/46661-mission-operations" target="_blank" rel="noopener">ESA</a>). Herschel took about sixty days (<a href="https://sci.esa.int/web/herschel/34699-orbit/navigation" target="_blank" rel="noopener">ESA</a>).</li>
<li>These coasting routes lie on the orbit's <strong>stable manifold</strong>: a tube of paths that flow onto the orbit by themselves. Running time backwards turns the orbit's instability around, so integrating backwards from points slightly off the orbit traces those paths. That is how the yellow path was found.</li>
<li>This computed path reaches L2's distance within about six weeks, then takes a few more weeks to settle fully onto this particular orbit. Real missions pick a path and an orbit that suit their launch.</li>
</ul>` + JPL_NOTE,
  },
  stay: {
    title: 'Staying there',
    body: `<p>The orbits around L1 and L2 are <strong>unstable</strong>, like a ball balanced on a mountain pass. Tiny pushes, from sunlight pressing on the craft or from its own thrusters, grow until it drifts away.</p>
<p>So the craft makes small <strong>correction burns</strong> every few weeks. Each one is tiny, but missing them isn't an option.</p>
<p>Compare the two: in the simulation both get the same small random pushes. Only one corrects them.</p>`,
    deeper: `<ul>
<li>Webb's station-keeping burns now happen on average every 42 days (<a href="https://jwst-docs.stsci.edu/jwst-observatory-characteristics/jwst-orbit" target="_blank" rel="noopener">STScI</a>). Before launch the plan was every 21 days (<a href="https://ntrs.nasa.gov/api/citations/20190028877/downloads/20190028877.pdf" target="_blank" rel="noopener">Petersen, AAS 19-806, NTRS</a>), with a budget of 2.5 m/s per year (<a href="https://ntrs.nasa.gov/api/citations/20220010207/downloads/MCC%20Paper.pdf" target="_blank" rel="noopener">Petersen et al., NTRS</a>).</li>
<li>For ACE and WIND at L1, "typical annual stationkeeping costs have been around 1.0 m/sec", and much less for SOHO (Roberts, <a href="https://ntrs.nasa.gov/citations/20110008638" target="_blank" rel="noopener">NTRS</a>).</li>
<li>Without any control, a spacecraft escapes from near its orbit in less than about 180 days at the Sun–Earth points, and about 14 days at the Earth–Moon points (Farrés et al., 2022, <a href="https://ntrs.nasa.gov/api/citations/20220005226/downloads/AFarres_2022_JGCD.pdf" target="_blank" rel="noopener">NTRS</a>).</li>
<li><strong>About this simulation:</strong> every 21 days the craft gets a random push of 6 cm/s, standing in for sunlight pressure, thruster errors and the like. The size was chosen so the corrections cost about 1 m/s a year, like ACE and WIND. With corrections on, each burn aims to be back on the reference orbit 21 days later. Without them, this simple model takes longer to lose the orbit than the study above, because it leaves out tracking errors and other real-world effects.</li>
</ul>` + JPL_NOTE,
  },
  end: {
    title: 'The end of a mission',
    body: `<p>Spacecraft usually run out of <strong>fuel for station-keeping</strong> before anything else wears out, and that decides how long a mission lasts.</p>
<p>Before the fuel is gone, operators use the same instability on purpose: a small push sends the craft off the orbit into a safe path around the Sun, leaving the busy point clear for others.</p>
<p>Here a push of just 1 m/s (walking pace) is enough to send it away for good.</p>`,
    deeper: `<ul>
<li>Webb's launch was so accurate that its fuel should last at least 20 years, twice its goal (<a href="https://ntrs.nasa.gov/api/citations/20220012121/downloads/AAS%2022-611%20Flight%20Dynamics%20Planning%20and%20Operations%20Support%20for%20the%20JWST%20Mission%20final.pdf?attachment=true" target="_blank" rel="noopener">Richon, NTRS</a>).</li>
<li>Gaia: "One final use of Gaia's thrusters moved the spacecraft away from L2 and into a stable retirement orbit around the Sun" in March 2025 (<a href="https://www.esa.int/Enabling_Support/Operations/Farewell_Gaia!_Spacecraft_operations_come_to_an_end" target="_blank" rel="noopener">ESA</a>).</li>
<li>Planck was nudged away from L2 into a long-term parking orbit around the Sun in 2013 (<a href="https://www.esa.int/Newsroom/Press_Releases/Last_command_sent_to_ESA_s_Planck_space_telescope" target="_blank" rel="noopener">ESA</a>). Herschel was boosted away the same year (<a href="https://www.esa.int/Enabling_Support/Operations/Herschel_ends_operations_as_orbiting_testbed" target="_blank" rel="noopener">ESA</a>).</li>
<li>The departure drawn here uses a push of 1 m/s straight away from Earth. After a year the craft is about 35 million km from Earth, drifting along its own orbit around the Sun.</li>
</ul>` + JPL_NOTE,
  },
};

