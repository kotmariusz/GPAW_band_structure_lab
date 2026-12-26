"""What a functional sees at a few places: density, reduced gradient s and iso-orbital indicator alpha.

The places lie outside the PAW spheres, where the smooth density and wave functions are the true ones.
"""
import json

import numpy as np
from ase.io import read
from ase.parallel import parprint as print
from ase.units import Bohr
from gpaw import GPAW, PW, FermiDirac

from materials import build


def look(atoms, name, places, k, ecut=500, mode_kw={}):
    calc = GPAW(mode=PW(ecut), xc='PBE', kpts={'size': k, 'gamma': True}, occupations=FermiDirac(0.01),
                symmetry='off', txt=f'results/places_{name}.txt', convergence={'density': 1e-6}, **mode_kw)
    atoms.calc = calc
    atoms.get_potential_energy()
    n = np.maximum(calc.get_pseudo_density(), 1e-9) * Bohr**3       # electrons per bohr^3
    shape = np.array(n.shape)
    B = 2 * np.pi * np.linalg.inv(atoms.cell / Bohr).T              # reciprocal vectors as rows, 1/bohr
    idx = np.stack(np.meshgrid(*[np.fft.fftfreq(m, 1 / m) for m in shape], indexing='ij'), -1)
    G = idx @ B

    def grad(f, k=np.zeros(3)):
        c = np.fft.fftn(f)
        return np.array([np.fft.ifftn(1j * (G[..., v] + k[v]) * c) for v in range(3)])

    tau = np.zeros(n.shape)
    for ik, kpt in enumerate(calc.get_ibz_k_points()):
        w = calc.get_k_point_weights()[ik]
        occ = calc.get_occupation_numbers(kpt=ik)                   # contains the weight and the spin
        for b, f in enumerate(occ):
            if f > 1e-8:
                u = calc.get_pseudo_wave_function(band=b, kpt=ik, periodic=True) * Bohr**1.5
                tau += 0.5 * f * (abs(grad(u, kpt @ B))**2).sum(0)
    dn = grad(n).real
    g = np.sqrt((dn**2).sum(0))
    kf = (3 * np.pi**2 * n)**(1 / 3)
    out = {}
    for label, pos in places.items():
        i = tuple(np.round(np.array(pos) * shape).astype(int) % shape)
        ni, gi, ti = n[i], g[i], tau[i]
        alpha = (ti - gi**2 / 8 / ni) / (0.3 * (3 * np.pi**2)**(2 / 3) * ni**(5 / 3))
        out[label] = dict(n=float(ni / Bohr**3), rs=float((3 / 4 / np.pi / ni)**(1 / 3)), s=float(gi / 2 / kf[i] / ni), alpha=float(alpha),
                          at=[float(x) for x in np.array(i) / shape])
        print(name, label, {q: v if q == 'at' else round(v, 4) for q, v in out[label].items()}, flush=True)
    return out


res = {}
si = build('si')
p = si.get_scaled_positions()
res['si'] = look(si, 'si', {'bond': (p[0] + p[1]) / 2, 'channel': (1 / 2, 1 / 2, 1 / 2)}, (5, 5, 5), mode_kw={'gpts': (16, 16, 16)})
json.dump(res, open('results/places.json', 'w'))
m = read('results/mos2_600_0GPa.xyz')
z = m.get_scaled_positions()
print(z)
# the layers meet at z = 0 and 1/2 of this cell; look half way between two sulfur atoms on top of each other, and above a bond
res['mos2bulk'] = look(m, 'mos2bulk', {'gap over S': (2 / 3, 1 / 3, 0.0), 'gap over Mo': (0.0, 0.0, 0.0), 'gap bridge': (0.5, 0.5, 0.0)}, (5, 5, 2), mode_kw={'gpts': (24, 24, 84)})
json.dump(res, open('results/places.json', 'w'))
