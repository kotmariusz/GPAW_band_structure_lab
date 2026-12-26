// Writes the GPAW/ASE scripts. Every line carries the id of a note that explains it.
// Pure functions: the tests print these scripts and run them with GPAW.
import { inText } from './store.js';
import { pathPieces } from './bands.js';

const DOC = {
  par: ['GPAW parameters', 'https://gpaw.readthedocs.io/documentation/basic.html'],
  smear: ['GPAW: smearing', 'https://gpaw.readthedocs.io/documentation/smearing.html'],
  bands: ['GPAW band structure tutorial', 'https://gpaw.readthedocs.io/tutorialsexercises/electronic/bandstructures/bandstructures.html'],
  exx: ['GPAW: exact exchange', 'https://gpaw.readthedocs.io/documentation/xc/exx.html'],
  conv: ['GPAW: convergence issues', 'https://gpaw.readthedocs.io/documentation/convergence.html'],
  filt: ['ASE: cell filters', 'https://docs.ase-lib.org/ase/filters.html'],
  latt: ['ASE: Bravais lattices', 'https://docs.ase-lib.org/ase/lattice.html'],
  latp: ['ASE: k-points and paths', 'https://docs.ase-lib.org/ase/dft/kpoints.html'],
  lcao: ['GPAW: LCAO mode', 'https://gpaw.readthedocs.io/documentation/lcao/lcao.html'],
  optim: ['ASE: structure optimization', 'https://docs.ase-lib.org/ase/optimize.html']
};

