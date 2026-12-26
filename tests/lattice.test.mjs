import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/lattice.js';
const h = Math.sqrt(3) / 2;
const cells = {
  sc: [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], 6, 48],
  fcc: [[[0, .5, .5], [.5, 0, .5], [.5, .5, 0]], 14, 48],
  bcc: [[[-.5, .5, .5], [.5, -.5, .5], [.5, .5, -.5]], 12, 48],
  hex: [[[1, 0, 0], [-.5, h, 0], [0, 0, 3.9]], 8, 24]
};
for (const [k, [cell, nf, nops]] of Object.entries(cells)) test(k, () => {
  const rec = L.reciprocal(cell), bz = L.brillouinZone(rec);
  assert.equal(bz.faces.length, nf);
  assert.ok(Math.abs(L.zoneVolume(bz) / Math.abs(L.volume(rec)) - 1) < 1e-9, 'volume of the zone = volume of the reciprocal cell');
  assert.equal(L.pointGroup(cell).length, nops);
  const V = new Set(bz.edges.flat().map(p => p.map(x => x.toFixed(5).replace('-0.00000', '0.00000')).join())).size;
  assert.equal(V - bz.edges.length + bz.faces.length, 2, 'Euler');
});
test('hexagonal 2D zone and stars', () => {
  const cell = cells.hex[0], rec = L.reciprocal(cell), bz = L.brillouinZone(rec, true);
  assert.equal(bz.faces[0].pts.length, 6);
  const area = L.norm(L.cross(rec[0], rec[1]));
  assert.ok(Math.abs(L.zoneVolume(bz) / area - 1) < 1e-9);
  const ops = L.pointGroup(cell, true);
  assert.equal(L.star([1 / 3, 1 / 3, 0], cell, rec, ops).length, 6);
  assert.equal(L.star([.5, 0, 0], cell, rec, ops).length, 6);
  assert.equal(L.star([0, 0, 0], cell, rec, ops).length, 1);
  // K sits on a corner
  const K = L.toCart([1 / 3, 1 / 3, 0], rec);
  assert.ok(bz.faces[0].pts.some(p => L.norm(L.sub(p, K)) < 1e-9));
});
test('fcc stars and wedge', () => {
  const cell = cells.fcc[0], rec = L.reciprocal(cell), ops = L.pointGroup(cell);
  const sp = { X: [.5, 0, .5], L: [.5, .5, .5], W: [.5, .25, .75], K: [.375, .375, .75], U: [.625, .25, .625], G: [0, 0, 0] };
  assert.deepEqual(['X', 'L', 'W', 'K', 'U'].map(p => L.star(sp[p], cell, rec, ops).length), [6, 8, 24, 12, 24]);
  const w = L.hull(Object.values(sp).map(k => L.toCart(k, rec)));
  let v = 0;
  for (const f of w) for (let i = 1; i + 1 < f.pts.length; i++)
    v += L.dot(f.pts[0], L.cross(f.pts[i], f.pts[i + 1])) / 6;
  assert.ok(Math.abs(Math.abs(v) * 48 / Math.abs(L.volume(rec)) - 1) < 1e-9, 'wedge is 1/48 of the zone');
});
test('onMesh', () => {
  assert.equal(L.onMesh([1 / 3, 1 / 3, 0], [9, 9, 1]), true);
  assert.equal(L.onMesh([1 / 3, 1 / 3, 0], [8, 8, 1]), false);
});
