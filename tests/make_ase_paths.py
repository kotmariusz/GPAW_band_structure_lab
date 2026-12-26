"""Paths of ASE's own optimisers on the model surfaces, for optim.test.mjs. Run with: python make_ase_paths.py"""
import json

import numpy as np
from ase import Atoms
from ase.calculators.calculator import Calculator, all_changes
from ase.optimize import BFGS, BFGSLineSearch, FIRE, LBFGS, GPMin, MDMin


def valley(x, y):
    c, s, D, a = 3**0.5 / 2, 0.5, 2, 2.5
    u, v = c * x + s * y, -s * x + c * y
    q = np.exp(-a * u)
    du, dv = 2 * D * a * q * (1 - q), 1.2 * v + 0.4 * v**3
    return D * (1 - q)**2 + 0.6 * v * v + 0.1 * v**4, c * du - s * dv, s * du + c * dv


def bend(x, y):
    d = y - x * x
    return 0.4 * (1 - x)**2 + 8 * d * d, -0.8 * (1 - x) - 32 * x * d, 16 * d


def twins(x, y):
    e = gx = gy = 0
    for A, a, b, c, x0, y0 in [(-2, -1, 0, -10, 1, 0), (-1, -1, 0, -10, 0, 0.5), (-1.7, -6.5, 11, -6.5, -0.5, 1.5), (0.15, 0.7, 0.6, 0.7, -1, 1)]:
        p, q = x - x0, y - y0
        t = A * np.exp(a * p * p + b * p * q + c * q * q)
        e, gx, gy = e + t, gx + t * (2 * a * p + b * q), gy + t * (b * p + 2 * c * q)
    return e, gx, gy


class Surface(Calculator):
    implemented_properties = ['energy', 'free_energy', 'forces']

    def __init__(self, function):
        super().__init__()
        self.function, self.calls = function, []

    def calculate(self, atoms=None, properties=('energy',), system_changes=all_changes):
        super().calculate(atoms, properties, system_changes)
        x, y, _ = self.atoms.positions[0]
        e, gx, gy = self.function(x, y)
        self.calls.append([float(x), float(y)])
        self.results = dict(energy=e, free_energy=e, forces=np.array([[-gx, -gy, 0.0]]))


STARTS = {'valley': [(0.5, 0.9), (-0.3, 0.8), (0.9, -0.6)], 'bend': [(-0.6, 0.9), (0.2, -0.4), (1.5, 1.2)], 'twins': [(-1.1, 0.6), (0.1, 0.9), (0.9, 0.7), (-0.75, 0.55)]}
out = []
for function in (valley, bend, twins):
    for start in STARTS[function.__name__]:
        for optimiser in (BFGS, LBFGS, BFGSLineSearch, GPMin, FIRE, MDMin):
            atoms = Atoms('H', positions=[(*start, 0)])
            atoms.calc = calc = Surface(function)
            path = []
            opt = optimiser(atoms, logfile=None)
            opt.attach(lambda: path.append([float(q) for q in atoms.positions[0][:2]]))
            try:
                status = 'converged' if opt.run(fmax=0.01, steps=400) else 'too many steps'
            except RuntimeError as error:
                status = str(error)
            out.append(dict(surface=function.__name__, start=start, name=optimiser.__name__, status=status, path=path, calls=calc.calls))
with open('ase_paths.json', 'w') as f:
    json.dump(out, f)
for r in out:
    print(r['surface'], r['start'], r['name'], r['status'], len(r['path']) - 1, len(r['calls']))
