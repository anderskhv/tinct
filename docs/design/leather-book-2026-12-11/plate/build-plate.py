# Cuts the photographed empty book (../flat/photos/green-2.jpg) into two web layers and a geometry file, so the app
# can draw the real photograph under live text at any window size, in any theme and any cover colour.
#   pages-shade.webp  greyscale + alpha. The paper block (pages, page stacks, gutter) as a multiply map: 1.0 = the
#                     theme's paper colour unchanged. Under the text the large-scale light is flattened, so only the
#                     paper's grain is left there (DESIGN-RULES 2.10: under 2% contrast change).
#   board-shade.webp  greyscale + alpha. The leather board as an overlay map: 128 = the book's cover colour unchanged;
#                     lighter at the lit edges, darker in the shadowed foot.
#   shadow-shade.webp black + alpha. The book's own cast shadow from the photo (deep under the foot, light at the
#                     sides, almost none at the head), measured along each edge so the felt's texture drops out.
#                     Same coordinates as the board image, padded by `shadowPad` on every side.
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
# Straighten the board's outline. The leather's dark rim has lumps and dashes 2-4 px proud of the edge; on dark felt or
# over a deep shadow they vanish, but on a light room behind a short contact shadow they read as a jagged edge. Smooth
# the outline (lumps and waves narrower than ~16 px go, notches fill, the corners stay round) and fill the filled-in notches with
# the leather around them.
smooth_b = cv2.GaussianBlur(book.astype(np.float32), (0, 0), 8)
straight = smooth_b > .5
added = straight & ~book
G8 = np.clip(G, 0, 255).astype(np.uint8)
G[added] = cv2.inpaint(G8, added.astype(np.uint8), 6, cv2.INPAINT_TELEA)[added]
book = straight
# Anti-aliased edges. A hard mask turns the book's nearly level edges (it lies a hair off square) into 1 px stairs
# with long flat runs, which read as dashes along the leather. Take the alpha from a smooth field instead: its 0.5
# line is straight to a fraction of a pixel, and the ramp across it is ~1.5 px wide.
def ramp(smooth, width=1.5):
    gy, gx = np.gradient(smooth); slope = np.maximum(np.hypot(gx, gy), 1e-3)
    return np.clip((smooth - .5) / (slope * width) + .5, 0, 1).astype(np.float32)
