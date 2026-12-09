import { afterEach, describe, expect, it, vi } from 'vitest'
import { MICROPHONE_MESSAGES, MicrophoneRequestError, microphoneFailureFor, microphoneFailureMessage, microphoneFailureReason, microphoneHelpBrowser, microphonePermissionState, requestTalkMicrophone, resetMicrophonePermissionForTests, talkFailedDiagnostics, talkFailMsBucket, watchMicrophonePermission } from './microphoneRequest'

const domError = (name: string) => Object.assign(new Error(`${name} from the browser`), { name })

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe("Talk's microphone request", () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'missing'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'busy'],
    ['OverconstrainedError', 'constraints'],
    ['InvalidStateError', 'audio_session'],
    ['TypeError', 'unknown'],
  ])('%s reads as %s, with a next step', async (name, failure) => {
    expect(microphoneFailureFor(domError(name))).toBe(failure)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.reject(domError(name)) } })
    const error = await requestTalkMicrophone().stream.catch(e => e)
    expect(error).toBeInstanceOf(MicrophoneRequestError)
    expect(error.message).toBe(MICROPHONE_MESSAGES[failure as keyof typeof MICROPHONE_MESSAGES])
    // The browser's own wording never reaches the reader.
    expect(error.message).not.toContain('from the browser')
  })

  it('every message is one line', () => {
    for (const message of Object.values(MICROPHONE_MESSAGES)) {
      expect(message).not.toContain('\n')
      expect(message.length).toBeLessThan(130)
    }
  })

  it('a prompt left unanswered times out with the timeout line and lets the audio session go', async () => {
    vi.useFakeTimers()
    const types: string[] = []
    vi.stubGlobal('navigator', {
      audioSession: { get type() { return 'auto' }, set type(value: string) { types.push(value) } },
      mediaDevices: { getUserMedia: () => new Promise(() => {}) },
    })
    const request = requestTalkMicrophone(1_000)
    const outcome = request.stream.catch(e => e)
    await vi.advanceTimersByTimeAsync(1_001)
    expect((await outcome).message).toBe(MICROPHONE_MESSAGES.timeout)
    expect(types).toEqual(['play-and-record', 'auto'])
  })

  it('sets play-and-record before asking, since WebKit refuses capture under a playback session', () => {
    const order: string[] = []
    vi.stubGlobal('navigator', {
      audioSession: { get type() { return 'playback' }, set type(value: string) { order.push(value) } },
      mediaDevices: { getUserMedia: () => { order.push('getUserMedia'); return new Promise(() => {}) } },
    })
    requestTalkMicrophone().cancel()
    expect(order).toEqual(['play-and-record', 'getUserMedia', 'playback'])
  })

  it('no microphone API: the unavailable line, no audio session change', async () => {
    const types: string[] = []
    vi.stubGlobal('navigator', { audioSession: { get type() { return 'auto' }, set type(value: string) { types.push(value) } } })
    const error = await requestTalkMicrophone().stream.catch(e => e)
    expect(error.message).toBe(MICROPHONE_MESSAGES.unavailable)
    expect(types).toEqual([])
  })
})

// 8 Dec 2026: a saved denial failed at once on every tap, and no message offered the typed chat.
describe('a saved denial, read before the tap', () => {
  afterEach(() => resetMicrophonePermissionForTests())

  /** The browser's PermissionStatus: `state` follows the site setting, as the browser's own object does. */
  function stubPermission(initial: string) {
    const status = { state: initial }
    const order: string[] = []
    const query = vi.fn(async () => { order.push('query'); return status })
    const getUserMedia = vi.fn(() => { order.push('getUserMedia'); return new Promise(() => {}) })
    vi.stubGlobal('navigator', {
      audioSession: { get type() { return 'auto' }, set type(value: string) { order.push(`audioSession:${value}`) } },
      mediaDevices: { getUserMedia },
      permissions: { query },
    })
    return { status, order, getUserMedia }
  }
  const answered = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() }

  it("'denied': getUserMedia is not called, no audio session is taken, and the failure is denied at once", async () => {
    const { order, getUserMedia } = stubPermission('denied')
    watchMicrophonePermission()
    await answered()
    order.length = 0
    const request = requestTalkMicrophone()
    expect(request.settled).toBe(true)
    expect(request.permissionState).toBe('denied')
    expect(request.settledAt).toBe(request.requestedAt)
    const error = await request.stream.catch(e => e)
    expect(error).toBeInstanceOf(MicrophoneRequestError)
    expect(error.failure).toBe('denied')
    expect(microphoneFailureReason(error)).toBe('NotAllowedError')
    expect(getUserMedia).not.toHaveBeenCalled()
    expect(order.filter(step => step !== 'query')).toEqual([])
  })

  it("'prompt': getUserMedia is called synchronously in the tap, before any new query", async () => {
    const { order } = stubPermission('prompt')
    watchMicrophonePermission()
    await answered()
    order.length = 0
    const request = requestTalkMicrophone()
    // Nothing awaited: WebKit still counts the call as made in the gesture.
    expect(order).toEqual(['audioSession:play-and-record', 'getUserMedia', 'query'])
    expect(request.permissionState).toBe('prompt')
    request.cancel()
  })

  it('a query still unanswered at the tap: unknown, so the request goes ahead in the tap', () => {
    const { getUserMedia } = stubPermission('denied')
    watchMicrophonePermission()
    const request = requestTalkMicrophone()
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(request.permissionState).toBe('unsupported')
    request.cancel()
  })

  it('a reader who allows the microphone in the browser is asked on the next tap', async () => {
    const { status, getUserMedia } = stubPermission('denied')
    watchMicrophonePermission()
    await answered()
    expect(requestTalkMicrophone().settled).toBe(true)
    expect(getUserMedia).not.toHaveBeenCalled()
    status.state = 'granted'
    const request = requestTalkMicrophone()
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(request.permissionState).toBe('granted')
    request.cancel()
  })

  it.each([
    ['no Permissions API', undefined],
    ['a query that throws', { query: () => { throw new TypeError("'microphone' is not a valid PermissionName") } }],
    ['a query that rejects (Firefox)', { query: () => Promise.reject(new TypeError('not a valid value for enumeration PermissionName')) }],
  ])('%s keeps the current path: unsupported, asked in the tap', async (_label, permissions) => {
    const getUserMedia = vi.fn(() => new Promise(() => {}))
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, ...(permissions ? { permissions } : {}) })
    watchMicrophonePermission()
    await answered()
    const request = requestTalkMicrophone()
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(request.permissionState).toBe('unsupported')
    expect(microphonePermissionState()).toBe('unsupported')
    request.cancel()
  })
})

