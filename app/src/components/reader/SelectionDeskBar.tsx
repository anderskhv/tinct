import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { HIGHLIGHT_COLORS, type HighlightColor } from '../../types'
import { PhoneIcon } from '../../lab/marginPhone/LabPhoneCard'
import { deskBarPlace, deskMorePlace, firstAndLastLine, leafAt, type DeskBox } from './deskBarPlace'
import { labKeyboardInsetPx } from '../../lab/labChrome'
import { deskBarShortcut, deskBarShortcutLabel, type DeskBarShortcut } from './deskBarShortcuts'
import { useReaderText } from '../../i18n/useReaderCopy'
import '../../lab/marginPhone/marginPhone.css'
import './selectionDeskBar.css'

/** Less than this between the window's foot and what the reader sees is browser chrome, not a keyboard. */
const DESK_KEYBOARD_MIN_PX = 80

/**
 * The bar's states, as the margin reader names them (margin.js barHtml): a fresh selection ('menu'), its colours once
 * it is highlighted ('colors'), and a saved highlight clicked ('existing').
 */

export type DeskBarState = 'menu' | 'colors' | 'existing'
export type DeskMoreId = 'define' | 'factcheck' | 'counterpoint' | 'quiz' | 'gallery' | 'copy' | 'share' | 'page'

/** The margin reader's ••• rows on desktop (margin.js MORE_ROWS and MORE_ROWS_2), with the lines it shows under them: the English column of i18n/readerCopy.ts more.* (the bar shows the reader's language). */
export const DESK_MORE_ROWS: Record<DeskMoreId, [string, string]> = {
  define: ['Define', 'The word, as this text uses it'],
  factcheck: ['Evaluate', 'Does it still hold? Searches the web'],
  counterpoint: ['Counterpoint', 'The strongest objection to it'],
  quiz: ['Quiz me', 'A question about this passage'],
  gallery: ['People so far', 'Everyone in this passage'],
  copy: ['Copy', 'The passage, to paste elsewhere'],
  share: ['Share as image', 'The quote as a card to post'],
  page: ['Show page', 'This passage on its original page'],
}

/** The margin reader's swatch colours on the dark bar (reader.js HL_COLORS, the dot column). */
export const DESK_SWATCH: Record<HighlightColor, string> = {
  gold: '#e9cf86', rose: '#eba7ad', sage: '#a9d0a3', sky: '#a6c2ee', lavender: '#c6b0ee',
}

export interface SelectionDeskBarProps {
  sharedReader?: boolean
  ariaLabel?: string
  state: DeskBarState
  /** The colour a click on the highlighter uses, or the saved highlight's colour. */
  color: HighlightColor
  /** The passage is highlighted already (the highlighter's dot then opens the colours). */
  marked: boolean
  noted: boolean
  /** The ••• rows: the first group (lookups), then the second (the passage itself). */
  moreRows: DeskMoreId[][]
  /** Where the press ended, used only when no selected word is painted. */
  fallback: { x: number; y: number }
  /** Where the pointer let go of the selection: the bar stands on that side of it, its tip there (deskBarPlace). */
  cursor?: { x: number; y: number }
  /** Original PDF geometry; null means that passage is outside the visible reader. */
  getAnchor?: () => DeskBox | null
  onAsk: () => void
  /** The in-place Ask field opened or closed: focus leaves the page, so the reader paints the passage itself. */
  onAskOpenChange?: (open: boolean) => void
  /** Only the private shared reader uses the in-place Ask field. */
  onAskQuestion?: (question: string) => void
  onComposeAsk?: (initialQuestion?: string) => void
  /** Dictation into the Ask field: started with the field's text, it reports the field's new text. */
  onDictate?: (current: string, onText: (text: string) => void) => void
  /** Dictation is listening (the mic stays while it does). */
  dictating?: boolean
  onExplain: () => void
  onSimplify?: () => void
  onMore: (id: DeskMoreId) => void
  onHighlight: () => void
  onSwatch: (color: HighlightColor) => void
  onNote?: () => void
  onRemove: () => void
  /** Listen from here: the voice starts at the selection (an own PDF's original pages, while it can be read aloud). */
  onListen?: () => void
  /** Container props owned by SelectionPopup (keyboard trap, dismissal guards). */
  containerProps?: Record<string, unknown>
}

