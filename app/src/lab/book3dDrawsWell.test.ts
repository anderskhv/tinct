// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { drawsWell } from './book3dDrawsWell'

const RENDERER = 0x9246
const card = (name: string | null, options: unknown[] = []) => {
  const lose = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string, given: unknown) => {
    options.push(given)
    if (kind !== 'webgl2' || name === null) return null
    return {
      RENDERER: 0x1F01,
      getExtension: (ext: string) => ext === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: RENDERER } : ext === 'WEBGL_lose_context' ? { loseContext: lose } : null,
      getParameter: (which: number) => which === RENDERER ? name : 'WebKit WebGL',
    }
  }) as never)
  return lose
}
afterEach(() => vi.restoreAllMocks())

it('a real card draws it well, asked without a major performance caveat, and its context is let go', () => {
  const options: unknown[] = []
  const lose = card('ANGLE (Apple, ANGLE Metal Renderer: Apple M2)', options)
  expect(drawsWell()).toBe(true)
  expect(options[0]).toEqual({ failIfMajorPerformanceCaveat: true })
  expect(lose).toHaveBeenCalled()
  card('Apple GPU'); expect(drawsWell()).toBe(true)
  card('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)'); expect(drawsWell()).toBe(true)
})

it('a software renderer, no context, or an error does not', () => {
  for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Microsoft Basic Render Driver', 'softpipe']) { card(name); expect(drawsWell()).toBe(false) }
  card(null); expect(drawsWell()).toBe(false)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => { throw new Error('blocked') })
  expect(drawsWell()).toBe(false)
})
