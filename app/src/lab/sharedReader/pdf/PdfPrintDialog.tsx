/** Print for a PDF's original pages, loaded only when it is opened. The choices are every book's (print/PrintPanel.tsx). */
import { useReaderText } from '../../../i18n/useReaderCopy'
import { PrintPanel } from '../../print/PrintPanel'
import { pdfPrintPages, preparePdfPrint, type PdfPrintCard, type PdfPrintMark } from './pdfPrint'

export interface PdfPrintDialogProps {
  title: string; pages: number
  /** The chapter that is open, in a file that has several. */
  chapter: { from: number; to: number; title: string } | null
  marks: PdfPrintMark[]; cards: PdfPrintCard[]; bytes: () => Promise<ArrayBuffer | null>; onClose: () => void
}

export default function PdfPrintDialog({ title, pages, chapter, marks, cards, bytes, onClose }: PdfPrintDialogProps) {
  const t = useReaderText()
  return <PrintPanel chapter={!!chapter} allLabel={t('print.allPages')} onClose={onClose}
    marked={choices => pdfPrintPages(pages, marks, cards, choices, 'marked').length > 0}
    prepare={async (scope, choices, progress, signal) => {
      const file = await bytes()
      if (!file) throw new Error('No file')
      const range = scope === 'marked' ? scope : scope === 'chapter' && chapter ? chapter : { from: 1, to: pages }
      return preparePdfPrint(file, pdfPrintPages(pages, marks, cards, choices, range), scope === 'chapter' && chapter ? `${title}, ${chapter.title}` : title, progress, signal)
    }} />
}
