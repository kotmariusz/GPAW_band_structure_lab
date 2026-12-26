// "Optimisers": how BFGS, line searches, GPMin, FIRE and others walk to the lowest point. A race on maps, the formulas, and GPAW runs.
import { load, recall, remember } from './store.js';
import { m, M, typeset } from './math.js';
import { CodeView } from './codeview.js';
import { OPTIM } from './codegen.js';
import { esc } from './python.js';
import { cite } from './sources.js';
import { film } from './theory.js';
import { OPTIMISERS, SURFACES, run, process, eig2 } from './optim.js';

const minus = s => String(s).replace('-', '−');
const nums = a => a.map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');
const color = n => `var(--op-${n})`;
const LABEL = { descent: 'Steepest descent', BFGS: 'BFGS', BFGSLineSearch: 'BFGS + line search', LBFGS: 'LBFGS', GPMin: 'GPMin', FIRE: 'FIRE', MDMin: 'MDMin' };
const watch = (host, draw) => { new ResizeObserver(draw).observe(host); return draw; };

/** A function of two coordinates on a regular grid. */
function sample(f, [x0, x1, y0, y1], n) {
  const h = (x1 - x0) / (n - 1), rows = Math.ceil((y1 - y0) / h) + 1, v = new Float64Array(n * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) v[j * n + i] = f(x0 + i * h, y0 + j * h)[0];
  return { v, n, rows, h };
}

/** Lines of equal height through a sampled function (marching squares). */
function contour(g, { v, n, rows }, level, X, Y) {
  g.beginPath();
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n - 1; i++) {
    const c = [v[j * n + i], v[j * n + i + 1], v[(j + 1) * n + i + 1], v[(j + 1) * n + i]].map(x => x - level), p = [];
    const cut = (a, b, x, y, dx, dy) => { if (c[a] * c[b] < 0) { const t = c[a] / (c[a] - c[b]); p.push([x + t * dx, y + t * dy]); } };
    cut(0, 1, i, j, 1, 0); cut(1, 2, i + 1, j, 0, 1); cut(3, 2, i, j + 1, 1, 0); cut(0, 3, i, j, 0, 1);
    for (let q = 0; q + 1 < p.length; q += 2) { g.moveTo(X(p[q][0]), Y(p[q][1])); g.lineTo(X(p[q + 1][0]), Y(p[q + 1][1])); }
  }
  g.stroke();
}

/** Largest force after each step on a logarithmic scale. series: [{name, color, pts: [[calls, force]], dash}] */
export function forceChart(host, get) {
  host.classList.add('chart');
  return watch(host, () => {
    const c = get(), W = host.clientWidth, H = c.height || 300, l = 58, r = 14, t = 12, b = 44;
    if (!W) return;
    const hi = Math.log10(c.top), lo = Math.log10(c.low), X = n => l + 6 + n / c.max * (W - l - r - 12), Y = f => t + (hi - Math.log10(Math.max(c.low, f))) / (hi - lo) * (H - t - b);
    let s = '';
    for (let e = Math.ceil(lo); e <= hi; e++) s += `<line x1="${l}" x2="${W - r}" y1="${Y(10 ** e)}" y2="${Y(10 ** e)}" class="grid"/><text x="${l - 8}" y="${Y(10 ** e) + 5}" text-anchor="end" class="tick">${10 ** e < 1 ? (10 ** e).toFixed(-e) : 10 ** e}</text>`;
    const st = [2, 5, 10, 20, 50, 100].find(q => c.max / q <= W / 70) || 200;
    for (let n = 0; n <= c.max; n += st) s += `<text x="${X(n)}" y="${H - b + 19}" text-anchor="middle" class="tick">${n}</text>`;
    s += `<rect x="${l}" y="${Y(c.fmax)}" width="${W - l - r}" height="${Math.max(0, H - b - Y(c.fmax))}" class="okband"/><line x1="${l}" x2="${W - r}" y1="${Y(c.fmax)}" y2="${Y(c.fmax)}" class="tol"/>`;
    if (c.at != null && c.at < c.max) s += `<line x1="${X(c.at)}" x2="${X(c.at)}" y1="${t}" y2="${H - b}" class="cross"/>`;
    for (const q of c.series) {
      s += `<path d="${q.pts.map(([n, f], i) => (i ? 'L' : 'M') + X(n).toFixed(1) + ' ' + Y(f).toFixed(1)).join('')}" class="band" style="stroke:${q.color};stroke-width:2.5"/>`;
      if (q.pts.length < 45) s += q.pts.map(([n, f]) => `<circle cx="${X(n).toFixed(1)}" cy="${Y(f).toFixed(1)}" r="3.6" class="pt" style="fill:${q.color}"><title>${q.name}: ${f.toPrecision(2)} eV/Å after ${n} force calls</title></circle>`).join('');
    }
    s += `<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">Force calls</text><text x="14" y="${(t + H - b) / 2}" text-anchor="middle" class="tick" transform="rotate(-90 14 ${(t + H - b) / 2})">Largest force (eV/Å)</text>`;
    host.innerHTML = `<svg role="img" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-label="${c.label}">${s}</svg>`;
  });
}

/** The cell of MoS2 as a map, from a fit to GPAW energies. x belongs to c and y to a, in the units that ASE's cell filter uses. */
export function cellMap(d) {
  const N = 6, R2 = Math.SQRT2, V0 = d.v0, P = p => p / 160.21766;
  const f = (p = 0) => (x, y) => {
    const ec = x / N, ea = y / R2 / N;                     // strains of c and a
    let e = 0, da = 0, dc = 0;
    d.terms.forEach(([i, j], q) => {
      const c = d.coef[q] / 1000, A = (100 * ea) ** i, C = (100 * ec) ** j;
      e += c * A * C;
      if (i) da += c * i * 100 * (100 * ea) ** (i - 1) * C;
      if (j) dc += c * j * 100 * (100 * ec) ** (j - 1) * A;
    });
    const v = V0 * Math.exp(2 * ea + ec);
    e += P(p) * v; da += P(p) * 2 * v; dc += P(p) * v;
    return [e, dc / N, da / R2 / N];
  };
  return { f, c: x => d.c0 * Math.exp(x / N), a: y => d.a0 * Math.exp(y / R2 / N), at: (a, c) => [N * Math.log(c / d.c0), R2 * N * Math.log(a / d.a0)] };
}

