// "Explore": the cell, the zone, the path, the bands and the scripts for one material.
import { load, recall, remember, inText } from './store.js';
import { reciprocal, brillouinZone, pointGroup, star, hull, toCart, meshPoints, onMesh, freeElectrons } from './lattice.js';
import { View3D, drawCell, drawZone, greek } from './view3d.js';
import { joinPath, judgePath, where, parsePath, pathPieces } from './bands.js';
import { BandPlot } from './bandplot.js';
import { CodeView } from './codeview.js';
import { SCRIPTS, defaults, scriptText } from './codegen.js';
import { getSaver, zip } from './save.js';
import { esc } from './python.js';
import { coneChart } from './convergence.js';

export const XC_NAME = { PBE: 'PBE', LDA: 'LDA', HSE06: 'HSE06', SOC: 'PBE + spin–orbit' };

/** Geometry that the zone view needs, computed once per material. */
export function geometry(mat, cell = mat.cell) {
  const rec = reciprocal(cell), ops = pointGroup(cell, mat.planar), stars = {};
  for (const l in mat.special) stars[l] = star(mat.special[l], cell, rec, ops);
  return {
    mat, rec, stars, bz: brillouinZone(rec, mat.planar),
    wedge: hull(Object.values(mat.special).map(k => toCart(k, rec)))
  };
}

/** Turn the zone so that the labelled points face the viewer: [yaw, pitch] */
export function facing(geo) {
  if (geo.mat.planar) return [20, 48];
  const c = geo.wedge.flatMap(f => f.pts).reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
  return [-90 - Math.atan2(c[1], c[0]) * 180 / Math.PI + 30, 20];
}

export const spot = w => w.at ? greek(w.at) : `between ${greek(w.from)} and ${greek(w.to)}, ${Math.round(w.t * 100)} % of the way`;

/** The message under the plot: does this path find the real gap? */
export function verdict(mat, set, data, path, xc, hint = true) {
  const j = joinPath(data, mat.special, path), r = judgePath(mat, set, j);
  if (r.kind === 'empty') return ['', 'Choose a path', 'Tap two or more points in the zone. The bands between them appear here.'];
  if (r.kind === 'metal') return ['', 'A metal: bands cross the Fermi level', 'There is no gap to find. Look at how steep the bands are where they cross zero, and compare them with a simple parabola.'];
  if (mat.type === 'semimetal') return r.kind === 'semimetal'
    ? ['ok', 'Your path goes through the Dirac point', 'Two bands meet at K, exactly at the Fermi level. Close to K they are straight lines, not parabolas.']
    : ['miss', `This path suggests a gap of ${r.gap.toFixed(2)} eV, but graphene has none`, 'The bands touch only at K. A path that misses K shows a gap that is not there. Add K to your path.'];
  const v = where(j, r.path.v.m), c = where(j, r.path.c.m);
  const direct = r.path.v.m === r.path.c.m || r.path.direct.e - r.gap < 0.003;
  if (r.kind === 'ok') return ['ok', `${xc} gap: ${r.gap.toFixed(2)} eV, ${direct ? 'direct' : 'indirect'}`,
    direct ? `The highest filled state and the lowest empty state are both at ${spot(v)}.`
      : `The highest filled state is at ${spot(v)}. The lowest empty state is ${c.at ? 'at ' : ''}${spot(c)}.`];
  const parts = [];
  if (r.missV > .012) parts.push('the top of the filled bands');
  if (r.missC > .012) parts.push('the bottom of the empty bands');
  return ['miss', `This path shows ${r.gap.toFixed(2)} eV. The real ${xc} gap is ${r.truth.toFixed(2)} eV`,
    `Your path does not pass through ${parts.join(' or ')}. ${(hint && mat.missHint) || 'Add another point and look again.'}`];
}

