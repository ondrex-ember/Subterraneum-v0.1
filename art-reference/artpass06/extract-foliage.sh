#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
atlas=art-reference/artpass06/nocturna-foliage-atlas.png
names=(oak hornbeam thorn bramble fern meadow)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# Turn the generated semitransparent matte into a crisp alpha-testable sprite sheet.
magick "$atlas" -channel A -fx 'u.a>0.87 && ((u.r+u.g+u.b)/3<0.66 || max(max(u.r,u.g),u.b)-min(min(u.r,u.g),u.b)>0.14)?1:0' +channel "$work/sheet.png"
for i in "${!names[@]}"; do
 name=${names[$i]}
 magick "$work/sheet.png" -crop "512x512+$((i%3*512))+$((i/3*512))" +repage -trim +repage -filter point -resize '330x330>' -bordercolor none -border 3 PNG32:"src/assets/subterraneum/environment/foliage-$name.png"
done
