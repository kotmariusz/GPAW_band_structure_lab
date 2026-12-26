// "Modes": plane waves, a grid, or atomic orbitals. A small solver to play with, the theory, and GPAW runs in all three.
import { load, recall, remember } from './store.js';
import { m, M, typeset } from './math.js';
import { lineChart, smooth } from './pressure.js';
import { CodeView } from './codeview.js';
import { MODES } from './codegen.js';
import { cite } from './sources.js';
import { film } from './theory.js';
import { A, T, STENCIL, SETS, exact, planeWaves, grid, orbitals, piBands } from './wave1d.js';

const NAME = { pw: 'Plane waves', fd: 'Grid', lcao: 'Atomic orbitals' };
const minus = s => String(s).replace('-', '−');
const nums = a => a.map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');
const seg = (name, key, vals) => `<div class="seg" role="group" aria-label="${name}">${vals.map(([v, t]) => `<button data-${key}="${v}">${t}</button>`).join('')}</div>`;
const press = (host, key, v) => host.querySelectorAll(`[data-${key}]`).forEach(b => b.setAttribute('aria-pressed', b.getAttribute(`data-${key}`) === String(v)));

/** Draws again whenever the width of the host changes. */
const watch = (host, draw) => { new ResizeObserver(draw).observe(host); return draw; };
const svg = (W, H, label, s) => `<svg role="img" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-label="${label}">${s}</svg>`;

/** Turns the phase of a wave so that its real part is as large as possible, and positive just right of an atom. */
function upright(at, shift) {
  let re = 0, im = 0;
  for (let x = 0; x < A; x += .05) { const [a, b] = at(x); re += a * a - b * b; im += 2 * a * b; }
  let t = -Math.atan2(im, re) / 2;
  const [a, b] = at(shift + .3);
  if (a * Math.cos(t) - b * Math.sin(t) < 0) t += Math.PI;
  return t;
}
/** The phase that brings one wave closest to another. */
function towards(from, to, xs) {
  let re = 0, im = 0;
  for (const x of xs) { const [a, b] = from(x), [c, d] = to(x); re += a * c + b * d; im += a * d - b * c; }
  return Math.atan2(im, re);
}
const real = ([a, b], t) => a * Math.cos(t) - b * Math.sin(t);