a_book = ramp(smooth_b)
a_pages = ramp(cv2.GaussianBlur(pages.astype(np.float32), (0, 0), 3))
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
# Where the pages' edge meets the board, the photo's pixels are part paper. Overlaid with the cover colour they draw a
# pale line along the page block; fill that band (4 px out from the pages' edge) with the leather beside it.
P8 = pages.astype(np.uint8)
seam = (cv2.dilate(P8, np.ones((9, 9), np.uint8)) > 0) & ~(cv2.erode(P8, np.ones((5, 5), np.uint8)) > 0) & book
L = (book & ~(cv2.dilate(P8, np.ones((9, 9), np.uint8)) > 0)).astype(np.float32)        # leather only, no paper
leather = cv2.GaussianBlur(G * L, (0, 0), 5) / np.maximum(cv2.GaussianBlur(L, (0, 0), 5), 1e-3)
G[seam] = leather[seam]
# Redraw the board's light. The photo's own light on the leather carries the felt and the book's shadow into it: a dark
# block under the spine's foot, dark patches in the head's dip, grey blotches along the rim. Keep only the leather's
# grain (detail under ~10 px, from the photo) and lay it on a drawn light: the photo's average light at each distance
# from the board's edge, measured separately along the head, the foot and the two sides. The result has no trace of
# what the book lay on, so it sits on any room.
Lm = L > 0
lo = cv2.GaussianBlur(G * Lm, (0, 0), 4) / np.maximum(cv2.GaussianBlur(Lm.astype(np.float32), (0, 0), 4), 1e-3)
grain = np.clip(G / np.maximum(lo, 1), .55, 1.6)
dist, idx = cv2.distanceTransformWithLabels(book.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
zy, zx = np.nonzero(book == 0); near = np.zeros((idx.max() + 1, 2), np.int32); near[idx[book == 0]] = np.stack([zy, zx], 1)
ny, nx = near[idx, 0], near[idx, 1]                      # the nearest point outside the board
cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
# which edge each pixel's light comes from: head 0, foot 1, left 2, right 3 (by the nearest outside point)
side = np.where(np.abs(ny - cy) / (by1 - by0) > np.abs(nx - cx) / (bx1 - bx0), np.where(ny < cy, 0, 1), np.where(nx < cx, 2, 3))
DM = 90
di = np.minimum(dist, DM - 1).astype(np.int32)
light = np.zeros((H, W), np.float32)
prof = []
for k in range(4):
    sel = Lm & (side == k)
    p = np.array([np.median(lo[sel & (di == d)]) if (sel & (di == d)).sum() > 50 else np.nan for d in range(DM)])
    good = ~np.isnan(p); p = np.interp(np.arange(DM), np.nonzero(good)[0], p[good])
    p = np.convolve(np.pad(p, 2, mode='edge'), np.ones(5) / 5, 'valid')
    prof.append(p)
P = np.array(prof)
# blend the four profiles over the corners (no seam where head meets side)
w = np.zeros((4, H, W), np.float32)
for k in range(4): w[k] = cv2.GaussianBlur((side == k).astype(np.float32), (0, 0), 12)
light = sum(w[k] * P[k][di] for k in range(4)) / np.maximum(w.sum(0), 1e-3)
light = cv2.GaussianBlur(light, (0, 0), 1)
# the grain fades out over the outermost 3 px, where the photo's pixels are part felt (no dashed rim)
fade = np.clip((dist - 1) / 3, 0, 1)
bd = book & ~(cv2.erode(P8, np.ones((5, 5), np.uint8)) > 0)          # the board, not the pages under it
G = np.where(bd, light * (1 + (grain - 1) * fade), G)
print('edge light (head/foot/left/right) at 0/4/12/40 px:', np.round(P[:, [0, 4, 12, 40]] / bref, 2).tolist())
v = np.clip(128 * G / bref, 0, 255)
v[cv2.erode(P8, np.ones((5, 5), np.uint8)) > 0] = 128      # neutral under the pages: no halo at their edge

# cast shadow: the photo's shadow along each edge, as a fraction of open felt (as in ../flat/neutral.py)
PAD = 240
keep = ~cv2.dilate(book.astype(np.uint8), np.ones((401, 401), np.uint8)).astype(bool)
num = cv2.GaussianBlur(np.where(keep, G, 0).astype(np.float32), (0, 0), 120); den = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 120)
R = cv2.GaussianBlur(G, (0, 0), 2) / np.maximum(num / np.maximum(den, 1e-3), 1)
D = 220
def profile(samples):
    p = np.median(np.array(samples), 0)
    p = np.minimum.accumulate(p[::-1])[::-1]
    p = np.clip(p / np.median(p[-40:]), 0, 1)
    return np.convolve(np.pad(p, 4, mode='edge'), np.ones(9) / 9, 'valid')
