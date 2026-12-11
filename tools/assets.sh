#!/usr/bin/env bash
# v2 asset pipeline — derives every image/video the redesigned site imports.
# Sources are the local originals in media-originals/ (gitignored, never deployed) and
# the brand art in media-originals/old-site-assets/brand/.
#
# PEOPLE PHOTOS: the only source is media-originals/pairs/ — the set the owner re-processed
# and said he can share (2026-12-05: "use those instead of the old"). Each photo is two files:
#   NN_<source>_<style>_1-original.jpg   the photo as taken in the hall  (4000x6000)
#   NN_<source>_<style>_2-final.jpg      the SARAB portrait              (2160x3240)
# NN is the id used everywhere in v2 (src/data/media.js). The two states are in perfect
# register (measured), so one crop keeps the people in place for the wipe.
# Do not add faces from anywhere else without the owner's say-so (docs/08-REDESIGN-V2.md).
#
# Run from the repo root:  bash tools/assets.sh
set -euo pipefail

SRC=media-originals/pairs
OUT=src/assets

# Before/after pairs the page plays (hero + manifesto prints + proof) — keep in step with
# HERO_PAIRS / DUO_PAIR / PAIRS in src/data/media.js.
PAIRS="12 16 08 43  04  37 23 45 28 14 09 41 27 35"

mkdir -p "$OUT/pairs" "$OUT/afters" "$OUT/film"
# Start clean, so no photo outside the shareable set can stay behind in the build.
rm -f "$OUT"/pairs/*.webp "$OUT"/afters/*.webp

one() { # one <id> <1-original|2-final>  → the single matching source file
  local f=( "$SRC/$1"_*_"$2".jpg )
  [ -f "${f[0]}" ] && [ "${#f[@]}" -eq 1 ] || { echo "expected exactly one $2 for id $1" >&2; exit 1; }
  printf '%s' "${f[0]}"
}

for id in $PAIRS; do
  for pair in before:1-original after:2-final; do
    which="${pair%%:*}"; in="$(one "$id" "${pair##*:}")"
    magick "$in" -auto-orient -resize 1080x1620^ -gravity center -extent 1080x1620 -strip \
      -quality 82 -define webp:method=6 "$OUT/pairs/$id-$which.webp"
    magick "$in" -auto-orient -resize 640x960^ -gravity center -extent 640x960 -strip \
      -quality 78 -define webp:method=6 "$OUT/pairs/$id-$which-sm.webp"
  done
done

# Portraits for the style wall — every final in the folder: a tile (720) and a large one
# for the lightbox (1200), which is only downloaded when a visitor opens that portrait.
for in in "$SRC"/*_2-final.jpg; do
  id="$(basename "$in" | cut -c1-2)"
  magick "$in" -auto-orient -resize 720x1080^ -gravity center -extent 720x1080 -strip \
    -quality 78 -define webp:method=6 "$OUT/afters/$id.webp"
  magick "$in" -auto-orient -resize 1200x1800^ -gravity center -extent 1200x1800 -strip \
    -quality 82 -define webp:method=6 "$OUT/afters/$id-lg.webp"
done

# Film — the three reels already live, re-encoded light for phones (muted, faststart).
# The booth reel opens with a collage building on black and ends on letterboxed stills;
# only its live-footage middle (4.9s → 15.1s) is used, so the clip never shows a black panel.
for f in lv_0_20260522135817:booth printed-1:wall printed-2:print; do
  src="media-originals/reels-src/${f%%:*}.mp4"; name="${f##*:}"
  cut=(); [ "$name" = booth ] && cut=(-ss 4.9 -t 10.2)
  ffmpeg -v error -y "${cut[@]}" -i "$src" -an -vf "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,format=yuv420p" \
    -c:v libx264 -preset slow -crf 27 -profile:v high -movflags +faststart "$OUT/film/$name.mp4"
done
# Posters (frame chosen per clip so nothing opens on black).
ffmpeg -v error -y -ss 2.1 -i "$OUT/film/booth.mp4" -frames:v 1 -update 1 -pix_fmt yuvj420p "$OUT/film/booth.jpg"
ffmpeg -v error -y -ss 3   -i "$OUT/film/wall.mp4"  -frames:v 1 -update 1 -pix_fmt yuvj420p "$OUT/film/wall.jpg"
ffmpeg -v error -y -ss 0.4 -i "$OUT/film/print.mp4" -frames:v 1 -update 1 -pix_fmt yuvj420p "$OUT/film/print.jpg"
for n in booth wall print; do
  magick "$OUT/film/$n.jpg" -strip -quality 74 -define webp:method=6 "$OUT/film/$n.webp" && rm "$OUT/film/$n.jpg"
done
# The booth set up in a hall (still).
magick media-originals/booth-setup/20260520_214731.jpg -auto-orient -resize 900x1350^ -gravity center \
  -extent 900x1350 -strip -quality 78 -define webp:method=6 "$OUT/film/setup.webp"

# Client messages ("In their words") — bubbles lifted from the owner's WhatsApp screenshots.
# Its own tool, with its own privacy rule: read tools/words.py before adding a screenshot.
python3 -I tools/words.py

du -sh "$OUT"/*
