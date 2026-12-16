// Delight study (16 Dec 2026): prototypes on the leather book reference. Design only; nothing here is wired to the app.
//
// Every study is a pure function of time: setup(variant) builds what it needs, frame(t) puts everything where it is t ms
// in. capture.cjs records them frame by frame (smooth video whatever the machine), and ?play=<study>&v=after plays one
// live. Variant 'before' is what the reader does today; 'after' is the proposal.
//
// The leaf engine (class Leaf) is the heart of the motion studies: a page (or a board) cut into thin vertical strips,
// each placed by the leaf's bend, foreshortened as seen from above with a little perspective (a lifted leaf grows
// slightly toward you), lit from the upper left, and casting a soft shadow on the page under it.

const $ = (s, r = document) => r.querySelector(s)
const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e }
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const seg = (t, a, b) => clamp((t - a) / (b - a))
function bezier(x1, y1, x2, y2) {                    // CSS cubic-bezier(), solved for x
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => { x = clamp(x); let t = x; for (let i = 0; i < 10; i++) { const d = X(t) - x; if (Math.abs(d) < 1e-6) break; t = clamp(t - d / (dX(t) || 1e-6)) } return Y(t) }
}
const E = { inOut: bezier(.45, 0, .2, 1), out: bezier(.22, .8, .24, 1), turn: bezier(.36, .02, .2, 1), back: bezier(.3, 1.45, .5, 1), in: bezier(.5, 0, .9, .5) }

let K, G, fx, cursorEl, labelEl
const D = 5600                                       // viewer distance (px): how much a lifted leaf grows toward you

function geom() {
  const b = K.book, W = b.clientWidth, H = b.clientHeight
  return { W, H, mid: W / 2, L: b.offsetLeft, T: b.offsetTop, phone: document.documentElement.classList.contains('phone'), ov: { l: .0224 * H, r: .0247 * H, t: .0067 * H, b: .0135 * H } }
}

// ——— content ————————————————————————————————————————————————————————————————————————————————————————————————————————
const sp = (n, first) => `<div class="sp"${first ? ' style="margin-top:0"' : ''}>${n}.</div>`
const pv = (t) => `<p class="v">${t}</p>`
const page = (rh, body, fo) => `<div class="rh">${rh}</div>${body}<div class="fo">${fo}</div>`
const SPREADS = {
  next: { where: 'Act 1 · Scene 4',
    l: page('Original', sp('Benvolio', 1) + pv('Come, knock and enter; and no sooner in, But every man betake him to his legs.') + sp('Romeo') + pv('A torch for me: let wantons light of heart Tickle the senseless rushes with their heels; For I am proverb’d with a grandsire phrase, I’ll be a candle-holder and look on; The game was ne’er so fair, and I am done.') + sp('Mercutio') + pv('Tut, dun’s the mouse, the constable’s own word: If thou art Dun, we’ll draw thee from the mire Of this sir-reverence love, wherein thou stickest Up to the ears. Come, we burn daylight, ho.'), 17),
    r: page('Modern English · AI', sp('Benvolio', 1) + pv('Come on, knock and go in. As soon as we’re inside, everyone start dancing.') + sp('Romeo') + pv('Give me a torch. Let the carefree ones dance on the rushes. I’ll follow the old saying: hold the candle and watch. The game is never better than when you quit.') + sp('Mercutio') + pv('Hush, quiet as a mouse, as the constable says. If you’re stuck in the mud of this love, we’ll pull you out. Come on, we’re wasting daylight.'), 18) },
  balcony: { where: 'Act 2 · Scene 2',
    l: page('Original', sp('Romeo', 1) + pv('But soft, what light through yonder window breaks? It is the east, and Juliet is the sun. Arise, fair sun, and kill the envious moon, Who is already sick and pale with grief, That thou her maid art far more fair than she.') + sp('Juliet') + pv('Ay me.') + sp('Romeo') + pv('She speaks. O, speak again, bright angel, for thou art As glorious to this night, being o’er my head, As is a wingèd messenger of heaven.'), 38),
    r: page('Modern English · AI', sp('Romeo', 1) + pv('But wait, what light is breaking through that window? It is the east, and Juliet is the sun. Rise, beautiful sun, and kill the jealous moon, who is already sick and pale with grief because you, her servant, are far more beautiful than she is.') + sp('Juliet') + pv('Oh, my.') + sp('Romeo') + pv('She speaks. Oh, speak again, bright angel. You are as glorious tonight, shining above me, as a winged messenger from heaven.'), 39) },
  end: { where: 'Act 5 · Scene 3',
    l: page('Original', sp('Prince', 1) + pv('A glooming peace this morning with it brings; The sun for sorrow will not show his head. Go hence, to have more talk of these sad things; Some shall be pardon’d, and some punishèd: For never was a story of more woe Than this of Juliet and her Romeo.') + '<p class="v" style="margin-top:.6em"><i>[Exeunt.]</i></p>', 132),
    r: page('Modern English · AI', sp('Prince', 1) + pv('This morning brings a gloomy peace. The sun is too sad to show itself. Go now, and talk more about these sad things. Some will be pardoned, and some punished. For there was never a story more full of sorrow than this one of Juliet and her Romeo.') + '<p class="v" style="margin-top:.6em"><i>[They all leave.]</i></p>' +
      '<div class="finis"><div class="fl">❦</div><div class="fn">Finis</div><div class="fd">Finished 16 December 2026</div></div>', 133) },
  // The flyleaf carries today's title page, unchanged (Anders, 16 Dec 2026: "we already have a page where you select
  // editions today, dont redesign that one"): production's .nr-tp from NrFrontMatter.tsx, its sizes from opening/styles.css.
  // Two changes only (Anders, 16 Dec): the whole-book line (⁂ over Primer · Character gallery · Summary, plain and spaced as today's)
  // and the account line moves to the foot of the page, on a band a shade darker than the paper.
  // r: as it opens; rc: the pointer over Modern English (production's hover outline).
  // Original is the default edition from now on (Anders, 16 Dec 2026); Romeo and Juliet's original is rated Hard (4 dots).
  flyleaf: { r: flyleafHTML(), rc: flyleafHTML('m') },
  // the chapter's first page exactly as production sets it today (head, rule, Primer · Summary, the hint line; a drop
  // cap where the book has one, as in prose): none of it changes in Book mode
  // the flyleaf's back is a clean page, so page 1 opens on the right (Anders, 16 Dec)
  prologue: { where: 'Prologue', l: '', r1: `<div class="chd"><div class="cn">Prologue.</div><div class="pl">Primer<b>·</b>Summary</div>
    <div class="hint">Highlight any passage to have it explained, simplified, or to ask about it.</div></div>
    <p class="sd">[Enter Chorus.]</p><div class="sp" style="margin:.1em 0 0 1em">Chorus.</div>
    <div class="verse"><div>Two households, both alike in dignity,</div><div>In fair Verona, where we lay our scene,</div><div>From ancient grudge break to new mutiny,</div><div>Where civil blood makes civil hands unclean.</div><div>From forth the fatal loins of these two foes</div><div>A pair of star-cross’d lovers take their life;</div><div>Whose misadventur’d piteous overthrows</div><div>Doth with their death bury their parents’ strife.</div><div>The fearful passage of their death-mark’d love,</div><div>And the continuance of their parents’ rage,</div><div>Which, but their children’s end, nought could remove,</div><div>Is now the two hours’ traffic of our stage;</div><div>The which, if you with patient ears attend,</div><div>What here shall miss, our toil shall strive to mend.</div></div><p class="sd" style="margin-top:.3em">[Exit.]</p><div class="fo">1</div>`,
    r: `<div class="chd"><div class="cn">Act I. Scene I.</div><div class="pl">Primer<b>·</b>Summary</div></div>
    <p class="sd">A public place.</p><p class="sd">[Enter Sampson and Gregory armed with swords and bucklers.]</p>
    <div class="sp">Sampson.</div><p class="v">Gregory, on my word, we’ll not carry coals.</p>
    <div class="sp">Gregory.</div><p class="v">No, for then we should be colliers.</p>
    <div class="sp">Sampson.</div><p class="v">I mean, if we be in choler, we’ll draw.</p>
    <div class="sp">Gregory.</div><p class="v">Ay, while you live, draw your neck out o’ the collar.</p>
    <div class="sp">Sampson.</div><p class="v">I strike quickly, being moved.</p>
    <div class="sp">Gregory.</div><p class="v">But thou art not quickly moved to strike.</p>
    <div class="sp">Sampson.</div><p class="v">A dog of the house of Montague moves me.</p><div class="fo">2</div>` },
}
function flyleafHTML(hover) {
  const pill = (k, name, on) => `<span class="nr-tp-pill ${k}${on ? ' is-on' : ''}${hover === k ? ' is-hover' : ''}">${name}</span>`
  return `<div class="flyleaf"><div class="nr-tp">
    <div class="nr-tp-author">William Shakespeare</div><div class="nr-tp-title">Romeo and Juliet</div>
    <div class="nr-tp-pills">${pill('o', 'Original', true)}${pill('m', 'Modern English · AI')}</div>
    <div class="nr-tp-difficulty">Difficulty <span class="nr-tp-dots">●●●●○</span></div>
    <div class="nr-tp-whole"><div class="nr-ast">⁂</div><span>Primer</span><b>·</b><span>Character gallery</span><b>·</b><span>Summary</span></div></div>
    <div class="nr-tp-band"><span><i>an account keeps your place on every device</i> · <span class="nr-act">create one</span></span></div>
    </div>`
}
let start                                            // the page's own spread, kept at init
// The turn tab: shown only while the pointer is over the book; gone the moment a key turns the page (until the pointer
// moves again); never on touch. o: its opacity, hot: the pointer is on it.
let TAB
function turnTab(o, hot = false) {
  if (!TAB || !TAB.isConnected) { TAB = el('div', 'turntab'); TAB.textContent = '›'; fx.append(TAB) }
  TAB.style.opacity = o.toFixed(3); TAB.classList.toggle('hot', hot)
  return TAB
}
function setSpread(key) {
  const s = key === 'start' ? start : SPREADS[key]
  setPages(s.l, s.r); if (s.where) $('#where').textContent = s.where
}
const pageL = () => $('.page.l', K.book), pageR = () => $('.page.r', K.book)
function setPages(l, r) {
  if (l != null && pageL().innerHTML !== l) pageL().innerHTML = l
  if (r != null && pageR().innerHTML !== r) pageR().innerHTML = r
}

// ——— faces ———————————————————————————————————————————————————————————————————————————————————————————————————————————
// A page face: the book's own page, cut from the plate (so a turning leaf is exactly the paper it lifts off: same tone,
// grain and fold), with a copy of a page's text. side 'r' = a right-hand page, 'l' = a left-hand one. The cut leaves
// out the stack at the fore-edge (a single leaf has none) and is stretched by about 3% to the page's width.
// tile: true uses the handoff's paper tile instead (small pieces: the lifted corner).
const faceCache = {}
// a paper leaf is the page without its stack, inset top and bottom (near the spine the leaves bow and the board shows)
const leafBox = () => { const cut = .03 * G.H, top = .028 * G.H; return { cut, top, w: G.mid - cut, h: G.H - top - .036 * G.H } }
function pageLeaf(o) { const b = leafBox(); return new Leaf({ w: b.w, h: b.h, top: b.top, ...o }) }
function pageURL(side) {
  if (faceCache[side]) return faceCache[side]
  const dpr = devicePixelRatio || 1, { cut, top, h } = leafBox(), w = G.mid - cut, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x0 = side === 'r' ? 160 + G.mid : 160 + cut
  c.getContext('2d').drawImage(K.canvas, x0 * dpr, (160 + top) * dpr, w * dpr, h * dpr, 0, 0, c.width, c.height)
  return (faceCache[side] = c.toDataURL('image/png'))
}
function paperFace(html, side, w, h, { tile = false } = {}) {
  const b = leafBox(); w ??= b.w; h ??= b.h
  const f = el('div', 'face ' + (tile ? 'paper' : ''), `width:${w}px;height:${h}px` + (tile ? '' : `;background:url(${pageURL(side)}) 0 0/100% 100%`))
  // the text sits where it sits on the book's own page, whatever part of the page the leaf is cut from
  if (html != null) { const p = el('div', 'page ' + side); p.innerHTML = html; p.style.cssText = `left:${side === 'l' ? -b.cut : 0}px;width:${G.mid}px;top:${-b.top}px;height:${G.H}px`; f.append(p) }
  return f
}
function imageFace(url, w, h) { return el('div', 'face', `width:${w}px;height:${h}px;background:url(${url}) 0 0/100% 100%`) }
// A whole page in its true shape: cut from the plate full height (the bow by the spine included, the stack at the
// fore-edge left out), with the board round it made transparent. The flyleaf and the marbled endpaper are both this
// shape, so the turned flyleaf lands exactly on the endpaper and exactly where the ordinary left page lies.
const shapeCache = {}
// where the left page's paper begins (CSS px from the page block's left): on the first page there is no stack of read
// pages, so the board comes right up to the paper; the flyleaf and the endpaper start exactly there
function edgeCut() {
  if (shapeCache.cut != null) return shapeCache.cut
  const dpr = devicePixelRatio || 1, y = Math.round((160 + G.H / 2) * dpr), n = Math.round(G.mid / 3 * dpr)
  const d = K.canvas.getContext('2d').getImageData(Math.round(160 * dpr), y, n, 1).data
  let last = -1; for (let i = 0; i < n; i++) { const l = .3 * d[4 * i] + .59 * d[4 * i + 1] + .11 * d[4 * i + 2]; if (l < 135) last = i }
  return (shapeCache.cut = Math.min(.03 * G.H, (last + 1) / dpr))
}
function pageShape(side) {
  if (shapeCache[side]) return shapeCache[side]
  const dpr = devicePixelRatio || 1, cut = edgeCut(), w = G.mid - cut, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(G.H * dpr)
  const x = c.getContext('2d'), x0 = side === 'r' ? 160 + G.mid : 160 + cut
  x.drawImage(K.canvas, x0 * dpr, 160 * dpr, w * dpr, G.H * dpr, 0, 0, c.width, c.height)
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) { const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; d[i + 3] = Math.round(255 * clamp((l - 135) / 40)) }
  x.putImageData(im, 0, 0)
  return (shapeCache[side] = { canvas: c, url: c.toDataURL('image/png'), w, h: G.H, cut })
}
function shapeFace(html, side) {
  const sh = pageShape(side), f = imageFace(sh.url, sh.w, sh.h)
  if (html != null) { const p = el('div', 'page ' + side); p.innerHTML = html; p.style.cssText = `left:${side === 'l' ? -sh.cut : 0}px;width:${G.mid}px;top:0;height:${G.H}px`; f.append(p) }
  return f
}

