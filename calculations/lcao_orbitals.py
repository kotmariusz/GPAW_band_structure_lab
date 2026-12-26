"""What the LCAO mode knows: the orbitals behind every band of a MoS2 layer, the hopping of graphene, and the basis of silicon.

    gpaw python lcao_orbitals.py  ->  results/lcao_orbitals.json
"""
import json
from pathlib import Path

import numpy as np
from ase.build import graphene
from ase.units import Bohr
from gpaw import GPAW, FermiDirac, setup_paths
from gpaw.basis_data import Basis
from gpaw.lcao.tools import get_lcao_hamiltonian
from scipy.linalg import eigh, sqrtm

from materials import build

NAMES = {0: ['s'], 1: ['y', 'z', 'x'], 2: ['xy', 'yz', 'z2', 'xz', 'x2-y2']}       # the order of m in GPAW


def orbitals(atoms, basis):
    """(symbol, l, name) for every row of the matrices"""
    out = []
    for symbol in atoms.symbols:
        for function in Basis.find(symbol, basis).bf_j:
            out += [(symbol, function.l, name) for name in NAMES[function.l]]
    return out


# 1. MoS2: share of every orbital in every state
atoms = build('mos2')
atoms.calc = GPAW(mode='lcao', basis='dzp', h=0.2, xc='PBE', kpts={'size': (12, 12, 1), 'gamma': True},
                  occupations=FermiDirac(0.01), txt=None)
atoms.get_potential_energy()
path = atoms.cell.bandpath('GMKG', npoints=121)
line = atoms.calc.fixed_density(kpts=path, symmetry='off', txt=None)
H, S = get_lcao_hamiltonian(line)
names = orbitals(atoms, 'dzp')
assert len(names) == H.shape[-1]
groups = {'dz2': lambda s, l, m: s == 'Mo' and m == 'z2', 'dxy': lambda s, l, m: s == 'Mo' and m in ('xy', 'x2-y2'),
          'pz': lambda s, l, m: s == 'S' and (l, m) == (1, 'z'), 'pxy': lambda s, l, m: s == 'S' and l == 1 and m in 'xy'}
energies, shares = [], {g: [] for g in groups}
for k in range(len(S)):
    e, C = eigh(H[0, k], S[k])
    share = (C.conj() * (S[k] @ C)).real                  # adds up to 1 over the orbitals (Mulliken)
    energies.append(e[:20])
    for g, belongs in groups.items():
        rows = [i for i, name in enumerate(names) if belongs(*name)]
        shares[g].append(share[rows, :20].sum(axis=0))
energies = np.array(energies)
top = energies[:, 12].max()
x, ticks, labels = path.get_linear_kpoint_axis()
out = dict(mos2=dict(x=x.round(5).tolist(), ticks=ticks.round(5).tolist(), labels=labels, filled=13, size=len(names),
                     e=(energies - top).round(3).tolist(), shares={g: (100 * np.array(v)).round().astype(int).tolist() for g, v in shares.items()}))
v, c = energies[:, 12] - top, energies[:, 13] - top
print('MoS2 gap on the path %.3f, at K %.3f' % (c.min() - v.max(), c[np.argmin(abs(x - ticks[2]))] - v[np.argmin(abs(x - ticks[2]))]))
for label, t in zip(labels, ticks):
    i = np.argmin(abs(x - t))
    print(label, 'top band', {g: round(float(shares[g][i][12]), 2) for g in groups}, 'lowest empty', {g: round(float(shares[g][i][13]), 2) for g in groups})

# 2. graphene with one orbital per electron: hopping between neighbours
atoms = graphene('C2', a=2.46, vacuum=7.5)
atoms.pbc = True
atoms.calc = GPAW(mode='lcao', basis='sz(dzp)', h=0.2, xc='PBE', kpts={'size': (24, 24, 1), 'gamma': True},
                  occupations=FermiDirac(0.01), symmetry='off', txt=None)
atoms.get_potential_energy()
H, S = get_lcao_hamiltonian(atoms.calc)
k = atoms.calc.get_bz_k_points()
pz = [i for i, (s, l, m) in enumerate(orbitals(atoms, 'sz(dzp)')) if (l, m) == (1, 'z')]
h, s = H[0][:, pz][:, :, pz], S[:, pz][:, :, pz]           # p_z does not mix with the other three: 2 x 2 matrices
o = []
for a, b in zip(h, s):
    q = np.linalg.inv(sqrtm(b))
    o.append(q @ a @ q)                                  # the same with orbitals that do not overlap (Löwdin)
o = np.array(o)


def between(X, i, j, R):
    """Element between orbital i in this cell and orbital j in cell R"""
    return float((np.exp(-2j * np.pi * k @ np.array(R)) @ X[:, i, j]).real / len(k))


hop = dict(onsite=between(h, 0, 0, [0, 0, 0]), t1=between(h, 0, 1, [0, 0, 0]), s1=between(s, 0, 1, [0, 0, 0]),
           t2=between(h, 0, 0, [1, 0, 0]), s2=between(s, 0, 0, [1, 0, 0]), t3=between(h, 0, 1, [0, 1, 0]), s3=between(s, 0, 1, [0, 1, 0]),
           o0=between(o, 0, 0, [0, 0, 0]), o1=between(o, 0, 1, [0, 0, 0]), o2=between(o, 0, 0, [1, 0, 0]), o3=between(o, 0, 1, [0, 1, 0]))
e = np.array([np.linalg.eigvalsh(q) for q in o])
at = lambda p: int(np.argmin(np.linalg.norm(k - np.array(p), axis=1)))
hop.update(gamma=(e[at([0, 0, 0])] - e[at([1 / 3, 1 / 3, 0])].mean()).tolist(), m=(e[at([0.5, 0, 0])] - e[at([1 / 3, 1 / 3, 0])].mean()).tolist())
out['graphene'] = hop
print({a: np.round(b, 3) for a, b in hop.items()})

# 3. the functions in the basis sets of silicon
setup_paths.insert(0, 'basis')                           # the larger sets, see modes_conv.py
dzp = Basis.find('Si', 'dzp')
r = dzp.rgd.r_g * Bohr
out['radial'] = [dict(l=f.l, type=f.type, pts=[[round(float(r[i]), 3), round(float(r[i] * f.phit_g[i] / Bohr**1.5), 4)] for i in range(0, len(f.phit_g), 5)])
                 for f in dzp.bf_j]
out['sets'] = []
for name, keep in [('sz', 'sz'), ('szp', 'szp'), ('dz', None), ('dzp', None), ('tzp', None), ('tzdp', None), ('qztp', None)]:
    ls = [f.l for f in Basis.find('Si', 'dzp' if keep else name).bf_j]
    ls = ls[:2] if keep == 'sz' else ls[:2] + ls[-1:] if keep == 'szp' else ls
    out['sets'].append(dict(name=name, radial=' '.join(f'{ls.count(l)}{"spd"[l]}' for l in (0, 1, 2) if l in ls), count=sum(2 * l + 1 for l in ls)))
print(out['sets'], [q['type'] for q in out['radial']])
Path('results/lcao_orbitals.json').write_text(json.dumps(out))
