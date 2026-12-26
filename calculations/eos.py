"""Equilibrium lattice constant for LDA and PBE from a cubic fit of E(a)."""
import json, sys
import numpy as np
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world
from materials import build
key = sys.argv[1]
xs = {'si': (600, 8, 5.431), 'gaas': (700, 8, 5.653), 'al': (600, 16, 4.05), 'graphene': (700, 18, 2.46), 'cscl': (600, 6, 4.12)}
ecut, k, a0 = xs[key]
res = {}
for xc in ['LDA', 'PBE']:
    ss = np.linspace(0.97, 1.03, 7); es = []
    for s in ss:
        a = build(key)
        if key == 'graphene':
            c = a.cell.array.copy(); c[:2] *= s; a.set_cell(c, scale_atoms=True); ks = (k, k, 1)
        else:
            a.set_cell(a.cell.array*s, scale_atoms=True); ks = (k, k, k)
        a.calc = GPAW(mode=PW(ecut), xc=xc, kpts={'size': ks, 'gamma': True}, occupations=FermiDirac(0.05), txt=None)
        es.append(a.get_potential_energy())
    p = np.polyfit(ss, es, 3); d = np.roots(np.polyder(p)); d = [x.real for x in d if abs(x.imag) < 1e-9 and np.polyval(np.polyder(p, 2), x.real) > 0]
    s0 = min(d, key=lambda x: abs(x-1))
    res[xc] = dict(a=round(float(a0*s0), 4), s=ss.tolist(), e=[round(x, 5) for x in es])
    if world.rank == 0: print(key, xc, res[xc]['a'], flush=True)
if world.rank == 0:
    json.dump(dict(key=key, exp=a0, res=res), open(f'results/eos_{key}.json', 'w'))
