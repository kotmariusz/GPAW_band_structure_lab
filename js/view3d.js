// A small 3D view on a 2D canvas: turntable rotation, painter's order, tap picking.
// Enough for a few dozen atoms and a Brillouin zone, and it needs no WebGL.
import { add, sub, mul, dot, norm, toCart, reciprocal } from './lattice.js';

/** Resolve a CSS variable to rgb(...): canvas cannot read light-dark(). */
function css(canvas, name) {
  canvas.style.color = `var(${name})`;
  return getComputedStyle(canvas).color;
}

// The colours come from CSS, so every view is drawn again when the theme changes.
const views = new Set();
function repaint() { for (const v of views) if (v.c.isConnected) v.redraw(); else views.delete(v); }
if (typeof document !== 'undefined') {
  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
}

export class View3D {
  /** opts: yaw, pitch [deg], scene(view) -> void draws, onTap(id), pickables set by the scene */
  constructor(canvas, opts) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.yaw = opts.yaw ?? 25;
    this.pitch = opts.pitch ?? 20;
    this.radius = 1;
    this.center = [0, 0, 0];
    this.scene = opts.scene;
    this.onTap = opts.onTap;
    this.picks = [];
    this.queued = false;
    views.add(this);
    this.ro = new ResizeObserver(() => this.redraw());
    this.ro.observe(canvas);
    document.fonts?.ready.then(() => this.redraw());
    this.bind();
  }

  bind() {
    const c = this.c;
    let last = null, moved = 0;
    c.style.touchAction = 'pan-y';
    c.addEventListener('pointerdown', e => {
      last = [e.clientX, e.clientY]; moved = 0;
      try { c.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    });
    c.addEventListener('pointermove', e => {
      if (!last) {
        if (this.onTap) c.style.cursor = this.pick(e) != null ? 'pointer' : 'grab';
        return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 5) return;
      last = [e.clientX, e.clientY];
      this.yaw += dx * 0.5;
      this.pitch = Math.max(-90, Math.min(90, this.pitch + dy * 0.5));
      c.style.cursor = 'grabbing';
      this.redraw();
    });
    const end = e => {
      if (last && moved < 5 && e.type === 'pointerup' && this.onTap) {
        const id = this.pick(e);
        if (id != null) this.onTap(id);
      }
      last = null;
      c.style.cursor = 'grab';
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
      if (!d) return;
      e.preventDefault();
      this.yaw += d[0];
      this.pitch = Math.max(-90, Math.min(90, this.pitch + d[1]));
      this.redraw();
    });
  }

  pick(e) {
    const r = this.c.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = e.pointerType === 'mouse' ? 18 : 30;
    for (const p of this.picks) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = p.id; }
    }
    return best;
  }

  /** pitch 0 looks horizontally at the z axis, 90 looks down along it. */
  turn(yaw, pitch) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const y0 = this.yaw, p0 = this.pitch, t0 = performance.now(), T = still ? 1 : 450;
    const step = t => {
      const u = Math.min(1, (t - t0) / T), s = u * u * (3 - 2 * u);
      this.yaw = y0 + (yaw - y0) * s;
      this.pitch = p0 + (pitch - p0) * s;
      this.draw();
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Centre the scene and choose the scale so that these points fit at any turn about z. */
  fit(center, points, padX, padY = padX, extra = 0) {
    this.center = center;
    let rho = 0, zed = 0;
    for (const p of points) {
      const q = sub(p, center);
      rho = Math.max(rho, Math.hypot(q[0], q[1]));
      zed = Math.max(zed, Math.abs(q[2]));
    }
    rho += extra; zed += extra;
    this.radius = Math.hypot(rho, zed) || 1;
    const b = Math.abs(this.pitch) * Math.PI / 180;
    this.s = Math.min((this.w / 2 - padX) / rho, (this.h / 2 - padY) / (zed * Math.cos(b) + rho * Math.sin(b))) / 1.05;
  }

  redraw() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.draw(); });
  }

  project(p) {
    const q = sub(p, this.center);
    const a = this.yaw * Math.PI / 180, b = this.pitch * Math.PI / 180;
    const x = q[0] * Math.cos(a) - q[1] * Math.sin(a);
    const y = q[0] * Math.sin(a) + q[1] * Math.cos(a);
    // the camera looks along +y, tilted by b
    const u = x, v = q[2] * Math.cos(b) + y * Math.sin(b), w = q[2] * Math.sin(b) - y * Math.cos(b);
    const f = 1 / (1 - 0.13 * w / this.radius);
    return { x: this.w / 2 + this.dx + u * f * this.s, y: this.h / 2 - v * f * this.s, z: w, f };
  }

  draw() {
    const r = this.c.getBoundingClientRect();
    if (r.width < 2) return;
    const k = Math.min(2, devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    if (this.c.width !== Math.round(r.width * k)) this.c.width = Math.round(r.width * k);
    if (this.c.height !== Math.round(r.height * k)) this.c.height = Math.round(r.height * k);
    this.dx = 0;
    this.g.setTransform(k, 0, 0, k, 0, 0);
    this.g.clearRect(0, 0, this.w, this.h);
    this.picks = [];
    this.col = {
      ink: css(this.c, '--stage-ink'), soft: css(this.c, '--stage-soft'), stage: css(this.c, '--stage'),
      pick: css(this.c, '--pick'), hot: css(this.c, '--hot')
    };
    this.scene(this);
  }

  line(p, q, color, width = 1.5, dash) {
    const a = this.project(p), b = this.project(q), g = this.g;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
  }

  poly(pts, fill) {
    const g = this.g;
    g.beginPath();
    pts.map(p => this.project(p)).forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y));
    g.closePath(); g.fillStyle = fill; g.fill();
  }

  /** side: put the label beside the middle of the arrow instead of at its tip */
  arrow(p, q, color, label, width = 2.5, side = false) {
    const a = this.project(p), b = this.project(q), g = this.g;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 8) return;
    const u = [(b.x - a.x) / L, (b.y - a.y) / L], h = Math.min(11, L / 2);
    g.strokeStyle = g.fillStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x - u[0] * h * .8, b.y - u[1] * h * .8); g.stroke();
    g.beginPath(); g.moveTo(b.x, b.y);
    g.lineTo(b.x - u[0] * h - u[1] * h * .48, b.y - u[1] * h + u[0] * h * .48);
    g.lineTo(b.x - u[0] * h + u[1] * h * .48, b.y - u[1] * h - u[0] * h * .48);
    g.closePath(); g.fill();
    if (!label) return;
    const beside = (t, d) => [a.x + (b.x - a.x) * t + u[1] * d, a.y + (b.y - a.y) * t - u[0] * d];
    const at = side ? this.free([...[.62, .4, .82].flatMap(t => [beside(t, 17), beside(t, -17)]), [b.x + u[0] * 30, b.y + u[1] * 30]]) : [b.x + u[0] * 14, b.y + u[1] * 14];
    this.text(label, ...at, color, '600 15px "IBM Plex Sans", sans-serif');
  }

  /** Of these places for a short name, the one that touches the fewest names and lines.
   *  taken: [x, y, half the width] of the names so far, lines: pairs of points on the screen */
  free(places) {
    const hits = ([x, y]) => 3 * this.taken.filter(([X, Y, w]) => Math.abs(X - x) < w + 20 && Math.abs(Y - y) < 18).length
      + this.lines.filter(([a, b]) => { for (let t = 0; t <= 1; t += .04) if (Math.abs(a.x + (b.x - a.x) * t - x) < 21 && Math.abs(a.y + (b.y - a.y) * t - y) < 10) return true; }).length;
    const at = places.map(p => [p, hits(p)]).reduce((best, q) => q[1] < best[1] ? q : best)[0];
    this.taken.push([...at, 20]);
    return at;
  }

  text(s, x, y, color, font = '600 16px "IBM Plex Sans", sans-serif', halo = true) {
    const g = this.g;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const m = g.measureText(s).width / 2 + 2;
    x = Math.max(m, Math.min(this.w - m, x)); y = Math.max(10, Math.min(this.h - 10, y));
    if (halo) { g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = this.col.stage; g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y);
  }

  ball(p, r, color, alpha = 1) {
    const q = this.project(p), g = this.g, R = r * this.s * q.f;
    const gr = g.createRadialGradient(q.x - R * .35, q.y - R * .4, R * .08, q.x, q.y, R);
    gr.addColorStop(0, shade(color, .55)); gr.addColorStop(.45, color); gr.addColorStop(1, shade(color, -.45));
    g.globalAlpha = alpha; g.fillStyle = gr;
    g.beginPath(); g.arc(q.x, q.y, R, 0, 7); g.fill(); g.globalAlpha = 1;
  }

  dot(p, r, color, ring) {
    const q = this.project(p), g = this.g;
    g.beginPath(); g.arc(q.x, q.y, r, 0, 7); g.fillStyle = color; g.fill();
    if (ring) { g.lineWidth = 2; g.strokeStyle = ring; g.stroke(); }
    return q;
  }
}

