// The Bravais lattices of ASE, rewritten in JavaScript in December 2026. ASE: Copyright 2008, 2009 CAMd and the ASE developers,
// LGPL 2.1 or later. This version: GPL 3.0 or later, which section 3 of the LGPL allows. See LICENSE.
//
// The Bravais lattices: cells, zone variants, special points and standard paths.
// Same conventions as ase.lattice, which follows Setyawan and Curtarolo,
// Computational Materials Science 49, 299 (2010). Pure functions, tested against ASE.
import { add, sub, mul, dot, norm, reciprocal, toCart, toFrac, reduceCell, brillouinZone, inZone, volume } from './lattice.js';

const RAD = Math.PI / 180, S3 = Math.sqrt(3) / 2;
const cos = d => Math.cos(d * RAD), sin = d => Math.sin(d * RAD);
const box = (a, b, c) => [[a, 0, 0], [0, b, 0], [0, 0, c]];
const G = [0, 0, 0];
// a flat layer gets a third vector, so that the same functions work in 2D and 3D
const flat = (u, v) => [[...u, 0], [...v, 0], [0, 0, 10]];

/** 'GXMGZPNZ1M,XP' -> ['G', 'X', ..., 'Z1', 'M', ',', 'X', 'P'] */
export const splitPath = s => s.match(/[A-Z]\d?|,/g) || [];

/** G -> Γ, Z1 -> Z₁, and S -> Σ in the body-centred tetragonal zone, where ASE writes S for it */
export function pointName(l, variant = '') {
  const t = l[0] === 'G' ? 'Γ' : l[0] === 'S' && variant === 'BCT2' ? 'Σ' : l[0];
  return t + (l[1] ? '₀₁₂₃'[l[1]] : '');
}

/** Angle between two rows of a cell, in degrees. */
const angle = (u, v) => Math.acos(dot(u, v) / norm(u) / norm(v)) / RAD;

/** The lengths under these keys, shortest first. */
const sorted = (p, ...keys) => {
  const v = keys.map(k => p[k]).sort((x, y) => x - y);
  return { ...p, ...Object.fromEntries(keys.map((k, i) => [k, v[i]])) };
};
/** Lengths at right angles: if two are equal, the lattice has a four-fold axis and another name. */
const boxes = (id, tet, cub) => p => {
  const { a, b, c } = sorted(p, 'a', 'b', 'c');
  return a === c ? cub(a) : a === b ? tet(a, c) : b === c ? tet(b, a) : [id, { a, b, c }];
};
/** Two vectors with lengths b, c and an angle: the shortest pair of the same flat lattice, with an angle of 60 to 90°. */
export function shortPair(b, c, alpha) {
  let u = [b, 0, 0], v = [c * cos(alpha), c * sin(alpha), 0];
  if (norm(u) > norm(v)) [u, v] = [v, u];
  for (let i = 0; i < 100; i++) {
    const n = Math.round(dot(u, v) / dot(u, u));
    if (n) v = sub(v, mul(u, n));
    if (norm(v) >= norm(u) - 1e-9) break;
    [u, v] = [v, u];
  }
  return [norm(u), norm(v), Math.acos(Math.abs(dot(u, v)) / norm(u) / norm(v)) / RAD];
}
const round = x => +x.toFixed(9);

/**
 * id: class name in ase.lattice. params: [start value, smallest, largest].
 * cell: primitive vectors; conv: conventional vectors, where they differ.
 * standard: any parameters -> [class, parameters] of the same lattice in the form that ASE accepts.
 * ex: [name, parameters]
 */
