#!/bin/bash
# Prints consecutive single pages onto one photo. Usage: ./page.sh <photo id> <chars per line> <edition 0|1> <pages> [first folio]
# photos/<id>.jpg + geom/<id>.json -> comp/<id>-p<n>.jpg
set -e; id=$1; cpl=$2; ed=$3; np=$4; f=${5:-15}; mkdir -p comp tx
read FW FH < <(python3 -I -c "
import json,numpy as np
g=json.load(open('geom/$id.json')); R=.05; S=1-R+R*np.pi/2; H=g['size'][1]
w=abs(np.polyval(g['spine'],H/2)-np.polyval(g['outer']['R'],H/2))
t=np.mean(g['R']['top'][1]); b=np.mean(g['R']['bottom'][1])
k=1.5; print(round(w*S*k), round((b-t)*k))")
start=0
for n in $(seq 1 $np); do
  python3 -I textpage1.py $FW $FH tx/$id-p$n.html rows2.json $start $f $cpl $ed
  node text1.cjs tx/$id-p$n.html tx/$id-p$n.png $FW $FH tx/$id-p$n.count
  python3 -I warp1.py photos/$id.jpg geom/$id.json tx/$id-p$n.png tx/$id-p$n.json comp/$id-p$n.jpg
  start=$((start + $(cat tx/$id-p$n.count))); f=$((f+1))
done
