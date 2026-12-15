/**
 * A chapter whose text is still on its way (NEW-BEHAVIOUR.md N-11, designer default; F272): after 400 ms the chapter's
 * head is set (its number and name come from the contents list, already in memory) and the lines are drawn as bars,
 * 9 px high, 2 px radius, at the text's line spacing; a square in the same colour stands for the initial with the
 * first three bars beside it, and the last bar of each paragraph is 70 % wide. No spinner, no motion. The text replaces
 * the bars when it arrives.
 *
 * `withHead` false is the right-hand page of a spread whose loading chapter opens on the left: bars over its whole
 * text block, so that no page is blank.
 */
import { NrChapterHead } from './NrChapterHead'

/** Paragraph lengths in lines, repeated down the block: a plain rhythm, not a promise about the text. */
const PARAGRAPH_LINES = [6, 4, 7, 5, 3, 6]

export function NrLoadingLeaf({ title, withHead, lines }: { title: string; withHead: boolean; lines: number }) {
  const bars: Array<{ last: boolean; beside: boolean }> = []
  let paragraph = 0, inParagraph = 0
  for (let index = 0; index < lines; index += 1) {
    const length = PARAGRAPH_LINES[paragraph % PARAGRAPH_LINES.length]
    inParagraph += 1
    const last = inParagraph >= length
    bars.push({ last, beside: withHead && index < 3 })
    if (last) { paragraph += 1; inParagraph = 0 }
  }
  return <div className="nr-loading-leaf" data-testid="nr-loading" aria-busy="true">
    {withHead && <NrChapterHead title={title} loading />}
    <div className="nr-loading-bars" aria-hidden="true">
      {bars.map((bar, index) => <i key={index} className={`nr-loading-bar${bar.last ? ' is-last' : ''}${bar.beside ? ' is-beside' : ''}`} />)}
    </div>
  </div>
}