/** Explanations, by note id. t: title, b: what it does, w: what to watch out for. */
export const NOTES = {
  atoms: { t: 'The crystal', b: 'This line builds the unit cell: the three cell vectors and the atoms inside them. Lengths are in ångström. Everything that follows, including the shape of the Brillouin zone, comes from this cell.', w: 'A wrong lattice constant shifts every band. Say in your notes whether you used the measured value or relaxed it.' },
  vacuum: { t: 'Vacuum around a layer', b: 'The code repeats every cell in all three directions, so a single sheet needs empty space. ASE adds the vacuum on both sides: vacuum=7.5 leaves about 15 Å between copies.', w: 'Too little vacuum lets the sheets interact. More vacuum costs time and memory, so test it like any other setting.' },
  mode: { t: 'Plane-wave cutoff', b: 'PW(…) expands the wave functions in plane waves and keeps those with kinetic energy below this value, in eV. A higher cutoff resolves finer detail.', w: 'Converge it. Energy differences settle first, forces next, and the stress last. For a cell relaxation, pick the cutoff from the stress.', d: 'par' },
  xc: { t: 'Exchange-correlation functional', b: 'The one real approximation in the calculation. It stands in for the complicated part of the electron–electron interaction. PBE is the usual starting point.', w: 'PBE and LDA give band gaps that are too small. Compare numbers only between calculations that use the same functional.', d: 'par' },
  kpts: { t: 'k-point mesh', b: 'The density is an average over the whole Brillouin zone. The mesh says where that average is sampled. A mesh of n points along a short cell vector equals a finer sampling than n points along a long one, so long vectors need fewer points.', w: "'gamma': True centres the mesh on Γ. In a hexagonal cell that keeps the symmetry, and K is on the mesh when n is a multiple of 3.", d: 'par' },
  occ: { t: 'Smearing', b: 'Fermi–Dirac smearing lets states near the Fermi level be partly filled, as if the electrons were slightly warm. The width is in eV.', w: 'Metals need some smearing, about 0.05 eV, or the calculation may jump back and forth. Too much smearing changes the forces and the energy.', d: 'smear' },
  conv: { t: 'When to stop', b: 'The self-consistent loop repeats until the density changes by less than this between two steps. Forces and stress react to small errors in the density more than the energy does.', w: 'This is a different convergence from the cutoff and the k-mesh. A tight loop with a poor mesh gives a precise wrong answer.', d: 'par' },
  txt: { t: 'Log file', b: 'GPAW writes its progress here: every iteration, the energy, the forces and the timing.', w: 'Read it. Look for “Converged after …” and check the number of k-points in the irreducible zone.' },
  setcalc: { t: 'Attach the calculator', b: 'ASE holds the atoms, GPAW does the physics. This line connects the two. Nothing is computed yet.' },
  run: { t: 'Run the calculation', b: 'Asking for the energy starts the self-consistent loop: density → potential → wave functions → new density, until nothing changes.', w: 'The total energy itself has no meaning on its own. Only differences between similar calculations do.' },
  write: { t: 'Save the ground state', b: 'The .gpw file keeps the converged density and all settings. The band script starts from it, so you do not repeat the expensive part.' },
  writeall: { t: 'Save the ground state', b: "The .gpw file keeps the converged density and all settings, so the band script can start from it. mode='all' also keeps the wave functions.", w: "The bands need only the density. HSE06 along a path also needs the wave functions of this run, and stops with an error if they are missing. Without mode='all' the file is much smaller." },
  writehse: { t: 'Save the wave functions', b: "mode='all' puts the wave functions into the file. HSE06 is computed from them.", w: "Without mode='all' the next step stops with an error. The file can get large, so delete it when you are done." },
  load: { t: 'Start from the ground state', b: 'Loads the converged density from the first script.' },
  fixed: { t: 'Keep the density fixed', b: 'The density is already right. For the bands we only need the energies at new k-points, so the potential is frozen and each k-point is solved on its own.', w: 'A k-path is not a fair sample of the zone. Never compute the density itself on a path.', d: 'bands' },
  nbands: { t: 'Number of bands', b: 'How many states to compute at each k-point. Half the number of valence electrons are occupied; the rest are empty states above the gap.', w: 'Compute more bands than you plot. The highest few converge slowly and are not reliable.' },
  sym: { t: 'Use every k-point', b: 'Normally GPAW removes k-points that are equal by symmetry. On a path we want all of them, in order.' },
  path: { t: 'The k-path', b: 'The letters name high-symmetry points, and the code walks straight lines between them. G stands for Γ. A comma starts a new, separate piece.', w: 'The plot shows only this path. If a band edge lies elsewhere, the gap you read off is too large.', d: 'bands' },
  convb: { t: 'Converge the empty bands', b: 'By default only the occupied states are converged. This line asks for the lowest bands as well, which include the conduction bands you want to plot.', w: 'Without it, conduction bands can look wavy or have kinks that are not physical.', d: 'bands' },
  bs: { t: 'Collect the bands', b: 'Gathers the energies and the k-path in one object. subtract_reference() moves zero to the Fermi level, so filled bands are below 0.', w: 'In a semiconductor the Fermi level lies somewhere inside the gap. The plots in this app put zero at the top of the filled bands instead, so your curves can sit a little lower.' },
  bsplot: { t: 'Plot', b: 'Draws the bands against the path and marks the high-symmetry points. The energy window is in eV around the Fermi level.', w: 'After a comma in the path ASE joins the two pieces with vertical lines. They are not bands.' },
  bssave: { t: 'Save the numbers', b: 'Keeps the bands in a small text file, so you can change the figure later without running GPAW again.' },
  gap: { t: 'Read off the gap', b: 'Sorts the states into filled and empty ones and prints the smallest gap, direct or not, on the k-points of this calculation.', w: 'If none of these k-points lies on a band edge, the gap comes out too large. In silicon an 8 × 8 × 8 mesh misses the lowest empty state and gives 0.05 eV too much.' },
  loop: { t: 'Change one setting at a time', b: 'Repeat the same calculation and change a single number. When the result stops changing by more than you care about, the setting is converged.', w: 'Decide on your tolerance first. 1 meV per atom is common for energies, 5 meV/Å for forces.' },
  rattle: { t: 'Move an atom on purpose', b: 'In a perfect crystal the forces are zero by symmetry, for any cutoff. Moving one atom gives a real force, so you can see whether it is converged.' },
  oneatom: { t: 'Why no forces?', b: 'This crystal has one atom per cell. Its force is zero by symmetry, whatever the settings, so it cannot tell you whether they are good enough.' },
  force: { t: 'Forces', b: 'The force on each atom, in eV/Å. It is the slope of the energy when that atom moves. A relaxation follows these slopes to the minimum.' },
  stress: { t: 'Pressure', b: 'The stress is the slope of the energy when the cell changes shape. Minus its average over x, y and z is the pressure. Dividing by GPa converts from eV/Å³.', w: 'With a low cutoff the number of plane waves changes with the volume, which adds a false (Pulay) stress.' },
  filter: { t: 'Relax the cell too', b: 'The filter lets the optimiser move the cell vectors together with the atoms. scalar_pressure is the outside pressure; the cell shrinks until the inner pressure balances it.', w: 'ASE wants eV/Å³, so write 5 * GPa, not 5.', d: 'filt' },
  mask: { t: 'Only in the plane', b: 'A single layer has vacuum above it, so pressure from all sides makes no sense: the cell would just eat the vacuum. The mask lets only the xx, yy and xy strains change.', d: 'filt' },
  opt: { t: 'Walk downhill', b: 'BFGS uses the forces to guess the next step and learns the curvature as it goes. It stops when the largest force is below fmax, in eV/Å.', w: 'fmax only means something if the forces themselves are converged better than fmax. Check the cutoff and the k-mesh first.' },
  result: { t: 'Check the result', b: 'Print the final lattice vectors and the pressure that is left. It should match the pressure you asked for.' },
  hyb: { t: 'HSE06 on top of PBE', b: 'HSE06 replaces a quarter of the short-range PBE exchange with exact exchange. Here it is evaluated once, on the PBE states, which costs far less than a full hybrid run.', w: 'The exchange sums over the filled states on the uniform mesh of the ground state. So that file has to contain the wave functions: write it with mode=\'all\'.', d: 'exx' },
  hybmesh: { t: 'Converge the empty bands first', b: 'The ground state converged only the filled bands. The gap also needs the lowest empty one, so this step computes more bands on the same k-mesh, with the density kept fixed.', d: 'bands' },
  hybcalc: { t: 'Two sets of energies', b: 'Returns the PBE and the HSE06 energies of the same states, so you can plot both and see what the functional changes.' },
  latimport: { t: 'Lattice classes', b: 'ASE has one class for each Bravais lattice. The names follow a widely used paper by Setyawan and Curtarolo from 2010.', d: 'latt' },
  lat: { t: 'The lattice', b: 'Creates the lattice from its lengths (in ångström) and angles (in degrees). lat.tocell() gives the three vectors.', w: 'ASE expects a fixed order for the lengths, for example a < b < c in most orthorhombic lattices, and stops with an error if you swap them. This page sorts them for you.', d: 'latt' },
  latcell: { t: 'The vectors themselves', b: 'Cell takes the three vectors of the smallest cell as rows, in ångström. bandpath() then needs the special points as well, because ASE cannot look them up for a cell that it does not recognise.', d: 'latt' },
  latvariant: { t: 'Which kind of zone', b: 'For some lattices the shape of the zone changes when the lengths or angles change. The variant names the kind you have, and each kind has its own standard path.' },
  latpoints: { t: 'Special points', b: 'A dictionary with the coordinates of every named point, counted in reciprocal vectors.', w: 'The same letter can mean a different place in another lattice. M of a hexagonal zone is the middle of an edge, M of a cube is not.' },
  latpath: { t: 'The path', b: 'Straight lines between the points, with 200 k-points shared out by length. A comma starts a new piece. Without a string you get the standard path.', d: 'latp' },
  latplot: { t: 'Look at it', b: 'Draws the zone with the path and the points in a window. To save the picture instead, write ax = path.plot() and then ax.figure.savefig(\'zone.png\').', d: 'latp' },
  latown: { t: 'Let ASE find the lattice', b: 'Takes the cell of your crystal and returns the lattice it belongs to, whatever its orientation.', w: 'A relaxed cell can be slightly off, for example 89.99° instead of 90°, and is then taken for a lattice with less symmetry. Keep the symmetry during the relaxation, or pass a larger eps.', d: 'latt' },
  latuse: { t: 'Use the path in GPAW', b: 'kpts accepts the path object directly. gs is a finished ground state.', d: 'bands' },
  kgamma: { t: 'Γ on the mesh', b: 'The mesh starts at Γ. K of a hexagonal cell is on it if the number is a multiple of 3. M, and X and L of an fcc cell, are on it if the number is even.', w: "Without 'gamma', ASE uses the rule of Monkhorst and Pack: an odd number holds Γ, an even number does not. Always write it down.", d: 'par' },
  khalf: { t: 'Γ off the mesh', b: 'The mesh is moved by half a step along every vector. For cubic crystals this often converges much faster. For hexagonal crystals it breaks the symmetry.', d: 'par' },
  kshift: { t: 'A mesh moved onto a point', b: 'monkhorst_pack gives the usual points. Subtracting the first one makes the mesh start at Γ, and adding a k-point moves all of it there. GPAW takes such a list directly: kpts=kpts.', w: 'GPAW still uses the symmetry that is left. Compare the number of k-points in the text output.' },
  d3: { t: 'Attraction between the layers', b: 'PBE has no van der Waals forces, so its layers hardly hold together. D3 adds the missing attraction as a sum over pairs of atoms. add_calculator puts it on top of GPAW: energies, forces and stress are added up.', w: 'There are two versions, d3zero and d3bj. For MoS₂ they give c = 12.33 and 12.06 Å; 12.30 Å is measured. Test which one suits your crystal.' },
  fixsym: { t: 'Keep the symmetry', b: 'The forces are never exactly symmetric, because of small numerical errors. FixSymmetry makes them so, and the cell stays hexagonal to the last digit.', w: 'It also hides every distortion that breaks the symmetry. To look for a new phase, leave it out.' },
  pstart: { t: 'One pressure after another', b: 'Each relaxation starts from the previous result, so only the first one takes many steps.' },
  pfmax: { t: 'A tight limit', b: 'The filter counts the cell as extra atoms. Its force is volume × (stress + pressure) / number of atoms. With 17.8 Å³ per atom, fmax=0.002 keeps the pressure within 0.02 GPa.', w: 'With fmax=0.05 the first relaxation stops after 2 steps, and c is 0.07 Å too short.' },
  pcut: { t: 'Cutoff, chosen by the stress', b: 'At 400 eV the forces on the atoms are already right to 4 meV/Å, but the stress is off by more than 1 GPa. At 600 eV the error is 0.02 GPa.', w: 'Test this for your own crystal: compute the stress of one cell with rising cutoffs until it stops changing.', d: 'par' },
  pzone: { t: 'The zone at this pressure', b: 'The distance from Γ to K is 4π/3a, and from Γ to A it is π/c. A flatter cell has a taller zone.' },
  pwrite: { t: 'Save the cell', b: 'Keeps the relaxed crystal in a small text file. The band calculation reads it with ase.io.read.' },
  hunit: { t: 'One unit of kinetic energy', b: 'ħ²/2m is 3.81 eV Å². Times (2π/a)² it gives 5.10 eV. The kinetic energy of a plane wave is this number times |k + G|².' },
  hform: { t: 'The potential', b: 'Three numbers in rydberg, turned into eV. The keys are the squared lengths of G − G′ in units of 2π/a.', w: 'These numbers were fitted to measured spectra of silicon. DFT computes its potential from the density instead.' },
  hG: { t: 'The reciprocal lattice', b: 'All vectors (h, k, l) up to 7. In an fcc crystal only those count whose three numbers are all even or all odd.' },
  hkin: { t: 'Kinetic energies', b: 'One number for each plane wave: ħ²|k + G|²/2m in eV.' },
  hcut: { t: 'The cutoff', b: 'Keeps the waves below the cutoff. This is what mode=PW(60) would mean in GPAW.', w: 'Real silicon needs a higher cutoff than 60 eV, because its potential is steeper than this one near the atoms.' },
  hdiag: { t: 'The matrix', b: 'The kinetic energies go on the diagonal. The two loops below add the potential.' },
  hpot: { t: 'Coupling of two waves', b: 'd is the difference of two reciprocal vectors, and d @ d its squared length. V.get returns 0 when the potential has no such part. The cosine comes from the two atoms in the cell.' },
  heig: { t: 'The energies', b: 'eigvalsh finds the eigenvalues of a symmetric matrix, lowest first. The first four are the filled bands.' },
  hloop: { t: 'Walk along the path', b: 'Eleven k-points from Γ to X. Each one is a new matrix that knows nothing about the others.' },
  sload: { t: 'Load the wave functions', b: 'The file must come from a run that ended with calc.write(\'graphene_bands.gpw\', mode=\'all\').', w: 'Without mode=\'all\' the wave functions are not in the file.' },
  spsi: { t: 'One wave function', b: 'The smooth wave function of band n at k-point 40, on a grid in the cell.', w: 'Take a k-point where no two bands have the same energy. Otherwise the program returns some mixture of the two states.' },
  smir: { t: 'Mirror it', b: 'Turns z into −z around the middle of the cell, where the sheet lies. The roll puts the first grid point back in its place.', w: 'It works only if the sheet is exactly in the middle of the cell, as after atoms.center(axis=2).' },
  schar: { t: 'Compare', b: 'The overlap of the state with its mirror image. +1: nothing changes, a σ state. −1: the sign flips, a π state. A number in between means that the mirror is not a symmetry of the crystal.' },
  mloop: { t: 'One set of settings for each mode', b: "Everything that belongs to the mode sits in one small dictionary. The two stars in GPAW(**settings, …) hand its entries over as keywords." },
  mgap: { t: 'The direct gap at Γ', b: 'k-point number 0 of this mesh is Γ. Silicon has four filled bands, numbers 0 to 3, so e[4] − e[3] is the gap there.', w: 'The real gap of silicon is smaller, because the lowest empty state lies near X.' },
  mtime: { t: 'Take the time', b: 'Compare times only between runs with the same number of cores, one after the other.' },
  mnao: { t: 'As many bands as orbitals', b: "'nao' is the number of atomic orbitals in the cell. The matrix has that many rows, so it has that many states. Without this line GPAW keeps only a few empty bands.", d: 'mlbands' },
  mfd: { t: 'Waves on a grid', b: "mode='fd' stores the value of every wave function at the points of a grid. FD stands for finite differences.", w: 'Without the word mode GPAW still falls back to this one and warns you. Always write the mode down.', d: 'par' },
  mh: { t: 'Grid spacing', b: 'The distance between two grid points in ångström. GPAW rounds it so that the grid fits the cell, and the number of points along each side can be divided by 4. The log shows the grid that is really used.', w: 'Converge it like a cutoff. 0.2 Å is a usual start, hard atoms such as oxygen or the 3d metals need less.', d: 'par' },
  mlcao: { t: 'Atomic orbitals', b: "mode='lcao' builds the waves from orbitals of the atoms. The density and the potential still live on a grid, so h matters here too.", d: 'lcao' },
  mbasis: { t: 'The basis set', b: "'dzp' comes with GPAW for every element: two functions for each valence orbital and one more shape. 'sz(dzp)' takes only the first function of each valence orbital from the same file.", w: 'Use dzp or larger for results. sz is for models and for learning.', d: 'lcao' },
  mcs: { t: 'A smaller basis for caesium', b: 'The orbitals of caesium are very wide. With dzp, those of neighbouring atoms look almost the same, and two false states appear at R, deep among the filled bands. One function less for each orbital of caesium repairs it.', w: 'Signs of false states: an LCAO energy below the plane-wave energy, or an insulator without a gap. A larger basis makes it worse.', d: 'lcao' },
  mlbands: { t: 'Bands without extra settings', b: 'The matrix is small, so GPAW finds all its states at once. There is no need to converge empty bands one by one.', w: 'All the states of the matrix are exact, but the matrix itself is only as good as the basis. Do not trust the high empty bands.', d: 'bands' },
  mham: { t: 'The two matrices', b: 'H holds the energies between orbitals in eV, S their overlaps. The indices are spin, k-point, orbital, orbital.', w: 'With several cores only the first one gets the matrices. Run this script on one core.', d: 'lcao' },
  morder: { t: 'Which row is p_z?', b: 'The orbitals follow the atoms. For each carbon atom in sz they are s, p_y, p_z, p_x, so p_z has the numbers 2 and 6.', w: 'With another basis the numbers change. The log lists the functions of every element.' },
  mlow: { t: 'Remove the overlap', b: 'S to the power −½ mixes a little of each neighbour into every orbital, so that they no longer overlap. The energies stay the same, and the matrix becomes an ordinary one. This is due to Löwdin.' },
  mhop: { t: 'From k-points to neighbours', b: 'An average over all k-points with the right phase picks out the coupling to one cell R. That is a Fourier transform, and the result is the hopping of a tight-binding model.' },
  mgen: { t: 'Make the files', b: 'Two commands in the terminal, once. They read the PAW dataset of silicon and write Si.tzp.basis and Si.tzdp.basis into this folder. Another element works the same way.', d: 'lcao' },
  mpath: { t: 'Where to look', b: 'GPAW searches its folders in order for a file such as Si.tzp.basis. This line puts the current folder first.' },
  mshake: { t: 'Something to relax', b: 'rattle moves every atom by a small random step. seed makes the steps the same in every run.' },
  mgpts: { t: 'The grid by hand', b: 'gpts sets the number of points along each vector of the cell, in place of h. Each number has to be divisible by 4. For this cell 12 points are a spacing of 0.26 Å, 16 are 0.20 Å and 20 are 0.16 Å.' },
  mslide: { t: 'Slide the whole crystal', b: 'All atoms move together by a part of one grid step, so nothing real changes. The crystal looks the same from both ends of the bond, so half a step is enough.' },
  mdepth: { t: 'The depth of the box', b: 'ptp is the difference between the highest and the lowest number. With plane waves it would be zero.', w: 'If two structures differ by less than this, FD and LCAO cannot tell you which one is lower.' },
  ocount: { t: 'Count the calls', b: 'A small class that behaves like EMT and adds one to a counter at every new structure. Steps are not a fair measure: a line search asks for forces more than once in a step.' },
  oemt: { t: 'A toy potential', b: 'EMT is a simple formula for metals such as copper and gold. It gives forces in a moment, so you can try all the optimisers on your laptop.', w: 'It is for playing and testing. Do not use it for results.' },
  oloop: { t: 'One optimiser after another', b: 'All optimisers of ASE are used in the same way, so you can put the classes in a list. Each one gets a fresh, equally shaken crystal.' },
  oswap: { t: 'Choose the optimiser', b: 'To try another one, change this word here and in the line that uses it: BFGSLineSearch, GPMin, FIRE, …', d: 'optim' },
  ogo: { t: 'Go', b: 'Stops when every force is below fmax, or after the given number of steps.', w: 'run() returns True only if the forces are below fmax. In a script that runs overnight, check it.', d: 'optim' },
  orec: { t: 'Go on where it stopped', b: 'If there is already a record of an earlier run, the script takes the last structure from it. So you can start the same script again after a crash or a time limit.' },
  otraj: { t: 'Keep every step', b: 'The trajectory holds all structures with their energies and forces. Look at it with: ase gui silicon_bfgs.traj', w: 'Without append_trajectory=True the second start overwrites the first record.', d: 'optim' },
  orest: { t: 'Keep what it has learned', b: 'The curvature matrix goes into this file after every step. When the script starts again, BFGS reads it and does not have to learn the crystal anew.', w: 'Delete the file when you change the crystal, the functional or the cutoff.', d: 'optim' },
  ofunc: { t: 'Forces for one setting', b: 'Takes the usual settings, replaces one of them, and returns the forces of the same atoms.' },
  otests: { t: 'What to try', b: 'Three settings, each better than the usual one: more plane waves, more k-points, a tighter loop.' },
  odiff: { t: 'Compare', b: 'The largest change of a force on any atom, in meV/Å. fmax has to be larger than all three numbers. If one is too large, improve that setting first.' },
  otol: { t: 'fmax from the pressure', b: 'You say which error of the pressure you accept, and the script works out the limit for the force: error · volume / number of atoms.', w: 'For this cell it gives 0.002 eV/Å. The usual 0.05 would allow almost half a gigapascal.', d: 'filt' },
  numpy: { t: 'Arithmetic with whole lists', b: 'NumPy adds, multiplies and compares long lists of numbers in one go. By habit everyone calls it np.' },
  import: { t: 'Imports', b: 'ASE builds the crystal, GPAW solves it. PW is the plane-wave basis and FermiDirac the smearing.' },
  mpi: { t: 'How to run it', b: 'Save the file and start it on several cores with: mpiexec -n 4 gpaw python file.py. The k-points are shared between the cores.', w: 'Every core prints its own copy, so each result appears four times. Add from ase.parallel import parprint as print to see it once.' }
};
for (const n of Object.values(NOTES)) if (n.d) n.d = DOC[n.d];

