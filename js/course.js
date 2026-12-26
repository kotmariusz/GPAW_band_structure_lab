// "Learn": the list of levels, and the steps inside a level.
import { load, recall, remember } from './store.js';
import { LEVELS, finalChecks } from './levels.js';
import { View3D, drawCell, drawZone, greek } from './view3d.js';
import { reciprocal, brillouinZone } from './lattice.js';
import { geometry, facing, verdict } from './explorer.js';
import { BandPlot } from './bandplot.js';
import { CodeView } from './codeview.js';
import { copyText } from './save.js';
import { SCRIPTS, defaults } from './codegen.js';
import { parsePath } from './bands.js';
import { highlight, esc, literal, unbalanced } from './python.js';
import { filmHtml } from './theory.js';
import { mountLab } from './convergence.js';
import { mountCompare } from './functionals.js';

const done = () => recall('done', {});
const tasksOf = l => l.steps.filter(s => ['ask', 'fill', 'write', 'path', 'final'].includes(s.type)).length;

export async function showCourse(root) {
  const d = done(), n = LEVELS.filter(l => d[l.id]).length;
  const next = LEVELS.find(l => !d[l.id]);
  root.innerHTML = `
  <section class="band stage">
    <h1>From a crystal to its bands in eleven levels</h1>
    <p class="lead">Each level explains one idea, shows it moving, and then has you write the code. By the end you have written every script a band structure needs.</p>
    <div class="progress" role="img" aria-label="${n} of ${LEVELS.length} levels finished"><i style="width:${n / LEVELS.length * 100}%"></i></div>
    <div class="row"><a class="btn" href="#level-${(next || LEVELS[0]).id}">${n === 0 ? 'Start with level 1' : next ? `Continue with level ${LEVELS.indexOf(next) + 1}` : 'Go through it again'}</a><span class="mut">${n} of ${LEVELS.length} finished</span></div>
  </section>
  <section class="band">
    <ol class="levels">${LEVELS.map((l, i) => `<li class="${d[l.id] ? 'done' : l === next ? 'now' : ''}"><a href="#level-${l.id}">
      <span class="no">${d[l.id] ? '✓' : i + 1}</span><span><h3>${l.title}</h3><p>${l.goal}</p></span><span class="st">${d[l.id] ? 'Finished' : ''}</span></a></li>`).join('')}</ol>
    <p class="small mut">Your progress is kept in this browser only.</p>
  </section>`;
}

export async function showLevel(root, id) {
  const i = LEVELS.findIndex(l => l.id === id), level = LEVELS[i];
  if (!level) { location.hash = 'learn'; return; }
  const mats = await load('materials'), total = tasksOf(level), solved = new Set(recall('solved-' + id, []));
  root.innerHTML = `
  <section class="band stage" style="padding-block:26px"><div class="lesson">
    <p><a href="#learn">All levels</a></p>
    <h1>${i + 1}. ${level.title}</h1><p class="lead">${level.goal}</p></div>
  </section>
  <section class="band" style="padding-top:6px"><div class="lesson" id="steps"></div></section>`;
  const host = root.querySelector('#steps');
  const ctx = {
    mats, mat: k => mats.find(m => m.id === k), level,
    solve(k) {
      if (solved.has(k)) return;
      solved.add(k);
      remember('solved-' + id, [...solved]);
      finish();
    },
    solved: k => solved.has(k)
  };
  for (const [k, s] of level.steps.entries()) {
    const el = document.createElement('section');
    el.className = 'step';
    host.append(el);
    await STEP[s.type](el, s, ctx, `${id}-${k}`);
  }
  const end = document.createElement('section');
  end.className = 'step';
  host.append(end);
  function finish() {
    const left = total - solved.size, all = left <= 0;
    if (all) remember('done', { ...done(), [id]: true });
    const nx = LEVELS[i + 1];
    end.innerHTML = all
      ? `<div class="end"><h2>Level ${i + 1} finished</h2><p>${nx ? `Next: ${nx.title}. ${nx.goal}` : 'You have written the whole workflow. Take your script to a machine with GPAW, or open Explore and try other materials.'}</p><div class="row"><a class="btn" href="${nx ? '#level-' + nx.id : '#explore'}">${nx ? `Go to level ${i + 2}` : 'Open Explore'}</a><a class="btn quiet" href="#learn">All levels</a></div></div>`
      : `<div class="row"><p class="mut">${left === 1 ? 'One task' : left + ' tasks'} left in this level.</p>${nx ? `<a class="btn quiet" href="#level-${nx.id}">Skip to level ${i + 2}</a>` : ''}</div>`;
  }
  finish();
}

