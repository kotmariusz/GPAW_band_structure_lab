"""Band gaps with GLLB-SC: the gap of the orbital energies plus the jump of the potential. gllb.py key [n]"""
import json
import sys
import time

from gpaw import GPAW, PW, FermiDirac

from materials import build

key, n = sys.argv[1], int(sys.argv[2])
EDGES = {'si': [[0, 0, 0], [0.425, 0, 0.425]], 'gaas': [[0, 0, 0], [0.5, 0, 0.5]], 'mos2': [[1 / 3, 1 / 3, 0], [0, 0, 0]]}[key]
t = time.time()
atoms = build(key)
calc = GPAW(mode=PW(400), xc='GLLBSC', kpts={'size': (n, n, 1 if key == 'mos2' else n), 'gamma': True},
            occupations=FermiDirac(0.01), txt=f'results/gllb_{key}.txt')
atoms.calc = calc
atoms.get_potential_energy()
homo, lumo = calc.get_homo_lumo()
jump = calc.hamiltonian.xc.response.calculate_discontinuity_potential(homo, lumo)
edges = calc.fixed_density(kpts=EDGES, symmetry='off', nbands=-6 if key == 'mos2' else 8, convergence={'bands': 'CBM+0.5'}, txt=None)
gap, dx = edges.hamiltonian.xc.response.calculate_discontinuity(jump)
res = dict(ks=round(float(gap), 3), jump=round(float(dx), 3), gap=round(float(gap + dx), 3), seconds=round(time.time() - t, 1))
print(key, res, flush=True)
json.dump(res, open(f'results/gllb_{key}.json', 'w'))