/** Silicon's bands with NumPy alone, shown in the theory chapter about the matrix. */
export const HAND = [
  ['import numpy as np', 'numpy'], ['', ''],
  ['a = 5.431                              # lattice constant in Å', 'hunit'],
  ['unit = 3.80998 * (2 * np.pi / a)**2    # ħ²/2m · (2π/a)² in eV', 'hunit'],
  ['V = {3: -0.21 * 13.6057, 8: 0.04 * 13.6057, 11: 0.08 * 13.6057}', 'hform'], ['', ''],
  ['n = range(-7, 8)', 'hG'],
  ['G = np.array([(h, k, l) for h in n for k in n for l in n', 'hG'],
  ['              if h % 2 == k % 2 == l % 2])', 'hG'], ['', ''], ['', ''],
  ['def bands(k, ecut=60):', 'heig'],
  ['    kinetic = unit * ((k + G)**2).sum(axis=1)', 'hkin'],
  ['    keep = kinetic < ecut', 'hcut'],
  ['    H = np.diag(kinetic[keep])', 'hdiag'],
  ['    for i, g in enumerate(G[keep]):', 'hpot'],
  ['        for j, q in enumerate(G[keep]):', 'hpot'],
  ['            d = g - q', 'hpot'],
  ['            H[i, j] += V.get(d @ d, 0) * np.cos(np.pi / 4 * d.sum())', 'hpot'],
  ['    return np.linalg.eigvalsh(H)[:8]', 'heig'], ['', ''], ['', ''],
  ['top = bands([0, 0, 0])[3]', 'heig'],
  ['for x in np.linspace(0, 1, 11):        # from Γ to X', 'hloop'],
  ["    print(f'{x:.1f}', np.round(bands([x, 0, 0]) - top, 2))", 'hloop']
].map(([s, n]) => ({ s, n }));