export const LATTICES = [
  {
    id: 'CUB', name: 'Simple cubic', group: 'Cubic', params: { a: [4.12, 2, 8] },
    cell: ({ a }) => box(a, a, a),
    variants: { CUB: ['GXMGRX,MR', () => ({ G, M: [.5, .5, 0], R: [.5, .5, .5], X: [0, .5, 0] })] },
    ex: [['CsCl', { a: 4.12 }], ['SrTiO₃', { a: 3.905 }]]
  }, {
    id: 'FCC', name: 'Face-centred cubic', group: 'Cubic', params: { a: [5.431, 2, 8] },
    cell: ({ a }) => [[0, a / 2, a / 2], [a / 2, 0, a / 2], [a / 2, a / 2, 0]], conv: ({ a }) => box(a, a, a),
    variants: { FCC: ['GXWKGLUWLK,UX', () => ({ G, K: [3 / 8, 3 / 8, 3 / 4], L: [.5, .5, .5], U: [5 / 8, .25, 5 / 8], W: [.5, .25, .75], X: [.5, 0, .5] })] },
    ex: [['Silicon', { a: 5.431 }], ['GaAs', { a: 5.653 }], ['Copper', { a: 3.61 }]]
  }, {
    id: 'BCC', name: 'Body-centred cubic', group: 'Cubic', params: { a: [2.87, 2, 8] },
    cell: ({ a }) => [[-a / 2, a / 2, a / 2], [a / 2, -a / 2, a / 2], [a / 2, a / 2, -a / 2]], conv: ({ a }) => box(a, a, a),
    variants: { BCC: ['GHNGPH,PN', () => ({ G, H: [.5, -.5, .5], P: [.25, .25, .25], N: [0, 0, .5] })] },
    ex: [['Iron', { a: 2.87 }], ['Sodium', { a: 4.29 }], ['Tungsten', { a: 3.165 }]]
  }, {
    id: 'HEX', name: 'Hexagonal', group: 'Hexagonal', params: { a: [3.16, 2, 6], c: [12.3, 2, 16] },
    cell: ({ a, c }) => [[a / 2, -S3 * a, 0], [a / 2, S3 * a, 0], [0, 0, c]],
    variants: { HEX: ['GMKGALHA,LM,KH', () => ({ G, A: [0, 0, .5], H: [1 / 3, 1 / 3, .5], K: [1 / 3, 1 / 3, 0], L: [.5, 0, .5], M: [.5, 0, 0] })] },
    ex: [['2H-MoS₂', { a: 3.16, c: 12.3 }], ['Graphite', { a: 2.46, c: 6.71 }], ['Magnesium', { a: 3.21, c: 5.21 }], ['GaN', { a: 3.19, c: 5.19 }]]
  }, {
    id: 'RHL', name: 'Rhombohedral', group: 'Hexagonal', params: { a: [4.75, 2, 10], alpha: [57.2, 24, 112] },
    cell: ({ a, alpha }) => {
      const x = a * cos(alpha / 2), f = cos(alpha) / cos(alpha / 2);
      return [[x, -a * sin(alpha / 2), 0], [x, a * sin(alpha / 2), 0], [a * f, 0, a * Math.sqrt(1 - f * f)]];
    },
    variant: ({ alpha }) => alpha < 90 ? 'RHL1' : 'RHL2',
    standard: p => p.alpha === 90 ? ['CUB', { a: p.a }] : p.alpha === 60 ? ['FCC', { a: p.a * Math.SQRT2 }] : ['RHL', p],
    variants: {
      RHL1: ['GLB1,BZGX,QFP1Z,LP', ({ alpha }) => {
        const e = (1 + 4 * cos(alpha)) / (2 + 4 * cos(alpha)), v = .75 - e / 2;
        return { G, B: [e, .5, 1 - e], B1: [.5, 1 - e, e - 1], F: [.5, .5, 0], L: [.5, 0, 0], L1: [0, 0, -.5], P: [e, v, v], P1: [1 - v, 1 - v, 1 - e], P2: [v, v, e - 1], Q: [1 - v, v, 0], X: [v, 0, -v], Z: [.5, .5, .5] };
      }],
      RHL2: ['GPZQGFP1Q1LZ', ({ alpha }) => {
        const e = 1 / (2 * Math.tan(alpha * RAD / 2) ** 2), v = .75 - e / 2;
        return { G, F: [.5, -.5, 0], L: [.5, 0, 0], P: [1 - v, -v, 1 - v], P1: [v, v - 1, v - 1], Q: [e, e, e], Q1: [1 - e, -e, -e], Z: [.5, -.5, .5] };
      }]
    },
    ex: [['Bismuth', { a: 4.75, alpha: 57.2 }], ['3R-MoS₂', { a: 6.39, alpha: 28.6 }], ['Bi₂Se₃', { a: 9.84, alpha: 24.3 }]]
  }, {
    id: 'TET', name: 'Simple tetragonal', group: 'Tetragonal', params: { a: [4.59, 2, 8], c: [2.96, 2, 12] },
    cell: ({ a, c }) => box(a, a, c), standard: p => p.a === p.c ? ['CUB', { a: p.a }] : ['TET', p],
    variants: { TET: ['GXMGZRAZ,XR,MA', () => ({ G, A: [.5, .5, .5], M: [.5, .5, 0], R: [0, .5, .5], X: [0, .5, 0], Z: [0, 0, .5] })] },
    ex: [['TiO₂, rutile', { a: 4.59, c: 2.96 }]]
  }, {
    id: 'BCT', name: 'Body-centred tetragonal', group: 'Tetragonal', params: { a: [3.78, 2, 8], c: [9.51, 2, 14] },
    cell: ({ a, c }) => [[-a / 2, a / 2, c / 2], [a / 2, -a / 2, c / 2], [a / 2, a / 2, -c / 2]], conv: ({ a, c }) => box(a, a, c),
    variant: ({ a, c }) => c < a ? 'BCT1' : 'BCT2',
    standard: p => p.a === p.c ? ['BCC', { a: p.a }] : ['BCT', p],
    variants: {
      BCT1: ['GXMGZPNZ1M,XP', ({ a, c }) => { const e = (1 + c * c / a / a) / 4; return { G, M: [-.5, .5, .5], N: [0, .5, 0], P: [.25, .25, .25], X: [0, 0, .5], Z: [e, e, -e], Z1: [-e, 1 - e, e] }; }],
      BCT2: ['GXYSGZS1NPY1Z,XP', ({ a, c }) => {
        const e = (1 + a * a / c / c) / 4, z = a * a / c / c / 2;
        return { G, N: [0, .5, 0], P: [.25, .25, .25], S: [-e, e, e], S1: [e, 1 - e, -e], X: [0, 0, .5], Y: [-z, z, .5], Y1: [.5, .5, -z], Z: [.5, .5, -.5] };
      }]
    },
    ex: [['TiO₂, anatase', { a: 3.78, c: 9.51 }], ['White tin', { a: 5.83, c: 3.18 }]]
  }, {
    id: 'ORC', name: 'Simple orthorhombic', group: 'Orthorhombic', params: { a: [4.15, 2, 8], b: [4.44, 2, 10], c: [11.5, 2, 14] },
    cell: ({ a, b, c }) => box(a, b, c), standard: boxes('ORC', (a, c) => ['TET', { a, c }], a => ['CUB', { a }]),
    variants: { ORC: ['GXSYGZURTZ,YT,UX,SR', () => ({ G, R: [.5, .5, .5], S: [.5, .5, 0], T: [0, .5, .5], U: [.5, 0, .5], X: [.5, 0, 0], Y: [0, .5, 0], Z: [0, 0, .5] })] },
    ex: [['SnSe', { a: 4.15, b: 4.44, c: 11.5 }]]
  }, {
    id: 'ORCF', name: 'Face-centred orthorhombic', group: 'Orthorhombic', params: { a: [3.16, 2, 8], b: [5.77, 2, 10], c: [10.16, 2, 14] },
    cell: ({ a, b, c }) => [[0, b / 2, c / 2], [a / 2, 0, c / 2], [a / 2, b / 2, 0]], conv: ({ a, b, c }) => box(a, b, c),
    standard: boxes('ORCF', (a, c) => ['BCT', { a: a / Math.SQRT2, c }], a => ['FCC', { a }]),
    variant: ({ a, b, c }) => { const d = 1 / a / a - 1 / b / b - 1 / c / c; return Math.abs(d) < 2e-4 ? 'ORCF3' : d > 0 ? 'ORCF1' : 'ORCF2'; },
    variants: (() => {
      const one = ({ a, b, c }) => {
        const z = (1 + a * a / b / b - a * a / c / c) / 4, e = (1 + a * a / b / b + a * a / c / c) / 4;
        return { G, A: [.5, .5 + z, z], A1: [.5, .5 - z, 1 - z], L: [.5, .5, .5], T: [1, .5, .5], X: [0, e, e], X1: [1, 1 - e, 1 - e], Y: [.5, 0, .5], Z: [.5, .5, 0] };
      };
      return {
        ORCF1: ['GYTZGXA1Y,TX1,XAZ,LG', one],
        ORCF2: ['GYCDXGZD1HC,C1Z,XH1,HY,LG', ({ a, b, c }) => {
          const e = (1 + a * a / b / b - a * a / c / c) / 4, f = (1 + c * c / b / b - c * c / a / a) / 4, d = (1 + b * b / a / a - b * b / c / c) / 4;
          return { G, C: [.5, .5 - e, 1 - e], C1: [.5, .5 + e, e], D: [.5 - d, .5, 1 - d], D1: [.5 + d, .5, d], L: [.5, .5, .5], H: [1 - f, .5 - f, .5], H1: [f, .5 + f, .5], X: [0, .5, .5], Y: [.5, 0, .5], Z: [.5, .5, 0] };
        }],
        ORCF3: ['GYTZGXA1Y,XAZ,LG', one]
      };
    })(),
    ex: [['γ-Plutonium', { a: 3.16, b: 5.77, c: 10.16 }]]
  }, {
    id: 'ORCI', name: 'Body-centred orthorhombic', group: 'Orthorhombic', params: { a: [4.16, 2, 8], b: [6.12, 2, 10], c: [13.96, 2, 15] },
    cell: ({ a, b, c }) => [[-a / 2, b / 2, c / 2], [a / 2, -b / 2, c / 2], [a / 2, b / 2, -c / 2]], conv: ({ a, b, c }) => box(a, b, c),
    standard: boxes('ORCI', (a, c) => ['BCT', { a, c }], a => ['BCC', { a }]),
    variants: {
      ORCI: ['GXLTWRX1ZGYSW,L1Y,Y1Z', ({ a, b, c }) => {
        const c2 = c * c, z = (1 + a * a / c2) / 4, e = (1 + b * b / c2) / 4, d = (b * b - a * a) / c2 / 4, m = (a * a + b * b) / c2 / 4;
        return { G, L: [-m, m, .5 - d], L1: [m, -m, .5 + d], L2: [.5 - d, .5 + d, -m], R: [0, .5, 0], S: [.5, 0, 0], T: [0, 0, .5], W: [.25, .25, .25], X: [-z, z, z], X1: [z, 1 - z, -z], Y: [e, -e, e], Y1: [1 - e, e, -e], Z: [.5, .5, -.5] };
      }]
    },
    ex: [['UTe₂', { a: 4.16, b: 6.12, c: 13.96 }]]
  }, {
    id: 'ORCC', name: 'Base-centred orthorhombic', group: 'Orthorhombic', params: { a: [3.31, 2, 8], b: [10.48, 2, 12], c: [4.38, 2, 12] },
    cell: ({ a, b, c }) => [[a / 2, -b / 2, 0], [a / 2, b / 2, 0], [0, 0, c]], conv: ({ a, b, c }) => box(a, b, c),
    standard: p => p.a === p.b ? ['TET', { a: p.a / Math.SQRT2, c: p.c }] : ['ORCC', sorted(p, 'a', 'b')],
    variants: {
      ORCC: ['GXSRAZGYX1A1TY,ZT', ({ a, b }) => {
        const z = (1 + a * a / b / b) / 4;
        return { G, A: [z, z, .5], A1: [-z, 1 - z, .5], R: [0, .5, .5], S: [0, .5, 0], T: [-.5, .5, .5], X: [z, z, 0], X1: [-z, 1 - z, 0], Y: [-.5, .5, 0], Z: [0, 0, .5] };
      }]
    },
    ex: [['Black phosphorus', { a: 3.31, b: 10.48, c: 4.38 }]]
  }, {
    id: 'MCL', name: 'Simple monoclinic', group: 'Monoclinic', params: { a: [3.47, 2, 10], b: [6.33, 2, 12], c: [13.86, 2, 16], alpha: [86, 45, 89] },
    cell: ({ a, b, c, alpha }) => [[a, 0, 0], [0, b, 0], [0, c * cos(alpha), c * sin(alpha)]],
    standard: p => {
      if (p.b <= p.c && p.c * cos(p.alpha) <= p.b) return ['MCL', p];
      const [b, c, alpha] = shortPair(p.b, p.c, p.alpha).map(round);
      return alpha > 90 - 1e-6 ? byId.ORC.standard({ a: p.a, b, c }) : ['MCL', { a: p.a, b, c, alpha }];
    },
    variants: {
      MCL: ['GYHCEM1AXH1,MDZ,YD', ({ b, c, alpha }) => {
        const e = (1 - b * cos(alpha) / c) / (2 * sin(alpha) ** 2), v = .5 - e * c * cos(alpha) / b;
        return { G, A: [.5, .5, 0], C: [0, .5, .5], D: [.5, 0, .5], D1: [.5, 0, -.5], E: [.5, .5, .5], H: [0, e, 1 - v], H1: [0, 1 - e, v], H2: [0, e, -v], M: [.5, e, 1 - v], M1: [.5, 1 - e, v], M2: [.5, e, -v], X: [0, .5, 0], Y: [0, 0, .5], Y1: [0, 0, -.5], Z: [.5, 0, 0] };
      }]
    },
    ex: [['1T′-MoTe₂', { a: 3.47, b: 6.33, c: 13.86, alpha: 86.1 }]]
  }, {
    id: 'MCLC', name: 'Base-centred monoclinic', group: 'Monoclinic', params: { a: [11.89, 2, 14], b: [6.87, 2, 12], c: [6.98, 2, 14], alpha: [71.5, 45, 89] },
    cell: ({ a, b, c, alpha }) => [[a / 2, b / 2, 0], [-a / 2, b / 2, 0], [0, c * cos(alpha), c * sin(alpha)]],
    conv: ({ a, b, c, alpha }) => [[a, 0, 0], [0, b, 0], [0, c * cos(alpha), c * sin(alpha)]],
    allows: ({ b, c, alpha }) => b <= c && alpha < 90 - 1e-6, standard: p => shortest('MCLC', p, monoCells),
    variant: p => {
      const { a, b, c, alpha } = p, r = reciprocal(byId.MCLC.cell(p)), kg = angle(r[0], r[1]);
      if (Math.abs(kg - 90) < 2e-4) return 'MCLC2';
      if (kg > 90) return 'MCLC1';
      const x = b * cos(alpha) / c + (b * sin(alpha) / a) ** 2;
      return Math.abs(x - 1) < 2e-4 ? 'MCLC4' : x < 1 ? 'MCLC3' : 'MCLC5';
    },
    variants: (() => {
      const one = ({ a, b, c, alpha }) => {
        const s2 = sin(alpha) ** 2, q = b * cos(alpha) / c;
        const z = (2 - q) / (4 * s2), e = .5 + 2 * z * c * cos(alpha) / b, s = .75 - a * a / (4 * b * b * s2), f = s + (.75 - s) * q;
        return { G, N: [.5, 0, 0], N1: [0, -.5, 0], F: [1 - z, 1 - z, 1 - e], F1: [z, z, e], F2: [-z, -z, 1 - e], F3: [1 - z, -z, 1 - e], I: [f, 1 - f, .5], I1: [1 - f, f - 1, .5], L: [.5, .5, .5], M: [.5, 0, .5], X: [1 - s, s - 1, 0], X1: [s, 1 - s, 0], X2: [s - 1, -s, 0], Y: [.5, .5, 0], Y1: [-.5, -.5, 0], Z: [0, 0, .5] };
      };
      const three = ({ a, b, c, alpha }) => {
        const m = (1 + b * b / a / a) / 4, d = b * c * cos(alpha) / (2 * a * a);
        const z = m - .25 + (1 - b * cos(alpha) / c) / (4 * sin(alpha) ** 2), e = .5 + 2 * z * c * cos(alpha) / b, f = 1 + z - 2 * m, s = e - 2 * d;
        return { G, F: [1 - f, 1 - f, 1 - s], F1: [f, f - 1, s], F2: [1 - f, -f, 1 - s], H: [z, z, e], H1: [1 - z, -z, 1 - e], H2: [-z, -z, 1 - e], I: [.5, -.5, .5], M: [.5, 0, .5], N: [.5, 0, 0], N1: [0, -.5, 0], X: [.5, -.5, 0], Y: [m, m, d], Y1: [1 - m, -m, -d], Y2: [-m, -m, -d], Y3: [m, m - 1, d], Z: [0, 0, .5] };
      };
      const five = ({ a, b, c, alpha }) => {
        const s2 = sin(alpha) ** 2, r = b * b / a / a, q = c * cos(alpha) / b;
        const z = (r + (1 - b * cos(alpha) / c) / s2) / 4, e = .5 + 2 * z * q, m = e / 2 + r / 4 - b * c * cos(alpha) / (2 * a * a), v = 2 * m - z;
        const w = (4 * v - 1 - r * s2) * c / (2 * b * cos(alpha)), d = z * q + w / 2 - .25, p = 1 - z / r;
        return { G, F: [v, v, w], F1: [1 - v, 1 - v, 1 - w], F2: [v, v - 1, w], H: [z, z, e], H1: [1 - z, -z, 1 - e], H2: [-z, -z, 1 - e], I: [p, 1 - p, .5], I1: [1 - p, p - 1, .5], L: [.5, .5, .5], M: [.5, 0, .5], N: [.5, 0, 0], N1: [0, -.5, 0], X: [.5, -.5, 0], Y: [m, m, d], Y1: [1 - m, -m, -d], Y2: [-m, -m, -d], Y3: [m, m - 1, d], Z: [0, 0, .5] };
      };
      return { MCLC1: ['GYFLI,I1ZF1,YX1,XGN,MG', one], MCLC2: ['GYFLI,I1ZF1,NGM', one], MCLC3: ['GYFHZIF1,H1Y1XGN,MG', three], MCLC4: ['GYFHZI,H1Y1XGN,MG', three], MCLC5: ['GYFLI,I1ZHF1,H1Y1XGN,MG', five] };
    })(),
    ex: [['CrI₃', { a: 11.89, b: 6.87, c: 6.98, alpha: 71.5 }]]
  }, {
    id: 'TRI', name: 'Triclinic', group: 'Triclinic', params: { a: [4.7, 2, 10], b: [4.25, 2, 10], c: [3.82, 2, 10], alpha: [52.8, 40, 140], beta: [59.8, 40, 140], gamma: [64.9, 40, 140] },
    cell: ({ a, b, c, alpha, beta, gamma }) => {
      const y = (cos(alpha) - cos(beta) * cos(gamma)) / sin(gamma);
      return [[a, 0, 0], [b * cos(gamma), b * sin(gamma), 0], [c * cos(beta), c * y, c * Math.sqrt(Math.max(1e-9, 1 - cos(beta) ** 2 - y * y))]];
    },
    // the angles of the reciprocal cell decide: all above 90°, or all below
    angles: p => { const r = reciprocal(byId.TRI.cell(p)); return [angle(r[1], r[2]), angle(r[0], r[2]), angle(r[0], r[1])]; },
    variant: p => { const [x, y, g] = byId.TRI.angles(p); return Math.abs(g - 90) < 2e-4 ? (x > 90 ? 'TRI2a' : 'TRI2b') : x > 90 && y > 90 && g > 90 ? 'TRI1a' : 'TRI1b'; },
    allows: p => {
      const k = byId.TRI.angles(p);
      return k.every(x => x > 90 - 2e-4) ? k[2] <= Math.min(...k) : k.every(x => x < 90 + 2e-4) && k[2] >= Math.max(...k);
    },
    standard: p => {
      const { a, b, c, alpha, beta, gamma } = p, right = [alpha, beta, gamma].filter(x => x === 90).length;
      if (right === 3) return byId.ORC.standard({ a, b, c });
      if (right === 2) {                       // one oblique angle: its two vectors are b and c of a monoclinic cell
        const [u, v, w, x] = alpha !== 90 ? [a, b, c, alpha] : beta !== 90 ? [b, a, c, beta] : [c, a, b, gamma];
        return byId.MCL.standard({ a: u, b: v, c: w, alpha: Math.min(x, 180 - x) });
      }
      if (a === b && b === c && alpha === beta && beta === gamma && alpha < 120) return byId.RHL.standard({ a, alpha });
      return shortest('TRI', p, triCells);
    },
    limit: closing,
    variants: (() => {
      const a = ['XGY,LGZ,NGM,RG', () => ({ G, L: [.5, .5, 0], M: [0, .5, .5], N: [.5, 0, .5], R: [.5, .5, .5], X: [.5, 0, 0], Y: [0, .5, 0], Z: [0, 0, .5] })];
      const b = ['XGY,LGZ,NGM,RG', () => ({ G, L: [.5, -.5, 0], M: [0, 0, .5], N: [-.5, -.5, .5], R: [0, -.5, .5], X: [0, -.5, 0], Y: [.5, 0, 0], Z: [-.5, 0, .5] })];
      return { TRI1a: a, TRI2a: a, TRI1b: b, TRI2b: b };
    })(),
    ex: []
  }, {
    id: 'HEX2D', name: 'Hexagonal layer', group: 'Layers (2D)', planar: true, params: { a: [2.46, 2, 6] },
    cell: ({ a }) => flat([a, 0], [-a / 2, S3 * a]),
    variants: { HEX2D: ['GMKG', () => ({ G, M: [.5, 0, 0], K: [1 / 3, 1 / 3, 0] })] },
    ex: [['Graphene', { a: 2.46 }], ['MoS₂ layer', { a: 3.16 }]]
  }, {
    id: 'SQR', name: 'Square layer', group: 'Layers (2D)', planar: true, params: { a: [3.77, 2, 6] },
    cell: ({ a }) => flat([a, 0], [0, a]),
    variants: { SQR: ['MGXM', () => ({ G, M: [.5, .5, 0], X: [0, .5, 0] })] },
    ex: [['FeSe layer', { a: 3.77 }]]
  }, {
    id: 'RECT', name: 'Rectangular layer', group: 'Layers (2D)', planar: true, params: { a: [3.31, 2, 6], b: [4.38, 2, 8] },
    cell: ({ a, b }) => flat([a, 0], [0, b]), standard: p => p.a === p.b ? ['SQR', { a: p.a }] : ['RECT', sorted(p, 'a', 'b')],
    variants: { RECT: ['GXSYGS', () => ({ G, X: [.5, 0, 0], S: [.5, .5, 0], Y: [0, .5, 0] })] },
    ex: [['Phosphorene', { a: 3.31, b: 4.38 }]]
  }, {
    id: 'CRECT', name: 'Centred rectangular layer', group: 'Layers (2D)', planar: true, params: { a: [3, 2, 6], alpha: [55, 30, 89] },
    cell: ({ a, alpha }) => flat([a, 0], [a * cos(alpha), a * sin(alpha)]),
    variants: {
      CRECT: ['GXA1YG', ({ alpha }) => { const e = sin(alpha / 2) ** 2 / sin(alpha) ** 2, x = e * cos(alpha); return { G, X: [e, -e, 0], A1: [.5 + x, .5 - x, 0], Y: [.5, .5, 0] }; }]
    },
    standard: p => p.alpha === 60 ? ['HEX2D', { a: p.a }] : ['CRECT', p],
    ex: []
  }, {
    id: 'OBL', name: 'Oblique layer', group: 'Layers (2D)', planar: true, params: { a: [3, 2, 6], b: [3.35, 2, 8], alpha: [77.9, 40, 89] },
    cell: ({ a, b, alpha }) => flat([a, 0], [b * cos(alpha), b * sin(alpha)]),
    standard: p => {
      const [a, b, alpha] = p.a <= p.b && p.b * cos(p.alpha) <= p.a ? [p.a, p.b, p.alpha] : shortPair(p.a, p.b, p.alpha).map(round);
      return a === b ? alpha === 60 ? ['HEX2D', { a }] : ['CRECT', { a, alpha }] : ['OBL', { a, b, alpha }];
    },
    variants: {
      OBL: ['GYHCH1XG', ({ a, b, alpha }) => {
        const e = (1 - a * cos(alpha) / b) / (2 * sin(alpha) ** 2), v = .5 - e * b * cos(alpha) / a;
        return { G, Y: [0, .5, 0], H: [e, 1 - v, 0], C: [.5, .5, 0], H1: [1 - e, v, 0], X: [.5, 0, 0] };
      }]
    },
    ex: []
  }
];
const byId = Object.fromEntries(LATTICES.map(l => [l.id, l]));
export const lattice = id => byId[id];

