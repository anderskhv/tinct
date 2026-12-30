// Sets a book: justified lines chosen over the whole paragraph (least total stretch), hyphenated, cut into pages.
// All sizes are CSS pixels on the screen with the book at rest, so 22 here is 22 on the glass.
import { hyphenateSync } from '../vendor/hyphen-en-us.min.js'

const FACE = '"Tinct Garamond"'
const ruler = document.createElement('canvas').getContext('2d')
const REF = 100
const widths = new Map()
const width = (s) => {
  let w = widths.get(s)
  if (w === undefined) { ruler.font = `${REF}px ${FACE}`; widths.set(s, (w = ruler.measureText(s).width / REF)) }
  return w
}
const parts = new Map()
const split = (w) => {
  let p = parts.get(w)
  if (!p) {
    p = w.length > 5 && /^[^\p{L}]*\p{L}[\p{L}'’]+[^\p{L}]*$/u.test(w) ? hyphenateSync(w).split('\u00ad') : [w]
    parts.set(w, p)
  }
  return p
}

/** The best places to break a paragraph into lines `measure` ems wide; `indent` for the first. */
function breakLines(words, measure, indent) {
  const space = width(' ')
  // break points: { w: width up to here, next: width where the next line starts, sp: spaces up to here, hy }
  const B = [{ w: 0, next: 0, sp: 0, hy: 0, word: 0, part: 0 }]
  let x = 0, sp = 0
  words.forEach((word, i) => {
    const p = split(word)
    let run = ''
    p.forEach((s, k) => {
      run += s
      if (k < p.length - 1) { const at = x + width(run); B.push({ w: at + width('-'), next: at, sp, hy: 1, word: i, part: k + 1 }) }
    })
    x += width(word)
    B.push({ w: x, next: x + space, sp, nsp: sp + 1, hy: 0, word: i + 1, part: 0 })
    x += space; sp++
  })
  const n = B.length, cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1)
  cost[0] = 0
  for (let a = 0; a < n - 1; a++) {
    if (cost[a] === Infinity) continue
    const A = B[a], start = A.next, room = measure - (a ? 0 : indent), sp0 = A.nsp ?? A.sp
    for (let b = a + 1; b < n; b++) {
      const E = B[b], w = E.w - start, gaps = E.sp - sp0, slack = room - w
      if (slack < -gaps * space * 0.22 && b > a + 1) break
      let c
      if (b === n - 1) c = slack < 0 ? 4 : 0
      else { const r = gaps ? slack / (gaps * space) : slack * 20; c = (r < 0 ? 3 * -r : r) ** 2 * 3 + 0.05 }
      if (E.hy) c += 0.5 + (A.hy ? 1.2 : 0)
      if (cost[a] + c < cost[b]) { cost[b] = cost[a] + c; from[b] = a }
    }
  }
  const cuts = []
  for (let b = n - 1; b > 0; b = from[b]) cuts.unshift(b)
  let a = 0
  return cuts.map((b, li) => {
    const A = B[a], E = B[b], out = []
    for (let i = A.word; i < E.word + (E.hy ? 1 : 0); i++) {
      const p = split(words[i])
      const s = i === A.word && A.hy ? p.slice(A.part, E.hy && i === E.word ? E.part : undefined).join('') : i === E.word && E.hy ? p.slice(0, E.part).join('') : words[i]
      out.push({ s: i === E.word && E.hy ? s + '-' : s, i })
    }
    a = b
    return { out, last: b === n - 1, first: li === 0 }
  })
}

/** book: [{ t, p: [text] }] -> { pages, words }. Every word has a number, so your place survives any change of size. */
export function setBook(book, { w, h, size, title }) {
  const lead = Math.round(size * 1.46), m = margins(w, h)
  const measure = w - m.inner - m.outer
  const room = Math.floor((h - m.top - m.bottom) / lead)
  const pages = [], paras = []
  let page, line, id = 0
  const fresh = (ch) => { page = { n: pages.length, ch, lines: [], first: id }; pages.push(page); line = 0 }
  pages.push({ n: 0, title, lines: [], first: 0 }, { n: 1, blank: true, lines: [], first: 0 })
  book.forEach((c, ci) => {
    fresh(ci); page.head = c.t; line = 3
    c.p.forEach((text, pi) => {
      const words = text.split(/\s+/).filter(Boolean)
      paras.push({ ci, pi, from: id, to: id + words.length - 1 })
      const lines = breakLines(words, measure / size, pi ? 1.1 : 0)
      lines.forEach((l, k) => {
        if (line >= room) fresh(ci)
        // no last line alone at the head of a page
        else if (k === lines.length - 2 && line === room - 1 && lines.length > 2 && room > 8) fresh(ci)
        const ws = l.out.map((o) => ({ s: o.s, id: id + o.i, w: width(o.s) * size }))
        const x0 = l.first && pi ? 1.1 * size : 0
        const sum = ws.reduce((a, b) => a + b.w, 0)
        const gap = l.last || ws.length < 2 ? Math.min(width(' ') * size, (measure - x0 - sum) / Math.max(1, ws.length - 1)) : (measure - x0 - sum) / (ws.length - 1)
        let x = x0
        for (const o of ws) { o.x = x; x += o.w + gap }
        if (!page.lines.length) page.first = ws[0].id
        page.lines.push({ y: line * lead, ws })
        line++
      })
      id += words.length
    })
  })
  if (pages.length % 2) pages.push({ n: pages.length, blank: true, lines: [], first: id })
  return { pages, paras, size, lead, w, h, m, book }
}