/** The row of atoms on the dark panel: choose a basis, see the wave, the stored numbers and the bands. */
export function mountSolver(host) {
  const s = { mode: 'pw', cut: 45, n: 5, near: 3, slide: 0, set: 'sz', k: .5, band: 0, ...recall('solver', {}) };
  host.innerHTML = `
    <div class="row" style="gap:12px 26px">${seg('Kind of basis', 'mo', Object.entries(NAME))}<div class="row knobs" style="gap:10px 26px;flex:1 1 300px"></div></div>
    <div class="pair" style="margin-top:18px">
      <div class="stack-s"><h2 style="font-size:20px">One wave along the row of atoms</h2>
        <div class="legend"><span><i class="swatch" style="background:var(--stage-soft);height:7px"></i>exact</span><span><i class="swatch" style="background:var(--pick)"></i><span data-now></span></span><span data-extra><i class="swatch" style="background:var(--hot)"></i><span></span></span></div>
        <div class="wave chart"></div>
        <h2 style="font-size:20px" class="kept"></h2><div class="list chart"></div></div>
      <div class="stack-s"><h2 style="font-size:20px">Its energy, for every k</h2><p class="small mut">Tap or drag to pick another wave.</p><div class="bands chart" style="cursor:crosshair;touch-action:pan-y"></div>
        <div class="nums"></div><p class="say" aria-live="polite" style="min-height:6.2em"></p></div>
    </div>`;
  const $ = q => host.querySelector(q), knobs = $('.knobs');
  const shift = () => s.mode === 'fd' ? s.slide * A / s.n : 0;
  const solve = k => s.mode === 'pw' ? planeWaves(k, s.cut) : s.mode === 'fd' ? grid(k, s.n, { near: s.near, shift: shift() }) : orbitals(k, s.set);
  const K = Array.from({ length: 25 }, (_, i) => i / 24), line = K.map(k => [...exact(k * Math.PI / A).e.slice(0, 3)]);
  let one, ref, lines;

  function controls() {
    press(host, 'mo', s.mode);
    knobs.innerHTML = {
      pw: `<label class="f" style="flex:1 1 260px"><span>Cutoff energy = <output data-o></output></span><input type="range" data-r="cut" min="5" max="250" step="5"></label>`,
      fd: `<label class="f" style="flex:1 1 200px"><span>Grid spacing h = <output data-o></output></span><input type="range" data-r="n" min="4" max="16" step="1"></label>
        <label class="f" style="flex:1 1 200px"><span>Slide the atoms by <output data-o2></output></span><input type="range" data-r="slide" min="0" max="1" step="0.05"></label>
        <div class="stack-s"><b class="small">Neighbours on each side</b><div style="margin-top:4px">${seg('Neighbours on each side', 'ne', [[1, 1], [2, 2], [3, 3]])}</div></div>`,
      lcao: `<div class="stack-s"><b class="small">Orbitals of each atom</b><div style="margin-top:4px">${seg('Basis set', 'se', [['sz', 'sz'], ['szp', 'szp'], ['dz', 'dz'], ['dzp', 'dzp']])}</div></div>`
    }[s.mode];
    knobs.querySelectorAll('input').forEach(i => { i.value = i.dataset.r === 'n' ? 20 - s.n : s[i.dataset.r]; i.oninput = () => { s[i.dataset.r] = i.dataset.r === 'n' ? 20 - i.value : +i.value; show(); }; });
    knobs.querySelectorAll('[data-ne]').forEach(b => { b.onclick = () => { s.near = +b.dataset.ne; show(); }; });
    knobs.querySelectorAll('[data-se]').forEach(b => { b.onclick = () => { s.set = b.dataset.se; show(); }; });
    show();
  }

  const drawWave = watch($('.wave'), () => {
    const box = $('.wave'), W = box.clientWidth, H = 226, l = 6, r = 6;
    if (!W || !ref) return;
    const x0 = -A / 2, x1 = 3.5 * A, X = x => l + (x - x0) / (x1 - x0) * (W - l - r), Y = v => 98 - v * 80, d = shift();
    const curve = f => { let o = ''; for (let i = 0; i <= 240; i++) { const x = x0 + i / 240 * (x1 - x0); o += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(f(x)).toFixed(1); } return o; };
    let g = `<line x1="${l}" x2="${W - r}" y1="${Y(0)}" y2="${Y(0)}" class="g"/>`;
    for (let j = 0; j < 4; j++) g += `<circle cx="${X(j * A + d)}" cy="${H - 20}" r="9" style="fill:var(--stage-soft)"/>`;
    g += `<path d="${curve(x => real(ref.at(x), ref.turn))}" class="band" style="stroke:var(--stage-soft);stroke-width:7;opacity:.75"/>`;
    if (one) {
      if (s.mode === 'lcao') SETS[s.set].forEach((_, i) => { for (let R = -1; R <= 4; R++) g += `<path d="${curve(x => real(one.part(i, R, x), one.turn))}" class="band" style="stroke:var(--hot);stroke-width:1.5;opacity:.8"/>`; });
      if (s.mode === 'fd') {
        const h = A / s.n;
        for (let i = Math.ceil(x0 / h); i <= Math.floor(x1 / h); i++) { const v = real(one.value(i), one.turn); g += `<line x1="${X(i * h)}" x2="${X(i * h)}" y1="${H - 34}" y2="${H - 6}" class="g" style="opacity:.7"/><line x1="${X(i * h)}" x2="${X(i * h)}" y1="${Y(0)}" y2="${Y(v)}" style="stroke:var(--pick);stroke-width:1.5;opacity:.6"/><circle cx="${X(i * h)}" cy="${Y(v)}" r="5" style="fill:var(--pick);stroke:#004651;stroke-width:1.5"/>`; }
      } else g += `<path d="${curve(x => real(one.at(x), one.turn))}" class="band" style="stroke:var(--pick);stroke-width:2.5"/>`;
    }
    box.innerHTML = svg(W, H, 'The wave along four atoms, exact and in the chosen basis', g);
  });

  const drawList = watch($('.list'), () => {
    const box = $('.list'), W = box.clientWidth, H = 128, mid = 54;
    if (!W || !ref) return;
    // plane waves: also the ones that were left out, as empty bars
    let bars = [];
    if (s.mode === 'pw') {
      const all = ref.stored.filter(([g]) => Math.abs(g) < 10), kept = new Map(one ? one.stored.map(([g, c]) => [g.toFixed(3), c]) : []);
      const sign = one ? Math.sign(ref.stored.reduce((t, [g, c]) => t + c * (kept.get(g.toFixed(3)) || 0), 0)) : 1;
      bars = all.map(([g, c]) => { const e = T * (s.k * Math.PI / A + g) ** 2, v = kept.get(g.toFixed(3)); return { v: v ?? c * sign, out: v == null, t: e.toFixed(0) }; });
    } else if (one) bars = one.stored.map(([name, c], i) => s.mode === 'fd' ? { v: real(c, one.turn), t: i % 2 && s.n > 10 ? '' : i } : { v: c, t: { s: 's', z: 's′', p: 'p' }[name] });
    // the sign of a whole wave is free: show the largest number upwards
    if (s.mode !== 'fd' && bars.length && bars.reduce((a, b) => Math.abs(b.v) > Math.abs(a.v) ? b : a).v < 0) bars.forEach(b => { b.v = -b.v; });
    const wide = Math.min(64, (W - 8) / Math.max(1, bars.length)), w = Math.min(34, wide - 3), left = (W - wide * bars.length) / 2, top = Math.max(.75, ...bars.map(b => Math.abs(b.v)));
    let g = `<line x1="4" x2="${W - 4}" y1="${mid}" y2="${mid}" class="g"/>`;
    bars.forEach((b, i) => {
      const x = left + i * wide + wide / 2, y = b.v / top * 46, h = Math.max(b.out ? 5 : 2, Math.abs(y));
      g += `<rect x="${x - w / 2}" y="${y > 0 ? mid - h : mid}" width="${w}" height="${h}" rx="2" style="${b.out ? `fill:none;stroke:var(--stage-soft);stroke-width:1.5${h > 12 ? ';stroke-dasharray:4 3' : ''}` : 'fill:var(--pick)'}"/><text x="${x}" y="118" text-anchor="middle">${b.t}</text>`;
    });
    box.innerHTML = svg(W, H, 'The stored numbers as bars', g);
  });

  const LO = -17, HI = 36;
  const drawBands = watch($('.bands'), () => {
    const box = $('.bands'), W = box.clientWidth, H = 300, l = 44, r = 10, t = 10, b = 32;
    if (!W || !lines) return;
    const X = k => l + k * (W - l - r), Y = e => t + (HI - e) / (HI - LO) * (H - t - b);
    const path = (rows, n) => rows.map((e, i) => (i ? 'L' : 'M') + X(K[i]).toFixed(1) + ' ' + Y(e[n]).toFixed(1)).join('');
    let g = '';
    for (let e = -10; e <= 30; e += 10) g += `<line x1="${l}" x2="${W - r}" y1="${Y(e)}" y2="${Y(e)}" class="g"/><text x="${l - 8}" y="${Y(e) + 5}" text-anchor="end">${minus(e)}</text>`;
    g += `<text x="${X(0)}" y="${H - 8}" text-anchor="middle" class="k">0</text><text x="${X(1)}" y="${H - 8}" text-anchor="end" class="k">π/a</text><text x="${X(.5)}" y="${H - 8}" text-anchor="middle">k</text><text x="13" y="${(H - b) / 2}" text-anchor="middle" transform="rotate(-90 13 ${(H - b) / 2})">Energy (eV)</text>`;
    g += `<line x1="${X(s.k)}" x2="${X(s.k)}" y1="${t}" y2="${H - b}" style="stroke:var(--stage-soft);stroke-width:1.5;stroke-dasharray:4 4"/>`;
    for (let n = 0; n < 3; n++) g += `<path d="${path(line, n)}" class="band" style="stroke:var(--stage-soft);stroke-width:7;opacity:.75"/>`;
    for (let n = 0; n < 3; n++) {                 // near the cutoff the number of waves, and so of bands, changes with k
      let d = '', pen = false;
      lines.forEach((e, i) => { if (e[n] === undefined) { pen = false; return; } d += (pen ? 'L' : 'M') + X(K[i]).toFixed(1) + ' ' + Math.max(-99, Math.min(999, Y(e[n]))).toFixed(1); pen = true; });
      if (d) g += `<path d="${d}" class="band" style="stroke:var(--pick);stroke-width:2.5"/>`;
    }
    g += `<text x="${X(.02)}" y="${Y(-12) - 8}">filled</text><text x="${X(.02)}" y="${Y(8)}">empty</text>`;
    g += one ? `<circle cx="${X(s.k)}" cy="${Y(one.e)}" r="7" class="on"/>` : `<circle cx="${X(s.k)}" cy="${Y(ref.e)}" r="7" style="fill:none;stroke:var(--hot);stroke-width:3"/>`;
    box.innerHTML = svg(W, H, 'Energies of the row of atoms against k, exact and in the chosen basis', g);
    box.back = (x, y) => [Math.max(0, Math.min(1, (x - l) / (W - l - r))), HI - (y - t) / (H - t - b) * (HI - LO)];
  });
  const box = $('.bands');
  const go = e => {
    const q = box.getBoundingClientRect(), [k, en] = box.back(e.clientX - q.left, e.clientY - q.top);
    s.k = Math.round(k * 24) / 24;
    const row = line[Math.round(s.k * 24)];
    s.band = row.reduce((best, v, i) => Math.abs(v - en) < Math.abs(row[best] - en) ? i : best, 0);
    show();
  };
  box.addEventListener('pointerdown', e => { box.drag = true; try { box.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } go(e); });
  box.addEventListener('pointermove', e => { if (box.drag) go(e); });
  for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { box.drag = false; });

  function show() {
    remember('solver', s);
    press(host, 'ne', s.near); press(host, 'se', s.set);
    const k = s.k * Math.PI / A, d = shift(), best = exact(k, { shift: d }), sys = solve(k);
    ref = { ...best.state(s.band), e: best.e[s.band] };
    ref.turn = upright(ref.at, d);
    lines = K.map(q => [...solve(q * Math.PI / A).e.slice(0, 3)]);
    one = null;
    if (sys.e[s.band] !== undefined) {
      one = { ...sys.state(s.band), e: sys.e[s.band] };
      const xs = s.mode === 'fd' ? Array.from({ length: s.n }, (_, i) => i * A / s.n) : Array.from({ length: 48 }, (_, i) => i * A / 48);
      one.turn = ref.turn + towards(one.at, ref.at, xs);
    }
    const off = one ? 1000 * (one.e - ref.e) : 0, meV = Math.abs(off) < .05 ? '0.0' : (off > 0 ? '+' : '') + (Math.abs(off) < 10 ? off.toFixed(1) : off.toFixed(0));
    $('[data-o]') && ($('[data-o]').textContent = s.mode === 'pw' ? `${s.cut} eV` : `${(A / s.n).toFixed(2)} Å, ${s.n} points per atom`);
    $('[data-o2]') && ($('[data-o2]').textContent = `${s.slide.toFixed(2)} of a grid step`);
    $('[data-now]').textContent = { pw: `with ${sys.size} plane ${sys.size === 1 ? 'wave' : 'waves'}`, fd: 'values on the grid', lcao: 'sum of the orbitals' }[s.mode];
    $('[data-extra]').hidden = s.mode !== 'lcao'; $('[data-extra] span').textContent = 'the single orbitals';
    $('.kept').textContent = `What the computer keeps: ${sys.size} ${sys.size === 1 ? 'number' : 'numbers'}`;
    $('.nums').innerHTML = nums([[`${minus(ref.e.toFixed(2))} eV`, 'exact energy'], [one ? `${minus(one.e.toFixed(2))} eV` : 'none', 'in this basis'], [one ? `${minus(meV)} meV` : '–', 'difference']]);
    $('.say').textContent = say(sys, off);
    drawWave(); drawList(); drawBands();
  }
  function say(sys, off) {
    if (s.mode === 'pw') {
      if (!one) return `With ${sys.size === 1 ? 'one plane wave' : sys.size + ' plane waves'} there ${sys.size === 1 ? 'is only one band' : `are only ${sys.size} bands`}. Raise the cutoff to see this one.`;
      return `${s.cut < 100 ? 'The number under each bar is the kinetic energy of that plane wave in eV. Empty bars: waves above the cutoff, which are left out.' : 'The waves that are still missing have tiny amplitudes.'} Every energy lies above the exact one, and it can only fall when you raise the cutoff.${off > 100 ? ' Move the slider and watch.' : ''}`;
    }
    if (s.mode === 'fd') {
      const e = Array.from({ length: 11 }, (_, i) => grid(s.k * Math.PI / A, s.n, { near: s.near, shift: i / 10 * A / s.n }).e[s.band]), egg = 1000 * (Math.max(...e) - Math.min(...e));
      return `${off < -.05 ? 'The energy came out too low. A grid can miss in both directions.' : off > .05 ? 'Here the energy is too high. A grid can miss in both directions.' : 'The grid is fine enough now.'} ${egg > .1 ? `Slide the atoms: the same crystal changes its energy by up to ${egg < 10 ? egg.toFixed(1) : egg.toFixed(0)} meV, only because the atoms sit differently on the grid. This is the egg-box effect.` : 'Sliding the atoms over the grid no longer changes the energy.'}${s.near < 3 ? ' With three neighbours the same grid is far better.' : ''}`;
    }
    if (!one) return s.set.endsWith('p') ? 'There is no band here in this basis.' : 'This band has the shape of a p orbital between the atoms. A basis with s orbitals only cannot build it. Choose szp or dzp.';
    const text = {
      sz: 'One orbital per atom, taken from a free atom, gives one band. In the crystal the atom looks a little different, but its orbital cannot adapt.',
      szp: 'The p orbital lets the wave lean to one side, and it adds a second band. The size of the s orbital is still fixed.',
      dz: 'The second, shorter s orbital lets the atom shrink or swell. That repairs most of the filled band.',
      dzp: 'Shrinking and leaning together. The filled band is good now, the empty ones are only a rough picture.'
    }[s.set];
    return `${text}${s.band > 0 && s.set !== 'sz' ? ' Notice how far off the empty states are: a small basis is made for the filled ones.' : ''}`;
  }
  host.querySelectorAll('[data-mo]').forEach(b => { b.onclick = () => { s.mode = b.dataset.mo; controls(); }; });
  controls();
}

