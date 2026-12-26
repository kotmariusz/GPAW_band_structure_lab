"""The optimisers of ASE on the same GPAW problem: how many force calls does each one need?

    mpiexec -n 4 gpaw python optim_run.py si BFGS        ->  results/optim_si_BFGS.json
    mpiexec -n 4 gpaw python optim_run.py mos2 GPMin     ->  results/optim_mos2_GPMin.json

si:   a cubic cell of silicon whose 8 atoms are moved at random (standard deviation 0.08 Å), cell fixed
mos2: the cell and the atoms of bulk MoS2 at 5 GPa, starting from the measured cell at 0 GPa
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from ase.build import bulk
from ase.calculators.calculator import Calculator, all_changes
from ase.constraints import FixSymmetry
from ase.filters import FrechetCellFilter
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

from materials import build

PRESSURE, FMAX = 5.0, {'si': 0.01, 'mos2': 0.005}
MAXCALLS = 70


class Counted(Calculator):
    """Passes every new structure on to GPAW and keeps a list of them."""
    implemented_properties = ['energy', 'free_energy', 'forces', 'stress']

    def __init__(self, inner, stress):
        super().__init__()
        self.inner, self.stress, self.rows = inner, stress, []

    def calculate(self, atoms=None, properties=('energy',), system_changes=all_changes):
        super().calculate(atoms, properties, system_changes)
        crystal = self.atoms.copy()
        crystal.calc = self.inner
        energy = crystal.get_potential_energy()
        self.results = dict(energy=energy, free_energy=energy, forces=crystal.get_forces(apply_constraint=False))
        if self.stress:
            self.results['stress'] = crystal.get_stress(apply_constraint=False)
        self.rows.append([crystal.cell.lengths()[0], crystal.cell.lengths()[2], energy])
        if len(self.rows) > MAXCALLS:
            raise StopIteration


def optimiser(name):
    import ase.optimize as o
    from ase.optimize.precon import PreconLBFGS
    from ase.optimize.sciopt import SciPyFminBFGS, SciPyFminCG
    more = dict(SciPyFminCG=SciPyFminCG, SciPyFminBFGS=SciPyFminBFGS, PreconLBFGS=PreconLBFGS)
    return more.get(name) or getattr(o, name)


case, name = sys.argv[1:3]
common = dict(xc='PBE', occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=None)
if case == 'si':
    atoms = bulk('Si', cubic=True, a=5.431)
    atoms.rattle(0.08, seed=4)
    calc = GPAW(mode=PW(350), kpts={'size': (3, 3, 3), 'gamma': True}, symmetry='off', **common)
else:
    from dftd3.ase import DFTD3
    atoms = build('mos2bulk')
    atoms.set_constraint(FixSymmetry(atoms))
    calc = DFTD3(method='PBE', damping='d3zero').add_calculator(
        GPAW(mode=PW(500), kpts={'size': (6, 6, 2), 'gamma': True}, **common))
atoms.calc = count = Counted(calc, stress=case == 'mos2')
system = FrechetCellFilter(atoms, scalar_pressure=PRESSURE * GPa) if case == 'mos2' else atoms

marks = []                                     # [force calls so far, largest force] after every step of the optimiser


def note():
    marks.append([len(count.rows), float(np.linalg.norm(system.get_forces(), axis=1).max())])


start, status = time.time(), 'converged'
opt = optimiser(name)(system, logfile=f'results/optim_{case}_{name}.log')
opt.attach(note)
try:
    if not opt.run(fmax=FMAX[case], steps=MAXCALLS) and marks[-1][1] > FMAX[case]:
        status = 'not converged'
except StopIteration:
    status = 'stopped'
except Exception as error:                     # some optimisers give up on their own
    status = f'{type(error).__name__}: {error}'
seconds = time.time() - start
row = dict(case=case, name=name, status=status, calls=len(count.rows), steps=len(marks) - 1, seconds=round(seconds, 1),
           rows=np.round(count.rows, 5).tolist(), marks=np.round(marks, 5).tolist(), a=float(atoms.cell.lengths()[0]),
           c=float(atoms.cell.lengths()[2]), energy=float(count.rows[-1][2]))
if case == 'mos2' and status == 'converged':
    row['pressure'] = float(-atoms.get_stress()[:3].mean() / GPa)
    row['s'] = float(atoms.get_scaled_positions()[3][2])
if world.rank == 0:
    Path(f'results/optim_{case}_{name}.json').write_text(json.dumps(row))
    print({k: v for k, v in row.items() if k not in ('rows', 'marks')}, 'fmax', [round(m[1], 3) for m in marks][-4:], flush=True)
