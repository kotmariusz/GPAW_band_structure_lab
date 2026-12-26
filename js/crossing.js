// The non-crossing rule: a two-level model to play with, and bands where one knob is not enough.
import { load } from './store.js';

const COL = { ink: '#f1fbfa', soft: '#a9d3d4', a: [255, 207, 69], b: [255, 125, 92] };
const mix = t => `rgb(${COL.a.map((x, i) => Math.round(x + (COL.b[i] - x) * t)).join()})`;   // 0 yellow, 1 orange
const signed = (x, n = 2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n).replace('-', '−');

function ready(c) {
  const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  if (r.width < 2) return null;
  c.width = Math.round(r.width * k); c.height = Math.round(r.height * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  g.font = '14px "IBM Plex Sans", sans-serif';
  return { g, w: r.width, h: r.height };
}

/** Eigenvalues of ((d, v), (v, -d)) and the share of the first state in the upper one. */
export const twoLevel = (d, v) => { const s = Math.hypot(d, v); return { hi: s, lo: -s, share: s < 1e-12 ? .5 : (1 + d / s) / 2 }; };

export function mountTwoLevel(host) {
  let v = .35, d = -.4, locked = false;
  host.classList.add('box');
  host.innerHTML = `<div class="half"><label class="f"><span>First knob, along the path: Δ = <output id="xd"></output></span><input id="xdr" type="range" min="-100" max="100" value="-40"></label>
      <label class="f"><span>Second knob, the coupling: v = <output id="xv"></output></span><input id="xvr" type="range" min="0" max="100" value="35"></label></div>
    <label class="check"><input type="checkbox" id="xs">The two states have different symmetry</label>
    <div class="half"><figure style="margin:0"><canvas data-m style="height:auto;aspect-ratio:1.45;max-height:290px;cursor:default" role="img" aria-label="Map of the two knobs. The path is a horizontal line."></canvas></figure>
      <figure style="margin:0"><canvas data-l style="height:290px;cursor:default" role="img" aria-label="The two levels along the path"></canvas></figure></div>
    <div class="nums"></div><p class="say" aria-live="polite"></p>`;
  const [mc, lc] = host.querySelectorAll('canvas'), sv = host.querySelector('#xvr'), sd = host.querySelector('#xdr');
  const draw = () => {
    const w0 = locked ? 0 : v, A = ready(mc), B = ready(lc), now = twoLevel(d, w0);
    if (!A || !B) return;
    {
      const { g, w, h } = A, s = Math.min((w - 40) / 2.3, (h - 40) / 1.55), cx = w / 2, cy = h - 34 - s * .3, X = x => cx + x * s, Y = y => cy - y * s;
      g.textAlign = 'center';
      for (const r of [1, .75, .5, .25]) {
        g.beginPath(); g.arc(cx, cy, r * s, 0, 7); g.fillStyle = `rgba(255,255,255,${.05})`; g.fill(); g.strokeStyle = 'rgba(169,211,212,.35)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = COL.soft; g.fillText(`${2 * r} eV`, X(r * .72) + 14, Y(r * .72) - 6);
      }
      g.strokeStyle = COL.soft; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-1.15), Y(0)); g.lineTo(X(1.15), Y(0)); g.moveTo(X(0), Y(1.1)); g.lineTo(X(0), Y(-.18)); g.stroke();
      g.fillText('Δ', X(1.12), Y(0) + 20); g.textAlign = 'left'; g.fillText('v', X(0) + 8, Y(1.06));
      g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = COL.ink; g.beginPath(); g.moveTo(X(-1), Y(w0)); g.lineTo(X(1), Y(w0)); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
      g.fillStyle = mix(.5); g.beginPath(); g.arc(X(d), Y(w0), 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = COL.soft; g.textAlign = 'center'; g.fillText('Circles: distance between the levels', cx, h - 8);
    }
    {
      const { g, w, h } = B, l = 38, X = x => l + (x + 1) / 2 * (w - l - 10), Y = e => (h - 34) / 2 + 6 - e / 1.25 * (h - 46) / 2;
      g.textAlign = 'right'; g.fillStyle = COL.soft;
      for (const e of [-1, -.5, 0, .5, 1]) { g.strokeStyle = 'rgba(169,211,212,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(l, Y(e)); g.lineTo(w - 10, Y(e)); g.stroke(); g.fillText(signed(e, 1), l - 6, Y(e) + 5); }
      g.setLineDash([4, 4]); g.strokeStyle = COL.soft; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-1), Y(-1)); g.lineTo(X(1), Y(1)); g.moveTo(X(-1), Y(1)); g.lineTo(X(1), Y(-1)); g.stroke(); g.setLineDash([]);
      g.lineWidth = 4;
      for (const up of [false, true]) for (let i = 0; i < 100; i++) {
        const x0 = -1 + i / 50, x1 = x0 + .021, p = twoLevel(x0 + .01, w0), q0 = twoLevel(x0, w0), q1 = twoLevel(x1, w0);
        g.strokeStyle = mix(up ? 1 - p.share : p.share); g.beginPath(); g.moveTo(X(x0), Y(up ? q0.hi : q0.lo)); g.lineTo(X(x1), Y(up ? q1.hi : q1.lo)); g.stroke();
      }
      for (const [e, t] of [[now.hi, 1 - now.share], [now.lo, now.share]]) { g.fillStyle = mix(t); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X(d), Y(e), 7, 0, 7); g.fill(); g.stroke(); }
      g.textAlign = 'center'; g.fillStyle = COL.soft; g.fillText('Δ along the path (eV)', (l + w) / 2, h - 6);
    }
    host.querySelector('#xd').textContent = signed(d) + ' eV';
    host.querySelector('#xv').textContent = locked ? '0, fixed by symmetry' : signed(v) + ' eV';
    sv.disabled = locked;
    host.querySelector('.nums').innerHTML = [[`${signed(now.hi - now.lo)} eV`, `distance here, 2√(Δ² + v²)`], [`${signed(2 * w0)} eV`, 'smallest distance on this path, 2v'], [`${Math.round((1 - now.share) * 100)} %`, 'of the upper state is of the orange kind']].map(([a, b]) => `<div><b class="fig">${a}</b><span>${b}</span></div>`).join('');
    host.querySelector('.say').textContent = locked ? 'Symmetry holds v at zero for you, so the path runs straight through the point where both conditions are met. The levels cross, and each keeps its colour.'
      : w0 < .005 ? 'You have set the second knob to exactly zero by hand. Now the levels cross. Move it by any amount and they part again.'
        : 'The path misses the white point, because v is not zero there. The levels come close, exchange their character (watch the colours) and part again: an avoided crossing.';
  };
  sv.oninput = () => { v = sv.value / 100; draw(); };
  sd.oninput = () => { d = sd.value / 100; draw(); };
  host.querySelector('#xs').onchange = e => { locked = e.target.checked; draw(); };
  new ResizeObserver(draw).observe(host);
  document.fonts?.ready.then(draw);
}