/** Three angles close into a cell only within limits: the allowed value nearest to p[key], with the other two kept. */
function closing(p, key) {
  const [x, y] = ['alpha', 'beta', 'gamma'].filter(k => k !== key).map(k => p[k]);
  if (!key.endsWith('a') || key === 'a') return p[key];
  const m = cos(x) * cos(y), w = Math.sqrt((sin(x) * sin(y)) ** 2 - .02);
  const lo = Math.acos(Math.min(1, m + w)) / RAD, hi = Math.acos(Math.max(-1, m - w)) / RAD;
  return Math.min(Math.max(p[key], Math.ceil(lo * 10) / 10), Math.floor(hi * 10) / 10);
}

/** All cells of a base-centred monoclinic lattice with the same a. The centred pair of faces stays, so the new b differs from the old one by an even number of steps. */
function monoCells({ a, b, c, alpha }) {
  const out = [], y = c * cos(alpha), z = c * sin(alpha);
  for (const i of [1, 3, -1]) for (const j of [0, 2, -2, 4, -4]) {
    const u = [0, i * b + j * y, j * z];
    for (let k = -8; k <= 8; k++) for (let l = -4; l <= 4; l++) if (Math.abs(i * l - j * k) === 1) {
      const v = [0, k * b + l * y, l * z];
      if (dot(u, v) > 0) out.push({ p: { a, b: norm(u), c: norm(v), alpha: angle(u, v) }, cell: [mul(add([a, 0, 0], u), .5), mul(sub(u, [a, 0, 0]), .5), v], size: dot(u, u) + dot(v, v) });
    }
  }
  return out;
}

