# Page outline for a close-up photo of one right-hand page (spine gutter on the left), in the same JSON shape as
# geom2.py but with the right page only: spine line, outer line, traced top and bottom edges.
# Usage: python3 -I geom1.py <photo.jpg> <out.json> [tol]
import sys, json
import cv2, numpy as np
path, out = sys.argv[1], sys.argv[2]
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 30
img = cv2.imread(path); H, W = img.shape[:2]
L = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2LAB)[:, :, 0].astype(np.float32), (0, 0), 2.0)
mask = np.zeros((H + 2, W + 2), np.uint8)
lab = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 2.0), cv2.COLOR_BGR2LAB)
cv2.floodFill(lab, mask, (W // 2, H // 2), (0, 0, 0), (tol,) * 3, (tol,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8))
m = mask[1:-1, 1:-1] > 0
col = np.nonzero(m[:, W // 2])[0]; top0, bot0 = col.min(), col.max()
yy = np.arange(top0 + 80, bot0 - 80, 8)
def fit(xs):
    xs = np.array(xs, float); keep = np.abs(xs - np.median(xs)) < 20
    return np.polyfit(yy[keep], xs[keep], 1)
lx, rx = [], []
for y in yy:
    r = np.nonzero(m[y])[0]; lx.append(r.min()); rx.append(r.max())
c_sp = fit(lx); c_out = fit(rx)
# gutter: the darkest column just left of the fill's left boundary marks the fold; use the boundary itself (the paper starts there)
gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=5)
def trace(x_from, x_to, y0, sign):
    y = y0; d = {}
    for x in range(x_from, x_to, 1 if x_to > x_from else -1):
        a, b = max(0, y - 5), min(H, y + 6); y = a + int(np.argmax(gy[a:b, x] * sign)); d[x] = y
    return d
res = {}
xm = W // 2; sx = int(np.polyval(c_sp, H / 2)) + 3; ox = int(np.polyval(c_out, H / 2)) - 12
for name, y0, sign in (('top', top0, 1), ('bottom', bot0, -1)):
    y0 = y0 - 25 + int(np.argmax(gy[y0 - 25:y0 + 26, xm] * sign))
    d = trace(xm, sx, y0, sign); d.update(trace(xm, ox, y0, sign))
    xs = np.array(sorted(d)); ys = np.array([d[x] for x in xs])
    k = 31; ys = np.convolve(np.pad(ys, k // 2, mode='edge'), np.ones(k) / k, mode='valid')
    res[name] = [xs[::4].tolist(), np.round(ys[::4], 1).tolist()]
json.dump({'size': [W, H], 'spine': c_sp.tolist(), 'outer': {'R': c_out.tolist()}, 'R': res}, open(out, 'w'))
# overlay for checking
o = img.copy()
for c, col_ in ((c_sp, (0, 0, 255)), (c_out, (0, 200, 0))):
    cv2.line(o, (int(np.polyval(c, 0)), 0), (int(np.polyval(c, H)), H), col_, 3)
for name in res:
    p = np.array(res[name]).T.astype(np.int32); cv2.polylines(o, [p], False, (255, 0, 0), 3)
cv2.imwrite(out.replace('.json', '-check.jpg'), cv2.resize(o, (W // 3, H // 3)))
print(out, 'spine x', np.polyval(c_sp, H / 2), 'outer x', np.polyval(c_out, H / 2), 'top', top0, 'bot', bot0)
