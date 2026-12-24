# Writes scroll.html: the redesign's margin reader (one scrolling column, a sheet per chapter, notes column on the
# right) at its 1440 x 900 frame geometry (tokens/measurements.md, "Margin reader"), dressed in the round 3 materials:
# photographed paper for the sheets, navy leather for the spine and top borders, dark slate linen for the room.
# Text: Romeo and Juliet, Act 1 Scene 4 to the start of Scene 5, original edition, from the app's edition data.
# Usage: python3 -I make.py <edition json> <out.html>
import sys, json, re, html
ed, out = sys.argv[1], sys.argv[2]
ch = json.load(open(ed))['chapters']
def para(t):
    t = html.escape(t)
    t = re.sub(r'_([^_]+)_', r'<i>\1</i>', t)
    m = re.match(r'^([A-Z][A-Z .’\']+?)\.\s+(.*)$', t)
    if m: return f'<p><span class="sp">{m.group(1).title()}.</span> {m.group(2)}</p>'
    if t.startswith('[') or len(t) < 70:            # stage directions: bracketed, or a short line with no speaker
        return f'<p class="sd">{t}</p>'
    return f'<p>{t}</p>'
def sheet(c, end, first_initial):
    title, sub = c['title'].split(' — ')
    ps = c['paragraphs']
    body = ''.join(para(p) for p in ps)
    head = f'<div class="ch"><div class="cn">{html.escape(title.upper())}.</div><div class="ct">{html.escape(sub)}.</div><div class="cl"><span class="ast">⁂</span> primer · summary</div></div>'
    endl = '<div class="end"><div class="ast big">⁂</div><div class="cl">summary · next chapter →</div></div>' if end else ''
    return f'<section class="mpage{" endsheet" if end else ""}">{head}<div class="op">{body}</div>{endl}</section>'
