// "Convergence": labs. Every point in them is a finished GPAW calculation.
import { load } from './store.js';
import { reciprocal, brillouinZone, meshPoints, toCart } from './lattice.js';
import { View3D, drawZone } from './view3d.js';
import { m, M, typeset } from './math.js';

const mev = x => (x < 0 ? '−' : '') + (Math.abs(x) >= 100 ? Math.round(Math.abs(x)) : Math.abs(x) >= 10 ? Math.abs(x).toFixed(0) : Math.abs(x).toFixed(1));
const minus = s => String(s).replace('-', '−');

/** Redraw an SVG when its box changes size. */
function chart(host, draw) {
  host.classList.add('chart');
  host.innerHTML = '<svg role="img"></svg>';
  const go = () => host.clientWidth && draw(host.firstChild, host.clientWidth);
  new ResizeObserver(go).observe(host);
  return go;
}

/**
 * Line chart with a log scale for errors.
 * series: [{name, color, pts: [[x, y]], hollow}], x values are categories
 */
function errorChart(host, cfg) {
  let hit = null;
  const go = chart(host, (svg, W) => {
    const H = cfg.height || 260, l = 58, r = 16, t = 16, b = 42;
    const xs = cfg.xs, X = x => l + 14 + xs.indexOf(x) / Math.max(1, xs.length - 1) * (W - l - r - 28);
    const [lo, hi] = cfg.range, Y = v => t + (Math.log10(hi) - Math.log10(Math.min(hi, Math.max(lo, v)))) / (Math.log10(hi) - Math.log10(lo)) * (H - t - b);
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-label', cfg.label);
    let s = '';
    for (let e = Math.ceil(Math.log10(lo) - 1e-9); e <= Math.log10(hi) + 1e-9; e++) {
      const v = 10 ** e;
      s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end" class="tick">${v >= 1 ? v.toLocaleString('en') : +v.toFixed(4)}</text>`;
    }
    if (cfg.tol) s += `<rect x="${l}" y="${Y(cfg.tol)}" width="${W - l - r}" height="${H - b - Y(cfg.tol)}" class="okband"/><line x1="${l}" x2="${W - r}" y1="${Y(cfg.tol)}" y2="${Y(cfg.tol)}" class="tol"/><text x="${W - r - 4}" y="${t + 14}" text-anchor="end" class="tick"><tspan class="okkey">■</tspan> good enough: ${cfg.tolText}</text>`;
    const every = Math.ceil(xs.length / ((W - l) / 46));
    xs.forEach((x, i) => { if (i % every === 0 || x === cfg.at) s += `<text x="${X(x)}" y="${H - b + 19}" text-anchor="middle" class="${x === cfg.at ? 'kp now' : 'tick'}">${x}</text>`; });
    s += `<text x="${(l + W - r) / 2}" y="${H - 4}" text-anchor="middle" class="tick">${cfg.xname}</text>`;
    if (cfg.at != null) s += `<line x1="${X(cfg.at)}" x2="${X(cfg.at)}" y1="${t}" y2="${H - b}" class="cross"/>`;
    for (const q of cfg.series) {
      s += `<path d="${q.pts.map(([x, y], i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}" class="band" style="stroke:${q.color}"/>`;
      for (const [x, y] of q.pts) s += `<circle cx="${X(x)}" cy="${Y(y)}" r="${x === cfg.at ? 6.5 : 4.5}" class="pt" style="fill:${q.color}"><title>${q.name}, ${x}: ${y < lo ? 'below ' + lo : y.toPrecision(2)} ${cfg.unit}</title></circle>`;
    }
    svg.innerHTML = s;
    hit = px => xs.reduce((m, x) => Math.abs(X(x) - px) < Math.abs(X(m) - px) ? x : m, xs[0]);
  });
  if (cfg.pick) host.firstChild.addEventListener('pointerdown', e => { if (hit) cfg.pick(hit(e.clientX - host.getBoundingClientRect().left)); });
  return change => { Object.assign(cfg, change); go(); };
}

const legend = s => `<div class="legend">${s.map(x => `<span><i class="dotk" style="background:${x.color}"></i>${x.name}</span>`).join('')}</div>`;
const nums = a => a.map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');

