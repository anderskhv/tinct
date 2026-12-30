// What Tinct already does, standing on the 3D page. The words here are real elements, laid over the printed ones with the
// camera's own view (book.glass). They are not drawn. Everything below finds a passage by asking these elements where they
// are on the screen, which is how the app's cards, notes and selection bar find it today.
import { leftOf, baseOf } from './type.js'

const $ = (q) => document.querySelector(q)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }

let book, words = new Map(), leaves = [], stale = true
let open = null // { mk, kind: 'pill' | 'explain' | 'simplify' | 'ask' | 'note', side }
let explain, modern, timing

// ------------------------------------------------------------------ the words
function lay() {
  stale = false; words = new Map(); leaves = []
  const root = $('#words'); root.textContent = ''
  const { set } = book
  for (const n of book.open) {
    const p = set.pages[n]; if (!p?.lines.length) continue
    const d = el('div', 'leaf'), x0 = leftOf(set, p), y0 = baseOf(set) - set.size * 0.92
    d.style.cssText = `width:${set.w}px;height:${set.h}px;font-size:${set.size}px`
    if (p.head) d.append(el('h2', '', p.head))
    const block = el('i', 'block'); block.style.cssText = `left:${x0}px;top:${set.m.top}px;width:${set.w - set.m.inner - set.m.outer}px;height:${set.h - set.m.top - set.m.bottom}px`; d.append(block)
    for (const l of p.lines) for (const o of l.ws) {
      const s = el('span', '', o.s); s.style.cssText = `left:${(x0 + o.x).toFixed(1)}px;top:${(y0 + l.y).toFixed(1)}px`
      d.append(s, ' '); const a = words.get(o.id); if (a) a.push(s); else words.set(o.id, [s])
    }
    root.append(d); leaves.push({ d, sd: book.sideOf(n), block })
  }
}
/** The passage on the screen: its first and last line, and the block of print it stands in. */
function boxes(mk) {
  const L = []; let leaf = null
  for (let i = mk.a; i <= mk.b; i++) for (const s of words.get(i) || []) {
    leaf ??= leaves.find((q) => q.d === s.parentNode)
    const r = s.getBoundingClientRect(), k = L.at(-1), t = s.style.top
    if (k && k.t === t) { k.left = Math.min(k.left, r.left); k.right = Math.max(k.right, r.right); k.top = Math.min(k.top, r.top); k.bottom = Math.max(k.bottom, r.bottom) } else L.push({ t, left: r.left, right: r.right, top: r.top, bottom: r.bottom })
  }
  return L.length ? { first: L[0], last: L.at(-1), block: leaf.block.getBoundingClientRect() } : null
}

// ------------------------------------------------------------------ what hangs on a passage
const pill = $('#pill'), card = $('#card')
const sheet = () => innerWidth <= 600
function place() {
  if (!open) return
  const b = boxes(open.mk); if (!b) return
  if (open.kind === 'pill') {
    const w = pill.offsetWidth, h = pill.offsetHeight, below = b.last.bottom + 10
    const top = below + h < innerHeight - 64 ? below : b.first.top - h - 10
    pill.style.transform = `translate(${clamp(b.first.left - 10, 8, innerWidth - w - 8)}px,${Math.max(8, top)}px)`; return
  }
  if (sheet()) {
    card.style.transform = ''
    const over = b.last.bottom + 18 - (innerHeight - card.offsetHeight) + (open.lift || 0)
    if (open.lift === undefined) { open.lift = Math.max(0, Math.min(over, b.first.top - 60)); book.lift(open.lift) }
    return
  }
  // the app's rule (placement.ts): 12 px under the last line; over the first when there is more room there
  const w = card.offsetWidth, foot = innerHeight - 20, head = 60, h = card.offsetHeight
  const room = { below: foot - b.last.bottom - 14, above: b.first.top - 14 - head }
  open.side ??= room.below >= Math.max(h, 220) || room.below >= room.above ? 'below' : 'above'
  const max = Math.max(200, room[open.side]); if (open.max !== Math.round(max)) { open.max = Math.round(max); card.style.maxHeight = open.max + 'px' }
  const hh = Math.min(h, max), at = open.side === 'below' ? b.last : b.first
  const lo = Math.max(12, b.block.left - 8), hi = Math.max(lo, Math.min(innerWidth - 12, b.block.right + 8) - w)
  const left = clamp(at.left - 39, lo, hi), tip = clamp((open.side === 'below' ? Math.min(at.left + 61, (at.left + at.right) / 2) : (at.left + at.right) / 2) - left, 20, w - 20)
  card.dataset.side = open.side; card.style.setProperty('--tip', tip + 'px')
  card.style.transform = `translate(${left}px,${open.side === 'below' ? at.bottom + 14 : at.top - 14 - hh}px)`
}
const paraOf = (id) => book.set.paras.find((p) => id >= p.from && id <= p.to)
const passage = (mk) => { const p = paraOf(mk.a); return book.text[p.ci].p[p.pi].split(/\s+/).filter(Boolean).slice(mk.a - p.from, mk.b - p.from + 1).join(' ') }
const number = () => { let n = 0; for (const m of book.marks.filter((k) => k.note).sort((a, b) => a.a - b.a)) m.no = ++n; for (const m of book.marks) if (!m.note) delete m.no }
const drop = (mk) => { const i = book.marks.indexOf(mk); if (i >= 0) book.marks.splice(i, 1) }

