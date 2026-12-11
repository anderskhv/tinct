# Single-page version of turn.py: one right-hand page (geom1.py geometry) turns over to the left, off the frame,
# showing the next page underneath. The back of the leaf is the blank photo, so it reads as the reverse of the paper.
# Usage: python3 -I turn1.py <geom.json> <blank photo> <outdir> <turn ms> <page images...>
# The leaf is a strip hinged at the spine. Its angle runs 0 -> pi on the redesign's `turn` easing
# (cubic-bezier(.45,0,.55,1)); the outer half trails the hinge, so the paper bends as it travels.
# Each column of the leaf carries a column of the photographed page: the front is the old right page,
# the back is the new left page. Perspective from a camera above the middle of the frame, light from the
# upper left, and a soft shadow thrown by the leaf onto the pages underneath.
import sys, json, os
import cv2, numpy as np

geomf, blankf, outdir, turn_ms = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
spreads = sys.argv[5:]
_g = json.load(open(geomf)); FPS, OH = 60, 1920; OW = int(round(OH * _g['size'][0] / _g['size'][1] / 2) * 2)
HOLD_FIRST, HOLD, HOLD_LAST = 1.1, 1.5, 1.4      # seconds
os.makedirs(outdir, exist_ok=True)

g = json.load(open(geomf))
H0, W0 = g['size'][1], g['size'][0]
k = OW / W0
imgs = [cv2.resize(cv2.imread(p), (OW, OH), interpolation=cv2.INTER_AREA).astype(np.float32) / 255. for p in spreads]

def curve(side, edge):
    x, y = map(np.array, g[side][edge]); o = np.argsort(x); return x[o] * k, y[o] * k

spine = np.polyval(g['spine'], H0 / 2) * k
def page_mask(side):
    tx, ty = curve(side, 'top'); bx, by = curve(side, 'bottom')
    if side == 'L':
        pts = np.r_[np.c_[tx, ty], [[spine, ty[-1]], [spine, by[-1]]], np.c_[bx, by][::-1]]
    else:
        pts = np.r_[[[spine, ty[0]]], np.c_[tx, ty], np.c_[bx, by][::-1], [[spine, by[0]]]]
    m = np.zeros((OH, OW), np.uint8); cv2.fillPoly(m, [np.round(pts * 4).astype(np.int32)], 255, cv2.LINE_AA, 2)
    return cv2.GaussianBlur(m.astype(np.float32) / 255., (0, 0), .6)
