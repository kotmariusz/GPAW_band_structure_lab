// The optimisers of ASE, rewritten in JavaScript in December 2026. ASE: Copyright 2008, 2009 CAMd and the ASE developers,
// LGPL 2.1 or later. This version: GPL 3.0 or later, which section 3 of the LGPL allows. See LICENSE.
//
// The optimisers of ASE on an energy surface with two coordinates: same formulas, same default settings.
// Pure functions. The tests compare every step with ASE.
//
// A surface is a function (x, y) -> [energy in eV, dE/dx, dE/dy in eV/Å].
// Every optimiser is a generator that yields after each step: {x}, and what it has learned: H (a curvature matrix) or model (points of a Gaussian process).
// The surface counts its own calls.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const norm = a => Math.hypot(a[0], a[1]);
const add = (a, b, s = 1) => [a[0] + s * b[0], a[1] + s * b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const limit = (d, most) => { const l = norm(d); return l >= most ? mul(d, most / l) : d; };

/** Eigenvalues and eigenvectors of [[a, b], [b, d]]. */
export function eig2([[a, b], [, d]]) {
  const m = (a + d) / 2, r = Math.hypot((a - d) / 2, b), t = Math.atan2(2 * b, a - d) / 2;
  return [[m + r, [Math.cos(t), Math.sin(t)]], [m - r, [-Math.sin(t), Math.cos(t)]]];
}

/** Follow the force. ASE has no such optimiser, because it needs far too many steps. */
function* descent(f, x, { alpha = 70, maxstep = .2 }) {
  for (;;) {
    const [, ...g] = f(x);
    x = add(x, limit(mul(g, -1 / alpha), maxstep));
    yield { x };
  }
}

/** Broyden, Fletcher, Goldfarb and Shanno: a curvature matrix H, corrected after every step. */
function* bfgs(f, x, { alpha = 70, maxstep = .2 }) {
  let H = [[alpha, 0], [0, alpha]], x0, g0;
  for (;;) {
    const [, ...g] = f(x);
    if (x0) {
      const s = add(x, x0, -1), y = add(g, g0, -1), Hs = [dot(H[0], s), dot(H[1], s)], a = dot(s, y), b = dot(s, Hs);
      if (Math.max(Math.abs(s[0]), Math.abs(s[1])) >= 1e-7) H = H.map((r, i) => r.map((h, j) => h + y[i] * y[j] / a - Hs[i] * Hs[j] / b));
    }
    [x0, g0] = [x, g];
    let d = [0, 0];
    for (const [w, v] of eig2(H)) d = add(d, v, -dot(g, v) / Math.abs(w));
    x = add(x, limit(d, maxstep));
    yield { x, H };
  }
}

/** The same without a matrix: the step is rebuilt from the list of earlier steps. */
function* lbfgs(f, x, { alpha = 70, maxstep = .2, memory = 100 }) {
  const past = [];
  let x0, g0;
  for (;;) {
    const [, ...g] = f(x);
    if (x0) {
      const s = add(x, x0, -1), y = add(g, g0, -1);
      past.push({ s, y, r: 1 / dot(y, s) });
      if (past.length > memory) past.shift();
    }
    [x0, g0] = [x, g];
    let q = g;
    const a = [];
    for (let i = past.length - 1; i >= 0; i--) { a[i] = past[i].r * dot(past[i].s, q); q = add(q, past[i].y, -a[i]); }
    q = mul(q, 1 / alpha);
    for (let i = 0; i < past.length; i++) q = add(q, past[i].s, a[i] - past[i].r * dot(past[i].y, q));
    x = add(x, limit(mul(q, -1), maxstep));
    yield { x };
  }
}

/** A step length t along p that lowers the energy enough and flattens the slope enough (strong Wolfe conditions). ASE's LineSearch. */
function lineSearch(phi, x, p, f0, g0, { maxstep = .2, c1 = .23, c2 = .46, stpmax = 50, stpmin = 1e-8 }) {
  const size = norm(p), upper = 4, lower = 1.1, xtol = 1e-14;
  let old = 0, bracket = false, stage = 1, skip = false;
  const cap = t => { const d = t - old, l = size * Math.abs(d); return old + (l >= maxstep ? d * maxstep / l : d); };
  if (g0 >= 0) return { fail: 'uphill' };
  const test = c1 * g0;
  let width = stpmax - stpmin, width1 = 2 * width, stx = 0, fx = f0, gx = g0, sty = 0, fy = f0, gy = g0, lo = 0, hi = 1 + upper, stp = cap(1);
  for (let n = 0; n < 60; n++) {
    const [f, g] = phi(stp);
    old = stp;
    if (skip) return { stp, f, skip };
    const ftest = f0 + stp * test;
    if (stage === 1 && f < ftest && g >= 0) stage = 2;
    if (f <= ftest && Math.abs(g) <= c2 * -g0) return { stp, f, skip };
    if (bracket && (stp <= lo || stp >= hi || hi - lo <= xtol * hi) || (stp === stpmax && f <= ftest && g <= test) || (stp === stpmin && (f > ftest || g >= test))) return { stp, f, skip, stuck: true };
    // a new guess from a cubic or a straight line through the last two points
    const sign = g * (gx / Math.abs(gx)), d = stp - stx;
    let next;
    const cubic = (fa, ga, fb, gb, step, floor) => {
      const th = 3 * (fa - fb) / step + ga + gb, s = Math.max(Math.abs(th), Math.abs(ga), Math.abs(gb)), q = (th / s) ** 2 - (ga / s) * (gb / s);
      return [th, s * Math.sqrt(floor ? Math.max(0, q) : q)];
    };
    if (f > fx) {
      let [th, ga] = cubic(fx, gx, f, g, d);
      if (stp < stx) ga = -ga;
      const c = stx + (ga - gx + th) / (ga - gx + ga + g) * d, q = stx + gx / ((fx - f) / d + gx) / 2 * d;
      next = Math.abs(c - stx) < Math.abs(q - stx) ? c : c + (q - c) / 2;
      bracket = true;
    } else if (sign < 0) {
      let [th, ga] = cubic(fx, gx, f, g, d);
      if (stp > stx) ga = -ga;
      const c = stp - (ga - g + th) / (ga - g + ga + gx) * d, q = stp - g / (g - gx) * d;
      next = Math.abs(c - stp) > Math.abs(q - stp) ? c : q;
      bracket = true;
    } else if (Math.abs(g) < Math.abs(gx)) {
      let [th, ga] = cubic(fx, gx, f, g, d, true);
      if (stp > stx) ga = -ga;
      const r = (ga - g + th) / (ga + (gx - g) + ga);
      const c = r < 0 && ga !== 0 ? stp - r * d : stp > stx ? hi : lo, q = stp - g / (g - gx) * d;
      if (bracket) {
        next = Math.abs(c - stp) < Math.abs(q - stp) ? c : q;
        next = stp > stx ? Math.min(stp + .66 * (sty - stp), next) : Math.max(stp + .66 * (sty - stp), next);
      } else next = Math.max(lo, Math.min(hi, Math.abs(c - stp) > Math.abs(q - stp) ? c : q));
    } else if (bracket) {
      const e = sty - stp;
      let [th, ga] = cubic(f, gy, fy, g, e);
      if (stp > sty) ga = -ga;
      next = stp + (ga - g + th) / (ga - g + ga + gy) * e;
    } else next = stp > stx ? hi : lo;
    if (f > fx) [sty, fy, gy] = [stp, f, g];
    else {
      if (sign < 0) [sty, fy, gy] = [stx, fx, gx];
      [stx, fx, gx] = [stp, f, g];
    }
    stp = cap(next);
    if (bracket) {
      if (Math.abs(sty - stx) >= .66 * width1) stp = stx + .5 * (sty - stx);
      width1 = width; width = Math.abs(sty - stx);
      lo = Math.min(stx, sty); hi = Math.max(stx, sty);
    } else { lo = stp + lower * (stp - stx); hi = stp + upper * (stp - stx); }
    stp = Math.min(stpmax, Math.max(stpmin, stp));
    if (stx === stp && stp === stpmax && lo > stpmax) skip = true;
    if ((bracket && stp < lo) || stp >= hi || (bracket && hi - lo < xtol * hi)) stp = stx;
  }
  return { fail: 'no step found' };
}

/** BFGS for the direction, a line search for the length. In ASE: BFGSLineSearch, also called QuasiNewton. */
function* bfgsLine(f, x, { alpha = 10, maxstep = .2 }) {
  let H = [[1, 0], [0, 1]], x0, g0, p, last;
  for (;;) {
    const [e, ...grad] = f(x), g = mul(grad, 1 / alpha);
    if (x0 && last.stp > 0 && Math.abs(dot(g, p)) < Math.abs(dot(g0, p)) && !last.skip) {
      const s = add(x, x0, -1), y = add(g, g0, -1), r = 1 / dot(y, s);
      const A = [[1 - s[0] * y[0] * r, -s[0] * y[1] * r], [-s[1] * y[0] * r, 1 - s[1] * y[1] * r]];
      const AH = A.map(a => [a[0] * H[0][0] + a[1] * H[1][0], a[0] * H[0][1] + a[1] * H[1][1]]);
      H = AH.map((a, i) => [0, 1].map(j => a[0] * A[j][0] + a[1] * A[j][1] + r * s[i] * s[j]));
    }
    p = [-dot(H[0], g), -dot(H[1], g)];
    const size = norm(p);
    if (size <= 1e-5) p = mul(p, 1e-5 / size);
    const phi = t => { const [e1, ...g1] = f(add(x, p, t)); return [e1 / alpha, dot(g1, p) / alpha]; };
    last = lineSearch(phi, x, p, e / alpha, dot(g, p), { maxstep });
    if (last.fail || !Number.isFinite(last.stp)) return 'The line search found no step that lowers the energy.';
    [x0, g0] = [x, g];
    x = add(x, p, last.stp);
    yield { x };
  }
}

/** Fast inertial relaxation engine: a ball that rolls downhill and stops when it starts to climb. */
function* fire(f, x, { dt = .1, maxstep = .2, dtmax = 1, wait = 5 }) {
  let v = null, a = .1, n = 0;
  for (;;) {
    const [, gx, gy] = f(x), F = [-gx, -gy];
    if (!v) v = [0, 0];
    else if (dot(F, v) > 0) {
      v = add(mul(v, 1 - a), F, a / norm(F) * norm(v));
      if (n > wait) { dt = Math.min(dt * 1.1, dtmax); a *= .99; }
      n++;
    } else { v = [0, 0]; a = .1; dt *= .5; n = 0; }
    v = add(v, F, dt);
    let d = mul(v, dt);
    if (norm(d) > maxstep) d = mul(d, maxstep / norm(d));
    x = add(x, d);
    yield { x };
  }
}

/** Molecular dynamics without the energy: only the velocity along the force survives. */
function* mdmin(f, x, { dt = .2, maxstep = .2 }) {
  let v = null;
  for (;;) {
    const [, gx, gy] = f(x), F = [-gx, -gy];
    if (!v) v = [0, 0];
    else {
      v = add(v, F, dt / 2);
      const vf = dot(v, F);
      v = vf < 0 ? [0, 0] : mul(F, vf / dot(F, F));
    }
    v = add(v, F, dt / 2);
    const d = mul(v, dt);
    x = add(x, mul(d, Math.min(1, maxstep / (1e-6 + norm(d)))));
    yield { x };
  }
}

/** Gaussian process: a smooth surface through all energies and forces so far. */
export function process(pts, { scale = .4, noise = .001, weight = 1 } = {}) {
  const n = pts.length, D = 3, N = n * D, l2 = scale * scale, prior = Math.max(...pts.map(p => p.e));
  const block = (a, b) => {                       // covariance of energy and slopes at a with those at b
    const d = [a[0] - b[0], a[1] - b[1]], k = weight ** 2 * Math.exp(-dot(d, d) / 2 / l2);
    return [[k, k * d[0] / l2, k * d[1] / l2], ...[0, 1].map(i => [-k * d[i] / l2, ...[0, 1].map(j => k * ((i === j ? 1 : 0) - d[i] * d[j] / l2) / l2)])];
  };
  const K = Array.from({ length: N }, () => new Float64Array(N));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) block(pts[i].x, pts[j].x).forEach((r, a) => r.forEach((v, b) => { K[i * D + a][j * D + b] = v; }));
  for (let i = 0; i < N; i++) K[i][i] += (noise * (i % D ? 1 : scale)) ** 2;
  const w = pts.flatMap(p => [p.e - prior, ...p.g]);
  for (let i = 0; i < N; i++) {                   // Cholesky: K = L Lᵀ, in place
    for (let j = 0; j <= i; j++) {
      let s = K[i][j];
      for (let k = 0; k < j; k++) s -= K[i][k] * K[j][k];
      K[i][j] = i === j ? Math.sqrt(s) : s / K[j][j];
    }
  }
  for (let i = 0; i < N; i++) { for (let k = 0; k < i; k++) w[i] -= K[i][k] * w[k]; w[i] /= K[i][i]; }
  for (let i = N - 1; i >= 0; i--) { for (let k = i + 1; k < N; k++) w[i] -= K[k][i] * w[k]; w[i] /= K[i][i]; }
  return x => {
    const out = [prior, 0, 0];
    pts.forEach((p, i) => block(x, p.x).forEach((r, a) => { out[a] += r[0] * w[i * D] + r[1] * w[i * D + 1] + r[2] * w[i * D + 2]; }));
    return out;
  };
}

