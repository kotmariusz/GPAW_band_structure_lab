"""How silicon converges in the three modes of GPAW: energy, force, gap and lattice constant.

    gpaw basis --type tzp --search Si.PBE        (in the folder basis/, and the same for dz, tzdp and qztp)
    mpiexec -n 4 gpaw python modes_conv.py lcao  ->  results/modes_conv_lcao.json

One atom is moved by 0.05 Å along the bond, so there is a force. The lattice constant comes from seven volumes.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from ase.build import bulk
from ase.eos import EquationOfState
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac, setup_paths
from gpaw.mpi import world

setup_paths.insert(0, 'basis')
A = 5.431
GRID = {'fd': [12, 16, 20, 24, 32], 'pw': [150, 200, 250, 300, 350, 400, 500, 600, 800],
        'lcao': ['sz(dzp)', 'szp(dzp)', 'dz', 'dzp', 'tzp', 'tzdp', 'qztp']}
mode = sys.argv[1]
todo = sys.argv[2].split(',') if len(sys.argv) > 2 else GRID[mode]
rows = []


def calculator(value):
    common = dict(xc='PBE', kpts={'size': (8, 8, 8), 'gamma': True}, occupations=FermiDirac(0.01), txt=None,
                  convergence={'density': 1e-6})
    if mode == 'pw':
        return GPAW(mode=PW(float(value)), **common)
    if mode == 'fd':
        return GPAW(mode='fd', gpts=(int(value),) * 3, **common)
    return GPAW(mode='lcao', basis=value, gpts=(20, 20, 20), **common)     # a fine grid for the density


for value in todo:
    atoms = bulk('Si', a=A)
    atoms.positions[1] += 0.05 / np.sqrt(3)
    atoms.calc = calculator(value)
    start = time.time()
    energy = atoms.get_potential_energy() / 2
    seconds = time.time() - start
    force = atoms.get_forces()
    volumes, energies, gap = [], [], None
    for a in np.linspace(0.97, 1.03, 7) * A:
        crystal = bulk('Si', a=a)
        crystal.calc = calculator(value)
        volumes.append(crystal.get_volume())
        energies.append(crystal.get_potential_energy())
        if abs(a - A) < 1e-9:
            calc = crystal.calc
            e = np.array([calc.get_eigenvalues(kpt=k) for k in range(len(calc.get_ibz_k_points()))])
            gap = float(e[0, 4] - e[0, 3])
            per_atom = energies[-1] / 2
    v0, _, b0 = EquationOfState(volumes, energies, eos='birchmurnaghan').fit()
    rows.append(dict(value=value, h=A / np.sqrt(3) / int(value) if mode == 'fd' else None, energy=per_atom, moved=energy,
                     force=float(force[1] @ np.ones(3) / np.sqrt(3)), net=float(force.sum(axis=0) @ np.ones(3) / np.sqrt(3)),
                     gap=gap, a0=float((4 * v0) ** (1 / 3)), b0=float(b0 / GPa), seconds=round(seconds, 2)))
    if world.rank == 0:
        print(mode, rows[-1], flush=True)
        Path(f'results/modes_conv_{mode}.json').write_text(json.dumps(rows))
