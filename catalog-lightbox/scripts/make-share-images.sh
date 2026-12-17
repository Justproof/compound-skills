#!/usr/bin/env bash
# Link-preview pictures for the catalog lightbox: one 1200x630 JPG per item photo, plus a default.
# Each photo is centred on a blurred, softened copy of itself, so tall and wide photos both fill the frame.
#
# Usage: make-share-images.sh <photo dir> <out dir> [slug slug slug for the default]
#   make-share-images.sh public/images/items public/images/og laptop ipad monitor
# Needs ImageMagick 7 (magick). Skips the -480 copies. Safe to re-run: it overwrites.
set -euo pipefail

photos=${1:?photo dir, e.g. public/images/items}
out=${2:?output dir, e.g. public/images/og}
shift 2
mkdir -p "$out"

for f in "$photos"/*.webp; do
  case $f in *-480.webp) continue ;; esac
  slug=$(basename "$f" .webp)
  magick "$f" -resize 1200x630^ -gravity center -extent 1200x630 -blur 0x30 -modulate 105,85 \
    \( "$f" -resize x630 \) -gravity center -composite -strip -quality 80 "$out/$slug.jpg"
  echo "$out/$slug.jpg"
done

# The default: up to three items side by side on white. Without slugs, the first three photos.
if [ $# -eq 0 ]; then
  set -- $(for f in "$photos"/*.webp; do case $f in *-480.webp) ;; *) basename "$f" .webp ;; esac; done | head -3)
fi
tiles=()
for slug in "$@"; do tiles+=( \( "$photos/$slug.webp" -resize 400x300 \) ); done
magick "${tiles[@]}" +append -background white -gravity center -extent 1200x630 -strip -quality 80 "$out/default.jpg"
echo "$out/default.jpg"
