# Writes one book page typeset flat (black ink on transparent) for the single-page view.
# Usage: python3 -I textpage1.py <W> <H> <out.html> <rows.json> <start row> <folio> <chars per line> <edition 0|1>
import sys, json, re
W, H, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
ROWS = json.load(open(sys.argv[4]))[int(sys.argv[5]):]
FOL, CPL, ED = sys.argv[6], float(sys.argv[7]), int(sys.argv[8])
# margins as fractions of the flat page: spine side (left), outer (right, includes the visible page stack), top, bottom
MI, MO, MT, MB = .11, .095, .085, .085
tw = round(W * (1 - MI - MO)); th = round(H * (1 - MT - MB))
fs = tw / (CPL * .53); lh = fs * 1.4
paras = ''
for r in ROWS:
    sp, text = r[ED]; cont = len(r) > 2
    text = re.sub(r'_([^_]+)_', r'<i>\1</i>', text)        # stage directions are marked _like this_ in the edition data
    paras += '<div class="blk">' + (f'<div class="sp">{sp}</div>' if sp else '') + f'<p class="{"c" if cont else ""}">{text}</p></div>'
html = f'''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;1,7..72,400&display=block" rel="stylesheet">
<style>
*{{margin:0;padding:0;box-sizing:border-box}} html,body{{background:transparent;width:{W}px;height:{H}px;overflow:hidden}}
.col{{position:absolute;top:{round(H * MT)}px;left:{round(W * MI)}px;width:{tw}px;height:{th}px;overflow:hidden;
  font:400 {fs:.2f}px/{lh:.2f}px "Literata",serif;color:#000;font-optical-sizing:auto;font-kerning:normal;hyphens:auto}}
.sp{{font-size:.84em;letter-spacing:.05em;padding-left:1em}}
p{{text-align:justify;text-indent:1em}} p.c{{text-indent:0}}
.rh{{position:absolute;top:{round(H * .042)}px;left:{round(W * MI)}px;width:{tw}px;text-align:center;font:400 {fs * .62:.2f}px/1 "Literata",serif;letter-spacing:.3em;color:#000}}
.fo{{position:absolute;bottom:{round(H * .036)}px;left:{round(W * MI)}px;width:{tw}px;text-align:center;font:400 {fs * .72:.2f}px/1 "Literata",serif;color:#000}}
</style></head><body lang="en">
<div class="rh">ROMEO AND JULIET</div>
<div class="col">{paras}</div>
<div class="fo">{FOL}</div>
</body></html>'''
open(OUT, 'w').write(html)
json.dump({'W': W, 'H': H, 'fs': fs}, open(OUT.replace('.html', '.json'), 'w'))
