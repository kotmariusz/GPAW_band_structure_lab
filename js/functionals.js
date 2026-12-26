// "Functionals": what they are, what each one sees, and how they compare for real crystals.
import { load, recall, remember, inText } from './store.js';
import { m, M, typeset } from './math.js';
import { FAMILY, FUNCTIONALS } from './fxlist.js';
import { mountExchange, mountRange } from './exchange.js';
import { smooth, lineChart } from './pressure.js';
import { BandPlot } from './bandplot.js';
import { parsePath } from './bands.js';
import { XC_NAME } from './explorer.js';
import { esc } from './python.js';
import { cite } from './sources.js';

/** Bands of one material with switches for the functionals. */
export async function mountCompare(host, id) {
  const mats = await load('materials'), mat = mats.find(m => m.id === id), data = await load('bands_' + id);
  const have = ['PBE', 'HSE06', 'LDA', 'SOC'].filter(x => data.sets[x]);
  let on = new Set(have.includes('HSE06') ? ['PBE', 'HSE06'] : ['PBE', 'LDA']);
  host.innerHTML = `<div class="split"><div class="stack-s"><div class="row" role="group" aria-label="Functionals to show">${have.map(x => `<label class="check"><input type="checkbox" value="${x}" ${on.has(x) ? 'checked' : ''}><i class="swatch" style="background:var(--xc-${x})"></i>${XC_NAME[x]}</label>`).join('')}</div><div></div>
    <p class="small mut">${mat.type === 'semimetal' || mat.type === 'metal' ? 'Zero is the Fermi level.' : 'Each set of bands is shifted so that its own highest filled state is at zero.'} Drag along the plot to compare the gap at one k-point.</p></div>
    <div class="stack-s"></div></div>`;
  const plot = new BandPlot(host.querySelector('.row').nextElementSibling, { height: 360 });
  const draw = () => plot.set({ mat, data, path: parsePath(mat.suggested), xcs: have.filter(x => on.has(x)), window: mat.window, label: x => XC_NAME[x] });
  host.querySelectorAll('input').forEach(b => {
    b.onchange = () => {
      const s = new Set([...host.querySelectorAll('input')].filter(x => x.checked).map(x => x.value));
      if (!s.size) { b.checked = true; return; }
      on = s; draw();
    };
  });
  draw();
  const side = host.querySelector('.split').lastElementChild;
  if (mat.type === 'metal' || mat.type === 'semimetal') {
    side.innerHTML = `<h3>No gap in any of them</h3><p>${mat.type === 'semimetal' ? 'The bands touch at K whatever the functional, because the symmetry of the honeycomb forces them to. What changes is how steep they are: HSE06 makes them steeper, so the electrons near K are faster.' : 'For a simple metal the functionals agree closely. The cheap one is good enough.'}</p>`;
    return;
  }
  const rows = ['LDA', 'PBE', 'SOC', 'HSE06'].filter(x => data.sets[x]).map(x => ({ n: XC_NAME[x], g: data.sets[x].gap, c: `var(--xc-${x})` }));
  if (mat.exp) rows.push({ n: 'Experiment', g: mat.exp, c: 'var(--ink)' });
  const max = Math.max(...rows.map(r => r.g));
  side.innerHTML = `<h3>Band gap of ${inText(mat.name)}</h3><div class="bars">${rows.map(r => `<div class="bar1"><span>${r.n}</span><span class="t"><i style="width:${(r.g / max * 100).toFixed(1)}%;--c:${r.c}"></i></span><b>${r.g.toFixed(2)} eV</b></div>`).join('')}</div>${mat.expNote ? `<p class="small mut">${esc(mat.expNote)}</p>` : ''}`;
}

