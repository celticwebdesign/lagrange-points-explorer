import { MASS_RATIO_ROUTH, MU_ROUTH } from '../physics/cr3bp';
import { DRIFT_DISTANCE } from '../sim/particles';
import { DEFAULT_RATIO, RATIO_MAX, RATIO_MIN } from './learn-config';
import { cite } from './sources';

/**
 * "Go deeper" panels for the six lesson steps: the equations behind each
 * animation. Static, trusted HTML. Numbers come from the app's own physics.
 */
export const LEARN_DEEPER: string[] = [
  `<p>The app uses the <strong>circular restricted three-body problem</strong>: two bodies circle their common centre of mass, and a third is too small to pull on them.</p>
<ul>
<li>Units are chosen so the distance between the bodies is 1, their total mass is 1 and one orbit takes 2π time units.</li>
<li>The smaller body has a share μ of the mass. The bigger sits at x = −μ, the smaller at x = 1 − μ.</li>
<li>In the rotating frame, which turns once per orbit, both bodies stay put.</li>
</ul>
<p class="sources">${cite('nasa')} · ${cite('wikiLagrange')}</p>`,

  `<p>The landscape is the <strong>effective potential</strong>, gravity plus the centrifugal term:</p>
<p class="eq">Ω(x, y, z) = ½(x² + y²) + (1 − μ)/r₁ + μ/r₂</p>
<p>where r₁ and r₂ are the distances to the two bodies. The height drawn is −Ω, so things roll downhill.</p>
<ul>
<li>At each Lagrange point the slope is zero in every direction.</li>
<li>The app checks the curvature there (the second derivatives). L1–L3 curve up one way and down the other: <strong>saddles</strong>. L4 and L5 curve down every way: <strong>hilltops</strong>.</li>
</ul>
<p class="sources">${cite('wikiLagrange')}</p>`,

  `<p>Each particle follows the equations of motion in the rotating frame:</p>
<p class="eq">ẍ − 2ẏ = ∂Ω/∂x<br>ÿ + 2ẋ = ∂Ω/∂y<br>z̈ = ∂Ω/∂z</p>
<p>The app steps these forward with a fourth-order Runge–Kutta (RK4) integrator. A particle is reported as "drifted" once it is ${DRIFT_DISTANCE} distance units from where it started.</p>
<p>A quantity called the <strong>Jacobi constant</strong> stays the same along each path, which is a useful check on the simulation.</p>
<p class="sources">${cite('jacobi')}</p>`,

  `<p>The <strong>2ẏ</strong> and <strong>2ẋ</strong> terms in the equations of motion are the Coriolis effect. Turning it off simply deletes them. That can't happen in nature, but it shows their job.</p>
<p>Without them, a particle on the L4 hilltop feels only the downhill slope, so it rolls away. With them, the sideways push turns the fall into a loop around the point.</p>
<p class="sources">${cite('wikiLagrange')}</p>`,

  `<p>L4 and L5 are stable when μ(1 − μ) &lt; 1/27, the <strong>Routh criterion</strong>.</p>
<ul>
<li>That means μ &lt; ${MU_ROUTH.toFixed(5)}: the bigger body must be more than ${MASS_RATIO_ROUTH.toFixed(2)} times heavier than the smaller one.</li>
<li>The slider starts at a ratio of ${DEFAULT_RATIO}, and runs from ${RATIO_MIN} to ${RATIO_MAX.toLocaleString('en-GB')}.</li>
</ul>
<p class="sources">${cite('wikiLagrange')}</p>`,

  `<p>Want more? <a href="#orbits">Getting and staying there</a> shows how spacecraft use L1 and L2, and the <a href="#glossary">glossary</a> explains the terms used here.</p>`,
];