/** Bulk MoS2 at several pressures, shown on the pressure page. */
export const PRESSURE = [
  ['# Bulk MoS2 under hydrostatic pressure: relax the cell and print the size of its Brillouin zone', 'mpi'],
  ['import numpy as np', 'numpy'],
  ['from ase import Atoms', 'import'],
  ['from ase.constraints import FixSymmetry', 'fixsym'],
  ['from ase.filters import FrechetCellFilter', 'filter'],
  ['from ase.optimize import BFGS', 'opt'],
  ['from ase.parallel import parprint as print', 'mpi'],
  ['from ase.units import GPa', 'filter'],
  ['from dftd3.ase import DFTD3', 'd3'],
  ['from gpaw import GPAW, PW, FermiDirac', 'import'], ['', ''],
  ["atoms = Atoms('Mo2S4', cell=[3.16, 3.16, 12.30, 90, 90, 120], pbc=True,", 'atoms'],
  ['              scaled_positions=[(1/3, 2/3, 1/4), (2/3, 1/3, 3/4),', 'atoms'],
  ['                                (2/3, 1/3, 0.379), (2/3, 1/3, 0.121),', 'atoms'],
  ['                                (1/3, 2/3, 0.621), (1/3, 2/3, 0.879)])', 'atoms'],
  ['atoms.set_constraint(FixSymmetry(atoms))', 'fixsym'], ['', ''],
  ['calc = GPAW(mode=PW(600),', 'pcut'],
  ["            xc='PBE',", 'xc'],
  ["            kpts={'size': (9, 9, 2), 'gamma': True},", 'kpts'],
  ['            occupations=FermiDirac(0.01),', 'occ'],
  ["            convergence={'density': 1e-6},", 'conv'],
  ["            txt='mos2_pressure.txt')", 'txt'],
  ["atoms.calc = DFTD3(method='PBE', damping='d3zero').add_calculator(calc)", 'd3'], ['', ''],
  ['for p in [0, 2, 5, 10]:                          # GPa', 'pstart'],
  ['    cell = FrechetCellFilter(atoms, scalar_pressure=p * GPa)', 'filter'],
  ["    BFGS(cell, logfile='mos2_pressure.log').run(fmax=0.002)", 'pfmax'],
  ['    a, _, c = atoms.cell.lengths()', 'result'],
  ['    left = -atoms.get_stress()[:3].mean() / GPa - p', 'result'],
  ["    print(f'{p:3} GPa:  a = {a:.4f} Å  c = {c:.4f} Å  pressure off by {left:.3f} GPa')", 'result'],
  ["    print(f'          Γ-K = {4 * np.pi / 3 / a:.4f}  Γ-A = {np.pi / c:.4f} 1/Å')", 'pzone'],
  ["    atoms.write(f'mos2_{p}GPa.cif')", 'pwrite']
].map(([s, n]) => ({ s, n }));