/** The lowest point of a model surface near x. */
function bottom(model, x) {
  let H = [[1, 0], [0, 1]], [e, ...g] = model(x);
  for (let n = 0; n < 300 && norm(g) > 1e-7; n++) {
    let p = [-dot(H[0], g), -dot(H[1], g)];
    if (n === 0) p = mul(p, Math.min(1, 1 / norm(p)));           // the first step of SciPy's L-BFGS-B is no longer than 1
    if (dot(p, g) >= 0) { H = [[1, 0], [0, 1]]; p = mul(g, -1); }
    let t = 1, x1, e1, g1;
    for (let i = 0; i < 40; i++, t /= 2) {
      x1 = add(x, p, t); [e1, ...g1] = model(x1);
      if (e1 <= e + 1e-4 * t * dot(g, p)) break;
    }
    if (!(e1 < e)) break;
    const s = add(x1, x, -1), y = add(g1, g, -1), sy = dot(s, y);
    if (sy > 1e-14) {
      const r = 1 / sy, A = [[1 - s[0] * y[0] * r, -s[0] * y[1] * r], [-s[1] * y[0] * r, 1 - s[1] * y[1] * r]];
      const AH = A.map(a => [a[0] * H[0][0] + a[1] * H[1][0], a[0] * H[0][1] + a[1] * H[1][1]]);
      H = AH.map((a, i) => [0, 1].map(j => a[0] * A[j][0] + a[1] * A[j][1] + r * s[i] * s[j]));
    }
    [x, e, g] = [x1, e1, g1];
  }
  return x;
}

