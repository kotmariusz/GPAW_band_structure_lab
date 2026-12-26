// The course: eleven levels. Text and code only; course.js draws the steps.
// Checks return true, or a message that explains what to change.
import { call, literal, strip } from './python.js';

const num = s => { const v = literal(String(s).trim()); return typeof v === 'number' ? v : NaN; };
const bare = s => String(s).trim().replace(/^['"]|['"]$/g, '');
const range = (lo, hi, low, high, nan = 'This should be a number.') => s => {
  const v = num(s);
  return Number.isNaN(v) ? nan : v < lo ? low : v > hi ? high : true;
};
const want = (list, msg) => s => list.includes(bare(s)) || (typeof msg === 'function' ? msg(bare(s)) : msg);

export const LEVELS = [
  {
    id: 'crystal', title: 'Build a crystal', goal: 'Describe a material to the computer: a cell and the atoms inside it.',
    steps: [
      { type: 'text', h: 'A crystal is one box, repeated', p: ['The <b>unit cell</b> is the box: three vectors, a₁, a₂ and a₃. The atoms inside it are the <b>basis</b>. Copy the box in every direction and you have the whole crystal. That is all the computer needs to know.'] },
      { type: 'crystal', mat: 'graphene', cap: 'Bright atoms belong to the cell. The paler ones are copies. Drag to turn it.' },
      { type: 'ask', q: 'Every ring of graphene has six atoms. How many do you have to describe?', o: [
        ['Six', 0, 'Each ring shares its atoms with the rings around it. Count the bright atoms in the drawing.'],
        ['Two', 1, 'Two atoms and two vectors in the plane give the whole sheet.'],
        ['One', 0, 'One atom per cell gives a triangular lattice. The honeycomb needs two, because neighbouring atoms see their own neighbours in opposite directions.']] },
      { type: 'fill', h: 'Write it in Python', p: 'ASE has a function for layers like graphene. Fill in the lattice constant and the vacuum, both in ångström. The drawing follows what you type.', live: 'graphene',
        code: "from ase.build import graphene\n\natoms = graphene('C2', a={{a}}, vacuum={{v}})\nprint(atoms.cell)",
        blanks: {
          a: { w: 5, a: '2.46', ok: s => {
            const v = num(s);
            if (Number.isNaN(v)) return 'The lattice constant is a number, in ångström.';
            if (Math.abs(v - 1.42) < .03) return '1.42 Å is the distance between two carbon atoms. The lattice constant is √3 times that.';
            if (v > 2.4 && v < 2.52) return true;
            if (v > .2 && v < .3) return 'That looks like nanometres. ASE works in ångström: 1 nm = 10 Å.';
            if (v > 100) return 'That looks like picometres. ASE works in ångström: 100 pm = 1 Å.';
            return 'The measured value is 2.46 Å. Try a number close to that.';
          } },
          v: { w: 4, a: '7.5', ok: range(6, 15, 'The sheet still feels its copies. Leave at least 6 Å on each side.', 'It works, but empty space costs computer time. 7 to 10 Å on each side is usually enough.') }
        },
        hint: 'Carbon atoms in graphene are 1.42 Å apart. Multiply by √3 for the lattice constant. For the vacuum, think of about 15 Å between copies, half of it on each side.',
        done: 'You have described graphene completely: two vectors in the plane, one across the vacuum, and two atoms.' },
      { type: 'write', h: 'Now silicon, on your own', p: 'The function <code>bulk(name, structure, a=…)</code> builds simple solids. Silicon has the <code>diamond</code> structure with a = 5.431 Å. Write the import and create <code>atoms</code>.',
        start: 'from ase.build import ', keys: ['bulk', 'atoms = ', "'Si'", "'diamond'", 'a=', '5.431'],
        checks: [
          ['Import <code>bulk</code> from <code>ase.build</code>', c => /from\s+ase\.build\s+import\s+[^\n]*\bbulk\b/.test(strip(c)) || 'The first line should read: from ase.build import bulk'],
          ["Call <code>bulk</code> for silicon in the diamond structure", c => {
            const b = call(c, 'bulk');
            if (!b) return "Start with atoms = bulk('Si', …)";
            if (literal(b.args[0] ?? b.kw.name) !== 'Si') return "The first argument is the element, as text: 'Si'";
            return literal(b.args[1] ?? b.kw.crystalstructure) === 'diamond' || "The second argument is the structure: 'diamond'";
          }],
          ['Lattice constant 5.431 Å', c => {
            const b = call(c, 'bulk'), v = b && literal(b.kw.a ?? b.args[2]);
            return typeof v !== 'number' ? 'Add a=5.431' : Math.abs(v - 5.431) < .05 || `You wrote ${v}. Silicon has 5.431 Å.`;
          }],
          ['Keep the result in <code>atoms</code>', c => /^\s*atoms\s*=\s*bulk\b/m.test(strip(c)) || 'Give the crystal a name: atoms = bulk(…)']],
        solution: "from ase.build import bulk\n\natoms = bulk('Si', 'diamond', a=5.431)",
        done: 'That is a full description of silicon. ASE chose the small cell with two atoms, not the cube with eight.' }
    ]
  },
  {
    id: 'zone', title: 'Into reciprocal space', goal: 'See where the Brillouin zone comes from, and why its shape decides your k-points.',
    steps: [
      { type: 'text', h: 'Electrons in a crystal are waves', p: ['Each wave has a label, <b>k</b>, that says how much its phase turns from one cell to the next. The space of all k has a lattice of its own, with vectors b₁, b₂, b₃. They are fixed by the crystal: a<sub>i</sub>&nbsp;·&nbsp;b<sub>j</sub> is 2π when i = j, and 0 otherwise.', 'Two k that differ by a reciprocal lattice vector describe the same wave. So one cell of reciprocal space is enough. The one we use holds every point that is closer to the origin than to any other lattice point: the <b>first Brillouin zone</b>.'] },
      { type: 'film', id: 'zone' },
      { type: 'stretch', h: 'Long here means short there', p: 'Change the cell and watch the zone. Real space is on the left, reciprocal space on the right.' },
      { type: 'ask', q: 'You double the empty space above a graphene sheet. What happens to its Brillouin zone?', o: [
        ['It becomes half as tall', 1, 'Twice the length in real space is half the length in reciprocal space. With enough vacuum the zone is a thin slice.'],
        ['It becomes twice as tall', 0, 'It goes the other way. Try the height slider above.'],
        ['Nothing, vacuum has no atoms', 0, 'The zone depends on the cell vectors, not on the atoms. Try the height slider above.']] },
      { type: 'fill', h: 'Use it: how many k-points across the vacuum?', p: 'A k-mesh samples the zone in three directions. Your graphene cell is 15 Å tall and only 2.46 Å wide.',
        code: "kpts = {'size': (12, 12, {{n}}), 'gamma': True}",
        blanks: { n: { w: 3, a: '1', ok: s => {
          const v = num(s);
          return v === 1 || (Number.isNaN(v) ? 'This should be a whole number.' : v < 1 ? 'You need at least one point in every direction.' : 'The zone is a thin slice along this direction, so the extra points would repeat almost the same calculation.');
        } } },
        hint: 'How tall is the zone when the cell is tall?', done: 'One point across the vacuum. You will write (n, n, 1) for every single layer. Stacked layers, as in bulk MoS₂, need more.' },
      { type: 'note', h: 'Try it on your computer', p: 'ASE can draw the zone of any cell:', code: "from ase.build import bulk\nimport matplotlib.pyplot as plt\n\natoms = bulk('Si', 'diamond', a=5.431)\nlattice = atoms.cell.get_bravais_lattice()\nprint(lattice)\nlattice.plot_bz()\nplt.show()" }
    ]
  },
  {
    id: 'path', title: 'Choose a path', goal: 'Pick high-symmetry points so that the plot shows what matters.',
    steps: [
      { type: 'text', h: 'A band structure is a cut through a landscape', p: ['Every k has its own list of energies. For a layer you could draw them as hills over the zone. For a solid you cannot draw them at all. So we walk along straight lines between special points and plot the energies we meet.', 'The special points have names. Γ is always the centre. The others depend on the lattice: in a hexagon, K is a corner and M the middle of an edge.'] },
      { type: 'film', id: 'path' },
      { type: 'path', mat: 'graphene', h: 'Walk through graphene', p: 'Draw the usual path Γ – M – K – Γ. Tap the points in the zone or the buttons below it.', start: [],
        test: p => p.join('') === 'GMKG' || (p.length > 4 ? 'That is too long. Clear it and start again with Γ.' : null), done: 'This is the usual path for graphene. The two bands meet at K.' },
      { type: 'ask', q: 'Someone plots only Γ – M – Γ and reports that graphene is a semiconductor. What went wrong?', o: [
        ['The path misses K', 1, 'The bands touch only at K. Along Γ–M there is a gap of a few eV everywhere, so the plot looks like a semiconductor.'],
        ['The cutoff was too low', 0, 'A low cutoff shifts the bands a little. It does not open a gap of several eV.'],
        ['PBE cannot describe graphene', 0, 'PBE gets the touching bands right: they follow from the symmetry of the honeycomb.']] },
      { type: 'path', mat: 'si', h: 'Find the real gap of silicon', p: 'This path, L – Γ – K, is not good enough. Change it until the message turns green.', start: ['L', 'G', 'K'], judge: true,
        done: 'The lowest empty state sits between Γ and X, at no special point at all. A path has to cross the right line, not only touch the right corners.' },
      { type: 'fill', h: 'Write the path in code', p: 'ASE and GPAW take the path as text. Write the graphene path you walked above, and choose how many points to compute along it.',
        code: "kpts = {'path': '{{p}}', 'npoints': {{n}}}",
        blanks: {
          p: { w: 7, a: 'GMKG', ok: s => {
            const v = bare(s);
            if (/[Γγ]/.test(v)) return 'In code, Γ is written as G.';
            if (/[a-z]/.test(v)) return 'Point names are capital letters.';
            if (/[^GMK,]/.test(v)) return 'A hexagonal layer has only G, M and K. Write them without spaces or dashes.';
            if (!v.includes('K')) return 'The path has to pass through K.';
            return v === 'GMKG' || v === 'GKMG' || 'Start and end at G, and visit both M and K.';
          } },
          n: { w: 4, a: '120', ok: range(40, 1000, 'With so few points the lines look jagged. Points on a path are cheap: use 60 or more.', 'More than you need. 100 to 300 points give a smooth curve.') }
        }, hint: 'Γ is written as G. No spaces, no dashes.', done: 'That is the whole path, in one line.' }
    ]
  },
  {
    id: 'density', title: 'The ground state', goal: 'Run the self-consistent loop and know what every setting does.',
    steps: [
      { type: 'text', h: 'The density comes first', p: ['The electrons move in a potential that they create themselves. So the program goes round in a circle: guess a density, build the potential, solve for the wave functions, add them up to a new density. When the new density equals the old one, the calculation is <b>self-consistent</b>.'] },
      { type: 'film', id: 'scf' },
      { type: 'fill', h: 'Set up GPAW', p: 'Fill in the four choices that matter: the cutoff, the functional, the k-mesh and the smearing.',
        code: "from ase.build import graphene\nfrom gpaw import GPAW, PW, FermiDirac\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\natoms.calc = GPAW(mode=PW({{e}}),\n                  xc='{{xc}}',\n                  kpts={'size': ({{k}}, {{k2}}, 1), 'gamma': True},\n                  occupations=FermiDirac({{w}}),\n                  txt='graphene_gs.txt')\nenergy = atoms.get_potential_energy()\natoms.calc.write('graphene_gs.gpw')",
        blanks: {
          e: { w: 4, a: '500', ok: range(400, 900, 'Carbon has sharply varying wave functions. Start at 400 eV or more.', 'This works but is slow. 400 to 600 eV is enough for carbon bands.', 'The cutoff is a number in eV.') },
          xc: { w: 6, a: 'PBE', ok: want(['PBE', 'LDA', 'RPBE', 'revPBE'], v => /pbesol/i.test(v) ? 'PBEsol is good for lattice constants, but GPAW comes without datasets for it. Start with PBE.' : /hse|pbe0|b3lyp/i.test(v) ? 'Hybrids are expensive. Start with PBE; level 7 adds HSE06 on top.' : 'Use PBE, the usual starting point. Capital letters matter.') },
          k: { w: 3, a: '12', ok: s => {
            const v = num(s);
            if (Number.isNaN(v) || v % 1) return 'This should be a whole number.';
            if (v < 9) return 'Too coarse for graphene. Try 9 or more.';
            if (v % 3) return `K is not on a ${v} × ${v} mesh. Choose a multiple of 3, and the mesh hits the point where the bands touch.`;
            return v <= 36 || 'More than you need for a first run.';
          } },
          k2: { w: 3, a: '12', ok: (s, all) => num(s) === num(all.k) || 'a₁ and a₂ have the same length, so use the same number in both directions.' },
          w: { w: 5, a: '0.01', ok: s => {
            const v = num(s);
            if (Number.isNaN(v)) return 'The width is a number in eV.';
            if (v <= 0) return 'The width has to be larger than zero.';
            return v <= .1 || `${v} eV is like heating the electrons to ${Math.round(v * 11604.5 / 100) * 100} K. Use 0.1 eV or less.`;
          } }
        },
        hint: 'Cutoff 400 to 600 eV. PBE. A multiple of 3 for the mesh, twice. Smearing around 0.01 to 0.05 eV.',
        done: 'This script runs in under a minute on a laptop and leaves you graphene_gs.gpw, the file every later step starts from.' },
      { type: 'ask', q: 'The log file says “Converged after 14 iterations”. What do you know now?', o: [
        ['The density no longer changes from step to step', 1, 'That is all. Whether the cutoff and the k-mesh are good enough is a separate question, and the program cannot answer it for you.'],
        ['The cutoff and the k-mesh are good enough', 0, 'The loop converges for any cutoff and any mesh, good or bad. Testing them is your job, in the next level.'],
        ['The structure has the lowest energy', 0, 'The atoms have not moved at all. Relaxing them is a separate step, in level 8.']] }
    ]
  },
  {
    id: 'convergence', title: 'Is it converged?', goal: 'Test the k-mesh and the cutoff, and see why graphene cares about K.',
    steps: [
      { type: 'text', h: 'The program always prints a number', p: ['A convergence test tells you whether to believe it. Change one setting, keep all the others, and watch the quantity you care about. When it stops moving, stop.'] },
      { type: 'film', id: 'mesh' },
      { type: 'lab', lab: 'graphene', h: 'Move the mesh, watch the Fermi level', p: 'Each position of the slider is a real GPAW ground state.' },
      { type: 'ask', q: 'Which of these Γ-centred meshes has a point exactly at K?', o: [
        ['8 × 8', 0, 'K sits at (⅓, ⅓), and ⅓ is not a multiple of ⅛.'],
        ['10 × 10', 0, 'K sits at (⅓, ⅓), and ⅓ is not a multiple of 1⁄10.'],
        ['12 × 12', 1, 'K sits at (⅓, ⅓) = (4⁄12, 4⁄12). Every multiple of 3 works.'],
        ['16 × 16', 0, 'Denser, but ⅓ is not a multiple of 1⁄16. For the Fermi level of graphene, 12 × 12 beats 16 × 16.']] },
      { type: 'write', h: 'Write the test', p: 'Finish the loop so that it runs graphene with several meshes and prints the energy per atom. Use at least four meshes, and only ones that contain K, so that you compare like with like.',
        start: "from ase.build import graphene\nfrom gpaw import GPAW, PW\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\n\nfor n in [ ]:\n    atoms.calc = GPAW(mode=PW(500), xc='PBE',\n                      kpts={'size': ( , , 1), 'gamma': True},\n                      txt=f'k{n}.txt')\n    energy = \n    print(n, energy)\n",
        keys: ['3, 6, 9, 12', 'n', 'atoms.get_potential_energy()', ' / len(atoms)', ' / 2'],
        checks: [
          ['Loop over at least four meshes', c => {
            const m = /for\s+\w+\s+in\s+(\[[^\]]*\]|\([^)]*\)|range\([^)]*\))/.exec(strip(c));
            if (!m) return 'Keep the line: for n in [ … ]:';
            const v = m[1].startsWith('range') ? rng(m[1]) : literal(m[1]);
            return Array.isArray(v) && v.length >= 4 ? true : 'Put at least four numbers in the list, for example 3, 6, 9, 12.';
          }],
          ['Every mesh contains K', c => {
            const m = /for\s+\w+\s+in\s+(\[[^\]]*\]|\([^)]*\)|range\([^)]*\))/.exec(strip(c));
            const v = m && (m[1].startsWith('range') ? rng(m[1]) : literal(m[1]));
            if (!Array.isArray(v) || !v.length) return 'Fill in the list first.';
            const bad = v.filter(x => x % 3);
            return !bad.length || `${bad.join(', ')} ${bad.length > 1 ? 'are' : 'is'} not a multiple of 3.`;
          }],
          ['Use the loop variable in <code>kpts</code>', c => {
            const v = /for\s+(\w+)\s+in/.exec(strip(c))?.[1], k = call(c, 'GPAW')?.kw.kpts;
            if (!k) return 'GPAW needs kpts={…}.';
            return new RegExp(`\\(\\s*${v}\\s*,\\s*${v}\\s*,\\s*1\\s*\\)`).test(k) || `The size should be (${v}, ${v}, 1).`;
          }],
          ['Compute the energy per atom', c => {
            const s = strip(c);
            if (!/get_potential_energy\(\)/.test(s)) return 'Ask for the energy with atoms.get_potential_energy().';
            return /get_potential_energy\(\)\s*\/\s*(2|len\(\s*atoms\s*\))/.test(s) || /energy\s*\/\s*(2|len\(\s*atoms\s*\))/.test(s) || 'Divide by the number of atoms, len(atoms), so you can compare different cells.';
          }],
          ['Print the result', c => /print\(/.test(strip(c)) || 'Print n and the energy.']],
        solution: "from ase.build import graphene\nfrom gpaw import GPAW, PW\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\n\nfor n in [3, 6, 9, 12, 15]:\n    atoms.calc = GPAW(mode=PW(500), xc='PBE',\n                      kpts={'size': (n, n, 1), 'gamma': True},\n                      txt=f'k{n}.txt')\n    energy = atoms.get_potential_energy() / len(atoms)\n    print(n, energy)\n",
        done: 'Run it and compare neighbouring lines. When the change is below your tolerance, take the smaller mesh.' }
    ]
  },
  {
    id: 'bands', title: 'The band structure', goal: 'Turn the saved density into bands along your path.',
    steps: [
      { type: 'text', h: 'Freeze the density, then walk', p: ['The density from level 4 already contains everything about the potential. Keep it fixed, and each k-point on the path becomes a small, separate problem. That is why a band run is quick, even with hundreds of points.'] },
      { type: 'ask', q: 'Why not use the k-path for the ground state as well, and save a step?', o: [
        ['A path is not a fair sample of the zone', 1, 'The density is an average over the whole zone. A few lines through it give the wrong average, and so the wrong potential.'],
        ['GPAW does not accept paths there', 0, 'It would run, and that is the danger: the result looks fine and is wrong.'],
        ['The path has too many points', 0, 'The number is not the problem. The points sit in the wrong places for an average.']] },
      { type: 'fill', h: 'Write the band script', p: 'It starts from the file you saved in level 4.',
        code: "from gpaw import GPAW\n\ncalc = GPAW('{{f}}').{{m}}(\n    nbands=16,\n    symmetry='{{s}}',\n    kpts={'path': 'GMKG', 'npoints': 120},\n    convergence={'bands': {{b}}},\n    txt='graphene_bands.txt')\n\nbs = calc.band_structure().subtract_reference()\nbs.plot(filename='graphene_bands.png', emin=-20, emax=10)",
        blanks: {
          f: { w: 16, a: 'graphene_gs.gpw', ok: s => /^[\w./-]+\.gpw$/.test(bare(s)) || (/\.txt$/.test(s) ? 'The .txt file is only the log. The density is in the .gpw file.' : 'Load the file that you wrote in level 4. Its name ends in .gpw.') },
          m: { w: 14, a: 'fixed_density', ok: want(['fixed_density'], 'The method keeps the density fixed. Its name says so, with an underscore.') },
          s: { w: 4, a: 'off', ok: want(['off'], 'You want every k-point on the path, so symmetry should be switched off.') },
          b: { w: 3, a: '8', ok: s => {
            const v = num(s);
            if (Number.isNaN(v)) return 'This should be a whole number.';
            if (v <= 4) return 'Graphene has four filled bands. Ask for more, or the empty bands above the Fermi level are not converged.';
            return v <= 12 || 'Keep a few spare bands: with nbands=16, converge 8 to 12.';
          } }
        },
        hint: 'File: graphene_gs.gpw. Method: fixed_density. Symmetry: off. Bands: more than the four filled ones.',
        done: 'Here is what this calculation gives. These are real numbers from GPAW, not a sketch.', reward: { mat: 'graphene', path: 'GMKG' } },
      { type: 'ask', q: 'You see kinks in the bands high above the Fermi level, and smooth lines below it. What do you try first?', o: [
        ['Converge more bands', 1, 'By default only the filled bands are converged. In silicon that leaves the upper empty bands wrong by up to 0.35 eV. Raise the number in convergence={\'bands\': …}, and keep some spare bands above it.'],
        ['A denser k-mesh in the ground state', 0, 'The mesh changes the density, and with it all bands at once. Kinks only in the empty bands point to those bands.'],
        ['A different functional', 0, 'The functional shifts bands. It does not make them rough.']] }
    ]
  },
  {
    id: 'functional', title: 'Choose a functional', goal: 'Know what LDA, PBE and HSE06 can and cannot tell you.',
    steps: [
      { type: 'text', h: 'One term is a guess', p: ['Density functional theory is exact, except for one term that nobody knows: the <b>exchange-correlation energy</b>. A functional is a recipe for it. LDA looks only at the density at each point. PBE also looks at how fast it changes. HSE06 mixes in a part of the exact exchange, which costs much more.'] },
      { type: 'film', id: 'ladder' },
      { type: 'compare', mat: 'si', h: 'Silicon, three ways', p: 'Switch the functionals on and off. The shapes hardly change; the empty bands move up.' },
      { type: 'ask', q: 'You need a good number for the band gap of a semiconductor. What do you do?', o: [
        ['Relax and test with PBE, then compute the gap with HSE06', 1, 'A common and sensible route: the cheap functional for the structure and the density, the expensive one for the gap.'],
        ['Use PBE with a very dense k-mesh', 0, 'More k-points make the PBE gap more precise, not more correct. PBE gaps are too small by their nature.'],
        ['Use LDA, because it is older and well tested', 0, 'LDA gaps are as small as PBE gaps, or smaller.']] },
      { type: 'ask', q: 'You want the distance between the layers of bulk MoS₂. What does plain PBE miss?', o: [
        ['Van der Waals forces', 1, 'PBE hardly binds the layers at all. Add a correction such as D3, or use a van der Waals functional.'],
        ['Spin–orbit coupling', 0, 'That splits the bands near K. It has almost no effect on the distance between layers.'],
        ['Exact exchange', 0, 'Exchange alone does not pull the layers together either. The attraction comes from electrons that move in step.']] },
      { type: 'fill', h: 'HSE06 on top of PBE', p: 'HSE06 needs the wave functions, not only the density. This script takes the PBE ground state of silicon from an 8 × 8 × 8 mesh, computes the empty bands as well, and evaluates HSE06 once on those states. It runs in GPAW 25.7 and newer.',
        code: "from gpaw import GPAW\nfrom gpaw.hybrids.eigenvalues import non_self_consistent_eigenvalues\n\ncalc = GPAW('si_gs.gpw').fixed_density(\n    nbands=16,\n    convergence={'bands': {{b}}},\n    txt='si_hse.txt')\ncalc.write('si_hse.gpw', mode='{{m}}')\n\npbe, v_pbe, v_hse = non_self_consistent_eigenvalues(\n    'si_hse.gpw', '{{x}}', n1=0, n2=8)\nhse = pbe - v_pbe + v_hse\n\nfilled = {{v}}\ngap = hse[0, :, filled].min() - hse[0, :, filled - 1].max()\nprint('HSE06 gap:', gap, 'eV')",
        blanks: {
          b: { w: 3, a: '8', ok: range(8, 14, 'The next step asks for the first eight bands, n2=8. All of them have to be converged.', 'Keep a few spare bands: with nbands=16, converge 8 to 12.', 'This should be a whole number.') },
          m: { w: 5, a: 'all', ok: want(['all'], "Without mode='all' the file holds no wave functions, and HSE06 stops with an error.") },
          x: { w: 6, a: 'HSE06', ok: want(['HSE06'], 'The name of the hybrid functional, in capital letters: HSE06.') },
          v: { w: 3, a: '4', ok: s => num(s) === 4 || (num(s) === 8 ? 'Eight valence electrons fill four bands, two electrons each.' : 'Count: two silicon atoms, four valence electrons each, two electrons per band.') }
        }, hint: 'Converge as many bands as you hand over with n2. The word that saves everything is all. Silicon has 8 valence electrons, and two fit in every band.',
        done: 'This prints 1.17 eV, the same as the measured gap. That is luck: no point of the mesh lies on the lowest empty state. Along the path HSE06 gives {{hse:si}} eV, and PBE 0.57 eV.' }
    ]
  },
  {
    id: 'pressure', title: 'Forces and pressure', goal: 'Relax a crystal under pressure, and converge what the relaxation really uses.',
    steps: [
      { type: 'text', h: 'Two slopes of the same energy', p: ['Move an atom, and the energy changes: that slope is the <b>force</b>. Squeeze the cell, and it changes again: that slope is the <b>stress</b>, and its average, with a minus sign, is the pressure. A relaxation follows both slopes downhill until the forces vanish and the inner pressure balances the pressure you apply.', 'So the energy is not what you have to converge here. The slopes are.'] },
      { type: 'film', id: 'force' },
      { type: 'lab', lab: 'mos2', h: 'Bulk MoS₂: which one settles first?', p: 'Every point is a GPAW calculation of the same crystal. Only the cutoff changes.' },
      { type: 'ask', q: 'With a low cutoff your forces look converged. Can you relax the cell at 5 GPa?', o: [
        ['Not yet, check the pressure too', 1, 'The pressure needs a higher cutoff than the forces. If it is wrong by 1 GPa, you relax to the wrong volume, although every force is zero at the end.'],
        ['Yes, forces are all that matters', 0, 'That holds when only the atoms move. Once the cell may change, the stress decides its size.'],
        ['Yes, if the energy is converged', 0, 'Total energies can look settled while their slope with volume is still wrong.']] },
      { type: 'fill', h: 'Relax diamond at 5 GPa', p: 'Fill in the cutoff, the pressure with its unit, and the largest force you accept at the end.',
        code: "from ase.build import bulk\nfrom ase.filters import FrechetCellFilter\nfrom ase.optimize import BFGS\nfrom ase.units import GPa\nfrom gpaw import GPAW, PW\n\natoms = bulk('C', 'diamond', a=3.567)\natoms.calc = GPAW(mode=PW({{e}}), xc='PBE',\n                  kpts={'size': (8, 8, 8), 'gamma': True},\n                  convergence={'density': 1e-6},\n                  txt='diamond_relax.txt')\n\ncell = FrechetCellFilter(atoms, scalar_pressure={{p}} * {{u}})\nBFGS(cell).run(fmax={{f}})\nprint(atoms.cell.cellpar())",
        blanks: {
          e: { w: 4, a: '700', ok: range(700, 1000, 'Forces and bands may be fine at this cutoff, but the pressure is not: at 500 eV it is still wrong by 1 GPa, at 600 eV by 0.7 GPa. Go to 700 eV or more.', 'This works but is slow. 700 to 800 eV is enough for diamond.', 'The cutoff is a number in eV.') },
          p: { w: 3, a: '5', ok: s => num(s) === 5 || (num(s) === -5 ? 'Squeezing is a positive pressure.' : 'The task asks for 5 GPa.') },
          u: { w: 5, a: 'GPa', ok: want(['GPa'], 'ASE measures pressure in eV/Å³. Multiply by the unit GPa, imported above, to convert.') },
          f: { w: 6, a: '0.01', ok: range(.0005, .05, 'Smaller than the numerical noise in the forces. The optimiser would never stop.', 'Too loose. Use 0.05 eV/Å at most, and 0.01 for bands and phonons.', 'This should be a number in eV/Å.') }
        }, hint: 'Choose the cutoff for the pressure: 700 to 800 eV. Pressure 5 * GPa. fmax around 0.01 eV/Å.',
        done: 'The cell shrinks until the crystal pushes back with 5 GPa. With 700 eV the three cell vectors end at 2.516 Å, which is a = 3.558 Å for the cube. Then compute the bands again, and compare.' },
      { type: 'ask', q: 'You compare the gap at 0 and at 5 GPa. What must be the same in both runs?', o: [
        ['Cutoff, functional, smearing and the density of the k-mesh', 1, 'Then most of the remaining error is the same in both and drops out of the difference.'],
        ['Only the functional', 0, 'A different cutoff or mesh adds its own shift, and you cannot tell it from the effect of pressure.'],
        ['The lattice constant', 0, 'That is exactly what the pressure changes.']] }
    ]
  },
  {
    id: 'relax', title: 'Let it relax', goal: 'Let the atoms find their places in a few DFT runs, and know when to trust the end.',
    steps: [
      { type: 'text', h: 'Who decides the next step?', p: ['DFT gives the forces for one structure. Something else has to decide where the atoms go next, and that is the <b>optimiser</b>. A good one learns how stiff the crystal is in every direction, and then needs only a few runs.'] },
      { type: 'film', id: 'downhill' },
      { type: 'ask', q: 'The same shaken silicon crystal took BFGS 14 force calls, and FIRE 37. Why?', o: [
        ['BFGS learns the curvature and can aim', 1, 'FIRE only knows the force of the moment. With DFT every extra call is a full run, so learning pays.'],
        ['FIRE goes on to smaller forces', 0, 'Both stop at the same fmax. They only take different ways.'],
        ['BFGS works with less exact forces', 0, 'Both get the same forces from the same GPAW settings. Only the choice of the next step differs.']] },
      { type: 'fill', h: 'Relax silicon, and survive a crash', p: 'The atoms are shaken first, so that there is something to do. Fill in the optimiser, how exact the density should be, the name of the record, and the largest force you accept.',
        code: "from ase.build import bulk\nfrom ase.optimize import {{o}}\nfrom gpaw import GPAW, PW, FermiDirac\n\natoms = bulk('Si', cubic=True, a=5.431)\natoms.rattle(0.1, seed=1)\natoms.calc = GPAW(mode=PW(400), xc='PBE',\n                  kpts={'size': (4, 4, 4), 'gamma': True},\n                  occupations=FermiDirac(0.01),\n                  convergence={'density': {{d}}},\n                  txt='silicon.txt')\n\nopt = BFGS(atoms, trajectory='{{t}}', restart='silicon.json')\nfinished = opt.run(fmax={{f}}, steps=50)\nprint('Relaxed:', finished)",
        blanks: {
          o: { w: 6, a: 'BFGS', ok: want(['BFGS'], 'Look further down in the script: the line that begins with opt uses it.') },
          d: { w: 5, a: '1e-6', ok: range(9e-9, 1.1e-5, 'This costs extra steps in every run and gains nothing here. 1e-6 is enough.', 'The default is 1e-4. The forces react to small errors of the density, so ask for 1e-5 or 1e-6.', 'This should be a small number such as 1e-6.') },
          t: { w: 13, a: 'silicon.traj', ok: s => /^[\w./-]+\.traj$/.test(bare(s)) || 'The record of all steps is a file whose name ends in .traj.' },
          f: { w: 5, a: '0.01', ok: range(.002, .05, 'Smaller than the errors of the forces with these settings. The optimiser would chase noise.', 'Too loose. Use 0.05 eV/Å at most, and 0.01 for bands and phonons.', 'This should be a number in eV/Å.') }
        }, hint: 'The optimiser is named further down. For the density take 1e-6. The record ends in .traj. fmax around 0.01 eV/Å.',
        done: 'The .traj file holds every step, and ase gui shows it as a film. The .json file holds what BFGS has learned. If the run is stopped, read the last structure from the record, and BFGS goes on where it was.' },
      { type: 'ask', q: 'The run says it has converged, but in one direction the energy still falls. How can that be?', o: [
        ['The atoms sit on a pass, where the force is zero as well', 1, 'No force means flat, not lowest. Shake the atoms a little and relax again. If they do not come back, it was no minimum.'],
        ['fmax was too large', 0, 'A smaller fmax brings you closer to the same flat place. It does not lead away from it.'],
        ['There were too few k-points', 0, 'That changes the whole surface a little. It does not explain why a run stops where the energy still falls.']] },
      { type: 'write', h: 'fmax from the pressure', p: 'A crystal relaxes at 2 GPa, and at the end the pressure may be wrong by 0.02 GPa at most. A force on the cell is the stress times the volume, divided by the number of atoms. Work out <code>fmax</code> from that, and start BFGS on the cell.',
        start: "from ase.filters import FrechetCellFilter\nfrom ase.optimize import BFGS\nfrom ase.units import GPa\n\n# atoms and atoms.calc are ready\nerror = 0.02 * GPa\nfmax = error * \ncell = FrechetCellFilter(atoms, )\n",
        keys: ['atoms.get_volume()', ' / len(atoms)', 'scalar_pressure=', '2 * GPa', 'BFGS(cell)', '.run(fmax=fmax)'],
        checks: [
          ['fmax is error · volume / number of atoms', c => {
            const f = /^\s*fmax\s*=\s*(.+)$/m.exec(strip(c))?.[1] || '';
            if (!/\berror\b|0?\.02\s*\*\s*GPa/.test(f)) return 'Begin with the error of the pressure: fmax = error * …';
            if (!/get_volume\(\)|cell\.volume/.test(f)) return 'Multiply by the volume, atoms.get_volume().';
            return /\/\s*len\(\s*atoms\s*\)/.test(f) || 'Divide by the number of atoms, len(atoms).';
          }],
          ['The filter knows the outside pressure', c => {
            const v = call(c, 'FrechetCellFilter')?.kw.scalar_pressure;
            if (!v) return 'Give the filter scalar_pressure=…';
            return /^2(\.0*)?\s*\*\s*GPa$/.test(v.trim()) || /^GPa\s*\*\s*2(\.0*)?$/.test(v.trim()) || 'The pressure is 2 GPa. ASE needs the unit too: 2 * GPa.';
          }],
          ['BFGS moves the cell, not only the atoms', c => {
            const b = call(c, 'BFGS'), name = /^\s*(\w+)\s*=\s*FrechetCellFilter\(/m.exec(strip(c))?.[1];
            if (!b) return 'Start the optimiser: BFGS(…)';
            return b.args[0]?.trim() === name || /FrechetCellFilter/.test(b.args[0] || '') || `Hand the filter to BFGS: BFGS(${name || 'cell'}).`;
          }],
          ['It stops at your fmax', c => call(c, 'run')?.kw.fmax?.trim() === 'fmax' || 'End with .run(fmax=fmax).']],
        solution: "from ase.filters import FrechetCellFilter\nfrom ase.optimize import BFGS\nfrom ase.units import GPa\n\n# atoms and atoms.calc are ready\nerror = 0.02 * GPa\nfmax = error * atoms.get_volume() / len(atoms)\ncell = FrechetCellFilter(atoms, scalar_pressure=2 * GPa)\nBFGS(cell).run(fmax=fmax)\n",
        done: 'For bulk MoS₂ this gives 0.002 eV/Å. The 0.05 that many scripts use would let the pressure be wrong by 0.45 GPa. The page Optimisers has more on this.' }
    ]
  },
  {
    id: 'mode', title: 'Choose a mode', goal: 'Store the same waves as plane waves, on a grid or as atomic orbitals, and know what each is good for.',
    steps: [
      { type: 'text', h: 'Three kinds of list', p: ['So far every script said <code>PW(500)</code>: plane waves. GPAW can also keep the values on a grid, <code>mode=\'fd\'</code>, or a weight for every atomic orbital, <code>mode=\'lcao\'</code>. The crystal and the functional stay the same. What changes is the error, the time, and what you can ask for.'] },
      { type: 'film', id: 'bases' },
      { type: 'ask', q: 'You want to relax the cell of a crystal under pressure. Which mode do you take?', o: [
        ['Plane waves', 1, 'Only this mode gives the stress, and without the stress a cell cannot be relaxed.'],
        ['Atomic orbitals, because they are quick', 0, 'They give forces for the atoms, but GPAW has no stress for them. The cell would have to stay as it is.'],
        ['A grid with a small spacing', 0, 'A finer grid gives better forces, but this mode has no stress either.']] },
      { type: 'fill', h: 'Graphene with atomic orbitals', p: 'The potential and the density still live on a grid, so this mode needs both a basis and a grid spacing.',
        code: "from ase.build import graphene\nfrom gpaw import GPAW, FermiDirac\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\natoms.calc = GPAW(mode='{{m}}',\n                  basis='{{b}}',\n                  h={{h}},\n                  xc='PBE',\n                  kpts={'size': (12, 12, 1), 'gamma': True},\n                  occupations=FermiDirac(0.01),\n                  txt='graphene_lcao.txt')\natoms.get_potential_energy()\n\ncalc = atoms.calc.fixed_density(symmetry='off',\n                                kpts={'path': 'GMKG', 'npoints': 100},\n                                txt='graphene_lcao_bands.txt')\nbs = calc.band_structure().subtract_reference()\nbs.plot(filename='graphene_lcao.png', emin=-20, emax=8)",
        blanks: {
          m: { w: 5, a: 'lcao', ok: want(['lcao'], 'Linear combination of atomic orbitals, as four small letters.') },
          b: { w: 5, a: 'dzp', ok: want(['dzp'], s => ['sz(dzp)', 'szp(dzp)', 'sz', 'szp'].includes(s) ? 'That is good for a first look, but the filled bands can be off by 1 eV. Take the full set that comes with GPAW.' : 'Take the set that comes with GPAW: two functions for every orbital, and one more shape. Its name has three letters.') },
          h: { w: 5, a: '0.2', ok: range(.14, .21, 'It works, but it is slow, and with orbitals the grid is not what limits you. 0.2 Å is the usual value.', 'Too coarse. Use 0.2 Å or a little less.', 'This should be a number in ångström.') }
        }, hint: 'The mode is the short name of linear combination of atomic orbitals. The basis is dzp, the spacing 0.2 Å.',
        done: 'Each wave now needs 26 numbers instead of 2,053, and our test took 8 seconds instead of 18. The filled bands lie within 0.1 eV of the plane waves, and they still meet at K.' },
      { type: 'ask', q: 'For the same graphene the plane waves give −9.215 eV per atom, the orbitals −8.956 eV. What does the difference tell you?', o: [
        ['Nothing about graphene', 1, 'Each mode has an error of its own, and most of it belongs to the free atom. Subtract only energies that come from the same mode and the same settings.'],
        ['Graphene binds more strongly with plane waves', 0, 'It is the same crystal and the same functional. Only the list of numbers is different.'],
        ['The k-mesh for the orbitals is too small', 0, 'Both runs use the same mesh. The difference comes from the basis.']] },
      { type: 'write', h: 'The same on a grid', p: 'Now write the calculator for graphene on a real-space grid: <code>mode=\'fd\'</code>, a spacing of 0.2 Å or a little less, PBE, and a k-mesh that contains K. Then ask for the energy.',
        start: "from ase.build import graphene\nfrom gpaw import GPAW\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\natoms.calc = GPAW(\n",
        keys: ["mode='fd', ", 'h=0.2, ', "xc='PBE', ", "kpts={'size': (12, 12, 1), 'gamma': True}, ", "txt='graphene_fd.txt')", 'atoms.get_potential_energy()'],
        checks: [
          ['The grid mode', c => {
            const v = call(c, 'GPAW')?.kw.mode;
            if (!v) return 'Say which mode you want: mode=…';
            return literal(v) === 'fd' || /^FD\(/.test(v.trim()) || "The mode for a grid is 'fd', short for finite differences.";
          }],
          ['A spacing of 0.2 Å or a little less', c => {
            const g = call(c, 'GPAW')?.kw || {}, h = literal(g.h ?? ''), n = literal(g.gpts ?? '');
            if (Array.isArray(n)) return n.length === 3 && n.every(x => x % 4 === 0) || 'gpts takes three numbers, each divisible by 4.';
            if (typeof h !== 'number' || h !== h) return 'Add the spacing, h=0.2.';
            return h > .21 ? 'Too coarse: the energies would jump when an atom moves.' : h >= .12 || 'This works, but it takes very long. Begin with 0.2 and test 0.16 later.';
          }],
          ['The functional PBE', c => literal(call(c, 'GPAW')?.kw.xc ?? '') === 'PBE' || "Add xc='PBE'. Without it GPAW uses LDA."],
          ['A k-mesh that contains K', c => {
            const m = /\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/.exec(call(c, 'GPAW')?.kw.kpts || '');
            if (!m) return "Add kpts={'size': (12, 12, 1), 'gamma': True}.";
            const [a, b, z] = m.slice(1).map(Number);
            if (a % 3 || b % 3) return 'K is on the mesh only if both numbers in the plane are multiples of 3.';
            return z === 1 || 'Across the vacuum one k-point is enough.';
          }],
          ['Ask for the energy', c => /get_potential_energy\(\)/.test(strip(c)) || 'Nothing runs before you ask: atoms.get_potential_energy().']],
        solution: "from ase.build import graphene\nfrom gpaw import GPAW\n\natoms = graphene('C2', a=2.46, vacuum=7.5)\natoms.calc = GPAW(mode='fd', h=0.2, xc='PBE',\n                  kpts={'size': (12, 12, 1), 'gamma': True},\n                  txt='graphene_fd.txt')\natoms.get_potential_energy()\n",
        done: 'The filled bands agree with the plane waves to 0.01 eV. In our test the grid needed five times as many numbers and almost four times as long. It pays for molecules, for charged ones above all, and on hundreds of cores.' }
    ]
  },
  {
    id: 'final', title: 'On your own', goal: 'Write a complete band structure calculation for a material you choose.',
    steps: [
      { type: 'text', h: 'Everything together', p: ['One script, from crystal to plot. Pick a material and write it from the top. Check as often as you like: each item tells you what is still missing. The app reads your code but does not run it, so copy the finished script to a machine that has GPAW.'] },
      { type: 'final', choices: ['hbn', 'mos2', 'gaas', 'si', 'cscl'] }
    ]
  }
];

function rng(s) {
  const a = literal('[' + s.slice(6, -1) + ']');
  if (!Array.isArray(a)) return null;
  const [lo, hi, st] = a.length === 1 ? [0, a[0], 1] : [a[0], a[1], a[2] || 1], out = [];
  for (let i = lo; i < hi && out.length < 99; i += st) out.push(i);
  return out;
}

/** The checklist of the last level, for one material. */
export function finalChecks(mat) {
  const g = c => call(c, 'GPAW'), fd = c => call(c, 'fixed_density');
  const build = literal(/\((.*)$/.exec(mat.code[0])[1].split(',')[0]);
  const fn = /=\s*(\w+)\(/.exec(mat.code[0])[1], a0 = +/a=([\d.]+)/.exec(mat.code[0])[1];
  return [
    [`Build the crystal with <code>${fn}(…)</code>`, c => {
      const b = call(c, fn);
      if (!b) return `Import ${fn} from ase.build and create atoms = ${fn}(…).${fn === 'graphene' ? ' It builds any flat honeycomb, not only carbon.' : ''}`;
      if (literal(b.args[0] ?? b.kw.name ?? b.kw.formula) !== build) return `The first argument should be '${build}'.`;
      const a = literal(b.kw.a ?? b.args[2]);
      if (typeof a !== 'number' || Math.abs(a - a0) > .1) return `Give the lattice constant: a=${a0}.`;
      if (mat.planar && !(literal(b.kw.vacuum) >= 5) && !(literal(call(c, 'center')?.kw.vacuum) >= 5)) return 'A single layer needs vacuum: add vacuum=7.5.';
      return new RegExp(`import[^\\n]*\\b${fn}\\b`).test(strip(c)) || `Import ${fn} from ase.build.`;
    }],
    ['Plane waves with a sensible cutoff', c => {
      const m = g(c)?.kw.mode;
      if (!m) return 'Create the calculator: GPAW(mode=PW(500), …).';
      const v = /PW\(/.test(m) ? literal(call(m, 'PW').args[0] ?? call(m, 'PW').kw.ecut) : NaN;
      if (typeof v !== 'number' || v !== v) return 'Write the mode as PW(500).';
      return v >= 350 || `${v} eV is too low. Use at least 400.`;
    }],
    ['A functional', c => {
      const x = literal(g(c)?.kw.xc);
      if (typeof x !== 'string') return "Add xc='PBE'. Without it GPAW uses LDA.";
      return ['PBE', 'LDA', 'RPBE', 'revPBE'].includes(x) || `Start with 'PBE'. ${/hse|pbe0|b3lyp/i.test(x) ? 'A hybrid in the self-consistent loop takes far longer.' : `GPAW comes without datasets for ${x.slice(0, 20)}.`}`;
    }],
    [mat.planar ? 'A k-mesh for a layer' : 'A k-mesh for a solid', c => {
      const k = literal(g(c)?.kw.kpts), s = Array.isArray(k) ? k : k?.size;
      if (!Array.isArray(s) || s.length !== 3) return "Add kpts={'size': (…, …, …), 'gamma': True}.";
      if (mat.planar && s[2] !== 1) return 'One k-point is enough across the vacuum.';
      if (Math.min(s[0], s[1]) < 6) return 'Too coarse. Use at least 6 points along the short vectors.';
      return mat.planar || s[2] >= 4 || 'A solid needs several points in all three directions.';
    }],
    ['Run it, and save the density', c => {
      const s = strip(c), run = s.search(/get_potential_energy\(\)/), save = s.search(/\.write\(\s*f?['"][^'"]+\.gpw/), fix = s.search(/fixed_density/);
      if (run < 0) return 'Start the loop with atoms.get_potential_energy().';
      if (!/\.calc\s*=/.test(s) && !/calculator\s*=/.test(s)) return 'Attach the calculator: atoms.calc = …';
      if (fix > 0 && fix < run) return 'The ground state has to run before the bands.';
      return save >= 0 || "Save it with calc.write('name.gpw').";
    }],
    ['Bands with a fixed density', c => {
      const f = fd(c);
      if (!f) return 'Continue with calc.fixed_density(…).';
      return literal(f.kw.symmetry) === 'off' || "Add symmetry='off' so that every point on the path is kept.";
    }],
    ['A path that reaches the band edges', c => {
      const k = literal(fd(c)?.kw.kpts), p = k?.path;
      if (typeof p !== 'string') return "Add kpts={'path': '…', 'npoints': 100}.";
      const bad = [...p].filter(l => l !== ',' && !mat.special[l]);
      if (bad.length) return `${bad[0]} is not a point of this zone. It has ${Object.keys(mat.special).join(', ')}.`;
      const need = { hbn: ['K', 'G'], mos2: ['K'], gaas: ['G'], cscl: ['G'], si: ['GX'] }[mat.id];
      const miss = need.find(n => !p.includes(n) && !p.includes([...n].reverse().join('')));
      if (miss) return mat.missHint || `The path should include ${miss}.`;
      return k.npoints >= 40 || 'Use at least 40 points along the path.';
    }],
    ['Converged empty bands', c => {
      const f = fd(c), b = literal(f?.kw.convergence)?.bands, n = literal(f?.kw.nbands);
      if (typeof b !== 'number') return `Add convergence={'bands': ${mat.nv + 4}} to fixed_density. This material has ${mat.nv} filled bands.`;
      if (b <= mat.nv) return `${mat.nv} bands are filled. Converge a few more to see the empty ones.`;
      return typeof n !== 'number' || n > b || 'nbands should be larger than the number of converged bands.';
    }],
    ['Plot or save the result', c => /band_structure\(\)/.test(strip(c)) && /\.(plot|write)\(/.test(strip(c).slice(strip(c).search(/band_structure/))) || 'Finish with bs = calc.band_structure() and bs.plot(…).']
  ];
}