const head = s => (s.h ? `<h2>${s.h}</h2>` : '') + [].concat(s.p || []).map(t => `<p>${t}</p>`).join('');

const STEP = {
  text(el, s) { el.innerHTML = head(s); },

  film(el, s) { el.innerHTML = filmHtml(s.id); },

  crystal(el, s, ctx) {
    const mat = ctx.mat(s.mat);
    let mode = 'crystal';
    el.innerHTML = `<div class="box"><div class="seg"><button aria-pressed="true">Crystal</button><button aria-pressed="false">Unit cell</button></div><canvas tabindex="0" aria-label="Crystal structure of ${mat.name}"></canvas><p class="small">${s.cap}</p></div>`;
    const v = new View3D(el.querySelector('canvas'), { yaw: 20, pitch: 50, scene: w => drawCell(w, { mat, mode }) });
    const [a, b] = el.querySelectorAll('.seg button');
    const set = m => { mode = m; a.setAttribute('aria-pressed', m === 'crystal'); b.setAttribute('aria-pressed', m === 'cell'); v.pitch = m === 'cell' ? 14 : 50; v.redraw(); };
    a.onclick = () => set('crystal'); b.onclick = () => set('cell');
  },

  ask(el, s, ctx, key) {
    el.innerHTML = `<h3>${s.q}</h3><div class="opts">${s.o.map(o => `<button>${o[0]}</button>`).join('')}</div><div class="fb" hidden aria-live="polite"></div>`;
    const bs = [...el.querySelectorAll('button')], fb = el.querySelector('.fb');
    const pick = i => {
      const [, ok, why] = s.o[i];
      bs.forEach((b, k) => { b.className = k === i ? (ok ? 'yes' : 'no') : ''; });
      fb.hidden = false; fb.className = 'fb ' + (ok ? 'yes' : 'no');
      fb.textContent = (ok ? 'Yes. ' : 'Not quite. ') + why;
      if (ok) ctx.solve(key);
    };
    bs.forEach((b, i) => { b.onclick = () => pick(i); });
    if (ctx.solved(key)) pick(s.o.findIndex(o => o[1]));
  },

  async fill(el, s, ctx, key) {
    const saved = recall('fill-' + key, {});
    const parts = s.code.split(/\{\{(\w+)\}\}/);
    // highlight the fixed text, then put the inputs between the pieces
    const marks = parts.map((p, i) => i % 2 ? `\u0001${p}\u0002` : p).join('');
    const html = highlight(marks).replace(/\u0001(\w+)\u0002/g, (_, id) => {
      const b = s.blanks[id];
      return `<input type="text" id="${key}-${id}" data-b="${id}" size="${b.w}" style="width:${b.w + 2.4}ch" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Missing piece: ${id}" value="${esc(saved[id] ?? '')}">`;
    });
    el.innerHTML = head(s) + `
      ${s.live ? '<div class="box"><canvas tabindex="0" aria-label="The cell you describe"></canvas><p class="small" id="live"></p></div>' : ''}
      <div class="codebox"><div class="lines fill">${html.split('\n').map(l => `<span class="ln">${l || ' '}</span>`).join('')}</div></div>
      <div class="row"><button class="btn ck">Check</button><button class="btn quiet hi">Hint</button><button class="btn quiet so" hidden>Show the answer</button></div>
      <div class="fb" hidden aria-live="polite"></div><div class="rw"></div>`;
    const ins = [...el.querySelectorAll('input')], fb = el.querySelector('.fb');
    const vals = () => Object.fromEntries(ins.map(i => [i.dataset.b, i.value]));
    const say = (c, t) => { fb.hidden = false; fb.className = 'fb ' + c; fb.innerHTML = t; };
    let tries = 0;
    const check = async () => {
      const v = vals(), msg = [];
      for (const i of ins) {
        const r = i.value.trim() ? s.blanks[i.dataset.b].ok(i.value, v) : 'Fill in every field.';
        i.classList.toggle('yes', r === true); i.classList.toggle('no', r !== true);
        if (r !== true && !msg.includes(r)) msg.push(r);
      }
      if (msg.length) {
        say('no', msg.map(esc).join('<br>'));
        if (++tries > 1) el.querySelector('.so').hidden = false;
        return;
      }
      say('yes', esc(await fillNumbers(s.done)));
      ctx.solve(key);
      if (s.reward) reward(el.querySelector('.rw'), s.reward, ctx);
    };
    el.querySelector('.ck').onclick = check;
    el.querySelector('.hi').onclick = () => { say('tipbox', esc(s.hint)); el.querySelector('.so').hidden = false; };
    el.querySelector('.so').onclick = () => { ins.forEach(i => { i.value = s.blanks[i.dataset.b].a; }); keep(); check(); };
    const live = s.live && liveCell(el, ctx.mat(s.live), vals);
    const keep = () => { remember('fill-' + key, vals()); live?.(); };
    ins.forEach(i => {
      i.oninput = () => { i.classList.remove('yes', 'no'); keep(); };
      i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
    });
    live?.();
    if (ctx.solved(key)) check();
  },

  write(el, s, ctx, key) { editor(el, { ...s, html: head(s) }, ctx, key); },

  async path(el, s, ctx, key) {
    const mat = ctx.mat(s.mat), data = await load('bands_' + mat.id), geo = geometry(mat);
    let path = ctx.solved(key) ? parsePath(s.judge ? 'LGXK' : 'GMKG') : [...s.start], k = null;
    el.innerHTML = head(s) + `<div class="box"><canvas tabindex="0" aria-label="Brillouin zone of ${mat.name}. Use the buttons to add points."></canvas>
      <div class="pathbar">${Object.keys(mat.special).map(l => `<button class="pt" data-pt="${l}">${greek(l)}</button>`).join('')}<button class="btn quiet" data-u>Undo</button><button class="btn quiet" data-c>Clear</button></div>
      <p class="pathout" aria-live="polite"></p></div><div class="bp"></div><div class="fb" hidden aria-live="polite"></div>`;
    const [yaw, pitch] = facing(geo);
    const add = l => { if (path.at(-1) !== l) path.push(l); upd(); };
    const view = new View3D(el.querySelector('canvas'), { yaw, pitch, onTap: add, scene: v => drawZone(v, { ...geo, path, k, showB: false }) });
    const plot = new BandPlot(el.querySelector('.bp'), { height: 260, onMove: x => { k = x; view.redraw(); } });
    const fb = el.querySelector('.fb');
    let moves = -1;
    const upd = () => {
      moves++;
      el.querySelector('.pathout').innerHTML = path.length ? path.map(l => `<b>${greek(l)}</b>`).join('<i>–</i>') : '<i>No points yet</i>';
      plot.set({ mat, data, path, xcs: ['PBE'], window: mat.window });
      view.redraw();
      let ok = false, msg = null;
      if (s.judge) {
        const [c, t, b] = verdict(mat, data.sets.PBE, data, path, 'PBE', moves > 5);
        ok = c === 'ok'; msg = path.length > 1 ? `${t}. ${b}` : null;
      } else {
        const r = s.test(path);
        ok = r === true; msg = r;
      }
      fb.hidden = !ok && !msg;
      fb.className = 'fb ' + (ok ? 'yes' : 'no');
      fb.textContent = ok ? (s.judge ? msg + ' ' : '') + s.done : msg || '';
      if (ok) ctx.solve(key);
    };
    el.querySelectorAll('[data-pt]').forEach(b => { b.onclick = () => add(b.dataset.pt); });
    el.querySelector('[data-u]').onclick = () => { path.pop(); upd(); };
    el.querySelector('[data-c]').onclick = () => { path = []; upd(); };
    upd();
  },

  stretch(el, s, ctx) {
    const mat = ctx.mat('graphene');
    let a = 2.46, c = 5;
    el.innerHTML = head(s) + `<div class="box"><div class="half"><canvas id="st-a" tabindex="0" aria-label="The crystal cell"></canvas><canvas id="st-b" tabindex="0" aria-label="Its Brillouin zone"></canvas></div>
      <label class="f">Width a: <output id="oa"></output><input id="stretch-a" type="range" min="2" max="4" step="0.01" value="${a}"></label>
      <label class="f">Height c: <output id="oc"></output><input id="stretch-c" type="range" min="2.5" max="10" step="0.1" value="${c}"></label></div>`;
    const h = Math.sqrt(3) / 2, cell = (x, z) => [[x, 0, 0], [-x / 2, x * h, 0], [0, 0, z]];
    // both drawings keep a fixed scale, so that a change of size is visible
    const big = brillouinZone(reciprocal(cell(2, 2.5))).edges.flat();
    const solid = { ...mat, planar: false, atoms: mat.atoms };
    const va = new View3D(el.querySelector('#st-a'), { yaw: 24, pitch: 16, scene: v => { drawCell(v, { mat: solid, mode: 'cell', cell: cell(a, c), frame: 10 }); } });
    const vb = new View3D(el.querySelector('#st-b'), {
      yaw: 24, pitch: 16,
      scene: v => { const rec = reciprocal(cell(a, c)); drawZone(v, { mat: { ...solid, special: { G: [0, 0, 0] } }, rec, bz: brillouinZone(rec), frame: big, stars: {} }); }
    });
    const upd = () => {
      el.querySelector('#oa').textContent = `${a.toFixed(2)} Å in the crystal, ${(2 * Math.PI / (a * h)).toFixed(2)} Å⁻¹ for b₁`;
      el.querySelector('#oc').textContent = `${c.toFixed(1)} Å in the crystal, ${(2 * Math.PI / c).toFixed(2)} Å⁻¹ for b₃`;
      va.redraw(); vb.redraw();
    };
    el.querySelector('#stretch-a').oninput = e => { a = +e.target.value; upd(); };
    el.querySelector('#stretch-c').oninput = e => { c = +e.target.value; upd(); };
    upd();
  },

  note(el, s) {
    el.innerHTML = head(s) + '<div></div>';
    new CodeView(el.lastElementChild).set('example.py', s.code.split('\n').map(x => ({ s: x })));
  },

  lab(el, s) { el.innerHTML = head(s) + '<div></div>'; return mountLab(el.lastElementChild, s.lab); },

  compare(el, s) { el.innerHTML = head(s) + '<div></div>'; return mountCompare(el.lastElementChild, s.mat); },

  final(el, s, ctx, key) {
    let id = recall('final-mat', s.choices[0]);
    el.innerHTML = `<label class="f" style="max-width:340px">Material<select id="final-mat">${s.choices.map(c => `<option value="${c}" ${c === id ? 'selected' : ''}>${ctx.mat(c).name}</option>`).join('')}</select></label><div class="lab"></div>`;
    const host = el.lastElementChild;
    const draw = () => {
      const mat = ctx.mat(id), fn = /=\s*(\w+)\(/.exec(mat.code[0])[1];
      host.innerHTML = '';
      editor(host, {
        html: `<p>${mat.about}</p>`, start: '', tall: true,
        keys: [`from ase.build import ${fn}`, 'from gpaw import GPAW, PW, FermiDirac', 'atoms = ', 'calc = GPAW(', 'mode=PW(500),', "xc='PBE',", "kpts={'size': (", "'gamma': True}", 'atoms.calc = calc', 'atoms.get_potential_energy()', "calc.write('gs.gpw')", 'calc.fixed_density(', "symmetry='off',", "kpts={'path': '", "'npoints': 100}", "convergence={'bands': ", 'band_structure()', "bs.plot(filename='bands.png')"],
        checks: finalChecks(mat), done: 'The script is complete. Copy it to a machine with GPAW and run it. Below is what you should get, up to small differences in the settings.',
        reward: { mat: id, path: mat.suggested }, reference: mat
      }, ctx, key, `${key}-${id}`);
    };
    el.querySelector('select').onchange = e => { id = e.target.value; remember('final-mat', id); draw(); };
    draw();
  }
};

/** A small code editor with a checklist. */
function editor(el, s, ctx, key, store = key) {
  el.insertAdjacentHTML('beforeend', `${s.html}
    <div class="codebox"><textarea class="code" id="code-${store}" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Your code" placeholder="${s.start ? '' : '# Start with the crystal'}" ${s.tall ? 'style="min-height:480px"' : 'style="min-height:240px"'}></textarea>
    <div class="keys" aria-label="Insert text">${[...(s.keys || []), '( )', '[ ]', '{ }', "' '", '=', ':', ',', '⇥'].map(k => `<button type="button">${esc(k)}</button>`).join('')}</div></div>
    <div class="row"><button class="btn ck">Check my code</button><button class="btn quiet so" hidden>${s.reference ? 'Show a complete script' : 'Show a solution'}</button><button class="btn quiet cp">Copy</button></div>
    <div class="fb" hidden aria-live="polite"></div>
    <ul class="todo">${s.checks.map(c => `<li><span>${c[0]}<small></small></span></li>`).join('')}</ul><div class="rw"></div>`);
  const ta = el.querySelector('textarea'), fb = el.querySelector('.fb'), lis = [...el.querySelectorAll('.todo li')];
  ta.value = recall('code-' + store) ?? s.start;
  let tries = 0;
  const insert = (t, back = 0) => {
    ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end');
    ta.selectionStart = ta.selectionEnd = ta.selectionEnd - back;
    ta.focus();
    remember('code-' + store, ta.value);
  };
  el.querySelectorAll('.keys button').forEach(b => {
    b.onpointerdown = e => e.preventDefault();           // keep the cursor and the phone keyboard
    b.onclick = () => {
      const k = b.textContent;
      if (k === '⇥') insert('    ');
      else if (/^. .$/.test(k)) insert(k.replace(' ', ''), 1);
      else insert(k);
    };
  });
  ta.addEventListener('beforeinput', e => {
    if (e.inputType !== 'insertLineBreak') return;
    const line = ta.value.slice(0, ta.selectionStart).split('\n').pop();
    e.preventDefault();
    insert('\n' + /^\s*/.exec(line)[0] + (/[:([{]\s*$/.test(line) ? '    ' : ''));
  });
  ta.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); insert('    '); } });
  ta.oninput = () => remember('code-' + store, ta.value);
  const check = () => {
    const c = ta.value, u = unbalanced(c);
    let bad = 0;
    s.checks.forEach(([, f], i) => {
      let r;
      try { r = f(c); } catch { r = 'I could not read this part. Look for a missing bracket or quote.'; }
      lis[i].className = r === true ? 'yes' : 'no';
      lis[i].querySelector('small').textContent = r === true ? '' : r;
      if (r !== true) bad++;
    });
    fb.hidden = false;
    if (u) { fb.className = 'fb no'; fb.textContent = `Line ${u.line}: this ${u.quote ? 'quote' : 'bracket'} ${u.s} has no partner.`; bad++; }
    else if (bad) { fb.className = 'fb no'; fb.textContent = bad === 1 ? 'Almost. One thing is left, marked below.' : `${bad} things are left, marked below.`; }
    else {
      fb.className = 'fb yes'; fb.textContent = s.done;
      ctx.solve(key);
      if (s.reward) reward(el.querySelector('.rw'), s.reward, ctx, s.reference);
    }
    if (++tries > 1) el.querySelector('.so').hidden = false;
  };
  el.querySelector('.ck').onclick = check;
  el.querySelector('.cp').onclick = e => copyText(ta.value, e.currentTarget);
  el.querySelector('.so').onclick = () => {
    if (s.reference) reward(el.querySelector('.rw'), s.reward, ctx, s.reference);
    else { ta.value = s.solution; remember('code-' + store, ta.value); check(); }
  };
  if (ctx.solved(key) && ta.value.trim() && ta.value !== s.start) check();
}

