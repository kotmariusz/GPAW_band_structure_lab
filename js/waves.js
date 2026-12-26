// Interactive waves: why k outside the first zone is nothing new, and where a gap comes from.
import { reciprocal, brillouinZone, toCart, dot, norm, sub, add, mul } from './lattice.js';

export const HB2 = 3.80998;                       // hbar^2 / 2m in eV Å^2
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const f2 = x => (Math.abs(x) < .005 ? 0 : x).toFixed(2).replace('-', '−');

/** Prepare a canvas for drawing in CSS pixels. */
function ready(c) {
  const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  if (r.width < 2) return null;
  if (c.width !== Math.round(r.width * k)) c.width = Math.round(r.width * k);
  if (c.height !== Math.round(r.height * k)) c.height = Math.round(r.height * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, r.width, r.height);
  return { g, w: r.width, h: r.height };
}

/** Call draw(t) while the element is on screen and playing. */
function ticker(host, draw) {
  const st = { on: !still(), seen: false, t: 0, last: 0, queued: false };
  const step = now => {
    st.queued = false;
    if (!host.isConnected) return;
    st.t += Math.min(60, now - (st.last || now)) / 1000;
    st.last = now;
    draw(st.t);
    if (st.on && st.seen) ask();
  };
  const ask = () => { if (!st.queued) { st.queued = true; requestAnimationFrame(step); } };
  new IntersectionObserver(e => { st.seen = e.at(-1).isIntersecting; st.last = 0; if (st.seen) ask(); }).observe(host);
  new ResizeObserver(ask).observe(host);
  return { redraw: ask, toggle() { st.on = !st.on; st.last = 0; ask(); return st.on; }, get on() { return st.on; } };
}

const COL = { bg: '#0a4f5a', ink: '#f1fbfa', soft: '#a9d3d4', pick: '#ffcf45', hot: '#ff7d5c' };

/** One row of atoms and two waves that agree on every atom. */
export function mountChain(host) {
  host.classList.add('box');
  host.innerHTML = `<label class="f"><span>Wave vector k = <output id="ck"></output></span><input id="ckr" type="range" min="0" max="300" value="160" aria-label="Wave vector k"></label>
    <canvas style="height:250px;cursor:default" role="img" aria-label="Two waves on a row of atoms"></canvas>
    <canvas style="height:96px;cursor:default" role="img" aria-label="The same two wave vectors in reciprocal space"></canvas>
    <p class="say" aria-live="polite"></p>`;
  const [wave, line] = host.querySelectorAll('canvas'), slider = host.querySelector('input');
  let k = 1.6;                                    // in units of pi / a
  const fold = x => x - 2 * Math.round(x / 2);
  const tick = ticker(host, t => {
    const c = ready(wave), kk = fold(k);
    if (!c) return;
    const { g, w, h } = c, n = w < 520 ? 7 : 11, a = w / n, mid = h / 2, A = h * .36, ph = t * 1.6;
    const curve = (q, color, width) => {
      g.beginPath();
      for (let x = 0; x <= w; x += 1.5) { const y = mid - A * Math.cos(q * Math.PI * (x / a - .5) - ph); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = color; g.lineWidth = width; g.stroke();
    };
    g.strokeStyle = COL.soft; g.globalAlpha = .4; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke(); g.globalAlpha = 1;
    curve(k, COL.hot, 2.5);
    if (Math.abs(kk - k) > 1e-6) curve(kk, COL.pick, 3.5);
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * a, y = mid - A * Math.cos(k * Math.PI * i - ph);
      g.strokeStyle = COL.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, mid); g.lineTo(x, y); g.stroke();
      g.fillStyle = COL.ink; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    }
    drawLine(kk);
  });
  function drawLine(kk) {
    const c = ready(line);
    if (!c) return;
    const { g, w } = c, X = q => w * (q + 1.35) / 4.6, y = 50;
    g.fillStyle = 'rgba(255,207,69,.22)'; g.fillRect(X(-1), y - 20, X(1) - X(-1), 40);
    g.strokeStyle = COL.soft; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    g.font = '600 14px "IBM Plex Sans", sans-serif'; g.textAlign = 'center';
    for (const [q, s] of [[-1, '−π/a'], [0, '0'], [1, 'π/a'], [2, '2π/a'], [3, '3π/a']]) {
      g.fillStyle = q % 2 ? COL.soft : COL.ink;
      g.beginPath(); g.arc(X(q), y, q % 2 ? 2.5 : 5, 0, 7); g.fill();
      g.fillText(s, X(q), y + 40);
    }
    if (Math.abs(kk - k) > 1e-6) {
      g.strokeStyle = COL.ink; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(k), y); g.quadraticCurveTo((X(k) + X(kk)) / 2, y - 62, X(kk), y); g.stroke(); g.setLineDash([]);
      g.fillStyle = COL.pick; g.beginPath(); g.arc(X(kk), y, 8, 0, 7); g.fill();
    }
    g.fillStyle = COL.hot; g.beginPath(); g.arc(X(k), y, 8, 0, 7); g.fill();
  }
  const say = () => {
    const kk = fold(k), len = q => Math.abs(q) < .005 ? 'infinitely long' : `${(2 / Math.abs(q)).toFixed(2)} a`;
    host.querySelector('#ck').textContent = `${k.toFixed(2)} π/a`;
    host.querySelector('.say').innerHTML = Math.abs(kk - k) < 1e-6
      ? `k is inside the first zone. One wavelength is ${len(k)}${k > .995 ? ': neighbouring atoms move in opposite directions. No wave can change faster than that from atom to atom.' : '. Move k past π/a.'}`
      : `The orange wave (k = ${k.toFixed(2)} π/a, wavelength ${len(k)}) and the yellow wave (k − 2π/a = ${kk.toFixed(2).replace('-', '−')} π/a, wavelength ${len(kk)}) differ only between the atoms. On every atom they have the same height, at all times. So the orange k adds nothing new, and the yellow one inside the zone stands for both.`;
  };
  slider.oninput = () => { k = slider.value / 100; say(); tick.redraw(); };
  say();
  return tick;
}

