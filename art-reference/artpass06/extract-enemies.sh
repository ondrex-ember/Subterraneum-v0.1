#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
atlas=art-reference/artpass06/nocturna-enemy-atlas.png
for spec in 'smuggler 0 520 336 390 75' 'wolf 520 405 378 264 68' 'wraith 925 611 336 390 64'; do
 read -r name offset height w h pct <<< "$spec"
 for i in 0 1; do
  pose=idle; [[ $i = 1 ]] && pose=attack
  magick "$atlas" -crop "512x${height}+$((i*512))+${offset}" +repage -channel A -threshold 43% +channel -trim +repage "$work/frame.png"
  magick "$work/frame.png" -filter point -resize "${pct}%" -background none -gravity south -extent "${w}x$((h-6))" -gravity north -extent "${w}x${h}" PNG32:"src/assets/subterraneum/characters/$name-$pose.png"
 done
done
