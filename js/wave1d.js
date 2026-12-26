// A row of atoms, solved with the three kinds of basis that GPAW offers: plane waves, a grid, atomic orbitals.
// At the end: graphene from two orbitals. Lengths in Å, energies in eV. Pure functions, used by the page "Modes" and by the tests.
import { eigenvalues } from './eigen.js';

export const T = 3.8099821;                       // ħ²/2m in eV Å²
export const A = 2.4;                             // distance between the atoms
const DEPTH = 22, WIDTH = .5, ROUND = Math.sqrt(2 * Math.PI) * WIDTH;
const RC = 3.4, SPLIT = 1.2, STEP = .01;          // the orbitals end at RC; STEP belongs to the fine grid for them

/** Attraction of one atom in the row, and of the whole row. A free atom looks different, because in a crystal the electrons rearrange. */
const atom = x => -DEPTH * Math.exp(-x * x / 2 / WIDTH ** 2);
const free = x => -30 * Math.exp(-x * x / 2 / .4 ** 2);
export const potential = (x, shift = 0) => { const d = x - shift - A * Math.round((x - shift) / A); return atom(d - A) + atom(d) + atom(d + A); };

/** Solves (H - e) v = b for a nearly singular matrix: v is the eigenvector that belongs to e. */
function vectorOf(H, n, e) {
  let v = Float64Array.from({ length: n }, (_, i) => 1 + .37 * Math.sin(7.1 * i + 1));
  for (let round = 0; round < 3; round++) {
    const m = Float64Array.from(H), w = Float64Array.from(v);
    for (let i = 0; i < n; i++) m[i * n + i] -= e + 1e-9 * (1 + Math.abs(e));
    for (let c = 0; c < n; c++) {                 // Gaussian elimination with row exchange
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(m[r * n + c]) > Math.abs(m[p * n + c])) p = r;
      if (p !== c) { for (let j = c; j < n; j++) [m[c * n + j], m[p * n + j]] = [m[p * n + j], m[c * n + j]]; [w[c], w[p]] = [w[p], w[c]]; }
      const d = m[c * n + c] || 1e-14;
      for (let r = c + 1; r < n; r++) {
        const f = m[r * n + c] / d;
        if (f) { for (let j = c; j < n; j++) m[r * n + j] -= f * m[c * n + j]; w[r] -= f * w[c]; }
      }
    }
    for (let c = n - 1; c >= 0; c--) {
      let s = w[c];
      for (let j = c + 1; j < n; j++) s -= m[c * n + j] * w[j];
      w[c] = s / (m[c * n + c] || 1e-14);
    }
    const l = Math.hypot(...w);
    v = w.map(x => x / l);
  }
  return v;
}

/** Plane waves exp(i(k+G)x) up to a kinetic energy. The matrix is real, and a shift of the atoms only turns the phases. */
export function planeWaves(k, cutoff, { shift = 0 } = {}) {
  const b = 2 * Math.PI / A, G = [], top = Math.sqrt(cutoff / T);
  for (let i = -Math.ceil(top / b) - 1; i <= Math.ceil(top / b) + 1; i++) if (Math.abs(k + i * b) <= top) G.push(i * b);
  if (!G.length) G.push(0);
  const n = G.length, H = new Float64Array(n * n), V = g => -DEPTH * ROUND / A * Math.exp(-((g * WIDTH) ** 2) / 2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) H[i * n + j] = V(G[i] - G[j]) + (i === j ? T * (k + G[i]) ** 2 : 0);
  return {
    size: n, G, e: eigenvalues(Float64Array.from(H), n),
    state(band) {
      const c = vectorOf(H, n, this.e[band]);
      return { stored: G.map((g, i) => [g, c[i]]), at: x => G.reduce(([re, im], g, i) => { const p = (k + g) * (x - shift); return [re + c[i] * Math.cos(p), im + c[i] * Math.sin(p)]; }, [0, 0]).map(v => v / Math.sqrt(A)) };
    }
  };
}

/** Weights of the finite-difference formula for the second derivative, with 1 to 3 neighbours on each side. */
export const STENCIL = { 1: [-2, 1], 2: [-5 / 2, 4 / 3, -1 / 12], 3: [-49 / 18, 3 / 2, -3 / 20, 1 / 90] };

