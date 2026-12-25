/**
 * People and Map, opened from the t menu or from a person's card. They lie over the reader's page: the text under them is
 * never unmounted or scrolled, so closing them shows the same words in the same place. On the open book the list is on
 * the left page and the person on the right, and the map is printed across both; in the scroll the second half stands in
 * the margin; on the phone it is a bottom sheet.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { NrLayout } from '../core/seam'
import { NrFrontispiece } from '../opening/NrFrontispiece'
import { NR_SHEET_SWIPE_HANDLE } from '../panels/NrPanelFrame'
import { useSheetSwipe } from '../panels/useSheetSwipe'
import { circleOf, isPlace, met, stateOf, tripOf, type Here, type PeopleData } from './model'
import { NrPeopleMap } from './NrPeopleMap'
import { Head, Linked, Story } from './parts'

export interface NrPeopleOpen { view: 'people' | 'map'; pick: string | null; stop?: number | null
  /** The map was opened from this person in People: closing it goes back to them. */
  from?: string
  /** The page of People it was opened on: someone's, or (null) everyone's. */
  page?: string | null }

/** Where closing leads: from a map opened in People, back to that page of it, or to the person since chosen on the map; else to the text. */
export function afterClosing(open: NrPeopleOpen): NrPeopleOpen | null {
  if (open.view !== 'map' || !open.from) return null
  if (open.pick && !isPlace(open.pick) && open.pick !== open.from) return { view: 'people', pick: open.pick }
  return { view: 'people', pick: open.page === undefined ? open.from : open.page }
}
export type PeopleSurface = 'book' | 'scroll' | 'sheet'
/** The paper the view lies on, in the window's px. `printed`: the photographed book is drawn there. */
export interface PeopleBox { x: number; y: number; w: number; h: number; printed: boolean }

function measure(surface: PeopleSurface): PeopleBox | null {
  const lab = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
  const bar = lab?.querySelector('[data-testid="nr-header"]')
  const foot = bar ? bar.clientHeight : 0
  if (surface === 'book') {
    const box = lab?.querySelector('.lab-page-wrap .nr-book')?.getBoundingClientRect()
    return box && box.width > 0 ? { x: box.x, y: box.y, w: box.width, h: box.height, printed: !!document.querySelector('.nr-book[data-nr-plate="ready"]') } : null
  }
  if (surface === 'scroll') {
    const box = lab?.querySelector('.continuous-reader-paper')?.getBoundingClientRect()
    return box && box.width > 0 ? { x: box.x, y: foot, w: box.width, h: window.innerHeight - foot, printed: false } : null
  }
  return { x: 0, y: foot, w: window.innerWidth, h: window.innerHeight - foot, printed: false }
}

export function NrPeopleView({ data, open, here, layout, onOpen, onClose }: {
  data: PeopleData; open: NrPeopleOpen; here: Here; layout: NrLayout
  onOpen: (next: NrPeopleOpen) => void; onClose: () => void
}) {
  const t = useReaderText()
  const surface: PeopleSurface = layout === 'spread' || layout === 'compare'
    ? document.querySelector('.nr-page.is-left') ? 'book' : 'sheet' : layout === 'margin' ? 'scroll' : 'sheet'
  const [box, setBox] = useState<PeopleBox | null>(() => measure(surface))
  const [everyone, setEveryone] = useState(false)
  // Who is opened in the lists, and how far each is scrolled, by page: a look at the map and back changes neither.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const scrolled = useRef<Record<string, number>>({}).current
  const root = useRef<HTMLDivElement>(null)
  const host = useRef(document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')).current

  useLayoutEffect(() => {
    const again = () => setBox(previous => {
      const next = measure(surface)
      return previous && next && previous.x === next.x && previous.y === next.y && previous.w === next.w && previous.h === next.h && previous.printed === next.printed ? previous : next
    })
    again()
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again)
    const paper = host?.querySelector('.lab-page-wrap')
    if (paper) watch?.observe(paper)
    // The photographed paper may still be drawing when the view opens: the map is printed on it once it is there.
    const plate = typeof MutationObserver === 'undefined' ? null : new MutationObserver(again)
    if (paper) plate?.observe(paper, { subtree: true, attributeFilter: ['data-nr-plate'] })
    window.addEventListener('resize', again)
    return () => { watch?.disconnect(); plate?.disconnect(); window.removeEventListener('resize', again) }
  }, [surface, host])

  // The page's own print is lifted while the view is open (styles.css); its layout stays.
  useLayoutEffect(() => {
    host?.setAttribute('data-nr-people', surface)
    return () => host?.removeAttribute('data-nr-people')
  }, [host, surface])

  const { view, pick } = open
  const back = useRef(() => {})
  back.current = () => { if (view === 'map' && pick && !open.from) onOpen({ view, pick: null }); else onClose() }
  // The page under the view must not turn: its keys stop here. A menu or panel opened over the view keeps its own.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (document.documentElement.hasAttribute('data-nr-open') || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); back.current(); return }
      if (event.key === 'Tab' || event.key === 'Enter') return
      if (event.key === ' ' && event.target instanceof Element && event.target.closest('button')) { event.stopPropagation(); return }
      event.stopImmediatePropagation()
      if (event.key === '+' || event.key === '=' || event.key === '-') root.current?.querySelector<HTMLElement>(`[data-zoom="${event.key === '-' ? 'out' : 'in'}"]`)?.click()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [view])

  if (!host || !box) return null
  const size = surface === 'book' ? Math.max(.68, Math.min(box.w / 1312, box.h / 770, 1.3)) * 16 : 16
  const style = { left: box.x, top: box.y, width: box.w, height: box.h, fontSize: size }
  const shared = { data, here, surface, box, everyone, onEveryone: () => setEveryone(value => !value) }
  return createPortal(view === 'map'
    ? <NrPeopleMap {...shared} rootRef={root} style={style} pick={pick} stop={open.stop ?? null}
        onPick={(id, stop) => onOpen({ view: 'map', pick: id, stop, from: open.from, page: open.page })} onStory={id => onOpen({ view: 'people', pick: id })} />
    : <div ref={root} tabIndex={-1} className={`nr-pm is-${surface} is-people`} style={style} role="region" aria-label={t('people.people')} data-testid="nr-people">
        <People {...shared} opened={opened} onOpened={setOpened} scrolled={scrolled} pick={pick} onPick={id => onOpen({ view: 'people', pick: id })} onMap={id => onOpen({ view: 'map', pick: id, from: id, page: pick })} />
      </div>, host)
}

