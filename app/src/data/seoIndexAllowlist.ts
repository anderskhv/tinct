/**
 * Which books search engines may index beyond their book page (Anders, 16 Nov 2026,
 * docs/seo-chapter-pages-brief-2026-11-16.md).
 *
 * Every book with an unheld Modern English edition has chapter pages at /read/{book}/chapter-N, and every
 * reader can open them. Only a book listed here gets them indexed: a self-canonical, no robots tag, and a
 * place in the sitemap. Every other book's chapter pages carry `noindex, follow` (meta tag and X-Robots-Tag)
 * and stay out of the sitemap. Later waves are switched on by adding ids here, after Search Console results.
 *
 * A book whose edition source is unknown (no translator and year in the registry, see editionSources.ts)
 * cannot be indexed even when listed: the build leaves its pages `noindex, follow` and names it.
 */
export const SEO_INDEX_ALLOWLIST: readonly string[] = [
  // Wave 1 (16 Nov 2026)
  'crime-and-punishment',
  'brothers-karamazov',
  'anna-karenina',
  'notes-from-underground',
  'war-and-peace',
  'ivan-ilyich',
  'pride-and-prejudice',
  'sense-and-sensibility',
  'jane-eyre',
  'wuthering-heights',
  'middlemarch',
  'moby-dick',
  'frankenstein',
  'great-expectations',
  'heart-of-darkness',
  // Wave 2 (19 Nov 2026, docs/seo-brief-2026-11-19.md). master-and-margarita waits for Anders to approve its note:
  // the registry names no translator for Tinct's own translation from the Russian.
  // the-histories left on 1 Dec 2026 (Anders, Search Console audit): its 1,524 chapter pages were about half the
  // sitemap with no impressions. Its book page, /read/the-histories, stays indexed like every book page.
  'odyssey',
  'oresteia',
  'beowulf',
  // Wave 3 (1 Dec 2026, Anders): books already getting page-1 impressions in Search Console.
  'the-art-of-war',
  'gilgamesh',
  'the-prince',
  'the-awakening',
  'federalist-papers',
  'descartes-meditations',
  'antigone',
  'medea',
  'nicomachean-ethics',
  // Wave 4 (10 Dec 2026, Anders): demand already shown in Bing and Copilot (the Republic's chapter list had 273 Copilot
  // citations; Symposium and the Jungle Book had Bing impressions), before Wave 3 could be judged in Search Console.
  'iliad',
  'the-republic',
  'divine-comedy',
  'symposium',
  'meditations',
  'jungle-book',
  'a-little-princess',
  // Added to Wave 4 the same day (Anders): Epictetus's Manual, for his book club, whose section pages will be shared.
  'the-manual',
]
