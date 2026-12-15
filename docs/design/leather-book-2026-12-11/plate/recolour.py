# Recolours the board of the neutral-ground picture (../flat/13-…) with each leather in covers.json, using the same
# overlay the kit's drawer uses (board luminance ÷ the side boards' median, overlaid on the cover gradient), so each
# preview shows what drawBook() will draw for that colour. Writes covers/<id>.jpg and covers/sheet.jpg.
# Usage: python3 recolour.py ../flat/11-flat-green-morocco-on-felt.jpg ../flat/13-flat-green-on-neutral-ddd8cd.jpg
import sys, json, os
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
felt_src, neutral_src = sys.argv[1:3]
F = cv2.imread(felt_src).astype(np.float32); N = cv2.imread(neutral_src).astype(np.float32); H, W = F.shape[:2]
G = F.mean(2)
lab = cv2.cvtColor(cv2.GaussianBlur(F.astype(np.uint8), (0, 0), 1.5), cv2.COLOR_BGR2LAB).astype(np.float32)
def largest(m):
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8); return l == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
def fill(m):
    f = m.astype(np.uint8).copy(); mk = np.zeros((H + 2, W + 2), np.uint8); cv2.floodFill(f, mk, (0, 0), 2); return f != 2
pages = fill(cv2.morphologyEx(largest(cv2.GaussianBlur(G, (0, 0), 1) > 150).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) > 0)
book = (lab[..., 1] < 124.5) | pages
book = cv2.morphologyEx(book.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
book = fill(largest(cv2.morphologyEx(book, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)) > 0))
ab = np.clip(cv2.GaussianBlur(book.astype(np.float32), (0, 0), .8) - cv2.GaussianBlur(pages.astype(np.float32), (0, 0), .8), 0, 1)[..., None]
ys, xs = np.nonzero(book); by0, by1 = ys.min(), ys.max()
ys, xs = np.nonzero(pages); px0, px1 = xs.min(), xs.max()
GN = N.mean(2)
bx0, bx1 = np.nonzero(book.any(0))[0][[0, -1]]
bref = np.median(np.concatenate([GN[500:1000, bx0 + 8:px0 - 6].ravel(), GN[500:1000, px1 + 6:bx1 - 8].ravel()]))
sh = (np.clip(128 * GN / bref, 0, 255) / 255)[..., None]                      # board-shade value, 0..1
covers = json.load(open('covers.json'))['covers']
os.makedirs('covers', exist_ok=True)
hexbgr = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32) / 255
yy = np.clip((np.arange(H, dtype=np.float32) - by0) / (by1 - by0), 0, 1)[:, None, None]
thumbs = []
for c in covers:
    cb = hexbgr(c['top']) * (1 - yy) + hexbgr(c['bottom']) * yy                # the gradient, top to bottom
    over = np.where(cb <= .5, 2 * cb * sh, 1 - 2 * (1 - cb) * (1 - sh))        # canvas 'overlay' (backdrop = colour)
    out = N * (1 - ab) + over * 255 * ab
    cv2.imwrite(f"covers/{c['id']}.jpg", np.clip(out + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
    thumbs.append((c, cv2.resize(out, (W // 3, H // 3), interpolation=cv2.INTER_AREA)))
# contact sheet, 3 x 2, names under each
tw, th = W // 3, H // 3; lab_h = 64; gap = 24
sheet = Image.new('RGB', (3 * tw + 4 * gap, 2 * (th + lab_h) + 3 * gap), (0xdd, 0xd8, 0xcd))
d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', 30)
except OSError: font = ImageFont.load_default()
for i, (c, t) in enumerate(thumbs):
    x = gap + (i % 3) * (tw + gap); y = gap + (i // 3) * (th + lab_h + gap)
    sheet.paste(Image.fromarray(cv2.cvtColor(np.clip(t + .5, 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB)), (x, y))
    d.text((x + tw // 2, y + th + 34), f"{c['name']}  ·  {c['top']} → {c['bottom']}", fill=(70, 64, 56), font=font, anchor='mm')
sheet.save('covers/sheet.jpg', quality=90)
print('side-board ref', round(float(bref), 1), 'wrote', [c['id'] for c in covers])