const code = rows => rows.map(([s, n = '']) => ({ s, n }));
/** The three modes of GPAW, shown on the page about them. */
export const MODES = {
  compare: { title: 'All three at once', file: 'silicon_modes.py', text: 'Silicon three times, with the same functional and the same k-points. Only the mode changes. Tap a line to see what it does.', lines: code([
    ['# Silicon in the three modes of GPAW: energy, gap and time', 'mpi'],
    ['from time import time', 'mtime'],
    ['from ase.build import bulk', 'import'],
    ['from ase.parallel import parprint as print', 'mpi'],
    ['from gpaw import GPAW, PW, FermiDirac', 'import'], [''],
    ["modes = {'PW': {'mode': PW(400)},", 'mloop'],
    ["         'FD': {'mode': 'fd', 'h': 0.2},", 'mfd'],
    ["         'LCAO': {'mode': 'lcao', 'basis': 'dzp', 'h': 0.2}}", 'mlcao'], [''],
    ['for name, settings in modes.items():', 'mloop'],
    ["    atoms = bulk('Si', a=5.431)", 'atoms'],
    ['    atoms.calc = GPAW(**settings,', 'mloop'],
    ["                      xc='PBE',", 'xc'],
    ["                      kpts={'size': (8, 8, 8), 'gamma': True},", 'kpts'],
    ['                      occupations=FermiDirac(0.01),', 'occ'],
    ["                      txt=f'silicon_{name}.txt')", 'txt'],
    ['    start = time()', 'mtime'],
    ['    energy = atoms.get_potential_energy() / len(atoms)', 'run'],
    ['    e = atoms.calc.get_eigenvalues(kpt=0)', 'mgap'],
    ["    print(f'{name:5} {energy:8.3f} eV per atom   gap at Γ {e[4] - e[3]:.3f} eV   {time() - start:.0f} s')", 'mgap']
  ]) },
  fd: { title: 'Bands on a grid', file: 'graphene_fd.py', text: 'Graphene in FD mode. Compared with plane waves only the words <code>mode</code> and <code>h</code> are new.', lines: code([
    ['# Bands of graphene on a real-space grid', 'mpi'],
    ['from ase.build import graphene', 'import'],
    ['from gpaw import GPAW, FermiDirac', 'import'], [''],
    ["atoms = graphene('C2', a=2.46, vacuum=7.5)", 'vacuum'], [''],
    ["calc = GPAW(mode='fd',", 'mfd'],
    ['            h=0.2,', 'mh'],
    ["            xc='PBE',", 'xc'],
    ["            kpts={'size': (12, 12, 1), 'gamma': True},", 'kpts'],
    ['            occupations=FermiDirac(0.01),', 'occ'],
    ["            txt='graphene_fd.txt')", 'txt'],
    ['atoms.calc = calc', 'setcalc'],
    ['atoms.get_potential_energy()', 'run'], [''],
    ['calc = calc.fixed_density(', 'fixed'],
    ["    kpts={'path': 'GMKG', 'npoints': 100},", 'path'],
    ['    nbands=12,', 'nbands'],
    ["    symmetry='off',", 'sym'],
    ["    convergence={'bands': 8},", 'convb'],
    ["    txt='graphene_fd_bands.txt')", 'txt'], [''],
    ['bs = calc.band_structure().subtract_reference()', 'bs'],
    ["bs.plot(filename='graphene_fd.png', emin=-20, emax=8)", 'bsplot']
  ]) },
  lcao: { title: 'Bands with orbitals', file: 'graphene_lcao.py', text: 'The same bands with atomic orbitals. This script is done in a few seconds. Compare the two pictures at Γ, above the Fermi level.', lines: code([
    ['# Bands of graphene with atomic orbitals', 'mpi'],
    ['from ase.build import graphene', 'import'],
    ['from gpaw import GPAW, FermiDirac', 'import'], [''],
    ["atoms = graphene('C2', a=2.46, vacuum=7.5)", 'vacuum'], [''],
    ["calc = GPAW(mode='lcao',", 'mlcao'],
    ["            basis='dzp',", 'mbasis'],
    ['            h=0.2,', 'mh'],
    ["            xc='PBE',", 'xc'],
    ["            kpts={'size': (12, 12, 1), 'gamma': True},", 'kpts'],
    ['            occupations=FermiDirac(0.01),', 'occ'],
    ["            txt='graphene_lcao.txt')", 'txt'],
    ['atoms.calc = calc', 'setcalc'],
    ['atoms.get_potential_energy()', 'run'], [''],
    ["calc = calc.fixed_density(kpts={'path': 'GMKG', 'npoints': 100},", 'mlbands'],
    ["                          symmetry='off',", 'sym'],
    ["                          txt='graphene_lcao_bands.txt')", 'txt'], [''],
    ['bs = calc.band_structure().subtract_reference()', 'bs'],
    ["bs.plot(filename='graphene_lcao.png', emin=-20, emax=8)", 'bsplot']
  ]) },
  matrix: { title: 'Read the matrices', file: 'graphene_hopping.py', text: 'This script prints the three hoppings used in the section “Graphene from two orbitals”. Run it on one core: <code>gpaw python graphene_hopping.py</code>.', lines: code([
    ['# Hopping between the p_z orbitals of graphene, from the matrices of LCAO', 'mham'],
    ['import numpy as np', 'numpy'],
    ['from ase.build import graphene', 'import'],
    ['from gpaw import GPAW, FermiDirac', 'import'],
    ['from gpaw.lcao.tools import get_lcao_hamiltonian', 'mham'],
    ['from scipy.linalg import inv, sqrtm', 'mlow'], [''],
    ["atoms = graphene('C2', a=2.46, vacuum=7.5)", 'vacuum'],
    ["atoms.calc = GPAW(mode='lcao',", 'mlcao'],
    ["                  basis='sz(dzp)',", 'mbasis'],
    ['                  h=0.2,', 'mh'],
    ["                  xc='PBE',", 'xc'],
    ["                  kpts={'size': (24, 24, 1), 'gamma': True},", 'kpts'],
    ["                  symmetry='off',", 'sym'],
    ['                  occupations=FermiDirac(0.01),', 'occ'],
    ["                  txt='graphene_sz.txt')", 'txt'],
    ['atoms.get_potential_energy()', 'run'], [''],
    ['H, S = get_lcao_hamiltonian(atoms.calc)', 'mham'],
    ['k = atoms.calc.get_bz_k_points()', 'mhop'],
    ['pz = np.ix_([2, 6], [2, 6])', 'morder'], [''],
    ['h = []', 'mlow'],
    ['for Hk, Sk in zip(H[0], S):', 'mlow'],
    ['    root = inv(sqrtm(Sk[pz]))', 'mlow'],
    ['    h.append(root @ Hk[pz] @ root)', 'mlow'],
    ['h = np.array(h)', 'mlow'], [''], [''],
    ['def hopping(i, j, R):', 'mhop'],
    ["    '''From p_z of atom i to p_z of atom j, R cells away, in eV'''", 'mhop'],
    ['    phase = np.exp(-2j * np.pi * k @ np.array(R))', 'mhop'],
    ['    return (phase @ h[:, i, j]).real / len(k)', 'mhop'], [''], [''],
    ["print(f'nearest neighbour  t1 = {hopping(0, 1, [0, 0, 0]):.2f} eV')", 'mhop'],
    ["print(f'second neighbour   t2 = {hopping(0, 0, [1, 0, 0]):.2f} eV')", 'mhop'],
    ["print(f'third neighbour    t3 = {hopping(0, 1, [0, 1, 0]):.2f} eV')", 'mhop']
  ]) },
  basis: { title: 'A larger basis', file: 'silicon_basis.py', text: 'dzp is the largest set that comes with GPAW. This script goes further, to see how much is still missing.', lines: code([
    ['# How good is dzp? Silicon with five basis sets.', 'mpi'],
    ['# Make the two largest ones first, in this folder:', 'mgen'],
    ['#   gpaw basis --type tzp --search Si.PBE', 'mgen'],
    ['#   gpaw basis --type tzdp --search Si.PBE', 'mgen'],
    ['from ase.build import bulk', 'import'],
    ['from ase.parallel import parprint as print', 'mpi'],
    ['from gpaw import GPAW, FermiDirac, setup_paths', 'import'], [''],
    ["setup_paths.insert(0, '.')", 'mpath'], [''],
    ["for basis in ['sz(dzp)', 'szp(dzp)', 'dzp', 'tzp', 'tzdp']:", 'mbasis'],
    ["    atoms = bulk('Si', a=5.431)", 'atoms'],
    ["    atoms.calc = GPAW(mode='lcao',", 'mlcao'],
    ['                      basis=basis,', 'mbasis'],
    ['                      h=0.2,', 'mh'],
    ["                      xc='PBE',", 'xc'],
    ["                      kpts={'size': (8, 8, 8), 'gamma': True},", 'kpts'],
    ['                      occupations=FermiDirac(0.01),', 'occ'],
    ['                      txt=None)', 'txt'],
    ['    energy = atoms.get_potential_energy() / len(atoms)', 'run'],
    ['    e = atoms.calc.get_eigenvalues(kpt=0)', 'mgap'],
    ["    print(f'{basis:9} {energy:8.3f} eV per atom   gap at Γ {e[4] - e[3]:.3f} eV')", 'mgap']
  ]) },
  egg: { title: 'Measure the egg box', file: 'egg_box.py', text: 'The noise that a grid adds to the energy. Try it with your own crystal before you choose <code>fmax</code>. For silicon it gives the numbers in the table above.', lines: code([
    ['# How deep is the egg box? Slide silicon over the grid: the energy should not change', 'mpi'],
    ['import numpy as np', 'numpy'],
    ['from ase.build import bulk', 'import'],
    ['from gpaw import GPAW, FermiDirac', 'import'], [''],
    ['for points in [12, 16, 20]:', 'mgpts'],
    ['    energies = []', 'mslide'],
    ['    for shift in np.linspace(0, 0.5, 7):', 'mslide'],
    ["        atoms = bulk('Si', 'diamond', a=5.431)", 'atoms'],
    ['        atoms.positions += shift * atoms.cell.sum(axis=0) / points', 'mslide'],
    ["        atoms.calc = GPAW(mode='fd',", 'mfd'],
    ['                          gpts=(points, points, points),', 'mgpts'],
    ["                          xc='PBE',", 'xc'],
    ["                          kpts={'size': (4, 4, 4), 'gamma': True},", 'kpts'],
    ['                          occupations=FermiDirac(0.01),', 'occ'],
    ["                          convergence={'density': 1e-6},", 'conv'],
    ['                          txt=None)', 'txt'],
    ['        energies.append(1000 * atoms.get_potential_energy() / len(atoms))', 'run'],
    ["    print(f'{points} points each way: the energy changes by {np.ptp(energies):.2f} meV per atom')", 'mdepth']
  ]) }
};

