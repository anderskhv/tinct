/** Probe and stage must agree about software rendering, including the explicit URL override. */
export function book3dContext(canvas: HTMLCanvasElement, anyway: boolean) {
  // The table fills the window, so nothing behind it shows: an opaque canvas (three.js always asks for a see-through one).
  const context = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: !anyway, alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' })
  if (!context) throw new Error('no WebGL 2')
  // Drawn by the processor, a page takes a second: such a machine keeps the flat book.
  const card = context.getExtension('WEBGL_debug_renderer_info')
  if (!anyway && card && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(context.getParameter(card.UNMASKED_RENDERER_WEBGL)))) throw new Error('drawn in software')
  return context
}

let draws: boolean | undefined
export function book3dDrawsWell(anyway: boolean) {
  if (draws !== undefined) return draws
  try {
    const gl = book3dContext(document.createElement('canvas'), anyway)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return draws = true
  } catch { return draws = false }
}
