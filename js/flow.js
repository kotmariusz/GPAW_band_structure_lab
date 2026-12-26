// One silicon calculation from the input to the gap: every step with its formula and its real numbers.
// The numbers come from the log of a finished GPAW run (data/silicon.json).
import { load } from './store.js';
import { highlight } from './python.js';
import { m, M, typeset } from './math.js';

const neg = s => String(s).replace(/-/g, '−');
const sci = p => { const e = Math.floor(p), f = 10 ** (p - e); return `${f.toFixed(1)} × 10${String(e).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; };

/** The steps. Each returns what the panel shows, given the numbers d of the run. */
const STEPS = [
  { id: 'cell', name: 'Cell', fig: d => `${d.volume.toFixed(2)} Å³`, code: "atoms = bulk('Si', 'diamond', a=5.431)",
    html: d => `<p>Silicon repeats a small cell with 2 atoms. Its volume is a quarter of the cube that has the side a.</p>
      ${M`V = \frac{a^3}{4} = \frac{(5.431\ \text{Å})^3}{4} = 40.05\ \text{Å}^3`}
      <p>Each atom brings 4 outer electrons, so the cell holds 8. Every band takes 2 electrons per cell, one for each spin. That makes ${m`8/2 = 4`} filled bands, and the gap will be between band 4 and band 5.</p>` },
  { id: 'pw', name: 'Plane waves', fig: d => `${d.npw}`, code: 'mode=PW(400)',
    html: d => `<p>The wave functions are sums of plane waves. The cutoff decides which ones are in: those with a kinetic energy below 400 eV.</p>
      ${M`\frac{\hbar^2 k_c^2}{2m} = 400\ \text{eV} \;\Rightarrow\; k_c = \sqrt{\frac{400}{3.810}} = 10.25\ \text{Å}^{-1}`}
      <p>They fill a sphere of radius ${m`k_c`}. Each wave takes up ${m`(2\pi)^3/V`} of it, so their number is about</p>
      ${M`N \approx \frac{V k_c^3}{6\pi^2} = \frac{40.05 \times 1076}{59.2} = 728`}
      <p>GPAW counted between 716 and ${d.npw}, depending on the k-point. Doubling the cutoff would give ${m`2^{3/2} = 2.8`} times as many.</p>` },
  { id: 'mesh', name: 'k-points', fig: d => `${d.nibz} of ${d.k ** 3}`, code: "kpts={'size': (8, 8, 8), 'gamma': True}",
    html: d => `<p>The density is an average over the whole zone. The mesh takes ${m`8^3 = 512`} samples of it. The crystal has ${d.symmetries} symmetry operations, and together with ${m`E(\mathbf k) = E(-\mathbf k)`} they leave ${d.nibz} points that differ.</p>
      ${M`\frac{V}{(2\pi)^3}\int_\text{zone}\! f(\mathbf k)\,d^3k \;\approx\; \sum_{i=1}^{29} w_i\, f(\mathbf k_i), \qquad \sum_i w_i = 1`}
      <p>Γ has one copy in the mesh, so its weight is ${m`1/512 = 0.00195`}. A point without any symmetry has 48 copies and counts 48 times as much.</p>` },
  { id: 'guess', name: 'First density', fig: () => '8 electrons', code: 'atoms.get_potential_energy()',
    html: d => `<p>Asking for the energy starts the work. Nobody knows the density yet, so GPAW adds up the densities of two free silicon atoms. That is already close: the crystal differs from its atoms only in the bonds.</p>
      ${M`n_0(\mathbf r) = \sum_{a} n_a^\text{atom}(|\mathbf r - \mathbf R_a|)`}
      <p>The density lives on a grid of ${m`18 \times 18 \times 18 = 5832`} points, 0.21 Å apart along each cell vector.</p>` },
  { id: 'pot', loop: 1, name: 'Density gives potential', fig: () => 'n → v',
    html: () => `<p>Each electron feels the nuclei, the repulsion of all electrons together, and a correction for exchange and correlation.</p>
      ${M`v(\mathbf r) = v_\text{ion}(\mathbf r) + e^2\!\int\!\frac{n(\mathbf r')}{|\mathbf r-\mathbf r'|}\,d^3r' + v_\text{xc}[n](\mathbf r)`}
      <p>With plane waves the integral is easy: every ripple of the density gives a ripple of the potential.</p>
      ${M`v_\text{H}(\mathbf G) = \frac{4\pi e^2}{G^2}\, n(\mathbf G)`}
      <p>With numbers: the shortest G of silicon, (1 1 1), has length ${m`2\pi\sqrt3/a = 2.004\ \text{Å}^{-1}`}. A density ripple of 0.01 electrons/Å³ then gives ${m`181 / 4.015 \times 0.01 = 0.45`} eV.</p>` },
  { id: 'eig', loop: 1, name: 'Potential gives states', fig: d => `${d.nibz} matrices`,
    html: d => `<p>At each of the ${d.nibz} k-points, GPAW looks for the lowest energies of a matrix with ${d.npw} rows. It never writes the whole matrix down. It improves 8 trial states round by round.</p>
      ${M`\sum_{\mathbf G'}\Big[\tfrac{\hbar^2}{2m}|\mathbf k+\mathbf G|^2\delta_{\mathbf G\mathbf G'} + v(\mathbf G-\mathbf G')\Big]\,c_{\mathbf G'} = \varepsilon\,c_{\mathbf G}`}
      <p>At Γ the final energies are ${d.gamma.slice(0, 4).map(e => neg(e.toFixed(2))).join(', ')} eV for the filled states and ${d.gamma.slice(4).map(e => neg(e.toFixed(2))).join(', ')} eV for the empty ones. You can build a small version of this matrix <a href="#theory-matrix">here</a>.</p>` },
  { id: 'fill', loop: 1, name: 'Fill the states', fig: d => `E_F = ${d.ef.toFixed(2)} eV`.replace('E_F', 'E<sub>F</sub>'), code: 'occupations=FermiDirac(0.01)',
    html: d => `<p>The 8 electrons go into the lowest states. The Fermi level is moved until the count is right.</p>
      ${M`f(\varepsilon) = \frac{2}{e^{(\varepsilon-E_F)/w}+1}, \qquad \sum_{\mathbf k} w_{\mathbf k}\sum_n f(\varepsilon_{n\mathbf k}) = 8`}
      <p>With ${m`w = 0.01`} eV, the top of the filled bands at ${d.vbm.toFixed(2)} eV lies ${((d.ef - d.vbm) * 100).toFixed(0)} widths below ${m`E_F`}, so ${m`f = 1.99999998`}. In a metal the bands cross ${m`E_F`}, and the smearing matters.</p>` },
  { id: 'mix', loop: 1, name: 'States give a new density', fig: () => '10 rounds', code: "convergence={'density': 1e-6}",
    html: d => `<p>The filled states add up to a new density. It is not the one we started from, so the loop runs again. Taking the new density as it is can overshoot, so only a part of the change goes in.</p>
      ${M`n_\text{out}(\mathbf r) = \sum_{\mathbf k} w_{\mathbf k}\sum_n f_{n\mathbf k}|\psi_{n\mathbf k}(\mathbf r)|^2, \qquad n_\text{next} = n_\text{in} + \alpha\,(n_\text{out}-n_\text{in})`}
      <div class="scroll"><table><thead><tr><th>Round</th><th>Energy (eV)</th><th>Change</th><th style="width:34%"></th></tr></thead><tbody>${d.scf.map(([i, e, r]) => `<tr><td>${i}</td><td>${neg(e.toFixed(6))}</td><td class="nb">${r == null ? '' : sci(r)}</td><td><i class="meter" style="width:${r == null ? 100 : Math.max(2, 100 + r / 7 * 100)}%"></i></td></tr>`).join('')}</tbody></table></div>
      <p class="small mut">Change in electrons per valence electron. The loop stops below 10⁻⁶. The energy settles long before the density does, which is why forces need the tighter limit.</p>` },
  { id: 'energy', name: 'Energy', fig: d => `${neg(d.energy['Free energy'].toFixed(3))} eV`, code: 'energy = atoms.get_potential_energy()',
    html: d => {
      const e = d.energy, rows = [['Kinetic energy', e.Kinetic], ['Electrostatic energy, all charges', e.Coulomb], ['Exchange and correlation', e.Xc], ['A small PAW term (“Zero” in the log)', e.Zero]];
      return `<p>The log splits the energy into parts. All of them are counted from free atoms, as GPAW does by default.</p>
      <table><tbody>${rows.map(([n, v]) => `<tr><td>${n}</td><td>${neg(v.toFixed(3))} eV</td></tr>`).join('')}<tr><th>Sum</th><th>${neg(rows.reduce((s, r) => s + r[1], 0).toFixed(3))} eV</th></tr></tbody></table>
      <p>Parts of 15 eV cancel down to −10.8 eV, and we often care about 0.001 eV. That is why the settings must be converged, and why only differences between runs with the same settings mean anything. Per atom this is −5.39 eV. It is not yet the cohesive energy, because the reference atoms are kept round and without spin.</p>`;
    } },
  { id: 'bands', name: 'Bands', fig: () => 'at any k', code: "bs = calc.fixed_density(kpts={'path': 'LGXWKG', 'npoints': 120})",
    html: d => `<p>Now the density is known, so the potential is too. For the band plot, only the step “potential gives states” is repeated, at the k-points of the path. No loop is needed, and no k-point has to know about the others.</p>
      <table><thead><tr><th>State</th><th>Energy</th></tr></thead><tbody><tr><td>Bottom of the filled bands, at Γ</td><td>${neg(d.gamma[0].toFixed(3))} eV</td></tr><tr><td>Top of the filled bands, at Γ</td><td>${d.vbm.toFixed(3)} eV</td></tr><tr><td>Bottom of the empty bands, 85 % of the way to X</td><td>${d.cbm.toFixed(3)} eV</td></tr></tbody></table>
      <p>These energies have no fixed zero in an infinite crystal. Plots shift them so that the top of the filled bands, or the Fermi level, is at 0.</p>` },
  { id: 'gap', name: 'Gap', fig: d => `${(d.cbm - d.vbm).toFixed(2)} eV`,
    html: d => `${M`E_g = ${d.cbm.toFixed(3)} - ${d.vbm.toFixed(3)} = ${(d.cbm - d.vbm).toFixed(3)}\ \text{eV}`}
      <p>The measured gap is ${d.exp} eV. Nothing went wrong: every setting is converged. The missing half comes from the functional. PBE gaps are too small for most semiconductors and insulators. HSE06 on the same states gives ${d.hse.toFixed(2)} eV.</p>
      <p>So there are two kinds of error. Cutoff, k-mesh and density are errors you can make as small as you like. The functional is a choice, and no setting repairs it. <a href="#functionals">What each functional does</a></p>` }
];

export async function mountFlow(host) {
  const d = await load('silicon');
  let at = 0;
  host.classList.add('flow');
  host.innerHTML = STEPS.map((s, i) => `<button data-i="${i}" class="${s.loop ? 'loop' : ''}${s.loop && !STEPS[i - 1].loop ? ' first' : ''}${s.loop && !STEPS[i + 1].loop ? ' last' : ''}" aria-expanded="false"><span>${s.name}</span><b>${s.fig(d)}</b></button>`).join('') + '<div class="det"></div>';
  const det = host.querySelector('.det'), buttons = [...host.querySelectorAll('button')];
  const show = (i, move) => {
    at = i;
    const s = STEPS[i];
    buttons.forEach((b, j) => b.setAttribute('aria-expanded', j === i));
    buttons[i].after(det);
    det.innerHTML = `<h3>${s.name}</h3>${s.code ? `<p class="codeline"><code>${highlight(s.code)}</code></p>` : ''}${s.html(d)}<div class="row">${i ? '<button class="btn quiet" data-go="-1">Back</button>' : ''}${i < STEPS.length - 1 ? `<button class="btn" data-go="1">Next: ${STEPS[i + 1].name.toLowerCase()}</button>` : ''}</div>`;
    det.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => show(at + +b.dataset.go, true); });
    typeset(det);
    if (move && buttons[i].getBoundingClientRect().top < 60) buttons[i].scrollIntoView({ block: 'start' });
  };
  buttons.forEach((b, i) => { b.onclick = () => show(i); });
  show(0);
}
