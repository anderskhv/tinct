// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatConversation } from '../../types'
import type { LabHighlight } from '../labHighlights'
import { knowEarlierText, movedChapter, movedPlace, movedRange } from './movedText'
import { pdfPlaceConverter, readPdfTextPlace } from './pdfEditions'
import { pageOfTextPlace } from './pdfAnchors'
import { cardConversationId } from '../marginPreview/marginPreviewCards'
import { OwnTextCardsSync, type OwnTextCardItem } from './ownTextCardsSync'
import { mergeIncomingLabMarks, OwnTextMarksSync, type TextItem } from './ownTextMarksSync'
import { userBookId } from './userBookId'
import type { UserBookEdition } from './userEdition'

/**
 * Two rules, over random books and random orders of events (28 Dec 2026: fixing one order at a time let the next one
 * through). A mark is drawn on its own words or not at all, and only a mark the reader removed is ever deleted.
 */
const HEX = 'cd'.repeat(12), OWNER = 'owner-a', FILE = 'a'.repeat(32), RUNS = Number(process.env.OWN_TEXT_RUNS || 150), FIRST = Number(process.env.OWN_TEXT_FIRST || 1)
const VOCABULARY = 'the the the of of a and in to is was cat dog house quiet harbour sea wind long night morning keeper lamp ship captain storm weather crowd market street with from under over never always some little great old new door window letter voice silence'.split(' ')
type Word = { id: number; text: string }
type Paragraph = { page: number; words: Word[] }

function dice(seed: number) {
  let state = seed
  const next = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const int = (n: number) => Math.floor(next() * n)
  return { next, int, pick: <T,>(list: readonly T[]) => list[int(list.length)] }
}
/** A book and the same print read again: words misread, lost and added, paragraphs joined and dropped, a title found. */
function twice(roll: ReturnType<typeof dice>, noise: number) {
  let id = 0
  const old: Paragraph[] = Array.from({ length: 18 }, (_, i) => ({ page: 1 + Math.floor(i / 3), words: Array.from({ length: 12 + roll.int(40) }, () => ({ id: id++, text: roll.pick(VOCABULARY) + (roll.next() < .1 ? '.' : '') })) }))
  // Passages printed twice, on one page or pages apart: the one read again may not be the one marked.
  for (let n = roll.int(5); n > 0; n--) {
    const from = roll.pick(old), to = roll.pick([old[Math.min(old.length - 1, old.indexOf(from) + roll.int(2))], roll.pick(old)]), start = roll.int(from.words.length)
    const same = from.words.slice(start, start + 4 + roll.int(24)).map(word => ({ id: id++, text: roll.next() < noise ? word.text + 'x' : word.text }))
    to.words.splice(roll.pick([0, to.words.length, roll.int(to.words.length)]), 0, ...same)
  }
  const now: Paragraph[] = old.map(paragraph => ({ page: paragraph.page, words: paragraph.words.flatMap(word => {
    const r = roll.next() / (noise || 1e-9)
    return r < 1 ? [{ id: word.id, text: roll.pick(VOCABULARY) }] : r < 1.5 ? [{ id: word.id, text: word.text + 'x' }] : r < 1.7 ? [] : r < 1.9 ? [word, { id: -1, text: roll.pick(VOCABULARY) }] : [word]
  }) })).filter(paragraph => paragraph.words.length)
  if (roll.next() < .7) now.unshift({ page: 1, words: [{ id: -1, text: 'TITLE' }, { id: -1, text: 'here' }] })
  if (roll.next() < .7) { const i = 1 + roll.int(now.length - 2); now.splice(i, 2, { page: now[i].page, words: [...now[i].words, ...now[i + 1].words] }) }
  if (roll.next() < .5) now.splice(roll.int(now.length), 1)
  // A line of a page left out.
  for (let n = roll.int(4); n > 0; n--) { const paragraph = roll.pick(now); if (paragraph.words.length > 8) paragraph.words.splice(roll.int(paragraph.words.length - 7), 1 + roll.int(20)) }
  for (let i = now.length; i--;) if (!now[i].words.length) now.splice(i, 1)
  return { old, now }
}
const book = (source: 'pdf' | 'ocr', converter: number, text: Paragraph[]): UserBookEdition => ({ format: 'tinct-user-edition-v1', converter, source, title: 'Own', author: '', language: 'en', droppedImages: 0,
  chapters: [{ number: 1, title: 'Pages', paragraphs: text.map(paragraph => paragraph.words.map(word => word.text).join(' ')), pages: text.map(paragraph => paragraph.page) }] })

