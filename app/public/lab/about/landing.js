// Tinct landing, 23 Dec 2026. One smoothed scroll value drives every scene; nothing plays on its own except the rooms' videos.
// The book is the product's own: photographed plate (book-plate.js) and drawn leather covers (leather-book.js).
import { loadPlate, drawBook } from './assets/book-plate.js?v=20261226'
import { drawCover, leatherGrain, leatherOf } from './assets/leather-book.js?v=20261226'
import { FIRST } from './first-pages.js?v=20261226'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t
const seg = (t, a, b) => clamp((t - a) / (b - a)), io = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, out = (t) => 1 - (1 - t) ** 3, sine = (t) => .5 - Math.cos(Math.PI * t) / 2
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
// Only the side of a board or leaf that faces the reader is drawn: WebKit does not reliably hide the other one.
const facing = (front, back, turned) => { front.style.visibility = turned ? 'hidden' : ''; back.style.visibility = turned ? '' : 'hidden' }
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
const words = (t) => t.split(' ').map((w) => `<span>${w} </span>`).join('')
const DPR = Math.min(2, devicePixelRatio || 1), PAPER = '#fdfcf8'

/* ---------- Text: Meditations, Book 2, both editions as Tinct ships them ---------- */
const HL = { o: 'All these things happen to them by reason of their ignorance of what is good and evil.', m: 'They are like this because they do not know what is good and what is bad.' }
const ORIG = ['1. Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. ' + HL.o + ' But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me; not [only] of the same blood or seed, but that it participates in [the same] intelligence and [the same] portion of the divinity, I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him. For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another, then, is contrary to nature; and it is acting against one another to be vexed and to turn away.',
 "2. Whatever this is that I am, it is a little flesh and breath, and the ruling part. Throw away thy books; no longer distract thyself: it is not allowed; but as if thou wast now dying, despise the flesh; it is blood and bones and network, a contexture of nerves, veins, and arteries. See the breath also, what kind of a thing it is; air, and not always the same, but every moment sent out and again sucked in. The third, then, is the ruling part; consider thus: Thou art an old man; no longer let this be a slave, no longer be pulled by the strings like a puppet to unsocial movements, no longer be either dissatisfied with thy present lot, or shrink from the future.",
 "3. All that is from the gods is full of providence. That which is from fortune is not separated from nature or without an interweaving and involution with the things which are ordered by providence. From thence all things flow; and there is besides necessity, and that which is for the advantage of the whole universe, of which thou art a part. But that is good for every part of nature which the nature of the whole brings, and what serves to maintain this nature. Now the universe is preserved, as by the changes of the elements so by the changes of things compounded of the elements. Let these principles be enough for thee; let them always be fixed opinions. But cast away the thirst after books, that thou mayest not die murmuring, but cheerfully, truly, and from thy heart thankful to the gods.",
 "4. Remember how long thou hast been putting off these things, and how often thou hast received an opportunity from the gods, and yet dost not use it. Thou must now at last perceive of what universe thou art a part, and of what administrator of the universe thy existence is an efflux, and that a limit of time is fixed for thee, which if thou dost not use for clearing away the clouds from thy mind, it will go and thou wilt go, and it will never return.",
 "5. Every moment think steadily as a Roman and a man to do what thou hast in hand with perfect and simple dignity, and feeling of affection, and freedom, and justice, and to give thyself relief from all other thoughts. And thou wilt give thyself relief if thou doest every act of thy life as if it were the last, laying aside all carelessness and passionate aversion from the commands of reason, and all hypocrisy, and self-love, and discontent with the portion which has been given to thee. Thou seest how few the things are, the which if a man lays hold of, he is able to live a life which flows in quiet, and is like the existence of the gods; for the gods on their part will require nothing more from him who observes these things."]
const MOD = ['1. Begin each morning by telling yourself: today I shall meet people who are meddling, ungrateful, arrogant, deceitful, envious, and careless of others. ' + HL.m + ' But I have seen what the good is, and that it is noble; and what the bad is, and that it is shameful. And I have seen what the wrongdoer himself is: he is my kin—not only because we share the same blood or seed, but because we share the same intelligence and the same portion of the divine. So none of them can harm me, since none of them can drag me into anything shameful. Nor can I be angry with my kinsman or hate him. For we were made to work together, like feet, like hands, like eyelids, like the upper and lower rows of teeth. To work against one another, then, is against nature; and to resent someone and turn away from him is to work against him.',
 '2. Whatever this is that I am, it is a little flesh, a little breath, and the ruling faculty—the reasoning mind that governs the rest of me. Throw away your books; stop letting yourself be distracted; that is no longer allowed. Instead, as though you were already dying, think nothing of the flesh: it is blood and bones and a network, a woven tangle of nerves, veins and arteries.']
