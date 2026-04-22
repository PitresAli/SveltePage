
# Function to process video (forward or reverse)
function process_video {
  local output_file=$1
  local reverse_flag=$2

  if [ "$reverse_flag" == "true" ]; then
    echo "Generating reverse transparent video: $output_file"
    ffmpeg -y -f image2 -framerate 24 -i CDVideoSeq1/%04d.png \
      -vf "reverse,scale=864:864,gblur=sigma=0.5" \
      -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 \
      "$output_file"
  else
    echo "Generating forward transparent video: $output_file"
    ffmpeg -y -f image2 -framerate 24 -i CDVideoSeq1/%04d.png \
      -vf "scale=864:864,gblur=sigma=0.5" \
      -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 \
      "$output_file"
  fi
}

# Run processing
process_video "0001-0150-trans-opt.webm" "false"
process_video "0001-0150-r-trans-opt.webm" "true"