const MAPS = {
  valley: { name: 'Stiff and soft bond', box: [-.7, 1.3, -.7, 1.3], start: [.5, .9], ends: [[0, 0]], x: 'x (Å)', y: 'y (Å)',
    text: 'One direction is stiff like a bond inside a layer, the other soft like the space between two layers. Relaxing a real crystal looks like this, only with more directions.' },
  bend: { name: 'Curved valley', box: [-1.45, 1.45, -.75, 1.75], start: [-1.1, 1], ends: [[1, 1]], x: 'x (Å)', y: 'y (Å)',
    text: 'The soft direction turns as you walk, as when a group of atoms rotates. What an optimiser has learned about the curvature goes out of date. The surface is Rosenbrock’s test function.' },
  twins: { name: 'Three valleys', box: [-1.75, 1.3, -.45, 2.05], start: [.3, 1.2], ends: [[-.558, 1.442], [.623, .028], [-.05, .467]], x: 'x (Å)', y: 'y (Å)',
    text: 'Three minima with passes between them. An optimiser ends in a valley near the start, and that need not be the deepest one. The surface was made by Müller and Brown to test this kind of program.' }
};

/** The race: pick a map and a start, and watch several optimisers find the way. */
export function mountRace(host, real) {
  const s = { map: 'valley', on: ['descent', 'BFGS', 'BFGSLineSearch', 'GPMin'], fmax: .01, noise: 0, look: 'off', p: 5, start: {}, ...recall('race', {}) };
  if (real) MAPS.mos2 = { name: 'Real: MoS₂ cell', real: cellMap(real), x: 'c (Å)', y: 'a (Å)', text: 'Computed with GPAW: the energy of bulk MoS₂ for every a and c, plus pressure times volume. The crystal is softer along c, so the valley is longer that way. The sulfur atoms always sit at their best height. The start is the cell without pressure.' };
  let n = 0, timer = 0, runs = {}, field, view, shape = '';
  host.innerHTML = `
    <div class="row" style="gap:12px 24px;align-items:end"><div class="chips" role="group" aria-label="Energy surface" style="max-width:100%">${Object.entries(MAPS).map(([k, q]) => `<button data-map="${k}">${q.name}</button>`).join('')}</div>
      <label class="f press" style="flex:1 1 200px"><span>Pressure = <output></output></span><input type="range" min="0" max="10" step="1"></label></div>
    <p class="about" style="min-height:3.1em;max-width:96ch"></p>
    <div class="race"><div class="stack-s"><canvas tabindex="0" style="touch-action:none;cursor:crosshair" aria-label="Map of the energy with the paths of the optimisers. Drag the ring to choose another start, or use the arrow keys."></canvas>
        <div class="row" style="flex-wrap:nowrap;gap:14px"><button class="btn" data-play>Play</button><label class="f" style="flex:1"><span>After <output data-n></output></span><input type="range" min="0" step="1" data-nr></label></div></div>
      <div class="stack-s"><table class="rank"><thead><tr><th>Optimiser</th><th>Force calls</th><th>Largest force now</th></tr></thead><tbody></tbody></table>
        <p class="say" aria-live="polite" style="min-height:4.7em"></p>
        <div class="row" style="gap:12px 24px;align-items:end"><label class="f" style="flex:1 1 150px"><span>fmax = <output data-f></output></span><input type="range" min="0" max="3" step="1" data-fr></label>
        <label class="f" style="flex:1 1 150px"><span>Error of forces: <output data-e></output></span><input type="range" min="0" max="4" step="1" data-er></label></div>
        <div><b class="small">Show what it has learned</b><div style="margin-top:4px"><div class="seg" role="group" aria-label="Show what an optimiser has learned">${[['off', 'Nothing'], ['BFGS', 'BFGS'], ['GPMin', 'GPMin']].map(([k, t]) => `<button data-look="${k}">${t}</button>`).join('')}</div></div></div></div></div>`;
  const $ = q => host.querySelector(q), cv = $('canvas'), g = cv.getContext('2d'), FM = [.05, .02, .01, .001], NO = [0, .005, .01, .02, .05];
  const map = () => MAPS[s.map], func = () => map().real ? map().real.f(s.p) : SURFACES[s.map];
  const where = () => s.start[s.map] || (map().real ? map().real.at(3.16, 12.29) : map().start);
  const css = v => getComputedStyle(host).getPropertyValue(v).trim();

  /** The part of the surface that fits the frame. Both axes have the same scale. */
  function frame() {
    const q = map(), W = cv.clientWidth;
    let [x0, x1, y0, y1] = q.box || [];
    if (q.real) { [x0, y0] = q.real.at(3.03, 11.05); [x1, y1] = q.real.at(3.21, 12.95); }
    const H = Math.round(Math.min(W * (y1 - y0) / (x1 - x0), innerWidth > 820 ? Math.max(340, Math.min(540, innerHeight - 470)) : 560)), half = (y1 - y0) * W / H / 2, mid = (x0 + x1) / 2;
    return { W, H, box: [mid - half, mid + half, y0, y1] };
  }
  /** Compute the map again. */
  function world() {
    const q = map(), fr = frame();
    if (!fr.W) return;
    q.view = fr.box; shape = fr.W + 'x' + fr.H;
    field = sample(func(), q.view, 130);
    field.low = Math.min(...field.v);
    if (!q.real) for (const [x, y] of q.ends) field.low = Math.min(field.low, func()(x, y)[0]);
    race();
  }
  /** Run all optimisers again. */
  function race() {
    runs = {};
    for (const k of Object.keys(OPTIMISERS)) runs[k] = run(k, func(), where(), { fmax: s.fmax, noise: s.noise, most: k === 'GPMin' ? 40 : 300 });
    n = Math.min(n, longest());
    show();
  }
  const longest = () => Math.max(10, ...s.on.map(k => Math.min(150, runs[k].calls.length)));
  /** The last step that an optimiser has finished after n force calls. */
  const stepAt = (r, q) => { let i = 0; while (i + 1 < r.path.length && r.path[i + 1].n < q) i++; return i; };

  function draw() {
    const { W, H } = frame(), q = map();
    if (!W) return;
    if (!field || shape !== W + 'x' + H) { world(); return; }
    const [x0, x1, y0, y1] = q.view, dpr = Math.min(2, devicePixelRatio || 1), kk = W / (x1 - x0), ox = 0;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; }
    const X = x => ox + (x - x0) * kk, Y = y => H - (y - y0) * kk;
    view = { X, Y, inv: (px, py) => [x0 + (px - ox) / kk, y0 + (H - py) / kk], box: q.view };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // height as colour: dark in the valley, lighter on the hills
    const { v, n: nx, rows, h } = field, img = new ImageData(nx, rows), top = q.real ? .6 : 4;
    for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) {
      const t = Math.max(0, Math.min(1, Math.log((v[j * nx + i] - field.low) / top * 200 + 1) / Math.log(201))), o = ((rows - 1 - j) * nx + i) * 4;
      img.data[o] = 0 + 10 * t; img.data[o + 1] = 34 + 48 * t; img.data[o + 2] = 42 + 52 * t; img.data[o + 3] = 255;
    }
    const small = draw.c ??= document.createElement('canvas');
    small.width = nx; small.height = rows; small.getContext('2d').putImageData(img, 0, 0);
    g.fillStyle = '#00222a'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.drawImage(small, X(x0), Y(y0 + (rows - 1) * h), (nx - 1) * h * kk, (rows - 1) * h * kk);
    const gx = i => X(x0 + i * h), gy = j => Y(y0 + j * h);
    g.lineWidth = 1; g.strokeStyle = 'rgba(169,211,212,.38)';
    const levels = q.real ? [.002, .01, .03, .07, .13, .22, .35, .5, .7, 1] : [.01, .05, .15, .35, .7, 1.2, 2, 3.2, 5, 8, 14];
    for (const e of levels) contour(g, field, field.low + e, gx, gy);
    axes(W, H);
    // what one of them has learned so far
    if (s.look !== 'off' && s.on.includes(s.look)) {
      const r = runs[s.look], i = stepAt(r, n), p = r.path[i];
      if (s.look === 'BFGS') belief(p, r.path[Math.min(r.path.length - 1, i + 1)].H || [[70, 0], [0, 70]]);
      else if (i && p.model) {
        const model = process(p.model), f = sample((x, y) => model([x, y]), q.view, 46), mx = a => X(x0 + a * f.h), my = a => Y(y0 + a * f.h);
        g.strokeStyle = css('--op-GPMin'); g.lineWidth = 1.5; g.setLineDash([5, 4]);
        for (const e of levels.slice(0, 9)) contour(g, f, field.low + e, mx, my);
        g.setLineDash([]);
      }
    }
    if (!q.real) { g.fillStyle = '#f1fbfa'; for (const [x, y] of q.ends) cross(X(x), Y(y)); }
    for (const name of Object.keys(LABEL)) {
      if (!s.on.includes(name)) continue;
      const r = runs[name], i = stepAt(r, n), tone = css(`--op-${name}`), last = r.path[i];
      const trace = () => { g.beginPath(); r.path.slice(0, i + 1).forEach((p, a) => a ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))); g.stroke(); };
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(0,28,34,.8)'; g.lineWidth = 6; trace();
      g.strokeStyle = tone; g.lineWidth = 3; trace();
      g.fillStyle = tone;
      if (r.calls.length < 80) r.calls.slice(0, n).forEach(p => { g.beginPath(); g.arc(X(p.x), Y(p.y), 3.4, 0, 7); g.fill(); });
      g.beginPath(); g.arc(X(last.x), Y(last.y), 7, 0, 7); g.fill(); g.strokeStyle = '#00222a'; g.lineWidth = 2; g.stroke();
    }
    const [sx, sy] = where();
    g.strokeStyle = '#ffcf45'; g.lineWidth = 3; g.beginPath(); g.arc(X(sx), Y(sy), 12, 0, 7); g.stroke();
    g.font = '600 14px "IBM Plex Sans", sans-serif'; g.fillStyle = '#ffcf45'; g.textAlign = X(sx) > W - 70 ? 'right' : 'left'; g.fillText('start', X(sx) + (X(sx) > W - 70 ? -17 : 17), Y(sy) - 9);
  }
  const cross = (x, y) => { g.fillRect(x - 7, y - 1.5, 14, 3); g.fillRect(x - 1.5, y - 7, 3, 14); };
  function axes(W, H) {
    const q = map(), { X, Y } = view, [x0, x1, y0, y1] = q.view;
    g.font = '13px "IBM Plex Sans", sans-serif'; g.fillStyle = '#a9d3d4';
    const ticks = q.real ? [[11.4, 11.8, 12.2, 12.6].map(c => [q.real.at(3.1, c)[0], c.toFixed(1)]), [3.06, 3.1, 3.14, 3.18].map(a => [q.real.at(a, 12)[1], a.toFixed(2)])]
      : [[-1, 0, 1].map(a => [a, minus(a)]), [-.5, 0, .5, 1, 1.5].map(a => [a, minus(a)])];
    g.textAlign = 'center'; for (const [x, t] of ticks[0]) if (X(x) > 24 && X(x) < W - 58) g.fillText(t, X(x), H - 7);
    g.textAlign = 'left'; for (const [y, t] of ticks[1]) if (Y(y) < H - 30 && Y(y) > 32) g.fillText(t, 7, Y(y) + 4);
    g.textAlign = 'right'; g.fillText(q.x, W - 8, H - 7); g.textAlign = 'left'; g.fillText(q.y, 7, 16);
  }
  /** Ellipses around a point: where the optimiser expects the energy to rise by a fixed amount, and where it really does. */
  function belief(p, H) {
    const { X, Y } = view, f = func(), h = 1e-4, e0 = map().real ? .02 : .08;
    const d = (a, b) => (f(p.x + (a ? 0 : h), p.y + (a ? h : 0))[b + 1] - f(p.x - (a ? 0 : h), p.y - (a ? h : 0))[b + 1]) / 2 / h, xy = d(0, 1);
    const shape = (Q, tone, dash) => {
      const pairs = eig2(Q);
      if (pairs.some(([w]) => w <= 0)) return false;
      g.beginPath();
      for (let i = 0; i <= 60; i++) { const t = i / 60 * 2 * Math.PI, a = Math.cos(t) * Math.sqrt(2 * e0 / pairs[0][0]), b = Math.sin(t) * Math.sqrt(2 * e0 / pairs[1][0]), u = p.x + a * pairs[0][1][0] + b * pairs[1][1][0], v = p.y + a * pairs[0][1][1] + b * pairs[1][1][1]; i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v)); }
      g.setLineDash(dash); g.strokeStyle = tone; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
      return true;
    };
    draw.true = shape([[d(0, 0), xy], [xy, d(1, 1)]], '#f1fbfa', [6, 5]);
    shape(H, css('--op-BFGS'), []);
  }

  function show() {
    remember('race', { ...s });
    const q = map(), most = longest();
    host.querySelectorAll('[data-map]').forEach(b => b.setAttribute('aria-pressed', b.dataset.map === s.map));
    host.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === s.look));
    $('.press').hidden = !q.real; $('.press output').textContent = `${s.p} GPa`; $('.press input').value = s.p;
    $('.about').textContent = q.text;
    $('[data-n]').textContent = n === 1 ? '1 force call' : `${n} force calls`;
    $('[data-nr]').max = most; $('[data-nr]').value = n;
    $('[data-f]').textContent = `${s.fmax} eV/Å`; $('[data-fr]').value = FM.indexOf(s.fmax);
    $('[data-e]').textContent = s.noise ? `${s.noise} eV/Å` : 'none'; $('[data-er]').value = NO.indexOf(s.noise);
    $('.rank tbody').innerHTML = Object.keys(LABEL).map(k => {
      const r = runs[k], on = s.on.includes(k), done = n >= r.calls.length, i = stepAt(r, n), f = r.calls[r.path[i].n];
      const end = r.status === 'converged' ? wrong(k) ? 'wrong place' : 'arrived' : r.status === 'too many steps' ? '' : 'gave up';
      return `<tr class="${on ? '' : 'off'}"><td><label class="check"><input type="checkbox" value="${k}" ${on ? 'checked' : ''}><i class="swatch" style="background:${color(k)};height:4px;width:22px"></i>${LABEL[k]}</label></td>
        <td>${!on ? '' : done && end ? `<b>${r.calls.length}</b> ${end}` : n ? `${Math.min(n, r.calls.length)} …` : '0'}</td><td>${on && f ? minus(f.f < .001 ? f.f.toFixed(4) : f.f.toFixed(3)) : ''}</td></tr>`;
    }).join('');
    host.querySelectorAll('.rank input').forEach(b => { b.onchange = () => { s.on = b.checked ? [...s.on, b.value] : s.on.filter(x => x !== b.value); n = Math.min(n, longest()); show(); }; });
    $('.say').textContent = say();
    draw();
  }
  /** Converged at a place that is no minimum: the curvature is negative somewhere, or the bond is gone. */
  function wrong(k) {
    const e = runs[k].path.at(-1), f = func(), h = 1e-4;
    const a = (f(e.x + h, e.y)[1] - f(e.x - h, e.y)[1]) / 2 / h, b = (f(e.x + h, e.y)[2] - f(e.x - h, e.y)[2]) / 2 / h, d = (f(e.x, e.y + h)[2] - f(e.x, e.y - h)[2]) / 2 / h;
    return eig2([[a, b], [b, d]]).some(([w]) => w < .02);
  }
  function say() {
    const live = s.on.filter(k => runs[k]);
    if (!live.length) return 'Switch on at least one optimiser.';
    if (n === 0) return 'Press Play. Every dot on the map is one force call, which in real life is one DFT run. Drag the yellow ring to start somewhere else.';
    const lost = live.filter(k => runs[k].status === 'converged' && n >= runs[k].calls.length && wrong(k));
    if (lost.length) return `${lost.map(k => LABEL[k]).join(' and ')} found a force below the limit and stopped, but this is not a minimum: the energy still falls in some direction. ASE’s LBFGS does not check for that. Look at the result before you trust the word “converged”.`;
    if (s.noise > s.fmax) return `The forces are wrong by up to ${s.noise} eV/Å, and the limit is ${s.fmax}. The optimisers now chase errors. They stop by luck or not at all. Make the forces better before you make fmax smaller.`;
    const home = live.filter(k => runs[k].status === 'converged' && n >= runs[k].calls.length).sort((a, b) => runs[a].calls.length - runs[b].calls.length), out = live.filter(k => !home.includes(k));
    if (s.look === 'BFGS' && live.includes('BFGS')) return `Blue: where BFGS expects the energy to rise by ${map().real ? '0.02' : '0.08'} eV. It starts as a small circle, because the first guess is very stiff in every direction.${draw.true === false ? '' : ' Dashed: the truth at this point.'} Watch the ellipse stretch along the soft direction.`;
    if (s.look === 'GPMin' && live.includes('GPMin')) return 'Dashed green: the surface that GPMin has drawn through the energies and forces so far. It goes to the lowest point of this picture, looks there, and corrects the picture.';
    if (!home.length) return `Nobody has arrived yet. ${live.includes('BFGS') && n < 5 ? 'BFGS begins with short steps, because it knows nothing about the curvature yet.' : ''}`;
    return `${LABEL[home[0]]} arrived first, after ${runs[home[0]].calls.length} force calls.${home.length > 1 ? ` ${home.slice(1).map(k => `${LABEL[k]} needed ${runs[k].calls.length}`).join(', ')}.` : ''}${out.length ? ` Still walking: ${out.map(k => LABEL[k]).join(', ')}.` : ''}`;
  }

  const stop = () => { cancelAnimationFrame(timer); timer = 0; $('[data-play]').textContent = 'Play'; };
  $('[data-play]').onclick = () => {
    if (timer) { stop(); return; }
    if (n >= longest()) n = 0;
    $('[data-play]').textContent = 'Pause';
    let last = performance.now();
    const tick = t => {
      if (!host.isConnected) return;
      if (t - last > (n < 20 ? 330 : n < 60 ? 90 : 35)) { last = t; n++; show(); }
      if (n >= longest()) { stop(); return; }
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
  };
  $('[data-nr]').oninput = e => { stop(); n = +e.target.value; show(); };
  $('[data-fr]').oninput = e => { s.fmax = FM[e.target.value]; race(); };
  $('[data-er]').oninput = e => { s.noise = NO[e.target.value]; race(); };
  $('.press input').oninput = e => { s.p = +e.target.value; world(); };
  host.querySelectorAll('[data-map]').forEach(b => { b.onclick = () => { stop(); s.map = b.dataset.map; n = 0; world(); }; });
  host.querySelectorAll('[data-look]').forEach(b => { b.onclick = () => { s.look = b.dataset.look; if (s.look !== 'off' && !s.on.includes(s.look)) s.on.push(s.look); if (s.look !== 'off' && !n) n = 1; show(); }; });
  const put = (x, y) => { const [a, b, c, d] = view.box, w = .03 * (b - a); s.start = { ...s.start, [s.map]: [Math.max(a + w, Math.min(b - w, x)), Math.max(c + w, Math.min(d - w, y))] }; race(); };
  const from = e => { const r = cv.getBoundingClientRect(); return view.inv(e.clientX - r.left, e.clientY - r.top); };
  cv.addEventListener('pointerdown', e => { stop(); cv.drag = true; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } put(...from(e)); });
  cv.addEventListener('pointermove', e => { if (cv.drag) put(...from(e)); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { cv.drag = false; });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); const [x, y] = where(), w = (view.box[1] - view.box[0]) / 40; put(x + d[0] * w, y + d[1] * w); });
  watch(cv, draw);
  world();
  show();
}

