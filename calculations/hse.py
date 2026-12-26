"""HSE06 eigenvalues on all segments, non-self-consistent on top of PBE: hse.py key"""
import json, sys, time
import numpy as np
from gpaw import GPAW, PW, FermiDirac
from gpaw.hybrids import NonSelfConsistentHybridXCCalculator
from gpaw.mpi import world
from settings import S
from segs import segments

key = sys.argv[1]
s = S[key]
atoms, sp, segs, kpts = segments(key)
t0 = time.time()
nv_guess = None
# the exchange operator is a sum over the occupied states of a uniform mesh
calc = GPAW(mode=PW(s.get('ehse', s['ecut'])), xc='PBE', kpts={'size': s['khse'], 'gamma': True},
            occupations=FermiDirac(s['w']), txt=f'results/gs_{key}_hse.txt')
atoms.calc = calc
atoms.get_potential_energy()
nel = calc.get_number_of_electrons()
nv = int(round(nel / 2))
na, nb = max(0, nv - 8), min(s['keep'], nv + 4)
bs = calc.fixed_density(kpts=kpts, symmetry='off', nbands=s['nb'],
                        convergence={'bands': s['keep']}, txt=f'results/bs_{key}_hse.txt')
t1 = time.time()
hse = NonSelfConsistentHybridXCCalculator.from_dft_calculation(calc.dft, 'HSE06', log=f'results/hse_{key}.txt')
# shift of the band edges is found on the path itself
e_pbe, e_hse = hse.calculate(bs.dft.ibzwfs, na=na, nb=nb)
if world.rank == 0:
    json.dump(dict(key=key, xc='HSE06', na=na, nb=nb, nel=nel, ef=float(calc.get_fermi_level()),
                   segs=segs, nk=len(kpts), khse=s['khse'],
                   eps_pbe=np.round(e_pbe[0], 4).tolist(), eps=np.round(e_hse[0], 4).tolist(),
                   t_hse=round(time.time() - t1, 1)),
              open(f'results/bands_{key}_HSE06.json', 'w'))
    v, c = nv - 1 - na, nv - na
    print(key, 'HSE06 %.0fs' % (time.time() - t1), e_hse.shape,
          'path gap PBE %.3f HSE %.3f' % (e_pbe[0, :, c].min() - e_pbe[0, :, v].max(),
                                          e_hse[0, :, c].min() - e_hse[0, :, v].max()), flush=True)