X0, X1, Y0, Y1 = bx0, bx1 - 1, by0, by1 - 1
yb = {x: np.nonzero(book[:, x])[0].max() for x in range(X0, X1 + 1)}
yt = {x: np.nonzero(book[:, x])[0].min() for x in range(X0, X1 + 1)}
xl = {y: np.nonzero(book[y])[0].min() for y in range(Y0, Y1 + 1)}
xr = {y: np.nonzero(book[y])[0].max() for y in range(Y0, Y1 + 1)}
cols = range(X0 + int(.08 * (X1 - X0)), X1 - int(.08 * (X1 - X0)), 3)
rows = range(Y0 + int(.08 * (Y1 - Y0)), Y1 - int(.08 * (Y1 - Y0)), 3)
Pb = profile([[R[min(H - 1, yb[x] + d), x] for d in range(1, D + 1)] for x in cols])
Pt = profile([[R[max(0, yt[x] - d), x] for d in range(1, D + 1)] for x in cols])
Pl = profile([[R[y, max(0, xl[y] - d)] for d in range(1, D + 1)] for y in rows])
Pr = profile([[R[y, min(W - 1, xr[y] + d)] for d in range(1, D + 1)] for y in rows])
# Lay the four profiles round the board by distance from it, each pixel taking the profile of the edge it faces.
# Distance (not per-column runs) rounds the shadow with the board's corners; the edge-by-edge runs made a square box.
bp = np.zeros((H + 2 * PAD, W + 2 * PAD), np.uint8); bp[PAD:PAD + H, PAD:PAD + W] = book
od, oi = cv2.distanceTransformWithLabels(1 - bp, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
qy, qx = np.nonzero(bp); nb = np.zeros((oi.max() + 1, 2), np.int32); nb[oi[bp > 0]] = np.stack([qy, qx], 1)
my, mx = nb[oi, 0] - PAD, nb[oi, 1] - PAD                 # nearest board point, photo coordinates
ex = np.where(mx < cx, (mx - X0) / (X1 - X0), (X1 - mx) / (X1 - X0)) * (X1 - X0)   # its distance in from the sides
ey = np.where(my < cy, (my - Y0) / (Y1 - Y0), (Y1 - my) / (Y1 - Y0)) * (Y1 - Y0)   # and from the head or foot
# weight of the head/foot profile against the side profile: by which edge is nearer, eased over 40 px at the corners
wv = np.clip((ex - ey) / 40 + .5, 0, 1)
k = np.clip(np.round(od).astype(np.int32) - 1, 0, D - 1)
vert = np.where(my < cy, Pt[k], Pb[k]); horz = np.where(mx < cx, Pl[k], Pr[k])
sh = np.where(bp > 0, 1, np.where(od > D, 1, wv * vert + (1 - wv) * horz)).astype(np.float32)
sh = cv2.GaussianBlur(sh, (0, 0), 10)
crop = sh[by0:by1 + 2 * PAD, bx0:bx1 + 2 * PAD]
z = np.zeros(crop.shape, np.uint8)
cv2.imwrite('shadow-shade.webp', cv2.merge([z, z, z, np.clip((1 - crop) * 255 + .5, 0, 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 80])
print('shadow profiles at 0/30/100 px: foot', Pb[[0, 30, 100]].round(2), 'head', Pt[[0, 30, 100]].round(2), 'sides', Pl[[0, 30]].round(2), Pr[[0, 30]].round(2))

def save(name, grey, alpha):
    c = (slice(by0, by1), slice(bx0, bx1))
    g = np.clip(grey[c] + .5, 0, 255).astype(np.uint8); a = np.clip(alpha[c] * 255 + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(name, cv2.merge([g, g, g, a]), [cv2.IMWRITE_WEBP_QUALITY, 86])
# The leaves at the fore-edges are grey lines in the photo (shadowed paper edges); multiplied with a warm paper they
# still read grey. Keep the lines at 70% of their depth.
colmed0 = np.median(G[400:1000, :], 0)
ls = px0
while ls < px0 + 120 and colmed0[ls] < .955 * ref: ls += 1
rs = px1 - 1
while rs > px1 - 120 and colmed0[rs] < .955 * ref: rs -= 1
# The photo lit the left fore-edge and shaded the right, so the left leaves barely show (about 5% off the paper, against
# 8-15% on the right). Draw the left stack as the right one, mirrored, fading into the left page over 10 px.
MW = 48
mir = r[:, px1 - MW:px1][:, ::-1]
fw = np.clip((np.arange(MW) - (MW - 10)) / 10, 0, 1)[None, :]       # 0 = mirrored, 1 = the left page's own
r[:, px0:px0 + MW] = mir * (1 - fw) + r[:, px0:px0 + MW] * fw
ls = px0 + (px1 - 1 - rs)                                            # the left stack is now as wide as the right
st = np.zeros((H, W), np.float32); st[:, px0:ls + 4] = 1; st[:, rs - 3:px1] = 1
st = cv2.GaussianBlur(st, (0, 0), 2)
r = r + (1 - r) * .3 * st * (r < 1)
save('pages-shade.webp', r * 255, a_pages)
save('board-shade.webp', v, a_book)
# page stacks: the leaves at each fore-edge, darker than open paper (columns, mid-height)
colmed = np.median(G[400:1000, :], 0)
sl = px0
while sl < px0 + 120 and colmed[sl] < .955 * ref: sl += 1
sr = px1 - 1
while sr > px1 - 120 and colmed[sr] < .955 * ref: sr -= 1
sl = px0 + (px1 - 1 - sr)          # the left stack is drawn as the right one, mirrored (above)
geo = {
    'about': 'Coordinates in the two images (both are the board\'s bounding box of the source photo). Nine-slice insets are measured from the edges of each half: outer = the fore-edge side, inner = the spine side.',
    'size': [bx1 - bx0, by1 - by0],
    'board': [0, 0, bx1 - bx0, by1 - by0],
    'pages': [px0 - bx0, py0 - by0, px1 - bx0, py1 - by0],
    'spine': spine - bx0,
    'insets': {'outer': 170, 'inner': 180, 'top': 140, 'bottom': 130},
    'shadowPad': PAD,
    'stacks': {'left': [px0 - bx0, int(sl) - bx0], 'right': [int(sr) + 1 - bx0, px1 - bx0]},
}
json.dump(geo, open('plate.json', 'w'), indent=1)
inner = r[py0 + 200:py1 - 200, px0 + 200:spine - 150]
print(json.dumps(geo), 'board median', round(float(bref), 1), 'paper ref', round(float(ref), 1),
      'text-area variation (pct): sd %.2f p1 %.1f p99 %.1f' % (inner.std() / inner.mean() * 100, (np.percentile(inner, 1) / inner.mean() - 1) * 100, (np.percentile(inner, 99) / inner.mean() - 1) * 100))
