"""Diamond: energy and pressure against the lattice constant for one cutoff: film_diamond.py ecut"""
import json, sys
import numpy as np
from ase.build import bulk
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
ecut = int(sys.argv[1]); rows = []
for a in np.linspace(3.40, 3.74, 18):
    s = bulk('C', 'diamond', a=a)
    s.calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': (6, 6, 6), 'gamma': True}, occupations=FermiDirac(0.01), txt=None, convergence={'density': 1e-6})
    e = s.get_potential_energy(); rows.append([round(float(a), 4), e/2, float(-s.get_stress()[:3].mean()/GPa)])
json.dump(rows, open(f'results/pulay_c_{ecut}.json', 'w'))
b = min(rows, key=lambda r: r[1]); print(ecut, 'min at', b[0], [(r[0], round((r[1]-b[1])*1000), round(r[2], 1)) for r in rows[::2]])