/** Scripts about optimisers, shown on the page about them. */
export const OPTIM = {
  race: { title: 'Race them yourself', file: 'optimiser_race.py', text: 'Seven optimisers on the same shaken copper crystal. No DFT, so it is done in a few seconds. In our run BFGS needed 20 force calls, BFGS with line search 8, GPMin 10 and FIRE 54. Change the number after <code>rattle</code> and see who is still in front.', lines: code([
    ['# How many force calls does each optimiser need? With a toy potential for copper.', 'oemt'],
    ['from ase.build import bulk', 'oemt'],
    ['from ase.calculators.emt import EMT', 'oemt'],
    ['from ase.optimize import (BFGS, FIRE, LBFGS, BFGSLineSearch, GoodOldQuasiNewton,', 'oloop'],
    ['                          GPMin, MDMin)', 'oloop'], [''], [''],
    ['class Count(EMT):', 'ocount'],
    ['    calls = 0', 'ocount'], [''],
    ['    def calculate(self, *args, **kwargs):', 'ocount'],
    ['        self.calls += 1', 'ocount'],
    ['        super().calculate(*args, **kwargs)', 'ocount'], [''], [''],
    ['for Optimiser in [BFGS, BFGSLineSearch, GoodOldQuasiNewton, LBFGS, GPMin, FIRE, MDMin]:', 'oloop'],
    ["    atoms = bulk('Cu', cubic=True) * (2, 2, 2)", 'atoms'],
    ['    atoms.rattle(0.1, seed=1)', 'mshake'],
    ['    atoms.calc = Count()', 'ocount'],
    ['    done = Optimiser(atoms, logfile=None).run(fmax=0.01, steps=300)', 'ogo'],
    ["    print(f'{Optimiser.__name__:20} {atoms.calc.calls:4} force calls   '", 'oloop'],
    ["          f'{atoms.get_potential_energy():.4f} eV   finished: {bool(done)}')", 'oloop']
  ]) },
  relax: { title: 'Relax and continue', file: 'silicon_bfgs.py', text: 'A relaxation with GPAW that survives a crash. Start the same script again, and it goes on where it stopped.', lines: code([
    ['# Relax silicon with BFGS. Start the script again to continue a run that was stopped.', 'mpi'],
    ['from pathlib import Path', 'orec'],
    ['from ase.build import bulk', 'import'],
    ['from ase.io import read', 'orec'],
    ['from ase.optimize import BFGS', 'oswap'],
    ['from gpaw import GPAW, PW, FermiDirac', 'import'], [''],
    ["record = Path('silicon_bfgs.traj')", 'orec'],
    ['if record.exists():', 'orec'],
    ['    atoms = read(record)', 'orec'],
    ['else:', 'mshake'],
    ["    atoms = bulk('Si', cubic=True, a=5.431)", 'atoms'],
    ['    atoms.rattle(0.1, seed=1)', 'mshake'], [''],
    ['atoms.calc = GPAW(mode=PW(400),', 'mode'],
    ["                  xc='PBE',", 'xc'],
    ["                  kpts={'size': (4, 4, 4), 'gamma': True},", 'kpts'],
    ['                  occupations=FermiDirac(0.01),', 'occ'],
    ["                  convergence={'density': 1e-6},", 'conv'],
    ["                  txt='silicon_bfgs.txt')", 'txt'], [''],
    ['opt = BFGS(atoms,', 'oswap'],
    ["           logfile='silicon_bfgs.log',", 'txt'],
    ["           trajectory='silicon_bfgs.traj', append_trajectory=True,", 'otraj'],
    ["           restart='silicon_bfgs.json')", 'orest'],
    ['done = opt.run(fmax=0.01, steps=30)', 'ogo'],
    ["print('Relaxed' if done else 'Not finished: start the script again')", 'ogo']
  ]) },
  check: { title: 'Check the forces first', file: 'force_check.py', text: 'Run this before you choose <code>fmax</code>. It tells you which setting limits your forces.', lines: code([
    ['# How exact are the forces? Improve one setting at a time and look at the largest change.', 'mpi'],
    ['import numpy as np', 'numpy'],
    ['from ase.build import bulk', 'import'],
    ['from ase.parallel import parprint as print', 'mpi'],
    ['from gpaw import GPAW, PW, FermiDirac', 'import'], [''],
    ["atoms = bulk('Si', cubic=True, a=5.431)", 'atoms'],
    ['atoms.rattle(0.05, seed=1)', 'rattle'], [''],
    ["usual = {'mode': PW(300),", 'mode'],
    ["         'kpts': {'size': (3, 3, 3), 'gamma': True},", 'kpts'],
    ["         'convergence': {'density': 1e-4}}", 'conv'],
    ["better = {'cutoff 600 eV': {'mode': PW(600)},", 'otests'],
    ["          '6 x 6 x 6 k-points': {'kpts': {'size': (6, 6, 6), 'gamma': True}},", 'otests'],
    ["          'density 1e-6': {'convergence': {'density': 1e-6}}}", 'otests'], [''], [''],
    ['def forces(**changes):', 'ofunc'],
    ["    atoms.calc = GPAW(xc='PBE', occupations=FermiDirac(0.01), txt='force_check.txt',", 'ofunc'],
    ['                      **{**usual, **changes})', 'ofunc'],
    ['    return atoms.get_forces()', 'force'], [''], [''],
    ['first = forces()', 'ofunc'],
    ["print(f'largest force: {np.linalg.norm(first, axis=1).max():.3f} eV/Å')", 'force'],
    ['for name, changes in better.items():', 'odiff'],
    ['    change = np.linalg.norm(forces(**changes) - first, axis=1).max()', 'odiff'],
    ["    print(f'{name:20} changes a force by up to {1000 * change:.1f} meV/Å')", 'odiff']
  ]) },
  cell: { title: 'A cell under pressure', file: 'mos2_cell.py', text: 'Bulk MoS₂ at 5 GPa. Here <code>fmax</code> is not a guess: it follows from the error of the pressure that you accept. Needs <code>pip install dftd3</code>.', lines: code([
    ['# Relax the cell of bulk MoS2 at 5 GPa, with fmax chosen from the pressure', 'mpi'],
    ['from ase import Atoms', 'import'],
    ['from ase.constraints import FixSymmetry', 'fixsym'],
    ['from ase.filters import FrechetCellFilter', 'filter'],
    ['from ase.optimize import BFGS', 'opt'],
    ['from ase.parallel import parprint as print', 'mpi'],
    ['from ase.units import GPa', 'filter'],
    ['from dftd3.ase import DFTD3', 'd3'],
    ['from gpaw import GPAW, PW, FermiDirac', 'import'], [''],
    ['pressure = 5.0          # GPa', 'filter'],
    ['error = 0.02            # GPa', 'otol'], [''],
    ["atoms = Atoms('Mo2S4', cell=[3.16, 3.16, 12.30, 90, 90, 120], pbc=True,", 'atoms'],
    ['              scaled_positions=[(1/3, 2/3, 1/4), (2/3, 1/3, 3/4),', 'atoms'],
    ['                                (2/3, 1/3, 0.379), (2/3, 1/3, 0.121),', 'atoms'],
    ['                                (1/3, 2/3, 0.621), (1/3, 2/3, 0.879)])', 'atoms'],
    ['atoms.set_constraint(FixSymmetry(atoms))', 'fixsym'], [''],
    ['calc = GPAW(mode=PW(600),', 'pcut'],
    ["            xc='PBE',", 'xc'],
    ["            kpts={'size': (9, 9, 2), 'gamma': True},", 'kpts'],
    ['            occupations=FermiDirac(0.01),', 'occ'],
    ["            convergence={'density': 1e-6},", 'conv'],
    ["            txt='mos2_cell.txt')", 'txt'],
    ["atoms.calc = DFTD3(method='PBE', damping='d3zero').add_calculator(calc)", 'd3'], [''],
    ['fmax = error * GPa * atoms.get_volume() / len(atoms)', 'otol'],
    ["print(f'fmax = {fmax:.4f} eV/Å')", 'otol'],
    ['cell = FrechetCellFilter(atoms, scalar_pressure=pressure * GPa)', 'filter'],
    ["opt = BFGS(cell, logfile='mos2_cell.log')", 'opt'],
    ['done = opt.run(fmax=fmax, steps=40)', 'ogo'], [''],
    ['a, _, c = atoms.cell.lengths()', 'result'],
    ['now = -atoms.get_stress()[:3].mean() / GPa', 'result'],
    ["print(f'finished: {bool(done)}, {opt.nsteps} steps')", 'result'],
    ["print(f'a = {a:.4f} Å, c = {c:.4f} Å, pressure {now:.3f} GPa')", 'result'],
    ["atoms.write('mos2_5GPa.cif')", 'pwrite']
  ]) }
};