/** Bands along a path. sets: [{e: energies[k][band], color, width, dash}] */
export function pathChart(host, get) {
  host.classList.add('chart');
  const draw = () => {
    const c = get(), W = host.clientWidth, H = c.height || 400, l = 46, r = 10, t = 12, b = 30, [lo, hi] = c.window, len = c.x.at(-1);
    if (!W) return;
    const X = x => l + x / len * (W - l - r), Y = e => t + (hi - e) / (hi - lo) * (H - t - b), id = host.clip ??= 'pc' + Math.random().toString(36).slice(2), st = hi - lo > 14 ? 5 : 2;
    let s = `<defs><clipPath id="${id}"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath></defs>`;
    for (let e = Math.ceil(lo / st) * st; e <= hi; e += st) s += `<line x1="${l}" x2="${W - r}" y1="${Y(e)}" y2="${Y(e)}" class="${e ? 'grid' : 'zero'}"/><text x="${l - 7}" y="${Y(e) + 5}" text-anchor="end" class="tick">${minus(e)}</text>`;
    let last = -99;
    c.ticks.forEach((x, i) => { s += `<line x1="${X(x)}" x2="${X(x)}" y1="${t}" y2="${H - b}" class="vline"/>`; if (X(x) - last > 13) { s += `<text x="${X(x)}" y="${H - 9}" text-anchor="middle" class="kp">${c.labels[i] === 'G' ? 'Γ' : c.labels[i]}</text>`; last = X(x); } });
    s += `<g clip-path="url(#${id})">`;
    for (const q of c.sets) for (let n = 0; n < q.e[0].length; n++) s += `<path d="${q.e.map((row, k) => (k ? 'L' : 'M') + X(c.x[k]).toFixed(1) + ' ' + Y(row[n]).toFixed(1)).join('')}" class="band" style="stroke:${q.color};stroke-width:${q.width || 2}${q.dash ? ';stroke-dasharray:' + q.dash : ''}"/>`;
    if (c.fat) c.fat.forEach(({ e, w, color }) => { for (let n = 0; n < e[0].length; n++) for (let k = 0; k < e.length; k += 2) if (w[k][n] > 4) s += `<circle cx="${X(c.x[k]).toFixed(1)}" cy="${Y(e[k][n]).toFixed(1)}" r="${(Math.sqrt(w[k][n] / 100) * 7).toFixed(1)}" style="fill:${color}" opacity=".55"/>`; });
    s += `</g><text x="14" y="${(H - b) / 2}" class="tick" text-anchor="middle" transform="rotate(-90 14 ${(H - b) / 2})">Energy (eV)</text>`;
    host.innerHTML = svg(W, H, c.label, s);
  };
  new ResizeObserver(draw).observe(host);
  return draw;
}

const SET = {
  pw: { name: 'Plane waves, 500 eV', color: 'var(--mo-pw)', width: 5 },
  fd: { name: 'Grid, h = 0.2 Å', color: 'var(--mo-fd)', width: 2, dash: '7 5' },
  dzp: { name: 'Orbitals, dzp', color: 'var(--mo-lcao)', width: 2 },
  sz: { name: 'Orbitals, sz', color: 'var(--mut)', width: 1.8, dash: '2 4' }
};
const CRYSTAL = {
  graphene: { name: 'Graphene', window: [-20, 9], zero: 'the energy at K',
    say: 'The filled bands agree, and all four give zero gap at K. Look at Γ above the Fermi level: with plane waves and on the grid there are bands at 3 and 4 eV. They belong to electrons that float above the sheet, far from any atom. The orbitals do not reach that far, so LCAO does not have these bands at all.' },
  si: { name: 'Silicon', window: [-13, 6], zero: 'the top of the filled bands',
    say: 'The filled bands of dzp follow the plane waves closely, but the gap is 0.07 eV larger. The minimal set sz has only four functions per atom, just enough for the filled bands. Its empty bands are pushed up, and the gap triples.' },
  mos2: { name: 'MoS₂ layer', window: [-7, 5], zero: 'the top of the filled bands',
    say: 'For the states near the gap dzp is as good as the plane waves: 1.77 eV at K in both. They are d states of molybdenum that sit close to the atoms, just what atomic orbitals can describe. With sz the highest filled state moves from K to Γ, and the gap becomes indirect.' }
};