describe('talk_failed codes', () => {
  it('fail_ms_bucket splits at half a second, from the request to the failure', () => {
    expect(talkFailMsBucket(0)).toBe('<500ms')
    expect(talkFailMsBucket(499)).toBe('<500ms')
    expect(talkFailMsBucket(500)).toBe('>=500ms')
    expect(talkFailedDiagnostics({ permissionState: 'prompt', requestedAt: 1_000 }, 0, 1_700)).toEqual({ permission_state: 'prompt', fail_ms_bucket: '>=500ms' })
    expect(talkFailedDiagnostics(null, 1_000, 1_100)).toEqual({ permission_state: 'unsupported', fail_ms_bucket: '<500ms' })
  })
})

describe("the messages: steps for the reader's browser, and typing as the way on", () => {
  const CHROME_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  const CHROME_ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  const SAFARI_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
  const SAFARI_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
  const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1'
  const EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
  const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0'

  it.each([
    ['Chrome on a Mac', CHROME_MAC, 0, 'chrome'],
    ['Chrome on Android', CHROME_ANDROID, 5, 'chrome'],
    ['Safari on an iPhone', SAFARI_IPHONE, 5, 'safari_ios'],
    // iPadOS asks for the desktop site: a Mac with touch.
    ['Safari on an iPad', SAFARI_MAC, 5, 'safari_ios'],
    ['Safari on a Mac', SAFARI_MAC, 0, 'safari_mac'],
    ['Chrome on an iPhone', CHROME_IOS, 5, 'other'],
    ['Edge', EDGE, 0, 'other'],
    ['Firefox', FIREFOX, 0, 'other'],
    ['no user agent', '', 0, 'other'],
  ])('%s gets the %s steps', (_label, userAgent, touch, browser) => {
    expect(microphoneHelpBrowser(userAgent as string, touch as number)).toBe(browser)
  })

  it('a blocked microphone names the steps for Chrome, Safari on iOS and Safari on a Mac', () => {
    expect(microphoneFailureMessage('denied', 'en', 'chrome')).toContain('site settings icon in the address bar, then Microphone, Allow')
    expect(microphoneFailureMessage('denied', 'en', 'safari_ios')).toContain('Tap aA in the address bar, then Website Settings, Microphone, Allow')
    expect(microphoneFailureMessage('denied', 'en', 'safari_mac')).toContain('In Safari, open Settings, Websites, Microphone')
    expect(microphoneFailureMessage('denied', 'en', 'other')).toBe(MICROPHONE_MESSAGES.denied)
    expect(microphoneFailureMessage('denied', 'da', 'safari_ios')).toContain('Tryk på aA i adresselinjen')
  })

  it('every microphone failure, in English and Danish, ends with typing as the way on', () => {
    const failures = Object.keys(MICROPHONE_MESSAGES) as Array<keyof typeof MICROPHONE_MESSAGES>
    expect(failures).toHaveLength(8)
    for (const browser of ['chrome', 'safari_ios', 'safari_mac', 'other'] as const) {
      for (const failure of failures) {
        const en = microphoneFailureMessage(failure, 'en', browser)
        const da = microphoneFailureMessage(failure, 'da', browser)
        expect(en, `${failure} en ${browser}`).toMatch(/(?:or type your question|type your question instead)\.$/i)
        expect(da, `${failure} da ${browser}`).toMatch(/(?:eller skriv dit spørgsmål|Skriv dit spørgsmål i stedet)\.$/i)
        expect(en.length, `${failure} en ${browser}`).toBeLessThan(130)
        expect(da.length, `${failure} da ${browser}`).toBeLessThan(140)
      }
    }
  })
})
