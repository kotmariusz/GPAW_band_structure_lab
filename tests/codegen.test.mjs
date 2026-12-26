// The generated scripts: every line has an explanation, nothing is undefined, and the convergence test on a grid tries four different grids.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCRIPTS, NOTES, HAND, MIRROR, PRESSURE, MODES, OPTIM, defaults } from '../js/codegen.js';
import { parsePath } from '../js/bands.js';
const mats = JSON.parse(readFileSync(new URL('../data/materials.json', import.meta.url)));
const scripts = [HAND, MIRROR, PRESSURE, ...[...Object.values(MODES), ...Object.values(OPTIM)].map(q => q.lines)];
for (const version of ['25', '26']) for (const m of mats) for (const mode of ['pw', 'fd', 'lcao']) for (const k in SCRIPTS)
  if (k !== 'hse' || (m.type !== 'metal' && mode === 'pw')) scripts.push(SCRIPTS[k].lines(m, { ...defaults(m), path: parsePath(m.suggested), version, mode }));

test('every line has an explanation', () => {
  assert.deepEqual([...new Set(scripts.flat().filter(l => l.s.trim() && !NOTES[l.n]).map(l => l.s))], []);
});
test('no broken values', () => {
  assert.deepEqual(scripts.flat().filter(l => /undefined|NaN|\[object/.test(l.s)), []);
});
test('the mode decides which calculator is imported', () => {
  for (const m of mats) for (const mode of ['fd', 'lcao']) for (const k of ['gs', 'bands', 'conv']) {
    const text = SCRIPTS[k].lines(m, { ...defaults(m), path: parsePath(m.suggested), mode }).map(l => l.s).join('\n');
    assert.ok(!/PW/.test(text), `${m.id} ${mode} ${k}`);
  }
});
test('four spacings, four grids', () => {
  for (const m of mats) {
    const line = SCRIPTS.conv.lines(m, { ...defaults(m), mode: 'fd' }).find(l => /^for h in/.test(l.s)).s, h = JSON.parse(line.match(/\[.*\]/)[0]);
    const [a, b, c] = m.cell, cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], n = cross(b, c);
    const height = Math.abs(a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / Math.hypot(...n);
    const points = h.map(x => Math.max(4, 4 * Math.floor(height / x / 4 + .5)));             // the rule of GPAW, h2gpts
    assert.deepEqual(points, [0, 4, 8, 12].map(more => points[0] + more), `${m.id}: ${h} gives ${points}`);
  }
});
