/**
 * Free mode's source line under the chapter name (DESIGN-RULES.md 16.2a; STATES.md F327, F329 change 2): "Modern
 * English made with AI from Herman Melville’s original", small italic grey. The words are production's
 * (freeMode.ts freeModeSourceLine), read from the same context production's heading reads, so the measuring copies of
 * the head carry it too and the pages are laid out with it. Null outside free mode and in Both.
 */
import { useFreeModeSourceLine } from '../../../freeMode/freeModeContext'

export function NrEditionSource() {
  const line = useFreeModeSourceLine()
  if (!line) return null
  return <div className="nr-edition-source" data-testid="nr-edition-source">{line}</div>
}
