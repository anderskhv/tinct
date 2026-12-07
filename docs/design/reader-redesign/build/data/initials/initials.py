# Generated engraved initials: the agreed frame (dark square #1d1914, paper double rule, letter in paper fill with an ink
# outline that carves the ornament) with a motif picked per chapter and details varied by a seed (the chapter number).
import math, random

PAPER, INK = '#efe7d2', '#1d1914'


def _f(v):
    return f'{v:.2f}'.rstrip('0').rstrip('.')


def waves(R):
    g = []
    for r, (y, op) in enumerate(((57.5, .55), (52.5, .4), (47.5, .26))):
        ph = R.uniform(0, 3) + r * 1.5
        d = f'M6 {_f(y)}'
        x = 6 - ph
        d = f'M{_f(x)} {_f(y)}'
        while x < 62:
            a = R.uniform(2.2, 3.2)
            d += f' q3 {_f(-a)} 6 0'
            x += 6
        g.append(f'<path d="{d}" stroke-opacity="{op}" clip-path="url(#cl)"/>')
    for cx, s in ((11, 1), (57, -1)):   # curling crests in the top corners
        g.append(f'<path d="M{_f(cx - 4 * s)} 15 c{_f(1 * s)} -6 {_f(8 * s)} -7 {_f(9 * s)} -2 c{_f(.6 * s)} 3 {_f(-2.6 * s)} 4 {_f(-3.6 * s)} 2.2 c{_f(-.8 * s)} -1.4 .2 -2.6 {_f(1.4 * s)} -2"/>')
    for _ in range(6):
        x = R.choice((R.uniform(9, 17), R.uniform(51, 59)))
        g.append(f'<circle cx="{_f(x)}" cy="{_f(R.uniform(38, 44))}" r=".55" fill="{PAPER}" stroke="none" fill-opacity=".45"/>')
    return ''.join(g)


def rope(R):
    g = [f'<rect x="7.4" y="7.4" width="53.2" height="53.2" stroke-opacity=".38" stroke-width=".5"/>',
         f'<rect x="10.6" y="10.6" width="46.8" height="46.8" stroke-opacity=".38" stroke-width=".5"/>']
    st = []
    n = 20
    for side in range(4):
        for i in range(n):
            t = 9 + i * (50 / n) + .6
            x1, y1, x2, y2 = t, 7.6, t + 1.9, 10.4
            if side == 1: x1, y1, x2, y2 = 60.4, t, 57.6, t + 1.9
            if side == 2: x1, y1, x2, y2 = 68 - t, 60.4, 68 - t - 1.9, 57.6
            if side == 3: x1, y1, x2, y2 = 7.6, 68 - t, 10.4, 68 - t - 1.9
            st.append(f'M{_f(x1)} {_f(y1)}Q{_f((x1 + x2) / 2 + .5)} {_f((y1 + y2) / 2 - .5)} {_f(x2)} {_f(y2)}')
    g.append(f'<path d="{" ".join(st)}" stroke-opacity=".62" stroke-width=".75"/>')
    for cx, cy in ((9, 9), (59, 9), (59, 59), (9, 59)):   # reef knots at the corners
        g.append(f'<circle cx="{cx}" cy="{cy}" r="2.6" fill="{INK}" stroke-opacity=".75"/><path d="M{cx - 1.6} {cy}h3.2M{cx} {cy - 1.6}v3.2" stroke-opacity=".6" stroke-width=".6"/>')
    return ''.join(g)


