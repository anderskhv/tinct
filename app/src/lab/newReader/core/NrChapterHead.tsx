/**
 * The chapter head of the new reader (DESIGN-RULES.md 8.1, 8.2, 5.3a, 6.3; NEW-BEHAVIOUR.md N-01, N-08, N-09):
 * "CHAPTER 1.", the chapter's name in italic (no rule under it since 16 Dec 2026), the line "⁂ primer · summary" and the engraved
 * initial. No book title: it stands on the title page and in the left running head (owner ruling 9 Dec 2026, owner
 * round 1, item 3, option A).
 *
 * It stands where production's heading stands (LabChapterHeading), in painted pages and in the paginators' measuring
 * copies alike, so pages are laid out with it. The root keeps production's class `lab-passage-header` and the
 * heading `lab-passage-headline`: the paginators find the head by them (they hide it on pages that are not the
 * chapter's first, and read the heading's face to load the font). The initial is a float at the end of the head; it
 * reaches into the first paragraph that follows, three lines deep, and the paragraph's first letter is drawn by it
 * (hidden by CSS, kept in the text for selection, narration and highlights).
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNewReaderSeam } from '../../newReaderSeam'
import { localizedUnit } from './text'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import type { NrChapterHeadProps } from './seam'
import { chapterHeadLines } from './text'
import { NrChapterArgument, isArgument } from '../editions/NrChapterArgument'
import { NrFrontispiece, openingFit } from '../opening/NrFrontispiece'
import { NrHeadTwin } from '../editions/NrHeadTwin'
import { initialIsWord, initialLetter, initialMotif, initialSvg, initialsLoaded, loadInitials, printedChapterNumber } from './initials'
import { chapterDividers } from '../../labParagraphStyle'

/** Reads the first paragraph painted after the head, for a chapter whose text the seam does not hold. */
function paintedFirstParagraph(head: HTMLElement | null): string | undefined {
  const scope = head?.parentElement
  const line = scope?.querySelector('.lab-hearing-line')
  return line?.textContent ?? undefined
}

