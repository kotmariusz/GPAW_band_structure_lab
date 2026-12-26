// Bands along any path between high-symmetry points, taken from the precomputed
// segments, plus the gap analysis. Pure functions; the drawing is in bandplot.js.
import { lerp } from './lattice.js';

/** 'GXWKGLUWLK,UX' -> ['G','X',...,'K',',','U','X'] */
export const parsePath = s => [...s];

/** ['G','M','K','G'] -> 'GMKG' (ASE's path string) */
export const pathString = p => p.join('').replace(/^,+|,+$/g, '').replace(/,+/g, ',');

/** Remove what cannot be plotted: single points, doubled commas. */
export function pathPieces(path) {
  return pathString(path).split(',').map(s => [...s]).filter(p => p.length > 1);
}

function findSeg(data, a, b) {
  let start = 0;
  for (const s of data.segs) {
    if (s.a === a && s.b === b) return { s, start, rev: false };
    if (s.a === b && s.b === a) return { s, start, rev: true };
    start += s.n;
  }
  return null;
}

/**
 * Join the segments of a path.
 * -> {x: [...], k: [...], idx: [...], piece: [...], ticks: [{x, label}], length}
 * idx points into data.sets[xc].eps.
 */
export function joinPath(data, special, path) {
  const out = { x: [], k: [], idx: [], piece: [], leg: [], ticks: [], length: 0 };
  let x0 = 0;
  pathPieces(path).forEach((piece, ip) => {
    if (ip) out.ticks[out.ticks.length - 1].label += '|' + piece[0];
    else out.ticks.push({ x: 0, label: piece[0] });
    for (let i = 1; i < piece.length; i++) {
      const a = piece[i - 1], b = piece[i], f = findSeg(data, a, b);
      if (!f) continue;
      for (let m = 0; m < f.s.n; m++) {
        if (m === 0 && i > 1) continue;            // the shared point is already there
        const t = m / (f.s.n - 1);
        out.x.push(x0 + t * f.s.length);
        out.k.push(lerp(special[a], special[b], t));
        out.idx.push(f.start + (f.rev ? f.s.n - 1 - m : m));
        out.piece.push(ip);
        out.leg.push([a, b, t]);
      }
      x0 += f.s.length;
      out.ticks.push({ x: x0, label: b });
    }
  });
  out.length = x0;
  return out;
}

/** Highest occupied and lowest empty state on the path, and the smallest vertical gap. */
export function pathGap(set, joined) {
  let v = { e: -Infinity }, c = { e: Infinity }, d = { e: Infinity };
  joined.idx.forEach((i, m) => {
    const ev = set.eps[i][set.nv - 1], ec = set.eps[i][set.nv];
    if (ev > v.e + 1e-6) v = { e: ev, m };
    if (ec < c.e - 1e-6) c = { e: ec, m };
    if (ec - ev < d.e - 1e-6) d = { e: ec - ev, m };
  });
  return { v, c, direct: d, gap: c.e - v.e };
}

/** 'K', or 'between G and X, 85 % of the way' */
export function where(joined, m) {
  const [a, b, t] = joined.leg[m];
  if (t < 1e-6) return { at: a };
  if (t > 1 - 1e-6) return { at: b };
  return { from: a, to: b, t };
}

export const sameK = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);

/**
 * What the learner should know about the path: does it reach the true band edges?
 * Returns {kind: 'metal' | 'semimetal' | 'ok' | 'missed', ...numbers}
 */
export function judgePath(mat, set, joined) {
  if (joined.x.length === 0) return { kind: 'empty' };
  if (mat.type === 'metal') return { kind: 'metal' };
  const g = pathGap(set, joined);
  if (mat.type === 'semimetal') return { kind: g.gap < 0.01 ? 'semimetal' : 'missed', path: g, gap: g.gap, truth: 0 };
  const miss = g.gap - set.gap;
  return { kind: miss < 0.012 ? 'ok' : 'missed', path: g, gap: g.gap, truth: set.gap, missV: set.vbm - g.v.e, missC: g.c.e - set.cbm };
}