def harpoons(R):
    g = []
    for s in (1, -1):
        x0, x1 = (12, 55) if s == 1 else (56, 13)
        y0, y1 = 57, 13
        g.append(f'<path d="M{x0} {y0}L{x1} {y1}" stroke-opacity=".55" stroke-width="1.1"/>')
        # the iron: a barbed head and a toggle
        dx, dy = (x1 - x0), (y1 - y0)
        L = math.hypot(dx, dy); ux, uy = dx / L, dy / L; px, py = -uy, ux
        tip = (x1 + ux * 5.5, y1 + uy * 5.5)
        b1 = (x1 + px * 2.6 - ux * .5, y1 + py * 2.6 - uy * .5)
        b2 = (x1 - px * 2.6 - ux * .5, y1 - py * 2.6 - uy * .5)
        g.append(f'<path d="M{_f(b1[0])} {_f(b1[1])}L{_f(tip[0])} {_f(tip[1])}L{_f(b2[0])} {_f(b2[1])}" stroke-opacity=".7" stroke-width="1"/>')
        g.append(f'<path d="M{_f(x1 - ux * 3 + px * 1.4)} {_f(y1 - uy * 3 + py * 1.4)}l{_f(ux * 2.4 + px * 1.6)} {_f(uy * 2.4 + py * 1.6)}" stroke-opacity=".6" stroke-width=".8"/>')
        # a coil of line at the butt
        g.append(f'<ellipse cx="{x0 - s * 1}" cy="{y0 + 1}" rx="3.2" ry="1.6" stroke-opacity=".45" stroke-width=".7"/>')
    for cx, cy in ((34, 8.5), (8.5, 34), (59.5, 34)):
        g.append(f'<path d="M{cx} {cy - 1.8}l1.8 1.8l-1.8 1.8l-1.8-1.8z" fill="{PAPER}" fill-opacity=".45" stroke="none"/>')
    return ''.join(g)


def patchwork(R):
    g = ['<g clip-path="url(#cl)">']
    s = 8.5
    off = R.uniform(0, 3)
    for k in range(-8, 9):
        c = k * s + off
        g.append(f'<path d="M{_f(c)} 0L{_f(c + 68)} 68M{_f(c + 68)} 0L{_f(c)} 68" stroke-opacity=".22" stroke-width=".55"/>')
    # every other lozenge filled faintly, as in a pieced quilt
    for i in range(-1, 10):
        for j in range(-1, 10):
            if (i + j) % 2:
                continue
            cx, cy = i * s + off + s / 2, j * s + s / 2
            g.append(f'<path d="M{_f(cx)} {_f(cy - s / 2)}L{_f(cx + s / 2)} {_f(cy)}L{_f(cx)} {_f(cy + s / 2)}L{_f(cx - s / 2)} {_f(cy)}z" fill="{PAPER}" fill-opacity=".07" stroke="none"/>')
    g.append('</g>')
    # cross-stitches along the inner rule
    st = ''.join(f'M{_f(x - .9)} 8.1l1.8 1.8M{_f(x + .9)} 8.1l-1.8 1.8M{_f(x - .9)} 58.1l1.8 1.8M{_f(x + .9)} 58.1l-1.8 1.8' for x in range(10, 60, 4))
    g.append(f'<path d="{st}" stroke-opacity=".5" stroke-width=".5"/>')
    return ''.join(g)


def rigging(R):
    g = []
    for x, s in ((11, 1), (57, -1)):
        g.append(f'<path d="M{x} 8.5V60" stroke-opacity=".55" stroke-width="1.1"/>')                 # mast
        g.append(f'<path d="M{x} 10L{x + s * 14} 60M{x} 10L{x + s * 7} 60" stroke-opacity=".36" stroke-width=".55"/>')   # shrouds
        rl = ''.join(f'M{_f(x + s * (7 * (y - 10) / 50))} {y}L{_f(x + s * (14 * (y - 10) / 50))} {y}' for y in range(16, 60, 4))
        g.append(f'<path d="{rl}" stroke-opacity=".3" stroke-width=".45"/>')                          # ratlines
        g.append(f'<path d="M{x} 9l{s * 7} 1.6l{-s * 7} 1.6" fill="{PAPER}" fill-opacity=".35" stroke-opacity=".5" stroke-width=".5"/>')  # pennant
        g.append(f'<path d="M{x - 4} {_f(22 + R.uniform(-.4, .4))}h8M{x - 3} 36h6" stroke-opacity=".5" stroke-width=".8"/>')    # yards
    g.append('<path d="M8 61.5c8 -2.6 44 -2.6 52 0" stroke-opacity=".5" stroke-width=".8"/>')   # the rail
    return ''.join(g)


