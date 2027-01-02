/**
 * A phone sheet with a text field rides on the software keyboard (DESIGN-RULES.md 17.5: "pinned above the keyboard").
 *
 * The same handling as the shared reader's phone card (marginPhone/LabPhoneCard.tsx; PR #915 "the page stays whole
 * after follow-ups in a card", PR #971 "Phone Chat keeps its height after the question is sent") and its note sheets
 * (useLabKeyboardDock.ts), for the new reader's sheets (the AI card, Chat, the note card, a panel sheet):
 *
 * - The sheet is marked as a keyboard-docked sheet (LAB_KEYBOARD_SHEET_ATTR). While its field has the focus, and for a
 *   moment after, the reader's shell keeps its height (labChrome bindLabVisualViewportHeight), so the chapter is not
 *   laid out again in short pages behind the sheet: on the iPhone the page behind showed one highlighted word
 *   (owner, 19 Dec 2026), and the reader's place is never touched.
 * - `--nr-kb-inset` is how far the keyboard reaches up from the window's foot (visualViewport, never 100vh): the sheet
 *   stands on it. `--nr-kb-room` is the height the reader sees. `data-nr-keyboard` is set while a field in the sheet
 *   has the focus and the keyboard takes room: the sheet is then held inside the room above the keyboard (CSS).
 * - Under the sheet its own paper runs on, behind Safari's bar over the keyboard and the keyboard itself (`--nr-kb-fill`,
 *   core/styles.css): the book's page showed there in a strip (Anders, 25 Dec 2026: "it looks better if there's nothing").
 * - The focused field is brought into the sheet's view when the keyboard comes and as the field grows, so the reader
 *   always sees what they type. Nothing else scrolls; the sheet's own height comes back when the keyboard goes.
 */
import { useLayoutEffect, type RefObject } from 'react'
import { LAB_KEYBOARD_SHEET_ATTR, labKeyboardInsetPx, labTextEntryFocused } from '../../labChrome'

/** Set on the sheet while its field has the focus and the keyboard takes room (the sheet is held above it). */
export const NR_KEYBOARD_ATTR = 'data-nr-keyboard'
/** Less than this between the window and what the reader sees is the browser's bars, not the keyboard (LabPhoneCard). */
const KEYBOARD_MIN_PX = 80

export function nrWritingRoom() {
  const view = window.visualViewport
  if (!view || view.scale !== 1 || view.height <= 0 || window.innerHeight - view.height < KEYBOARD_MIN_PX) {
    return { top: 0, bottom: window.innerHeight }
  }
  return { top: view.offsetTop, bottom: view.offsetTop + view.height }
}

export function watchWritingRoom(update: () => void) {
  const view = window.visualViewport
  view?.addEventListener('resize', update)
  view?.addEventListener('scroll', update)
  return () => {
    view?.removeEventListener('resize', update)
    view?.removeEventListener('scroll', update)
  }
}

/**
 * How far above its containing block's foot the sheet stands so that its foot is the foot of what the reader sees
 * (the visual viewport's, which is the keyboard's top). A sheet fixed to the window measures from the window's foot, as
 * labKeyboardInsetPx does. A sheet laid in the document measures from its layer's foot, which moves with the document:
 * in Safari on an iPhone the chat's layer lies in the document (realism/NrPaperBleed.tsx), Safari scrolls the document
 * to show the field it focuses, and an inset measured from the window put the chat above the screen and showed the
 * page's text over the keyboard, not the field being typed in (Anders's iPhone, 31 Dec 2026).
 */
export function nrSheetInsetPx(sheet: HTMLElement, viewport: VisualViewport | null | undefined = window.visualViewport): number {
  const seen = viewport && viewport.height > 0 ? viewport.offsetTop + viewport.height : window.innerHeight
  const layer = getComputedStyle(sheet).position === 'fixed' ? null : sheet.offsetParent
  const foot = layer ? layer.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(layer).borderBottomWidth) || 0) : window.innerHeight
  return Math.round(foot - seen)
}

/** The scrolling box that holds the field inside the sheet (the sheet itself when it scrolls as a whole). */
function scrollerOf(field: HTMLElement, sheet: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = field.parentElement; node; node = node === sheet ? null : node.parentElement) {
    const overflow = getComputedStyle(node).overflowY
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node
  }
  return null
}

