// The enhancement factors of the app against libxc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENHANCE, uniform, HARTREE } from '../js/exchange.js';

const ref = JSON.parse(readFileSync(new URL('enhancement.json', import.meta.url)));

test('enhancement factors agree with libxc', () => {
  for (const xc of ['PBE', 'PBEsol', 'revPBE', 'RPBE', 'SCAN'])
    ref.s.forEach((s, i) => assert.ok(Math.abs(ENHANCE[xc](s, ref.alpha[i]) - ref[xc][i]) < 2e-4, `${xc} at s=${s}, alpha=${ref.alpha[i]}: ${ENHANCE[xc](s, ref.alpha[i])} and ${ref[xc][i]}`));
});

test('the numbers for silicon in the text are right', () => {
  const n = 8 / 5.431 ** 3 * 4 * .529177 ** 3, rs = (3 / 4 / Math.PI / n) ** (1 / 3);
  assert.equal(rs.toFixed(2), '2.01');
  assert.equal((uniform(rs) * HARTREE).toFixed(2), '-6.22');
  assert.equal(ENHANCE.PBE(1).toFixed(3), '1.172');
});
