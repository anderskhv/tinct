# Writes text.html: the passage typeset flat as two book pages (left: original, right: modern English),
# paragraphs aligned across the pages, black ink on transparent. text.cjs screenshots it; warp.py bends it onto the photo.
# Usage: python3 -I textpages.py <flat page width> <flat page height> <out.html>
import sys, json

W, H, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
LEFT = [
    ('', 'You are a lover, borrow Cupid’s wings, And soar with them above a common bound.', True),
    ('ROMEO.', 'I am too sore enpierced with his shaft To soar with his light feathers, and so bound, I cannot bound a pitch above dull woe. Under love’s heavy burden do I sink.', False),
    ('MERCUTIO.', 'And, to sink in it, should you burden love; Too great oppression for a tender thing.', False),
    ('ROMEO.', 'Is love a tender thing? It is too rough, Too rude, too boisterous; and it pricks like thorn.', False),
    ('MERCUTIO.', 'If love be rough with you, be rough with love; Prick love for pricking, and you beat love down. Give me a case to put my visage in: <i>[Putting on a mask.]</i> A visor for a visor. What care I What curious eye doth quote deformities? Here are the beetle-brows shall blush for me.', False),
    ('BENVOLIO.', 'Come, knock and enter; and no sooner in But every man betake him to his legs.', False),
    ('ROMEO.', 'A torch for me: let wantons, light of heart, Tickle the senseless rushes with their heels; For I am proverb’d with a grandsire phrase, I’ll be a candle-holder and look on, The game was ne’er so fair, and I am done.', False),
    ('MERCUTIO.', '', False),
]
RIGHT = [
    ('MERCUTIO.', 'You’re a lover. Borrow Cupid’s wings and fly above ordinary limits.', False),
    ('ROMEO.', 'I’m too deeply pierced by his arrow to fly on his light feathers. I’m so weighed down that I can’t jump above this misery. I’m sinking under love’s heavy burden.', False),
    ('MERCUTIO.', 'And if you sink into it, you’d be a burden on love. That’s too much pressure for such a tender thing.', False),
    ('ROMEO.', 'Is love a tender thing? It’s too rough, too wild, too violent. It stings like a thorn.', False),
    ('MERCUTIO.', 'If love plays rough with you, play rough with love. If it pricks you, give it a prick back and beat it down. Give me a mask for my face. [He puts it on.] One mask over another! Who cares if someone spots my flaws? Let these bushy eyebrows blush for me.', False),
    ('BENVOLIO.', 'Come on, let’s knock and go in. As soon as we’re inside, everyone start dancing.', False),
    ('ROMEO.', 'A torch for me. Let people with light hearts dance and tickle the floor with their heels. I’ll follow the old saying: I’ll be a wallflower and just watch. The fun was never meant for me. I’m done.', False),
    ('MERCUTIO.', '', False),
]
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
.grid{{position:absolute;top:{round(H * MT)}px;left:0;width:{2 * W}px;height:{th}px;overflow:hidden;display:grid;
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
<div class="fo" style="left:{round(W * MO)}px;width:{tw}px;text-align:center">15</div>
<div class="fo" style="left:{W + round(W * MI)}px;width:{tw}px;text-align:center">16</div>
</body></html>'''
open(OUT, 'w').write(html)
json.dump({'W': W, 'H': H, 'fs': fs}, open(OUT.replace('.html', '.json'), 'w'))