/** Show what the finished script would give, from the stored results. */
async function reward(host, r, ctx, reference) {
  const mat = ctx.mat(r.mat), data = await load('bands_' + r.mat);
  host.innerHTML = `<h3>${mat.name}, PBE bands</h3><div></div>${reference ? '<h3 style="margin-top:20px">A complete script to compare with</h3><div></div>' : ''}`;
  const [, plot, , code] = host.children;
  new BandPlot(plot, { height: 340 }).set({ mat, data, path: parsePath(r.path), xcs: ['PBE'], window: mat.window });
  if (reference) {
    const cfg = { ...defaults(mat), path: parsePath(r.path) };
    const gs = SCRIPTS.gs.lines(mat, cfg), b = SCRIPTS.bands.lines(mat, cfg);
    new CodeView(code).set(`${mat.id}_all.py`, [...gs, { s: '' }, ...b.slice(b.findIndex(l => l.s.startsWith('calc =')))]);
  }
}

/** Redraw the cell of a layer while the learner types a and vacuum. */
function liveCell(el, mat, vals) {
  const cv = el.querySelector('canvas'), out = el.querySelector('#live');
  let a = 2.46, v = 7.5;
  const view = new View3D(cv, {
    yaw: 20, pitch: 14, scene: w => {
      const H = 2 * v, m = { ...mat, atoms: mat.atoms.map(x => ({ ...x, f: [x.f[0], x.f[1], .5] })) };
      drawCell(w, { mat: m, mode: 'cell', cell: [[a, 0, 0], [-a / 2, a * Math.sqrt(3) / 2, 0], [0, 0, H]] });
    }
  });
  return () => {
    const x = vals(), na = literal(x.a), nv = literal(x.v);
    if (na > .5 && na < 20) a = na;
    if (nv > .5 && nv < 40) v = nv;
    out.textContent = `Cell: ${a} Å wide, ${+(2 * v).toFixed(2)} Å tall. Neighbouring carbon atoms are ${(a / Math.sqrt(3)).toFixed(2)} Å apart${a / Math.sqrt(3) > 1.6 || a / Math.sqrt(3) < 1.25 ? ', but in graphene they are 1.42 Å apart' : ''}.`;
    view.redraw();
  };
}

/** Put numbers from the data files into a text: {{hse:si}} */
async function fillNumbers(t) {
  const m = /\{\{hse:(\w+)\}\}/.exec(t);
  if (!m) return t;
  const d = await load('bands_' + m[1]);
  return t.replace(m[0], d.sets.HSE06 ? d.sets.HSE06.gap.toFixed(2) : 'about 1.2');
}
