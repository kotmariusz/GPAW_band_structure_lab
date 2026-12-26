// Exchange by hand: how much a functional changes the energy of the uniform electron gas.

const MU = .2195149727645171, KAPPA = .804;
const pbe = (mu, kappa) => s => 1 + kappa - kappa / (1 + mu * s * s / kappa);
const scan = (() => {
  // Sun, Ruzsinszky and Perdew, Phys. Rev. Lett. 115, 036402 (2015)
  const mu = 10 / 81, k1 = .065, b2 = Math.sqrt(5913 / 405000), b1 = 511 / 13500 / (2 * b2), b3 = .5, b4 = mu * mu / k1 - 1606 / 18225 - b1 * b1;
  return (s, a) => {
    const p = s * s, x = mu * p * (1 + b4 * p / mu * Math.exp(-Math.abs(b4) * p / mu)) + (b1 * p + b2 * (1 - a) * Math.exp(-b3 * (1 - a) ** 2)) ** 2;
    const h1 = 1 + k1 - k1 / (1 + x / k1), h0 = 1.174;
    const f = a < 1 ? Math.exp(-.667 * a / (1 - a)) : a > 1 ? -1.24 * Math.exp(.8 / (1 - a)) : 0;
    return (h1 + f * (h0 - h1)) * (s > 1e-9 ? 1 - Math.exp(-4.9479 / Math.sqrt(s)) : 1);
  };
})();

/** Enhancement factors F(s, alpha): exchange energy divided by that of LDA. */
export const ENHANCE = {
  LDA: () => 1,
  PBE: pbe(MU, KAPPA),
  PBEsol: pbe(10 / 81, KAPPA),
  revPBE: pbe(MU, 1.245),
  RPBE: s => 1 + KAPPA * (1 - Math.exp(-MU * s * s / KAPPA)),
  SCAN: scan
};
export const HARTREE = 27.211386;
/** Exchange energy per electron of the uniform gas in Hartree, for r_s in bohr. */
export const uniform = rs => -3 / 4 / Math.PI * (9 * Math.PI / 4) ** (1 / 3) / rs;

const LINES = [['LDA', 'var(--xc-LDA)', '0'], ['PBEsol', 'var(--xc-PBE)', '2 5'], ['PBE', 'var(--xc-PBE)', '0'], ['RPBE', 'var(--xc-PBE)', '9 5'], ['SCAN', 'var(--xc-meta)', '0']];
const minus = s => String(s).replace('-', '−');

