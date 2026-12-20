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
  // S7: a book that sets its head its own way (the Bible), else the head is built from the title.
  const ownLines = seam?.headLines?.(title, chapterNumber) ?? null
  const raw = ownLines ?? chapterHeadLines(title)
  const lines = { ...raw, unit: localizedUnit(raw.unit, useReaderLanguage()) }
  const layout = seam?.layout ?? 'spread'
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
    const root = head?.closest('.lab')
    if (!head || !scope || !root) return
    const count = Number(root.getAttribute('data-nr-address-lines')) || 0
    const addressLines = () => count > 0 ? Array.from(scope.querySelectorAll<HTMLElement>('.lab-hearing-line')).slice(0, count) : []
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
    const sizes = new ResizeObserver(measure)
    const follow = () => { sizes.disconnect(); for (const line of addressLines()) sizes.observe(line); measure() }
    follow()
    const lines = new MutationObserver(follow)
    lines.observe(scope, { childList: true, subtree: true })
    return () => { sizes.disconnect(); lines.disconnect() }
  })
  // The initial is the whole first word ("I"): the page hides the word and its space, not only the letter.
  const wordInitial = !!letter && initialIsWord(known ?? painted)
  const motif = initialMotif(seam?.bookId ?? '', printedChapterNumber(title, chapterNumber))
  const drawing = letter ? initialSvg(letter, motif, uid) : null
  // Free mode keeps the first-visit hint, without the primer line (production's free mode; STATES.md F327 change 5).
  // On the spread the hint stands under the primer line only on the book's first chapter; on any other chapter it is
  // the quiet line under the book (rule 5.3b, F054; LabApp puts NrFootHint in the foot).
  const firstChapter = seam?.chapters?.[0]?.number
  const pending = layout === 'phone' && seam?.pendingPhoneHint
  const firstVisitHint = (seam?.firstVisit || pending) && chapterNumber === seam?.liveChapter
    && !(layout === 'spread' && firstChapter !== undefined && chapterNumber !== firstChapter)
  const hint = firstVisitHint && (layout === 'phone' ? t('nr.hintPhone') : t('start.firstHintDesktop'))
  // S4: the card this line opened is open (its line underlined, its link expanded).
  const card = !measuring && seam?.chapterCard?.at === 'head' && !seam.chapterCard.titlePage && seam.chapterCard.chapterNumber === chapterNumber ? seam.chapterCard.kind : null
  // Every chapter shares the same type. The vignette belongs to the opening
  // only. Biblical books have their own engraving on the half-title.
  const opening = !measuring && !loading && seam?.bookId && !seam.headSource && !seam.quizAtEnd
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
        : openingFit(room, name?.offsetWidth ?? 1, unit.offsetWidth, layout === 'phone', primer?.offsetWidth ?? 0)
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
    if (!observer || (layout !== 'margin' && layout !== 'sideways')) fit()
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
  >
    {seam?.headBefore?.(chapterNumber, measuring)}
    {hint && (layout === 'margin' || layout === 'sideways') && <p className="nr-first-hint is-sheet" data-testid={measuring ? undefined : 'nr-first-hint'}>{hint}</p>}
    <h1 className="lab-passage-headline nr-head-chapter" data-testid={measuring ? undefined : 'nr-head-chapter'}>{opening ? <span>{lines.unit}</span> : lines.unit}</h1>
    {lines.name && (isArgument(lines.name)
      ? <NrChapterArgument text={lines.name} measuring={measuring} />
      : <div className="nr-head-name" data-testid={measuring ? undefined : 'nr-head-name'}>{opening ? <span>{lines.name}</span> : lines.name}</div>)}
    {vignette && <NrFrontispiece bookId={seam.bookId} phone />}
    {/* No rule under the title (Anders, 16 Dec 2026, leather book: the one change to the text page): the title, then
        Primer · Summary directly under it. */}
    {seam?.headSource && <div className="nr-pdf-source" data-testid={measuring ? undefined : 'nr-pdf-source'}>{seam.headSource}</div>}
    {!seam?.freeMode && !seam?.headSource && <div className={`nr-primer-line${card ? ' is-on' : ''}`} data-testid={measuring ? undefined : 'nr-primer-line'}>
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
    {/* The spread: directly under the primer line, in the room the line keeps below it, so the text does not move
        (rule 5.3b; ERRATA F020). */}
    {hint && (layout === 'spread' || layout === 'compare') && <p className="nr-first-hint is-under" data-testid={measuring ? undefined : 'nr-first-hint'}>{hint}</p>}
    {hint && layout === 'phone' && <p className="nr-first-hint is-phone" style={pending ? { visibility: 'hidden' } : undefined} aria-hidden={pending || undefined} data-testid={measuring || pending ? undefined : 'nr-first-hint'}>{hint}</p>}
    {seam?.headExtra?.(chapterNumber)}
    {layout === 'compare' && !measuring && !loading && <NrHeadTwin
      unit={lines.unit} name={lines.name} primer={!seam?.freeMode && !seam?.headSource} drawing={letter ? initialSvg(letter, motif, uid + 'twin') : null} />}
    {loading && <span className="nr-initial is-placeholder" aria-hidden="true" />}
    {letter && !loading && <span className="nr-initial-gap" aria-hidden="true" />}
    {letter && !loading && <span className="nr-initial" aria-hidden="true" data-testid={measuring ? undefined : 'nr-initial'}
      data-letter={letter} data-motif={motif} data-lines={seam?.initialLines ?? 3}
      {...(drawing ? { dangerouslySetInnerHTML: { __html: drawing } } : {})} />}
  </header>
}
