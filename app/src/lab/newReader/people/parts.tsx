import { useEffect, useId, useState, type ReactNode } from 'react'
import { initialSvg, initialsLoaded, loadInitials } from '../core'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { letterOf, linkNames, rankOf, storyOf, type Here, type PeopleData } from './model'

/** The chapters' own engraved initial, for a name. */
export function Initial({ name, light }: { name: string; light?: boolean }) {
  const uid = useId()
  const [ready, setReady] = useState(initialsLoaded)
  useEffect(() => {
    if (ready) return
    let live = true
    void loadInitials().then(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [ready])
  const svg = ready ? initialSvg(letterOf(name), 'vines', uid) : null
  // The box stands before the drawing arrives, so nothing moves.
  return <span className={`nr-pm-initial${light ? ' is-light' : ''}`} aria-hidden="true" {...(svg ? { dangerouslySetInnerHTML: { __html: svg } } : {})} />
}

/**
 * The top of every card. How much someone matters shows at once and is said once: a main character has the dark plate,
 * an important one (and a place) the light one, a small part none; the words come first under the name.
 */
export function Head({ data, id, name, className = '', quiet, children }: { data: PeopleData; id: string; name: string; className?: string; /** The plate says it alone. */ quiet?: boolean; children: ReactNode }) {
  const t = useReaderText()
  const rank = rankOf(data, id)
  return <div className={`nr-pm-head ${className}`} data-rank={rank ?? undefined}>
    {rank !== 'small' && rank !== 'passing' && <Initial name={name} light={rank !== 'main'} />}
    <h2>{name}</h2>
    <p className="nr-pm-who">{rank && !quiet && <i className="nr-pm-rank">{t(`people.${rank}`)}. </i>}{children}</p>
  </div>
}

export function Linked({ data, text, here, self, onPerson }: { data: PeopleData; text: string; here: Here; self: string; onPerson: (id: string) => void }) {
  const parts = linkNames(data, text, here, self)
  // What is set against a name ("Andrew's", "Pierre,") stays on its line: a button is a box a line may break after.
  const tail = (index: number) => { const next = parts[index]; return typeof next === 'string' && index > 0 && typeof parts[index - 1] !== 'string' ? next.match(/^[^\s—–-]+/)?.[0] ?? '' : '' }
  return <>{parts.map((part, index) => typeof part === 'string' ? part.slice(tail(index).length)
    : <span key={index} className="nr-pm-whole"><button type="button" className="nr-pm-name" onClick={() => onPerson(part.id)}>{part.text}</button>{tail(index + 1)}</span>)}</>
}

/** What happened to them before, a paragraph for each part of the book. */
export function Story({ data, id, here }: { data: PeopleData; id: string; here: Here }) {
  const steps = storyOf(data, id, here)
  return steps.length ? <dl className="nr-pm-story">{steps.map(({ book, text }) => <div key={book}><dt>{book}</dt><dd>{text}</dd></div>)}</dl> : null
}
