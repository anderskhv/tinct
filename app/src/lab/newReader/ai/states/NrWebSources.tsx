import type { ReactNode } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import { splitSourcesLine, WEB_SEARCH_STATUS, type SourcesLinePart } from '../../../../companion/webSources'

/**
 * Chat's web search in the chat and the cards, book and phone (1 Jan 2027; the search-state mockup Anders approved):
 * while it runs, one quiet line "⁂ Searching the web…" in place of the wait's stars; under the answer, one compact
 * line over a hairline, "Sources · britannica.com · nytimes.com", each site linked to the page the search returned;
 * a failed search or one that did not run says so plainly, with a retry (webSources.ts).
 */
export function nrWebSourcesOf(content: string): SourcesLinePart {
  return splitSourcesLine(content)
}

/** Whether a wait's status line is the web search's (drawn as NrSearchingLine). */
export function nrIsWebSearchStatus(line: string | null | undefined): boolean {
  return line === WEB_SEARCH_STATUS
}

export function NrSearchingLine({ place }: { place: 'chat' | 'card' }): ReactNode {
  return <p className={`nr-searching is-${place}`} data-testid="nr-wait-line" data-search="running" aria-live="polite">
    <span className="nr-searching-mark" aria-hidden="true">⁂</span>{WEB_SEARCH_STATUS}
  </p>
}

export function NrWebSources({ part, onRetry, place }: { part: SourcesLinePart; onRetry?: () => void; place: 'chat' | 'card' }): ReactNode {
  const t = useReaderText()
  if (part.searchFailure) {
    return <p className={`nr-web-sources is-failed is-${place}`} data-testid="nr-web-sources" data-search={part.searchFailure}>
      {t(part.searchFailure === 'failed' ? 'nr.ai.webSearchFailed' : 'nr.ai.webSearchLimited')}{' '}
      {onRetry
        ? <button type="button" className="nr-web-sources-retry" data-testid="nr-web-search-again" onClick={onRetry}>{t('nr.ai.webSearchAgain')}</button>
        : t('nr.ai.webSearchAskAgain')}
    </p>
  }
  if (!part.sources.length) return null
  return <p className={`nr-web-sources is-${place}`} data-testid="nr-web-sources">
    {t('nr.ai.webSources')}
    {part.sources.map(source => <span key={source.url}>
      <span className="nr-web-sources-dot" aria-hidden="true">·</span>
      <a href={source.url} target="_blank" rel="noopener noreferrer" title={source.title || undefined}>{source.label}</a>
    </span>)}
  </p>
}
