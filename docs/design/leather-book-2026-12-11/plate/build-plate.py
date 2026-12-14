# Cuts the photographed empty book (../flat/photos/green-2.jpg) into two web layers and a geometry file, so the app
# can draw the real photograph under live text at any window size, in any theme and any cover colour.
#   pages-shade.webp  greyscale + alpha. The paper block (pages, page stacks, gutter) as a multiply map: 1.0 = the
#                     theme's paper colour unchanged. Under the text the large-scale light is flattened, so only the
#                     paper's grain is left there (DESIGN-RULES 2.10: under 2% contrast change).
#   board-shade.webp  greyscale + alpha. The leather board as an overlay map: 128 = the book's cover colour unchanged;
#                     lighter at the lit edges, darker in the shadowed foot.
#   plate.json        where the board, the page block, the spine and the nine-slice insets lie in those images.
# Usage: python3 build-plate.py ../flat/photos/green-2.jpg
import sys, json
import cv2, numpy as np
src = sys.argv[1]
I = cv2.imread(src).astype(np.float32); H, W = I.shape[:2]
G = I.mean(2)
lab = cv2.cvtColor(cv2.GaussianBlur(I.astype(np.uint8), (0, 0), 1.5), cv2.COLOR_BGR2LAB).astype(np.float32)

def largest(m):
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); return lab_ == k
def fill(m):
    f = m.astype(np.uint8).copy(); h, w = f.shape; mask = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(f, mask, (0, 0), 2); return (f != 2)

# pages: the bright block
pages = largest(cv2.GaussianBlur(G, (0, 0), 1) > 150)
pages = fill(cv2.morphologyEx(pages.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) > 0)
# book: green leather, its dark lit-away edges, and the pages
green = lab[..., 1] < 124.5
win = np.zeros_like(pages); win[88:1460, 276:2534] = True
book = (green | pages) & win
book = cv2.morphologyEx(book.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)) > 0
book = fill(largest(book))
book = cv2.morphologyEx(book.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) > 0
a_book = cv2.GaussianBlur(book.astype(np.float32), (0, 0), .8)
a_pages = cv2.GaussianBlur(pages.astype(np.float32), (0, 0), .8)
ys, xs = np.nonzero(book); bx0, bx1, by0, by1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
ys, xs = np.nonzero(pages); px0, px1, py0, py1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
# spine: the darkest column of the gutter, middle rows
mid = G[400:1100, 1350:1460].mean(0); spine = 1350 + int(np.argmin(mid))

# pages shade (multiply)
ref = np.percentile(G[300:1200, 500:1250], 99)
r = np.clip(G / ref, 0, 1)
# flatten the large-scale light inside each page's text area (feathered), keep the grain
low = cv2.GaussianBlur(r, (0, 0), 30)
flat = np.clip(r / np.maximum(low, 1e-3) * np.median(r[300:1200, 500:1250]), 0, 1)
f = np.zeros((H, W), np.float32)
ph = py1 - py0
for x0, x1 in ((px0 + 130, spine - 90), (spine + 90, px1 - 130)):
    f[py0 + int(.09 * ph):py1 - int(.08 * ph), x0:x1] = 1
f = cv2.GaussianBlur(f, (0, 0), 25)
r = r * (1 - f) + flat * f
# board shade (overlay)
board_only = book & ~cv2.dilate(pages.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
bref = np.median(np.concatenate([G[500:1000, bx0 + 8:px0 - 6].ravel(), G[500:1000, px1 + 6:bx1 - 8].ravel()]))  # the side boards, mid-height
v = np.clip(128 * G / bref, 0, 255)
v[cv2.erode(pages.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = 128      # neutral under the pages: no halo at their edge

def save(name, grey, alpha):
    c = (slice(by0, by1), slice(bx0, bx1))
    g = np.clip(grey[c] + .5, 0, 255).astype(np.uint8); a = np.clip(alpha[c] * 255 + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(name, cv2.merge([g, g, g, a]), [cv2.IMWRITE_WEBP_QUALITY, 86])
save('pages-shade.webp', r * 255, a_pages)
save('board-shade.webp', v, a_book)
geo = {
    'about': 'Coordinates in the two images (both are the board\'s bounding box of the source photo). Nine-slice insets are measured from the edges of each half: outer = the fore-edge side, inner = the spine side.',
    'size': [bx1 - bx0, by1 - by0],
    'board': [0, 0, bx1 - bx0, by1 - by0],
    'pages': [px0 - bx0, py0 - by0, px1 - bx0, py1 - by0],
    'spine': spine - bx0,
    'insets': {'outer': 170, 'inner': 180, 'top': 140, 'bottom': 130},
}
json.dump(geo, open('plate.json', 'w'), indent=1)
inner = r[py0 + 200:py1 - 200, px0 + 200:spine - 150]
print(json.dumps(geo), 'board median', round(float(bref), 1), 'paper ref', round(float(ref), 1),
      'text-area variation (pct): sd %.2f p1 %.1f p99 %.1f' % (inner.std() / inner.mean() * 100, (np.percentile(inner, 1) / inner.mean() - 1) * 100, (np.percentile(inner, 99) / inner.mean() - 1) * 100))
