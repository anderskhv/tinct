// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error -- plain browser module of the library page
import { recordRects, playFlip, fadeOut, markGone, MOVE_MS, LEAVE_MS } from '../public/lab/library_2/shelf-motion.js'

type Box = { left: number; top: number }
/** A card whose on-screen box the test sets (jsdom has no layout). */
function card(key: string, box: Box) {
  const el = document.createElement('article')
  el.dataset.flipKey = key
  let at = box
  el.getBoundingClientRect = () => ({ left: at.left, top: at.top, width: 100, height: 150, right: at.left + 100, bottom: at.top + 150, x: at.left, y: at.top, toJSON() {} }) as DOMRect
  return Object.assign(el, { moveTo: (next: Box) => { at = next } })
}
const keyOf = (el: HTMLElement) => el.dataset.flipKey

describe('removing a book from a shelf glides the others into place (FLIP)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('records each card\'s box by key', () => {
    const a = card('a', { left: 0, top: 0 }), b = card('b', { left: 120, top: 0 })
    const rects = recordRects([a, b], keyOf)
    expect([...rects.keys()]).toEqual(['a', 'b'])
    expect(rects.get('b').left).toBe(120)
  })

  it('starts each moved card where it was, glides it with a transform, then clears it', async () => {
    // Three in a row; the rightmost (c) is removed, so nothing after it moves...
    // here the first (a) is removed: b and c each move one place left, d wraps up a row.
    const b = card('b', { left: 120, top: 0 }), c = card('c', { left: 240, top: 0 }), d = card('d', { left: 0, top: 170 })
    const before = recordRects([b, c, d], keyOf)
    b.moveTo({ left: 0, top: 0 }); c.moveTo({ left: 120, top: 0 }); d.moveTo({ left: 240, top: 0 })
    const { moved, done } = playFlip([b, c, d], before, keyOf, { reduced: false })
    expect(moved).toEqual([b, c, d])
    // Inverted and released in the same frame: the transition carries it from the old box.
    expect(b.style.transition).toBe(`transform ${MOVE_MS}ms cubic-bezier(.2,.8,.2,1)`)
    expect(b.style.transform).toBe('')
    vi.advanceTimersByTime(MOVE_MS + 50)
    await done
    for (const el of [b, c, d]) { expect(el.style.transform).toBe(''); expect(el.style.transition).toBe('') }
  })

  it('applies the inverting transform before the glide', () => {
    const b = card('b', { left: 240, top: 170 })
    const before = recordRects([b], keyOf)
    b.moveTo({ left: 0, top: 0 })
    const seen: string[] = []
    // offsetWidth is the reflow between Invert and Play: the inverted transform is in place then.
    Object.defineProperty(b, 'offsetWidth', { get() { seen.push(b.style.transform); return 0 } })
    playFlip([b], before, keyOf, { reduced: false })
    expect(seen.at(-1)).toBe('translate(240.0px,170.0px)')
  })

  it('leaves cards that did not move, and new cards, alone', () => {
    const a = card('a', { left: 0, top: 0 }), fresh = card('new', { left: 120, top: 0 })
    const before = recordRects([a], keyOf)
    const { moved } = playFlip([a, fresh], before, keyOf, { reduced: false })
    expect(moved).toEqual([])
    expect(a.style.transform).toBe('')
    expect(fresh.style.transform).toBe('')
  })

  it('a second removal mid-glide carries on from where the card is, and clears once', async () => {
    const c = card('c', { left: 240, top: 0 })
    let before = recordRects([c], keyOf)
    c.moveTo({ left: 120, top: 0 })
    const first = playFlip([c], before, keyOf, { reduced: false })
    vi.advanceTimersByTime(100)
    // Mid-glide the card is seen part-way; then another book goes and it moves on again.
    c.moveTo({ left: 180, top: 0 }); before = recordRects([c], keyOf)
    c.moveTo({ left: 0, top: 0 })
    const second = playFlip([c], before, keyOf, { reduced: false })
    expect(second.moved).toEqual([c])
    expect(c.style.transition).toContain('transform')
    // The first glide's clean-up must not cut the second one short.
    vi.advanceTimersByTime(MOVE_MS - 60)
    await first.done
    expect(c.style.transition).toContain('transform')
    vi.advanceTimersByTime(200)
    await second.done
    expect(c.style.transform).toBe('')
    expect(c.style.transition).toBe('')
  })

  it('reduced motion: no transform at all', () => {
    const b = card('b', { left: 120, top: 0 })
    const before = recordRects([b], keyOf)
    b.moveTo({ left: 0, top: 0 })
    const { moved } = playFlip([b], before, keyOf, { reduced: true })
    expect(moved).toEqual([])
    expect(b.style.transform).toBe('')
  })

  it('the leaving card stops taking taps at once, then fades and shrinks', async () => {
    const gone = card('x', { left: 0, top: 0 })
    let finished = false
    fadeOut(gone, { reduced: false }).then(() => { finished = true })
    expect(gone.style.pointerEvents).toBe('none')
    expect(gone.getAttribute('aria-hidden')).toBe('true')
    expect(gone.style.opacity).toBe('0')
    expect(gone.style.transform).toBe('scale(.86)')
    vi.advanceTimersByTime(LEAVE_MS)
    await Promise.resolve()
    expect(finished).toBe(true)
    const again = card('y', { left: 0, top: 0 }); markGone(again)
    expect(again.style.opacity).toBe('0')
  })

  it('a 3D book keeps its own transform and fades face by face', () => {
    const book = document.createElement('button')
    book.style.transform = 'translate3d(10px,0,0) rotateY(90deg)'
    const face = document.createElement('span'); book.append(face)
    fadeOut(book, { reduced: false, transform: book.style.transform, faces: book.children })
    expect(book.style.transform).toBe('translate3d(10px,0,0) rotateY(90deg) scale(.86)')
    expect(book.style.opacity).toBe('')
    expect(face.style.opacity).toBe('0')
  })
})

