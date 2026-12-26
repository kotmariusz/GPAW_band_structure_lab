// The mesh lab: number of k-points after symmetry against GPAW, and the search for a mesh with chosen points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pointGroup } from '../js/lattice.js';
import { plan, isOn, copies, countUnique, meshCode } from '../js/mesh.js';

const read = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const mats = read('materials'), data = read('convergence');
const setup = (id, dim, labels) => {
  const mat = mats.find(m => m.id === id), ops = pointGroup(mat.cell, dim === 2);
  return { ops, dim, stars: Object.fromEntries(labels.map(l => [l, copies(l === 'G' ? [0, 0, 0] : mat.special[l], ops)])) };
};
const C = setup('graphene', 2, ['G', 'K', 'M']), Si = setup('si', 3, ['G', 'X', 'L']);

test('symmetry leaves as many k-points as in GPAW', () => {
  for (const r of data.graphene) assert.equal(countUnique(r.n, [0, 0, 0], C.ops, 2), r.nibz, `graphene ${r.n}`);
  for (const [n, nibz] of data.mesh.graphene.nogamma) assert.equal(countUnique(n, [.5, .5, .5], C.ops, 2), nibz, `graphene ${n}, half a step`);
  for (const [n, nibz] of data.mesh.graphene.K) assert.equal(countUnique(n, plan(n, C.stars, { G: null, K: true, M: null }, 2).shift, C.ops, 2), nibz, `graphene ${n}, on K`);
  for (const [n, nibz] of data.mesh.si.gamma) assert.equal(countUnique(n, [0, 0, 0], Si.ops, 3), nibz, `silicon ${n}`);
  for (const [n, nibz] of data.mesh.si.nogamma) assert.equal(countUnique(n, [.5, .5, .5], Si.ops, 3), nibz, `silicon ${n}, half a step`);
});

test('stars have the right number of copies', () => {
  assert.deepEqual([C.stars.G.length, C.stars.K.length, C.stars.M.length], [1, 2, 3]);
  assert.deepEqual([Si.stars.G.length, Si.stars.X.length, Si.stars.L.length], [1, 3, 4]);
});

test('the search finds a mesh exactly when one exists', () => {
  for (let n = 1; n <= 24; n++) {
    assert.equal(plan(n, C.stars, { G: true, K: true, M: null }, 2).ok, n % 3 === 0);
    assert.equal(plan(n, C.stars, { G: true, K: null, M: true }, 2).ok, n % 2 === 0);
    assert.equal(plan(n, C.stars, { G: true, K: true, M: true }, 2).ok, n % 6 === 0);
    assert.equal(plan(n, C.stars, { G: false, K: true, M: true }, 2).ok, false);
    assert.equal(plan(n, C.stars, { G: null, K: true, M: null }, 2).ok, true);
    assert.equal(plan(n, C.stars, { G: false, K: true, M: null }, 2).ok, n % 3 !== 0);
  }
  for (let n = 1; n <= 9; n++) {
    assert.equal(plan(n, Si.stars, { G: true, X: true, L: true }, 3).ok, n % 2 === 0);
    assert.equal(plan(n, Si.stars, { G: false, X: null, L: true }, 3).ok, n % 2 === 1);
    assert.equal(plan(n, Si.stars, { G: false, X: null, L: null }, 3).ok, true);
  }
});

test('the code moves the mesh onto the point', () => {
  const p = plan(8, C.stars, { G: null, K: true, M: null }, 2), code = meshCode(8, p, 2).map(l => l.s).join('\n');
  assert.match(code, /grid - grid\[0\] \+ \[1\/3, 1\/3, 0\]/);
  assert.ok(isOn(p.k, 8, p.shift, 2));
  assert.match(meshCode(5, plan(5, Si.stars, { G: false, X: null, L: null }, 3), 3)[0].s, /'size': \(5, 5, 5\), 'gamma': False/);
});