function show(mk, kind) {
  if (open && open.mk !== mk) shut()
  open = { mk, kind }; pill.hidden = kind !== 'pill'; card.hidden = kind === 'pill'
  $('#mark').setAttribute('aria-pressed', mk.ink === 'yellow'); $('#mark').setAttribute('aria-label', mk.ink === 'yellow' ? 'Remove highlight' : 'Highlight')
  if (kind !== 'pill') fill(mk, kind)
  if (stale) lay(); place(); book.wake(300)
}
function fill(mk, kind) {
  card.textContent = ''; card.style.maxHeight = ''; card.dataset.kind = kind
  const top = el('header'); top.append(el('h3', '', { explain: 'Explain', simplify: 'In modern English', ask: 'Ask', note: 'Your note' }[kind]))
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => shut(); top.append(x); card.append(top)
  const body = el('div', 'body'), p = paraOf(mk.a), t = book.text[p.ci].t
  if (kind === 'explain') body.append(el('p', '', explain[t]?.[p.pi] || 'In this prototype the explanations are written in advance, for Book 2 only. In the app this works on every page.'))
  if (kind === 'simplify') body.append(el('p', '', modern[p.ci]?.[p.pi] || ''))
  if (kind === 'ask') {
    const f = el('form'), i = el('input'); i.placeholder = 'Ask about this passage'; i.setAttribute('aria-label', 'Your question'); i.required = true; f.append(i)
    f.onsubmit = (e) => { e.preventDefault(); if (body.querySelector('p')) return; body.append(el('p', '', 'No AI is connected to this prototype. In the app the answer comes here, beside the passage.')); place() }
    body.append(f); if (!sheet()) setTimeout(() => i.focus({ preventScroll: true }), 30)
  }
  if (kind === 'note') {
    const a = el('textarea'); a.rows = 3; a.value = mk.note || ''; a.placeholder = 'What do you want to remember?'; a.setAttribute('aria-label', 'Your note')
    const row = el('div', 'row'), done = el('button', 'done', 'Save'); done.type = 'button'; done.onclick = () => shut()
    if (mk.note) { const rm = el('button', '', 'Remove'); rm.type = 'button'; rm.onclick = () => { a.value = ''; shut() }; row.append(rm) }
    a.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) shut() }
    row.append(done); body.append(a, row); setTimeout(() => a.focus({ preventScroll: true }), 30)
  }
  card.append(body)
}
/** Closes what is open; true if there was something. A note is kept as it was written. */
function shut() {
  if (!open) return false
  const { mk, kind } = open
  if (kind === 'note') { const v = card.querySelector('textarea').value.trim(); mk.note = v || undefined; mk.ink = 'note'; if (!v) drop(mk) }
  if (mk.ink === 'chosen') drop(mk)
  open = null; pill.hidden = card.hidden = true; number(); book.lift(0); book.repaint(); return true
}
for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => {
  const { mk } = open, k = b.dataset.do
  if (k === 'mark') { if (mk.ink === 'yellow') drop(mk); else mk.ink = 'yellow'; shut(); return book.repaint() }
  if (k === 'note' && mk.ink === 'chosen') { mk.ink = 'note'; book.repaint() }
  show(mk, k)
}

