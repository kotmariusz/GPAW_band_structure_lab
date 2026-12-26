"""What it means to include or exclude a special point: conv_mesh.py graphene|si kind n1,n2,...

kind: gamma    {'size': ..., 'gamma': True}
      nogamma  {'size': ..., 'gamma': False}
      K        graphene only: a mesh shifted so that K = (1/3, 1/3, 0) is one of its points
"""
import json
import sys
import time

import numpy as np
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac

from materials import build

key, kind = sys.argv[1:3]
rows = []
for n in [int(x) for x in sys.argv[3].split(',')]:
    t = time.time()
    atoms = build(key)
    size = (n, n, 1) if key == 'graphene' else (n, n, n)
    if kind == 'K':
        grid = np.array([(i, j, 0) for i in range(n) for j in range(n)]) / n
        k = grid + [1 / 3, 1 / 3, 0]             # K itself is the first point
    else:
        k = {'size': size, 'gamma': kind == 'gamma'}
    calc = GPAW(mode=PW(400), xc='PBE', kpts=k, occupations=FermiDirac(0.01), txt=None,
                convergence={'density': 1e-6})
    atoms.calc = calc
    e = atoms.get_potential_energy(force_consistent=False) / len(atoms)
    ibz = calc.get_ibz_k_points()
    ek = np.array([calc.get_eigenvalues(kpt=i) for i in range(len(ibz))])
    row = dict(n=n, kind=kind, nibz=len(ibz), energy=float(e), ef=float(calc.get_fermi_level()),
               meshgap=float(ek[:, 4].min() - ek[:, 3].max()))
    if key == 'graphene':                        # the energy of the Dirac point for this density
        b = calc.fixed_density(kpts=[[1 / 3, 1 / 3, 0]], symmetry='off', nbands=8, convergence={'bands': 5}, txt=None)
        row['dirac'] = float(b.get_eigenvalues(kpt=0)[3:5].mean())
    else:
        row['p'] = float(-atoms.get_stress()[:3].mean() / GPa)
    row['t'] = round(time.time() - t, 1)
    rows.append(row)
    print(key, row, flush=True)
    json.dump(rows, open(f'results/mesh_{key}_{kind}_{rows[0]["n"]}.json', 'w'))
