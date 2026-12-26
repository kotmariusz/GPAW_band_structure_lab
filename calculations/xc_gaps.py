"""Band gaps with functionals beyond LDA and PBE, at the measured lattice constant.

    python xc_gaps.py si self       SCAN, r2SCAN, TPSS and TB09, each to its own self-consistent density
    python xc_gaps.py si hybrid     HSE06, PBE0 and B3LYP on top of the PBE density (GPAW 26.7 or newer)

Works for si, gaas and mos2.  ->  results/gaps_<key>_<mode>.json
"""
import json
import sys
import time

import numpy as np
from gpaw import GPAW, PW, FermiDirac

from materials import build

MESH = {'si': (12, 12, 12), 'gaas': (8, 8, 8), 'mos2': (12, 12, 1)}
CUTOFF = {'si': 400, 'gaas': 600, 'mos2': 500}
SELF = {'LDA': 'LDA', 'PBE': 'PBE', 'TPSS': 'TPSS', 'SCAN': 'MGGA_X_SCAN+MGGA_C_SCAN',
        'r2SCAN': 'MGGA_X_R2SCAN+MGGA_C_R2SCAN', 'TB09': 'TB09'}
HYBRID = ['HSE06', 'PBE0', 'B3LYP']
# The k-points of the band edges. PBE0 and B3LYP need points that lie on the mesh, so for silicon this is
# 5/12, or 83 % of the way to X, instead of 85 %.
EDGES = {'si': [[0, 0, 0], [5 / 12, 0, 5 / 12]], 'gaas': [[0, 0, 0], [1 / 2, 0, 1 / 2]], 'mos2': [[1 / 3, 1 / 3, 0]]}


def ground_state(key, xc, mesh):
    atoms = build(key)
    atoms.calc = GPAW(mode=PW(CUTOFF[key]), xc=xc, kpts={'size': mesh, 'gamma': True},
                      occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=None)
    atoms.get_potential_energy()
    return atoms.calc


key, mode = sys.argv[1:3]
rows = {}
if mode == 'self':
    for name in sys.argv[3].split(',') if len(sys.argv) > 3 else SELF:
        t = time.time()
        try:
            calc = ground_state(key, SELF[name], MESH[key])
        except Exception as error:
            print(key, name, 'failed:', repr(error)[:300], flush=True)
            continue
        nv = round(calc.get_number_of_electrons() / 2)
        eps = np.array([calc.get_eigenvalues(kpt=k) for k in range(len(calc.get_ibz_k_points()))])
        rows[name] = dict(gap=float(eps[:, nv].min() - eps[:, nv - 1].max()),
                          direct=float((eps[:, nv] - eps[:, nv - 1]).min()), seconds=round(time.time() - t, 1))
        print(key, name, rows[name], flush=True)
        json.dump(rows, open(f'results/gaps_{key}_self.json', 'w'))
else:
    from gpaw.hybrids import NonSelfConsistentHybridXCCalculator
    for n in [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [12]:
        calc = ground_state(key, 'PBE', (n, n, 1 if key == 'mos2' else n))
        nv = round(calc.get_number_of_electrons() / 2)
        edges = calc.fixed_density(kpts=EDGES[key], symmetry='off', nbands=nv + 12, convergence={'bands': nv + 2}, txt=None)
        for name in HYBRID:
            t = time.time()
            hybrid = NonSelfConsistentHybridXCCalculator.from_dft_calculation(calc.dft, name, log=None)
            pbe, new = hybrid.calculate(edges.dft.ibzwfs, na=nv - 1, nb=nv + 1)
            rows[f'{name} {n}'] = dict(gap=float(new[0, :, 1].min() - new[0, :, 0].max()),
                                       pbe=float(pbe[0, :, 1].min() - pbe[0, :, 0].max()), seconds=round(time.time() - t, 1))
            print(key, name, n, rows[f'{name} {n}'], flush=True)
            json.dump(rows, open(f'results/gaps_{key}_hybrid.json', 'w'))
