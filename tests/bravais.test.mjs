// The lattice library against ASE: cells, variants, paths and special points, and the standard form of any cell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LATTICES, lattice, describe, splitPath, shortPair, defaultsOf } from '../js/bravais.js';
import { reciprocal, brillouinZone, zoneVolume, volume, toCart, toFrac, inZone, reduceCell, dot, norm } from '../js/lattice.js';
const ref = JSON.parse(readFileSync(new URL('./ase_lattices.json', import.meta.url)));
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) < eps, `${msg}: ${a} and ${b}`);

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Any position of the sliders. */
function anywhere(l) {
  const p = Object.fromEntries(Object.entries(l.params).map(([k, [, lo, hi]]) => [k, +(lo + random() * (hi - lo)).toFixed(k.length > 1 ? 1 : 2)]));
  if (l.limit) for (const k of ['alpha', 'beta', 'gamma']) p[k] = l.limit(p, k);
  return p;
}
/** Names of the points on the path that lie outside the zone. ASE calls a lattice ORCF3 a little before the zone has that shape. */
function outside(d, planar) {
  const rec = reciprocal(d.cell), bz = brillouinZone(rec, !!planar);
  return [...new Set(splitPath(d.path))].filter(l => l !== ',' && !inZone(toCart(d.points[l], rec), bz, d.variant === 'ORCF3' ? 4e-3 : 1e-5));
}

test('cells, variants, paths and points agree with ASE', () => {
  for (const r of ref) {
    const l = lattice(r.id), variant = l.variant?.(r.p) ?? l.id, [path, table] = l.variants[variant], points = table(r.p), tag = r.id + ' ' + JSON.stringify(r.p);
    assert.equal(variant, r.variant, tag);
    assert.equal(path, r.path, tag);
    assert.deepEqual(Object.keys(points).sort(), Object.keys(r.points).sort(), tag);
    for (const k in r.points) r.points[k].forEach((x, i) => near(points[k][i], x, 1e-9, `${tag} ${k}`));
    l.cell(r.p).slice(0, l.planar ? 2 : 3).forEach((v, i) => v.forEach((x, j) => near(x, r.cell[i][j], 1e-9, `${tag} cell`)));
  }
});

test('every zone has the volume of the reciprocal cell', () => {
  for (const r of ref) {
    const l = lattice(r.id), rec = reciprocal(l.cell(r.p)), bz = brillouinZone(rec, !!l.planar);
    const want = l.planar ? Math.abs(rec[0][0] * rec[1][1] - rec[0][1] * rec[1][0]) : Math.abs(volume(rec));
    near(zoneVolume(bz) / want, 1, 1e-5, `volume of ${r.id} ${JSON.stringify(r.p)}`);
  }
});

test('any slider position gives the same lattice in standard form, with the whole path on the zone', () => {
  for (const l of LATTICES) for (let n = 0; n < 150; n++) {
    const p = anywhere(l), d = describe(l, p), tag = `${l.id} ${JSON.stringify(p)} -> ${d.id} ${JSON.stringify(d.p)}`;
    d.cell.map(v => toFrac(v, d.own)).flat().forEach(x => near(x, Math.round(x), 1e-5, `whole numbers, ${tag}`));
    near(Math.abs(volume(d.cell) / volume(d.own)), 1, 1e-6, `volume, ${tag}`);
    assert.deepEqual(outside(d, l.planar), [], tag);
    const { a, b, c, alpha } = d.p;
    if (/^(ORC|ORCF|ORCI)$/.test(d.id)) assert.ok(a < b && b < c, tag);
    if (/^(ORCC|RECT|OBL)$/.test(d.id)) assert.ok(a < b, tag);
    if (/^MCLC?$/.test(d.id)) assert.ok((b <= c || d.byHand) && alpha < 90, tag);
    if (d.id === 'TRI') assert.ok(l.allows(d.p), tag);
  }
});

