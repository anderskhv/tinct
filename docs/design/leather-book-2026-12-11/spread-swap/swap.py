# Replaces only the book in a screenshot of the spread with the photographed navy book (round 3, navy-2), and prints
# the screenshot's own page content (text, running heads, folios, margin numbers, underlines) into the photographed
# paper. Everything outside the book's outline, and every mark's position on the page, stays as in the screenshot.
# Usage: python3 -I swap.py <screenshot.png> <navy-2.jpg> <out.png>
import sys
import cv2, numpy as np
shot, photo, out = sys.argv[1:4]
S = cv2.imread(shot).astype(np.float32) / 255.
P = cv2.GaussianBlur(cv2.imread(photo).astype(np.float32) / 255., (0, 0), .8)   # pre-filter: the photo shrinks to ~0.59
H, W = S.shape[:2]

# the screenshot's book (measured): cover outline, page block, spine
BOOK = (53, 79, 1396, 858)                 # x0, y0, x1, y1 of the cover, inclusive
S_SPINE, S_LP, S_TOP, S_BOT = 720, 63, 89, 843
# the photo (measured on navy-2): spine, left page edge, top and bottom of the page block, a point in the right cover
P_SPINE, P_LP, P_TOP, P_BOT, P_RCOVER = 1407, 276, 92, 1460, 2545
S_RCOVER = 1395
sxL = (S_SPINE - S_LP) / (P_SPINE - P_LP); sxR = (S_RCOVER - S_SPINE) / (P_RCOVER - P_SPINE); sy = (S_BOT - S_TOP) / (P_BOT - P_TOP)
xs = np.arange(W, dtype=np.float32); ys = np.arange(H, dtype=np.float32)
px = np.where(xs < S_SPINE, P_SPINE + (xs - S_SPINE) / sxL, P_SPINE + (xs - S_SPINE) / sxR)
py = P_TOP + (ys - S_TOP) / sy
mx, my = np.meshgrid(px, py)
book = cv2.remap(P, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

# the outline: the screenshot's cover rectangle with its small rounded corners, anti-aliased
m = np.zeros((H * 4, W * 4), np.uint8)
x0, y0, x1, y1 = [v * 4 for v in BOOK]
cv2.rectangle(m, (x0 + 12, y0), (x1 - 12 + 3, y1 + 3), 255, -1); cv2.rectangle(m, (x0, y0 + 12), (x1 + 3, y1 - 12 + 3), 255, -1)
for cx, cy in ((x0 + 12, y0 + 12), (x1 - 9, y0 + 12), (x0 + 12, y1 - 9), (x1 - 9, y1 - 9)): cv2.circle(m, (cx, cy), 12, 255, -1)
mask = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255.

# the page content as a multiply layer: screenshot / its own paper (text removed by a max filter, then smoothed)
paper = cv2.GaussianBlur(cv2.dilate(S, np.ones((9, 9), np.uint8)), (0, 0), 3)
ratio = np.clip(S / np.maximum(paper, 1e-3), 0, 1)
ratio = np.where(ratio > .975, 1, ratio)                    # flat paper and its gradients carry nothing over
area = np.zeros((H, W), np.float32)
area[100:836, 100:704] = 1; area[100:836, 738:1352] = 1     # the type area of each page (keeps the gutter and edges out)
ratio = 1 - (1 - ratio) * area[..., None]

outp = S * (1 - mask) + book * mask
outp = outp * ratio
cv2.imwrite(out, np.clip(outp * 255 + .5, 0, 255).astype(np.uint8))
print('wrote', out, 'scales', round(sxL, 4), round(sxR, 4), round(sy, 4))
