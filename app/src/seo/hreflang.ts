/**
 * The language pair of a public reading page (Anders, 1 Dec 2026): an English page (`/read/…`) and its Danish
 * counterpart (`/nudansk/…`, danishPages.ts) name each other, both ways, with x-default the English. Only pages that
 * may both be indexed carry the pair; each page's canonical stays its own address.
 */

/** A book's Danish pages, as an English page names them: the book page, a chapter's page, a scene's page. */
export interface DanishCounterpart {
  book: string
  chapter: (chapterNumber: number) => string
  /** From the English scene address (act-3-scene-1). */
  scene: (englishSlug: string) => string
}

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The three alternate links, absolute: en, da and x-default (the English page). */
export function hreflangLinks(englishUrl: string, danishUrl: string): string {
  return [
    `<link rel="alternate" hreflang="en" href="${escape(englishUrl)}">`,
    `<link rel="alternate" hreflang="da" href="${escape(danishUrl)}">`,
    `<link rel="alternate" hreflang="x-default" href="${escape(englishUrl)}">`,
  ].join('\n  ')
}