const KIND = { newton: 'Learn the curvature', line: 'Choose the length with care', model: 'Draw a map', roll: 'Roll downhill' };
const LIST = [
  { id: 'BFGS', refs: ['broyden1970', 'fletcher1970', 'goldfarb1970', 'shanno1970'], kind: 'newton', year: '1970', tex: () => M`\mathbf H \leftarrow \mathbf H + \frac{\mathbf y\mathbf y^T}{\mathbf y^T\mathbf s} - \frac{\mathbf H\mathbf s\mathbf s^T\mathbf H}{\mathbf s^T\mathbf H\mathbf s} \qquad \mathbf d = \sum_i \frac{\mathbf F\cdot\mathbf v_i}{|\lambda_i|}\,\mathbf v_i`,
    idea: `Keeps a matrix H of curvatures. After each step s it looks at how much the slope has changed, y, and corrects H so that it explains this change. ${m`\lambda_i`} and ${m`\mathbf v_i`} are the eigenvalues and eigenvectors of H. ASE takes the size of each eigenvalue without its sign, so the step always points downhill. The letters stand for Broyden, Fletcher, Goldfarb and Shanno.`,
    good: 'The usual choice. One DFT run per step, and nothing is wasted. It reads only the forces, so a small error in the energy does no harm.',
    bad: `The first guess is ${m`H_0 = 70`} eV/Å² in every direction (<code>alpha</code>), which is very stiff. The first steps are short. No atom moves more than <code>maxstep</code> = 0.2 Å. H has (3N)² numbers, too many for thousands of atoms.`,
    code: ['from ase.optimize import BFGS', '', 'opt = BFGS(atoms,', "           trajectory='relax.traj',", "           restart='relax.json')", 'opt.run(fmax=0.01)'] },
  { id: 'LBFGS', refs: ['nocedal1980', 'liu1989'], kind: 'newton', year: '1980', tex: () => M`\mathbf d = \mathbf H^{-1}\mathbf F \quad\text{built from the last 100 pairs}\ (\mathbf s_j, \mathbf y_j)`,
    idea: 'The same idea with little memory. It does not store H. It keeps a list of the last steps and works out the next step from them.',
    good: 'Thousands of atoms.',
    bad: 'The version in ASE does not check the sign of the curvature. Far from a minimum it can walk uphill to a pass or tear a bond, as in the race above from the first start. Use it near a minimum, or take LBFGSLineSearch.',
    code: ['from ase.optimize import LBFGS', '', 'opt = LBFGS(atoms, memory=100)', 'opt.run(fmax=0.01)'] },
  { id: 'GoodOldQuasiNewton', refs: [], kind: 'newton', name: 'Good old quasi-Newton', year: '', tex: () => M`|\mathbf d| \le r \qquad r \leftarrow \begin{cases} \text{larger} & \text{the energy fell as expected}\\ r/2 & \text{the energy rose: go back} \end{cases}`,
    idea: 'Also BFGS, with a leash. It predicts how much energy the next step should win. If the prediction was right, the leash r gets longer. If the energy rose, it goes back and halves the leash.',
    good: 'Careful and quick at the same time. The manual of ASE says that it often needs fewer steps than the newer ones.',
    bad: 'It compares energies, so they must be converged as well as the forces.',
    code: ['from ase.optimize import GoodOldQuasiNewton', '', 'opt = GoodOldQuasiNewton(atoms)', 'opt.run(fmax=0.01)'] },
  { id: 'RFO', refs: ['banerjee1985'], kind: 'newton', year: '1985', tex: () => M`\begin{pmatrix}\mathbf H & \mathbf g\\ \mathbf g^T & 0\end{pmatrix}\begin{pmatrix}\mathbf d\\ 1\end{pmatrix} = \lambda\begin{pmatrix}\mathbf d\\ 1\end{pmatrix}`,
    idea: `Rational function optimisation. The slope g is added to the matrix as one more row and column. The lowest eigenvector gives a step that is short by itself when the slope is large, and turns into the BFGS step near the minimum.`,
    good: 'Good when the start is far from the minimum.', bad: 'New in ASE. Version 3.26 does not have it yet, 3.30 does.',
    code: ['from ase.optimize import RFO        # ASE 3.30', '', 'opt = RFO(atoms, damping=1.0)', 'opt.run(fmax=0.01)'] },
  { id: 'CellAwareBFGS', refs: ['tadmor1999'], kind: 'newton', name: 'CellAwareBFGS', year: '', tex: () => M`\mathbf H_0^\text{cell} = V\,\mathbf C(K_0, \nu) \qquad \sigma < s_\text{max}`,
    idea: `BFGS for a cell. Its first guess is not 70 in every direction. For the cell it uses the elastic constants of a body with bulk modulus ${m`K_0`} and Poisson ratio ν, which you give. It also has a separate limit for the stress, <code>smax</code>, in eV/Å³.`,
    good: 'You can ask for a stress in plain units. 0.0006 eV/Å³ is 0.1 GPa.',
    bad: 'It does not work with an outside pressure. It compares the stress of the crystal itself with smax and forgets <code>scalar_pressure</code>. In our test with copper at 5 GPa it reached the right cell and then never stopped. The default <code>smax=0.005</code> is 0.8 GPa, far too loose for a layered crystal.',
    code: ['from ase.filters import FrechetCellFilter', 'from ase.optimize.cellawarebfgs import CellAwareBFGS', 'from ase.units import GPa', '', 'opt = CellAwareBFGS(FrechetCellFilter(atoms),', '                    bulk_modulus=100 * GPa,', '                    poisson_ratio=0.3)', 'opt.run(fmax=0.01, smax=0.0006)'] },
  { id: 'PreconLBFGS', refs: ['precon2016'], kind: 'newton', name: 'Preconditioned LBFGS', year: '2016', tex: () => M`\mathbf d = \mathbf P^{-1}\mathbf F \qquad P_{ij} = -\mu\, e^{-A(r_{ij}/r_\text{nn}-1)}`,
    idea: 'Starts from a guess that already knows which atoms are neighbours: they are tied together by springs. A long wave through a big crystal then relaxes as fast as a single bond.',
    good: 'Large systems. Its authors found it at least twice as fast for a few hundred atoms, the manual of ASE speaks of up to ten times, and the gain grows with the size.', bad: 'Below 100 atoms ASE switches it off, and it is plain LBFGS with a simple line search.',
    code: ['from ase.optimize.precon import PreconLBFGS', '', 'opt = PreconLBFGS(atoms)', 'opt.run(fmax=0.01)'] },
  { id: 'BFGSLineSearch', refs: ['wolfe1969', 'more1994'], kind: 'line', name: 'BFGS with line search', year: '1970', tex: () => M`E(\mathbf x+t\mathbf d) \le E(\mathbf x) - c_1\,t\,\mathbf F\cdot\mathbf d \qquad |\mathbf F(\mathbf x+t\mathbf d)\cdot\mathbf d| \le c_2\,|\mathbf F(\mathbf x)\cdot\mathbf d|`,
    idea: `BFGS gives the direction d. How far to go, t, is a search of its own along this line. It ends when two conditions by Philip Wolfe hold: the energy has fallen enough (${m`c_1 = 0.23`}), and the slope along the line has become flat enough (${m`c_2 = 0.46`}). The first try is t = 1, and near a minimum it is nearly always accepted.`,
    good: 'The energy falls in every step, so it is safe far from the minimum. ASE also calls it <code>QuasiNewton</code>, and you find that name in many tutorials.',
    bad: 'It trusts the energy. If the energy carries an error, as with a loose self-consistent loop or a coarse grid, the search looks for a drop that is not there and gives up close to the minimum. It cannot be used for paths with NEB.',
    code: ['from ase.optimize import BFGSLineSearch      # the same as QuasiNewton', '', 'opt = BFGSLineSearch(atoms, maxstep=0.2)', 'opt.run(fmax=0.01)'] },
  { id: 'SciPyFminCG', refs: ['hestenes1952', 'polak1969'], kind: 'line', name: 'Conjugate gradient', year: '1969', tex: () => M`\mathbf d_{k+1} = \mathbf F_{k+1} + \beta_k\,\mathbf d_k \qquad \beta_k = \max\!\Big(0,\ \frac{\mathbf F_{k+1}\cdot(\mathbf F_{k+1}-\mathbf F_k)}{\mathbf F_k\cdot\mathbf F_k}\Big)`,
    idea: 'Follows the force, but adds a part of the previous direction, so that it does not undo what the last step has won. Along each direction it does a line search.',
    good: 'Needs almost no memory. The classic of many older codes.', bad: 'The line searches cost extra force calls. For DFT the methods that learn the curvature are nearly always better.',
    code: ['from ase.optimize.sciopt import SciPyFminCG', '', 'opt = SciPyFminCG(atoms)', 'opt.run(fmax=0.01)'] },
  { id: 'GPMin', refs: ['gpmin2019'], kind: 'model', year: '2019', tex: () => M`E(\mathbf x) \approx E_0 + \mathbf k(\mathbf x)^T\,\mathbf K^{-1}\,(\mathbf Y-\mathbf Y_0) \qquad k(\mathbf x,\mathbf x') = \sigma^2 e^{-|\mathbf x-\mathbf x'|^2/2\ell^2}`,
    idea: `Draws a smooth surface through all energies and forces seen so far, a so-called Gaussian process. It walks to the lowest point of this drawing, which costs nothing, and only there asks DFT again. ${m`\ell = 0.4`} Å says how fast the energy may change. Where nothing is known the drawing rises to ${m`E_0`}, the highest energy so far.`,
    good: 'Uses everything it has ever seen, and its map costs nothing compared with DFT. Its authors found that it does well against BFGS for molecules, clusters and crystals.',
    bad: 'With n runs of N atoms it solves equations with n(3N + 1) unknowns. ASE warns above 100 atoms. Its length scale is meant for atoms. It did well for the cell of MoS₂ all the same, but test it before you use it for other cells.',
    code: ['from ase.optimize import GPMin', '', 'opt = GPMin(atoms, scale=0.4, noise=0.001)', 'opt.run(fmax=0.01)'] },
  { id: 'FIRE', refs: ['fire2006', 'fire2020'], kind: 'roll', year: '2006', tex: () => M`\mathbf v \leftarrow (1-\alpha)\,\mathbf v + \alpha\,|\mathbf v|\,\hat{\mathbf F} \qquad \mathbf F\cdot\mathbf v < 0:\ \ \mathbf v = 0,\ \Delta t \to \Delta t/2`,
    idea: 'Fast inertial relaxation engine. The atoms roll like balls with a mass of one. The velocity is steered towards the force. As long as they roll downhill, the time step grows. When they start to climb, they stop and begin again with half the time step. In FIRE2 the atoms also take half a step back when they have started to climb.',
    good: 'Simple and hard to break. It needs no energy and no matrix, and it forgives small errors in the forces. Good for paths with NEB and for many atoms with a cheap force field.',
    bad: 'Many short steps. With DFT each of them costs a full run.',
    code: ['from ase.optimize import FIRE', '', 'opt = FIRE(atoms, dt=0.1, maxstep=0.2)', 'opt.run(fmax=0.01)'] },
  { id: 'MDMin', refs: [], kind: 'roll', year: '', tex: () => M`\mathbf v \leftarrow \begin{cases}(\mathbf v\cdot\hat{\mathbf F})\,\hat{\mathbf F} & \mathbf v\cdot\mathbf F > 0\\ 0 & \text{otherwise}\end{cases}`,
    idea: 'Molecular dynamics with a brake. Only the part of the velocity that points along the force survives. When the atoms move against the force, everything stops.',
    good: 'The simplest one that works.', bad: 'The time step <code>dt</code> has to fit the stiffest bond. Too long, and the atoms jump back and forth. Too short, and it takes for ever.',
    code: ['from ase.optimize import MDMin', '', 'opt = MDMin(atoms, dt=0.2)', 'opt.run(fmax=0.01)'] }
];

