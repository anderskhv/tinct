/** Explicit reading preferences; never inferred from a name or location. */
export type ReadingLanguage = 'en' | 'da'
export function validReadingLanguages(value: unknown): value is ReadingLanguage[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 2
    && value.every(item => item === 'en' || item === 'da') && new Set(value).size === value.length
}
export function initialReadingLanguages(browserLanguages: readonly string[]): ReadingLanguage[] {
  return browserLanguages.some(language => /^da(?:-|$)/i.test(language)) ? ['en', 'da'] : ['en']
}
export function toggleReadingLanguage(current: readonly ReadingLanguage[], language: ReadingLanguage): ReadingLanguage[] {
  return current.includes(language) ? current.length > 1 ? current.filter(item => item !== language) : [...current] : [...current, language]
}

/** Explicit profile choices win over browser defaults. Preserve a resumed edition on either open leaf. */
export function readerEditionChoices<E extends { key: string; language?: string }>(
  editions: E[], languages: readonly string[], browser: readonly string[], primary: string, partner?: string,
): E[] {
  if ((languages.length ? languages : initialReadingLanguages(browser)).includes('da')) return editions
  return editions.filter(e => (e.language !== 'da' && !e.key.endsWith('-da')) || e.key === primary || e.key === partner)
}
