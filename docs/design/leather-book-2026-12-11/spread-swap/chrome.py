# Shared: re-sets the app's chrome (dark ink on the light room) as light ink on a dark background.
# The ink is measured against its own background row by row (90th percentile of the row across a widened window),
# so the old room's shadows and vertical gradients carry nothing over.
import numpy as np
LIGHT = np.array([.88, .91, .93], np.float32)            # BGR, warm off-white
def relight(S, bg, boxes, ink_l=.16, pad=60):
    out = bg.copy(); H, W = S.shape[:2]
    for x0, y0, x1, y1 in boxes:
        X0, X1 = max(0, x0 - pad), min(W, x1 + pad)
        L = S[y0:y1, x0:x1].mean(2)
        local = np.percentile(S[y0:y1, X0:X1].mean(2), 90, axis=1)[:, None]
        a = np.clip((local - L) / np.maximum(local - ink_l, 1e-3), 0, 1)
        a = np.clip((a - .1) / .9, 0, 1)[..., None]
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - a) + LIGHT * a
    return out