test('values that fit already stay as they are, the examples too', () => {
  for (const l of LATTICES) for (const p of [defaultsOf(l), ...l.ex.map(e => e[1])]) {
    const d = describe(l, p);
    assert.ok(d.same, `${l.id} ${JSON.stringify(p)}`);
    assert.deepEqual(outside(d, l.planar), [], l.id);
    for (const s of splitPath(d.path)) assert.ok(s === ',' || d.points[s], `${l.id}: ${s}`);
    for (const [k, v] of Object.entries(p)) assert.ok(v >= l.params[k][1] && v <= l.params[k][2], `${l.id}: ${k} outside the slider`);
  }
});

test('equal lengths and right angles lead to the lattice with more symmetry', () => {
  const is = (id, p, id2, p2) => {
    const d = describe(lattice(id), p);
    assert.equal(d.id, id2, `${id} ${JSON.stringify(p)}`);
    for (const k in p2) near(d.p[k], p2[k], 1e-6, `${id2} ${k}`);
  };
  is('TRI', { a: 5, b: 4, c: 4.5, alpha: 90, beta: 90, gamma: 90 }, 'ORC', { a: 4, b: 4.5, c: 5 });
  is('TRI', { a: 5, b: 5, c: 5, alpha: 90, beta: 90, gamma: 90 }, 'CUB', { a: 5 });
  is('TRI', { a: 5, b: 4, c: 4.5, alpha: 90, beta: 110, gamma: 90 }, 'MCL', { a: 4, b: 4.5, c: 5, alpha: 70 });
  is('TRI', { a: 5, b: 5, c: 5, alpha: 75, beta: 75, gamma: 75 }, 'RHL', { a: 5, alpha: 75 });
  is('ORC', { a: 6, b: 4, c: 6 }, 'TET', { a: 6, c: 4 });
  is('ORCF', { a: 5, b: 5, c: 4 }, 'BCT', { a: 5 / Math.SQRT2, c: 4 });
  is('ORCI', { a: 5, b: 5, c: 5 }, 'BCC', { a: 5 });
  is('ORCC', { a: 4, b: 4, c: 3 }, 'TET', { a: 4 / Math.SQRT2, c: 3 });
  is('RHL', { a: 3, alpha: 60 }, 'FCC', { a: 3 * Math.SQRT2 });
  is('MCL', { a: 3, b: 4, c: 8, alpha: 60 }, 'ORC', { a: 3, b: 4, c: 8 * Math.sin(Math.PI / 3) });
  is('OBL', { a: 3, b: 3, alpha: 60 }, 'HEX2D', { a: 3 });
});

test('a = 7.53 Å puts M of a triclinic cell outside the zone, and the standard form brings it back', () => {
  const p = { a: 7.53, b: 4.25, c: 3.82, alpha: 52.8, beta: 59.8, gamma: 64.9 }, d = describe(lattice('TRI'), p);
  assert.equal(d.same, false);
  const v = lattice('TRI').variants[lattice('TRI').variant(p)][1](p), rec = reciprocal(lattice('TRI').cell(p));
  assert.equal(inZone(toCart(v.M, rec), brillouinZone(rec)), false);
  assert.deepEqual(outside(d), []);
});

test('reduced vectors form no angle below 90° and span the same lattice', () => {
  for (let n = 0; n < 200; n++) {
    const cell = lattice('TRI').cell(anywhere(lattice('TRI'))), v = reduceCell(cell);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(dot(v[i], v[j]) < 1e-6 * dot(v[i], v[i]) + 1e-6);
    near(Math.abs(volume(v) / volume(cell)), 1, 1e-6, 'volume');
    const [b, c, alpha] = shortPair(2 + 8 * random(), 2 + 8 * random(), 20 + 69 * random());
    assert.ok(b <= c + 1e-9 && alpha >= 60 - 1e-6 && alpha <= 90 + 1e-6 && norm([b, c, 0]) > 0);
  }
});
