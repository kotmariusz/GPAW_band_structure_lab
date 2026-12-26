// A band program small enough to read: silicon in plane waves, with a potential made of three numbers.
// Cohen and Bergstresser, Physical Review 141, 789 (1966).
import { load } from './store.js';
import { eigenvalues } from './eigen.js';
import { reciprocal, toCart } from './lattice.js';
import { parsePath, joinPath, pathGap } from './bands.js';
import { BandPlot } from './bandplot.js';
import { greek } from './view3d.js';

const RY = 13.6057, A = 5.431, STEP = 2 * Math.PI / A;
const UNIT = 3.80998 * STEP ** 2;                  // hbar^2/2m (2 pi/a)^2 in eV
export const FORM = { 3: -.21 * RY, 8: .04 * RY, 11: .08 * RY };

const G = [];                                      // the reciprocal lattice of an fcc crystal: all even or all odd
for (let h = -7; h < 8; h++) for (let k = -7; k < 8; k++) for (let l = -7; l < 8; l++) if ((h - k) % 2 === 0 && (k - l) % 2 === 0) G.push([h, k, l]);

/** Plane waves with a kinetic energy below ecut, lowest first. k in units of 2 pi/a. */
export const planeWaves = (k, ecut) => G.map(g => ({ g, e: UNIT * ((k[0] + g[0]) ** 2 + (k[1] + g[1]) ** 2 + (k[2] + g[2]) ** 2) }))
  .filter(p => p.e < ecut).sort((a, b) => a.e - b.e);

/** The potential that couples two plane waves. */
export function coupling(a, b) {
  const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return { d, n, form: FORM[n] || 0, v: FORM[n] ? FORM[n] * Math.cos(Math.PI / 4 * (d[0] + d[1] + d[2])) : 0 };
}

export function hamiltonian(k, ecut, strength = 1) {
  const pw = planeWaves(k, ecut), n = pw.length, H = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    H[i * n + i] = pw[i].e;
    for (let j = 0; j < i; j++) H[i * n + j] = H[j * n + i] = strength * coupling(pw[i].g, pw[j].g).v;
  }
  return { pw, n, H };
}

/** The lowest energies at k, in eV. */
export function solve(k, ecut, strength = 1, count = 8) {
  const { n, H } = hamiltonian(k, ecut, strength);
  return Array.from(eigenvalues(H, n).slice(0, count));
}

const signed = (x, n = 2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n).replace('-', '−');
const hkl = g => `(${g.map(x => String(x).replace('-', '−')).join(' ')})`;

