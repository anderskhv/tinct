# Turns the captured states (states.cjs) into an X-ready 7:8 MP4: a slow push-in toward the card, crossfades
# where the timeline asks for them. Run: python3 compose.py <statesdir> <out.mp4>
import json, subprocess, sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
T = json.load(open(f'{src}/timeline.json')); fps, sc = T['fps'], T['scale']
OW, OH = 1400, 1600
cache = {}
def load(f):
    if f not in cache:
        a = np.asarray(Image.open(f'{src}/{f}').convert('RGB'))
        h, w, _ = a.shape; W = round(h * 7 / 8); l = (W - w) // 2
        cache[f] = (np.concatenate([np.repeat(a[:, :1], l, 1), a, np.repeat(a[:, -1:], W - w - l, 1)], 1), l)
    return cache[f]
seq = []
for i, s in enumerate(T['timeline']):
    for k in range(s['frames']):
        prev = T['timeline'][i - 1]['f'] if i else None
        seq.append((s['f'], prev, min(1, (k + 1) / s['fade']) if s['fade'] and prev and k < s['fade'] else 1))
a0, l = load(seq[0][0]); H, Wp = a0.shape[:2]
x0, y0, x1, y1 = T['phrase']; cx, cy, cw, ch = T['finalCard']
fx = ((cx + cw / 2) * sc + l); fy = ((y0 + cy + ch) / 2) * sc
Z = 1.7; zh = H / Z; zw = zh * 7 / 8
ease = lambda t: t * t * (3 - 2 * t)
t0, t1 = round(0.5 * fps), round(2.6 * fps)
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for n, (f, prev, a) in enumerate(seq):
    img = load(f)[0].astype(np.float32)
    if a < 1: img = img * a + load(prev)[0].astype(np.float32) * (1 - a)
    t = ease(min(1, max(0, (n - t0) / (t1 - t0))))
    h = H + (zh - H) * t; w = min(Wp, h * 7 / 8)
    ccx = Wp / 2 + (fx - Wp / 2) * t; ccy = H / 2 + (fy - H / 2) * t
    L = max(0, min(ccx - w / 2, Wp - w)); Tp = max(0, min(ccy - h / 2, H - h))
    fr = Image.fromarray(img.clip(0, 255).astype(np.uint8)).resize((OW, OH), Image.LANCZOS, box=(L, Tp, L + w, Tp + h))
    ff.stdin.write(fr.tobytes())
ff.stdin.close(); ff.wait(); print('frames', len(seq), 'seconds', round(len(seq) / fps, 1))
