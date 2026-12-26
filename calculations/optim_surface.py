"""Energy of bulk MoS2 for 36 cells: a map for the optimisers.

    mpiexec -n 4 gpaw python optim_surface.py  ->  results/optim_surface.json

Settings as in optim_run.py. Sulfur starts where the layer keeps its thickness. The force that is left on it, and the
stiffness of that motion, give the energy at the right height without a relaxation for every cell.
"""
import json
from pathlib import Path

import numpy as np
from ase.units import GPa
from dftd3.ase import DFTD3
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

from materials import build


def crystal(a, c, half):
    """Bulk MoS2 whose sulfur atoms sit half (in Å) above and below the molybdenum planes"""
    atoms = build('mos2bulk')
    atoms.set_cell([a, a, c, 90, 90, 120], scale_atoms=True)
    p = atoms.get_scaled_positions()
    mo = p[[0, 1], 2]
    for i in range(2, 6):
        k = np.argmin(abs(mo - p[i, 2]))
        p[i, 2] = mo[k] + np.sign(p[i, 2] - mo[k]) * half / c
    atoms.set_scaled_positions(p)
    return atoms


def run(a, c, half):
    atoms = crystal(a, c, half)
    atoms.calc = DFTD3(method='PBE', damping='d3zero').add_calculator(
        GPAW(mode=PW(500), kpts={'size': (6, 6, 2), 'gamma': True}, xc='PBE', occupations=FermiDirac(0.01),
             convergence={'density': 1e-6}, txt=None))
    energy = atoms.get_potential_energy()
    p = atoms.get_scaled_positions()
    outward = np.mean([atoms.get_forces()[i, 2] * np.sign(p[i, 2] - p[[0, 1], 2][np.argmin(abs(p[[0, 1], 2] - p[i, 2]))]) for i in range(2, 6)])
    s = atoms.get_stress()
    return energy, float(outward), float((s[0] + s[1]) / 2 / GPa), float(s[2] / GPa)


def half(a):
    return 1.565 - 0.30 * (a - 3.16)                       # a narrower layer is a little thicker


one, two = run(3.12, 11.8, half(3.12)), run(3.12, 11.8, half(3.12) + 0.02)
stiff = (one[1] - two[1]) / 0.02                           # eV/Å² for each sulfur atom, all four moving together
rows = []
for a in np.linspace(3.02, 3.22, 6):
    for c in np.linspace(11.0, 13.0, 6):
        energy, force, sx, sz = run(a, c, half(a))
        rows.append([round(float(a), 4), round(float(c), 4), round(energy - 4 * force**2 / 2 / stiff, 5), round(force, 4), round(sx, 3), round(sz, 3)])
        if world.rank == 0:
            print(rows[-1], flush=True)
            Path('results/optim_surface.json').write_text(json.dumps(dict(stiffness=stiff, columns=['a', 'c', 'energy', 'force', 'stress_xx', 'stress_zz'], rows=rows)))