/** GPMin: fit a Gaussian process to everything seen so far, go to its lowest point, look there, repeat. */
function* gpmin(f, x, { scale = .4, noise = .001 }) {
  const pts = [];
  const look = q => { const [e, ...g] = f(q); return { x: q, e, g }; };
  let here = look(x);
  for (;;) {
    pts.push(here);
    let next = look(bottom(process(pts, { scale, noise }), here.x)), n = 0;
    while (next.e >= here.e) {                    // the model was wrong: it learns this point and tries again
      pts.push(next);
      next = look(bottom(process(pts, { scale, noise }), here.x));
      if (norm(next.g) < f.fmax) break;
      if (++n === 30) return 'GPMin found no lower point in 30 tries.';
    }
    here = next;
    yield { x: here.x, model: [...pts] };
  }
}

export const OPTIMISERS = { descent, BFGS: bfgs, LBFGS: lbfgs, BFGSLineSearch: bfgsLine, GPMin: gpmin, FIRE: fire, MDMin: mdmin };

/**
 * Runs one optimiser. Returns the points it stopped at (with what it had learned by then), every point where it asked for a force, and how it ended.
 * opts: fmax, most (force calls), noise (eV/Å: random error of each force, the same for every run), and the settings above.
 */
export function run(name, surface, start, { fmax = .01, most = 400, noise = 0, ...opts } = {}) {
  const calls = [], seen = new Map();
  let seed = 12345;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const f = x => {
    const key = x[0] + ',' + x[1];
    if (seen.has(key)) return seen.get(key);
    let [e, gx, gy] = surface(x[0], x[1]);
    if (noise) { gx += noise * (2 * rnd() - 1); gy += noise * (2 * rnd() - 1); }
    const out = [e, gx, gy];
    seen.set(key, out);
    calls.push({ x: x[0], y: x[1], e, f: Math.hypot(gx, gy) });
    if (calls.length > most) throw STOP;
    return out;
  };
  f.fmax = fmax;
  const path = [{ x: start[0], y: start[1], n: 0 }];
  let status = 'too many steps';
  try {
    if (norm(f(start).slice(1)) < fmax) return { path, calls, status: 'converged' };
    const steps = OPTIMISERS[name](f, start, opts);
    for (let n = 0; n < most; n++) {
      const { value, done } = steps.next();
      if (done) { status = value; break; }
      if (!value.x.every(Number.isFinite)) { status = 'lost'; break; }
      const [, ...g] = f(value.x);
      path.push({ x: value.x[0], y: value.x[1], n: calls.length - 1, H: value.H, model: value.model });
      if (norm(g) < fmax) { status = 'converged'; break; }
    }
  } catch (e) { if (e !== STOP) throw e; }
  return { path, calls, status };
}
const STOP = { stop: true };