// ——— the leaf ————————————————————————————————————————————————————————————————————————————————————————————————————————
// dir 1: hinged at the spine, lying on the right (a page turned forward). dir −1: lying on the left (turned back, or a
// book being closed). front: the face up at rest; back: the face that lands on the other side. Both are w × h and
// drawn the right way round; the leaf mirrors what it must.
class Leaf {
  constructor({ w = G.W / 2, h = G.H, top = 0, front, back, dir = 1, n = 44, castShadow = true, parent = fx }) {
    Object.assign(this, { w, h, top, dir, n, du: w / n, shiftX: 0, castShadow })
    this.root = el('div', 'leaf', `left:${G.mid}px;top:${top}px;transform:scaleX(${dir})`)
    this.shadow = el('div', 'leafshadow', `height:${G.H}px;top:${-top}px`)
    this.root.append(this.shadow)
    this.strips = []
    for (let i = 0; i < n; i++) {
      const s = el('div', 'strip', `width:${this.du + 1.3}px;height:${h}px`), u = i * this.du
      const fr = front.cloneNode(true), bk = back.cloneNode(true)
      // the container mirrors a left-hand leaf; a face seen from behind is mirrored by its strip
      fr.style.left = bk.style.left = -u + 'px'
      fr.style.transform = dir === -1 ? 'scaleX(-1)' : ''
      bk.style.transform = dir === 1 ? 'scaleX(-1)' : ''
      s.append(fr, bk); this.root.append(s); this.strips.push({ s, fr, bk })
    }
    parent.append(this.root)
  }
  // phi(u): the leaf's angle at u px from the spine. 0 = flat where it started, π = flat on the other side.
  set(phi) {
    const { n, du, dir } = this
    const ox = G.L + G.mid + this.shiftX, oy = G.T + this.top          // the hinge's top, on screen
    const vx = dir * (innerWidth / 2 - ox), vy = innerHeight * .46 - oy   // the viewer, in leaf space
    const pts = [[0, 0, 0]]; let x = 0, z = 0
    for (let i = 0; i < n; i++) { const a = phi((i + .5) * du); x += du * Math.cos(a); z += du * Math.sin(a); pts.push([x, z, a]) }
    const P = (k) => { const f = D / (D - pts[k][1]); return [vx + (pts[k][0] - vx) * f, f] }
    const Lx = -.42 * dir, Lz = .9075                                   // light from the upper left of the screen
    // lit as a whole strip (a filter, not an overlay: an overlay's anti-aliased edge left a light seam between strips);
    // 44 strips over at most ~1.2 rad of bend keeps each step under one grey level
    const tone = (a, front) => {
      const lam = (front ? 1 : -1) * (-Math.sin(a) * Lx + Math.cos(a) * Lz) / Lz
      return lam < 1 ? 1 - Math.min(.45, (1 - lam) * .3) : 1 + Math.min(.12, (lam - 1) * .5)
    }
    let [Xa, fa] = P(0)
    for (let i = 0; i < n; i++) {
      const [Xb, fb] = P(i + 1), a = pts[i + 1][2], f = (fa + fb) / 2, st = this.strips[i]
      const sx = (Xb - Xa) / du
      st.s.style.transform = `translate(${Xa}px,${vy * (1 - f)}px) scale(${sx},${f})`
      st.s.style.width = du + Math.min(60, 1.6 / Math.max(.03, Math.abs(sx))) + 'px'   // overlap the next strip by 1.6 screen px: no seams
      const front = Math.cos(a) >= 0
      st.fr.style.visibility = front ? 'visible' : 'hidden'; st.bk.style.visibility = front ? 'hidden' : 'visible'
      st.s.style.filter = `brightness(${tone(a, front).toFixed(3)})`
      Xa = Xb; fa = fb
    }
    // the shadow the leaf casts on the page under it: beside its free edge, wider and softer the higher the edge
    const [, ze] = pts[n], Xe = P(n)[0], pw = G.W / 2
    if (!this.castShadow || ze < .5) { this.shadow.style.opacity = 0; return }
    const a = .34 * clamp(ze / 110), ws = 6 + ze * .5
    const s = this.shadow.style
    if (Xe >= 0) { const x1 = Math.min(pw, Xe + ws); s.left = Xe + 'px'; s.width = Math.max(0, x1 - Xe) + 'px'; s.background = `linear-gradient(90deg, rgba(20,12,4,${a}), rgba(20,12,4,0) ${ws}px)` }
    else { const x0 = Math.max(-pw, Xe - ws); s.left = x0 + 'px'; s.width = Math.max(0, Xe - x0) + 'px'; s.background = `linear-gradient(270deg, rgba(20,12,4,${a}), rgba(20,12,4,0) ${ws}px)` }
    s.opacity = 1
  }
  shift(px) { this.shiftX = px; this.root.style.left = (G.mid + px) + 'px' }
  remove() { this.root.remove() }
}
// A page turning: the free edge leads as it lifts, and trails as it falls (air under it).
const pageBend = (p) => .95 * Math.sin(2 * Math.PI * p) + .25 * Math.sin(Math.PI * p)
const turnPhi = (p, w, ease = E.turn, k = 1) => { const e = ease(p), b = pageBend(p) * k; return (u) => clamp(Math.PI * e - b / 2 + b * u / w, 0, Math.PI) }
const rigidPhi = (p, ease = E.inOut) => { const a = Math.PI * ease(p); return () => a }

// ——— the cover ———————————————————————————————————————————————————————————————————————————————————————————————————————
let leatherImg
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
function coverColours() { const [top, bottom] = K.cover.value.split(','); return { top, bottom } }
// The front board: the book's leather (the same tile and colour production's leaf uses), a French groove by the spine,
// a blind double rule, and the title and author blocked in gold.
function coverURL(w, h, opts = {}) {
  const dpr = 2, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x = c.getContext('2d'); x.scale(dpr, dpr); drawCover(x, w, h, opts)
  return c.toDataURL('image/png')
}
// Cover styles (?covers=…): 'leather' title blocked in gold on the board (the first study); 'inset' the library's painted
// cover set into the leather, recessed, inside a gilt fillet (proposed); 'cased' the painting printed on the hardcover
// itself; 'flat' the painting as production shows it today (no board). art: an Image; colours: { top, bottom }.
let coverStyle = 'leather', artImg
function drawCover(x, w, h, { stamp, style = coverStyle, art = artImg, colours = coverColours(), unit = h } = {}) {
  x.save()
  if (style === 'flat') { x.drawImage(art, 0, 0, w, h); x.restore(); return }
  const r = Math.min(w, h) * .014, { top, bottom } = colours, u = unit / 808           // u: the board's scale (1 = the reader's closed book)
  x.beginPath(); x.roundRect(0, 0, w, h, [2 * u, r, r, 2 * u]); x.clip()
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, w, h)
  const pat = x.createPattern(leatherImg, 'repeat'); pat.setTransform(new DOMMatrix().scale(.5 * Math.max(.25, u))); x.globalCompositeOperation = 'overlay'; x.fillStyle = pat; x.fillRect(0, 0, w, h)
  x.globalCompositeOperation = 'source-over'
  if (style === 'cased') {                                   // the painting printed on the case: cover-fit, kept to the top (the title)
    const s = Math.max(w / art.width, h / art.height); x.drawImage(art, 0, 0, art.width, art.height, (w - art.width * s) / 2, 0, art.width * s, art.height * s)
    x.globalCompositeOperation = 'soft-light'; x.globalAlpha = .5; x.fillStyle = pat; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
  }
  // the board's edges: lit at the head, rolled over, a little darker at the foot and fore-edge
  const edge = (x0, y0, x1, y1, c0) => { const e = x.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, c0); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, 0, w, h) }
  edge(0, 0, 0, 10 * u, 'rgba(255,245,220,.16)'); edge(0, h, 0, h - 12 * u, 'rgba(0,0,0,.28)'); edge(w, 0, w - 10 * u, 0, 'rgba(0,0,0,.18)')
  // French groove: the hinge, a few mm in from the spine
  const gx = Math.max(4, w * .045); x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(gx, 0, 2.2 * Math.max(.4, u), h); x.fillStyle = 'rgba(255,240,210,.10)'; x.fillRect(gx + 2.2 * Math.max(.4, u), 0, 1.2 * Math.max(.4, u), h)
  edge(0, 0, gx, 0, 'rgba(0,0,0,.22)')
  const gold = (y0, y1) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#f6e3a6'); q.addColorStop(.45, '#c9a14f'); q.addColorStop(.55, '#a9832f'); q.addColorStop(1, '#ecd290'); return q }
  const cx = gx + (w - gx) / 2
  const text = (t, size, y, { italic = false, spacing = 0, weight = 500 } = {}) => {
    x.font = `${italic ? 'italic ' : ''}${weight} ${size}px "EB Garamond"`; x.letterSpacing = spacing + 'px'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(t, cx, y + 1.2 * u)                 // the foil is pressed in: shadow below
    x.fillStyle = gold(y - size * .8, y); x.fillText(t, cx, y)
  }
  if (style === 'leather') {
    // blind double rule (pressed, not gilt)
    const rule = (ins, lw) => { x.lineWidth = lw; x.strokeStyle = 'rgba(0,0,0,.30)'; x.strokeRect(gx + ins + .6, ins + .8, w - gx - 2 * ins, h - 2 * ins); x.strokeStyle = 'rgba(255,240,210,.10)'; x.strokeRect(gx + ins - .3, ins - .3, w - gx - 2 * ins, h - 2 * ins) }
    rule(w * .06, 1.4); rule(w * .072, .7)
    text('ROMEO', w * .088, h * .36, { spacing: w * .012 }); text('AND', w * .034, h * .405, { spacing: w * .01 }); text('JULIET', w * .088, h * .47, { spacing: w * .012 })
    x.fillStyle = gold(h * .53, h * .55); x.fillRect(cx - w * .07, h * .525, w * .14, 1.2)
    text('William Shakespeare', w * .036, h * .585, { italic: true, weight: 400 })
    if (stamp) text(stamp, w * .026, h * .84, { italic: true, weight: 400 })
  }
  if (style === 'inset') {
    // the painting, sunk into the board: a margin of leather all round (wider at the foot for the stamp), a gilt fillet
    const m = Math.max(6, Math.min(w, h) * .085), aw = art.width / art.height
    let ph = h - m * 2.25, pw = ph * aw
    if (pw > w - gx - 2 * m) { pw = w - gx - 2 * m; ph = pw / aw }
    const px = gx + (w - gx - pw) / 2, py = (h - ph) / 2 - m * .14
    const k = Math.max(.35, u)
    x.lineWidth = 1.3 * k; x.strokeStyle = gold(py - 6 * k, py + ph + 6 * k); x.strokeRect(px - 5.5 * k, py - 5.5 * k, pw + 11 * k, ph + 11 * k)
    x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(px - 1.5 * k, py - 1.5 * k, pw + 3 * k, ph + 3 * k)
    x.drawImage(art, px, py, pw, ph)
    // recessed: shade under the top and left lips, catch light on the bottom and right
    const sh = (x0, y0, x1, y1, c0) => { const e = x.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, c0); e.addColorStop(1, 'rgba(0,0,0,0)'); return e }
    x.fillStyle = sh(0, py, 0, py + 9 * k, 'rgba(0,0,0,.42)'); x.fillRect(px, py, pw, 9 * k)
    x.fillStyle = sh(px, 0, px + 7 * k, 0, 'rgba(0,0,0,.30)'); x.fillRect(px, py, 7 * k, ph)
    x.fillStyle = 'rgba(255,240,210,.22)'; x.fillRect(px, py + ph - .8 * k, pw, .8 * k); x.fillRect(px + pw - .8 * k, py, .8 * k, ph)
    if (stamp) text(stamp, Math.max(8, w * .024), h - m * .42, { italic: true, weight: 400 })
  }
  x.restore()
}
// The left half of the open book as one picture (board, stack and page from the plate), for the cover's inside or the
// half that swings over when the book closes. pastedown: lay the marbled endpaper over the page.
function leftHalfURL(w, h, { pastedown } = {}) {
  const dpr = devicePixelRatio || 1, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x = c.getContext('2d')
  x.drawImage(K.canvas, (160 + G.mid - w) * dpr, (160 - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  if (pastedown) {
    x.scale(dpr, dpr)
    // the endpaper is a page's true shape, where a turned leaf lands: the flyleaf's back covers it to the pixel
    const shp = pageShape('l'), px = w - G.mid + shp.cut, py = G.ov.t, pw = shp.w, ph = shp.h
    const t = el('canvas'); t.width = shp.canvas.width; t.height = shp.canvas.height; const tx = t.getContext('2d')
    tx.drawImage(marble(Math.round(pw), Math.round(ph)), 0, 0, t.width, t.height)
    const sh = tx.createLinearGradient(t.width, 0, t.width - 40 * dpr, 0); sh.addColorStop(0, 'rgba(30,20,8,.28)'); sh.addColorStop(1, 'rgba(30,20,8,0)')
    tx.fillStyle = sh; tx.fillRect(0, 0, t.width, t.height)
    tx.globalCompositeOperation = 'destination-in'; tx.drawImage(shp.canvas, 0, 0)
    x.drawImage(t, px, py, pw, ph)
  }
  return c.toDataURL('image/png')
}
// The free endpaper's back: the same marble, a touch lighter (it lies on the pastedown), shaded into the gutter.
function endpaperURL(w, h) {
  const c = el('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d')
  x.drawImage(marble(c.width, c.height), 0, 0)
  const g = x.createLinearGradient(w, 0, w - 46, 0); g.addColorStop(0, 'rgba(20,14,6,.34)'); g.addColorStop(1, 'rgba(20,14,6,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  return c.toDataURL('image/jpeg', .92)
}
// Marbled endpaper: a "stone" marble, drawn as twice domain-warped noise (the way marbling ink is dragged across size),
// in the cover's colour with a lighter tint of it, cream and veins of gold. Drawn at half size and scaled up (it is soft).
function marble(w, h) {
  const sw = Math.ceil(w / 2), sh = Math.ceil(h / 2), c = el('canvas'); c.width = sw; c.height = sh
  const x = c.getContext('2d'), im = x.createImageData(sw, sh)
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const noise = (px, py) => { const i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) }
  const fbm = (px, py) => { let a = 0, m = .5; for (let o = 0; o < 4; o++) { a += m * noise(px, py); px *= 2.03; py *= 2.03; m *= .5 } return a }
  const hex = (q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))
  const base = hex(coverColours().top), tint = base.map((v) => v * .55 + 255 * .25), cream = [236, 226, 204], gold = [201, 165, 96]
  const dark = base.map((v) => v * .78)
  const stops = [[0, dark], [.42, base], [.58, tint], [.625, cream], [.645, gold], [.665, cream], [.7, tint], [.82, base], [1, dark]]
  const pal = (t) => { t = clamp(t); for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]) { const [a, ca] = stops[k - 1], [b, cb] = stops[k], f = (t - a) / (b - a); return ca.map((v, i) => v + (cb[i] - v) * f) } return stops[stops.length - 1][1] }
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const px = i / 38, py = j / 52
    const qx = fbm(px, py), qy = fbm(px + 5.2, py + 1.3)
    const rx = fbm(px + 3 * qx + 1.7, py + 3 * qy + 9.2), ry = fbm(px + 3 * qx + 8.3, py + 3 * qy + 2.8)
    const v = fbm(px + 3.5 * rx, py + 3.5 * ry)
    const t = (v * 3.4 + .1 * Math.sin(j / 6 + rx * 5)) % 1
    const col = pal(t < 0 ? t + 1 : t), o = (j * sw + i) * 4
    im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255
  }
  x.putImageData(im, 0, 0)
  const big = el('canvas'); big.width = w; big.height = h; const bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(c, 0, 0, w, h)
  return big
}