s4 = sheet(ch[4], True, False)
s5 = sheet({'title': ch[5]['title'], 'paragraphs': ch[5]['paragraphs'][:12]}, False, True)
page = f'''<!doctype html><html><head><meta charset="utf-8"><title>Margin reader, leather</title>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=block" rel="stylesheet">
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:1440px;height:900px;overflow:hidden;background:#29292b url(cloth.jpg) center/cover fixed}}
:root{{--ink:#1a1712;--meta:#6a6256;--accent:#1f4a5c;--hd:#e8e1d1;--hd-dim:#8f897f;--yours:#c29a2e;--ai:#9fb0b6}}
.hdr{{position:absolute;top:0;left:0;width:1440px;height:56px;z-index:5;font:400 16px/56px "EB Garamond",serif;color:var(--hd)}}
.hdr .ctl{{position:absolute;top:0;transition:none}}
.hdr .ttl{{position:absolute;left:0;width:1440px;text-align:center}}
.hdr .bk{{font-weight:600;font-size:17px}} .hdr .chn{{font-style:italic}} .hdr .ed{{font-size:13px;letter-spacing:.14em}}
.hdr .dot{{color:var(--hd-dim);margin:0 7px}}
.mrs{{position:absolute;top:56px;left:0;width:1440px;height:830px;overflow-y:scroll;scrollbar-width:none;
  mask-image:linear-gradient(transparent,#000 12px,#000 calc(100% - 16px),transparent)}}
.mrs::-webkit-scrollbar{{display:none}}
.mrc{{position:relative;padding-top:36px;padding-bottom:200px}}
.mpage{{position:relative;margin-left:104px;width:984px;padding:84px 182px 56px;margin-bottom:28px;
  background:url(paper.jpg) 0 0/984px auto repeat-y;
  box-shadow:0 1px 2px rgba(0,0,0,.5),0 6px 22px rgba(0,0,0,.45)}}
.mpage.endsheet{{padding-bottom:64px}}
/* leather: down the spine side and along the top of each sheet */
.mpage::before{{content:"";position:absolute;left:-10px;top:-7px;width:10px;bottom:0;background:url(leather.jpg) 0 0/400px auto;box-shadow:inset -1px 0 1px rgba(0,0,0,.5)}}
.mpage::after{{content:"";position:absolute;left:-10px;top:-7px;right:0;height:7px;background:url(leather.jpg) 0 0/400px auto;box-shadow:inset 0 -1px 1px rgba(0,0,0,.5)}}
/* the paper's shade near the spine, as in the frames, plus a faint warm falloff at the outer edge */
.shade{{position:absolute;inset:0;pointer-events:none;background:
  linear-gradient(90deg,rgba(60,45,25,.20),rgba(60,45,25,.07) 30px,rgba(60,45,25,0) 70px),
  linear-gradient(270deg,rgba(60,45,25,.06),rgba(60,45,25,0) 24px)}}
.op{{font:400 21.5px/1.5 "EB Garamond",serif;color:var(--ink);text-align:justify;hyphens:auto;font-kerning:normal}}
.op p{{text-indent:1.2em}} .op p.sd{{font-style:italic;text-indent:0;padding-left:2.4em}}
.sp{{font-variant:small-caps;letter-spacing:.05em;font-size:1.04em}}
.ch{{text-align:center;margin-bottom:46px}}
.cn{{font:600 32px/1.2 "EB Garamond",serif;letter-spacing:.08em;color:var(--ink)}}
.ct{{font:italic 400 22px/1.4 "EB Garamond",serif;color:#3c372f;margin-top:10px}}
.cl{{font:400 12.5px/1 "EB Garamond",serif;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);margin-top:22px}}
.ast{{font-size:15px;margin-right:6px;letter-spacing:0}} .ast.big{{font-size:22px;color:var(--accent);margin:0 0 14px}}
.end{{text-align:center;margin-top:34px}} .end .cl{{margin-top:0}}
.u-ai{{text-decoration:underline;text-decoration-color:var(--ai);text-underline-offset:4px;text-decoration-thickness:1px}}
.u-yours{{text-decoration:underline;text-decoration-color:var(--yours);text-underline-offset:4px;text-decoration-thickness:1px}}
.mnotes{{position:absolute;left:1118px;top:0;width:300px}}
.mn{{position:absolute;left:0;width:300px;padding-left:16px}}
.mn .k{{position:absolute;left:-24px;top:1px;width:16px;font:400 13px/1 "EB Garamond",serif;text-align:right}}
.mn .lb{{font:400 10.5px/1 "EB Garamond",serif;letter-spacing:.18em;text-transform:uppercase;margin-bottom:8px}}
.mn .tx{{font:400 16px/1.45 "EB Garamond",serif;color:#cfc8b8}}
.mn.ai .k,.mn.ai .lb{{color:var(--ai)}} .mn.ai .tx{{color:#b9b3a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.mn.yours .k,.mn.yours .lb{{color:var(--yours)}} .mn.yours .tx{{font-style:italic;color:#e3dccb}}
</style></head><body>
<div class="hdr" id="hdr">
  <div class="ctl" style="left:30px;font-size:22px">&#8592;</div>
  <div class="ttl"><span class="bk">Romeo and Juliet</span><span class="dot">·</span><span class="chn" id="chn">Act 1, Scene 4 — A Street</span><span class="dot ctl2">·</span><span class="ed ctl2">ORIGINAL ∨</span></div>
  <div class="ctl" style="left:1306px;font-size:15px">&#9654;</div>
  <div class="ctl" style="left:1352px;font-size:19px">Aa</div>
  <div class="ctl" style="left:1400px;font-size:19px">t</div>
</div>
<div class="mrs" id="mrs"><div class="mrc" id="mrc">{s4}{s5}<div class="mnotes" id="mnotes"></div></div></div>
<script>
// paper shade layer in every sheet
document.querySelectorAll('.mpage').forEach(s => {{ const d = document.createElement('div'); d.className = 'shade'; s.prepend(d); }});
// two notes, each level with its passage (note top = top of the passage's first line box - 2px)
const NOTES = [
  {{find: 'Queen Mab', cls: 'ai', lb: 'explain', tx: 'Mercutio’s fairy queen, tiny as an agate stone, who drives through sleepers’ brains and brings them the dreams they wish for.'}},
  {{find: 'Some consequence yet hanging in the stars', cls: 'yours', lb: 'your note', tx: 'Romeo feels the ending coming before the party even starts.'}},
];
function mark(find, cls) {{
  const w = document.createTreeWalker(document.querySelector('.mpage'), NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) {{ const i = n.data.indexOf(find); if (i >= 0) {{
    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + find.length);
    const s = document.createElement('span'); s.className = 'u-' + cls; r.surroundContents(s); return s; }} }}
}}
document.fonts.ready.then(() => {{
  const col = document.getElementById('mnotes'), base = document.getElementById('mrc').getBoundingClientRect().top;
  NOTES.forEach((nt, i) => {{ const s = mark(nt.find, nt.cls); const top = s.getClientRects()[0].top - base - 2;
    const d = document.createElement('div'); d.className = 'mn ' + nt.cls; d.style.top = top + 'px';
    d.innerHTML = `<div class="k">${{i + 1}}</div><div class="lb">${{nt.lb}}</div><div class="tx">${{nt.tx}}</div>`; col.appendChild(d); }});
  window.READY = true;
}});
// quiet: 0 = lit, 1 = quiet (M-09): controls fade out, the title dims
window.setQuiet = q => {{ document.querySelectorAll('.hdr .ctl,.hdr .ctl2').forEach(e => e.style.opacity = 1 - q);
  const t = document.querySelector('.hdr .ttl'); t.style.opacity = 1 - .55 * q; }};
</script></body></html>'''
open(out, 'w').write(page)
