// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LabApp } from './LabApp'
import { fallbackLabSource } from './labSource'
import { writeReplyLanguageChoice } from './labAiPrefs'
import { LabSuperMenu } from './LabSuperMenu.tsx'
import { LabChapterEnd } from './LabChapterEnd'
import { LabPhoneBar } from './marginPhone/LabPhoneBar'
import { ReaderLanguageContext } from '../i18n/useReaderCopy'

/**
 * Danish step 2 (Anders, 3 Dec 2026): the reader's interface follows its Sprog. Følg bogen (the default) on a Danish
 * edition is Danish; Dansk or English choose; an English edition under Følg bogen stays exactly English.
 */
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); sessionStorage.clear() })

function openReader(editionKey: string, bookId: string) {
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: editionKey, compareEdition: editionKey === 'modern-da' ? 'modern-en' : 'original-en', voicePersona: 'female', voicePersonaChosen: true }))
  vi.stubGlobal('Audio', class { play = vi.fn(async () => {}); pause() {}; addEventListener() {}; removeEventListener() {}; removeAttribute() {} })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
  const text = editionKey === 'modern-da' ? '»Ja, selvfølgelig, hvis det er fint i morgen,« sagde fru Ramsay.' : '“Yes, of course, if it’s fine tomorrow,” said Mrs Ramsay.'
  const base = fallbackLabSource()
  render(<LabApp pathname="/lab/phone" source={{ ...base, bookId, paragraphs: [text], followParagraphs: [{ index: 0, text }] }} authToken={null} />)
}

async function menuLabels(): Promise<string[]> {
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)) })
  fireEvent.click(screen.getByTestId('lab-super'))
  const menu = await screen.findByTestId('lab-super-menu')
  return Array.from(menu.querySelectorAll('.lab-super-row-label')).map(node => node.textContent ?? '')
}

describe('the reader’s interface language', () => {
  it('Følg bogen on a Danish edition: the t menu is Danish', async () => {
    openReader('modern-da', 'to-the-lighthouse')
    const labels = await menuLabels()
    expect(labels).toEqual(expect.arrayContaining(['Chat', 'Tal', 'Bring mig ajour', 'Udseende', 'Bogindstillinger', 'Lydindstillinger', 'AI-indstillinger', 'Profil']))
    expect(labels).not.toContain('Appearance')
    expect(labels).not.toContain('Catch me up')
  })

  it('Følg bogen on an English edition: the t menu is the English it was', async () => {
    openReader('modern-en', 'to-the-lighthouse')
    const labels = await menuLabels()
    expect(labels).toEqual(expect.arrayContaining(['Chat', 'Talk', 'Catch me up', 'Appearance', 'Book settings', 'Audio settings', 'AI settings', 'Profile']))
    expect(labels).not.toContain('Udseende')
  })

  it('Sprog English on a Danish edition keeps English; Sprog Dansk on an English edition is Danish', async () => {
    writeReplyLanguageChoice('en')
    openReader('modern-da', 'to-the-lighthouse')
    expect(await menuLabels()).toContain('Appearance')
    cleanup()
    writeReplyLanguageChoice('da')
    openReader('modern-en', 'to-the-lighthouse')
    await waitFor(async () => expect(await menuLabels()).toContain('Udseende'))
  })
})

describe('the pieces, under each language', () => {
  const bar = (lang: 'en' | 'da') => render(<ReaderLanguageContext.Provider value={lang}>
    <LabPhoneBar text="sagde fru Ramsay" fallbackY={200} onAsk={() => {}} onExplain={() => {}} onSimplify={() => {}} onHighlight={() => {}} onNote={() => {}} onMore={() => {}} onRemove={() => {}} onDismiss={() => {}} />
  </ReaderLanguageContext.Provider>)

  it('the phone’s selection bar', () => {
    bar('da')
    expect(screen.getByTestId('lab-pbar-ask').textContent).toBe('Spørg')
    expect(screen.getByTestId('lab-pbar-explain').textContent).toBe('Forklar')
    expect(screen.getByTestId('lab-pbar-simplify').textContent).toBe('Forenkl')
    expect(screen.getByTestId('lab-phone-bar').getAttribute('aria-label')).toBe('Markering')
    cleanup()
    bar('en')
    expect(screen.getByTestId('lab-pbar-ask').textContent).toBe('Ask')
    expect(screen.getByTestId('lab-pbar-explain').textContent).toBe('Explain')
    expect(screen.getByTestId('lab-pbar-simplify').textContent).toBe('Simplify')
    expect(screen.getByTestId('lab-phone-bar').getAttribute('aria-label')).toBe('Selection')
  })

  it('the chapter’s end', () => {
    render(<ReaderLanguageContext.Provider value="da"><LabChapterEnd hasNext onContinue={() => {}} onDiscuss={() => {}} /></ReaderLanguageContext.Provider>)
    const end = screen.getByTestId('lab-chapter-end')
    expect(end.getAttribute('aria-label')).toBe('Kapitlet er slut')
    expect(end.textContent).toContain('Resumé')
    expect(end.textContent).toContain('Næste kapitel')
    cleanup()
    render(<LabChapterEnd hasNext onContinue={() => {}} onDiscuss={() => {}} />)
    expect(screen.getByTestId('lab-chapter-end').textContent).toContain('Next chapter')
  })

  it('a menu with no provider (outside the reader) is English', () => {
    render(<LabSuperMenu open phone onSelect={() => {}} onClose={() => {}} />)
    expect(screen.getByTestId('lab-super-row-text').textContent).toContain('Appearance')
  })
})
