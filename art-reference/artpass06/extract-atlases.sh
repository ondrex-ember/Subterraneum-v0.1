#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
m="src/assets/subterraneum/materials"
e="src/assets/subterraneum/environment"
slice(){
  local atlas="$1" col="$2" row="$3" out="$4"
  convert "$atlas" -crop "506x506+$((col*512+3))+$((row*512+3))" +repage -filter point -resize 256x256! PNG24:"$out"
}
st="art-reference/artpass06/nocturna-stone-atlas.png"
cr="art-reference/artpass06/nocturna-crypt-atlas.png"
slice "$st" 0 0 "$m/wall-ashlar.png"
slice "$st" 1 0 "$m/wall-damp.png"
slice "$st" 2 0 "$m/flagstones.png"
slice "$st" 0 1 "$m/vault-masonry.png"
slice "$st" 1 1 "$m/limestone-carved.png"
slice "$st" 2 1 "$m/oak-old.png"
slice "$cr" 0 0 "$e/crypt-wall.png"
slice "$cr" 1 0 "$e/crypt-floor.png"
slice "$cr" 2 0 "$e/crypt-vault.png"
slice "$cr" 0 1 "$e/crypt-water.png"
slice "$cr" 1 1 "$e/crypt-gas.png"
slice "$cr" 2 1 "$e/crypt-iron.png"
# Reuse original new stone palette for exterior low monastery walls and paving.
slice "$st" 1 0 "$e/grove-wall.png"
slice "$st" 2 0 "$e/grove-path.png"
slice "$st" 1 1 "$e/grove-coping.png"