/** Model surfaces. Lengths in Å, energies in eV. k and k2 are the curvatures of the two springs. */
export const SURFACES = {
  valley(x, y) {                                  // a stiff bond (Morse) along u and a weak one along v, turned by 30°
    const c = Math.sqrt(3) / 2, s = .5, u = c * x + s * y, v = -s * x + c * y, D = 2, a = 2.5, q = Math.exp(-a * u);
    const du = 2 * D * a * q * (1 - q), dv = 1.2 * v + .4 * v ** 3;
    return [D * (1 - q) ** 2 + .6 * v * v + .1 * v ** 4, c * du - s * dv, s * du + c * dv];
  },
  bend(x, y) {                                    // Rosenbrock's curved valley, scaled to bonds of atoms
    const d = y - x * x;
    return [.4 * (1 - x) ** 2 + 8 * d * d, -.8 * (1 - x) - 32 * x * d, 16 * d];
  },
  twins(x, y) {                                   // Müller and Brown's surface with three minima, divided by 100
    let e = 0, gx = 0, gy = 0;
    for (const [A, a, b, c, x0, y0] of [[-2, -1, 0, -10, 1, 0], [-1, -1, 0, -10, 0, .5], [-1.7, -6.5, 11, -6.5, -.5, 1.5], [.15, .7, .6, .7, -1, 1]]) {
      const p = x - x0, q = y - y0, t = A * Math.exp(a * p * p + b * p * q + c * q * q);
      e += t; gx += t * (2 * a * p + b * q); gy += t * (b * p + 2 * c * q);
    }
    return [e, gx, gy];
  }
};