// ——— cursor and label ————————————————————————————————————————————————————————————————————————————————————————————————
const CURSORS = {
  arrow: '<svg width="20" height="24" viewBox="0 0 20 24"><path d="M2 1.5v18l4.6-4.3 3 6.8 3-1.3-3-6.7 6.4-.4z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  touch: '<b class="touch"></b>',
  ibeam: '<svg width="12" height="22" viewBox="0 0 12 22"><path d="M2 1.5c2 0 3 .6 4 1.6 1-1 2-1.6 4-1.6M6 3v16M2 20.5c2 0 3-.6 4-1.6 1 1 2 1.6 4 1.6M3.5 11h5" fill="none" stroke="#fff" stroke-width="3"/><path d="M2 1.5c2 0 3 .6 4 1.6 1-1 2-1.6 4-1.6M6 3v16M2 20.5c2 0 3-.6 4-1.6 1 1 2 1.6 4 1.6M3.5 11h5" fill="none" stroke="#111" stroke-width="1.3"/></svg>',
}
// x, y: book-local px. press: 0…1 (a click shows as a small dip and a ring)
function cursor(x, y, kind = 'arrow', press = 0) {
  if (G.phone && kind === 'arrow') kind = 'touch'
  if (x == null) { cursorEl.style.display = 'none'; return }
  cursorEl.style.display = 'block'; if (cursorEl.dataset.kind !== kind) { cursorEl.innerHTML = CURSORS[kind] + '<i></i>'; cursorEl.dataset.kind = kind }
  const off = kind === 'ibeam' ? [-6, -11] : kind === 'touch' ? [-17, -17] : [-2, -1]
  cursorEl.style.transform = `translate(${G.L + x + off[0]}px,${G.T + y + off[1]}px) scale(${1 - .12 * Math.sin(Math.PI * press)})`
  const ring = cursorEl.querySelector('i'); ring.style.opacity = press > 0 && press < 1 ? (1 - press) * .7 : 0; ring.style.transform = `scale(${.4 + press * 1.4})`
}
const path = (t, pts) => {                         // piecewise cursor path: [[t, x, y], …], eased between stops
  if (t <= pts[0][0]) return pts[0].slice(1)
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const p = E.inOut(seg(t, pts[i - 1][0], pts[i][0])); return [lerp(pts[i - 1][1], pts[i][1], p), lerp(pts[i - 1][2], pts[i][2], p)] }
  return pts[pts.length - 1].slice(1)
}
const press = (t, at) => seg(t, at, at + 260)
// the book cut at the spine (the right half only, with room round it for the shadow): a closed book is its right half
const rightHalf = () => `polygon(${G.mid}px -300px, ${G.W + 300}px -300px, ${G.W + 300}px ${G.H + 300}px, ${G.mid}px ${G.H + 300}px)`

// ——— the studies —————————————————————————————————————————————————————————————————————————————————————————————————————
const S = {}

// 1. Turning a page. Before: the spread is swapped (the reference; production has a flat leaf). After: a paper leaf
// that bends, lifts toward you, is lit, and shades the page under it.
S.turn = {
  dur: 1500,
  setup(v) { setSpread('start'); this.v = v; if (v === 'after') { this.leaf = pageLeaf({ front: paperFace(start.r, 'r'), back: paperFace(SPREADS.next.l, 'l') }); this.leaf.root.style.display = 'none' } },
  frame(t) {
    const p = seg(t, 380, 1080), pr = press(t, 300)
    cursor(...path(t, [[0, G.W * .80, G.H * .78], [300, G.W - 46, G.H * .62]]), 'arrow', pr)
    if (this.v === 'before') { setSpread(t < 380 ? 'start' : 'next'); return }
    if (p <= 0) { setSpread('start'); this.leaf.root.style.display = 'none'; return }
    if (p >= 1) { setSpread('next'); this.leaf.root.style.display = 'none'; return }
    setPages(start.l, SPREADS.next.r); this.leaf.root.style.display = ''
    this.leaf.set(turnPhi(p, this.leaf.w))
  },
}

// 2. Lifting the corner. Before: nothing answers the pointer at the page's edge. After: the corner lifts under it,
// showing the next page and the leaf's back: you know the page will turn before you click.
S.peek = {
  dur: 2300,
  setup(v) {
    setSpread('start'); this.v = v
    if (v !== 'after') return
    const d = K.canvas.getContext('2d').getImageData(Math.round((160 + G.W - 60) * devicePixelRatio), Math.round((160 + G.H - 60) * devicePixelRatio), 1, 1).data
    this.paper = `rgb(${d[0]},${d[1]},${d[2]})`
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'ribbon')
    this.svg.innerHTML = `<defs><filter id="pblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
      <linearGradient id="pfold" gradientUnits="objectBoundingBox" x1="1" y1="1" x2="0" y2="0"><stop offset=".5" stop-color="#fffdf7" stop-opacity=".85"/><stop offset=".72" stop-color="#fffdf7" stop-opacity=".25"/><stop offset="1" stop-color="#2a1d0c" stop-opacity=".10"/></linearGradient>
      <linearGradient id="punder" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stop-color="#2a1d0c" stop-opacity=".30"/><stop offset=".75" stop-color="#2a1d0c" stop-opacity=".08"/><stop offset="1" stop-color="#2a1d0c" stop-opacity="0"/></linearGradient></defs>
      <path class="pu" fill="${this.paper}"/><path class="pu2" fill="url(#punder)"/><path class="ps" fill="#1c1206" opacity=".32" filter="url(#pblur)"/><path class="pf" fill="${this.paper}"/><path class="pf2" fill="url(#pfold)"/>`
    fx.append(this.svg)
  },
  frame(t) {
    cursor(...path(t, [[0, G.W * .72, G.H * .7], [600, G.W - 16, G.H - 18], [1500, G.W - 16, G.H - 18], [2000, G.W * .78, G.H * .8]]))
    if (this.v !== 'after') return
    const s = 40 * E.back(seg(t, 520, 820)) * (1 - E.inOut(seg(t, 1550, 1800)))
    this.svg.style.display = s < .5 ? 'none' : ''
    if (s < .5) return
    // the corner C lifts over the fold A–B; it curls, so its tip stops short of lying flat, and its sides bow
    const { W, H } = G, A = [W - s, H], B = [W, H - s], C = [W, H], T = [W - s * .86, H - s * .86], bow = s * .16
    const f = (p) => p.map((v) => v.toFixed(2)).join(' ')
    const under = `M${f(A)} L${f(C)} L${f(B)} Q${f([W - s * .45, H - s * .45])} ${f(A)}Z`
    const flap = `M${f(A)} Q${f([W - s * .5, H - s * .5])} ${f(B)} Q${f([W - s * .5 + bow, H - s * .95])} ${f(T)} Q${f([W - s * .95, H - s * .5 + bow])} ${f(A)}Z`
    for (const k of ['pu', 'pu2']) this.svg.querySelector('.' + k).setAttribute('d', under)
    this.svg.querySelector('.ps').setAttribute('d', flap); this.svg.querySelector('.ps').setAttribute('transform', `translate(${-s * .06} ${s * .1})`)
    for (const k of ['pf', 'pf2']) this.svg.querySelector('.' + k).setAttribute('d', flap)
  },
}

