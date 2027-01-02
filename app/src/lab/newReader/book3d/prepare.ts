/**
 * The library's only executable 3D import. No reader, book, storage or session.
 * Compile on the very context that will draw the book. WebGL programs cannot
 * be transferred from a throwaway context. Nothing draws until place().
 */
import { createStage } from './stage'
import { makePaper, paperTile } from './paper'

type Listener = Parameters<typeof createStage>[1]
export function prepare(anyway: boolean) {
  const canvas = document.createElement('canvas')
  let owner: Listener | undefined, lost = false
  const stage = createStage(canvas, {
    anyway,
    get calm() { return owner?.calm ?? true },
    moved: () => owner?.moved(),
    furled: (top, foot) => owner?.furled(top, foot),
    lost(error) { lost = true; owner?.lost(error) },
  })
  const warmed = stage.warm()
  const paper = makePaper().then(() => { if (!lost) stage.paperMade() }).catch(() => {})
  const dispose = () => { if (!lost) stage.dispose(); lost = true; owner = undefined }
  return {
    dispose,
    take(listener: Listener) {
      if (lost || owner || stage.DPR !== Math.min(devicePixelRatio || 1, 2)) return null
      owner = listener
      return { canvas, stage, warmed, paper, paperTile }
    },
  }
}
