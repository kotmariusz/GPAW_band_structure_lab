#!/bin/bash
# Run the scripts that the app writes, with the GPAW of this environment.
#   node tests/make_scripts.mjs /tmp/scripts quick
#   tests/run_scripts.sh /tmp/scripts/25 [material ...]
# "quick" makes small settings that only show that a script runs. Use the folder 26 for GPAW 26.7 or newer.
# Each material has its plane-wave scripts at the top, and the ones for a grid and for orbitals in fd/ and lcao/.
export OMP_NUM_THREADS=1 MPLBACKEND=Agg
cd "$1" || exit 1; shift
[ $# -gt 0 ] || set -- *
for m in "$@"; do
  for d in "$m" "$m/fd" "$m/lcao"; do
    for k in gs bands convergence relax hse06; do
      f=${m}_$k.py
      [ -f "$d/$f" ] || continue
      if (cd "$d" && python "$f" > "$k.out" 2> "$k.err"); then echo "ok    $d/$f"; else echo "FAIL  $d/$f, see $d/$k.err"; fi
    done
  done
done
