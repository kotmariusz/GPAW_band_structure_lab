// "Theory": chapters with formulas and labs, and the animations.
// The Manim sources of the films are in animations/ next to the app.
import { m, M, typeset } from './math.js';
import { CodeView } from './codeview.js';
import { cite } from './sources.js';

export const FILMS = [
  { id: 'waves', scene: 'OneZoneIsEnough', title: 'Why one zone is enough',
    text: 'Let k grow by one step of 2π/a. The wave is a different one, but its height on every atom is the same as before. So every k outside the first zone has a twin inside it, and one zone shows all the bands. At the end you see where the points of a k-mesh come from.' },
  { id: 'zone', scene: 'BrillouinZone', title: 'From the crystal to its Brillouin zone',
    text: 'Start with the honeycomb of graphene. Its lattice vectors fix the reciprocal vectors. Draw a line halfway to every neighbouring lattice point, and the region left around the origin is the first Brillouin zone. Its corners are K, the middles of its edges are M.' },
  { id: 'folding', scene: 'BandFolding', title: 'Why there are bands and gaps',
    text: 'A free electron has one parabola. In a crystal, k and k + G describe the same wave, so the parabola folds back into the first zone. Where two branches meet at the boundary, the potential of the atoms splits them and a gap opens.' },
  { id: 'path', scene: 'WalkThePath', title: 'Walking along a k-path',
    text: 'A point moves along Γ – M – K – Γ, and the energies at that point draw the band structure of graphene. The two bands touch when the point reaches K. The curves are the PBE bands from this app.' },
  { id: 'crossing', scene: 'CrossOrAvoid', title: 'Crossing, or avoiding each other',
    text: 'Two levels come together. If they mix, they push each other apart and swap their character. If a mirror tells them apart, the mixing is zero and they cross. The bands of flat and buckled graphene, computed with GPAW, show both.' },
  { id: 'scf', scene: 'SelfConsistency', title: 'The self-consistent loop',
    text: 'The density gives a potential, the potential gives wave functions, and the wave functions give a new density. The loop repeats until nothing changes. The numbers come from the log of a real silicon calculation.' },
  { id: 'mesh', scene: 'MeshAndK', title: 'Does your mesh hit K?',
    text: 'The mesh samples the zone. For graphene it matters whether one of the points is K, where the bands touch. That happens when the number of points is a multiple of 3.' },
  { id: 'ladder', scene: 'Functionals', title: 'LDA, PBE and HSE06',
    text: 'What each functional looks at, what it costs, and what it does to the band gap of silicon. The gaps are the ones computed for this app.' },
  { id: 'force', scene: 'ForcesAndPressure', title: 'Forces and pressure',
    text: 'The force is the slope of the energy when an atom moves. The stress is the slope when the cell changes size. With a low cutoff the energy curve is ragged and tilted, and the pressure is wrong. The curves are GPAW results for silicon and diamond.' },
  { id: 'pressure', scene: 'CellUnderPressure', title: 'MoS₂ under pressure',
    text: 'The cell of bulk MoS₂ from 0 to 20 GPa, and its Brillouin zone. The layers come closer, so the zone gets taller. The cells were relaxed with GPAW; the page <a href="#pressure">Pressure</a> compares them with experiment.' },
  { id: 'bases', scene: 'ThreeWaysToStore', title: 'Three ways to store a wave',
    text: 'The same wave as a sum of plane waves, as values on a grid, and as one or three orbitals on every atom. You see what the cutoff does, why a grid feels where the atoms sit, and how few numbers the orbitals need. The page <a href="#modes">Modes</a> lets you do it yourself.' },
  { id: 'downhill', scene: 'WalkDownhill', title: 'Walking downhill',
    text: 'Five optimisers start at the same point of the same energy surface. BFGS learns the curvature, GPMin draws a map, FIRE rolls. Count how often each one has to ask DFT for the forces. The page <a href="#optimisers">Optimisers</a> has the race with other surfaces.' }
];