/** Mix a #rrggbb colour with white (t > 0) or black (t < 0). */
export function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16), m = t > 0 ? 255 : 0, a = Math.abs(t);
  return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(c => Math.round(c + (m - c) * a)).join() + ')';
}

export const ELEMENTS = {
  C: ['#a9b4b8', .36], B: ['#f0a08c', .40], N: ['#6d8dfa', .36], Mo: ['#5fc1c4', .62], S: ['#f4d03f', .48],
  Si: ['#d8b48a', .58], Ga: ['#c79bd0', .62], As: ['#8fbf6a', .58], Al: ['#c3ccd4', .72], Na: ['#b08cf0', .85],
  Cs: ['#8a6fd6', .95], Cl: ['#7fd46b', .72], point: ['#d5e6e6', .3]
};

/**
 * Draws the crystal. st: {mat, mode: 'cell' | 'crystal', cell (optional override)}
 * 'cell' shows the primitive cell; 'crystal' shows its surroundings: a patch of a layer,
 * or the conventional cell (mat.conv, or a cube of side mat.cubic) with the primitive cell inside.
 * st.ghost: a second cell, drawn as a dashed outline around the same centre.
 * st.own: another cell of the same lattice, dashed, from the same corner.
 */
export function drawCell(view, st) {
  const { mat } = st, cell = st.cell || mat.cell, col = view.col;
  const crystal = st.mode === 'crystal', flat = mat.planar && crystal;
  const zc = mat.planar ? mat.atoms.reduce((s, a) => s + a.f[2], 0) / mat.atoms.length : 0;
  const conv = crystal && (mat.conv || (mat.cubic && [[mat.cubic, 0, 0], [0, mat.cubic, 0], [0, 0, mat.cubic]]));
  const inv = conv && reciprocal(conv);
  const e = 1e-3, atoms = [], mid = toCart([.5, .5, 0], cell);
  const inside = (f, p) => {
    if (conv) return inv.every(b => { const x = dot(p, b) / (2 * Math.PI); return x > -e && x < 1 + e; });
    if (!crystal) return f.every(x => x > -e && x < 1 + e);
    return f[2] > -e && f[2] < 1 + e && Math.hypot(p[0] - mid[0], p[1] - mid[1]) < 1.95 * norm(cell[0]);
  };
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) for (const a of mat.atoms) {
    const f = add(a.f, [i, j, k]), p = toCart(f, cell);
    if (inside(f, p)) atoms.push({ el: a.el, p, own: !i && !j && !k });
  }
  if (crystal && mat.bond) for (let i = atoms.length - 1; i >= 0; i--)   // no loose atoms at the rim
    if (!conv && !atoms.some((b, j) => j !== i && norm(sub(b.p, atoms[i].p)) < mat.bond)) atoms.splice(i, 1);

  // frame: the 12 edges of the cell, or a parallelogram in the plane of a layer
  const corner = (x, y, z) => toCart([x, y, flat ? zc : z], cell);
  const box = at => {
    const out = [];
    for (const z of flat ? [0] : [0, 1])
      out.push([at(0, 0, z), at(1, 0, z)], [at(1, 0, z), at(1, 1, z)], [at(1, 1, z), at(0, 1, z)], [at(0, 1, z), at(0, 0, z)]);
    if (!flat) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) out.push([at(x, y, 0), at(x, y, 1)]);
    return out;
  };
  const edges = box(corner).map(l => ({ l, c: conv ? col.pick : col.ink, w: flat ? 2.5 : conv ? 1.25 : 1.5 }));
  if (conv && norm(sub(cell[0], conv[0])) > e)
    edges.push(...box((x, y, z) => toCart([x, y, z], conv)).map(l => ({ l, c: col.ink, w: 1.5 })));
  if (st.ghost) {                             // the undeformed cell, centred on this one
    const d = mul(sub(toCart([.5, .5, .5], cell), toCart([.5, .5, .5], st.ghost)), 1);
    edges.push(...box((x, y, z) => add(d, toCart([x, y, z], st.ghost))).map(l => ({ l, c: col.soft, w: 1.25, dash: [4, 4] })));
  }

  if (st.own) {                               // another cell of the same lattice, from the same corner
    const at = (x, y, z) => toCart([x, y, flat ? zc : z], st.own), known = p => atoms.some(a => norm(sub(a.p, p)) < e);
    edges.push(...box(at).map(l => ({ l, c: col.soft, w: 1.5, dash: [5, 4] })));
    for (const x of [0, 1]) for (const y of [0, 1]) for (const z of flat ? [0] : [0, 1]) if (!known(at(x, y, z))) atoms.push({ el: mat.atoms[0].el, p: at(x, y, z), own: false });
  }

  const all = [...edges.flatMap(x => x.l), ...atoms.map(a => a.p)];
  const lo3 = [0, 1, 2].map(i => Math.min(...all.map(p => p[i])));
  const hi3 = [0, 1, 2].map(i => Math.max(...all.map(p => p[i])));
  const big = Math.max(...atoms.map(a => ELEMENTS[a.el][1]));
  // st.frame: keep the scale of a cell this tall, so that stretching the cell is visible
  view.fit(mul(add(lo3, hi3), .5), st.frame ? [...all, add(mul(add(lo3, hi3), .5), [0, 0, st.frame / 2])] : all, 18, 18, big);

  const items = [];
  const depth = p => view.project(p).z;
  for (const a of atoms) items.push({ z: depth(a.p), f: () => view.ball(a.p, ELEMENTS[a.el][1] * (mat.ballScale ?? 1), ELEMENTS[a.el][0], a.own ? 1 : .72) });
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    const a = atoms[i], b = atoms[j], d = norm(sub(a.p, b.p));
    if (d > mat.bond || (mat.atoms.some(x => x.el !== a.el) && a.el === b.el)) continue;
    const m = mul(add(a.p, b.p), .5), w = Math.max(2, .13 * view.s);
    items.push({ z: depth(m) - .01, f: () => { view.g.globalAlpha = a.own || b.own ? .95 : .7; view.line(a.p, m, shade(ELEMENTS[a.el][0], -.25), w); view.line(m, b.p, shade(ELEMENTS[b.el][0], -.25), w); view.g.globalAlpha = 1; } });
  }
  for (const { l: [p, q], c, w, dash } of edges) items.push({ z: Math.min(depth(p), depth(q)) - .02, f: () => view.line(p, q, c, w, dash) });
  items.sort((a, b) => a.z - b.z).forEach(i => i.f());

  const o = corner(0, 0, 0), names = ['a₁', 'a₂', 'a₃'];
  for (let i = 0; i < (flat ? 2 : 3); i++) view.arrow(o, add(o, cell[i]), col.pick, names[i]);
}

