"""Reference values from libxc for exchange.test.mjs. Run with GPAW: gpaw python make_enhancement.py"""
import json

import numpy as np
from gpaw.xc.libxc import LibXC

s, a = [x.ravel() for x in np.meshgrid([0, 0.2, 0.5, 1, 1.5, 2, 3], [0.0, 0.3, 0.8, 1.0, 1.5, 4.0], indexing='ij')]
n = np.full(s.shape, 0.03)
kf = (3 * np.pi**2 * n)**(1 / 3)
sigma = (2 * kf * n * s)**2
tau = a * 0.3 * (3 * np.pi**2)**(2 / 3) * n**(5 / 3) + sigma / 8 / n
lda = -3 / 4 / np.pi * kf * n
out = dict(s=s.tolist(), alpha=a.tolist())
for name, key in dict(PBE='GGA_X_PBE', PBEsol='GGA_X_PBE_SOL', revPBE='GGA_X_PBE_R', RPBE='GGA_X_RPBE', SCAN='MGGA_X_SCAN').items():
    xc = LibXC(key)
    e, dn, ds, dt = np.zeros_like(n), np.zeros((1, len(n))), np.zeros((1, len(n))), np.zeros((1, len(n)))
    args = [e, n[None], dn, sigma[None], ds] + ([tau[None], dt] if key[0] == 'M' else [])
    xc.calculate(*args)
    out[name] = np.round(e / lda, 6).tolist()
json.dump(out, open('enhancement.json', 'w'))
print({k: v[21] for k, v in out.items()})
