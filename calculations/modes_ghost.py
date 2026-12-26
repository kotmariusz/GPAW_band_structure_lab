"""False states in CsCl with atomic orbitals: the dzp orbitals of caesium are too wide for this crystal.

    mpiexec -n 4 gpaw python modes_ghost.py      ->  results/modes_ghost.json

The same crystal with plane waves, with dzp on both atoms, and with a smaller basis for caesium: energy, gap,
the lowest states at R, and the smallest eigenvalue of the overlap matrix S. With dzp it is a few millionths, so
small errors in the matrices are blown up, and states appear that do not exist.
"""
import json
from pathlib import Path

import numpy as np
from gpaw import GPAW, PW, FermiDirac
from gpaw.lcao.tools import get_lcao_hamiltonian
from gpaw.mpi import world

from materials import build

RUNS = {'pw': dict(mode=PW(500)), 'dzp': dict(mode='lcao', basis='dzp', h=0.2),
        'small': dict(mode='lcao', basis={'Cs': 'szp(dzp)', 'Cl': 'dzp'}, h=0.2)}
FILLED = 8

rows = {}
for name, settings in RUNS.items():
    atoms = build('cscl')
    atoms.calc = GPAW(**settings, xc='PBE', kpts={'size': (6, 6, 6), 'gamma': True},
                      occupations=FermiDirac(0.01), txt=f'results/modes_ghost_{name}.txt')
    energy = atoms.get_potential_energy()
    k = atoms.calc.get_ibz_k_points()
    e = np.array([atoms.calc.get_eigenvalues(kpt=i) for i in range(len(k))])
    r = np.argmin(abs(abs(k) - 0.5).sum(axis=1))
    S = get_lcao_hamiltonian(atoms.calc)[1] if name != 'pw' else None
    if world.rank == 0:
        gap = e[:, FILLED].min() - e[:, FILLED - 1].max()
        rows[name] = dict(energy=round(float(energy), 4), gap=round(float(gap), 3), R=e[r, :FILLED].round(2).tolist())
        if S is not None:
            low = [np.linalg.eigvalsh(s)[0] for s in S]
            rows[name] |= dict(size=len(S[0]), smallest=float(min(low)), at=k[int(np.argmin(low))].round(2).tolist())
        print(name, rows[name], flush=True)
if world.rank == 0:
    Path('results/modes_ghost.json').write_text(json.dumps(rows))
