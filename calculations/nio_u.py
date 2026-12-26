"""NiO with DFT+U: nio_u.py U1,U2,...   antiferromagnetic order along [111], gap and magnetic moment."""
import json
import sys
import time

import numpy as np
from ase import Atoms
from ase.parallel import parprint as print
from gpaw import GPAW, PW, FermiDirac

a = 4.17
rows = []
for u in [float(x) for x in sys.argv[1].split(',')]:
    t = time.time()
    # the magnetic cell holds two formula units
    atoms = Atoms('Ni2O2', cell=np.array([[1, 0.5, 0.5], [0.5, 1, 0.5], [0.5, 0.5, 1]]) * a, pbc=True,
                  scaled_positions=[(0, 0, 0), (0.5, 0.5, 0.5), (0.25, 0.25, 0.25), (0.75, 0.75, 0.75)])
    atoms.set_initial_magnetic_moments([1.8, -1.8, 0, 0])
    atoms.calc = GPAW(mode=PW(500), xc='PBE', kpts={'size': (4, 4, 4), 'gamma': True}, occupations=FermiDirac(0.02),
                      setups={'Ni': f':d,{u}'} if u else {}, txt=f'results/nio_{u:g}.txt')
    atoms.get_potential_energy()
    calc = atoms.calc
    homo, lumo = calc.get_homo_lumo()
    rows.append(dict(u=u, gap=round(float(lumo - homo), 3), m=round(float(abs(atoms.get_magnetic_moments()[0])), 3), t=round(time.time() - t, 1)))
    print(rows[-1], flush=True)
    if atoms.calc.wfs.world.rank == 0:
        json.dump(rows, open('results/nio.json', 'w'))
