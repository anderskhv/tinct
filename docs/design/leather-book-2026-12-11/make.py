# Writes one HTML page per material variant: the current Compare layout (Romeo and Juliet, Act 1 Scene 4,
# no paragraph numbers) set on Grok-painted desk, leather and paper.
# Run: python3 make.py  (then node render.cjs)
import html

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

V = {
    'calf-walnut': dict(name='Brown calf on walnut', desk='desk-walnut', leather='leather-brown', ribbon='#a8823a', ribbon2='#7a5a22',
                        chrome='rgba(238,226,204,.80)', chrome2='rgba(238,226,204,.55)', head='#6b4a2b', light='120% 0%'),
    'oxblood-green': dict(name='Oxblood calf on a green leather desk', desk='desk-green-blotter', leather='leather-oxblood', ribbon='#b8954a', ribbon2='#86672a',
                          chrome='rgba(240,232,210,.88)', chrome2='rgba(240,232,210,.62)', head='#7a2c26', light='100% 0%', deskpos='center 62%/124% auto', band='rgba(10,20,12,.55)'),
    'morocco-felt': dict(name='Green morocco on charcoal felt', desk='desk-felt', leather='leather-green', ribbon='#7d2630', ribbon2='#561820',
                         chrome='rgba(240,238,232,.82)', chrome2='rgba(240,238,232,.58)', head='#2f5a3a', light='110% 0%'),
    'navy-linen': dict(name='Navy pebble-grain on linen', desk='desk-linen', leather='leather-navy', ribbon='#e9e1cf', ribbon2='#bdb39d',
                       chrome='rgba(52,46,38,.78)', chrome2='rgba(52,46,38,.55)', head='#1c2a4a', light='100% 0%'),
}

# Page geometry at 1440 x 780 (the screenshot was 2000 x 1084; everything is scaled by 0.72)
BOOK = dict(x=52, y=76, w=1336, h=664)
SQ = 11          # cover board showing around the page block
STACK = 5        # page edges visible at the fore-edge

def curve_poly(side):
    """clip-path for one page: the top and bottom edges dip a few px as they run into the gutter."""
    pts_top, pts_bot = [], []
    n = 24
    for i in range(n + 1):
        t = i / n                       # 0 at the outer edge, 1 at the gutter
        d = 0 if t < .72 else 4.5 * ((t - .72) / .28) ** 2.2
        x = (t if side == 'L' else 1 - t) * 100
        pts_top.append(f'{x:.2f}% {d:.2f}px')
        pts_bot.append(f'{x:.2f}% calc(100% - {d:.2f}px)')
    return 'polygon(' + ', '.join(pts_top + pts_bot[::-1]) + ')'

def para(sp, text, cont):
    s = ''
    if sp: s += f'<div class="sp">{sp}</div>'
    if text: s += f'<p class="{"c" if cont else ""}">{text}</p>'
    return f'<div class="cell">{s}</div>'