export function filmHtml(id) {
  const f = FILMS.find(x => x.id === id);
  return `<div class="film"><video controls playsinline preload="metadata" poster="media/${f.id}.jpg" src="media/${f.id}.mp4" aria-label="${f.title}"></video><h3>${f.title}</h3><p>${f.text}</p></div>`;
}
export const film = id => { const f = FILMS.find(x => x.id === id); return `<div class="film one"><video controls playsinline preload="metadata" poster="media/${f.id}.jpg" src="media/${f.id}.mp4" aria-label="${f.title}"></video></div>`; };

const head = c => `<section class="band stage"><p><a href="#theory">Theory</a></p><h1>${c.name}</h1><p class="lead">${c.lead}</p></section>`;

const CHAPTERS = [
  { id: 'waves', refs: ['bloch1929'], name: 'Why one zone is enough', about: 'Wave vectors, copies of them, and where a band gap comes from. With waves you can drag.',
    lead: 'A crystal lets you ignore almost all wave vectors. The few that are left fill the first Brillouin zone.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><h2>Two wave vectors, one wave</h2>
        <p>Take a row of atoms with spacing a, and a wave that tells each atom how far to move. Now make k larger than π/a. The wave gets shorter, but the atoms do not notice.</p><div id="w1"></div>
        <p>In a formula: atom number n sits at ${m`x = na`}. Add ${m`G = 2\pi/a`} to k, and the wave on that atom becomes</p>
        ${M`e^{i(k+G)\,na} \;=\; e^{ikna}\; e^{i 2\pi n} \;=\; e^{ikna}`}
        <p>because ${m`e^{i2\pi n}`} is one full turn, or two, or three. With numbers for graphene, ${m`a = 2.46`} Å: the zone ends at ${m`\pi/a = 1.28\ \text{Å}^{-1}`}. A wave with ${m`k = 2.00`} lies outside. Subtract ${m`2\pi/a = 2.55`}, and you get ${m`k = -0.55`}, inside the zone and the same on every atom.</p></section>
      <section class="band tint"><h2>The same in a plane</h2>
        <p>A layer has two such steps, the reciprocal vectors b₁ and b₂. Drag k anywhere, then fold it back. The two pictures of the wave differ, the atoms do not.</p><div id="w2"></div>
        <p>The reciprocal vectors are defined by the lattice vectors:</p>
        ${M`\mathbf a_i\cdot\mathbf b_j = \begin{cases}2\pi & i=j\\ 0 & i\neq j\end{cases}`}
        <p>For graphene both b have the length ${m`4\pi/(\sqrt3\,a) = 2.95\ \text{Å}^{-1}`}. The zone holds, for every wave, its copy with the shortest k. From Γ to M it reaches ${m`2.95/2 = 1.47`}, and from Γ to K ${m`4\pi/3a = 1.70\ \text{Å}^{-1}`}.</p></section>
      <section class="band"><h2>Electrons live between the atoms too</h2>
        <p>So is it a trick that works only on the atoms? No. In a crystal the electron wave is a plane wave times a function with the period of the lattice. This is Bloch’s theorem.</p>
        ${M`\psi_{n\mathbf k}(\mathbf r) = e^{i\mathbf k\cdot\mathbf r}\;u_{n\mathbf k}(\mathbf r), \qquad u_{n\mathbf k}(\mathbf r+\mathbf a_i) = u_{n\mathbf k}(\mathbf r)`}
        <p>Write the same wave with ${m`\mathbf k+\mathbf G`} instead:</p>
        ${M`\psi = e^{i(\mathbf k+\mathbf G)\cdot\mathbf r}\,\big[e^{-i\mathbf G\cdot\mathbf r}\,u(\mathbf r)\big]`}
        <p>The bracket has the period of the lattice as well. So k and k + G are two names for the same set of states, and the energies repeat: ${m`E_n(\mathbf k+\mathbf G) = E_n(\mathbf k)`}. One zone holds each state once. What would have been a wave outside the zone comes back as a higher band n.</p>
        <p>That is why a band plot has many bands but only one zone, and why GPAW’s k-mesh never needs to leave it. For silicon it means 29 k-points and 4 filled bands instead of a sum over all of space.</p></section>
      <section class="band tint"><h2>Where the gap comes from</h2>
        <p>At the edge of the zone, k and its copy k − G are equally long, so a free electron has the same energy in both. The smallest potential is enough to mix them.</p><div id="w3"></div>
        <p>The two waves and the potential V that couples them make a 2 × 2 matrix. Its two energies are</p>
        ${M`E_\pm = \frac{\varepsilon_k+\varepsilon_{k-G}}{2} \pm \sqrt{\Big(\frac{\varepsilon_k-\varepsilon_{k-G}}{2}\Big)^2+V^2}, \qquad \varepsilon_k = \frac{\hbar^2k^2}{2m}`}
        <p>By hand, for ${m`a = 3`} Å and ${m`V = 1`} eV, at the edge ${m`k = \pi/3 = 1.047\ \text{Å}^{-1}`}: both free energies are ${m`3.81\times1.047^2 = 4.18`} eV, their difference is zero, and ${m`E_\pm = 4.18 \pm 1.00`} eV. The gap is 2 eV, twice the potential.</p>
        <p>The same square root decides whether any two bands may cross. That is the chapter on <a href="#theory-crossing">crossings</a>.</p></section>
      <section class="band"><h2>As films</h2><div class="films">${filmHtml('waves')}${filmHtml('folding')}</div></section>`;
      const w = await import('./waves.js');
      w.mountChain(root.querySelector('#w1')); w.mountPlane(root.querySelector('#w2')); w.mountGap(root.querySelector('#w3'));
    } },
  { id: 'equations', refs: ['hohenberg1964', 'kohn1965', 'pbe1996', 'bloechl1994'], name: 'The equations, one by one', about: 'What GPAW solves, term by term, and the line of your script that controls each term.',
    lead: 'Six formulas are enough to read a DFT script. Each one here comes with a number and with the line of code that belongs to it.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><h2>Why not solve it exactly?</h2>
        <p>The exact wave function of N electrons depends on all their positions at once. The silicon cell has 8 outer electrons, so that is 24 coordinates. On the small grid that GPAW uses for silicon, 18 points in each direction, the wave function would need</p>
        ${M`18^{24} \approx 1.3\times10^{30}\ \text{numbers.} \qquad \text{The density needs}\ \ 18^3 = 5832.`}
        <p>Hohenberg and Kohn proved in 1964 that the density n(r) of the ground state is enough: it fixes the energy and everything else. That is the idea of density functional theory.</p></section>
      <section class="band tint"><h2>1. One electron at a time</h2>
        <p>Kohn and Sham replaced the interacting electrons by independent ones that move in a common potential and give the same density.</p>
        ${M`\Big[-\frac{\hbar^2}{2m}\nabla^2 + v_\text{ion}(\mathbf r) + v_\text{H}(\mathbf r) + v_\text{xc}(\mathbf r)\Big]\,\psi_{n\mathbf k}(\mathbf r) = \varepsilon_{n\mathbf k}\,\psi_{n\mathbf k}(\mathbf r)`}
        <div class="scroll"><table class="wide lefty"><thead><tr><th>Term</th><th>What it is</th><th>Where you set it</th></tr></thead><tbody>
        ${[['-\\tfrac{\\hbar^2}{2m}\\nabla^2', 'Kinetic energy. It wants smooth waves', '<code>mode=PW(400)</code> sets how sharp a wave can get'],
          ['v_\\text{ion}', 'Attraction of the nuclei and their inner electrons', '<code>atoms</code>, with one data file per element (PAW)'],
          ['v_\\text{H} = e^2\\!\\int\\! \\frac{n(\\mathbf r\')}{|\\mathbf r-\\mathbf r\'|}d^3r\'', 'Repulsion by the average density of all electrons', 'nothing to choose'],
          ['v_\\text{xc} = \\frac{\\delta E_\\text{xc}}{\\delta n}', 'Everything the other terms miss: exchange and correlation', "<code>xc='PBE'</code>"],
          ['\\varepsilon_{n\\mathbf k}', 'The energies you plot as bands', '<code>calc.band_structure()</code>']].map(([t, a, b]) => `<tr><td><span data-tex>${t.replace(/</g, '&lt;')}</span></td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="band"><h2>2. From states to density</h2>
        ${M`n(\mathbf r) = \sum_{\mathbf k} w_{\mathbf k} \sum_n f_{n\mathbf k}\,|\psi_{n\mathbf k}(\mathbf r)|^2, \qquad f = \frac{2}{e^{(\varepsilon_{n\mathbf k}-E_F)/w}+1}`}
        <p>The first sum runs over the k-mesh, <code>kpts={'size': (8, 8, 8), 'gamma': True}</code>. The second runs over bands, and f says how full each state is. With <code>FermiDirac(0.01)</code>, a state 0.05 eV above the Fermi level holds ${m`2/(e^{5}+1) = 0.013`} electrons.</p>
        <p>The potential needs the density, and the density needs the potential. So the calculation goes round until both agree.</p></section>
      <section class="band tint"><h2>3. From waves to a matrix</h2>
        <p>Every state is written as a sum of plane waves. Only waves below the cutoff are used.</p>
        ${M`\psi_{n\mathbf k}(\mathbf r) = \frac{1}{\sqrt V}\sum_{\mathbf G} c_{n\mathbf k}(\mathbf G)\,e^{i(\mathbf k+\mathbf G)\cdot\mathbf r}, \qquad \frac{\hbar^2}{2m}|\mathbf k+\mathbf G|^2 < E_\text{cut}`}
        <p>That turns the differential equation into a matrix, one for each k-point:</p>
        ${M`\sum_{\mathbf G'}\Big[\frac{\hbar^2}{2m}|\mathbf k+\mathbf G|^2\,\delta_{\mathbf G\mathbf G'} + v(\mathbf G-\mathbf G')\Big]\,c(\mathbf G') = \varepsilon\,c(\mathbf G)`}
        <p>The kinetic energy sits on the diagonal, the potential couples waves that differ by ${m`\mathbf G-\mathbf G'`}. About ${m`V k_c^3/6\pi^2`} waves fit under the cutoff: 728 for silicon at 400 eV. <a href="#theory-matrix">Build a small one yourself</a>.</p>
        <p>Near a nucleus the true waves wiggle too fast for this. The PAW method, the P, A and W in GPAW, keeps smooth waves in the sum and adds the wiggles back from tables made for the single atom.</p></section>
      <section class="band"><h2>4. The energy</h2>
        ${M`E[n] = E_\text{kin} + E_\text{electrostatic} + E_\text{xc}[n]`}
        <p>For silicon, counted from free atoms: ${m`15.52 - 13.63 - 12.66 - 0.02 = -10.79`} eV. The parts are large and cancel, so an error of a tenth of a percent in one of them is 15 meV in the sum. This is the reason for convergence tests.</p></section>
      <section class="band tint"><h2>5. Forces: how the energy changes when an atom moves</h2>
        ${M`\mathbf F_a = -\frac{\partial E}{\partial \mathbf R_a}, \qquad E(x) \approx E_0 + \tfrac12 K x^2 \;\Rightarrow\; F = -Kx`}
        <p>One silicon atom that is pushed 0.05 Å out of place feels a force of 0.63 eV/Å. <code>fmax=0.01</code> in a relaxation means: stop when no force is larger than 0.01 eV/Å.</p></section>
      <section class="band"><h2>6. Stress: how the energy changes when the cell does</h2>
        ${M`\sigma_{ij} = \frac1V\frac{\partial E}{\partial\epsilon_{ij}}, \qquad p = -\frac{\sigma_{xx}+\sigma_{yy}+\sigma_{zz}}{3} = -\frac{\partial E}{\partial V}`}
        <p>The unit is eV/Å³, and 1 eV/Å³ is 160.2 GPa. In a relaxation under pressure, ASE treats the cell like extra atoms. The “force” on it is</p>
        ${M`F_\text{cell} = -\frac{V}{N}\,(\sigma + p_\text{outside})`}
        <p>with N the number of atoms. For bulk MoS₂, ${m`V/N = 106.8/6 = 17.8`} Å³. A limit of ${m`f_\text{max} = 0.01`} eV/Å then allows an error of ${m`0.01/17.8 = 0.00056`} eV/Å³, which is 0.09 GPa. If you want to know the pressure to 0.02 GPa, you need <code>fmax=0.002</code>. What this does to a real crystal is on the <a href="#pressure">Pressure</a> page.</p></section>`;
    } },
  { id: 'silicon', refs: ['gpaw2024', 'monkhorst1976', 'pbe1996'], name: 'One calculation, with all its numbers', about: 'The process flow of a silicon calculation. Every step with its formula and the value from the log.',
    lead: 'From the lattice constant to the band gap in eleven steps. The numbers on the right are from the log file of a finished GPAW run.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><p>Go through the steps in order, or tap the one you want. The four steps with the orange line repeat until the density stops changing.</p><div id="flow"></div></section>
      <section class="band tint"><h2>The loop as a film</h2>${film('scf')}</section>`;
      await (await import('./flow.js')).mountFlow(root.querySelector('#flow'));
    } },
  { id: 'matrix', refs: ['cohen1966', 'numpy2020'], name: 'A band program you can read', about: 'Silicon’s bands from three numbers, computed in your browser. See the matrix, change the cutoff, switch the potential off.',
    lead: 'GPAW is large, but the core of a band calculation is small: fill a matrix, find its eigenvalues, go to the next k-point. This page does exactly that for silicon while you watch.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><h2>What goes in</h2>
        <p>GPAW gets the potential from the density, in the loop. Here the potential is given. Marvin Cohen and Thomas Bergstresser found in 1966 that three numbers describe silicon well. They are the strengths of the potential for the three shortest differences ${m`\mathbf G-\mathbf G'`} that matter.</p>
        <table style="max-width:460px"><thead><tr><th>${m`|\mathbf G-\mathbf G'|^2`} in ${m`(2\pi/a)^2`}</th><th>Potential</th></tr></thead><tbody><tr><td>3</td><td>−0.21 Ry = −2.86 eV</td></tr><tr><td>8</td><td>0.04 Ry = 0.54 eV</td></tr><tr><td>11</td><td>0.08 Ry = 1.09 eV</td></tr></tbody></table>
        <p>The two atoms of the cell, one eighth of the cube diagonal to either side of the middle, add a factor:</p>
        ${M`v(\mathbf G-\mathbf G') = V_{|\mathbf G-\mathbf G'|^2}\;\cos\!\Big[\frac{\pi}{4}(h+k+l)\Big], \qquad \mathbf G-\mathbf G' = \frac{2\pi}{a}(h,k,l)`}</section>
      <section class="band tint"><h2>What comes out</h2><div id="mx"></div></section>
      <section class="band"><h2>The same in Python</h2><p>It needs only NumPy. Tap a line to see what it does. The numbers agree with the plot above.</p><div id="code"></div></section>`;
      const cv = new CodeView(root.querySelector('#code')), { HAND } = await import('./codegen.js');
      cv.set('silicon_by_hand.py', HAND);
      await (await import('./matrix.js')).mountMatrix(root.querySelector('#mx'));
    } },
  { id: 'graphene', refs: ['castroneto2009'], name: 'Graphene by hand', about: 'Three arrows explain why the bands touch at K, and why a mesh has to hit that point.',
    lead: 'The two bands of graphene that matter fit on one line of algebra. The point K falls out of it, and so does the speed of the electrons.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><h2>Two atoms, three neighbours</h2>
        <p>Take one orbital per carbon atom, the p orbital that sticks out of the sheet. An electron can hop from an atom to its three neighbours, and each hop is worth an energy t. The neighbours all belong to the other kind of site, so the cell gives a 2 × 2 matrix:</p>
        ${M`H(\mathbf k) = \begin{pmatrix} m & -t\,f(\mathbf k)\\ -t\,f(\mathbf k)^* & -m\end{pmatrix}, \qquad f(\mathbf k) = 1 + e^{i\mathbf k\cdot\mathbf a_1} + e^{-i\mathbf k\cdot\mathbf a_2}`}
        <p>f adds up one arrow for each neighbour. Its length gives the energies:</p>
        ${M`E_\pm(\mathbf k) = \pm\sqrt{m^2 + t^2\,|f(\mathbf k)|^2}`}
        <p>In graphene both atoms are carbon, so ${m`m = 0`}. In h-BN they differ, and m is half the difference of their energies.</p></section>
      <section class="band tint"><h2>Follow the arrows</h2><div id="hc"></div>
        <p class="small mut">The wide pale lines are the PBE bands from GPAW. t = 2.56 eV is chosen so that the slope at K agrees. The filled band fits well. The empty one lies lower in PBE, because the model leaves out that neighbouring orbitals overlap.</p></section>
      <section class="band"><h2>By hand at three points</h2>
        <div class="scroll"><table class="wide lefty"><thead><tr><th>Point</th><th>Angles of the arrows</th><th>Sum f</th><th>Energies</th></tr></thead><tbody>
        <tr><td>Γ = (0, 0)</td><td>0°, 0°, 0°</td><td>${m`1+1+1 = 3`}</td><td>±7.68 eV</td></tr>
        <tr><td>M = (½, 0)</td><td>0°, 180°, 0°</td><td>${m`1-1+1 = 1`}</td><td>±2.56 eV</td></tr>
        <tr><td>K = (⅓, ⅓)</td><td>0°, 120°, −120°</td><td>${m`1-\tfrac12-\tfrac12 = 0`}</td><td>0</td></tr></tbody></table></div>
        <p>Only at K, and at its copies in the other corners, do three equal arrows cancel. So the bands touch at single points and nowhere else. That is why a mesh that misses K finds a gap that is not there. <a href="#convergence">See it with real data</a></p></section>
      <section class="band tint"><h2>The speed of the electrons</h2>
        <p>Move away from K by a small step q. The triangle opens a little, and the energy grows in proportion:</p>
        ${M`E \approx \pm\,\frac{\sqrt3}{2}\,a\,t\;q = \pm\,\hbar v\,q`}
        ${M`\hbar v = 0.866\times 2.46\ \text{Å}\times 2.56\ \text{eV} = 5.45\ \text{eV Å} \qquad v = \frac{5.45\ \text{eV Å}}{6.58\times10^{-16}\ \text{eV s}} = 0.83\times10^{6}\ \text{m/s}`}
        <p>A straight line instead of a parabola: every electron near K has the same speed, about 1/360 of the speed of light. Experiments find about 1 × 10⁶ m/s, and HSE06 gives that too.</p></section>
      <section class="band"><h2>Why the touching point is safe</h2>
        <p>Stretch the sheet a little, or change t for one bond by 10 %. The three arrows get different lengths, but three arrows can still close to a triangle. The touching point moves, and the gap stays zero. Only a difference between the two atoms opens it. The chapter on <a href="#theory-crossing">crossings</a> explains when you can count on this.</p>${film('path')}</section>`;
      await (await import('./honeycomb.js')).mountHoneycomb(root.querySelector('#hc'));
    } },
  { id: 'crossing', refs: ['neumann1929'], name: 'When bands cross, and when they avoid each other', about: 'The von Neumann–Wigner non-crossing rule, with a model to play with and real bands of graphene, h-BN and MoS₂.',
    lead: 'In some places two bands run through each other. In others they come close and turn away. John von Neumann and Eugene Wigner explained the difference in 1929.',
    async show(root) {
      root.innerHTML = head(this) + `
      <section class="band"><h2>Two levels in one matrix</h2>
        <p>Look at two states with energies ε₁ and ε₂ that lie close together, far from all others. The part of the Hamiltonian that matters is a 2 × 2 matrix. The coupling v says how strongly the crystal mixes the two states.</p>
        ${M`H = \begin{pmatrix}\varepsilon_1 & v\\ v^* & \varepsilon_2\end{pmatrix}, \qquad E_\pm = \frac{\varepsilon_1+\varepsilon_2}{2} \pm \sqrt{\Delta^2 + |v|^2}, \qquad \Delta = \frac{\varepsilon_1-\varepsilon_2}{2}`}
        <p>The levels meet only if the square root is zero. A sum of squares is zero only if every part is. So <b>Δ = 0 is not enough: v has to be zero at the same place.</b></p>
        <p>With numbers: ${m`\varepsilon_1 = 1.30`}, ${m`\varepsilon_2 = 0.70`}, ${m`v = 0.40`} eV. Then ${m`\Delta = 0.30`}, the root is ${m`\sqrt{0.09+0.16} = 0.50`}, and the levels lie at 1.50 and 0.50 eV. Move ε₁ down until ${m`\Delta = 0`}: they are still ${m`2v = 0.80`} eV apart.</p></section>
      <section class="band tint"><h2>Try to make them cross</h2>
        <p>The picture with the circles is a map. Each place on it is one matrix, and the levels meet only at the white point in the middle. Walking along a band path is a line through this map. Try to hit the point.</p><div id="x1"></div></section>
      <section class="band"><h2>Symmetry can do it for you</h2>
        <p>Suppose the crystal has a mirror plane, and one state keeps its sign in the mirror while the other changes it. The mirror S does not change H. Then</p>
        ${M`\langle 1|H|2\rangle = \langle 1|S^\dagger H S|2\rangle = (+1)(-1)\,\langle 1|H|2\rangle = -\langle 1|H|2\rangle \qquad \Rightarrow\quad v = 0`}
        <p>A number that equals its own negative is zero. Along the whole path v stays zero without any tuning, only Δ is left, and one knob is enough to make the levels cross. That is the rule:</p>
        <p class="verdict"><b>States of different symmetry may cross. States of the same symmetry avoid each other.</b>If two bands of the same symmetry do touch, something was tuned, or a further symmetry holds them together.</p></section>
      <section class="band tint"><h2>Real bands</h2><p>Graphene shows both cases. Its σ bands come from orbitals in the sheet, its π bands from the orbitals that stick out of it. Mirror the sheet in its own plane: σ stays, π changes sign.</p><div id="x2"></div></section>
      <section class="band"><h2>Count the knobs</h2>
        <p>Von Neumann and Wigner asked how many numbers must be tuned to make two levels of the same symmetry meet. Count the real numbers in the matrix. If the two levels are equal, the matrix is just one energy times the unit matrix, and only one number is left.</p>
        <div class="scroll"><table class="wide lefty"><thead><tr><th>Matrix</th><th>When</th><th>Numbers in it</th><th>To be tuned</th></tr></thead><tbody>
        <tr><td>v is real</td><td>the crystal has a centre of inversion and no magnetism, spin–orbit left out: graphene, silicon</td><td>3: ε₁, ε₂, v</td><td>3 − 1 = 2</td></tr>
        <tr><td>v is complex</td><td>no centre of inversion: h-BN, one layer of MoS₂</td><td>4: ε₁, ε₂, Re v, Im v</td><td>4 − 1 = 3</td></tr></tbody></table></div>
        <p>The components of k are your knobs. Along a line you have one, in a layer two, in a crystal three.</p>
        <div class="scroll"><table class="wide lefty"><thead><tr><th></th><th>On a line: 1 knob</th><th>In a layer: 2 knobs</th><th>In a crystal: 3 knobs</th></tr></thead><tbody>
        <tr><td>v real, 2 needed</td><td>they avoid each other</td><td><b>touch at points</b>, like graphene at K</td><td>touch along lines</td></tr>
        <tr><td>v complex, 3 needed</td><td>they avoid each other</td><td>a gap, like h-BN at K</td><td><b>touch at points</b>, called Weyl points</td></tr></tbody></table></div>
        <p>So graphene’s touching point is no accident. Two knobs, ${m`k_x`} and ${m`k_y`}, are just enough for two conditions. A small change of the crystal moves the point but cannot remove it, as long as the two atoms stay equal. Near K the matrix is</p>
        ${M`H = \begin{pmatrix} m & \hbar v(q_x - i q_y)\\ \hbar v(q_x + i q_y) & -m\end{pmatrix}, \qquad E_\pm = \pm\sqrt{(\hbar v q)^2 + m^2}`}
        <p>With equal atoms ${m`m = 0`}. In h-BN there is a third term, no knob is left for it, and the gap is ${m`2m = 4.7`} eV in PBE.</p></section>
      <section class="band tint" id="xp" hidden></section>
      <section class="band"><h2>What this means for your own band plot</h2>
        <ul class="gapped"><li><b>Is it a crossing or a small gap?</b> Put more k-points around the place. A crossing stays sharp. An avoided one turns round, over a distance in k of about v divided by the slope of the bands.</li>
        <li><b>The line numbers do not follow the states.</b> GPAW sorts the energies at each k-point. After a crossing, band 4 is the state that was band 5 before. A plot that colours bands by number shows a kink that is not there.</li>
        <li><b>Test the symmetry.</b> Mirror the wave function and compare it with itself. +1 means even, −1 means odd. The script below does it for graphene.</li>
        <li><b>Or break it on purpose.</b> Move one atom a little. If a gap opens, a symmetry had protected the crossing.</li>
        <li><b>Spin–orbit coupling mixes more.</b> It lets states of different orbital symmetry talk to each other, so many crossings of a PBE plot get a small gap once it is switched on.</li></ul><div id="code" style="margin-top:22px"></div></section>
      <section class="band tint"><h2>As a film</h2>${film('crossing')}</section>`;
      const x = await import('./crossing.js');
      x.mountTwoLevel(root.querySelector('#x1'));
      new CodeView(root.querySelector('#code')).set('mirror_check.py', (await import('./codegen.js')).MIRROR);
      await Promise.all([x.mountSigmaPi(root.querySelector('#x2')), x.mountPressureLevels(root.querySelector('#xp'))]);
    } }
];

