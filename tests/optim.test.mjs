// The optimisers written in JavaScript against ASE itself, step by step, on the same surfaces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SURFACES, OPTIMISERS, run, eig2 } from '../js/optim.js';
const ref = JSON.parse(readFileSync(new URL('./ase_paths.json', import.meta.url)));
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

for (const name of ['BFGS', 'LBFGS', 'BFGSLineSearch', 'FIRE', 'MDMin']) test(`${name} takes the same steps as ASE`, () => {
  for (const r of ref.filter(r => r.name === name)) {
    const mine = run(name, SURFACES[r.surface], r.start, { fmax: .01, most: 5000 }), tag = `${name} on ${r.surface} from ${r.start}`;
    if (r.status === 'converged') assert.equal(mine.path.length, r.path.length, `${tag}: number of steps`);
    if (r.status === 'converged') assert.equal(mine.calls.length, r.calls.length, `${tag}: number of force calls`);
    // LBFGS runs away to a flat region here. Rounding errors grow along such a long path, so its end agrees to a few hundredths of an Å only.
    r.path.forEach((p, i) => assert.ok(off(p, [mine.path[i].x, mine.path[i].y]) < (i < 60 ? 1e-6 : 5e-2), `${tag}, step ${i}: ${p} and ${mine.path[i].x}, ${mine.path[i].y}`));
  }
});

test('GPMin asks for forces at the same points as ASE', () => {
  for (const r of ref.filter(r => r.name === 'GPMin')) {
    const mine = run('GPMin', SURFACES[r.surface], r.start, { fmax: .01 }), tag = `GPMin on ${r.surface} from ${r.start}`;
    assert.equal(mine.status, 'converged', tag);
    // ASE finds the lowest point of its model with SciPy. Another method can end in another hollow of the model, so only the first calls must agree.
    r.calls.slice(0, 9).forEach((p, i) => assert.ok(off(p, [mine.calls[i].x, mine.calls[i].y]) < 1e-3, `${tag}, call ${i}`));
    assert.ok(off(r.path.at(-1), [mine.path.at(-1).x, mine.path.at(-1).y]) < .05, `${tag}: the end`);
  }
});

test('the slopes of the model surfaces belong to their energies', () => {
  for (const [name, f] of Object.entries(SURFACES)) for (const [x, y] of [[.3, .4], [-.7, 1.1], [.9, -.2]]) {
    const h = 1e-5, [, gx, gy] = f(x, y);
    assert.ok(Math.abs((f(x + h, y)[0] - f(x - h, y)[0]) / 2 / h - gx) < 1e-6, name);
    assert.ok(Math.abs((f(x, y + h)[0] - f(x, y - h)[0]) / 2 / h - gy) < 1e-6, name);
  }
});

test('eigenvectors of a 2 by 2 matrix', () => {
  for (const [a, b, d] of [[3, 1, 2], [-1, 2, 5], [4, 0, 4], [1, 0, 7]]) for (const [w, v] of eig2([[a, b], [b, d]])) {
    assert.ok(Math.abs(a * v[0] + b * v[1] - w * v[0]) < 1e-12 && Math.abs(b * v[0] + d * v[1] - w * v[1]) < 1e-12);
  }
});

test('every optimiser reaches the bottom of the valley', () => {
  for (const name in OPTIMISERS) if (name !== 'LBFGS') {
    const r = run(name, SURFACES.valley, [.5, .9], { fmax: .01, most: 3000 });
    assert.equal(r.status, 'converged', name);
    assert.ok(off([r.path.at(-1).x, r.path.at(-1).y], [0, 0]) < .02, name);
  }
});
