"""Time of one self-consistent step for silicon cells of growing size, in the three modes of GPAW.

    mpiexec -n 4 gpaw python modes_scale.py lcao 64

One k-point (Γ) and settings of similar quality. Run it alone, because the result is a time.
"""
import json
import resource
import sys
import time
from pathlib import Path

from ase.build import bulk
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

MODE = {'pw': dict(mode=PW(350)), 'fd': dict(mode='fd', h=0.2), 'lcao': dict(mode='lcao', basis='dzp', h=0.2)}
CELL = {8: (1, 1, 1), 16: (2, 1, 1), 32: (2, 2, 1), 64: (2, 2, 2), 128: (4, 2, 2), 216: (3, 3, 3)}

mode, n = sys.argv[1], int(sys.argv[2])
atoms = bulk('Si', cubic=True, a=5.431) * CELL[n]
log = Path(f'results/scale_{mode}_{n}.txt')
atoms.calc = GPAW(**MODE[mode], xc='PBE', occupations=FermiDirac(0.01), txt=str(log))
start = time.time()
energy = atoms.get_potential_energy()
seconds = time.time() - start
memory = world.sum(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)
if world.rank == 0:
    steps = sum(line.startswith(('iter:', '|iter:')) for line in log.read_text().splitlines())
    row = dict(mode=mode, atoms=n, seconds=round(seconds, 2), steps=steps, memory=round(memory), energy=energy / n)
    Path(f'results/scale_{mode}_{n}.json').write_text(json.dumps(row))
    print(row, flush=True)
