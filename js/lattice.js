// Lattice geometry: reciprocal vectors, Brillouin zone, equivalent points.
// Pure functions on plain arrays, so the tests can run them in Node.

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]];
export const norm = a => Math.sqrt(dot(a, a));
export const unit = a => mul(a, 1 / (norm(a) || 1));
export const lerp = (a, b, t) => add(a, mul(sub(b, a), t));

/** Fractional coordinates -> Cartesian, for a cell given as three row vectors. */
export const toCart = (f, cell) =>
  add(add(mul(cell[0], f[0]), mul(cell[1], f[1])), mul(cell[2], f[2]));

export const volume = cell => dot(cell[0], cross(cell[1], cell[2]));

/** Reciprocal vectors with the 2*pi, as rows: a_i . b_j = 2 pi delta_ij. */
export function reciprocal(cell) {
  const s = 2 * Math.PI / volume(cell);
  return [
    mul(cross(cell[1], cell[2]), s),
    mul(cross(cell[2], cell[0]), s),
    mul(cross(cell[0], cell[1]), s)];
}

/** Cartesian -> fractional coordinates. */
export const toFrac = (v, cell) => reciprocal(cell).map(b => dot(v, b) / (2 * Math.PI));

/**
 * Selling's reduction: short vectors of the same lattice. Returns them with one more, minus their sum.
 * No two of the result form an angle below 90 degrees. planar: only the first two vectors count.
 */
export function reduceCell(cell, planar = false) {
  const v = cell.slice(0, planar ? 2 : 3);
  v.push(mul(v.reduce(add), -1));
  const eps = 1e-10 * Math.max(...v.map(x => dot(x, x)));
  const step = () => {
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (dot(v[i], v[j]) > eps) {
      if (planar) v[3 - i - j] = sub(v[i], v[j]);
      else for (let k = 0; k < 4; k++) if (k !== i && k !== j) v[k] = add(v[k], v[i]);
      v[i] = mul(v[i], -1);
      return true;
    }
    return false;
  };
  for (let n = 0; n < 500 && step(); n++);
  return v;
}

function range(n) {
  const r = [];
  for (let i = -n; i <= n; i++) r.push(i);
  return r;
}

/** Keep the part of a convex polygon where p.n <= d. */
function clip(poly, n, d, eps) {
  const out = [], cut = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = dot(p, n) - d, dq = dot(q, n) - d;
    if (dp <= eps) out.push(p);
    if (Math.abs(dp) <= eps) cut.push(p);
    if ((dp < -eps && dq > eps) || (dp > eps && dq < -eps)) {
      const x = lerp(p, q, dp / (dp - dq));
      out.push(x);
      cut.push(x);
    }
  }
  return { poly: out, cut };
}

function dedupe(pts, eps) {
  const out = [];
  for (const p of pts) if (!out.some(q => norm(sub(p, q)) < eps)) out.push(p);
  return out;
}

function sortAround(pts, n) {
  const c = mul(pts.reduce(add), 1 / pts.length);
  const u = unit(sub(pts[0], c)), v = cross(n, u);
  return pts
    .map(p => ({ p, t: Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u)) }))
    .sort((a, b) => a.t - b.t).map(o => o.p);
}

/**
 * First Brillouin zone: all k closer to the origin than to any other
 * reciprocal-lattice point G, i.e. k.G <= |G|^2/2 for every G.
 * planar=true gives the 2D zone (a polygon) from the first two vectors.
 * Returns {faces: [{pts, n, G}], edges: [[p, q]]}.
 */
export function brillouinZone(rec, planar = false) {
  const Gs = [], short = reduceCell(rec, planar);         // with short vectors, small numbers reach every neighbour
  for (const i of range(2)) for (const j of range(2)) for (const k of planar ? [0] : range(2))
    if (i || j || k) Gs.push(add(add(mul(short[0], i), mul(short[1], j)), mul(short[2], k)));
  Gs.sort((a, b) => norm(a) - norm(b));
  const R = 4 * Math.max(...rec.map(norm)), eps = 1e-7 * R;

  if (planar) {
    let poly = [[-R, -R, 0], [R, -R, 0], [R, R, 0], [-R, R, 0]];
    for (const G of Gs) poly = dedupe(clip(poly, unit(G), norm(G) / 2, eps).poly, eps);
    return {
      planar: true,
      faces: [{ pts: poly, n: [0, 0, 1], G: null }],
      edges: poly.map((p, i) => [p, poly[(i + 1) % poly.length]])
    };
  }

  const box = [];
  for (const ax of [0, 1, 2]) for (const s of [-1, 1]) {
    const n = [0, 0, 0]; n[ax] = s;
    const u = [0, 0, 0]; u[(ax + 1) % 3] = 1;
    const v = cross(n, u), c = mul(n, R);
    box.push({
      n, G: null,
      pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(c, add(mul(u, a * R), mul(v, b * R))))
    });
  }
  let faces = box;
  for (const G of Gs) {
    const n = unit(G), d = norm(G) / 2;
    const cuts = [], next = [];
    let removed = false;
    for (const f of faces) {
      const r = clip(f.pts, n, d, eps);
      if (r.poly.length < f.pts.length || r.poly.some((p, i) => p !== f.pts[i])) removed = true;
      const pts = dedupe(r.poly, eps);
      if (pts.length >= 3) next.push({ ...f, pts });
      cuts.push(...r.cut);
    }
    const cap = dedupe(cuts, eps);
    if (removed && cap.length >= 3) next.push({ n, G, pts: sortAround(cap, n) });
    faces = next;
  }
  const edges = [];
  for (const f of faces) f.pts.forEach((p, i) => {
    const q = f.pts[(i + 1) % f.pts.length];
    if (!edges.some(([a, b]) =>
      (norm(sub(a, p)) < eps && norm(sub(b, q)) < eps) || (norm(sub(a, q)) < eps && norm(sub(b, p)) < eps)))
      edges.push([p, q]);
  });
  return { planar: false, faces, edges };
}

