// "Sources": every program, paper and measured value behind the app, in one place. Also as BibTeX.
import { remember, recall } from './store.js';
import { copyText, getSaver, zip } from './save.js';

/** a: authors, "+" at the end stands for et al.  j: journal, v: volume, p: first page or article number.  use: what it is used for here. */
const W = (key, a, t, j, v, p, y, doi, use, link) => ({ key, a, t, j, v, p, y, doi, use, link });

export const SOURCES = [
  { id: 'programs', name: 'Programs', works: [
    W('gpaw2024', 'J. J. Mortensen, A. H. Larsen, M. Kuisma +', 'GPAW: An open Python package for electronic structure calculations', 'J. Chem. Phys.', 160, '092503', 2024, '10.1063/5.0182685', 'Made every band, gap, force and pressure in this app. The GPAW FAQ asks you to cite this review.', 'explore-graphene'),
    W('gpaw2010', 'J. Enkovaara, C. Rostgaard, J. J. Mortensen +', 'Electronic structure calculations with GPAW: a real-space implementation of the projector augmented-wave method', 'J. Phys.: Condens. Matter', 22, '253202', 2010, '10.1088/0953-8984/22/25/253202', 'The earlier review, with the PAW equations written out.', 'theory-equations'),
    W('gpaw2005', 'J. J. Mortensen, L. B. Hansen, K. W. Jacobsen', 'Real-space grid implementation of the projector augmented wave method', 'Phys. Rev. B', 71, '035109', 2005, '10.1103/PhysRevB.71.035109', 'The first GPAW. It is the FD mode of today.', 'modes'),
    W('ase2017', 'A. H. Larsen, J. J. Mortensen, J. Blomqvist +', 'The Atomic Simulation Environment—a Python library for working with atoms', 'J. Phys.: Condens. Matter', 29, '273002', 2017, '10.1088/1361-648X/aa680e', 'Builds the crystals, names the lattices and special points, and moves the atoms. The optimisers and the lattices of this app are its Python code rewritten in JavaScript (LGPL 2.1 or later).', 'optimisers'),
    W('libxc2018', 'S. Lehtola, C. Steigemann, M. J. T. Oliveira, M. A. L. Marques', 'Recent developments in libxc — A comprehensive library of functionals for density functional theory', 'SoftwareX', 7, '1', 2018, '10.1016/j.softx.2017.11.002', 'The functionals beyond LDA and PBE, and the check of our own exchange formulas.', 'functionals'),
    W('dftd3program', 'S. Ehlert', 'Simple DFT-D3: Library first implementation of the D3 dispersion correction', 'J. Open Source Softw.', 9, '7169', 2024, '10.21105/joss.07169', 'The dftd3 package, which adds the attraction between layers.', 'pressure'),
    W('numpy2020', 'C. R. Harris, K. J. Millman, S. J. van der Walt +', 'Array programming with NumPy', 'Nature', 585, '357', 2020, '10.1038/s41586-020-2649-2', 'The small band program and all evaluation scripts.', 'theory-matrix'),
    W('scipy2020', 'P. Virtanen, R. Gommers, T. E. Oliphant +', 'SciPy 1.0: fundamental algorithms for scientific computing in Python', 'Nat. Methods', 17, '261', 2020, '10.1038/s41592-019-0686-2', 'Fits of energies against volume, and the conjugate gradient optimiser.', 'optimisers')
  ], links: [
    ['Manim Community 0.22.1', 'https://www.manim.community/', 'All films.'], ['KaTeX 0.19.2', 'https://katex.org/', 'The formulas on these pages.'], ['IBM Plex', 'https://github.com/IBM/plex', 'The typeface, under the SIL Open Font License.']
  ] },
  { id: 'theory', name: 'Bands and DFT', works: [
    W('bloch1929', 'F. Bloch', 'Über die Quantenmechanik der Elektronen in Kristallgittern', 'Z. Phys.', 52, '555', 1929, '10.1007/BF01339455', 'Bloch’s theorem: why every wave has a k.', 'theory-waves'),
    W('neumann1929', 'J. von Neumann, E. P. Wigner', 'Über das Verhalten von Eigenwerten bei adiabatischen Prozessen', 'Phys. Z.', 30, '467', 1929, '', 'The non-crossing rule.', 'theory-crossing'),
    W('hohenberg1964', 'P. Hohenberg, W. Kohn', 'Inhomogeneous Electron Gas', 'Phys. Rev.', 136, 'B864', 1964, '10.1103/PhysRev.136.B864', 'The density alone fixes the energy.', 'theory-equations'),
    W('kohn1965', 'W. Kohn, L. J. Sham', 'Self-Consistent Equations Including Exchange and Correlation Effects', 'Phys. Rev.', 140, 'A1133', 1965, '10.1103/PhysRev.140.A1133', 'The equations that every DFT program solves, and the first LDA.', 'theory-equations'),
    W('cohen1966', 'M. L. Cohen, T. K. Bergstresser', 'Band Structures and Pseudopotential Form Factors for Fourteen Semiconductors of the Diamond and Zinc-blende Structures', 'Phys. Rev.', 141, '789', 1966, '10.1103/PhysRev.141.789', 'The three numbers of the potential in the program that computes silicon by hand.', 'theory-matrix'),
    W('monkhorst1976', 'H. J. Monkhorst, J. D. Pack', 'Special points for Brillouin-zone integrations', 'Phys. Rev. B', 13, '5188', 1976, '10.1103/PhysRevB.13.5188', 'Meshes of k-points.', 'convergence'),
    W('bloechl1994', 'P. E. Blöchl', 'Projector augmented-wave method', 'Phys. Rev. B', 50, '17953', 1994, '10.1103/PhysRevB.50.17953', 'The PAW method, which lets GPAW work with smooth waves.', 'theory-equations'),
    W('setyawan2010', 'W. Setyawan, S. Curtarolo', 'High-throughput electronic band structure calculations: Challenges and tools', 'Comput. Mater. Sci.', 49, '299', 2010, '10.1016/j.commatsci.2010.05.010', 'Names of the special points and the standard paths in the Library.', 'library-HEX'),
    W('selling1874', 'E. Selling', 'Ueber die binären und ternären quadratischen Formen', 'J. Reine Angew. Math.', 77, '143', 1874, '', 'How the Library finds the shortest vectors of a skewed cell.', 'library-TRI')
  ], links: [
    ['Eigenvalue Repulsion', 'https://people.maths.ox.ac.uk/trefethen/repulsion.pdf', 'L. N. Trefethen, Notices of the AMS (2026). A short and clear introduction to the non-crossing rule.'],
    ['Topological Semimetals', 'https://cond-mat.de/events/correl20/manuscripts/schnyder.pdf', 'A. P. Schnyder, lecture notes, Jülich (2020). Crossings by accident and crossings that symmetry enforces.']
  ] },
  { id: 'functionals', name: 'Functionals', works: [
    W('dirac1930', 'P. A. M. Dirac', 'Note on Exchange Phenomena in the Thomas Atom', 'Math. Proc. Camb. Philos. Soc.', 26, '376', 1930, '10.1017/S0305004100016108', 'Exchange of the uniform electron gas, used in LDA.', 'functionals'),
    W('ceperley1980', 'D. M. Ceperley, B. J. Alder', 'Ground State of the Electron Gas by a Stochastic Method', 'Phys. Rev. Lett.', 45, '566', 1980, '10.1103/PhysRevLett.45.566', 'The computer experiments behind the correlation part of LDA.', 'functionals'),
    W('perdew1992', 'J. P. Perdew, Y. Wang', 'Accurate and simple analytic representation of the electron-gas correlation energy', 'Phys. Rev. B', 45, '13244', 1992, '10.1103/PhysRevB.45.13244', 'The formula that GPAW uses for LDA correlation.', 'functionals'),
    W('pbe1996', 'J. P. Perdew, K. Burke, M. Ernzerhof', 'Generalized Gradient Approximation Made Simple', 'Phys. Rev. Lett.', 77, '3865', 1996, '10.1103/PhysRevLett.77.3865', 'PBE, the functional of most calculations here.', 'functionals'),
    W('revpbe1998', 'Y. Zhang, W. Yang', 'Comment on “Generalized Gradient Approximation Made Simple”', 'Phys. Rev. Lett.', 80, '890', 1998, '10.1103/PhysRevLett.80.890', 'revPBE.', 'functionals'),
    W('rpbe1999', 'B. Hammer, L. B. Hansen, J. K. Nørskov', 'Improved adsorption energetics within density-functional theory using revised Perdew-Burke-Ernzerhof functionals', 'Phys. Rev. B', 59, '7413', 1999, '10.1103/PhysRevB.59.7413', 'RPBE.', 'functionals'),
    W('pbesol2008', 'J. P. Perdew, A. Ruzsinszky, G. I. Csonka +', 'Restoring the Density-Gradient Expansion for Exchange in Solids and Surfaces', 'Phys. Rev. Lett.', 100, '136406', 2008, '10.1103/PhysRevLett.100.136406', 'PBEsol.', 'functionals'),
    W('tpss2003', 'J. Tao, J. P. Perdew, V. N. Staroverov, G. E. Scuseria', 'Climbing the Density Functional Ladder: Nonempirical Meta–Generalized Gradient Approximation Designed for Molecules and Solids', 'Phys. Rev. Lett.', 91, '146401', 2003, '10.1103/PhysRevLett.91.146401', 'TPSS, and the picture of functionals as a ladder.', 'functionals'),
    W('scan2015', 'J. Sun, A. Ruzsinszky, J. P. Perdew', 'Strongly Constrained and Appropriately Normed Semilocal Density Functional', 'Phys. Rev. Lett.', 115, '036402', 2015, '10.1103/PhysRevLett.115.036402', 'SCAN, and its exchange formula in the demo.', 'functionals'),
    W('r2scan2020', 'J. W. Furness, A. D. Kaplan, J. Ning, J. P. Perdew, J. Sun', 'Accurate and Numerically Efficient r²SCAN Meta-Generalized Gradient Approximation', 'J. Phys. Chem. Lett.', 11, '8208', 2020, '10.1021/acs.jpclett.0c02405', 'r²SCAN.', 'functionals'),
    W('tb2009', 'F. Tran, P. Blaha', 'Accurate Band Gaps of Semiconductors and Insulators with a Semilocal Exchange-Correlation Potential', 'Phys. Rev. Lett.', 102, '226401', 2009, '10.1103/PhysRevLett.102.226401', 'TB09, also called mBJ.', 'functionals'),
    W('gllbsc2010', 'M. Kuisma, J. Ojanen, J. Enkovaara, T. T. Rantala', 'Kohn-Sham potential with discontinuity for band gap materials', 'Phys. Rev. B', 82, '115106', 2010, '10.1103/PhysRevB.82.115106', 'GLLB-SC.', 'functionals'),
    W('pbe0a', 'J. P. Perdew, M. Ernzerhof, K. Burke', 'Rationale for mixing exact exchange with density functional approximations', 'J. Chem. Phys.', 105, '9982', 1996, '10.1063/1.472933', 'Why a hybrid takes one quarter of exact exchange.', 'functionals'),
    W('pbe0b', 'C. Adamo, V. Barone', 'Toward reliable density functional methods without adjustable parameters: The PBE0 model', 'J. Chem. Phys.', 110, '6158', 1999, '10.1063/1.478522', 'PBE0.', 'functionals'),
    W('hse2003', 'J. Heyd, G. E. Scuseria, M. Ernzerhof', 'Hybrid functionals based on a screened Coulomb potential', 'J. Chem. Phys.', 118, '8207', 2003, '10.1063/1.1564060', 'HSE: exact exchange only at short range.', 'functionals'),
    W('hse2006e', 'J. Heyd, G. E. Scuseria, M. Ernzerhof', 'Erratum: “Hybrid functionals based on a screened Coulomb potential”', 'J. Chem. Phys.', 124, '219906', 2006, '10.1063/1.2204597', 'The corrected formula of HSE.', 'functionals'),
    W('hse2006', 'A. V. Krukau, O. A. Vydrov, A. F. Izmaylov, G. E. Scuseria', 'Influence of the exchange screening parameter on the performance of screened hybrid functionals', 'J. Chem. Phys.', 125, '224106', 2006, '10.1063/1.2404663', 'The range of HSE06.', 'functionals'),
    W('b3lyp1994', 'P. J. Stephens, F. J. Devlin, C. F. Chabalowski, M. J. Frisch', 'Ab Initio Calculation of Vibrational Absorption and Circular Dichroism Spectra Using Density Functional Force Fields', 'J. Phys. Chem.', 98, '11623', 1994, '10.1021/j100096a001', 'B3LYP.', 'functionals'),
    W('d3zero2010', 'S. Grimme, J. Antony, S. Ehrlich, H. Krieg', 'A consistent and accurate ab initio parametrization of density functional dispersion correction (DFT-D) for the 94 elements H-Pu', 'J. Chem. Phys.', 132, '154104', 2010, '10.1063/1.3382344', 'D3 with zero damping, which holds the layers of MoS₂ together here.', 'pressure'),
    W('d3bj2011', 'S. Grimme, S. Ehrlich, L. Goerigk', 'Effect of the damping function in dispersion corrected density functional theory', 'J. Comput. Chem.', 32, '1456', 2011, '10.1002/jcc.21759', 'D3(BJ).', 'functionals'),
    W('vdwdf2004', 'M. Dion, H. Rydberg, E. Schröder, D. C. Langreth, B. I. Lundqvist', 'Van der Waals Density Functional for General Geometries', 'Phys. Rev. Lett.', 92, '246401', 2004, '10.1103/PhysRevLett.92.246401', 'vdW-DF.', 'functionals'),
    W('vdwdf22010', 'K. Lee, É. D. Murray, L. Kong, B. I. Lundqvist, D. C. Langreth', 'Higher-accuracy van der Waals density functional', 'Phys. Rev. B', 82, '081101', 2010, '10.1103/PhysRevB.82.081101', 'vdW-DF2.', 'functionals'),
    W('optb882010', 'J. Klimeš, D. R. Bowler, A. Michaelides', 'Chemical accuracy for the van der Waals density functional', 'J. Phys.: Condens. Matter', 22, '022201', 2010, '10.1088/0953-8984/22/2/022201', 'optB88-vdW.', 'functionals'),
    W('beef2012', 'J. Wellendorff, K. T. Lundgaard, A. Møgelhøj +', 'Density functionals for surface science: Exchange-correlation model development with Bayesian error estimation', 'Phys. Rev. B', 85, '235149', 2012, '10.1103/PhysRevB.85.235149', 'BEEF-vdW.', 'functionals'),
    W('anisimov1991', 'V. I. Anisimov, J. Zaanen, O. K. Andersen', 'Band theory and Mott insulators: Hubbard U instead of Stoner I', 'Phys. Rev. B', 44, '943', 1991, '10.1103/PhysRevB.44.943', 'DFT+U.', 'functionals'),
    W('dudarev1998', 'S. L. Dudarev, G. A. Botton, S. Y. Savrasov, C. J. Humphreys, A. P. Sutton', 'Electron-energy-loss spectra and the structural stability of nickel oxide: An LSDA+U study', 'Phys. Rev. B', 57, '1505', 1998, '10.1103/PhysRevB.57.1505', 'The form of DFT+U that GPAW uses, with a single number U.', 'functionals'),
    W('hedin1965', 'L. Hedin', 'New Method for Calculating the One-Particle Green’s Function with Application to the Electron-Gas Problem', 'Phys. Rev.', 139, 'A796', 1965, '10.1103/PhysRev.139.A796', 'GW.', 'functionals'),
    W('dirac1928', 'P. A. M. Dirac', 'The quantum theory of the electron', 'Proc. R. Soc. Lond. A', 117, '610', 1928, '10.1098/rspa.1928.0023', 'Where spin–orbit coupling comes from.', 'functionals'),
    W('bjoerkman2012', 'T. Björkman, A. Gulans, A. V. Krasheninnikov, R. M. Nieminen', 'Van der Waals Bonding in Layered Compounds from Advanced Density-Functional First-Principles Calculations', 'Phys. Rev. Lett.', 108, '235502', 2012, '10.1103/PhysRevLett.108.235502', 'How strongly layers hold together: the shaded range in the chart about layers.', 'functionals')
  ] },
  { id: 'modes', name: 'Modes', works: [
    W('loewdin1950', 'P.-O. Löwdin', 'On the Non-Orthogonality Problem Connected with the Use of Atomic Wave Functions in the Theory of Molecules and Crystals', 'J. Chem. Phys.', 18, '365', 1950, '10.1063/1.1747632', 'Removes the overlap between orbitals before the hopping is read off.', 'modes'),
    W('boys1970', 'S. F. Boys, F. Bernardi', 'The calculation of small molecular interactions by the differences of separate total energies. Some procedures with reduced errors', 'Mol. Phys.', 19, '553', 1970, '10.1080/00268977000101561', 'Ghost atoms: how to correct a binding energy from a small basis.', 'modes'),
    W('chelikowsky1994', 'J. R. Chelikowsky, N. Troullier, Y. Saad', 'Finite-difference-pseudopotential method: Electronic structure calculations without a basis', 'Phys. Rev. Lett.', 72, '1240', 1994, '10.1103/PhysRevLett.72.1240', 'Curvature on a grid from more than the two nearest points.', 'modes'),
    W('briggs1996', 'E. L. Briggs, D. J. Sullivan, J. Bernholc', 'Real-space multigrid-based approach to large-scale electronic structure calculations', 'Phys. Rev. B', 54, '14362', 1996, '10.1103/PhysRevB.54.14362', 'Which cutoff corresponds to which grid spacing.', 'modes'),
    W('siesta2002', 'J. M. Soler, E. Artacho, J. D. Gale +', 'The SIESTA method for ab initio order-N materials simulation', 'J. Phys.: Condens. Matter', 14, '2745', 2002, '10.1088/0953-8984/14/11/302', 'How the small sets of atomic orbitals are built.', 'modes'),
    W('lcao2009', 'A. H. Larsen, M. Vanin, J. J. Mortensen, K. S. Thygesen, K. W. Jacobsen', 'Localized atomic basis set in the projector augmented wave method', 'Phys. Rev. B', 80, '195112', 2009, '10.1103/PhysRevB.80.195112', 'The LCAO mode of GPAW. Cite it when you use that mode.', 'modes'),
    W('castroneto2009', 'A. H. Castro Neto, F. Guinea, N. M. R. Peres, K. S. Novoselov, A. K. Geim', 'The electronic properties of graphene', 'Rev. Mod. Phys.', 81, '109', 2009, '10.1103/RevModPhys.81.109', 'Hopping energies of graphene to compare with ours, and its measured size.', 'modes')
  ] },
  { id: 'optimisers', name: 'Optimisers', works: [
    W('broyden1970', 'C. G. Broyden', 'The Convergence of a Class of Double-rank Minimization Algorithms 1. General Considerations', 'IMA J. Appl. Math.', 6, '76', 1970, '10.1093/imamat/6.1.76', 'BFGS, first of four papers in the same year.', 'optimisers'),
    W('fletcher1970', 'R. Fletcher', 'A new approach to variable metric algorithms', 'Comput. J.', 13, '317', 1970, '10.1093/comjnl/13.3.317', 'BFGS.', 'optimisers'),
    W('goldfarb1970', 'D. Goldfarb', 'A family of variable-metric methods derived by variational means', 'Math. Comput.', 24, '23', 1970, '10.1090/S0025-5718-1970-0258249-6', 'BFGS.', 'optimisers'),
    W('shanno1970', 'D. F. Shanno', 'Conditioning of quasi-Newton methods for function minimization', 'Math. Comput.', 24, '647', 1970, '10.1090/S0025-5718-1970-0274029-X', 'BFGS.', 'optimisers'),
    W('nocedal1980', 'J. Nocedal', 'Updating quasi-Newton matrices with limited storage', 'Math. Comput.', 35, '773', 1980, '10.1090/S0025-5718-1980-0572855-7', 'LBFGS.', 'optimisers'),
    W('liu1989', 'D. C. Liu, J. Nocedal', 'On the limited memory BFGS method for large scale optimization', 'Math. Program.', 45, '503', 1989, '10.1007/BF01589116', 'LBFGS, tested on many problems.', 'optimisers'),
    W('wolfe1969', 'P. Wolfe', 'Convergence Conditions for Ascent Methods', 'SIAM Rev.', 11, '226', 1969, '10.1137/1011036', 'The two conditions that end a line search.', 'optimisers'),
    W('more1994', 'J. J. Moré, D. J. Thuente', 'Line search algorithms with guaranteed sufficient decrease', 'ACM Trans. Math. Softw.', 20, '286', 1994, '10.1145/192115.192132', 'The kind of line search that ASE uses in BFGSLineSearch.', 'optimisers'),
    W('hestenes1952', 'M. R. Hestenes, E. Stiefel', 'Methods of conjugate gradients for solving linear systems', 'J. Res. Natl. Bur. Stand.', 49, '409', 1952, '10.6028/jres.049.044', 'The idea of conjugate directions.', 'optimisers'),
    W('polak1969', 'E. Polak, G. Ribière', 'Note sur la convergence de méthodes de directions conjuguées', 'Rev. Fr. Inform. Rech. Opér. Sér. Rouge', 3, '35', 1969, '10.1051/m2an/196903R100351', 'Conjugate gradients for any function, with the formula shown here.', 'optimisers'),
    W('banerjee1985', 'A. Banerjee, N. Adams, J. Simons, R. Shepard', 'Search for stationary points on surfaces', 'J. Phys. Chem.', 89, '52', 1985, '10.1021/j100247a015', 'RFO.', 'optimisers'),
    W('tadmor1999', 'E. B. Tadmor, G. S. Smith, N. Bernstein, E. Kaxiras', 'Mixed finite element and atomistic formulation for complex crystals', 'Phys. Rev. B', 59, '235', 1999, '10.1103/PhysRevB.59.235', 'Moving the cell together with the atoms, as in the cell filters of ASE.', 'optimisers'),
    W('fire2006', 'E. Bitzek, P. Koskinen, F. Gähler, M. Moseler, P. Gumbsch', 'Structural Relaxation Made Simple', 'Phys. Rev. Lett.', 97, '170201', 2006, '10.1103/PhysRevLett.97.170201', 'FIRE.', 'optimisers'),
    W('precon2016', 'D. Packwood, J. Kermode, L. Mones +', 'A universal preconditioner for simulating condensed phase materials', 'J. Chem. Phys.', 144, '164109', 2016, '10.1063/1.4947024', 'PreconLBFGS.', 'optimisers'),
    W('gpmin2019', 'E. Garijo del Río, J. J. Mortensen, K. W. Jacobsen', 'Local Bayesian optimizer for atomic structures', 'Phys. Rev. B', 100, '104103', 2019, '10.1103/PhysRevB.100.104103', 'GPMin.', 'optimisers'),
    W('fire2020', 'J. Guénolé, W. G. Nöhring, A. Vaid +', 'Assessment and optimization of the fast inertial relaxation engine (FIRE) for energy minimization in atomistic simulations and its implementation in LAMMPS', 'Comput. Mater. Sci.', 175, '109584', 2020, '10.1016/j.commatsci.2020.109584', 'FIRE2.', 'optimisers'),
    W('rosenbrock1960', 'H. H. Rosenbrock', 'An Automatic Method for Finding the Greatest or Least Value of a Function', 'Comput. J.', 3, '175', 1960, '10.1093/comjnl/3.3.175', 'The map with the curved valley.', 'optimisers'),
    W('mueller1979', 'K. Müller, L. D. Brown', 'Location of saddle points and minimum energy paths by a constrained simplex optimization procedure', 'Theor. Chim. Acta', 53, '75', 1979, '10.1007/BF00547608', 'The map with three valleys.', 'optimisers'),
    { ...W('nocedal2006', 'J. Nocedal, S. J. Wright', 'Numerical Optimization', 'Springer, New York', '', '', 2006, '10.1007/978-0-387-40065-5', 'The textbook on all of this.', 'optimisers'), book: true }
  ] },
  { id: 'pressure', name: 'MoS₂ under pressure', works: [
    W('murnaghan1944', 'F. D. Murnaghan', 'The Compressibility of Media under Extreme Pressures', 'Proc. Natl. Acad. Sci.', 30, '244', 1944, '10.1073/pnas.30.9.244', 'Pressure from volume.', 'pressure'),
    W('birch1947', 'F. Birch', 'Finite Elastic Strain of Cubic Crystals', 'Phys. Rev.', 71, '809', 1947, '10.1103/PhysRev.71.809', 'The curve that is fitted to the volumes.', 'pressure'),
    W('feldman1976', 'J. L. Feldman', 'Elastic constants of 2H-MoS₂ and 2H-NbSe₂ extracted from measured dispersion curves and linear compressibilities', 'J. Phys. Chem. Solids', 37, '1141', 1976, '10.1016/0022-3697(76)90143-8', 'Measured elastic constants for the calculation by hand.', 'pressure'),
    W('yamusa2022', 'S. A. Yamusa, A. Shaari, N. A. M. Alsaif +', 'Elucidating the Structural, Electronic, Elastic, and Optical Properties of Bulk and Monolayer MoS₂ Transition-Metal Dichalcogenides: A DFT Approach', 'ACS Omega', 7, '45719', 2022, '10.1021/acsomega.2c07030', 'Lists Feldman’s constants next to calculated ones.', 'pressure'),
    W('aksoy2006', 'R. Aksoy, Y. Ma, E. Selvi +', 'X-ray diffraction study of molybdenum disulfide to 38.8 GPa', 'J. Phys. Chem. Solids', 67, '1914', 2006, '10.1016/j.jpcs.2006.05.058', 'Measured cells under pressure.', 'pressure'),
    W('hromadova2013', 'L. Hromadová, R. Martoňák, E. Tosatti', 'Structure change, layer sliding, and metallization in high-pressure MoS₂', 'Phys. Rev. B', 87, '144105', 2013, '10.1103/PhysRevB.87.144105', 'The layers slide near 20 GPa.', 'pressure'),
    W('chi2014', 'Z.-H. Chi, X.-M. Zhao, H. Zhang +', 'Pressure-Induced Metallization of Molybdenum Disulfide', 'Phys. Rev. Lett.', 113, '036802', 2014, '10.1103/PhysRevLett.113.036802', 'A second measured bulk modulus.', 'pressure'),
    W('nayak2014', 'A. P. Nayak, S. Bhattacharyya, J. Zhu +', 'Pressure-induced semiconducting to metallic transition in multilayered molybdenum disulphide', 'Nat. Commun.', 5, '3731', 2014, '10.1038/ncomms4731', 'When MoS₂ becomes a metal.', 'pressure'),
    W('dybala2016', 'F. Dybała, M. P. Polak, J. Kopaczek +', 'Pressure coefficients for direct optical transitions in MoS₂, MoSe₂, WS₂, and WSe₂ crystals and semiconductor to metal transitions', 'Sci. Rep.', 6, '26663', 2016, '10.1038/srep26663', 'Measured change of the direct gaps, calculated change of the indirect one.', 'pressure'),
    W('chi2018', 'Z. Chi, X. Chen, F. Yen +', 'Superconductivity in Pristine 2Hₐ−MoS₂ at Ultrahigh Pressure', 'Phys. Rev. Lett.', 120, '037002', 2018, '10.1103/PhysRevLett.120.037002', 'Measured cell without pressure.', 'pressure')
  ] },
  { id: 'measured', name: 'Measured values', works: [
    W('sawatzky1984', 'G. A. Sawatzky, J. W. Allen', 'Magnitude and Origin of the Band Gap in NiO', 'Phys. Rev. Lett.', 53, '2339', 1984, '10.1103/PhysRevLett.53.2339', 'Gap of NiO, 4.3 eV.', 'functionals'),
    W('lushchik1994', 'A. Lushchik +', 'Relaxation of excitons in wide-gap CsCl crystals', 'J. Phys.: Condens. Matter', 6, '2357', 1994, '', 'Gap of caesium chloride, 8.35 eV at 80 K.', 'explore-cscl'),
    W('mak2010', 'K. F. Mak, C. Lee, J. Hone, J. Shan, T. F. Heinz', 'Atomically Thin MoS₂: A New Direct-Gap Semiconductor', 'Phys. Rev. Lett.', 105, '136805', 2010, '10.1103/PhysRevLett.105.136805', 'Gaps of one layer and of the bulk crystal, 1.90 and 1.29 eV.', 'explore-mos2'),
    W('elias2019', 'C. Elias, P. Valvin, T. Pelini +', 'Direct band-gap crossover in epitaxial monolayer boron nitride', 'Nat. Commun.', 10, '2639', 2019, '10.1038/s41467-019-10610-5', 'Optical gap of one layer of boron nitride, 6.1 eV.', 'explore-hbn')
  ], links: [
    ['Ioffe Institute: silicon', 'https://www.ioffe.ru/SVA/NSM/Semicond/Si/bandstr.html', 'Gap 1.17 eV at 0 K and 1.12 eV at 300 K, bulk modulus 98 GPa.'],
    ['Ioffe Institute: gallium arsenide', 'https://www.ioffe.ru/SVA/NSM/Semicond/GaAs/bandstr.html', 'Gap 1.52 eV at 0 K and 1.42 eV at 300 K.'],
    ['Wikipedia: lattice constants', 'https://en.wikipedia.org/wiki/Lattice_constant', 'Silicon 5.431, gallium arsenide 5.653, aluminium 4.05, caesium chloride 4.12 Å. Graphene as in graphite, 2.46 Å.'],
    ['Wikipedia: sodium', 'https://en.wikipedia.org/wiki/Sodium', '4.29 Å at 20 °C.']
  ] },
  { id: 'manuals', name: 'Manuals', works: [], links: [
    ['GPAW: parameters', 'https://gpaw.readthedocs.io/documentation/basic.html', 'What each keyword does, and the table of modes and features.'],
    ['GPAW: LCAO mode', 'https://gpaw.readthedocs.io/documentation/lcao/lcao.html', 'Basis sets, ghost atoms and the matrices.'],
    ['GPAW: grid, plane waves or orbitals', 'https://gpaw.readthedocs.io/tutorialsexercises/basics/representation/representation.html', 'Advice on when to use which mode.'],
    ['GPAW: functionals', 'https://gpaw.readthedocs.io/documentation/xc/functionals.html', 'Names of the functionals.'],
    ['GPAW: band structures', 'https://gpaw.readthedocs.io/tutorialsexercises/electronic/bandstructures/bandstructures.html', 'The two steps of every band script.'],
    ['GPAW: questions and answers', 'https://gpaw.readthedocs.io/faq.html', 'How to cite GPAW.'],
    ['ASE: structure optimization', 'https://docs.ase-lib.org/ase/optimize.html', 'All optimisers and their settings.'],
    ['ASE: cell filters', 'https://docs.ase-lib.org/ase/filters.html', 'Relaxing the cell, with or without pressure.'],
    ['ASE: Bravais lattices', 'https://docs.ase-lib.org/ase/lattice.html', 'Lattices, special points and paths.']
  ] },
  { id: 'similar', name: 'Similar projects', works: [], about: 'They teach or compute the same things in their own way, so look there too. No text, code or picture of this app was taken from them.', links: [
    ['Practical DFT with GPAW', 'https://peterschindler.github.io', 'P. Schindler. A course with ASE and GPAW notebooks that run in the browser, with convergence tests and a band diagram.'],
    ['Teaching band gaps with GPAW in the cloud', 'https://doi.org/10.21009/1.11105', 'A. B. Susila, H. Suhendar and R. Fahdiran. GPAW in a Google Colab notebook, with an aluminium–copper alloy as example.'],
    ['Band Structure Lab, nanoHUB', 'https://nanohub.org/resources/bandstrlab', 'S. Mukherjee and coworkers, Purdue University. Bands of crystals, thin layers and wires from tight binding.'],
    ['Silicon band structure with DFT, nanoHUB', 'https://www.nanohub.org/wiki/LearningModuleSiliconBandstructureDFT', 'R. P. K. Vedula, J. Jhaveri and A. Strachan. A lesson with Quantum ESPRESSO in the browser.'],
    ['DFT to understand bonding in solids', 'https://doi.org/10.1021/acs.jchemed.4c01442', 'M. Layegh and J. W. Bennett. Tutorials with input files for the bands of semiconductors and oxides.'],
    ['OSSCAR', 'https://doi.org/10.1016/j.cpc.2022.108546', 'D. Du, T. J. Baird, S. Bonella and G. Pizzi. Interactive notebooks on quantum mechanics and bands, one of them on the Brillouin zone.'],
    ['AiiDAlab Quantum ESPRESSO app', 'https://doi.org/10.1038/s41524-025-01936-4', 'X. Wang and coworkers. Runs DFT calculations from the browser, bands included.'],
    ['SeeK-path', 'https://seekpath.materialscloud.org/', 'Y. Hinuma and coworkers. Finds the zone and the standard path of any crystal you upload.'],
    ['gpaw-tools', 'https://doi.org/10.1016/j.commatsci.2022.111201', 'S. B. Lisesivdin and B. Sarikavak-Lisesivdin. Scripts and a graphical interface that run GPAW. The project is now called Nanoworks.']
  ] }
];

