import type { ReactNode } from 'react'
import { verseDashTail } from './labVerseLines'

/** A verse word that closes on a dash keeps it on its own row (verseDashTail); its text is unchanged. */
export function verseWordText(text: string, paragraph: string | undefined): ReactNode {
  const tail = verseDashTail(text, paragraph)
  return tail == null ? text : <>{text.slice(0, tail)}<span className="lab-dash-tail">{text.slice(tail)}</span></>
}
