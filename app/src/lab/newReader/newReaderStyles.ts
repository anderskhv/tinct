/**
 * The new reader's styles, loaded on demand (docs/design/reader-redesign/build/FLAG.md § 5).
 * LabApp imports this module with import() only when the switch is on, so with the switch off the browser never
 * requests it. Every rule in these files is scoped to [data-new-reader="1"].
 *
 * One folder per slice area, so slices built side by side add their own files and never edit the same lines:
 * core (S1), panels (S2), marking (S3), ai (S4), audio (S5), opening (S6), editions (S7). realism: the book's look
 * (board, stacks, fold) in every theme, owner round 1 item 1, kept apart so it can be replaced as a whole.
 */
import './tokens.css'
import './core/styles.css'
import './realism/styles.css'
import './panels/styles.css'
import './marking/styles.css'
import './ai/styles.css'
import './audio/styles.css'
import './opening/styles.css'
import './editions/styles.css'
import './editions/edges.css'
import './access/styles.css'

export const NEW_READER_STYLES_LOADED = true