// 3. Opening the book. Before: the spread is simply there. After (first open of a book): the closed book, its title in
// gold; the board swings open on its hinge as the book glides to the middle; the marbled endpaper and the flyleaf with
// your bookplate and reading angle; then the flyleaf turns to the text.
S.open = {
  dur: 5200,
  setup(v) {
    this.v = v; setSpread('start')
    if (v !== 'after' && v !== 'return') return
    $('.bar').style.opacity = QUIET                     // the header is quiet on arrival, as after a page turn
    if (!this.ret) { $('#where').textContent = 'Prologue'; K.foot.textContent = 'page 1 of 2 · 0% of chapter' }
    const lw = G.W / 2 + G.ov.r, lh = G.H + G.ov.t + G.ov.b
    this.lw = lw; this.lh = lh
    this.ret = v === 'return'
    const inside = leftHalfURL(lw, lh, { pastedown: !this.ret })
    this.cover = new Leaf({ w: lw, h: lh, top: -G.ov.t, front: imageFace(coverURL(lw, lh), lw, lh), back: imageFace(inside, lw, lh), n: 24, castShadow: false })
    this.cover.root.classList.add('board')
    this.paste = imageFace(inside, lw, lh); this.paste.classList.add('pastedown'); this.paste.style.cssText += `;left:${G.mid - lw}px;top:${-G.ov.t}px`
    fx.prepend(this.paste)
    const lb = leafBox()
    { const shp = pageShape('r'); this.fly = new Leaf({ w: shp.w, h: shp.h, top: 0, front: shapeFace(SPREADS.flyleaf.r, 'r'), back: shapeFace(this.ret ? start.l : SPREADS.prologue.l, 'l') }) }
    // the marble is seen once, beside the title page: the flyleaf's back is the book's first page (Anders, 16 Dec)
    if (this.ret) { const pg = el('div', 'page l', `left:${lw - G.mid}px;top:${G.ov.t}px;width:${G.mid}px;height:${G.H}px`); pg.innerHTML = start.l; this.cover.strips.forEach((st) => st.bk.append(pg.cloneNode(true))); this.paste.append(pg) }
  },
  frame(t) {
    cursor()
    if (this.v === 'before') { K.book.style.visibility = $('#foot').style.visibility = t < 700 ? 'hidden' : ''; return }
    if (this.ret) { const po = seg(t, 600, 1800), shift = G.phone ? 0 : -(G.W / 4) * (1 - E.inOut(po))
      for (const e of [K.book, fx]) e.style.translate = shift + 'px 0'
      K.foot.style.visibility = po >= 1 ? '' : 'hidden'
      this.cover.root.style.display = po >= 1 ? 'none' : ''; K.book.style.clipPath = po < 1 ? rightHalf() : ''
      this.cover.shiftX = shift; this.cover.set(rigidPhi(po)); this.paste.style.display = 'none'; this.fly.root.style.display = 'none'; setPages(start.l, start.r); return }
    const po = seg(t, 600, 1800), pf = seg(t, 3300, 4020)
    const shift = G.phone ? 0 : -(G.W / 4) * (1 - E.inOut(po))
    for (const e of [K.book, fx]) e.style.translate = shift + 'px 0'
    // the line under the book is no part of the opening: it is simply there once the first page lies open
    K.foot.style.visibility = pf >= 1 ? '' : 'hidden'
    this.cover.root.style.display = po >= 1 ? 'none' : ''
    K.book.style.clipPath = po < 1 ? rightHalf() : ''
    this.cover.shiftX = shift
    this.cover.set(rigidPhi(po))
    // the marble is seen once, beside the title page. The endpaper is a leaf's size, so the turned flyleaf (a clean page)
    // lands exactly over it; once it lies flat the spread is the ordinary one, pixel for pixel: nothing fades, nothing jumps (the board's leather shows round the page, as on every spread), and the spread is the
    // ordinary reading spread: first page | second page
    this.paste.style.display = po >= 1 && pf < 1 ? '' : 'none'
    this.paste.style.opacity = 1
    this.fly.root.style.display = pf > 0 && pf < 1 ? '' : 'none'
    if (pf > 0 && pf < 1) this.fly.set(turnPhi(pf, this.fly.w))
    const hov = t >= 2350 && t < 2800
    setPages(pf > 0 ? SPREADS.prologue.l : start.l, pf > 0 ? SPREADS.prologue.r1 : hov ? SPREADS.flyleaf.rc : SPREADS.flyleaf.r)
    // today's page as it is: the pointer passes over the editions (Original is already chosen), then takes the
    // page's turn tab, and the flyleaf turns
    // the tab comes with the pointer onto the book and goes with it
    if (!this.ret) turnTab(po >= 1 ? E.inOut(seg(t, 1900, 2050)) * (1 - seg(t, 3300, 3450)) : 0, t >= 3050 && t < 3400)
    if (!this.ret && t >= 1900 && pf === 0) {
      const o = $('.page.r .nr-tp-pill.m', K.book)?.getBoundingClientRect(), n = turnTab(+TAB.style.opacity, TAB.classList.contains('hot')).getBoundingClientRect()
      if (o && n) { const X = (b, fx2) => b.left + b.width * fx2 - G.L, Y = (b) => b.top + b.height * .55 - G.T
        cursor(...path(t, [[1900, X(o, .5) + 200, Y(o) + 240], [2350, X(o, .45), Y(o)], [2800, X(o, .45) + 30, Y(o) + 6], [3150, X(n, .5), Y(n)]]), 'arrow', press(t, 3220)) }
    }
  },
}

// The turn tab's rules, on the reading spread: the pointer comes onto the book and the tab fades in (150 ms); on the
// tab it darkens; the pointer leaves and it fades out; the → key turns the page and the tab stays away; the pointer
// moves again and it is back.
S.turntab = {
  dur: 4200,
  setup() { setSpread('start'); this.key = el('div', 'keycap'); this.key.textContent = '→'; document.body.append(this.key); return this.dur },
  frame(t) {
    const tb = turnTab(0).getBoundingClientRect(), tx = tb.left + 12 - G.L, ty = tb.top + 24 - G.T
    const pts = [[0, G.W + 140, G.H * .62], [500, G.W * .72, G.H * .55], [1000, tx, ty], [1500, tx + 4, ty + 2], [1900, G.W + 160, G.H * .7]]
    const away = t >= 1900 && t < 3300, back = t >= 3300
    if (!away) cursor(...(back ? path(t, [[3300, G.W + 160, G.H * .7], [3900, G.W * .74, G.H * .5]]) : path(t, pts)), 'arrow', press(t, 1250)); else cursor()
    const over = (t >= 320 && t < 1700) || t >= 3550
    const o = t < 1700 ? E.inOut(seg(t, 320, 470)) : t < 3550 ? 1 - E.inOut(seg(t, 1700, 1850)) : E.inOut(seg(t, 3550, 3700))
    turnTab(over || t < 1850 ? o : 0, t >= 950 && t < 1650)
    // the key: the page turns, the tab does not come
    this.key.style.opacity = (E.out(seg(t, 2250, 2350)) * (1 - seg(t, 2900, 3100))).toFixed(3)
    this.key.style.transform = `translateX(-50%) translateY(${t >= 2350 && t < 2470 ? 2 : 0}px)`
    setSpread(t >= 2400 ? 'next' : 'start')
  },
}

// 4. The ribbon. Before: nothing says where you stopped. After: you come back to the ribbon lying across the page,
// under the last paragraph you read; as you start, it slides into the gutter, where it rests. At rest its tail lies over
// the board's foot and off to the right, clear of the line under the book (the foot line), which stays where it is.
S.ribbon = {
  dur: 2800,
  setup(v) {
    setSpread('start'); this.v = v; if (v !== 'after') return
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'ribbon')
    this.svg.innerHTML = `<defs><filter id="rshadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".7" dy="1.6" stdDeviation="1.1" flood-color="#1c1206" flood-opacity=".42"/></filter></defs>
      <g filter="url(#rshadow)"><path class="rb"/><path class="rs"/></g>`
    fx.append(this.svg)
    const r = document.createRange(); r.selectNodeContents(K.foot); this.footHalf = r.getBoundingClientRect().width / 2
    const para = pageR().querySelectorAll('p')[2]
    this.yP = para.offsetTop + para.offsetHeight + 8
  },
  frame(t, at) {
    cursor(...path(t, [[0, G.W * .6, G.H * 1.02], [800, G.W * .68, G.H * .55]]), 'arrow', press(t, 820))
    if (this.v !== 'after') return
    const p = at ?? E.inOut(seg(t, 900, 1750)), { W, H, mid, ov } = G, y = this.yP
    const across = [[mid + 3, 1], [mid + .12 * W, y * .25], [mid + .25 * W, y * .52], [mid + .38 * W, y * .79], [W - 4, y], [W + ov.r + 14, y + 66]]
    const rest = [[mid + .5, 1], [mid + .5, .45 * H], [mid + .7, H - 18], [mid + 1, H - 2], [mid + 1.3, H + ov.b], [mid + 1.6, H + ov.b + 3]]   // at rest the tail just shows below the board's foot, clear of the foot line
    const sway = Math.sin(Math.PI * p) * 10 * (1 - p)
    const pts = across.map((a, i) => [lerp(a[0], rest[i][0], p) + (i ? sway * i / 5 : 0), lerp(a[1], rest[i][1], p)])
    drawRibbon(this.svg, pts)
  },
}
function ribbonColour() { const top = coverColours().top.toLowerCase(); return { '#2a3a2f': '#b4883e', '#4e1d1c': '#d8c69c', '#1f2b45': '#a3493b', '#6a4024': '#2f4a3a', '#252423': '#a3493b', '#3e2438': '#c9a75a' }[top] || '#b4883e' }
function catmull(pts, n = 90) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
    for (let k = 0; k < n / (pts.length - 1); k++) {
      const t = k / (n / (pts.length - 1)), t2 = t * t, t3 = t2 * t
      out.push([0, 1].map((c) => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)))
    }
  }
  out.push(pts[pts.length - 1]); return out
}
function drawRibbon(svg, pts, w = 11) {
  const c = catmull(pts), L = [], R = []
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1
    const nx = -dy / d * w / 2, ny = dx / d * w / 2; L.push([c[i][0] + nx, c[i][1] + ny]); R.push([c[i][0] - nx, c[i][1] - ny])
  }
  const e = c[c.length - 1], q = c[c.length - 3], dd = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1
  const notch = [e[0] - (e[0] - q[0]) / dd * w * .85, e[1] - (e[1] - q[1]) / dd * w * .85]
  const P = (p) => p.map((v) => v.toFixed(1)).join(' ')
  const d = 'M' + L.map(P).join(' L') + ' L' + P(notch) + ' L' + R.reverse().map(P).join(' L') + 'Z'
  const col = ribbonColour()
  svg.querySelector('.rb').setAttribute('d', d); svg.querySelector('.rb').setAttribute('fill', col)
  svg.querySelector('.rs').setAttribute('d', 'M' + c.slice(0, -4).map(P).join(' L'))
}

// 5. Thumbing the stack. Before: the leaves at the fore-edge are a picture. After: under the pointer they lift a little
// and name the scene at that depth; a click riffles through to it.
const SCENES = [['Act 1 · Scene 5', 'The Capulets’ feast', 21], ['Act 2 · Prologue', 'Chorus', 33], ['Act 2 · Scene 1', 'Outside the orchard wall', 35],
  ['Act 2 · Scene 2', 'The balcony', 38], ['Act 2 · Scene 3', 'Friar Laurence’s cell', 47], ['Act 3 · Scene 1', 'A street in Verona', 64],
  ['Act 3 · Scene 5', 'Juliet’s chamber', 86], ['Act 4 · Scene 1', 'The friar’s cell', 96], ['Act 5 · Scene 3', 'The tomb', 121]]
S.thumb = {
  dur: 4000,
  setup(v) {
    setSpread('start'); this.v = v; if (v !== 'after') return
    this.glow = el('div', 'thumb-glow'); this.tip = el('div', 'thumb-tip'); fx.append(this.glow, this.tip)
    this.leaves = [0, 1, 2, 3, 4].map((k) => pageLeaf({ front: paperFace(k ? SPREADS.next.r : start.r, 'r'), back: paperFace(k === 4 ? SPREADS.balcony.l : SPREADS.next.l, 'l'), n: 30 }))
    for (const l of this.leaves) l.root.style.display = 'none'
  },
  yOf(i) { return G.H * (.1 + .8 * (i + .5) / SCENES.length) },
  frame(t) {
    const target = this.yOf(3)
    const [cx, cy] = path(t, [[0, G.W * .82, G.H * .9], [600, G.W - 6, G.H * .24], [1100, G.W - 6, G.H * .24], [2100, G.W - 6, target], [2500, G.W - 6, target]])
    cursor(cx, cy, 'arrow', press(t, 2520))
    if (this.v !== 'after') { setSpread('start'); return }
    const on = seg(t, 600, 760) * (1 - seg(t, 2560, 2680)), i = clamp(Math.floor((cy / G.H - .1) / .8 * SCENES.length), 0, SCENES.length - 1)
    this.glow.style.cssText = `top:${cy - 34}px;left:${G.W - 22}px;opacity:${on}`
    const [a, b, pgn] = SCENES[i]
    this.tip.innerHTML = `<b>${a}</b><span>${b} · p. ${pgn}</span>`
    this.tip.style.cssText = `top:${cy - 26}px;right:${G.W - (G.W - 34)}px;opacity:${on};transform:translateX(${(1 - on) * 8}px)`
    // the riffle: five leaves, 80 ms apart
    let anyOn = false
    this.leaves.forEach((l, k) => {
      const p = seg(t, 2600 + 80 * k, 3080 + 80 * k)
      l.root.style.display = p > 0 && p < 1 ? '' : 'none'; if (p > 0 && p < 1) { anyOn = true; l.set(turnPhi(p, l.w, E.inOut, .7)) }
    })
    if (t < 2600) setSpread('start')
    else if (t >= 3400) { setSpread('balcony'); if (!this.drawn) { K.setProgress(.42); this.drawn = true } }
    else setPages(start.l, SPREADS.balcony.r)
  },
}