export async function mountMatrix(host) {
  const [mats, bands] = await Promise.all([load('materials'), load('bands_si')]);
  const mat = mats.find(m => m.id === 'si'), rec = reciprocal(mat.cell), path = parsePath('LGXU,KG');
  const joined = joinPath(bands, mat.special, path), ks = joined.k.map(k => toCart(k, rec).map(x => x / STEP)), nk = bands.sets.PBE.eps.length;
  let ecut = 60, strength = 1, at = joined.leg.findIndex(l => l[1] === 'G' && l[2] === 1), pick = null, job = 0;
  host.innerHTML = `<div class="box"><div class="half"><label class="f"><span>Cutoff = <output data-e></output></span><input data-er type="range" min="30" max="150" step="5" value="60"></label>
      <label class="f"><span>Strength of the potential = <output data-s></output></span><input data-sr type="range" min="0" max="100" step="5" value="100"></label></div></div>
    <div class="split" style="margin-top:22px"><div class="stack-s"><div class="legend"><span><i class="swatch" style="background:var(--xc-model)"></i>This small program</span><span><i class="swatch" style="background:var(--xc-PBE)"></i>GPAW, PBE</span></div><div data-p></div>
      <p class="small mut">Drag along the plot to choose the k-point whose matrix you see.</p></div>
    <div class="box"><h3></h3><canvas style="height:auto;aspect-ratio:1;cursor:crosshair" tabindex="0" role="img"></canvas><p class="small" data-c aria-live="polite" style="min-height:4.5em"></p></div></div>
    <div class="nums" style="margin-top:18px"></div><p class="say" style="margin-top:12px" aria-live="polite"></p>`;
  const $ = s => host.querySelector(s), canvas = $('canvas');
  const plot = new BandPlot($('[data-p]'), { height: 380, onMove: (k, m) => { if (m != null) { at = m; pick = null; matrix(); } } });
  let ham = null;

  function matrix() {
    ham = hamiltonian(ks[at], ecut, strength);
    const [a, b, t] = joined.leg[at], { n, H, pw } = ham;
    $('.box h3').textContent = `The matrix at ${t < 1e-6 ? greek(a) : t > 1 - 1e-6 ? greek(b) : `${Math.round(t * 100)} % of ${greek(a)}–${greek(b)}`}: ${n} × ${n}`;
    const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!size) return;
    canvas.width = canvas.height = size;
    canvas.setAttribute('aria-label', `Matrix of ${n} plane waves`);
    const g = canvas.getContext('2d'), s = size / n;
    g.fillStyle = '#003a43'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = H[i * n + j];
      if (i === j) g.fillStyle = `rgba(255,255,255,${.25 + .75 * v / ecut})`;
      else if (v) g.fillStyle = v > 0 ? `rgba(255,125,92,${Math.min(1, .3 + v / 2.4)})` : `rgba(111,211,224,${Math.min(1, .3 - v / 2.4)})`;
      else continue;
      g.fillRect(j * s, i * s, Math.max(1, s - .6), Math.max(1, s - .6));
    }
    if (pick) { g.strokeStyle = '#ffcf45'; g.lineWidth = Math.max(2, size / 160); g.strokeRect(pick[1] * s, pick[0] * s, s, s); }
    const c = $('[data-c]');
    if (!pick) { c.innerHTML = 'White: kinetic energy of each plane wave, growing down the diagonal. Orange and blue: pairs of waves that the potential mixes. Dark: nothing. Tap a square to see its number.'; return; }
    const [i, j] = pick, q = coupling(pw[i].g, pw[j].g);
    c.innerHTML = i === j ? `Plane wave G = ${hkl(pw[i].g)}: kinetic energy ℏ²|k + G|²/2m = <b>${pw[i].e.toFixed(2)} eV</b>.`
      : `G = ${hkl(pw[i].g)} and G′ = ${hkl(pw[j].g)} differ by ${hkl(q.d)}, length² ${q.n}. ` + (q.form ? `The potential gives ${signed(q.form)} eV × ${signed(q.form ? q.v / q.form : 0)} (from the two atoms) = <b>${signed(strength * q.v)} eV</b>.` : 'The potential has no part with this difference, so the entry is <b>0</b>.');
  }

  function run() {                                 // all k-points, a few per frame
    const mine = ++job, eps = Array.from({ length: nk }, () => new Array(8).fill(0));
    let i = 0;
    const step = () => {
      if (mine !== job || !host.isConnected) return;
      const stop = performance.now() + 14;
      while (i < ks.length && performance.now() < stop) { eps[joined.idx[i]] = solve(ks[i], ecut, strength); i++; }
      if (i < ks.length) { requestAnimationFrame(step); return; }
      const top = solve([0, 0, 0], ecut, strength)[3];
      for (const m of joined.idx) eps[m] = eps[m].map(e => e - top);
      const set = { nv: 4, eps }, g = pathGap(set, joined);
      plot.set({ mat, data: { segs: bands.segs, sets: { model: set, PBE: bands.sets.PBE } }, path, xcs: ['model', 'PBE'], window: [-13, 8], gap: false, label: x => x });
      plot.cursor(at);
      plot.tip.hidden = true;                      // it would cover the bands; it comes back with the pointer
      const waves = planeWaves([0, 0, 0], ecut).length;
      $('.nums').innerHTML = [[waves, 'plane waves at Γ'], [g.gap > .02 ? `${g.gap.toFixed(2)} eV` : 'none', 'gap of this model'], [`${bands.sets.PBE.gap.toFixed(2)} eV`, 'gap from GPAW with PBE'], ['1.17 eV', 'measured']].map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');
      $('.say').textContent = strength < .02 ? 'Without a potential these are free electrons: one parabola, folded into the zone. The crossings are all still there.'
        : strength < .98 ? 'The potential is only partly switched on. Watch gaps open where the folded parabolas used to cross.'
          : ecut < 40 ? 'With so few plane waves the bands are too high and have the wrong shape. Raise the cutoff.'
            : ecut < 90 ? 'The shape is right already. Raise the cutoff further and see how little changes: that is what converged means.'
              : 'Converged. The filled bands follow those of GPAW closely. The empty ones lie higher, because the three numbers were fitted to the peaks of measured spectra.';
    };
    step();
  }
  const upd = () => {
    $('[data-e]').textContent = `${ecut} eV`; $('[data-s]').textContent = `${Math.round(strength * 100)} %`;
    pick = null; matrix(); run();
  };
  $('[data-er]').oninput = e => { ecut = +e.target.value; upd(); };
  $('[data-sr]').oninput = e => { strength = e.target.value / 100; upd(); };
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect(), n = ham.n;
    pick = [Math.min(n - 1, Math.floor((e.clientY - r.top) / r.height * n)), Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))];
    matrix();
  });
  canvas.addEventListener('keydown', e => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    pick = (pick || [0, 0]).map((x, i) => Math.max(0, Math.min(ham.n - 1, x + d[i])));
    matrix();
  });
  new ResizeObserver(matrix).observe(canvas);
  upd();
}