const family = a => a.replace(/^(?:[^\s.]+\.(?:-[^\s.]+\.)*\s*)+/, '');
/** A short link to one work, such as "Kohn and Sham, Phys. Rev. 140, A1133 (1965)" */
export function cite(key) {
  const w = SOURCES.flatMap(g => g.works).find(x => x.key === key), names = w.a.replace(/ \+$/, '').split(', ').map(family), n = names.length + (w.a.endsWith('+') ? 9 : 0);
  const who = n > 3 ? `${names[0]} et al.` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0], text = `${who}, ${w.book ? `<i>${w.t}</i>` : `${w.j} ${w.v}, ${w.p}`} (${w.y})`;
  return w.doi ? `<a href="https://doi.org/${w.doi}">${text}</a>` : text;
}

const nice = w => w.a.replace(/ \+$/, ' et al.');
const plain = s => s.replace(/₂/g, '$_2$').replace(/r²SCAN/, 'r$^2$SCAN').replace(/ₐ/g, '$_a$').replace(/[“”]/g, '"').replace(/’/g, "'").replace(/−/g, '-');
/** One work as a BibTeX entry */
export function bibtex(w) {
  const list = w.a.replace(/ \+$/, '').split(', ').join(' and ') + (w.a.endsWith('+') ? ' and others' : '');
  const rows = [['author', list], ['title', `{${plain(w.t)}}`], ...(w.book ? [['publisher', w.j]] : [['journal', w.j], ['volume', w.v], ['pages', w.p]]), ['year', w.y], ...(w.doi ? [['doi', w.doi]] : [])];
  return `@${w.book ? 'book' : 'article'}{${w.key},\n${rows.map(([k, v]) => `  ${k.padEnd(9)} = {${v}}`).join(',\n')}\n}\n`;
}

