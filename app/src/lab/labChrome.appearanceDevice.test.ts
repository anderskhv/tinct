import { describe, expect, it } from 'vitest'
import { labAppearanceDevice } from './labChrome'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const PIXEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
const mouse = { primaryHoverNone: false }
const finger = { primaryHoverNone: true }

// Anders, 17 Dec 2026: settings follow the device, layout the window. Nothing here reads a window's width.
describe('labAppearanceDevice', () => {
  it('a computer keeps its desktop appearance however narrow its window', () => {
    expect(labAppearanceDevice({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 0, screenShortSide: 900, ...mouse })).toBe('desktop')
    expect(labAppearanceDevice({ userAgent: WINDOWS, platform: 'Win32', maxTouchPoints: 0, screenShortSide: 1080, mobileHint: false, ...mouse })).toBe('desktop')
  })

  it('a touchscreen laptop with a trackpad is a computer', () => {
    expect(labAppearanceDevice({ userAgent: WINDOWS, platform: 'Win32', maxTouchPoints: 10, screenShortSide: 1080, mobileHint: false, ...mouse })).toBe('desktop')
  })

  it('a phone keeps its phone appearance, upright or sideways', () => {
    expect(labAppearanceDevice({ userAgent: IPHONE, platform: 'iPhone', maxTouchPoints: 5, screenShortSide: 390, ...finger })).toBe('phone')
    expect(labAppearanceDevice({ userAgent: PIXEL, platform: 'Linux armv8l', maxTouchPoints: 5, screenShortSide: 412, ...finger })).toBe('phone')
  })

  it('the client hint names a phone even when the user agent is reduced', () => {
    expect(labAppearanceDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36', mobileHint: true, maxTouchPoints: 5, ...finger })).toBe('phone')
  })

  it('a touch screen with a phone-sized short side is a phone', () => {
    expect(labAppearanceDevice({ userAgent: WINDOWS, maxTouchPoints: 5, screenShortSide: 480, ...finger })).toBe('phone')
  })

  it('a tablet is left to the surface (null)', () => {
    expect(labAppearanceDevice({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 5, screenShortSide: 820, ...finger })).toBeNull()
    expect(labAppearanceDevice({ userAgent: ANDROID_TABLET, platform: 'Linux armv8l', maxTouchPoints: 10, screenShortSide: 800, mobileHint: false, ...finger })).toBeNull()
  })

  it('with no pointer media known, a touch screen is left to the surface and a screen without touch is a computer', () => {
    expect(labAppearanceDevice({ userAgent: ANDROID_TABLET, maxTouchPoints: 10, screenShortSide: 800 })).toBeNull()
    expect(labAppearanceDevice({ userAgent: WINDOWS, maxTouchPoints: 0 })).toBe('desktop')
  })
})