export async function mountLab(host, which) {
  const data = await load('convergence');
  host.classList.add('lab');
  return { graphene: labGraphene, mos2: labMos2, si: labSi }[which](host, data);
}

/** The two bands of graphene close to K, for one ground state (get() returns its row). */
export function coneChart(host, get) {
  return chart(host, (svg, W) => {
    const r = get(), H = 300, l = 44, R = 10, t = 14, b = 34, E = 2;
    const x0 = r.d[0], x1 = r.d.at(-1), X = d => l + (d - x0) / (x1 - x0) * (W - l - R), Y = e => t + (E - e) / (2 * E) * (H - t - b);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    let s = `<defs><clipPath id="conec"><rect x="${l}" y="${t}" width="${W - l - R}" height="${H - t - b}"/></clipPath></defs>`;
    for (const e of [-2, -1, 0, 1, 2]) s += `<line x1="${l}" x2="${W - R}" y1="${Y(e)}" y2="${Y(e)}" class="g"/><text x="${l - 7}" y="${Y(e) + 5}" text-anchor="end">${minus(e)}</text>`;
    for (const n of [0, 1, 2, 3]) s += `<path clip-path="url(#conec)" class="ln2" d="${r.d.map((d, m) => (m ? 'L' : 'M') + X(d).toFixed(1) + ' ' + Y(r.bands[m][n]).toFixed(1)).join('')}"/>`;
    s += `<line x1="${l}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" class="ef"/><text x="${W - R - 4}" y="${Y(0) - 7}" text-anchor="end" class="eft">Fermi level</text>
      <circle cx="${X(0)}" cy="${Y(r.dirac - r.ef)}" r="6" class="${r.hasK ? 'on' : 'off'}"/>
      <text x="${X(0)}" y="${H - 10}" text-anchor="middle" class="k">K</text><text x="${l + 6}" y="${H - 10}">← M</text><text x="${W - R - 4}" y="${H - 10}" text-anchor="end">Γ →</text>`;
    svg.innerHTML = s;
    svg.setAttribute('aria-label', `Bands near K. The Dirac point is ${mev(1000 * (r.dirac - r.ef))} meV from the Fermi level.`);
  });
}

