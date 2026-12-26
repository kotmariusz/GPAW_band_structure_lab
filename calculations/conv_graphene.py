"""Graphene: what the ground-state k-mesh does to the energy and to the Fermi level."""
import json, sys, time
import numpy as np
from gpaw import GPAW, PW, FermiDirac
from materials import build
w = float(sys.argv[1]); shift = sys.argv[2] == 'mp'
ns = [int(x) for x in sys.argv[3].split(',')]
rows = []
K = np.array([1/3, 1/3, 0]); M = np.array([.5, 0, 0])
atoms = build('graphene')
rec = 2*np.pi*atoms.cell.reciprocal()
# short cut through K, on both sides: towards Gamma and towards M
d = np.linspace(0, 0.35, 15)                                    # 1/Ang
uG = -K/np.linalg.norm(K @ rec); uM = (M-K)/np.linalg.norm((M-K) @ rec)
line = np.concatenate([[K + x*uM for x in d[::-1]], [K + x*uG for x in d[1:]]])
for n in ns:
    t = time.time()
    atoms = build('graphene')
    k = {'size': (n, n, 1)} if shift else {'size': (n, n, 1), 'gamma': True}
    calc = GPAW(mode=PW(400), xc='PBE', kpts=k, occupations=FermiDirac(w), txt=None,
                convergence={'density': 1e-6})
    atoms.calc = calc
    e = atoms.get_potential_energy(force_consistent=False)
    ts = time.time()-t
    bz = calc.get_bz_k_points()
    dist = min(np.linalg.norm(((bz - s*K + .5) % 1 - .5) @ rec, axis=1).min() for s in (1, -1))
    ibz = calc.get_ibz_k_points()
    ek = np.array([calc.get_eigenvalues(kpt=i) for i in range(len(ibz))])
    ef = calc.get_fermi_level()
    b = calc.fixed_density(kpts=line, symmetry='off', nbands=8, convergence={'bands': 5}, txt=None)
    eb = np.array([b.get_eigenvalues(kpt=i)[2:6] for i in range(len(line))])
    ed = eb[14, 1:3].mean()
    r = dict(n=n, w=w, mp=shift, nibz=len(ibz), energy=e/2, ef=float(ef), dirac=float(ed),
             split=float(eb[14, 2]-eb[14, 1]), distK=float(dist), hasK=bool(dist < 1e-4),
             meshgap=float(ek[:, 4].min()-ek[:, 3].max()), t=round(ts, 2),
             d=np.round(np.concatenate([-d[::-1], d[1:]]), 4).tolist(), bands=np.round(eb-ef, 4).tolist())
    rows.append(r)
    print(n, w, shift, 'E %.5f' % r['energy'], 'EF-ED %+.4f' % (ef-ed), 'K', r['hasK'], 'gap(mesh) %.3f' % r['meshgap'], '%.1fs' % ts, flush=True)
json.dump(rows, open(f'results/conv_graphene_{w}_{sys.argv[2]}_{ns[0]}.json', 'w'))