const ANS1 = 'Marcus rehearses the day before it starts. He names the people who will irritate him, then reminds himself they act out of ignorance, not malice.'
const Q = 'Is he saying people only do bad things out of ignorance? Doesn’t that let them off the hook?'
const ANS2 = 'It’s Socrates’ old claim, and probably the weakest link in Stoicism. Marcus doesn’t excuse the act, but he refuses to believe anyone knowingly chooses evil. Augustine and Dostoevsky later push back hard on this.'
const mark = (t, s, on) => t.replace(s, s.split(' ').map((w) => `<span class="hl${on ? ' on' : ''}">${w} </span>`).join(''))
const page = (cls, ps, hl, { head, ed, no, on }) => `<div class="pg ${cls}"><div class="in thru" aria-hidden="true">${(ps === ORIG ? MOD : ORIG).map((p) => `<p>${p}</p>`).join('')}</div>${ed ? `<div class="ed">${ed}</div>` : ''}<div class="in">${head ? `<h3>${head}</h3>` : ''}${ps.map((p, i) => `<p>${i ? p : mark(p, hl, on)}</p>`).join('')}</div><div class="no">${no}</div></div>`
const head = 'Book 2.<small>Primer &nbsp;·&nbsp; Summary</small>'
// Phone: the chapter opens on the one page in view. Desktop: it opens on the left and runs on across the gutter, as in the reader.
const R1 = (on) => page('r', ORIG, HL.o, { head, no: 14, on })
const OPEN = page('l', ORIG, HL.o, { head, no: 14 }).replace('</div><div class="no">', '</div><i class="mk">1</i><div class="no">')
const CONT = page('r run', ORIG, HL.o, { head, no: 15 })
const L2 = page('l', ORIG, HL.o, { ed: 'Original', no: 14, on: true })
const R2 = page('r', MOD, HL.m, { ed: 'Modern English · AI', no: 15, on: true })
const L1 = `<div class="pg l"><div class="title-pg"><small>Marcus Aurelius</small><b>Meditations</b><i>translated by George Long, 1862</i></div></div>`

$('#a1').innerHTML = words(ANS1); $('#q').textContent = Q; $('#a2').innerHTML = words(ANS2)
const a1 = $$('#a1 span'), a2 = $$('#a2 span')