export async function showExplorer(root, id) {
  const mats = await load('materials');
  const mat = mats.find(m => m.id === (id || recall('mat', 'graphene'))) || mats[0];
  remember('mat', mat.id);
  const data = await load('bands_' + mat.id);
  const geo = geometry(mat), st = {
    path: recall('path-' + mat.id) || parsePath(mat.suggested), xcs: ['PBE'], mode: 'crystal', wedge: false, mesh: false, showB: mat.planar,
    k: null, script: 'gs', cfg: { ...defaults(mat), ...recall('cfg-' + mat.id, {}) }
  };
  const xcs = ['PBE', 'LDA', 'HSE06', 'SOC'].filter(x => data.sets[x]);
  const kinds = Object.keys(SCRIPTS).filter(k => k !== 'hse' || (mat.type !== 'metal' && data.sets.HSE06));

  root.innerHTML = `
  <section class="band stage" style="padding-top:14px">
    <div class="chips" role="group" aria-label="Material">${mats.map(m => `<button data-mat="${m.id}" aria-pressed="${m === mat}">${m.short}</button>`).join('')}</div>
    <div class="row" style="justify-content:space-between;align-items:end;margin-top:10px">
      <h1>${mat.name}</h1><p class="mut">${mat.lattice}, ${mat.kind}</p>
    </div>
    <p>${mat.about}</p>
    <div class="pair">
      <div class="pane cell">
        <div class="bar"><h2>Crystal</h2><div class="seg" role="group" aria-label="What to show"><button data-mode="crystal" aria-pressed="true">Crystal</button><button data-mode="cell" aria-pressed="false">Unit cell</button></div></div>
        <canvas id="cellview" tabindex="0" aria-label="Crystal structure of ${mat.name}. Drag or use the arrow keys to turn it."></canvas>
      </div>
      <div class="pane">
        <div class="bar"><h2>Brillouin zone</h2><div class="seg" role="group" aria-label="View"><button data-turn="tilt">Tilted</button><button data-turn="top">Top</button><button data-turn="side">Side</button></div></div>
        <canvas id="zoneview" tabindex="0" aria-label="Brillouin zone of ${mat.name}. Drag or use the arrow keys to turn it. Choose points with the buttons below."></canvas>
      </div>
    </div>
    <div class="row" style="justify-content:space-between">
      <div class="pathbar" role="group" aria-label="Add a point to the path">${Object.keys(mat.special).map(l => `<button class="pt" data-pt="${l}" title="${esc(mat.pointNames[l] || '')}">${greek(l)}</button>`).join('')}
        <button class="btn quiet" data-do="undo">Undo</button><button class="btn quiet" data-do="clear">Clear</button><button class="btn quiet" data-do="std">Standard path</button></div>
      <div class="row" style="gap:4px 18px"><label class="check"><input type="checkbox" id="showb" ${mat.planar ? 'checked' : ''}>Reciprocal vectors</label><label class="check"><input type="checkbox" id="wedge">Smallest unique part</label><label class="check"><input type="checkbox" id="mesh">k-mesh</label></div>
    </div>
    <p class="pathout" aria-live="polite"></p>
    <p class="mut small" id="ptnote"></p>
  </section>
  <section class="band">
    <div class="split">
      <div class="stack-s">
        <h2>Bands along your path</h2>
        <div class="row" role="group" aria-label="Functionals to show">${xcs.map(x => `<label class="check"><input type="checkbox" data-xc="${x}" ${x === 'PBE' ? 'checked' : ''}><i class="swatch" style="background:var(--xc-${x})"></i>${XC_NAME[x]}</label>`).join('')}${mat.type === 'metal' ? '<label class="check"><input type="checkbox" id="free"><i class="swatch dotted"></i>Free electrons</label>' : ''}</div>
        <div id="plot"></div>
        <p class="small mut">Drag along the plot: the orange dot shows the same k-point in the zone. Zero is the ${mat.type === 'semiconductor' || mat.type === 'insulator' ? 'top of the filled bands' : 'Fermi level'}; the shaded part is filled with electrons.</p>
      </div>
      <div class="stack-s">
        <div class="verdict" id="verdict" aria-live="polite"></div>
        ${mat.type === 'semimetal' ? '<h3>Close to K, with PBE</h3><div class="box"><div id="cone"></div><div class="nums"></div></div><p class="small mut">The straight lines mean that all electrons here move at the same speed, as if they had no mass. Experiments find about 1 × 10⁶ m/s. PBE is a little too slow; HSE06 comes out at 1.0 × 10⁶.</p>' : gapTable(mat, data)}
        <p class="small mut">${mat.expNote || ''}</p>
      </div>
    </div>
  </section>
  <section class="band tint">
    <h2>The scripts for this calculation</h2>
    <p>They follow your path and the settings below. Tap a line to read what it does and what can go wrong.</p>
    <div class="settings">
      <label class="f">Functional<select id="s-xc"><option>PBE</option><option>LDA</option></select></label>
      <label class="f">Mode<select id="s-mode"><option value="pw">Plane waves (PW)</option><option value="fd">Grid (FD)</option><option value="lcao">Orbitals (LCAO)</option></select></label>
      <label class="f">Cutoff (eV)<input id="s-ecut" type="number" inputmode="numeric" min="100" max="1200" step="50"></label>
      <label class="f">Grid spacing (Å)<input id="s-h" type="number" inputmode="decimal" min="0.08" max="0.5" step="0.01"></label>
      <label class="f">${mat.planar || !mat.lattice.startsWith('Cubic') ? 'k-mesh in the plane' : 'k-mesh, each way'}<input id="s-k" type="number" inputmode="numeric" min="1" max="60"></label>
      ${mat.planar || mat.lattice.startsWith('Cubic') ? '' : '<label class="f">k-mesh along c<input id="s-k3" type="number" inputmode="numeric" min="1" max="60"></label>'}
      <label class="f">Points on the path<input id="s-np" type="number" inputmode="numeric" min="10" max="600" step="10"></label>
      ${mat.planar ? '' : '<label class="f">Pressure (GPa)<input id="s-p" type="number" inputmode="decimal" step="0.1"></label>'}
      ${mat.type === 'metal' || !data.sets.HSE06 ? '' : '<label class="f wide">HSE06 energies on<select id="s-v"><option value="25">the k-mesh (GPAW 25.7 and up)</option><option value="26">your path (GPAW 26.7 and up)</option></select></label>'}
      <button class="btn quiet" data-reset>Reset settings</button>
    </div>
    <p id="advice" class="fb tipbox" aria-live="polite" style="background:var(--bg)"></p>
    <div class="tabs" role="tablist">${kinds.map(k => [k, SCRIPTS[k]]).map(([k, s]) => `<button role="tab" data-script="${k}" aria-selected="${k === 'gs'}">${s.title}</button>`).join('')}</div>
    <div id="code"></div>
    <div class="row" style="margin-top:14px" id="save" hidden><button class="btn quiet">Download all ${kinds.length} scripts (.zip)</button><p class="small mut" aria-live="polite"></p></div>
  </section>`;

  const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s);
  const tilt = facing(geo);
  const cellView = new View3D($('#cellview'), { yaw: mat.planar ? 20 : 24, pitch: mat.planar ? 52 : 14, scene: v => drawCell(v, { mat, mode: st.mode }) });
  let active = null;
  const zoneView = new View3D($('#zoneview'), {
    yaw: tilt[0], pitch: tilt[1],
    scene: v => drawZone(v, { ...geo, path: st.path, active, k: st.k, showWedge: st.wedge, showB: st.showB, mesh: st.mesh && meshPoints(st.cfg.k, geo.rec, mat.planar) }),
    onTap: l => addPoint(l)
  });
  const plot = new BandPlot($('#plot'), { height: 380, onMove: k => { st.k = k; zoneView.redraw(); } });
  const code = new CodeView($('#code'));

  if ($('#cone')) {
    const row = (await load('convergence')).graphene.findLast(r => r.hasK);
    coneChart($('#cone'), () => row);
    $('.box .nums').innerHTML = `<div><b class="fig">${(fermiVelocity(row) / 1e6).toFixed(2)} × 10⁶ m/s</b><span>speed of the electrons, from the slope of the lines</span></div>`;
  }

  // free electrons, with the bottom of the parabola on the lowest band at Γ
  const bottom = data.sets.PBE.eps[0][0];
  const free = k => freeElectrons(k, geo.rec, mat.window[1] - bottom).map(e => e + bottom);

  function addPoint(l) {
    active = l;
    if (st.path.at(-1) !== l) st.path.push(l);
    $('#ptnote').textContent = `${greek(l)}: ${mat.pointNames[l] || ''}`;
    changed();
  }
  function changed() {
    remember('path-' + mat.id, st.path);
    st.cfg.path = st.path;
    $('.pathout').innerHTML = st.path.length ? st.path.map((l, i) => l === ',' ? '<i>|</i>' : (i && st.path[i - 1] !== ',' ? '<i>–</i>' : '') + `<b>${greek(l)}</b>`).join('') : '<i>Tap points in the zone to draw a path.</i>';
    plot.set({ mat, data, path: st.path, xcs: st.xcs, window: mat.window, label: x => XC_NAME[x], dots: st.free && free });
    const [c, t, b] = verdict(mat, data.sets[st.xcs[0]], data, st.path, XC_NAME[st.xcs[0]]);
    $('#verdict').className = 'verdict ' + c;
    $('#verdict').innerHTML = `<b>${esc(t)}</b>${esc(b)}`;
    zoneView.redraw();
    scripts();
  }
  /** The scripts that work in the chosen mode. HSE06 needs a ground state with plane waves. */
  const usable = () => kinds.filter(k => k !== 'hse' || st.cfg.mode === 'pw');
  function scripts() {
    const { xc, ecut, k, npoints, pressure, version, mode, h } = st.cfg, pw = mode === 'pw';
    if (!usable().includes(st.script)) st.script = 'gs';
    const s = SCRIPTS[st.script];
    code.set(s.file(mat), s.lines(mat, st.cfg));
    remember('cfg-' + mat.id, { xc, ecut, k, npoints, pressure, version, mode, h });
    $('#s-ecut').closest('label').hidden = !pw;
    $('#s-h').closest('label').hidden = pw;
    if ($('#s-v')) $('#s-v').closest('label').hidden = !pw;
    $$('[data-script]').forEach(x => { x.hidden = !usable().includes(x.dataset.script); x.setAttribute('aria-selected', x.dataset.script === st.script); });
    $('#save button').textContent = `Download all ${usable().length} scripts (.zip)`;
    $('#advice').textContent = st.script === 'relax' && !pw ? 'Relaxing a cell needs the stress, and in GPAW only plane waves give it. So this script stays with PW, whatever mode you choose.' : advice(mat, st.cfg, st.path);
  }

  $$('[data-mat]').forEach(b => { b.onclick = () => { location.hash = 'explore-' + b.dataset.mat; }; });
  $('[data-mat][aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' });
  $$('[data-mode]').forEach(b => {
    b.onclick = () => {
      st.mode = b.dataset.mode;
      $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
      cellView.pitch = st.mode === 'cell' ? 14 : mat.planar ? 52 : 14;
      cellView.redraw();
    };
  });
  $$('[data-turn]').forEach(b => { b.onclick = () => zoneView.turn(...{ tilt, top: [0, 90], side: [0, 0] }[b.dataset.turn]); });
  $$('[data-pt]').forEach(b => { b.onclick = () => addPoint(b.dataset.pt); });
  $$('[data-do]').forEach(b => {
    b.onclick = () => {
      if (b.dataset.do === 'undo') st.path.pop();
      if (b.dataset.do === 'clear') st.path = [];
      if (b.dataset.do === 'std') st.path = parsePath(mat.suggested);
      active = null;
      changed();
    };
  });
  $('#showb').onchange = e => { st.showB = e.target.checked; zoneView.redraw(); };
  $('#wedge').onchange = e => {
    st.wedge = e.target.checked;
    $('#ptnote').textContent = st.wedge ? `The tinted part is 1/${mat.planar ? 12 : pointGroup(mat.cell).length} of the zone. Symmetry copies it onto all the rest, so this is all you need to calculate.` : '';
    zoneView.redraw();
  };
  if ($('#free')) $('#free').onchange = e => { st.free = e.target.checked; changed(); };
  $('#mesh').onchange = e => { st.mesh = e.target.checked; zoneView.redraw(); };
  $$('[data-xc]').forEach(b => {
    b.onchange = () => {
      const on = [...$$('[data-xc]')].filter(x => x.checked).map(x => x.dataset.xc);
      if (!on.length) { b.checked = true; return; }
      st.xcs = on;
      changed();
    };
  });
  const c = st.cfg, fields = [], bind = (sel, get, set) => {
    const el = $(sel);
    if (!el) return;
    fields.push(() => { el.value = get(); });
    el.value = get();
    el.oninput = () => { const v = el.type === 'number' ? parseFloat(el.value) : el.value; if (v !== v || (el.min && v < +el.min)) return; set(v); scripts(); zoneView.redraw(); };
  };
  bind('#s-xc', () => c.xc, v => { c.xc = v; });
  bind('#s-ecut', () => c.ecut, v => { c.ecut = v; });
  bind('#s-mode', () => c.mode, v => { c.mode = v; });
  bind('#s-h', () => c.h, v => { c.h = v; });
  bind('#s-k', () => c.k[0], v => { v = Math.round(v); c.k = mat.planar ? [v, v, 1] : [v, v, $('#s-k3') ? c.k[2] : v]; });
  bind('#s-k3', () => c.k[2], v => { c.k[2] = Math.round(v); });
  bind('#s-np', () => c.npoints, v => { c.npoints = Math.round(v); });
  bind('#s-p', () => c.pressure, v => { c.pressure = v; });
  bind('#s-v', () => c.version, v => { c.version = v; });
  $('[data-reset]').onclick = () => { Object.assign(c, defaults(mat), { path: st.path }); fields.forEach(f => f()); scripts(); zoneView.redraw(); };
  $$('[data-script]').forEach(b => {
    b.onclick = () => {
      st.script = b.dataset.script;
      scripts();
    };
  });
  changed();

  getSaver().then(save => {
    if (!save) return;
    const row = $('#save'), note = row.querySelector('p');
    row.hidden = false;
    row.querySelector('button').onclick = async () => {
      note.textContent = '';
      try {
        await save(`${mat.id}_scripts.zip`, zip(usable().map(k => ({ name: SCRIPTS[k].file(mat), text: scriptText(k, mat, st.cfg) }))));
      } catch (e) {
        if (e?.code === 'declined') return;
        note.textContent = e?.code === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser, or use Copy.' : 'Saving did not work. Use Copy instead.';
      }
    };
  });
}

