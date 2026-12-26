"""Materials shown in the app. One place for structure and numerical settings."""
import numpy as np
from ase import Atoms
from ase.build import bulk, graphene, mx2


def build(key):
    if key == 'graphene':
        a = graphene('C2', a=2.46, vacuum=7.5)
    elif key == 'hbn':
        a = graphene('BN', a=2.50, vacuum=7.5)
    elif key == 'mos2':
        a = mx2('MoS2', kind='2H', a=3.16, thickness=3.17, vacuum=7.5)
    elif key == 'mos2bulk':
        # 2H-MoS2, P6_3/mmc: Mo on 2c, S on 4f (z = 0.121)
        z = 0.121
        a = Atoms('Mo2S4',
                  cell=[3.16, 3.16, 12.29, 90, 90, 120], pbc=True,
                  scaled_positions=[(1/3, 2/3, 1/4), (2/3, 1/3, 3/4),
                                    (2/3, 1/3, 1/4 + (1/4 - z)), (2/3, 1/3, z),
                                    (1/3, 2/3, 1/2 + z), (1/3, 2/3, 1 - z)])
    elif key == 'si':
        a = bulk('Si', 'diamond', a=5.431)
    elif key == 'gaas':
        a = bulk('GaAs', 'zincblende', a=5.653)
    elif key == 'al':
        a = bulk('Al', 'fcc', a=4.05)
    elif key == 'na':
        a = bulk('Na', 'bcc', a=4.29)
    elif key == 'cscl':
        a = bulk('CsCl', 'cesiumchloride', a=4.12)
    a.pbc = True
    return a
