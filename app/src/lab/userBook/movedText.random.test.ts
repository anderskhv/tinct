// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { LabHighlight } from '../labHighlights'
import { knowEarlierText, movedRange } from './movedText'
import { OwnTextMarksSync, textMarkOf, type TextItem } from './ownTextMarksSync'
import { userBookId } from './userBookId'
import type { UserBookEdition } from './userEdition'

/**
 * Two rules, over random books and random orders of events (28 Dec 2026: fixing one order at a time let the next one
 * through). A mark is drawn on its own words or not at all, and only a mark the reader removed is ever deleted.
 */
const HEX = 'cd'.repeat(12), OWNER = 'owner-a', FILE = 'a'.repeat(32)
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
  const now: Paragraph[] = old.map(paragraph => ({ page: paragraph.page, words: paragraph.words.flatMap(word => {
    const r = roll.next() / (noise || 1e-9)
    return r < 1 ? [{ id: word.id, text: roll.pick(VOCABULARY) }] : r < 1.5 ? [{ id: word.id, text: word.text + 'x' }] : r < 1.7 ? [] : r < 1.9 ? [word, { id: -1, text: roll.pick(VOCABULARY) }] : [word]
  }) })).filter(paragraph => paragraph.words.length)
  if (roll.next() < .7) now.unshift({ page: 1, words: [{ id: -1, text: 'TITLE' }, { id: -1, text: 'here' }] })
  if (roll.next() < .7) { const i = 1 + roll.int(now.length - 2); now.splice(i, 2, { page: now[i].page, words: [...now[i].words, ...now[i + 1].words] }) }
  if (roll.next() < .5) now.splice(roll.int(now.length), 1)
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

it('only what the reader removed is deleted, and everything else is on the page or in the notes list', async () => {
  const wrong: string[] = []
  const write = Storage.prototype.setItem
  let full = false
  Storage.prototype.setItem = function (key: string, value: string) { if (full && key.includes('canonical') && value.length > (this.getItem(key)?.length ?? 0)) throw new DOMException('full', 'QuotaExceededError'); write.call(this, key, value) }
  try {
    for (let seed = 1; seed <= 400; seed++) {
      localStorage.clear(); localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } }))
      const roll = dice(seed * 104729), { old, now } = twice(roll, .03), before = book('pdf', 10, old), after = book('ocr', 2, now)
      let made = 0, offline = false, edition = before
      const mark = (): LabHighlight => { const p = roll.int(old.length), words = old[p].words, from = roll.int(words.length - 3), to = from + 1 + roll.int(3), id = made++
        return { id: `hl-${1000 + id}-m${id}`, bookId: userBookId(HEX), editionKey: 'own-en', chapterNumber: 1, paragraphIndex: p, fromWord: from, endParagraphIndex: p, toWord: to, text: words.slice(from, to).map(word => word.text).join(' '), color: 'gold', updatedAt: 1000 } }
      const account = { marks: [mark(), mark(), mark()].map(item => textMarkOf(item, HEX, before)!) as TextItem[], rev: 1 }
      const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
        if (offline) throw new Error('offline')
        const answer = (status = 200) => new Response(JSON.stringify({ marks: account.marks, rev: account.rev, fileId: FILE }), { status })
        if (init?.method !== 'PUT') return answer()
        const sent = JSON.parse(String(init.body))
        if (sent.rev !== account.rev) return answer(409)
        account.marks = sent.marks; account.rev++
        return answer()
      }) as typeof fetch
      const open = () => new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl, FILE)
      let sync = open(), list = sync.read()
      const removed = new Set<string>(), long = new Set<string>(), steps: string[] = []
      sync.changed(list)
      const act: Record<string, () => void | Promise<void>> = {
        elsewhere: () => { account.marks = [...account.marks, textMarkOf(mark(), HEX, before)!]; account.rev++ },
        sync: () => sync.sync(),
        heard: () => { list = sync.read() },
        save: () => { sync.changed(list) },
        remove: () => { if (!list.length) return; const id = roll.pick(list).id, next = list.filter(item => item.id !== id); if (sync.changed(next)) { removed.add(id); long.delete(id); list = next } },
        lengthen: () => { if (!list.length) return; const id = roll.pick(list).id, next = list.map(item => item.id === id ? { ...item, note: 'n'.repeat(4001), updatedAt: Date.now() + steps.length } : item); if (sync.changed(next)) { long.add(id); list = next } },
        reopen: () => { sync.dispose(); edition = roll.next() < .7 ? after : before; sync = open(); list = sync.read(); sync.changed(list) },
        earlier: () => { if (edition === after) { knowEarlierText(after, before); sync.earlierTextKnown() } },
        full: () => { full = !full },
        offline: () => { offline = !offline },
        look: () => { sync.read(); sync.unplacedMarks() },
      }
      for (let step = 0; step < 25; step++) { const name = roll.pick(Object.keys(act)); steps.push(name); await act[name]() }
      full = offline = false
      await sync.sync(); await sync.sync()
      const shown = new Set([...sync.read(), ...sync.unplacedMarks()].map(item => item.id)), record = new Map(sync.record().map(item => [item.id, item]))
      const deleted = account.marks.filter(item => 'gone' in item && !removed.has(item.id)), unseen = account.marks.filter(item => !('gone' in item) && !shown.has(item.id)), cut = [...long].filter(id => record.get(id)?.note?.length !== 4001)
      if (deleted.length || unseen.length || cut.length) wrong.push(`${seed}: ${deleted.length} deleted, ${unseen.length} unseen, ${cut.length} notes lost after ${steps.join(' ')}`)
      sync.dispose()
    }
  } finally { Storage.prototype.setItem = write }
  expect(wrong).toEqual([])
}, 60_000)
