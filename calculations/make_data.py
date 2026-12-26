"""Collect the GPAW results in results/ into the JSON files that the app reads."""
import json, os, re, sys
import numpy as np
from materials import build
from settings import S, TWO_D
from segs import segments

APP = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '../data')
SUB = str.maketrans('0123456789', '₀₁₂₃₄₅₆₇₈₉')

HEXP = {'G': 'the centre of the zone, k = 0', 'K': 'the corner of the hexagon', 'M': 'the middle of an edge of the hexagon',
        'A': 'the centre of the top face', 'H': 'a corner of the top face', 'L': 'the middle of an edge of the top face'}
FCCP = {'G': 'the centre of the zone, k = 0', 'X': 'the centre of a square face', 'L': 'the centre of a hexagonal face',
        'W': 'a corner, where one square and two hexagons meet', 'K': 'the middle of an edge between two hexagons',
        'U': 'the middle of an edge between a hexagon and a square. It equals K shifted by a reciprocal vector'}
INFO = {
    'graphene': dict(name='Graphene', short='Graphene', type='semimetal', kind='semimetal', lattice='Hexagonal layer', suggested='GMKG',
                     window=[-20, 10], bond=1.6, names=HEXP,
                     about='One layer of carbon, two atoms in the cell. Its bands touch at a single point, K. That makes it the best place to learn why the path and the k-mesh matter.',
                     code=["atoms = graphene('C2', a=2.46, vacuum=7.5)"], imports=['from ase.build import graphene'], width=0.01, k=[12, 12, 1]),
    'hbn': dict(name='Boron nitride, one layer', short='h-BN', type='insulator', kind='insulator', lattice='Hexagonal layer', suggested='GMKG',
                window=[-20, 10], bond=1.6, names=HEXP, exp=6.1,
                about='The same honeycomb as graphene, but the two atoms are different. That difference opens a large gap at K, where graphene has none.',
                expNote='The measured 6.1 eV is an optical gap, so it includes the attraction between electron and hole (Elias et al., Nature Communications 10, 2639, 2019). At Γ the lowest empty state floats in the vacuum above the sheet, and in PBE it sits almost level with K.',
                missHint='The filled bands peak at K, and the lowest empty states at K and Γ are almost level.',
                code=["atoms = graphene('BN', a=2.50, vacuum=7.5)"], imports=['from ase.build import graphene'], width=0.01, k=[12, 12, 1]),
    'mos2': dict(name='MoS₂, one layer', short='MoS₂ layer', type='semiconductor', kind='semiconductor', lattice='Hexagonal layer', suggested='GMKG',
                 window=[-7, 5], bond=2.6, names=HEXP, exp=1.9,
                 about='A single layer of molybdenum disulfide has a direct gap at K. Compare it with the bulk crystal, where the gap becomes indirect.',
                 expNote='The measured 1.90 eV is an optical gap (Mak et al., Physical Review Letters 105, 136805, 2010). Electron and hole attract each other strongly in a layer, so the gap that HSE06 describes is larger than the optical one.',
                 missHint='Both band edges are at K.',
                 code=["atoms = mx2('MoS2', kind='2H', a=3.16, thickness=3.17, vacuum=7.5)"], imports=['from ase.build import mx2'], width=0.01, k=[12, 12, 1]),
    'mos2bulk': dict(name='MoS₂, bulk 2H crystal', short='MoS₂ bulk', type='semiconductor', kind='semiconductor', lattice='Hexagonal', suggested='GMKGALHA',
                     window=[-7, 5], bond=2.6, names=HEXP, exp=1.29,
                     about='Two MoS₂ layers per cell, held together by weak van der Waals forces. The gap is indirect: the top of the filled bands moves from K to Γ.',
                     expNote='The measured indirect gap is 1.29 eV (Mak et al., Physical Review Letters 105, 136805, 2010).',
                     missHint='The filled bands peak at Γ. The lowest empty state lies on the line from Γ to K.',
                     code=["atoms = Atoms('Mo2S4', cell=[3.16, 3.16, 12.29, 90, 90, 120], pbc=True,",
                           '              scaled_positions=[(1/3, 2/3, 1/4), (2/3, 1/3, 3/4),',
                           '                                (2/3, 1/3, 0.379), (2/3, 1/3, 0.121),',
                           '                                (1/3, 2/3, 0.621), (1/3, 2/3, 0.879)])'],
                     imports=['from ase import Atoms'], width=0.01, k=[9, 9, 2]),
    'si': dict(name='Silicon', short='Silicon', type='semiconductor', kind='semiconductor', lattice='Cubic, face-centred', suggested='LGXWKG',
               window=[-13, 8], bond=2.5, names=FCCP, exp=1.17,
               about='The classic semiconductor. The gap is indirect, and its lower edge sits on the line from Γ to X, not at a labelled point. Leave X out and you will report the wrong gap.',
               expNote='The measured gap is 1.17 eV near 0 K and about 1.12 eV at room temperature.',
               missHint='The lowest empty state lies on the line from Γ to X, about 85 % of the way.',
               code=["atoms = bulk('Si', 'diamond', a=5.431)"], imports=['from ase.build import bulk'], width=0.01, k=[8, 8, 8], cubic=5.431),
    'gaas': dict(name='Gallium arsenide', short='GaAs', type='semiconductor', kind='semiconductor', lattice='Cubic, face-centred', suggested='LGXWKG',
                 window=[-14, 8], bond=2.6, names=FCCP, exp=1.52,
                 about='Silicon’s structure with two kinds of atoms. The gap is direct at Γ, which is why GaAs emits light well and silicon does not.',
                 expNote='The measured gap is 1.52 eV near 0 K and about 1.42 eV at room temperature.',
                 missHint='Both band edges are at Γ.',
                 code=["atoms = bulk('GaAs', 'zincblende', a=5.653)"], imports=['from ase.build import bulk'], width=0.01, k=[8, 8, 8], cubic=5.653),
    'al': dict(name='Aluminium', short='Aluminium', type='metal', kind='metal', lattice='Cubic, face-centred', suggested='GXWKGL',
               window=[-12, 12], bond=0, names=FCCP,
               about='A metal whose electrons are almost free. The bands look like a parabola that has been folded back into the zone, with small gaps where it meets the boundary.',
               code=["atoms = bulk('Al', 'fcc', a=4.05)"], imports=['from ase.build import bulk'], width=0.05, k=[16, 16, 16], cubic=4.05),
    'na': dict(name='Sodium', short='Sodium', type='metal', kind='metal', lattice='Cubic, body-centred', suggested='GHNGPH',
               window=[-4, 16], bond=0, names={'G': 'the centre of the zone, k = 0', 'H': 'a corner where four edges meet', 'N': 'the centre of a face', 'P': 'a corner where three edges meet'},
               about='One outer electron per atom, and close to a free-electron gas. Its zone is a rhombic dodecahedron: twelve equal faces.',
               code=["atoms = bulk('Na', 'bcc', a=4.29)"], imports=['from ase.build import bulk'], width=0.05, k=[12, 12, 12], cubic=4.29),
    'cscl': dict(name='Caesium chloride', short='CsCl', type='insulator', kind='insulator', lattice='Cubic, simple', suggested='GXMGRX',
                 window=[-13, 12], bond=0, names={'G': 'the centre of the zone, k = 0', 'X': 'the centre of a face', 'M': 'the middle of an edge', 'R': 'a corner of the cube'},
                 about='A salt with one of each atom in a simple cube, so the zone is a cube too. The filled bands are flat: the electrons stay close to the chlorine.', exp=8.35,
                 expNote='The measured gap is about 8.35 eV at 80 K.', missHint='Both band edges are at Γ.',
                 code=["atoms = bulk('CsCl', 'cesiumchloride', a=4.12)"], imports=['from ase.build import bulk'], width=0.01, k=[6, 6, 6], cubic=4.12),
}


