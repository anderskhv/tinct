# Margin reader: gives the screenshot's sheet the photographed materials and changes nothing else.
#  - paper: the photographed paper (round 6 texture, graded to the round 3 page colour) replaces the flat paper; the
#    screenshot's own shade along the spine and its fade into the room at the bottom are kept
#  - border: the screenshot's leather-coloured border keeps its colour (this book's binding colour) and gains the
#    grain of the photographed leather
#  - everything on the sheet (hint, heads, initial, text, verse numbers) is the screenshot's own, multiplied in
# Usage: python3 -I swapmr.py <screenshot> <paper.jpg> <leather.jpg> <out.png>
import sys
import cv2, numpy as np
shot, paperf, leatherf, out = sys.argv[1:5]
S = cv2.imread(shot).astype(np.float32) / 255.
H, W = S.shape[:2]
# measured on the screenshot (2419 x 1512): border, sheet, bottom fade
BX0, BX1, BY0, BY1 = 164, 175, 146, 155          # left border x [BX0,BX1), top border y [BY0,BY1)
SX1 = 1747                                       # sheet's right edge (exclusive)
FADE_END = 1490
room = np.median(S[60:100, 1900:2300].reshape(-1, 3), 0)
sheet = S[BY1:FADE_END, BX1:SX1]
# separable model of the bare sheet: column shade (spine) x row fade (into the room)
col = np.percentile(sheet[:1280], 95, axis=0)                  # per column, rows above the fade
paper = np.median(col[600:], 0)
shade = col / paper                                            # 1 on open paper, < 1 near the spine
row = np.percentile(S[BY1:FADE_END, 600:1700], 95, axis=1)     # per row
a = np.clip((row - room) / (paper - room), 0, 1).mean(1)       # 1 = sheet, 0 = room
model = room * (1 - a[:, None, None]) + paper * shade[None] * a[:, None, None]
ratio = np.clip(sheet / np.maximum(model, 1e-3), 0, 1)
ratio = np.where(ratio > .975, 1, ratio)
# new paper
T = cv2.imread(paperf).astype(np.float32) / 255.
T = cv2.resize(T, (SX1 - BX1, int(T.shape[0] * (SX1 - BX1) / T.shape[1])), interpolation=cv2.INTER_AREA)
reps = int(np.ceil(sheet.shape[0] / T.shape[0])); T = np.vstack([T] * reps)[:sheet.shape[0]]
newp = room * (1 - a[:, None, None]) + T * shade[None] * a[:, None, None]
O = S.copy()
O[BY1:FADE_END, BX1:SX1] = newp * ratio
# leather grain on the border, in the border's own colour
Lt = cv2.imread(leatherf).astype(np.float32)
Lt = cv2.resize(Lt, (560, 560), interpolation=cv2.INTER_AREA)
g = cv2.cvtColor(Lt.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32); g = g / g.mean()
g = 1 + (g - 1) * .6
tile = np.tile(g, (H // 560 + 1, W // 560 + 1))[:H, :W]
bm = np.zeros((H, W), np.float32); bm[BY0:FADE_END, BX0:BX1] = 1; bm[BY0:BY1, BX0:SX1] = 1
# grain only where the border is (it fades into the room at the bottom; no grain on the room)
Ls = S.mean(2); w = np.clip((room.mean() - Ls) / (room.mean() - .18), 0, 1) * bm
O = O * (1 + (tile[..., None] - 1) * w[..., None])
cv2.imwrite(out, np.clip(O * 255 + .5, 0, 255).astype(np.uint8))
print('room', (room * 255).round(1), 'paper', (paper * 255).round(1), 'min shade', shade.min().round(3))
