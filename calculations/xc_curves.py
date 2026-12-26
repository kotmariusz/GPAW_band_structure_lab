"""Energy against size for many functionals, all evaluated on the PBE density.

    python xc_curves.py si            silicon, 7 lattice constants
    python xc_curves.py mos2 c1,c2    bulk MoS2 with rigid layers, given heights of the cell [Ang]
"""
import json
import sys

import numpy as np
from gpaw import GPAW, PW, FermiDirac

from materials import build

XC = {'LDA': 'LDA', 'PBEsol': 'GGA_X_PBE_SOL+GGA_C_PBE_SOL', 'RPBE': 'RPBE', 'revPBE': 'revPBE',
      'SCAN': 'MGGA_X_SCAN+MGGA_C_SCAN', 'r2SCAN': 'MGGA_X_R2SCAN+MGGA_C_R2SCAN', 'TPSS': 'TPSS',
      'vdW-DF': 'vdW-DF', 'vdW-DF2': 'vdW-DF2', 'optB88-vdW': 'optB88-vdW', 'BEEF-vdW': 'BEEF-vdW'}

what = sys.argv[1]
if what == 'si':
    xs = [float(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else np.linspace(5.30, 5.60, 7).tolist()
    ecut, k = 600, (8, 8, 8)
else:
    xs = [float(x) for x in sys.argv[2].split(',')]
    ecut, k = 500, (6, 6, 2)

rows = []
for x in xs:
    atoms = build('si' if what == 'si' else 'mos2bulk')
    if what == 'si':
        atoms.set_cell(atoms.cell.array * x / 5.431, scale_atoms=True)
    else:                                        # move the layers apart, keep each one as it is
        z = atoms.positions[:, 2]
        c0 = atoms.cell[2, 2]
        upper = z > c0 / 2
        z[upper] += (x - c0) / 2                 # layer centres at c/4 and 3c/4
        z += (x - c0) / 4
        atoms.positions[:, 2] = z
        cell = atoms.cell.array.copy()
        cell[2, 2] = x
        atoms.set_cell(cell)
    calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': k, 'gamma': True},
                occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=None)
    atoms.calc = calc
    e = atoms.get_potential_energy()
    row = dict(x=x, volume=atoms.get_volume(), PBE=e)
    for name, xc in XC.items():
        row[name] = e + calc.get_xc_difference(xc)
    try:                                         # dispersion corrections on top of PBE
        from dftd3.ase import DFTD3
        for damping, name in [('d3zero', 'PBE+D3(0)'), ('d3bj', 'PBE+D3(BJ)')]:
            atoms.calc = DFTD3(method='PBE', damping=damping)
            row[name] = e + atoms.get_potential_energy()
    except ImportError:
        pass
    rows.append(row)
    print(what, x, {n: round(v, 4) for n, v in row.items()}, flush=True)
    json.dump(rows, open(f'results/xc_{what}_{xs[0]:g}.json', 'w'))
