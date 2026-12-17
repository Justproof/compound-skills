#!/usr/bin/env bash
# Turn any source picture into the two item photos the lightbox expects: {slug}.webp (1200x900, 4:3) and {slug}-480.webp.
# A picture of another shape is centred on a blurred copy of itself instead of being cropped.
#
# Usage: make-item-photo.sh <source image> <photo dir> <slug>
set -euo pipefail

src=${1:?source image}
dir=${2:?photo dir, e.g. public/images/items}
slug=${3:?item slug}
mkdir -p "$dir"

magick "$src" -resize 1200x900^ -gravity center -extent 1200x900 -blur 0x24 -modulate 105,80 \
  \( "$src" -resize 1200x900 \) -gravity center -composite -strip -quality 82 "$dir/$slug.webp"
magick "$dir/$slug.webp" -resize 480x -quality 80 "$dir/$slug-480.webp"
echo "$dir/$slug.webp"
echo "$dir/$slug-480.webp"