def r(x, n=6):
    return [r(y, n) for y in x] if isinstance(x, (list, np.ndarray)) else round(float(x), n)


def loadj(name):
    p = f'results/{name}.json'
    return json.load(open(p)) if os.path.exists(p) else None


mats = []
for key, info in INFO.items():
    atoms, sp, segs, kpts = segments(key)
    pbe = loadj(f'bands_{key}_PBE')
    if pbe is None:
        print('no PBE for', key); continue
    nel = pbe.get('nel'); nv = int(round(nel / 2))
    sets = {}
    for xc in ['PBE', 'LDA', 'HSE06', 'SOC']:
        d = loadj(f'bands_{key}_{xc}')
        if d is None:
            continue
        e = np.array(d['eps'])
        assert len(e) == len(kpts) and d['segs'] == segs, (key, xc)
        n0 = d.get('na', 0)
        if xc == 'SOC':
            v = nv * 2                       # spinor bands: one electron each
        else:
            v = nv - n0
        if info['type'] in ('metal', 'semimetal'):
            zero = d['ef'] if xc != 'HSE06' else None
            if info['type'] == 'semimetal':  # the Dirac point: bands nv and nv+1 at K
                zero = float(e[:, v - 1].max())
            s = dict(nv=v, eps=r(e - zero, 3))
        else:
            vbm, cbm = e[:, v - 1].max(), e[:, v].min()
            if 'mesh' in d:                  # the uniform mesh may reach an edge the lines miss
                vbm, cbm = max(vbm, d['mesh']['vbm']), min(cbm, d['mesh']['cbm'])
            s = dict(nv=v, vbm=0, cbm=round(cbm - vbm, 3), gap=round(cbm - vbm, 3),
                     direct=round(float((e[:, v] - e[:, v - 1]).min()), 3), eps=r(e - vbm, 3))
        lo, hi = info['window']
        # keep only bands that enter the plot window
        keep = [n for n in range(e.shape[1]) if np.array(s['eps'])[:, n].max() > lo - 1 and np.array(s['eps'])[:, n].min() < hi + 1]
        a, b = keep[0], keep[-1] + 1
        s['eps'] = [row[a:b] for row in s['eps']]; s['nv'] -= a
        sets[xc] = s
    json.dump(dict(id=key, segs=segs, sets=sets), open(f'{APP}/bands_{key}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    m = dict(id=key, name=info['name'], short=info['short'], type=info['type'], kind=info['kind'], lattice=info['lattice'],
             planar=key in TWO_D, about=info['about'], suggested=info['suggested'], window=info['window'], bond=info['bond'],
             cell=r(atoms.cell.array), atoms=[dict(el=x.symbol, f=r(f)) for x, f in zip(atoms, atoms.get_scaled_positions())],
             special={k: r(v) for k, v in sorted(sp.items(), key=lambda kv: (kv[0] != 'G', kv[0]))},
             pointNames={k: info['names'][k] for k in sp}, nv=nv,
             code=info['code'], imports=info['imports'],
             set=dict(ecut=500 if key in ('gaas',) else 400 if key in ('si', 'al', 'na') else 500, k=info['k'], width=info['width'],
                      nbands=S[key]['nb'], show=S[key]['keep'] if key not in ('al', 'na') else 8))
    for k in ('exp', 'expNote', 'missHint', 'cubic'):
        if k in info: m[k] = info[k]
    mats.append(m)
    print(key, 'nv', nv, {x: (sets[x].get('gap'), sets[x].get('direct'), len(sets[x]['eps'][0])) for x in sets},
          os.path.getsize(f'{APP}/bands_{key}.json') // 1024, 'KB')
json.dump(mats, open(f'{APP}/materials.json', 'w'), indent=1, ensure_ascii=False)

# convergence labs
import glob
g = {}
for f in glob.glob('results/conv_graphene_0.01_gamma_*.json'):
    for r_ in json.load(open(f)):
        g[r_['n']] = r_
conv = {}
if g:
    keep_ = [n for n in sorted(g) if n >= 4]
    conv['graphene'] = [dict(n=n, nibz=g[n]['nibz'], energy=round(g[n]['energy'], 5), ef=round(g[n]['ef'], 4), dirac=round(g[n]['dirac'], 4),
                             hasK=g[n]['hasK'], meshgap=round(g[n]['meshgap'], 3), d=g[n]['d'], bands=r(g[n]['bands'], 3)) for n in keep_]
si = [x for f in glob.glob('results/conv_si_*.json') for x in json.load(open(f))]
if si:
    conv['si'] = sorted([{k: (round(v, 6) if isinstance(v, float) else v) for k, v in x.items()} for x in si], key=lambda x: (x['ecut'], x['k']))
m = {k: loadj(f'conv_mos2_{k}') for k in ('ecut', 'k')}
if m['ecut']:
    conv['mos2'] = {k: [{a: (round(b, 6) if isinstance(b, float) else b) for a, b in x.items()} for x in v] for k, v in m.items() if v}
c = loadj('conv_c_250')
if c:
    conv['diamond'] = [{a: (round(b, 6) if isinstance(b, float) else b) for a, b in x.items()} for x in c]
# meshes with and without a special point: n, k-points after symmetry, energy per atom (eV), then for graphene
# the Fermi level measured from the Dirac point and for silicon the pressure (GPa), and the gap seen by the mesh
conv['mesh'] = dict(
    graphene={k: [[q['n'], q['nibz'], r(q['energy'], 5), r(q['ef'] - q['dirac'], 4), r(max(0, q['meshgap']), 3)] for q in loadj(f'mesh_graphene_{k}_4')]
              for k in ('nogamma', 'K')},
    si={k: [[q['n'], q['nibz'], r(q['energy'], 6), r(q['p'], 4), r(q['meshgap'], 3)] for q in loadj(f'mesh_si_{k}_2')]
        for k in ('gamma', 'nogamma')})
json.dump(conv, open(f'{APP}/convergence.json', 'w'), separators=(',', ':'))
print('convergence:', {k: len(v) for k, v in conv.items()})

# lattice constants against experiment
names = dict(si='Silicon', gaas='GaAs', al='Aluminium', graphene='Graphene')
lat = []
for k, n in names.items():
    d = loadj(f'eos_{k}')
    if d:
        lat.append(dict(id=k, name=n, exp=d['exp'], **{x: round(v['a'], 4) for x, v in d['res'].items()}))
json.dump(lat, open(f'{APP}/lattice.json', 'w'), indent=1)
print('lattice:', [(x['name'], x['LDA'], x['PBE']) for x in lat])

# crossings of sigma and pi bands: M - Gamma - K, energies from the middle of the two bands at K
def two_lines(key, buckling):
    d = loadj(f'crossing_{key}_{buckling:g}')
    if d is None:
        return None
    a = np.linalg.norm(build(key).cell[0])
    e, odd = np.array(d['eps']), np.array(d['odd'])
    order = list(range(80, 0, -1)) + list(range(81, 162))          # M ... Gamma ... K
    x = np.concatenate([-np.linspace(0, 1, 81)[80:0:-1] * 2 * np.pi / 3**0.5 / a, np.linspace(0, 1, 81) * 4 * np.pi / 3 / a])
    e, odd = (e - e[161, 3:5].mean())[order], odd[order]
    out = dict(x=r(x, 4), dirac=round(float(e[-1, 4] - e[-1, 3]), 3))
    if buckling == 0:                                              # with a mirror every state is even or odd: follow each kind
        kinds = odd.round().astype(int)
        assert abs(odd - kinds).max() < 0.02
        n = max((kinds == 0).sum(1)), max((kinds == 1).sum(1))
        rows = [[[*sorted(v[q == kind]), *[None] * n[kind]][:n[kind]] for kind in (0, 1)] for v, q in zip(e, kinds)]
        out.update(e=[[None if v is None else round(float(v), 3) for v in a + b] for a, b in rows],
                   odd=[[0] * n[0] + [100] * n[1]] * len(x), sigmapi=0)
    else:
        k = slice(90, 125)                                         # the first crossing on the way to K
        out.update(e=r(e, 3), odd=(100 * odd).round().astype(int).tolist(), sigmapi=round(float((e[k, 2] - e[k, 1]).min()), 3))
    return out


lines = dict(flat=two_lines('graphene', 0), buckled=two_lines('graphene', 0.3), hbn=two_lines('hbn', 0))
if all(lines.values()):
    json.dump(lines, open(f'{APP}/crossing.json', 'w'), separators=(',', ':'))
    print('crossing:', {k: (v['sigmapi'], v['dirac']) for k, v in lines.items()}, os.path.getsize(f'{APP}/crossing.json') // 1024, 'KB')

# bulk MoS2 under pressure: cells, optimiser steps, bands, and the levels at Gamma sorted by symmetry
cells = loadj('pressure_600')
if cells:
    relax = {}
    for ecut in (600, 400):
        for q in loadj(f'pressure_{ecut}')[:2]:
            relax[f'{ecut}-{q["p"]:g}'] = [[round(float(t[k]), d) for k, d in (('a', 4), ('c', 4), ('sxx', 3), ('szz', 3), ('force', 5), ('fmax', 5))]
                                          + [round(1000 * (float(t['enthalpy']) - float(q['steps'][-1]['enthalpy'])), 2)] for t in q['steps']]
    out = dict(rows=[dict(p=q['p'], a=round(q['a'], 4), c=round(q['c'], 4), z=round(q['z'], 5), v=round(q['volume'], 3)) for q in cells], relax=relax,
               # Aksoy et al., J. Phys. Chem. Solids 67, 1914 (2006), table 1; ambient cell: Phys. Rev. Lett. 120, 037002 (2018)
               measured=[[0, 3.1618, 12.3043], [5.6, 3.116, 11.758], [7.8, 3.101, 11.603], [9.6, 3.094, 11.520], [11.8, 3.081, 11.456],
                         [13.7, 3.075, 11.333], [16.0, 3.055, 11.251], [18.3, 3.047, 11.180], [20.5, 3.034, 11.095]])
    from scipy.optimize import curve_fit                               # third-order Birch-Murnaghan
    x = lambda v, v0: np.cbrt(v0 / v)
    birch = lambda v, v0, k0, k1: 1.5 * k0 * (x(v, v0)**7 - x(v, v0)**5) * (1 + 0.75 * (k1 - 4) * (x(v, v0)**2 - 1))
    fit, _ = curve_fit(birch, [q['volume'] for q in cells], [q['p'] for q in cells], [106, 45, 9])
    out['eos'] = dict(zip(('v0', 'k0', 'k1'), r(fit, 2)))
    bands, gaps, levels = [], [], []
    for q in cells:
        if not os.path.exists(f'results/pressure_bands_{q["p"]:g}.json'):
            continue
        d = loadj(f'pressure_bands_{q["p"]:g}')
        e, so, kpts = np.array(d['eps']), np.array(d['soc']), np.array(d['kpts'])
        top = e[:, 25].max()
        K = int(np.argmin(np.linalg.norm(kpts - [1 / 3, 1 / 3, 0], axis=1)))
        free = so[K, 52:56].mean()                                      # lowest empty states at K
        gaps.append(dict(p=q['p'], gap=round(float(e[:, 26].min() - top), 3), direct=round(float((e[:, 26] - e[:, 25]).min()), 3),
                         A=round(float(free - so[K, 50:52].mean()), 3), B=round(float(free - so[K, 48:50].mean()), 3),
                         k=r(kpts[int(e[:, 26].argmin())], 3), kd=r(kpts[int((e[:, 26] - e[:, 25]).argmin())], 3)))
        keep = [n for n in range(e.shape[1]) if (e[:, n] - top).max() > -7.2 and (e[:, n] - top).min() < 4.2]
        bands.append(dict(p=q['p'], nv=26 - keep[0], eps=r(e[:, keep] - top, 3)))
        levels.append(dict(p=q['p'], at=[[round(l['e'] - top, 3), l['dim'], round(l['inversion'] / l['dim']), round(l['mirror'] / l['dim']), round(l['three'])]
                                         for l in d['levels'] if -4.5 < l['e'] - top < 5]))
    if bands:
        out.update(gaps=gaps, levels=levels)
        json.dump(dict(x=r(d['x'], 4), ticks=r(d['ticks'], 4), labels=d['labels'], kpts=r(d['kpts'], 4), sets=bands),
                  open(f'{APP}/pressure_bands.json', 'w'), separators=(',', ':'))
        print('pressure bands:', [(g['p'], g['gap'], g['direct'], g['A'], g['B']) for g in gaps], os.path.getsize(f'{APP}/pressure_bands.json') // 1024, 'KB')
    json.dump(out, open(f'{APP}/pressure.json', 'w'), separators=(',', ':'))
    print('pressure:', len(out['rows']), 'cells', os.path.getsize(f'{APP}/pressure.json') // 1024, 'KB')

# one silicon calculation in numbers, read from its log: 400 eV, 8 x 8 x 8 k-points
import re
log = open('results/gs_si_hse.txt').read()
num = lambda pattern: re.search(pattern, log).group(1)
bands = loadj('bands_si_HSE06')
pbe, hse = np.array(bands['eps_pbe']), np.array(bands['eps'])
run = dict(a=5.431, volume=round(build('si').get_volume(), 3), ecut=400, k=8, nibz=int(num(r'IBZ points: (\d+)')),
           npw=int(num(r'coefficients: (\d+)')), grid=int(num(r'Grid points: \[(\d+)')), symmetries=int(num(r'symmetries: (\d+)')),
           scf=[[int(a), float(e), float(d) if d else None] for a, e, d in
                re.findall(r'\|iter: *(\d+)\|[^|]*\| *([-.\d]+)c? *\|[^|]*\| *([-.\d]*)c? *\|', log)],
           energy={k: float(num(k + r': +([-.\d]+)')) for k in ('Kinetic', 'Coulomb', 'Zero', 'Xc', 'Free energy')},
           ef=float(num(r'Fermi level: ([-.\d]+)')), gamma=r(pbe[0], 3),
           vbm=round(float(pbe[:, 3].max()), 3), cbm=round(float(pbe[:, 4].min()), 3),
           hse=round(float(hse[:, 4].min() - hse[:, 3].max()), 2), exp=1.17)
json.dump(run, open(f'{APP}/silicon.json', 'w'), separators=(',', ':'))
print('silicon:', run)

# data that only the films use
FILM = os.path.join(APP, '..', 'animations', 'data')
if os.path.isdir(FILM):
    log = []                                 # step, energy, log10 of the change of the density
    for line in open('results/gs_si_PBE.txt'):
        if line.startswith('|iter:'):
            f = [x.strip().rstrip('c') for x in line.strip().strip('|').split('|')]
            log.append([int(f[0].split(':')[1]), float(f[2]), float(f[4]) if f[4] else None])
    json.dump(log, open(f'{FILM}/scf_silicon.json', 'w'))
    json.dump(loadj('disp_si'), open(f'{FILM}/silicon_displacement.json', 'w'))
    json.dump({k: dict(ecut=e, rows=loadj(f'pulay_c_{e}')) for k, e in (('low', 250), ('high', 700))},
              open(f'{FILM}/diamond_volume.json', 'w'))
    print('film data written')

# functionals: lattice constant of silicon, binding of the MoS2 layers, gaps, and what a functional sees at a few places
si, layers = loadj('xc_si_5.3'), loadj('xc_mos2_11.4')
if si and layers:
    from scipy.interpolate import CubicSpline
    one = lambda x, d: round(float(x), d)
    names = [k for k in si[0] if k not in ('x', 'volume')]
    out = dict(si={}, layers=dict(c=[q['x'] for q in layers], e={}, c0={}), gaps={}, seconds={}, places=loadj('places'), nio=loadj('nio'))
    a, v = np.array([q['x'] for q in si]), np.array([q['volume'] for q in si])
    for k in names:                                                # third-order Birch-Murnaghan: E is a cubic in V^(-2/3)
        p = np.polynomial.Polynomial.fit(v**(-2 / 3), [q[k] for q in si], 3)
        y = [t.real for t in p.deriv().roots() if abs(t.imag) < 1e-9 and p.deriv(2)(t.real) > 0]
        y = min(y, key=lambda t: abs(t - v[len(v) // 2]**(-2 / 3)))
        bulk = p.deriv(2)(y) * (4 / 9) * y**(2.5 + 1)              # B = V d2E/dV2 at the minimum, in eV/A^3
        out['si'][k] = [one((4 * y**-1.5)**(1 / 3), 4), one(bulk * 160.21766, 0)]
    c = np.array(out['layers']['c'])
    for k in names:
        e = np.array([q[k] for q in layers]) / 6 * 1000            # meV per atom
        e -= e[-1]
        f = CubicSpline(c, e)
        x = np.linspace(c[0], 20, 2000)
        out['layers']['e'][k] = r(e, 2)
        i = f(x).argmin()
        out['layers']['c0'][k] = [one(x[i], 2), one(f(x[i]), 1)] if f(x[i]) < -3 else None
    for key in ('si', 'gaas', 'mos2'):
        got = {}
        for kind in ('self', 'hybrid'):
            for k, q in (loadj(f'gaps_{key}_{kind}') or {}).items():
                got[k.split()[0]] = one(q['gap'], 2)                 # hybrids: the densest mesh comes last
                if kind == 'self':
                    out['seconds'].setdefault(key, {})[k] = one(q['seconds'], 0)
        g = loadj(f'gllb_{key}')
        if g:
            got['GLLB-SC'] = one(g['gap'], 2)
        out['gaps'][key] = got
    json.dump(out, open(f'{APP}/functionals.json', 'w'), separators=(',', ':'))
    print('functionals:', out['si'], out['layers']['c0'], out['gaps'], sep='\n  ')


# the three modes of GPAW
def log_size(key, mode):
    """Numbers stored for each wave function, from the log file"""
    text = open(f'results/modes_{key}_{mode}.txt').read()
    if mode == 'pw':
        return int(re.search(r'Plane wave coefficients: (\d+)', text)[1])
    if mode == 'fd':
        return int(np.prod([int(n) for n in re.search(r'wave function grid shape: (.*)', text)[1].replace('np.int64', '').translate(str.maketrans('(),', '   ')).split()]))
    return int(re.search(r'basis functions: (\d+)', text)[1])


def log_steps(mode, n):
    return len(re.findall(r'^\|?iter:\s*\d', open(f'results/scale_{mode}_{n}.txt').read(), re.M))


def modes():
    bands = {}
    for key in ('graphene', 'si', 'mos2'):
        sets = {}
        for mode in ('pw', 'fd', 'dzp', 'sz'):
            d = loadj(f'modes_bands_{key}_{mode}')
            e, n = np.array(d['e']), d['filled']
            zero = e[np.argmin(np.abs(np.array(d['x']) - d['ticks'][2]))][n - 1:n + 1].mean() if key == 'graphene' else e[:, n - 1].max()
            sets[mode] = dict(e=r((e - zero).tolist(), 3), size=log_size(key, mode), energy=round(d['energy'], 4), time=round(d['scf'] + d['bands'], 1),
                              gap=round(float(e[:, n].min() - e[:, n - 1].max()), 3))
        bands[key] = dict(x=r(d['x'], 4), ticks=r(d['ticks'], 4), labels=d['labels'], sets=sets)
        if key == 'graphene':
            bands[key]['k'] = r([k[:2] for k in d['k']], 4)
    orb = loadj('lcao_orbitals')
    conv = {m: [{k: v for k, v in q.items() if k in ('value', 'h', 'energy', 'force', 'gap', 'a0', 'b0')} for q in loadj(f'modes_conv_{m}')] for m in ('pw', 'fd', 'lcao')}
    conv['limit'] = dict(energy=conv['pw'][-1]['energy'])            # the same PAW data, so a complete basis would end here
    scale = {m: [dict(atoms=n, seconds=q['seconds'], memory=q['memory'], steps=log_steps(m, n)) for n in (8, 16, 32, 64, 128, 216)
                 if os.path.exists(f'results/scale_{m}_{n}.json') for q in [loadj(f'scale_{m}_{n}')]] for m in ('pw', 'fd', 'lcao')}
    return dict(bands=bands, graphene=orb['graphene'], radial=orb['radial'], sets=orb['sets'], fat=orb['mos2'], conv=conv,
                egg=loadj('modes_egg'), scale=scale, relax=loadj('modes_relax'), ghost=loadj('modes_ghost'),
                compare=loadj('modes_compare'))


if os.path.exists('results/modes_relax.json'):
    json.dump(modes(), open(f'{APP}/modes.json', 'w'), separators=(',', ':'))


# the optimisers
def cell_map(rows, a0, c0):
    """The energy of the MoS2 cell as a polynomial in the strains of a and c (in percent), in meV"""
    a, c, e = np.array(rows)[:, :3].T
    x, y, e = 100 * np.log(a / a0), 100 * np.log(c / c0), 1000 * (e - e.min())
    terms = [(i, j) for i in range(4) for j in range(6) if i + j <= 5]
    coef, _, _, _ = np.linalg.lstsq(np.array([(x / 5)**i * (y / 10)**j for i, j in terms]).T, e, rcond=None)
    coef = coef / [5.0**i * 10.0**j for i, j in terms]
    left = e - sum(k * x**i * y**j for k, (i, j) in zip(coef, terms))
    print('  map of the cell: %d energies, %d terms, largest error %.2f meV' % (len(e), len(terms), abs(left).max()))
    return dict(a0=a0, c0=c0, v0=round(3**0.5 / 2 * a0**2 * c0, 4), terms=[list(t) for t in terms], coef=[float('%.7g' % k) for k in coef])


def optim():
    out = {}
    for case in ('si', 'mos2'):
        out[case] = {}
        for name in ('BFGS', 'LBFGS', 'BFGSLineSearch', 'GPMin', 'GoodOldQuasiNewton', 'RFO', 'PreconLBFGS', 'SciPyFminCG', 'FIRE', 'MDMin'):
            if not os.path.exists(f'results/optim_{case}_{name}.json'):
                continue
            d = loadj(f'optim_{case}_{name}')
            out[case][name] = dict(calls=d['calls'], status=d['status'], marks=[[int(n), round(f, 4)] for n, f in d['marks']],
                                   **{k: round(d[k], 4) for k in ('a', 'c', 'pressure') if case == 'mos2' and k in d})
    out['surface'] = cell_map(loadj('optim_surface')['rows'], 3.16, 12.29)
    out['forces'] = loadj('optim_forces')
    return out


if os.path.exists('results/optim_forces.json'):
    json.dump(optim(), open(f'{APP}/optim.json', 'w'), separators=(',', ':'))