/** Choose an optimiser on the left, read about it on the right. */
function mountList(root, data) {
  const list = root.querySelector('.fxlist'), one = root.querySelector('.fxone');
  let id = recall('opt', 'BFGS');
  list.innerHTML = Object.entries(KIND).map(([k, name]) => `<div><h3>${name}</h3><div class="row" style="gap:8px">${LIST.filter(x => x.kind === k).map(x => `<button class="pill" data-f="${x.id}">${x.name || x.id}</button>`).join('')}</div></div>`).join('');
  const show = () => {
    const f = LIST.find(x => x.id === id) || LIST[0], cell = q => q ? q.status === 'converged' ? `${q.calls} force calls` : 'did not finish' : null;
    const rows = [['Silicon, 8 atoms', cell(data.si[f.id])], ['Cell of MoS₂ at 5 GPa', cell(data.mos2[f.id])]].filter(r => r[1]);
    list.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f.id));
    one.innerHTML = `<h3 style="font-size:26px;margin:0">${f.name || f.id} <span class="mut" style="font-size:16px;font-weight:400">${f.year}</span></h3>${f.tex()}<p>${f.idea}</p><p><b>Good:</b> ${f.good}</p><p><b>Watch out:</b> ${f.bad}</p><pre class="how"><code>${f.code.map(esc).join('\n')}</code></pre>
      ${f.refs.length ? `<p class="small mut">${f.refs.length > 1 ? 'Papers' : 'Paper'}: ${f.refs.map(cite).join('; ')}</p>` : ''}
      ${rows.length ? `<table><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table>` : ''}`;
    typeset(one);
  };
  list.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { id = b.dataset.f; remember('opt', id); show(); if (innerWidth < 821) one.scrollIntoView({ block: 'start', behavior: 'smooth' }); }; });
  show();
}