/** The Ask field's tallest, in lines; past it the question scrolls. */
const ASK_MAX_LINES = 3

const boxOf = (rect: DOMRect | DeskBox): DeskBox => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom })

/**
 * The classic desktop reader's selection bar: the margin reader's dark `.mr-bar` (and the phone's `.lab-pbar`), at
 * its desktop size and place. Ask · Explain · Simplify · ••• · highlighter · note; once highlighted, ••• · its colours
 * · note; a saved highlight, Ask · Explain · ••• · its colours · note · ✕. Answers open where the classic reader opens
 * them: Ask in the chat panel, Explain and the ••• lookups in the explanation card beside the passage.
 */
export const SelectionDeskBar = forwardRef<HTMLDivElement, SelectionDeskBarProps>(function SelectionDeskBar(props, forwarded) {
  const { state, color, marked, noted, moreRows, fallback } = props
  const ref = useRef<HTMLDivElement | null>(null)
  const setRef = (node: HTMLDivElement | null) => {
    ref.current = node
    if (typeof forwarded === 'function') forwarded(node)
    else if (forwarded) forwarded.current = node
  }
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean; tip: number } | null>(null)
  // The bar's words in the reader's interface language (i18n/readerCopy.ts); English outside the reader.
  const t = useReaderText()
  const [moreOpen, setMoreOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const askRef = useRef<HTMLTextAreaElement | null>(null)
  const [askLines, setAskLines] = useState(1)
  const askButtonRef = useRef<HTMLButtonElement | null>(null)
  const [morePlace, setMorePlace] = useState<{ left: number; top: number } | null>(null)
  const moreRef = useRef<HTMLDivElement | null>(null)
  const observedSelection = useRef({ x: fallback.x, y: fallback.y, seen: false })
  // Which end of the selection the pointer let go at, and how far along that line: read once per selection, so a
  // later scroll moves the bar with the passage and never to its other side.
  const cursorSide = useRef<{ key: string; end: boolean; dx: number } | null>(null)
  const frame = (): DeskBox => ({ left: 0, right: window.innerWidth, top: document.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 60, bottom: window.innerHeight })
  useLayoutEffect(() => {
    const native = window.getSelection()
    const container = native?.anchorNode?.parentElement
    const nativeRange = native && !native.isCollapsed && native.rangeCount && container?.closest('.lab')
      ? native.getRangeAt(0).cloneRange() : null
    const at = () => {
      const el = ref.current
      if (!el) return
      const bounds = frame()
      if (observedSelection.current.x !== fallback.x || observedSelection.current.y !== fallback.y) observedSelection.current = { x: fallback.x, y: fallback.y, seen: false }
      const painted = Array.from(document.querySelectorAll('.lab .lab-hearing-word.is-selecting'))
      // A passage over both leaves of a spread: the bar stands by the leaf where the pointer let go or tapped (leafAt).
      const leafOf = (node: Element) => node.closest('.lab-book-col')
      const leaves = Array.from(new Set(painted.map(leafOf)))
      const leaf = leaves.length > 1 && leaves.every(Boolean)
        ? leaves[leafAt(leaves.map(el => boxOf(el!.getBoundingClientRect())), props.cursor?.x)] : null
      const nodes = leaf ? painted.filter(node => leafOf(node) === leaf) : painted
      const host = nodes[0]?.closest('.continuous-reader')?.getBoundingClientRect()
      if (host) { bounds.top = Math.max(bounds.top, host.top); bounds.bottom = Math.min(bounds.bottom, host.bottom) }
      const supplied = props.getAnchor?.()
      if (props.getAnchor && !supplied) { setPlace(null); return }
      const rects = supplied ? [supplied] : nodes.length ? nodes.flatMap(node => Array.from(node.getClientRects()))
        : nativeRange?.getClientRects ? Array.from(nativeRange.getClientRects()) : []
      if (rects.some(box => box.right > box.left && box.bottom > box.top)) observedSelection.current.seen = true
      const boxes = rects
        .filter(box => box.right > box.left && box.bottom > box.top && box.bottom > bounds.top && box.top < bounds.bottom)
        .map(boxOf)
      if (observedSelection.current.seen && !boxes.length) { setPlace(null); return }
      const lines = firstAndLastLine(boxes) ?? { first: { left: fallback.x, right: fallback.x, top: fallback.y, bottom: fallback.y }, last: { left: fallback.x, right: fallback.x, top: fallback.y, bottom: fallback.y } }
      const mid = (box: DeskBox) => (box.top + box.bottom) / 2
      const pointer = props.cursor
      if (!pointer) cursorSide.current = null
      else if (boxes.length && cursorSide.current?.key !== `${pointer.x},${pointer.y}`) {
        const end = lines.last.top > lines.first.top && Math.abs(pointer.y - mid(lines.last)) < Math.abs(pointer.y - mid(lines.first))
        cursorSide.current = { key: `${pointer.x},${pointer.y}`, end, dx: pointer.x - (end ? lines.last : lines.first).left }
      }
      const side = cursorSide.current
      const cursor = side && boxes.length ? { x: (side.end ? lines.last : lines.first).left + side.dx, y: mid(side.end ? lines.last : lines.first) } : null
      setPlace(deskBarPlace(lines.first, lines.last, bounds, el.offsetWidth, el.offsetHeight, cursor))
    }
    let frameId = 0
    const schedule = () => { if (!frameId) frameId = requestAnimationFrame(() => { frameId = 0; at() }) }
    at()
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    return () => { cancelAnimationFrame(frameId); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true) }
  }, [state, marked, askOpen, askLines, fallback.x, fallback.y, props.cursor?.x, props.cursor?.y, props.getAnchor])
  useLayoutEffect(() => {
    if (!moreOpen || !place) { setMorePlace(null); return }
    const bar = ref.current, menu = moreRef.current
    const dots = bar?.querySelector('[data-testid="lab-dbar-more"]')
    if (!bar || !menu || !dots) return
    const at = deskMorePlace({ ...boxOf(bar.getBoundingClientRect()), below: place.below }, boxOf(dots.getBoundingClientRect()), frame(), menu.offsetWidth, menu.offsetHeight)
    // The menu is drawn inside the bar (it shares its dismissal): its place is relative to the bar.
    setMorePlace({ left: at.left - place.left, top: at.top - place.top })
  }, [moreOpen, place])
  useLayoutEffect(() => { if (props.sharedReader && moreOpen && morePlace) moreRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true }) }, [props.sharedReader, moreOpen, morePlace])
  // A new state (highlighted, the colours) closes the menu.
  useLayoutEffect(() => { setMoreOpen(false); setAskOpen(false); setQuestion(''); if (ref.current) { ref.current.style.width = ''; ref.current.style.height = '' } }, [state])
  const onAskOpenChange = props.onAskOpenChange
  useEffect(() => { onAskOpenChange?.(askOpen); return () => { if (askOpen) onAskOpenChange?.(false) } }, [askOpen, onAskOpenChange])
  useLayoutEffect(() => {
    const field = askRef.current
    if (!askOpen || !field) return
    field.focus({ preventScroll: true })
    // A typed first character seeds the field: the caret follows it (a textarea starts its caret at 0).
    field.setSelectionRange(field.value.length, field.value.length)
  }, [askOpen])
  // A touch screen's keyboard (an iPhone held sideways shows this desktop bar): the bar's place by the passage is
  // measured in the window, which the keyboard covers without shrinking, and iOS then pans the page, so the field
  // floated over the text at the top left (iPhone, 10 Nov 2026). While the keyboard is up, the open Ask bar stands
  // on it instead, across the screen, where the question is typed in view.
  const [keyboardInset, setKeyboardInset] = useState(0)
  useEffect(() => {
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    if (!askOpen || !viewport) { setKeyboardInset(0); return }
    const measure = () => {
      const inset = labKeyboardInsetPx(window.visualViewport, window.innerHeight)
      setKeyboardInset(inset >= DESK_KEYBOARD_MIN_PX ? inset : 0)
    }
    measure()
    viewport.addEventListener('resize', measure)
    viewport.addEventListener('scroll', measure)
    window.addEventListener('resize', measure)
    return () => { viewport.removeEventListener('resize', measure); viewport.removeEventListener('scroll', measure); window.removeEventListener('resize', measure) }
  }, [askOpen])
  const onKeyboard = askOpen && keyboardInset > 0
  // The Ask field grows with its question, up to three lines, then scrolls (Anders, 30 Oct 2026). The bar is placed
  // again at its new height, so it grows away from the passage.
  useLayoutEffect(() => {
    const field = askRef.current
    if (!askOpen || !field) return
    field.style.height = 'auto'
    const style = getComputedStyle(field)
    const line = parseFloat(style.lineHeight) || 20, pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
    const lines = Math.min(ASK_MAX_LINES, Math.max(1, Math.round((field.scrollHeight - pad) / line)))
    field.style.height = `${lines * line + pad}px`
    if (ref.current) ref.current.style.height = ''
    setAskLines(lines)
  }, [askOpen, question])

  const closeAsk = () => {
    if (ref.current) { ref.current.style.width = ''; ref.current.style.height = '' }
    setAskOpen(false)
    setQuestion('')
    requestAnimationFrame(() => askButtonRef.current?.focus({ preventScroll: true }))
  }
  const openAsk = (initialQuestion?: string) => {
    if (!props.onAskQuestion && props.onComposeAsk) { initialQuestion === undefined ? props.onComposeAsk() : props.onComposeAsk(initialQuestion); return }
    if (!props.onAskQuestion) { props.onAsk(); return }
    if (ref.current) { ref.current.style.width = `${ref.current.getBoundingClientRect().width}px`; ref.current.style.height = `${ref.current.getBoundingClientRect().height}px` }
    setMoreOpen(false)
    setQuestion(initialQuestion ?? '')
    setAskOpen(true)
  }

  // Typing over a shared desktop selection starts a question (type-to-ask).
  const typeToAsk = !!props.sharedReader && !!(props.onAskQuestion || props.onComposeAsk)
  // The bar's keys (deskBarShortcuts) run the same handlers as its buttons, and only where the button is shown.
  const shortcutRef = useRef<(action: DeskBarShortcut) => boolean>(() => false)
  shortcutRef.current = action => {
    if (action === 'note') { if (!props.onNote) return false; props.onNote(); return true }
    if (action === 'highlight') { if (state !== 'menu') return false; props.onHighlight(); return true }
    if (state === 'colors') return false
    if (action === 'explain') props.onExplain()
    else openAsk()
    return true
  }
  useEffect(() => {
    if (askOpen || moreOpen || !place) return
    const available = (target: EventTarget | null) => {
      const element = target instanceof Element ? target : null
      if (element?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')) return false
      // An open note, search, or another dialog owns its keyboard even when
      // the passage's selection toolbar remains mounted behind it.
      if (element?.closest('[role="dialog"],dialog') && !ref.current?.contains(element)) return false
      return ref.current?.style.visibility !== 'hidden'
    }
    const type = (event: KeyboardEvent) => {
      const shortcut = deskBarShortcut(event, typeToAsk)
      if (shortcut && available(event.target) && shortcutRef.current(shortcut)) { event.preventDefault(); event.stopPropagation(); return }
      if (!typeToAsk) return
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey
        || Array.from(event.key).length !== 1 || !event.key.trim() || !available(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      openAsk(event.key)
    }
    // IME keydowns use Process/229; only the committed composition is text.
    // Editable targets already receive composition normally and are untouched.
    const compose = (event: CompositionEvent) => {
      if (!typeToAsk || !event.data || !available(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      openAsk(event.data)
    }
    window.addEventListener('keydown', type, true)
    window.addEventListener('compositionend', compose, true)
    return () => { window.removeEventListener('keydown', type, true); window.removeEventListener('compositionend', compose, true) }
  }, [typeToAsk, props.onAskQuestion, props.onComposeAsk, askOpen, moreOpen, place])

  const keep = (event: React.PointerEvent | React.MouseEvent) => { if (!(event.target instanceof Element) || !event.target.closest('input,textarea')) event.preventDefault() }
  const sep = <span className="lab-pbar-sep" aria-hidden="true" />
  const current = HIGHLIGHT_COLORS.find(item => item.key === color) ?? HIGHLIGHT_COLORS[0]
  const swatches = HIGHLIGHT_COLORS.map(item => (
    <button key={item.key} type="button" className="lab-pbar-swatch" data-testid={`lab-dbar-color-${item.key}`} aria-label={t(`color.${item.key}`)}
      aria-pressed={marked && item.key === color} style={{ background: DESK_SWATCH[item.key] }} onClick={() => props.onSwatch(item.key)} />
  ))
  const keyHint = (action: DeskBarShortcut, label: string) => { const key = deskBarShortcutLabel(action, typeToAsk); return { title: t('bar.keyHint', { label, key: key.hint }), 'aria-keyshortcuts': key.aria } }
  const noteLabel = t(noted ? 'bar.editNote' : 'bar.addNote')
  const highlightLabel = t('bar.highlightIn', { color: t(`color.${current.key}`) })
  const note = props.onNote && <button type="button" className="lab-pbar-item" data-testid="lab-dbar-note" aria-label={noteLabel} {...keyHint('note', noteLabel)} onClick={props.onNote}><PhoneIcon name="note" /></button>
  const listen = props.onListen && <><button type="button" className="lab-pbar-item" data-testid="lab-dbar-listen" aria-label={t('bar.listen')} title={t('bar.listen')} onClick={props.onListen}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z" fill="currentColor" /></svg></button>{sep}</>
  const more = (rows: DeskMoreId[][]) => rows.some(group => group.length)
    ? <button type="button" className="lab-pbar-item" data-testid="lab-dbar-more" aria-label={t('bar.more')} aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(open => !open)}><PhoneIcon name="more" /></button>
    : null
  let body: ReactNode
  if (state === 'existing') {
    body = <>
      {listen}
      <button ref={askButtonRef} type="button" className="lab-pbar-item is-text" data-testid="lab-dbar-ask" {...keyHint('ask', t('bar.ask'))} onClick={() => openAsk()}>{t('bar.ask')}</button>
      {sep}
      <button type="button" className="lab-pbar-item is-text" data-testid="lab-dbar-explain" {...keyHint('explain', t('bar.explain'))} onClick={props.onExplain}>{t('bar.explain')}</button>
      {more(moreRows)}
      {sep}
      {swatches}
      {sep}
      {note}
      <button type="button" className="lab-pbar-item" data-testid="lab-dbar-remove" aria-label={t('bar.removeHighlight')} title={t('bar.removeHighlight')} onClick={props.onRemove}><PhoneIcon name="close" /></button>
    </>
  } else if (state === 'colors') {
    body = <>
      {more(moreRows)}
      {sep}
      {swatches}
      {sep}
      {note}
    </>
  } else {
    body = <>
      {listen}
      <button ref={askButtonRef} type="button" className="lab-pbar-item is-ask" data-testid="lab-dbar-ask" {...keyHint('ask', t('bar.ask'))} onClick={() => openAsk()}>{t('bar.ask')}<span className="lab-dbar-caret" aria-hidden="true" /></button>
      {sep}
      <button type="button" className="lab-pbar-item is-text" data-testid="lab-dbar-explain" {...keyHint('explain', t('bar.explain'))} onClick={props.onExplain}>{t('bar.explain')}</button>
      {props.onSimplify && <button type="button" className="lab-pbar-item is-text" data-testid="lab-dbar-simplify" onClick={props.onSimplify}>{t('bar.simplify')}</button>}
      {more(moreRows)}
      {sep}
      <button type="button" className="lab-pbar-item is-hl" data-testid="lab-dbar-highlight" aria-label={highlightLabel} {...keyHint('highlight', highlightLabel)} onClick={props.onHighlight}>
        <span className="lab-pbar-hl"><PhoneIcon name="highlight" /><span className="lab-pbar-dot" style={{ background: DESK_SWATCH[current.key] }} /></span>
      </button>
      {note}
    </>
  }
  const groups = moreRows.filter(group => group.length)
  return (
    <div
      {...props.containerProps}
      ref={setRef}
      className={`selection-popup is-lab is-desk-bar lab-pbar is-desk${place?.below ? ' is-below' : ''}`}
      data-testid="lab-desk-bar"
      data-bar-state={state}
      data-ask-open={askOpen ? 'true' : undefined}
      data-keyboard={onKeyboard ? 'true' : undefined}
      role="toolbar"
      aria-label={props.ariaLabel ?? t('bar.selection')}
      style={onKeyboard
        ? { position: 'fixed', top: 'auto', bottom: keyboardInset + 8, left: 12, right: 12, width: 'auto', maxWidth: 'none' }
        : { position: 'fixed', top: place?.top ?? -999, left: place?.left ?? 16, ['--tip' as string]: `${place?.tip ?? 40}px`, visibility: place ? undefined : 'hidden' }}
      onPointerDown={keep}
      onMouseDown={keep}
    >
      {askOpen ? <form className="lab-dbar-ask-form" onSubmit={event => {
        event.preventDefault()
        const text = question.trim()
        if (text && props.onAskQuestion) props.onAskQuestion(text)
      }}>
        <label className="lab-dbar-ask-label" htmlFor="lab-dbar-ask-field">{t('bar.askLabel')}</label>
        <textarea autoComplete="off" ref={askRef} id="lab-dbar-ask-field" name="tc-reader-search" data-testid="lab-dbar-ask-field" className="lab-dbar-ask-field" value={question} rows={1}
          onChange={event => setQuestion(event.target.value)} placeholder={t('bar.askPlaceholder')} autoComplete="off" enterKeyHint="send"
          onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeAsk(); return }
            // Enter sends; Shift+Enter starts a new line.
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit() }
          }} />
        {props.onDictate && (!question.trim() || props.dictating) && <button type="button" className="lab-dbar-ask-mic" data-testid="lab-dbar-ask-mic" aria-label={t('bar.dictate')} aria-pressed={!!props.dictating}
          onClick={() => props.onDictate?.(question, setQuestion)}><PhoneIcon name="mic" /></button>}
        <button type="submit" className="lab-dbar-ask-send" data-testid="lab-dbar-ask-send" aria-label={t('bar.sendQuestion')} disabled={!question.trim()}><PhoneIcon name="up" /></button>
      </form> : body}
      {moreOpen && (
        <div ref={moreRef} className={`lab-dmore${morePlace ? '' : ' is-measuring'}`} role="menu" aria-label={t('bar.more')} data-testid="lab-desk-more" data-shared-reader-menu=""
          onKeyDown={event => {
            if (!props.sharedReader) return
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setMoreOpen(false); ref.current?.querySelector<HTMLButtonElement>('[data-testid="lab-dbar-more"]')?.focus(); return }
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
            event.preventDefault()
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
            const index = items.indexOf(document.activeElement as HTMLButtonElement)
            items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
          }}
          style={{ left: morePlace?.left ?? 0, top: morePlace?.top ?? 0 }}>
          {groups.map((group, index) => (
            <div key={index} className="lab-dmore-group">
              {index > 0 && <hr />}
              {group.map(id => (
                <button key={id} type="button" role="menuitem" className="lab-dmore-row" data-testid={`lab-dmore-${id}`}
                  onClick={() => { setMoreOpen(false); props.onMore(id) }}>
                  <b>{t(`more.${id}`)}</b><span>{t(`more.${id}Hint`)}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
})
