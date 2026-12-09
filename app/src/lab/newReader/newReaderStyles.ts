/**
 * The new reader's styles for the first page, loaded on demand (docs/design/reader-redesign/build/FLAG.md § 5).
 * newReaderSeam.ts imports this module with import() only when the switch is on, so with the switch off the browser
 * never requests it. Every rule in these files is scoped to [data-new-reader="1"].
 *
 * One folder per slice area, so slices built side by side add their own files and never edit the same lines:
 * core (S1), panels (S2), marking (S3), ai (S4), audio (S5), opening (S6), editions (S7).
 *
 * `?nr=first` takes only the rules of a file that can style the first page; the rest of the file (rules that style
 * only a panel, a sheet, the ribbon and its tray, a scrim or the front matter) is in laterStyles.ts, which arrives with
 * the parts it styles (V3; scripts/newReaderCssSplit.ts). The order here is the cascade order, as before the split.
 */
import './tokens.css'
import './core/styles.css'
import './panels/styles.css?nr=first'
import './marking/styles.css'
import './ai/styles.css'
import './audio/styles.css?nr=first'
import './opening/styles.css?nr=first'
import './editions/styles.css'

export const NEW_READER_STYLES_LOADED = true