/** What the GPAW runs show, in words. The numbers come from the data. */
const SAY = {
  si: d => {
    const n = ['BFGS', 'LBFGS', 'BFGSLineSearch', 'GPMin', 'GoodOldQuasiNewton', 'RFO'].filter(k => d[k]).map(k => d[k].calls);
    return `The methods that learn the curvature needed ${Math.min(...n)} to ${Math.max(...n)} force calls, FIRE ${d.FIRE.calls}. BFGS and LBFGS took the same steps, because they do the same thing with a different memory. BFGS with a line search needed only ${d.BFGSLineSearch.marks.length - 1} steps, but ${d.BFGSLineSearch.calls} force calls, since some steps had to be corrected. One crystal and one start are an example, not a ranking.`;
  },
  mos2: d => {
    const all = Object.values(d).filter(q => q.status === 'converged'), c = all.map(q => q.c);
    return `GPMin was the quickest here with ${d.GPMin.calls} force calls, BFGS needed ${d.BFGS.calls}. BFGS with a line search took only ${d.BFGSLineSearch.marks.length - 1} steps, but ${d.BFGSLineSearch.calls} force calls. They all need more than on the map above, because here the sulfur atoms have to find their height as well. All ended at the same cell, a = ${d.BFGS.a.toFixed(2)} Å and c = ${d.BFGS.c.toFixed(2)} Å. The values of c differ by less than ${(Math.ceil(1000 * (Math.max(...c) - Math.min(...c))) / 1000 || .001).toFixed(3)} Å.`;
  },
  forces: F => {
    const at = n => F.mos2.rows.find(r => r.name === n), d = at('density 1e-4'), b = at('density 1e-6'), up = 10 ** Math.ceil(Math.log10(d.energy));
    return `The energy is exact long before the forces are. With the default, the energy of MoS₂ is wrong by less than ${up.toFixed(-Math.log10(up))} meV per atom, but one force by ${(1000 * d.force).toFixed(1)} meV/Å. An error in the density enters the energy only squared, and the force directly. The default is good enough for <code>fmax=0.01</code>. For 0.002, which layers under pressure need, ask for <code>convergence={'density': 1e-6}</code>. That took ${b.steps - d.steps} more steps of the loop here and left ${(1000 * b.force).toFixed(2)} meV/Å. The pressure was right to 0.01 GPa in every row.`;
  }
};

