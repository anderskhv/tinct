import { describe, expect, it } from 'vitest'
import { printEndpaper } from './edges'

const strip = (...pixels: number[][]) => ({
  width: pixels.length, height: 1, data: Uint8ClampedArray.from(pixels.flat()),
}) as ImageData

describe('inside front cover', () => {
  it('preserves the original leather through the corner and head dip, printing into the crease', () => {
    const green = [37, 62, 44, 255], ridge = [90, 110, 93, 255], paper = [250, 250, 250, 255]
    const board = strip(green, ridge, paper, paper, green, paper)
    printEndpaper(board, strip([180, 170, 140, 255]), false)
    expect(Array.from(board.data)).toEqual([
      ...green, ...ridge, 180, 170, 140, 255, 180, 170, 140, 255, ...green, 131, 124, 102, 255,
    ])
  })
  it('keeps the original shadow and alpha outside dark paper', () => {
    const outside = [0, 0, 0, 49], inside = [32, 32, 32, 255]
    const board = strip(outside, inside, outside)
    printEndpaper(board, strip([200, 190, 160, 255]), true)
    expect(Array.from(board.data)).toEqual([...outside, 98, 93, 79, 255, ...outside])
  })
})