/** Sliders for the density, its gradient and alpha; shows F(s) and the exchange energy per electron. */
export function mountExchange(host, places) {
  const PRE = [
    ['Average of silicon', 2.005, .5, 1, 'The average density of silicon. s and α are typical values here, not computed ones.'],
    ['Middle of a silicon bond', places.si.bond.rs, places.si.bond.s, places.si.bond.alpha, 'Computed with GPAW. The density has its maximum across the bond here, and s is zero by symmetry. So PBE can do no more than LDA. SCAN sees a small α, knows that this is a bond, and makes the exchange stronger.'],
    ['Empty channel of silicon', places.si.channel.rs, places.si.channel.s, places.si.channel.alpha, 'Computed with GPAW. The density is 27 times thinner than in the bond. s is zero by symmetry, and α is large: tails of many orbitals overlap weakly.'],
    ['Between two MoS₂ layers', places.mos2bulk['gap bridge'].rs, places.mos2bulk['gap bridge'].s, places.mos2bulk['gap bridge'].alpha, 'Computed with GPAW, half way between the layers. Little density and a large α. This is where the layers are held together, by a force that none of these formulas contains.']
  ];
  let rs = PRE[0][1], s = PRE[0][2], a = PRE[0][3], note = PRE[0][4], sel = 0;
  host.innerHTML = `<div class="split wideleft"><div class="stack-s"><div class="box">
      <div class="row" style="gap:8px" role="group" aria-label="A place in a crystal">${PRE.map((p, i) => `<button class="chip" data-i="${i}">${p[0]}</button>`).join('')}</div>
      <label class="f"><span>r<sub>s</sub> = <output data-o="rs"></output></span><input type="range" data-k="rs" min="1" max="6" step="0.005"></label>
      <label class="f"><span>s = <output data-o="s"></output></span><input type="range" data-k="s" min="0" max="3" step="0.01"></label>
      <label class="f"><span>α = <output data-o="a"></output></span><input type="range" data-k="a" min="0" max="10" step="0.01"></label>
      <p class="say" aria-live="polite"></p></div></div>
    <div class="stack-s"><h3>How much stronger than in the uniform gas: F</h3><div class="fchart chart"></div>
      <table class="ftab"></table></div></div>`;
  const $ = q => host.querySelector(q), box = $('.fchart');
  const draw = () => {
    const W = box.clientWidth, H = 270, l = 44, r = 74, t = 12, b = 42, lo = .8, hi = 1.8;
    if (!W) return;
    const X = x => l + x / 3 * (W - l - r), Y = y => t + (hi - Math.max(lo, y)) / (hi - lo) * (H - t - b);
    let out = '';
    for (const y of [.8, 1, 1.2, 1.4, 1.6, 1.8]) out += `<line x1="${l}" x2="${W - r}" y1="${Y(y)}" y2="${Y(y)}" class="grid"/><text x="${l - 8}" y="${Y(y) + 5}" text-anchor="end" class="tick">${y.toFixed(1)}</text>`;
    for (const x of [0, 1, 2, 3]) out += `<text x="${X(x)}" y="${H - b + 19}" text-anchor="middle" class="tick">${x}</text>`;
    out += `<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">s, how fast the density changes</text><line x1="${X(s)}" x2="${X(s)}" y1="${t}" y2="${H - b}" class="cross"/>`;
    const ends = LINES.map(([k]) => ({ k, y: Y(ENHANCE[k](3, a)) })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 17);
    for (const [k, c, dash] of LINES) {
      out += `<path d="${Array.from({ length: 121 }, (_, i) => (i ? 'L' : 'M') + X(i / 40).toFixed(1) + ' ' + Y(ENHANCE[k](i / 40, a)).toFixed(1)).join('')}" class="band" style="stroke:${c};stroke-dasharray:${dash}"/><circle cx="${X(s)}" cy="${Y(ENHANCE[k](s, a))}" r="4.5" class="pt" style="fill:${c}"/>`;
      out += `<text x="${W - r + 8}" y="${ends.find(e => e.k === k).y + 5}" style="font-weight:600;font-size:14.5px">${k}</text>`;
    }
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Enhancement factor F against s for five functionals">${out}</svg>`;
  };
  const upd = () => {
    const n = 3 / 4 / Math.PI / rs ** 3 / .529177 ** 3, e = uniform(rs) * HARTREE;
    $('[data-o=rs]').textContent = `${rs.toFixed(2)} bohr, which is ${n.toFixed(n < .1 ? 3 : 2)} electrons per Å³`;
    $('[data-o=s]').textContent = s.toFixed(2);
    $('[data-o=a]').textContent = a.toFixed(2);
    for (const [k, v] of [['rs', rs], ['s', s], ['a', a]]) $(`[data-k=${k}]`).value = v;
    host.querySelectorAll('[data-i]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === sel));
    $('.say').textContent = note;
    $('.ftab').innerHTML = `<thead><tr><th>Functional</th><th>F</th><th>Exchange per electron (eV)</th></tr></thead><tbody>${LINES.map(([k, c]) => { const F = ENHANCE[k](s, a); return `<tr><td><i class="swatch" style="background:${c}"></i> ${k}</td><td>${F.toFixed(3)}</td><td>${minus((F * e).toFixed(2))}</td></tr>`; }).join('')}</tbody>`;
    draw();
  };
  host.querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { sel = +x.dataset.i; [, rs, s, a, note] = PRE[sel]; upd(); }; });
  host.querySelectorAll('[data-k]').forEach(x => { x.oninput = () => { const v = +x.value; if (x.dataset.k === 'rs') rs = v; else if (x.dataset.k === 's') s = v; else a = v; sel = -1; note = x.dataset.k === 'a' ? 'Only SCAN reacts to α. LDA and PBE do not know this number.' : x.dataset.k === 's' ? 'LDA ignores s. All the others make exchange stronger where the density changes quickly, but by different amounts.' : 'A denser place has a stronger exchange energy, like one over the distance between electrons. F does not depend on r_s.'.replace('r_s', 'rₛ'); upd(); }; });
  new ResizeObserver(draw).observe(box);
  upd();
}

/** Share of exact exchange against the distance of two electrons, for the hybrids. */
export function mountRange(host, pick) {
  host.classList.add('chart');
  const erfc = x => { const t = 1 / (1 + .3275911 * x); return (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); };
  const G = [['HSE06', r => .25 * erfc(.2079 * r)], ['PBE0', () => .25], ['B3LYP', () => .2]];
  const draw = () => {
    const W = host.clientWidth, H = 230, l = 50, r = 74, t = 12, b = 42;
    if (!W) return;
    const X = x => l + x / 15 * (W - l - r), Y = y => t + (.3 - y) / .3 * (H - t - b);
    let s = '';
    for (const y of [0, .1, .2, .3]) s += `<line x1="${l}" x2="${W - r}" y1="${Y(y)}" y2="${Y(y)}" class="grid"/><text x="${l - 8}" y="${Y(y) + 5}" text-anchor="end" class="tick">${Math.round(y * 100)} %</text>`;
    for (const x of [0, 5, 10, 15]) s += `<text x="${X(x)}" y="${H - b + 19}" text-anchor="middle" class="tick">${x}</text>`;
    for (const [k, f] of G) s += `<path d="${Array.from({ length: 101 }, (_, i) => (i ? 'L' : 'M') + X(i * .15).toFixed(1) + ' ' + Y(f(i * .15)).toFixed(1)).join('')}" class="band" style="stroke:${k === pick ? 'var(--xc-HSE06)' : 'var(--mut)'};stroke-width:${k === pick ? 3 : 1.5}"/><text x="${W - r + 8}" y="${Y(f(15)) + (k === 'HSE06' ? -2 : 5)}" style="font-weight:${k === pick ? 700 : 400};font-size:14.5px">${k}</text>`;
    host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of exact exchange against distance">${s}<text x="${(l + W - r) / 2}" y="${H - 5}" text-anchor="middle" class="tick">Distance between two electrons (Å)</text></svg>`;
  };
  new ResizeObserver(draw).observe(host);
}