/** Cells of a triclinic lattice, made of its shortest vectors in every order and with every sign. */
function triCells(p) {
  const near = reduceCell(byId.TRI.cell(p)), short = [], out = [], V = Math.abs(volume(near));
  const add3 = (u, v, w) => {
    const size = dot(u, u) + dot(v, v) + dot(w, w);
    for (const [x, y0, z0] of [[u, v, w], [v, w, u], [w, u, v], [v, u, w], [u, w, v], [w, v, u]]) for (const s of [1, -1]) for (const t of [1, -1]) {
      const y = mul(y0, s), z = mul(z0, t);
      out.push({ p: { a: norm(x), b: norm(y), c: norm(z), alpha: angle(y, z), beta: angle(x, z), gamma: angle(x, y) }, cell: [x, y, z], size });
    }
  };
  for (let i = 0; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++)
    if (i > 0 || (i === 0 && (j > 0 || (j === 0 && k > 0)))) short.push(toCart([i, j, k], near));
  short.sort((x, y) => norm(x) - norm(y)).splice(16);
  for (let i = 0; i < short.length; i++) for (let j = i + 1; j < short.length; j++) for (let k = j + 1; k < short.length; k++)
    if (Math.abs(Math.abs(volume([short[i], short[j], short[k]])) / V - 1) < 1e-6) add3(short[i], short[j], short[k]);
  // four short reciprocal vectors with only wide angles between them: any three of them always work
  const g = reduceCell(reciprocal(near));
  for (let i = 0; i < 4; i++) add3(...reciprocal(g.filter((_, j) => j !== i)));
  return out;
}

