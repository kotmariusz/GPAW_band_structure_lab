"""Diamond with one atom moved: energy, force and pressure against the cutoff."""
import json, sys, time
import numpy as np
from ase.build import bulk
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
rows = []
for ecut in map(int, sys.argv[1].split(',')):
    t = time.time()
    a = bulk('C', 'diamond', a=3.567)
    a.positions[1] += np.array([1, 1, 1])*0.03/np.sqrt(3)
    a.calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': (8, 8, 8), 'gamma': True}, occupations=FermiDirac(0.01),
                  txt=None, convergence={'density': 1e-7})
    e = a.get_potential_energy()/2; ts = time.time()-t
    f = a.get_forces(); s = a.get_stress(voigt=True)
    ek = a.calc.get_eigenvalues(kpt=0)
    rows.append(dict(ecut=ecut, energy=e, force=float(f[1] @ np.ones(3)/np.sqrt(3)), p=float(-s[:3].mean()/GPa), gapG=float(ek[4]-ek[3]), t=round(ts, 2)))
    print(rows[-1], flush=True)
json.dump(rows, open(f'results/conv_c_{rows[0]["ecut"]}.json', 'w'))
