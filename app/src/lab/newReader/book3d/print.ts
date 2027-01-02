/**
 * A page of the reader as a picture for the 3D book: what stands on it is read off the reader's own page as the browser
 * laid it out (every word where it is, in its own face and ink), so nothing here decides where anything goes.
 */
/** A mark in the margin: a note's written letter, or a number. Its middle stands at (x, y) on the page. */
export interface Sign { el: HTMLElement; x: number; y: number }
export interface PageBox { left: number; top: number; width: number; height: number }

const strokes = new Map<string, HTMLImageElement>()
/** The picture of one drawing, made once: by its markup, which is the same each time the same stroke is drawn (careStrokeId). */
function imageOf(markup: string): HTMLImageElement {
  let img = strokes.get(markup)
  if (!img) {
    if (strokes.size > 400) strokes.clear()
    img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup.includes('xmlns=') ? markup : markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}`
    strokes.set(markup, img)
  }
  return img
}
/** Decoded, or known never to be (a broken one is drawn without, as it always was). */
const done = (img: HTMLImageElement) => img.complete
/** A highlight or underline is the reader's own drawing (careHighlight.ts, marks.ts): drawn as it is, once decoded. */
function strokeOf(svg: SVGElement, late: () => void): HTMLImageElement | null {
  const img = imageOf(svg.outerHTML)
  if (img.complete && img.naturalWidth > 0) return img
  missing++
  if (!img.complete) img.addEventListener('load', late, { once: true }) // every page that asked is told: a leaf and the page under it may wait for the same one
  return null
}
/** The strokes a page is to be printed with: those the reader shows, not the selection's first pass (marks). */
const inkOf = (root: Element) => [...root.querySelectorAll<HTMLElement>('.lab-highlight-stroke')].filter(layer => layer.dataset.highlightId !== 'nr-first-pass').flatMap(layer => { const svg = layer.querySelector('svg'); return svg ? [svg] : [] })
/**
 * Whether every stroke under `roots` can be drawn now. If not, they are decoded, and the promise says when they are
 * (or have failed): a page printed before then would be seen without its ink for a moment (the blink, 1 Jan 2027).
 */
export function inkReady(roots: readonly Element[]): Promise<void> | null {
  const waiting = roots.flatMap(inkOf).map(svg => imageOf(svg.outerHTML)).filter(img => !done(img))
  if (!waiting.length) return null
  return Promise.all(waiting.map(img => img.decode().catch(() => {}))).then(() => {})
}
let missing = 0

/** At night the reader turns a formula's dark ink light with a filter (lab.css), which Safari's canvas does not have: the same, by hand. */
function inverted(from: CanvasImageSource, width: number, height: number) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = Math.max(1, Math.round(width)); c.height = Math.max(1, Math.round(height))
  x.drawImage(from, 0, 0, c.width, c.height)
  x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'destination-in'; x.drawImage(from, 0, 0, c.width, c.height)
  return c
}

const SKIP = 'script, style, .lab-visually-hidden, .lab-page-measure'
const range = document.createRange()
const SPACES = 'letterSpacing' in CanvasRenderingContext2D.prototype, CAPS = 'fontVariantCaps' in CanvasRenderingContext2D.prototype

/**
 * Paints what stands under `roots` on the page `box` at `k` device pixels to the pixel. `late`: a drawing came in after.
 * Returns how many drawings were not there yet (they come with `late`).
 */
/** The words the voice has a hand on: read, being read, or still to come. */
const TRAIL = '.lab-hearing-word:is(.is-spoken, .is-current, .is-upcoming, .is-line)'
/** The word the voice is at: the reader does not show it under the 3D book (book3d.css), which washes it on the page itself. */
const SPOKEN = '[data-testid="nr-audio-word"]'
/**
 * `ink`: the page's own ink. The words the voice has a hand on are printed in it, not in the voice's trail or a colour
 * still fading into the next. (It was a rule for a page being printed, on the reader's root: switching it on and off
 * had the browser work out every element's style again, twice a print, 50 to 80 ms.)
 */
export function paintPage(canvas: HTMLCanvasElement, roots: readonly Element[], box: PageBox, k: number, { night, ground, late, signs = [], ink }: { night: boolean; ground: string; late: () => void; signs?: readonly Sign[]; ink?: string }): number {
  missing = 0
  canvas.width = Math.round(box.width * k); canvas.height = Math.round(box.height * k)
  const x = canvas.getContext('2d', { alpha: false })!
  x.setTransform(canvas.width / box.width, 0, 0, canvas.height / box.height, 0, 0)
  x.fillStyle = night ? ground : '#fff'; x.fillRect(0, 0, box.width, box.height)
  x.textBaseline = 'alphabetic'
  const metrics = new Map<string, [number, number]>()
  const trailed = !!ink && roots.some(root => root.matches(TRAIL) || !!root.querySelector(TRAIL))
  /** The colour a word is printed in: its own, or the page's ink where it has the voice's. */
  const inkOf = (el: Element | null, style: CSSStyleDeclaration) => {
    if (!trailed || !el) return style.color
    const word = el.closest(TRAIL)
    return word && (word === el || getComputedStyle(word).color === style.color) ? ink! : style.color
  }

  const marks = (el: Element) => {
    for (const layer of el.querySelectorAll<HTMLElement>('.lab-highlight-stroke, .lab-highlight-fill, .lab-highlight-seam')) {
      if (layer.dataset.highlightId === 'nr-first-pass' || getComputedStyle(layer).visibility === 'hidden') continue // page 1's marks are not the title page's
      const at = layer.getBoundingClientRect(), svg = layer.querySelector('svg')
      if (!svg) { x.fillStyle = getComputedStyle(layer).backgroundColor; x.fillRect(at.left - box.left, at.top - box.top, at.width, at.height); continue }
      const img = strokeOf(svg, late), s = svg.getBoundingClientRect()
      if (!img || !s.width) continue
      const cut = getComputedStyle(layer).clipPath.match(/inset\(0(?:px)? ([\d.]+)px/)
      x.save()
      if (cut) { x.beginPath(); x.rect(s.left - box.left + Number(cut[1]), s.top - box.top - 4, s.width - 2 * Number(cut[1]), s.height + 8); x.clip() }
      x.globalAlpha = Number(getComputedStyle(layer).opacity) || 1
      x.drawImage(img, s.left - box.left, s.top - box.top, s.width, s.height)
      x.restore()
    }
  }
  // Safari's canvas has no fontVariantCaps, and before 18.4 no letterSpacing: small capitals are asked for in the face itself, and spaced letters set one by one.
  let loose = 0
  const faceOf = (style: CSSStyleDeclaration) => {
    const caps = style.fontVariantCaps || 'normal'
    x.font = `${style.fontStyle} ${caps !== 'normal' && !CAPS ? 'small-caps ' : ''}${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    if (CAPS) x.fontVariantCaps = caps as CanvasFontVariantCaps
    x.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    loose = SPACES ? 0 : parseFloat(style.letterSpacing) || 0
    let m = metrics.get(x.font)
    if (!m) { const t = x.measureText('x'); m = [t.fontBoundingBoxAscent, t.fontBoundingBoxDescent]; metrics.set(x.font, m) }
    return m
  }
  const write = (text: string, left: number, foot: number) => {
    if (!loose) { x.fillText(text, left, foot); return }
    for (const letter of text) { x.fillText(letter, left, foot); left += x.measureText(letter).width + loose }
  }
  // While the reader is still moving lines on to the next page they run past the foot: nothing is printed below the page's number.
  const number = roots.map(el => el.querySelector('.nr-folio')?.getBoundingClientRect()).find(at => at?.height), end = number ? number.bottom + 1 : Infinity
  const put = (text: string, at: DOMRect, [up, down]: [number, number]) => {
    if (!text || at.bottom > end) return
    // A head may be scaled to its line (NrChapterHead): its box says by how much.
    const by = at.height / (up + down), left = at.left - box.left, foot = at.top - box.top + at.height * up / (up + down)
    if (Math.abs(by - 1) < .06) { write(text, left, foot); return }
    x.save(); x.translate(left, foot); x.scale(by, by); write(text, 0, 0); x.restore()
  }
  const print = (node: Text, style: CSSStyleDeclaration, alpha: number) => {
    const data = node.data
    if (!data.trim()) return
    let face = faceOf(style)
    const colour = inkOf(node.parentElement, style)
    x.fillStyle = colour; x.globalAlpha = alpha
    const shown = (s: string) => { const t = s.replace(/\u00ad/g, ''); if (style.fontVariantCaps === 'all-small-caps' && !CAPS) return t.toLowerCase(); return style.textTransform === 'uppercase' ? t.toUpperCase() : style.textTransform === 'lowercase' ? t.toLowerCase() : t }
    // A chapter's drawn initial is styled by ::first-letter alone.
    const block = node.parentElement!.closest('p, h1, h2, h3, div'), first = block && /drop|initial|first/.test(block.className) ? getComputedStyle(block, '::first-letter') : null
    const initial = first && first.fontSize !== style.fontSize && block!.textContent!.trimStart().startsWith(data.trimStart().slice(0, 1)) && !drawn.has(block!) ? first : null
    let skip = 0
    if (initial) {
      drawn.add(block!)
      const lead = data.search(/\S/), end = lead + (data.slice(lead).match(/^[\p{P}]*\p{L}/u)?.[0].length ?? 1)
      range.setStart(node, lead); range.setEnd(node, end)
      const at = range.getBoundingClientRect(), f = faceOf(initial)
      x.fillStyle = initial.color === style.color ? colour : initial.color; put(shown(data.slice(lead, end)), at, f)
      face = faceOf(style); x.fillStyle = colour; skip = end
    }
    for (const m of data.matchAll(/\S+/g)) {
      let s = m.index!, e = s + m[0].length
      if (e <= skip) continue
      s = Math.max(s, skip)
      range.setStart(node, s); range.setEnd(node, e)
      const rects = range.getClientRects()
      if (!rects.length) continue
      const tops = new Set([...rects].map(r => Math.round(r.top)))
      if (tops.size === 1) { put(shown(data.slice(s, e)), range.getBoundingClientRect(), face); continue }
      // Broken over two lines: each part where it stands, with the hyphen the browser drew.
      let from = s, top = NaN, box0: DOMRect | null = null
      for (let i = s; i <= e; i++) {
        let at: DOMRect | undefined
        if (i < e) { range.setStart(node, i); range.setEnd(node, i + 1); const all = range.getClientRects(); at = all[all.length - 1]; if (!at?.width) continue }
        if (box0 && (!at || Math.abs(at.top - top) > 4)) { const part = data.slice(from, i); put(shown(part) + (at && /[\p{L}\u00ad]$/u.test(part) ? '-' : ''), box0, face); box0 = null }
        if (at && !box0) { from = i; top = at.top; box0 = at }
      }
    }
    if (style.textDecorationLine.includes('underline')) { range.selectNodeContents(node); for (const r of range.getClientRects()) x.fillRect(r.left - box.left, r.top - box.top + r.height * .86, r.width, 1) }
  }
  const drawn = new WeakSet<Element>()
  /** A chapter's initial cut in a block (the reader's own drawing, its two tones from the theme). */
  const initial = (el: Element, alpha: number) => {
    const svg = el.querySelector('svg'), at = svg?.getBoundingClientRect(), style = getComputedStyle(el)
    if (!svg || !at?.width || style.visibility === 'hidden' || style.display === 'none') return
    const copy = svg.cloneNode(true) as SVGElement, own = svg.querySelectorAll<SVGElement>('[fill]')
    copy.querySelectorAll('[fill]').forEach((part, i) => part.setAttribute('fill', getComputedStyle(own[i]).fill))
    copy.setAttribute('width', String(Math.round(at.width * 4))); copy.setAttribute('height', String(Math.round(at.height * 4)))
    const img = strokeOf(copy, late)
    if (!img) return
    x.globalAlpha = alpha * Number(style.opacity); x.drawImage(img, at.left - box.left, at.top - box.top, at.width, at.height)
  }
  const walk = (el: Element, alpha: number) => {
    if (el.matches('.nr-initial')) { initial(el, alpha); return }
    if (el.matches(SKIP) || el.matches('.nr-ghost') || el instanceof SVGElement) return // the print from behind is seen through the paper (stage.ts), not printed on it
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return
    if (el.matches('.lab-highlight-stroke, .lab-highlight-fill, .lab-highlight-seam')) return
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement) {
      if (el instanceof HTMLImageElement ? !el.complete || !el.naturalWidth : !el.width) { if (!(el as HTMLImageElement).complete) { missing++; el.addEventListener('load', late, { once: true }) } return }
      const at = el.getBoundingClientRect()
      x.globalAlpha = alpha * Number(style.opacity)
      try { x.drawImage(style.filter.includes('invert') ? inverted(el, at.width * k, at.height * k) : el, at.left - box.left, at.top - box.top, at.width, at.height) } catch { /* not loaded */ }
      return
    }
    const mine = alpha * (el.matches(SPOKEN) ? 1 : Number(style.opacity))
    if (mine < .01) return
    // The title page's choices are boxes with a ground and an edge; its engraving is a mask over a tone.
    if (el.closest('.nr-front-title')) {
      const b = el.getBoundingClientRect(), left = b.left - box.left, top = b.top - box.top, clear = /rgba\(0, 0, 0, 0\)|transparent/, mask = style.maskImage.match(/url\("(data:image\/svg[^"]+)"\)/)?.[1]
      x.globalAlpha = mine
      if (mask) {
        let img = strokes.get(mask)
        if (!img) { img = new Image(); img.src = mask; strokes.set(mask, img) }
        if (img.complete && img.naturalWidth) x.drawImage(img, left, top, b.width, b.width * img.naturalHeight / img.naturalWidth); else if (!img.complete) { missing++; img.addEventListener('load', late, { once: true }) }
        return
      }
      if (b.width && b.height && (!clear.test(style.backgroundColor) || parseFloat(style.borderTopWidth))) {
        const w = parseFloat(style.borderTopWidth) || 0
        x.beginPath(); x.roundRect(left + w / 2, top + w / 2, b.width - w, b.height - w, Math.min(parseFloat(style.borderTopLeftRadius) || 0, b.height / 2))
        if (!clear.test(style.backgroundColor)) { x.fillStyle = style.backgroundColor; x.fill() }
        if (w && !clear.test(style.borderTopColor)) { x.strokeStyle = style.borderTopColor; x.lineWidth = w; x.stroke() }
      }
      if (el instanceof HTMLSelectElement) { const face = faceOf(style), text = el.selectedOptions[0]?.text ?? '', wide = x.measureText(text).width, high = face[0] + face[1]; x.fillStyle = style.color; put(text, new DOMRect(b.left + (b.width - wide) / 2, b.top + (b.height - high) / 2, wide, high), face); return }
    }
    // A picture's ground, which its lines need on a dark page.
    if (el.matches('.lab-figure-frame, .lab-figure-thumb, .lab-figure-missing') && !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor)) {
      const b = el.getBoundingClientRect()
      x.globalAlpha = mine; x.fillStyle = style.backgroundColor; x.beginPath(); x.roundRect(b.left - box.left, b.top - box.top, b.width, b.height, parseFloat(style.borderTopLeftRadius) || 0); x.fill()
    }
    const at = el.childNodes.length ? null : el.getBoundingClientRect()
    // A rule is an empty box with a ground or an edge.
    if (at && at.width > 0 && at.height <= 40) {
      x.globalAlpha = mine
      if (at.height <= 6 && !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor)) { x.fillStyle = style.backgroundColor; x.fillRect(at.left - box.left, at.top - box.top, at.width, at.height) }
      if (parseFloat(style.borderTopWidth)) { x.fillStyle = style.borderTopColor; x.fillRect(at.left - box.left, at.top - box.top, at.width, parseFloat(style.borderTopWidth)) }
    }
    for (const child of el.childNodes) {
      if (child instanceof Text) print(child, style, mine)
      else if (child instanceof Element) walk(child, mine)
    }
    if (el.matches('.lab-word-fragment, .lab-syl')) {
      const own = el.getClientRects(), last = own[own.length - 1]
      let after = getComputedStyle(el, '::after').content.match(/^"(.+)"$/)?.[1]
      // A planned break's soft hyphen is seen only where the line does break there.
      if (after === '\u00ad') { const next = el.nextSibling; if (next) range.selectNodeContents(next); const then = next ? range.getClientRects()[0] : null; after = then && last && then.top > last.top + 4 ? '-' : undefined }
      if (after && last) { const face = faceOf(style), wide = x.measureText(after).width; x.fillStyle = inkOf(el, style); x.globalAlpha = mine; put(after, new DOMRect(last.right - wide, last.top, wide, last.height), face) }
    }
  }
  for (const root of roots) marks(root)
  for (const root of roots) walk(root, 1)
  x.globalAlpha = 1
  for (const { el, x: at, y } of signs) {
    const style = getComputedStyle(el), svg = el.querySelector('svg')
    if (!svg) { const text = el.textContent ?? '', [up, down] = faceOf(style); x.fillStyle = style.color; write(text, at - x.measureText(text).width / 2, y + (up - down) / 2); continue }
    const face = getComputedStyle(svg), w = parseFloat(face.width), h = parseFloat(face.height), copy = svg.cloneNode(true) as SVGElement
    copy.setAttribute('width', String(w * 4)); copy.setAttribute('height', String(h * 4)); copy.setAttribute('color', face.color)
    const img = w ? strokeOf(copy, late) : null
    if (img) x.drawImage(img, at - w / 2, y - h / 2, w, h)
  }
  return missing
}
