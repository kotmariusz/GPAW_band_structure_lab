"""Bulk 2H-MoS2: forces on S, stress and gap against cutoff and k-mesh."""
import json, sys, time
import numpy as np
from ase.units import GPa
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world
from materials import build
rows = []
for spec in sys.argv[2:]:
    ecut, k1, k3 = map(int, spec.split('-'))
    t = time.time()
    a = build('mos2bulk')
    a.calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': (k1, k1, k3), 'gamma': True},
                  occupations=FermiDirac(0.01), txt=None, convergence={'density': 1e-7})
    e = a.get_potential_energy()/6; ts = time.time()-t
    f = a.get_forces(); s = a.get_stress(voigt=True); c = a.calc
    ek = np.array([c.get_eigenvalues(kpt=i) for i in range(len(c.get_ibz_k_points()))])
    rows.append(dict(ecut=ecut, k=[k1, k1, k3], nibz=len(ek), energy=e, force=float(np.abs(f[2:, 2]).max()),
                     p=float(-s[:3].mean()/GPa), sxx=float(s[0]/GPa), szz=float(s[2]/GPa),
                     gap=float(ek[:, 26].min()-ek[:, 25].max()), t=round(ts, 2)))
    if world.rank == 0:
        print(rows[-1], flush=True)
if world.rank == 0:
    json.dump(rows, open(f'results/conv_mos2_{sys.argv[1]}.json', 'w'))
