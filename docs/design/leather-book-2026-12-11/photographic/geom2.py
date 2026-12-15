# Page outlines for a photo of an open book, traced rather than filled:
#  - the spine crease is the darkest near-vertical line near the centre (one x per row, fitted to a line)
#  - each page's outer edge comes from a fixed-range flood fill of the page's bright middle (fitted to a line)
#  - top and bottom edges are traced column by column from the page middle into the gutter and out to the edge,
#    following the strongest dark-to-light step, so the dip into the gutter is kept
# Usage: python3 -I geom2.py <photo.jpg> <out.json> [tol]
import sys, json
import cv2, numpy as np

path, out = sys.argv[1], sys.argv[2]
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 30
img = cv2.imread(path); H, W = img.shape[:2]
L = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2LAB)[:, :, 0].astype(np.float32), (0, 0), 2.0)

def flood(seed):
    mask = np.zeros((H + 2, W + 2), np.uint8)
    lab = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 2.0), cv2.COLOR_BGR2LAB)
    cv2.floodFill(lab, mask, seed, (0, 0, 0), (tol,) * 3, (tol,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8))
    return mask[1:-1, 1:-1] > 0

mL, mR = flood((int(.33 * W), H // 2)), flood((int(.67 * W), H // 2))
ysL, xsL = np.nonzero(mL); ysR, xsR = np.nonzero(mR)
top0, bot0 = int(min(ysL.min(), ysR.min())), int(max(ysL.max(), ysR.max()))

# spine crease: darkest x per row between the two fills
cx = []
lo, hi = int(np.quantile(xsL, .9)), int(np.quantile(xsR, .1))
rows = np.arange(top0 + 40, bot0 - 40, 6)
for y in rows:
    seg = L[y, lo - 60:hi + 60]
    cx.append(lo - 60 + int(np.argmin(seg)))
cx = np.array(cx); c_spine = np.polyfit(rows, cx, 1)
r = np.abs(np.polyval(c_spine, rows) - cx); ok = r < np.quantile(r, .8) + 2
c_spine = np.polyfit(rows[ok], cx[ok], 1)

def outer_line(m, side):
    xs, ys = [], []
    yy = np.arange(top0 + 60, bot0 - 60, 6)
    for y in yy:
        rr = np.nonzero(m[y])[0]
        if len(rr) > 50: xs.append(rr.min() if side == 'L' else rr.max()); ys.append(y)
    xs, ys = np.array(xs), np.array(ys)
    med = np.median(xs); keep = np.abs(xs - med) < 25
    return np.polyfit(ys[keep], xs[keep], 1)

c_outL, c_outR = outer_line(mL, 'L'), outer_line(mR, 'R')

def trace(x_from, x_to, y_start, sign):
    """sign +1: top edge (dark above, light below); -1: bottom edge (light above, dark below)."""
    gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=5) * sign
    xs = range(x_from, x_to, 1 if x_to > x_from else -1)
    y = y_start; out = {}
    for x in xs:
        a, b = max(0, y - 5), min(H, y + 6)
        y = a + int(np.argmax(gy[a:b, x])); out[x] = y
    return out

def page_edges(m, side):
    ys, xs = np.nonzero(m)
    x_mid = int(np.median(xs))
    col = np.nonzero(m[:, x_mid])[0]
    sx = int(np.polyval(c_spine, (col.min() + col.max()) / 2))
    ox = int(np.polyval(c_outL if side == 'L' else c_outR, (col.min() + col.max()) / 2))
    res = {}
    for name, y0, sign in (('top', col.min(), 1), ('bottom', col.max(), -1)):
        # snap the start to the strongest step near the fill's edge
        g = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=5)[:, x_mid] * sign
        y0 = y0 - 25 + int(np.argmax(g[y0 - 25:y0 + 26]))
        d = {}
        d.update(trace(x_mid, sx + (-3 if side == 'L' else 3), y0, sign))
        d.update(trace(x_mid, ox + (12 if side == 'L' else -12), y0, sign))
        xs_ = np.array(sorted(d)); ys_ = np.array([d[x] for x in xs_])
        # light smoothing, keep the shape (the gutter dip is real)
        k = 31; ys_s = np.convolve(np.pad(ys_, k // 2, mode='edge'), np.ones(k) / k, mode='valid')
        res[name] = [xs_[::4].tolist(), np.round(ys_s[::4], 1).tolist()]
    return res

geo = {'size': [W, H], 'spine': c_spine.tolist(), 'outer': {'L': c_outL.tolist(), 'R': c_outR.tolist()},
       'L': page_edges(mL, 'L'), 'R': page_edges(mR, 'R')}
json.dump(geo, open(out, 'w'))

vis = img.copy()
for s in ('L', 'R'):
    for e in ('top', 'bottom'):
        pts = np.stack(geo[s][e], 1).astype(np.int32); cv2.polylines(vis, [pts], False, (0, 0, 255), 3)
yy = np.array([top0, bot0])
for c in (c_spine, c_outL, c_outR):
    cv2.line(vis, (int(np.polyval(c, yy[0])), int(yy[0])), (int(np.polyval(c, yy[1])), int(yy[1])), (255, 0, 0), 3)
cv2.imwrite(out.replace('.json', '-vis.jpg'), cv2.resize(vis, (W // 2, H // 2)))
print(out, 'spine', np.round(c_spine, 3), 'outer', np.round(c_outL, 3), np.round(c_outR, 3))
