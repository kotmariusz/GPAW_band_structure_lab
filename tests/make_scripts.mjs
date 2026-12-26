// Writes the scripts that the app generates into <outdir>/<version>/<material>/, the finished
// code of the levels into <outdir>/levels/, and the scripts of the other pages into <outdir>/pages/.
// node make_scripts.mjs outdir [quick]     quick = small settings, to test that they run
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { SCRIPTS, defaults, scriptText, HAND, MIRROR, PRESSURE, MODES, OPTIM } from '../js/codegen.js';
import { parsePath } from '../js/bands.js';
import { LEVELS } from '../js/levels.js';
const [out, quick] = process.argv.slice(2);
const mats = JSON.parse(readFileSync(new URL('../data/materials.json', import.meta.url)));
for (const version of ['25', '26']) for (const m of mats) {
  const c = { ...defaults(m), path: parsePath(m.suggested), version };
  if (quick) Object.assign(c, { ecut: 300, k: m.planar ? [3, 3, 1] : m.id === 'mos2bulk' ? [3, 3, 1] : [3, 3, 3], npoints: 16, fmax: .5 });
  const dir = `${out}/${version}/${m.id}`;
  mkdirSync(dir, { recursive: true });
  for (const k in SCRIPTS) {
    if (k === 'hse' && m.type === 'metal') continue;      // the app does not offer it either
    let s = scriptText(k, m, c);
    if (quick && k === 'conv') s = s.replace('[300, 400, 500, 600, 700]', '[250, 300]').replace(/for n in \[.*\]/, 'for n in [2, 3]');
    if (quick && k === 'relax') s = s.replace('PW(600)', 'PW(300)');
    writeFileSync(`${dir}/${SCRIPTS[k].file(m)}`, s);
  }
  // the same scripts on a grid and with orbitals: HSE06 needs plane waves, and the relaxation always uses them
  for (const mode of ['fd', 'lcao']) {
    mkdirSync(`${dir}/${mode}`, { recursive: true });
    for (const k of ['gs', 'bands', 'conv']) {
      let s = scriptText(k, m, { ...c, mode, h: quick ? .25 : .2 });
      if (quick && k === 'conv') s = s.replace(/for h in \[(\S+ \S+) .*\]/, (_, two) => `for h in [${two.replace(/,$/, '')}]`).replace("['sz(dzp)', 'szp(dzp)', 'dzp']", "['sz(dzp)', 'dzp']").replace(/for n in \[.*\]/, 'for n in [2, 3]');
      writeFileSync(`${dir}/${mode}/${SCRIPTS[k].file(m)}`, s);
    }
  }
}
const pages = `${out}/pages`;
mkdirSync(pages, { recursive: true });
for (const [name, lines] of [['silicon_by_hand', HAND], ['mirror_check', MIRROR], ['mos2_pressure', PRESSURE]]) {
  let s = lines.map(l => l.s).join('\n') + '\n';
  if (quick) s = s.replace('PW(600)', 'PW(300)').replace('fmax=0.002', 'fmax=0.5').replace('[0, 2, 5, 10]', '[0, 10]').replace(/'size': \(\d+, \d+, \d+\)/, "'size': (3, 3, 1)");
  writeFileSync(`${pages}/${name}.py`, s);
}
for (const { file, lines } of [...Object.values(MODES), ...Object.values(OPTIM)]) {
  let s = lines.map(l => l.s).join('\n') + '\n';
  if (quick) s = s.replace(/\(8, 8, 8\)|\(4, 4, 4\)/g, '(2, 2, 2)').replace(/\((12, 12|24, 24), 1\)/g, '(3, 3, 1)').replace(/PW\(400\)/g, 'PW(250)').replace(/'npoints': 100/, "'npoints': 16")
    .replace(/PW\(600\)/g, 'PW(350)').replace(/\(9, 9, 2\)/, '(3, 3, 1)').replace('error = 0.02 ', 'error = 5.0  ').replace(/\(6, 6, 6\)/, '(4, 4, 4)').replace('[12, 16, 20]', '[12, 16]').replace('0.5, 7)', '0.5, 3)');
  if (quick && !/race/.test(file)) s = s.replace(/fmax=[\d.]+/g, 'fmax=0.5');
  writeFileSync(`${pages}/${file}`, s);
}
const dir = `${out}/levels`;
mkdirSync(dir, { recursive: true });
LEVELS.forEach((l, i) => l.steps.filter(s => ['fill', 'write', 'note'].includes(s.type)).forEach((s, n) => {
  let code = s.solution ?? s.code.replace(/\{\{(\w+)\}\}/g, (_, k) => s.blanks[k].a);
  if (quick) code = code.replace(/\(8, 8, 8\)|\(4, 4, 4\)/g, '(2, 2, 2)').replace(/\(12, 12, 1\)/g, '(3, 3, 1)').replace(/PW\((400|500|700)\)/g, 'PW(250)').replace(/'npoints': \d+/, "'npoints': 16").replace(/fmax=0\.\d+/, 'fmax=0.5')
    .replace('# atoms and atoms.calc are ready', "from ase.build import bulk\nfrom ase.calculators.emt import EMT\natoms = bulk('Cu', a=3.6)\natoms.calc = EMT()");
  if (/import/.test(code)) writeFileSync(`${dir}/level${i + 1}_${n + 1}.py`, code + '\n');
}));