const LAT = {
  hex: { name: 'Hexagonal', a: 2.46, cell: a => [[a, 0, 0], [-a / 2, Math.sqrt(3) / 2 * a, 0], [0, 0, 10]] },
  sqr: { name: 'Square', a: 2.46, cell: a => [[a, 0, 0], [0, a, 0], [0, 0, 10]] }
};

/** A plane of atoms: drag k in reciprocal space and compare the wave with its copy from the first zone. */
export function mountPlane(host) {
  host.classList.add('box');
  host.innerHTML = `<div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="Lattice">${Object.entries(LAT).map(([k, l], i) => `<button data-l="${k}" aria-pressed="${!i}">${l.name}</button>`).join('')}</div>
      <div class="row"><button class="btn quiet" data-g="0">Add b₁</button><button class="btn quiet" data-g="1">Add b₂</button><button class="btn" data-fold>Fold back</button><button class="btn quiet" data-play></button></div></div>
    <div class="trio"><figure><canvas data-r tabindex="0" aria-label="Reciprocal space. Drag to move k, or use the arrow keys."></canvas><figcaption>Reciprocal space: drag <b style="color:var(--hot)">k</b></figcaption></figure>
      <figure><canvas data-w="0"></canvas><figcaption>The wave with <b style="color:var(--hot)">k</b></figcaption></figure>
      <figure><canvas data-w="1"></canvas><figcaption>The wave with <b style="color:var(--pick)">k′</b> from the first zone</figcaption></figure></div>
    <div class="nums"></div><p class="say" aria-live="polite"></p>`;
  const rc = host.querySelector('[data-r]'), waves = host.querySelectorAll('[data-w]'), play = host.querySelector('[data-play]');
  let cell, rec, bz, Gs, k, kk, Gn, scale;
  const M = 96, buf = document.createElement('canvas');
  buf.width = buf.height = M;
  const img = buf.getContext('2d').createImageData(M, M);

  function setLattice(id) {
    const l = LAT[id];
    cell = l.cell(l.a); rec = reciprocal(cell); bz = brillouinZone(rec, true); Gs = [];
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) Gs.push({ i, j, p: add(mul(rec[0], i), mul(rec[1], j)) });
    k = toCart(id === 'hex' ? [.72, .95, 0] : [1.2, .3, 0], rec);
    move();
  }
  function move() {
    const near = Gs.reduce((m, G) => norm(sub(k, G.p)) < norm(sub(k, m.p)) - 1e-9 ? G : m);
    Gn = near; kk = sub(k, near.p);
    const n = near.i || near.j, len = q => norm(q) < .01 ? '∞' : `${(2 * Math.PI / norm(q)).toFixed(1)} Å`;
    host.querySelector('.nums').innerHTML = [[len(k), 'wavelength of k'], [len(kk), 'wavelength of k′'], [n ? 'k′ + ' + [[near.i, 'b₁'], [near.j, 'b₂']].filter(x => x[0]).map(([c, s], m) => (c < 0 ? (m ? ' − ' : '−') : m ? ' + ' : '') + (Math.abs(c) > 1 ? Math.abs(c) + ' ' : '') + s).join('') : 'k′', 'k is the same as']]
      .map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('').replace('+ −', '− ');
    host.querySelector('.say').textContent = n
      ? 'The two patterns look different, but every atom has the same colour in both. An electron that lives on these atoms cannot tell k from k′. All different waves are already inside the hexagon.'.replace('hexagon', bz.edges.length === 4 ? 'square' : 'hexagon')
      : 'k lies inside the first zone, so both pictures are the same. Drag it out, or add a reciprocal vector.';
  }
  const shade = v => {                            // -1 dark, +1 light
    const t = (v + 1) / 2;
    return [10 + t * 120, 62 + t * 170, 74 + t * 160];
  };
  const tick = ticker(host, t => {
    const c = ready(rc);
    if (!c) return;
    const { g, w, h } = c, ph = t * 1.6;
    scale = Math.min(w, h) / 2 / (2.25 * norm(rec[0]) * .82);
    const P = q => [w / 2 + q[0] * scale, h / 2 - q[1] * scale];
    g.beginPath(); bz.faces[0].pts.forEach((p, i) => i ? g.lineTo(...P(p)) : g.moveTo(...P(p))); g.closePath();
    g.fillStyle = 'rgba(255,207,69,.22)'; g.fill(); g.strokeStyle = COL.pick; g.lineWidth = 2; g.stroke();
    for (const G of Gs) { const [x, y] = P(G.p); g.fillStyle = COL.soft; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    const arrow = (p, q, color, dash) => {
      const [x0, y0] = P(p), [x1, y1] = P(q), L = Math.hypot(x1 - x0, y1 - y0);
      if (L < 3) return;
      const u = [(x1 - x0) / L, (y1 - y0) / L];
      g.strokeStyle = g.fillStyle = color; g.lineWidth = 2.5; g.setLineDash(dash || []);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - u[0] * 7, y1 - u[1] * 7); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - u[0] * 11 - u[1] * 5, y1 - u[1] * 11 + u[0] * 5); g.lineTo(x1 - u[0] * 11 + u[1] * 5, y1 - u[1] * 11 - u[0] * 5); g.closePath(); g.fill();
    };
    if (Gn.i || Gn.j) { arrow(kk, k, COL.ink, [5, 5]); arrow([0, 0, 0], kk, COL.pick); }
    arrow([0, 0, 0], k, COL.hot);
    const [kx, ky] = P(k); g.fillStyle = COL.hot; g.beginPath(); g.arc(kx, ky, 8, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    waves.forEach((cv, n) => {
      const v = ready(cv), q = n ? kk : k;
      if (!v) return;
      const across = 5.2 * norm(cell[0]), d = across / M, size = Math.min(v.w, v.h);
      for (let y = 0, o = 0; y < M; y++) for (let x = 0; x < M; x++, o += 4) {
        const s = shade(Math.cos(q[0] * (x - M / 2 + .5) * d - q[1] * (y - M / 2 + .5) * d - ph));
        img.data[o] = s[0]; img.data[o + 1] = s[1]; img.data[o + 2] = s[2]; img.data[o + 3] = 255;
      }
      buf.getContext('2d').putImageData(img, 0, 0);
      const x0 = (v.w - size) / 2, y0 = (v.h - size) / 2, f = size / across;
      v.g.save();
      v.g.beginPath(); v.g.roundRect(x0, y0, size, size, 8); v.g.clip();
      v.g.globalAlpha = .5; v.g.drawImage(buf, x0, y0, size, size); v.g.globalAlpha = 1;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const p = add(mul(cell[0], i), mul(cell[1], j)), X = v.w / 2 + p[0] * f, Y = v.h / 2 - p[1] * f;
        if (Math.abs(X - v.w / 2) > size / 2 + 12 || Math.abs(Y - v.h / 2) > size / 2 + 12) continue;
        const val = Math.cos(dot(q, p) - ph), s = shade(val);
        v.g.beginPath(); v.g.arc(X, Y, size / 26, 0, 7);
        v.g.fillStyle = `rgb(${s.map(x => Math.round(Math.min(255, val > 0 ? x * 1.12 : x * .5))).join()})`; v.g.fill();
        v.g.lineWidth = 2; v.g.strokeStyle = '#fff'; v.g.stroke();
      }
      v.g.restore();
    });
  });

  const go = e => {
    const r = rc.getBoundingClientRect();
    k = [(e.clientX - r.left - r.width / 2) / scale, -(e.clientY - r.top - r.height / 2) / scale, 0];
    move(); tick.redraw();
  };
  rc.style.touchAction = 'none';
  rc.style.cursor = 'crosshair';
  let down = false;
  rc.addEventListener('pointerdown', e => { down = true; try { rc.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } go(e); });
  rc.addEventListener('pointermove', e => { if (down) go(e); });
  for (const n of ['pointerup', 'pointercancel']) rc.addEventListener(n, () => { down = false; });
  rc.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    k = add(k, [d[0] * .1, d[1] * .1, 0]); move(); tick.redraw();
  });
  host.querySelectorAll('[data-g]').forEach(b => {
    b.onclick = () => {
      const q = add(k, rec[+b.dataset.g]);
      k = norm(q) < 2.2 * norm(rec[0]) ? q : sub(kk, [0, 0, 0]);   // too far out: start again from the first zone
      move(); tick.redraw();
    };
  });
  host.querySelector('[data-fold]').onclick = () => { k = kk; move(); tick.redraw(); };
  const label = () => { play.textContent = tick.on ? 'Pause' : 'Play'; };
  play.onclick = () => { tick.toggle(); label(); };
  host.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { host.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); setLattice(b.dataset.l); tick.redraw(); }; });
  label();
  setLattice('hex');
}

