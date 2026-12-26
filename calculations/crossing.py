"""Crossings that symmetry protects, and the gaps that open without it.

    python crossing.py graphene 0,0.1,0.2,0.3     height difference of the two atoms [Ang]
    python crossing.py hbn 0
"""
import json
import sys

import numpy as np
from gpaw import GPAW, PW, FermiDirac

from materials import build

NB = 8
key = sys.argv[1]
for d in [float(x) for x in sys.argv[2].split(',')]:
    atoms = build(key)
    zmid = atoms.cell[2, 2] / 2
    atoms.positions[:, 2] = zmid + np.array([-d / 2, d / 2])
    atoms.calc = GPAW(mode=PW(500), xc='PBE', kpts={'size': (12, 12, 1), 'gamma': True},
                      occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=None)
    atoms.get_potential_energy()
    # Gamma-M, then Gamma-K, 81 points each
    t = np.linspace(0, 1, 81)[:, None]
    kpts = np.concatenate([t * [1 / 2, 0, 0], t * [1 / 3, 1 / 3, 0]])
    calc = atoms.calc.fixed_density(kpts=kpts, symmetry='off', nbands=14, convergence={'bands': NB}, txt=None)
    eps = np.array([calc.get_eigenvalues(kpt=k)[:NB] for k in range(len(kpts))])
    # weight of the part that changes sign in a mirror through the sheet: 1 for pi, 0 for sigma
    odd = np.zeros_like(eps)
    for k in range(len(kpts)):
        for n in range(NB):
            psi = calc.get_pseudo_wave_function(band=n, kpt=k)
            flip = np.roll(psi[:, :, ::-1], 1, axis=2)
            odd[k, n] = (abs(psi - flip)**2).sum() / 4 / (abs(psi)**2).sum()
    ef = float(atoms.calc.get_fermi_level())
    json.dump(dict(key=key, buckling=d, ef=ef, kpts=kpts.tolist(), eps=eps.tolist(), odd=odd.tolist()),
              open(f'results/crossing_{key}_{d:g}.json', 'w'))
    for name, s in [('G-M', slice(0, 81)), ('G-K', slice(81, 162))]:
        gaps = np.diff(eps[s], axis=1)
        print(key, d, name, 'smallest distance of neighbouring bands [eV]:', gaps[1:-1].min(axis=0).round(3), 'at', gaps[1:-1].argmin(axis=0) + 1, flush=True)
