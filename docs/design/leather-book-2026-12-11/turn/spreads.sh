#!/bin/bash
# Lays out consecutive spreads from rows.json on the navy photo: sp1.jpg, sp2.jpg, sp3.jpg
set -e; mkdir -p tx
read FW FH < <(python3 -I -c "
import json,numpy as np
g=json.load(open('../flat/geom/navy-2.json')); R=.05; S=1-R+R*np.pi/2
w=np.mean([abs(np.polyval(g['spine'],700)-np.polyval(g['outer'][s],700)) for s in 'LR'])
t=np.mean([np.mean(g[s]['top'][1]) for s in 'LR']); b=np.mean([np.mean(g[s]['bottom'][1]) for s in 'LR'])
k=1.5; print(round(w*S*k), round((b-t)*k))")
start=0; f=15
for n in 1 2 3; do
  python3 -I textpages2.py $FW $FH tx/sp$n.html rows2.json $start $f $((f+1))
  node text2.cjs tx/sp$n.html tx/sp$n.png $((FW*2)) $FH tx/sp$n.count
  python3 -I ../flat/warp.py ../flat/photos/navy-2.jpg ../flat/geom/navy-2.json tx/sp$n.png tx/sp$n.json sp$n.jpg
  start=$((start + $(cat tx/sp$n.count))); f=$((f+2)); echo "spread $n ends before row $start"
done
