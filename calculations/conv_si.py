"""Silicon with one atom moved: energy, force, pressure and gap on a cutoff / k-mesh grid."""
import json, sys, time
import numpy as np
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
from materials import build
ecuts = [int(x) for x in sys.argv[1].split(',')]
ks = [int(x) for x in sys.argv[2].split(',')]
rows = []
for ecut in ecuts:
    for k in ks:
        t = time.time()
        a = build('si')
        a.positions[1] += np.array([1, 1, 1])*0.05/np.sqrt(3)
        a.calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': (k, k, k), 'gamma': True},
                      occupations=FermiDirac(0.01), txt=None, convergence={'density': 1e-7})
        e = a.get_potential_energy()/2; ts = time.time()-t
        f = a.get_forces(); s = a.get_stress(voigt=True)
        c = a.calc
        ek = np.array([c.get_eigenvalues(kpt=i) for i in range(len(c.get_ibz_k_points()))])
        rows.append(dict(ecut=ecut, k=k, nibz=len(ek), energy=e, force=float(f[1] @ np.ones(3)/np.sqrt(3)),
                         p=float(-s[:3].mean()/GPa), gapG=float(ek[0, 4]-ek[0, 3]), t=round(ts, 2)))
        print(rows[-1], flush=True)
json.dump(rows, open(f'results/conv_si_{ecuts[0]}_{ks[0]}.json', 'w'))
