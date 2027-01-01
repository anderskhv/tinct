/**
 * Chat's web search line at an answer's foot (book reader's Chat and Ask, 1 Jan 2027). The Worker (chat.ts) ends a
 * searched answer with one canonical line built from the search's own citations, as the answer's last text, so the
 * stream, the non-streamed reply and the saved thread all carry it:
 *   "Sources: [britannica.com](https://… "Title") · [nytimes.com](https://… "Title")"   (the answer cites pages)
 *   "Source search: failed" | "Source search: did not run"                              (it failed, or hit its limit)
 * The readers draw that line apart (splitSourcesLine), in the interface font: site names linked, or a plain line with
 * "Search again". Only urls the search returned are linked. Pure: no browser or Worker APIs.
 */

export interface SearchSource {
  url: string
  title: string
}

export type SourceSearchOutcome = 'found' | 'failed' | 'limited'

/** The status line while a web search runs (chat.ts sends it; the readers draw it as the approved search line). */
export const WEB_SEARCH_STATUS = 'Searching the web\u2026'

/** At most this many sites on the line. */
export const SOURCES_LINE_MAX = 4

const FAILED_LINE = 'Source search: failed'
const LIMITED_LINE = 'Source search: did not run'

/** A link's site name: its host without "www.", or null for anything but an http(s) address. */
export function sourceSiteName(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.hostname.replace(/^www\./i, '') || null
  } catch {
    return null
  }
}

const markdownUrl = (url: string) => url.replace(/[<>()\s"]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
const markdownTitle = (title: string) => title.replace(/["\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)

/** The canonical line for a report; '' when there is nothing to show (found, but no web address among the sources). */
export function sourceSearchLine(report: { outcome: SourceSearchOutcome; sources: SearchSource[] }): string {
  if (report.outcome === 'failed') return FAILED_LINE
  if (report.outcome === 'limited') return LIMITED_LINE
  const seen = new Set<string>()
  const links: string[] = []
  for (const source of report.sources) {
    const site = sourceSiteName(source.url)
    if (!site || seen.has(site)) continue
    seen.add(site)
    links.push(`[${site.replace(/[[\]]/g, '')}](${markdownUrl(source.url)} "${markdownTitle(source.title)}")`)
    if (links.length === SOURCES_LINE_MAX) break
  }
  return links.length ? `Sources: ${links.join(' · ')}` : ''
}

const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)(?:\s+"([^"\n]*)")?\)/g
const ONE_LINK = String.raw`\[[^\]\n]+\]\(https?:\/\/[^\s)]+(?:\s+"[^"\n]*")?\)`
const SOURCES_LINE = new RegExp(String.raw`^\s*(?:\*\*)?Sources:?(?:\*\*)?\s*(${ONE_LINK}(?:\s*·\s*${ONE_LINK})*)\s*$`)

export interface SourcesLinePart {
  /** The answer without its closing line. */
  body: string
  /** The linked sites (label, url, title), when the line lists sources. */
  sources: Array<{ label: string; url: string; title: string }>
  /** The search failed, or did not run because of its limit. */
  searchFailure: 'failed' | 'limited' | null
}

/**
 * An answer's text and its closing sources line, when its last paragraph is one (the source search's canonical line,
 * or a spoken answer's numbered links); otherwise the text as it is.
 */
export function splitSourcesLine(content: string): SourcesLinePart {
  const trimmed = content.replace(/\s+$/, '')
  const at = trimmed.lastIndexOf('\n\n')
  const last = (at >= 0 ? trimmed.slice(at + 2) : trimmed).trim()
  const body = at >= 0 ? trimmed.slice(0, at) : ''
  if (last === FAILED_LINE) return { body, sources: [], searchFailure: 'failed' }
  if (last === LIMITED_LINE) return { body, sources: [], searchFailure: 'limited' }
  const match = SOURCES_LINE.exec(last)
  if (!match) return { body: content, sources: [], searchFailure: null }
  // A spoken answer's numbered links ("[1](…)") read as their site names.
  const sources = [...match[1].matchAll(LINK)].map(link => ({ label: /^\d+$/.test(link[1].trim()) ? sourceSiteName(link[2]) ?? link[1].trim() : link[1].trim(), url: link[2], title: (link[3] ?? '').trim() }))
  return { body, sources, searchFailure: null }
}
