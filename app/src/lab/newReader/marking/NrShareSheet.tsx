/**
 * Share as image in the new reader (DESIGN-RULES.md 11.11; INTERACTION.md R-097; frames F097, F099): "SHARE AS IMAGE"
 * with ×, the card shown on a tinted well, three ink tick boxes with their words ("Surrounding text", "Highlight
 * colour", "Read free at tinct.app"; production's defaults: the first two on, the credit off), and on the phone the
 * buttons Share (filled ink), Copy image and Download; on desktop Copy image and Download image (production's labels, F097).
 *
 * The image itself stays production's: the Worker draws it (/api/share/preview, /api/share), with the same request
 * production's LabShareSheet sends, and the same remembered choices (`tinct:share-prefs`). The card shown here is its
 * text laid out as the image lays it out (shareLayout.ts buildPassage): the passage, the sentence before it when the
 * surrounding text is on, the credit when it is on. Nothing is stored until Share is pressed (privacy notice).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiUrl } from '../../../utils/apiUrl'
import { trackFunnel } from '../../../utils/funnel'
import { readSupabaseAccessToken } from '../../labAuth'
import { cardFileName, cardSrc, readSharePrefs, type LabSharePrefs, type LabShareLook, type LabShareTarget } from '../../LabShareSheet'
import { buildPassage, SHARE_TAGLINE } from '../../../share/shareLayout'
import { useReaderText } from '../../../i18n/useReaderCopy'

const PREFS_KEY = 'tinct:share-prefs'
const SHARE_MAX_CARDS = 4

function writePrefs(prefs: LabSharePrefs): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* remembered for this visit only */ }
}

export interface NrShareSheetProps {
  target: LabShareTarget
  look: LabShareLook
  format: 'phone' | 'desktop'
  align?: 'justify' | 'left'
  /** The card's head: the book's display title and the chapter's label ("Moby-Dick", "Chapter 1"). */
  bookTitle: string
  chapterLabel: string
  /** The chapter's paragraphs in the shared edition, for the card shown. */
  paragraphs: readonly string[]
  onClose: () => void
}

function ShareGlyph() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2M5 5l3-3 3 3M3 9v4.5h10V9" /></svg>
}
function CopyGlyph() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1" /><path d="M11 5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2" /></svg>
}
function DownloadGlyph() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M5 7l3 3 3-3M3 9v4.5h10V9" /></svg>
}

