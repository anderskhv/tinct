/**
 * The library's plain-JS copy of the leather book (public/lab/library_2/leather-book.js) against the reader's engine:
 * the flight's every value at 60 timestamps (1e-6), the reader's closed book, the leathers, and drawCover's exact
 * sequence of canvas calls. The library is not bundled, so the copy must not drift.
 */
import { describe, expect, it } from 'vitest'
import * as L from '../../../../public/lab/library_2/leather-book.js'
import { bookGeom, closedBookRect, flightBox, flightFrame } from './motion'
import { drawCover } from './cover'
import { clothFor, DEFAULT_CLOTH } from '../core/cloth'
import { leatherCoverForBook, NO_CLOTH } from '../realism/covers'
import coversData from '../realism/covers.json'
import coverMap from '../realism/cover-map.json'

const close = (a: unknown, b: unknown, path = ''): void => {
  if (typeof a === 'number' && typeof b === 'number') { expect(Math.abs(a - b), path).toBeLessThanOrEqual(1e-6); return }
  if (a && typeof a === 'object') { for (const k of Object.keys(b as object)) close((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`); return }
  expect(a, path).toEqual(b)
}

describe('library leather book = reader engine', () => {
  const G = bookGeom({ x: 64, y: 76, w: 1312, h: 770 })
  const A = { x: 382.1, y: 602.7, w: 155.25, h: 232.9 }, B = closedBookRect(G)
  it('reads the reader\'s page block and closed book', () => {
    close(L.readerBookGeom(1440, 900), G)
    close(L.closedBookRect(L.readerBookGeom(1440, 900)), B)
    close(L.closedBookRect(L.readerBookGeom(2200, 1300)), closedBookRect(bookGeom({ x: 244, y: 76, w: 1712, h: 1170 })))
  })
  it('flies exactly as flightFrame / flightBox at 60 timestamps', () => {
    for (let i = 0; i < 60; i++) {
      const t = i * 1800 / 59
      const a = L.flightFrame(t, A, B), b = flightFrame(t, A, B)
      close(a, b, `t=${t}`)
      expect(L.flightBox(a.R, a.shadow)).toEqual(flightBox(b.R, b.shadow))
    }
  })
  it('binds every book in the same leather', () => {
    const covers = (coversData as { covers: Array<{ id: string; top: string; bottom: string }> }).covers
    for (const c of covers) expect(L.LEATHERS[c.id]).toEqual({ top: c.top, bottom: c.bottom })
    expect(L.LEATHER_OF).toEqual((coverMap as { books: Record<string, string> }).books)
  })
  it('binds a book with no leather of its own the same on the shelf and in the reader', () => {
    expect(NO_CLOTH).toEqual(DEFAULT_CLOTH)
    for (const id of ['pd-pg-2197', 'no-such-book', ...Object.keys(L.LEATHER_OF)]) {
      const cloth = clothFor(id), bound = leatherCoverForBook(id, cloth.top, cloth.bottom)
      expect(L.leatherOf(id), id).toEqual({ top: bound.top, bottom: bound.bottom })
    }
  })
  it('draws the cover with the same canvas calls', () => {
    const record = () => {
      const log: string[] = []
      const grad = () => ({ addColorStop: (...a: unknown[]) => log.push('stop ' + JSON.stringify(a)) })
      const target: Record<string, unknown> = {
        save: () => log.push('save'), restore: () => log.push('restore'), beginPath: () => log.push('begin'), clip: () => log.push('clip'),
        createPattern: () => ({ setTransform: () => log.push('pattern') }),
      }
      const ctx = new Proxy(target, {
        get: (t, k: string) => k in t ? t[k] : k.startsWith('create') ? (...a: unknown[]) => { log.push(k + JSON.stringify(a)); return grad() } : (...a: unknown[]) => { log.push(k + JSON.stringify(a.map(v => typeof v === 'object' ? 'img' : v))) },
        set: (t, k: string, v) => { log.push(`${k}=${typeof v === 'object' ? 'obj' : v}`); return true },
      })
      return { ctx: ctx as unknown as CanvasRenderingContext2D, log }
    }
    ;(globalThis as { DOMMatrix?: unknown }).DOMMatrix ??= class { scale() { return this } }
    const art = { width: 540, height: 810 }, colours = { top: '#2a3a2f', bottom: '#1d2a22' }
    for (const [w, h, stamp] of [[155.25, 232.9, undefined], [681.6, 808.3, 'Finished'], [40, 60, undefined]] as const) {
      const a = record(), b = record()
      L.drawCover(a.ctx, w, h, { art: art as never, colours, leather: {}, stamp })
      drawCover(b.ctx, w, h, { art: art as never, colours, leather: {} as never, stamp })
      expect(a.log).toEqual(b.log)
    }
  })
})
