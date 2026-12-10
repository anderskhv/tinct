# Writes rail-before-after.html: the iPhone Duo side-rail proposal, before vs after, on the outer display
# and on the inner display opened like a book. Text: Moby-Dick ch. 1 (from reference F025).
# Run: python3 -I make-rail.py ch1.json   then render with render.cjs.
import json, sys, html
ps = json.load(open(sys.argv[1]))
ps[0] = ps[0][ps[0].index('Call me'):]
FLOW = ''.join(f'<p>{html.escape(p)}</p>' for p in ps[1:])   # a page that starts at paragraph 2

def flow(w, h, k, lh, fs, gap=60):
    return (f'<div class="win" style="width:{w}px;height:{h}px">'
            f'<div class="flow" style="height:{h}px;column-width:{w}px;column-gap:{gap}px;left:{-k*(w+gap)}px;font-size:{fs}px;line-height:{lh}px">{FLOW}</div></div>')

PLAY = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>'
BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
T = '<span class="tt">t</span>'
AA = '<span class="aa">Aa</span>'
BOOK = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M6 4.5h11.5v15H6a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 6 4.5z"/><path d="M4.5 16.5A1.5 1.5 0 0 1 6 15h11.5M8.5 4.5v10.5"/></svg>'
CHAT = '<span class="ast">⁂</span>'
def rail_items(dark):
    return (f'<div class="rail{" dk" if dark else ""}">'
            f'<span class="ri" title="Back to the library">{BACK}</span><i class="gap"></i>'
            f'<span class="ri" title="Edition">{BOOK}</span><span class="ri" title="Appearance">{AA}</span><i class="gap"></i>'
            f'<span class="ri" title="Chat">{CHAT}</span><span class="ri" title="Listen">{PLAY}</span><i class="gap"></i>'
            f'<span class="ri" title="Tinct menu">{T}</span></div>')
BATT = '<svg width="22" height="11" viewBox="0 0 22 11"><rect x=".5" y=".5" width="18" height="10" rx="3" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="13" height="7" rx="1.6" fill="currentColor"/><rect x="19.6" y="3.5" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".5"/></svg>'

def sysstrip(x, w, h, dark=False):
    c = '#d9d3c4' if dark else '#1a1712'
    return (f'<div class="sys" style="left:{x}px;width:{w}px;height:{h}px;color:{c}">'
            f'<i class="cam"></i><span class="clock">9:41</span>{BATT}</div>')

# ---------- outer display, 466 x 678 ----------
OW, OH, SYS = 466, 678, 44
FS, LH = 19, 28.5
def outer(after):
    s = [f'<div class="scr paper" style="width:{OW}px;height:{OH}px">']
    if not after:
        s.append(sysstrip(OW - SYS, SYS, OH))
        cw = OW - SYS
        s.append(f'<div class="ptop" style="width:{cw - 40}px"><b>Moby-Dick</b><span class="dot">·</span><span class="pill">1 · Loomings<span class="cv2">∨</span></span><span class="ic">{PLAY}{T}</span></div>')
        top, lines = 74, 19
    else:
        RW = 56
        s.append(sysstrip(OW - RW, RW, OH))
        s.append(f'<div class="railbox" style="left:{OW - RW}px;width:{RW}px;top:104px">{rail_items(False)}</div>')
        cw = OW - RW
        s.append(f'<div class="rhd" style="left:0;width:{cw}px;top:20px">Moby-Dick · 1 · Loomings <span class="cv">∨</span></div>')
        top, lines = 48, 20
    tw = cw - 52
    s.append(f'<div class="pb" style="left:26px;top:{top}px">{flow(tw, round(lines * LH), 0, LH, FS)}</div>')
    s.append(f'<div class="pfoot" style="width:{cw}px">page 3 of 20 · 11% of chapter</div>')
    s.append(f'<div class="count">{lines} lines</div></div>')
    return ''.join(s)

