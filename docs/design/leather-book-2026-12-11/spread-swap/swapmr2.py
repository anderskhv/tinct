# Margin reader in the round 3/4 style: the light room becomes the photographed dark slate cloth, the sheet keeps
# the photographed paper and the screenshot's spine shade and now runs off the bottom of the window (the scroll
# continues), the oxblood board gains leather grain and runs the full height, the sheet casts a soft shadow on the
# cloth, and the header is re-set light on dark at the same positions. Page content is the screenshot's own.
# Usage: python3 swapmr2.py <screenshot> <paper.jpg> <leather.jpg> <cloth.jpg> <out.png>
import sys
import cv2, numpy as np
from chrome import relight
shot, paperf, leatherf, clothf, out = sys.argv[1:6]
S = cv2.imread(shot).astype(np.float32) / 255.
H, W = S.shape[:2]
BX0, BX1, BY0, BY1 = 164, 175, 146, 155
SX1 = 1747
FADE_END = 1490
room = np.median(S[60:100, 1900:2300].reshape(-1, 3), 0)
# --- page content as a multiply layer (same separable model as swapmr.py)
sheet = S[BY1:, BX1:SX1]
col = np.percentile(sheet[:1280], 95, axis=0)
paper = np.median(col[600:], 0)
shade = col / paper
row = np.percentile(S[BY1:, 600:1700], 95, axis=1)
a = np.clip((row - room) / (paper - room), 0, 1).mean(1)
model = room * (1 - a[:, None, None]) + paper * shade[None] * a[:, None, None]
ratio = np.clip(sheet / np.maximum(model, 1e-3), 0, 1)
ratio = np.where(ratio > .975, 1, ratio)
# --- cloth room, scaled to cover, with the photo's soft light from the upper left
C = cv2.imread(clothf).astype(np.float32) / 255.
k = max(W / C.shape[1], H / C.shape[0]); C = cv2.resize(C, (int(np.ceil(C.shape[1] * k)), int(np.ceil(C.shape[0] * k))), interpolation=cv2.INTER_AREA)[:H, :W]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
C = C * (1.12 - .22 * np.clip((xx / W + yy / H) / 2, 0, 1))[..., None]
# soft shadow of the book (board + sheet) on the cloth
m = np.zeros((H + 200, W + 200), np.float32); m[BY0 + 100 + 10:, BX0 + 100 + 6:SX1 + 100 + 6] = 1
m = cv2.GaussianBlur(m, (0, 0), 16)[100:H + 100, 100:W + 100]
O = C * (1 - .6 * m[..., None])
# --- paper: photographed, spine shade kept, runs to the bottom edge
T = cv2.imread(paperf).astype(np.float32) / 255.
T = cv2.resize(T, (SX1 - BX1, int(T.shape[0] * (SX1 - BX1) / T.shape[1])), interpolation=cv2.INTER_AREA)
reps = int(np.ceil(sheet.shape[0] / T.shape[0])); T = np.vstack([T] * reps)[:sheet.shape[0]]
O[BY1:, BX1:SX1] = T * shade[None] * ratio
# fore-edge: a hairline of page stack on the right
for i, f in enumerate((.86, .93, .97)):
    O[BY1:, SX1 - 3 + i] *= f
# --- oxblood board: the screenshot's own colour, full height, leather grain, light from the upper left
bc = np.median(S[300:1200, BX0 + 2:BX1 - 2].reshape(-1, 3), 0)
Lt = cv2.imread(leatherf).astype(np.float32)
Lt = cv2.resize(Lt, (560, 560), interpolation=cv2.INTER_AREA)
g = cv2.cvtColor(Lt.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32); g = g / g.mean(); g = 1 + (g - 1) * .6
tile = np.tile(g, (H // 560 + 1, W // 560 + 1))[:H, :W]
bm = np.zeros((H, W), np.float32); bm[BY0:, BX0:BX1] = 1; bm[BY0:BY1, BX0:SX1] = 1
board = bc * tile[..., None]
board[BY0:BY0 + 2] *= 1.25; board[:, BX0:BX0 + 2] *= 1.2           # lit outer edges
O = O * (1 - bm[..., None]) + board * bm[..., None]
# --- header re-set light on dark
O = relight(S, O, [(0, 0, W, 100)])
cv2.imwrite(out, np.clip(O * 255 + .5, 0, 255).astype(np.uint8))
print('board', (bc * 255).round(1), 'paper', (paper * 255).round(1))
