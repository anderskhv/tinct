#!/usr/bin/env python3
"""Cloth colour per book, taken from its cover. See ../../DATA.md § 2.

  python3 cloth.py <covers dir> <out.json>
  python3 cloth.py --check <covers dir> <existing.json>     exit 1 when the table is out of date

<covers dir> is app/public/covers/v2. For each book the "<id>@2x.webp" file is read; a book with no @2x
file uses "<id>.webp". Needs Pillow (already used by app/scripts/prepare-lighthouse-release.py).
The result depends only on the cover file: fixed size, fixed seed, no clock.

Rule
  1. Shrink the cover to 120x180.
  2. Edge: the mean colour of the outer 4-px band. If its lightness is below 0.35, that is the source colour.
  3. Otherwise: take every pixel with lightness 0.08-0.45 and saturation >= 0.12, group them into 4 clusters
     (k-means, 12 rounds, seed 3). The largest cluster's centre is the source colour.
     A cover with fewer than 4 such pixels uses DEFAULT_SOURCE.
  4. Cloth: keep the source hue; clamp lightness to 0.16-0.24 and saturation to 0.15-0.50.
     top = lightness + 0.035, bottom = lightness - 0.01.
"""
import colorsys, json, os, random, sys
from PIL import Image

DEFAULT_SOURCE = (0x1d / 255, 0x19 / 255, 0x14 / 255)  # the ink colour; gives DEFAULT_CLOTH below


def hexc(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(c * 255))) for c in rgb)


def kmeans(px, k=4, it=12, seed=3):
    random.seed(seed)
    cs = random.sample(px, k)
    for _ in range(it):
        groups = [[] for _ in cs]
        for p in px:
            j = min(range(len(cs)), key=lambda i: sum((a - b) ** 2 for a, b in zip(p, cs[i])))
            groups[j].append(p)
        cs = [tuple(sum(c) / len(g) for c in zip(*g)) if g else cs[i] for i, g in enumerate(groups)]
    return sorted(((len(g), c) for g, c in zip(groups, cs)), reverse=True)


def clothify(src):
    h, l, s = colorsys.rgb_to_hls(*src)
    l2, s2 = min(.24, max(.16, l)), min(.5, max(.15, s))
    return hexc(colorsys.hls_to_rgb(h, l2 + .035, s2)), hexc(colorsys.hls_to_rgb(h, l2 - .01, s2))


def infer(path):
    im = Image.open(path).convert('RGB').resize((120, 180))
    W, H = im.size
    b = max(2, int(W * .04))
    edge = [im.getpixel((x, y)) for x in range(W) for y in range(H) if x < b or x >= W - b or y < b or y >= H - b]
    e = tuple(sum(c) / len(edge) / 255 for c in zip(*edge))
    src, how = e, 'edge'
    if colorsys.rgb_to_hls(*e)[1] >= .35:
        px = []
        for x in range(W):
            for y in range(H):
                r, g, bb = (c / 255 for c in im.getpixel((x, y)))
                _, ll, ss = colorsys.rgb_to_hls(r, g, bb)
                if .08 <= ll <= .45 and ss >= .12:
                    px.append((r, g, bb))
        if len(px) >= 4:
            src, how = kmeans(px)[0][1], 'dominant dark tone'
        else:
            src, how = DEFAULT_SOURCE, 'default'
    top, bottom = clothify(src)
    return {'top': top, 'bottom': bottom, 'how': how, 'source': hexc(src)}


def build(covers):
    ids = sorted({f[:-5].replace('@2x', '') for f in os.listdir(covers) if f.endswith('.webp')})
    books = {}
    for book in ids:
        two = os.path.join(covers, book + '@2x.webp')
        books[book] = infer(two if os.path.exists(two) else os.path.join(covers, book + '.webp'))
    top, bottom = clothify(DEFAULT_SOURCE)
    return {'default': {'top': top, 'bottom': bottom}, 'books': books}


if __name__ == '__main__':
    args = sys.argv[1:]
    check = args[:1] == ['--check']
    if check:
        args = args[1:]
    if len(args) != 2:
        sys.exit(__doc__)
    table = build(args[0])
    text = json.dumps(table, indent=1, sort_keys=True) + '\n'
    if check:
        if open(args[1]).read() != text:
            sys.exit('cloth table is out of date: run cloth.py again and commit the result')
        print('cloth table is current: %d books' % len(table['books']))
    else:
        open(args[1], 'w').write(text)
        print('wrote %d books to %s' % (len(table['books']), args[1]))
