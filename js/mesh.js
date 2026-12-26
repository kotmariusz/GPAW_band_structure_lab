// "Ask for the points you need": which special points a k-mesh holds, how to get them, and what GPAW finds.
import { load } from './store.js';
import { reciprocal, brillouinZone, pointGroup, star, meshPoints } from './lattice.js';
import { View3D, drawZone, greek } from './view3d.js';
import { CodeView } from './codeview.js';

const near = (x, y) => { const d = x - y; return Math.abs(d - Math.round(d)) < 1e-6; };
const HALF = [.5, .5, .5];

const snap = k => k.map(x => Math.abs(x * 24 - Math.round(x * 24)) < 1e-3 ? Math.round(x * 24) / 24 : x);     // 0.333333 is 1/3

/** All symmetry copies of a k-point, in units of the reciprocal vectors; the point itself comes first. */
export const copies = (point, ops) => {
  const k = snap(point), out = [k];
  for (const W of ops) for (const s of [1, -1]) {
    const f = W.map(r => s * (r[0] * k[0] + r[1] * k[1] + r[2] * k[2]));
    if (!out.some(q => q.every((x, i) => near(x, f[i])))) out.push(f);
  }
  return out;
};

/** Is k one of the points (i + shift) / n ? */
export const isOn = (k, n, shift, dim) => k.slice(0, dim).every((x, i) => near(x * n, shift[i]));

/** Number of k-points left after crystal symmetry and time reversal. */
export function countUnique(n, shift, ops, dim) {
  const N = n ** dim, seen = new Uint8Array(N), nz = dim === 3 ? n : 1;
  // A symmetry either maps the whole mesh onto itself or takes all of it somewhere else.
  const s = shift.map((x, i) => i < dim ? x : 0);
  const good = [];
  for (const W of ops) for (const t of [1, -1]) {
    const f = W.map(r => t * (r[0] * s[0] + r[1] * s[1] + r[2] * s[2]));
    if (f.slice(0, dim).every((x, i) => near(x, s[i]))) good.push(W.map(r => r.map(x => x * t)));
  }
  const mod = x => ((x % n) + n) % n;
  let count = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < nz; c++) {
    if (seen[(a * n + b) * nz + c]) continue;
    count++;
    for (const W of good) {
      const q = W.map((r, i) => i < dim ? mod(Math.round(r[0] * (a + s[0]) + r[1] * (b + s[1]) + r[2] * (c + s[2]) - s[i])) : 0);
      seen[(q[0] * n + q[1]) * nz + q[2]] = 1;
    }
  }
  return count;
}

/**
 * Find a mesh of n points per vector for the wishes {label: true | false | null}.
 * stars: {label: symmetry copies}. Tries Γ on the mesh, then half a step, then a shift onto a point asked for.
 * Returns {shift, kind, ok}; ok is false if no such mesh exists, and the best one is returned.
 */
export function plan(n, stars, wants, dim) {
  const cand = [{ kind: 'gamma', shift: [0, 0, 0] }, { kind: 'nogamma', shift: HALF }];
  for (const l in wants) if (wants[l] && l !== 'G') for (const k of stars[l]) cand.push({ kind: l, k, shift: k.map(x => ((x * n) % 1 + 1 + 1e-9) % 1 - 1e-9) });
  const good = c => Object.entries(wants).filter(([l, w]) => w == null || w === stars[l].some(k => isOn(k, n, c.shift, dim))).length;
  const all = Object.keys(wants).length;
  // "any" for Γ means: take the usual Γ-centred mesh unless another wish needs something else
  let best = cand[0];
  for (const c of cand) if (good(c) > good(best)) best = c;
  return { ...best, ok: good(best) === all };
}

const TYPES = {
  gamma: { name: 'gamma: True', color: 'var(--xc-PBE)' },
  nogamma: { name: 'gamma: False', color: 'var(--xc-HSE06)' },
  K: { name: 'moved onto K', color: 'var(--xc-SOC)' }
};
const frac = x => ({ .5: '1/2', .25: '1/4', .75: '3/4', .375: '3/8', .625: '5/8' }[x] || (near(x * 3, 0) && x ? `${Math.round(x * 3)}/3` : String(x)));

export function meshCode(n, p, dim) {
  const size = dim === 2 ? `(${n}, ${n}, 1)` : `(${n}, ${n}, ${n})`;
  if (p.kind === 'gamma' || p.kind === 'nogamma') return [{ s: `kpts = {'size': ${size}, 'gamma': ${p.kind === 'gamma' ? 'True' : 'False'}}`, n: p.kind === 'gamma' ? 'kgamma' : 'khalf' }];
  return [
    { s: 'from ase.dft.kpoints import monkhorst_pack', n: 'kshift' }, { s: '', n: '' },
    { s: `grid = monkhorst_pack(${size})`, n: 'kshift' },
    { s: `kpts = grid - grid[0] + [${p.k.map(frac).join(', ')}]      # ${greek(p.kind).replace('Γ', 'Gamma')} is the first point`, n: 'kshift' }
  ];
}

