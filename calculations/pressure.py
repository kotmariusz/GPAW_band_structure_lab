"""Bulk MoS2 under hydrostatic pressure: relax cell and atoms with PBE + D3.

    mpiexec -n 4 gpaw python pressure.py 600      ->  results/pressure_600.json

Needs the DFT-D3 package:  pip install dftd3
"""
import json
import sys
import time

import numpy as np
from ase.constraints import FixSymmetry
from ase.filters import FrechetCellFilter
from ase.optimize import BFGS
from ase.parallel import parprint, world
from ase.units import GPa
from dftd3.ase import DFTD3
from gpaw import GPAW, PW, FermiDirac

from materials import build

ecut = int(sys.argv[1])
pressures = [float(p) for p in sys.argv[2].split(',')] if len(sys.argv) > 2 else [
    0, 1, 2, 3, 4, 6, 8, 10, 12.5, 15, 20]
fmax = 0.002                                     # eV/Ang, for atoms and cell

atoms = build('mos2bulk')
atoms.set_constraint(FixSymmetry(atoms))
calc = GPAW(mode=PW(ecut), xc='PBE',
            kpts={'size': (9, 9, 2), 'gamma': True},
            occupations=FermiDirac(0.01),
            convergence={'density': 1e-6},
            txt=f'results/pressure_{ecut}.txt')
atoms.calc = DFTD3(method='PBE', damping='d3zero').add_calculator(calc)

rows = []
hessian = f'results/pressure_{ecut}_hessian.json'
for p in pressures:                              # each start is the previous result
    t = time.time()
    cell = FrechetCellFilter(atoms, scalar_pressure=p * GPa)
    opt = BFGS(cell, logfile=None, restart=hessian)
    steps = []
    for _ in opt.irun(fmax=fmax, steps=60):
        a, _, c = atoms.cell.lengths()
        stress = atoms.get_stress() / GPa        # xx yy zz yz xz xy
        steps.append(dict(a=a, c=c, z=atoms.get_scaled_positions()[3, 2],
                          sxx=stress[0], szz=stress[2],
                          force=abs(atoms.get_forces()).max(),
                          fmax=np.linalg.norm(cell.get_forces(), axis=1).max(),
                          enthalpy=atoms.get_potential_energy() + p * GPa * atoms.get_volume()))
    row = dict(p=p, a=a, c=c, z=steps[-1]['z'], volume=atoms.get_volume(),
               energy=atoms.get_potential_energy(), steps=steps, t=time.time() - t)
    rows.append(row)
    cell_only = atoms.copy()
    cell_only.set_constraint()                   # older ASE cannot write FixSymmetry to a file
    cell_only.write(f'results/mos2_{ecut}_{p:g}GPa.xyz', format='extxyz')
    parprint(f'{p:5.1f} GPa  a={a:.4f}  c={c:.4f}  z={row["z"]:.5f}  V={row["volume"]:.3f}  '
             f'sxx={stress[0]:.3f}  szz={stress[2]:.3f}  steps={len(steps) - 1}  {row["t"]:.0f} s', flush=True)
    if world.rank == 0:
        with open(f'results/pressure_{ecut}.json', 'w') as f:
            json.dump(rows, f)