def shells(R):
    g = []
    for k, (cx, cy, rot) in enumerate(((10.5, 10.5, 45), (57.5, 10.5, 135), (57.5, 57.5, 225), (10.5, 57.5, 315))):
        n = 5
        rays = ''.join(f'M0 0L{_f(9 * math.cos(math.radians(a)))} {_f(9 * math.sin(math.radians(a)))}' for a in (-50 + i * 25 for i in range(n)))
        arc = 'M' + ' '.join(f'{_f(9.4 * math.cos(math.radians(a)))} {_f(9.4 * math.sin(math.radians(a)))}' + ('' if i == 0 else '') for i, a in enumerate(range(-55, 56, 5)))
        sc = 'M' + _f(9.6 * math.cos(math.radians(-55))) + ' ' + _f(9.6 * math.sin(math.radians(-55)))
        for i in range(5):
            a0, a1 = -55 + i * 22, -55 + (i + 1) * 22
            am = (a0 + a1) / 2
            sc += f' Q{_f(11.6 * math.cos(math.radians(am)))} {_f(11.6 * math.sin(math.radians(am)))} {_f(9.6 * math.cos(math.radians(a1)))} {_f(9.6 * math.sin(math.radians(a1)))}'
        g.append(f'<g transform="translate({cx - 4 * math.cos(math.radians(rot))} {cy - 4 * math.sin(math.radians(rot))}) rotate({rot})">'
                 f'<path d="{rays}" stroke-opacity=".5" stroke-width=".6"/><path d="{sc}" stroke-opacity=".7" stroke-width=".85"/>'
                 '<path d="M-1.6 -1.2h3.2v2.4h-3.2z" stroke-opacity=".5" stroke-width=".5"/></g>')
    dots = ''.join(f'<circle cx="{_f(34 + 25 * math.cos(a))}" cy="{_f(34 + 25 * math.sin(a))}" r=".55"/>' for a in (i * math.pi / 18 for i in range(36)))
    g.append(f'<g fill="{PAPER}" fill-opacity=".4" stroke="none">{dots}</g>')
    return ''.join(g)


def vines(R):
    curl = ('<path d="M5.5 22 C5.5 11 11 5.5 22 5.5"/><path d="M9 18 c0-5 3-8.5 8-9 c3 0 4.5 2.4 3.2 4.4 c-1.3 1.8-4 1-3.6-1"/><path d="M7.5 27 c2.5-1 4-3 4-6"/><path d="M27 7.5 c-1 2.5-3 4-6 4"/>'
            '<ellipse cx="13.5" cy="24" rx="3" ry="1.3" transform="rotate(-60 13.5 24)"/><ellipse cx="24" cy="13.5" rx="3" ry="1.3" transform="rotate(-30 24 13.5)"/><circle cx="9.2" cy="9.2" r="1.3"/>')
    return f'<g stroke-opacity=".72">' + ''.join(f'<g transform="rotate({r} 34 34)">{curl}</g>' for r in (0, 90, 180, 270)) + '</g>'


MOTIFS = {'waves': waves, 'rope': rope, 'harpoons': harpoons, 'patchwork': patchwork, 'rigging': rigging, 'shells': shells, 'vines': vines}
_uid = [0]


def engraved(L, motif, seed, hatch=True):
    R = random.Random(seed)
    _uid[0] += 1
    cid = f'cl{_uid[0]}'
    hat = ''
    if hatch:   # engraver's ground: fine horizontal hatching inside the inner rule
        hat = '<g stroke="%s" stroke-opacity=".085" stroke-width=".42">' % PAPER + ''.join(f'<path d="M6 {_f(y)}H62"/>' for y in [6.6 + i * 1.45 for i in range(39)]) + '</g>'
    body = MOTIFS[motif](R).replace('url(#cl)', f'url(#{cid})')
    return (f'<span class="dc" aria-hidden="true"><svg viewBox="0 0 68 68"><defs><clipPath id="{cid}"><rect x="5" y="5" width="58" height="58"/></clipPath></defs>'
            f'<rect width="68" height="68" fill="{INK}"/>'
            f'<rect x="2.5" y="2.5" width="63" height="63" fill="none" stroke="{PAPER}" stroke-opacity=".75" stroke-width=".9"/>'
            f'<rect x="4.6" y="4.6" width="58.8" height="58.8" fill="none" stroke="{PAPER}" stroke-opacity=".35" stroke-width=".6"/>'
            f'{hat}<g fill="none" stroke="{PAPER}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">{body}</g>'
            f'<text x="34" y="{49 if L == 'Q' else 51}" text-anchor="middle" font-family="EB Garamond, Georgia, serif" font-size="50" font-weight="500" fill="{PAPER}" stroke="{INK}" stroke-width="3.4" paint-order="stroke">{L}</text></svg></span>')
