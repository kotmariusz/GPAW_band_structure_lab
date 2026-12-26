"""k-points on the straight lines between all pairs of high-symmetry points."""
from itertools import combinations
import numpy as np
from materials import build
from settings import TWO_D


def segments(key, dk=0.045, nmin=12):
    atoms = build(key)
    pbc = [True, True, key not in TWO_D]
    sp = atoms.cell.bandpath(pbc=pbc, npoints=0).special_points
    rec = 2 * np.pi * atoms.cell.reciprocal()
    order = ['G'] + sorted(p for p in sp if p != 'G')
    segs, kpts = [], []
    for a, b in combinations(order, 2):
        L = np.linalg.norm((sp[b] - sp[a]) @ rec)
        n = max(nmin, int(np.ceil(L / dk)) + 1)
        n += (n + 1) % 2                      # odd: the midpoint is included
        segs.append(dict(a=a, b=b, n=n, length=round(float(L), 5)))
        kpts.append(sp[a] + np.linspace(0, 1, n)[:, None] * (sp[b] - sp[a]))
    return atoms, sp, segs, np.concatenate(kpts)


if __name__ == '__main__':
    from settings import S
    for k in S:
        a, sp, segs, kp = segments(k)
        print(k, len(segs), 'segments', len(kp), 'k-points')
