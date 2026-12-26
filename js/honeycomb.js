// Graphene by hand: one orbital per atom, three neighbours, and three arrows that add up to zero at K.
import { load } from './store.js';
import { reciprocal, brillouinZone, toCart, dot, sub, add, mul, norm } from './lattice.js';

const COL = { ink: '#f1fbfa', soft: '#a9d3d4', pick: '#ffcf45', hot: '#ff7d5c' };
const ALAT = 2.46;                                 // Å
export const HOP = 2.56;                           // eV, chosen to match the slope of the PBE bands at K
const CELL = [[ALAT, 0, 0], [-ALAT / 2, ALAT * Math.sqrt(3) / 2, 0], [0, 0, 10]];
const POINT = { G: [0, 0, 0], M: [.5, 0, 0], K: [1 / 3, 1 / 3, 0] };

/** Phases of the three neighbours at k (in reciprocal vectors), and their sum f. */
export function neighbours(k) {
  const phases = [0, 2 * Math.PI * k[0], -2 * Math.PI * k[1]];
  const re = phases.reduce((s, p) => s + Math.cos(p), 0), im = phases.reduce((s, p) => s + Math.sin(p), 0);
  return { phases, re, im, f: Math.hypot(re, im) };
}
/** Upper energy of the 2 x 2 matrix ((m, -t f), (-t f*, -m)). */
export const energy = (k, t = HOP, m = 0) => Math.hypot(m, t * neighbours(k).f);