/** Values on a grid of n points per cell. The complex matrix is written as a real one of twice the size. */
export function grid(k, n, { shift = 0, near = 3 } = {}) {
  const h = A / n, N = 2 * n, H = new Float64Array(N * N);
  const put = (i, j, re, im) => { H[i * N + j] += re; H[(i + n) * N + j + n] += re; H[i * N + j + n] -= im; H[(i + n) * N + j] += im; };
  for (let i = 0; i < n; i++) {
    put(i, i, potential(i * h, shift) - T * STENCIL[near][0] / h ** 2, 0);
    for (let d = 1; d <= near; d++) for (const s of [d, -d]) {
      const j = i + s, cell = Math.floor(j / n), t = -T * STENCIL[near][d] / h ** 2, p = k * A * cell;     // beyond the edge the wave goes on with a phase
      put(i, j - cell * n, t * Math.cos(p), t * Math.sin(p));
    }
  }
  const e = eigenvalues(Float64Array.from(H), N).filter((_, i) => i % 2 === 0);
  return {
    size: n, h, e,
    state(band) {
      const v = vectorOf(H, N, e[band]), f = 1 / Math.sqrt(h);
      const value = i => { const cell = Math.floor(i / n), j = i - cell * n, c = Math.cos(k * A * cell), s = Math.sin(k * A * cell); return [(v[j] * c - v[j + n] * s) * f, (v[j] * s + v[j + n] * c) * f]; };
      return { points: true, value, stored: Array.from({ length: n }, (_, i) => [i * h, value(i)]), at: x => value(Math.round(x / h)) };
    }
  };
}

/** The orbitals of one atom in a hard box: s and p from the atom itself, a second s that is a cut-off copy, made like GPAW makes its double zeta. */
export const ORBITALS = (() => {
  const n = Math.round(2 * RC / STEP) - 1, x = Array.from({ length: n }, (_, i) => -RC + (i + 1) * STEP);
  const shoot = (e, odd) => {                     // integrate from the middle outwards; the sign at the edge tells if e is too low
    let y0 = odd ? 0 : 1, y1 = odd ? STEP : 1 + STEP ** 2 / 2 * (free(0) - e) / T, r = STEP;
    const y = [y0, y1];
    while (r < RC - 1e-9) { const y2 = 2 * y1 - y0 + STEP ** 2 * (free(r) - e) / T * y1; y0 = y1; y1 = y2; r += STEP; y.push(y1); }
    return y;
  };
  const level = (odd, lo, hi) => { const s = Math.sign(shoot(lo, odd).at(-1)); for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Math.sign(shoot(m, odd).at(-1)) === s) lo = m; else hi = m; } return (lo + hi) / 2; };
  const make = (odd, lo, hi) => {
    const e = level(odd, lo, hi), y = shoot(e, odd), l = Math.sqrt(2 * STEP * y.reduce((s, v) => s + v * v, 0));
    return { e, odd, f: y.map(v => v / l) };
  };
  const s = make(false, free(0), 0), p = make(true, -10, 20);
  // the split-off part: outside the split radius nothing is left, inside it is the difference to a parabola with the same value and slope
  const at = Math.round(SPLIT / STEP), slope = (s.f[at + 1] - s.f[at - 1]) / 2 / STEP, B = -slope / (2 * at * STEP), C = s.f[at] + B * (at * STEP) ** 2;
  const z = s.f.map((v, i) => i <= at ? v - (C - B * (i * STEP) ** 2) : 0), l = Math.sqrt(2 * STEP * z.reduce((t, v) => t + v * v, 0));
  return { s, z: { odd: false, f: z.map(v => v / l) }, p };
})();
const valueOf = (o, x) => { const r = Math.abs(x) / STEP, i = Math.floor(r); if (i >= o.f.length - 1) return 0; const v = o.f[i] + (r - i) * (o.f[i + 1] - o.f[i]); return o.odd && x < 0 ? -v : v; };
export const SETS = { sz: ['s'], szp: ['s', 'p'], dz: ['s', 'z'], dzp: ['s', 'z', 'p'] };

/** Integrals between an orbital here and one that sits R cells further, on the fine grid: overlap and energy. */
const TABLE = (() => {
  const t = {}, reach = Math.ceil(2 * RC / A);
  for (const a in ORBITALS) for (const b in ORBITALS) for (let R = -reach; R <= reach; R++) {
    let s = 0, h = 0;
    for (let x = -RC; x <= RC; x += STEP) {
      const fa = valueOf(ORBITALS[a], x), y = x - R * A;
      if (Math.abs(y) > RC + STEP) continue;
      const fb = valueOf(ORBITALS[b], y);
      s += fa * fb;
      h += potential(x) * fa * fb + T * (valueOf(ORBITALS[a], x + STEP) - fa) * (valueOf(ORBITALS[b], y + STEP) - fb) / STEP ** 2;
    }
    t[a + b + R] = [s * STEP, h * STEP];
  }
  return { t, reach };
})();
/** Hopping and overlap between two orbitals R cells apart. */
export const integral = (a, b, R) => TABLE.t[a + b + R];

