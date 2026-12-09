/**
 * The t menu (slice S2; DESIGN-RULES.md 10.4, 8.6; INTERACTION.md R-075, R-076; NEW-BEHAVIOUR.md N-20; F155–F160):
 * ⁂ Chat · Talk, ⁂ Catch me up, Appearance, Book settings, Audio settings, AI settings, [phone: Library], Profile; a due
 * follow request as a red detail on Profile; "AI use" at the foot when the allowance matters. Production's row model
 * (labSuperMenuRows) is filtered and reordered, never forked: every row calls production's handler with its id.
 */
import { useEffect, useState, type ReactNode } from 'react'
import type { LabSuperMenuId } from '../../labSuperMenu'
import { fetchAiAllowance, type AiAllowance } from '../../labAiAllowance'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { NrPanelFrame } from './NrPanelFrame'

export interface NrTMenuProps {
  phone: boolean
  /** A reader's own book: no Book settings unless it is a PDF (production's USER_BOOK_HIDDEN_ROWS). */
  privateBook?: boolean
  ownPdf?: boolean
  /** "Your books" in place of Library for a reader's own book (production). */
  libraryLabel?: string
  /** Due follow requests (production's followRequests.due count): the red detail on Profile (F160). */
  followRequests: number
  /** The account's token, for the allowance (production's fetchAiAllowance); null for a guest. */
  getToken: (() => Promise<string | null>) | null
  onSelect: (id: LabSuperMenuId) => void
  onClose: () => void
}

type Row = { id: string; menu: LabSuperMenuId; label: string; icon: ReactNode; chevron: boolean; ai?: boolean }

const svg = (children: ReactNode, width = 1.6) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
const ICONS = {
  ast: <span className="nr-tm-ast">⁂</span>,
  talk: svg(<path d="M7 9v6M12 6v12M17 9v6" />, 1.8),
  aa: <span className="nr-tm-aa">Aa</span>,
  book: svg(<path d="M12 6.5c-2-1.6-4.6-2-7.5-1.5v13c2.9-.5 5.5-.1 7.5 1.5 2-1.6 4.6-2 7.5-1.5V5c-2.9-.5-5.5-.1-7.5 1.5zM12 6.5V19.5" />),
  audio: svg(<><path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>),
  ai: svg(<><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>),
  library: svg(<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3-1 4 15-3 1z" />, 1.5),
  profile: svg(<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" /></>),
}

/** The allowance matters (rule 12.4; R-075): it is half used or more, running low, used up, or holds a top-up. */
export function nrAllowanceMatters(allowance: AiAllowance | null): boolean {
  return !!allowance && allowance.hasAllowance && (allowance.usedFraction >= .5 || allowance.state !== 'ok' || allowance.hasTopUp)
}

/** "1 January" (Danish "1. januar"): the reset date of the AI use line. */
function resetDate(iso: string | null, lang: string): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return null
  return date.toLocaleDateString(lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

export function NrTMenu({ phone, privateBook, ownPdf, libraryLabel, followRequests, getToken, onSelect, onClose }: NrTMenuProps) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const [allowance, setAllowance] = useState<AiAllowance | null>(null)
  useEffect(() => {
    if (!getToken) return
    let live = true
    void getToken().then(token => token ? fetchAiAllowance(token) : null).then(value => { if (live) setAllowance(value) }, () => {})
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
    { id: 'appearance', menu: 'text', label: t('menu.appearance'), icon: ICONS.aa, chevron: true },
    ...(!privateBook || ownPdf ? [{ id: 'book-settings', menu: 'editions' as const, label: t('menu.bookSettings'), icon: ICONS.book, chevron: true }] : []),
    { id: 'audio-settings', menu: 'audio', label: t('menu.audioSettings'), icon: ICONS.audio, chevron: true },
    { id: 'ai-settings', menu: 'ai', label: t('menu.aiSettings'), icon: ICONS.ai, chevron: true },
  ]
  const account: Row[] = [
    ...(phone ? [{ id: 'library', menu: 'library' as const, label: libraryLabel ?? t('menu.library'), icon: ICONS.library, chevron: false }] : []),
    { id: 'profile', menu: 'account', label: t('menu.profile'), icon: ICONS.profile, chevron: true },
  ]
  const request = followRequests > 0
    ? (followRequests === 1 ? t('nr.menu.followRequest', { n: 1 }) : t('menu.followRequestsCount', { n: followRequests }))
    : null
  const row = (item: Row) => <button type="button" key={item.id} className="nr-tm-row" data-testid="nr-menu-row" data-row={item.id} onClick={() => onSelect(item.menu)}>
    <span className={`nr-tm-icon${item.ai ? ' is-ai' : ''}`} data-testid="nr-row-icon" aria-hidden="true">{item.icon}</span>
    <span className="nr-tm-label" data-testid="nr-row-label">{item.label}</span>
    {item.id === 'profile' && request && <span className="nr-tm-request" data-testid="nr-menu-request">{request}</span>}
    {item.chevron && <span className="nr-tm-chevron" aria-hidden="true">›</span>}
  </button>
  const shown = nrAllowanceMatters(allowance)
  const date = shown ? resetDate(allowance!.resetsAt, lang) : null
  const place = phone ? { kind: 'drop' as const, full: false } : { kind: 'desktop' as const, x: window.innerWidth - 290, width: 290 }
  return <NrPanelFrame panel="t" place={place} scrim="menu" from="icons" label={t('nr.menuName')} onClose={onClose}>
    <nav className={`nr-tm${phone ? ' is-phone' : ''}`} aria-label={t('nr.menuName')}>
      <div className="nr-tm-group">
        <div className="nr-tm-split" role="group" aria-label={t('menu.chatOrTalk')}>{pair.map(row)}</div>
        {actions.map(row)}
      </div>
      <div className="nr-tm-group">{settings.map(row)}</div>
      <div className="nr-tm-group">{account.map(row)}</div>
      {shown && <div className="nr-tm-group is-use">
        <div className="nr-ai-use" data-testid="nr-ai-use">
          <span className="nr-ai-use-label" data-testid="nr-ai-use-label">{t('menu.aiUse')}</span>
          <span className="nr-ai-use-bar" data-testid="nr-ai-use-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(allowance!.usedFraction * 100)}>
            <i style={{ width: `${Math.round(allowance!.usedFraction * 100)}%` }} />
          </span>
          {date && <span className="nr-ai-use-resets" data-testid="nr-ai-use-resets">{t('menu.aiResets', { date })}</span>}
        </div>
      </div>}
    </nav>
  </NrPanelFrame>
}