function ready(c) {
  const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  if (r.width < 2) return null;
  c.width = Math.round(r.width * k); c.height = Math.round(r.height * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  g.font = '14px "IBM Plex Sans", sans-serif';
  return { g, w: r.width, h: r.height };
}
const signed = (x, n = 2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n).replace('-', '−');

export async function mountHoneycomb(host) {
  const pbe = (await load('crossing')).flat, rec = reciprocal(CELL), bz = brillouinZone(rec, true);
  const cart = f => toCart(f, rec), Kc = cart(POINT.K), Mc = cart(POINT.M), kGM = norm(Mc), kGK = norm(Kc);
  let k = [.24, .14, 0], mass = 0;
  host.classList.add('box');
  host.innerHTML = `<div class="row" style="justify-content:space-between"><div class="row" role="group" aria-label="Jump to a point">${['G', 'M', 'K'].map(p => `<button class="pt" data-p="${p}">${p === 'G' ? 'Γ' : p}</button>`).join('')}</div>
      <label class="f" style="flex:1 1 240px;max-width:420px"><span>Difference between the two atoms, m = <output></output></span><input type="range" min="0" max="30" value="0"></label></div>
    <div class="trio"><figure><canvas data-z tabindex="0" aria-label="The zone of graphene. Drag to move k, or use the arrow keys."></canvas><figcaption>The zone: drag k</figcaption></figure>
      <figure><canvas data-a role="img" aria-label="Three arrows, one for each neighbour"></canvas><figcaption>One arrow per neighbour. The dashed line is their sum f.</figcaption></figure>
      <figure><canvas data-b role="img" aria-label="Bands from M over Gamma to K"></canvas><figcaption>Energies ±√(m² + t²|f|²), over the PBE bands</figcaption></figure></div>
    <div class="nums"></div><p class="say" aria-live="polite"></p>`;
  const [zc, ac, bc] = host.querySelectorAll('canvas');
  zc.style.cursor = 'grab'; zc.style.touchAction = 'none';
  let zs = 1, glow = {};

  const draw = () => {
    const Z = ready(zc), A = ready(ac), B = ready(bc), n = neighbours(k), e = energy(k, HOP, mass);
    if (!Z || !A || !B) return;
    {
      const { g, w, h } = Z, kc = cart(k);
      zs = Math.min(w, h) * .4 / kGK;
      const P = q => [w / 2 + q[0] * zs, h / 2 - q[1] * zs];
      // colour: how far the two bands are apart
      if (glow.w !== w || glow.mass !== mass) {
        const n = 110, c = document.createElement('canvas'), o = c.getContext('2d'), im = o.createImageData(c.width = n, c.height = n);
        for (let i = 0; i < n * n; i++) {
          const q = [((i % n + .5) / n - .5) * w / zs, (.5 - (Math.floor(i / n) + .5) / n) * h / zs, 0], fr = [dot(q, CELL[0]) / 2 / Math.PI, dot(q, CELL[1]) / 2 / Math.PI, 0];
          im.data.set([255, 207, 69, 140 * Math.exp(-(energy(fr, HOP, mass) ** 2) / 3)], 4 * i);
        }
        o.putImageData(im, 0, 0);
        glow = { w, mass, c };
      }
      g.drawImage(glow.c, 0, 0, w, h);
      const ring = [0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3 + Math.atan2(Kc[1], Kc[0]); return [kGK * Math.cos(a), kGK * Math.sin(a), 0]; });
      g.beginPath(); ring.forEach((q, i) => { const [x, y] = P(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.strokeStyle = COL.ink; g.lineWidth = 2; g.stroke();
      g.font = '700 16px "IBM Plex Sans", sans-serif'; g.textAlign = 'center';
      for (const [l, q] of [['Γ', [0, 0, 0]], ['M', Mc], ['K', Kc]]) { const [x, y] = P(q), o = norm(q) ? mul(q, 16 / norm(q)) : [-12, -12, 0]; g.fillStyle = COL.pick; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = COL.ink; g.fillText(l, x + o[0], y - o[1] + 6); }
      const [x, y] = P(kc); g.fillStyle = COL.hot; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke();
    }
    {
      const { g, w, h } = A, s = Math.min(w, h) / 4.2, O = [w / 2 - n.re * s / 2, h / 2 + n.im * s / 2];
      let p = O;
      n.phases.forEach((ph, i) => {
        const q = [p[0] + s * Math.cos(ph), p[1] - s * Math.sin(ph)], a = -ph;
        g.strokeStyle = g.fillStyle = [COL.ink, COL.pick, COL.soft][i]; g.lineWidth = 3.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(...p); g.lineTo(q[0] - 6 * Math.cos(a), q[1] - 6 * Math.sin(a)); g.stroke();
        g.beginPath(); g.moveTo(...q); g.lineTo(q[0] - 12 * Math.cos(a - .42), q[1] - 12 * Math.sin(a - .42)); g.lineTo(q[0] - 12 * Math.cos(a + .42), q[1] - 12 * Math.sin(a + .42)); g.closePath(); g.fill();
        p = q;
      });
      g.setLineDash([5, 5]); g.strokeStyle = COL.hot; g.lineWidth = 2.5; g.beginPath(); g.moveTo(...O); g.lineTo(...p); g.stroke(); g.setLineDash([]);
      g.fillStyle = COL.hot; g.beginPath(); g.arc(...O, 4, 0, 7); g.fill();
      g.fillStyle = COL.ink; g.font = '600 15px "IBM Plex Sans", sans-serif'; g.textAlign = 'center'; g.fillText(`|f| = ${n.f.toFixed(2)}`, w / 2, h - 10);
    }
    {
      const { g, w, h } = B, l = 30, X = x => l + (x + kGM) / (kGM + kGK) * (w - l - 8), Y = v => 8 + (8.6 - v) / 17.2 * (h - 34);
      g.textAlign = 'right'; g.fillStyle = COL.soft; g.lineWidth = 1;
      for (const v of [-8, -4, 0, 4, 8]) { g.strokeStyle = 'rgba(169,211,212,.25)'; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(w - 8, Y(v)); g.stroke(); g.fillText(signed(v, 0), l - 5, Y(v) + 5); }
      g.textAlign = 'center'; g.font = '700 15px "IBM Plex Sans", sans-serif'; g.fillStyle = COL.ink;
      for (const [x, s] of [[-kGM + .06, 'M'], [0, 'Γ'], [kGK - .06, 'K']]) g.fillText(s, X(x), h - 7);
      const line = (pts, c, lw) => { g.beginPath(); let up = true; for (const [x, v] of pts) { if (v == null) { up = true; continue; } up ? g.moveTo(X(x), Y(v)) : g.lineTo(X(x), Y(v)); up = false; } g.strokeStyle = c; g.lineWidth = lw; g.stroke(); };
      g.save(); g.beginPath(); g.rect(l, 8, w - l - 8, h - 34); g.clip();
      const pi = pbe.odd[0].map((o, i) => o ? i : -1).filter(i => i >= 0);
      if (mass < .01) for (const i of pi) line(pbe.x.map((x, j) => [x, pbe.e[j][i]]), 'rgba(169,211,212,.75)', 5);
      const path = [...Array(61).keys()].map(i => i / 60).flatMap(t => t <= .5 ? [[-kGM * (1 - 2 * t), mul(POINT.M, 1 - 2 * t)]] : [[kGK * (2 * t - 1), mul(POINT.K, 2 * t - 1)]]);
      for (const sgn of [1, -1]) line(path.map(([x, q]) => [x, sgn * energy(q, HOP, mass)]), COL.pick, 2.5);
      const kc = cart(k), onM = Math.abs(kc[0] * Mc[1] - kc[1] * Mc[0]) < .02 && dot(kc, Mc) >= 0, onK = Math.abs(kc[0] * Kc[1] - kc[1] * Kc[0]) < .02 && dot(kc, Kc) >= 0;
      if (onM || onK) for (const v of [e, -e]) { g.fillStyle = COL.hot; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X((onK ? 1 : -1) * norm(kc)), Y(v), 6, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
    const near = Object.entries(POINT).find(([, q]) => norm(sub(cart(q), cart(k))) < .015)?.[0];
    host.querySelector('output').textContent = `${mass.toFixed(1)} eV`;
    host.querySelector('.nums').innerHTML = [[n.f.toFixed(2), 'length of the sum, |f|'], [`±${e.toFixed(2)} eV`, 'the two energies'], [`${(2 * e).toFixed(2)} eV`, 'between them']].map(([a, b]) => `<div><b class="fig">${a}</b><span>${b}</span></div>`).join('');
    host.querySelector('.say').textContent = near === 'K' ? (mass > .01 ? `The arrows still close to a triangle, so the bond energy is zero. What is left is the difference between the atoms: a gap of 2m = ${(2 * mass).toFixed(1)} eV. This is h-BN.` : 'At K the three arrows point 120° apart and close to a triangle. Their sum is zero, so the two energies are equal: the bands touch.')
      : near === 'G' ? 'At Γ all three arrows point the same way. The sum has its largest length, 3, and the bands are as far apart as they can be.'
        : near === 'M' ? 'At M one arrow points back. The sum has length 1, and the bands are 2t apart.'
          : 'Drag k to a corner of the hexagon and watch the arrows close to a triangle.';
  };
  const put = q => {                               // Cartesian, kept inside the zone
    const lim = bz.faces.filter(f => Math.abs(f.n?.[2] ?? 0) < .5);
    let p = q;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.atan2(Mc[1], Mc[0]), u = [Math.cos(a), Math.sin(a), 0], over = dot(p, u) - kGM; if (over > 0) p = sub(p, mul(u, over)); }
    for (const [c, r] of [[Kc, .07], [Mc, .05], [[0, 0, 0], .06]]) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, z = [c[0] * Math.cos(a) - c[1] * Math.sin(a), c[0] * Math.sin(a) + c[1] * Math.cos(a), 0]; if (norm(sub(p, z)) < r) p = z; }
    k = [dot(p, CELL[0]) / 2 / Math.PI, dot(p, CELL[1]) / 2 / Math.PI, 0];
    draw();
  };
  const at = e => { const r = zc.getBoundingClientRect(); put([(e.clientX - r.left - r.width / 2) / zs, (r.height / 2 - e.clientY + r.top) / zs, 0]); };
  let drag = false;
  zc.addEventListener('pointerdown', e => { drag = true; try { zc.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } at(e); });
  zc.addEventListener('pointermove', e => { if (drag) at(e); });
  for (const n of ['pointerup', 'pointercancel']) zc.addEventListener(n, () => { drag = false; });
  zc.addEventListener('keydown', e => { const d = { ArrowUp: [0, .04, 0], ArrowDown: [0, -.04, 0], ArrowLeft: [-.04, 0, 0], ArrowRight: [.04, 0, 0] }[e.key]; if (d) { e.preventDefault(); put(add(cart(k), d)); } });
  host.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { k = [...POINT[b.dataset.p]]; draw(); }; });
  host.querySelector('input').oninput = e => { mass = e.target.value / 10; draw(); };
  new ResizeObserver(draw).observe(host);
  document.fonts?.ready.then(draw);
}
