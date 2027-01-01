import { describe, expect, it } from 'vitest'
import { sourceSearchLine, sourceSiteName, splitSourcesLine } from './webSources'

describe("the web search's Sources line", () => {
  const keller = { url: 'https://www.britannica.com/biography/Timothy-Keller', title: 'Timothy Keller | Britannica' }

  it('names each site once, at most four, linking only http(s) addresses the search returned', () => {
    expect(sourceSiteName('https://www.nytimes.com/x')).toBe('nytimes.com')
    expect(sourceSiteName('javascript:alert(1)')).toBeNull()
    expect(sourceSearchLine({ outcome: 'found', sources: [keller, { ...keller, url: 'https://britannica.com/other' }, { url: 'ftp://x.org/a', title: 'x' }] }))
      .toBe('Sources: [britannica.com](https://www.britannica.com/biography/Timothy-Keller "Timothy Keller | Britannica")')
    const many = ['a', 'b', 'c', 'd', 'e'].map(site => ({ url: `https://${site}.org/p`, title: `"${site}"` }))
    expect(sourceSearchLine({ outcome: 'found', sources: many }).match(/\]\(/g)).toHaveLength(4)
    expect(sourceSearchLine({ outcome: 'found', sources: [] })).toBe('')
  })

  it('says plainly when the search failed or did not run', () => {
    expect(sourceSearchLine({ outcome: 'failed', sources: [] })).toBe('Source search: failed')
    expect(sourceSearchLine({ outcome: 'limited', sources: [] })).toBe('Source search: did not run')
    expect(splitSourcesLine('No luck.\n\nSource search: failed')).toEqual({ body: 'No luck.', sources: [], searchFailure: 'failed' })
    expect(splitSourcesLine('Later.\n\nSource search: did not run').searchFailure).toBe('limited')
  })

  it('splits an answer from its closing line, and leaves any other answer whole', () => {
    const answer = `Keller called it hope.\n\n${sourceSearchLine({ outcome: 'found', sources: [keller] })}`
    expect(answer).toBe('Keller called it hope.\n\nSources: [britannica.com](https://www.britannica.com/biography/Timothy-Keller "Timothy Keller | Britannica")')
    expect(splitSourcesLine(answer)).toEqual({ body: 'Keller called it hope.', sources: [{ label: 'britannica.com', url: keller.url, title: keller.title }], searchFailure: null })
    // A spoken answer's numbered links (useLabAsk withVoiceSources) read the same way.
    expect(splitSourcesLine('Said so.\n\nSources: [1](https://a.org/x "A") · [2](https://b.org/y "B")').sources.map(source => source.url)).toEqual(['https://a.org/x', 'https://b.org/y'])
    expect(splitSourcesLine('Sources: tell me about them.').sources).toEqual([])
    expect(splitSourcesLine('He cites [Bunyan](https://x.org) here.\n\nAnd more.').body).toBe('He cites [Bunyan](https://x.org) here.\n\nAnd more.')
  })
})
