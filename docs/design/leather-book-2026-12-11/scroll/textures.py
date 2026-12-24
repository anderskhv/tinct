# Turns the Grok texture photos into the three web textures the scrolling view uses:
#  paper.jpg  - a vertically tiling strip of paper, graded to the round 3 page colour, lighting flattened
#  leather.jpg - navy leather for the spine border and the top border of each sheet
#  cloth.jpg  - the room: dark slate linen, flattened and darkened so it stays quiet
import cv2, numpy as np
def flatten(img, sigma):
    f = img.astype(np.float32); low = cv2.GaussianBlur(f, (0, 0), sigma)
    return f / np.maximum(low, 1) * low.reshape(-1, 3).mean(0)
def grade(f, target):
    return np.clip(f * (np.array(target, np.float32) / f.reshape(-1, 3).mean(0)), 0, 255)
def tile_v(f, overlap):
    h = f.shape[0]; a = f[:overlap]; b = f[h - overlap:]
    w = np.linspace(0, 1, overlap, dtype=np.float32)[:, None, None]
    out = f[:h - overlap].copy(); out[:overlap] = b * (1 - w) + a * w
    return out
p = flatten(cv2.imread('photos/paper-1.jpg'), 120)
p = grade(p, (219, 230, 236))
p = tile_v(p, 300)
cv2.imwrite('paper.jpg', p.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
l = flatten(cv2.imread('photos/leather-1.jpg'), 150)
l = grade(l, (58, 37, 24))
cv2.imwrite('leather.jpg', l[:, :1584].astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
c = flatten(cv2.imread('photos/cloth-1.jpg'), 200)
c = grade(c, (46, 42, 41))
cv2.imwrite('cloth.jpg', c.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
for n in ('paper', 'leather', 'cloth'): print(n, cv2.imread(n + '.jpg').shape)
