# Web-ready texture tiles for the leather book, made from the round 6 photographs (../scroll/*.jpg).
#  leather-grain.webp: neutral grey (mean 128), seamless, 560 px drawn at 280 CSS px; overlay-blend it over the book's
#    own cover colour (--nr-cloth-top/--nr-cloth-bottom), exactly as board-cloth.webp is used today.
#  paper-grain.webp: near-white (mean ~251), seamless, 1024 px drawn at 512 CSS px; multiply it over --nr-paper in
#    every theme. Its grain moves ink/paper contrast by under 2% (DESIGN-RULES 2.10): sd 0.66%, p1-p99 -1.7%..+1.4%.
# Usage: python3 make-tiles.py ../scroll/leather.jpg ../scroll/paper.jpg
import sys
import cv2, numpy as np
def seamless(a):
    h, w = a.shape; b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    wy = 1 - np.abs(np.linspace(-1, 1, h)); wx = 1 - np.abs(np.linspace(-1, 1, w))
    m = np.clip(np.minimum.outer(wy, wx) * 3, 0, 1)
    return a * m + b * (1 - m)
def grain(path, crop, sigma):
    g = cv2.imread(path, 0).astype(np.float32)
    r = g / cv2.GaussianBlur(g, (0, 0), sigma)
    h, w = r.shape; y, x = (h - crop) // 2, (w - crop) // 2
    return seamless(r[y:y + crop, x:x + crop])
leather, paper = sys.argv[1:3]
L = grain(leather, 1584, 40); L = cv2.resize(L, (560, 560), interpolation=cv2.INTER_AREA)
L = np.clip(128 + (L - L.mean()) * .6 * 128, 0, 255)          # .6: the amplitude used in rounds 8b and 9
cv2.imwrite('leather-grain.webp', L.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 70])
P = grain(paper, 1024, 40)
P = np.clip(P / np.percentile(P, 99.7) * 255, 0, 255)
cv2.imwrite('paper-grain.webp', P.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
for f, a in (('leather-grain.webp', L), ('paper-grain.webp', P)):
    print(f, a.shape, 'mean %.1f sd %.2f' % (a.mean(), a.std()))