export function NrChapterHead({ title, measuring: measuringAsked = false, busy = false, loading = false }: NrChapterHeadProps & {
  /** The chapter's text is still on its way (NrLoadingLeaf): a plain square stands for the initial. */
  loading?: boolean
}) {
  const seam = useNewReaderSeam()
  const t = useReaderText()
  const ref = useRef<HTMLElement>(null)
  const uid = useId()
  // Production passes `measuring` to the paginators' hidden copies and to the margin reader's painted neighbour
  // chapters alike. Only a copy inside a hidden measuring host is a measuring copy here: a painted neighbour is a page
  // the reader sees, with its controls and names.
  const [inMeasure, setInMeasure] = useState(measuringAsked)
  useLayoutEffect(() => {
    const hidden = measuringAsked && !!ref.current?.closest('[aria-hidden="true"]')
    setInMeasure(previous => previous === hidden ? previous : hidden)
  }, [measuringAsked])
  const measuring = inMeasure
  const chapter = useMemo(() => seam?.chapters.find(entry => entry.title === title), [seam?.chapters, title])
  const chapterNumber = chapter?.number ?? seam?.liveChapter ?? 1
  // A reader's own book: the parts this chapter opens under ("Part One", conversion rules 13 and PDF converter 11), as a
  // small line above its head, as today's reader draws them (LabChapterHeading).
  const dividers = chapterDividers(title)
  // S7: a book that sets its head its own way (the Bible), else the head is built from the title.
  const ownLines = seam?.headLines?.(title, chapterNumber) ?? null
  const raw = ownLines ?? chapterHeadLines(title)
  const lines = { ...raw, unit: localizedUnit(raw.unit, useReaderLanguage()) }
  const layout = seam?.layout ?? 'spread'
  const count = seam?.addressLines?.(chapterNumber) ?? 0
  const known = seam?.firstParagraph(chapterNumber)
  const [painted, setPainted] = useState<string | undefined>(undefined)
  useLayoutEffect(() => {
    if (known != null || measuring || loading) return
    const text = paintedFirstParagraph(ref.current)
    setPainted(previous => previous === text ? previous : text)
  })
  // A measuring copy reserves the initial whenever the chapter's text is not known yet, as a painted page would draw it.
  const plain = !!seam?.plainOpening?.(chapterNumber)
  const letter = plain ? null : initialLetter(known ?? painted) ?? (known == null && (measuring || painted == null) ? 'A' : null)
  const [, setLoaded] = useState(initialsLoaded())
  useLayoutEffect(() => {
    if (initialsLoaded()) return
    let live = true
    void loadInitials().then(() => { if (live) setLoaded(true) })
    return () => { live = false }
  }, [])
  // A letter's address and date lines stand above the initial. The initial's gap (a float it clears) is as tall as those
  // lines are as laid out, a wrapped address included; CSS keeps a one- or two-line fallback (editions/edges.css).
  useLayoutEffect(() => {
    const head = ref.current
    const scope = head?.parentElement
    if (!head || !scope) return
    // The hyphen planner can yield with a full trial paragraph in the stage.
    // Counting it as an address line moves the initial into the body and
    // changes the first page break depending on when the observer runs.
    const addressLines = () => count > 0 ? Array.from(scope.querySelectorAll<HTMLElement>('.lab-hearing-line:not(.is-hyphen-planning)')).slice(0, count) : []
    const measure = () => {
      let room = 0
      // The lines' laid-out heights, fractions kept (a line is 28.9px, not 29: the initial's place is to the pixel), and
      // undone from any scale the book stands in (the docked book is squeezed).
      for (const line of addressLines()) {
        const box = line.getBoundingClientRect()
        room += line.offsetWidth > 0 && box.width > 0 ? box.height * line.offsetWidth / box.width : line.offsetHeight
      }
      if (room > 0) head.style.setProperty('--nr-address-room', `${room}px`)
      else head.style.removeProperty('--nr-address-room')
    }
    measure()
    if (count === 0 || typeof ResizeObserver === 'undefined') return
    // A line that wraps once the font is in, or when the window narrows, changes its height: follow each line. The
    // paginator paints and replaces the lines itself, so a changed line list is followed too.
    // The observer's measure waits for the next frame. Written in its own callback, the room changed the layout of
    // lines being watched in that same frame, and the browser reported a ResizeObserver loop (31 Dec 2026: Frankenstein's
    // letters, every phone open in Chromium; WebKit raises it as a page error now and then, failing
    // check-new-reader-shelf-place). The first measure and a changed line list still write at once, as before.
    let frame = 0
    const sizes = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) })
    const follow = () => { sizes.disconnect(); for (const line of addressLines()) sizes.observe(line); measure() }
    follow()
    const lines = new MutationObserver(follow)
    lines.observe(scope, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(frame); sizes.disconnect(); lines.disconnect() }
  })
  // The lines that belong to the title (a subtitle, "President, Example College") are paragraphs of the text, below this
  // head. They and the head's Primer and Summary change places by a transform alone (editions/styles.css), so no page
  // break, word or place moves; how far the Primer goes down is measured here.
  const aids = seam?.headAids?.(chapterNumber, measuring)
  // A reader's own PDF names its source under the title and keeps the chapter's Primer and Summary under that, as every
  // library and own book does (CLAUDE.md: own books feel like the Tinct library; Anders, 31 Dec 2026: "in an imported
  // book you don't get the primer and summary pills but you should"). N-63 had the source line take their place.
  const chapterAids = !seam?.freeMode
  const aidLines = (chapterAids ? 1 : 0) + (aids ? 1 : 0)
  const credits = aidLines ? seam?.creditLines?.(chapterNumber) ?? 0 : 0
  useLayoutEffect(() => {
    const head = ref.current, scope = head?.parentElement
    if (!head || !scope || !credits || measuring) return
    const lines = () => Array.from(scope.querySelectorAll<HTMLElement>('.lab-hearing-line:not(.is-hyphen-planning)')).slice(0, credits)
    const measure = () => {
      const found = lines()
      let room = 0, below = parseFloat(getComputedStyle(head).marginBottom) || 0
      for (const line of found) {
        const style = getComputedStyle(line), box = line.getBoundingClientRect()
        room += Math.max(below, parseFloat(style.marginTop) || 0) + (line.offsetWidth > 0 && box.width > 0 ? box.height * line.offsetWidth / box.width : line.offsetHeight)
        below = parseFloat(style.marginBottom) || 0
      }
      if (found.length) head.style.setProperty('--nr-credit-room', `${room - (parseFloat(getComputedStyle(found[found.length - 1]).paddingBottom) || 0)}px`)
      else head.style.removeProperty('--nr-credit-room')
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const sizes = new ResizeObserver(measure)
    const follow = () => { sizes.disconnect(); for (const line of lines()) sizes.observe(line); measure() }
    follow()
    const changes = new MutationObserver(follow)
    changes.observe(scope, { childList: true, subtree: true })
    return () => { sizes.disconnect(); changes.disconnect() }
  }, [credits, measuring, layout])
  // The initial is the whole first word ("I"): the page hides the word and its space, not only the letter.
  const wordInitial = !!letter && initialIsWord(known ?? painted)
  const motif = initialMotif(seam?.bookId ?? '', printedChapterNumber(title, chapterNumber))
  const drawing = letter ? initialSvg(letter, motif, uid) : null
  const firstChapter = seam?.chapters?.[0]?.number
  const articleAuthor = firstChapter === chapterNumber ? seam?.articleAuthor : undefined
  // An own PDF's author line stands under its first section's title only (the book's title page), never repeated.
  const headSource = firstChapter === chapterNumber ? seam?.headSource : null
  // S4: the card this line opened is open (its line underlined, its link expanded).
  const card = !measuring && seam?.chapterCard?.at === 'head' && !seam.chapterCard.titlePage && seam.chapterCard.chapterNumber === chapterNumber ? seam.chapterCard.kind : null
  // Every chapter shares the same type. The vignette belongs to the opening
  // only. Biblical books have their own engraving on the half-title.
  const opening = !measuring && !loading && seam?.bookId && !seam.headSource && !articleAuthor && !seam.ownPdf
    && !(lines.name && isArgument(lines.name))
  const vignette = opening && layout === 'phone' && firstChapter === chapterNumber && seam.bookId !== 'bible'
  useLayoutEffect(() => {
    const head = ref.current
    if (!head || !opening) return
    const unit = head.querySelector<HTMLElement>('.nr-head-chapter > span')
    const name = head.querySelector<HTMLElement>('.nr-head-name > span')
    const primer = head.querySelector<HTMLElement>('.nr-primer-run')
    if (!unit) return
    const fit = () => {
      const room = head.clientWidth
      if (!room) return
      // A wrapped line must retain its ordinary setting. In particular, a break can
      // make the measured width look deceptively small at accessibility text sizes.
      const wrapped = (line: HTMLElement) => line.getClientRects().length > 1
        || line.offsetHeight > parseFloat(getComputedStyle(line).fontSize) * 1.65
      const setting = wrapped(unit) || (name && wrapped(name)) ? null
        : openingFit(room, name?.offsetWidth ?? null, unit.offsetWidth, layout === 'phone', primer?.offsetWidth ?? 0)
      if (!setting) {
        delete head.dataset.openingInk
        head.style.removeProperty('--nr-cut-width')
        return
      }
      head.dataset.openingInk = layout
      head.toggleAttribute('data-unit-only', !name)
      head.style.setProperty('--nr-name-scale', String(setting.scale))
      head.style.setProperty('--nr-cut-width', setting.width + 'px')
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    // Scroll mounts several chapters together. Use the observer's initial
    // delivery before paint instead of forcing layout as each one mounts.
    // A paged turn needs the heading synchronously for its leaf copy.
    // Once more in the type the first fit puts on it, which is narrower: the copy is taken before the observer looks.
    if (!observer || (layout !== 'margin' && layout !== 'sideways')) { fit(); if (head.dataset.openingInk) fit() }
    observer?.observe(head)
    return () => {
      observer?.disconnect()
      delete head.dataset.openingInk
      head.style.removeProperty('--nr-name-scale')
      head.style.removeProperty('--nr-cut-width')
    }
  }, [opening, layout, lines.name, lines.unit])
  return <header
    ref={ref}
    className={`lab-passage-header nr-chapter-head${letter ? ' has-initial' : ''}${wordInitial ? ' has-word-initial' : ''}${seam?.initialLines === 2 ? ' has-two-line-initial' : ''}`}
    data-testid={measuring ? undefined : 'nr-chapter-head'}
    // The margin reader's head is book furniture in the text's flow: it stands 84px below the sheet top where the
    // frames draw it at 40px (ERRATA rule 2.3), so the compare reads it as flow (prep-s4.md Q-S4-6; Q-S4-29).
    data-compare={!measuring && (layout === 'margin' || layout === 'sideways') ? 'flow' : undefined}
    data-chapter={chapterNumber}
    data-nr-address-lines={count || undefined}
    data-nr-credits={credits ? aidLines : undefined}
  >
    {seam?.headBefore?.(chapterNumber, measuring)}
    {dividers && <div className="lab-chapter-dividers nr-chapter-dividers" data-testid={measuring ? undefined : 'nr-chapter-dividers'}>
      {dividers.map((divider, index) => <div key={index} className="lab-chapter-divider">
        <p className="lab-chapter-divider-title">{divider.title}</p>
        {divider.lines?.map((line, at) => <p key={at} className="lab-chapter-divider-line">{line}</p>)}
      </div>)}
    </div>}
    <h1 className="lab-passage-headline nr-head-chapter" data-testid={measuring ? undefined : 'nr-head-chapter'}>{opening ? <span>{lines.unit}</span> : lines.unit}</h1>
    {lines.name && (isArgument(lines.name)
      ? <NrChapterArgument text={lines.name} measuring={measuring} />
      : <div className="nr-head-name" data-testid={measuring ? undefined : 'nr-head-name'}>{opening ? <span>{lines.name}</span> : lines.name}</div>)}
    {vignette && <NrFrontispiece bookId={seam.bookId} phone />}
    {/* No rule under the title (Anders, 16 Dec 2026, leather book: the one change to the text page): the title, then
        Primer · Summary directly under it. */}
    {articleAuthor && <div className="nr-article-author">{articleAuthor}</div>}
    {headSource && <div className="nr-pdf-source" data-testid={measuring ? undefined : 'nr-pdf-source'}>{headSource}</div>}
    {chapterAids && <div className={`nr-primer-line${card ? ' is-on' : ''}`} data-testid={measuring ? undefined : 'nr-primer-line'}>
      {/* One inline run, so an open card's underline runs under the whole line (S4, F055). */}
      <span className="nr-primer-run"><span className="nr-ast" data-testid={measuring ? undefined : 'nr-primer-line-mark'} aria-hidden="true">⁂</span>{' '}
      <button type="button" className="nr-head-link" data-testid={measuring ? undefined : 'nr-primer-line-primer'} disabled={busy}
        tabIndex={measuring ? -1 : 0} aria-label={t('start.primerFor', { title })} aria-expanded={card ? card === 'primer' : undefined}
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); if (!measuring) seam?.onPrimer(chapterNumber) }}>{t('card.primer')}</button>
      <span className="nr-sep" aria-hidden="true"> · </span>
      <button type="button" className="nr-head-link" data-testid={measuring ? undefined : 'nr-primer-line-summary'} disabled={busy}
        tabIndex={measuring ? -1 : 0} aria-label={t('start.summaryOf', { title })} aria-expanded={card ? card === 'summary' : undefined}
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); if (!measuring) seam?.onSummary(chapterNumber) }}>{t('card.summary')}</button></span>
    </div>}
    {aids}
    {seam?.headExtra?.(chapterNumber)}
    {layout === 'compare' && !measuring && !loading && <NrHeadTwin
      unit={lines.unit} name={lines.name} primer={chapterAids} drawing={letter ? initialSvg(letter, motif, uid + 'twin') : null} />}
    {loading && <span className="nr-initial is-placeholder" aria-hidden="true" />}
    {letter && !loading && <span className="nr-initial-gap" aria-hidden="true" />}
    {letter && !loading && <span className="nr-initial" aria-hidden="true" data-testid={measuring ? undefined : 'nr-initial'}
      data-letter={letter} data-motif={motif} data-lines={seam?.initialLines ?? 3}
      {...(drawing ? { dangerouslySetInnerHTML: { __html: drawing } } : {})} />}
  </header>
}