# ---------- inner display, opened like a book, 951 x 669, fold at 475.5 ----------
IW, IH, FOLD = 951, 669, 475.5
FS2, LH2 = 17.5, 26.25
def spread(after):
    s = [f'<div class="scr room" style="width:{IW}px;height:{IH}px">']
    if not after:
        cw = IW - SYS
        s.append(sysstrip(cw, SYS, IH, dark=True))
        s.append(f'<div class="hdr" style="width:{cw}px"><span class="bk">{BACK}</span><span class="mid"><b>Moby-Dick</b> <span class="d">·</span> <i>Chapter 1 — Loomings</i> <span class="d">·</span> <span class="ed">original · 1851</span> <span class="cv">∨</span></span><span class="ri">{PLAY}{AA}{T}</span></div>')
        pw, ph, top = 435, 545, 70
        cx = cw / 2
        lines = 16
        rhl, rhr = 'MOBY-DICK', 'LOOMINGS'
    else:
        RW = 56
        s.append(sysstrip(IW - RW, RW, IH, dark=True))
        s.append(f'<div class="railbox" style="left:{IW - RW}px;width:{RW}px;top:104px">{rail_items(True)}</div>')
        pw, ph, top = 405, 604, 18
        cx = FOLD
        lines = 18
        rhl, rhr = 'MOBY-DICK', '1 · LOOMINGS <span class="cv">∨</span>'
    bx = cx - pw
    s.append(f'<div class="cloth" style="left:{bx - 7}px;top:{top - 7}px;width:{2 * pw + 14}px;height:{ph + 14}px"></div>')
    out, inn = 44, 32
    tw = pw - out - inn
    th = round(lines * LH2)
    for k, (x, ml, rh, fol) in enumerate([(bx, out, rhl, 2), (cx, inn, rhr, 3)]):
        s.append(f'<div class="pg {"L" if k == 0 else "R"}" style="left:{x}px;top:{top}px;width:{pw}px;height:{ph}px">'
                 f'<div class="rh{" tap" if after else ""}">{rh}</div>'
                 f'<div class="pb" style="left:{ml}px;top:62px">{flow(tw, th, k, LH2, FS2)}</div>'
                 f'<div class="fol">{fol}</div></div>')
    s.append(f'<div class="sfoot" style="left:{bx}px;width:{2 * pw}px;top:{top + ph + 16}px">14% of chapter</div>')
    s.append(f'<div class="foldmark" style="left:{FOLD - 12}px"></div>')
    if not after:
        s.append(f'<div class="miss" style="left:{cx}px;width:{FOLD - cx}px;top:{top + ph + 30}px"></div>')
    s.append(f'<div class="count">{lines} lines a page</div></div>')
    return ''.join(s)

def dev(inner, w, h):
    return f'<div class="dev" style="width:{w + 24}px;height:{h + 24}px"><div class="in">{inner}</div></div>'

def note(head, items):
    return f'<div class="note"><div class="k">{head}</div>' + ''.join(f'<p>{i}</p>' for i in items) + '</div>'