const minus = s => String(s).replace('-', '−');
const nameOf = f => f.name || f.id;
const famOf = xc => (FUNCTIONALS.find(f => f.id === xc || f.key?.includes(xc) || (xc === 'revPBE' && f.id === 'RPBE')) || {}).fam;
const colorOf = xc => FAMILY[famOf(xc)]?.color || 'var(--mut)';
const pretty = xc => ({ r2SCAN: 'r²SCAN', 'PBE+D3(0)': 'PBE+D3, zero', 'PBE+D3(BJ)': 'PBE+D3, BJ' }[xc] || xc);

export async function showFunctionals(root) {
  const [mats, lat, data] = await Promise.all([load('materials'), load('lattice'), load('functionals')]);
  let id = recall('fx', 'si');
  root.innerHTML = `
  <section class="band stage"><h1>The functional decides the gap</h1>
    <p class="lead">Same crystal, same density, different recipe for exchange and correlation. Pick a material and switch the recipes on and off.</p>
    <div class="chips" role="group" aria-label="Material">${mats.map(x => `<button data-id="${x.id}" aria-pressed="${x.id === id}">${x.short}</button>`).join('')}</div></section>
  <section class="band"><h2 id="fxname"></h2><div id="cmp"></div></section>
  <section class="band tint"><h2>What is a functional?</h2>
    <p>DFT says that the energy of all electrons follows from their density alone. Three parts of it can be computed exactly. The fourth is not known:</p>
    ${M`E[n] = \underbrace{T_s}_\text{kinetic} + \underbrace{\int v_\text{ion}\,n}_\text{nuclei} + \underbrace{\frac12\iint\frac{n(\mathbf r)\,n(\mathbf r')}{|\mathbf r-\mathbf r'|}}_\text{repulsion} + \underbrace{E_{xc}[n]}_\text{the unknown part}`}
    <p>${m`E_{xc}`} holds two effects. <b>Exchange:</b> two electrons with the same spin keep away from each other, because of the Pauli principle. <b>Correlation:</b> all electrons avoid each other a little more, because they repel. Both lower the energy. A functional is a recipe that turns the density into this number. The recipes differ in what they may look at:</p>
    <div class="scroll"><table class="wide lefty"><thead><tr><th>Family</th><th>Looks at</th><th></th><th>Members</th><th>Time, PBE = 1</th></tr></thead><tbody id="ladder"></tbody></table></div>
    <p class="small mut">Times of full GPAW runs for a layer of MoS₂, 12 × 12 k-points, one core. The time of a hybrid depends strongly on the crystal and on the k-mesh, so no single number is given.</p></section>
  <section class="band"><h2>Exchange by hand</h2>
    <p>Take silicon. Its cell holds 8 valence electrons in 40.05 Å³. The usual measure of the density is r<sub>s</sub>, the radius of a ball that holds one electron:</p>
    ${M`n = \frac{8}{40.05\ \text{Å}^3} = 0.200\ \text{Å}^{-3} = 0.0296\ \text{bohr}^{-3} \qquad r_s = \Big(\frac{3}{4\pi n}\Big)^{1/3} = 2.005\ \text{bohr}`}
    <p>LDA uses the energy of a uniform gas with this density. Paul Dirac found it in 1930:</p>
    ${M`\varepsilon_x = -\frac34\Big(\frac{9}{4\pi^2}\Big)^{1/3}\frac{1}{r_s}\ \text{Ha} \qquad \varepsilon_x = -\frac{0.4582}{2.005}\ \text{Ha} = -0.2285\ \text{Ha} = -6.22\ \text{eV}`}
    <p>PBE multiplies this by a factor F(s). For s = 1:</p>
    ${M`F(1) = 1+0.804-\frac{0.804}{1+0.2195/0.804} = 1.172 \qquad 1.172\times(-6.22\ \text{eV}) = -7.29\ \text{eV}`}
    <p>One number, s, has changed the energy of each electron by 1 eV. The whole difference between LDA, PBE, PBEsol and RPBE is the shape of F. Try it for places in real crystals:</p><div id="ex"></div></section>
  <section class="band tint"><h2>One by one</h2><div class="fxs"><div class="fxlist" role="group" aria-label="Functional"></div><div class="fxone stack-s" aria-live="polite"></div></div></section>
  <section class="band"><h2>Layers: who holds them together?</h2>
    <p>Take the layers of bulk MoS₂ and change the distance between them. The lattice constant c of a real crystal is 12.30 Å. A good functional has its lowest energy there. PBE has hardly any minimum: 1 meV deep and near 15.6 Å. In PBE the layers fall apart.</p>
    <div class="row" id="lsw" style="gap:4px 18px" role="group" aria-label="Functionals to show"></div><div id="lch"></div>
    <p class="small mut">Energy per atom compared with layers far apart. Energies of all functionals for the PBE density. The layers keep their measured shape. If they may relax too, PBE+D3 (zero) ends at c = 12.33 Å, as on the page <a href="#pressure">Pressure</a>. Shaded: the range that a more exact method, RPA, gives for most crystals of this kind, 13 to 21 meV per Å² (<a href="https://arxiv.org/abs/1204.3753">Björkman et al., 2012</a>).</p></section>
  <section class="band tint"><h2>Lattice constants</h2>
    <div class="half"><div class="stack-s"><h3>Silicon with 14 functionals</h3><div id="sia"></div></div><div class="stack-s"><h3>LDA and PBE for four crystals</h3><div id="lat"></div></div></div>
    <p class="small mut">Zero is the measured lattice constant. The calculation is for atoms at rest at 0 K, and the measured values are at room temperature. Heat and zero-point motion stretch a real crystal by a few tenths of a percent, so part of the difference is not the functional’s fault. Silicon: energies for the PBE density. Four crystals: each functional with its own density.</p></section>
  <section class="band"><h2>Gaps</h2><div class="row" style="justify-content:space-between"><p id="gtext" style="margin:0"></p><div class="seg" role="group" aria-label="Crystal">${[['si', 'Silicon'], ['gaas', 'GaAs'], ['mos2', 'MoS₂ layer']].map(([k, n]) => `<button data-g="${k}">${n}</button>`).join('')}</div></div><div id="gaps" style="margin-top:18px"></div></section>
  <section class="band tint"><h2>Which one should you use?</h2>
    <div class="scroll"><table class="wide lefty"><thead><tr><th>You want</th><th>Start with</th><th>Then</th></tr></thead><tbody>
    ${[['The shape of the bands', 'PBE', 'Compare with HSE06 at a few k-points'], ['The size of the gap', 'PBE for the density', 'HSE06 on top. TB09 for a quick look at a bulk crystal, GW for the best numbers'], ['The lattice constant of a solid', 'PBE and LDA', 'The measured value usually lies between them. r²SCAN if one number is needed'], ['The distance between layers', 'PBE with D3', 'Compare with a second method, such as optB88-vdW'], ['Cells and bands under pressure', 'PBE with D3 for the cell', 'Converge the stress, then compute the bands in the relaxed cell'], ['Oxides of iron, nickel and similar metals', 'PBE+U', 'Show how the result changes with U'], ['Bands of heavy atoms', 'PBE', 'Add spin–orbit coupling']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
    </tbody></table></div><p>Whatever you choose: write down the full name, compute every cell and every energy you compare with the same one, and never pick the functional that happens to hit the measured number.</p></section>`;
  const $ = q => root.querySelector(q);
  const show = async () => {
    $('#fxname').textContent = mats.find(x => x.id === id).name;
    root.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    await mountCompare($('#cmp'), id);
  };
  root.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => { id = b.dataset.id; remember('fx', id); show(); }; });
  $('#lat').innerHTML = latticeChart(lat);

  const time = data.seconds.mos2, rel = xs => { const t = xs.map(x => time[x]).filter(Boolean).map(x => x / time.PBE); return t.length ? (Math.max(...t) - Math.min(...t) < .5 ? t[0].toFixed(0) : `${Math.min(...t).toFixed(0)} to ${Math.max(...t).toFixed(0)}`) : '–'; };
  $('#ladder').innerHTML = Object.entries(FAMILY).filter(([k]) => k !== 'beyond').map(([k, f]) => `<tr><td style="white-space:nowrap"><i class="swatch" style="background:${f.color}"></i> <b>${f.name}</b></td><td style="white-space:nowrap"><b>${f.sees}</b></td><td>${f.text}</td><td>${FUNCTIONALS.filter(x => x.fam === k).map(x => x.name && x.id !== 'r2SCAN' && x.id !== 'vdW-DF' && x.id !== 'RPBE' ? x.id : nameOf(x)).join(', ')}</td><td>${{ hybrid: 'far more', vdw: '1 with D3' }[k] || rel({ LDA: ['LDA'], GGA: ['PBE'], meta: ['TPSS', 'SCAN', 'r2SCAN'] }[k])}</td></tr>`).join('');
  mountExchange($('#ex'), data.places);
  mountBrowser(root, data);
  mountLayers(root, data);
  $('#sia').innerHTML = siliconChart(data.si);
  mountGaps(root, data.gaps, mats);
  typeset(root);
  await show();
  $('.chips [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** Choose a functional on the left, read about it on the right. */
function mountBrowser(root, data) {
  const list = root.querySelector('.fxlist'), one = root.querySelector('.fxone');
  let id = recall('fxone', 'PBE');
  list.innerHTML = Object.entries(FAMILY).map(([k, f]) => `<div><h3><i class="swatch" style="background:${f.color}"></i> ${f.name}</h3><div class="row" style="gap:8px">${FUNCTIONALS.filter(x => x.fam === k).map(x => `<button class="pill" data-f="${x.id}">${x.id === 'vdW-DF' ? 'vdW-DF family' : x.id === 'SOC' ? 'Spin–orbit' : x.id === 'TB09' ? 'TB09 (mBJ)' : nameOf(x)}</button>`).join('')}</div></div>`).join('');
  const show = () => {
    const f = FUNCTIONALS.find(x => x.id === id) || FUNCTIONALS[1], keys = f.key || (f.id === 'RPBE' ? ['RPBE', 'revPBE'] : [f.id]);
    list.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f.id));
    const rows = [];
    for (const k of keys) {
      const tag = keys.length > 1 ? `, ${pretty(k)}` : '';
      if (data.si[k]) rows.push([`Lattice constant of silicon${tag}`, `${data.si[k][0].toFixed(3)} Å`, '5.431 Å']);
      if (k in data.layers.c0) rows.push([`c of bulk MoS₂${tag}`, data.layers.c0[k] ? `${data.layers.c0[k][0].toFixed(1)} Å` : 'no binding', '12.30 Å']);
      for (const [c, n, e] of [['si', 'Gap of silicon', '1.17 eV'], ['gaas', 'Gap of GaAs', '1.52 eV']]) if (data.gaps[c][k]) rows.push([n + tag, `${data.gaps[c][k].toFixed(2)} eV`, e]);
      if (data.gaps.mos2[k]) rows.push([`Gap of a MoS₂ layer${tag}`, `${data.gaps.mos2[k].toFixed(2)} eV`, '']);
    }
    one.innerHTML = `<h3 style="font-size:26px;margin:0">${nameOf(f)} <span class="mut" style="font-size:16px;font-weight:400">${f.year}</span></h3>${f.tex()}<p>${f.idea}</p>
      <p><b>Good:</b> ${f.good}</p><p><b>Watch out:</b> ${f.bad}</p><pre class="how"><code>${f.code.map(esc).join('\n')}</code></pre>
      <p class="small mut">${f.refs.length > 1 ? 'Papers' : 'Paper'}: ${f.refs.map(cite).join('; ')}</p>
      ${f.chart === 'range' ? '<h3>How much of the exchange is exact</h3><div class="rng"></div>' : ''}
      ${f.chart === 'nio' ? `<h3>NiO with PBE+U</h3><p class="small mut">Measured gap: ${cite('sawatzky1984')}</p><table><thead><tr><th>U (eV)</th><th>Gap (eV)</th><th>Magnetic moment of Ni (μB)</th></tr></thead><tbody>${data.nio.map(r => `<tr><td>${r.u}</td><td>${r.gap.toFixed(1)}</td><td>${r.m.toFixed(2)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${rows.length ? `<h3>Our numbers</h3><table><thead><tr><th></th><th>Calculated</th><th>Measured</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}`;
    if (f.chart === 'range') mountRange(one.querySelector('.rng'), f.id);
    typeset(one);
  };
  list.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { id = b.dataset.f; remember('fxone', id); show(); if (innerWidth < 821) one.scrollIntoView({ block: 'start', behavior: 'smooth' }); }; });
  show();
}

/** Energy of MoS2 against the lattice constant c. */
function mountLayers(root, data) {
  const L = data.layers, order = ['LDA', 'PBE', 'PBEsol', 'SCAN', 'r2SCAN', 'PBE+D3(0)', 'PBE+D3(BJ)', 'vdW-DF', 'vdW-DF2', 'optB88-vdW', 'BEEF-vdW'].filter(k => L.e[k]);
  const on = new Set(['PBE', 'LDA', 'SCAN', 'PBE+D3(0)', 'optB88-vdW']), host = root.querySelector('#lsw');
  host.innerHTML = order.map(k => `<label class="check"><input type="checkbox" value="${k}" ${on.has(k) ? 'checked' : ''}><i class="swatch" style="background:${colorOf(k)}"></i>${pretty(k)}</label>`).join('');
  const c = L.c, fine = Array.from({ length: 121 }, (_, i) => c[0] + i * (19 - c[0]) / 120);
  const series = () => {
    const s = order.filter(k => on.has(k)).map(k => {
      const f = smooth(c, L.e[k]), i = fine.map(f).indexOf(Math.min(...fine.map(f)));
      return { k, color: colorOf(k), pts: fine.map(x => [x, f(x)]), dots: c.map((x, j) => [x, L.e[k][j]]).filter(p => p[0] <= 19), low: L.c0[k] ? [fine[i], f(fine[i])] : [13.2, f(13.2)] };
    });
    // names go to the right of the curves, at c = 14.6, and are moved apart
    const lab = s.map(q => ({ q, y: smooth(c, L.e[q.k])(14.4) })).sort((a, b) => b.y - a.y);
    for (let i = 1; i < lab.length; i++) lab[i].y = Math.min(lab[i].y, lab[i - 1].y - 7);
    lab.forEach(({ q, y }) => { q.label = [14.5, y - 2, pretty(q.k)]; });
    return s;
  };
  const upd = lineChart(root.querySelector('#lch'), { x: [11, 19, 1], y: [-100, 20, 20], xname: 'Lattice constant c (Å)', yname: 'Energy per atom (meV)', height: 380, at: 12.3, zone: [-61, -37], label: 'Energy of bulk MoS₂ against the distance of the layers', series: series() });
  host.querySelectorAll('input').forEach(b => { b.onchange = () => { b.checked ? on.add(b.value) : on.delete(b.value); upd({ series: series() }); }; });
}

/** Silicon with every functional, sorted, as deviation from the measured value. */
function siliconChart(si) {
  const exp = 5.431, max = 2.5;
  return `<div class="dev">${Object.entries(si).sort((a, b) => a[1][0] - b[1][0]).map(([k, [a]]) => `<div class="devrow"><b>${pretty(k)}</b><div class="axis"><i title="${pretty(k)}: ${a.toFixed(3)} Å" style="left:${50 + (a / exp - 1) * 100 / max * 50}%;background:${colorOf(k)}"></i></div></div>`).join('')}
    <div class="devrow"><span></span><div class="ticks"><span>−${max} %</span><span>measured</span><span>+${max} %</span></div></div></div>
    <details><summary>Show the numbers</summary><table><thead><tr><th></th><th>a (Å)</th><th>Bulk modulus (GPa)</th></tr></thead><tbody>${Object.entries(si).map(([k, [a, b]]) => `<tr><td>${pretty(k)}</td><td>${a.toFixed(3)}</td><td>${b}</td></tr>`).join('')}<tr><td>Measured</td><td>5.431</td><td>98</td></tr></tbody></table></details>`;
}

function mountGaps(root, gaps, mats) {
  let id = 'si';
  const ORDER = ['LDA', 'PBE', 'TPSS', 'SCAN', 'r2SCAN', 'TB09', 'GLLB-SC', 'HSE06', 'B3LYP', 'PBE0'];
  const TEXT = { si: 'LDA, PBE, TPSS and the two SCANs stay far below the measured gap. TB09, GLLB-SC and HSE06 come close. PBE0 and B3LYP go far past it: they use exact exchange at any distance, but in a solid the electrons in between weaken it. HSE06 leaves the distant part out.', gaas: 'TB09 and PBE0 end up above the measured gap, all others below it. B3LYP comes closest here, but for silicon it was far off, so never judge a functional by one crystal. Spin–orbit coupling is left out here. It would lower each gap by another 0.1 eV.', mos2: 'The measured 1.90 eV is an optical gap. Electron and hole attract each other strongly in a layer, so the gap that these methods describe should be larger than that. TB09 is missing, because it cannot be used with empty space in the cell.' };
  const show = () => {
    root.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === id));
    root.querySelector('#gtext').textContent = TEXT[id];
    const rows = ORDER.filter(k => gaps[id][k]).map(k => ({ n: pretty(k), g: gaps[id][k], c: colorOf(k) })), exp = mats.find(x => x.id === id).exp;
    rows.push({ n: id === 'mos2' ? 'Measured, optical' : 'Measured', g: exp, c: 'var(--ink)' });
    const max = Math.max(...rows.map(r => r.g));
    root.querySelector('#gaps').innerHTML = `<div class="bars wide">${rows.map(r => `<div class="bar1"><span>${r.n}</span><span class="t"><i style="width:${(r.g / max * 100).toFixed(1)}%;--c:${r.c}"></i></span><b>${r.g.toFixed(2)} eV</b></div>`).join('')}</div>`;
  };
  root.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { id = b.dataset.g; show(); }; });
  show();
}

/** Deviation of the computed lattice constant from experiment, in percent. */
function latticeChart(lat) {
  const xcs = ['LDA', 'PBE'], max = 2.5;
  const col = { LDA: 'var(--xc-LDA)', PBE: 'var(--xc-PBE)' };
  return `<div class="legend">${xcs.map(x => `<span><i class="dotk" style="background:${col[x]}"></i>${x}</span>`).join('')}</div>
  <div class="dev">${lat.map(m => `<div class="devrow"><b>${m.name}</b><div class="axis">${xcs.map(x => {
    const d = (m[x] / m.exp - 1) * 100;
    return `<i title="${x}: ${m[x].toFixed(3)} Å" style="left:${50 + d / max * 50}%;background:${col[x]}"></i>`;
  }).join('')}</div></div>`).join('')}
  <div class="devrow"><span></span><div class="ticks"><span>−${max} %</span><span>measured</span><span>+${max} %</span></div></div></div>
  <details><summary>Show the numbers</summary><div class="scroll"><table><thead><tr><th>Lattice constant (Å)</th>${xcs.map(x => `<th>${x}</th>`).join('')}<th>Measured</th></tr></thead><tbody>${lat.map(m => `<tr><td class="name">${m.name}</td>${xcs.map(x => `<td>${m[x].toFixed(3)}</td>`).join('')}<td>${m.exp.toFixed(3)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
