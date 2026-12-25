
import { HOLD_READER_LINE } from '../data/editionAvailability'

/** Only reads annotations already loaded by the reader's account-aware hook.
 * No storage migration, deletion, preference substitution or network write.
 * The hold's own reason is internal and never shown (9 Dec 2026): one neutral line instead.
 */
export function EditionHoldPanel({ title, edition, highlights, onRecover, libraryHref = '/library' }: {
  libraryHref?: string
  title: string
  edition: string
  highlights: readonly { id: string; text?: string; note?: string; chapterNumber: number; editionKey?: string }[]
  onRecover: () => void
}) {
  return <main data-testid="edition-hold" style={{ maxWidth: 680, margin: '8vh auto', padding: 24, lineHeight: 1.6 }}>
    <h1>{title}</h1>
    <h2>{edition} is not currently offered</h2>
    <p>{HOLD_READER_LINE}</p>
    <p>Your saved place, highlights, notes and reading history are retained. We have not switched your edition.</p>
    <p>You can open the preserved edition to recover a passage or use Contents to review your notes. This recovery view does not advance your saved reading place or history.</p>
    <button type="button" onClick={onRecover}>Open preserved edition and annotations</button>
    <p><a href={libraryHref}>Return to the library</a></p>
    <details><summary>Saved highlights and notes ({highlights.length})</summary>
      {highlights.map(mark => <section key={mark.id}>
        <p>Chapter {mark.chapterNumber} · {mark.editionKey}</p>
        {mark.text && <blockquote>{mark.text}</blockquote>}
        {mark.note && <p>{mark.note}</p>}
      </section>)}
    </details>
  </main>
}
