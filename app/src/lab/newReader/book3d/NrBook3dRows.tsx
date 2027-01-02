/** The 3D book's rows in Aa, drawn with Aa's own parts: the table, the light and where it comes from under Theme, the tilt in Advanced. */
import type { ReactNode } from 'react'
import { BOOK_LIGHTS, chooseTable, setBook3d, tableOf, tablesOffered, useBook3d } from './book3dSettings'
import './rows.css'

const Label = ({ children }: { children: string }) => <p className="nr-s-label" data-testid="nr-settings-label">{children}</p>
function Slider({ label, value, min, max, step, shown, start, onChange }: { label: string; value: number; min: number; max: number; step: number; shown: string; start: ReactNode; onChange: (value: number) => void }) {
  return <div className="nr-s-slider" data-testid="nr-slider">
    <span className="nr-s-icon">{start}</span>
    <input type="range" className="nr-s-range" aria-label={label} min={min} max={max} step={step} value={value} style={{ ['--nr-f' as string]: String((value - min) / (max - min)) }} onChange={event => onChange(Number(event.target.value))} />
    <span className="nr-s-value nr-b3-value"><span data-testid="nr-slider-value">{shown}</span></span>
  </div>
}
const icon = (d: string) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={d} /></svg>

export function NrBook3dLook() {
  const chosen = useBook3d(), { light, side } = chosen, table = tableOf(chosen)
  return <>
    <Label>Table</Label>
    <div className="nr-b3-tables" role="radiogroup" aria-label="Table">
      {tablesOffered().map(({ id, name, swatch }) => <button type="button" key={id} role="radio" aria-checked={table === id} className={`nr-b3-table${table === id ? ' is-on' : ''}`} onClick={() => chooseTable(id)}>
        <i style={{ background: swatch }} aria-hidden="true" /><span>{name}</span>
      </button>)}
    </div>
    <Label>Light</Label>
    <div className="nr-b3-lights" role="radiogroup" aria-label="Light">
      {BOOK_LIGHTS.map(({ id, name }) => <button type="button" key={id} role="radio" aria-checked={light === id} className={`nr-b3-light${light === id ? ' is-on' : ''}`} onClick={() => setBook3d({ light: id, side: 0 })}>{name}</button>)}
    </div>
    <Label>Light from</Label>
    <Slider label="Light from" value={side} min={-1} max={1.6} step={0.02} shown={side < 0.15 ? 'Left' : side > 0.75 ? 'Right' : 'Middle'} start={icon('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1')} onChange={value => setBook3d({ side: value })} />
  </>
}
export function NrBook3dAdvanced() {
  const { tilt, turn } = useBook3d()
  const lean = Math.round(tilt), aside = Math.round(turn)
  return <>
    <Label>Book tilt</Label>
    <Slider label="Book tilt" value={tilt} min={-24} max={16} step={0.5} shown={lean ? `${lean > 0 ? '' : '−'}${Math.abs(lean)}°` : 'Flat'} start={icon('M4 17h16M5 13 19 7')} onChange={value => setBook3d({ tilt: Math.abs(value) < 1 && Math.abs(value) < Math.abs(tilt) ? 0 : value })} />
    <Slider label="Book tilt sideways" value={turn} min={-22} max={22} step={0.5} shown={aside ? `${Math.abs(aside)}° ${aside < 0 ? 'left' : 'right'}` : 'Straight'} start={icon('M12 4v16M4 7v10l5-2V9zM20 7v10l-5-2V9z')} onChange={value => setBook3d({ turn: Math.abs(value) < 1 && Math.abs(value) < Math.abs(turn) ? 0 : value })} />
  </>
}
