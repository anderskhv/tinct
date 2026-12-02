/**
 * The card at the end of every public chapter and scene page (book pages too, at the end of their first chapter),
 * above the turns (Anders, 2 Dec 2026): a search visitor who read a chapter learns what Tinct does — the margin
 * companion on any line, and the chapter read aloud — with the account as the second point. It is served hidden; the
 * page script (scenePageClient.ts) shows it only to a visitor who does not look signed in and has not closed it.
 *
 * Every claim holds for a signed-out visitor (labAccountPrompt.ts): a selection's Ask, Explain and Simplify are on
 * the device's free AI actions (the page's own selection bar hands them over to the reader), listening is the
 * signed-out trial (five minutes a day), and an account syncs the place (signInEntry.ts `save_place`). The sign-up link
 * is the reader's own (labSignInHref's address, entry save_place; the test holds them together) and returns to the reader at this chapter's end.
 *
 * Pure: words from pageCopy.ts, hrefs from the caller.
 */
import { SIGN_IN_ENTRY_PARAM } from '../lab/signInEntry'
import type { ReadingPageCopy } from './pageCopy'

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'

/** The sign-up for a visitor at this page: the account sheet (save_place), back to the reader at `readerHref`. */
export function pageEndSignUpHref(readerHref: string): string {
  const query = new URLSearchParams({ mode: 'create', returnTo: readerHref, [SIGN_IN_ENTRY_PARAM]: 'save_place' })
  return `/sign-in?${query.toString()}`
}

/** The card, hidden until the page script decides. `readerHref` opens this chapter in the reader at its end. */
export function pageEndBarHtml(input: { copy: ReadingPageCopy; readerHref: string }): string {
  const words = input.copy.endBar
  return `<section class="page-end-bar" data-end-bar aria-labelledby="page-end-bar-title" hidden>
<button type="button" class="page-end-bar-close" data-end-bar-close aria-label="${escape(words.close)}" title="${escape(words.close)}">${CLOSE_ICON}</button>
<p class="page-end-bar-title" id="page-end-bar-title">${escape(words.title)}</p>
<p class="page-end-bar-text">${escape(words.body)}</p>
<p class="page-end-bar-note">${escape(words.account)}</p>
<div class="page-end-bar-actions"><a class="page-end-bar-btn is-secondary" href="${escape(input.readerHref)}" data-scene-keep data-end-bar-go="reader">${escape(words.reader)}</a><a class="page-end-bar-btn is-primary" href="${escape(pageEndSignUpHref(input.readerHref))}" data-scene-keep data-end-bar-go="signup">${escape(words.signUp)}</a></div>
</section>`
}

/** The card's rules (part of pageStyles()): a quiet card in the reader's tokens, pills per docs/design-system.md. */
export function pageEndBarStyles(): string {
  return `.tinct-scene .page-end-bar { position: relative; margin: 30px 0 0; padding: 18px 52px 18px 20px; border: 1px solid var(--lab-border, rgba(32,26,19,.12)); border-radius: 18px; background: color-mix(in srgb, var(--lab-ink) 3%, var(--lab-paper)); font: 400 15px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; color: var(--lab-ink); }
.tinct-scene .page-end-bar[hidden] { display: none; }
.tinct-scene .page-end-bar p { margin: 0; }
.tinct-scene .page-end-bar-title { font-weight: 600; font-size: 16px; }
.tinct-scene .page-end-bar-text { margin-top: 4px !important; }
.tinct-scene .page-end-bar-note { margin-top: 6px !important; font-size: 14px; color: var(--lab-ink-muted); }
.tinct-scene .page-end-bar-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 0; }
.tinct-scene .page-end-bar-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 999px; font: 500 15px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif; text-decoration: none; }
.tinct-scene .page-end-bar-btn.is-secondary { border: 1px solid color-mix(in srgb, var(--lab-ink) 28%, transparent); color: var(--lab-ink) !important; }
.tinct-scene .page-end-bar-btn.is-primary { background: var(--lab-ink); color: var(--lab-paper) !important; }
.tinct-scene .page-end-bar-btn:hover, .tinct-scene .page-end-bar-btn:focus-visible { opacity: .88; }
.tinct-scene .page-end-bar-close { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 44px; height: 44px; margin: 0; padding: 0; border: 0; border-radius: 999px; background: none; color: var(--lab-ink-muted); cursor: pointer; }
.tinct-scene .page-end-bar-close:hover, .tinct-scene .page-end-bar-close:focus-visible { color: var(--lab-ink); }
.tinct-scene .page-end-bar-close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.tinct-scene .lab.is-phone .page-end-bar-actions { flex-direction: column; }
.tinct-scene .lab.is-phone .page-end-bar-btn { width: 100%; }`
}
