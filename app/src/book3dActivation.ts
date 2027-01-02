/**
 * The 3D book's switch for the static Library (public/lab/library_2/app.js), built as `lab/book3d-activation.js`
 * (scripts/build-book3d-activation.mjs): the reader's own decision (lab/book3dSeam.ts), so the library opens a book the
 * way the reader will show it. Where the 3D book will stand, the library flies no flat book: the reader lays the 3D one
 * under the cover on the shelf and opens it from there (library_2/reader-frame.js `book3d`).
 */
import { book3dForced, book3dOn } from './lab/book3dSeam'
import { SOFTWARE_RENDERER } from './lab/newReader/book3d/software'

export { book3dForced }

let draws: boolean | null = null
/** What the 3D book's stage asks of this machine before it draws (newReader/book3d/stage.ts): WebGL 2, and not in software unless asked for in the address. Asked once a page. */
export function book3dDraws(): boolean {
  if (draws !== null) return draws
  draws = false
  try {
    const anyway = book3dForced(), gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !anyway })
    if (gl) {
      const card = gl.getExtension('WEBGL_debug_renderer_info')
      draws = anyway || !(SOFTWARE_RENDERER.test(String(gl.getParameter(card ? card.UNMASKED_RENDERER_WEBGL : gl.RENDERER))))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch { draws = false }
  return draws
}

/** The reader will show this device the 3D book in Book mode. */
export function book3dOpens(): boolean {
  try { return book3dOn() && document.documentElement.dataset.eink !== 'true' && book3dDraws() } catch { return false }
}