// ------------------------------------------------------------------ the voice
const audio = new Audio(); audio.preload = 'none'
let cur = -1, started = 0, following = true, timer, mine = false
const RATES = [1, 1.25, 1.5, 0.8]
const idOf = (k) => { const w = timing.w[k], ci = book.text.findIndex((c) => c.t === timing.t); return book.set.paras.find((p) => p.ci === ci && p.pi === w[0]).from + w[1] }
const pageOf = (id) => { let n = -1; for (const p of book.set.pages) if (p.lines.length && p.first <= id) n = p.n; return n }
const heard = () => cur >= 0
function play() {
  if (!audio.paused) return audio.pause()
  if (!heard()) {
    // from the first word of a passage on these pages, or where the reading here begins
    const first = Math.min(...book.open.map((n) => book.set.pages[n]).filter((p) => p?.lines.length).map((p) => p.first)), last = idOf(timing.w.length - 1), a = idOf(0)
    if (first > last || book.set.pages[Math.max(...book.open)].first + 400 < a) return tell('The voice in this prototype reads the opening of Book 2')
    let k = timing.w.findIndex((w, i) => idOf(i) >= first && w[1] === 0); if (k < 0) k = 0
    started = k; cur = k; audio.currentTime = timing.w[k][2]; following = true
  }
  shut(); $('#voice').hidden = false; document.body.classList.add('reading'); audio.play().catch(() => tell('The narration could not be played here')); tick()
}
function tick() {
  clearTimeout(timer); if (!heard()) return
  const t = audio.currentTime, w = timing.w; let k = w.findIndex((q) => q[2] > t + 0.03) - 1; if (k === -2) k = w.length - 1; if (k < 0) k = 0
  if (k !== cur) { cur = k; if (k < started) started = k; book.wake() }
  if (following && !open && book.resting) { const n = pageOf(idOf(cur)), o = book.open; if (!o.includes(n)) { if (Math.abs(n - (n > o[0] ? o.at(-1) : o[0])) <= 2) { mine = true; book.go(n > o[0] ? 1 : -1); mine = false } else book.leap(n) } }
  const f = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  $('#at').value = t; $('#time').textContent = `${f(t)} / ${f(timing.s)}`
  if (!audio.paused) timer = setTimeout(tick, clamp(((w[cur + 1]?.[2] ?? t + 0.3) - t) / audio.playbackRate, 0.02, 0.25) * 1000)
}
function stop() { audio.pause(); cur = -1; clearTimeout(timer); $('#voice').hidden = true; document.body.classList.remove('reading'); book.wake() }
const seek = (t) => { audio.currentTime = clamp(t, 0, timing.s - 0.2); following = true; tick() }
for (const e of ['play', 'pause']) audio.addEventListener(e, () => { const on = !audio.paused; $('#go').setAttribute('aria-label', on ? 'Pause' : 'Play'); document.body.classList.toggle('playing', on); $('#listen').setAttribute('aria-label', on ? 'Pause' : 'Listen'); tick() })
audio.addEventListener('ended', stop)
$('#listen').onclick = $('#go').onclick = play
$('#back').onclick = () => seek(audio.currentTime - 10); $('#on').onclick = () => seek(audio.currentTime + 10); $('#at').oninput = (e) => seek(+e.target.value); $('#off').onclick = stop
$('#rate').onclick = () => { audio.playbackRate = RATES[(RATES.indexOf(audio.playbackRate) + 1) % RATES.length]; $('#rate').textContent = audio.playbackRate + '×' }
$('#follow').onclick = () => { following = true; $('#follow').hidden = true; tick() }