/** Atomic orbitals: a small matrix, but with overlaps, so H c = E S c. */
export function orbitals(k, set, { shift = 0 } = {}) {
  const names = SETS[set], n = names.length, H = [], S = [];
  names.forEach((a, i) => names.forEach((b, j) => {
    // s with s is real, s with p is imaginary; an extra factor i on every p makes the whole matrix real
    const mixed = ORBITALS[a].odd !== ORBITALS[b].odd, sign = ORBITALS[a].odd ? 1 : -1;
    let s = 0, h = 0;
    for (let R = -TABLE.reach; R <= TABLE.reach; R++) {
      const [sr, hr] = integral(a, b, R), w = mixed ? sign * Math.sin(k * A * R) : Math.cos(k * A * R);
      s += w * sr; h += w * hr;
    }
    H[i * n + j] = h; S[i * n + j] = s;
  }));
  const L = new Float64Array(n * n);              // S = L Lᵀ turns it into an ordinary eigenvalue problem
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = S[i * n + j];
    for (let q = 0; q < j; q++) s -= L[i * n + q] * L[j * n + q];
    L[i * n + j] = i === j ? Math.sqrt(s) : s / L[j * n + j];
  }
  const forward = m => { const o = Float64Array.from(m); for (let c = 0; c < n; c++) for (let i = 0; i < n; i++) { for (let q = 0; q < i; q++) o[i * n + c] -= L[i * n + q] * o[q * n + c]; o[i * n + c] /= L[i * n + i]; } return o; };
  const flip = m => m.map((_, i) => m[(i % n) * n + Math.floor(i / n)]);
  const M = forward(flip(forward(H)));
  const e = eigenvalues(Float64Array.from(M), n);
  return {
    size: n, names, e, H, S,
    state(band) {
      const c = vectorOf(M, n, e[band]);
      for (let i = n - 1; i >= 0; i--) { for (let q = i + 1; q < n; q++) c[i] -= L[q * n + i] * c[q]; c[i] /= L[i * n + i]; }
      /** Orbital i of the atom in cell R, with its weight and phase. */
      const part = (i, R, x) => {
        const o = ORBITALS[names[i]], f = c[i] * valueOf(o, x - shift - R * A), p = k * A * R;
        return o.odd ? [-f * Math.sin(p), f * Math.cos(p)] : [f * Math.cos(p), f * Math.sin(p)];
      };
      const at = x => {
        const o = [0, 0], here = Math.round((x - shift) / A);
        for (let R = here - 2; R <= here + 2; R++) names.forEach((_, i) => { const q = part(i, R, x); o[0] += q[0]; o[1] += q[1]; });
        return o;
      };
      return { stored: names.map((a, i) => [a, c[i]]), at, part };
    }
  };
}

/** The reference: so many plane waves that more of them change nothing. */
export const exact = (k, opts) => planeWaves(k, 4000, opts);

/** Phases of the neighbours of a carbon atom in graphene: nearest, second, third. k in units of the reciprocal vectors. */
export function neighbours([p, q]) {
  const e = t => [Math.cos(2 * Math.PI * t), Math.sin(2 * Math.PI * t)], sum = a => a.reduce(([x, y], [u, v]) => [x + u, y + v], [0, 0]);
  return { f1: sum([e(0), e(p), e(-q)]), f2: 2 * (Math.cos(2 * Math.PI * p) + Math.cos(2 * Math.PI * q) + Math.cos(2 * Math.PI * (p + q))), f3: sum([e(p - q), e(p + q), e(-p - q)]) };
}
/** Energies of the two π bands from hopping to three rings of neighbours, measured from K. */
export function piBands(k, [t1, t2 = 0, t3 = 0]) {
  const { f1, f2, f3 } = neighbours(k), mix = Math.hypot(t1 * f1[0] + t3 * f3[0], t1 * f1[1] + t3 * f3[1]);
  return [t2 * (f2 + 3) - mix, t2 * (f2 + 3) + mix];
}
