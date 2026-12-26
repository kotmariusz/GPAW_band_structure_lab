// "Pressure": bulk 2H-MoS2 from 0 to 20 GPa. Cell, zone and bands, next to what was measured.
import { load } from './store.js';
import { reciprocal, brillouinZone, toCart } from './lattice.js';
import { View3D, drawCell, drawZone } from './view3d.js';
import { CodeView } from './codeview.js';
import { PRESSURE } from './codegen.js';
import { m, M, typeset } from './math.js';

const RAD3 = Math.sqrt(3);
const pct = x => `${x < 0 ? '−' : '+'}${Math.abs(x * 100).toFixed(Math.abs(x) < .0995 ? 1 : 0)} %`.replace('−0.0', '0.0').replace('+0.0', '0.0');
const minus = s => String(s).replace('-', '−');

/** Value of a smooth curve through the calculated points (monotone cubic interpolation). */
export function smooth(xs, ys) {
  const n = xs.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return x => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], u = 1 - t;
    return u * u * (1 + 2 * t) * ys[i] + t * u * u * h[i] * m[i] + t * t * (3 - 2 * t) * ys[i + 1] - t * t * u * h[i] * m[i + 1];
  };
}

/** Pressure from the volume, third-order Birch-Murnaghan. */
export const birch = (v, { v0, k0, k1 }) => { const x = Math.cbrt(v0 / v), y = x * x; return 1.5 * k0 * (x ** 7 - x ** 5) * (1 + .75 * (k1 - 4) * (y - 1)); };
/** The inverse: V/V0 at a pressure, by bisection. */
export const squeezed = (p, e) => { let lo = .5, hi = 1.02; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (birch(m * e.v0, e) > p) lo = m; else hi = m; } return (lo + hi) / 2; };

export const hexCell = (a, c) => [[a, 0, 0], [-a / 2, a * RAD3 / 2, 0], [0, 0, c]];
const atomsAt = z => [['Mo', 1 / 3, 2 / 3, 1 / 4], ['Mo', 2 / 3, 1 / 3, 3 / 4], ['S', 2 / 3, 1 / 3, 1 / 2 - z], ['S', 2 / 3, 1 / 3, z], ['S', 1 / 3, 2 / 3, 1 / 2 + z], ['S', 1 / 3, 2 / 3, 1 - z]]
  .map(([el, ...f]) => ({ el, f }));
const SPECIAL = { G: [0, 0, 0], K: [1 / 3, 1 / 3, 0], M: [.5, 0, 0], A: [0, 0, .5], H: [1 / 3, 1 / 3, .5], L: [.5, 0, .5] };