const SETUP = {
  graphene: { mat: 'graphene', dim: 2, points: ['G', 'K', 'M'], range: [4, 18], n: 8, wants: { G: true, K: null, M: null }, turn: [0, 90] },
  si: { mat: 'si', dim: 3, points: ['G', 'X', 'L'], range: [2, 8], n: 4, wants: { G: true, X: null, L: null }, turn: [24, 14] }
};
const meV = x => x >= 10 ? x.toFixed(0) : x >= .095 ? x.toFixed(1) : x < .005 ? '0' : x.toFixed(2);

export async function mountMesh(host, { errorChart, nums }) {
  const [data, mats] = await Promise.all([load('convergence'), load('materials')]);
  const rowsOf = {
    graphene: { gamma: data.graphene.map(r => ({ n: r.n, nibz: r.nibz, e: r.energy, x: r.ef - r.dirac, gap: r.meshgap })), ...Object.fromEntries(Object.entries(data.mesh.graphene).map(([k, v]) => [k, v.map(([n, nibz, e, x, gap]) => ({ n, nibz, e, x, gap }))])) },
    si: Object.fromEntries(Object.entries(data.mesh.si).map(([k, v]) => [k, v.map(([n, nibz, e, x, gap]) => ({ n, nibz, e, x, gap }))]))
  };
  const ref = { graphene: rowsOf.graphene.gamma.at(-1), si: rowsOf.si.nogamma.at(-1) };
  const Q = {
    graphene: { e: ['Energy', 'Error of the energy per atom (meV)', r => Math.abs(r.e - ref.graphene.e) * 1000, [.01, 100], 1, '1 meV'], x: ['Fermi level', 'Distance of the Fermi level from the touching point (eV)', r => Math.abs(r.x), [.001, 10], .01, '10 meV'] },
    si: { e: ['Energy', 'Error of the energy per atom (meV)', r => Math.abs(r.e - ref.si.e) * 1000, [.001, 10000], 1, '1 meV'], x: ['Pressure', 'Error of the pressure (GPa)', r => Math.abs(r.x - ref.si.x), [.0001, 10], .1, '0.1 GPa'], gap: ['Gap on the mesh', 'Gap seen by the mesh, minus the true gap (eV)', r => Math.abs(r.gap - .57), [.001, 10], .05, '0.05 eV'] }
  };
  const seg = (name, key, vals) => `<div class="seg" role="group" aria-label="${name}">${vals.map(([v, t]) => `<button data-${key}="${v}">${t}</button>`).join('')}</div>`;
  host.classList.add('lab');
  host.innerHTML = `<div class="box">
    <div class="row" style="gap:14px 30px;align-items:end"><div class="stack-s"><b class="small">Crystal</b><div>${seg('Crystal', 'm', [['graphene', 'Graphene'], ['si', 'Silicon']])}</div></div>
      <label class="f" style="flex:1 1 240px"><span>k-mesh: <output></output></span><input type="range" step="1"></label></div>
    <div class="row wants" style="gap:14px 30px;align-items:start"></div>
    <div class="half"><div><canvas tabindex="0" aria-label="The mesh in the Brillouin zone. Drag or use the arrow keys to turn it."></canvas></div>
      <div class="stack-s"><ul class="hits"></ul><div class="nums"></div><p class="say" aria-live="polite"></p><div class="row fix" style="gap:10px"></div></div></div></div>
    <div class="kcode"></div>
    <div class="row" style="justify-content:space-between;gap:10px 24px;margin-top:20px"><h3 class="qname" style="margin:0"></h3><div class="qseg"></div></div>
    <div class="legend"></div><div class="mchart"></div><p class="small mut mnote"></p>`;
  const $ = s => host.querySelector(s), code = new CodeView($('.kcode')), range = $('input[type=range]');
  let id = 'graphene', S, mat, rec, bz, ops, stars, cart, now, q = 'e', chart;
  const n = {}, wants = {};
  for (const k in SETUP) { n[k] = SETUP[k].n; wants[k] = { ...SETUP[k].wants }; }

  const view = new View3D($('canvas'), {
    yaw: 0, pitch: 90, scene: v => {
      const N = n[id], hit = l => stars[l].some(k => isOn(k, N, now.shift, S.dim));
      drawZone(v, { mat: { ...mat, special: Object.fromEntries(S.points.map(l => [l, l === 'G' ? [0, 0, 0] : mat.special[l]])) }, rec, bz, showB: false, gap: 26,
        mesh: meshPoints(S.dim === 2 ? [N, N, 1] : [N, N, N], rec, S.dim === 2, now.shift), path: S.points.filter(l => isOn(stars[l][0], N, now.shift, S.dim)).flatMap(l => [l, ',']) });
      // every copy of a point: a filled dot if the mesh holds it, an open ring if a point you asked for is missed
      for (const l of S.points) for (const { p, k } of cart[l]) {
        if (isOn(k, N, now.shift, S.dim)) v.dot(p, 5, v.col.pick);
        else if (wants[id][l] && !hit(l)) { const c = v.project(p); v.g.beginPath(); v.g.arc(c.x, c.y, 10, 0, 7); v.g.lineWidth = 2.5; v.g.strokeStyle = v.col.hot; v.g.stroke(); }
      }
    }
  });

  function choose(next) {
    id = next; S = SETUP[id]; mat = mats.find(x => x.id === S.mat); rec = reciprocal(mat.cell); bz = brillouinZone(rec, S.dim === 2);
    ops = pointGroup(mat.cell, S.dim === 2);
    const special = { G: [0, 0, 0], ...mat.special };
    stars = Object.fromEntries(S.points.map(l => [l, copies(special[l], ops)]));
    // the copies on the surface of the zone, with their fractional coordinates
    cart = Object.fromEntries(S.points.map(l => [l, star(special[l], mat.cell, rec, ops).map(p => ({ p, k: snap(mat.cell.map(a => (a[0] * p[0] + a[1] * p[1] + a[2] * p[2]) / 2 / Math.PI)) }))]));
    [view.yaw, view.pitch] = S.turn; q = 'e';
    range.min = S.range[0]; range.max = S.range[1];
    $('.wants').innerHTML = S.points.map(l => `<div class="stack-s"><b class="small">${greek(l)} on the mesh</b><div>${seg(greek(l), 'w-' + l, l === 'G' ? [['true', 'True'], ['false', 'False'], ['null', 'any']] : [['true', 'True'], ['null', 'any']])}</div></div>`).join('');
    for (const l of S.points) host.querySelectorAll(`[data-w-${l.toLowerCase()}]`).forEach(b => { b.onclick = () => { wants[id][l] = JSON.parse(b.getAttribute(`data-w-${l.toLowerCase()}`)); upd(); }; });
    $('.qseg').innerHTML = seg('Quantity', 'q', Object.entries(Q[id]).map(([k, v]) => [k, v[0]]));
    host.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { q = b.dataset.q; upd(); }; });
    upd();
  }

  function upd() {
    const N = n[id], W = wants[id], dim = S.dim, size = m => dim === 2 ? `${m} × ${m}` : `${m} × ${m} × ${m}`;
    now = plan(N, stars, W, dim);
    range.value = N; $('output').textContent = size(N);
    host.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === id));
    for (const l of S.points) host.querySelectorAll(`[data-w-${l.toLowerCase()}]`).forEach(b => b.setAttribute('aria-pressed', b.getAttribute(`data-w-${l.toLowerCase()}`) === String(W[l])));
    host.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === q));
    const hit = Object.fromEntries(S.points.map(l => [l, stars[l].filter(k => isOn(k, N, now.shift, dim)).length]));
    $('.hits').innerHTML = S.points.map(l => `<li class="${hit[l] ? 'yes' : 'no'}"><b>${greek(l)}</b> ${hit[l] === stars[l].length ? 'is on the mesh' : hit[l] ? `is on the mesh, but only ${hit[l]} of its ${stars[l].length} copies` : 'is missed'}</li>`).join('');
    const nibz = countUnique(N, now.shift, ops, dim), full = countUnique(N, [0, 0, 0], ops, dim);
    const row = rowsOf[id][now.kind]?.find(r => r.n === N) || (now.shift.every((x, i) => i >= dim || near(x, 0)) ? rowsOf[id].gamma.find(r => r.n === N) : null);
    const out = [[nibz, 'k-points after symmetry']];
    if (row) {
      out.push([`${meV(Math.abs(row.e - ref[id].e) * 1000)} meV`, 'error of the energy per atom']);
      out.push(id === 'graphene' ? [`${Math.abs(row.x) < .001 ? '0' : Math.abs(row.x).toFixed(2)} eV`, 'Fermi level off the touching point'] : [`${row.gap.toFixed(2)} eV`, 'gap on this mesh']);
    }
    $('.nums').innerHTML = nums(out);
    // what to do if the wishes do not go together
    const others = [];
    if (!now.ok) for (let d = 1; d < 40; d++) for (const m of [N - d, N + d]) if (m >= S.range[0] && m <= S.range[1] && others.length < 2 && plan(m, stars, W, dim).ok) others.push(m);
    others.sort((a, b) => a - b);
    const yes = S.points.filter(l => W[l]).map(greek), list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
    $('.fix').innerHTML = others.map(m => `<button class="btn" data-n="${m}">Use ${size(m)}</button>`).join('');
    host.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { n[id] = +b.dataset.n; upd(); }; });
    $('.say').textContent = !now.ok
      ? others.length ? `No ${size(N)} mesh holds ${list(yes)}${W.G === false ? ' without Γ' : yes.length > 1 ? ' together' : ''}. Change the number of points.`
        : `No mesh of any size can do this. A regular mesh that holds ${list(yes)} always holds Γ too.`
      : story(id, now, N, hit, nibz, full, row);
    code.set('kpts.py', meshCode(N, now, dim));
    const [, title, f, rg, tol, tolText] = Q[id][q], kinds = Object.keys(rowsOf[id]);
    const xs = [...new Set(kinds.flatMap(k => rowsOf[id][k].map(r => r.n)))].filter(x => x <= 18).sort((a, b) => a - b);
    $('.qname').textContent = title;
    $('.legend').innerHTML = kinds.map(k => `<span><i class="dotk" style="background:${TYPES[k].color}"></i>${TYPES[k].name}</span>`).join('');
    $('.mnote').textContent = id === 'graphene' ? `Compared with a ${ref.graphene.n} × ${ref.graphene.n} mesh with Γ. The Fermi level jumps with gamma: True, because only every third mesh holds K. Tap a point to select its mesh.`
      : `Compared with ${ref.si.n} × ${ref.si.n} × ${ref.si.n} points and gamma: False. PBE, 400 eV. Tap a point to select its mesh.`;
    const cfg = { xs, range: rg, tol, tolText, unit: title.match(/\(([^)]*)\)$/)[1], xname: 'k-points along each vector', label: title, at: N, height: 280,
      series: kinds.map(k => ({ name: TYPES[k].name, color: TYPES[k].color, pts: rowsOf[id][k].filter(r => r !== ref[id] && xs.includes(r.n)).map(r => [r.n, f(r)]) })),
      pick: x => { n[id] = Math.max(S.range[0], Math.min(S.range[1], x)); upd(); } };
    chart ? chart(cfg) : chart = errorChart($('.mchart'), cfg);
    view.redraw();
  }
  host.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => choose(b.dataset.m); });
  range.oninput = () => { n[id] = +range.value; upd(); };
  choose(id);
}

