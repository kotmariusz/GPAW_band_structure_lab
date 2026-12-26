"""Spin-orbit coupling added to PBE on all segments: soc.py key"""
import json, sys
import numpy as np
from gpaw import GPAW
from gpaw.mpi import world
from gpaw.spinorbit import soc_eigenstates
from settings import S
from segs import segments
key = sys.argv[1]; s = S[key]
atoms, sp, segs, kpts = segments(key)
gs = GPAW(f'results/gs_{key}_PBE.gpw', txt=None)
bs = gs.fixed_density(kpts=kpts, symmetry='off', nbands=s['nb'], convergence={'bands': s['keep']}, txt=None)
bs.write(f'results/tmp_soc_{key}.gpw', mode='all')
soc = soc_eigenstates(f'results/tmp_soc_{key}.gpw', zora=True, n2=s['keep'])
e = soc.eigenvalues()
if world.rank == 0:
    nv = int(round(gs.get_number_of_electrons()))
    print(key, e.shape, 'path gap SOC %.3f' % (e[:, nv].min()-e[:, nv-1].max()), flush=True)
    json.dump(dict(key=key, xc='PBE+SOC', nel=nv, segs=segs, nk=len(kpts), eps=np.round(e, 4).tolist()), open(f'results/bands_{key}_SOC.json', 'w'))