async function labGraphene(host, data) {
  const mat = (await load('materials')).find(m => m.id === 'graphene'), rec = reciprocal(mat.cell), bz = brillouinZone(rec, true);
  const rows = data.graphene, best = rows.at(-1).energy;
  let i = rows.findIndex(r => r.n === 8);
  host.innerHTML = `<div class="box"><label class="f">k-mesh: <output></output><input id="lab-n" type="range" min="0" max="${rows.length - 1}" value="${i}"></label>
    <div class="half"><div><canvas tabindex="0" aria-label="The k-mesh in the Brillouin zone of graphene"></canvas></div><div><div class="cone"></div></div></div>
    <div class="nums"></div><p class="say" aria-live="polite"></p></div>
    <h3>Error of the energy per atom (meV)</h3>
    ${legend([{ name: 'K is on the mesh', color: 'var(--xc-PBE)' }, { name: 'K is missed', color: 'var(--xc-HSE06)' }])}
    <div class="err"></div>
    <p class="small mut">Compared with a ${rows.at(-1).n} × ${rows.at(-1).n} mesh. Meshes with K approach the final energy from above, meshes without K from below, so a test that mixes them jumps up and down. For the energy alone a mesh without K can look better, as 8 × 8 does here by accident. For the Fermi level it is always worse.</p>`;
  const K = toCart(mat.special.K, rec);
  const view = new View3D(host.querySelector('canvas'), {
    yaw: 0, pitch: 90, scene: v => {
      const r = rows[i];
      drawZone(v, { mat: { ...mat, special: { G: [0, 0, 0], K: mat.special.K } }, rec, bz, stars: {}, showB: false, mesh: meshPoints([r.n, r.n, 1], rec, true), path: r.hasK ? ['K'] : [], gap: 26 });
      const q = v.project(K);
      v.g.beginPath(); v.g.arc(q.x, q.y, 11, 0, 7); v.g.lineWidth = 3; v.g.strokeStyle = r.hasK ? v.col.pick : v.col.hot; v.g.stroke();
    }
  });
  const cone = coneChart(host.querySelector('.cone'), () => rows[i]);
  const col = { true: 'var(--xc-PBE)', false: 'var(--xc-HSE06)' };
  const err = errorChart(host.querySelector('.err'), {
    xs: rows.slice(0, -1).map(r => r.n), range: [.1, 1000], unit: 'meV', tol: 1, tolText: '1 meV', xname: 'k-points along each vector', label: 'Energy error against the k-mesh', at: rows[i].n,
    series: [true, false].map(k => ({ name: k ? 'K on the mesh' : 'K missed', color: col[k], pts: rows.slice(0, -1).filter(r => r.hasK === k).map(r => [r.n, Math.abs(r.energy - best) * 1000]) })),
    pick: n => { i = rows.findIndex(r => r.n === n); host.querySelector('#lab-n').value = i; upd(); }
  });
  function upd() {
    const r = rows[i], d = 1000 * (r.dirac - r.ef);
    host.querySelector('output').textContent = `${r.n} × ${r.n}`;
    host.querySelector('.nums').innerHTML = nums([
      [`${Math.abs(d) < .5 ? '0' : mev(d)} meV`, 'Dirac point, measured from the Fermi level'],
      [`${r.meshgap < .001 ? '0' : r.meshgap.toFixed(1)} eV`, 'gap that this mesh sees'],
      [r.nibz, 'k-points to compute after symmetry']]);
    host.querySelector('.say').textContent = r.hasK
      ? `K is one of the mesh points, so the program knows that the bands touch. The Fermi level sits exactly on the crossing.`
      : `No mesh point lies on K. The program sees a gap of ${r.meshgap.toFixed(1)} eV and puts the Fermi level somewhere inside it. In the plot, graphene looks doped although it is not.`;
    view.redraw(); cone(); err({ at: r.n });
  }
  host.querySelector('#lab-n').oninput = e => { i = +e.target.value; upd(); };
  upd();
}

const C3 = { energy: 'var(--mut)', force: 'var(--xc-PBE)', p: 'var(--xc-HSE06)' };

function labMos2(host, data) {
  const rows = data.mos2.ecut, ref = rows.at(-1), xs = rows.slice(0, -1).map(r => r.ecut);
  let at = 400;
  const e = r => ({ force: Math.abs(r.force - ref.force) * 1000, p: Math.abs(r.p - ref.p), gap: Math.abs(r.gap - ref.gap) * 1000 });
  host.innerHTML = `<div class="box"><label class="f">Cutoff: <output></output><input id="lab-e" type="range" min="0" max="${xs.length - 1}" value="${xs.indexOf(at)}"></label><div class="nums"></div><p class="say" aria-live="polite"></p></div>
    <div class="half"><div class="stack-s"><h3>Error of the force on S (meV/Å)</h3><div class="c1"></div></div><div class="stack-s"><h3>Error of the pressure (GPa)</h3><div class="c2"></div></div></div>
    <p class="small mut">Compared with ${ref.ecut} eV. Bulk 2H-MoS₂ with a = 3.16 Å and c = 12.29 Å, PBE, ${ref.k.join(' × ')} k-points.</p>`;
  const set = x => { at = x; host.querySelector('#lab-e').value = xs.indexOf(x); upd(); };
  const mk = (sel, key, color, range, tol, tolText, unit) => errorChart(host.querySelector(sel), {
    xs, range, tol, tolText, unit, xname: 'cutoff (eV)', at, label: `Error of the ${key} against the cutoff`, pick: set, height: 250,
    series: [{ name: key === 'p' ? 'Pressure' : 'Force', color, pts: rows.slice(0, -1).map(r => [r.ecut, e(r)[key]]) }]
  });
  const c1 = mk('.c1', 'force', C3.force, [.1, 1000], 5, '5 meV/Å', 'meV/Å'), c2 = mk('.c2', 'p', C3.p, [.001, 100], .1, '0.1 GPa', 'GPa');
  function upd() {
    const r = rows.find(x => x.ecut === at), d = e(r);
    host.querySelector('output').textContent = at + ' eV';
    host.querySelector('.nums').innerHTML = nums([[`${mev(d.force)} meV/Å`, 'error of the force on sulfur'], [`${d.p >= 10 ? d.p.toFixed(0) : d.p.toFixed(d.p < .095 ? 3 : 1)} GPa`, 'error of the pressure'], [`${mev(d.gap)} meV`, 'error of the band gap']]);
    const f = d.force <= 5, p = d.p <= .1;
    host.querySelector('.say').textContent = f && p ? 'Forces and pressure are both good enough. This cutoff can relax the cell under pressure.'
      : f ? `The force looks fine here, but the pressure is off by ${d.p >= 1 ? d.p.toFixed(1) : d.p.toFixed(2)} GPa. A cell relaxed “at 5 GPa” with this cutoff would end up at the wrong volume.`
        : 'Neither the force nor the pressure can be trusted yet.';
    c1({ at }); c2({ at });
  }
  host.querySelector('#lab-e').oninput = ev => { at = xs[+ev.target.value]; upd(); };
  upd();
}

