"""Bands on all high-symmetry segments: python bands.py key xc  ->  results/bands_key_xc.json

xc = PBE or LDA (self-consistent).  With xc=PBE the ground state is kept for HSE06.
"""
import json, sys, time
import numpy as np
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world
from settings import S
from segs import segments

key, xc = sys.argv[1:3]
s = S[key]
atoms, sp, segs, kpts = segments(key)
t0 = time.time()
calc = GPAW(mode=PW(s['ecut']), xc=xc, kpts={'size': s['k'], 'gamma': True},
            occupations=FermiDirac(s['w']), txt=f'results/gs_{key}_{xc}.txt')
atoms.calc = calc
e = atoms.get_potential_energy()
ef = calc.get_fermi_level()
t1 = time.time()
if xc == 'PBE':
    calc.write(f'results/gs_{key}_PBE.gpw')
# occupied bands and gap on the uniform mesh
nel = calc.get_number_of_electrons()
nv = int(round(nel / 2))
ek = np.array([calc.get_eigenvalues(kpt=k) for k in range(len(calc.get_ibz_k_points()))])
ibz = calc.get_ibz_k_points()
mesh = dict(vbm=float(ek[:, nv - 1].max()), cbm=float(ek[:, nv].min()),
            kv=ibz[ek[:, nv - 1].argmax()].tolist(), kc=ibz[ek[:, nv].argmin()].tolist(),
            direct=float((ek[:, nv] - ek[:, nv - 1]).min()))
bs = calc.fixed_density(kpts=kpts, symmetry='off', nbands=s['nb'],
                        convergence={'bands': s['keep']}, txt=f'results/bs_{key}_{xc}.txt')
eb = np.array([bs.get_eigenvalues(kpt=k)[:s['keep']] for k in range(len(kpts))])
if world.rank == 0:
    json.dump(dict(key=key, xc=xc, energy=e, ef=float(ef), nel=nel, mesh=mesh, segs=segs,
                   nk=len(kpts), eps=np.round(eb, 4).tolist(),
                   t_gs=round(t1 - t0, 1), t_bands=round(time.time() - t1, 1)),
              open(f'results/bands_{key}_{xc}.json', 'w'))
    print(key, xc, 'gs %.0fs bands %.0fs' % (t1 - t0, time.time() - t1),
          'mesh gap %.3f direct %.3f' % (mesh['cbm'] - mesh['vbm'], mesh['direct']), 'EF', ef, flush=True)