/**
 * The same lattice with the whole path on the zone, in a form that ASE accepts. Parameters that fit stay as they are,
 * others give way to the shortest cell that fits. A few monoclinic lattices have no such form in ASE; they get the
 * shortest cell with the path on the zone, and the third value of the result is true.
 */
function shortest(id, p, cells) {
  const lat = byId[id], own = lat.cell(p), bz = brillouinZone(reciprocal(own));
  const on = (q, cell) => {
    const [path, points] = lat.variants[lat.variant(q)], rec = reciprocal(cell), all = points(q);
    return splitPath(path).every(l => l === ',' || inZone(toCart(all[l], rec), bz));
  };
  if (lat.allows(p) && on(p, own)) return [id, p];
  const all = cells(p).sort((x, y) => x.size - y.size);
  const hit = all.find(c => lat.allows(c.p) && on(c.p, c.cell)), any = hit || all.find(c => on(c.p, c.cell));
  return any ? [id, Object.fromEntries(Object.entries(any.p).map(([k, v]) => [k, round(v)])), !hit] : [id, p, !lat.allows(p)];
}

/** Vectors of the lattice of `cell` with the lengths and angles of `form`. */
function place(cell, form, planar) {
  const near = reduceCell(cell, planar), n = [-4, -3, -2, -1, 0, 1, 2, 3, 4], all = [];
  for (const i of n) for (const j of n) for (const k of planar ? [0] : n) all.push(add(add(mul(near[0], i), mul(near[1], j)), planar ? G : mul(near[2], k)));
  const eps = 1e-6 * Math.max(...form.map(v => dot(v, v)));
  const like = i => all.filter(v => Math.abs(dot(v, v) - dot(form[i], form[i])) < eps);
  const fits = (u, v, i, j) => Math.abs(dot(u, v) - dot(form[i], form[j])) < eps;
  const third = planar ? [cell[2]] : like(2), middle = cell.reduce(add);
  let best = null, most = -Infinity;
  for (const u of like(0)) for (const v of like(1)) if (fits(u, v, 0, 1)) for (const w of third) if (fits(u, w, 0, 2) && fits(v, w, 1, 2)) {
    const overlap = dot(add(add(u, v), w), middle);      // of several, the one that covers most of the given cell
    if (overlap > most + 1e-9) [best, most] = [[u, v, w], overlap];
  }
  return best;
}

/**
 * Everything the page needs to draw one lattice with these parameters.
 * The path belongs to ASE's standard form of the lattice: class `id` with parameters `p`, and `cell` are its vectors.
 * `own` are the vectors for the parameters as given; `same`: the two agree; `byHand`: ASE's class refuses `p`.
 */
export function describe(lat, given) {
  const [id, p, byHand = false] = lat.standard?.(given) ?? [lat.id, given], std = byId[id];
  const own = lat.cell(given), form = std.cell(p), same = id === lat.id && Object.keys(p).every(k => p[k] === given[k]);
  const cell = same ? own : place(own, form, lat.planar);
  const variant = std.variant?.(p) ?? id, [path, points] = std.variants[variant];
  return { id, p, variant, path, points: points(p), cell, conv: std.conv?.(p).map(v => toCart(toFrac(v, form), cell)), own, same, byHand };
}

export const defaultsOf = lat => Object.fromEntries(Object.entries(lat.params).map(([k, v]) => [k, v[0]]));
