"""Silicon: energy and force while one atom moves along [111]."""
import json
import numpy as np
from gpaw import GPAW, PW, FermiDirac
from materials import build
rows = []
for x in np.linspace(-0.36, 0.36, 13):
    a = build('si'); a.positions[1] += x*np.ones(3)/np.sqrt(3)
    a.calc = GPAW(mode=PW(400), xc='PBE', kpts={'size': (4, 4, 4), 'gamma': True}, occupations=FermiDirac(0.01), txt=None, convergence={'density': 1e-6})
    e = a.get_potential_energy(); rows.append([round(float(x), 3), e, float(a.get_forces()[1] @ np.ones(3)/np.sqrt(3))])
json.dump(rows, open('results/disp_si.json', 'w')); print(np.round(np.array(rows) - [0, min(r[1] for r in rows), 0], 4).tolist())