/** The second half of either view: the right page, the margin, or the phone's sheet. */
export function Beside({ surface, box, label, onClose, children, scrollKey, lowKey }: { surface: PeopleSurface; box: PeopleBox; label: string; onClose: () => void; children: ReactNode; scrollKey: string; /** The phone's sheet is low again when this changes. */ lowKey?: unknown }) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  const swipe = useSheetSwipe(onClose, NR_SHEET_SWIPE_HANDLE)
  const [tall, setTall] = useState(false)
  useLayoutEffect(() => { setTall(false); if (ref.current) ref.current.scrollTop = 0 }, [scrollKey, lowKey])
  const margin = surface === 'scroll' ? { left: box.w + 26, width: Math.max(240, window.innerWidth - box.x - box.w - 50) } : undefined
  return <aside ref={ref} className={`nr-pm-beside${lowKey !== undefined ? ' is-low' : ''}${tall ? ' is-tall' : ''}`} style={margin} onScroll={event => { if (event.currentTarget.scrollTop > 6) setTall(true) }} aria-label={label} data-testid="nr-people-beside" {...(surface === 'sheet' ? swipe : {})}>
    {surface === 'sheet' ? <div className="nr-sheet-grab" aria-hidden="true"><span /></div>
      : <button type="button" className="nr-pm-x" aria-label={t('people.closeOne', { name: label })} onClick={onClose}>×</button>}
    {children}
  </aside>
}

