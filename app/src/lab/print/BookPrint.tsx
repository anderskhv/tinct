/** Print for a book, loaded only when it is opened (LabApp). A PDF's original pages have their own (sharedReader/pdf). */
import { PrintPanel } from './PrintPanel'
import { useReaderText } from '../../i18n/useReaderCopy'
import { prepareBookPrint, type BookPrintSource } from './printBookRun'

export default function BookPrint({ source, onClose }: { source: BookPrintSource; onClose: () => void }) {
  const t = useReaderText()
  return <PrintPanel chapter={source.chapters.length > 1} allLabel={t('print.wholeBook')} onClose={onClose}
    marked={choices => source.markedChapters(choices).length > 0}
    prepare={(scope, choices, progress, signal) => prepareBookPrint(source, scope, choices, progress, signal)} />
}
