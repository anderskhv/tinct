/**
 * The allowance where the reader is asking (DESIGN-RULES.md 12.4; NEW-BEHAVIOUR.md N-35; INTERACTION.md R-187;
 * F281–F286): above the ask field of any AI card and of chat. Running low: one row, "AI use", the bar, "Running low.
 * Resets 1 January". Used up: the row with the full bar, the quiet line "AI features are paused until 1 January.
 * Reading and listening carry on.", then "top up" with the $5 and $10 pills (no ask field: the caller leaves it out).
 * Above the low level nothing shows.
 *
 * Presentation only. The state comes from production's /api/ai-allowance (fetchAiAllowance) and a pill opens
 * production's checkout (startTopUpCheckout, the same request the account cards send): nothing about billing changes.
 */
import { NOT_INCLUDED_IN_ACCOUNT, STORE_BUILD } from '../../../../utils/storeBuild'
import { pageLocation } from '../../../readerFrame'
import { useEffect, useRef, useState } from 'react'
import { useReaderLanguage, useReaderText } from '../../../../i18n/useReaderCopy'
import { fetchAiAllowance, startTopUpCheckout, type AiAllowance, type TopUpPack } from '../../../labAiAllowance'
import { NR_TOP_UP_PRICE, nrAllowanceFill, nrAllowanceNote, nrAllowancePausedLine, nrAllowanceShown, nrTopUpPacks } from './allowanceModel'
import { NrQuietLine } from './NrQuietLine'

/** The "AI use" row (padding 6px 0, the t menu's: ERRATA F281–F283). */
export function NrAiUseRow({ allowance }: { allowance: AiAllowance }) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const fill = nrAllowanceFill(allowance)
  return <div className="nr-ai-use" data-testid="nr-ai-use" data-state={allowance.state}>
    <span className="nr-ai-use-label">{t('ai.use')}</span>
    <span className="nr-ai-use-track" role="meter" aria-label={t('ai.use')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fill)}>
      <i style={{ width: `${fill}%` }} />
    </span>
    <span className="nr-ai-use-note">{nrAllowanceNote(t, allowance, lang)}</span>
  </div>
}

export interface NrAllowanceBlockProps {
  allowance: AiAllowance | null | undefined
  /** The reader's session, for production's checkout (signed in only: a guest has no allowance). */
  getToken?: () => Promise<string | null | undefined> | string | null | undefined
  /** Where the checkout opens (production navigates the page to Stripe's URL). */
  navigate?: (url: string) => void
  place?: 'card' | 'chat'
}

/** Nothing above the low level; the row when low; the row, the paused line and the top-ups when used up. */
export function NrAllowanceBlock({ allowance, getToken, navigate = url => pageLocation().assign(url), place = 'card' }: NrAllowanceBlockProps) {
  if (!nrAllowanceShown(allowance)) return null
  return <div className={`nr-allowance is-${place}`} data-state={allowance.state}>
    <NrAiUseRow allowance={allowance} />
    {allowance.state === 'used_up' && <NrAllowancePaused allowance={allowance} getToken={getToken} navigate={navigate} place={place} />}
  </div>
}

function NrAllowancePaused({ allowance, getToken, navigate, place }: { allowance: AiAllowance; getToken?: NrAllowanceBlockProps['getToken']; navigate: (url: string) => void; place: 'card' | 'chat' }) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const packs = nrTopUpPacks(allowance)
  const [buying, setBuying] = useState<TopUpPack | null>(null)
  const [failed, setFailed] = useState(false)
  const busy = useRef(false)
  const buy = async (pack: TopUpPack) => {
    if (busy.current) return
    busy.current = true
    setBuying(pack); setFailed(false)
    const token = await Promise.resolve(getToken?.()).catch(() => null)
    const url = token ? await startTopUpCheckout(token, pack) : null
    if (url) { navigate(url); return }
    busy.current = false
    setBuying(null); setFailed(true)
  }
  return <>
    <NrQuietLine kind="allowance" place={place}>{nrAllowancePausedLine(t, allowance, lang)}</NrQuietLine>
    {packs.length > 0 && STORE_BUILD && <NrQuietLine kind="allowance" place={place}>{NOT_INCLUDED_IN_ACCOUNT}</NrQuietLine>}
    {packs.length > 0 && !STORE_BUILD && <div className="nr-top-up" data-testid="nr-top-up">
      <span className="nr-top-up-word">{t('nr.ai.topUp')}</span>
      {packs.map(pack => <button key={pack} type="button" className="nr-top-up-pill" data-testid="nr-top-up-pill" data-pack={pack}
        aria-label={t(pack === 'chat_pack_200' ? 'ai.topUpSmall' : 'ai.topUpLarge')} aria-busy={buying === pack || undefined}
        disabled={buying !== null} onClick={() => { void buy(pack) }}>{NR_TOP_UP_PRICE[pack]}</button>)}
    </div>}
    {failed && <NrQuietLine kind="ai-error" place={place}>{t('ai.topUpFailed')}</NrQuietLine>}
  </>
}

/**
 * The reader's allowance, read once when an AI card or chat opens (production reads it the same way for AI settings;
 * fetchAiAllowance resolves to null without a request while the allowance switch is off). Signed out: none.
 */
export function useNrAllowance(input: { signedIn: boolean; getToken?: () => Promise<string | null | undefined> | string | null | undefined; refreshKey?: unknown }): AiAllowance | null {
  const [allowance, setAllowance] = useState<AiAllowance | null>(null)
  const tokenRef = useRef(input.getToken)
  tokenRef.current = input.getToken
  useEffect(() => {
    if (!input.signedIn) { setAllowance(null); return }
    let active = true
    void (async () => {
      const token = await Promise.resolve(tokenRef.current?.()).catch(() => null)
      if (!token || !active) return
      const value = await fetchAiAllowance(token)
      if (active) setAllowance(value)
    })()
    return () => { active = false }
  }, [input.signedIn, input.refreshKey])
  return allowance
}
