// "Library": every Bravais lattice with its Brillouin zone, special points and standard path.
import { recall, remember } from './store.js';
import { LATTICES, lattice, describe, defaultsOf, splitPath, pointName } from './bravais.js';
import { reciprocal, brillouinZone, volume, toCart, norm } from './lattice.js';
import { View3D, drawCell, drawZone } from './view3d.js';
import { CodeView } from './codeview.js';

const NOTE = {
  CUB: 'The zone is a cube, like the cell.',
  FCC: 'The zone has eight hexagons and six squares. X is the middle of a square, L the middle of a hexagon.',
  BCC: 'The zone has twelve equal faces. H is a corner where four edges meet, P one where three meet.',
  HEX: 'A long cell gives a flat zone. Layered crystals look like this: c is large, so A lies close to Γ.',
  RHL: 'Below 90° the cell is pulled along its three-fold axis, above 90° it is pressed flat. The two cases have different zones and different paths.',
  TET: 'A box that is stretched or pressed along c. The zone does the opposite.',
  BCT: 'The shape depends on which is longer. Make c smaller than a and the zone changes from one kind to the other.',
  ORC: 'Three different lengths at right angles. X, Y and Z are the middles of the faces.',
  ORCF: 'Three kinds of zone, depending on whether 1/a² is larger than, smaller than or equal to 1/b² + 1/c².',
  ORCI: 'Two atoms’ worth of volume in the box, one lattice point in its centre.',
  ORCC: 'Only one pair of faces carries an extra point. Black phosphorus belongs here.',
  MCL: 'One angle differs from 90°.',
  MCLC: 'One angle differs from 90°, and one pair of faces is centred. The lengths and the angle decide between five kinds of zone.',
  TRI: 'No symmetry apart from inversion. Any labelled path is only a convention here.',
  HEX2D: 'Graphene and most layered semiconductors as single sheets.',
  SQR: 'The zone is a square. M is the corner and X the middle of an edge.',
  RECT: 'Two different lengths at right angles.',
  CRECT: 'Two equal vectors with any angle between them.',
  OBL: 'The general layer: two lengths and one angle.'
};
const UNIT = { a: 'Å', b: 'Å', c: 'Å', alpha: '°', beta: '°', gamma: '°' };
const LETTER = { alpha: 'α', beta: 'β', gamma: 'γ' };
const NUMBER = { 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
const f3 = x => (Math.abs(x) < 5e-5 ? 0 : x).toFixed(3).replace('-', '−');
const WHY = {                      // two equal lengths, or a special angle, give the lattice more symmetry
  CUB: 'simple cubic', FCC: 'face-centred cubic', BCC: 'body-centred cubic', TET: 'simple tetragonal', BCT: 'body-centred tetragonal',
  ORC: 'simple orthorhombic', MCL: 'simple monoclinic', RHL: 'rhombohedral', HEX2D: 'hexagonal', SQR: 'square', CRECT: 'centred rectangular'
};

/** Lattice and parameters -> everything that is drawn. */
function build(lat, p) {
  const d = describe(lat, p), rec = reciprocal(d.cell), bz = brillouinZone(rec, !!lat.planar);
  const conv = d.conv || lat.conv?.(p), own = lat.conv?.(p) || d.own, now = conv || d.cell;
  const outline = c => c.map(norm).sort((x, y) => x - y).concat(norm(toCart([1, 1, 1], c))).map(x => x.toFixed(3)).join();
  return {
    ...d, given: p, rec, bz, path: splitPath(d.path), yours: d.same || !/^(MCLC?|TRI|OBL)$/.test(lat.id) || outline(own) === outline(now) ? null : own,
    mat: { cell: d.cell, conv, planar: !!lat.planar, atoms: [{ el: 'point', f: [0, 0, 0] }], bond: 0, special: d.points, ballScale: Math.min(1.4, Math.cbrt(Math.abs(volume(d.cell)) / 30)) }
  };
}

/** 'a = 3.82, b = 6.51 Å, α = 99.5°' */
function listing(p) {
  const L = Object.entries(p).filter(([k]) => k.length === 1), A = Object.entries(p).filter(([k]) => k.length > 1);
  return [L.map(([k, v]) => `${k} = ${v.toFixed(2)}`).join(', ') + ' Å', ...A.map(([k, v]) => `${LETTER[k]} = ${v.toFixed(1)}°`)].join(', ');
}

/** What ASE makes of these values, in words. */
function standardNote(lat, geo) {
  if (geo.id !== lat.id) return `With these values the lattice is ${WHY[geo.id]}. ASE has its own class for it, ${geo.id}, with ${listing(geo.p)}.`;
  if (geo.same) return 'These values already have the standard form, so ASE takes them as they are.';
  const swap = Object.values(geo.p).map(x => x.toFixed(6)).sort().join() === Object.values(geo.given).map(x => x.toFixed(6)).sort().join();
  if (swap) return `ASE sorts the lengths. It calls the same lattice ${listing(geo.p)}.`;
  return `The same lattice has a cell that suits the zone better: ${listing(geo.p)}. The path and the code use it.${geo.yours ? ' Your cell is the dashed one.' : ''}`;
}

function thumb(canvas, lat) {
  const g = build(lat, defaultsOf(lat));
  return new View3D(canvas, {
    yaw: 24, pitch: lat.planar ? 60 : 20, still: true,
    scene: v => drawZone(v, { ...g, mat: { ...g.mat, special: {} }, showB: false, gap: -8, path: [] })
  });
}

/** The lines of code that give the same zone, points and path in ASE. */
function script({ id, p, cell, path, points, byHand }) {
  const way = path.join(''), own = [
    { s: '# With a crystal of your own:' },
    { s: '# lat = atoms.cell.get_bravais_lattice()', n: 'latown' },
    { s: '# calc = gs.fixed_density(kpts=path, symmetry=\'off\')', n: 'latuse' }
  ];
  if (!byHand) return [
    { s: `from ase.lattice import ${id}`, n: 'latimport' }, { s: '' },
    ...(rows => rows.map((r, i) => ({ s: `${i ? ' '.repeat(7 + id.length) : `lat = ${id}(`}${r}${i < rows.length - 1 ? ',' : ')'}`, n: 'lat' })))(
      [0, 3].map(i => Object.entries(p).slice(i, i + 3).map(([k, v]) => `${k}=${+v.toFixed(4)}`).join(', ')).filter(Boolean)),
    { s: 'print(lat.variant, lat.special_path)', n: 'latvariant' },
    { s: 'print(lat.get_special_points())', n: 'latpoints' }, { s: '' },
    { s: `path = lat.bandpath('${way}', npoints=200)`, n: 'latpath' },
    { s: 'path.plot(show=True)', n: 'latplot' }, { s: '' }, ...own
  ];
  const n = x => String(+x.toFixed(4)).replace(/^-0$/, '0'), row = v => `[${v.map(n).join(', ')}]`;
  return [
    { s: 'from ase.cell import Cell', n: 'latcell' }, { s: '' },
    { s: '# The class MCLC accepts only b <= c, and then part of the path leaves the first zone.', n: 'latcell' },
    { s: '# So this script gives the vectors and the points themselves.', n: 'latcell' },
    ...cell.map((v, i) => ({ s: `${i ? '             ' : 'cell = Cell(['}${row(v)}${i < 2 ? ',' : '])'}`, n: 'latcell' })),
    ...[...new Set(path.filter(l => l !== ','))].map((l, i, all) => ({ s: `${i ? '          ' : 'points = {'}'${l}': ${row(points[l])}${i < all.length - 1 ? ',' : '}'}`, n: 'latpoints' })), { s: '' },
    { s: `path = cell.bandpath('${way}', npoints=200,`, n: 'latpath' },
    { s: '                     special_points=points)', n: 'latpath' },
    { s: 'path.plot(show=True)', n: 'latplot' }, { s: '' }, ...own.filter((_, i) => i !== 1)
  ];
}

export async function showLibrary(root, arg) {
  let lat = lattice((arg || '').toUpperCase()) || lattice(recall('lattice', 'HEX')), p = defaultsOf(lat), geo, frame;
  const groups = [...new Set(LATTICES.map(l => l.group))];
  root.innerHTML = `
  <section class="band stage"><h1>Library of zones and paths</h1>
    <p class="lead">Every crystal has one of these 14 lattices, and every flat layer one of 5. Pick one, change its lengths and angles, and see what happens to the zone, its special points and the standard path.</p>
    <div class="shelf" role="group" aria-label="Lattice">${groups.map(g => `<div><h3>${g}</h3><div class="thumbs">${LATTICES.filter(l => l.group === g).map(l => `<button data-lat="${l.id}" aria-pressed="false"><canvas aria-hidden="true"></canvas><span>${l.name.replace(' layer', '')}</span></button>`).join('')}</div></div>`).join('')}</div>
  </section>
  <section class="band stage" id="detail" style="padding-top:0">
    <div class="row" style="justify-content:space-between;align-items:end"><h2 id="latname"></h2><p class="mut" id="latvar"></p></div>
    <p id="latnote"></p>
    <div class="row" id="exs" role="group" aria-label="Example crystals"></div>
    <div class="settings" id="params"></div>
    <p class="std" id="standard" aria-live="polite"></p>
    <div class="pair">
      <div class="pane"><div class="bar"><h2>Lattice</h2><div class="seg" id="modes" role="group" aria-label="Which cell"><button data-mode="crystal" aria-pressed="true">Full cell</button><button data-mode="cell" aria-pressed="false">Smallest cell</button></div></div>
        <canvas id="lc" tabindex="0" aria-label="The lattice. Drag or use the arrow keys to turn it."></canvas></div>
      <div class="pane"><div class="bar"><h2>Brillouin zone</h2><div class="seg" role="group" aria-label="View"><button data-turn="tilt">Tilted</button><button data-turn="top">Top</button><button data-turn="side">Side</button></div></div>
        <canvas id="lz" tabindex="0" aria-label="The Brillouin zone with the standard path. Drag or use the arrow keys to turn it."></canvas></div>
    </div>
    <p class="pathout" id="latpath"></p>
    <div class="nums" id="latnums"></div>
  </section>
  <section class="band"><div class="split"><div class="stack-s"><h2>The same thing in ASE</h2><div id="latcode"></div>
      <p class="small mut">Tap a line to read what it does. The app uses the same formulas as ASE, and its tests compare the two. The examples use rounded measured lattice constants. Put in your own numbers for a real calculation.</p></div>
    <div class="stack-s"><h2>Special points</h2><div class="scroll"><table id="points"></table></div>
      <p class="small mut">The first three numbers count reciprocal vectors, as in <code>kpts</code>. The last column is the distance from Γ.</p></div></div></section>`;
  const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s);
  let mode = 'crystal';
  $$('[data-lat]').forEach(b => { thumb(b.querySelector('canvas'), lattice(b.dataset.lat)); b.onclick = () => choose(b.dataset.lat); });
  const cv = new View3D($('#lc'), { yaw: 24, pitch: 16, scene: v => drawCell(v, { mat: geo.mat, mode: geo.mat.conv || geo.mat.planar ? mode : 'cell', own: geo.yours }) });
  const zv = new View3D($('#lz'), {
    yaw: 24, pitch: 18, scene: v => drawZone(v, {
      ...geo, frame: [...frame, ...geo.bz.edges.flat()], gap: 16, only: [...new Set(geo.path.filter(l => l !== ','))], name: l => pointName(l, geo.variant)
    })
  });
  const code = new CodeView($('#latcode'));
  /** Turn the zone so that the path faces the viewer and no two of its points hide each other. */
  function tilt() {
    if (geo.mat.planar) return [20, 50];
    const names = geo.path.filter(l => l !== ','), at = l => toCart(geo.points[l], geo.rec), { sin, cos, PI, hypot } = Math;
    const c = names.map(at).reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]), pitch = c[2] < 0 ? -18 : 18, b = pitch * PI / 180;
    const nearest = yaw => {                     // the smallest distance between two points on the screen
      const a = yaw * PI / 180, q = [...new Set(names)].map(at).map(([x, y, z]) => [x * cos(a) - y * sin(a), z * cos(b) + (x * sin(a) + y * cos(a)) * sin(b)]);
      return Math.min(...q.flatMap((u, i) => q.slice(i + 1).map(v => hypot(u[0] - v[0], u[1] - v[1]))));
    };
    const front = -90 - Math.atan2(c[1], c[0]) * 180 / PI;
    return [[30, 40, 20, 50, 10, 0, -10, -20, -30, -40, -50].map(d => front + d).reduce((best, y) => nearest(y) > 1.25 * nearest(best) ? y : best), pitch];
  }

  function choose(id, values) {
    lat = lattice(id);
    remember('lattice', id);
    p = { ...defaultsOf(lat), ...values };
    geo = build(lat, p);
    frame = geo.bz.edges.flat();                 // the scale stays, so that you see the zone grow and shrink
    [zv.yaw, zv.pitch] = tilt();
    [cv.yaw, cv.pitch] = lat.planar ? [20, 52] : [24, 16];
    $$('[data-lat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lat === id));
    $('#latname').textContent = lat.name;
    $('#latnote').textContent = NOTE[id];
    $('#modes').hidden = !lat.conv && !lat.planar;
    $('#exs').innerHTML = lat.ex.map(([n], i) => `<button class="btn quiet" data-ex="${i}">${n}</button>`).join('');
    $$('[data-ex]').forEach(b => { b.onclick = () => choose(id, lat.ex[b.dataset.ex][1]); });
    $('#params').innerHTML = Object.entries(lat.params).map(([k, [, lo, hi]]) => `<label class="f"><span>${LETTER[k] || k} = <output id="o-${k}"></output></span><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${UNIT[k] === '°' ? .1 : .01}" value="${p[k]}"></label>`).join('');
    for (const k in lat.params) $('#p-' + k).oninput = e => {
      const want = p[k] = +e.target.value;
      if (lat.limit) e.target.value = p[k] = lat.limit(p, k);      // three angles close into a cell only within limits
      update();
      if (p[k] !== want) $('#standard').textContent = `${LETTER[k]} stops at ${p[k].toFixed(1)}°. Beyond that, the three vectors would lie in one plane. Change another angle to go on.`;
    };
    update();
  }

  function update() {
    for (const k in lat.params) $('#o-' + k).textContent = `${p[k].toFixed(UNIT[k] === '°' ? 1 : 2)} ${UNIT[k]}`.replace(' °', '°');
    geo = build(lat, p);
    $('#standard').hidden = !lat.standard;
    $('#standard').textContent = lat.standard ? standardNote(lat, geo) : '';
    const many = Object.keys(lattice(geo.id).variants).length;
    $('#latvar').textContent = many > 1 ? `Zone ${geo.variant}, one of ${NUMBER[many]} kinds` : `Zone ${geo.variant}`;
    $('#latpath').innerHTML = geo.path.map((l, i) => l === ',' ? '<i>|</i>' : (i && geo.path[i - 1] !== ',' ? '<i>–</i>' : '') + `<b>${pointName(l, geo.variant)}</b>`).join('');
    const V = Math.abs(volume(geo.cell)), A = Math.abs(geo.cell[0][0] * geo.cell[1][1] - geo.cell[0][1] * geo.cell[1][0]);
    $('#latnums').innerHTML = (lat.planar
      ? [[`${A.toFixed(2)} Å²`, 'area of the smallest cell'], [`${(4 * Math.PI ** 2 / A).toFixed(2)} Å⁻²`, 'area of the zone, (2π)² divided by it'], [geo.bz.edges.length, 'edges']]
      : [[`${V.toFixed(1)} Å³`, 'volume of the smallest cell'], [`${(8 * Math.PI ** 3 / V).toFixed(2)} Å⁻³`, 'volume of the zone, (2π)³ divided by it'], [geo.bz.faces.length, 'faces of the zone']])
      .map(([v, t]) => `<div><b class="fig">${v}</b><span>${t}</span></div>`).join('');
    $('#points').innerHTML = `<thead><tr><th>Point</th><th>b₁</th><th>b₂</th>${lat.planar ? '' : '<th>b₃</th>'}<th>|k| (Å⁻¹)</th></tr></thead><tbody>${[...new Set(geo.path.filter(l => l !== ','))].map(l => `<tr><td><b>${pointName(l, geo.variant)}</b></td>${geo.points[l].slice(0, lat.planar ? 2 : 3).map(x => `<td>${f3(x)}</td>`).join('')}<td>${norm(toCart(geo.points[l], geo.rec)).toFixed(3)}</td></tr>`).join('')}</tbody>`;
    code.set('lattice.py', script(geo));
    cv.redraw(); zv.redraw();
  }
  $$('[data-mode]').forEach(b => { b.onclick = () => { mode = b.dataset.mode; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); cv.redraw(); }; });
  $$('[data-turn]').forEach(b => { b.onclick = () => zv.turn(...{ tilt: tilt(), top: [0, 90], side: [0, 0] }[b.dataset.turn]); });
  choose(lat.id, p);
  $('[data-lat][aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' });
}
