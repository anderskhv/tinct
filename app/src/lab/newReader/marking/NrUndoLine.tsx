/**
 * The quiet undo line (INTERACTION.md R-111, R-112, R-180; NEW-BEHAVIOUR.md N-29; MOTION M-27; frames F085–F087):
 * "note removed · undo" or "highlight removed · undo", in every layout, for 6000 ms (production's MARGIN_UNDO_MS).
 * On the spread and the phone it stands in the foot's place; in the margin reader in a strip at the foot of the sheet.
 * Announced politely; "undo" is reachable by Tab while it shows. Ctrl/Cmd+Z stays production's (labChrome.ts).
 */
import { useEffect } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'

/** Production's window for an undo (LabApp MARGIN_UNDO_MS). */
export const NR_UNDO_MS = 6000

export function NrUndoLine({ kind, layout, onUndo, onDone }: { kind: 'note' | 'highlight'; layout: 'spread' | 'phone' | 'margin'; onUndo: () => void; onDone: () => void }) {
  const t = useReaderText()
  useEffect(() => {
    const timer = window.setTimeout(onDone, NR_UNDO_MS)
    return () => window.clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={`nr-undo-line is-${layout}`} data-testid="nr-notice" data-notice="removed" role="status" aria-live="polite">
      <i className="nr-undo-text">{t((kind === 'note' ? 'nr.undo.noteRemoved' : 'nr.undo.highlightRemoved') as ReaderCopyKey)}</i>
      <span className="nr-undo-sep" aria-hidden="true"> · </span>
      <button type="button" className="nr-undo-action" data-testid="nr-notice-action" onClick={onUndo}>{t('nr.undo.action' as ReaderCopyKey)}</button>
    </div>
  )
}