// 6. Highlighting. Before: a flat yellow box appears behind the words. After: a marker stroke drawn along the line in the
// time a hand would take, multiplied into the paper so the grain shows through, its ends a little rough.
S.ink = {
  dur: 2600,
  setup(v) {
    setSpread('start'); this.v = v
    const p = pageL().querySelectorAll('p')[1], tn = [...p.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes('Under love'))
    const i = tn.textContent.indexOf('Under love'), r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, tn.textContent.length)
    const bb = K.book.getBoundingClientRect()
    const lines = []; for (const q of r.getClientRects()) { if (q.width < 2) continue; const l = lines.find((m) => Math.abs(m.top - q.top) < 4); if (l) { l.left = Math.min(l.left, q.left); l.right = Math.max(l.right, q.right) } else lines.push({ top: q.top, bottom: q.bottom, left: q.left, right: q.right }) }
    this.lines = lines.map((l) => ({ x: l.left - bb.left, y: l.top - bb.top, w: l.right - l.left, h: l.bottom - l.top }))
    this.layer = el('div', 'hl-layer'); K.book.insertBefore(this.layer, $('#text'))
    this.sel = el('div', 'sel-layer'); K.book.insertBefore(this.sel, $('#text'))
    const total = this.lines.reduce((a, l) => a + l.w, 0)
    let acc = 0; for (const l of this.lines) { l.a = acc / total; acc += l.w; l.b = acc / total }
    if (v === 'after') {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'hl-svg')
      svg.innerHTML = `<defs><filter id="rough" x="-5%" y="-40%" width="110%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".03 .4" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>
        <linearGradient id="nib" x1="0" x2="1"><stop offset="0" stop-color="#e9b83a"/><stop offset=".06" stop-color="#f2cd55"/><stop offset=".94" stop-color="#f4d15c"/><stop offset="1" stop-color="#e6b43a"/></linearGradient>
        ${this.lines.map((l, k) => `<clipPath id="hc${k}"><rect x="${l.x - 4}" y="${l.y - 6}" height="${l.h + 12}" width="0"/></clipPath>`).join('')}</defs>
        ${this.lines.map((l, k) => `<g clip-path="url(#hc${k})" filter="url(#rough)" transform="rotate(${k % 2 ? .3 : -.45} ${l.x} ${l.y + l.h / 2})"><rect x="${l.x - 3}" y="${l.y + l.h * .16}" width="${l.w + 6}" height="${l.h * .74}" rx="1.5" fill="url(#nib)" opacity=".78"/><rect x="${l.x + 4}" y="${l.y + l.h * .5}" width="${l.w * .7}" height="${l.h * .32}" fill="#eebd3f" opacity=".28"/></g>`).join('')}`
      this.layer.append(svg); this.svg = svg
    } else {
      this.layer.style.mixBlendMode = 'normal'
      for (const l of this.lines) this.layer.append(el('div', 'hl-flat', `left:${l.x - 1}px;top:${l.y}px;width:${l.w + 2}px;height:${l.h}px`))
    }
  },
  frame(t) {
    const ds = seg(t, 500, 1400), l0 = this.lines[0], ln = this.lines[this.lines.length - 1]
    const at = (q) => { const l = this.lines.find((m) => q <= m.b) || ln; return [l.x + l.w * clamp((q - l.a) / (l.b - l.a)), l.y + l.h * .55] }
    const [cx, cy] = t < 500 ? path(t, [[0, l0.x - 60, l0.y + 60], [450, l0.x, l0.y + l0.h * .55]]) : at(E.inOut(ds))
    cursor(t > 2300 ? null : cx, cy, 'ibeam')
    // the selection while dragging
    this.sel.innerHTML = ''
    if (t > 500 && t < 1450) for (const l of this.lines) { const w = l.w * clamp((E.inOut(ds) - l.a) / (l.b - l.a)); if (w > 0) this.sel.append(el('div', 'sel', `left:${l.x}px;top:${l.y}px;width:${w}px;height:${l.h}px`)) }
    if (this.v === 'before') { this.layer.style.opacity = t >= 1450 ? 1 : 0; return }
    const dp = seg(t, 1450, 1900)
    this.svg.querySelectorAll('clipPath rect').forEach((r, k) => { const l = this.lines[k]; r.setAttribute('width', (l.w + 8) * clamp((dp - l.a) / (l.b - l.a))) })
  },
}

// 7. Finishing the book. Before: the last page just ends. After: an ornament and the date close the text; the book shuts
// itself, glides to the middle, and the date you finished is blocked in gold on the cover.
S.finish = {
  dur: 4600,
  setup(v) {
    this.v = v; setSpread('end'); if (v !== 'after') return
    const lw = G.W / 2 + G.ov.r, lh = G.H + G.ov.t + G.ov.b; this.lw = lw; this.lh = lh
    const lh2 = paperFace(SPREADS.end.l, 'l'); const front = imageFace(leftHalfURL(lw, lh), lw, lh)
    const pg = el('div', 'page l', `left:${lw - G.mid}px;top:${G.ov.t}px;width:${G.mid}px;height:${G.H}px`); pg.innerHTML = SPREADS.end.l; front.append(pg)
    this.coverPlain = coverURL(lw, lh); this.coverDone = coverURL(lw, lh, { stamp: 'Finished 16 December 2026' })
    this.leaf = new Leaf({ w: lw, h: lh, top: -G.ov.t, dir: -1, front, back: imageFace(this.coverPlain, lw, lh), n: 24, castShadow: false })
    this.leaf.root.classList.add('board'); this.leaf.root.style.display = 'none'
    this.closed = imageFace(this.coverPlain, lw, lh); this.closed.classList.add('closed-cover'); this.closed.style.cssText += `;left:${G.mid}px;top:${-G.ov.t}px;display:none`
    this.foil = imageFace(this.coverDone, lw, lh); this.foil.classList.add('foil'); this.closed.append(this.foil)
    this.sheen = el('div', 'sheen'); this.closed.append(this.sheen)
    fx.append(this.closed)
  },
  frame(t) {
    cursor()
    if (this.v !== 'after') return
    const pc = seg(t, 900, 2100), shift = G.phone ? 0 : -(G.W / 4) * E.inOut(pc)
    for (const e of [K.book, fx, K.foot]) e.style.translate = shift + 'px 0'
    K.book.style.clipPath = pc > 0 ? rightHalf() : ''
    this.leaf.shiftX = shift
    K.foot.style.opacity = 1 - pc
    this.leaf.root.style.display = pc > 0 && pc < 1 ? '' : 'none'
    if (pc > 0 && pc < 1) this.leaf.set(rigidPhi(pc))
    this.closed.style.display = pc >= 1 ? '' : 'none'
    const pf = seg(t, 2500, 3100), ps = seg(t, 2900, 3900)
    this.foil.style.opacity = E.out(pf)
    this.sheen.style.opacity = Math.sin(Math.PI * ps) * .9
    this.sheen.style.backgroundPosition = `${lerp(-60, 160, E.inOut(ps))}% 0`
  },
}


// ——— the library: production's shelf (a screenshot, 16 Dec 2026) and its painted covers ————————————————————————————
// The Drama row: each card's place on screen as production lays it out at 1440 × 900 and 390 × 844.
const ROW = ['hamlet', 'macbeth', 'romeo-and-juliet', 'julius-caesar', 'othello', 'king-lear', 'antony-and-cleopatra', 'coriolanus']
const LIB = { desk: { img: 'library/desk.jpg', x0: 35.7, step: 173.1, y: 602.7, w: 155.25, h: 232.9 },
  phone: { img: 'library/phone.jpg', x0: 20.2, step: 116.1, y: 594.9, w: 106.25, h: 159.4 } }
const lib = () => G.phone ? LIB.phone : LIB.desk
const cardRect = (i) => { const l = lib(); return { x: l.x0 + i * l.step, y: l.y, w: l.w, h: l.h } }
let arts = {}, leatherOf = {}
function libLayer() {
  const l = el('div', 'lib', `background-image:url(${lib().img})`); document.body.append(l); return l
}
function boardColours(id) { const c = K.covers.find((c) => c.id === (leatherOf[id] || 'forest')); return { top: c.top, bottom: c.bottom } }

// The shelf in each cover style, as stills. v: 'flat' (today), 'cased' (the painting printed on a hardcover), 'inset'
// (the painting set into the book's own leather).
S.row = {
  dur: 1,
  setup(v) {
    this.layer = libLayer()
    ROW.forEach((id, i) => {
      const r = cardRect(i); if (r.x > innerWidth) return
      const dpr = devicePixelRatio || 1, c = el('canvas', 'card ' + v, `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`)
      c.width = Math.round(r.w * dpr); c.height = Math.round(r.h * dpr)
      const x = c.getContext('2d'); x.scale(dpr, dpr); drawCover(x, r.w, r.h, { style: v, art: arts[id], colours: boardColours(id) })
      this.layer.append(c)
    })
    labelEl.textContent = K.q.get('nolabel') ? '' : { flat: 'Today', cased: 'Printed hardcover', inset: 'Leather, painting set in' }[v]
  },
  frame() { cursor() },
}

// Opening a book from the library. The cover you click is picked up, turns a little so you see it is a book (its
// boards and the page edges), and flies to where the closed book lies in the reader, as the shelf dims behind it;
// then it opens. v: 'after' (first open: endpaper and flyleaf), 'return' (back to your page), 'before' (today, roughly:
// a flat card flies and the reader appears), 'scroll' (scroll mode: the book tips back into the scroll's roller).
S.fromlib = {
  setup(v) {
    this.v = v; setSpread('start')
    // the shelf as proposed (hardcovers, the painting set in) for 'after', 'return' and 'scroll'; today's for 'before'.
    // ?cover= also binds this book in that leather on the shelf, so the book you lift is the book that opens.
    const i = ROW.indexOf('romeo-and-juliet'), r = cardRect(i); this.A = r
    if (K.q.get('cover')) leatherOf['romeo-and-juliet'] = K.q.get('cover')
    if (v === 'before') this.layer = libLayer()
    else { S.row.setup('inset'); this.layer = S.row.layer; this.card = this.layer.querySelectorAll('canvas')[i]; labelEl.textContent = K.q.get('nolabel') ? '' : 'After' }
    this.hole = el('div', 'hole'); this.layer.append(this.hole)
    this.hole.style.cssText = `left:${r.x - 6}px;top:${r.y - 6}px;width:${r.w + 12}px;height:${r.h + 12}px`
    const shift0 = G.phone ? 0 : -G.W / 4
    this.B = { x: G.L + G.mid + shift0, y: G.T - G.ov.t, w: G.W / 2 + G.ov.r, h: G.H + G.ov.t + G.ov.b }
    if (v === 'scroll') this.B = scrollGeo().book
    this.wrap = el('div', 'flywrap'); this.bk = el('div', 'flybook'); this.front = el('canvas', 'front'); this.fore = el('div', 'fore')
    this.bk.append(this.fore, this.front); this.wrap.append(this.bk); document.body.append(this.wrap)
    this.style = v === 'before' ? 'flat' : coverStyle
    if (v === 'after' || v === 'return') S.open.setup(v === 'return' ? 'return' : 'after')
    if (v === 'scroll') S.scrollread.setup('after')
    this.dur = { after: 6300, return: 3300, before: 2300, scroll: 3600 }[v]
    return this.dur
  },
  get dur() { return this._dur || 5300 }, set dur(d) { this._dur = d },
  frame(t) {
    const { A, B } = this, v = this.v
    const cx = A.x + A.w / 2, cy = A.y + A.h * .55
    if (t < 560) cursor(...path(t, [[0, cx + (G.phone ? 70 : 260) - G.L, cy + (G.phone ? 140 : 120) - G.T], [430, cx - G.L, cy - G.T]]), 'arrow', press(t, 450)); else cursor()
    const lift = E.out(seg(t, 500, 640)), p = seg(t, 620, 1520), e = E.inOut(p), arc = Math.sin(Math.PI * p)
    // the shelf dims and softens, then gives way to the reading room
    const q = seg(t, 620, 1300)
    this.layer.style.filter = `brightness(${1 - .5 * q}) blur(${(5 * q).toFixed(2)}px)`
    this.layer.style.opacity = 1 - seg(t, 1050, 1500)
    this.hole.style.opacity = t > 500 && !this.card ? 1 : 0
    if (this.card) this.card.style.visibility = t > 500 ? 'hidden' : ''
    const landed = t >= 1520 && v !== 'scroll'
    // opacity, not visibility: a leaf's strips set their own visibility and would show through a hidden parent.
    // The reader's closed book comes up under the flying one for the last 80 ms; the flying one then fades off it
    // over 140 ms. Both draw the same cover at the same size and place, so only the shadow changes.
    const under = v === 'before' ? (t >= 1520 ? 1 : 0) : seg(t, 1440, 1520)
    for (const e2 of [K.book, fx]) e2.style.opacity = v === 'scroll' ? 0 : under >= 1 ? '' : under
    if (v === 'scroll') return this.scrollFrame(t, lift, p, e, arc)
    $('.bar').style.opacity = v === 'before' ? (t >= 1520 ? 1 : 0) : QUIET * E.inOut(seg(t, 1250, 1600))   // the header comes with the room, quiet, as after a page turn
    // the flying book
    const fly = t >= 500 && t < (v === 'before' ? 1820 : 1660)
    this.wrap.style.display = fly ? '' : 'none'
    if (fly) {
      const R = { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e) - (G.phone ? 30 : 46) * arc - 6 * lift * (1 - p), w: lerp(A.w, B.w, e), h: lerp(A.h, B.h, e) }
      const rot = v === 'before' ? 0 : -24 * arc, sc = 1 + .03 * lift * (1 - p) + .04 * arc
      this.place(R, rot, sc, .25 + .5 * lift + .4 * arc)
      this.wrap.style.opacity = v === 'before' ? 1 - seg(t, 1520, 1820) : 1 - seg(t, 1520, 1660)
    }
    if (v === 'before') { if (t >= 1520) { K.book.style.opacity = E.out(seg(t, 1520, 1820)); setSpread('start') } else K.book.style.opacity = 0; return }
    S.open.frame(landed ? t - 1520 + 450 : 0)
  },
  // the book as a box: front board drawn at its size, the fore-edge (page edges between two boards) turned to face right
  place(R, rot, sc, shadow) {
    const dpr = devicePixelRatio || 1, c = this.front, w = Math.round(R.w * dpr), h = Math.round(R.h * dpr)
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, R.w, R.h)
    drawCover(x, R.w, R.h, { style: this.style, unit: R.h })
    const T = this.style === 'flat' ? 0 : R.w * .075
    this.wrap.style.perspectiveOrigin = `${R.x + R.w / 2}px ${R.y + R.h / 2}px`
    Object.assign(this.bk.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px',
      transform: `scale(${sc}) rotateY(${rot}deg)` })
    // the shadow goes on the wrapper: a filter on the book itself would flatten it and hide its page edges
    this.wrap.style.filter = `drop-shadow(0 ${3 + 18 * shadow}px ${4 + 22 * shadow}px rgba(10,8,4,${.25 + .25 * shadow}))`
    this.front.style.filter = `brightness(${(1 - .45 * Math.sin(Math.abs(rot) * Math.PI / 180)).toFixed(3)})`   // turned from the light, the board darkens
    Object.assign(this.fore.style, { width: T + 'px', left: R.w + 'px', display: T ? '' : 'none' })
    this.fore.style.setProperty('--leather', coverColours().bottom)
  },
}