export function NrShareSheet({ target, look, format, align = 'justify', bookTitle, chapterLabel, paragraphs, onClose }: NrShareSheetProps) {
  const t = useReaderText()
  const [prefs, setPrefs] = useState(readSharePrefs)
  const [status, setStatus] = useState('')
  const [created, setCreated] = useState<{ key: string; url: string } | null>(null)
  const [preview, setPreview] = useState<{ src: string; blobs: Blob[] } | null>(null)
  const pending = useRef<Promise<{ key: string; url: string } | null> | null>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const phone = format === 'phone'

  const body = useMemo(() => ({
    bookId: target.bookId, editionKey: target.editionKey, chapterNumber: target.chapterNumber,
    paragraphIndex: target.paragraphIndex, fromWord: target.fromWord, endParagraphIndex: target.endParagraphIndex, toWord: target.toWord,
    look, format, context: prefs.context, tagline: prefs.tagline, highlight: prefs.highlight, align,
  }), [target, look, format, prefs, align])
  const key = JSON.stringify(body)
  const previewSrc = useMemo(() => {
    const params = new URLSearchParams(Object.entries(body).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)]))
    return apiUrl(`/api/share/preview?${params}`)
  }, [body])

  useEffect(() => { trackFunnel('share_sheet_opened', { book_id: target.bookId, format, look }) }, [target.bookId, format, look])
  // The image(s), fetched when the sheet opens or a choice changes (no write), ready for Share, Copy image, Download.
  useEffect(() => {
    let active = true
    const image = (src: string) => fetch(src).then(response => response.ok ? response : null)
    image(previewSrc).then(async first => {
      if (!first) return
      const count = Math.min(SHARE_MAX_CARDS, Math.max(1, Number(first.headers.get('X-Share-Cards')) || 1))
      const rest = await Promise.all(Array.from({ length: count - 1 }, (_, k) => image(cardSrc(previewSrc, k + 2)).then(response => response?.blob() ?? null)))
      const blobs = [await first.blob(), ...rest]
      if (active && blobs.every(Boolean)) setPreview({ src: previewSrc, blobs: blobs as Blob[] })
    }).catch(() => {})
    return () => { active = false }
  }, [previewSrc])
  const blobs = preview?.src === previewSrc ? preview.blobs : null

  const create = useCallback(() => {
    if (created?.key === key) return Promise.resolve(created)
    if (pending.current) return pending.current
    const run = (async () => {
      try {
        const token = await readSupabaseAccessToken().catch(() => null)
        const response = await fetch(apiUrl('/api/share'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: key })
        if (!response.ok) return null
        const data = await response.json() as { url?: string }
        if (!data.url) return null
        trackFunnel('share_created', { book_id: target.bookId, format, look, tagline: prefs.tagline, edition: target.editionKey })
        const next = { key, url: data.url }
        setCreated(next)
        return next
      } catch { return null } finally { pending.current = null }
    })()
    pending.current = run
    return run
  }, [created, key, target.bookId, target.editionKey, format, look, prefs.tagline])

  useEffect(() => {
    dialog.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (name: keyof LabSharePrefs) => {
    const next = { ...prefs, [name]: !prefs[name] }
    setPrefs(next)
    writePrefs(next)
    setStatus('')
  }

  const share = () => {
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
    const send = (ready: { url: string }) => {
      const files = blobs?.map((blob, k) => new File([blob], cardFileName('tinct-quote', k, blobs.length), { type: 'image/png' })) ?? null
      const withFile: ShareData | null = files && nav.canShare?.({ files }) ? { files, url: ready.url } : null
      return nav.share!(withFile ?? { url: ready.url }).then(() => trackFunnel('share_completed', { method: 'native', book_id: target.bookId }))
    }
    if (!nav.share) {
      void create().then(next => {
        if (!next) { setStatus('Could not create the link. Try again.'); return }
        return navigator.clipboard?.writeText(next.url).then(() => setStatus('Copied the link.'))
      }).catch(() => setStatus('Could not copy the link. Try again.'))
      return
    }
    const ready = created?.key === key ? created : null
    if (ready) { void send(ready).catch(() => {}); return }
    void create().then(next => {
      if (!next) { setStatus('Could not create the link. Try again.'); return }
      return send(next).catch((error: unknown) => { if (error instanceof DOMException && error.name === 'NotAllowedError') setStatus('The link is ready. Tap Share again.') })
    })
  }
  const copyImage = async () => {
    try {
      const Item = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem
      if (!Item || !navigator.clipboard?.write || !blobs?.[0]) throw new Error('unsupported')
      await navigator.clipboard.write([new Item({ 'image/png': blobs[0] })])
      setStatus('Copied the image.')
      trackFunnel('share_completed', { method: 'copy_image', book_id: target.bookId })
    } catch { setStatus('Could not copy the image. Use Download instead.') }
  }
  const download = () => {
    if (!blobs) { setStatus('Could not make the image. Try again.'); return }
    blobs.forEach((blob, k) => {
      const href = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = href
      link.download = cardFileName(`tinct-${target.bookId}-quote`, k, blobs.length)
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(href), 10_000)
    })
    trackFunnel('share_completed', { method: 'download', book_id: target.bookId })
  }

  // The card as the image sets it: the sentence before (surrounding text), then the passage.
  const passage = useMemo(() => buildPassage([...paragraphs], target, prefs.context), [paragraphs, target, prefs.context])
  const words = passage.flatMap(paragraph => paragraph.tokens)
  const before = words.filter(token => !token.hl).map(token => token.text).join(' ')
  const quote = words.filter(token => token.hl).map(token => token.text).join(' ')

  const option = (name: keyof LabSharePrefs, label: string) => (
    <button type="button" role="checkbox" aria-checked={prefs[name]} className={`nr-share-option${prefs[name] ? ' is-on' : ''}`}
      data-testid="nr-share-option" data-option={name} onClick={() => toggle(name)}>
      <i className="nr-share-tick" data-testid="nr-share-tick" aria-hidden="true">{prefs[name] ? '✓' : ''}</i>
      <span data-testid="nr-share-option-label">{label}</span>
    </button>
  )
  return (
    <div className={`nr-share-layer is-${format}`} onPointerDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="nr-scrim is-share" data-testid="nr-scrim" aria-hidden="true" onClick={onClose} />
      <div ref={dialog} className={`nr-share is-${format}`} data-testid="nr-panel" data-panel="share" role="dialog" aria-modal="true" aria-label={t('more.share')} tabIndex={-1}>
        {phone && <div className="nr-mark-grab" aria-hidden="true" />}
        <div className="nr-share-head">
          <span className="nr-share-title" data-testid="nr-share-title">{t('more.share')}</span>
          <button type="button" className="nr-close" data-testid="nr-close" aria-label={t('sheet.close')} onClick={onClose}>×</button>
        </div>
        <div className="nr-share-well">
          <div className="nr-share-card" style={{ textAlign: align === 'left' ? 'left' : 'justify' }}>
            <div className="nr-share-card-head" data-testid="nr-share-card-head">{bookTitle} · {chapterLabel}</div>
            {prefs.context && before && <div className="nr-share-card-context" data-testid="nr-share-card-context">{before}</div>}
            <div className="nr-share-card-passage" data-testid="nr-share-card-passage"><span className={prefs.highlight ? 'is-marked' : undefined}>{quote}</span></div>
            {prefs.tagline && <div className="nr-share-card-foot" data-testid="nr-share-card-foot">{SHARE_TAGLINE}</div>}
          </div>
        </div>
        <div className="nr-share-options">
          {option('context', t('nr.share.surrounding'))}
          {option('highlight', t('nr.share.highlightColour'))}
          {option('tagline', t('nr.share.tagline'))}
        </div>
        <div className="nr-share-actions">
          {phone && <button type="button" className="nr-share-action is-primary" data-testid="nr-share-action" data-action="share" onClick={share}><ShareGlyph />{t('nr.share.share')}</button>}
          <button type="button" className="nr-share-action" data-testid="nr-share-action" data-action="copy" onClick={() => void copyImage()}><CopyGlyph />{t('nr.share.copyImage')}</button>
          <button type="button" className="nr-share-action" data-testid="nr-share-action" data-action="download" onClick={download}><DownloadGlyph />{t(phone ? 'nr.share.download' : 'nr.share.downloadImage')}</button>
        </div>
        {status && <p className="nr-share-status" role="status" aria-live="polite">{status}</p>}
      </div>
    </div>
  )
}