const CASES = [
  { id: 'flat', name: 'Graphene', text: 'Two symmetries are at work. The sheet is its own mirror image, so σ bands (even) and π bands (odd) pass through each other. The two atoms are equal, so the two π bands may touch at K.' },
  { id: 'buckled', name: 'Buckled', text: 'One atom of the graphene cell is lifted by 0.3 Å. The mirror is gone, so σ and π mix and a gap opens at the lower crossing. The upper crossing survives: each line still has a symmetry of its own, a vertical mirror toward M and a two-fold axis toward K, and those two bands differ in it. The atoms are still equal, so K stays closed.' },
  { id: 'hbn', name: 'h-BN', text: 'The sheet is flat again, and σ and π cross as before. But boron and nitrogen are different atoms, so nothing holds the two π bands together at K, and a large gap opens there.' }
];

/** Bands M–Γ–K, coloured by how much they change sign in a mirror through the sheet. */
export async function mountSigmaPi(host) {
  const data = await load('crossing');
  let id = 'flat', zoom = false;
  host.innerHTML = `<div class="row" style="gap:8px 26px"><div class="seg" role="group" aria-label="Crystal">${CASES.map(c => `<button data-c="${c.id}" aria-pressed="${c.id === id}">${c.name}</button>`).join('')}</div><label class="check"><input type="checkbox">Zoom in on the crossings</label></div>
    <div class="split"><div class="chart" style="margin-top:12px"></div><div class="stack-s"><p class="say" aria-live="polite"></p><div class="nums"></div>
    <div class="legend"><span><i class="swatch" style="background:var(--xc-PBE)"></i>σ, even</span><span><i class="swatch" style="background:var(--xc-HSE06)"></i>π, odd</span></div>
    <p class="small mut">PBE bands from GPAW. The colour is computed from each wave function: how much of it changes sign when the sheet is mirrored.</p></div></div>`;
  const box = host.querySelector('.chart');
  const draw = () => {
    const c = data[id], W = box.clientWidth, H = 380, l = 46, r = 10, t = 12, b = 30;
    if (!W) return;
    const [lo, hi] = zoom ? [-8, -4.2] : [-12, 6], [x0, x1] = zoom ? [-.95, .95] : [c.x[0], c.x.at(-1)];
    const X = x => l + (x - x0) / (x1 - x0) * (W - l - r), Y = e => t + (hi - e) / (hi - lo) * (H - t - b);
    let s = `<defs><clipPath id="spc"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath></defs>`;
    for (let e = Math.ceil(lo / 2) * 2; e <= hi; e += zoom ? 1 : 2) s += `<line x1="${l}" x2="${W - r}" y1="${Y(e)}" y2="${Y(e)}" class="grid"/><text x="${l - 7}" y="${Y(e) + 5}" text-anchor="end" class="tick">${signed(e, 0)}</text>`;
    for (const [x, n] of [[c.x[0], 'M'], [0, 'Γ'], [c.x.at(-1), 'K']]) if (x >= x0 - 1e-6 && x <= x1 + 1e-6) s += `<line x1="${X(x)}" x2="${X(x)}" y1="${t}" y2="${H - b}" class="vline"/><text x="${Math.min(W - 8, Math.max(l + 6, X(x)))}" y="${H - 8}" text-anchor="middle" class="kp">${n}</text>`;
    if (zoom) s += `<text x="${l + 6}" y="${H - 9}" class="tick">← M</text><text x="${W - r - 4}" y="${H - 9}" text-anchor="end" class="tick">K →</text>`;
    s += '<g clip-path="url(#spc)" stroke-width="2.5" stroke-linecap="round">';
    for (let n = 0; n < c.e[0].length; n++) for (let i = 1; i < c.x.length; i++) {
      if (c.e[i][n] == null || c.e[i - 1][n] == null) continue;
      const o = (c.odd[i][n] + c.odd[i - 1][n]) / 200;
      s += `<line x1="${X(c.x[i - 1]).toFixed(1)}" y1="${Y(c.e[i - 1][n]).toFixed(1)}" x2="${X(c.x[i]).toFixed(1)}" y2="${Y(c.e[i][n]).toFixed(1)}" style="stroke:color-mix(in srgb, var(--xc-HSE06) ${Math.round(o * 100)}%, var(--xc-PBE))"/>`;
    }
    s += `</g><line x1="${l}" x2="${W - r}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/><text x="13" y="${H / 2}" class="tick" text-anchor="middle" transform="rotate(-90 13 ${H / 2})">Energy (eV)</text>`;
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bands of ${CASES.find(x => x.id === id).name}">${s}</svg>`;
    host.querySelector('.say').textContent = CASES.find(x => x.id === id).text;
    const mev = x => x < .003 ? '0' : x < 1 ? `${Math.round(x * 1000)} meV` : `${x.toFixed(1)} eV`;
    host.querySelector('.nums').innerHTML = `<div><b class="fig">${mev(c.sigmapi)}</b><span>gap at the lower crossing of σ and π</span></div><div><b class="fig">${mev(c.dirac)}</b><span>gap at K</span></div>`;
  };
  host.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { id = b.dataset.c; host.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }; });
  host.querySelector('input').onchange = e => { zoom = e.target.checked; draw(); };
  new ResizeObserver(draw).observe(box);
}