// The phone: no book. The cover you tap grows into the reader's page as one container (a container transform): its
// frame grows from the card to the screen at one even rate, the painting inside keeps its proportions (the leather
// margin takes up the change of shape), and the page fades up inside it at the scale of the frame, top bar first,
// so you land on the page with the top bar already part of it. The reader at the end is today's phone reader, unchanged.
const EMPH = bezier(.35, 0, .15, 1)                    // eases out of the card, long gentle settle onto the page
S.phonemorph = {
  dur: 3900,
  setup() {
    S.row.setup('inset'); this.layer = S.row.layer
    const i = ROW.indexOf('romeo-and-juliet'); this.A = cardRect(i); this.card = this.layer.querySelectorAll('canvas')[i]
    const W = innerWidth, H = innerHeight, A = this.A
    // the book at its own shape (the card's 2:3), as large as the phone lets it stand with a margin round it
    const w = Math.min(W * .8, (H * .66) * A.w / A.h), h = w * A.h / A.w
    this.R = { x: (W - w) / 2, y: (H - h) / 2 - H * .02, w, h }
    this.root = el('div', 'pho')
    this.root.innerHTML = `<div class="sh"></div><div class="sheet"><div class="in"><img class="pg" src="library/phone-title.jpg"><div class="patch"></div><div class="pfix"></div><div class="ped"></div>
      <div class="ppills"><span class="on">Original</span><span>Modern English · AI</span></div><div class="pdiff">Difficulty ●●●●○</div>
      <div class="pquote">“[Enter Chorus.] CHORUS. Two households, both alike in dignity, In fair Verona, where we lay…”</div>
      <div class="pwhole"><div>⁂</div>Primer<b>·</b>Character gallery<b>·</b>Summary</div><div class="pswipe">swipe to turn</div><div class="pband"><span><i>an account keeps your place on every device</i> · <b>create one</b></span></div></div><div class="cast"></div></div>
      <div class="bk"><div class="fore"></div><div class="board"><canvas class="f"></canvas><div class="dk"></div><div class="b"></div><div class="bdk"></div></div></div>`
    document.body.append(this.root)
    const q = (c) => this.root.querySelector(c); Object.assign(this, { sh: q('.sh'), sheet: q('.sheet'), inner: q('.in'), patch: q('.patch'), cast: q('.cast'), bk: q('.bk'), fore: q('.fore'), board: q('.board'), cv: q('.f'), dk: q('.dk'), back: q('.b'), bdk: q('.bdk') })
    this.fore.style.setProperty('--leather', boardColours('romeo-and-juliet').bottom)
    this.back.style.backgroundImage = `url(${endpaperURL(w, h)})`
    labelEl.textContent = K.q.get('nolabel') ? '' : 'After'
    return this.dur
  },
  drawCoverAt(w, h) {
    const dpr = devicePixelRatio || 1, c = this.cv, cw = Math.round(w * dpr), ch = Math.round(h * dpr)
    if (c.width === cw && c.height === ch) return
    c.width = cw; c.height = ch
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawCover(x, w, h, { style: 'inset', art: arts['romeo-and-juliet'], colours: boardColours('romeo-and-juliet'), unit: this.A.h * Math.sqrt(w / this.A.w) })
  },
  frame(t) {
    const { A, R } = this, W = innerWidth, H = innerHeight
    const cx = A.x + A.w / 2, cy = A.y + A.h * .5
    if (t < 560) cursor(...path(t, [[0, cx + 60 - G.L, cy + 150 - G.T], [360, cx - G.L, cy - G.T]]), 'arrow', press(t, 380)); else cursor()
    const tap = E.out(seg(t, 380, 470)) * (1 - E.out(seg(t, 470, 560)))
    this.card.style.transform = `scale(${1 - .03 * tap})`; this.card.style.visibility = t >= 520 ? 'hidden' : ''
    // 1. the book lifts off the shelf and comes to the middle at its own shape, turning on the way so you see its pages
    const p = seg(t, 520, 1350), e = EMPH(p), arc = Math.sin(Math.PI * p), lift = E.out(seg(t, 520, 660))
    const q = seg(t, 520, 1300)
    this.layer.style.filter = `brightness(${(1 - .62 * q).toFixed(3)}) blur(${(4 * q).toFixed(2)}px)`
    const on = t >= 520; this.root.style.display = on ? '' : 'none'; if (!on) return
    // 2. the board swings open on the spine, toward you, as the book glides right and settles back to show both pages:
    //    the marbled endpaper on the left, today's reader page on the right
    const o = seg(t, 1450, 2450), oe = bezier(.45, 0, .25, 1)(o), ang = -180 * oe
    const k = lerp(1, (W * .92) / (2 * R.w), E.inOut(o))
    const P = { x: lerp(R.x, W / 2, E.inOut(o)), w: R.w * k, h: R.h * k }; P.y = R.y + (R.h - P.h) / 2
    // 3. then you go into the page: it comes up to fill the screen, and that is today's reader, unchanged
    const g = EMPH(seg(t, 2650, 3450))
    const S = { x: lerp(P.x, 0, g), y: lerp(P.y, 0, g), w: lerp(P.w, W, g), h: lerp(P.h, H, g) }
    const B = { x: lerp(A.x, R.x, e), y: lerp(A.y, R.y, e) - 22 * arc, w: lerp(A.w, R.w, e), h: lerp(A.h, R.h, e) }
    const box = o > 0 ? S : B   // the board hangs from the page's left edge (on its back it shows only marble)
    const tilt = o > 0 ? 0 : -22 * arc, sc = o > 0 ? 1 : 1 + .03 * lift * (1 - p) + .04 * arc
    this.root.style.perspectiveOrigin = `${o > 0 ? W / 2 : box.x + box.w / 2}px ${box.y + box.h / 2}px`
    Object.assign(this.bk.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px', transform: `rotateY(${tilt}deg) scale(${sc})` })
    this.drawCoverAt(R.w, R.h); this.cv.style.width = this.cv.style.height = '100%'
    const T = .07 * box.w; this.fore.style.width = T + 'px'; this.fore.style.display = o > 0 ? 'none' : ''
    this.board.style.transform = `rotateY(${ang}deg)`
    const sn = Math.abs(Math.sin(ang * Math.PI / 180))
    this.dk.style.opacity = (Math.max(.45 * Math.abs(Math.sin(tilt * Math.PI / 180)) * 2.2, .55 * sn)).toFixed(3)
    this.bdk.style.opacity = (.6 * sn).toFixed(3)
    // the shadow under the book while it is in the air
    Object.assign(this.sh.style, { display: o > 0 ? 'none' : '', left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px',
      boxShadow: `0 ${(8 + 22 * arc).toFixed(1)}px ${(18 + 40 * arc).toFixed(1)}px rgba(0,0,0,${(.25 + .25 * lift + .15 * arc).toFixed(3)})` })
    // the page: hidden under the closed board; it carries today's reader at its own width, cut at its foot
    this.sheet.style.display = o > 0 ? '' : 'none'
    Object.assign(this.sheet.style, { left: S.x + 'px', top: S.y + 'px', width: S.w + 'px', height: S.h + 'px', borderRadius: lerp(3, 0, g) + 'px',
      boxShadow: `${(-S.w * .5).toFixed(0)}px 16px 44px rgba(0,0,0,${(.5 * (1 - g)).toFixed(3)})` })
    this.inner.style.transform = `scale(${(S.w / W).toFixed(4)})`
    // the board's shadow falls across the page while it stands over it
    this.cast.style.opacity = (o > 0 && ang > -90 ? .5 * sn : 0).toFixed(3)
    // you land on today's title page (the edition picker; no top bar there, only the quiet ←). Its folio at the foot is
    // no part of the opening: it is simply there at the end
    this.patch.style.display = t >= 3550 ? 'none' : ''
    this.layer.style.opacity = g >= 1 ? 0 : 1
  },
}

// ——— scroll mode (desktop and tablet): the margin reader as a scroll ————————————————————————————————————————————————
// One long sheet of the book's paper between two rollers wrapped in the book's leather, with gilt finials. The text
// scrolls natively between them; the rollers turn with it (their grain moves with the paper), and the paper darkens
// where it curls onto each roller. Production's margin-reader geometry: sheet at x 117, 946 wide; notes from x 1099.
let scrollEl
function scrollGeo() {
  const sx = 117, sw = Math.min(946, innerWidth - 494), top = 58, d = 30, bot = innerHeight - 46
  return { sx, sw, top, d, bot, book: { x: sx + sw / 2 - 150, y: 96, w: 300, h: 420 } }
}
async function buildScroll() {
  const { SCENE } = await import('./scroll-text.js'), g = scrollGeo(), { top: c } = coverColours()
  document.documentElement.classList.add('scrollmode')
  scrollEl = el('div', 'scrollmode-root')
  scrollEl.innerHTML = `
    <div class="sheet" style="left:${g.sx}px;width:${g.sw}px;top:${g.top + g.d / 2}px;bottom:0">
      <div class="paperview"><div class="content">
        <div class="flyleaf tp">${flyleafHTML()}</div>
        <div class="chd"><div class="cn">Act 1, Scene 4.</div><div class="pl">Primer<b>·</b>Summary</div></div>
        <div class="row lab"><div>Modern English</div><div class="orig">Shakespeare’s original</div></div>${SCENE}
        <div class="end">End of Act 1, Scene 4</div><div class="spacer"></div></div></div>
      <div class="curl t"></div><div class="curl b"></div></div>
    ${['top', 'bottom'].map((k) => `<div class="roller ${k}" style="left:${g.sx - 16}px;width:${g.sw + 32}px;top:${k === 'top' ? g.top : g.bot}px;height:${g.d}px;--c:${c}">
      <div class="grain"></div><div class="shade"></div><i class="fin l"></i><i class="fin r"></i></div>`).join('')}
    <aside class="notes" style="left:${g.sx + g.sw + 36}px"><p>Highlight any passage to have it explained, simplified, or to ask about it.</p>
      <div class="primer">✧ Primer for Act 1, Scene 4</div><div class="ask">Or ask about this scene</div></aside>
    <div class="modes"><span>Book</span><span class="on">Scroll</span></div>
    <div class="next" style="left:${g.sx}px;width:${g.sw}px">Act 1, Scene 5 · <i>A Hall in Capulet’s House</i> <b>→</b></div>`
  document.body.append(scrollEl)
  scrollEl.querySelector('.grain').style.backgroundImage = scrollEl.querySelectorAll('.grain')[1].style.backgroundImage = `url(${new URL('../handoff/leather-grain.webp', import.meta.url).href})`
}
function setScroll(y) {
  const pv = scrollEl.querySelector('.paperview'); pv.scrollTop = y
  for (const g of scrollEl.querySelectorAll('.grain')) g.style.backgroundPositionY = -pv.scrollTop + 'px'
  placeEnd()
}
// The bottom roller belongs to the chapter's end: it sits 56 px under the last line and moves with the text, so while you
// read it is somewhere below the screen, and it comes up into view only when you scroll to the end of the chapter. The
// sheet is cut at it; the next chapter waits under it. at: a position of its own (the unrolling).
function placeEnd(at) {
  const g = scrollGeo(), pv = scrollEl.querySelector('.paperview'), end = scrollEl.querySelector('.end')
  const sheetTop = g.top + g.d / 2, y = at ?? sheetTop + end.offsetTop + end.offsetHeight + 56 - pv.scrollTop - g.d / 2
  const rb = scrollEl.querySelectorAll('.roller')[1], sheet = scrollEl.querySelector('.sheet')
  rb.style.top = y + 'px'
  sheet.style.clipPath = `inset(0 -40px ${Math.max(0, innerHeight - (y + g.d / 2))}px -40px)`
  scrollEl.querySelector('.curl.b').style.top = (y + g.d / 2 - sheetTop - 46) + 'px'
  const nx = scrollEl.querySelector('.next'); nx.style.top = (y + g.d + 30) + 'px'; nx.style.opacity = at === undefined ? 1 : 0
}
// Reading in scroll mode (Anders, 16 Dec 2026): the top roller stays where it is; the top bar (title line and the
// Book/Scroll switch) fades away as you scroll down and comes back as soon as you scroll up.
const QUIET = .5   // the top bar's quiet state: what a page turn leaves on the phone (title · chapter, faint)
S.scrollread = {
  dur: 4800,
  setup(v) { this.v = v; setScroll(0); scrollEl.style.opacity = 1; return this.dur },
  frame(t) {
    cursor()
    const y = 340 * E.out(seg(t, 300, 1200)) + 330 * E.out(seg(t, 1500, 2400)) - 260 * E.out(seg(t, 2900, 3700))
    setScroll(y)
    // it starts quiet (as it arrived); down: away; up: back in full, with the Book/Scroll switch
    const up = E.inOut(seg(t, 2920, 3160)), bar = QUIET * (1 - E.inOut(seg(t, 320, 560))) + up
    $('.bar').style.opacity = bar.toFixed(3); scrollEl.querySelector('.modes').style.opacity = up.toFixed(3)
    for (const e of [$('.bar'), scrollEl.querySelector('.modes')]) e.style.transform = `translateY(${(-6 * (1 - Math.max(bar, up))).toFixed(2)}px)`
  },
}
// The end of the chapter: you scroll on, the lower roller comes up under the last line and the sheet stops there; the
// next chapter waits below it.
S.scrollend = {
  dur: 3600,
  setup() { const pv = scrollEl.querySelector('.paperview'); this.max = pv.scrollHeight - pv.clientHeight; setScroll(this.max - 1300); scrollEl.style.opacity = 1; return this.dur },
  frame(t) {
    cursor()
    setScroll(this.max - 1300 + 560 * E.out(seg(t, 300, 1300)) + 740 * E.out(seg(t, 1500, 2700)))
  },
}
// the flight into scroll mode: the book comes off the shelf, then tips back on its head and becomes the top roller,
// and the bottom roller runs down the screen, unrolling the sheet
S.fromlib.scrollFrame = function (t, lift, p, e, arc) {
  const g = scrollGeo(), { A } = this, B = g.book
  const tip = E.inOut(seg(t, 1250, 1640)), un = E.inOut(seg(t, 1760, 2900))
  const fly = t >= 500 && t < 1660
  this.wrap.style.display = fly ? '' : 'none'
  if (fly) {
    const R = { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e) - 40 * arc, w: lerp(A.w, B.w, e), h: lerp(A.h, B.h, e) }
    // tipping back: it widens to the roller and its top edge lands on the roller's axis
    R.y = lerp(R.y, g.top + g.d / 2 - 2, tip)
    this.place(R, -24 * arc, 1 + .04 * arc, .25 + .5 * lift + .4 * arc)
    this.bk.style.transformOrigin = '50% 0'
    this.bk.style.transform += ` rotateX(${(86 * tip).toFixed(2)}deg)`
    this.wrap.style.opacity = 1 - seg(t, 1560, 1660)
  }
  // the scroll: rollers appear as the book reaches them, the sheet unrolls behind the lower one
  const rol = seg(t, 1540, 1640), [rt, rb] = scrollEl.querySelectorAll('.roller'), sheet = scrollEl.querySelector('.sheet')
  scrollEl.style.opacity = 1
  rt.style.opacity = rb.style.opacity = rol
  const grow = E.inOut(seg(t, 1600, 1820)), s0 = B.w / (g.sw + 32)               // the roller grows out of the book's head
  rt.style.transform = rb.style.transform = `scaleX(${lerp(s0, 1, grow).toFixed(4)})`
  sheet.style.transform = `scaleX(${lerp(s0 * .97, 1, grow).toFixed(4)})`
  // the lower roller unrolls the sheet down the screen and keeps rolling, off the bottom edge: it is not seen again
  // until the end of the chapter
  const yb = lerp(g.top, innerHeight + 70, un); placeEnd(yb)
  for (const gr of scrollEl.querySelectorAll('.grain')) gr.style.backgroundPositionY = (gr.parentElement === rb ? -(yb - g.top) : 0) + 'px'
  scrollEl.querySelector('.notes').style.opacity = E.out(seg(t, 2450, 2900))
  $('.bar').style.opacity = QUIET * seg(t, 1300, 1800)   // the top bar arrives quiet, as after a page turn; the switch stays away
  scrollEl.querySelector('.modes').style.opacity = 0
}