beforeEach(() => localStorage.clear())
afterEach(() => localStorage.clear())

it('a passage is found on its own words or not at all', () => {
  let asked = 0, placed = 0, elsewhere = 0
  for (const noise of [0, .02, .05, .12]) for (let seed = 1; seed <= 40; seed++) {
    const roll = dice(seed * 7919), { old, now } = twice(roll, noise), before = book('pdf', 10, old), edition = book('ocr', 2, now)
    if (seed % 4) knowEarlierText(edition, before)
    for (let k = 0; k < 12; k++) {
      const p = roll.int(old.length), words = old[p].words, from = roll.int(words.length), chosen = words.slice(from, from + 1 + (roll.next() < .5 ? roll.int(3) : roll.int(18)))
      const found = movedRange(edition, { converter: 10, chapterNumber: 1, paragraphIndex: p, fromWord: from, endParagraphIndex: p, toWord: from + chosen.length }, chosen.map(word => word.text).join(' '))
      asked++
      if (!found) continue
      placed++
      const got = now.slice(found.paragraphIndex, found.endParagraphIndex + 1).flatMap((paragraph, i) => paragraph.words.slice(i ? 0 : found.fromWord, found.paragraphIndex + i === found.endParagraphIndex ? found.toWord : undefined))
      if (!got.some(word => chosen.some(own => own.id === word.id))) elsewhere++
    }
  }
  expect(placed).toBeGreaterThan(asked / 2)
  expect(elsewhere).toBe(0)
}, 60_000)

it('a margin note stands beside its own word or nowhere, and a place on its word, or near it when that is gone', () => {
  let asked = 0, kept = 0, found = 0, wrong = 0, far = 0
  for (const noise of [0, .02, .05, .12]) for (let seed = 1; seed <= 40; seed++) {
    const roll = dice(seed * 6151), { old, now } = twice(roll, noise), before = book('pdf', 10, old), edition = book('ocr', 2, now)
    knowEarlierText(edition, before)
    const ids = now.map(paragraph => paragraph.words.map(word => word.id)), everywhere = new Set(ids.flat())
    for (let k = 0; k < 12; k++) {
      const p = roll.int(old.length), w = roll.int(old[p].words.length), id = old[p].words[w].id
      const point = movedRange(edition, { converter: 10, chapterNumber: 1, paragraphIndex: p, fromWord: w, endParagraphIndex: p, toWord: w + 1 }, '', true)
      if (point && ids[point.paragraphIndex][point.fromWord] !== id) wrong++
      const place = movedPlace(edition, before, { chapterNumber: 1, paragraphIndex: p, wordIndex: w })!
      if (Math.abs(now[place.paragraphIndex].page - old[p].page) > 1) far++
      if (!everywhere.has(id)) continue
      asked++
      if (point) found++
      if (ids[place.paragraphIndex][place.wordIndex] === id) kept++
    }
  }
  expect([wrong, far]).toEqual([0, 0])
  expect(found).toBeGreaterThan(asked * .7)
  expect(kept).toBeGreaterThan(asked * .7)
}, 60_000)