/* ---------- The book on the stage ---------- */
const book = $('#book'), hinge = $('#hinge'), leaf = $('#leaf'), front = $('#leafFront'), back = $('#leafBack'), fore = $('#fore'), cast = $('#cast')
const pill = $('#pill'), dock = $('#dock'), caps = $$('[data-cap]'), root = document.documentElement
let G = {}, plate, grain, tile, strips = [], hls = [], pillAt = { x: 0, y: 0 }, ready = false
const art = {}
function geometry() {
  const st = $('.stage'), vw = st.clientWidth, vh = st.clientHeight, phone = vw < 900, low = phone && vh < 480, tab = phone && !low && vw >= 600, sheet = phone && !tab && !low
  let W, H, top, DW, DH, capY
  // a phone on its side (`low`): one page across the screen, its first lines and the passage in view, the card beside the passage
  if (low) { top = 86; H = vh - top - 10; W = 2 * Math.min(vw - 16, 660); DW = 320; DH = vh; capY = 50 }
  else if (phone) { top = tab ? 168 : 142; H = vh - top - (tab ? 44 : 26); W = 2 * Math.min(vw - 16, tab ? H * .74 : 1e4); DW = tab ? 340 : vw; DH = Math.max(vh * .44, Math.min(300, vh * .56)); capY = tab ? 92 : 72 }
  else { H = clamp(vh - 212, 360, 900); W = Math.min(H * 1.6, vw - 96); H = Math.min(H, W / 1.32); DW = clamp(W * .285, 280, 400); DH = 0; const free = vh - 72 - H; capY = 72 + free * .13; top = 72 + free * .68 }
  const ov = { l: .0224 * H, r: .0247 * H, t: .0067 * H, b: .0135 * H }
  // the closed book stands under the words on a phone, beside them on a phone on its side
  const copy = $('#heroCopy'), foot = low ? vh * .88 : phone ? vh - 78 : vh * .82, hb = low ? vh * .6 : phone ? clamp(foot - copy.offsetTop - copy.offsetHeight - 18, 120, vh * .35) : vh * .52
  G = { vw, vh, phone, low, tab, sheet, W, H, top, DW, DH, capY, ov, s0: hb / (H + ov.t + ov.b),
    A: { x: low ? vw * .8 : phone ? vw * .5 : vw * .735, y: foot - hb / 2 }, B: { x: phone ? vw / 2 : vw / 2 + W / 4, y: top + H / 2 } }
  const fs = low ? 16.5 : tab ? clamp(W * .0168, 18, 27) : phone ? 17.5 : clamp(W * .0172, 13, 24), pw = W / 2
  for (const [k, v] of Object.entries({ W, H, DW, DH, capY, fs })) root.style.setProperty('--' + k, v)
  // whole lines only: the foot margin takes up what is left of the last line
  const pt = low ? 24 : sheet ? 40 : H * .1, foot0 = low ? 8 : sheet ? 40 : H * .095, lh = Math.round(fs * 1.5), rows = Math.floor((H - pt - foot0) / lh); G.rows = rows; G.lh = lh
  root.style.setProperty('--lh', lh + 'px'); root.style.setProperty('--pt', pt + 'px'); root.style.setProperty('--pb', H - pt - rows * lh - 1 + 'px')
  root.style.setProperty('--pw', pw + 'px'); root.classList.toggle('low', low); root.classList.toggle('docked', sheet)
}
function sliceCanvas(src, x, w, h) { const c = document.createElement('canvas'); c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); c.getContext('2d').drawImage(src, -Math.round(x * DPR), 0); return c }
function platePair(W, H, leather, progress) {
  const PAD = 34, c = document.createElement('canvas'); Object.assign(c.style, { position: 'absolute', visibility: 'hidden', width: W + 2 * PAD + 'px', height: H + 2 * PAD + 'px' }); document.body.append(c)
  drawBook(c, plate, { pageBox: { x: PAD, y: PAD, w: W, h: H }, paper: PAPER, coverTop: leather.top, coverBottom: leather.bottom, progress, shadow: 0, dpr: DPR })
  const x = c.getContext('2d'), p = x.createPattern(tile, 'repeat'); p.setTransform(new DOMMatrix().scale(512 / tile.width * DPR))
  const shape = document.createElement('canvas'); shape.width = c.width; shape.height = c.height; shape.getContext('2d').drawImage(c, 0, 0)
  x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = 1; x.fillStyle = p; x.fillRect(0, 0, c.width, c.height)
  // lamplight: warm and full over the head of the spread, falling off to the outer corners
  const g = x.createRadialGradient(c.width * .52, -c.height * .1, 0, c.width * .52, -c.height * .1, Math.hypot(c.width * .56, c.height * 1.1)); g.addColorStop(0, '#fffaf0'); g.addColorStop(.55, '#f8f0e0'); g.addColorStop(1, '#dccfb8'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'destination-in'; x.drawImage(shape, 0, 0); x.restore()
  c.remove(); return { c, PAD }
}
const blobUrl = (c) => new Promise((ok) => c.toBlob((b) => ok(URL.createObjectURL(b)), 'image/webp', .92))
let urls = []
async function build() {
  geometry(); const { W, H, ov, phone } = G, pw = W / 2, lea = leatherOf('meditations')
  const { c, PAD } = platePair(W, H, lea, .12), full = W + 2 * PAD, hh = H + 2 * PAD
  const Lc = sliceCanvas(c, 0, PAD + pw, hh), Rc = sliceCanvas(c, PAD + pw, pw + PAD, hh)
  for (const k of [Lc, Rc]) Object.assign(k.style, { width: pw + PAD + 'px', height: hh + 'px', position: 'absolute', top: -PAD + 'px', left: 0 })
  const edge = G.tab ? pw * .1 : 24, padL = phone ? edge - 4 : pw * .105, padIn = phone ? edge : pw * .115
  root.style.setProperty('--pl', padL + 'px'); root.style.setProperty('--pr', padIn + 'px')
  const right = $('#right'), left = $('#left')
  right.innerHTML = R2; right.prepend(Rc); left.innerHTML = phone ? L1 : OPEN; left.prepend(Lc)
  Object.assign(right.style, { width: pw + PAD + 'px', height: H + 'px' }); Object.assign(left.style, { width: pw + PAD + 'px', height: H + 'px', left: 0, top: 0 })
  // leaf: the page area alone, cut from the plate so it lies invisibly on the page beneath
  const N = phone ? 14 : 20, sw = Math.floor((pw - Math.max(10, H * .02)) / N), LW = N * sw, cutR = sliceCanvas(c, PAD + pw, LW, hh), cutL = sliceCanvas(c, PAD + pw - LW, LW, hh)
  const [uR, uL] = await Promise.all([blobUrl(cutR), blobUrl(cutL)]); urls.forEach(URL.revokeObjectURL); urls = [uR, uL]
  const e = H * .009, bg = (u, x) => `background:url(${u}) ${x}px ${-PAD}px/${LW}px ${hh}px no-repeat`
  const clipT = `clip-path:inset(${e}px 0 ${e}px 0)`
  front.innerHTML = phone ? R1(false) : CONT; front.style.cssText = `left:50%;top:0;width:${LW}px;height:${H}px;${bg(uR, 0)};${clipT}`
  back.innerHTML = L2; back.style.cssText = `left:${pw - LW}px;top:0;width:${LW}px;height:${H}px;${bg(uL, 0)};${clipT}`
  leaf.innerHTML = ''; strips = []; let host = leaf
  Object.assign(leaf.style, { width: LW + 'px', height: H + 'px' })
  for (let k = 0; k < N; k++) {
    const OV = .8, s = el('div', 'strip'); Object.assign(s.style, { width: sw + 'px', left: k ? sw + 'px' : 0 })
    const f = el('div', 'f', `<div style="position:absolute;top:0;left:${-k * sw}px;width:${LW}px;height:${H}px">${phone ? R1(true) : CONT}</div><i class="sh"></i>`), b = el('div', 'b', `<div style="position:absolute;top:0;left:${OV - (LW - (k + 1) * sw)}px;width:${LW}px;height:${H}px">${L2}</div><i class="sh"></i>`)
    f.style.cssText = bg(uR, -k * sw) + ';' + clipT; b.style.cssText = bg(uL, OV - (LW - (k + 1) * sw)) + ';' + clipT
    s.append(f, b); host.append(s); host = s; strips.push({ s, f: f.lastChild, b: b.lastChild })
  }
  // page boxes: a right page starts at the spine, a left page ends at it
  $$('.pg.r', book).forEach((p) => { p.style.cssText = `left:0;width:${pw}px;height:${H}px;--pl:${padIn}px;--pr:${phone ? edge : padL + 12}px` })
  $$('.pg.l', book).forEach((p) => { const inLeaf = p.closest('.leaf,.leaf-back'); p.style.cssText = `left:${inLeaf ? LW - pw : PAD}px;width:${pw}px;height:${H}px;--pl:${phone ? edge : padL + 12}px;--pr:${padIn}px` })
  // cover
  const cw = pw + ov.r, ch = H + ov.t + ov.b, cc = $('#coverArt'); cc.width = cw * DPR; cc.height = ch * DPR; Object.assign(cc.style, { width: cw + 'px', height: ch + 'px', position: 'absolute', top: -ov.t + 'px', left: 0 })
  const x = cc.getContext('2d'); x.scale(DPR, DPR); const aw = G.low ? ch * .72 : cw; G.q = aw / cw; x.scale(1 / G.q, 1); drawCover(x, aw, ch, { art: art.meditations, colours: lea, leather: grain }); $('.face.front').style.cssText = `width:${cw}px;height:${H}px;left:0;top:0`
  const T = pw * .1; Object.assign(fore.style, { width: T + 'px', height: ch + 'px', left: pw + cw + 'px', top: -ov.t + 'px', transform: 'rotateY(90deg)' })
  Object.assign(cast.style, { width: cw * 1.25 + 'px', height: ch * .2 + 'px' })
  // the right page is the same run of text, moved up by the lines already on the left one
  $$('.run .in:not(.thru)', book).forEach((n) => { n.firstElementChild.style.marginTop = -G.rows * G.lh + 'px' })
  const src = phone ? front : left; hls = $$('.hl', src)
  // where the pill sits: under the passage, measured in the book's own coordinates
  const a = hls[0], z = hls[hls.length - 1]; let y = 0, n = z; let zx = z.offsetWidth * .5; while (n && n !== src) { y += n.offsetTop; zx += n.offsetLeft; n = n.offsetParent }
  pillAt = { x: phone ? pw + pw / 2 : pw / 2 + 6, y: y + z.offsetHeight + 10, tip: phone ? pw + zx : zx - PAD }
  const mk = $('.mk', left); if (mk) mk.style.top = y - G.lh + 'px'
  // the card's two heights: the explanation, then the argument under it
  dock.style.height = ''; $('#a1').style.marginTop = ''; const talk = $('.talk'), rest = dock.offsetHeight - talk.offsetHeight; G.c1 = rest + $('#a1').offsetHeight + 4; const all = rest + talk.scrollHeight + 2; G.c2 = G.sheet ? Math.min(all - $('#a1').offsetHeight, G.DH) : Math.min(all, G.vh - (G.B.y - H / 2) - pillAt.y - 18); G.over = all - G.c2
  pillAt.card = phone ? G.W - padIn + 12 - G.DW : clamp(pw - padIn + 12 - G.DW, 20, pw); dock.style.setProperty('--tip', clamp(pillAt.tip - pillAt.card, 24, G.DW - 30) + 'px')
  ready = true; last = {}; book.classList.add('here')
}

/* ---------- Timeline (units; the track is 11 units long) ---------- */
let peek = 0 // the waiting cover lifts a little now and then, so the page shows that it opens
const HOLDS = [0, 2.6, 5.3, 7.5, 10]
let last = {}
const count = (key, list, n) => { if (last[key] === n) return; last[key] = n; list.forEach((s, i) => s.classList.toggle('on', i < n)) }
function stage(p) {
  let t = p * 11; if (reduce) t = HOLDS.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a)
  const { vw, vh, phone, sheet, H, W, s0, A, B } = G, tall = lerp(G.c1, G.c2, io(seg(t, 5.5, 5.95)))
  const copy = seg(t, .15, .75), hc = $('#heroCopy'); hc.style.opacity = 1 - copy; hc.style.transform = `translateY(${-40 * copy}px)`; hc.style.visibility = copy >= 1 ? 'hidden' : ''
  // the camera goes to the book: room and book grow together, so the book stays on its table and opens where it stands
  const f = sine(seg(t, .15, 1.95)), x = lerp(A.x, B.x, f), y = lerp(A.y, B.y, f), s = lerp(s0, 1, f), k = s / s0
  // on a low screen the page is wider than a book's cover: the closed book has a cover's shape, and widens as it opens
  const wide = lerp(G.q || 1, 1, f)
  $('#heroScene').style.transform = `translate(${x - A.x * k}px,${y - A.y * k}px) scale(${k})`; $('#dim').style.opacity = sine(seg(t, .7, 2.1))
  const cue = $('#cue'), cu = 1 - seg(t, .04, .35); cue.style.opacity = cu; cue.style.visibility = cu ? '' : 'hidden'
  if (!ready) return
  const op = sine(seg(t, .8, 2.4)), ry = lerp(phone ? -14 : -15, 0, sine(seg(t, .2, 1.7)))
  const dockP = io(seg(t, 3.55, 4.05)) * (1 - io(seg(t, 7.55, 8.05)))
  book.style.transform = `translate3d(${x - W * .75}px,${y - H / 2}px,0) rotateY(${ry}deg) scale(${s * wide},${s})`
  hinge.style.transform = `translateZ(${lerp(3, 0, seg(op, .4, 1))}px) rotateY(${-180 * op - 17 * peek * (1 - seg(t, 0, .3))}deg)`
  facing($('.face.front'), $('#left'), 180 * op + 17 * peek * (1 - seg(t, 0, .3)) > 90 + ry)
  hinge.style.filter = ''; $('#coverArt').style.filter = `brightness(${1 - .55 * Math.sin(Math.PI * Math.min(op, .5))})`
  fore.style.opacity = (1 - seg(t, 1.0, 1.4)) * (1 - seg(peek, 0, .22))
  cast.style.opacity = 1 - seg(t, .9, 1.7); cast.style.transform = `translate(${x - cast.offsetWidth * .5}px,${y + H * s / 2 - cast.offsetHeight * .5}px) scale(${s * wide},${s})`
  // captions
  const c = [seg(t, 2.35, 2.7) * (1 - seg(t, 5.3, 5.5)), seg(t, 5.5, 5.75) * (1 - seg(t, 7.5, 7.7)), seg(t, 7.75, 8.05) * (1 - seg(t, 10.4, 10.7))]
  caps.forEach((h, i) => { h.style.opacity = c[i]; h.style.transform = `translateY(${(1 - out(c[i])) * 14}px)`; h.style.visibility = c[i] ? '' : 'hidden' })
  // passage, pill, answer
  count('hl', hls, Math.round(seg(t, 2.65, 3.15) * hls.length))
  const pl = seg(t, 3.12, 3.3) * (1 - seg(t, 3.6, 3.75)); pill.style.opacity = pl; pill.style.visibility = pl ? '' : 'hidden'; pill.classList.toggle('press', t > 3.42)
  const half = pill.offsetWidth / 2, px = clamp(x - W * .75 + pillAt.x, half + 8, vw - half - 8)
  pill.style.transform = `translate(${px - half}px,${y - H / 2 + pillAt.y + 8 * (1 - out(pl))}px)`
  dock.style.height = tall + 'px'; dock.style.opacity = sheet ? (dockP > 0 ? 1 : 0) : dockP; dock.style.visibility = dockP ? '' : 'hidden'
  dock.style.transform = sheet ? `translateY(${vh - tall * dockP}px)` : `translate(${x - W * .75 + pillAt.card}px,${y - H / 2 + pillAt.y + 4 + 10 * (1 - dockP)}px)`; $('.mk', book)?.style.setProperty('opacity', seg(t, 3.7, 4))
  count('a1', a1, Math.ceil(seg(t, 4, 5) * a1.length)); $('#q').classList.toggle('on', t > 5.75); count('a2', a2, Math.ceil(seg(t, 6.05, 7.2) * a2.length))
  if (sheet) { const lift = io(seg(t, 5.45, 5.8)); $('#a1').style.marginTop = `${-lift * ($('#a1').offsetHeight + 2)}px` } else $('#a1').style.marginTop = `${-G.over * io(seg(t, 6.3, 7))}px`
  // the page turns
  const u = seg(t, 8, 9.35), turning = u > 0 && u < 1
  front.style.visibility = u === 0 ? '' : 'hidden'; back.style.visibility = u === 1 ? '' : 'hidden'; leaf.style.visibility = turning ? '' : 'hidden'
  if (turning) {
    // the free edge leads and the spine follows; no strip ever leaves 0…180°, so the leaf never dips through a page
    const N = strips.length, LAG = .34; let ang = 0, was = 0
    strips.forEach(({ s, f, b }, k) => { const at = -180 * sine(clamp(u * (1 + LAG) - LAG * (1 - k / (N - 1)))), d = at - ang; ang = at; s.style.transform = `translateZ(${k ? 0 : 1.2}px) rotateY(${d}deg)`; facing(f.parentNode, b.parentNode, at < -90); const sh = Math.sin(clamp(-ang, 0, 180) * Math.PI / 180), g = (dir, m) => `linear-gradient(${dir}deg,rgba(18,13,6,${(m * was).toFixed(3)}),rgba(18,13,6,${(m * sh).toFixed(3)}))`
      f.style.background = g(90, .34); b.style.background = g(270, .26); was = sh })
  }
  hinge.style.visibility = ''
  $('#blackout').style.opacity = seg(t, 10.6, 11)
}

