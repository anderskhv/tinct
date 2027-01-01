// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { nrSheetInsetPx } from './nrKeyboardSheet'

/** A visual viewport with the keyboard up: `height` above it, panned down by `offsetTop`. */
const view = (height: number, offsetTop = 0) => ({ height, offsetTop }) as unknown as VisualViewport

function sheetIn(layerBottom: number | null) {
  const sheet = document.createElement('section')
  document.body.append(sheet)
  if (layerBottom === null) {
    sheet.style.position = 'fixed'
    return sheet
  }
  const layer = document.createElement('div')
  layer.getBoundingClientRect = () => ({ bottom: layerBottom } as DOMRect)
  sheet.style.position = 'absolute'
  Object.defineProperty(sheet, 'offsetParent', { get: () => layer })
  return sheet
}

describe('nrSheetInsetPx: the sheet stands on what the reader sees, wherever its layer is', () => {
  afterEach(() => { document.body.innerHTML = '' })
  it('a sheet fixed to the window stands the keyboard\'s height above the window\'s foot', () => {
    expect(nrSheetInsetPx(sheetIn(null), view(window.innerHeight - 336))).toBe(336)
    // Safari panned the visual viewport down by 100: the keyboard's top is 100 lower on the layout viewport.
    expect(nrSheetInsetPx(sheetIn(null), view(window.innerHeight - 336, 100))).toBe(236)
  })
  it('a sheet in the document follows its layer when Safari scrolls the document to the field', () => {
    const inner = window.innerHeight
    // The layer covers the window: the same as a fixed sheet.
    expect(nrSheetInsetPx(sheetIn(inner), view(inner - 336))).toBe(336)
    // The document scrolled 300 to show the field: the layer's foot is 300 higher, and so is the sheet's inset lower.
    expect(nrSheetInsetPx(sheetIn(inner - 300), view(inner - 336))).toBe(36)
    // Scrolled past the keyboard's height: the sheet stands below its layer's foot, still on the keyboard.
    expect(nrSheetInsetPx(sheetIn(inner - 400), view(inner - 336))).toBe(-64)
  })
})
