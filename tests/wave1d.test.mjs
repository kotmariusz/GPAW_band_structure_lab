// The row of atoms on the page "Modes": do the three kinds of basis behave as the text says?
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { A, T, STENCIL, planeWaves, grid, orbitals, exact, neighbours, piBands } from '../js/wave1d.js';
const ks = [0, .13, .5, .81, 1].map(x => x * Math.PI / A), near = (a, b, tol, tag) => assert.ok(Math.abs(a - b) < tol, `${tag}: ${a} and ${b}`);

test('plane waves: more of them never raise an energy, and none lies below the exact one', () => {
  for (const k of ks) {
    const best = exact(k).e;
    let last = [Infinity, Infinity, Infinity];
    for (const cut of [40, 60, 100, 150, 250, 400, 800]) {
      const e = [...planeWaves(k, cut).e.slice(0, 3)];
      e.forEach((v, i) => { assert.ok(v <= last[i] + 1e-9, `band ${i} rises at ${cut} eV`); assert.ok(v >= best[i] - 1e-7, `band ${i} is too low at ${cut} eV`); last[i] = v; });
      while (e.length < 3) e.push(Infinity);
      last = e;
    }
    near(last[0], best[0], 1e-6, 'lowest band at 800 eV');
  }
});

test('orbitals: the energies lie above the exact ones, and a larger set lowers them', () => {
  for (const k of ks) {
    const best = exact(k).e, e = Object.fromEntries(['sz', 'szp', 'dz', 'dzp'].map(s => [s, orbitals(k, s).e]));
    for (const s in e) e[s].forEach((v, i) => assert.ok(v >= best[i] - 1e-4, `${s}, band ${i}, k = ${k}: ${v} below ${best[i]}`));
    assert.ok(e.szp[0] <= e.sz[0] + 1e-9 && e.dz[0] <= e.sz[0] + 1e-9 && e.dzp[0] <= Math.min(e.szp[0], e.dz[0]) + 1e-9);
  }
});

test('grid: with 1, 2 and 3 neighbours the error of the second derivative falls like h², h⁴ and h⁶', () => {
  const kinetic = (k, h, n) => -(STENCIL[n][0] + 2 * STENCIL[n].slice(1).reduce((s, w, i) => s + w * Math.cos(k * h * (i + 1)), 0)) / h ** 2;
  for (const n of [1, 2, 3]) {
    const error = h => Math.abs(kinetic(5, h, n) - 25);
    near(Math.log2(error(.1) / error(.05)), 2 * n, .12, `${n} neighbours`);
  }
  near(kinetic(5, .2, 1), 22.98, .005, 'the number on the page for one neighbour');
  near(kinetic(5, .2, 3), 24.96, .005, 'the number on the page for three neighbours');
  near(T * (Math.PI / .2) ** 2, 940, .5, 'energy of the shortest wave for h = 0.2 Å');
});

test('grid: a finer grid ends at the energies of the plane waves', () => {
  for (const k of ks) grid(k, 40).e.slice(0, 3).forEach((v, i) => near(v, exact(k).e[i], .004, `band ${i} at k = ${k}`));
});

test('sliding the atoms changes nothing for plane waves and orbitals, but it does on a coarse grid', () => {
  const k = .5 * Math.PI / A, spread = f => { const e = [0, .1, .2, .3, .4, .5, .6].map(f); return Math.max(...e) - Math.min(...e); };
  assert.ok(spread(s => planeWaves(k, 60, { shift: s }).e[0]) < 1e-9);
  assert.ok(spread(s => orbitals(k, 'dzp', { shift: s }).e[0]) < 1e-9);
  const box = [4, 5, 6].map(n => spread(s => grid(k, n, { shift: s * A / n / .6 }).e[0]));
  assert.ok(box[0] > .1 && box[0] > 5 * box[1] && box[1] > 5 * box[2], `egg box: ${box}`);
});

test('every state holds one electron per cell', () => {
  const k = .3 * Math.PI / A, n = 600, whole = f => { let s = 0; for (let i = 0; i < n; i++) { const [a, b] = f((i + .5) * A / n); s += (a * a + b * b) * A / n; } return s; };
  for (const b of [0, 1]) {
    near(whole(planeWaves(k, 100).state(b).at), 1, 1e-6, 'plane waves');
    near(whole(orbitals(k, 'dzp').state(b).at), 1, 2e-3, 'orbitals');
    const g = grid(k, 12), s = g.state(b).stored.reduce((t, [, [re, im]]) => t + (re * re + im * im) * g.h, 0);
    near(s, 1, 1e-9, 'grid');
  }
});

test('graphene from two orbitals: the bands meet at K, and the numbers of the page follow from the hopping in the data', () => {
  const { o1: t1, o2: t2, o3: t3 } = JSON.parse(readFileSync(new URL('../data/modes.json', import.meta.url))).graphene, at = k => piBands(k, [t1, t2, t3]);
  for (const v of at([1 / 3, 1 / 3])) near(v, 0, 1e-9, 'energy at K');
  near(at([0, 0])[1] - at([0, 0])[0], 6 * Math.abs(t1 + t3), 1e-9, 'distance at Γ');
  near(6 * Math.abs(t1 + t3), 18, .06, 'the number of the page');
  near(piBands([.5, 0], [t1])[1], Math.abs(t1), 1e-9, 'nearest neighbours only, at M');
  const { f1, f2, f3 } = neighbours([0, 0]);
  assert.deepEqual([f1[0], f2, f3[0]], [3, 6, 3]);
});