mR = page_mask('R'); mL = np.zeros_like(mR)
wR = curve('R', 'top')[0][-1] - spine; wL = wR
blank = cv2.resize(cv2.imread(blankf), (OW, OH), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.
cx, cy = OW / 2, OH / 2
camh = 8 * max(wL, wR)                         # camera height above the pages
light = np.array([-.15, .99]); light /= np.linalg.norm(light)
flat_lit = light[1]

def ease(t):                                     # cubic-bezier(.45,0,.55,1), solved for x -> y
    p1x, p1y, p2x, p2y = .45, 0, .55, 1
    u = t
    for _ in range(12):
        x = 3 * (1 - u) ** 2 * u * p1x + 3 * (1 - u) * u ** 2 * p2x + u ** 3
        dx = 3 * (1 - u) ** 2 * p1x + 6 * (1 - u) * u * (p2x - p1x) + 3 * u ** 2 * (1 - p2x)
        u = np.clip(u - (x - t) / max(dx, 1e-6), 0, 1)
    return 3 * (1 - u) ** 2 * u * p1y + 3 * (1 - u) * u ** 2 * p2y + u ** 3

NS = 2400
s = np.linspace(0, 1, NS)
def leaf(theta):
    w = wR * (1 + np.cos(theta)) / 2 + wL * (1 - np.cos(theta)) / 2
    phi = theta - .5 * np.sin(theta) * s ** 1.4           # the outer part trails behind the hinge
    ds = w / (NS - 1)
    x = spine + np.r_[0, np.cumsum(np.cos(phi[1:]) * ds)]
    z = np.r_[0, np.cumsum(np.sin(phi[1:]) * ds)]
    return phi, x, z

def frame(old, new, theta):
    base = new.copy()
    if theta <= 1e-4: return old.copy()
    if theta >= np.pi - 1e-4: return new.copy()
    phi, x, z = leaf(theta)
    m = camh / (camh - z)                                    # magnification of each leaf column
    xs = cx + (x - cx) * m
    # shadow: each column of the leaf darkens the page below and a little to the right of it, softer when higher
    sh = np.zeros(OW, np.float32)
    gx = np.clip(np.round(x + .45 * z).astype(int), 0, OW - 1)
    np.maximum.at(sh, gx, (.5 * np.exp(-z / (.9 * wR))).astype(np.float32))
    sig = 6 + 40 * np.sin(theta) ** 1.5
    sh = cv2.GaussianBlur(sh[None, :], (0, 0), sig)[0]
    pages = np.clip(cv2.GaussianBlur(mL + mR, (0, 0), 8), 0, 1)
    base = base * (1 - (sh[None, :] * pages)[..., None])
    # rasterise the leaf by column: nearest-to-camera sample wins
    col = np.round(xs).astype(int); ok = (col >= 0) & (col < OW)
    best_z = np.full(OW, -1.0); best_i = np.full(OW, -1)
    order = np.argsort(z[ok]); idx = np.nonzero(ok)[0][order]
    best_z[col[idx]] = z[idx]; best_i[col[idx]] = idx     # later (higher) samples overwrite lower ones
    cols = np.nonzero(best_i >= 0)[0]
    if len(cols) == 0: return base
    # fill single-pixel holes between samples
    full = np.arange(cols.min(), cols.max() + 1)
    si = np.interp(full, cols, best_i[cols]).round().astype(int)
    fphi, fz, fm, fs = phi[si], z[si], m[si], s[si]
    front = np.cos(fphi) >= 0
    nrm = np.stack([-np.sin(fphi), np.cos(fphi)], 1); nrm[~front] *= -1
    lit = nrm @ light
    shade = np.clip((.62 + .38 * lit) / (.62 + .38 * flat_lit), .55, 1.04)
    # source columns: front = old right page at distance s from the spine, back = new left page mirrored
    srcx = (spine + fs * wR).astype(np.float32)
    yy = np.arange(OH, dtype=np.float32)[:, None]
    srcy = (cy + (yy - cy) / fm[None, :]).astype(np.float32)
    # unproject the screen column back to the ground before the camera magnification
    mapx = np.broadcast_to(srcx[None, :], srcy.shape).astype(np.float32)
    def sample(img, mask):
        rgba = np.dstack([img, mask])
        return cv2.remap(rgba, mapx, srcy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    a = sample(old, mR); b = sample(blank, mR)
    tex = np.where(front[None, :, None], a, b)
    alpha = tex[..., 3:4]
    # the hinge column itself stays put: fade the leaf in over its first few pixels so the gutter is not doubled
    rgb = tex[..., :3] * shade[None, :, None]
    # a faint edge darkening along the leaf's free edge gives it thickness
    edge = np.clip((fs - .985) / .015, 0, 1) * .25
    rgb = rgb * (1 - edge[None, :, None])
    out = base.copy()
    region = out[:, full[0]:full[-1] + 1]
    region[:] = region * (1 - alpha) + rgb * alpha
    return out

frames = []
def emit(img):
    cv2.imwrite(os.path.join(outdir, f'{len(frames):05d}.png'), np.clip(img * 255, 0, 255).astype(np.uint8))
    frames.append(1)

nt = int(round(turn_ms / 1000 * FPS))
for i in range(len(imgs)):
    hold = HOLD_FIRST if i == 0 else (HOLD_LAST if i == len(imgs) - 1 else HOLD)
    for _ in range(int(hold * FPS)): emit(imgs[i])
    if i + 1 < len(imgs):
        for f in range(1, nt):
            emit(frame(imgs[i], imgs[i + 1], np.pi * ease(f / nt)))
print('frames', len(frames))
