"""How exact are the forces when the self-consistent loop stops? Silicon with moved atoms, and bulk MoS2.

    mpiexec -n 4 gpaw python optim_forces.py  ->  results/optim_forces.json

Each run starts from scratch and is compared with one whose density is converged 10000 times better than usual.
"""
import json
from pathlib import Path

import numpy as np
from ase.build import bulk
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

from materials import build

silicon = bulk('Si', cubic=True, a=5.431)
silicon.rattle(0.08, seed=4)
layers = build('mos2bulk')
layers.set_cell([3.12, 3.12, 11.8, 90, 90, 120], scale_atoms=True)
layers.positions[2:, 2] += 0.02 * np.array([1, -1, 1, -1])
CASES = {'si': (silicon, (3, 3, 3), 350), 'mos2': (layers, (6, 6, 2), 500)}
STOP = [('density 1e-2', dict(density=1e-2)), ('density 1e-3', dict(density=1e-3)), ('density 1e-4', dict(density=1e-4)),
        ('density 1e-5', dict(density=1e-5)), ('density 1e-6', dict(density=1e-6)), ('forces 1e-3', dict(forces=1e-3)),
        ('best', dict(density=1e-8, eigenstates=1e-12))]
out = {}
for key, (atoms, k, ecut) in CASES.items():
    rows = []
    for name, stop in STOP:
        crystal = atoms.copy()
        if stop.get('density', 0) > 1e-4:                     # loosen the other two criteria as well
            stop = dict(stop, energy=stop['density'], eigenstates=stop['density'] * 1e-3)
        crystal.calc = calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': k, 'gamma': True}, occupations=FermiDirac(0.01),
                                   symmetry='off' if key == 'si' else {}, convergence=stop, txt=f'results/optim_forces_{key}.txt')
        energy, forces = crystal.get_potential_energy(), crystal.get_forces()
        rows.append(dict(name=name, energy=energy, forces=forces, p=-crystal.get_stress()[:3].mean() / GPa, steps=calc.get_number_of_iterations()))
    best = rows[-1]
    out[key] = dict(largest=float(np.linalg.norm(best['forces'], axis=1).max()),
                    rows=[dict(name=r['name'], steps=int(r['steps']), energy=1000 * abs(r['energy'] - best['energy']) / len(atoms),
                               force=float(np.linalg.norm(r['forces'] - best['forces'], axis=1).max()), pressure=float(abs(r['p'] - best['p']))) for r in rows[:-1]])
    if world.rank == 0:
        print(key, 'largest force %.3f eV/Å' % out[key]['largest'])
        for r in out[key]['rows']:
            print('  %-13s %3d steps  energy %.4f meV/atom  force %.5f eV/Å  pressure %.4f GPa' % tuple(r.values()), flush=True)
        Path('results/optim_forces.json').write_text(json.dumps(out))