function People({ data, here, surface, box, pick, everyone, opened, onOpened, scrolled, onEveryone, onPick, onMap }: {
  data: PeopleData; here: Here; surface: PeopleSurface; box: PeopleBox; pick: string | null; everyone: boolean
  opened: ReadonlySet<string>; onOpened: (next: ReadonlySet<string>) => void; scrolled: Record<string, number>
  onEveryone: () => void; onPick: (id: string | null) => void; onMap: (id: string) => void
}) {
  const t = useReaderText()
  const list = useRef<HTMLElement & HTMLUListElement & HTMLDivElement>(null)
  // Someone whose card the reader opened is in the list even if the page's first paragraph comes before their name.
  const known = useCallback((id: string) => id === pick || met(data, id, here), [data, here, pick])
  const minor = Object.keys(data.people).filter(id => data.people[id].weight === 0 && known(id))
  const line = (id: string) => stateOf(data.people[id], here).now
  // Anyone in the list opens where they stand, as many as the reader likes; nothing else moves away.
  const isOpen = (id: string) => opened.has(`${pick} ${id}`)
  const justOpened = useRef('')
  const press = (id: string) => ({ type: 'button' as const, 'data-person': id, 'aria-expanded': isOpen(id), onClick: () => {
    const next = new Set(opened)
    if (!next.delete(`${pick} ${id}`)) { next.add(`${pick} ${id}`); justOpened.current = id }
    onOpened(next)
  } })
  // What was opened comes into view, as far as it can with the name still showing.
  useLayoutEffect(() => {
    const node = list.current, row = justOpened.current && node?.querySelector(`[data-person="${justOpened.current}"]`)
    justOpened.current = ''
    if (!node || !row) return
    const sheet = surface === 'sheet' ? node.parentElement?.querySelector('.nr-pm-beside')?.getBoundingClientRect().top : undefined
    const frame = node.getBoundingClientRect(), under = row.parentElement!.getBoundingClientRect().bottom - Math.min(frame.bottom, sheet ?? Infinity) + 8
    const calm = document.documentElement.dataset.eink === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const by = Math.min(under, row.getBoundingClientRect().top - frame.top - 8)
    if (by > 0) node.scrollBy({ top: by, behavior: calm ? 'auto' : 'smooth' })
  }, [opened, surface])
  const more = (id: string, told: boolean) => isOpen(id) && <div className="nr-pm-more" data-testid="nr-people-more">
    {told && <p className="nr-pm-told">{stateOf(data.people[id], here).who} {stateOf(data.people[id], here).card}</p>}
    <Story data={data} id={id} here={here} />
    <div className="nr-pm-links"><button type="button" onClick={() => onPick(id)}>{t('people.theirs', { name: data.people[id].short })}</button>
      {tripOf(data, id, here).length > 0 && <button type="button" onClick={() => onMap(id)}>{t('people.map')}</button>}</div>
  </div>

  // Each family line runs from under the parent's name to the child's.
  useLayoutEffect(() => {
    let parent: DOMRect | null = null
    for (const row of list.current?.querySelectorAll<HTMLElement>('.nr-pm-row') ?? []) {
      if (row.dataset.head) parent = (surface === 'sheet' ? row : row.querySelector('.nr-pm-n')!).getBoundingClientRect()
      const name = row.querySelector<HTMLElement>('.nr-pm-n')
      if (row.dataset.kid && parent && name) name.style.setProperty('--up', `${Math.max(4, name.getBoundingClientRect().top + name.offsetHeight / 2 - parent.bottom + 3)}px`)
    }
  })
  // Back on a page of People: the list stands where the reader left it.
  useLayoutEffect(() => {
    const node = list.current
    if (!node) return
    node.scrollTop = scrolled[`${pick}`] ?? 0
    return () => { scrolled[`${pick}`] = node.scrollTop }
  }, [pick, scrolled])

  const houses = data.houses.map(house => house.filter(known)).filter(house => house.length)
  const person = pick ? data.people[pick] : null
  const state = person ? stateOf(person, here) : null
  return <>
    {pick ? <div ref={list} className="nr-pm-list is-circle" data-testid="nr-people-circle">
      <button type="button" className="nr-pm-toggle" onClick={() => onPick(null)} data-testid="nr-people-all">{t('people.everyone')}</button>
      <ul>{circleOf(data, pick, here).map(([id, tie]) => <li key={id}><button {...press(id)} className={`nr-pm-tie${data.people[id].weight === 2 ? ' is-main' : ''}`}><b>{data.people[id].name}</b> <i>{tie}</i>
        <span>{isOpen(id) && `${stateOf(data.people[id], here).who} `}{stateOf(data.people[id], here).card}</span></button>{more(id, false)}</li>)}</ul>
    </div> : <ul ref={list} className="nr-pm-list" data-testid="nr-people-list">
      {houses.map(house => <li key={house[0]}><ul>{house.map(id => {
        const { name, weight, parent, spouse } = data.people[id]
        const kid = !!parent && house.includes(parent), wed = !!spouse && house.includes(spouse)
        const deep = wed && !!data.people[spouse!].parent && house.includes(data.people[spouse!].parent!)
        const heads = house.some(other => data.people[other].parent === id)
        return <li key={id}><button {...press(id)} data-head={heads || undefined} data-kid={kid || undefined}
          className={`nr-pm-row${weight === 2 ? ' is-main' : ''}${kid ? ' is-kid' : ''}${wed ? ' is-wed' : ''}${deep ? ' is-deep' : ''}`}>
          <span className="nr-pm-n">{wed && <i>m. </i>}<span>{name}</span></span><span className="nr-pm-c">{line(id)}</span>
        </button>{more(id, true)}</li>
      })}</ul></li>)}
      {minor.length > 0 && <li className="nr-pm-minor">
        {everyone && <ul>{minor.map(id => <li key={id} className={isOpen(id) ? 'is-open' : undefined}><button {...press(id)}><b>{data.people[id].name}</b>{line(id) && <i>, {line(id)}</i>}</button>{more(id, true)}</li>)}</ul>}
        <button type="button" className="nr-pm-toggle" onClick={onEveryone} data-testid="nr-people-minor">{t(everyone ? 'people.hideMinor' : 'people.showMinor')}</button>
      </li>}
    </ul>}
    {pick && person && state ? <Beside surface={surface} box={box} label={person.name} onClose={() => onPick(null)} scrollKey={pick} lowKey={opened}>
      <div className={`nr-pm-card is-page${person.weight === 0 ? ' is-minor' : ''}`} aria-live="polite">
        <Head data={data} id={pick} name={person.name} className="nr-panel-head"><Linked data={data} text={state.who} here={here} self={pick} onPerson={onPick} /></Head>
        {state.card && <p className="nr-pm-told"><Linked data={data} text={state.card} here={here} self={pick} onPerson={onPick} /></p>}
        {tripOf(data, pick, here).length > 0 && <div className="nr-pm-links"><button type="button" onClick={() => onMap(pick)}>{t('people.map')}</button></div>}
        <Story data={data} id={pick} here={here} />
      </div>
    </Beside> : surface === 'book' && <div className="nr-pm-plate"><NrFrontispiece bookId={data.bookId} /></div>}
  </>
}