/** Plain line chart. series: [{name, color, pts, dash, dots, area}], cfg: {x: [lo, hi, step], y: [lo, hi, step], xname, yname, at} */
export function lineChart(host, cfg) {
  host.classList.add('chart');
  const draw = () => {
    const W = host.clientWidth, H = cfg.height || 300, l = cfg.left || 54, r = cfg.right || 14, t = 14, b = 44;
    if (!W) return;
    const [x0, x1, xs] = cfg.x, [y0, y1, ys] = cfg.y, X = x => l + (x - x0) / (x1 - x0) * (W - l - r), Y = y => t + (y1 - y) / (y1 - y0) * (H - t - b);
    const id = cfg.id ??= 'lc' + Math.random().toString(36).slice(2), nd = Math.max(0, -Math.floor(Math.log10(ys) + 1e-9));
    let s = `<defs><clipPath id="${id}"><rect x="${l}" y="${t - 4}" width="${W - l - r}" height="${H - t - b + 8}"/></clipPath><clipPath id="${id}d"><rect x="${l - 7}" y="${t - 7}" width="${W - l - r + 14}" height="${H - t - b + 14}"/></clipPath></defs>`;
    for (let y = y0; y <= y1 + 1e-9; y += ys) s += `<line x1="${l}" x2="${W - r}" y1="${Y(y)}" y2="${Y(y)}" class="grid"/><text x="${l - 8}" y="${Y(y) + 5}" text-anchor="end" class="tick">${minus(y.toFixed(nd))}</text>`;
    for (let x = x0; x <= x1 + 1e-9; x += xs) s += `<text x="${X(x)}" y="${H - b + 19}" text-anchor="middle" class="tick">${+x.toFixed(2)}</text>`;
    s += `<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">${cfg.xname}</text><text x="14" y="${(t + H - b) / 2}" text-anchor="middle" class="tick" transform="rotate(-90 14 ${(t + H - b) / 2})">${cfg.yname}</text>`;
    if (cfg.at != null) s += `<line x1="${X(cfg.at)}" x2="${X(cfg.at)}" y1="${t}" y2="${H - b}" class="cross"/>`;
    if (cfg.zone) s += `<rect x="${l}" width="${W - l - r}" y="${Y(cfg.zone[1])}" height="${Y(cfg.zone[0]) - Y(cfg.zone[1])}" class="okband"/>`;
    for (const q of cfg.series) {
      s += `<g clip-path="url(#${id})">`;
      if (!q.only) s += `<path d="${q.pts.map(([x, y], i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}" class="band" style="stroke:${q.color};${q.dash ? 'stroke-dasharray:7 5;' : ''}stroke-width:${q.double ? 6 : q.width || 2.5}"/>`;
      if (q.double) s += `<path d="${q.pts.map(([x, y], i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}" class="band" style="stroke:var(--lcbg, var(--bg));stroke-width:2"/>`;
      s += `</g><g clip-path="url(#${id}d)">`;                                                // dots on the border stay whole
      for (const [x, y, e] of q.dots || []) {
        if (e) s += `<line x1="${X(x)}" x2="${X(x)}" y1="${Y(y - e)}" y2="${Y(y + e)}" style="stroke:${q.color};stroke-width:2"/>`;
        s += q.square ? `<rect x="${X(x) - 5.5}" y="${Y(y) - 5.5}" width="11" height="11" class="pt" style="fill:${q.color}"/>` : `<circle cx="${X(x)}" cy="${Y(y)}" r="4.5" class="pt" style="fill:${q.color}"/>`;
      }
      s += '</g>';
    }
    s += (cfg.rings || []).map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="9" fill="none" stroke="var(--ink)" stroke-width="2"/>`).join('');
    for (const q of cfg.series) if (q.label) { const [x, y, txt, anchor] = q.label; s += `<text x="${X(x)}" y="${Y(y)}" text-anchor="${anchor || 'start'}" style="font-weight:600;font-size:14.5px" paint-order="stroke" stroke="var(--lcbg, var(--bg))" stroke-width="4">${txt}</text>`; }
    host.innerHTML = `<svg role="img" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-label="${cfg.label}">${s}</svg>`;
    host.scaleX = X;
  };
  new ResizeObserver(draw).observe(host);
  if (cfg.pick) {
    const go = e => cfg.pick(Math.max(cfg.x[0], Math.min(cfg.x[1], cfg.x[0] + (e.clientX - host.getBoundingClientRect().left - host.scaleX(cfg.x[0])) / (host.scaleX(cfg.x[1]) - host.scaleX(cfg.x[0])) * (cfg.x[1] - cfg.x[0]))));
    host.style.touchAction = 'pan-y'; host.style.cursor = 'ew-resize';
    host.addEventListener('pointerdown', e => { host.drag = true; try { host.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } go(e); });
    host.addEventListener('pointermove', e => { if (host.drag) go(e); });
    for (const n of ['pointerup', 'pointercancel']) host.addEventListener(n, () => { host.drag = false; });
  }
  return change => { Object.assign(cfg, change); draw(); };
}

const MAT = { id: 'mos2bulk', name: 'MoS₂', planar: false, bond: 2.6, special: SPECIAL };
const zoneOf = cell => { const rec = reciprocal(cell); return { rec, bz: brillouinZone(rec) }; };
const nums = a => a.map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');

export async function showPressure(root) {
  const [data, bands] = await Promise.all([load('pressure'), load('pressure_bands')]);
  const rows = data.rows, P = rows.map(r => r.p), at = Object.fromEntries(['a', 'c', 'z', 'v'].map(k => [k, smooth(P, rows.map(r => r[k]))]));
  const zero = rows[0], cell0 = hexCell(zero.a, zero.c), zone0 = zoneOf(cell0), zone20 = zoneOf(hexCell(rows.at(-1).a, rows.at(-1).c));
  let p = 0, twice = false, mode = 'cell', timer = 0;

  root.innerHTML = `
  <section class="band stage" style="padding-bottom:22px"><h1>A layered crystal under pressure</h1>
    <p class="lead">Press bulk MoS₂ from all sides. The layers themselves hardly change, but the space between them gives way. The cell gets flatter, and its Brillouin zone gets taller.</p>
    <div class="row" style="gap:10px 24px;align-items:end"><button class="btn" id="play">Play</button>
      <label class="f" style="flex:1 1 300px"><span>Pressure = <output data-p></output></span><input data-pr type="range" min="0" max="20" step="0.1" value="0"></label>
      <label class="check"><input type="checkbox" id="twice">Show the change twice as large</label></div>
    <div class="pair">
      <div class="pane"><div class="bar"><h2>Unit cell</h2><div class="seg" role="group" aria-label="What to show"><button data-mode="cell" aria-pressed="true">Cell</button><button data-mode="crystal" aria-pressed="false">Crystal</button></div></div>
        <canvas id="pc" tabindex="0" aria-label="The unit cell of MoS₂ with its two layers. Drag or use the arrow keys to turn it."></canvas><div class="nums" id="n1"></div></div>
      <div class="pane"><div class="bar"><h2>Brillouin zone</h2><div class="seg" role="group" aria-label="View"><button data-turn="tilt">Tilted</button><button data-turn="top">Top</button><button data-turn="side">Side</button></div></div>
        <canvas id="pz" tabindex="0" aria-label="The Brillouin zone. Drag or use the arrow keys to turn it."></canvas><div class="nums" id="n2"></div></div>
    </div>
    <p class="small mut">Dashed: the same without pressure. Percentages compare with 0 GPa.</p>
  </section>
  <section class="band"><h2>Does it agree with experiment?</h2>
    <p>Aksoy and coworkers squeezed MoS₂ between two diamonds and measured its cell with X-rays, up to 39 GPa. The dots are their values. The lines are this calculation, with PBE and the D3 correction for the attraction between the layers. Every cell was relaxed with GPAW.</p>
    <div class="half"><div class="stack-s"><h3>Change of the lattice constants (%)</h3>
        <div class="legend"><span><i class="swatch" style="background:var(--xc-PBE)"></i>a, in the layer</span><span><i class="swatch" style="background:var(--xc-HSE06)"></i>c, across the layers</span><span><i class="dotk" style="background:var(--xc-PBE)"></i><i class="dotk" style="background:var(--xc-HSE06)"></i>measured</span></div><div id="ch1"></div></div>
      <div class="stack-s"><h3>Volume of the cell (Å³)</h3><div class="legend"><span><i class="swatch" style="background:var(--xc-SOC)"></i>calculated</span><span><i class="dotk" style="background:var(--xc-SOC)"></i>measured</span></div><div id="ch2"></div></div></div>
    <p id="cmp"></p>
    <details><summary>Show the numbers</summary><div class="scroll"><table class="wide" id="tab"></table></div></details>
  </section>
  <section class="band tint"><h2>From the cell to the zone, by hand</h2>
    <p>For a hexagonal cell, two formulas say it all. The width of the zone depends only on a, its height only on c:</p>
    ${M`\overline{\Gamma K} = \frac{4\pi}{3a} \qquad \overline{\Gamma A} = \frac{\pi}{c} \qquad V_\text{zone} = \frac{(2\pi)^3}{V_\text{cell}}`}
    <div class="scroll"><table id="hand"></table></div>
    <p>Everything is upside down in reciprocal space: the direction that shrinks most in the crystal grows most in the zone. K is always the point (⅓, ⅓, 0), because k-points are counted in reciprocal vectors. Its length in Å⁻¹ changes, so do not mix k-paths in Å⁻¹ from two pressures.</p>
    <h3>How much should it shrink? Hooke’s law for a layered crystal</h3>
    <p>For small pressures, the measured elastic constants already give the answer. For MoS₂ they are C₁₁ = 238, C₁₂ = −54, C₁₃ = 23 and C₃₃ = 52 GPa. Pressure p from all sides changes a and c by</p>
    ${M`\frac{\Delta a}{a} = -\frac{C_{33}-C_{13}}{D}\,p \qquad \frac{\Delta c}{c} = -\frac{C_{11}+C_{12}-2C_{13}}{D}\,p \qquad D = (C_{11}+C_{12})\,C_{33}-2C_{13}^2`}
    ${M`D = 184\times52-2\times23^2 = 8510\ \text{GPa}^2 \qquad \frac{\Delta a}{a} = -\frac{29}{8510}\,p = -0.34\,\%\ \text{per GPa} \qquad \frac{\Delta c}{c} = -\frac{138}{8510}\,p = -1.62\,\%\ \text{per GPa}`}
    <p>So c gives way almost five times as easily as a. <span id="hooke"></span> At higher pressure the crystal gets stiffer, because the layers begin to touch. The line in the plot bends, and Hooke’s law no longer holds.</p>
    <h3>The equation of state</h3>
    <p>For large pressures one fits a curve to V(p). The usual one is due to Birch and Murnaghan. K₀ says how hard it is to compress the crystal at the start, and K₀′ how quickly it gets harder:</p>
    ${M`p = \tfrac32 K_0\,(x^7-x^5)\,\big[1+\tfrac34(K_0'-4)(x^2-1)\big] \qquad x = (V_0/V)^{1/3}`}
    <div class="scroll"><table id="eos"></table></div>
    <p>K₀′ is about 4 for most crystals. Here it is twice as large: soft at first, then stiff. That is typical for layers held together by van der Waals forces.</p>
  </section>
  <section class="band"><h2>What happens to the bands</h2>
    <div class="row" style="gap:10px 24px"><label class="f" style="flex:1 1 300px"><span>Pressure = <output data-p></output></span><input data-pr type="range" min="0" max="20" step="0.1" value="0"></label></div>
    <div class="split"><div class="stack-s"><div class="legend"><span><i class="swatch" style="background:var(--xc-PBE)"></i><span data-now></span></span><span><i class="swatch" style="background:var(--line);height:6px"></i>0 GPa</span></div><div id="bp"></div></div>
      <div class="stack-s"><div class="nums" id="n3"></div><p class="say" id="bsay" aria-live="polite"></p>
        <p>The top of the filled bands at Γ belongs to orbitals that point from one layer to the next. Push the layers together, and this state rises. The states at K stay inside a layer and hardly notice.</p></div></div>
    <div class="half" style="margin-top:30px"><div class="stack-s"><h3>Gaps against pressure (eV)</h3><div class="legend"><span>${['SOC', 'PBE', 'HSE06'].map(c => `<i class="swatch" style="width:14px;background:var(--xc-${c})"></i>`).join('')}PBE + D3, with spin–orbit coupling</span><span>${['SOC', 'PBE'].map(c => `<i class="swatch dashed" style="--c:var(--xc-${c})"></i>`).join('')}measured, up to 2 GPa</span></div><div id="ch3"></div></div>
      <div class="stack-s"><h3>Compared with experiment</h3><div class="scroll"><table id="slopes"></table></div>
        <p class="small mut">The experiment sees light absorbed at K, so it measures the direct gaps A and B. They differ by the spin–orbit splitting. It does not see the indirect gap, so that number is known only from calculations. PBE gives gaps that are too small, but it gets their change with pressure right.</p></div></div>
  </section>
  <section class="band tint"><h2>Converge the forces before you believe the cell</h2>
    <p>The optimiser walks downhill until the largest force is below <code>fmax</code>. In a layered crystal that is a trap. The layers attract each other so weakly that a wrong c costs almost no energy and pulls with almost no force. Choose when to stop, and see which cell you would have published.</p><div id="opt"></div></section>
  <section class="band"><h2>Do it yourself</h2><p>This script relaxes the cell at several pressures and prints the size of the zone. It needs the DFT-D3 package: <code>pip install dftd3</code>. Tap a line to see what it does.</p><div id="code"></div></section>
  <section class="band tint"><h2>Where this picture ends</h2>
    <p>Near 20 GPa the layers of MoS₂ slide over each other into a different stacking, and at about the same pressure the crystal becomes a metal. The calculation here keeps the symmetry of the normal stacking, so it cannot show the slide. To find such a transition, relax both stackings and compare their enthalpies, ${m`H = E + pV`}. The lower one wins.</p>
    <h3>Sources</h3>
    <ul class="gapped"><li>Measured cells: <a href="https://cdac.carnegiescience.edu/images/stories/Aksoy%20JPCS%202006.pdf">Aksoy et al., J. Phys. Chem. Solids 67, 1914 (2006)</a>, table 1. Cell without pressure: <a href="https://link.aps.org/accepted/10.1103/PhysRevLett.120.037002">Chi et al., Phys. Rev. Lett. 120, 037002 (2018)</a>.</li>
    <li>Measured gaps: <a href="https://www.nature.com/articles/srep26663">Dybała et al., Scientific Reports 6, 26663 (2016)</a>, up to about 2 GPa.</li>
    <li>Elastic constants: <a href="https://doi.org/10.1016/0022-3697(76)90143-8">Feldman, J. Phys. Chem. Solids 37, 1141 (1976)</a>, as listed by <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9753172/">Yamusa et al. (2022)</a>.</li>
    <li>Bulk moduli: Aksoy et al. (2006), and <a href="https://doi.org/10.1103/PhysRevLett.113.036802">Chi et al., Phys. Rev. Lett. 113, 036802 (2014)</a>.</li>
    <li>Metal under pressure: <a href="https://www.nature.com/articles/ncomms4731">Nayak et al., Nature Communications 5, 3731 (2014)</a>, and Chi et al. (2014). Sliding layers: <a href="https://arxiv.org/abs/1301.0781">Hromadová, Martoňák and Tosatti, Phys. Rev. B 87, 144105 (2013)</a>.</li>
    <li>All works of this app are on the page <a href="#sources">Sources</a>.</li></ul>
  </section>`;
  const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s);

  /** The cell at a pressure; with "twice" on, every change since 0 GPa is doubled. */
  const state = q => {
    const s = { a: at.a(q), c: at.c(q), z: at.z(q), v: at.v(q) };
    if (!twice) return s;
    const layer = x => (.5 - 2 * x.z) * x.c, gap = x => 2 * x.z * x.c, L = 2 * layer(s) - layer(zero), g = 2 * gap(s) - gap(zero);
    return { a: 2 * s.a - zero.a, c: 2 * (L + g), z: g / 2 / (2 * (L + g)), v: s.v };
  };
  let now = state(0), zone = zone0;

  const cv = new View3D($('#pc'), {
    yaw: 24, pitch: 7, scene: v => {
      const cell = hexCell(now.a, now.c), mat = { ...MAT, cell, atoms: atomsAt(now.z) };
      drawCell(v, { mat, mode, ghost: cell0 });
      if (mode !== 'cell' || Math.abs(v.pitch) > 45) return;
      // a measure for the space between the layers, on the right-hand edge of the cell
      const side = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => toCart([x, y, 0], cell)).sort((a, b) => v.project(b).x - v.project(a).x)[0];
      const top = v.project([side[0], side[1], (.5 + now.z) * now.c]), bot = v.project([side[0], side[1], (.5 - now.z) * now.c]), x = Math.max(top.x, bot.x) + 16;
      v.g.strokeStyle = v.col.hot; v.g.lineWidth = 2.5;
      v.g.beginPath(); v.g.moveTo(x - 6, top.y); v.g.lineTo(x, top.y); v.g.lineTo(x, bot.y); v.g.lineTo(x - 6, bot.y); v.g.stroke();
      v.g.textAlign = 'left'; v.g.fillStyle = v.col.hot; v.g.font = '700 16px "IBM Plex Sans", sans-serif';
      v.g.fillText(`${(2 * at.z(p) * at.c(p)).toFixed(2)} Å`, x + 8, (top.y + bot.y) / 2 + 6);
    }
  });
  const zv = new View3D($('#pz'), {
    yaw: 20, pitch: 24, scene: v => drawZone(v, { ...zone, mat: MAT, ghost: zone0.bz.edges, frame: [...(twice ? zoneOf(hexCell(state(20).a, state(20).c)) : zone20).bz.edges, ...zone0.bz.edges].flat(), path: [...'GMKGALHA'], showB: false })
  });

  const rel = (x, k) => (x / zero[k] - 1) * 100;
  const M0 = data.measured[0], tone = { a: 'var(--xc-PBE)', c: 'var(--xc-HSE06)', v: 'var(--xc-SOC)' };
  const fine = Array.from({ length: 101 }, (_, i) => i / 5);
  const inRange = data.measured.filter(r => r[0] <= 21), vol = (a, c) => RAD3 / 2 * a * a * c;
  const pick = q => set(Math.round(q * 10) / 10);
  const ch1 = lineChart($('#ch1'), {
    x: [0, 21, 5], y: [-14, 0, 2], xname: 'Pressure (GPa)', yname: 'Change (%)', at: 0, pick, label: 'Change of a and c with pressure, calculated and measured',
    series: [['a', 1], ['c', 2]].map(([k, i]) => ({ name: k, color: tone[k], pts: fine.map(q => [q, rel(at[k](q), k)]), dots: inRange.map(r => [r[0], (r[i] / M0[i] - 1) * 100]) }))
  });
  const ch2 = lineChart($('#ch2'), {
    x: [0, 21, 5], y: [84, 108, 4], xname: 'Pressure (GPa)', yname: 'Volume (Å³)', at: 0, pick, label: 'Volume of the cell against pressure, calculated and measured',
    series: [{ name: 'V', color: tone.v, pts: fine.map(q => [q, at.v(q)]), dots: inRange.map(r => [r[0], vol(r[1], r[2])]) }]
  });
  const worst = i => inRange.slice(1).map(r => at[i === 1 ? 'a' : 'c'](Math.min(20, r[0])) / r[i] - 1);
  const big = i => Math.max(...worst(i).map(Math.abs)) * 100;
  $('#cmp').textContent = `The calculated a stays within ${big(1).toFixed(1)} % of the measured one, and c within ${big(2).toFixed(1)} %. c is always a little too short: D3 pulls the layers together slightly too hard. The calculation also leaves out heat, and the experiment was done at room temperature. Both effects are smaller than the change with pressure.`;
  $('#tab').innerHTML = `<thead><tr><th>Pressure (GPa)</th><th>a measured (Å)</th><th>a calculated</th><th>c measured (Å)</th><th>c calculated</th><th>V measured (Å³)</th><th>V calculated</th></tr></thead><tbody>${inRange.filter(r => r[0] <= 20).map(r => `<tr><td>${r[0]}</td><td>${r[1].toFixed(3)}</td><td>${at.a(r[0]).toFixed(3)}</td><td>${r[2].toFixed(3)}</td><td>${at.c(r[0]).toFixed(3)}</td><td>${vol(r[1], r[2]).toFixed(1)}</td><td>${at.v(r[0]).toFixed(1)}</td></tr>`).join('')}</tbody>`;
  const one = rows.find(r => r.p === 1), ten = rows.find(r => r.p === 10);
  $('#hand').innerHTML = `<thead><tr><th></th><th>0 GPa</th><th>10 GPa</th><th>Change</th></tr></thead><tbody>${[
    ['a', r => r.a, 3, 'Å'], ['c', r => r.c, 3, 'Å'], ['Γ–K = 4π/3a', r => 4 * Math.PI / 3 / r.a, 4, 'Å⁻¹'], ['Γ–A = π/c', r => Math.PI / r.c, 4, 'Å⁻¹'], ['Volume of the zone', r => (2 * Math.PI) ** 3 / r.v, 3, 'Å⁻³']
  ].map(([n, f, d, u]) => `<tr><td>${n} (${u})</td><td>${f(zero).toFixed(d)}</td><td>${f(ten).toFixed(d)}</td><td style="white-space:nowrap">${pct(f(ten) / f(zero) - 1)}</td></tr>`).join('')}</tbody>`;
  $('#hooke').textContent = `GPAW finds ${minus(rel(one.a, 'a').toFixed(2))} % and ${minus(rel(one.c, 'c').toFixed(2))} % for the first GPa.`;
  $('#eos').innerHTML = `<thead><tr><th></th><th>K₀ (GPa)</th><th>K₀′</th></tr></thead><tbody>${[
    ['This calculation, 0 to 20 GPa', data.eos.k0.toFixed(0), data.eos.k1.toFixed(1)], ['Measured, Aksoy et al. 2006', '53', '9.2'], ['Measured, Chi et al. 2014', '48', ''], ['From the elastic constants above', '43', '']
  ].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody>`;

  // bands: energies between two calculated pressures are interpolated
  const sets = bands.sets, B = sets.map(s => s.p);
  const mixed = q => {
    let i = 0;
    while (i < B.length - 2 && q > B[i + 1]) i++;
    const t = Math.max(0, Math.min(1, (q - B[i]) / (B[i + 1] - B[i])));
    return sets[i].eps.map((row, k) => row.map((e, n) => e + t * (sets[i + 1].eps[k][n] - e)));
  };
  const plot = $('#bp');
  plot.classList.add('chart');
  const drawBands = () => {
    const W = plot.clientWidth, H = 400, l = 46, r = 10, t = 12, b = 30, lo = -4, hi = 4, len = bands.x.at(-1);
    if (!W) return;
    const X = x => l + x / len * (W - l - r), Y = e => t + (hi - e) / (hi - lo) * (H - t - b);
    const line = (eps, style) => eps[0].map((_, n) => `<path d="${eps.map((row, k) => (k ? 'L' : 'M') + X(bands.x[k]).toFixed(1) + ' ' + Y(row[n]).toFixed(1)).join('')}" class="band" style="${style}"/>`).join('');
    const e = mixed(p), nv = sets[0].nv;
    let v = { e: -9 }, c = { e: 9 };
    e.forEach((row, k) => { if (row[nv - 1] > v.e + 1e-6) v = { e: row[nv - 1], k }; if (row[nv] < c.e - 1e-6) c = { e: row[nv], k }; });
    let s = `<defs><clipPath id="pbc"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath></defs>`;
    for (let x = lo; x <= hi; x += 2) s += `<line x1="${l}" x2="${W - r}" y1="${Y(x)}" y2="${Y(x)}" class="${x ? 'grid' : 'zero'}"/><text x="${l - 7}" y="${Y(x) + 5}" text-anchor="end" class="tick">${minus(x)}</text>`;
    let last = -99;
    bands.ticks.forEach((x, i) => { s += `<line x1="${X(x)}" x2="${X(x)}" y1="${t}" y2="${H - b}" class="vline"/>`; if (X(x) - last > 13) { s += `<text x="${X(x)}" y="${H - 9}" text-anchor="middle" class="kp">${bands.labels[i] === 'G' ? 'Γ' : bands.labels[i]}</text>`; last = X(x); } });
    s += `<g clip-path="url(#pbc)">${line(sets[0].eps, 'stroke:var(--line);stroke-width:5')}${line(e, 'stroke:var(--xc-PBE)')}</g>
      <circle cx="${X(bands.x[v.k])}" cy="${Y(v.e)}" r="5" class="edge"/><circle cx="${X(bands.x[c.k])}" cy="${Y(c.e)}" r="5" class="edge"/><text x="14" y="${H / 2}" class="tick" text-anchor="middle" transform="rotate(-90 14 ${H / 2})">Energy (eV)</text>`;
    plot.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bands of MoS₂ at ${p.toFixed(1)} GPa over the bands at 0 GPa">${s}</svg>`;
  };
  const G = data.gaps, g = Object.fromEntries(['gap', 'A', 'B'].map(k => [k, smooth(G.map(x => x.p), G.map(x => x[k]))]));
  const ch3 = lineChart($('#ch3'), {
    x: [0, 20, 5], y: [0, 2.5, .5], xname: 'Pressure (GPa)', yname: 'Energy (eV)', at: 0, pick, label: 'Indirect gap and the direct gaps at K against pressure',
    series: [['B', 'var(--xc-SOC)', 'direct gap B', .13], ['A', 'var(--xc-PBE)', 'direct gap A', -.2], ['gap', 'var(--xc-HSE06)', 'indirect gap', .16]].map(([k, color, name, dy]) => ({ name, color, pts: fine.map(q => [q, g[k](q)]), label: [k === 'gap' ? 6 : 10.5, g[k](k === 'gap' ? 6 : 10.5) + dy, name] }))
      .concat([['var(--xc-SOC)', 2.065, .036], ['var(--xc-PBE)', 1.855, .02]].map(([color, e, d]) => ({ color, dash: true, width: 3, pts: [[0, e], [2, e + 2 * d]] })))
  });
  const slope = k => { const u = G.find(x => x.p === 0), w = G.find(x => x.p === 2); return 1000 * (w[k] - u[k]) / 2; };
  $('#slopes').innerHTML = `<thead><tr><th>Change below 2 GPa (meV per GPa)</th><th>PBE + D3 here</th><th>Measured</th><th>TB09, in the same paper</th></tr></thead><tbody>${[
    ['Direct gap A', slope('A'), '+20', '+19'], ['Direct gap B', slope('B'), '+36', '+37'], ['Indirect gap', slope('gap'), 'not visible', '−79']
  ].map(([n, v, a, b]) => `<tr><td>${n}</td><td>${v > 0 ? '+' : ''}${minus(v.toFixed(0))}</td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody>`;
  new ResizeObserver(drawBands).observe(plot);

  function set(q) {
    p = Math.max(0, Math.min(20, q));
    now = state(p); zone = zoneOf(hexCell(now.a, now.c));
    const a = at.a(p), c = at.c(p), z = at.z(p), v = at.v(p), zero_ = p < .05, ch = (x, y) => zero_ ? '' : ` (${pct(x / y - 1)})`;
    $$('[data-p]').forEach(o => { o.textContent = `${p.toFixed(1)} GPa`; });
    $$('[data-pr]').forEach(o => { o.value = p; });
    $('#n1').innerHTML = nums([[`${a.toFixed(3)} Å`, 'a' + ch(a, zero.a)], [`${c.toFixed(2)} Å`, 'c' + ch(c, zero.c)], [`${(2 * z * c).toFixed(2)} Å`, 'between the layers' + ch(2 * z * c, 2 * zero.z * zero.c)], [`${((.5 - 2 * z) * c).toFixed(2)} Å`, 'one layer' + ch((.5 - 2 * z) * c, (.5 - 2 * zero.z) * zero.c)]]);
    $('#n2').innerHTML = nums([[`${(4 * Math.PI / 3 / a).toFixed(3)} Å⁻¹`, 'Γ to K' + ch(zero.a, a)], [`${(Math.PI / c).toFixed(3)} Å⁻¹`, 'Γ to A' + ch(zero.c, c)], [`${((2 * Math.PI) ** 3 / v).toFixed(2)} Å⁻³`, 'volume' + ch(zero.v, v)]]);
    $('[data-now]').textContent = `${p.toFixed(1)} GPa`;
    $('#n3').innerHTML = nums([[g.gap(p) > .005 ? `${g.gap(p).toFixed(2)} eV` : 'closed', 'indirect gap in PBE'], [`${g.A(p).toFixed(2)} eV`, 'direct gap at K']]);
    $('#bsay').textContent = p < .05 ? 'Move the slider to see the bands shift against the pale ones.' : g.gap(p) < .005 ? 'The bands overlap, and the crystal is a metal now. The experiment also finds a metal, from about 19 GPa. That the two pressures agree so well is partly luck, because PBE starts from a gap that is too small.' : `The indirect gap has lost ${Math.round(1000 * (g.gap(0) - g.gap(p)))} meV, and the direct gap at K has ${g.A(p) < g.A(0) ? 'lost' : 'gained'} ${Math.round(1000 * Math.abs(g.A(p) - g.A(0)))} meV.`;
    cv.redraw(); zv.redraw(); ch1({ at: p }); ch2({ at: p }); ch3({ at: p }); drawBands();
  }
  const stop = () => { cancelAnimationFrame(timer); timer = 0; $('#play').textContent = 'Play'; };
  $('#play').onclick = () => {
    if (timer) { stop(); return; }
    $('#play').textContent = 'Pause';
    let last = 0, up = p < 19.9;
    const step = t => {
      if (!root.isConnected || !$('#play')) return;
      set(p + (up ? 1 : -1) * Math.min(50, t - (last || t)) / 1000 * 4); last = t;
      if (p >= 20 && up) up = false;
      if (p <= 0 && !up) { stop(); return; }
      timer = requestAnimationFrame(step);
    };
    timer = requestAnimationFrame(step);
  };
  $$('[data-pr]').forEach(o => { o.oninput = () => { stop(); set(+o.value); }; });
  $('#twice').onchange = e => { twice = e.target.checked; set(p); };
  $$('[data-mode]').forEach(b => { b.onclick = () => { mode = b.dataset.mode; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); cv.redraw(); }; });
  $$('[data-turn]').forEach(b => { b.onclick = () => zv.turn(...{ tilt: [20, 24], top: [0, 90], side: [0, 0] }[b.dataset.turn]); });
  mountOptimiser($('#opt'), data);
  new CodeView($('#code')).set('mos2_pressure.py', PRESSURE);
  typeset(root);
  set(0);
}

/** What a loose fmax, or a low cutoff, does to the relaxed cell. Real optimiser steps. */
export function mountOptimiser(host, data) {
  const F = [.05, .02, .01, .002];
  let fmax = .05, ecut = 600, p = 0;
  const seg = (name, key, vals, text) => `<div class="stack-s"><b class="small">${name}</b><div><div class="seg" role="group" aria-label="${name}">${vals.map(v => `<button data-${key}="${v}">${text(v)}</button>`).join('')}</div></div></div>`;
  host.innerHTML = `<div class="box"><div class="row" style="gap:12px 34px;align-items:start">${seg('Stop when the force is below (eV/Å)', 'f', F, v => v)}${seg('Cutoff', 'e', [600, 400], v => v + ' eV')}${seg('Pressure', 'q', [0, 1], v => v + ' GPa')}</div>
    <div class="nums"></div><p class="say" aria-live="polite"></p></div>
    <div class="half" style="margin-top:22px"><div class="stack-s"><h3>Largest force (eV/Å)</h3><div class="legend"><span><i class="dotk" style="background:var(--xc-PBE)"></i>on the atoms</span><span><i class="dotk" style="background:var(--xc-HSE06)"></i>on atoms and cell</span></div><div class="g1 chart"></div></div>
    <div class="stack-s"><h3>c after each step (Å)</h3><div class="legend"><span><i class="dotk" style="background:var(--xc-SOC)"></i>this run</span><span><i class="swatch dashed"></i>converged result</span></div><div class="g2"></div></div></div>
    <p class="small mut" style="margin-top:12px">Real steps of the BFGS optimiser, starting from the measured cell at 0 GPa, or from the relaxed 0 GPa cell for 1 GPa. Values left of the orange line are what you would have seen before stopping.</p>`;
  const $ = s => host.querySelector(s), box = $('.g1');
  const truth = q => data.rows.find(r => r.p === q);
  let steps, n;
  const force = () => {
    const W = box.clientWidth, H = 260, l = 58, r = 14, t = 14, b = 42;
    if (!W) return;
    const N = steps.length - 1, X = i => l + 10 + i / N * (W - l - r - 20), Y = v => t + (0 - Math.log10(Math.max(1e-4, v))) / 4 * (H - t - b);
    let s = '';
    for (const v of [1, .1, .01, .001, .0001]) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end" class="tick">${v}</text>`;
    s += `<rect x="${l}" y="${Y(fmax)}" width="${W - l - r}" height="${H - b - Y(fmax)}" class="okband"/><line x1="${l}" x2="${W - r}" y1="${Y(fmax)}" y2="${Y(fmax)}" class="tol"/><line x1="${X(n)}" x2="${X(n)}" y1="${t}" y2="${H - b}" class="cross"/>`;
    for (const [k, c] of [[4, 'var(--xc-PBE)'], [5, 'var(--xc-HSE06)']]) s += `<path d="${steps.map((q, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(q[k])).join('')}" class="band" style="stroke:${c}"/>` + steps.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q[k])}" r="4.5" class="pt" style="fill:${c}"><title>Step ${i}: ${q[k]} eV/Å</title></circle>`).join('');
    steps.forEach((_, i) => { s += `<text x="${X(i)}" y="${H - b + 19}" text-anchor="middle" class="${i === n ? 'kp now' : 'tick'}">${i}</text>`; });
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Largest force at each step">${s}<text x="${(l + W - r) / 2}" y="${H - 4}" text-anchor="middle" class="tick">Step</text></svg>`;
  };
  let cChart;
  const upd = () => {
    steps = data.relax[`${ecut}-${p}`];
    n = steps.findIndex(s => s[5] < fmax); if (n < 0) n = steps.length - 1;
    const s = steps[n], left = -(2 * s[2] + s[3]) / 3 - p, c = truth(p).c, own = steps.at(-1)[1];
    for (const [k, v] of [['f', fmax], ['e', ecut], ['q', p]]) host.querySelectorAll(`[data-${k}]`).forEach(b => b.setAttribute('aria-pressed', +b.getAttribute(`data-${k}`) === v));
    $('.nums').innerHTML = nums([[n, n === 1 ? 'step' : 'steps'], [`${s[1].toFixed(2)} Å`, `c, off by ${minus((s[1] - c).toFixed(3))} Å`], [`${minus(left.toFixed(2))} GPa`, 'pressure still wrong by'], [`${minus(Math.max(0, s[6]).toFixed(1))} meV`, 'energy above the minimum']]);
    const bad = Math.abs(s[1] - c) > .02;
    $('.say').textContent = ecut === 400
      ? `At 400 eV the optimiser finds a minimum, and the forces look perfect. But the stress of this cutoff is wrong, so it is the wrong minimum: c ends at ${own.toFixed(2)} Å instead of ${c.toFixed(2)} Å. No fmax can repair that. Converge the cutoff for the stress first.`
      : bad ? `The optimiser is content, and the force on the atoms is only ${s[4].toFixed(3)} eV/Å. Yet c is still ${Math.abs(s[1] - c).toFixed(2)} Å off. The energy is flat along c: this error costs only ${Math.max(0, s[6]).toFixed(1)} meV for the whole cell.`
        : `Now c is right to ${Math.max(.001, Math.abs(s[1] - c)).toFixed(3)} Å, and the pressure left over is ${Math.abs(left).toFixed(2)} GPa. The last steps changed the energy by almost nothing and c by a lot.`;
    const lo = Math.min(...steps.map(x => x[1]), c), hi = Math.max(...steps.map(x => x[1]), c), st = hi - lo > .15 ? .1 : .02;
    const y0 = Math.floor((lo - .005) / st) * st, y1 = Math.ceil((hi + .005) / st) * st;
    const cfg = { x: [0, steps.length - 1, steps.length > 11 ? 2 : 1], y: [y0, y1, st], at: n, height: 260, left: 66, xname: 'Step', yname: 'c (Å)', label: 'c after each step', series: [{ color: 'var(--mut)', pts: [[0, c], [steps.length - 1, c]], dash: true, width: 2 }, { color: 'var(--xc-SOC)', pts: steps.map((x, i) => [i, x[1]]), dots: steps.map((x, i) => [i, x[1]]) }] };
    cChart ? cChart(cfg) : cChart = lineChart($('.g2'), cfg);
    force();
  };
  host.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { fmax = +b.dataset.f; upd(); }; });
  host.querySelectorAll('[data-e]').forEach(b => { b.onclick = () => { ecut = +b.dataset.e; upd(); }; });
  host.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { p = +b.dataset.q; if (!data.relax[`${ecut}-${p}`]) ecut = 600; upd(); }; });
  new ResizeObserver(() => force()).observe(box);
  upd();
}