/**
 * Draws the Brillouin zone.
 * st: {mat, rec, bz, wedge, stars, path: [labels | ','], active: label, k: fractional | null, showB, showWedge,
 *      ghost: edges of a second zone, drawn dashed, name: label -> text, only: labels to draw}
 */
export function drawZone(view, st) {
  const { bz, rec, mat, gap = 18 } = st, col = view.col;        // gap: from a point to its label, in px
  view.fit([0, 0, 0], st.frame || bz.edges.flat(), 16 + gap);
  const name = st.name || greek;
  const toEye = n => {                        // z component of the normal in camera space
    const a = view.yaw * Math.PI / 180, b = view.pitch * Math.PI / 180;
    const y = n[0] * Math.sin(a) + n[1] * Math.cos(a);
    return n[2] * Math.sin(b) - y * Math.cos(b);
  };
  const front = bz.planar ? bz.faces : bz.faces.filter(f => toEye(f.n) > 1e-3);
  const isFront = ([p, q]) => bz.planar || front.some(f => {
    const d = dot(f.pts[0], f.n), t = 1e-5 * view.radius + 1e-9;
    return Math.abs(dot(p, f.n) - d) < t && Math.abs(dot(q, f.n) - d) < t;
  });
  for (const e of bz.edges) if (!isFront(e)) view.line(...e, alpha(col.ink, .35), 1);
  if (st.showWedge && st.wedge) for (const f of st.wedge) view.poly(f.pts, alpha(col.pick, .10));
  const P = l => toCart(mat.special[l], rec), O = view.project([0, 0, 0]);
  const labels = (st.only || Object.keys(mat.special)).map(l => ({ l, p: P(l) })).map(o => ({ ...o, q: view.project(o.p) })).sort((a, b) => a.q.z - b.q.z);
  for (const o of labels) {
    const d = Math.hypot(o.q.x - O.x, o.q.y - O.y), u = d > 12 ? [(o.q.x - O.x) / d, (o.q.y - O.y) / d] : [-.7, .75];
    o.at = [o.q.x + u[0] * gap, o.q.y + u[1] * gap];
  }
  const path = st.path || [];
  view.taken = labels.flatMap(({ q, at }) => [[...at, 8], [q.x, q.y, 6]]);
  view.lines = path.flatMap((l, i) => i && l !== ',' && path[i - 1] !== ',' ? [[view.project(P(path[i - 1])), view.project(P(l))]] : []);
  if (st.showB !== false) {
    const nb = mat.planar ? 2 : 3, names = ['½ b₁', '½ b₂', '½ b₃'];
    for (let i = 0; i < nb; i++) view.arrow([0, 0, 0], mul(rec[i], .5), col.soft, names[i], 1.75, true);
  }
  for (const f of front) view.poly(f.pts, alpha(col.ink, bz.planar ? .12 : .09));
  for (const e of bz.edges) if (isFront(e)) view.line(...e, col.ink, 1.75);
  if (st.ghost) for (const e of st.ghost) view.line(...e, col.soft, 1.25, [4, 4]);
  if (st.mesh) for (const p of st.mesh) view.dot(p, st.mesh.length > 400 ? 1.6 : 2.6, alpha(col.ink, .75));

  // path
  for (let i = 1; i < path.length; i++)
    if (path[i] !== ',' && path[i - 1] !== ',') view.line(P(path[i - 1]), P(path[i]), col.pick, 4);

  // equivalent points, then the labelled ones
  for (const l in st.stars || {}) if (l !== 'G') for (const p of st.stars[l])
    view.dot(p, st.active === l ? 5 : 2.5, st.active === l ? col.hot : alpha(col.ink, .55));
  const used = new Set(path);
  for (const { l, p, q, at } of labels) {
    view.dot(p, used.has(l) ? 7 : 6, used.has(l) ? col.pick : col.ink, col.stage);
    view.text(name(l), ...at, used.has(l) ? col.pick : col.ink, '700 17px "IBM Plex Sans", sans-serif');
    view.picks.push({ id: l, x: q.x, y: q.y });
  }
  if (st.k) {
    const q = view.dot(toCart(st.k, rec), 7, col.hot, '#ffffff');
    view.g.beginPath(); view.g.arc(q.x, q.y, 13, 0, 7);
    view.g.strokeStyle = alpha(col.hot, .6); view.g.lineWidth = 2; view.g.stroke();
  }
}

export const greek = l => l === 'G' ? 'Γ' : l;

/** rgb(r, g, b) with an opacity */
export const alpha = (rgb, a) => `rgba(${rgb.match(/[\d.]+/g).slice(0, 3).join()},${a})`;