/** Is a state even or odd in the plane of the sheet? Shown in the chapter about crossings. */
export const MIRROR = [
  ['import numpy as np', 'numpy'], ['from gpaw import GPAW', 'import'], ['', ''],
  ["calc = GPAW('graphene_bands.gpw', txt=None)", 'sload'], ['', ''],
  ['for n in range(6):', 'spsi'],
  ['    psi = calc.get_pseudo_wave_function(band=n, kpt=40)', 'spsi'],
  ['    mirror = np.roll(psi[:, :, ::-1], 1, axis=2)', 'smir'],
  ['    character = np.vdot(psi, mirror).real / np.vdot(psi, psi).real', 'schar'],
  ["    print(n, f'{calc.get_eigenvalues(kpt=40)[n]:8.3f} eV  {character:+.2f}')", 'schar']
].map(([s, n]) => ({ s, n }));

const tup = a => '(' + a.join(', ') + ')';
const L = (s, n) => ({ s, n });
const num = x => String(+(+x).toFixed(6));

/** Sensible starting values for a material; the app lets the learner change them. */
export function defaults(mat) {
  return {
    xc: 'PBE', ecut: mat.set.ecut, k: [...mat.set.k], width: mat.set.width,
    nbands: mat.set.nbands, show: mat.set.show, path: mat.suggested, npoints: 120,
    pressure: 5, fmax: 0.01, version: '25', mode: 'pw', h: 0.2
  };
}

/** The basis set of a material. The dzp orbitals of caesium overlap so much that false states appear, see the note mcs. */
const basisOf = (mat, cs = "'szp(dzp)'") => mat.id === 'cscl' ? [`{'Cs': ${cs}, 'Cl': 'dzp'}`, 'mcs'] : ["'dzp'", 'mbasis'];

/** The lines that choose the mode, for a call that starts with GPAW(. The spaces are those of the lines after the first. */
function modeLines(cfg, mat, start, spaces) {
  if (cfg.mode === 'fd') return [L(`${start}GPAW(mode='fd',`, 'mfd'), L(`${spaces}h=${num(cfg.h)},`, 'mh')];
  if (cfg.mode === 'lcao') return [L(`${start}GPAW(mode='lcao',`, 'mlcao'), L(`${spaces}basis=${basisOf(mat)[0]},`, basisOf(mat)[1]), L(`${spaces}h=${num(cfg.h)},`, 'mh')];
  return [L(`${start}GPAW(mode=PW(${cfg.ecut}),`, 'mode')];
}
const gpawImport = cfg => L(`from gpaw import GPAW, ${cfg.mode === 'fd' || cfg.mode === 'lcao' ? '' : 'PW, '}FermiDirac`, 'import');

function gpawCall(cfg, mat, txt, extra = []) {
  return [
    ...modeLines(cfg, mat, 'calc = ', '            '),
    L(`            xc='${cfg.xc}',`, 'xc'),
    L(`            kpts={'size': ${tup(cfg.k)}, 'gamma': True},`, 'kpts'),
    L(`            occupations=FermiDirac(${num(cfg.width)}),`, 'occ'),
    ...extra,
    L(`            txt='${txt}')`, 'txt')];
}

const structure = mat => mat.code.map(s => L(s, /vacuum=/.test(s) ? 'vacuum' : 'atoms'));

/** Four spacings that give four different grids. GPAW makes the number of points divisible by 4, so 0.16 and 0.13 can mean the same grid. */
function spacings({ cell: [a, b, c] }) {
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const height = Math.min(...[[a, b, c], [b, c, a], [c, a, b]].map(([u, v, w]) => Math.abs(dot(u, cross(v, w))) / Math.hypot(...cross(v, w)))), n = 4 * Math.ceil(height / .3 / 4);
  return [0, 4, 8, 12].map(more => (height / (n + more)).toFixed(2));
}
/** What the convergence test changes in each mode. */
const TEST = {
  pw: { what: 'cutoff', name: 'ecut', wide: 5, note: 'mode', list: () => [300, 400, 500, 600, 700], own: c => c.ecut, call: () => [['mode=PW(ecut),', 'mode']] },
  fd: { what: 'grid spacing', name: 'h', wide: 5, note: 'mh', list: spacings, own: c => num(c.h), call: () => [["mode='fd',", 'mfd'], ['h=h,', 'mh']] },
  lcao: {
    what: 'basis set', name: 'basis', wide: 9, note: 'mbasis', list: mat => ["'sz(dzp)'", "'szp(dzp)'", ...(mat.id === 'cscl' ? [] : ["'dzp'"])], own: (c, mat) => mat.id === 'cscl' ? "'szp(dzp)'" : "'dzp'",
    call: (c, mat) => [["mode='lcao',", 'mlcao'], mat.id === 'cscl' ? [`basis=${basisOf(mat, 'basis')[0]},`, 'mcs'] : ['basis=basis,', 'mbasis'], [`h=${num(c.h)},`, 'mh']]
  }
};