/* ---------- Rooms ---------- */
const ROOMS = [
  // three verses, one on screen at a time; the room goes dark with the reading and the sun comes up on the word "light"
  { id: 'bible', room: 'scene-bible', still: true, by: 'Genesis, King James Version', href: '/reader?book=bible&edition=kjv-en&chapter=1', light: 12.62, verses: [0, 3.2, 11.05],
    say: [['In the beginning God created the heaven and the earth.', .45, 2.95, 0], ['And the earth was without form, and void;', 3.44, 5.4, 1], ['and darkness was upon the face of the deep.', 5.58, 7.52, 1], ['And the Spirit of God moved upon the face of the waters.', 8.06, 10.8, 1], ['And God said,', 11.3, 12.07, 2], ['Let there be light:', 12.21, 12.96, 2], ['and there was light.', 13.34, 14.06, 2]] },
  { id: 'odyssey', room: 'scene-odyssey', by: 'The Odyssey, Homer', say: [['Tell me, O Muse,', .4, 1.49], ['of that ingenious hero', 1.78, 3.01], ['who travelled far and wide after he had sacked the famous town of Troy.', 3.24, 6.55]] },
  { id: 'pride-and-prejudice', room: 'scene-pride-and-prejudice', a: 'pride', by: 'Pride and Prejudice, Jane Austen', say: [['It is a truth universally acknowledged,', .43, 2.58], ['that a single man in possession of a good fortune', 3.02, 5.58], ['must be in want of a wife.', 5.91, 7.31]] },
  { id: 'crime-and-punishment', room: 'scene-crime-and-punishment', a: 'crime', by: 'Crime and Punishment, Fyodor Dostoevsky', say: [['On an exceptionally hot evening early in July', .43, 2.85], ['a young man came out of the garret in which he lodged in S. Place', 3.24, 7.45], ['and walked slowly, as though in hesitation,', 8.07, 9.33], ['towards K. bridge.', 9.68, 10.75]] },
  { id: 'the-prince', room: 'scene-the-prince', a: 'prince', by: 'The Prince, Niccolò Machiavelli', say: [['All states,', .42, 1.16], ['all powers,', 1.36, 2.11], ['that have held and hold rule over men', 2.46, 4.7], ['have been and are either republics or principalities.', 5.1, 7.32]] },
  { id: 'frankenstein', room: 'room', wide: 'room-wide-v2', a: 'frank', by: 'Frankenstein, Mary Shelley', say: [['It was on a dreary night of November that I beheld the accomplishment of my toils.', .41, 4.63]] },
]
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
const roomEls = ROOMS.map((r) => {
  const w = r.wide || r.room + '-wide', e = el('div', 'room', `<div class="scene"><picture><source media="(max-width:899px)" srcset="/lab/about/assets/rooms/${r.room}-phone.webp"><img loading="lazy" src="/lab/about/assets/rooms/${w}.webp" alt=""></picture><video ${r.still ? '' : `data-src="/lab/library_2/assets/scenes/${w}.mp4"`} muted loop playsinline preload="none" aria-hidden="true"></video><i class="shade"></i></div><div class="stand"><div class="sbook"><i class="sboard"></i><div class="spage" aria-hidden="true"><h3>${FIRST[r.id].h}</h3><div class="st">${FIRST[r.id].p.map((x) => `<p>${x}</p>`).join('')}</div></div><div class="shinge"><canvas></canvas><i class="sinner" style="--mar:url(${new URL(`./assets/covers/${r.id}-marble.webp`, import.meta.url)})"></i></div></div></div>
   <div class="room-copy"><blockquote></blockquote><cite>${r.by}</cite><div class="row"><button class="btn listen" type="button">${PLAY}<span>Listen</span></button><a class="btn ghost" href="${r.href || '/read/' + r.id}">Open the book</a></div></div>`)
  const spans = []; r.say.forEach(([t, a, b, v = 0]) => { const ws = t.split(' '), tot = ws.reduce((n, x) => n + x.length + 1, 0); let c = 0; ws.forEach((x) => { spans.push([x, a + (b - a) * c / tot, v]); c += x.length + 1 }) })
  const part = (v) => spans.filter((s) => s[2] === v).map(([x]) => `<span>${x} </span>`).join('')
  $('blockquote', e).innerHTML = r.verses ? r.verses.map((_, v) => `<div class="v${v ? '' : ' on'}">${part(v)}</div>`).join('') : part(0); if (r.verses) e.classList.add('verses')
  const lea = leatherOf(r.id); $('.stand', e).style.setProperty('--lt', lea.top); $('.stand', e).style.setProperty('--lb', lea.bottom); r.times = spans.map((s) => s[1]); r.spans = $$('blockquote span', e)
  $('.listen', e).onclick = () => toggle(r, e); $('#roomStage').append(e); return e
})
const audio = new Audio(); let now = null
const verse = (e, v) => $$('.v', e).forEach((x, i) => x.classList.toggle('on', i === v))
function stop() { if (!now) return; audio.pause(); now.e.classList.remove('playing', 'dark', 'light'); verse(now.e, 0); $('.listen', now.e).innerHTML = PLAY + '<span>Listen</span>'; now = null }
function toggle(r, e) {
  if (now?.r === r) return stop(); stop(); now = { r, e }; audio.src = `/lab/about/assets/audio/${r.a || r.id}.mp3`; r.spans.forEach((s) => s.classList.remove('said')); e.classList.add('playing'); $('.listen', e).innerHTML = PAUSE + '<span>Pause</span>'
  audio.play().catch(stop); const tick = () => { if (now?.r !== r) return; const at = audio.currentTime; r.spans.forEach((s, i) => s.classList.toggle('said', at >= r.times[i] - .06)); if (r.verses) { verse(e, r.verses.filter((x) => at >= x).length - 1); e.classList.toggle('dark', at < r.light); e.classList.toggle('light', at >= r.light) } requestAnimationFrame(tick) }; tick()
}
audio.onended = stop
// Scrolling picks the room; the change itself is one timed dissolve, so it never flashes past and never rests half way.
// The rooms are a stack: the next one fades in over the last, which stays lit beneath it. The books stand in the same place, so one cover becomes the next.
const room = { n: -1, v: 0, at: 0, open: 0, wait: 0 }, DISSOLVE = 1150
// Each book opens to its first page once its room has settled, and shuts before the next room comes.
// how far a section has risen into view, 0…1; its top edge melts into the dark until it is all the way up
const risen = (s) => { const e = $(s), k = clamp(1 - e.getBoundingClientRect().top / innerHeight); $('.stage', e).style.setProperty('--edge', 1 - seg(k, .7, 1)); return k }
function rooms(p, dt) {
  const head = .09, up = risen('#rooms'), h = $('#roomsH'), hp = seg(up, .3, .75) * (1 - seg(p, .065, .1)); h.style.opacity = hp; h.style.transform = `scale(${1 + .06 * seg(p, 0, .1)})`; h.style.visibility = hp ? '' : 'hidden'
  const q = clamp((p - head) / (1 - head)) * ROOMS.length, n = Math.min(ROOMS.length - 1, Math.floor(q))
  const fresh = room.n < 0, lit = p >= head
  if (fresh || reduce) { room.v = n; room.at = n; room.wait = 0; room.open = reduce ? 1 : 0 }
  if (room.v === n && lit) { if (room.at !== n) { room.at = n; room.open = 0 } room.wait += dt || 0; if (room.wait > 800) room.open = Math.min(1, room.open + (dt || 0) / 1500) }
  else { room.wait = 0; room.open = Math.max(0, room.open - (dt || 0) / 620) }
  if (!fresh && !reduce && room.open < .22) { const far = n - room.v, step = dt / DISSOLVE * Math.max(1, Math.abs(far)); room.v = Math.abs(far) <= step ? n : room.v + Math.sign(far) * step }
  // the first room is already there, dim, behind the heading
  const wake = seg(p, .06, .105), first = (.34 * sine(seg(up, .25, 1)) + .66 * sine(wake))
  roomEls.forEach((e, i) => {
    const d = room.v - i, o = d <= -1 || d >= 1 ? 0 : (d < 0 ? sine(1 + d) : 1) * (i ? 1 : first)
    e.style.visibility = o ? 'visible' : 'hidden'; e.style.opacity = o; e.style.zIndex = i + 1; e.style.pointerEvents = i === n ? '' : 'none'; if (!o) return
    const words = (d < 0 ? seg(d, -.4, 0) : 1 - seg(d, 0, .35)) * (i ? 1 : seg(wake, .4, 1)), c = $('.room-copy', e); c.style.opacity = words; c.style.visibility = words ? '' : 'hidden'
    const st = $('.stand', e), op = i === room.at ? io(room.open) : 0; st.style.opacity = i ? '' : wake; st.style.setProperty('--op', op); $('.shinge', e).style.transform = `rotateY(${-146 * op}deg)`; facing($('.shinge canvas', e), $('.sinner', e), 146 * op > 90); $('.spage', e).style.visibility = op ? '' : 'hidden'
    const k = clamp((q - i + .5) / 2); $('.scene', e).style.transform = `scale(${reduce ? 1.03 : 1.03 + .08 * k})`
  })
  if (now && roomEls.indexOf(now.e) !== n) stop()
  const seen = Math.floor(room.v) + '-' + Math.ceil(room.v) + '-' + n
  if (seen !== room.seen || room.n < 0) { room.seen = seen; roomEls.forEach((e, i) => { const v = $('video', e); if (i === n || Math.abs(room.v - i) < 1) video(v, true); else { v.pause(); if (i === n + 1) video(v, false) } }) }
  room.n = n
  return room.v !== n || (lit ? room.open < 1 : room.open > 0)
}
/* ---------- Binding your own ---------- */
function own(p) {
  $('#own .scene').style.opacity = .12 + .88 * sine(risen('#own')) // comes up out of the dark the last room ends in
  if (reduce) p = p > .4 ? 1 : 0
  const a = sine(seg(p, .05, .4)), b = sine(seg(p, .32, .5)), c = sine(seg(p, .45, .86))
  $('#bind').style.transform = `translateY(${lerp(-16, 0, a)}px) rotateX(${lerp(24, 0, a)}deg) rotateZ(${lerp(-9, 0, a)}deg) scale(${lerp(.94, 1, a)}) rotateY(${lerp(0, -10, sine(seg(p, .7, 1)))}deg)`
  $('#bindBack').style.opacity = b; $('#bhinge').style.opacity = seg(p, .4, .48); $('#bhinge').style.visibility = p > .4 ? '' : 'hidden'; $('#bhinge').style.transform = `translateZ(2px) rotateY(${-118 * (1 - c)}deg)`; if (p > .4) facing($('.bf'), $('.bb'), 118 * (1 - c) > 90); else $('.bf').style.visibility = $('.bb').style.visibility = 'hidden'
}
/* ---------- Shelf ---------- */
const SHELF = [['bible', 'hamlet', 'jane-eyre', 'moby-dick', 'the-republic', 'divine-comedy', 'don-quixote', 'paradise-lost', 'anna-karenina', 'brothers-karamazov', 'macbeth', 'walden', 'leviathan'], ['the-aeneid', 'confessions', 'beowulf', 'candide', 'middlemarch', 'wuthering-heights', 'symposium', 'the-histories', 'great-expectations', 'iliad', 'king-lear', 'on-liberty', 'heart-of-darkness']]
const title = (id) => id.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
function paint(cv, id, a) { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * DPR; cv.height = h * DPR; const x = cv.getContext('2d'); x.scale(DPR, DPR); drawCover(x, w, h, { art: a, colours: leatherOf(id), leather: grain }) }
const rows = $$('.shelf-row'); rows.forEach((r, i) => SHELF[i].forEach((id) => { const a = el('a', '', '<canvas></canvas>'); a.href = `/read/${id}`; a.setAttribute('aria-label', title(id)); a.dataset.id = id; r.append(a) }))
function shelf() { const r = $('#shelf').getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight + r.height)); rows.forEach((row, i) => { const over = row.scrollWidth - innerWidth; row.style.transform = `translateX(${-over * (i ? .72 - .5 * (reduce ? .5 : p) : .12 + .5 * (reduce ? .5 : p))}px)` }) }
function ledger() {
  const box = $('#ledger'), cv = $('#ledgerPlate'); if (innerWidth < 900) return
  const W = box.clientWidth, H = box.clientHeight, { c, PAD } = platePair(W, H, leatherOf('hamlet'), .5); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); Object.assign(cv.style, { left: -PAD + 'px', top: -PAD + 'px', width: W + 2 * PAD + 'px', height: H + 2 * PAD + 'px', filter: 'drop-shadow(0 26px 30px rgba(0,0,0,.55))' })
}
/* ---------- Video, scroll loop ---------- */
function video(v, play) { if (!v.dataset.src || reduce || innerWidth < 900 || navigator.connection?.saveData) return; if (!v.src) { v.src = v.dataset.src; v.onplaying = () => v.classList.add('on'); v.preload = 'auto' } if (play) v.play().catch(() => {}) }
new IntersectionObserver((es) => es.forEach((e) => { const v = $('video', e.target); e.isIntersecting ? video(v, true) : v.pause() })).observe($('.last'))
const tracks = [['#hero', stage], ['#rooms', rooms], ['#own', own]].map(([s, fn]) => ({ e: $(s), fn, v: null }))
let alive = false, before = 0
const kick = () => { if (!alive) { alive = true; before = performance.now(); requestAnimationFrame(frame) } }
function frame(clock) {
  let moving = false; const dt = clamp(clock - before, 1, 80), ease = 1 - Math.exp(-dt / 115); before = clock
  for (const t of tracks) {
    const r = t.e.getBoundingClientRect(), goal = clamp(-r.top / (r.height - innerHeight)), near = r.top < innerHeight && r.bottom > 0
    if (t.v == null || reduce || !near) t.v = goal; else t.v += (goal - t.v) * ease
    if (Math.abs(goal - t.v) < .00012) t.v = goal; else moving = true
    if (near || !t.done) { if (t.fn(t.v, dt) === true) moving = true; t.done = !near }
    if (t.fn === stage && !document.hidden) { const v = $('#heroScene video'); near && t.v < .3 ? v.paused && video(v, true) : v.pause() }
    if (t.fn === rooms && !near) { stop(); if (room.n >= 0) { roomEls.forEach((e) => $('video', e).pause()); room.n = -1 } }
  }
  shelf(); alive = moving; if (moving) requestAnimationFrame(frame)
}
addEventListener('scroll', kick, { passive: true })
$('#cue').onclick = () => { const e = $('#hero'); scrollTo({ top: (e.offsetHeight - innerHeight) * HOLDS[1] / 11, behavior: reduce ? 'instant' : 'smooth' }) }
if (!reduce) setInterval(() => {
  if (scrollY > 4 || document.hidden || !ready) return
  const t0 = performance.now(), lift = (n) => { const k = clamp((n - t0) / 1700); peek = scrollY > 4 ? peek * .85 : Math.sin(Math.PI * io(k)); if (!alive) stage(tracks[0].v); if (k < 1 || peek > .01) requestAnimationFrame(lift); else { peek = 0; if (!alive) stage(tracks[0].v) } }
  requestAnimationFrame(lift)
}, 5000)
let rt, rw = innerWidth, rh = innerHeight
addEventListener('resize', () => { if (innerWidth === rw && Math.abs(innerHeight - rh) < 120) return; clearTimeout(rt); rt = setTimeout(async () => { rw = innerWidth; rh = innerHeight; if (!plate) return; await build(); drawAll(); kick() }, 160) })
function drawAll() { ROOMS.forEach((r, i) => art[r.id] && paint($('.stand canvas', roomEls[i]), r.id, art[r.id])); $$('.shelf-row a').forEach((a) => art[a.dataset.id] && paint($('canvas', a), a.dataset.id, art[a.dataset.id])); ledger() }
/* ---------- Menu (phones) ---------- */
const menuBtn = $('#menuBtn'), menu = $('#menu')
const setMenu = (on) => { menu.classList.toggle('on', on); menu.inert = !on; menuBtn.setAttribute('aria-expanded', on); menuBtn.setAttribute('aria-label', on ? 'Close menu' : 'Menu'); root.classList.toggle('menu-on', on) }
menuBtn.onclick = () => setMenu(!menu.classList.contains('on'))
menu.onclick = (e) => { if (e.target.closest('a')) setMenu(false) }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('on')) { setMenu(false); menuBtn.focus() } })
matchMedia('(min-width:760px)').addEventListener('change', () => setMenu(false))
geometry(); kick();
// A visitor who leaves mid-load, or a weak line, ends these requests: try again, then leave the words as they are.
const loadBook = () => Promise.all([loadPlate(new URL('/lab/about/assets/', location.href)), leatherGrain(), img('/lab/about/assets/paper-grain-white.webp'), img('/lab/about/assets/covers/meditations.webp'), document.fonts.load('17px "EB Garamond"'), document.fonts.load('italic 17px "EB Garamond"')])
let got = null
for (let n = 0; !got && n < 3; n++) { if (n) await new Promise((ok) => setTimeout(ok, n * 1500)); got = await loadBook().catch(() => null) }
if (got) { [plate, grain, tile, art.meditations] = got; await build(); kick(); ledger() }
const load = async (id, cv) => { const cover = await img(`/lab/about/assets/covers/${id}.webp`).catch(() => null); if (cover) { art[id] = cover; paint(cv, id, cover) } }
const lazy = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; lazy.unobserve(e.target); e.target.id === 'rooms' ? ROOMS.forEach((r, i) => load(r.id, $('.stand canvas', roomEls[i]))) : $$('.shelf-row a').forEach((a) => load(a.dataset.id, $('canvas', a))) }), { rootMargin: '150% 0px' })
if (got) { lazy.observe($('#rooms')); lazy.observe($('#shelf')) }
