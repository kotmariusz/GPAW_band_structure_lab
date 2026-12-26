#!/bin/bash
# Recompute every number in the app, then write ../data. Several hours on four cores.
#   ./run_all.sh [processes]
# Needs GPAW 26.7 or newer (HSE06 on a k-path) and the DFT-D3 package (pip install dftd3).
cd "$(dirname "$0")" || exit 1
N=${1:-4}
export OMP_NUM_THREADS=1
export PYTHONPATH=.                              # "gpaw python" does not look for materials.py here by itself
run() { echo "== $*"; mpiexec -n "$N" gpaw python "$@"; }
one() { echo "== $*"; python "$@"; }              # small runs on one core

for m in graphene hbn mos2 mos2bulk si gaas al na cscl; do
  run bands.py $m PBE
  run bands.py $m LDA
done
for m in graphene hbn mos2 si gaas cscl; do run hse.py $m; done
for m in mos2 gaas; do run soc.py $m; done

# convergence tests
run conv_graphene.py 0.01 gamma 4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,20,21,24,30
run conv_mos2.py ecut 300-6-2 350-6-2 400-6-2 500-6-2 600-6-2 700-6-2 800-6-2
run conv_mos2.py k 500-3-1 500-6-1 500-6-2 500-9-2 500-12-3 500-15-4
run conv_si.py 150,200,250,300,350,400,500,600,800 2,3,4,6,8,10,12
run conv_c.py 250,300,350,400,450,500,600,700,800,900
for m in si gaas al graphene; do run eos.py $m; done

# meshes with and without special points
one conv_mesh.py graphene nogamma 4,5,6,7,8,9,10,11,12,13,14,15,16,17,18
one conv_mesh.py graphene K 4,5,7,8,10,11,13,14,16,17
one conv_mesh.py si nogamma 2,3,4,5,6,7,8,10,12
one conv_mesh.py si gamma 2,3,4,5,6,7,8,10,12

# bulk MoS2 under pressure
run pressure.py 600
run pressure.py 400 0,1
run pressure_bands.py 0,1,2,3,4,6,8,10,12.5,15,20

# bands that cross or avoid each other
one crossing.py graphene 0,0.1,0.2,0.3
one crossing.py hbn 0

# functionals. TB09 is left out for the MoS2 layer: it has no meaning where there is empty space
one xc_curves.py si
one xc_curves.py mos2 11.4,11.8,12.1,12.4,12.8,13.4,14.2,15.6,18.0,22.0
one xc_gaps.py si self
one xc_gaps.py gaas self
one xc_gaps.py mos2 self LDA,PBE,TPSS,SCAN,r2SCAN
one xc_gaps.py si hybrid 12
one xc_gaps.py gaas hybrid 8
one xc_gaps.py mos2 hybrid 12
for m in "si 12" "gaas 8" "mos2 12"; do one gllb.py $m; done
one places.py
run nio_u.py 0,2,4,6

# the three modes of GPAW. The basis sets above dzp have to be made first
mkdir -p basis
(cd basis && for t in dz tzp tzdp qztp; do gpaw basis --type $t --search Si.PBE; done)
for m in graphene si mos2; do for k in pw fd dzp sz; do run modes_bands.py $m $k; done; done
for k in pw fd lcao; do run modes_conv.py $k; done
run modes_egg.py
for k in pw fd lcao; do for n in 8 16 32 64 128; do run modes_scale.py $k $n; done; done
run modes_scale.py lcao 216
run modes_relax.py
run modes_ghost.py
# the scripts of Explore for all crystals in all three modes, and h-BN once more with a higher cutoff
node ../tests/make_scripts.mjs scripts
for m in graphene hbn mos2 mos2bulk si gaas al na cscl; do for k in . fd lcao; do
  for s in gs bands; do (cd "scripts/26/$m/$k" && run "${m}_$s.py"); done; done; done
(cd scripts/26/hbn && mkdir -p pw900 && cp hbn_bands.py pw900 && sed 's/PW(500)/PW(900)/' hbn_gs.py > pw900/hbn_gs.py
 cd pw900 && run hbn_gs.py && run hbn_bands.py)
python modes_compare.py scripts/26
one lcao_orbitals.py

# optimisers
for o in BFGS LBFGS BFGSLineSearch GPMin GoodOldQuasiNewton FIRE; do run optim_run.py si $o; done
for o in BFGS LBFGS BFGSLineSearch GPMin; do run optim_run.py mos2 $o; done
run optim_surface.py
run optim_forces.py

# data for the films
run film_silicon.py
run film_diamond.py 250
run film_diamond.py 700

python make_data.py
