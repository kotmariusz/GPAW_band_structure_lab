#!/bin/bash
# render.sh [quality] : render every film into ../media (m = 720p, h = 1080p), with a GIF for the README in gif/
#   ONLY="mesh force" ./render.sh h     renders two of them
# Needs Manim Community (https://docs.manim.community), LaTeX and ffmpeg.
cd "$(dirname "$0")"
Q=${1:-m}; OUT=${OUT:-../media}; TMP=${TMP_MEDIA:-/tmp/band-structure-films}; MANIM=${MANIM:-manim}
declare -A FILM=([zone]=BrillouinZone [folding]=BandFolding [path]=WalkThePath [scf]=SelfConsistency [mesh]=MeshAndK [ladder]=Functionals [force]=ForcesAndPressure [waves]=OneZoneIsEnough [crossing]=CrossOrAvoid [pressure]=CellUnderPressure [bases]=ThreeWaysToStore [downhill]=WalkDownhill)
declare -A POSTER=([zone]=0.6 [folding]=0.75 [path]=0.8 [scf]=0.97 [mesh]=0.45 [ladder]=0.97 [force]=0.9 [waves]=0.53 [crossing]=0.86 [pressure]=0.5 [bases]=0.41 [downhill]=0.464)
mkdir -p "$OUT" gif
for id in ${ONLY:-zone folding path scf mesh ladder force waves crossing pressure bases downhill}; do
  "$MANIM" -q"$Q" -v WARNING --progress_bar none --media_dir "$TMP" scenes.py "${FILM[$id]}" || exit 1
  f=$(ls -t "$TMP"/videos/scenes/*/"${FILM[$id]}".mp4 | head -1)
  ffmpeg -v error -y -i "$f" -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$OUT/$id.mp4"
  t=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | awk -v p="${POSTER[$id]}" '{print $1*p}')
  ffmpeg -v error -y -ss "$t" -i "$f" -frames:v 1 -q:v 4 "$OUT/$id.jpg"
  ffmpeg -v error -y -i "$f" -vf "fps=10,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" "gif/$id.gif"
  echo "$id  $(du -k "$OUT/$id.mp4" | cut -f1) kB"
done
