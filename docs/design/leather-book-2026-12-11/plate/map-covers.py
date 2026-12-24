# Maps every book to the nearest of the six calibrated leathers (Anders, 15 Dec 2026: "closest").
# Distance is CIELAB with lightness at half weight: a book's cloth colour is about its hue, and the six leathers are
# all dark, so a lighter brown cloth should still land on Cognac rather than on Black.
# Usage: python3 map-covers.py ../../reader-redesign/build/data/cloth/cloth.json  → writes cover-map.json
import sys, json
import numpy as np, cv2
cloth = json.load(open(sys.argv[1]))['books']
covers = json.load(open('covers.json'))['covers']
def lab(hexes):
    px = np.array([[[int(h[i:i + 2], 16) for i in (5, 3, 1)] for h in hexes]], np.uint8)       # BGR
    return cv2.cvtColor(px.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)[0]
def mix(a, b): return '#' + ''.join('%02x' % round((int(a[i:i + 2], 16) + int(b[i:i + 2], 16)) / 2) for i in (1, 3, 5))
C = lab([mix(c['top'], c['bottom']) for c in covers])
ids = sorted(cloth)
B = lab([mix(cloth[i]['top'], cloth[i]['bottom']) for i in ids])
W = np.array([.5, 1, 1])
d = (((B[:, None, :] - C[None, :, :]) * W) ** 2).sum(2)
pick = d.argmin(1)
out = {'about': 'Each book id -> the nearest of the six leathers in covers.json (CIELAB, lightness at half weight). Rebuild with map-covers.py when books are added.',
       'books': {i: covers[k]['id'] for i, k in zip(ids, pick)}}
json.dump(out, open('cover-map.json', 'w'), indent=1)
from collections import Counter
print(len(ids), 'books:', dict(Counter(out['books'].values())))
