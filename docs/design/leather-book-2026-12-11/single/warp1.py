# Bends the flat text pages onto the photographed pages and prints them into the paper.
# Also takes a one-page geometry (right page only, from geom1.py).
# Usage: python3 -I warp1.py <photo.jpg> <geom.json> <text.png> <text.json> <out.jpg>
# Model: each page is a Coons patch between its traced top and bottom edges, the outer edge and the spine.
# Across the page, the paper is flat and then rolls into the spine as a quarter cylinder of radius R (a fraction of the
# page), so print near the gutter is foreshortened as it is in a photograph of a real book.
import sys, json
import cv2, numpy as np
from scipy.interpolate import griddata

photo, geomf, textf, tjson, out = sys.argv[1:6]
img = cv2.imread(photo).astype(np.float32) / 255.
g = json.load(open(geomf)); T = json.load(open(tjson)); FW, FH = T['W'], T['H']
txt = cv2.imread(textf, cv2.IMREAD_UNCHANGED)
alpha = txt[:, :, 3].astype(np.float32) / 255.
H, W = img.shape[:2]
R = .05                                   # roll radius as a fraction of the projected page width
flat = 1 - R                              # projected: flat part + roll
S = flat + R * np.pi / 2                  # length of the paper along the page

def proj_from_arc(s):                     # s in [0,S] from the outer edge -> projected position in [0,1]
    return np.where(s < flat, s, flat + R * np.sin((np.clip(s, flat, S) - flat) / R))

def line_x(c, y): return np.polyval(c, y)

for side in [x for x in ('L', 'R') if x in g]:
    pe = g[side]
    tx, ty = map(np.array, pe['top']); bx, by = map(np.array, pe['bottom'])
    o = np.array(g['outer'][side]); sp = np.array(g['spine'])
    top_y = lambda x: np.interp(x, tx, ty) if tx[0] < tx[-1] else np.interp(x, tx[::-1], ty[::-1])
    order_t = np.argsort(tx); order_b = np.argsort(bx)
    top_y = lambda x, a=tx[order_t], b=ty[order_t]: np.interp(x, a, b)
    bot_y = lambda x, a=bx[order_b], b=by[order_b]: np.interp(x, a, b)
    # corner x positions: where the outer line and the spine line meet the top and bottom curves (a few fixed-point steps)
    def meet(c, curve):
        y = curve(line_x(c, 700))
        for _ in range(6): y = curve(line_x(c, y))
        return line_x(c, y), y
    ox_t, oy_t = meet(o, top_y); ox_b, oy_b = meet(o, bot_y); sx_t, sy_t = meet(sp, top_y); sx_b, sy_b = meet(sp, bot_y)
    n_u, n_v = 360, 420
    sarc = np.linspace(0, S, n_u)                                  # along the paper, outer edge -> spine
    u = proj_from_arc(sarc)                                        # projected fraction, outer -> spine
    v = np.linspace(0, 1, n_v)
    U, V = np.meshgrid(u, v)
    xT = ox_t + (sx_t - ox_t) * U; yT = top_y(xT)
    xB = ox_b + (sx_b - ox_b) * U; yB = bot_y(xB)
    # Coons patch with straight side edges reduces to a loft between the top and bottom curves
    X = (1 - V) * xT + V * xB
    # straight chords between the corners, plus each edge's own curl; the curl fades toward the middle of the page
    cT = oy_t + (sy_t - oy_t) * U; cB = oy_b + (sy_b - oy_b) * U
    Y = (1 - V) * cT + V * cB + .6 * ((1 - V) ** 3 * (yT - cT) + V ** 3 * (yB - cB))
    # flat text coordinates: the left flat page runs outer(0) -> spine(FW); the right one spine(0) -> outer(FW)
    fxs = sarc / S * FW
    FX = np.broadcast_to(fxs if side == 'L' else FW - fxs, X.shape); FY = V * FH
    if side == 'R' and 'L' in g: FX = FX + FW                                  # right page sits at x FW..2FW in the text image
    x0, x1 = int(X.min()) - 2, int(X.max()) + 3; y0, y1 = int(Y.min()) - 2, int(Y.max()) + 3
    gy, gx = np.mgrid[y0:y1, x0:x1]
    pts = np.stack([X.ravel(), Y.ravel()], 1)
    mx = griddata(pts, FX.ravel(), (gx, gy), method='linear').astype(np.float32)
    my = griddata(pts, FY.ravel(), (gx, gy), method='linear').astype(np.float32)
    a = cv2.remap(alpha, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    a = np.nan_to_num(np.clip(a, 0, 1))
    # ink: a touch of spread, slightly uneven density, warm near-black, printed into the paper (multiply)
    a = cv2.GaussianBlur(a, (0, 0), .35)
    rng = np.random.default_rng(7); noise = cv2.GaussianBlur(rng.random(a.shape).astype(np.float32), (0, 0), 1.2)
    noise = (noise - noise.mean()) / (noise.std() + 1e-6)
    a = np.clip(a * (0.96 + 0.03 * noise), 0, 1)
    ink = np.array([0.10, 0.11, 0.125], np.float32)                # BGR, warm black
    region = img[y0:y1, x0:x1]
    region[:] = region * (1 - a[..., None] * (1 - ink))
cv2.imwrite(out, np.clip(img * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
print('wrote', out)
