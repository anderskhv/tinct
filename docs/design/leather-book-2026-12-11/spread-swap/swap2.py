# The spread screenshot in the round 3/4 style: the whole frame becomes the photograph (navy book on dark slate
# cloth), the page content is the screenshot's own, multiplied into the photographed paper at the same positions,
# and the app's chrome (header, arrows, progress line) is re-set light on dark at the same positions.
# Usage: python3 -I swap2.py <screenshot.png> <navy-2.jpg> <out.png>
import sys
import cv2, numpy as np
from chrome import relight
shot, photo, out = sys.argv[1:4]
S = cv2.imread(shot).astype(np.float32) / 255.
P = cv2.GaussianBlur(cv2.imread(photo).astype(np.float32) / 255., (0, 0), .8)
H, W = S.shape[:2]
S_SPINE, S_LP, S_TOP, S_BOT, S_RCOVER = 720, 63, 89, 843, 1395
P_SPINE, P_LP, P_TOP, P_BOT, P_RCOVER = 1407, 276, 92, 1460, 2545
sxL = (S_SPINE - S_LP) / (P_SPINE - P_LP); sxR = (S_RCOVER - S_SPINE) / (P_RCOVER - P_SPINE); sy = (S_BOT - S_TOP) / (P_BOT - P_TOP)
xs = np.arange(W, dtype=np.float32); ys = np.arange(H, dtype=np.float32)
px = np.where(xs < S_SPINE, P_SPINE + (xs - S_SPINE) / sxL, P_SPINE + (xs - S_SPINE) / sxR)
py = P_TOP + (ys - S_TOP) / sy
mx, my = np.meshgrid(px, py)
frame = cv2.remap(P, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
# page content as a multiply layer (as swap.py)
paper = cv2.GaussianBlur(cv2.dilate(S, np.ones((9, 9), np.uint8)), (0, 0), 3)
ratio = np.clip(S / np.maximum(paper, 1e-3), 0, 1); ratio = np.where(ratio > .975, 1, ratio)
area = np.zeros((H, W), np.float32); area[100:836, 100:704] = 1; area[100:836, 738:1352] = 1
frame = frame * (1 - (1 - ratio) * area[..., None])
# chrome: header, page arrows, progress line

frame = relight(S, frame, [(0, 0, W, 58), (6, 430, 36, 470), (W - 36, 430, W - 6, 470), (650, 866, 790, 894)])
cv2.imwrite(out, np.clip(frame * 255 + .5, 0, 255).astype(np.uint8)); print('wrote', out)
