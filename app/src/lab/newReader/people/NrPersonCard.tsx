/** The card for a name pressed in the text: who they are, and what has happened to them up to here. A place has one too. */
import type { ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { isPlace, placeOf, stateOf, storyOf, toldOf, tripOf, type Here, type PeopleData } from './model'
import { Initial, Linked } from './parts'

export function personCardName(data: PeopleData, id: string): string {
  return isPlace(id) ? placeOf(data, id).name : data.people[id].name
}

export function NrPersonCard({ data, id, here, onPerson, onStory, onMap, more }: {
  data: PeopleData; id: string; here: Here
  onPerson: (id: string) => void; onStory: (id: string) => void; onMap: (id: string) => void
  /** The reader's own actions on the pressed word (desktop). */
  more?: ReactNode
}) {
  const t = useReaderText()
  const place = isPlace(id) ? placeOf(data, id) : null
  const person = place ? null : data.people[id]
  const state = place ? { who: place.what, card: toldOf(place, here) } : stateOf(person!, here)
  const link = (text: string) => <Linked data={data} text={text} here={here} self={id} onPerson={onPerson} />
  return <div className={`nr-pm-card${person?.weight === 0 ? ' is-minor' : ''}`} data-testid="nr-person" data-person={id}>
    <div className="nr-pm-head">
      {person?.weight !== 0 && <Initial name={personCardName(data, id)} />}
      <h2>{personCardName(data, id)}</h2>
      <p className="nr-pm-who">{link(state.who)}</p>
    </div>
    {state.card && <p className="nr-pm-told">{link(state.card)}</p>}
    <div className="nr-pm-links">
      {person && <button type="button" onClick={() => onStory(id)}>{t(storyOf(data, id, here).length && person.weight ? 'people.story' : 'people.people')}</button>}
      {(place || tripOf(data, id, here).length > 0) && <button type="button" onClick={() => onMap(id)}>{t('people.map')}</button>}
      {more}
    </div>
  </div>
}