/** Two plane waves, k and k - G, coupled by the potential V: energies and weights. */
export function twoWaves(k, G, V) {
  const e1 = HB2 * k * k, e2 = HB2 * (k - G) ** 2, m = (e1 + e2) / 2, d = (e1 - e2) / 2, s = Math.hypot(d, V);
  // the attractive ions (V < 0 at the atoms) pull the lower state onto the atoms
  const th = .5 * Math.atan2(2 * V, -(e1 - e2));   // mixing angle: lower = cos(th) k + sin(th) (k - G)
  return { lo: m - s, hi: m + s, e1, e2, c: Math.cos(th), s: Math.sin(th) };
}

/** Where the gap comes from: the two standing waves at the edge of the zone. */
export function mountGap(host) {
  const a = 3, G = 2 * Math.PI / a;
  let k = G / 2, V = 1;
  host.classList.add('box');
  host.innerHTML = `<div class="half"><label class="f"><span>k = <output id="gk"></output></span><input type="range" id="gkr" min="0" max="100" value="100"></label>
      <label class="f"><span>Strength of the potential V = <output id="gv"></output></span><input type="range" id="gvr" min="0" max="200" value="100"></label></div>
    <div class="half"><div><canvas data-e style="height:280px;cursor:default" role="img" aria-label="Energy against k with a gap at the edge of the zone"></canvas></div>
    <div><canvas data-d style="height:280px;cursor:default" role="img" aria-label="Where the electron sits in the two states"></canvas></div></div>
    <div class="nums"></div><p class="say" aria-live="polite"></p>`;
  const [ec, dc] = host.querySelectorAll('canvas');
  const draw = () => {
    const A = ready(ec), B = ready(dc), now = twoWaves(k, G, V);
    if (!A || !B) return;
    {
      const { g, w, h } = A, l = 34, X = q => l + (q + G / 2) / G * (w - l - 10), Y = e => h - 30 - e / 13 * (h - 44);
      g.font = '14px "IBM Plex Sans", sans-serif'; g.textAlign = 'right'; g.fillStyle = COL.soft; g.strokeStyle = 'rgba(169,211,212,.25)'; g.lineWidth = 1;
      for (const e of [0, 4, 8, 12]) { g.beginPath(); g.moveTo(l, Y(e)); g.lineTo(w - 10, Y(e)); g.stroke(); g.fillText(e, l - 6, Y(e) + 5); }
      g.textAlign = 'center';
      for (const [q, s] of [[-G / 2, '−π/a'], [0, '0'], [G / 2, 'π/a']]) g.fillText(s, Math.min(w - 20, Math.max(l + 14, X(q))), h - 8);
      g.save(); g.translate(11, h / 2); g.rotate(-Math.PI / 2); g.fillText('Energy (eV)', 0, 0); g.restore();
      const line = (f, color, width, dash) => { g.beginPath(); for (let i = 0; i <= 160; i++) { const q = -G / 2 + G * i / 160, y = Y(f(Math.abs(q))); i ? g.lineTo(X(q), y) : g.moveTo(X(q), y); } g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
      line(q => HB2 * q * q, COL.soft, 1.5, [4, 4]); line(q => HB2 * (q - G) ** 2, COL.soft, 1.5, [4, 4]);
      line(q => twoWaves(q, G, V).lo, COL.pick, 3); line(q => twoWaves(q, G, V).hi, COL.hot, 3);
      for (const [e, c] of [[now.lo, COL.pick], [now.hi, COL.hot]]) { g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X(k), Y(e), 7, 0, 7); g.fill(); g.stroke(); }
    }
    {
      const { g, w, h } = B, n = 4, X = x => x / (n * a) * w, base = h - 46, H = h - 84;
      const rho = (x, up) => { const p = up ? -now.s : now.c, q = up ? now.c : now.s; return p * p + q * q + 2 * p * q * Math.cos(G * x); };
      // atoms sit at x = (i + 1/2) a, where the ions attract the electron
      const at = x => x - a / 2;
      for (const [up, color] of [[true, COL.hot], [false, COL.pick]]) {
        g.beginPath(); g.moveTo(0, base);
        for (let i = 0; i <= 200; i++) { const x = n * a * i / 200; g.lineTo(X(x), base - rho(at(x), up) / 2 * H * .8); }
        g.lineTo(w, base); g.closePath(); g.globalAlpha = .18; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 2.5; g.stroke();
      }
      g.fillStyle = COL.ink; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(X((i + .5) * a), base + 14, 8, 0, 7); g.fill(); }
      g.font = '14px "IBM Plex Sans", sans-serif'; g.fillStyle = COL.soft; g.textAlign = 'center'; g.fillText('Atoms, 3 Å apart', w / 2, h - 6);
      g.textAlign = 'left'; g.fillText('Density of the electron', 4, 16);
    }
    host.querySelector('#gk').textContent = `${(k / (G / 2)).toFixed(2)} π/a`;
    host.querySelector('#gv').textContent = `${V.toFixed(2)} eV`;
    host.querySelector('.nums').innerHTML = [[`${f2(now.lo)} eV`, 'lower state, yellow'], [`${f2(now.hi)} eV`, 'upper state, orange'], [`${f2(now.hi - now.lo)} eV`, 'distance between them']].map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');
    const edge = k > G / 2 * .995;
    host.querySelector('.say').textContent = V < .01 ? 'Without a potential the two waves ignore each other. The curves meet at the edge of the zone and there is no gap.'
      : edge ? `At the edge, k and k − G have the same energy, so even a weak potential mixes them half and half into two standing waves. One piles the electron up on the atoms, the other between them. The atoms attract electrons, so the first is lower. The gap is 2V = ${(2 * V).toFixed(2)} eV.`
        : 'Away from the edge the two waves have different energies and hardly mix. The density is almost even, and the bands follow the dashed free-electron curves.';
  };
  host.querySelector('#gkr').oninput = e => { k = G / 2 * e.target.value / 100; draw(); };
  host.querySelector('#gvr').oninput = e => { V = e.target.value / 100; draw(); };
  new ResizeObserver(draw).observe(host);
  document.fonts?.ready.then(draw);
}