/** The caret's box in a field of formatted text (a note), or null where the browser gives none. */
function caretBox(field: HTMLElement): { top: number; bottom: number } | null {
  const selection = window.getSelection()
  const range = selection && selection.rangeCount ? selection.getRangeAt(0) : null
  if (!range || !field.contains(range.endContainer)) return null
  const end = range.cloneRange()
  end.collapse(false)
  const rect = end.getClientRects()[0] ?? end.getBoundingClientRect()
  if (rect && (rect.height > 0 || rect.top !== 0)) return { top: rect.top, bottom: rect.bottom }
  // An empty line has no caret box in some browsers: its own box stands for it.
  const node = end.endContainer instanceof Element ? (end.endContainer.childNodes[end.endOffset - 1] ?? end.endContainer) : end.endContainer.parentElement
  const line = node instanceof Element && node !== field ? node.getBoundingClientRect() : null
  return line && line.height > 0 ? { top: line.top, bottom: line.bottom } : null
}

/** Brings the focused field fully into its sheet's view (a few px under its foot), scrolling only the sheet. A note
 *  can be taller than the room over the keyboard: there it is the caret that is brought into view, not the note's
 *  foot, which took the line being typed off the screen (review of the long note's page, 2 Jan 2027). */
export function nrRevealField(sheet: HTMLElement): void {
  const field = document.activeElement as HTMLElement | null
  if (!field || !sheet.contains(field) || !labTextEntryFocused(field)) return
  const scroller = scrollerOf(field, sheet)
  if (!scroller) return
  const box = scroller.getBoundingClientRect(), at = (field.isContentEditable ? caretBox(field) : null) ?? field.getBoundingClientRect()
  const below = at.bottom + 8 - box.bottom
  const above = box.top - at.top
  if (below > 0) scroller.scrollTop += below
  else if (above > 0) scroller.scrollTop -= above
}

export function useNrKeyboardSheet(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useLayoutEffect(() => {
    const sheet = ref.current
    if (!active || !sheet || typeof window === 'undefined') return
    sheet.setAttribute(LAB_KEYBOARD_SHEET_ATTR, '')
    // The window's height with the keyboard down: a browser that resizes the window for the keyboard (Android) leaves
    // no inset, only a shorter window.
    let rest = window.innerHeight
    let up = false
    let frame = 0
    const reveal = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { frame = 0; nrRevealField(sheet) }) }
    const apply = () => {
      const viewport = window.visualViewport
      const typing = labTextEntryFocused(document.activeElement) && sheet.contains(document.activeElement)
      const inset = labKeyboardInsetPx(viewport, window.innerHeight)
      const room = Math.round(viewport && viewport.height > 0 ? viewport.height : window.innerHeight)
      if (!typing && inset < KEYBOARD_MIN_PX) rest = Math.max(rest, window.innerHeight)
      const keyboard = typing && (inset > KEYBOARD_MIN_PX || rest - room > KEYBOARD_MIN_PX)
      sheet.style.setProperty('--nr-kb-inset', `${keyboard ? nrSheetInsetPx(sheet, viewport) : 0}px`)
      sheet.style.setProperty('--nr-kb-room', `${room}px`)
      if (keyboard) sheet.style.setProperty('--nr-kb-fill', getComputedStyle(sheet).backgroundColor)
      sheet.toggleAttribute(NR_KEYBOARD_ATTR, keyboard)
      if (keyboard) reveal()
      up = keyboard
    }
    // The focus moves before the keyboard's figures arrive; a field that loses it lets the keyboard go.
    const focus = () => { apply(); if (up) reveal() }
    const blur = () => requestAnimationFrame(apply)
    const input = () => { if (up) reveal() }
    apply()
    const viewport = window.visualViewport
    viewport?.addEventListener('resize', apply)
    viewport?.addEventListener('scroll', apply)
    window.addEventListener('resize', apply)
    // Safari scrolls the document to show the field, and the visual viewport need not report it.
    window.addEventListener('scroll', apply, { passive: true })
    sheet.addEventListener('focusin', focus)
    sheet.addEventListener('focusout', blur)
    sheet.addEventListener('input', input)
    return () => {
      cancelAnimationFrame(frame)
      viewport?.removeEventListener('resize', apply)
      viewport?.removeEventListener('scroll', apply)
      window.removeEventListener('resize', apply)
      window.removeEventListener('scroll', apply)
      sheet.removeEventListener('focusin', focus)
      sheet.removeEventListener('focusout', blur)
      sheet.removeEventListener('input', input)
      sheet.removeAttribute(LAB_KEYBOARD_SHEET_ATTR)
      sheet.removeAttribute(NR_KEYBOARD_ATTR)
      sheet.style.removeProperty('--nr-kb-inset')
      sheet.style.removeProperty('--nr-kb-room')
      sheet.style.removeProperty('--nr-kb-fill')
    }
  }, [active, ref])
}
