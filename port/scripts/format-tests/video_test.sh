set -e
SRC=/home/user/ballerburg/extracted_out/port/videos/DickeLuise.webm
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $SRC); echo "duration $dur"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt -of csv=p=0 $SRC
for spec in "vp9-crf32:libvpx-vp9:-crf 32 -b:v 0 -row-mt 1 -cpu-used 2" "vp9-crf40:libvpx-vp9:-crf 40 -b:v 0 -row-mt 1 -cpu-used 2" "av1-svt-crf40:libsvtav1:-crf 40 -preset 6" "av1-svt-crf50:libsvtav1:-crf 50 -preset 6"; do
  name=${spec%%:*}; rest=${spec#*:}; enc=${rest%%:*}; args=${rest#*:}
  s=$(date +%s.%N); ffmpeg -v error -y -i $SRC -c:v $enc $args -an /tmp/fmt/v-$name.webm; e=$(date +%s.%N)
  bytes=$(stat -c %s /tmp/fmt/v-$name.webm)
  psnr=$(ffmpeg -v info -i /tmp/fmt/v-$name.webm -i $SRC -lavfi "[0:v][1:v]psnr" -f null - 2>&1 | grep -o "average:[0-9.inf]*" | tail -1)
  ssim=$(ffmpeg -v info -i /tmp/fmt/v-$name.webm -i $SRC -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o "All:[0-9.]*" | tail -1)
  dec=$( { /usr/bin/time -f %e ffmpeg -v error -i /tmp/fmt/v-$name.webm -f null - ; } 2>&1 | tail -1)
  echo "$name bytes=$bytes encode_s=$(echo "$e-$s"|bc) $psnr $ssim decode_s=$dec"
done
echo "source bytes $(stat -c %s $SRC)"