const PAGE = { explore: 'Explore', theory: 'Theory', library: 'Library', functionals: 'Functionals', modes: 'Modes', convergence: 'Convergence', optimisers: 'Optimisers', pressure: 'Pressure' };

export function showSources(root) {
  const all = SOURCES.flatMap(g => g.works), count = all.length;
  let id = recall('sources', 'all');
  root.innerHTML = `
  <section class="band stage"><h1>Sources</h1>
    <p class="lead">Everything this app rests on: ${count} papers and books, the programs, and the measured values. Authors, titles and page numbers were compared with the Crossref database or another library catalogue in December 2026.</p>
    <div class="chips" role="group" aria-label="Topic"><button data-g="all">All</button>${SOURCES.map(g => `<button data-g="${g.id}">${g.name}</button>`).join('')}</div>
    <div class="row" style="gap:12px"><button class="btn" id="bib">Copy as BibTeX</button><button class="btn quiet" id="file" hidden>Save references.bib</button><span class="mut" id="num" aria-live="polite"></span></div></section>
  <section class="band tint"><h2>What should I cite in my thesis?</h2>
    <p>The programs that did the work, the functional, and the method of every special feature you used. The GPAW team asks for the <a href="https://doi.org/10.1063/5.0182685">GPAW review of 2024</a> and the <a href="https://doi.org/10.1088/1361-648X/aa680e">ASE review of 2017</a>. With LCAO add <a href="https://doi.org/10.1103/PhysRevB.80.195112">Larsen et al.</a>, and with any functional other than LDA, PBE, revPBE or RPBE add <a href="https://doi.org/10.1016/j.softx.2017.11.002">Libxc</a>. Then the functional itself, D3 if you used it, and the optimiser if it matters. Write down the versions of the programs too.</p></section>
  <section class="band"><div id="works"></div></section>`;
  const $ = q => root.querySelector(q), chosen = () => SOURCES.filter(g => id === 'all' || g.id === id), text = () => chosen().flatMap(g => g.works).map(bibtex).join('\n');
  const show = () => {
    root.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === id));
    const n = chosen().flatMap(g => g.works).length;
    $('#num').textContent = `${n} ${n === 1 ? 'entry' : 'entries'}`;
    $('#bib').disabled = !n;
    $('#works').innerHTML = chosen().map(g => `<div class="cites"><h2>${g.name}</h2>${g.about ? `<p>${g.about}</p>` : ''}<ul>${g.works.map(w => `<li><p>${w.doi ? `<a href="https://doi.org/${w.doi}">${w.t}</a>` : `<b>${w.t}</b>`}<br>${nice(w)}, ${w.book ? `<i>${w.j}</i>` : `<i>${w.j}</i> <b>${w.v}</b>, ${w.p}`} (${w.y})</p><p class="use">${w.use} <a href="#${w.link}">${PAGE[w.link.split('-')[0]]}</a></p></li>`).join('')}${(g.links || []).map(([n, u, t]) => `<li><p><a href="${u}">${n}</a></p><p class="use">${t}</p></li>`).join('')}</ul></div>`).join('');
  };
  root.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { id = b.dataset.g; remember('sources', id); show(); }; });
  $('#bib').onclick = e => copyText(text(), e.currentTarget);
  getSaver().then(save => {
    if (!save) return;
    $('#file').hidden = false;
    $('#file').onclick = () => save('references.zip', zip([{ name: 'references.bib', text: text() }]));
  });
  show();
}