/** Is the point inside the zone, or on its surface? */
export function inZone(p, bz, eps = 1e-6) {
  if (!bz.planar) return bz.faces.every(f => !f.G || dot(p, f.n) <= norm(f.G) / 2 + eps);
  const sides = bz.edges.map(([a, b]) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / norm(sub(b, a)));
  return sides.every(x => x >= -eps) || sides.every(x => x <= eps);
}

/** Volume enclosed by the zone (area for a planar zone). */
export function zoneVolume(bz) {
  let v = 0;
  for (const f of bz.faces) for (let i = 1; i + 1 < f.pts.length; i++) {
    const c = cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0]));
    v += bz.planar ? Math.abs(c[2]) / 2 : Math.abs(dot(f.pts[0], c)) / 6;
  }
  return v;
}

/** Integer matrices W (rows) that map the lattice onto itself. */
export function pointGroup(cell, planar = false) {
  const g = cell.map(a => cell.map(b => dot(a, b)));
  const scale = Math.max(g[0][0], g[1][1]), tol = 1e-3 * scale;
  const vecs = [];
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) vecs.push([i, j, k]);
  const G = (u, v) => {
    let s = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += u[i] * g[i][j] * v[j];
    return s;
  };
  const cand = [0, 1, 2].map(i => vecs.filter(v => Math.abs(G(v, v) - g[i][i]) < tol &&
    (!planar || (i < 2 ? v[2] === 0 : v[0] === 0 && v[1] === 0))));
  const ops = [];
  for (const a of cand[0]) for (const b of cand[1]) {
    if (Math.abs(G(a, b) - g[0][1]) > tol) continue;
    for (const c of cand[2])
      if (Math.abs(G(a, c) - g[0][2]) < tol && Math.abs(G(b, c) - g[1][2]) < tol) ops.push([a, b, c]);
  }
  return ops;
}

/** All points of the zone equivalent to k (fractional) by the lattice symmetry. */
export function star(k, cell, rec, ops) {
  // A symmetry maps a_i -> sum_j W_ij a_j; the Cartesian rotation R follows from it.
  const kc = toCart(k, rec), out = [];
  for (const W of ops) {
    // components of R^T k along the reciprocal basis: (R a_i . k) / 2 pi
    const f = W.map(row => dot(toCart(row, cell), kc) / (2 * Math.PI));
    const p = toCart(f, rec);
    if (!out.some(q => norm(sub(p, q)) < 1e-4 * (norm(rec[0]) + 1))) out.push(p);
  }
  return out;
}

/** Convex hull of a few points (the irreducible wedge is the hull of the special points). */
export function hull(points) {
  const pts = dedupe(points, 1e-6), faces = [];
  const flat = pts.every(p => Math.abs(p[2] - pts[0][2]) < 1e-9);
  if (flat) return [{ pts: sortAround(pts, [0, 0, 1]), n: [0, 0, 1] }];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    let n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]));
    if (norm(n) < 1e-9) continue;
    n = unit(n);
    const d = pts.map(p => dot(sub(p, pts[i]), n));
    const eps = 1e-6;
    if (d.some(x => x > eps) && d.some(x => x < -eps)) continue;
    if (d.some(x => x > eps)) n = mul(n, -1);
    if (faces.some(f => dot(f.n, n) > 1 - 1e-6 && Math.abs(dot(sub(f.pts[0], pts[i]), n)) < 1e-6)) continue;
    faces.push({ n, pts: sortAround(pts.filter((p, m) => Math.abs(d[m]) <= eps), n) });
  }
  return faces;
}

/** Is k (fractional) on an n1 x n2 x n3 Gamma-centred mesh, up to a reciprocal vector? */
export const onMesh = (k, size) =>
  k.every((x, i) => Math.abs(x * size[i] - Math.round(x * size[i])) < 1e-6);

/** Points of a Gamma-centred mesh, moved into the first zone (boundary points appear on every side). */
export function meshPoints(size, rec, planar = false, shift = [0, 0, 0]) {
  const out = [], Gs = [];
  for (const i of range(1)) for (const j of range(1)) for (const k of planar ? [0] : range(1))
    Gs.push(add(add(mul(rec[0], i), mul(rec[1], j)), mul(rec[2], k)));
  const tol = 1e-6 * norm(rec[0]);
  for (let a = 0; a < size[0]; a++) for (let b = 0; b < size[1]; b++) for (let c = 0; c < (planar ? 1 : size[2]); c++) {
    const w = (x, i) => { const f = (x + shift[i]) / size[i]; return f - Math.ceil(f - .5 - 1e-9); };
    const p = toCart([w(a, 0), w(b, 1), planar ? 0 : w(c, 2)], rec);
    const im = Gs.map(G => sub(p, G)), d = im.map(norm), m = Math.min(...d);
    im.forEach((q, i) => { if (d[i] < m + tol) out.push(q); });
  }
  return out;
}

/** Free-electron energies |k+G|^2 (in eV, k and G in 1/Angstrom) for the shortest G vectors. */
export function freeElectrons(k, rec, emax) {
  const kc = toCart(k, rec), out = [];
  for (const i of range(3)) for (const j of range(3)) for (const l of range(3)) {
    const q = add(kc, add(add(mul(rec[0], i), mul(rec[1], j)), mul(rec[2], l)));
    const e = 3.80998 * dot(q, q);
    if (e < emax) out.push(e);
  }
  return out.sort((a, b) => a - b);
}