// Stills only (before / after): a pool of light in the room, the headband at the spine.
S.pool = { dur: 1, setup(v) { document.documentElement.classList.toggle('pool', v === 'after') }, frame() { cursor() } }
// The headband sits where the text block meets the spine, in the board's dip: found by reading the plate's spine column.
S.headband = { dur: 1, setup(v) {
  if (v !== 'after') return
  const dpr = devicePixelRatio || 1, x = Math.round((160 + G.mid + 3) * dpr), ctx = K.canvas.getContext('2d')
  const col = ctx.getImageData(x, Math.round(100 * dpr), 1, Math.round((G.H + 120) * dpr)).data, L = (y) => col[y * 4] + col[y * 4 + 1] + col[y * 4 + 2]
  const rows = col.length / 4, light = 3 * 150
  let top = 0; while (top < rows && L(top) > light) top++; while (top < rows && L(top) <= light) top++          // room, then leather, then paper
  let bot = rows - 1; while (bot > 0 && L(bot) > light) bot--; while (bot > 0 && L(bot) <= light) bot--
  const y0 = top / dpr + 100 - 160, y1 = bot / dpr + 100 - 160                                                  // book-local
  const head = el('div', 'headband', `top:${y0 - 5}px`), tail = el('div', 'headband', `top:${y1 - 1}px;transform:scaleY(-1)`)
  fx.append(head, tail)
}, frame() { cursor() } }
S.restful = S.ribbon   // the ribbon at rest is frame(t, 1) of the ribbon study

// ——— init ————————————————————————————————————————————————————————————————————————————————————————————————————————————
export async function init(kit) {
  K = kit; G = geom()
  start = { l: pageL().innerHTML, r: pageR().innerHTML, where: $('#where').textContent }
  leatherImg = await img(new URL('../handoff/leather-grain.webp', import.meta.url).href)
  coverStyle = K.q.get('covers') || 'leather'
  leatherOf = (await (await fetch(new URL('../plate/cover-map.json', import.meta.url))).json()).books
  await Promise.all(ROW.map(async (id) => { arts[id] = await img(new URL(`library/${id}.png`, import.meta.url).href) }))
  artImg = arts['romeo-and-juliet']
  if (K.q.get('mode') === 'scroll') await buildScroll()
  await document.fonts.load('500 20px "EB Garamond"'); await document.fonts.load('italic 400 20px "EB Garamond"')
  fx = el('div', '', `position:absolute;left:${G.L}px;top:${G.T}px;width:${G.W}px;height:${G.H}px;z-index:2;pointer-events:none;--h:${G.H}px`); fx.id = 'fx'
  document.body.append(fx)
  cursorEl = el('div', 'fake-cursor'); document.body.append(cursorEl)
  labelEl = $('#label')
  if (K.q.get('clean') === '1') document.documentElement.classList.add('clean')
  window.study = {
    names: Object.keys(S),
    async setup(name, v) { this.s = S[name]; labelEl.textContent = K.q.get('nolabel') ? '' : v === 'before' ? 'Before' : 'After'; await this.s.setup(v); return this.s.dur },
    frame(t, at) { this.s.frame(t, at) },
  }
  const play = K.q.get('play')
  if (play) {
    const dur = await window.study.setup(play, K.q.get('v') || 'after'); const t0 = performance.now()
    const tick = (now) => { const t = (now - t0) % (dur + 600); window.study.frame(Math.min(t, dur)); requestAnimationFrame(tick) }; requestAnimationFrame(tick)
  }
  document.body.dataset.delight = '1'
}

