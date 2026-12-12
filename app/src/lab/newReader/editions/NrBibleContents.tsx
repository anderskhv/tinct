/**
 * The Bible's contents in the new reader (DESIGN-RULES.md 10.1, 10.5; STATES.md F117–F127): one level per view
 * (drill-in), not production's one nested tree. The levels are the edition's own sections tree, as production's
 * contents reads it (`labContentsTree.ts`): the top (both testaments and their groups), a group (its books), a book
 * (its chapters, each titled by its first line). A crumb line names the way down; "your place · Psalm 23 ↩" goes back
 * to the reader's chapter. Read ticks, counts and the ochre dash come from production's finished chapters and marks.
 *
 * Drawn inside S2's contents panel (`panels/NrContents.tsx`), in place of its flat chapter list, for the Bible only.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Section } from '../../../types'
import type { LabChapter } from '../../labSource'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { bibleChapterLabel, bibleTitleParts } from './bible'
import { NrMarkCounts } from '../panels/NrMarkCounts'

/** The desktop chapter row: the number's column, and the room kept at the right for the place's percentage (F121). */
const TITLE_NUMBER = 42
const TITLE_RESERVE = 57.6

/** One book of the tree: its name and chapter numbers, in reading order. */
interface TreeBook { name: string; chapters: number[] }
interface TreeGroup { name: string; books: TreeBook[] }
interface TreeTestament { name: string; groups: TreeGroup[] }

/** The sections tree as testaments → groups → books (a testament's books with no group stand in one unnamed group). */
export function bibleTree(sections: readonly Section[] | undefined): TreeTestament[] {
  return (sections ?? []).map(testament => {
    const groups: TreeGroup[] = []
    const loose: TreeBook[] = []
    for (const section of testament.sections ?? []) {
      if (section.chapters?.length) loose.push({ name: section.title, chapters: [...section.chapters] })
      else groups.push({ name: section.title, books: (section.sections ?? []).filter(book => book.chapters?.length).map(book => ({ name: book.title, chapters: [...(book.chapters ?? [])] })) })
    }
    if (loose.length) groups.unshift({ name: testament.title, books: loose })
    return { name: testament.title, groups: groups.filter(group => group.books.length) }
  }).filter(testament => testament.groups.length)
}

/** First lines of every chapter of a translation (scripts/build-bible-first-lines.mjs), loaded once per translation. */
const firstLines = new Map<string, Promise<Record<string, string>>>()
export function loadBibleFirstLines(editionKey: string): Promise<Record<string, string>> {
  let request = firstLines.get(editionKey)
  if (!request) {
    request = fetch(`/data/bible-first-lines/${encodeURIComponent(editionKey)}.json`)
      .then(response => response.ok ? response.json() as Promise<Record<string, string>> : {})
      .catch(() => ({}))
    firstLines.set(editionKey, request)
  }
  return request
}
export function useBibleFirstLines(editionKey: string): Record<string, string> | null {
  const [lines, setLines] = useState<{ key: string; lines: Record<string, string> } | null>(null)
  useEffect(() => {
    let live = true
    void loadBibleFirstLines(editionKey).then(found => { if (live) setLines({ key: editionKey, lines: found }) })
    return () => { live = false }
  }, [editionKey])
  return lines?.key === editionKey ? lines.lines : null
}

type View = { level: 'top' } | { level: 'group'; t: number; g: number } | { level: 'book'; t: number; g: number; b: number }


export interface NrBibleContentsProps {
  phone: boolean
  editionKey: string
  sections: readonly Section[]
  chapters: readonly LabChapter[]
  current: number
  percent: number
  finished: ReadonlySet<number>
  marked: ReadonlySet<number>
  /** The reader's highlights and notes per chapter, counted on each row (owner ruling 10 Dec 2026; was an ochre dash). */
  marks?: ReadonlyMap<number, { highlights: number; notes: number }>
  /** S2's front matter rows (Title page, Introduction), drawn at the top level. */
  front: ReactNode
  onSelectChapter: (chapter: number) => void
  onWarmChapter: (chapter: number) => void
}