/** Energy levels of bulk MoS2 at Γ against pressure, one colour per symmetry. */
export async function mountPressureLevels(host) {
  const [{ levels }, { smooth, lineChart }] = await Promise.all([load('pressure'), import('./pressure.js')]);
  const KIND = { '1,1': ['even, even', 'var(--xc-HSE06)'], '-1,-1': ['odd, odd', 'var(--xc-PBE)'], '1,-1': ['even, odd', 'var(--xc-SOC)'], '-1,1': ['odd, even', 'var(--xc-LDA)'] };
  const P = levels.map(l => l.p), fine = Array.from({ length: 201 }, (_, i) => i * P.at(-1) / 200), lines = [];
  // Within one symmetry the order never changes, so the n-th level of a kind is the same line at every pressure.
  for (const sign of Object.keys(KIND)) for (const dim of [1, 2]) for (const filled of [true, false]) {
    const cols = levels.map(l => l.at.filter(x => `${x[2]},${x[3]}` === sign && x[1] === dim && (x[0] < .01) === filled).map(x => x[0]).sort((a, b) => filled ? b - a : a - b));
    for (let n = 0; n < Math.min(...cols.map(c => c.length)); n++) {
      const e = cols.map(c => c[n]);
      if (e.every(x => x > -2.9 && x < 2.6)) lines.push({ sign, dim, e, f: smooth(P, e) });
    }
  }
  const rings = [];
  lines.forEach((a, i) => lines.slice(i + 1).forEach(b => {
    for (let k = 1; k < fine.length; k++) {
      const d0 = a.f(fine[k - 1]) - b.f(fine[k - 1]), d1 = a.f(fine[k]) - b.f(fine[k]);
      if (d0 * d1 < 0) { const x = fine[k - 1] + (fine[k] - fine[k - 1]) * d0 / (d0 - d1); rings.push([x, a.f(x)]); }
    }
  }));
  rings.sort((a, b) => a[0] - b[0]);
  const at = rings.map(r => r[0] < 1 ? r[0].toFixed(1) : Math.round(r[0]));
  host.hidden = false;
  host.innerHTML = `<h2>The rule under pressure</h2>
    <p>Pressure is a knob too. Squeeze bulk MoS₂ and follow its energy levels at Γ. This crystal has a centre of inversion, and a mirror plane through the metal atoms of each layer. So every level at Γ is even or odd under each of the two.</p>
    <div class="legend">${Object.values(KIND).map(([n, c]) => `<span><i class="swatch" style="background:${c}"></i>${n}</span>`).join('')}</div><div id="lv"></div>
    <p class="small mut">First word: inversion. Second word: mirror. A double line is a pair of states with the same energy. Zero is the top of the filled bands. PBE, without spin–orbit coupling.</p>
    <p>The circles mark ${rings.length} crossings, near ${at.slice(0, -1).join(', ')} and ${at.at(-1)} GPa. Each time two different colours meet. Look for two lines of one colour and one kind that cross: there are none. That is also how the lines were drawn. The program sorts the levels of one symmetry by energy and joins the first with the first and the second with the second, and the rule says that this is right.</p>
    <p>One knob is enough here because symmetry has already set v to zero. The pressure page shows <a href="#pressure">what else changes in this crystal</a>.</p>`;
  lineChart(host.querySelector('#lv'), {
    x: [0, P.at(-1), 5], y: [-3, 2.5, .5], xname: 'Pressure (GPa)', yname: 'Energy (eV)', height: 420, rings, label: 'Energy levels at Γ against pressure, coloured by symmetry',
    series: lines.map(l => ({ color: KIND[l.sign][1], double: l.dim === 2, pts: fine.map(x => [x, l.f(x)]), label: l.e[0] === 0 ? [P.at(-1) * .5, .16, 'top of the filled bands', 'middle'] : null }))
  });
}
