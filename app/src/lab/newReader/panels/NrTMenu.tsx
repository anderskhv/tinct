/**
 * The t menu (slice S2; DESIGN-RULES.md 10.4, 8.6; INTERACTION.md R-075, R-076; NEW-BEHAVIOUR.md N-20; F155–F160):
 * ⁂ Chat · Talk, ⁂ Catch me up, Appearance, Book settings, Audio settings, AI settings, Print, [phone: Library], Profile; a due
 * follow request as a red detail on Profile; "AI use 62% ›" at the foot, a row like the others, when the allowance matters, a button to
 * Profile › AI credits. Production's row model (labSuperMenuRows) is filtered and reordered, never forked: every row
 * calls production's handler with its id.
 *
 * Owner ruling 9 Dec 2026 (owner round 1): about 20% smaller (232 px wide, 35 px rows, 12 px type); on the phone 232 px
 * flush right under the t with one curved join (W1). The last allowance answer is kept outside the menu, so a menu
 * mounted again (going back from a sub-panel) draws its AI use row at once; the reader asks for it ahead (warmNrMenuAllowance).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { LAB_LANGUAGE_LABEL, type LabSuperMenuId } from '../../labSuperMenu'
import { fetchAiAllowance, type AiAllowance } from '../../labAiAllowance'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { NrPanelFrame } from './NrPanelFrame'

export interface NrTMenuProps {
  phone: boolean
  /** A reader's own book: no Book settings unless it is a PDF (production's USER_BOOK_HIDDEN_ROWS). */
  privateBook?: boolean
  ownPdf?: boolean
  pdfActions?: { text: boolean; talk: boolean; audio: boolean; figure: boolean; catchup: boolean }
  /** "Your books" in place of Library for a reader's own book (production). */
  libraryLabel?: string
  /** Due follow requests (production's followRequests.due count): the red detail on Profile (F160). */
  followRequests: number
  /** The answers' language as chosen (production's Sprog row), for a reader who reads a language besides English. */
  language?: string | null
  /** The account's token, for the allowance (production's fetchAiAllowance); null for a guest. */
  getToken: (() => Promise<string | null>) | null
  onSelect: (id: LabSuperMenuId) => void
  /** The AI use row: Profile › AI credits, where Top up is offered (item 9 option B). */
  onAiUse?: () => void
  onClose: () => void
}

/** The desktop menu's width (owner ruling 9 Dec 2026: about 20% smaller than the package's 290 px). */
export const NR_TMENU_WIDTH = 232

/**
 * The last allowance answer of this page, kept outside the menu (feedback diagnosis 4): a new menu draws its AI use row
 * from it at once and refreshes it in the background; the row changes only when the answer does. Cleared for a guest.
 */
let lastAllowance: AiAllowance | null = null
/** Ask ahead, once the page is up: the first menu then opens with its AI use row already in place. */
export function warmNrMenuAllowance(getToken: () => Promise<string | null>): void {
  void getToken().then(token => token ? fetchAiAllowance(token) : null).then(value => { lastAllowance = value }, () => {})
}
/** For tests: forget the kept answer. */
export function forgetNrMenuAllowance() { lastAllowance = null }

type Row = { id: string; menu: LabSuperMenuId; label: string; icon: ReactNode; chevron: boolean; ai?: boolean; value?: string }