/** GPAW runs: how many force calls each optimiser needed, and how the force fell. */
function mountReal(host, data) {
  let id = 'si';
  const CASE = {
    si: { name: 'Silicon, 8 atoms', fmax: .01, text: 'A cubic cell of silicon. Every atom was moved at random, by 0.08 Å on average in each direction, and has to find its way back. The cell stays fixed. PBE, stop at 0.01 eV/Å.' },
    mos2: { name: 'MoS₂ cell at 5 GPa', fmax: .005, text: 'The cell and the atoms of bulk MoS₂, from the measured cell at 0 GPa to 5 GPa. PBE + D3, stop at 0.005 eV/Å, which leaves up to 0.05 GPa.' }
  };
  const on = new Set(['BFGS', 'BFGSLineSearch', 'GPMin', 'FIRE']);
  host.innerHTML = `<div class="seg" role="group" aria-label="Task">${Object.entries(CASE).map(([k, c]) => `<button data-c="${k}">${c.name}</button>`).join('')}</div><p class="txt" style="margin-top:12px"></p>
    <div class="half" style="margin-top:14px"><div class="stack-s"><h3>Force calls until the end</h3><div class="hbars"></div></div>
    <div class="stack-s"><h3>How the force falls</h3><div class="row" style="gap:2px 16px" role="group" aria-label="Optimisers to show">${Object.keys(LABEL).filter(k => k !== 'descent').map(k => `<label class="check"><input type="checkbox" value="${k}" ${on.has(k) ? 'checked' : ''}><i class="swatch" style="background:${color(k)}"></i>${LABEL[k]}</label>`).join('')}</div><div class="fc"></div></div></div><p class="res" style="margin-top:14px"></p>`;
  const $ = q => host.querySelector(q);
  const chart = forceChart($('.fc'), () => {
    const set = [...on].filter(k => data[id][k]).map(k => ({ name: LABEL[k], color: color(k), pts: data[id][k].marks }));
    return { series: set, fmax: CASE[id].fmax, top: id === 'si' ? 4 : 1, low: .001, max: Math.max(10, ...set.map(q => q.pts.at(-1)[0])), height: 330, label: 'Largest force against the number of force calls' };
  });
  const show = () => {
    host.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === id));
    const rows = Object.entries(data[id]).sort((a, b) => (a[1].status !== 'converged') - (b[1].status !== 'converged') || a[1].calls - b[1].calls), top = Math.max(...rows.map(r => r[1].calls));
    $('.txt').textContent = CASE[id].text;
    $('.hbars').innerHTML = `<div class="bars wide1">${rows.map(([k, q]) => `<div class="bar1"><span>${{ GoodOldQuasiNewton: 'Good old QN', SciPyFminCG: 'Conjugate gradient', BFGSLineSearch: 'BFGS + line search', LBFGSLineSearch: 'LBFGS + line search', PreconLBFGS: 'Preconditioned' }[k] || k}</span><span class="t"><i style="width:${(q.calls / top * 100).toFixed(1)}%;--c:${LABEL[k] ? color(k) : 'var(--mut)'}"></i></span><b>${q.status === 'converged' ? q.calls : `>${q.calls - 1}`}</b></div>`).join('')}</div>`;
    $('.res').textContent = SAY[id](data[id]);
    host.querySelectorAll('.check').forEach(b => { b.hidden = !data[id][b.firstElementChild.value]; });
    chart();
  };
  host.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { id = b.dataset.c; show(); }; });
  host.querySelectorAll('input').forEach(b => { b.onchange = () => { b.checked ? on.add(b.value) : on.delete(b.value); if (![...on].some(k => data[id][k])) { b.checked = true; on.add(b.value); } chart(); }; });
  show();
}

