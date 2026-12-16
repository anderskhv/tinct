/**
 * Display titles that differ from the registry's (build/DATA.md § 9, designer default). The registry titles stay as
 * they are: the library, addresses, search and sharing use them. These are the only two entries.
 */
export const DISPLAY_TITLES: Record<string, { title: string; subtitle?: string; short?: string }> = {
  'moby-dick': { title: 'Moby-Dick', subtitle: 'or, The Whale' },
  'adventures-of-sherlock-holmes': { title: 'The Adventures of Sherlock Holmes', short: 'Sherlock Holmes' },
}

/** The title the header, running heads and share line print. */
export function displayTitle(bookId: string | null | undefined, registryTitle: string): string {
  return (bookId && DISPLAY_TITLES[bookId]?.title) || registryTitle
}

/** The subtitle the title page and The End print ("or, The Whale"), or null (DATA.md § 9). */
export function displaySubtitle(bookId: string | null | undefined): string | null {
  return (bookId && DISPLAY_TITLES[bookId]?.subtitle) || null
}

/** The title the phone's top bar prints: the short form when there is one. */
export function displayShortTitle(bookId: string | null | undefined, registryTitle: string): string {
  return (bookId && DISPLAY_TITLES[bookId]?.short) || displayTitle(bookId, registryTitle)
}