export async function showTheory(root, id) {
  const i = CHAPTERS.findIndex(c => c.id === id);
  if (i >= 0) {
    await CHAPTERS[i].show(root);
    const next = CHAPTERS[i + 1];
    const more = id === 'crossing' ? '. To read on: L. N. Trefethen, <a href="https://people.maths.ox.ac.uk/trefethen/repulsion.pdf">Eigenvalue Repulsion</a> (2026), and A. P. Schnyder, <a href="https://cond-mat.de/events/correl20/manuscripts/schnyder.pdf">Topological Semimetals</a> (2020)' : '';
    root.insertAdjacentHTML('beforeend', `<section class="band"><p class="small mut">Sources: ${CHAPTERS[i].refs.map(cite).join('; ')}${more}. All works are on the page <a href="#sources">Sources</a>.</p></section>
      <section class="band stage"><div class="row" style="justify-content:space-between"><a href="#theory">All chapters and films</a>${next ? `<a class="btn" href="#theory-${next.id}">Next: ${next.name}</a>` : ''}</div></section>`);
    await typeset(root);
    return;
  }
  root.innerHTML = `
  <section class="band stage"><h1>Theory</h1>
  <p class="lead">Six chapters with formulas, real numbers and things to drag, and ${['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][FILMS.length]} short films.</p></section>
  <section class="band"><ul class="levels chapters">${CHAPTERS.map(c => `<li><a href="#theory-${c.id}"><div><h3>${c.name}</h3><p>${c.about}</p></div><span class="st">Read</span></a></li>`).join('')}</ul></section>
  <section class="band tint"><h2>Films</h2><p>Each takes about a minute or less. They have no sound, so you can pause and read.</p><div class="films">${FILMS.map(f => filmHtml(f.id)).join('')}</div></section>
  <section class="band"><h2>Change the films or make your own</h2>
  <p>They are written in Python with <a href="https://www.manim.community/">Manim</a>. Each one is a class in <code>animations/scenes.py</code>, and the ones that show bands read the same data files as this app. To render one:</p>
  <div class="codebox"><div class="lines"><span class="ln">pip install manim</span><span class="ln">manim -qh animations/scenes.py BrillouinZone</span></div></div>
  <p class="small mut">Scenes: ${FILMS.map(f => f.scene).join(', ')}.</p></section>`;
}
