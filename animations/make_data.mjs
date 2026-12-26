// Numbers for two films, from the same code that the app runs:   node make_data.mjs
// Writes data/walks.json (paths of the optimisers) and data/bases.json (one wave in three kinds of basis).
import { existsSync, writeFileSync } from 'node:fs';
const root = new URL(existsSync(new URL('../js/', import.meta.url)) ? '../js/' : '../app/js/', import.meta.url);
const { SURFACES, run, process } = await import(new URL('optim.js', root));
const { A, exact, planeWaves, grid, orbitals } = await import(new URL('wave1d.js', root));
const r = (x, n = 4) => +x.toFixed(n), save = (name, d) => writeFileSync(new URL(`data/${name}.json`, import.meta.url), JSON.stringify(d));

// ---- optimisers on the map "Stiff and soft bond"
const f = SURFACES.valley, start = [.5, .9], box = [-.9, 1.5, -.72, 1.28], N = 97, M = 81;
const map = g => Array.from({ length: M }, (_, j) => Array.from({ length: N }, (_, i) => r(g(box[0] + i / (N - 1) * (box[1] - box[0]), box[2] + j / (M - 1) * (box[3] - box[2])), 4)));
const walks = {};
for (const name of ['descent', 'BFGS', 'BFGSLineSearch', 'GPMin', 'FIRE']) {
  const w = run(name, f, start, { fmax: .01, most: 400 });
  walks[name] = { calls: w.calls.map(p => [r(p.x), r(p.y)]), path: w.path.map(p => [r(p.x), r(p.y), p.n]) };
  if (name === 'BFGS') walks[name].H = w.path.map(p => (p.H || [[70, 0], [0, 70]]).map(row => row.map(v => r(v, 3))));
  if (name === 'GPMin') walks[name].models = w.path.map(p => { if (!p.model) return null; const m = process(p.model); return map((x, y) => m([x, y])[0]); });
}
save('walks', { box, start, energy: map((x, y) => f(x, y)[0]), slope: f(...start).slice(1).map(v => r(v)), walks });

// ---- one wave of the row of atoms, k in the middle of the zone
const k = .5 * Math.PI / A, xs = Array.from({ length: 481 }, (_, i) => -A + i * 4 * A / 480), n = 4000;
const best = exact(k), wave = best.state(0).at;
/** Turn the phase of a solution so that it lies on the exact wave, and that one so that the atoms carry + + - -. */
const [w0, w1] = wave(0), turn = -Math.PI / 4 - Math.atan2(w1, w0);
const align = at => {
  let re = 0, im = 0;
  for (let i = 0; i < n; i++) { const x = i * A / n, [a, b] = wave(x), [c, d] = at(x); re += a * c + b * d; im += a * d - b * c; }
  const t = turn - Math.atan2(im, re); return ([c, d]) => c * Math.cos(t) - d * Math.sin(t);
};
const own = align(wave), out = { a: A, k, x: xs.map(x => r(x)), exact: { e: r(best.e[0]), y: xs.map(x => r(own(wave(x)))) } };
out.pw = [10, 45, 80, 140, 200].map(cut => { const s = planeWaves(k, cut), w = s.state(0), t = align(w.at); return { cut, size: s.size, e: r(s.e[0]), y: xs.map(x => r(t(w.at(x)))), waves: w.stored.map(([g, c]) => [r(g), r(Math.abs(c))]) }; });
out.fd = [6, 12].map(m => { const s = grid(k, m), w = s.state(0), real = align(x => w.value(Math.round(x / s.h))); return { h: r(s.h), e: r(s.e[0]), points: Array.from({ length: 4 * m + 1 }, (_, i) => i - m).map(i => [r(i * s.h), r(real(w.value(i)))]) }; });
out.egg = [5, 6, 8].map(m => ({ h: r(A / m), e: Array.from({ length: 41 }, (_, i) => r(1000 * (grid(k, m, { shift: i / 40 * A / m * 2 }).e[0] - best.e[0]), 2)) }));
out.lcao = ['sz', 'dzp'].map(set => { const s = orbitals(k, set), w = s.state(0), t = align(w.at); return { set, size: s.size, e: r(s.e[0]), y: xs.map(x => r(t(w.at(x)))), parts: [-2, -1, 0, 1, 2, 3, 4].map(R => xs.map(x => r(t(s.names.reduce((q, _, i) => { const p = w.part(i, R, x); return [q[0] + p[0], q[1] + p[1]]; }, [0, 0]))))) }; });
save('bases', out);
console.log(Object.fromEntries(Object.entries(walks).map(([q, w]) => [q, w.calls.length])), 'exact', out.exact.e, 'pw', out.pw.map(p => [p.size, r((p.e - out.exact.e) * 1000, 0)]), 'lcao', out.lcao.map(p => [p.set, r((p.e - out.exact.e) * 1000, 0)]), 'egg', out.egg.map(e => [e.h, r(Math.max(...e.e) - Math.min(...e.e), 1)]));