/** GPAW bands of three crystals, with a switch for each mode. */
function mountBands(host, data) {
  let id = recall('modemat', 'graphene');
  const on = new Set(['pw', 'dzp']);
  host.innerHTML = `<div class="row" style="justify-content:space-between;gap:10px 24px">${seg('Crystal', 'cr', Object.entries(CRYSTAL).map(([k, c]) => [k, c.name]))}
    <div class="row" style="gap:4px 18px" role="group" aria-label="Modes to show">${Object.entries(SET).map(([k, q]) => `<label class="check"><input type="checkbox" value="${k}" ${on.has(k) ? 'checked' : ''}><svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" style="stroke:${q.color};stroke-width:${q.width}${q.dash ? ';stroke-dasharray:' + q.dash : ''}"/></svg>${q.name}</label>`).join('')}</div></div>
    <div class="split" style="margin-top:14px"><div class="stack-s"><div class="bp"></div><p class="small mut zero"></p></div><div class="stack-s"><p class="txt"></p><div class="scroll"><table class="tb"></table></div></div></div>`;
  const $ = q => host.querySelector(q);
  const draw = pathChart($('.bp'), () => {
    const d = data.bands[id];
    return { x: d.x, ticks: d.ticks, labels: d.labels, window: CRYSTAL[id].window, label: `Bands of ${CRYSTAL[id].name} in ${[...on].map(k => SET[k].name).join(', ')}`,
      sets: Object.keys(SET).filter(k => on.has(k)).map(k => ({ ...SET[k], e: d.sets[k].e })) };
  });
  const show = () => {
    const d = data.bands[id];
    press(host, 'cr', id);
    $('.txt').textContent = CRYSTAL[id].say;
    $('.zero').textContent = `Zero is ${CRYSTAL[id].zero}, for each mode separately. PBE, the same k-mesh in all four.`;
    $('.tb').innerHTML = `<thead><tr><th></th><th>Numbers per wave</th><th>Energy per atom (eV)</th>${id === 'graphene' ? '' : '<th>Gap (eV)</th>'}<th>Time (s)</th></tr></thead><tbody>${Object.keys(SET).map(k => { const q = d.sets[k]; return `<tr><td>${SET[k].name}</td><td>${q.size.toLocaleString('en')}</td><td>${minus(q.energy.toFixed(3))}</td>${id === 'graphene' ? '' : `<td>${q.gap.toFixed(2)}</td>`}<td>${Math.round(q.time)}</td></tr>`; }).join('')}</tbody>`;
    draw();
  };
  host.querySelectorAll('[data-cr]').forEach(b => { b.onclick = () => { id = b.dataset.cr; remember('modemat', id); show(); }; });
  host.querySelectorAll('input').forEach(b => { b.onchange = () => { b.checked ? on.add(b.value) : on.delete(b.value); if (!on.size) { b.checked = true; on.add(b.value); } draw(); }; });
  show();
}

/** Error against cost, on a logarithmic scale. rows: [{x, v, name}] */
function errorChart(host, { rows, color, unit, xname, words, goal, label }) {
  host.classList.add('chart');
  const pow = [100, 10, 1, .1].filter(v => v >= Math.min(...rows.map(r => r.v)) / 3);
  watch(host, () => {
    const W = host.clientWidth, H = 270, l = 54, r = 14, t = 14, b = 46;
    if (!W) return;
    const top = Math.max(...rows.map(r => r.v)) * 1.6, low = Math.max(.03, Math.min(...rows.map(r => r.v)) / 1.6), n = rows.length;
    const X = i => l + 16 + i / (n - 1) * (W - l - r - 32), Y = v => t + (Math.log(top) - Math.log(Math.max(low, v))) / Math.log(top / low) * (H - t - b);
    let s = '';
    for (const v of [1000, ...pow]) if (v < top && v > low) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end" class="tick">${v}</text>`;
    if (goal > low) s += `<rect x="${l}" y="${Y(goal)}" width="${W - l - r}" height="${H - b - Y(goal)}" class="okband"/><line x1="${l}" x2="${W - r}" y1="${Y(goal)}" y2="${Y(goal)}" class="tol"/>`;
    s += `<path d="${rows.map((q, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(q.v)).join('')}" class="band" style="stroke:${color}"/>` + rows.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q.v)}" r="5" class="pt" style="fill:${color}"><title>${q.name}: ${q.v < 1 ? q.v.toFixed(2) : q.v.toFixed(1)} ${unit}</title></circle>`).join('');
    const every = words ? 1 : Math.ceil(n * 38 / (W - l - r));
    rows.forEach((q, i) => { if (i % every === 0) s += `<text x="${X(i)}" y="${H - b + 19}" text-anchor="middle" class="tick">${q.name}</text>`; });
    host.innerHTML = svg(W, H, label, s + `<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">${xname}</text>`);
  });
}

/** Two log scales: atoms in the cell against seconds or megabytes. */
function scaleChart(host, { series, y, yname, label }) {
  host.classList.add('chart');
  watch(host, () => {
    const W = host.clientWidth, H = 290, l = 58, r = 74, t = 14, b = 46;
    if (!W) return;
    const x = [8, 16, 32, 64, 128, 216], X = v => l + Math.log(v / 7) / Math.log(240 / 7) * (W - l - r), Y = v => t + Math.log(y.at(-1) * 1.4 / v) / Math.log(y.at(-1) * 1.4 / (y[0] / 1.4)) * (H - t - b);
    let s = y.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${l - 8}" y="${Y(v) + 5}" text-anchor="end" class="tick">${v}</text>`).join('') + x.map(v => `<text x="${X(v)}" y="${H - b + 19}" text-anchor="middle" class="tick">${v}</text>`).join('');
    const ends = series.map(q => ({ q, y: Y(q.pts.at(-1)[1]) })).sort((a, c) => a.y - c.y);
    ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 17) e.y = ends[i - 1].y + 17; });
    for (const { q, y: ly } of ends) {
      s += `<path d="${q.pts.map(([a, v], i) => (i ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}" class="band" style="stroke:${q.color};stroke-width:2.5"/>` + q.pts.map(([a, v]) => `<circle cx="${X(a)}" cy="${Y(v)}" r="4.5" class="pt" style="fill:${q.color}"><title>${q.name}, ${a} atoms: ${v}</title></circle>`).join('');
      const last = q.pts.at(-1)[0], at = last === 216 ? [9, ly + 5, 'start'] : q.name === 'PW' ? [8, Y(q.pts.at(-1)[1]) + 18, 'start'] : [-7, Y(q.pts.at(-1)[1]) - 9, 'end'];
      s += `<text x="${X(last) + at[0]}" y="${at[1]}" text-anchor="${at[2]}" style="font-weight:600;font-size:14px">${q.name}</text>`;
    }
    host.innerHTML = svg(W, H, label, s + `<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">Atoms in the cell</text><text x="14" y="${(t + H - b) / 2}" text-anchor="middle" class="tick" transform="rotate(-90 14 ${(t + H - b) / 2})">${yname}</text>`);
  });
}

