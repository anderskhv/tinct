import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error -- plain browser module shared by the library and the app
import { COVER_ART_TAG, coverArtSrc, paintedCoverAt } from '../public/lab/book-cover.js'
import { labCoverArt } from './preReader/catalogue'

// Opening a book (2026-10-21, scripts/check-library-speed.mjs): the book waited for its painting's
// 1024 px original (≈740 KB) before the cover moved, 0.85 s on a phone network. It opens from the
// 960 px copy the hero already uses (≈240 KB); a painting without that copy still opens from its own file.
const app = readFileSync(resolve(__dirname, '../public/lab/library_2/app.js'), 'utf8')

describe('the opening cover', () => {
  it('is asked for at the hero size', () => {
    expect(app).toContain('const COVER_OPEN_PX=COVER_HERO_PX;')
    expect(app).toContain('await Promise.all([ensureCover(book,COVER_OPEN_PX),loadIntroduction(book)')
    expect(app).not.toContain('COVER_WHOLE_PX')
  })

  // Since 1 Dec 2026 no book has a painting as its cover: a book opens from its approved cover's
  // 1080 px @2x file, the first of its files at least the hero's 960 px (cover-assets.js coverSources).
  it('is the approved cover\'s 2x file, the smallest at least the hero size', async () => {
    // @ts-expect-error -- plain browser module of the library
    const { coverSources } = await import('../public/lab/library_2/cover-assets.js')
    expect(paintedCoverAt('candide', 960)).toBeNull()
    const sources = coverSources('candide', labCoverArt('candide'))
    expect(sources).toEqual([{ src: coverArtSrc('candide'), width: 540 }, { src: coverArtSrc('candide', { twoX: true }), width: 1080 }])
    expect(sources.find((source: { width: number }) => source.width >= 960)?.src).toBe('/covers/v2/candide%402x.webp?v=' + COVER_ART_TAG)
  })
})
