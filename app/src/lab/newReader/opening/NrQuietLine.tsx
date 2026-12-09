/**
 * One quiet line (DESIGN-RULES.md 12.2, 15.8; INTERACTION.md R-151, R-154; MOTION.md M-26; NEW-BEHAVIOUR.md N-50,
 * N-53): an italic serif statement in meta grey and its one action in small capitals, no pill, no box, no dismiss.
 * The words are stored in sentence case; CSS draws them in lower case, except a place's own name ("Psalms 23"),
 * which keeps its case. On the spread and the phone it stands inside the foot (`nr-progress`); on the title page,
 * under the opening line.
 */
import { Fragment, type ReactNode } from 'react'
import type { NrNoticeKind } from './frontMatter'

/**
 * A template's own words in lower case and its values as they are: "Continue from {place}" with "Psalms 23" reads
 * "continue from Psalms 23" on screen and "Continue from Psalms 23" as stored.
 */
export function NrCased({ template, vars = {} }: { template: string; vars?: Readonly<Record<string, ReactNode>> }) {
  const parts = template.split(/(\{[a-z]+\})/i)
  return <>{parts.map((part, index) => {
    const name = /^\{([a-z]+)\}$/i.exec(part)?.[1]
    if (name && Object.prototype.hasOwnProperty.call(vars, name)) return <Fragment key={index}>{vars[name]}</Fragment>
    return part ? <span key={index} className="nr-lc">{part}</span> : null
  })}</>
}

export interface NrNotice {
  kind: NrNoticeKind
  /** The statement, stored in sentence case; one or two parts joined by " · ". */
  statement: readonly string[]
  /** The action: a template and its values (NrCased), or none (finding your place…). */
  action?: { template: string; vars?: Readonly<Record<string, ReactNode>>; href?: string; onAct?: () => void }
}

export function NrQuietLine({ notice, className = '' }: { notice: NrNotice; className?: string }) {
  const { action } = notice
  const link = action && (action.href
    ? <a className="nr-notice-action" data-testid="nr-notice-action" href={action.href} onClick={() => action.onAct?.()}><NrCased template={action.template} vars={action.vars} /></a>
    // A link-styled control, not a <button>: a button is one unbreakable box, and on the title page the action
    // wraps word by word like the sentence it ends (reference .quiet a; F016).
    : <a className="nr-notice-action" data-testid="nr-notice-action" href="#" role="button"
      onClick={event => { event.preventDefault(); action.onAct?.() }}
      onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); action.onAct?.() } }}><NrCased template={action.template} vars={action.vars} /></a>)
  return <span className={`nr-notice ${className}`.trim()} data-testid="nr-notice" data-notice={notice.kind} aria-live="polite">
    {/* Two statements read as one italic phrase, " · " in its own spaces (reference .ql8); the action keeps .sep. */}
    {notice.statement.length > 0 && <i className="nr-notice-statement nr-lc">{notice.statement.join(' · ')}</i>}
    {link && notice.statement.length > 0 && <span className="nr-notice-sep" aria-hidden="true"><span className="nr-gap"> </span>·<span className="nr-gap"> </span></span>}
    {link}
  </span>
}
