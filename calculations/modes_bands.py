"""Bands of one material in the three modes of GPAW, on the same k-path.

    mpiexec -n 4 gpaw python modes_bands.py graphene pw      ->  results/modes_bands_graphene_pw.json

The settings are the usual ones of each mode: 500 eV, a grid spacing of 0.2 Å, and two basis sets.
"""
import json
import re
import sys
import time
from pathlib import Path

import numpy as np
from gpaw import GPAW, PW, FermiDirac
from gpaw.mpi import world

from materials import build
from settings import S

MODES = {'pw': dict(mode=PW(500)), 'fd': dict(mode='fd', h=0.2),
         'dzp': dict(mode='lcao', basis='dzp', h=0.2), 'sz': dict(mode='lcao', basis='sz(dzp)', h=0.2)}
PATHS = {'graphene': ('GMKG', 121, 8), 'mos2': ('GMKG', 121, 20), 'si': ('LGXWKG', 121, 8)}

key, mode = sys.argv[1:3]
path, npoints, keep = PATHS[key]
atoms = build(key)
log = Path(f'results/modes_{key}_{mode}.txt')
atoms.calc = GPAW(**MODES[mode], xc='PBE', kpts={'size': S[key]['k'], 'gamma': True},
                  occupations=FermiDirac(0.01), txt=str(log))
start = time.time()
energy = atoms.get_potential_energy()
scf = time.time() - start
force = np.abs(atoms.get_forces()).max()
if mode != 'sz' and key == 'mos2':
    atoms.calc.write(f'results/modes_{key}_{mode}.gpw')

start = time.time()
line = atoms.cell.bandpath(path, npoints=npoints)
extra = {} if mode in ('sz', 'dzp') else dict(nbands=keep + 6, convergence={'bands': keep})
bands = atoms.calc.fixed_density(kpts=line, symmetry='off', txt=None, **extra)
e = np.array([bands.get_eigenvalues(kpt=i) for i in range(npoints)])
x, ticks, labels = line.get_linear_kpoint_axis()
if world.rank == 0:
    text = log.read_text()
    size = {'pw': r'umber of coefficients \(min, max\):\s*(\d+), (\d+)|umber of coefficients:\s*(\d+)', 'fd': r'grid:\s*(\d+)\*(\d+)\*(\d+)'}.get(mode)
    found = re.search(size, text) if size else None
    filled = round(atoms.calc.get_number_of_electrons() / 2)
    row = dict(key=key, mode=mode, energy=energy / len(atoms), force=float(force), fermi=float(atoms.calc.get_fermi_level()),
               scf=round(scf, 1), bands=round(time.time() - start, 1), size=found.groups() if found else [e.shape[1]],
               filled=filled, x=x.round(5).tolist(), ticks=ticks.round(5).tolist(), labels=labels, k=line.kpts.round(6).tolist(),
               e=e[:, :keep].round(4).tolist())
    Path(f'results/modes_bands_{key}_{mode}.json').write_text(json.dumps(row))
    v, c = e[:, filled - 1], e[:, filled]
    print(key, mode, 'E/atom %.4f' % row['energy'], 'scf %.0f s, bands %.0f s' % (scf, row['bands']), 'gap on path %.3f' % (c.min() - v.max()),
          'direct %.3f' % (c - v).min(), 'size', row['size'], flush=True)