export function NrBibleContents(props: NrBibleContentsProps) {
  const t = useReaderText()
  const { phone, current } = props
  // The chapter being read is the current row, never a read one (as S2's rows).
  const finished = useMemo(() => new Set([...props.finished].filter(number => number !== current)), [props.finished, current])
  const tree = useMemo(() => bibleTree(props.sections), [props.sections])
  const lines = useBibleFirstLines(props.editionKey)
  const titles = useMemo(() => new Map(props.chapters.map(chapter => [chapter.number, chapter.title])), [props.chapters])
  // Where the reader is: testament, group and book indexes.
  const here = useMemo(() => {
    for (let ti = 0; ti < tree.length; ti++) for (let gi = 0; gi < tree[ti].groups.length; gi++) {
      const bi = tree[ti].groups[gi].books.findIndex(book => book.chapters.includes(current))
      if (bi >= 0) return { t: ti, g: gi, b: bi }
    }
    return null
  }, [tree, current])
  const [view, setView] = useState<View>(() => here ? { level: 'book', ...here } : { level: 'top' })
  // The phone's one list: the book whose chapters stand at its top (null: the reader's own book).
  const [phoneBook, setPhoneBook] = useState<{ t: number; g: number; b: number } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const place = bibleChapterLabel(titles.get(current) ?? '')

  const readOf = (chapters: readonly number[]) => chapters.filter(number => finished.has(number)).length
  // Rows count the reader's marks (owner ruling 10 Dec 2026): a book or group sums its chapters.
  const marksOf = (chapters: readonly number[]) => chapters.reduce((sum, number) => {
    const row = props.marks?.get(number)
    return row ? { highlights: sum.highlights + row.highlights, notes: sum.notes + row.notes } : sum
  }, { highlights: 0, notes: 0 })
  const allChapters = (group: TreeGroup) => group.books.flatMap(book => book.chapters)
  const range = (group: TreeGroup) => group.books.length > 1 ? `${group.books[0].name} – ${group.books[group.books.length - 1].name}` : group.books[0]?.name ?? ''
  const holds = (view: { t: number; g?: number; b?: number }) => !!here && here.t === view.t && (view.g === undefined || here.g === view.g) && (view.b === undefined || here.b === view.b)

  // The book's list opens with the current row sixth from the top (phone: eighth; R-203); every other view at its top.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    // A list that fits is drawn without the fade at its foot (F118: the last group in full ink).
    list.dataset.fits = list.scrollHeight <= list.clientHeight + 1 ? '1' : '0'
    if (view.level !== 'book' || !holds(view) || (phone && phoneBook)) { list.scrollTop = 0; list.dataset.top = '1'; return }
    const book = tree[view.t].groups[view.g].books[view.b]
    const index = book.chapters.indexOf(current)
    const first = Math.max(0, index - (phone ? 7 : 5))
    const row = list.querySelector<HTMLElement>(`[data-testid="nr-contents-row"][data-chapter="${book.chapters[first]}"]`)
    list.scrollTop = row && first > 0 ? Math.max(0, row.offsetTop - 12) : 0
    list.dataset.top = list.scrollTop > 0 ? '0' : '1'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, tree, current, phone, lines, phoneBook])

  // A long first line is cut at a word, "…" after it and its ✓ kept, to the room the desktop row leaves before the place's
  // percentage (F121, F123: "…Solomon, which… ✓", "…the burden…"); the phone cuts at the letter as CSS does (F126).
  const [cuts, setCuts] = useState<Record<string, string>>({})
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || phone || view.level !== 'book') { setCuts(previous => Object.keys(previous).length ? {} : previous); return }
    let cancelled = false
    const run = () => {
      const ctx = !cancelled ? document.createElement('canvas').getContext('2d') : null
      if (!ctx) return
      const next: Record<string, string> = {}
      list.querySelectorAll<HTMLElement>('[data-testid="nr-contents-row"]').forEach(row => {
        const title = row.querySelector<HTMLElement>('[data-testid="nr-contents-row-title"]')
        const full = row.dataset.label ?? ''
        if (!title || !full || !row.dataset.chapter) return
        const style = getComputedStyle(title)
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const tick = row.querySelector('[data-testid="nr-contents-row-tick"]') ? ctx.measureText(' ✓').width : 0
        const room = row.clientWidth - TITLE_NUMBER - TITLE_RESERVE
        if (ctx.measureText(full).width + tick <= room) return
        const words = full.replace(/…$/, '').split(' ')
        while (words.length > 1) {
          words.pop()
          const shown = words.join(' ').replace(/[,;:—–-]+$/, '') + '…'
          if (ctx.measureText(shown).width + tick <= room) { next[row.dataset.chapter] = shown; return }
        }
      })
      setCuts(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
    }
    if (!document.fonts || document.fonts.status === 'loaded') run(); else void document.fonts.ready.then(run)
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, lines, phone, finished])

  const testamentLabel = (name: string, short: boolean) => short ? name.replace(/\bTestament\b/, 'Test.') : name
  const crumbs: Array<{ label: string; shown: string; go: View }> = [{ label: 'Bible', shown: 'Bible', go: { level: 'top' } }]
  if (view.level !== 'top') {
    const testament = tree[view.t]
    const group = testament.groups[view.g]
    crumbs.push({ label: testament.name, shown: testamentLabel(testament.name, phone), go: { level: 'top' } })
    crumbs.push({ label: group.name, shown: phone && view.level === 'book' ? group.name.split(/\s+/)[0] : group.name, go: { level: 'group', t: view.t, g: view.g } })
    if (view.level === 'book') {
      const book = group.books[view.b]
      crumbs.push({ label: book.name, shown: book.name, go: view })
    }
  }
  // The phone has no way-back link (owner ruling 11 Dec 2026: "remove the 'back to Proverbs 30' link entirely"); the
  // pill above names the place, and contents opens at it.
  const showPlace = !phone && !!here && !(view.level === 'book' && holds(view))
  const crumbLine = <div className="nr-bc-crumb">
    {crumbs.map((crumb, index) => <span key={crumb.label + index} className="nr-bc-crumb-item">
      {index > 0 && <i aria-hidden="true">›</i>}
      <button type="button" className={`nr-bc-crumb-link${index === crumbs.length - 1 ? ' is-here' : ''}`} data-testid="nr-contents-crumb" data-label={crumb.label}
        aria-current={index === crumbs.length - 1 ? 'location' : undefined} onClick={() => setView(crumb.go)}>{crumb.shown}</button>
    </span>)}
    {showPlace && here && <button type="button" className="nr-bc-place" data-testid="nr-contents-your-place" onClick={() => setView({ level: 'book', ...here })}>
      {t('nr.bible.yourPlace')} · <b>{place}</b> ↩
    </button>}
  </div>

  // ── A book: its head and its chapters ─────────────────────────────────────────────────────────────────────────────
  let head: ReactNode = null
  let body: ReactNode = null
  if (view.level === 'book') {
    const group = tree[view.t].groups[view.g]
    const book = group.books[view.b]
    const read = readOf(book.chapters)
    // "150 psalms · 18 read": the Psalms count their chapters as psalms, in the book's own word (QUESTIONS.md Q-S7-11).
    const counted = read ? t('nr.bible.chaptersRead', { n: book.chapters.length, m: read }) : t('nr.bible.chapters', { n: book.chapters.length })
    const count = /^psalms?$/i.test(book.name) ? counted.replace(/^(\d+)\s+\S+/, '$1 psalms') : counted
    head = <div className="nr-bc-head">
      <span className="nr-bc-head-title" data-testid="nr-contents-book-title">{book.name}</span>
      <span className="nr-bc-head-count" data-testid="nr-contents-book-count">{count}</span>
      <button type="button" className="nr-bc-head-other" data-testid="nr-contents-other-books" onClick={() => setView({ level: 'group', t: view.t, g: view.g })}>{t('nr.bible.otherBooks')}</button>
    </div>
    body = book.chapters.map(number => {
      const title = titles.get(number) ?? ''
      const local = bibleTitleParts(title)?.number ?? number
      const label = lines?.[String(number)] ?? bibleChapterLabel(title)
      const isRead = finished.has(number)
      const isCurrent = number === current
      return <button type="button" key={number} className={`nr-bc-ch${isRead ? ' is-read' : ''}${isCurrent ? ' is-current' : ''}`}
        data-testid="nr-contents-row" data-chapter={number} data-label={label} aria-current={isCurrent ? 'true' : undefined}
        onPointerEnter={() => props.onWarmChapter(number)} onClick={() => props.onSelectChapter(number)}>
        <span className="nr-bc-no" data-testid="nr-contents-row-number">{local}</span>
        {/* The phone cuts a long line at the letter, "…" in CSS (F126, F127): designed clipping (COMPARE.md § 9, data-audit).
            The ✓ stands after the cut, never inside it, so every read chapter shows one (owner, 11 Dec 2026: "✓ on only
            some"). */}
        <span className="nr-bc-tt" data-audit="clip-ok"><span data-testid="nr-contents-row-title">{cuts[String(number)] ?? label}</span></span>
        {isRead && <span className="nr-bc-tick" data-testid="nr-contents-row-tick">✓</span>}
        <NrMarkCounts marks={marksOf([number])} />
        <span className="nr-bc-fo">{isCurrent && <span data-testid="nr-contents-row-percent">{props.percent}%</span>}</span>
      </button>
    })
  }

  // ── A group: its books, then the next group ───────────────────────────────────────────────────────────────────────
  if (view.level === 'group') {
    const group = tree[view.t].groups[view.g]
    const next = tree[view.t].groups[view.g + 1] ? { t: view.t, g: view.g + 1 } : tree[view.t + 1] ? { t: view.t + 1, g: 0 } : null
    const nextGroup = next ? tree[next.t].groups[next.g] : null
    body = <>
      {group.books.map((book, b) => {
        const read = readOf(book.chapters)
        const isCurrent = holds({ t: view.t, g: view.g, b })
        const all = read === book.chapters.length
        const status = isCurrent ? <b>{place}</b> : all ? t('nr.bible.read') : read ? t('nr.bible.chaptersOfRead', { n: read, total: book.chapters.length }) : t('nr.bible.chapters', { n: book.chapters.length })
        return <button type="button" key={book.name} className={`nr-bc-row${all ? ' is-read' : ''}${isCurrent ? ' is-current' : ''}`} data-testid="nr-contents-row" data-label={book.name}
          aria-current={isCurrent ? 'true' : undefined} onClick={() => setView({ level: 'book', t: view.t, g: view.g, b })}>
          <span className="nr-bc-name">{book.name}</span>
          <NrMarkCounts marks={marksOf(book.chapters)} />
          <span className={`nr-bc-status${isCurrent ? ' is-place' : ''}`} data-testid="nr-contents-row-status">{status}</span>
          <span className="nr-bc-chev" aria-hidden="true">›</span>
        </button>
      })}
      {next && nextGroup && <button type="button" className="nr-bc-next" data-testid="nr-contents-row" data-label={nextGroup.name} onClick={() => setView({ level: 'group', ...next })}>
        <span className="nr-bc-name">{nextGroup.name}</span>
        <i className="nr-bc-range" data-testid="nr-contents-row-range">{range(nextGroup)}</i>
        <span className="nr-bc-chev" aria-hidden="true">›</span>
      </button>}
    </>
  }

  // ── The top: front matter, then each testament's groups ───────────────────────────────────────────────────────────
  if (view.level === 'top') {
    body = <>
      {props.front}
      {tree.map((testament, ti) => <section key={testament.name} className="nr-bc-testament">
        <div className="nr-bc-heading"><h3 data-testid="nr-contents-heading">{testament.name}</h3>
          <span data-testid="nr-contents-heading-count">{t('nr.bible.books', { n: testament.groups.reduce((sum, group) => sum + group.books.length, 0) })}</span></div>
        {testament.groups.map((group, gi) => {
          const isCurrent = holds({ t: ti, g: gi })
          // Counted in chapters, as a book's row and a book's head count them (owner, 11 Dec 2026: "Gospels 1 of 4 read"
          // counted only books with every chapter read, so History showed nothing while Acts inside said "23 of 28 read").
          const groupChapters = allChapters(group)
          const chaptersRead = readOf(groupChapters)
          const groupStatus = chaptersRead === groupChapters.length ? t('nr.bible.read') : chaptersRead ? t('nr.bible.chaptersOfRead', { n: chaptersRead, total: groupChapters.length }) : ''
          return <button type="button" key={group.name} className={`nr-bc-row is-group${isCurrent ? ' is-current' : ''}`} data-testid="nr-contents-row" data-label={group.name}
            aria-current={isCurrent ? 'true' : undefined} onClick={() => setView({ level: 'group', t: ti, g: gi })}>
            <span className="nr-bc-name">{group.name}</span>
            <NrMarkCounts marks={marksOf(allChapters(group))} />
            <i className="nr-bc-range" data-testid="nr-contents-row-range">{range(group)}</i>
            <span className={`nr-bc-status${isCurrent ? ' is-place' : ''}`} data-testid="nr-contents-row-status">{isCurrent ? <b>{place}</b> : groupStatus}</span>
            <span className="nr-bc-chev" aria-hidden="true">›</span>
          </button>
        })}
      </section>)}
    </>
  }

  // ── The phone: one list (owner ruling 11 Dec 2026, mock-up "a": "the current book's chapters first, then all books
  // grouped by Old/New Testament in one scroll"; "that list also needs to show highlights and notes for each line").
  // No groups, no crumbs, no "other books", no way-back link: a book's row shows its chapters here, at the top. ───────
  if (phone) {
    const shown = phoneBook ?? (here ? { t: here.t, g: here.g, b: here.b } : null)
    const book = shown ? tree[shown.t]?.groups[shown.g]?.books[shown.b] : null
    const books = tree.map((testament, ti) => ({ testament, ti, books: testament.groups.flatMap((group, gi) => group.books.map((entry, bi) => ({ entry, key: { t: ti, g: gi, b: bi } }))) }))
    const status = (chapters: readonly number[], isCurrent: boolean) => {
      const read = readOf(chapters)
      if (isCurrent) return <b>{place}</b>
      return read === chapters.length ? t('nr.bible.read') : read ? t('nr.bible.chaptersOfRead', { n: read, total: chapters.length }) : t('nr.bible.chapters', { n: chapters.length })
    }
    // The quick jumps (owner, 12 Dec 2026: "I miss the quick navigation at the top that the production table of contents
    // has, Bible, NT, History, Acts"): the shown book, then each testament and its groups. Production's sticky path
    // names the visible chapter's branches; here one row names every branch and jumps to it.
    const jumps: NrJump[] = []
    if (book) jumps.push({ id: 'book', label: book.name, kind: 'book' })
    tree.forEach((testament, ti) => {
      jumps.push({ id: `t${ti}`, label: testament.name, kind: 'testament' })
      testament.groups.forEach((group, gi) => { if (group.name !== testament.name) jumps.push({ id: `g${ti}-${gi}`, label: group.name, kind: 'group' }) })
    })
    return <>
      <NrBibleJumps jumps={jumps} listRef={listRef} />
      <div className="nr-c-lst nr-bc-lst is-flat" ref={listRef} data-testid="nr-bible-list"
        onScroll={event => { event.currentTarget.dataset.top = event.currentTarget.scrollTop > 0 ? '0' : '1' }}>
        <div className="nr-c-lin">
          {book && <>
            <div className="nr-bc-heading is-book" data-testid="nr-contents-book-head" data-jump="book"><h3 data-testid="nr-contents-book-title">{book.name}</h3>
              <span data-testid="nr-contents-book-count">{status(book.chapters, false)}</span></div>
            {book.chapters.map(number => {
              const title = titles.get(number) ?? ''
              const local = bibleTitleParts(title)?.number ?? number
              // The chapter's own title ("Proverbs 24", "Psalm 23"), not its first line (owner, 12 Dec 2026).
              const label = bibleChapterLabel(title)
              const isRead = finished.has(number)
              const isCurrent = number === current
              const marks = marksOf([number])
              const marked = marks.highlights > 0 || marks.notes > 0
              return <button type="button" key={number} className={`nr-bc-ch is-phone-row${isRead ? ' is-read' : ''}${isCurrent ? ' is-current' : ''}${marked ? ' has-marks' : ''}`}
                data-testid="nr-contents-row" data-chapter={number} data-label={label} aria-current={isCurrent ? 'true' : undefined}
                onPointerEnter={() => props.onWarmChapter(number)} onClick={() => props.onSelectChapter(number)}>
                <span className="nr-bc-no" data-testid="nr-contents-row-number">{local}</span>
                {/* The title and, under it, the reader's counts in words: a row never ends its title for them. */}
                <span className="nr-bc-tx">
                  <span className="nr-bc-tl">
                    <span className="nr-bc-tt" data-audit="clip-ok"><span data-testid="nr-contents-row-title">{label}</span></span>
                    {isRead && <span className="nr-bc-tick" data-testid="nr-contents-row-tick">✓</span>}
                  </span>
                  <NrMarkCounts marks={marks} />
                </span>
                <span className="nr-bc-fo">{isCurrent && <span data-testid="nr-contents-row-percent">{props.percent}%</span>}</span>
              </button>
            })}
          </>}
          <div className="nr-bc-front">{props.front}</div>
          {books.map(({ testament, ti, books: list }) => <section key={testament.name} className="nr-bc-testament">
            <div className="nr-bc-heading" data-jump={`t${ti}`}><h3 data-testid="nr-contents-heading">{testament.name}</h3>
              <span data-testid="nr-contents-heading-count">{t('nr.bible.books', { n: list.length })}</span></div>
            {list.map(({ entry, key }) => {
              const isCurrent = holds(key)
              const isShown = !!shown && shown.t === key.t && shown.g === key.g && shown.b === key.b
              return <button type="button" key={entry.name} className={`nr-bc-row${readOf(entry.chapters) === entry.chapters.length ? ' is-read' : ''}${isCurrent ? ' is-current' : ''}`}
                data-testid="nr-contents-row" data-label={entry.name} data-jump={key.b === 0 && testament.groups[key.g].name !== testament.name ? `g${key.t}-${key.g}` : undefined}
                aria-current={isCurrent && !(isShown && book?.chapters.includes(current)) ? 'true' : undefined} aria-expanded={isShown}
                onClick={() => setPhoneBook(holds(key) ? null : key)}>
                <span className="nr-bc-name">{entry.name}</span>
                <NrMarkCounts marks={marksOf(entry.chapters)} />
                <span className={`nr-bc-status${isCurrent ? ' is-place' : ''}`} data-testid="nr-contents-row-status">{status(entry.chapters, isCurrent)}</span>
              </button>
            })}
          </section>)}
        </div>
      </div>
    </>
  }

  return <>
    {crumbLine}
    {head}
    <div className={`nr-c-lst nr-bc-lst${head ? ' has-head' : ''}`} ref={listRef}
      onScroll={event => { event.currentTarget.dataset.top = event.currentTarget.scrollTop > 0 ? '0' : '1' }}>
      <div className="nr-c-lin">{body}</div>
    </div>
  </>
}