/** Slope of the two bands at K divided by hbar, in m/s: mean over both bands and both directions. */
export function fermiVelocity(row) {
  const o = row.d.indexOf(0), s = [];
  for (const i of [o - 1, o + 1]) for (const n of [1, 2]) s.push(Math.abs((row.bands[i][n] - (row.dirac - row.ef)) / row.d[i]));
  return s.reduce((a, b) => a + b) / s.length * 1e-10 / 6.582119569e-16;
}

function gapTable(mat, data) {
  if (mat.type === 'metal' || mat.type === 'semimetal') return '';
  const rows = ['LDA', 'PBE', 'SOC', 'HSE06'].filter(x => data.sets[x]).map(x => [XC_NAME[x], data.sets[x].gap, `var(--xc-${x})`]);
  if (mat.exp) rows.push(['Experiment', mat.exp, 'var(--ink)']);
  const max = Math.max(...rows.map(r => r[1]));
  return `<h3>The gap, method by method</h3><div class="bars">${rows.map(([n, g, c]) =>
    `<div class="bar1"><span>${n}</span><span class="t"><i style="width:${g / max * 100}%;--c:${c}"></i></span><b>${g.toFixed(2)} eV</b></div>`).join('')}</div>`;
}

/** One line of advice about the settings, the most important problem first. */
export function advice(mat, c, path) {
  if (!pathPieces(path).length) return 'Your path needs at least two points before the band script can run.';
  if (c.mode === 'fd' && c.h > .21) return `A spacing of ${c.h} Å is coarse. The energy then depends on where the atoms sit between the grid points. Use 0.2 Å or less.`;
  if (c.mode === 'lcao' && c.h > .25) return `A spacing of ${c.h} Å is too coarse for the density, also with orbitals. Use 0.2 Å.`;
  if (c.mode === 'pw' && c.ecut < 300) return `A cutoff of ${c.ecut} eV is low. Fine for a quick look, not for forces or pressure.`;
  if (mat.id === 'graphene' && !onMesh([1 / 3, 1 / 3, 0], c.k)) return `K is not on a ${c.k[0]} × ${c.k[1]} mesh. For graphene choose a multiple of 3, so the Dirac point is sampled and the Fermi level lands on it.`;
  if (mat.type === 'metal' && c.k[0] < 10) return 'Metals need dense meshes: the sharp edge between filled and empty states has to be sampled well.';
  if (c.k[0] < 4) return 'This mesh is very coarse. Compare it with a denser one before you trust the result.';
  if (c.mode === 'lcao' && mat.id === 'cscl') return 'Caesium gets a smaller basis here, because its dzp orbitals are too wide for this crystal and give false states. The page Modes shows it. Plane waves are also much quicker for CsCl.';
  if (c.mode === 'lcao') return `Atomic orbitals are good for the filled bands. The higher empty bands are only a rough picture. ${mat.planar ? 'For a layer with vacuum they are quicker than plane waves.' : 'For a small crystal like this one they are slower than plane waves.'} The page Modes compares them.`;
  if (c.mode === 'fd') return 'The grid gives the same bands as plane waves, but for a small cell it takes longer. The page Modes compares them.';
  if (mat.id === 'hbn' && c.ecut < 700) return 'Nitrogen needs a high cutoff. At 500 eV the gap of h-BN is 0.03 eV too small and the lowest band is 0.14 eV off. At 700 eV both errors are below 0.01 eV.';
  if (mat.id === 'graphene') return `K is on this mesh, because ${c.k[0]} is a multiple of 3. Good for graphene.`;
  return 'These settings are a reasonable start. The convergence test script shows whether they are good enough for your question.';
}
