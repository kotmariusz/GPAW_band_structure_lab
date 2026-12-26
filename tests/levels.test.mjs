// Every answer that the app offers must pass its own check, and unfinished code must not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, finalChecks } from '../js/levels.js';
import { SCRIPTS, defaults } from '../js/codegen.js';
import { parsePath } from '../js/bands.js';
import { unbalanced } from '../js/python.js';

const mats = JSON.parse(readFileSync(new URL('../data/materials.json', import.meta.url)));
const steps = type => LEVELS.flatMap(l => l.steps.filter(s => s.type === type).map(s => [l.id, s]));

test('each question has exactly one right answer, and every answer is explained', () => {
  for (const [id, s] of steps('ask')) {
    assert.equal(s.o.filter(o => o[1]).length, 1, `${id}: ${s.q}`);
    for (const o of s.o) assert.ok(o[2]?.length > 20, `${id}: ${o[0]}`);
  }
});

test('the answers to the fill-in tasks are accepted', () => {
  for (const [id, s] of steps('fill')) {
    const all = Object.fromEntries(Object.entries(s.blanks).map(([k, b]) => [k, b.a]));
    for (const [k, b] of Object.entries(s.blanks)) {
      assert.ok(s.code.includes(`{{${k}}}`), `${id}: ${k} is not in the code`);
      assert.equal(b.ok(b.a, all), true, `${id}: ${k} = ${b.a}`);
      assert.equal(typeof b.ok('', all), 'string', `${id}: empty ${k} is accepted`);
    }
    assert.equal(unbalanced(s.code.replace(/\{\{(\w+)\}\}/g, (_, k) => all[k])), null, id);
  }
});

test('the solutions of the writing tasks pass, the starting text does not', () => {
  for (const [id, s] of steps('write')) {
    for (const [what, f] of s.checks) assert.equal(f(s.solution), true, `${id}: ${what}`);
    assert.ok(s.checks.some(([, f]) => { try { return f(s.start) !== true; } catch { return true; } }), id);
  }
});

test('the reference script of the last level passes for every material', () => {
  const { choices } = steps('final')[0][1];
  for (const id of choices) {
    const mat = mats.find(m => m.id === id), cfg = { ...defaults(mat), path: parsePath(mat.suggested) };
    const gs = SCRIPTS.gs.lines(mat, cfg), b = SCRIPTS.bands.lines(mat, cfg);
    const code = [...gs, { s: '' }, ...b.slice(b.findIndex(l => l.s.startsWith('calc =')))].map(l => l.s).join('\n');
    for (const [what, f] of finalChecks(mat)) assert.equal(f(code), true, `${id}: ${what}`);
    // leaving out any one of these must be noticed
    for (const cut of [/^atoms = .*$/m, /symmetry='off',/, /, 'npoints': \d+/, /get_potential_energy\(\)/]) {
      const broken = code.replace(cut, '');
      assert.notEqual(broken, code, `${id}: ${cut}`);
      assert.ok(finalChecks(mat).some(([, f]) => { try { return f(broken) !== true; } catch { return true; } }), `${id} without ${cut}`);
    }
  }
});
