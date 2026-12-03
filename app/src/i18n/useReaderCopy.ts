import { createContext, useContext, useMemo } from 'react'
import type { LanguageCode } from './languages'
import { readerTextFor, type ReaderText } from './readerCopy'

/**
 * The reader's interface language (Danish step 2, Anders 3 Dec 2026): the language Tinct answers in, so the words
 * on screen and the answers agree. Følg bogen gives the edition's language (a Danish edition on the allowlist is
 * Danish), Dansk or English choose (companion/replyLanguage.ts resolveReplyLanguage). LabApp provides it; anything
 * outside the reader (the library, sign-in, the account) has no provider and stays English.
 */
export const ReaderLanguageContext = createContext<LanguageCode>('en')

export function useReaderLanguage(): LanguageCode {
  return useContext(ReaderLanguageContext)
}

/** The reader's words in its interface language (i18n/readerCopy.ts). */
export function useReaderText(): ReaderText {
  const lang = useReaderLanguage()
  return useMemo(() => readerTextFor(lang), [lang])
}
