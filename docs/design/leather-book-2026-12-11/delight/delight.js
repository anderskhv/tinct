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
  return { W, H, mid: W / 2, L: b.offsetLeft, T: b.offsetTop, ov: { l: .0224 * H, r: .0247 * H, t: .0067 * H, b: .0135 * H } }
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
  flyleaf: { r: `<div class="exlibris"><div class="orn">❧</div><div class="el">Ex libris</div><div class="nm">A. Reader</div><div class="ru"></div>
    <div class="rf">Reading for</div><div class="an">How pride between two families turns a first love into tragedy.</div><div class="bg">Begun 16 December 2026</div></div>` },
}
let start                                            // the page's own spread, kept at init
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
function coverURL(w, h, { stamp } = {}) {
  const dpr = 2, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x = c.getContext('2d'); x.scale(dpr, dpr)
  const r = h * .014, { top, bottom } = coverColours()
  x.beginPath(); x.roundRect(0, 0, w, h, [2, r, r, 2]); x.clip()
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, w, h)
  const pat = x.createPattern(leatherImg, 'repeat'); pat.setTransform(new DOMMatrix().scale(.5)); x.globalCompositeOperation = 'overlay'; x.fillStyle = pat; x.fillRect(0, 0, w, h)
  x.globalCompositeOperation = 'source-over'
  // the board's edges: lit at the head and fore-edge's top, rolled over, a little darker at the foot
  const edge = (x0, y0, x1, y1, c0) => { const e = x.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, c0); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, 0, w, h) }
  edge(0, 0, 0, 10, 'rgba(255,245,220,.16)'); edge(0, h, 0, h - 12, 'rgba(0,0,0,.28)'); edge(w, 0, w - 10, 0, 'rgba(0,0,0,.18)')
  // French groove: the hinge, a few mm in from the spine
  const gx = w * .045; x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(gx, 0, 2.2, h); x.fillStyle = 'rgba(255,240,210,.10)'; x.fillRect(gx + 2.2, 0, 1.2, h)
  edge(0, 0, gx, 0, 'rgba(0,0,0,.22)')
  // blind double rule (pressed, not gilt)
  const rule = (ins, lw) => { x.lineWidth = lw; x.strokeStyle = 'rgba(0,0,0,.30)'; x.strokeRect(gx + ins + .6, ins + .8, w - gx - 2 * ins, h - 2 * ins); x.strokeStyle = 'rgba(255,240,210,.10)'; x.strokeRect(gx + ins - .3, ins - .3, w - gx - 2 * ins, h - 2 * ins) }
  rule(w * .06, 1.4); rule(w * .072, .7)
  const gold = (y0, y1) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#f6e3a6'); q.addColorStop(.45, '#c9a14f'); q.addColorStop(.55, '#a9832f'); q.addColorStop(1, '#ecd290'); return q }
  const cx = gx + (w - gx) / 2
  const text = (t, size, y, { italic = false, spacing = 0, weight = 500 } = {}) => {
    x.font = `${italic ? 'italic ' : ''}${weight} ${size}px "EB Garamond"`; x.letterSpacing = spacing + 'px'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(t, cx, y + 1.2)                     // the foil is pressed in: shadow below
    x.fillStyle = gold(y - size * .8, y); x.fillText(t, cx, y)
  }
  text('ROMEO', w * .088, h * .36, { spacing: w * .012 }); text('AND', w * .034, h * .405, { spacing: w * .01 }); text('JULIET', w * .088, h * .47, { spacing: w * .012 })
  x.fillStyle = gold(h * .53, h * .55); x.fillRect(cx - w * .07, h * .525, w * .14, 1.2)
  text('William Shakespeare', w * .036, h * .585, { italic: true, weight: 400 })
  if (stamp) text(stamp, w * .026, h * .84, { italic: true, weight: 400 })
  return c.toDataURL('image/png')
}
// The left half of the open book as one picture (board, stack and page from the plate), for the cover's inside or the
// half that swings over when the book closes. pastedown: lay the marbled endpaper over the page.
function leftHalfURL(w, h, { pastedown } = {}) {
  const dpr = devicePixelRatio || 1, c = el('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x = c.getContext('2d')
  x.drawImage(K.canvas, (160 + G.mid - w) * dpr, (160 - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  if (pastedown) {
    x.scale(dpr, dpr)
    const px = w - G.mid + 3, py = G.ov.t + 3, pw = G.mid - 4, ph = G.H - 6
    x.drawImage(marble(Math.round(pw), Math.round(ph)), px, py, pw, ph)
    const sh = x.createLinearGradient(px + pw, 0, px + pw - 40, 0); sh.addColorStop(0, 'rgba(30,20,8,.28)'); sh.addColorStop(1, 'rgba(30,20,8,0)')
    x.fillStyle = sh; x.fillRect(px, py, pw, ph)
  }
  return c.toDataURL('image/png')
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
  ibeam: '<svg width="12" height="22" viewBox="0 0 12 22"><path d="M2 1.5c2 0 3 .6 4 1.6 1-1 2-1.6 4-1.6M6 3v16M2 20.5c2 0 3-.6 4-1.6 1 1 2 1.6 4 1.6M3.5 11h5" fill="none" stroke="#fff" stroke-width="3"/><path d="M2 1.5c2 0 3 .6 4 1.6 1-1 2-1.6 4-1.6M6 3v16M2 20.5c2 0 3-.6 4-1.6 1 1 2 1.6 4 1.6M3.5 11h5" fill="none" stroke="#111" stroke-width="1.3"/></svg>',
}
// x, y: book-local px. press: 0…1 (a click shows as a small dip and a ring)
function cursor(x, y, kind = 'arrow', press = 0) {
  if (x == null) { cursorEl.style.display = 'none'; return }
  cursorEl.style.display = 'block'; if (cursorEl.dataset.kind !== kind) { cursorEl.innerHTML = CURSORS[kind] + '<i></i>'; cursorEl.dataset.kind = kind }
  const off = kind === 'ibeam' ? [-6, -11] : [-2, -1]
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
  dur: 4800,
  async setup(v) {
    this.v = v; setSpread('start')
    if (v !== 'after') return
    const lw = G.W / 2 + G.ov.r, lh = G.H + G.ov.t + G.ov.b
    this.lw = lw; this.lh = lh
    const inside = leftHalfURL(lw, lh, { pastedown: true })
    this.cover = new Leaf({ w: lw, h: lh, top: -G.ov.t, front: imageFace(coverURL(lw, lh), lw, lh), back: imageFace(inside, lw, lh), n: 24, castShadow: false })
    this.cover.root.classList.add('board')
    this.paste = imageFace(inside, lw, lh); this.paste.classList.add('pastedown'); this.paste.style.cssText += `;left:${G.mid - lw}px;top:${-G.ov.t}px`
    fx.prepend(this.paste)
    this.fly = pageLeaf({ front: paperFace(SPREADS.flyleaf.r, 'r'), back: paperFace(start.l, 'l') })
  },
  frame(t) {
    cursor()
    if (this.v === 'before') { K.book.style.visibility = $('#foot').style.visibility = t < 700 ? 'hidden' : ''; return }
    const po = seg(t, 600, 1800), pf = seg(t, 2900, 3620)
    const shift = -(G.W / 4) * (1 - E.inOut(po))
    for (const e of [K.book, fx, K.foot]) e.style.translate = shift + 'px 0'
    this.cover.root.style.display = po >= 1 ? 'none' : ''
    K.book.style.clipPath = po < 1 ? rightHalf() : ''
    this.cover.shiftX = shift
    this.cover.set(rigidPhi(po))
    this.paste.style.display = po >= 1 && pf < 1 ? '' : 'none'
    this.fly.root.style.display = pf > 0 && pf < 1 ? '' : 'none'
    if (pf > 0 && pf < 1) this.fly.set(turnPhi(pf, this.fly.w))
    setPages(start.l, pf > 0 ? start.r : SPREADS.flyleaf.r)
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
    const pc = seg(t, 900, 2100), shift = -(G.W / 4) * E.inOut(pc)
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
  await document.fonts.load('500 20px "EB Garamond"'); await document.fonts.load('italic 400 20px "EB Garamond"')
  fx = el('div', '', `position:absolute;left:${G.L}px;top:${G.T}px;width:${G.W}px;height:${G.H}px;z-index:2;pointer-events:none;--h:${G.H}px`); fx.id = 'fx'
  document.body.append(fx)
  cursorEl = el('div', 'fake-cursor'); document.body.append(cursorEl)
  labelEl = $('#label')
  if (K.q.get('clean') === '1') document.documentElement.classList.add('clean')
  window.study = {
    names: Object.keys(S),
    async setup(name, v) { this.s = S[name]; labelEl.textContent = K.q.get('nolabel') ? '' : v === 'after' ? 'After' : 'Before'; await this.s.setup(v); return this.s.dur },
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
.exlibris { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 12%; box-sizing: border-box; color: var(--ink) }
.exlibris .orn { font-size: 30px; opacity: .55; margin-bottom: 18px }
.exlibris .el { font-variant: small-caps; letter-spacing: .32em; font-size: 15px; color: var(--meta) }
.exlibris .nm { font-style: italic; font-size: 34px; margin-top: 8px }
.exlibris .ru { width: 64px; height: 1px; background: currentColor; opacity: .3; margin: 26px 0 22px }
.exlibris .rf { font-variant: small-caps; letter-spacing: .2em; font-size: 13px; color: var(--meta) }
.exlibris .an { font-style: italic; font-size: 22px; line-height: 1.4; margin-top: 8px; max-width: 22em }
.exlibris .bg { font: 12px system-ui, sans-serif; color: var(--meta); margin-top: 22px }
` }))