function labSi(host, data) {
  const rows = data.si, es = [...new Set(rows.map(r => r.ecut))], ks = [...new Set(rows.map(r => r.k))];
  const ref = rows.find(r => r.ecut === es.at(-1) && r.k === ks.at(-1));
  let ec = 300, k = 4;
  const Q = {
    energy: ['Energy', 'meV per atom', r => Math.abs(r.energy - ref.energy) * 1000, 1],
    force: ['Force', 'meV/Å', r => Math.abs(r.force - ref.force) * 1000, 5],
    p: ['Pressure', 'GPa', r => Math.abs(r.p - ref.p), .1]
  };
  host.innerHTML = `<div class="split"><div class="stack-s"><div class="box"><label class="f">Cutoff: <output id="oe"></output><input id="si-e" type="range" min="0" max="${es.length - 1}" value="${es.indexOf(ec)}"></label>
    <label class="f">k-mesh: <output id="ok"></output><input id="si-k" type="range" min="0" max="${ks.length - 1}" value="${ks.indexOf(k)}"></label><div class="nums"></div><p class="say" aria-live="polite"></p></div></div>
    <div class="stack-s"><h3>Which settings are good enough?</h3><div class="seg" role="group" aria-label="Quantity">${Object.entries(Q).map(([q, v]) => `<button data-q="${q}" aria-pressed="${q === 'p'}">${v[0]}</button>`).join('')}</div>
    <div class="heat"></div><p class="small mut" id="heatnote"></p></div></div>`;
  let q = 'p';
  const heat = host.querySelector('.heat');
  const upd = () => {
    const r = rows.find(x => x.ecut === ec && x.k === k);
    host.querySelector('#oe').textContent = ec + ' eV';
    host.querySelector('#ok').textContent = `${k} × ${k} × ${k}, ${r.nibz} points after symmetry`;
    host.querySelector('.nums').innerHTML = nums(Object.values(Q).map(([n, u, f]) => [`${f(r) >= 100 ? Math.round(f(r)) : f(r) >= 10 ? f(r).toFixed(0) : f(r) >= 1 ? f(r).toFixed(1) : f(r).toFixed(2)} ${u.split(' ')[0]}`, `error of the ${n.toLowerCase()}${u.includes(' ') ? ', ' + u.slice(u.indexOf(' ') + 1) : ''}`]));
    const bad = Object.values(Q).filter(([, , f, t]) => f(r) > t).map(([n]) => n.toLowerCase());
    const better = es.indexOf(ec) < es.length - 1 && rows.find(x => x.ecut === es[es.length - 1] && x.k === k), denser = rows.find(x => x.ecut === ec && x.k === ks.at(-1));
    let tip = '';
    if (bad.length) {
      const g = x => Object.values(Q).filter(([, , f, t]) => f(x) > t).length;
      tip = better && g(better) === 0 ? ' Raise the cutoff; the mesh is fine.' : g(denser) === 0 ? ' Use a denser mesh; the cutoff is fine.' : ' Both the cutoff and the mesh have to go up.';
    }
    host.querySelector('.say').textContent = bad.length ? `Not good enough yet: ${bad.join(', ').replace(/, (\w+)$/, ' and $1')}.${tip}` : 'Energy, force and pressure are all within the tolerance.';
    const [, u, f, tol] = Q[q];
    heat.innerHTML = `<div class="scroll"><table class="grid2"><thead><tr><th>Cutoff</th>${ks.map(x => `<th>${x}³</th>`).join('')}</tr></thead><tbody>${es.map(e => `<tr><th>${e} eV</th>${ks.map(x => {
      const v = f(rows.find(y => y.ecut === e && y.k === x)), ok = v <= tol;
      return `<td><button data-e="${e}" data-k="${x}" class="${ok ? 'ok' : ''} ${e === ec && x === k ? 'sel' : ''}" aria-label="${e} eV, ${x} k-points: ${v.toPrecision(2)} ${u}">${v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1) : v < .005 ? '0' : v.toFixed(2)}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
    host.querySelector('#heatnote').textContent = `Error in ${u}, compared with ${ref.ecut} eV and ${ref.k}³ k-points. Green cells are within ${tol} ${u}. Tap a cell to select it.`;
    heat.querySelectorAll('button').forEach(b => { b.onclick = () => { ec = +b.dataset.e; k = +b.dataset.k; host.querySelector('#si-e').value = es.indexOf(ec); host.querySelector('#si-k').value = ks.indexOf(k); upd(); }; });
  };
  host.querySelector('#si-e').oninput = e => { ec = es[+e.target.value]; upd(); };
  host.querySelector('#si-k').oninput = e => { k = ks[+e.target.value]; upd(); };
  host.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { q = b.dataset.q; host.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); }; });
  upd();
}

/** Error of force and pressure for diamond, where the effect is large. */
function diamondTable(host, rows) {
  const ref = rows.at(-1), f = r => Math.abs(r.force - ref.force) * 1000, p = r => Math.abs(r.p - ref.p);
  const cell = (v, tol, u) => `<td class="${v <= tol ? 'okc' : ''}">${v >= 10 ? v.toFixed(0) : v.toFixed(1)}${u}</td>`;
  host.innerHTML = `<table><thead><tr><th>Cutoff</th><th>Force error</th><th>Pressure error</th></tr></thead><tbody>${rows.slice(0, -1).filter(r => r.ecut >= 300)
    .map(r => `<tr><th>${r.ecut} eV</th>${cell(f(r), 5, ' meV/Å')}${cell(p(r), .25, ' GPa')}</tr>`).join('')}</tbody></table>
    <p class="small mut" style="margin-top:10px">Compared with ${ref.ecut} eV. Green: within 5 meV/Å, or 0.25 GPa.</p>`;
}

export async function showConvergence(root) {
  root.innerHTML = `
  <section class="band stage"><h1>Converged for what?</h1>
    <p class="lead">There is no single right cutoff or k-mesh. It depends on what you want to know: a band shape, an energy, a force, or a pressure. Move the sliders and watch which one settles first. Every point is a finished GPAW calculation.</p></section>
  <section class="band"><h2>Graphene: the mesh has to hit K</h2>
    <p>The bands of graphene touch at one point only. If the mesh misses it, the shape of the bands is still right, but the Fermi level is not.</p><div id="l1"></div></section>
  <section class="band tint"><h2>Ask for the points you need</h2>
    <p>The option <code>gamma</code> says whether Γ is on the mesh. There is no such switch for K, M, X or L, but you can still get them: take the right number of points, or move the whole mesh. Set the points you need to True and see what comes out. The numbers are from GPAW.</p><div id="l5"></div></section>
  <section class="band"><h2>Why half a step helps silicon, and not graphene</h2>
    <p>A mesh replaces an average over the whole zone by an average over N points. To see the error, write the function as a sum of waves, one for each lattice vector R of the crystal:</p>
    ${M`f(\mathbf k) = \sum_{\mathbf R} f_{\mathbf R}\, e^{i\mathbf k\cdot\mathbf R} \qquad \frac1N\sum_{\mathbf k\,\in\,\text{mesh}} f(\mathbf k) = f_0 + \sum_{\mathbf T\neq 0} f_{n\mathbf T}\; e^{i\mathbf k_0\cdot n\mathbf T}`}
    <p>f₀ is the exact average. The rest is the error. It comes from lattice vectors that are n times a lattice vector T, because there every mesh point sees the same value. ${m`f_{\mathbf R}`} gets small quickly when R gets long, so the shortest T matter most. ${m`\mathbf k_0`} is the first point of the mesh, and it decides the signs.</p>
    <p>Add up the signs ${m`e^{i\mathbf k_0\cdot n\mathbf T}`} for the nearest T:</p>
    <div class="scroll"><table style="max-width:640px"><thead><tr><th>Crystal</th><th>gamma True</th><th>gamma False</th><th>moved onto K</th></tr></thead><tbody>
      <tr><td>Silicon, 12 neighbours</td><td>+12</td><td><b>6 − 6 = 0</b></td><td></td></tr><tr><td>Graphene, 6 neighbours</td><td>+6</td><td>2 − 4 = −2</td><td>6 × (−½) = −3</td></tr></tbody></table></div>
    <p>In silicon half a step makes the largest error cancel, without one extra k-point. With 5 × 5 × 5 points the energy is off by 32 meV with <code>gamma: True</code>, and by 0.2 meV with <code>gamma: False</code>. In graphene the signs do not cancel, and the half step also costs symmetry. There the point K matters more.</p>
    <h3>Which mesh should you take?</h3>
    <div class="scroll"><table class="wide lefty"><thead><tr><th>Crystal</th><th>Start with</th><th>Reason</th></tr></thead><tbody>
      <tr><td>Graphene, h-BN, MoS₂, other hexagonal crystals</td><td><code>gamma: True</code>, a multiple of 3</td><td>keeps the symmetry and holds K; take a multiple of 6 if you need M as well</td></tr>
      <tr><td>Silicon, GaAs, other cubic semiconductors</td><td><code>gamma: False</code> for energies, forces and pressure</td><td>the largest error cancels</td></tr>
      <tr><td>The gap is read from the mesh itself</td><td><code>gamma: True</code>, and check the points of the band edges</td><td>a mesh only knows the k-points it holds</td></tr>
      <tr><td>Metals</td><td>either, but dense</td><td>the sharp edge between filled and empty states decides, together with the smearing</td></tr></tbody></table></div></section>
  <section class="band tint"><h2>Silicon: here the <span class="nb">k-mesh</span> decides</h2>
    <p>One atom is moved by 0.05 Å, so there is a real force to converge. The wave functions of silicon are smooth, so its force and pressure hardly care about the cutoff. They do need a dense k-mesh.</p><div id="l2"></div></section>
  <section class="band"><h2>Bulk MoS₂: the pressure settles last</h2>
    <p>Molybdenum and sulfur need more plane waves than silicon. Before you relax a cell at a given pressure, ask how well your settings know the pressure at all.</p><div id="l3"></div></section>
  <section class="band tint"><h2>Why the pressure needs a higher cutoff</h2><div class="split"><div class="stack-s">
    <p>The basis holds all plane waves below the cutoff. When the cell shrinks, the plane waves spread apart and fewer of them fit under the same limit. The energy rises a little for a reason that has nothing to do with the crystal. That false slope is called <b>Pulay stress</b>. A higher cutoff makes it small, because the waves that come and go no longer matter.</p>
    <p>Forces do not have this problem: plane waves fill the cell evenly and do not follow the atoms.</p></div>
    <div class="stack-s"><h3>Diamond, one atom moved by 0.03 Å</h3><div id="l4"></div></div></div></section>`;
  diamondTable(root.querySelector('#l4'), (await load('convergence')).diamond);
  typeset(root);
  await Promise.all([(await import('./mesh.js')).mountMesh(root.querySelector('#l5'), { errorChart, nums }), mountLab(root.querySelector('#l1'), 'graphene'), mountLab(root.querySelector('#l2'), 'si'), mountLab(root.querySelector('#l3'), 'mos2')]);
}
