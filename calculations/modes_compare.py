"""Bands of the Explore scripts on a grid (FD) and with atomic orbitals (LCAO), compared with plane waves.

    python modes_compare.py scripts/26           ->  results/modes_compare.json

Reads the band files that the scripts of Explore write. The folder holds one folder per crystal: the scripts with plane
waves are in <crystal>/, the others in <crystal>/fd/ and <crystal>/lcao/. For h-BN there is one more run, pw900/, because
500 eV are not enough for nitrogen. run_all.sh shows how to make and run them.

worst: largest difference of a filled band along the path, in eV. Zero is the top of the filled bands, in a metal the
Fermi level.
"""
import json
import sys
from pathlib import Path

import numpy as np
from ase.io.jsonio import read_json

FILLED = {'graphene': 4, 'hbn': 4, 'mos2': 13, 'mos2bulk': 26, 'si': 4, 'gaas': 4, 'cscl': 8, 'al': None, 'na': None}
root = Path(sys.argv[1])


def bands(name, mode):
    bs = read_json(root / name / mode / f'{name}_bands.json')
    e, n = np.sort(bs.energies[0], axis=1), FILLED[name]
    return e - (bs.reference if n is None else e[:, n - 1].max())


def gap(e, n):
    return None if n is None else round(float(max(0, e[:, n].min() - e[:, n - 1].max())), 3)


def difference(e, ref, n):
    """Largest and mean difference of the filled bands."""
    m = min(e.shape[1], ref.shape[1])
    filled = ref[:, :m] < 0 if n is None else np.arange(m) < n
    d = abs(e[:, :m] - ref[:, :m])[np.broadcast_to(filled, (len(e), m))]
    return dict(worst=round(float(d.max()), 3), mean=round(float(d.mean()), 3))


out = {}
for name, n in FILLED.items():
    ref = bands(name, '.')
    out[name] = dict(pw=dict(gap=gap(ref, n)))
    for mode in ['fd', 'lcao']:
        e = bands(name, mode)
        out[name][mode] = dict(gap=gap(e, n), **difference(e, ref, n))
fine = bands('hbn', 'pw900')
out['hbn900'] = dict(pw=dict(gap=gap(fine, 4)), **{k: difference(bands('hbn', f), fine, 4) for k, f in [('pw500', '.'), ('fd', 'fd')]})
for name, row in out.items():
    print(name, row)
Path('results/modes_compare.json').write_text(json.dumps(out))
