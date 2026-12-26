"""The egg-box effect: slide a whole crystal over the grid and watch an energy that should not change.

    mpiexec -n 4 gpaw python modes_egg.py  ->  results/modes_egg.json

Silicon moves along the bond by up to one grid step. The crystal looks the same from both ends, so half a step is enough.
"""
import json
from pathlib import Path

import numpy as np
from ase.build import bulk
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

CASES = {'fd 12': dict(mode='fd', gpts=(12, 12, 12)), 'fd 16': dict(mode='fd', gpts=(16, 16, 16)), 'fd 20': dict(mode='fd', gpts=(20, 20, 20)),
         'fd 24': dict(mode='fd', gpts=(24, 24, 24)), 'lcao 16': dict(mode='lcao', basis='dzp', gpts=(16, 16, 16)), 'pw 400': dict(mode=PW(400))}
shifts = np.linspace(0, 0.5, 7)
out = {}
for name, settings in CASES.items():
    points = int(name.split()[1]) if not name.startswith('pw') else 16
    rows = []
    for s in shifts:
        atoms = bulk('Si', a=5.431)
        step = atoms.cell.sum(axis=0) / points               # one grid step along each of the three vectors
        atoms.positions += s * step
        atoms.calc = GPAW(**settings, xc='PBE', kpts={'size': (4, 4, 4), 'gamma': True}, occupations=FermiDirac(0.01),
                          symmetry='off' if 0 < s < 1 else {}, convergence={'density': 1e-6}, txt=None)
        energy = atoms.get_potential_energy() / 2
        net = atoms.get_forces().sum(axis=0) @ np.ones(3) / np.sqrt(3)
        rows.append([float(s * np.linalg.norm(step)), float(energy), float(net)])
    rows += [[2 * rows[-1][0] - x, energy, -net] for x, energy, net in rows[-2::-1]]
    out[name] = rows
    e = np.array(rows)
    if world.rank == 0:
        print(name, 'energy varies by %.2f meV per atom, net force up to %.1f meV/Å' % (1000 * np.ptp(e[:, 1]), 1000 * abs(e[:, 2]).max()), flush=True)
        Path('results/modes_egg.json').write_text(json.dumps(out))
