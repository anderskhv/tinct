#!/bin/bash
# usage: ./run.sh <photo id>   (photos/<id>.jpg, geom/<id>.json) -> comp/<id>.jpg
set -e; id=$1; mkdir -p comp tx
read FW FH < <(python3 -I -c "
import json,numpy as np
g=json.load(open('geom/$id.json')); R=.16; S=1-R+R*np.pi/2
w=np.mean([abs(np.polyval(g['spine'],700)-np.polyval(g['outer'][s],700)) for s in 'LR'])
t=np.mean([np.mean(g[s]['top'][1]) for s in 'LR']); b=np.mean([np.mean(g[s]['bottom'][1]) for s in 'LR'])
k=1.5; print(round(w*S*k), round((b-t)*k))")
python3 -I textpages.py $FW $FH tx/$id.html
node text.cjs tx/$id.html tx/$id.png $((FW*2)) $FH
python3 -I warp.py photos/$id.jpg geom/$id.json tx/$id.png tx/$id.json comp/$id.jpg
