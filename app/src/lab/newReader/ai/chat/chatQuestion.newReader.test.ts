import { describe, expect, it } from 'vitest'
import { nrChatQuestionTop } from './NrChatPanel'

describe('Chat keeps the start of the newest reply in view', () => {
  it('keeps the usual 24px inset for short questions, without scrolling before the start', () => {
    expect(nrChatQuestionTop({ offsetTop: 140, offsetHeight: 40 }, 210)).toBe(116)
    expect(nrChatQuestionTop({ offsetTop: 12, offsetHeight: 40 }, 210)).toBe(0)
  })

  it('leaves room for two reply lines when a long question fills a small phone', () => {
    const question = { offsetTop: 460, offsetHeight: 232 }
    const height = 210
    const top = nrChatQuestionTop(question, height)
    const answerTop = question.offsetTop + question.offsetHeight + 8
    expect(top + height - answerTop).toBe(56)
    expect(top).toBeLessThan(question.offsetTop + question.offsetHeight)
  })
})
