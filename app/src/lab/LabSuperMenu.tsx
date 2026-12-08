import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { labSuperMenuRows, type LabSuperMenuId, type LabSuperMenuRow } from './labSuperMenu'
import { ChatIcon, TalkIcon } from './LabReaderIcons'
import { useReaderLanguage } from '../i18n/useReaderCopy'
import { readerText } from '../i18n/readerCopy'

export interface LabSuperMenuProps {
  open: boolean
  /** Source adapters can omit actions unavailable for their document. */
  rows?: LabSuperMenuRow[]
  phone?: boolean
  /** A reader's own book: the rows that apply to it only. */
  privateBook?: boolean
  /** A reader's own PDF: Book settings holds its Tinct text and its Original pages. */
  ownPdf?: boolean
  sharedReader?: boolean
  /** Someone asks to be friends and this device has not shown it yet (social/followRequests.ts). */
  profileDot?: boolean
  /** The follow request row (LabMenuRequest), first in the menu while a request was due when it opened. */
  request?: ReactNode
  /** The open book's reading angle ('' for none): the Reading angle row (labSuperMenu.ts). Absent: no row. */
  readingAngle?: string
  /** Sprog's current choice: the Sprog row (labSuperMenu.ts languageRow). Absent: no row. */
  language?: string
  /** A quiet control at the foot of the menu (the layout trace's Copy trace, ?layoutTrace=1 only). */
  footer?: ReactNode
  /**
   * The new reader (slice S5 stand-in until slice S2's own t menu): the menu answers to the new reader's test ids
   * (STATE-PAGE.md § 6: `nr-panel` with `data-panel="t"`, `nr-menu-row` with `data-row`) so Audio settings can be
   * reached from it. False (the switch off): nothing changes.
   */
  nrIds?: boolean
  onSelect: (id: LabSuperMenuId) => void
  onClose: () => void
}

/** The monoline icons from the canvas, all on the same 22 px, 1.6 weight. */
export function RowIcon({ id }: { id: LabSuperMenuId }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', 'aria-hidden': true } as const
  if (id === 'chat') return <ChatIcon size={18} />

  if (id === 'talk') {
    return (
      <svg {...common} fill="currentColor">
        <rect x="4.2" y="9" width="2.6" height="6" rx="1.1" />
        <rect x="10.7" y="5" width="2.6" height="14" rx="1.1" />
        <rect x="17.2" y="8" width="2.6" height="8" rx="1.1" />
      </svg>
    )
  }
  if (id === 'librarian') {
    // The librarian's dotted orb, reduced to a monoline glyph.
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="12" cy="12" r="7.5" />
        <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="8.6" cy="10.4" r="1" fill="currentColor" stroke="none" />
        <circle cx="15.4" cy="13.6" r="1" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (id === 'summarize') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M8 6h12M8 12h12M8 18h12M3 6h.1M3 12h.1M3 18h.1" /></svg>
  if (id === 'catchup') return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M6 6.6v3M6 12.6v3.2" />
      <circle cx="6" cy="5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="6" cy="11" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="6" cy="18" r="2.2" />
      <path d="M11 5h9M11 11h9M11 18h5" />
    </svg>
  )
  // Explain a figure: the margin reader's Snip glyph (public/lab/addbook/js/reader.js ICONS.snip), two crop corners.
  if (id === 'snip') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3v14h14" /><path d="M3 7h14v14" /></svg>
  if (id === 'library') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m10 5-7 7 7 7M3 12h18" /></svg>
  if (id === 'editions') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="4" width="4" height="16" rx="0.8" />
        <rect x="10" y="4" width="4" height="16" rx="0.8" />
        <path d="m14.6 5.2 3.9-.9 3 15.6-3.9.9z" />
      </svg>
    )
  }
  // Appearance keeps the familiar small and large A icon.
  if (id === 'text') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" data-icon="text-size">
        <path d="M2.5 19 8 5l5.5 14M4.6 14h6.8" />
        <path d="m14.5 19 3.5-9 3.5 9M15.7 16h4.6" />
      </svg>
    )
  }
  // Notebook: the margin reader's Notebook button's glyph (public/lab/addbook/js/notebook.js ICONS.book).
  if (id === 'notebook') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.6 3.8h10.1a1.8 1.8 0 0 1 1.8 1.8v12.8a1.8 1.8 0 0 1-1.8 1.8H6.6z" />
        <path d="M6.6 3.8v16.4M4.7 7.6h3.8M4.7 12h3.8M4.7 16.4h3.8M11.2 8.4h4.4M11.2 11.6h4.4" />
      </svg>
    )
  }
  // AI settings: the ✧ the reader's AI pills carry (Primer, Summary), as a monoline four-point star.
  if (id === 'ai') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" data-icon="ai-settings"><path d="M12 3.5c.6 5.1 3.4 7.9 8.5 8.5-5.1.6-7.9 3.4-8.5 8.5-.6-5.1-3.4-7.9-8.5-8.5 5.1-.6 7.9-3.4 8.5-8.5z" /></svg>
  // Sprog: a globe, the language of Tinct's answers.
  if (id === 'language') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" data-icon="language"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5s1.1-6.1 3.4-8.5z" /></svg>
  // Reading angle: a target, as the start actions drew it (what the reader wants to notice).
  if (id === 'angle') return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" data-icon="reading-angle"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></svg>
  // Audio settings: a speaker.
  if (id === 'audio') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
      </svg>
    )
  }
  return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M4.8 20c.9-3.6 3.6-5.4 7.2-5.4s6.3 1.8 7.2 5.4" />
    </svg>
  )
}