it('a chapter is the one that begins as it began or carries its title alone, and never two of them the same', () => {
  const wrong: string[] = []
  let asked = 0, found = 0
  for (const noise of [0, .03, .08]) for (let seed = 1; seed <= 150; seed++) {
    const roll = dice(seed * 8191), { old, now } = twice(roll, noise), titles = [roll.pick(['Pages 1–2', 'One', 'Notes']), 'Two', roll.pick(['Pages 3–4', 'Notes', 'Three']), 'Four']
    const chapterOf = new Map<number, number>(), starts = [0, 4, 9, 14]
    old.forEach((paragraph, i) => paragraph.words.forEach(word => chapterOf.set(word.id, starts.filter(at => at <= i).length)))
    const split = (text: Paragraph[], cuts: Array<{ at: number; title: string }>) => ({ ...book('ocr', 2, text), chapters: cuts.map((cut, i) => { const own = text.slice(cut.at, cuts[i + 1]?.at)
      return { number: i + 1, title: cut.title, paragraphs: own.map(paragraph => paragraph.words.map(word => word.text).join(' ')), pages: own.map(paragraph => paragraph.page) } }) })
    const before = { ...split(old, starts.map((at, i) => ({ at, title: titles[i] }))), converter: 10, source: 'pdf' as const }
    // The new text finds some of the beginnings, misses others, and may set one where no chapter began.
    const cuts = [{ at: 0, title: roll.next() < .5 ? titles[0] : 'Own' }]
    now.forEach((paragraph, i) => { const own = chapterOf.get(paragraph.words[0].id), last = i && chapterOf.get(now[i - 1].words.at(-1)!.id)
      if (i && (own && last && own !== last ? roll.next() < .7 : roll.next() < .08)) cuts.push({ at: i, title: own && roll.next() < .5 ? titles[own - 1] : 'Another' }) })
    const edition = split(now, cuts), taken = new Set<number>()
    knowEarlierText(edition, before)
    for (let chapter = 1; chapter <= 4; chapter++) {
      asked++
      const at = movedChapter(edition, 10, chapter)
      if (at === null) continue
      found++
      if (taken.has(at)) wrong.push(`${seed}/${noise}: two at ${at}`)
      taken.add(at)
      const own = now.slice(cuts[at - 1].at, cuts[at]?.at).flatMap(paragraph => paragraph.words.flatMap(word => chapterOf.get(word.id) ?? []))
      if (own.length && cuts[at - 1].title !== titles[chapter - 1] && own[0] !== chapter) wrong.push(`${seed}/${noise}: ${chapter} at ${at}, which begins in ${own[0]}`)
    }
  }
  expect(wrong).toEqual([])
  expect(found).toBeGreaterThan(asked / 3)
}, 60_000)

it('a place is found at its words in the end, whichever record knew it and whenever the earlier text arrives', () => {
  const wrong: string[] = []
  for (let seed = 1; seed <= 400; seed++) {
    localStorage.clear()
    const roll = dice(seed * 3571), { old, now } = twice(roll, .03), before = book('pdf', 10, old), edition = book('ocr', 2, now)
    const p = roll.int(old.length), spot = { chapterNumber: 1, paragraphIndex: p, wordIndex: roll.int(old[p].words.length) }, end = movedPlace(edition, before, spot)
    const kind = roll.pick(['place', 'shared', 'both', 'shared newer'] as const), page = pageOfTextPlace(before.chapters, spot)!
    const elsewhere = { chapterNumber: 1, paragraphIndex: roll.int(old.length), wordIndex: 0 }
    if (kind !== 'shared') localStorage.setItem(`tinct-addbook:place:${HEX}`, JSON.stringify({ ...(kind === 'shared newer' ? elsewhere : spot), converter: 10, updatedAt: 5000 }))
    if (kind !== 'place') localStorage.setItem(`tinct-addbook:pos:pdf:${HEX}`, JSON.stringify({ ...spot, ...page, converter: 10, edition: 't', at: kind === 'shared newer' ? 6000 : 5000 }))
    for (let n = roll.int(3); n > 0; n--) readPdfTextPlace(HEX, edition, { near: true })
    if (pdfPlaceConverter(HEX) !== 10) wrong.push(`${seed} ${kind}: the text it was read in is forgotten`)
    const place = readPdfTextPlace(HEX, edition, { previous: before, near: true }), again = readPdfTextPlace(HEX, edition, { near: true })
    for (const got of [place, again]) if (JSON.stringify([got?.paragraphIndex, got?.wordIndex]) !== JSON.stringify([end?.paragraphIndex, end?.wordIndex])) wrong.push(`${seed} ${kind}`)
  }
  expect(wrong).toEqual([])
})

