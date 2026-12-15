# Puts the photographed book on a plain neutral ground and keeps the photo's own shadows: each background pixel
# takes how much darker the felt was there than open felt (smoothed, so the felt's texture does not come along).
# Usage: python3 neutral.py <photo> <out-prefix> <hex> [<hex> ...]
import sys
import cv2, numpy as np
src, prefix, *colours = sys.argv[1:]
I = cv2.imread(src).astype(np.float32); H, W = I.shape[:2]
G = I.mean(2)
lab = cv2.cvtColor(cv2.GaussianBlur(I.astype(np.uint8), (0, 0), 1.5), cv2.COLOR_BGR2LAB).astype(np.float32)
def largest(m):
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    return l == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
def fill(m):
    f = m.astype(np.uint8).copy(); mk = np.zeros((H + 2, W + 2), np.uint8); cv2.floodFill(f, mk, (0, 0), 2); return f != 2
pages = cv2.GaussianBlur(G, (0, 0), 1) > 150
book = (lab[..., 1] < 124.5) | pages
book = cv2.morphologyEx(book.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
book = cv2.morphologyEx(book, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)) > 0
book = fill(largest(book))
book = cv2.morphologyEx(book.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) > 0
a = cv2.GaussianBlur(book.astype(np.float32), (0, 0), .8)[..., None]
# shade of the ground: the photo's own shadow, measured along each edge of the book (median across the edge, so the
# felt's texture and blotches drop out), then laid back along the same edges on the plain ground
keep = ~cv2.dilate(book.astype(np.uint8), np.ones((401, 401), np.uint8)).astype(bool)
num = cv2.GaussianBlur(np.where(keep, G, 0).astype(np.float32), (0, 0), 120); den = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 120)
R = cv2.GaussianBlur(G, (0, 0), 2) / np.maximum(num / np.maximum(den, 1e-3), 1)   # 1 = open felt
ys, xs = np.nonzero(book); X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
D = 220
def profile(samples):
    p = np.median(np.array(samples), 0)
    p = np.minimum.accumulate(p[::-1])[::-1]          # shadow only lightens going away from the book
    p = np.clip(p / np.median(p[-40:]), 0, 1)          # its tail is open felt
    return np.convolve(np.pad(p, 4, mode='edge'), np.ones(9) / 9, 'valid')
cols = range(X0 + int(.08 * (X1 - X0)), X1 - int(.08 * (X1 - X0)), 3)
rows = range(Y0 + int(.08 * (Y1 - Y0)), Y1 - int(.08 * (Y1 - Y0)), 3)
yb = {x: np.nonzero(book[:, x])[0].max() for x in range(X0, X1 + 1)}
yt = {x: np.nonzero(book[:, x])[0].min() for x in range(X0, X1 + 1)}
xl = {y: np.nonzero(book[y])[0].min() for y in range(Y0, Y1 + 1)}
xr = {y: np.nonzero(book[y])[0].max() for y in range(Y0, Y1 + 1)}
P = {
 'bottom': profile([[R[min(H - 1, yb[x] + d), x] for d in range(1, D + 1)] for x in cols]),
 'top':    profile([[R[max(0, yt[x] - d), x] for d in range(1, D + 1)] for x in cols]),
 'left':   profile([[R[y, max(0, xl[y] - d)] for d in range(1, D + 1)] for y in rows]),
 'right':  profile([[R[y, min(W - 1, xr[y] + d)] for d in range(1, D + 1)] for y in rows]),
}
s = np.ones((H, W), np.float32)
for x in range(X0, X1 + 1):
    a0 = yb[x] + 1; n = min(D, H - a0); s[a0:a0 + n, x] *= P['bottom'][:n]
    a1 = yt[x] - 1; n = min(D, a1 + 1); s[a1 - n + 1:a1 + 1, x] *= P['top'][:n][::-1]
for y in range(Y0, Y1 + 1):
    a0 = xr[y] + 1; n = min(D, W - a0); s[y, a0:a0 + n] *= P['right'][:n]
    a1 = xl[y] - 1; n = min(D, a1 + 1); s[y, a1 - n + 1:a1 + 1] *= P['left'][:n][::-1]
s[book] = np.minimum(s[book], 1)
s = cv2.GaussianBlur(s, (0, 0), 10)[..., None]               # round the corners, soften the steps
print({k: [round(float(v), 2) for v in p[[0, 10, 30, 60, 100, 150]]] for k, p in P.items()})
for hx in colours:
    c = np.array([int(hx[i:i + 2], 16) for i in (5, 3, 1)], np.float32)   # BGR
    rng = np.random.default_rng(1); n = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .7); n = n / n.std() * 1.45
    out = I * a + (c + n[..., None]) * s * (1 - a)      # the swatch's faint grain (sd ~1.5 levels)
    cv2.imwrite(f'{prefix}-{hx[1:]}.jpg', np.clip(out + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
print('book px', int(book.sum()))
