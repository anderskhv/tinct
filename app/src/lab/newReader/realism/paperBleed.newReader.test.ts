import { describe, expect, it } from 'vitest'
import { iPhoneSafari } from './NrPaperBleed'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'

describe('paper behind Safari\'s bars', () => {
  it('is on in Safari on an iPhone', () => {
    expect(iPhoneSafari(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, false)).toBe(true)
  })
  it('is off from the home screen, in other browsers and in an app\'s own window', () => {
    expect(iPhoneSafari(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, true)).toBe(false)
    expect(iPhoneSafari(`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, false)).toBe(false)
    expect(iPhoneSafari(`${IPHONE} Mobile/15E148 Instagram 350.0`, false)).toBe(false)
    expect(iPhoneSafari('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', false)).toBe(false)
    expect(iPhoneSafari('Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', false)).toBe(false)
  })
})
