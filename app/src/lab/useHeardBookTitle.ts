import { useEffect, useState } from 'react'

/** The book's title in the edition being heard, for the lock screen: a Danish edition's own title, not the English one. */
export function useHeardBookTitle(bookId: string | undefined, language: string | null, title: string | undefined): string | undefined {
  const [danish, setDanish] = useState<typeof import('../data/danishTitles') | null>(null)
  const wanted = language === 'da' && Boolean(bookId)
  useEffect(() => {
    if (wanted && !danish) void import('../data/danishTitles').then(setDanish).catch(() => { /* offline: the registry title */ })
  }, [wanted, danish])
  return (wanted && bookId ? danish?.danishTitlesFor(bookId)[0] : undefined) ?? title
}