/** One quick jump of the phone's Bible contents: the shown book, a testament, or one of its groups. */
interface NrJump { id: string; label: string; kind: 'book' | 'testament' | 'group' }

/**
 * The phone's quick navigation, one row under the tabs (owner, 12 Dec 2026): chips for the shown book, each testament
 * and each group ("Old Testament", "Wisdom", "New Testament", "History" …). A chip scrolls the list to that heading
 * (a group to its first book); the chips whose part of the list is at the top stand in ink, the others in meta grey, and
 * the row follows the list, so it reads as the path to where the reader is looking (Bible › New Testament › History).
 */
function NrBibleJumps({ jumps, listRef }: { jumps: readonly NrJump[]; listRef: { current: HTMLDivElement | null } }) {
  const t = useReaderText()
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set(['book']))
  const rowRef = useRef<HTMLElement>(null)
  const anchor = useCallback((id: string) => listRef.current?.querySelector<HTMLElement>(`[data-jump="${id}"]`) ?? null, [listRef])
  // Which anchors the list's top has reached: the last testament, the last group of it and, at the top, the shown book.
  const spy = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const edge = list.getBoundingClientRect().top + 28
    const reached = (id: string) => { const node = anchor(id); return !!node && node.getBoundingClientRect().top <= edge }
    const next = new Set<string>()
    const testaments = jumps.filter(jump => jump.kind === 'testament' && reached(jump.id))
    const lastTestament = testaments[testaments.length - 1]
    if (!lastTestament) next.add('book')
    else {
      next.add(lastTestament.id)
      const own = jumps.filter(jump => jump.kind === 'group' && jump.id.startsWith(`g${lastTestament.id.slice(1)}-`) && reached(jump.id))
      if (own.length) next.add(own[own.length - 1].id)
    }
    setActive(previous => previous.size === next.size && [...next].every(id => previous.has(id)) ? previous : next)
  }, [jumps, listRef, anchor])
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    spy()
    list.addEventListener('scroll', spy, { passive: true })
    return () => list.removeEventListener('scroll', spy)
  }, [listRef, spy])
  // The row follows the list: the deepest chip that is on stays in view.
  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    const chips = [...row.querySelectorAll<HTMLElement>('[data-on="true"]')]
    const chip = chips[chips.length - 1]
    if (!chip) return
    const room = row.getBoundingClientRect(), box = chip.getBoundingClientRect()
    if (box.left < room.left + 12) row.scrollLeft -= room.left + 12 - box.left
    else if (box.right > room.right - 12) row.scrollLeft += box.right - (room.right - 12)
  }, [active])
  const go = (jump: NrJump) => {
    const list = listRef.current
    if (!list) return
    const node = jump.kind === 'book' ? null : anchor(jump.id)
    const top = !node ? 0 : Math.max(0, list.scrollTop + node.getBoundingClientRect().top - list.getBoundingClientRect().top - 10)
    list.scrollTo({ top, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return <nav className="nr-bc-jumps" ref={rowRef} data-testid="nr-contents-jumps" aria-label={t('nr.bible.goTo')}>
    {jumps.map(jump => <button type="button" key={jump.id} className={`nr-bc-jump is-${jump.kind}${active.has(jump.id) ? ' is-on' : ''}`} data-testid="nr-contents-jump" data-jump-to={jump.id}
      data-label={jump.label} data-on={active.has(jump.id) ? 'true' : 'false'} aria-current={active.has(jump.id) ? 'location' : undefined} onClick={() => go(jump)}>{jump.label}</button>)}
  </nav>
}
