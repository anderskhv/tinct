/**
 * For checks of the reader before the redesign: `?newReader=0` for every page they open.
 * The new reader is the default (docs/design/reader-redesign/build/FLAG.md § 9, R1); the old one stays one
 * address away until it is removed (R4), and these checks go with it. Load this before the browser starts.
 * A page that already chose a reader keeps its choice.
 */
const { chromium } = require('@playwright/test')
const askForOldReader = () => {
  try { if (localStorage.getItem('tinct:new-reader') === null) localStorage.setItem('tinct:new-reader', '0') } catch { /* no storage on this page */ }
}
const BrowserType = Object.getPrototypeOf(chromium)
if (!BrowserType.tinctOldReader) {
  BrowserType.tinctOldReader = true
  const { launch, launchPersistentContext } = BrowserType
  BrowserType.launch = async function (...args) {
    const browser = await launch.apply(this, args)
    const newContext = browser.newContext.bind(browser)
    browser.newContext = async options => {
      const context = await newContext(options)
      await context.addInitScript(askForOldReader)
      return context
    }
    browser.newPage = async options => {
      const context = await browser.newContext(options), page = await context.newPage()
      const close = page.close.bind(page)
      page.close = async o => { await close(o); await context.close() }
      return page
    }
    return browser
  }
  BrowserType.launchPersistentContext = async function (...args) {
    const context = await launchPersistentContext.apply(this, args)
    await context.addInitScript(askForOldReader)
    return context
  }
}
