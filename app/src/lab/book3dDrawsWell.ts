/**
 * Whether this machine draws the 3D book well enough to have it without asking (book3dStart.ts): a throwaway WebGL 2
 * context is made, there at all, without a major performance caveat, and not a software renderer (which draws a frame
 * in about a second). Cheap, and before any of the 3D book is fetched.
 */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i
export function drawsWell(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = `${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''}`
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !SOFTWARE.test(name)
  } catch { return false }
}
