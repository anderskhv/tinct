import { useEffect, useId, useState } from 'react'
import { initialSvg, initialsLoaded, loadInitials } from '../core/initials'
import { letterOf, linkNames, type Here, type PeopleData } from './model'

/** The chapters' own engraved initial, for a name. */
export function Initial({ name }: { name: string }) {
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
  return <span className="nr-pm-initial" aria-hidden="true" {...(svg ? { dangerouslySetInnerHTML: { __html: svg } } : {})} />
}

export function Linked({ data, text, here, self, onPerson }: { data: PeopleData; text: string; here: Here; self: string; onPerson: (id: string) => void }) {
  return <>{linkNames(data, text, here, self).map((part, index) => typeof part === 'string' ? part
    : <button type="button" key={index} className="nr-pm-name" onClick={() => onPerson(part.id)}>{part.text}</button>)}</>
}
