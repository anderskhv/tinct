/**
 * The one quiet line every AI surface says instead of an answer (DESIGN-RULES.md 12.2; INTERACTION.md R-182–R-185,
 * R-188): italic, the book's serif, meta grey, then its links in teal small caps, each after " · ". It stands where
 * the answer would have stood (R-183), never in a dialog. Cards, chat and Talk all use it (prep-s4.md § 3 `QuietLine`).
 *
 * `data-testid="nr-notice"` with `data-notice` = the kind (prep-s4.md § 2). The separators are real " · " text, so the
 * line reads as the frames' copy lists write it ("… Please try again. · try again").
 */
import type { ReactNode } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import { nrNoticeWords, type NrAiNotice, type NrNoticeKind } from './nrAiNotice'

export interface NrQuietLink {
  /** The link's words as stored (production's capitals); lower case and small caps are CSS. */
  label: string
  /** What the link does; with `href` it is a link to another page (sign-in), else a button. */
  onPress?: () => void
  href?: string
  testId?: string
}

export interface NrQuietLineProps {
  kind: NrNoticeKind
  children: ReactNode
  links?: NrQuietLink[]
  /** Where the line stands: in a card (under the answer), in chat's thread or under its field, in Talk. */
  place?: 'card' | 'chat' | 'talk'
  /** Announce it (a failure that replaces a pending answer). Default: polite. */
  live?: boolean
}

export function NrQuietLine({ kind, children, links = [], place = 'card', live = true }: NrQuietLineProps) {
  const more = links.map((link, index) => <span key={index} className="nr-quiet-more">
    <span className="nr-quiet-sep" aria-hidden="true"> · </span>
    {link.href
      ? <a className="nr-quiet-link" href={link.href} data-testid={link.testId} onClick={link.onPress}>{link.label}</a>
      : <button type="button" className="nr-quiet-link" data-testid={link.testId} onClick={link.onPress}>{link.label}</button>}
  </span>)
  // In a card the line's last word and its links hold together, so they wrap as one ("again. · try again", F254;
  // "account. · retry saving · copy", F255).
  const words = place === 'card' && links.length && typeof children === 'string' ? children.match(/^([\s\S]*\s)(\S+)$/) : null
  return <p className={`nr-quiet is-${place}`} data-testid="nr-notice" data-notice={kind} role={live ? 'status' : undefined}>
    {words
      ? <><i className="nr-quiet-text">{words[1]}</i><span className="nr-quiet-hold"><i className="nr-quiet-text">{words[2]}</i>{more}</span></>
      : <><i className="nr-quiet-text">{children}</i>{more}</>}
  </p>
}

/**
 * A failed answer's line (nrAiNotice): the words, and "try again" where the failure offers it (R-184). Trying again
 * keeps the reader's typed question: the caller resends it.
 */
export function NrAiFailureLine({ notice, onRetry, place = 'card' }: { notice: NrAiNotice; onRetry?: () => void; place?: NrQuietLineProps['place'] }) {
  const t = useReaderText()
  const links: NrQuietLink[] = notice.retry && onRetry
    ? [{ label: t('card.tryAgain'), onPress: onRetry, testId: 'nr-notice-retry' }]
    : []
  return <NrQuietLine kind={notice.kind} links={links} place={place}>{nrNoticeWords(t, notice)}</NrQuietLine>
}

/**
 * A guest's eleventh AI action (rule 12.3; N-34; F275–F278): "Create a free account to keep using AI. Your question is
 * kept. · create one · sign in". The question stays in the field, unsent (nrKeptQuestion.ts keeps it across sign-in).
 */
export function NrGuestLimitLine({ createHref, signInHref, onLeave, place = 'card' }: { createHref: string; signInHref: string; onLeave?: () => void; place?: NrQuietLineProps['place'] }) {
  const t = useReaderText()
  return <NrQuietLine kind="guest-limit" place={place} links={[
    { label: t('nr.ai.createOne'), href: createHref, onPress: onLeave, testId: 'nr-notice-create' },
    { label: t('ai.signIn'), href: signInHref, onPress: onLeave, testId: 'nr-notice-sign-in' },
  ]}>{t('nr.ai.guestLimit')}</NrQuietLine>
}

/**
 * The account write failed but the device kept the card (N-36; F255): "Kept on this device only: it could not be saved
 * to your account. · retry saving · copy". Success removes the line (the caller stops rendering it).
 */
export function NrKeptOnDeviceLine({ onRetrySaving, onCopy }: { onRetrySaving: () => void; onCopy: () => void }) {
  const t = useReaderText()
  return <NrQuietLine kind="kept-on-device" links={[
    { label: t('nr.ai.retrySaving'), onPress: onRetrySaving, testId: 'nr-notice-retry-saving' },
    { label: t('more.copy'), onPress: onCopy, testId: 'nr-notice-copy' },
  ]}>{t('nr.ai.keptOnDevice')}</NrQuietLine>
}