const svg = (children: ReactNode, width = 1.6) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
const ICONS = {
  ast: <span className="nr-tm-ast">⁂</span>,
  talk: svg(<path d="M7 9v6M12 6v12M17 9v6" />, 1.8),
  aa: <span className="nr-tm-aa">Aa</span>,
  book: svg(<path d="M12 6.5c-2-1.6-4.6-2-7.5-1.5v13c2.9-.5 5.5-.1 7.5 1.5 2-1.6 4.6-2 7.5-1.5V5c-2.9-.5-5.5-.1-7.5 1.5zM12 6.5V19.5" />),
  audio: svg(<><path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>),
  ai: svg(<><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>),
  language: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.4-3.6-8.5s1-5.9 3.6-8.5z" /></>),
  print: svg(<><path d="M7 8.5V4h10v4.5M7 17H4.5V8.5h15V17H17" /><path d="M7 14h10v6H7z" /></>),
  use: svg(<><path d="M5.2 17.5a8.5 8.5 0 1 1 13.6 0" /><path d="M12 13.5l3.6-4.2" /></>),
  library: svg(<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3-1 4 15-3 1z" />, 1.5),
  profile: svg(<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" /></>),
}

/** The allowance matters (rule 12.4; R-075): it is half used or more, running low, used up, or holds a top-up. */
export function nrAllowanceMatters(allowance: AiAllowance | null): boolean {
  return !!allowance && allowance.hasAllowance && (allowance.usedFraction >= .5 || allowance.state !== 'ok' || allowance.hasTopUp)
}

/** The share used, as the row shows it: 0–100, whole. */
export function nrAllowancePercent(allowance: AiAllowance): number {
  return Math.max(0, Math.min(100, Math.round(allowance.usedFraction * 100)))
}

function sameAllowance(a: AiAllowance | null, b: AiAllowance | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return nrAllowanceMatters(a) === nrAllowanceMatters(b) && nrAllowancePercent(a) === nrAllowancePercent(b)
}

export function NrTMenu({ phone, privateBook, ownPdf, pdfActions, libraryLabel, followRequests, language, getToken, onSelect, onAiUse, onClose }: NrTMenuProps) {
  const t = useReaderText()
  const [allowance, setAllowance] = useState<AiAllowance | null>(() => (getToken ? lastAllowance : null))
  // An open menu never changes its height (Anders, 26 Dec 2026: "the t menu sometimes jump a bit when opened"): whether the
  // AI use row is there is settled as it opens; an answer that comes later changes only the figure, or the next opening.
  const [shown] = useState(() => nrAllowanceMatters(allowance))
  useEffect(() => {
    if (!getToken) { lastAllowance = null; return }
    let live = true
    void getToken().then(token => token ? fetchAiAllowance(token) : null).then(value => {
      lastAllowance = value
      if (live && value) setAllowance(previous => (sameAllowance(previous, value) ? previous : value))
    }, () => {})
    return () => { live = false }
    // Read once when the menu opens: the getter is a new function on every render of the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getToken === null])

  const pair: Row[] = [
    { id: 'chat', menu: 'chat', label: t('menu.chat'), icon: ICONS.ast, chevron: false, ai: true },
    { id: 'talk', menu: 'talk', label: t('menu.talk'), icon: ICONS.talk, chevron: false, ai: true },
  ]
  const actions: Row[] = [{ id: 'catch-me-up', menu: 'catchup', label: t('menu.catchUp'), icon: ICONS.ast, chevron: false, ai: true }]
  const settings: Row[] = [
    ...(language ? [{ id: 'language', menu: 'language' as const, label: LAB_LANGUAGE_LABEL, icon: ICONS.language, chevron: true, value: language }] : []),
    { id: 'appearance', menu: 'text', label: t('menu.appearance'), icon: ICONS.aa, chevron: true },
    ...(!privateBook || ownPdf ? [{ id: 'book-settings', menu: 'editions' as const, label: t('menu.bookSettings'), icon: ICONS.book, chevron: true }] : []),
    { id: 'audio-settings', menu: 'audio', label: t('menu.audioSettings'), icon: ICONS.audio, chevron: true },
    { id: 'ai-settings', menu: 'ai', label: t('menu.aiSettings'), icon: ICONS.ai, chevron: true },
    { id: 'print', menu: 'print', label: t('menu.print'), icon: ICONS.print, chevron: false },
  ]
  if (pdfActions) {
    if (!pdfActions.text) pair.length = 0
    else if (!pdfActions.talk) pair.pop()
    if (!pdfActions.catchup) actions.length = 0
    if (pdfActions.text) actions.unshift({ id: 'summarize', menu: 'summarize', label: 'Summarize', icon: ICONS.ast, chevron: false, ai: true })
    if (pdfActions.figure) actions.push({ id: 'snip', menu: 'snip', label: 'Explain a figure', icon: ICONS.ast, chevron: false, ai: true })
    if (!pdfActions.audio) settings.splice(settings.findIndex(item => item.menu === 'audio'), 1)
  }
  const account: Row[] = [
    ...(phone ? [{ id: 'library', menu: 'library' as const, label: libraryLabel ?? t('menu.library'), icon: ICONS.library, chevron: false }] : []),
    { id: 'profile', menu: 'account', label: t('menu.profile'), icon: ICONS.profile, chevron: true },
  ]
  const request = followRequests > 0
    ? (followRequests === 1 ? t('nr.menu.followRequest', { n: 1 }) : t('menu.followRequestsCount', { n: followRequests }))
    : null
  // Chat and Talk have a key on desktop and tablet (C and T; LabApp chatTalkKeyRef): the tooltip and aria-keyshortcuts say so.
  const row = (item: Row) => <button type="button" key={item.id} className="nr-tm-row" data-testid="nr-menu-row" data-row={item.id} onClick={() => onSelect(item.menu)}
    {...(!phone && (item.id === 'chat' || item.id === 'talk') ? { title: `${item.label}  ${item.id === 'chat' ? 'C' : 'T'}`, 'aria-keyshortcuts': item.id === 'chat' ? 'C' : 'T' } : {})}>
    <span className={`nr-tm-icon${item.ai ? ' is-ai' : ''}`} data-testid="nr-row-icon" aria-hidden="true">{item.icon}</span>
    <span className="nr-tm-label" data-testid="nr-row-label">{item.label}</span>
    {item.id === 'profile' && request && <span className="nr-tm-request" data-testid="nr-menu-request">{request}</span>}
    {item.value && <span className="nr-tm-value" data-testid="nr-row-value">{item.value}</span>}
    {item.chevron && <span className="nr-tm-chevron" aria-hidden="true">›</span>}
  </button>
  const percent = shown && allowance ? nrAllowancePercent(allowance) : 0
  const place = phone ? { kind: 'drop' as const, full: false } : { kind: 'desktop' as const, x: window.innerWidth - NR_TMENU_WIDTH, width: NR_TMENU_WIDTH }
  return <NrPanelFrame panel="t" place={place} scrim="menu" from="icons" label={t('nr.menuName')} onClose={onClose}>
    <nav className={`nr-tm${phone ? ' is-phone' : ''}`} aria-label={t('nr.menuName')}>
      <div className="nr-tm-group">
        {pair.length === 2 ? <div className="nr-tm-split" role="group" aria-label={t('menu.chatOrTalk')}>{pair.map(row)}</div> : pair.map(row)}
        {actions.map(row)}
      </div>
      <div className="nr-tm-group">{settings.map(row)}</div>
      <div className="nr-tm-group">{account.map(row)}</div>
      {shown && <div className="nr-tm-group">
        <button type="button" className="nr-tm-row" data-testid="nr-ai-use" aria-label={t('nr.menu.aiUseOpen', { percent })}
          onClick={() => (onAiUse ? onAiUse() : onSelect('account'))}>
          <span className="nr-tm-icon" aria-hidden="true">{ICONS.use}</span>
          <span className="nr-tm-label" data-testid="nr-ai-use-label" aria-hidden="true">{t('menu.aiUse')}</span>
          <span className="nr-tm-value" data-testid="nr-ai-use-value" aria-hidden="true">{t('nr.menu.aiUsePercent', { percent })}</span>
          <span className="nr-tm-chevron" aria-hidden="true">›</span>
        </button>
      </div>}
    </nav>
  </NrPanelFrame>
}