page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Duo side rail</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap">
<style>
:root{{--paper:#ede8dc;--ink:#1a1712;--meta:#6a6256;--acc:#1f4a5c;--room:#1c1d19;--serif:'EB Garamond',Georgia,serif;--ui:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}}
*{{box-sizing:border-box}}
html{{background:#2b2b28}}
body{{margin:0;background:#2b2b28;color:#eee7d0;font-family:var(--ui);padding:44px 48px 56px;width:2120px}}
h1{{font:500 30px 'EB Garamond',serif;margin:0 0 6px;color:#f2ecdb}}
.lede{{font:15px/1.5 var(--ui);color:#b8b29f;max-width:1100px;margin:0 0 34px}}
.row{{display:flex;gap:34px;align-items:flex-start;margin-bottom:46px}}
.col{{display:flex;flex-direction:column;gap:14px}}
.k{{font:700 11px var(--ui);letter-spacing:.08em;text-transform:uppercase;color:#8b8676;margin-bottom:6px}}
.k.after{{color:#d6bd7d}}
.note{{width:300px;padding-top:8px}}
.note p{{font:14.5px/1.5 var(--ui);color:#d8d2bf;margin:0 0 10px}}
.note p b{{color:#f2ecdb;font-weight:600}}
.dev{{position:relative;background:#0c0c0b;border-radius:44px;padding:12px;box-shadow:0 0 0 1.5px #3a3a36,0 18px 40px rgba(0,0,0,.45)}}
.dev .in{{border-radius:33px;overflow:hidden;position:relative}}
.scr{{position:relative;overflow:hidden}}
.paper{{background:var(--paper);color:var(--ink)}}
.room{{background:#1c1d19}}
.sys{{position:absolute;top:0;display:flex;flex-direction:column;align-items:center;gap:10px;padding-top:16px;font:600 12px var(--ui);z-index:3}}
.sys .cam{{width:13px;height:13px;border-radius:50%;background:#0c0c0b;box-shadow:0 0 0 2px #26261f;margin-bottom:6px}}
.railbox{{position:absolute;z-index:3}}
.rail{{display:flex;flex-direction:column;align-items:center;gap:22px;color:var(--ink)}}
.rail .ri{{display:flex;height:22px;align-items:center;justify-content:center}}
.rail .gap{{display:block;width:14px;height:1px;background:currentColor;opacity:.18;margin:-6px 0}}
.rail .ast{{font:500 21px var(--serif);color:var(--acc);line-height:1}}
.rail.dk .ast{{color:#8fb3c2}}
.rail.dk{{color:#e8e2d2}}
.tt{{font:500 21px var(--serif);line-height:1}}
.aa{{font:600 16px var(--ui);line-height:1}}
.ptop{{position:absolute;left:22px;top:16px;height:44px;display:flex;align-items:center;gap:8px;font:16px var(--serif)}}
.ptop b{{font:600 17px var(--serif)}}
.ptop .dot{{color:var(--meta)}}
.ptop .pill{{font:italic 15px var(--serif);background:rgba(32,26,19,.07);border-radius:999px;padding:4px 14px;display:flex;gap:18px}}
.ptop .cv2{{font-style:normal;font-size:12px;color:var(--meta)}}
.ptop .ic{{margin-left:auto;display:flex;gap:26px;align-items:center}}
.ptop .tt{{font-size:19px}}
.rhd{{position:absolute;text-align:center;font:400 14px var(--serif);letter-spacing:.16em;font-variant:small-caps;text-transform:lowercase;color:var(--meta)}}
.cv{{font-variant:normal;letter-spacing:0;font-size:11px;color:var(--meta)}}
.pb{{position:absolute}}
.win{{position:relative;overflow:hidden}}
.flow{{position:absolute;top:0;column-fill:auto;font-family:var(--serif);text-align:justify;hyphens:auto;-webkit-hyphens:auto}}
.flow p{{margin:0;text-indent:1em}}
.pfoot{{position:absolute;left:0;bottom:24px;text-align:center;font:13px var(--serif);color:var(--meta)}}
.count{{position:absolute;right:auto;left:0;bottom:0;display:none}}
.hdr{{position:absolute;left:0;top:0;height:56px;background:#141511;display:flex;align-items:center;padding:0 18px;color:#e8e2d2;font:15px var(--serif)}}
.hdr .bk{{display:flex;color:#cfc8b6}}
.hdr .mid{{flex:1;text-align:center;white-space:nowrap}}
.hdr .mid b{{font-weight:600}}
.hdr .mid i{{color:#cfc8b6}}
.hdr .d{{color:#8d876f}}
.hdr .ed{{font-variant:small-caps;text-transform:lowercase;letter-spacing:.12em;font-size:13px;color:#cfc8b6}}
.hdr .ri{{display:flex;gap:22px;align-items:center}}
.cloth{{position:absolute;background:linear-gradient(180deg,#2b392a,#212c21);border-radius:4px;box-shadow:0 10px 30px rgba(0,0,0,.5)}}
.pg{{position:absolute;background:var(--paper);color:var(--ink);overflow:hidden}}
.pg.L{{background:linear-gradient(90deg,#efeadf 0,#ede8dc 88%,#ddd7c9 100%)}}
.pg.R{{background:linear-gradient(90deg,#cfc8b8 0,#e2dccf 7%,#e9e4d8 22%,#e8e3d7 100%)}}
.pg .rh{{position:absolute;top:28px;left:0;right:0;text-align:center;font:400 12px var(--serif);letter-spacing:.2em;color:var(--meta)}}
.pg .rh.tap{{color:#4e473d}}
.pg .fol{{position:absolute;left:0;right:0;bottom:20px;text-align:center;font:13px var(--serif);color:var(--meta)}}
.sfoot{{position:absolute;text-align:center;font:13px var(--serif);color:#8d876f}}
.foldmark{{position:absolute;top:0;bottom:0;width:24px;background:repeating-linear-gradient(180deg,rgba(214,189,125,.0) 0 8px,rgba(214,189,125,.0) 8px 16px);border-left:1px dashed rgba(214,189,125,.75);border-right:1px dashed rgba(214,189,125,.75);z-index:4;pointer-events:none}}
.miss{{position:absolute;height:0;border-top:2px solid #e0735a;z-index:5}}
.miss span{{position:absolute;top:8px;left:50%;transform:translateX(-50%);white-space:nowrap;font:600 12px var(--ui);color:#fff;background:#c4553d;padding:3px 8px;border-radius:5px}}
.legend{{font:13px var(--ui);color:#b8b29f;margin-top:-28px}}
.legend i{{display:inline-block;width:18px;height:12px;border-left:1px dashed #d6bd7d;border-right:1px dashed #d6bd7d;vertical-align:-1px;margin-right:6px}}
</style></head><body>
<h1>iPhone Duo: Tinct's controls move to the side rail</h1>
<p class="lede">Apple's rule for iPhone Duo is that toolbars sit on a vertical rail at the side, together with the clock, the camera and the Dynamic Island. This happens on the closed outer display and on the open inner display in landscape. Left: the redesign as its current rules would lay it out on this device. Right: the proposal. Both screens get the same rail: ← library, edition, Aa, ⁂ chat, ▶ and the t menu. iPhone Duo sizes are from Apple's screenshot specifications (outer 466×678 pt, inner 951×669 pt). The rail's width and side are assumed until we can test on the device.</p>

<div class="row">
  <div class="col"><div class="k">Closed · outer display · before</div>{dev(outer(False), OW, OH)}</div>
  {note('What happens today', ['The system already puts the clock and camera on the side. Tinct\'s own bar still takes a row at the top: title, chapter pill, ▶, t.', 'Controls sit in two places: system on the side, Tinct on top.', '<b>19 lines</b> on the page.'])}
  <div class="col"><div class="k after">Closed · outer display · after</div>{dev(outer(True), OW, OH)}</div>
  {note('Proposal', ['<b>One rail, the same on both screens</b>, top to bottom: ← library · edition, Aa · ⁂ chat, ▶ · t.', 'Book and chapter become a quiet running head. A tap opens contents, as the pill does today.', 'Same foot. <b>20 lines</b>: one more line, a few characters narrower.', 'New on a phone-sized screen: ←, edition, Aa and chat. The phone keeps its top bar; only iPhone Duo gets the rail.'])}
</div>

<div class="row">
  <div class="col"><div class="k">Open like a book · inner display · before</div>{dev(spread(False), IW, IH)}</div>
  <div class="col"><div class="k after">Open like a book · inner display · after</div>{dev(spread(True), IW, IH)}</div>
</div>
<p class="legend"><i></i>where the screen folds (its width is assumed)</p>
<div class="row">
  {note('What happens today', ['At 951 pt wide the current rules choose the desktop layout. The dark header takes 56 pt across the top.', 'The book is centred in the space left of the system strip, so <b>its spine sits 22 pt left of the real fold</b>: the printed gutter and the screen\'s crease don\'t line up. The first letters of every line on the right page sit in the fold (red mark: spine to fold), and the header\'s title runs across it.', '<b>16 lines</b> a page.'])}
  {note('Proposal', ['<b>The same rail as the closed screen.</b> The header\'s controls move onto it: ← library, edition, Aa, ▶, t. ⁂ chat is new as a direct button; it stays in the t menu too.', 'The book title is the left running head. The chapter with ∨ is the right running head and opens contents, as the header\'s chapter line does today.', 'The book is centred on the fold, so <b>the spine is the crease</b>. Nothing tappable sits in the fold.', 'No header row, so the pages are taller: <b>18 lines</b> a page, slightly narrower.'])}
  {note('What stays the same', ['Every control, panel and gesture. The page turn, cards, ribbon and foot are unchanged.', 'iPad, desktop and ordinary phones are not affected. The rail appears only where the system puts its own controls on the side.', 'Opening the phone keeps the reader\'s place and the rail on the same edge.'])}
</div>
</body></html>'''
open('rail-before-after.html', 'w').write(page)
print('ok')
