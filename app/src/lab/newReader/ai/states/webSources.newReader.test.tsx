// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NrChatAnswerBody } from '../chat'
import { NrAnswer, NrCardStars } from '../cards'

afterEach(() => { cleanup() })

// The Worker's answer as it streams and as it is saved (worker/routes/chat.ts; companion/webSources.ts).
const SEARCHED = 'Keller read the field as a sign of hope.\n\nSources: [britannica.com](https://www.britannica.com/biography/Timothy-Keller "Timothy Keller | Britannica") · [nytimes.com](https://www.nytimes.com/2023/05/19/keller.html "Tim Keller, pastor")'
const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

describe("Chat's web search, as the approved search-state mockup draws it", () => {
  it('a searched answer in the chat ends in one "Sources · site · site" line of links, the markdown never shown', () => {
    const { container } = render(<NrChatAnswerBody content={SEARCHED} />)
    const line = screen.getByTestId('nr-web-sources')
    expect(text(line)).toBe('Sources·britannica.com·nytimes.com')
    const links = [...line.querySelectorAll('a')]
    expect(links.map(link => [link.textContent, link.getAttribute('href'), link.target, link.rel, link.title])).toEqual([
      ['britannica.com', 'https://www.britannica.com/biography/Timothy-Keller', '_blank', 'noopener noreferrer', 'Timothy Keller | Britannica'],
      ['nytimes.com', 'https://www.nytimes.com/2023/05/19/keller.html', '_blank', 'noopener noreferrer', 'Tim Keller, pastor'],
    ])
    expect(container.textContent).not.toContain('](')
    expect(text(container)).toContain('Keller read the field as a sign of hope.')
  })

  it('a failed search says so, and Search again asks again', () => {
    const again = vi.fn()
    render(<NrChatAnswerBody content={'I could not check just now.\n\nSource search: failed'} onSearchAgain={again} />)
    expect(text(screen.getByTestId('nr-web-sources'))).toBe('The web search failed. Search again')
    fireEvent.click(screen.getByTestId('nr-web-search-again'))
    expect(again).toHaveBeenCalledTimes(1)
    cleanup()
    render(<NrAnswer text={'Later.\n\nSource search: did not run'} />)
    expect(text(screen.getByTestId('nr-web-sources'))).toBe('The web search did not run: too many searches in a minute. Ask again to retry.')
  })

  it('a card draws the same Sources line under its answer', () => {
    const { container } = render(<NrAnswer text={SEARCHED} />)
    expect(text(screen.getByTestId('nr-web-sources'))).toBe('Sources·britannica.com·nytimes.com')
    expect(screen.getByTestId('nr-web-sources').className).toContain('is-card')
    expect(container.querySelectorAll('[data-testid="nr-card-source"]')).toHaveLength(0)
  })

  it('while the search runs, a card\'s wait is "⁂ Searching the web…" in place of the stars; any other wait keeps its stars', () => {
    const { container } = render(<NrCardStars line={'Searching the web\u2026'} />)
    expect(text(screen.getByTestId('nr-wait-line'))).toBe('⁂Searching the web…')
    expect(container.querySelector('.nr-stars')).toBeNull()
    cleanup()
    const other = render(<NrCardStars line={'Reading chapter 2\u2026'} />)
    expect(other.container.querySelector('[data-testid="nr-wait-line"]')).toBeNull()
  })
})
