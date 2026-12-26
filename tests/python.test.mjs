import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/python.js';
test('calls and keywords', () => {
  const c = P.call(`calc = GPAW(mode=PW(500),  # cutoff, in eV
     xc='PBE', kpts={'size': (9, 9, 1), 'gamma': True}, txt="a,b(.txt")`, 'GPAW');
  assert.equal(c.closed, true);
  assert.equal(c.kw.mode, 'PW(500)');
  assert.deepEqual(P.literal(c.kw.kpts), { size: [9, 9, 1], gamma: true });
  assert.equal(P.literal(c.kw.txt), 'a,b(.txt');
  assert.equal(P.call('# GPAW(xc=1)', 'GPAW'), null);
  assert.equal(P.call("GPAW('x.gpw').fixed_density(symmetry='off')", 'fixed_density').kw.symmetry, "'off'");
});
test('literals', () => {
  assert.equal(P.literal('1/3'), 1 / 3);
  assert.equal(P.literal('2 + 3*4 - 1'), 13);
  assert.equal(P.literal('-1e-3'), -0.001);
  assert.deepEqual(P.literal('(8,)'), [8]);
  assert.equal(P.literal('(8)'), 8);
  assert.equal(P.literal('PW(3)'), undefined);
  assert.equal(P.literal("'abc"), 'abc');
  assert.equal(P.literal('.5'), 0.5);
  assert.equal(P.literal('0.01'), 0.01);
  assert.deepEqual(P.literal("{'path': 'GMKG', 'npoints': 60}"), { path: 'GMKG', npoints: 60 });
});
test('unbalanced', () => {
  assert.equal(P.unbalanced('GPAW(mode=PW(500)').s, '(');
  assert.equal(P.unbalanced("a = 'x"). quote, true);
  assert.equal(P.unbalanced('f(a[1])'), null);
  assert.equal(P.unbalanced("f('it\\'s')"), null);
  assert.equal(P.unbalanced("a\nf(1]").line, 2);
});
test('highlight escapes', () => {
  assert.equal(P.highlight("a<b # <x>"), "a&lt;b <i class=\"com\"># &lt;x&gt;</i>");
});
