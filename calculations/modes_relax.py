"""What each mode costs when atoms have to move: a shaken benzene molecule, and the forces of eight silicon atoms.

    mpiexec -n 4 gpaw python modes_relax.py  ->  results/modes_relax.json

Benzene is relaxed on the grid alone, and with orbitals first and the grid for the rest. For silicon with 8 k-points the
time for the energy and the time for the forces are taken apart. Run it alone, because the results are times.
"""
import json
import time
from pathlib import Path

import numpy as np
from ase.build import bulk, molecule
from ase.optimize import BFGS
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

MODE = {'pw': dict(mode=PW(350)), 'fd': dict(mode='fd', h=0.2), 'lcao': dict(mode='lcao', basis='dzp', h=0.2)}
common = dict(xc='PBE', occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=None)
out = {'benzene': {}, 'silicon': {}}


def save(*text):
    if world.rank == 0:
        print(*text, flush=True)
        Path('results/modes_relax.json').write_text(json.dumps(out))


for plan in (['fd', 0.02],), (['lcao', 0.05], ['fd', 0.02]):
    atoms = molecule('C6H6', vacuum=3.5)
    atoms.rattle(0.1, seed=1)
    rows = []
    for mode, fmax in plan:
        atoms.calc = GPAW(**MODE[mode], **common)
        start, opt = time.time(), BFGS(atoms, logfile=None)
        opt.run(fmax=fmax, steps=60)
        bonds = [atoms.get_distance(i, (i + 1) % 6) for i in range(6)]
        rows.append(dict(mode=mode, calls=opt.nsteps + 1, seconds=round(time.time() - start, 1), bond=round(float(np.mean(bonds)), 4)))
    out['benzene'][' '.join(mode for mode, _ in plan)] = rows
    save('benzene', rows)

for mode in 'pw', 'lcao':
    atoms = bulk('Si', cubic=True, a=5.431)
    atoms.rattle(0.1, seed=1)
    atoms.calc = GPAW(**MODE[mode], kpts={'size': (2, 2, 2), 'gamma': True}, **common)
    start = time.time()
    atoms.get_potential_energy()
    middle = time.time()
    atoms.get_forces()
    out['silicon'][mode] = dict(energy=round(middle - start, 1), forces=round(time.time() - middle, 1))
    save('silicon', mode, out['silicon'][mode])
