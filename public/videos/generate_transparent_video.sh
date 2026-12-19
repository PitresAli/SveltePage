#!/usr/bin/env bash
set -euo pipefail

SEQ_DIR="${1:-CDVideoSeq1}"
PREFIX="${2:-0001-0150-trans-opt}"
FRAMERATE="${3:-24}"
SCALE="${4:-864:864}"

if [[ ! -d "$SEQ_DIR" ]]; then
  echo "Sequence directory '$SEQ_DIR' not found."
  exit 1
fi

INPUT_PATTERN="$SEQ_DIR/%04d.png"

echo "Generating cover videos from: $INPUT_PATTERN"

echo "- Forward transparent WebM"
ffmpeg -y -f image2 -framerate "$FRAMERATE" -i "$INPUT_PATTERN" \
  -vf "scale=$SCALE,gblur=sigma=0.5" \
  -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 \
  "${PREFIX}.webm"

echo "- Reverse transparent WebM"
ffmpeg -y -f image2 -framerate "$FRAMERATE" -i "$INPUT_PATTERN" \
  -vf "reverse,scale=$SCALE,gblur=sigma=0.5" \
  -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 \
  "${PREFIX/-trans-opt/-r-trans-opt}.webm"

echo "- Forward MP4 fallback"
ffmpeg -y -f image2 -framerate "$FRAMERATE" -i "$INPUT_PATTERN" \
  -vf "scale=$SCALE,format=yuv420p" \
  -c:v libx264 -profile:v high -level 4.0 -movflags +faststart -crf 20 -preset medium \
  "${PREFIX}.mp4"

echo "- Reverse MP4 fallback"
ffmpeg -y -f image2 -framerate "$FRAMERATE" -i "$INPUT_PATTERN" \
  -vf "reverse,scale=$SCALE,format=yuv420p" \
  -c:v libx264 -profile:v high -level 4.0 -movflags +faststart -crf 20 -preset medium \
  "${PREFIX/-trans-opt/-r-trans-opt}.mp4"

echo "- Last frame image"
ffmpeg -y -f image2 -framerate "$FRAMERATE" -i "$INPUT_PATTERN" \
  -vf "select=eq(n\,149),scale=$SCALE" -vframes 1 "cover-lastframe-v2.png"

echo "Done."