def page(key, v):
    rows = ''.join(para(*l) + para(*r) for l, r in zip(LEFT, RIGHT))
    B = BOOK
    pw = (B['w'] - 2 * SQ) / 2
    return f'''<!doctype html><html><head><meta charset="utf-8"><title>{html.escape(v["name"])}</title>
<link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;1,7..72,400&family=EB+Garamond:ital@0;1&display=block" rel="stylesheet">
<style>
:root{{--ribbon:{v["ribbon"]};--ribbon2:{v["ribbon2"]};--chrome:{v["chrome"]};--chrome2:{v["chrome2"]}}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1440px;height:780px;overflow:hidden;background:#222}}
.desk{{position:absolute;inset:0;background:url(materials/{v["desk"]}.jpg) {v.get("deskpos","center/cover")}}}
.desk::before{{content:"";position:absolute;left:0;right:0;top:0;height:70px;background:linear-gradient(180deg,{v.get("band","transparent")},transparent);z-index:1}}
.desk::after{{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 80% 75% at 50% 50%,transparent 55%,rgba(0,0,0,.28) 100%)}}
header{{position:absolute;top:0;left:0;right:0;height:52px;display:flex;align-items:center;justify-content:center;gap:12px;
  font:400 17px/1 "EB Garamond",serif;color:var(--chrome);letter-spacing:.01em;text-shadow:0 1px 2px rgba(0,0,0,.18)}}
header i{{color:var(--chrome2);font-size:15px}} header b{{font-weight:400;color:var(--chrome2)}}
.nav{{position:absolute;top:378px;font:300 28px/1 system-ui;color:var(--chrome2)}}
.foot{{position:absolute;top:752px;left:0;right:0;text-align:center;font:400 13px/1 "EB Garamond",serif;color:var(--chrome2)}}
.book{{position:absolute;left:{B["x"]}px;top:{B["y"]}px;width:{B["w"]}px;height:{B["h"]}px}}
.shadow{{position:absolute;inset:6px -4px -10px 8px;border-radius:8px;box-shadow:18px 26px 46px rgba(0,0,0,.45),6px 8px 12px rgba(0,0,0,.35)}}
.cover{{position:absolute;inset:0;border-radius:5px 5px 5px 5px;background:url(materials/{v["leather"]}.jpg) center/180% auto;
  box-shadow:inset 0 0 0 1px rgba(0,0,0,.35),inset 1px 2px 1px rgba(255,255,255,.14),inset -2px -3px 6px rgba(0,0,0,.45)}}
.cover::after{{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(135deg,rgba(255,240,210,.10),transparent 40%,rgba(0,0,0,.18))}}
.hb{{position:absolute;left:50%;width:18px;margin-left:-9px;height:4px;border-radius:2px;opacity:.85;
  background:repeating-linear-gradient(90deg,{v["head"]} 0 2px,#c9b98e 2px 4px);box-shadow:0 1px 2px rgba(0,0,0,.5)}}
.block{{position:absolute;top:{SQ}px;bottom:{SQ}px;width:{pw}px}}
.block.L{{left:{SQ}px}} .block.R{{right:{SQ}px}}
.edges{{position:absolute;inset:0}}
.block.L .edges{{box-shadow:{",".join(f"-{i}px {i*.6:.1f}px 0 {'#d3cab8' if i%2 else '#efe9dc'}" for i in range(1,STACK+1))},-{STACK+1}px {STACK*.6+1:.1f}px 3px rgba(0,0,0,.35)}}
.block.R .edges{{box-shadow:{",".join(f"{i}px {i*.6:.1f}px 0 {'#d3cab8' if i%2 else '#efe9dc'}" for i in range(1,STACK+1))},{STACK+1}px {STACK*.6+1:.1f}px 3px rgba(0,0,0,.35)}}
.paper{{position:absolute;inset:0;background:url(materials/paper-ivory.jpg) center/cover}}
.block.L .paper{{clip-path:{curve_poly("L")};background-position:left center}}
.block.R .paper{{clip-path:{curve_poly("R")};background-position:right center}}
.paper::after{{content:"";position:absolute;inset:0}}
.block.L .paper::after{{background:
  linear-gradient(90deg,rgba(60,45,25,.10) 0,transparent 2.5%,transparent 70%,rgba(255,252,240,.10) 82%,rgba(70,55,35,.08) 90%,rgba(50,38,22,.24) 96.5%,rgba(30,22,12,.46) 100%),
  linear-gradient(180deg,rgba(255,250,235,.06),transparent 30%,transparent 80%,rgba(60,45,25,.06))}}
.block.R .paper::after{{background:
  linear-gradient(270deg,rgba(60,45,25,.10) 0,transparent 2.5%,transparent 70%,rgba(255,252,240,.10) 82%,rgba(70,55,35,.07) 90%,rgba(50,38,22,.22) 96.5%,rgba(30,22,12,.44) 100%),
  linear-gradient(180deg,rgba(255,250,235,.05),transparent 30%,transparent 80%,rgba(60,45,25,.06))}}
.light{{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 90% 120% at {v["light"]},rgba(255,236,200,.07),transparent 60%),
  linear-gradient(115deg,rgba(255,244,220,.06),transparent 45%,rgba(0,0,0,.05))}}
.crease{{position:absolute;left:50%;top:{SQ}px;bottom:{SQ}px;width:2px;margin-left:-1px;background:linear-gradient(180deg,rgba(20,14,8,.0),rgba(20,14,8,.55) 3%,rgba(20,14,8,.55) 97%,rgba(20,14,8,0))}}
.lbl{{position:absolute;top:{SQ+28}px;font:400 10.5px/1 "Literata",serif;letter-spacing:.32em;color:#8b8172;mix-blend-mode:multiply}}
.grid{{position:absolute;top:{SQ+56}px;left:{SQ}px;right:{SQ}px;display:grid;grid-template-columns:73px 536px 98px 536px 1fr;row-gap:0;
  font:400 16px/21.8px "Literata",serif;color:#26211b;mix-blend-mode:multiply;font-optical-sizing:auto;text-rendering:optimizeLegibility;hyphens:manual}}
.cell:nth-child(odd){{grid-column:2}} .cell:nth-child(even){{grid-column:4}}
.sp{{font-size:13.4px;letter-spacing:.04em;padding-left:16px;line-height:20px;margin-top:0;color:#2e2821}}
p{{text-align:justify;text-indent:16px;text-shadow:0 0 .4px rgba(38,33,27,.35)}} p.c{{text-indent:0}}
.folio{{position:absolute;left:50%;bottom:{SQ+20}px;transform:translateX(-50%);font:400 11px/1 "Literata",serif;color:#8b8172;mix-blend-mode:multiply}}
.ribbon{{position:absolute;left:calc(50% + 10px);top:{SQ-2}px;width:7px;height:{B["h"]-SQ+8}px;opacity:.92;
  background:linear-gradient(90deg,var(--ribbon2),var(--ribbon) 30%,color-mix(in srgb,var(--ribbon) 85%,white) 50%,var(--ribbon) 66%,var(--ribbon2));
  clip-path:polygon(0 0,100% 0,100% 100%,50% calc(100% - 5px),0 100%);filter:drop-shadow(1px 1.5px 1px rgba(0,0,0,.35))}}
.ribbon::after{{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.06) 0 1px,transparent 1px 3px),
  linear-gradient(90deg,rgba(20,14,8,.22),transparent 60%),linear-gradient(180deg,rgba(0,0,0,.3),transparent 5%,transparent 93%,rgba(0,0,0,.2) 97%,transparent)}}
</style></head><body>
<div class="desk"></div>
<header><span>Romeo and Juliet</span><b>·</b><i>Act 1, Scene 4</i></header>
<div class="nav" style="left:18px">‹</div><div class="nav" style="right:18px">›</div>
<div class="book">
  <div class="shadow"></div><div class="cover"></div>
  <div class="hb" style="top:{SQ-4}px"></div><div class="hb" style="bottom:{SQ-4}px"></div>
  <div class="block L"><div class="edges"></div><div class="paper"></div></div>
  <div class="block R"><div class="edges"></div><div class="paper"></div></div>
  <div class="crease"></div><div class="light"></div>
  <div class="lbl" style="left:{SQ}px;width:{pw}px;text-align:center">ORIGINAL</div>
  <div class="lbl" style="right:{SQ}px;width:{pw}px;text-align:center">MODERN ENGLISH · AI</div>
  <div class="grid">{rows}</div>
  <div class="folio">15</div>
  <div class="ribbon"></div>
</div>
<div class="foot">36% of chapter</div>
</body></html>'''

for k, v in V.items():
    open(f'{k}.html', 'w').write(page(k, v))
print('wrote', ', '.join(V))