export async function showModes(root) {
  const data = await load('modes'), hop = data.graphene;
  const within = mode => 10 * Math.ceil(100 * Math.max(...Object.entries(data.compare).filter(([k]) => !(k.startsWith('hbn') && mode === 'fd')).map(([, r]) => r[mode]?.worst ?? 0)));
  root.innerHTML = `
  <section class="band stage"><h1>Three ways to store a wave</h1>
    <p class="lead">A wave function has a value at every point of space. A computer can only keep a list of numbers. GPAW offers three kinds of list, and you choose one with the word <code>mode</code>. Here is a row of atoms small enough to solve while you move the sliders.</p>
    <div id="solver"></div></section>
  <section class="band"><h2>The same as a film</h2>${film('bases')}</section>
  <section class="band tint"><h2>Plane waves: one knob for everything</h2>
    <p>Every wave in a crystal is a sum of plane waves, one for each reciprocal lattice vector G. The list holds the amplitude of each. The sum would never end, so it is cut: only waves with a kinetic energy below ${m`E_\text{cut}`} are kept.</p>
    ${M`\psi_{n\mathbf k}(\mathbf r) = \frac{1}{\sqrt\Omega}\sum_{\mathbf G} c_{\mathbf G}\; e^{i(\mathbf k+\mathbf G)\cdot\mathbf r} \qquad \frac{\hbar^2}{2m}\,|\mathbf k+\mathbf G|^2 < E_\text{cut}`}
    <p>How many are that? They fill a ball in reciprocal space. For silicon, with a cell of 40.05 Å³ and a cutoff of 500 eV:</p>
    ${M`k_\text{cut} = \sqrt{\frac{500\ \text{eV}}{3.81\ \text{eV Å}^2}} = 11.46\ \text{Å}^{-1} \qquad N \approx \frac{\Omega\,k_\text{cut}^3}{6\pi^2} = \frac{40.05\times1504}{59.2} = 1017`}
    <p>The log of the GPAW run says ${data.bands.si.sets.pw.size}. The kinetic energy is one multiplication per wave, with no derivative to compute. And plane waves do not care where the atoms are, so forces and the stress of the cell come out clean.</p>
    <p>The price is empty space. The formula counts the volume, not the atoms. Graphene has two atoms per cell just like silicon, but with 15 Å of vacuum it needs ${data.bands.graphene.sets.pw.size.toLocaleString('en')} waves.</p></section>
  <section class="band"><h2>A grid: ask the neighbours</h2>
    <p>FD means finite differences. The list holds the value of the wave at every point of a grid with spacing h. The kinetic energy needs a second derivative, and on a grid that is a weighted sum over neighbouring points:</p>
    ${M`\begin{aligned}\psi''(x) \approx \frac{1}{h^2}\Big[&-\tfrac{49}{18}\,\psi(x) + \tfrac32\,\psi(x\pm h)\\ &-\tfrac{3}{20}\,\psi(x\pm 2h) + \tfrac{1}{90}\,\psi(x\pm 3h)\Big]\end{aligned}`}
    <div class="split"><div class="stack-s"><p>Test it on a wave whose answer is known. For ${m`e^{ikx}`} with k = 5 Å⁻¹ the result should be k² = 25. With h = 0.2 Å and only one neighbour on each side, the formula gives</p>
      ${M`\frac{2-2\cos(kh)}{h^2} = \frac{2-2\cos 1}{0.04} = 22.98`}
      <p>which is 8 % too low. With three neighbours, the default in GPAW, it gives 24.96, and the error drops to 0.15 %. Fast waves suffer most, as the plot shows. That is why the energies on a grid can come out too low. Using more than one neighbour is an idea of ${cite('chelikowsky1994')}.</p>
      <p>The shortest wave a grid can hold has a wavelength of 2h. For h = 0.2 Å its energy is ${m`3.81\,(\pi/0.2)^2 = 940`} eV. A grid of this spacing takes ${(16 ** 3).toLocaleString('en')} numbers per wave for silicon, four times as many as the plane waves above.</p>
      <p>What do you get for it? The edges of the box are up to you, so a molecule or a charged ion needs no fake copies. And a grid is easy to split between hundreds of processors.</p></div>
      <div class="stack-s"><h3>Kinetic energy of a wave on the grid</h3><div class="legend"><span><i class="swatch" style="background:var(--line);height:7px"></i>exact</span><span><i class="swatch" style="background:var(--mo-fd)"></i>1, 2 and 3 neighbours</span></div><div id="stencil"></div></div></div></section>
  <section class="band tint"><h2>Atomic orbitals: a few numbers per wave</h2>
    <p>LCAO means linear combination of atomic orbitals. Every atom brings a few functions of its own, each a radial part times s, p or d. The list holds one weight per orbital:</p>
    ${M`\psi_{n\mathbf k}(\mathbf r) = \sum_\mu c_\mu \sum_{\mathbf R} e^{i\mathbf k\cdot\mathbf R}\;\Phi_\mu(\mathbf r-\mathbf R) \qquad \sum_\nu H_{\mu\nu}(\mathbf k)\,c_\nu = E\sum_\nu S_{\mu\nu}(\mathbf k)\,c_\nu`}
    <div class="split"><div class="stack-s"><h3>The five radial functions of silicon in dzp</h3><div class="legend" id="rkey"></div><div id="radial"></div></div>
      <div class="stack-s"><p>Orbitals of neighbouring atoms overlap. That is why a second matrix appears, the overlap S. The matrices are tiny: ${data.bands.si.sets.dzp.size} × ${data.bands.si.sets.dzp.size} for silicon, where plane waves need ${data.bands.si.sets.pw.size.toLocaleString('en')} numbers per wave.</p>
        <p>The name of a basis tells what is in it. <b>sz</b>, single zeta: one function for each valence orbital. <b>dz</b>, double zeta: a second, shorter one for each, so that the atom can shrink or swell. <b>p</b>, polarised: one more shape, here d, so that the atom can lean towards a bond.</p>
        <div class="scroll"><table id="sets"></table></div></div></div>
    <p>The orbitals are those of a free atom, squeezed so that they end at a few ångström (${cite('siesta2002')}; in GPAW: ${cite('lcao2009')}). There is no single knob that leads to the exact answer. Each step up needs new functions, and what no function can describe is missing for good. Tight binding, which you may know from solid-state physics, is the smallest LCAO of all. The next section builds it from a real calculation.</p></section>
  <section class="band"><h2>Graphene from two orbitals</h2>
    <p>Run graphene with the smallest basis, sz. The p<sub>z</sub> orbitals that stand on the sheet do not mix with the others. Two atoms, two orbitals, so the bands at the Dirac point come from a 2 × 2 matrix. Read its elements from GPAW, for orbitals that were made not to overlap:</p>
    ${M`t_1 = ${minus(hop.o1.toFixed(2)).replace('−', '-')}\ \text{eV} \qquad t_2 = ${hop.o2.toFixed(2)}\ \text{eV} \qquad t_3 = ${minus(hop.o3.toFixed(2)).replace('−', '-')}\ \text{eV}`}
    <p>These are the hoppings to the three nearest atoms, to the six second neighbours and to the three third ones. A review of graphene gives about 2.8 eV for the size of the first one (${cite('castroneto2009')}). The bands follow by hand:</p>
    ${M`E_\pm(\mathbf k) = t_2\,f_2(\mathbf k) \pm \big|\,t_1\,f_1(\mathbf k) + t_3\,f_3(\mathbf k)\,\big| \qquad f_1(\mathbf k) = \sum_{j=1}^{3} e^{i\mathbf k\cdot\boldsymbol\delta_j}`}
    <div class="split"><div class="stack-s"><div class="row" style="gap:12px 20px">${seg('Neighbours in the model', 'hop', [[1, 't₁ only'], [2, 't₁ and t₂'], [3, 'all three']])}</div><div id="pi"></div><p class="small mut">Pale: all bands of the GPAW run with sz. Zero is the energy at K.</p></div>
      <div class="stack-s"><p><b>At Γ</b> all neighbours add up: ${m`f_1 = 3`} and ${m`f_3 = 3`}. The two bands are ${m`2\times3\times(2.82+0.18) = 18.0`} eV apart. GPAW’s own matrix gives ${(hop.gamma[1] - hop.gamma[0]).toFixed(1)}.</p>
        <p><b>At K</b> the phases of the three neighbours are 0°, 120° and 240°:</p>${M`f_1(K) = 1 + e^{2\pi i/3} + e^{4\pi i/3} = 0`}
        <p>They cancel, whatever the value of ${m`t_1`}. The same happens to ${m`f_3`}. So the gap at K is zero because of the shape of the honeycomb, not because of a number. This is why a k-mesh for graphene should contain K. Miss it, and no point of your mesh sees the place where the bands touch.</p><p id="pisay" class="small mut" aria-live="polite"></p></div></div></section>
  <section class="band tint"><h2>The same crystals in GPAW</h2><div id="bands"></div>
    <p class="small mut">Never subtract energies from two different modes. Each basis has its own error, and most of it belongs to the free atom. It cancels only between two runs of the same kind. Time: ground state and bands on four cores.</p>
    <h3 style="margin-top:14px">All nine crystals of Explore</h3>
    <p>The scripts of <a href="#explore">Explore</a> with their own settings, in all three modes. The last two columns show how far a filled band moves away from its place with plane waves, at the worst point of the path.</p>
    <div class="scroll"><table id="nine"></table></div>
    <p>The grid repeats the plane waves within ${within('fd')} meV, the orbitals within ${within('lcao')} meV, which is hard to see in a plot. Only <b>h-BN</b> on the grid stands out, and here the plane waves are at fault: nitrogen needs more than 500 eV. Compared with plane waves of 900 eV, the grid is only ${Math.round(1000 * data.compare.hbn900.fd.worst)} meV away. When two modes disagree, converge both before you blame one.</p></section>
  <section class="band"><h2>Which orbitals make a band?</h2>
    <p>LCAO answers a question that the other two cannot answer directly: the weights tell which orbitals a state is made of. Here is the layer of MoS₂. The larger the dot, the larger the share.</p>
    <div class="row" id="fsw" style="gap:4px 18px" role="group" aria-label="Orbitals"></div>
    <div class="split"><div id="fat"></div><div class="stack-s"><p>The top of the filled bands at K belongs to the orbitals d<sub>xy</sub> and d<sub>x²−y²</sub>, which lie flat in the layer. At Γ it belongs to d<sub>z²</sub> and the p<sub>z</sub> of sulfur, which stick out of the layer.</p><p>Now stack the layers and press. States that stick out touch the next layer, states that lie flat do not. That is why pressure lifts the band at Γ and leaves K nearly alone, as on the page <a href="#pressure">Pressure</a>.</p></div></div></section>
  <section class="band tint"><h2>Each mode converges in its own way</h2>
    <p>Silicon, PBE, 8 × 8 × 8 k-points. Plane waves and grid: difference to the best run of the same kind. Orbitals: difference to the best plane waves, because all three modes use the same atoms (PAW data). Green: below 10 meV per atom.</p>
    <div class="three"><div class="stack-s"><h3>Plane waves</h3><div id="c1"></div></div><div class="stack-s"><h3>Grid</h3><div id="c2"></div></div><div class="stack-s"><h3>Atomic orbitals</h3><div id="c3"></div></div></div>
    <div class="scroll"><table id="ctab"></table></div><p class="small mut">a: lattice constant from seven volumes. Force: on an atom that was moved by 0.05 Å along the bond.</p><p id="csay"></p>
    <h3 style="margin-top:14px">When a larger basis makes it worse</h3>
    <div class="split"><div class="stack-s"><p>More functions should always help. They do not when two of them look almost the same. Take two functions with an overlap s close to 1. The energy of their difference is one tiny number divided by another:</p>
      ${M`E_- = \frac{H_{11}-H_{12}}{1-s}`}
      <p>For s = 0.99999, an error of 0.01 meV in H is divided by 0.00001 and becomes 1 eV.</p>
      <p>This happens in CsCl. The dzp functions of caesium reach far, and the next caesium atom is only 4.12 Å away. The smallest eigenvalue of S drops to ${data.ghost.dzp.smallest.toFixed(7)}. At R two states appear at ${minus(data.ghost.dzp.R[1].toFixed(2))} eV that do not exist. They take the electrons of two real states, and the gap is gone.</p></div>
      <div class="stack-s"><div class="scroll"><table id="ghost"></table></div>
      <p>Two signs give the fault away: an insulator without a gap, and an energy below the one from plane waves. Leaving functions out can only raise the energy, never lower it.</p></div></div>
    <p>The cure is a smaller basis for the large atom, <code>{'Cs': 'szp(dzp)', 'Cl': 'dzp'}</code>, and <a href="#explore-cscl">Explore</a> writes its script this way. A coarse mesh can hide the fault: 3 × 3 × 3 points do not contain R.</p></section>
  <section class="band"><h2>The egg box</h2>
    <p>Take the silicon crystal and slide all its atoms together over the grid. Nothing real changes, but the energy goes up and down, with a period of one grid step, like eggs in their box. The forces notice it too: they no longer add up to zero.</p>
    <div class="split"><div id="egg"></div><div class="stack-s"><div class="scroll"><table id="etab"></table></div><p>This matters when you relax a structure. The optimiser cannot push the forces below this noise, so choose <code>fmax</code> above it. A finer grid makes the box shallower. Plane waves have no such box. The energies are per atom, from the lowest to the highest point of the curve.</p></div></div></section>
  <section class="band tint"><h2>Time and memory</h2>
    <p>Silicon cells with 8 to 216 atoms, one k-point, four cores of a small computer. Both scales are logarithmic.</p>
    <div class="half"><div class="stack-s"><h3>Time for the ground state (s)</h3><div id="s1"></div></div><div class="stack-s"><h3>Memory (MB)</h3><div id="s2"></div></div></div>
    <p>For small cells plane waves win, although they store far more numbers, because the rest of the LCAO calculation still runs on a grid. Near 100 atoms the lines cross. LCAO grows the slowest, so from here on its lead should get larger. Its memory is close to that of plane waves in this test, and the grid needs about half as much again. On one computer the grid never wins. Its strength is a job on many cores, which this test cannot show.</p>
    <p>Empty space changes the picture, because it costs plane waves a lot and orbitals little. For the MoS₂ layer with its vacuum LCAO took ${data.bands.mos2.sets.dzp.time.toFixed(0)} s, and plane waves ${data.bands.mos2.sets.pw.time.toFixed(0)} s.</p>
    <h3>Is LCAO quicker when the atoms move?</h3><p id="moving"></p></section>
  <section class="band"><h2>What only some of them can do</h2>
    <div class="scroll"><table class="ticks3" id="can"></table></div><p class="small mut">From the <a href="https://gpaw.readthedocs.io/documentation/basic.html">GPAW manual</a>, version of December 2026. For your own work the row about stress matters most: a cell under pressure can only be relaxed with plane waves.</p></section>
  <section class="band tint"><h2>Which one should you take?</h2>
    <div class="scroll"><table class="wide lefty"><thead><tr><th>You want</th><th>Take</th><th>Because</th></tr></thead><tbody>
    ${[['Bands of a crystal with a small cell', 'Plane waves', 'Fastest here, and one cutoff controls the error'], ['A relaxed cell, with or without pressure', 'Plane waves', 'Only they give the stress'], ['A structure with several hundred atoms', 'LCAO with dzp', 'Least time and memory. Finish the important ones with plane waves'], ['A first look at a layer, a surface or a molecule', 'LCAO with dzp', 'Empty space costs it little. Check the result later with another mode'], ['Which orbitals make a band, or hopping for a model', 'LCAO', 'The matrices H and S are at hand'], ['A molecule, or a charged one', 'Grid', 'No copies in the empty space around it'], ['A very large job on a cluster', 'Grid', 'Splits well between many cores'], ['High empty states, or states far from the atoms', 'Plane waves or grid', 'The orbitals do not reach there']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
    </tbody></table></div></section>
  <section class="band"><h2>Write it yourself</h2><p><a href="#explore">Explore</a> writes the scripts for all nine materials in the mode that you choose there. The six scripts below show the differences between the modes.</p><div class="tabs" role="tablist" id="stabs">${Object.entries(MODES).map(([k, q]) => `<button role="tab" data-t="${k}">${q.title}</button>`).join('')}</div><p id="stext"></p><div id="scode"></div></section>`;

  const $ = q => root.querySelector(q);
  mountSolver($('#solver'));

  const ks = Array.from({ length: 80 }, (_, i) => i / 79 * Math.PI / .2), kin = near => k => -T * (STENCIL[near][0] + 2 * STENCIL[near].slice(1).reduce((s, c, j) => s + c * Math.cos((j + 1) * k * .2), 0)) / .04;
  lineChart($('#stencil'), {
    x: [0, 15, 5], y: [0, 900, 150], height: 320, xname: 'k (Å⁻¹)', yname: 'Kinetic energy (eV)', label: 'Kinetic energy of a plane wave on a grid with one, two and three neighbours, against the exact parabola',
    series: [{ color: 'var(--line)', width: 7, pts: ks.map(k => [k, T * k * k]) }, ...[1, 2, 3].map(n => ({ color: 'var(--mo-fd)', width: 2.5, dash: n < 3, pts: ks.map(k => [k, kin(n)(k)]), label: [14.6, kin(n)(14.6) - 34, String(n), 'end'] }))]
  });

  const tone = ['var(--xc-LDA)', 'var(--xc-PBE)', 'var(--xc-LDA)', 'var(--xc-PBE)', 'var(--xc-SOC)'], names = ['3s', '3p', '3s, second', '3p, second', 'd'];
  $('#rkey').innerHTML = names.map((n, i) => `<span><svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" style="stroke:${tone[i]};stroke-width:3${i === 2 || i === 3 ? ';stroke-dasharray:6 4' : ''}"/></svg>${n}</span>`).join('');
  lineChart($('#radial'), {
    x: [0, 5, 1], y: [0, 1.2, .2], height: 300, xname: 'Distance from the nucleus (Å)', yname: 'r φ(r)', label: 'Radial functions of silicon in the dzp basis',
    series: data.radial.map((q, i) => ({ color: tone[i], width: 2.5, dash: i === 2 || i === 3, pts: q.pts }))
  });
  $('#sets').innerHTML = `<thead><tr><th>Basis of silicon</th><th>Radial functions</th><th>Orbitals per atom</th></tr></thead><tbody>${data.sets.map(q => `<tr><td>${q.name}</td><td>${q.radial}</td><td>${q.count}</td></tr>`).join('')}</tbody>`;

  // graphene from two numbers
  let rings = 1;
  const g = data.bands.graphene, t = [hop.o1, hop.o2, hop.o3], used = () => [t[0], rings > 1 ? t[1] : 0, rings > 2 ? t[2] : 0];
  const drawPi = pathChart($('#pi'), () => ({ x: g.x, ticks: g.ticks, labels: g.labels, window: [-10, 12], height: 380, label: 'The two bands of the model over the bands of GPAW', sets: [{ e: g.sets.sz.e, color: 'var(--line)', width: 6 }, { e: g.k.map(k => piBands(k, used())), color: 'var(--mo-lcao)', width: 2.5 }] }));
  const showPi = () => {
    press(root, 'hop', rings);
    $('#pisay').textContent = ['With the nearest neighbours alone the two bands are mirror images of each other.', 'The second neighbours couple atoms of the same kind. They shift both bands together, and the mirror image is lost. The gap at K stays zero.', 'The third neighbours correct the slope at K and the energies at M. With three numbers the model follows the π bands of GPAW.'][rings - 1];
    drawPi();
  };
  root.querySelectorAll('[data-hop]').forEach(b => { b.onclick = () => { rings = +b.dataset.hop; showPi(); }; });
  showPi();

  mountBands($('#bands'), data);

  const FAT = { dz2: ['Mo d<sub>z²</sub>', 'var(--xc-HSE06)'], dxy: ['Mo d<sub>xy</sub>, d<sub>x²−y²</sub>', 'var(--xc-PBE)'], pz: ['S p<sub>z</sub>', 'var(--xc-SOC)'], pxy: ['S p<sub>x</sub>, p<sub>y</sub>', 'var(--xc-LDA)'] }, shown = new Set(['dz2', 'dxy']);
  $('#fsw').innerHTML = Object.entries(FAT).map(([k, [n, c]]) => `<label class="check"><input type="checkbox" value="${k}" ${shown.has(k) ? 'checked' : ''}><i class="dotk" style="background:${c}"></i><span>${n}</span></label>`).join('');
  const f = data.fat, drawFat = pathChart($('#fat'), () => ({ x: f.x, ticks: f.ticks, labels: f.labels, window: [-4, 4], height: 420, label: 'Bands of the MoS₂ layer with the share of each orbital', sets: [{ e: f.e, color: 'var(--mut)', width: 1.2 }], fat: Object.keys(FAT).filter(k => shown.has(k)).map(k => ({ e: f.e, w: f.shares[k], color: FAT[k][1] })) }));
  root.querySelectorAll('#fsw input').forEach(b => { b.onchange = () => { b.checked ? shown.add(b.value) : shown.delete(b.value); drawFat(); }; });

  convergence($, data.conv);
  $('#ghost').innerHTML = `<thead><tr><th>CsCl</th><th>Energy (eV)</th><th>Gap (eV)</th><th>Lowest states at R (eV)</th></tr></thead><tbody>${[['pw', 'Plane waves', 2], ['dzp', 'dzp', 4], ['small', 'dzp, but szp for Cs', 2]].map(([k, n, few]) => { const q = data.ghost[k]; return `<tr><td>${n}</td><td>${minus(q.energy.toFixed(3))}</td><td>${q.gap > 0 ? q.gap.toFixed(2) : 'none'}</td><td>${q.R.slice(0, few).map(e => minus(e.toFixed(2))).join(', ')}</td></tr>`; }).join('')}</tbody>`;
  const gap = g => g === null ? 'none' : g.toFixed(2), shift = r => Math.round(1000 * r.worst) || '< 1';
  $('#nine').innerHTML = `<thead><tr><th rowspan="2">Crystal</th><th colspan="3">Gap (eV)</th><th colspan="2">Largest shift (meV)</th></tr><tr><th style="text-align:right">PW</th><th>FD</th><th>LCAO</th><th>FD</th><th>LCAO</th></tr></thead><tbody>${Object.entries({ graphene: 'Graphene', hbn: 'h-BN', mos2: 'MoS₂ layer', mos2bulk: 'MoS₂ bulk', si: 'Silicon', gaas: 'GaAs', al: 'Aluminium', na: 'Sodium', cscl: 'CsCl' })
    .map(([k, n]) => { const { pw, fd, lcao } = data.compare[k]; return `<tr><td>${n}</td><td>${gap(pw.gap)}</td><td>${gap(fd.gap)}</td><td>${gap(lcao.gap)}</td><td>${shift(fd)}</td><td>${shift(lcao)}</td></tr>`; }).join('')}</tbody>`;
  egg($, data.egg);
  const { fd: [one], 'lcao fd': [a, b] } = data.relax.benzene, step = m => data.relax.silicon[m].energy + data.relax.silicon[m].forces, sec = t => `${t < 9.95 ? t.toFixed(1) : t.toFixed(0)} s`;
  $('#moving').textContent = `Not in a small structure. One step of a relaxation with 8 silicon atoms and 8 k-points took ${sec(step('lcao'))} with LCAO and ${sec(step('pw'))} with plane waves. We also shook a benzene molecule and relaxed it in two ways. On the grid alone it took ${one.calls} force calls and ${sec(one.seconds)}. With LCAO first, and the grid for the rest, it took ${a.calls} and ${b.calls} calls and ${sec(a.seconds + b.seconds)}. The bonds of the two modes differ by ${Math.abs(a.bond - b.bond).toFixed(2)} Å, so the grid had to walk again. LCAO begins to pay when the cell is so large that the other two become slow.`;
  const run = key => ['pw', 'lcao', 'fd'].map(k => ({ name: { pw: 'PW', lcao: 'LCAO', fd: 'FD' }[k], color: `var(--mo-${k})`, pts: data.scale[k].map(r => [r.atoms, r[key]]) }));
  scaleChart($('#s1'), { series: run('seconds'), y: [2, 5, 10, 20, 50, 100, 200], yname: 'Seconds', label: 'Time for the ground state of silicon cells in the three modes' });
  scaleChart($('#s2'), { series: run('memory'), y: [1000, 2000, 5000, 10000], yname: 'MB', label: 'Memory for silicon cells in the three modes' });

  const yes = '<b class="yes" aria-label="yes">✓</b>', no = '<span class="mut" aria-label="no">–</span>';
  $('#can').innerHTML = `<thead><tr><th></th><th>Plane waves</th><th>Grid</th><th>LCAO</th></tr></thead><tbody>${[
    ['Ground state, forces, bands', 1, 1, 1], ['Stress, so relaxing the cell', 1, 0, 0], ['Hybrid functionals with k-points', 1, 0, 0], ['Meta-GGA such as SCAN', 1, 1, 0], ['Dielectric function, GW and BSE', 1, 0, 0],
    ['Magnetic moments in any direction, spin spirals', 1, 0, 0], ['Solvent around a molecule', 0, 1, 1], ['Constrained DFT', 0, 1, 1], ['Electrons that move in time (TDDFT)', 0, 1, 1], ['Runs on a graphics card', 1, 'tests', 0]
  ].map(([n, ...v]) => `<tr><td>${n}</td>${v.map(x => `<td>${x === 1 ? yes : x === 0 ? no : 'experimental'}</td>`).join('')}</tr>`).join('')}</tbody>`;

  const code = new CodeView($('#scode'));
  const open = k => {
    root.querySelectorAll('#stabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === k));
    $('#stext').innerHTML = MODES[k].text;
    code.set(MODES[k].file, MODES[k].lines);
  };
  root.querySelectorAll('#stabs [data-t]').forEach(b => { b.onclick = () => open(b.dataset.t); });
  open(Object.keys(MODES)[0]);
  typeset(root);
}

/** How silicon converges with the cutoff, the grid spacing and the basis set. */
function convergence($, c) {
  const best = { pw: c.pw.at(-1), fd: c.fd.at(-1) }, meV = (r, b) => Math.abs(1000 * (r.energy - b.energy));
  errorChart($('#c1'), { rows: c.pw.slice(0, -1).map(r => ({ name: r.value, v: meV(r, best.pw) })), color: 'var(--mo-pw)', unit: 'meV per atom', xname: 'Cutoff (eV)', goal: 10, label: 'Error of the energy against the cutoff' });
  errorChart($('#c2'), { rows: c.fd.slice(0, -1).map(r => ({ name: r.h.toFixed(2), v: meV(r, best.fd) })), color: 'var(--mo-fd)', unit: 'meV per atom', xname: 'Grid spacing (Å)', goal: 10, label: 'Error of the energy against the grid spacing' });
  errorChart($('#c3'), { rows: c.lcao.map(r => ({ name: r.value.replace('(dzp)', ''), v: meV(r, c.limit) })), color: 'var(--mo-lcao)', unit: 'meV per atom', xname: 'Basis set', words: true, goal: 10, label: 'Error of the energy against the size of the basis' });
  const row = (n, r) => `<tr><td class="nb">${n}</td><td>${r.a0.toFixed(3)}</td><td>${r.b0.toFixed(0)}</td><td>${r.gap.toFixed(3)}</td><td>${minus((1000 * r.force).toFixed(0))}</td></tr>`, find = (k, v) => c[k].find(r => String(r.value) === String(v));
  $('#ctab').innerHTML = `<thead><tr><th>Silicon</th><th>a (Å)</th><th>Bulk modulus (GPa)</th><th>Gap at Γ (eV)</th><th>Force (meV/Å)</th></tr></thead><tbody>${[
    ['PW, 250 eV', find('pw', 250)], ['PW, 400 eV', find('pw', 400)], ['PW, 800 eV', find('pw', 800)], [`FD, ${find('fd', 16).h.toFixed(2)} Å`, find('fd', 16)], [`FD, ${best.fd.h.toFixed(2)} Å`, best.fd],
    ...c.lcao.map(r => [`LCAO, ${r.value.replace('(dzp)', '')}`, r])].map(([n, r]) => row(n, r)).join('')}</tbody>`;
  $('#csay').innerHTML = `<b>Plane waves</b> have the gap, the force and the lattice constant right long before the total energy. <b>The grid</b> gets there too, but not as evenly: from one spacing to the next the force jumps by a few meV/Å, because the atoms sit differently between the points. <b>The orbitals</b> stay ${meV(c.lcao.at(-1), c.limit).toFixed(0)} meV above the plane waves even with the largest set. That looks bad, but most of it belongs to the atom itself and cancels when you compare two crystals. With dzp the lattice constant is only ${(find('lcao', 'dzp').a0 - best.pw.a0).toFixed(2)} Å too long, and the gap ${(find('lcao', 'dzp').gap - best.pw.gap).toFixed(2)} eV too large. With sz the lattice constant is ${(find('lcao', 'sz(dzp)').a0 - best.pw.a0).toFixed(2)} Å too long, which is useless for a structure.`;
}

/** Energy of a crystal that slides over the grid. */
function egg($, e) {
  const name = k => k.startsWith('pw') ? 'plane waves' : `${k.startsWith('fd') ? 'grid' : 'LCAO'}, ${(5.431 / Math.sqrt(3) / k.split(' ')[1]).toFixed(2)} Å`;     // spacing between the planes of the grid
  const show = [['fd 12', 'var(--mo-fd)'], ['fd 16', 'var(--mo-fd)'], ['lcao 16', 'var(--mo-lcao)'], ['pw 400', 'var(--mo-pw)']].filter(([k]) => e[k]).map(q => [...q, name(q[0])]);
  const rel = k => { const lo = Math.min(...e[k].map(r => r[1])); return e[k].map((r, i) => [i / (e[k].length - 1), 1000 * (r[1] - lo)]); };
  const top = Math.max(...show.flatMap(([k]) => rel(k).map(p => p[1]))), st = [.5, 1, 2, 5, 10, 20].find(s => top / s <= 6) || 50;
  const dense = pts => { const f = smooth(pts.map(p => p[0]), pts.map(p => p[1])); return Array.from({ length: 241 }, (_, i) => [i / 240, f(i / 240)]); };
  lineChart($('#egg'), { x: [0, 1, .25], y: [0, Math.ceil(top / st) * st, st], height: 330, xname: 'How far the atoms moved, in grid steps', yname: 'Energy (meV per atom)', label: 'Energy of silicon while it slides over the grid',
    series: show.map(([k, color], i) => ({ color, width: 2.5, dash: k === 'fd 16', pts: dense(rel(k)), dots: rel(k) })) });
  const all = [...show, ...['fd 20', 'fd 24'].filter(k => e[k]).map(k => [k, '', name(k)])].sort((a, b) => (a[0].split(' ')[0] > b[0].split(' ')[0] ? 1 : -1) || a[0].localeCompare(b[0]));
  $('#etab').innerHTML = `<thead><tr><th></th><th>Energy (meV)</th><th>False force (meV/Å)</th></tr></thead><tbody>${all.map(([k, c, n]) => `<tr><td class="nb">${c ? `<svg width="26" height="10" aria-hidden="true" style="margin-right:8px"><line x1="0" x2="26" y1="5" y2="5" style="stroke:${c};stroke-width:3${k === 'fd 16' ? ';stroke-dasharray:6 4' : ''}"/></svg>` : '<span style="display:inline-block;width:34px"></span>'}${n[0].toUpperCase() + n.slice(1)}</td><td>${Math.max(...rel(k).map(p => p[1])).toFixed(2)}</td><td>${Math.max(...e[k].map(r => Math.abs(1000 * r[2] / 2))).toFixed(1)}</td></tr>`).join('')}</tbody>`;
}