function story(id, p, n, hit, nibz, full, row) {
  if (id === 'graphene') {
    if (p.kind === 'gamma') return hit.K ? `${n} is a multiple of 3, so K is on the mesh, and the Fermi level sits exactly where the bands touch.${hit.M ? ' M is there too, because the number is even.' : ''}`
      : `Γ is on the mesh, but K is not, because ${n} is not a multiple of 3. Set K to True to see two ways out.`;
    if (p.kind === 'nogamma') return `The mesh starts half a step away from Γ. A hexagonal crystal does not like that: the mesh loses part of the symmetry, so GPAW has to compute ${nibz} k-points instead of ${full}. And no mesh of this kind ever holds K.`;
    if (p.kind === 'K') return `The whole mesh is moved so that K is one of its points. Now every number of points gives the right Fermi level, not only multiples of 3. The price is some symmetry: ${nibz} k-points instead of ${full}.`;
    return `The whole mesh is moved so that M is one of its points. It loses symmetry: ${nibz} k-points instead of ${full}. This mesh was not calculated here.`;
  }
  if (p.kind === 'gamma') return hit.X ? `Γ, X and L are all on the mesh, because ${n} is even. Such special points stand for few neighbours each, so the mean over the zone converges slowly. Try gamma False.`
    : `Γ is on the mesh. X and L are not, because ${n} is odd.`;
  if (p.kind === 'nogamma') return `Half a step away from Γ the energy is much closer to the final value, for ${nibz} k-points instead of ${full}. But this mesh does not hold the band edges. Do not read the gap from it: the true PBE gap is 0.57 eV. Compute the bands along a path.`;
  return `The whole mesh is moved so that ${p.kind} is one of its points. That breaks the cubic symmetry: ${nibz} k-points instead of ${full}. This mesh was not calculated here.`;
}