/**
 * Two devices of one account, each with its own storage and its own text open (the earlier one or the one read from the
 * pages), marks, notes and cards made, edited, lengthened past what the account holds and removed on both, in any
 * order, offline and with storage that takes nothing more. What each stands for is known by the words it was made on.
 */
it('two devices, any order: nothing is lost, deleted unasked or on other words, on the page or in the account', async () => {
  const wrong = new Map<string, string[]>()
  let clock = 1_000_000, full = false
  const write = Storage.prototype.setItem, date = vi.spyOn(Date, 'now').mockImplementation(() => ++clock)
  Storage.prototype.setItem = function (key: string, value: string) { if (full && value.length > (this.getItem(key)?.length ?? 0)) throw new DOMException('full', 'QuotaExceededError'); write.call(this, key, value) }
  try {
    for (let seed = FIRST; seed < FIRST + RUNS; seed++) {
      const roll = dice(seed * 104729), { old, now } = twice(roll, .03), steps: string[] = []
      // Chapters begin where they will in each text: some beginnings are the same, some are not.
      const oldCuts = [0, 1 + roll.int(8), 9 + roll.int(8)], idAt = (text: Paragraph[], i: number) => text[i].words.find(word => word.id >= 0)?.id
      const newCuts = now.flatMap((_, i) => !i || (oldCuts.some(at => at && idAt(old, at) === idAt(now, i)) ? roll.next() < .7 : roll.next() < .05) ? [i] : [])
      const cutsOf = (text: Paragraph[]) => text === old ? oldCuts : newCuts
      const inChapters = (edition: UserBookEdition, text: Paragraph[]): UserBookEdition => { const cuts = cutsOf(text), { paragraphs, pages } = edition.chapters[0]
        return { ...edition, chapters: cuts.map((at, i) => ({ number: i + 1, title: `${edition.source} ${i + 1}`, paragraphs: paragraphs.slice(at, cuts[i + 1]), pages: pages!.slice(at, cuts[i + 1]) })) } }
      /** Paragraph numbers of the whole text, from a chapter's. */
      const flat = <T extends { chapterNumber: number; paragraphIndex: number; endParagraphIndex: number }>(text: Paragraph[], r: T): T => { const at = cutsOf(text)[r.chapterNumber - 1]; return { ...r, paragraphIndex: r.paragraphIndex + at, endParagraphIndex: r.endParagraphIndex + at } }
      const beginning = (text: Paragraph[], chapter: number) => { const cuts = cutsOf(text), at = cuts[chapter - 1]; return text.slice(at, Math.min(at + 2, cuts[chapter] ?? text.length)).flatMap(paragraph => paragraph.words.map(word => word.id)).filter(id => id >= 0) }
      const say = (what: string) => { const known = wrong.get(what) ?? []; known.push(`${seed}: ${steps.join(' ')}`); wrong.set(what, known) }
      type Truth = { words: Set<number>; chapter?: boolean; point: boolean; long: boolean; device: number; at: number; gone: number; marker: string }
      const truth = new Map<string, Truth>(), server = { marks: [] as TextItem[], cards: [] as OwnTextCardItem[], marksRev: 1, cardsRev: 1 }
      let made = 0, offline = false
      const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
        if (offline) throw new Error('offline')
        const kind = String(url).includes('cards') ? 'cards' as const : 'marks' as const
        const answer = (status = 200) => new Response(JSON.stringify({ [kind]: server[kind], rev: server[`${kind}Rev`], fileId: FILE }), { status })
        if (init?.method !== 'PUT') return answer()
        const sent = JSON.parse(String(init.body))
        if (sent.rev !== server[`${kind}Rev`]) return answer(409)
        server[kind] = sent[kind]; server[`${kind}Rev`]++
        return answer()
      }) as typeof fetch
      /** The words at a range of one of the two texts. */
      const own = (known: Truth) => (id: number) => known.words.has(id)
      const idsIn = (text: Paragraph[], r: { paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }, point = false) => text.slice(r.paragraphIndex, r.endParagraphIndex + 1)
        .flatMap((paragraph, i) => paragraph.words.slice(i ? 0 : r.fromWord, r.paragraphIndex + i === r.endParagraphIndex ? (point ? r.fromWord + 1 : r.toWord) : undefined)).map(word => word.id)
      const idsAt = (text: Paragraph[], r: { chapterNumber: number; paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }, known: Truth) =>
        known.chapter ? beginning(text, r.chapterNumber) : idsIn(text, flat(text, r), known.point)
      const devices = [0, 1].map(() => {
        const before = inChapters(book('pdf', 10, old), old), after = inChapters(book('ocr', 2, now), now)
        return { storage: new Map([['sb-test-auth-token', JSON.stringify({ user: { id: OWNER } })]]), before, after, edition: before, full: false,
          marks: null as unknown as OwnTextMarksSync, cards: null as unknown as OwnTextCardsSync, list: [] as LabHighlight[], rows: [] as ChatConversation[], waiting: [] as Array<() => void> }
      })
      let here = 0
      const use = (n: number) => {
        const from = devices[here], to = devices[n]
        full = false
        from.storage = new Map(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).map(key => [key, localStorage.getItem(key)!]))
        localStorage.clear(); for (const [key, value] of to.storage) localStorage.setItem(key, value)
        here = n; full = to.full
      }
      localStorage.clear(); for (const [key, value] of devices[0].storage) localStorage.setItem(key, value)
      const textOf = (d: typeof devices[0]) => d.edition === d.after ? now : old
      const open = (d: typeof devices[0]) => {
        try { d.marks = new OwnTextMarksSync(HEX, OWNER, d.edition, async () => 'token', fetchImpl, FILE); d.cards = new OwnTextCardsSync(HEX, OWNER, d.edition, async () => 'token', fetchImpl, FILE) } catch { full = d.full = false; d.marks = new OwnTextMarksSync(HEX, OWNER, d.edition, async () => 'token', fetchImpl, FILE); d.cards = new OwnTextCardsSync(HEX, OWNER, d.edition, async () => 'token', fetchImpl, FILE) }
        d.list = d.marks.read(); d.rows = d.cards.read(); d.waiting = []
        d.marks.changed(d.list)
      }
      const saveMarks = (d: typeof devices[0]) => { if (d.marks.changed(d.list)) { for (const done of d.waiting) done(); d.waiting = [] } }
      use(1); open(devices[1]); use(0); open(devices[0])
      const place = (d: typeof devices[0], length = 1 + roll.int(6)) => {
        const text = textOf(d)
        for (;;) { const p = roll.int(text.length), words = text[p].words, from = roll.int(words.length), chosen = words.slice(from, from + length)
          if (chosen.every(word => word.id >= 0)) { const cuts = cutsOf(text), chapter = cuts.filter(at => at <= p).length, own = p - cuts[chapter - 1]
            return { range: { chapterNumber: chapter, paragraphIndex: own, fromWord: from, endParagraphIndex: own, toWord: from + chosen.length }, chosen } } }
      }
      const act: Record<string, (d: typeof devices[0]) => void | Promise<void>> = {
        other: () => use(1 - here),
        mark: d => { const point = roll.next() < .3, long = roll.next() < .25, { range, chosen } = place(d, point ? 1 : undefined), id = `hl-${1000 + made}-m${made++}`, at = ++clock, n = here
          d.list = [...d.list, { id, bookId: userBookId(HEX), editionKey: 'own-en', ...range, ...(point ? { toWord: range.fromWord } : {}), text: point ? '' : chosen.map(word => word.text).join(' '), color: 'gold', updatedAt: at, ...(point || long ? { note: (long ? 'n'.repeat(4001) : 'note') + at } : {}) }]
          d.waiting.push(() => truth.set(id, { words: new Set(chosen.map(word => word.id)), point, long, device: n, at, gone: 0, marker: point || long ? String(at) : '' })); saveMarks(d) },
        chapter: d => { const text = textOf(d), number = 1 + roll.int(cutsOf(text).length), words = new Set(beginning(text, number)); if (!words.size) return
          const long = roll.next() < .25, id = `hl-${1000 + made}-c${made++}`, at = ++clock, n = here
          d.list = [...d.list, { id, bookId: userBookId(HEX), editionKey: 'own-en', kind: 'chapter', chapterNumber: number, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0, text: '', color: 'gold', updatedAt: at, note: (long ? 'n'.repeat(4001) : 'chapter') + at }]
          d.waiting.push(() => truth.set(id, { words, chapter: true, point: false, long, device: n, at, gone: 0, marker: String(at) })); saveMarks(d) },
        card: d => { const long = roll.next() < .25, { range, chosen } = place(d), id = `card-${made++}`, at = ++clock, conversation = cardConversationId(id), messages = [{ id: `${conversation}:0`, role: 'assistant' as const, content: (long ? 'c'.repeat(12_001) : 'An answer.') + at, timestamp: at, bookId: userBookId(HEX), chapterNumber: range.chapterNumber, paragraphIndex: range.paragraphIndex, highlightedText: chosen.map(word => word.text).join(' ') }]
          const row = { id: conversation, bookId: userBookId(HEX), chapterNumber: range.chapterNumber, paragraphIndex: range.paragraphIndex, startTimestamp: at, endTimestamp: at, messages, preview: messages[0].content.slice(0, 80), card: { id, kind: 'explain', chapterNumber: range.chapterNumber, at, u: at, anchor: { editionKey: 'own-en', ...range }, text: messages[0].highlightedText } } as ChatConversation
          const next = [...d.cards.read(), row]
          if (d.cards.persist(next)) { d.rows = d.cards.read(); truth.set(id, { words: new Set(chosen.map(word => word.id)), point: false, long, device: here, at, gone: 0, marker: String(at) }) } },
        edit: d => { if (!d.list.length) return; const id = roll.pick(d.list).id, at = ++clock, long = roll.next() < .4, n = here
          d.list = d.list.map(item => item.id === id ? { ...item, note: (long ? 'n'.repeat(4001) : 'edit') + at, updatedAt: at } : item)
          d.waiting.push(() => { const known = truth.get(id); if (known && at > known.at) Object.assign(known, { long, device: n, at, marker: String(at) }) }); saveMarks(d) },
        follow: d => { const rows = d.cards.read().filter(row => row.card); if (!rows.length) return; const chosen = roll.pick(rows), at = ++clock, long = roll.next() < .3
          const next = d.cards.read().map(row => row.id === chosen.id ? { ...row, endTimestamp: at, messages: [...row.messages, { ...row.messages[0], id: `${row.id}:${row.messages.length}`, content: (long ? 'c'.repeat(12_001) : 'More.') + at, timestamp: at }].map((message, i) => { const { highlightedText, ...rest } = message; return i ? rest : { ...rest, highlightedText } }), card: { ...row.card!, u: at } } : row)
          if (d.cards.persist(next)) Object.assign(truth.get(chosen.card!.id)!, { long: long || truth.get(chosen.card!.id)!.long && chosen.messages.some(message => message.content.length > 12_000), device: here, at, marker: String(at) }) },
        remove: d => { if (!d.list.length) return; const id = roll.pick(d.list).id, next = d.list.filter(item => item.id !== id), at = ++clock
          if (d.marks.changed(next)) { for (const done of d.waiting) done(); d.waiting = []; d.list = next; truth.get(id)!.gone = at } },
        discard: d => { const rows = d.cards.read().filter(row => row.card); if (!rows.length) return; const row = roll.pick(rows), at = ++clock; if (d.cards.deleteCard(row.id)) truth.get(row.card!.id)!.gone = at },
        sync: async d => { await d.marks.sync(); await d.cards.sync() },
        heard: d => { d.list = mergeIncomingLabMarks(d.list, d.marks.forList(), HEX, d.edition, d.marks.onlyHere()); saveMarks(d) },
        save: saveMarks,
        reopen: d => { d.marks.dispose(); d.cards.dispose(); d.edition = roll.next() < .7 ? d.after : d.before; open(d) },
        earlier: d => { if (d.edition === d.after) { knowEarlierText(d.after, d.before); d.marks.earlierTextKnown(); d.cards.earlierTextKnown() } },
        full: d => { full = d.full = !d.full },
        offline: () => { offline = !offline },
      }
      const names = Object.keys(act)
      const look = () => {
        const d = devices[here], text = textOf(d)
        for (const mark of d.marks.read()) { const known = truth.get(mark.id); if (known && !idsAt(text, mark, known).some(own(known))) say('mark drawn on other words') }
        for (const row of d.cards.read()) { const known = truth.get(row.card!.id); if (known && !idsAt(text, row.card!.anchor!, known).some(own(known))) say('card drawn on other words') }
        for (const item of [...server.marks, ...server.cards]) if (!('gone' in item) && item.v === 'text-v1') { const known = truth.get(item.id); if (known && !idsAt(item.anchor.converter === 2 ? now : old, item.anchor as never, known).some(own(known))) say('account given other words') }
      }
      for (let step = 0; step < 40; step++) { const name = roll.pick(names); steps.push(name + here); await act[name](devices[here]); look() }
      offline = false
      for (let round = 0; round < 3; round++) for (const n of [0, 1]) { use(n); full = devices[n].full = false; if (!round) saveMarks(devices[n]); await act.sync(devices[n]); act.heard(devices[n]); look() }
      for (const n of [0, 1]) {
        use(n)
        const d = devices[n], seen = new Map([...d.marks.read().map(item => [item.id, item.note ?? ''] as const), ...d.cards.read().map(row => [row.card!.id, row.messages.map(message => message.content).join()] as const), ...[...d.marks.unplacedMarks(), ...d.cards.unplacedCards()].map(item => [item.id, item.note ?? ''] as const)])
        for (const [id, known] of truth) {
          if (known.gone > known.at) { if (seen.has(id) && n !== known.device) say('removed, yet seen'); continue }
          if (known.gone) continue
          if (n === known.device && !seen.get(id)?.includes(known.marker)) say(`${id.startsWith('card') ? 'card' : 'mark'} lost where it was written`)
          if (!known.long && !truth.get(id)!.long && n !== known.device && !id.startsWith('card') && !seen.has(id)) say('mark not seen on the other device')
        }
        if ([...server.marks, ...server.cards].some(item => 'gone' in item && !truth.get(item.id)?.gone)) say('deleted unasked')
        d.marks.dispose(); d.cards.dispose()
      }
    }
  } finally { Storage.prototype.setItem = write; date.mockRestore() }
  expect([...wrong].map(([what, runs]) => `${what} in ${runs.length}: ${runs.sort((a, b) => a.length - b.length)[0]}`)).toEqual([])
}, Math.max(120_000, RUNS * 30))