/** For the printed page n: the box round the word being read, and how far down the page the voice has come. */
function said(n) {
  if (!heard() || !book) return null
  const { set } = book, id = idOf(cur), a = idOf(started), pn = pageOf(id), pa = pageOf(a); if (n > pn || n < pa) return null
  const p = set.pages[n], x0 = leftOf(set, p), y0 = baseOf(set), s = set.size
  const from = n === pa ? 1 - (y0 + p.lines.find((l) => l.ws.some((o) => o.id >= a)).y - s) / set.h : 1
  if (n < pn) return { say: [-1, -1, -1, -1], read: [0, set.m.bottom / set.h, 0, from] }
  const l = p.lines.find((q) => q.ws.some((o) => o.id === id)); if (!l) return null
  const o = l.ws.find((q) => q.id === id), top = 1 - (y0 + l.y - s * 0.84) / set.h, bot = 1 - (y0 + l.y + s * 0.36) / set.h
  return { say: [(x0 + o.x - s * 0.13) / set.w, bot, (x0 + o.x + o.w + s * 0.13) / set.w, top], read: [(x0 + o.x - s * 0.1) / set.w, top, bot, from] }
}

// ------------------------------------------------------------------ Aa, and small words that come and go
const aa = $('#aa'), panel = $('#panel')
const toggle = (on) => { panel.hidden = !on; aa.setAttribute('aria-expanded', on) }
aa.onclick = () => { shut(); toggle(panel.hidden) }; $('#panel .x').onclick = () => toggle(false)
$('#stage').addEventListener('pointerdown', () => toggle(false))
let telling
function tell(s) { const t = $('#tell'); t.textContent = s; t.classList.add('on'); clearTimeout(telling); telling = setTimeout(() => t.classList.remove('on'), s.length > 14 ? 2800 : 900) }

export const reader = {
  async start(b) {
    book = b; [explain, modern, timing] = await Promise.all(['explain', 'modern', 'book-2-voice'].map((f) => fetch(`assets/${f}.json`).then((r) => r.json()))); $('#at').max = timing.s
    // held whole, so that jumping about in it does not depend on the server
    fetch('assets/book-2.mp3').then((r) => r.blob()).then((f) => { audio.src = URL.createObjectURL(new Blob([f], { type: 'audio/mpeg' })) }).catch(() => {})
  },
  frame() {
    const root = $('#words'), rest = book.resting; root.hidden = !rest; if (!rest) { stale = true; return }
    if (stale) lay()
    for (const l of leaves) l.d.style.transform = book.glass(l.sd)
    const [x, y, z] = book.lampSide(), st = document.documentElement.style; st.setProperty('--sx', (-x / z * 12).toFixed(1) + 'px'); st.setProperty('--sy', (y / z * 14).toFixed(1) + 'px')
    place()
  },
  paged() { stale = true; if (book && heard() && !mine) { following = book.open.includes(pageOf(idOf(cur))) || following && !book.resting; $('#follow').hidden = following } },
  relaid() { stale = true },
  shut(all) { if (all && !panel.hidden) toggle(false); return shut() },
  choose: (mk) => show(mk, 'pill'), reopen: (mk) => show(mk, mk.note ? 'note' : 'pill'), said, tell, play,
  /** How far the invisible words stand from the printed ones, in screen pixels. */
  drift() {
    const d = []; for (const l of leaves) for (const s of l.d.querySelectorAll('span')) { const r = s.getBoundingClientRect(), w = s.offsetWidth, a = book.seenAt(l.sd, s.offsetLeft + w / 2, s.offsetTop + s.offsetHeight / 2); d.push([(r.left + r.right) / 2 - a[0], (r.top + r.bottom) / 2 - a[1]]) }
    const m = (k) => d.map((q) => Math.abs(q[k])).sort((a, b) => a - b), x = m(0), y = m(1); return { n: d.length, x50: x[x.length >> 1], x: x.at(-1), y50: y[y.length >> 1], y: y.at(-1), line: book.set.lead }
  },
}
