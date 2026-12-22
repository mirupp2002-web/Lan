#!/bin/bash
# Zusammenbau des fertigen Videos (Teile -> Master -> 2-Pass-Webversion -> mit Ton).
# Aufruf: tools/assemble.sh TEILE_ORDNER TON.wav AUSGABE.mp4 [Videobitrate, Standard 3300k]
# Die Teile entstehen mit: node tools/render.js c_NN.mp4 30 --from A --to B --w 1920 --h 1080 --msaa 4  (oder alle mit tools/renderall.sh)
# Wichtig: Cloudflare Workers erlaubt höchstens 25 MiB je Datei -> Ergebnis ca. 19 MB bei 3300k.
set -e
CH=$(realpath "$1"); WAV=$2; OUT=$3; BR=${4:-3300k}
TMP=$(mktemp -d)
ls "$CH"/c_*.mp4 | sort | sed "s#^#file '#;s#\$#'#" > "$TMP/concat.txt"
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i "$TMP/concat.txt" -c copy "$TMP/master.mp4"
VF="hqdn3d=2:1.5:5:5"
X264="-c:v libx264 -preset slow -profile:v high -level 4.1 -pix_fmt yuv420p -b:v $BR -maxrate 6500k -bufsize 10000k -x264-params keyint=90:min-keyint=30:aq-mode=3"
ffmpeg -hide_banner -loglevel error -y -i "$TMP/master.mp4" -vf $VF $X264 -pass 1 -passlogfile "$TMP/x264" -an -f null /dev/null
ffmpeg -hide_banner -loglevel error -y -i "$TMP/master.mp4" -vf $VF $X264 -pass 2 -passlogfile "$TMP/x264" -an "$TMP/video.mp4"
ffmpeg -hide_banner -loglevel error -y -i "$TMP/video.mp4" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -ar 44100 -shortest -movflags +faststart "$OUT"
rm -rf "$TMP"
ls -la "$OUT"
