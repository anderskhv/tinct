// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLabPositionController, emptyLabPositionState, LAB_POSITION_DEVICE_KEY, LAB_POSITION_STORAGE_KEY, type LabBookPlace } from '../lab/labPosition'
import { writeLabPositionLocal } from '../lab/labPositionStore'
import { LAB_PREFS_KEY } from '../lab/labPrefs'
import { wipeLabDeviceUserData } from '../lab/labSignOut'
import { READING_MEMORY_DEVICE_KEY } from '../readingMemory/deviceStore'
import { READER_IDB_NAMES, sealReaderDataForSignOut, signOutSealed, unsealForTests } from './signOutSeal'

// Regression (8 Dec 2026): after t › Profile › Settings › Sign out, `tinct-lab-position` still held the
// reader's place. The wipe ran, then the still-open reader saved its place on pagehide / visibilitychange
// (useLabPositionSync → controller.flush('hide') → writeLabPositionLocal) on its way to /library.

const DEVICE = 'shared-device'
const MOBY: LabBookPlace = {
  bookId: 'moby-dick', headerBook: 'Moby-Dick', chapterNumber: 3, sequentialChapter: 3,
  paragraphIndex: 7, wordIndex: 0, updatedAt: 1_000, deviceId: DEVICE, rev: 1,
}

/** The reader as useLabPositionSync builds it: the controller persists through the device store. */
function liveReader() {
  const controller = createLabPositionController({ deviceId: DEVICE, persist: state => { writeLabPositionLocal(state) } })
  controller.replace({ ...emptyLabPositionState(DEVICE, 'user-a') })
  controller.note({ place: MOBY, reason: 'open-book', now: 1_000 })
  return controller
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
afterEach(() => { unsealForTests(); localStorage.clear(); sessionStorage.clear(); vi.restoreAllMocks() })

describe('sign-out seal', () => {
  it('reproduces the bug without the seal: the reader\'s pagehide save puts the place back after the wipe', () => {
    const reader = liveReader()
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toContain('moby-dick')
    wipeLabDeviceUserData()
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBeNull()
    reader.flush('hide')
    // This is why a wipe alone is not enough (and why a user switch, which stays on the page, does not seal).
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toContain('moby-dick')
    expect(signOutSealed()).toBe(false)
  })

  it('leaves no place behind: hide, pagehide and timer saves after sign-out write nothing', () => {
    const reader = liveReader()
    sealReaderDataForSignOut()
    wipeLabDeviceUserData()
    reader.flush('hide')
    reader.note({ place: { ...MOBY, paragraphIndex: 9 }, reason: 'page-turn', now: 2_000 })
    reader.flushPending()
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(LAB_POSITION_DEVICE_KEY)).toBeNull()
  })

  it('drops every reader-data write in Tinct\'s namespace and keeps device settings, auth and other storage', () => {
    sealReaderDataForSignOut()
    localStorage.setItem(READING_MEMORY_DEVICE_KEY, '{"sessions":{}}')
    localStorage.setItem('tinct:lab-library-boot', '{"hero":{"bookId":"moby-dick"}}')
    localStorage.setItem('tinct:reading-year:2026:user-a', '{}')
    localStorage.setItem('tinct-lab-highlights', '[]')
    for (const key of [READING_MEMORY_DEVICE_KEY, 'tinct:lab-library-boot', 'tinct:reading-year:2026:user-a', 'tinct-lab-highlights']) {
      expect(localStorage.getItem(key), key).toBeNull()
    }
    localStorage.setItem(LAB_PREFS_KEY, '{"version":2}')
    localStorage.setItem('tinct:device-preferences', '{"theme":"dark"}')
    localStorage.setItem('sb-project-auth-token', 'x')
    localStorage.setItem('unrelated', 'keep')
    sessionStorage.setItem('tinct:lab-reader-handoff', 'tab')
    expect(localStorage.getItem(LAB_PREFS_KEY)).toBe('{"version":2}')
    expect(localStorage.getItem('tinct:device-preferences')).toBe('{"theme":"dark"}')
    expect(localStorage.getItem('sb-project-auth-token')).toBe('x')
    expect(localStorage.getItem('unrelated')).toBe('keep')
    expect(sessionStorage.getItem('tinct:lab-reader-handoff')).toBe('tab')
    // Removing still works, so the wipe itself is never blocked.
    localStorage.removeItem('unrelated')
    expect(localStorage.getItem('unrelated')).toBeNull()
  })

  it('does not reopen the reader databases sign-out deletes; other databases open', () => {
    const open = vi.fn((_name: string, _version?: number) => ({}) as IDBOpenDBRequest)
    class FakeFactory { open(name: string, version?: number) { return open(name, version) } }
    const win = { localStorage, Storage, IDBFactory: FakeFactory, addEventListener: vi.fn(), removeEventListener: vi.fn(), location: { reload: vi.fn() } } as unknown as Window & typeof globalThis
    sealReaderDataForSignOut(win)
    const factory = new FakeFactory() as unknown as IDBFactory
    for (const name of READER_IDB_NAMES) expect(() => factory.open(name, 1), name).toThrow()
    expect(() => factory.open('another-db', 1)).not.toThrow()
    expect(open).toHaveBeenCalledTimes(1)
    unsealForTests()
    expect(() => factory.open('tinct-lab', 1)).not.toThrow()
  })

  it('reloads a signed-out page restored from the back/forward cache, so the old reader never resumes', () => {
    const listeners: Record<string, (event: { persisted: boolean }) => void> = {}
    const reload = vi.fn()
    const win = { localStorage, Storage, addEventListener: (type: string, fn: (event: { persisted: boolean }) => void) => { listeners[type] = fn }, removeEventListener: vi.fn(), location: { reload } } as unknown as Window & typeof globalThis
    sealReaderDataForSignOut(win)
    listeners.pageshow({ persisted: false })
    expect(reload).not.toHaveBeenCalled()
    listeners.pageshow({ persisted: true })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('seals once: a second sign-out on the same page changes nothing', () => {
    sealReaderDataForSignOut()
    const sealed = Storage.prototype.setItem
    sealReaderDataForSignOut()
    expect(Storage.prototype.setItem).toBe(sealed)
    unsealForTests()
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, '{}')
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBe('{}')
  })
})
