#!/bin/bash
# Rendert das ganze Video in Teilen (4 parallel): tools/renderall.sh ORDNER
O=$1; mkdir -p "$O"; N=16; DUR=46
for i in $(seq 0 $((N-1))); do a=$(python3 -c "print(round($i*$DUR/$N*30)/30)"); b=$(python3 -c "print(round(($i+1)*$DUR/$N*30)/30)"); echo "$(printf %02d $i) $a $b"; done |
  xargs -P 4 -L 1 sh -c 'node tools/render.js '"$O"'/c_$0.mp4 30 --from $1 --to $2 --w 1920 --h 1080 --msaa 4 > '"$O"'/$0.log 2>&1'