export function margins(w, h) {
  const k = w < 460 ? 0.074 : 0.09
  return { inner: w * (w < 460 ? 0.088 : 0.098), outer: w * k, top: Math.max(26, h * 0.075), bottom: Math.max(40, h * 0.085) }
}

const INKS = { yellow: 'rgba(250,214,74,.62)', chosen: 'rgba(222,186,110,.42)', note: 'rgba(126,178,196,.34)' }
export const leftOf = (set, page) => (page.n % 2 === 0 ? set.m.inner : set.m.outer)
export const baseOf = (set) => set.m.top + set.lead * 0.72
/** Where a note's number stands: in the outer margin, level with the first line it is about. */
export function numberAt(set, page, mk) {
  const l = page.lines?.find((q) => q.ws.some((o) => o.id === mk.a)); if (!l) return null
  return { x: page.n % 2 === 0 ? set.w - set.m.outer * 0.46 : set.m.outer * 0.46, y: baseOf(set) + l.y - set.size * 0.27, r: Math.min(set.size * 0.56, set.m.outer * 0.36) }
}
/** Draw a page at `k` device pixels to the CSS pixel. The paper itself is the shader's; here it is only ink. */
export function paintPage(cv, set, page, k, marks = []) {
  const { w, h, size, lead, m } = set
  cv.width = Math.round(w * k); cv.height = Math.round(h * k)
  const x = cv.getContext('2d', { alpha: false })
  x.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0)
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h)
  if (!page || page.blank) return
  const INK = '#17130f'
  x.fillStyle = INK; x.textBaseline = 'alphabetic'
  const recto = page.n % 2 === 0, left = recto ? m.inner : m.outer, wide = w - m.inner - m.outer
  if (page.title) {
    x.textAlign = 'center'
    const cx = left + wide / 2, S = Math.min(w * 0.115, 70)
    x.font = `${S}px ${FACE}`; x.fillText(page.title[0], cx, h * 0.34)
    x.font = `italic ${S * 0.42}px ${FACE}`; x.fillText(page.title[1], cx, h * 0.34 + S * 1.05)
    x.fillRect(cx - S * 0.5, h * 0.34 + S * 1.75, S, 0.8)
    x.font = `italic ${S * 0.3}px ${FACE}`; x.fillText(page.title[2], cx, h * 0.34 + S * 2.5)
    return
  }
  const base = m.top + lead * 0.72
  for (const mk of marks) {
    x.fillStyle = INKS[mk.ink] || INKS.yellow
    for (const l of page.lines) {
      const on = l.ws.filter((o) => o.id >= mk.a && o.id <= mk.b)
      if (!on.length) continue
      const a = left + on[0].x - size * 0.12, b = left + on.at(-1).x + on.at(-1).w + size * 0.12, y = base + l.y
      // a felt tip: the stroke wavers, and is a touch darker where it stops
      const j = (n) => (Math.sin(n * 12.9898 + on[0].id) * 43758.5453 % 1) * size * 0.05
      x.beginPath(); x.moveTo(a + j(1), y - size * 0.74 + j(2)); x.lineTo(b + j(3), y - size * 0.78 + j(4)); x.lineTo(b - size * 0.1 + j(5), y + size * 0.27 + j(6)); x.lineTo(a - size * 0.06 + j(7), y + size * 0.3 + j(8)); x.closePath(); x.fill()
    }
  }
  x.fillStyle = INK
  if (page.head) { x.textAlign = 'center'; x.font = `${size * 1.36}px ${FACE}`; x.fillText(page.head + '.', left + wide / 2, base + lead * 0.55) }
  x.textAlign = 'left'; x.font = `${size}px ${FACE}`
  for (const l of page.lines) for (const o of l.ws) x.fillText(o.s, left + o.x, base + l.y)
  x.textAlign = 'center'
  for (const mk of marks) {
    const at = mk.no && numberAt(set, page, mk); if (!at) continue
    x.fillStyle = x.strokeStyle = '#123a4b'; x.lineWidth = 1.5; x.beginPath(); x.arc(at.x, at.y, at.r, 0, 7); x.stroke()
    x.font = `${at.r * 1.35}px ${FACE}`; x.fillText(String(mk.no), at.x, at.y + at.r * 0.42)
  }
  x.fillStyle = INK
  x.globalAlpha = 0.72; x.font = `${Math.max(12, size * 0.6)}px ${FACE}`
  x.fillText(String(page.n - 1), left + wide / 2, h - m.bottom * 0.42); x.globalAlpha = 1
}

/** The word at (px, py) of a page, or null in the margins. near: take the closest one. */
export function wordAt(set, page, px, py, near = false) {
  if (!page?.lines.length) return null
  const { m, lead } = set, left = page.n % 2 === 0 ? m.inner : m.outer
  let best = null, bd = 1e9
  for (const l of page.lines) { const d = Math.abs(py - (m.top + l.y + lead * 0.5)); if (d < bd) { bd = d; best = l } }
  if (!near && bd > lead * 0.75) return null
  const X = px - left
  if (!near && (X < -4 || X > set.w - m.inner - m.outer + 4)) return null
  let w = best.ws[0]
  for (const o of best.ws) if (X >= o.x - 2) w = o
  if (!near && X > w.x + w.w + set.size * 1.5) return null
  return w.id
}