/**
 * The super-menu.
 *
 * A translucent panel over the page, and a light dim between the two. The page
 * is never blurred — the reader must be able to read the words behind the
 * panel — so the blur lives on the panel's own backdrop.
 */
/** The new reader's `data-row` names for the t menu's rows (STATE-PAGE.md § 6). */
const NR_MENU_ROWS: Partial<Record<LabSuperMenuId, string>> = {
  text: 'appearance', editions: 'book-settings', audio: 'audio-settings', ai: 'ai-settings', catchup: 'catch-me-up', account: 'profile', library: 'library',
}

export function LabSuperMenu({ rows: suppliedRows, open, phone, privateBook, ownPdf, sharedReader, profileDot, request, readingAngle, language, footer, nrIds = false, onSelect, onClose }: LabSuperMenuProps) {
  const layerRef = useRef<HTMLDivElement>(null)
  const lang = useReaderLanguage()
  useLayoutEffect(() => {
    const layer = layerRef.current
    const header = layer?.closest('.lab')?.querySelector('.lab-header')
    if (!open || !phone || !layer || !header) return
    // Use the actual header, including font size and safe-area padding. The
    // menu has its own 12px breathing room below the chapter and close targets.
    const place = () => layer.style.setProperty('--lab-v2-menu-top',
      `${header.getBoundingClientRect().bottom - layer.getBoundingClientRect().top + 12}px`)
    place()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    observer?.observe(header)
    window.addEventListener('resize', place)
    return () => { observer?.disconnect(); window.removeEventListener('resize', place) }
  }, [open, phone])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const rows: LabSuperMenuRow[] = suppliedRows ?? labSuperMenuRows({ phone, privateBook, ownPdf, sharedReader, readingAngle, language, lang })
  const chat = readerText(lang, 'menu.chat')
  const talk = readerText(lang, 'menu.talk')

  return (
    <div ref={layerRef} className="lab-super-layer" data-testid="lab-super-layer">
      <button
        type="button"
        className="lab-super-scrim"
        data-testid="lab-super-scrim"
        aria-label={readerText(lang, 'menu.close')}
        onClick={onClose}
      />
      <nav className="lab-super-panel" data-testid={nrIds ? 'nr-panel' : 'lab-super-menu'} data-panel={nrIds ? 't' : undefined} aria-label={readerText(lang, 'menu.name')}>
        {request}
        {/* Chat and Talk keep their existing destinations on every surface. */}
        {rows.map(row => row.modes && row.id === 'conversation' ? (
          // Chat · Talk, one row, each half its own button.
          <div key={row.id} className="lab-super-row is-pair" data-row={row.id} role="group" aria-label={readerText(lang, 'menu.chatOrTalk')}>
            {row.modes.map((mode, index) => (
              <button
                key={mode}
                type="button"
                className={`lab-super-row-half${index ? ' is-second' : ''}`}
                data-mode={mode}
                data-testid={`lab-super-row-${mode}`}
                onClick={() => onSelect(mode)}
              >
                <span className="lab-super-row-icon" aria-hidden="true">{mode === 'chat' ? <ChatIcon size={18} /> : <TalkIcon size={18} />}</span>
                <span className="lab-super-row-label">{mode === 'chat' ? chat : talk}</span>
              </button>
            ))}
          </div>
        ) : row.modes ? (
          <div key={row.id} className={`lab-super-row is-librarian${row.ruleBefore ? ' has-rule' : ''}`} data-row={row.id} role="group" aria-label={row.label}>
            <button
              type="button"
              className="lab-super-row-main"
              data-testid={`lab-super-row-${row.id}`}
              onClick={() => onSelect(row.modes![0])}
            >
              <span className="lab-super-row-icon" aria-hidden="true"><RowIcon id={row.id} /></span>
              <span className="lab-super-row-label">{row.label}</span>
            </button>
            {row.modes.map(mode => (
              <button
                key={mode}
                type="button"
                className="lab-super-row-mode"
                aria-label={mode === 'chat' ? chat : talk}
                title={mode === 'chat' ? chat : talk}
                data-mode={mode}
                data-testid={`lab-super-row-${mode}`}
                onClick={() => onSelect(mode)}
              >
                {mode === 'chat' ? <RowIcon id="chat" /> : <TalkIcon size={18} />}
              </button>
            ))}
          </div>
        ) : (
          <button
            key={row.id}
            type="button"
            className={`lab-super-row${row.ruleBefore ? ' has-rule' : ''}`}
            data-row={nrIds ? NR_MENU_ROWS[row.id] ?? row.id : row.id}
            data-testid={nrIds ? 'nr-menu-row' : `lab-super-row-${row.id}`}
            onClick={() => onSelect(row.id)}
          >
            <span className="lab-super-row-icon" aria-hidden="true"><RowIcon id={row.id} /></span>
            <span className="lab-super-row-label">{row.label}</span>
            {row.detail && <span className="lab-super-row-detail" data-testid={`lab-super-row-${row.id}-detail`}>{row.detail}</span>}
            {row.id === 'account' && profileDot && <span className="lab-super-row-dot" data-testid="request-dot" aria-hidden="true" />}
            {row.chevron && <span className="lab-super-row-chevron" aria-hidden="true">›</span>}
          </button>
        ))}
        {footer}
      </nav>
    </div>
  )
}