describe('every removal path uses the motion', () => {
  const lib = (file: string) => readFileSync(resolve(__dirname, '../public/lab/library_2/' + file), 'utf8')
  it('My shelf, the reading table and the shelf study keep their books and glide them', () => {
    const app = lib('app.js'), table = lib('reading-table.js'), view = lib('bookshelf-view.js')
    // My shelf: the leaving book fades during the save, then the re-render plays FLIP with the scroll kept.
    for (const path of ['removeFromMyShelf', 'deleteOwnBook']) expect(app).toMatch(new RegExp(`function ${path}[\\s\\S]{0,400}leaveShelf\\(`))
    expect(app).toMatch(/playFlip\(shelfNodes\(\),before,shelfKey/)
    expect(app).toMatch(/scrollTo\(\{top:y,behavior:'instant'\}\)/)
    // The desk takes books off in place and hands the choice to a neighbour.
    expect(table).toMatch(/view\.removeBooks\(ids\.filter/)
    expect(table).toMatch(/slice\(current\+1\)\.find/)
    expect(view).toMatch(/playFlip\(root\.querySelectorAll\('\.volume'\)/)
  })
  it('the changed modules share one cache tag', () => {
    // Shelf motion and cover shape (20261009cover) are unchanged since; one shelf truth
    // (20261009owncover) changed the reading table, My shelf, covers and titles above them;
    // own-book covers and the account cards both changed app.js. Recognising scanned PDFs
    // (20261010libperf) then changed add-to-tinct.js, styles.css and the reading/add bundles, and
    // every module above them on the way to index.html; the wait ring (20261014talkwake, wait-ring.js)
    // changed add-to-tinct.js, app.js and styles.css again; cover-assets.js stays under 20261009owncover.
    // A book opening with the connection to itself (20261015quietopen, quiet-loads.js) changed app.js alone.
    // The reader's own picture from the first paint (20261019avatar) changed boot.js and styles.css.
    // Continue opens the latest thing read, with "Also reading" (20261020continue), changed the reading
    // table, bookshelf.js and styles.css, and every module above them on the way to index.html.
    // My shelf's ••• menu (20261020shelfmenu) changed app.js and styles.css; Finished's held books (20261020finished) app.js.
    // A book being read opens in the reader or says it could not (20261020open, reader-href.js) changed
    // app.js and the reading table, and every module above them on the way to index.html.
    // The library's memory on a phone (20261021memory) and My shelf's ••• with Read later, anchored to
    // its button (20261021libmenu), both changed app.js and styles.css (20261021memmenu). add-to-tinct.js's
    // tag the build derives from its content. The book's flap drawn flat once turned (20261021flap) changed
    // them again (20261021stack1). The room's life holding still while the page arrives, a touch answers and
    // a full-screen layer covers it (20261021speed) changed app.js alone (20261021stack2). A desk book's tap
    // answered at once with the fade to the reader's paper (20261021deskopen) changed bookshelf.js and
    // app.js (20261021stack3); a book opening from its painting's 960 px copy (20261021opencover) app.js
    // again (20261021stack4). The room drawn once with only its moving parts repainted each frame
    // (20261021still) changed scene-life.js and app.js (20261021stack5). An account known to have an empty
    // desk opening on Frankenstein, and an early tap on Read kept (20261102empty), changed boot.js,
    // bookshelf.js and app.js. The signed-out "Add your own book or text" beside Read (20261105own) changed styles.css.
    // The Master and Margarita's reviewed introduction, taxonomy and browse groups (20261106mm) changed
    // reviewed-introductions.js, taxonomy.js and browse-groups.js without new tags, so returning readers kept
    // the old files; the new tag goes on them and every module above them on the way to index.html. People & ideas drawn like Structure
    // (20261106people) changed app.js alone. A linked book (?book=) leaving the desk with its × or My shelf
    // not coming back without its × (20261106deskgone) changed bookshelf.js, so app.js and index.html too.
    // The signed-out header button saying "Sign in or join" (20261109join) changed app.js, so index.html too.
    // The leave veil in the White theme's paper (20261109white) changed boot.js.
    // Adding several own books at once (20261109bulk) changed styles.css (the queue's rows).
    // The author's biography cut to about three lines with a More (20261112bio) changed app.js and intro-review.css.
    const motion = '20261009cover', tag = '20261009owncover', ocr = '20261014talkwake', latest = '20261106mm', mm = '20261106mm'
    // "Your edition" showing the edition Begin reading opens (20261112pref) changed app.js alone.
    // The biography's clamp and More/Less removed, one-sentence bios instead (20261112nomore), changed app.js and intro-review.css.
    // Search by Danish titles and authors' Danish names (20261113dasearch) changed library-search.js, so app.js and index.html too.
    // The eight young-reader books (20261120young) changed taxonomy.js and browse-groups.js; the new tag goes on them and
    // every module above them on the way to index.html (book-metadata.js, add-to-tinct.js, catalogue.js, reading-table.js,
    // bookshelf-view.js, bookshelf.js, app.js), as for 20261106mm.
    // The "For young readers" shelf, the two Church retellings dated by Homer, and the eight books' introductions
    // (20261120shelf) changed taxonomy.js, browse-groups.js and reviewed-introductions.js again; the new tag goes on
    // them and every module above them on the way to index.html, as for 20261120young.
    const young = '20261120shelf'
    expect(lib('app.js')).toContain(`reviewed-introductions.js?v=${young}`)
    expect(lib('catalogue.js')).toContain(`reviewed-introductions.js?v=${young}`)
    expect(lib('bookshelf.js')).toContain(`reviewed-introductions.js?v=${young}`)
    expect(lib('index.html')).toContain(`reviewed-introductions.js?v=${young}`)
    expect(lib('index.html')).toContain(`taxonomy.js?v=${young}`)
    expect(lib('index.html')).toContain(`browse-groups.js?v=${young}`)
    // Shelf covers as links (20261210seo) changed app.js alone.
    // A just-finished book landing on My shelf (20261229land) changed app.js, bookshelf.js and styles.css; its landing
    // without crossing headings or titles (20261230lift) changed shelf-landing.js, and so app.js.
    expect(lib('index.html')).toContain('app.js?v=20261230lift')
    expect(lib('app.js')).toContain(`taxonomy.js?v=${young}`)
    expect(lib('app.js')).toContain(`browse-groups.js?v=${young}`)
    expect(lib('book-metadata.js')).toContain(`taxonomy.js?v=${young}`)
    expect(lib('app.js')).toContain('library-search.js?v=20261113dasearch')
    expect(lib('index.html')).toContain('library-search.js?v=20261113dasearch')
    expect(lib('app.js')).toContain('scene-life.js?v=20261021still')
    expect(lib('index.html')).toContain('quiet-loads.js?v=20261015quietopen')
    // The home page's crawlable footer (20261201foot), the year and reading time under the author (20261201meta), and
    // the home h1, cover links and footer book list (20261210seo) changed styles.css.
    expect(lib('index.html')).toContain('styles.css?v=20261229land')
    expect(lib('index.html')).toContain('boot.js?v=20261230removed')
    // The one-sentence author bios (20261112bios) changed the intro-data tag in reviewed-introductions.js, so every
    // module importing it, and their importers in turn: catalogue.js, reading-table.js, bookshelf-view.js, bookshelf.js.
    const bios = '20261112bios'
    // The saved catalogue without its editions, so Safari has room for the opening (20261226room): bookshelf.js, app.js.
    expect(lib('app.js')).toContain('bookshelf.js?v=20261229land')
    expect(lib('app.js')).toContain('shelf-landing.js?v=20261230lift')
    expect(lib('app.js')).toContain(`catalogue.js?v=${young}`)
    expect(lib('app.js')).toContain('add-to-tinct.js?v=20261227front')
    expect(lib('app.js')).toContain(`shelf-motion.js?v=${motion}`)
    expect(lib('bookshelf.js')).toContain(`reading-table.js?v=${young}`)
    expect(lib('bookshelf.js')).toContain(`bookshelf-view.js?v=${young}`)
    expect(lib('bookshelf.js')).toContain(`catalogue.js?v=${young}`)
    expect(lib('bookshelf-view.js')).toContain(`reading-table.js?v=${young}`)
    expect(lib('bookshelf-view.js')).toContain(`shelf-motion.js?v=${motion}`)
    expect(lib('reading-table.js')).toContain(`shelf-motion.js?v=${motion}`)
    expect(lib('reading-table.js')).toContain(`table-window.js?v=${motion}`)
    expect(lib('reading-table.js')).toContain(`catalogue.js?v=${young}`)
    expect(lib('reading-table.js')).toContain(`cover-assets.js?v=${tag}`)
    expect(lib('catalogue.js')).toContain(`cover-assets.js?v=${tag}`)
    expect(lib('catalogue.js')).toContain('add-to-tinct.js?v=20261227front')
    expect(lib('catalogue.js')).toContain(`library-2-reading.js?v=${ocr}`)
    expect(lib('boot.js')).toContain(`library-2-reading.js?v=${ocr}`)
    // A module imported under two tags would load twice: every importer names the same one.
    const files = ['app.js', 'bookshelf.js', 'bookshelf-view.js', 'reading-table.js', 'catalogue.js', 'add-to-tinct.js', 'cover-assets.js', 'spine.js']
    const tags = new Map<string, Set<string>>()
    for (const file of files) for (const [, name, version] of lib(file).matchAll(/['"]\.{1,2}\/([\w./-]+\.js)\?v=(\w+)['"]/g)) {
      if (!tags.has(name)) tags.set(name, new Set())
      tags.get(name)!.add(version)
    }
    for (const [name, versions] of tags) expect([...versions], name).toHaveLength(1)
  })
})
