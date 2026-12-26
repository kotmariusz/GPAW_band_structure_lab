"""Numerical settings used for the data shown in the app (GPAW, plane waves)."""
S = {
    # key: cutoff [eV], k-mesh for the ground state, k-mesh for HSE06 exchange,
    #      total bands in the band run, bands kept in the data file, smearing [eV]
    'graphene': dict(ecut=500, k=(24, 24, 1), khse=(12, 12, 1), nb=16, keep=8, w=0.01),
    'hbn':      dict(ecut=500, k=(12, 12, 1), khse=(12, 12, 1), nb=16, keep=8, w=0.01),
    'mos2':     dict(ecut=500, k=(12, 12, 1), khse=(12, 12, 1), nb=28, keep=20, w=0.01),
    'mos2bulk': dict(ecut=500, k=(12, 12, 3), khse=(6, 6, 2), nb=50, keep=38, w=0.01),
    'si':       dict(ecut=400, k=(12, 12, 12), khse=(8, 8, 8), nb=16, keep=8, w=0.01),
    'gaas':     dict(ecut=600, ehse=500, k=(12, 12, 12), khse=(6, 6, 6), nb=22, keep=14, w=0.01),
    'al':       dict(ecut=400, k=(20, 20, 20), khse=None, nb=16, keep=8, w=0.05),
    'na':       dict(ecut=400, k=(16, 16, 16), khse=None, nb=20, keep=12, w=0.05),
    'cscl':     dict(ecut=500, k=(8, 8, 8), khse=(6, 6, 6), nb=24, keep=16, w=0.01),
}
TWO_D = {'graphene', 'hbn', 'mos2'}
