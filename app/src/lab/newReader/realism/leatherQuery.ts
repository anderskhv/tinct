/**
 * The devices that read the leather book: the drawn plate, the paper's texture and show-through, and Book mode's opening
 * from the shelf. A computer, and since 25 Dec 2026 a tablet held sideways (Anders, on his own iPad: "doesnt open well
 * ... its pages lack transparency and texture"). A phone held sideways is narrower than 1000 px and is not one.
 * A tablet held upright reads Scroll on the same leather and paper (`uprightTablet`).
 * The stylesheets and public/lab/library_2/app.js (`leatherShelf`) spell the same query; leatherQuery.test.ts holds
 * them together. What answers to a hovering pointer (the turn tabs) keeps the plain mouse query.
 */
export const LEATHER_QUERY = '(hover: hover) and (pointer: fine), '
  + '(hover: none) and (pointer: coarse) and (orientation: landscape) and (min-width: 1000px) and (min-height: 500px), '
  + '(hover: none) and (pointer: coarse) and (orientation: portrait) and (min-width: 740px) and (min-height: 900px)'

/**
 * An iPad held upright: it reads Scroll unless the reader chose another layout for the book (labDesktopLayout.ts
 * `readsMarginOnHandheld`), so its opening is Scroll's, not the phone's. The reader's opening runs before the app and
 * the library has no bundle: library_2/app.js `uprightTablet` spells the same rule.
 */
export function uprightTablet(): boolean {
  const { userAgent, platform, maxTouchPoints } = navigator
  return window.innerHeight >= window.innerWidth && window.innerWidth >= 740
    && (/\biPad\b/.test(userAgent) || ((platform === 'MacIntel' || /\bMacintosh\b/.test(userAgent)) && maxTouchPoints > 1))
}
