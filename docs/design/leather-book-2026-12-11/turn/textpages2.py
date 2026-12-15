# Writes text.html: the passage typeset flat as two book pages (left: original, right: modern English),
# paragraphs aligned across the pages, black ink on transparent. text.cjs screenshots it; warp.py bends it onto the photo.
# Usage: python3 -I textpages.py <flat page width> <flat page height> <out.html>
import sys, json

W, H, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
ROWS = json.load(open(sys.argv[4]))[int(sys.argv[5]):]
LEFT = [(r[0][0], r[0][1], len(r) > 2) for r in ROWS]
RIGHT = [(r[1][0], r[1][1], len(r) > 2) for r in ROWS]
FOL = (sys.argv[6], sys.argv[7])
# margins as fractions of the flat page: outer (includes the visible page stack), spine side, top, bottom
MO, MI, MT, MB = .12, .11, .095, .09
tw = round(W * (1 - MO - MI)); th = round(H * (1 - MT - MB))
fs = W / 37            # about 54 characters a line: reading size
lh = fs * 1.36

def cell(sp, text, cont):
    s = f'<div class="sp">{sp}</div>' if sp else ''
    if text: s += f'<p class="{"c" if cont else ""}">{text}</p>'
    return f'<div class="cell">{s}</div>'

rows = ''.join(cell(*l) + cell(*r) for l, r in zip(LEFT, RIGHT))
html = f'''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;1,7..72,400&display=block" rel="stylesheet">
<style>
*{{margin:0;padding:0;box-sizing:border-box}} html,body{{background:transparent;width:{2 * W}px;height:{H}px;overflow:hidden}}
.pg{{position:absolute;top:0;width:{W}px;height:{H}px}} .pg.L{{left:0}} .pg.R{{left:{W}px}}
.grid{{position:absolute;top:{round(H * MT)}px;left:0;width:{2 * W}px;height:{th}px;overflow:hidden;display:grid;align-content:start;
  grid-template-columns:{round(W * MO)}px {tw}px {round(W * MI) * 2}px {tw}px;
  font:400 {fs:.2f}px/{lh:.2f}px "Literata",serif;color:#000;font-optical-sizing:auto;font-kerning:normal;hyphens:manual}}
.cell:nth-child(odd){{grid-column:2}} .cell:nth-child(even){{grid-column:4}}
.sp{{font-size:.84em;letter-spacing:.05em;padding-left:1em}}
p{{text-align:justify;text-indent:1em}} p.c{{text-indent:0}}
.rh{{position:absolute;top:{round(H * .052)}px;font:400 {fs * .62:.2f}px/1 "Literata",serif;letter-spacing:.3em;color:#000}}
.fo{{position:absolute;bottom:{round(H * .045)}px;font:400 {fs * .72:.2f}px/1 "Literata",serif;color:#000}}
</style></head><body>
<div class="rh" style="left:{round(W * MO)}px;width:{tw}px;text-align:center">ORIGINAL</div>
<div class="rh" style="left:{W + round(W * MI)}px;width:{tw}px;text-align:center">MODERN ENGLISH · AI</div>
<div class="grid">{rows}</div>
<div class="fo" style="left:{round(W * MO)}px;width:{tw}px;text-align:center">{FOL[0]}</div>
<div class="fo" style="left:{W + round(W * MI)}px;width:{tw}px;text-align:center">{FOL[1]}</div>
</body></html>'''
open(OUT, 'w').write(html)
json.dump({'W': W, 'H': H, 'fs': fs}, open(OUT.replace('.html', '.json'), 'w'))