// ——— styles ——————————————————————————————————————————————————————————————————————————————————————————————————————————
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.clean .tools { display: none }
.scrollmode .book, .scrollmode .foot, .scrollmode #fx { opacity: 0 !important; pointer-events: none }
.scrollmode-root { position: fixed; inset: 0; z-index: 3 }
.scrollmode-root .sheet { position: absolute; background: var(--paper); box-shadow: 0 2px 3px rgba(60,45,20,.16), 0 14px 34px rgba(60,45,20,.20) }
.paperview { position: absolute; inset: 0; overflow: hidden; -webkit-mask: linear-gradient(transparent 6px, #000 34px); mask: linear-gradient(transparent 6px, #000 34px) }
.paperview .spacer { height: 150px }   /* at the end of the chapter the roller stops about 190 px above the bottom of the screen */
.scrollmode-root .next { position: absolute; text-align: center; font: 17px 'EB Garamond', serif; color: var(--ink) } .scrollmode-root .next i { color: var(--meta) }
.paperview .content { padding: 64px 48px 80px; background: var(--paper) url(../handoff/paper-grain.webp) 0 0 / 512px; background-blend-mode: multiply; font-family: 'EB Garamond', serif; font-size: 18.5px; line-height: 1.5; color: var(--ink) }
.paperview .head { margin-bottom: 30px } .paperview .ct { font-size: 34px; font-weight: 500; line-height: 1.1 } .paperview .cs { font-style: italic; color: var(--meta); font-size: 20px; margin-top: 6px }
.paperview .row { display: grid; grid-template-columns: 1fr 1fr; gap: 44px } .paperview .row p { margin: 0 0 .7em; text-align: justify; hyphens: auto }
.paperview .row.lab { font: 13px system-ui, sans-serif; color: var(--meta); margin-bottom: 12px }
.paperview .row > .orig { order: -1; color: var(--ink) } .paperview .row > div:not(.orig) { color: #4a443a }
.paperview .orig { color: #4a443a } .paperview .spk { font-variant: small-caps; letter-spacing: .05em; color: var(--meta) } .paperview .sd { font-style: italic; color: var(--meta) }
.paperview .end { text-align: center; font-variant: small-caps; letter-spacing: .2em; color: var(--meta); margin-top: 40px; font-size: 14px }
.sheet .curl { position: absolute; left: 0; right: 0; height: 46px; pointer-events: none }
.sheet .curl.t { top: 0; background: linear-gradient(rgba(40,28,10,.30), rgba(40,28,10,.08) 40%, rgba(40,28,10,0)) }
.sheet .curl.b { background: linear-gradient(0deg, rgba(40,28,10,.30), rgba(40,28,10,.08) 40%, rgba(40,28,10,0)) }
.roller { position: absolute; border-radius: 6px; background: var(--c); filter: drop-shadow(0 4px 5px rgba(40,28,10,.35)) }
.roller .grain { position: absolute; inset: 0; border-radius: 6px; background-size: 256px; mix-blend-mode: overlay; opacity: .9 }
.roller .shade { position: absolute; inset: 0; border-radius: 6px; background: linear-gradient(180deg, rgba(0,0,0,.55), rgba(255,240,210,.20) 26%, rgba(255,250,235,.06) 38%, rgba(0,0,0,.12) 66%, rgba(0,0,0,.62)) }
.roller .fin { position: absolute; top: -5px; width: 15px; height: calc(100% + 10px); border-radius: 7px;
  background: linear-gradient(180deg, #6e5224, #f3dc9c 24%, #c59c48 46%, #8a6a2c 72%, #4a3814) }
.roller .fin.l { left: -13px } .roller .fin.r { right: -13px }
.notes { position: absolute; top: 120px; width: 300px; border-left: 1px solid var(--rule); padding-left: 18px; font: 15px/1.5 system-ui, sans-serif; color: var(--ink) }
.notes p { margin: 0 0 16px } .notes .primer { font: 16px 'EB Garamond', serif; border-bottom: 1px solid var(--rule); display: inline-block; padding-bottom: 2px }
.notes .ask { margin-top: 26px; font: italic 15px 'EB Garamond', serif; color: var(--meta); border-bottom: 1px solid var(--rule); padding-bottom: 6px }
.modes { position: fixed; top: 13px; right: 24px; display: flex; padding: 3px; border-radius: 999px; background: rgba(60,50,30,.08); font: 13px system-ui, sans-serif; color: var(--meta); z-index: 5 }
.modes span { padding: 5px 13px; border-radius: 999px } .modes .on { background: var(--paper); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.12) }

.lib { position: fixed; inset: 0; z-index: 10; background: #111610 0 0 / 100% 100% no-repeat }
.lib .hole { position: absolute; background: #111610; opacity: 0 }
.lib .card { position: absolute }
.lib .card.cased, .lib .card.inset { filter: drop-shadow(0 2px 2px rgba(0,0,0,.55)) drop-shadow(0 8px 14px rgba(0,0,0,.35)) }
.pho { position: fixed; inset: 0; z-index: 12; pointer-events: none; perspective: 1100px; transform-style: preserve-3d }
.pho .sh { position: absolute; border-radius: 3px }
.pho .sheet { position: absolute; overflow: hidden; background: rgb(246,243,236) }
.pho .sheet .in { position: absolute; left: 0; top: 0; width: 100vw; height: 100vh; transform-origin: 0 0 }
.pho .sheet .pg { width: 100%; height: 100%; display: block; max-width: none }
.pho .sheet .patch { position: absolute; left: 175px; top: 798px; width: 40px; height: 24px; background: rgb(246,243,236) }
.pho .sheet .pfix { position: absolute; left: 20px; right: 20px; top: 495px; height: 34px; background: rgb(246,243,236) }
.pho .sheet .pfix::after { content: ''; position: absolute; left: 0; right: 0; top: 225px; height: 34px; background: rgb(246,243,236) }
.pho .sheet .ped { position: absolute; left: 14px; right: 14px; top: 330px; height: 156px; background: rgb(246,243,236) }
.pho .sheet .ppills { position: absolute; left: 0; right: 0; top: 337px; display: flex; justify-content: center; gap: 6px; font: 13.5px 'EB Garamond', serif }
.pho .sheet .ppills span { padding: 4px 13px 5px; border-radius: 999px; color: #7d7466; border: 1px solid rgba(60,45,20,.24) } .pho .sheet .ppills .on { background: #1b1712; border-color: #1b1712; color: #f5f1e8 }
.pho .sheet .pdiff { position: absolute; left: 0; right: 0; top: 375px; text-align: center; font: 13.5px 'EB Garamond', serif; color: #7d7466 }
.pho .sheet .pquote { position: absolute; left: 62px; right: 62px; top: 404px; text-align: center; font: italic 17.5px/1.4 'EB Garamond', serif; color: #2b261e }
.pho .sheet .pwhole { position: absolute; left: 0; right: 0; top: 525px; text-align: center; font: italic 15px 'EB Garamond', serif; color: #6a6252 }
.pho .sheet .pwhole div { font-style: normal; font-size: 24px; line-height: 1; margin-bottom: 8px } .pho .sheet .pwhole b { font-weight: 400; font-style: normal; margin: 0 .8em }
.pho .sheet .pswipe { position: absolute; left: 0; right: 0; top: 594px; text-align: center; font: italic 13px 'EB Garamond', serif; color: #a19a8c }
.pho .sheet .pband { position: absolute; left: 0; right: 0; top: 708px; height: 72px; display: flex; align-items: center; justify-content: center; background: rgba(96,74,36,.075);
  font: 13.5px 'EB Garamond', serif; color: #7d7466 } .pho .sheet .pband b { font-weight: 400; color: #1f4a5c }
.pho .sheet .cast { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,12,4,.55), rgba(20,12,4,.18) 45%, rgba(20,12,4,0) 85%) }
.pho .bk { position: absolute; transform-style: preserve-3d }
.pho .board { position: absolute; inset: 0; transform-origin: 0 50%; transform-style: preserve-3d }
.pho .board > * { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 0 3px 3px 0 }
.pho .board .f { width: 100%; height: 100% } .pho .board .dk { background: #000; opacity: 0 }
.pho .board .b, .pho .board .bdk { transform: rotateY(180deg); background-size: 100% 100% } .pho .board .bdk { background: #000 }
.pho .fore { position: absolute; right: 0; top: 0; height: 100%; transform-origin: 100% 50%; transform: rotateY(90deg); background:
  linear-gradient(90deg, var(--leather) 0 11%, transparent 11% 89%, var(--leather) 89%),
  repeating-linear-gradient(0deg, #efe8d8 0 1px, #ddd3bf 1px 2px) }
.flywrap { position: fixed; inset: 0; z-index: 12; perspective: 1700px; pointer-events: none }
.flybook { position: absolute; transform-style: preserve-3d; transform-origin: 50% 50% }
.flybook .front { position: absolute; inset: 0; width: 100%; height: 100%; backface-visibility: hidden }
.flybook .fore { position: absolute; top: 0; height: 100%; transform-origin: 0 50%; transform: rotateY(90deg); backface-visibility: hidden;
  /* the fore-edge seen from the side: the front board's edge, the page block set in by the boards' overhang (2.4% at
     head and foot), the back board's edge */
  background: linear-gradient(90deg, var(--leather) 0 11%, transparent 11% 89%, var(--leather) 89%),
    linear-gradient(180deg, #14110c 0 2.4%, transparent 2.4% 97.6%, #14110c 97.6%),
    linear-gradient(90deg, rgba(0,0,0,.4), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 78%, rgba(0,0,0,.4)),
    repeating-linear-gradient(90deg, #efe7d4 0 1px, #d8ccb2 1px 2.2px) }

.face { position: absolute; left: 0; top: 0; overflow: hidden }
.paper { background: var(--paper) url(../handoff/paper-grain.webp) 0 0 / 512px; background-blend-mode: multiply }
:root[data-theme="dark"] .paper { background-blend-mode: normal }
.face > .page { position: absolute; top: 0; height: 100% }
.leaf { position: absolute; transform-origin: 0 0 }
.leaf.board { filter: drop-shadow(0 2px 2px rgba(20,12,4,.28)) drop-shadow(0 8px 14px rgba(20,12,4,.14)) }
.strip { position: absolute; left: 0; top: 0; overflow: hidden; transform-origin: 0 0 }
.leafshadow { position: absolute; left: 0; width: 0 }
.pastedown { position: absolute }
.closed-cover { position: absolute; filter: drop-shadow(0 2px 2px rgba(20,12,4,.28)) drop-shadow(0 8px 14px rgba(20,12,4,.14)) }
.foil { opacity: 0 }
.sheen { position: absolute; inset: 0; opacity: 0; mix-blend-mode: screen; background: linear-gradient(105deg, transparent 40%, rgba(255,236,170,.55) 50%, transparent 60%) 0 0 / 300% 100% no-repeat;
  -webkit-mask: radial-gradient(60% 9% at 53% 84%, #000 60%, transparent 100%); mask: radial-gradient(60% 9% at 53% 84%, #000 60%, transparent 100%) }
.fake-cursor { position: fixed; left: 0; top: 0; z-index: 20; pointer-events: none; display: none; transform-origin: 2px 1px }
.fake-cursor .touch { display: block; width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.42); border: 1.5px solid rgba(40,30,15,.35); box-shadow: 0 2px 6px rgba(0,0,0,.18) }
.fake-cursor i { position: absolute; left: -12px; top: -13px; width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(40,30,15,.55); opacity: 0 }
.peek-under, .peek-flapwrap { position: absolute }
.peek-under { clip-path: polygon(100% 0, 100% 100%, 0 100%) }
.peek-under::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to bottom right, rgba(30,20,8,.30) 50%, rgba(30,20,8,.10) 62%, rgba(30,20,8,0) 80%) }
.peek-flapwrap { filter: drop-shadow(-1.5px 1.5px 1.6px rgba(30,20,8,.32)) }
.peek-flap { clip-path: polygon(0 0, 100% 0, 0 100%) }
.peek-flap::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to top left, transparent 49%, rgba(255,253,246,.7) 50%, rgba(255,253,246,.25) 66%, rgba(40,28,12,.10) 100%) }
.ribbon { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible }
.ribbon .rs { fill: none; stroke: rgba(255,248,230,.32); stroke-width: 3.2; stroke-linecap: round }
.thumb-glow { position: absolute; width: 30px; height: 68px; background: radial-gradient(60% 50% at 70% 50%, rgba(255,252,242,.85), rgba(255,252,242,0)); mix-blend-mode: screen }
.thumb-tip { position: absolute; min-width: 170px; padding: 9px 13px 10px; border-radius: 9px; background: var(--panel); box-shadow: 0 1px 2px rgba(30,20,8,.18), 0 6px 18px rgba(30,20,8,.14);
  display: flex; flex-direction: column; gap: 3px; white-space: nowrap }
.thumb-tip b { font: 500 17px/1.15 'EB Garamond', serif; color: var(--ink) }
.thumb-tip span { font: 12px/1.2 system-ui, sans-serif; color: var(--meta) }
.hl-layer, .sel-layer { position: absolute; inset: 0; z-index: 0; pointer-events: none }
.hl-layer { mix-blend-mode: multiply }
.hl-svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible }
.hl-flat { position: absolute; background: rgba(255,212,72,.55); border-radius: 2px }
.sel { position: absolute; background: rgba(90,135,215,.30) }
#text { z-index: 1 }
.headband { position: absolute; left: calc(50% - 7px); width: 14px; height: 6px; border-radius: 3px;
  background: radial-gradient(120% 90% at 50% 30%, rgba(255,255,255,.35), rgba(255,255,255,0) 60%), repeating-linear-gradient(90deg, #efe3c4 0 1.6px, #8c2b24 1.6px 3.4px);
  box-shadow: 0 1px 1.5px rgba(20,12,4,.45), inset 0 -1.5px 1px rgba(0,0,0,.25) }
#pool { position: fixed; inset: 0; pointer-events: none; opacity: 0 }
.pool #pool { opacity: 1; background: radial-gradient(70% 64% at 50% 50%, rgba(255,250,236,.30), rgba(255,250,236,0) 62%), radial-gradient(120% 110% at 50% 48%, rgba(0,0,0,0) 55%, rgba(48,34,16,.13) 100%) }
.finis { text-align: center; margin-top: 2.2em; color: var(--meta) }
.finis .fl { font-size: 26px; color: var(--ink); opacity: .75 }
.finis .fn { font-variant: small-caps; letter-spacing: .3em; font-size: 15px; margin-top: .4em; color: var(--ink) }
.finis .fd { font: 12px system-ui, sans-serif; margin-top: .9em; letter-spacing: .02em }
.scrollmode-root .flyleaf.tp { height: auto; padding: 56px 0 0; margin: 0 -48px 44px } .scrollmode-root .flyleaf.tp .flyleaf { height: auto }
.scrollmode-root .flyleaf .nr-tp-band { position: static; height: 72px; margin-top: 39px }
.paperview .chd { text-align: center; margin-bottom: 30px } .paperview .chd .cn { font-weight: 600; font-size: 22px; letter-spacing: .12em; text-transform: uppercase }
.paperview .chd .cr { width: 210px; height: 2px; margin: 8px auto 12px; background: linear-gradient(90deg, transparent, #1b1712 25%, #1b1712 75%, transparent); border-radius: 1px }
.paperview .chd .pl { font-style: italic; color: var(--meta); font-size: 17px } .paperview .chd .pl b { font-weight: 400; margin: 0 .6em }
.page .chd { text-align: center; margin-bottom: 18px } .page .chd .cn { font-weight: 600; font-size: 1.05em; letter-spacing: .12em; text-transform: uppercase }
.page .chd .cr { width: 190px; height: 2px; margin: 8px auto 10px; background: linear-gradient(90deg, transparent, #1b1712 25%, #1b1712 75%, transparent); border-radius: 1px }
.page .chd .pl { font-style: italic; color: var(--meta); font-size: .8em } .page .chd .pl b { font-weight: 400; margin: 0 .6em }
.page .verse { padding-left: 1em; line-height: 1.38 } .page .verse > div { padding-left: 1em; text-indent: -1em }
.page .chd .hint { font-style: italic; color: var(--meta); opacity: .75; font-size: .62em; margin-top: 4px } .page p.sd { font-size: 1.05em }
.flyleaf { position: relative; height: 100%; display: flex; flex-direction: column; justify-content: center; text-align: center; color: var(--ink) }
.flyleaf .nr-tp-author { font-size: 14px; letter-spacing: .26em; padding-left: .26em; text-transform: uppercase; color: var(--meta) }
.flyleaf .nr-tp-title { font-weight: 500; font-size: 58px; line-height: 1.2; margin: 15px 0 0; color: var(--ink); text-wrap: balance }
.flyleaf .nr-tp-pills { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px 6px; margin: 20px auto 0 }
.flyleaf .nr-tp-pill { font-size: 13.5px; padding: 5px 14px; border-radius: 999px; color: var(--meta); border: 1px solid rgba(60,45,20,.24) }
.flyleaf .nr-tp-pill.is-hover { border-color: var(--ink); color: var(--ink) }
.flyleaf .nr-tp-pill.is-on { background: #1b1712; color: var(--paper, #f5f1e8); border-color: #1b1712 }
.flyleaf .nr-tp-difficulty { margin-top: 9px; font-size: 13.5px; color: var(--meta) }
.flyleaf .nr-tp-whole { margin-top: 22px; font-style: italic; font-size: 16px; color: #6a6252 } .flyleaf .nr-tp-whole .nr-ast { font-style: normal; font-size: 28px; line-height: 1; margin-bottom: 10px; color: #6a6252 }
.flyleaf .nr-tp-whole b { font-weight: 400; font-style: normal; margin: 0 1.05em }
/* the whole-book line sits halfway between the difficulty line and the account band (Anders, 16 Dec); the title block above keeps its place */
.flyleaf .nr-tp-whole { transform: translateY(72px) }
.scrollmode-root .flyleaf .nr-tp-whole { transform: none; margin-top: 39px }
.flyleaf .nr-tp-band { position: absolute; left: -50px; right: -74px; bottom: calc(-1 * clamp(34px, calc(var(--h) * .068), 60px)); height: 92px; display: flex; align-items: center; justify-content: center;
  background: rgba(96,74,36,.075); font-size: 15px; color: var(--meta) }
.flyleaf .nr-act { color: #1f4a5c; font-style: normal }
/* production's turn tab (lab-page-next), where production puts it: on the stacked page edges and the board's edge at
   the book's right, 24 x 48, dark, rounded on the side that faces the page. Shown only while a pointer is over the book. */
.turntab { position: absolute; left: calc(100% - 4px); top: calc(50% - 24px); width: 24px; height: 48px; border-radius: 6px 0 0 6px;
  background: rgba(28,26,24,.82); color: rgba(255,255,255,.94); font: 18px/46px system-ui, sans-serif; text-align: center; opacity: 0;
  box-shadow: 0 1px 3px rgba(0,0,0,.25) }
.turntab.hot { background: rgba(20,18,16,.96) }
.keycap { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); padding: 5px 12px; border-radius: 6px; border: 1px solid rgba(60,50,30,.35);
  background: #f6f2ea; box-shadow: 0 2px 0 rgba(60,50,30,.25); font: 15px system-ui, sans-serif; color: #2b261e; z-index: 30; opacity: 0 }
.exlibris { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 12%; box-sizing: border-box; color: var(--ink) }
.exlibris .orn { font-size: 30px; opacity: .55; margin-bottom: 18px }
.exlibris .el { font-variant: small-caps; letter-spacing: .32em; font-size: 15px; color: var(--meta) }
.exlibris .nm { font-style: italic; font-size: 34px; margin-top: 8px }
.exlibris .ru { width: 64px; height: 1px; background: currentColor; opacity: .3; margin: 26px 0 22px }
.exlibris .rf { font-variant: small-caps; letter-spacing: .2em; font-size: 13px; color: var(--meta) }
.exlibris .an { font-style: italic; font-size: 22px; line-height: 1.4; margin-top: 8px; max-width: 22em }
.exlibris .bg { font: 12px system-ui, sans-serif; color: var(--meta); margin-top: 22px }
` }))