export async function showOptimisers(root) {
  const data = await load('optim');
  root.innerHTML = `
  <section class="band stage"><h1>Downhill in the dark</h1>
    <p class="lead">A relaxed crystal sits at the lowest point of an energy surface. You cannot see this surface. Every look costs a full DFT run and tells only the height and the slope at one place. An optimiser decides where to look next.</p><div id="race"></div></section>
  <section class="band"><h2>The same as a film</h2>${film('downhill')}</section>
  <section class="band tint"><h2>The idea in one line</h2>
    <p>Near a minimum every energy surface looks like a bowl. If you know the force F and the curvature H, you know where the bottom is, and you can get there in one step d:</p>
    ${M`E(\mathbf x+\mathbf d) \approx E(\mathbf x) - \mathbf F\cdot\mathbf d + \tfrac12\,\mathbf d^T\mathbf H\,\mathbf d \qquad \mathbf d = \mathbf H^{-1}\mathbf F`}
    <p>DFT gives F for free, but not H. That is the whole problem, and the optimisers differ in how they get around it.</p>
    <h3>By hand, with one bond</h3>
    <p>Take a bond with a spring constant of 10 eV/Å², stretched by 0.1 Å. The force is −1 eV/Å. BFGS does not know the 10 and starts with 70:</p>
    ${M`d_1 = \frac{-1}{70} = -0.0143\ \text{Å} \qquad F_2 = -10\times(0.1-0.0143) = -0.857\ \text{eV/Å}`}
    <p>Now it has seen two forces and can work out the curvature. The next step is right at once:</p>
    ${M`H = -\frac{\Delta F}{\Delta x} = \frac{0.143}{0.0143} = 10\ \text{eV/Å}^2 \qquad d_2 = \frac{-0.857}{10} = -0.0857\ \text{Å}`}
    <p>Three force calls, and the bond is relaxed. Steepest descent never learns. It goes on dividing by 70, and each step leaves 6/7 of the force. To get from 1 to 0.01 eV/Å it needs</p>
    ${M`n = \frac{\ln 100}{\ln(7/6)} = 30\ \text{steps}`}
    <p>With a soft direction next to a stiff one it gets much worse, because the stiff one limits the step and the soft one needs long steps. That is the first map above, and it is every layered crystal.</p></section>
  <section class="band"><h2>One by one</h2><p>All of these come with ASE. You swap one for another by changing two words in your script.</p><div class="fxs"><div class="fxlist" role="group" aria-label="Optimiser"></div><div class="fxone stack-s" aria-live="polite"></div></div></section>
  <section class="band tint"><h2>The same task in GPAW</h2><div id="real"></div></section>
  <section class="band"><h2>First the forces, then fmax</h2>
    <p>An optimiser believes every force you give it. Three things make forces wrong: a cutoff or k-mesh that is too small, a self-consistent loop that stops too early, and in FD and LCAO the <a href="#modes">egg box</a>. The first gives a wrong minimum without any warning. The other two act like noise, and no <code>fmax</code> below the noise can be reached.</p>
    <h3>How exact are the forces when the loop stops?</h3>
    <p>In both crystals the atoms are a little out of place. Every run began from nothing. The error is the difference from a run whose density is 10,000 times better converged than usual.</p>
    <div class="scroll"><table id="ftab"></table></div>
    <p id="ftext"></p>
    <h3>What fmax means for a cell</h3>
    <p>When the cell relaxes too, ASE turns the stress into a force and compares it with the same <code>fmax</code>. With N atoms in the volume V:</p>
    ${M`F_\text{cell} = \frac{V}{N}\,(\sigma + p) \qquad \Delta p = \frac{N}{V}\,f_\text{max}`}
    <div class="split"><div class="scroll"><table id="ptab"></table></div><div class="stack-s"><p>1 eV/Å³ is 160.2 GPa. For bulk MoS₂ with 17.8 Å³ per atom, <code>fmax=0.01</code> lets the optimiser stop while the pressure is still wrong by ${m`0.01\times160.2/17.8 = 0.09`} GPa.</p><p>c of MoS₂ changes by 1.6 % per GPa, so this alone is an error of 0.02 Å. For a crystal under hydrostatic pressure choose <code>fmax</code> from the pressure you want to resolve, not from habit. The page <a href="#pressure">Pressure</a> shows what happens otherwise.</p></div></div></section>
  <section class="band tint"><h2>Converged does not mean lowest</h2>
    <p>The optimiser stops where the forces are small. That can also be a pass between two valleys, or the top of a hill, if you start exactly there. A crystal with perfect symmetry has no force that breaks the symmetry, so it stays on such a point for ever.</p>
    <ul class="gapped"><li><b>Shake the atoms a little</b> before you relax: <code>atoms.rattle(0.02)</code>. If the crystal goes back, it was a minimum.</li>
    <li><b>Start from more than one structure</b> and compare the final energies. For layers, try several stackings. Under pressure compare the enthalpy ${m`H = E + pV`}, not the energy.</li>
    <li><b>Look at the result.</b> Bond lengths that make no sense, or an energy above the start, mean that something went wrong.</li>
    <li><b>Give the k-mesh as a size, not as a density.</b> GPAW sets up its plane waves anew for every cell, and with <code>kpts={'density': 3}</code> the k-points too. In a test with silicon the mesh jumped from 6 × 6 × 6 to 7 × 7 × 7 while the cell was shrinking. The energy jumps with it, and the optimiser stumbles.</li></ul></section>
  <section class="band"><h2>Which one should you take?</h2>
    <div class="scroll"><table class="wide lefty"><thead><tr><th>You have</th><th>Take</th><th>Because</th></tr></thead><tbody>
    ${[['A crystal with up to a hundred atoms', 'BFGS', 'Few steps, reads only the forces, hard to confuse'], ['A cell under pressure', 'BFGS with FrechetCellFilter', 'And a small fmax. Not CellAwareBFGS'], ['A start far from the minimum', 'BFGSLineSearch', 'The energy cannot rise'], ['A small molecule and an expensive functional', 'GPMin or BFGS', 'GPMin can save runs. Try both once with PBE'], ['Forces with some noise', 'BFGS or FIRE', 'They do not look at the energy'], ['Several hundred atoms or more', 'PreconLBFGS', 'Little memory, and it knows the neighbours'], ['A path between two structures (NEB)', 'FIRE or BFGS', 'A line search does not work there']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
    </tbody></table></div></section>
  <section class="band tint"><h2>Write it yourself</h2><div class="tabs" role="tablist" id="otabs">${Object.entries(OPTIM).map(([k, q]) => `<button role="tab" data-t="${k}">${q.title}</button>`).join('')}</div><p id="otext"></p><div id="ocode"></div></section>`;
  const $ = q => root.querySelector(q);
  mountRace($('#race'), data.surface);
  mountList(root, data);
  mountReal($('#real'), data);

  const F = data.forces, err = v => v < 5e-5 ? '< 0.1' : (1000 * v).toFixed(1);
  $('#ftab').innerHTML = `<thead><tr><th rowspan="2">The loop stops at</th><th colspan="2">Silicon</th><th colspan="2">Bulk MoS₂</th></tr><tr><th style="text-align:right">Steps</th><th>Error (meV/Å)</th><th>Steps</th><th>Error (meV/Å)</th></tr></thead><tbody>${F.si.rows.map((r, i) => { const q = F.mos2.rows[i]; return `<tr><td>${r.name.replace(' 1e-', ' 10<sup>−')}</sup>${r.name === 'density 1e-4' ? ' <span class="mut">default</span>' : ''}</td><td>${r.steps}</td><td>${err(r.force)}</td><td>${q.steps}</td><td>${err(q.force)}</td></tr>`; }).join('')}</tbody>`;
  $('#ftext').innerHTML = SAY.forces(F);
  $('#ptab').innerHTML = `<thead><tr><th>Pressure still wrong by up to (GPa)</th><th>fmax = 0.05</th><th>0.01</th><th>0.002</th></tr></thead><tbody>${[['Bulk MoS₂', 17.8], ['Silicon', 20.0], ['Diamond', 5.67], ['Copper', 11.8]].map(([k, v]) => `<tr><td>${k}, ${v.toFixed(1)} Å³ per atom</td>${[.05, .01, .002].map(f => `<td>${(f * 160.22 / v).toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody>`;

  const code = new CodeView($('#ocode'));
  const open = k => {
    root.querySelectorAll('#otabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === k));
    $('#otext').innerHTML = OPTIM[k].text;
    code.set(OPTIM[k].file, OPTIM[k].lines);
  };
  root.querySelectorAll('#otabs [data-t]').forEach(b => { b.onclick = () => open(b.dataset.t); });
  open(Object.keys(OPTIM)[0]);
  typeset(root);
}
