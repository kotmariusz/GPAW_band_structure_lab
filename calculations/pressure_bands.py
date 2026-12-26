"""PBE bands of bulk MoS2 at the relaxed geometries of pressure.py, with and without spin-orbit coupling.

    mpiexec -n 4 gpaw python pressure_bands.py 0,1,2      ->  results/pressure_bands_<p>.json
"""
import json
import os
import sys

import numpy as np
from ase.parallel import parprint, world
from gpaw import GPAW, PW, FermiDirac
from gpaw.spinorbit import soc_eigenstates

from materials import build

PATH, NPOINTS, KEEP = 'GMKGALHA', 121, 34


def characters(psi_nG):
    """Characters of a set of degenerate states at Gamma for four operations of P6_3/mmc."""
    n = psi_nG.shape[1:]
    idx = np.indices(n)
    half = n[2] // 2
    u, v, w = idx
    ops = {'inversion': (-u, -v, -w), 'mirror': (u, v, half - w),
           'three': (-v, u - v, w), 'vertical': (v, u, w)}
    norm = sum((abs(psi)**2).sum() for psi in psi_nG) / len(psi_nG)
    return {name: float(np.real(sum((psi.conj() * psi[a % n[0], b % n[1], c % n[2]]).sum() for psi in psi_nG) / norm))
            for name, (a, b, c) in ops.items()}


relaxed = {r['p']: r for r in json.load(open('results/pressure_600.json'))}
for p in [float(x) for x in sys.argv[1].split(',')]:
    r = relaxed[p]
    atoms = build('mos2bulk')
    z = r['z']
    atoms.set_cell([r['a'], r['a'], r['c'], 90, 90, 120])
    atoms.set_scaled_positions([(1/3, 2/3, 1/4), (2/3, 1/3, 3/4), (2/3, 1/3, 1/2 - z),
                                (2/3, 1/3, z), (1/3, 2/3, 1/2 + z), (1/3, 2/3, 1 - z)])
    atoms.calc = GPAW(mode=PW(500), xc='PBE', kpts={'size': (12, 12, 3), 'gamma': True},
                      occupations=FermiDirac(0.01), convergence={'density': 1e-6}, txt=f'results/pb_gs_{p:g}.txt')
    atoms.get_potential_energy()
    path = atoms.cell.bandpath(PATH, npoints=NPOINTS)
    calc = atoms.calc.fixed_density(kpts=path, symmetry='off', nbands=42,
                                    convergence={'bands': KEEP}, txt=f'results/pb_bands_{p:g}.txt')
    eps = np.array([calc.get_eigenvalues(kpt=k)[:KEEP] for k in range(NPOINTS)])

    levels, n = [], 16                           # groups of equal energies at Gamma, which is k-point 0
    while n < KEEP:
        m = n + 1
        while m < KEEP and eps[0, m] - eps[0, n] < 0.003:
            m += 1
        if m < KEEP:
            psi = np.array([calc.get_pseudo_wave_function(band=b, kpt=0, broadcast=True) for b in range(n, m)])
            levels.append(dict(n=n, dim=m - n, e=float(eps[0, n:m].mean()), **characters(psi)))
        n = m

    tmp = f'results/tmp_pb_{p:g}.gpw'
    calc.write(tmp, mode='all')
    soc = soc_eigenstates(tmp, n2=KEEP, zora=True).eigenvalues()
    world.barrier()
    if world.rank == 0:
        os.remove(tmp)
        x, ticks, labels = path.get_linear_kpoint_axis()
        with open(f'results/pressure_bands_{p:g}.json', 'w') as f:
            json.dump(dict(p=p, a=r['a'], c=r['c'], z=z, x=x.tolist(), ticks=ticks.tolist(), labels=labels,
                           kpts=path.kpts.tolist(), eps=eps.tolist(), soc=soc.tolist(), levels=levels), f)
    vb = eps[:, 25].max()
    parprint(f'{p:g} GPa  PBE gap {eps[:, 26].min() - vb:.3f}  direct {(eps[:, 26] - eps[:, 25]).min():.3f}  '
             f'SOC gap {soc[:, 52].min() - soc[:, 51].max():.3f}', flush=True)
