import { describe, expect, it } from 'vitest'
import { DANISH, ENGLISH, LANGUAGES, OTHER_LANGUAGES, REPLY_LANGUAGE_MENU, editionLanguage, isLanguageCode, languagePackage } from '../i18n/languages'
import { OFFERED_DANISH_EDITIONS } from '../data/editionAvailability'
import { parseReplyLanguageChoice, replyLanguageKey, replyLanguageKeyFor, replyLanguageLine, resolveReplyLanguage } from './replyLanguage'

describe('the language package (Danish step 1)', () => {
  it('has one entry per language, English first, each with what the reader and the AI need', () => {
    expect(LANGUAGES.map(language => language.code)).toEqual(['en', 'da'])
    expect(OTHER_LANGUAGES).toEqual([DANISH])
    expect(DANISH).toMatchObject({ code: 'da', name: 'Dansk', englishName: 'Danish', editionKey: 'modern-da', slug: 'nudansk' })
    expect(DANISH.notice).toBe('Tinct taler nu dansk her. Skift under menuen → Sprog.')
    expect(DANISH.ai.reply).toMatch(/^Reply language: Danish\. Write every answer in Danish/)
    expect(DANISH.ai.reply).toContain('Simplify gives plain, everyday Danish.')
    expect(DANISH.ai.talk).toMatch(/Speak Danish/)
    expect(ENGLISH).toMatchObject({ code: 'en', name: 'English', editionKey: null, slug: null, notice: null })
    expect(REPLY_LANGUAGE_MENU).toEqual({ label: 'Sprog', followBook: 'Følg bogen', note: 'Sproget, Tinct svarer på.' })
    expect(languagePackage('da')).toBe(DANISH)
    expect(isLanguageCode('da')).toBe(true)
    expect(isLanguageCode('book')).toBe(false)
    expect(isLanguageCode('sv')).toBe(false)
  })

  it('takes an edition\'s language from the allowlist, never from its key alone', () => {
    expect(editionLanguage('apology', 'modern-da')).toBe('da')
    expect(editionLanguage('apology', 'modern-en')).toBe('en')
    expect(editionLanguage('apology', 'original-en')).toBe('en')
    // A Danish file that is not offered (withdrawn) is not a Danish edition.
    expect(OFFERED_DANISH_EDITIONS.has('bible/modern-da')).toBe(false)
    expect(editionLanguage('bible', 'modern-da')).toBe('en')
    expect(editionLanguage(undefined, 'modern-da')).toBe('en')
    expect(editionLanguage('apology', undefined)).toBe('en')
    // Every offered Danish edition is Danish.
    for (const identity of OFFERED_DANISH_EDITIONS) {
      const [bookId, editionKey] = identity.split('/')
      expect(editionLanguage(bookId, editionKey)).toBe('da')
    }
  })
})

describe('the reply language', () => {
  it('reads a choice; anything else follows the book', () => {
    expect(parseReplyLanguageChoice('da')).toBe('da')
    expect(parseReplyLanguageChoice('en')).toBe('en')
    expect(parseReplyLanguageChoice('book')).toBe('book')
    expect(parseReplyLanguageChoice('Danish')).toBe('book')
    expect(parseReplyLanguageChoice(undefined)).toBe('book')
    expect(parseReplyLanguageChoice({ code: 'da' })).toBe('book')
  })

  it('follows the edition by default, and the reader\'s choice over it', () => {
    expect(resolveReplyLanguage('apology', 'modern-da')).toEqual({ code: 'da', edition: 'da', chosen: false })
    expect(resolveReplyLanguage('apology', 'modern-en')).toEqual({ code: 'en', edition: 'en', chosen: false })
    // "Dansk" on an English book: Danish answers about English text.
    expect(resolveReplyLanguage('apology', 'modern-en', 'da')).toEqual({ code: 'da', edition: 'en', chosen: true })
    // "English" on a Danish book: English answers.
    expect(resolveReplyLanguage('apology', 'modern-da', 'en')).toEqual({ code: 'en', edition: 'da', chosen: true })
    expect(resolveReplyLanguage('apology', 'modern-da', 'xx')).toEqual({ code: 'da', edition: 'da', chosen: false })
  })

  it('adds one line only where the answer is not English on an English edition by default', () => {
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-en'))).toBeNull()
    expect(replyLanguageLine(undefined)).toBeNull()
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-da'))).toBe(DANISH.ai.reply)
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-en', 'da'))).toBe(DANISH.ai.reply)
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-da', 'en'))).toBe(ENGLISH.ai.reply)
    // English by name keeps English even for a question asked in Danish.
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-en', 'en'))).toBe(ENGLISH.ai.reply)
    expect(replyLanguageLine(resolveReplyLanguage('apology', 'modern-da'), 'talk')).toBe(DANISH.ai.talk)
  })

  it('keys an answer by its language: English on an English edition keeps the old key, everything else moves', () => {
    expect(replyLanguageKey(resolveReplyLanguage('apology', 'modern-en'))).toBe('')
    expect(replyLanguageKey(resolveReplyLanguage('apology', 'modern-en', 'en'))).toBe('')
    expect(replyLanguageKey(resolveReplyLanguage('apology', 'modern-en', 'da'))).toBe('reply-da')
    expect(replyLanguageKey(resolveReplyLanguage('apology', 'modern-da'))).toBe('reply-da')
    expect(replyLanguageKey(resolveReplyLanguage('apology', 'modern-da', 'da'))).toBe('reply-da')
    // A Danish edition's English answers never take the key its old (no language rule) entries had.
    expect(replyLanguageKeyFor('apology', 'modern-da', 'en')).toBe('reply-en')
  })
})
