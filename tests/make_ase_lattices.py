"""Reference cells, paths and special points from ASE for bravais.test.mjs. Run with: python make_ase_lattices.py"""
import json

import numpy as np
from ase.lattice import all_variants, bravais_lattices

NAMES = ['CUB', 'FCC', 'BCC', 'TET', 'BCT', 'HEX', 'RHL', 'ORC', 'ORCF', 'ORCI', 'ORCC', 'MCL', 'MCLC', 'TRI',
         'OBL', 'RECT', 'CRECT', 'HEX2D', 'SQR']
out = []


def add(name, p):
    lat = bravais_lattices[name](**p)
    points = {k: [float(x) for x in q] for k, q in lat.get_special_points().items()}
    out.append(dict(id=name, p=p, variant=lat.variant, path=lat.special_path, points=points,
                    cell=lat.tocell().array.tolist()))


# one example of every variant that ASE knows, then 12 random cells of every lattice
for lat in all_variants():
    if lat.name != 'LINE':
        add(lat.name, {k: float(v) for k, v in lat.vars().items()})
rng = np.random.default_rng(1)
for name in NAMES:
    widest = 130 if name in ('RHL', 'TRI') else 88
    found = 0
    while found < 12:
        p = {q: float(round(rng.uniform(2.5, 9), 2)) if q in 'abc' else float(round(rng.uniform(45, widest), 1))
             for q in bravais_lattices[name].parameters}
        try:
            add(name, p)
        except Exception:                        # ASE refuses cells that break its conventions
            continue
        found += 1

with open('ase_lattices.json', 'w') as f:
    json.dump(out, f)
print(len(out), 'lattices')