export const SCRIPTS = {
  gs: {
    title: 'Ground state', file: m => `${m.id}_gs.py`,
    lines: (mat, c) => [
      L(`# Step 1: ground state of ${inText(mat.name)}, the self-consistent electron density`, 'mpi'),
      ...mat.imports.map(s => L(s, 'import')),
      gpawImport(c), L(''),
      ...structure(mat), L(''),
      ...gpawCall(c, mat, `${mat.id}_gs.txt`),
      L('atoms.calc = calc', 'setcalc'), L(''),
      L('energy = atoms.get_potential_energy()', 'run'),
      L("print('Total energy:', energy, 'eV')", 'run'),
      // only the HSE06 script for a path needs the wave functions of this run
      mat.type !== 'metal' && c.version === '26' && c.mode !== 'fd' && c.mode !== 'lcao' ? L(`calc.write('${mat.id}_gs.gpw', mode='all')`, 'writeall') : L(`calc.write('${mat.id}_gs.gpw')`, 'write')]
  },
  bands: {
    title: 'Bands', file: m => `${m.id}_bands.py`,
    lines: (mat, c) => [
      L('# Step 2: energies along the k-path, with the density from step 1', 'mpi'),
      L('from gpaw import GPAW', 'import'), L(''),
      L(`calc = GPAW('${mat.id}_gs.gpw').fixed_density(`, c.mode === 'lcao' ? 'mlbands' : 'fixed'),
      c.mode === 'lcao' ? L("    nbands='nao',", 'mnao') : L(`    nbands=${c.nbands},`, 'nbands'),
      L("    symmetry='off',", 'sym'),
      L(`    kpts={'path': '${pathPieces(c.path).map(p => p.join('')).join(',') || 'G'}', 'npoints': ${c.npoints}},`, 'path'),
      ...(c.mode === 'lcao' ? [] : [L(`    convergence={'bands': ${c.show}},`, 'convb')]),
      L(`    txt='${mat.id}_bands.txt')`, 'txt'), L(''),
      L('bs = calc.band_structure().subtract_reference()', 'bs'),
      L(`bs.write('${mat.id}_bands.json')`, 'bssave'),
      L(`bs.plot(filename='${mat.id}_bands.png', emin=${mat.window[0]}, emax=${mat.window[1]})`, 'bsplot')]
  },
  conv: {
    title: 'Convergence test', file: m => `${m.id}_convergence.py`,
    lines: (mat, c, q = TEST[c.mode] || TEST.pw, stress = !mat.planar && q === TEST.pw, forces = mat.atoms.length > 1) => [
      L(`# Which ${q.what} and k-mesh are good enough for ${stress ? (forces ? 'energies, forces' : 'energy') + ' and pressure' : forces ? 'energies and forces' : 'the energy'}?`, 'loop'),
      ...mat.imports.map(s => L(s, 'import')),
      ...(stress ? [L('from ase.units import GPa', 'import')] : []),
      gpawImport(c), L(''),
      ...structure(mat),
      ...(forces ? [L('atoms.positions[1] += [0.03, 0.02, 0.04]  # moved on purpose, in Å', 'rattle')] : []),
      L(''), L(''),
      L(`def test(${q.name}, k):`, 'loop'),
      ...q.call(c, mat).map(([s, n], i) => L((i ? '                      ' : '    atoms.calc = GPAW(') + s, n)),
      L(`                      xc='${c.xc}',`, 'xc'),
      L("                      kpts={'size': k, 'gamma': True},", 'kpts'),
      L(`                      occupations=FermiDirac(${num(c.width)}),`, 'occ'),
      L("                      convergence={'density': 1e-6},", 'conv'),
      L('                      txt=None)', 'txt'),
      L('    energy = atoms.get_potential_energy() / len(atoms)', 'run'),
      ...(forces ? [L('    force = abs(atoms.get_forces()).max()', 'force')] : []),
      ...(stress ? [L('    pressure = -atoms.get_stress()[:3].mean() / GPa', 'stress')] : []),
      L(`    print(f'{${q.name}:${q.wide}} {k}  {energy:10.4f} eV${forces ? '  {force:7.4f} eV/Å' : ''}${stress ? '  {pressure:7.2f} GPa' : ''}', flush=True)`, forces ? 'loop' : 'oneatom'),
      L(''), L(''),
      L(`for ${q.name} in [${q.list(mat).join(', ')}]:`, q.note),
      L(`    test(${q.name}, ${tup(c.k)})`, 'loop'), L(''),
      L(`for n in [${kList(mat, c).join(', ')}]:`, 'kpts'),
      L(`    test(${q.own(c, mat)}, ${meshExpr(mat, c)})`, 'loop')]
  },
  relax: {
    title: 'Relaxation', file: m => `${m.id}_relax.py`,
    lines: (mat, c) => [
      L(mat.planar ? '# Relax the atoms and the in-plane lattice constant' : `# Relax the atoms and the cell under a hydrostatic pressure of ${num(c.pressure)} GPa`, 'mpi'),
      ...mat.imports.map(s => L(s, 'import')),
      L('from ase.filters import FrechetCellFilter', 'import'),
      L('from ase.optimize import BFGS', 'import'),
      ...(mat.planar ? [] : [L('from ase.units import GPa', 'import')]),
      L('from gpaw import GPAW, PW, FermiDirac', 'import'), L(''),
      ...structure(mat), L(''),
      // only plane waves have a stress, so this script does not follow the mode
      ...gpawCall({ ...c, mode: 'pw', ecut: Math.max(c.ecut, 600) }, mat, `${mat.id}_relax.txt`, [L("            convergence={'density': 1e-6},", 'conv')]),
      L('atoms.calc = calc', 'setcalc'), L(''),
      ...(mat.planar
        ? [L('cell = FrechetCellFilter(atoms, mask=[1, 1, 0, 0, 0, 1])', 'mask')]
        : [L(`cell = FrechetCellFilter(atoms, scalar_pressure=${num(c.pressure)} * GPa)`, 'filter')]),
      L(`opt = BFGS(cell, logfile='${mat.id}_relax.log', trajectory='${mat.id}_relax.traj')`, 'opt'),
      L(`opt.run(fmax=${num(c.fmax)})`, 'opt'), L(''),
      L("print('Cell lengths and angles:', atoms.cell.cellpar())", 'result'),
      ...(mat.planar ? [] : [L("print('Pressure:', -atoms.get_stress()[:3].mean() / GPa, 'GPa')", 'stress')]),
      L(`atoms.write('${mat.id}_relaxed.cif')`, 'result')]
  },
  hse: {
    title: 'HSE06', file: m => `${m.id}_hse06.py`,
    lines: (mat, c) => c.version === '26' ? [
      L('# HSE06 energies on the k-path, on top of the PBE ground state (GPAW 26.7 or newer)', 'mpi'),
      L('from gpaw import GPAW', 'import'),
      L('from gpaw.hybrids import NonSelfConsistentHybridXCCalculator', 'import'), L(''),
      L(`gs = GPAW('${mat.id}_gs.gpw')`, 'load'),
      L('bands = gs.fixed_density(', 'fixed'),
      L(`    nbands=${c.nbands},`, 'nbands'),
      L("    symmetry='off',", 'sym'),
      L(`    kpts={'path': '${pathPieces(c.path).map(p => p.join('')).join(',') || 'G'}', 'npoints': ${Math.min(c.npoints, 60)}},`, 'path'),
      L(`    convergence={'bands': ${c.show}},`, 'convb'),
      L(`    txt='${mat.id}_hse_bands.txt')`, 'txt'), L(''),
      L("hse = NonSelfConsistentHybridXCCalculator.from_dft_calculation(gs.dft, 'HSE06')", 'hyb'),
      L(`pbe_skn, hse_skn = hse.calculate(bands.dft.ibzwfs, na=0, nb=${c.show})`, 'hybcalc'), L(''),
      L(`filled = ${mat.nv}  # number of occupied bands`, 'gap'),
      L("for name, e in [('PBE', pbe_skn[0]), ('HSE06', hse_skn[0])]:", 'gap'),
      L("    print(name, 'gap on this path:', e[:, filled].min() - e[:, filled - 1].max(), 'eV')", 'gap')
    ] : [
      L('# HSE06 gap on the ground-state mesh, on top of PBE (GPAW 25.7 and 26.11)', 'mpi'),
      L('from gpaw import GPAW', 'import'),
      L('from gpaw.hybrids.eigenvalues import non_self_consistent_eigenvalues', 'import'), L(''),
      L(`calc = GPAW('${mat.id}_gs.gpw').fixed_density(`, 'hybmesh'),
      L(`    nbands=${c.nbands},`, 'nbands'),
      L(`    convergence={'bands': ${c.show}},`, 'convb'),
      L(`    txt='${mat.id}_hse_bands.txt')`, 'txt'),
      L(`calc.write('${mat.id}_hse.gpw', mode='all')`, 'writehse'), L(''),
      L('pbe, v_pbe, v_hse = non_self_consistent_eigenvalues(', 'hyb'),
      L(`    '${mat.id}_hse.gpw', 'HSE06', n1=0, n2=${c.show})`, 'hyb'),
      L('hse = pbe - v_pbe + v_hse', 'hybcalc'), L(''),
      L(`filled = ${mat.nv}  # number of occupied bands`, 'gap'),
      L("for name, e in [('PBE', pbe[0]), ('HSE06', hse[0])]:", 'gap'),
      L("    print(name, 'gap on the mesh:', e[:, filled].min() - e[:, filled - 1].max(), 'eV')", 'gap')]
  }
};

function kList(mat, c) {
  if (mat.planar) return [3, 6, 9, 12, 15, 18];
  if (mat.id === 'mos2bulk') return [3, 6, 9, 12];
  return mat.type === 'metal' ? [8, 12, 16, 20] : [4, 6, 8, 10, 12];
}
const meshExpr = (mat, c) => mat.planar ? '(n, n, 1)' : mat.id === 'mos2bulk' ? '(n, n, max(1, n // 4))' : '(n, n, n)';

export const scriptText = (kind, mat, cfg) => SCRIPTS[kind].lines(mat, cfg).map(l => l.s).join('\n') + '\n';
