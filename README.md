# Band structure lab

### ▶ Open the interactive app: <https://kotmariusz.github.io/GPAW_band_structure_lab/>

[![The app: the crystal and the Brillouin zone of graphene in 3D](preview.png)](https://kotmariusz.github.io/GPAW_band_structure_lab/)

An interactive course on band structure calculations with density functional theory, written for
[GPAW](https://gpaw.readthedocs.io) and [ASE](https://ase-lib.org). It runs in the browser, also on a phone.
It writes and explains scripts; it does not run them.

| Section | What it does |
| --- | --- |
| Explore | Unit cell and Brillouin zone in 3D for nine materials. Tap high-symmetry points to build a k-path and see the bands along it. Writes the scripts for the ground state, bands, convergence test, relaxation and HSE06 with plane waves, a grid or atomic orbitals, explains every line, and packs them into a zip file. |
| Learn | Eleven levels, from building a crystal to a complete script. Each has short questions, code to fill in or write, hints, and checks that say what is still missing. |
| Theory | Six chapters with formulas, worked numbers and things to drag: why one zone is enough, the equations of DFT, one silicon calculation step by step, a small band program, graphene by hand, and the non-crossing rule of von Neumann and Wigner. Twelve short animations made with Manim. |
| Library | The Brillouin zones, special points and standard paths of the 14 Bravais lattices and the 5 lattices of flat layers, for any lengths and angles, with the ASE code. |
| Functionals | Bands, gaps and lattice constants with different functionals, the exchange energy by hand, 18 functionals and corrections one by one, and what holds the layers of MoS₂ together. |
| Modes | Plane waves, finite differences (FD) and atomic orbitals (LCAO): one wave stored in three ways, graphene from two orbitals, the same crystals in all three modes, how each one converges, the egg-box effect, time and memory, and six scripts. |
| Convergence | Graphene and the K point, meshes that hold or miss a chosen point (`gamma=True` and others), silicon on a grid of cutoffs and k-meshes, forces and pressure of bulk MoS₂. |
| Optimisers | BFGS, line search, GPMin, FIRE and others: a race on energy maps, one of them computed for the cell of MoS₂, the formulas, force calls counted in GPAW, how exact the forces are, and what `fmax` means for a cell under pressure. |
| Pressure | Bulk MoS₂ from 0 to 20 GPa: how the cell deforms, what that does to the Brillouin zone and the bands, the comparison with experiment, and how a loose force limit spoils the cell. |
| Sources | Every paper, program and measured value behind the app, where it is used, what to cite in a thesis, and all of it as BibTeX. |

## The theory, animated

| | |
| --- | --- |
| ![Two waves with different wave vectors meet at every atom](animations/gif/waves.gif) | ![Two levels cross or avoid each other, then the bands of flat and buckled graphene](animations/gif/crossing.gif) |
| **Why one zone is enough.** Add 2π/a to a wave vector, and the wave has the same value on every atom. One zone holds every wave once. | **Crossing, or avoiding each other.** Levels of the same symmetry repel. If a mirror tells them apart, they cross. |
| ![Lines halfway to each reciprocal lattice point close in on a hexagon](animations/gif/zone.gif) | ![The free-electron parabola folds back into the first zone and gaps open](animations/gif/folding.gif) |
| **From the crystal to its Brillouin zone.** Draw a line halfway to every neighbouring point of the reciprocal lattice. The region left around the origin is the first zone. | **Why there are bands and gaps.** The parabola of a free electron folds back into the first zone. The potential of the atoms splits it where branches meet. |
| ![A point walks along Γ–M–K–Γ and draws the bands of graphene](animations/gif/path.gif) | ![Density, potential and wave functions in a loop, with the falling error](animations/gif/scf.gif) |
| **Walking along a k-path.** A point moves along Γ–M–K–Γ and the energies at that point draw the band structure of graphene. | **The self-consistent loop.** Density, potential, wave functions, new density, until nothing changes. |
| ![k-meshes on the zone of graphene and the Fermi level near K](animations/gif/mesh.gif) | ![LDA, PBE and HSE06 look at the density in different ways](animations/gif/ladder.gif) |
| **Does your mesh hit K?** The bands of graphene keep their shape, but the Fermi level is right only when a mesh point lies on K. | **LDA, PBE and HSE06.** What each functional looks at, and what it does to the gap of silicon. |
| ![Force as the slope of the energy, and the pressure of diamond at two cutoffs](animations/gif/force.gif) | ![The cell of MoS₂ shrinks from 0 to 20 GPa and its Brillouin zone grows](animations/gif/pressure.gif) |
| **Forces and pressure.** The force is the slope of the energy when an atom moves, the pressure the slope when the cell changes. The pressure needs the higher cutoff. | **MoS₂ under pressure.** The layers come closer, so the cell gets flatter and its Brillouin zone taller. |
| ![One wave as plane waves, on a grid and as atomic orbitals](animations/gif/bases.gif) | ![Five optimisers walk to the lowest point of an energy map](animations/gif/downhill.gif) |
| **Three ways to store a wave.** Plane waves, a grid and atomic orbitals, the three modes of GPAW. | **Walking downhill.** Steepest descent, BFGS, line search, GPMin and FIRE on the same energy surface. |

## Open it

The app is online at <https://kotmariusz.github.io/GPAW_band_structure_lab/>. There is nothing to install.

It also runs on your own computer. A double click on `index.html` is not enough, because browsers do not let a page
opened from disk load its scripts and data. Start a small web server in this folder:

    python -m http.server

and open <http://localhost:8000>.

To put it online with GitHub Pages, open *Settings → Pages* in the repository, set *Source* to
*Deploy from a branch*, choose *main* and */ (root)*, and save.

## Folders

| Folder | Content |
| --- | --- |
| `index.html`, `css/`, `js/` | The app. Plain JavaScript modules, no build step. |
| `vendor/katex/` | [KaTeX](https://katex.org) 0.19, which sets the formulas (MIT licence). |
| `data/` | Results that the app shows, written by `calculations/make_data.py`. |
| `media/` | The rendered animations. |
| `animations/` | The Manim scenes, the GIFs shown above, and `render.sh`, which makes both the GIFs and the films in `media/`. |
| `calculations/` | The GPAW scripts behind every number, and their raw results. |
| `tests/` | Tests for the geometry, the checks in the levels and the generated scripts. |

## Change it

- **Levels**: texts, questions, tasks and answers are in `js/levels.js`.
- **Explanations of code lines**: `NOTES` in `js/codegen.js`. The scripts themselves are in `SCRIPTS`, below it.
- **A new material**: add it to `materials.py` and `settings.py` in `calculations/`, describe it in `INFO` in
  `make_data.py`, then run

      cd calculations
      export PYTHONPATH=.
      mpiexec -n 4 gpaw python bands.py <name> PBE
      python make_data.py

- **A functional**: its card is one entry in `js/fxlist.js`.
- **An optimiser**: its card is one entry in `LIST` in `js/optimisers.js`. The seven that run in the race are in `js/optim.js`.
- **A source**: one entry in `js/sources.js`. `cite('key')` links to it from any page.
- **A lattice in the library**: one entry in `js/bravais.js`.
- **Animations**: each one is a class in `animations/scenes.py`. They need
  [Manim Community](https://docs.manim.community/en/stable/installation.html), LaTeX, ffmpeg and the font
  [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans).

      animations/render.sh m                 # all of them, 720p
      ONLY="mesh force" animations/render.sh h   # two of them, 1080p

  The numbers of the last two films come from the code of the app: `node animations/make_data.mjs`.

## How the numbers were made

- GPAW 26.11.0, ASE 3.30.0, plane waves. Cutoffs and k-meshes are in `calculations/settings.py`.
- Cells have measured lattice constants. The exception is bulk MoS₂ under pressure: its cells were relaxed with PBE and
  the D3 correction, until no force was larger than 0.002 eV/Å. This needs `pip install dftd3`.
- Bands were computed on the straight lines between all pairs of special points, so every path shows computed bands.
- Hybrid functionals are evaluated once on the PBE states, not self-consistently. Spin–orbit coupling is added the same
  way. The lattice constants with 14 functionals come from energies on the PBE density.
- The page Modes compares PW, FD and LCAO with the same functional and k-mesh. The basis sets above dzp are made with
  `gpaw basis`; `calculations/run_all.sh` shows how. Times and memory are from four cores of one computer.
  The table of nine crystals comes from the scripts of Explore themselves, run with their own settings.
- The optimisers start from the same shaken crystal, or from the same cell of MoS₂, and every call for forces is counted.
- Measured gaps are quoted next to each plot. For the single layers they are optical gaps, which are smaller than
  the gaps that a band structure describes.
- `calculations/run_all.sh` repeats everything.

## Sources

All papers and programs are listed on the page Sources and in `js/sources.js`, with DOI links and BibTeX. If you use
results from here in a thesis, cite the originals: GPAW ([10.1063/5.0182685](https://doi.org/10.1063/5.0182685)), ASE
([10.1088/1361-648X/aa680e](https://doi.org/10.1088/1361-648X/aa680e)) and the functional.

Similar projects, such as the GPAW course of P. Schindler, the Band Structure Lab of nanoHUB and OSSCAR, are listed at
the end of that page. No text, code or picture was taken from them.

## Licence

Copyright (C) 2026 Mariusz Kot and, for the parts listed below, their authors.

You may use, copy, change and share everything here, also commercially, under the
[GNU General Public License](LICENSE), version 3 or any later version. If you share a changed version, keep the same
licence, say what you changed and give access to the source. There is no warranty.

These parts come from others:

- `js/optim.js` and `js/bravais.js` are parts of ASE rewritten in JavaScript: the optimisers, and the lattices with their
  special points. ASE has the licence LGPL 2.1 or later, which allows the GPL for such versions.
- `vendor/katex/` is KaTeX and keeps its MIT licence. Its style sheet names only the WOFF2 fonts, the rest is unchanged.
- The typeface IBM Plex is loaded from Google Fonts. It has the SIL Open Font License.
- The scripts import GPAW, which has the licence GPL 3.0 or later.

## Tests

    node --test tests/*.test.mjs

checks the geometry, the lattice library against ASE, the k-meshes against GPAW, the exchange formulas against Libxc,
the optimisers step by step against ASE, the three kinds of basis, the generated scripts, the Python reader, the zip
file and every answer in the levels.

    node tests/make_scripts.mjs /tmp/scripts quick
    tests/run_scripts.sh /tmp/scripts/25

runs the generated scripts with small settings. They pass in GPAW 25.7.0 with ASE 3.26.0 and in GPAW 26.11.0 with
ASE 3.30.0.
