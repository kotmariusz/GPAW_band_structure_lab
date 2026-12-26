// Band structure plot (SVG): bands along a path, crosshair, gap markers.
import { joinPath, pathGap } from './bands.js';
import { greek } from './view3d.js';
import { esc } from './python.js';

const HALO = 'paint-order="stroke" stroke="var(--plot)" stroke-width="4" stroke-linejoin="round"';

export class BandPlot {
  /** host: element. opts: height, onMove(k | null, index) */
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts;
    host.classList.add('bandplot');
    host.innerHTML = '<svg role="img" tabindex="0"></svg><div class="tip" hidden></div>';
    this.svg = host.firstChild;
    this.tip = host.lastChild;
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(host);
    const at = e => this.move(e.clientX - this.svg.getBoundingClientRect().left);
    this.svg.addEventListener('pointermove', at);
    this.svg.addEventListener('pointerdown', at);
    this.svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.move(null); });
    this.svg.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d || !this.j?.x.length) return;
      e.preventDefault();
      this.cursor(Math.max(0, Math.min(this.j.x.length - 1, (this.m ?? 0) + d)));
    });
  }

  /** cfg: {mat, data, path, xcs: ['PBE', ...], window: [lo, hi], gap: bool} */
  set(cfg) {
    this.cfg = cfg;
    this.j = joinPath(cfg.data, cfg.mat.special, cfg.path);
    this.m = null;
    this.draw();
  }

  draw() {
    const { cfg, j, svg } = this;
    const W = this.host.clientWidth, H = this.opts.height || 340;
    if (!cfg || !W) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    const l = 46, r = 12, t = 14, b = 30, [lo, hi] = cfg.window;
    if (!j.x.length) {
      svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="mut">Pick at least two points to see the bands between them.</text>`;
      return;
    }
    const X = this.X = x => l + x / j.length * (W - l - r);
    const Y = this.Y = e => t + (hi - e) / (hi - lo) * (H - t - b);
    const step = [1, 2, 5, 10].find(s => (hi - lo) / s <= 8) || 10;
    let s = `<defs><clipPath id="${this.clip ??= 'c' + Math.random().toString(36).slice(2)}"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - t - b}"/></clipPath></defs>`;
    if (lo < 0) s += `<rect x="${l}" y="${Y(0)}" width="${W - l - r}" height="${H - b - Y(0)}" class="filled"/>`;
    for (let e = Math.ceil(lo / step) * step; e <= hi + 1e-9; e += step)
      s += `<line x1="${l}" x2="${W - r}" y1="${Y(e)}" y2="${Y(e)}" class="grid"/><text x="${l - 7}" y="${Y(e) + 4.5}" text-anchor="end" class="tick">${String(e).replace('-', '−')}</text>`;
    let lastX = -99;
    for (const k of j.ticks) {
      const x = X(k.x);
      s += `<line x1="${x}" x2="${x}" y1="${t}" y2="${H - b}" class="vline"/>`;
      if (x - lastX > 13) { s += `<text x="${x}" y="${H - 9}" text-anchor="middle" class="kp">${[...k.label].map(greek).join('')}</text>`; lastX = x; }
    }
    s += `<line x1="${l}" x2="${W - r}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/><g clip-path="url(#${this.clip})">`;
    for (const xc of [...cfg.xcs].reverse()) {
      const set = cfg.data.sets[xc];
      if (!set) continue;
      const nb = set.eps[0].length;
      for (let n = 0; n < nb; n++) {
        let d = '', prev = -1;
        j.idx.forEach((i, m) => {
          const jump = j.piece[m] !== prev; prev = j.piece[m];
          d += (jump ? 'M' : 'L') + X(j.x[m]).toFixed(1) + ' ' + Y(set.eps[i][n]).toFixed(1);
        });
        s += `<path d="${d}" class="band" style="stroke:var(--xc-${xc})"/>`;
      }
    }
    s += '</g>';
    if (cfg.dots) {                          // extra energies at each k, e.g. free electrons
      j.k.forEach((k, m) => { for (const e of cfg.dots(k)) if (e > lo && e < hi) s += `<circle cx="${X(j.x[m]).toFixed(1)}" cy="${Y(e).toFixed(1)}" r="1.7" class="free"/>`; });
    }
    const main = cfg.data.sets[cfg.xcs[0]];
    if (cfg.gap !== false && cfg.xcs.length === 1 && cfg.mat.type !== 'metal' && main) {
      const g = pathGap(main, j);
      if (g.gap > 0.02) {
        const vx = X(j.x[g.v.m]), cx = X(j.x[g.c.m]), vy = Y(g.v.e), cy = Y(g.c.e);
        s += `<circle cx="${vx}" cy="${vy}" r="5" class="edge"/><circle cx="${cx}" cy="${cy}" r="5" class="edge"/>`;
        if (vy - cy > 30) {
          const lx = Math.max(l + 48, Math.min(W - r - 48, (vx + cx) / 2));
          s += `<text x="${lx}" y="${(vy + cy) / 2 + 5}" text-anchor="middle" class="gap" ${HALO}>gap ${g.gap.toFixed(2)} eV</text>`;
        }
      }
    }
    s += `<text x="14" y="${(t + H - b) / 2}" class="tick" text-anchor="middle" transform="rotate(-90 14 ${(t + H - b) / 2})">Energy (eV)</text><g class="cur"></g>`;
    svg.innerHTML = s;
    svg.setAttribute('aria-label', `Bands of ${cfg.mat.name} along ${cfg.path.map(greek).join(' ')}, ${cfg.xcs.join(' and ')}. Use the left and right arrow keys to move along the path.`);
    if (this.m != null) this.cursor(this.m);
  }

  move(px) {
    if (!this.j?.x.length) return;
    if (px == null) { this.cursor(null); return; }
    const l = this.X(0), w = this.X(this.j.length) - l;
    const x = Math.max(0, Math.min(1, (px - l) / w)) * this.j.length;
    let best = 0;
    this.j.x.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(this.j.x[best] - x)) best = i; });
    this.cursor(best);
  }

  cursor(m) {
    this.m = m;
    const g = this.svg.querySelector('.cur');
    if (!g) return;
    if (m == null) { g.innerHTML = ''; this.tip.hidden = true; this.opts.onMove?.(null); return; }
    const { j, cfg, X, Y } = this, x = X(j.x[m]);
    const bottom = +this.svg.getAttribute('height') - 30;
    let s = `<line x1="${x}" x2="${x}" y1="14" y2="${bottom}" class="cross"/>`;
    const rows = [];
    for (const xc of cfg.xcs) {
      const set = cfg.data.sets[xc];
      if (!set) continue;
      const e = set.eps[j.idx[m]];
      for (const v of e) if (v > cfg.window[0] && v < cfg.window[1]) s += `<circle cx="${x}" cy="${Y(v)}" r="4" class="pt" style="fill:var(--xc-${xc})"/>`;
      if (cfg.mat.type !== 'metal') rows.push(`<b>${(e[set.nv] - e[set.nv - 1]).toFixed(2)} eV</b> <span><u style="background:var(--xc-${xc})"></u>${esc(cfg.label?.(xc) ?? xc)} gap at this k</span>`);
    }
    g.innerHTML = s;
    const [a, b, t] = j.leg[m];
    const pos = t < 1e-6 ? greek(a) : t > 1 - 1e-6 ? greek(b) : `${greek(a)} → ${greek(b)}, ${Math.round(t * 100)} %`;
    this.tip.innerHTML = `<strong>${pos}</strong><span class="kv">k = (${j.k[m].map(v => (Math.round(v * 1000) / 1000).toString().replace('-', '−')).join(', ')})</span>` + rows.map(r => `<div>${r}</div>`).join('');
    this.tip.hidden = false;
    const tw = this.tip.offsetWidth, W = this.host.clientWidth;
    this.tip.style.left = (x + 14 + tw > W ? Math.max(0, x - 14 - tw) : x + 14) + 'px';
    this.opts.onMove?.(j.k[m], m);
  }
}
