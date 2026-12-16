/**
 * The new reader's controls, for deploy checks that run in both readers (lib/readerMode.cjs). Each helper drives the
 * new reader's own way to a feature the old reader reached through its `lab-super` menu or Book settings sheet; the
 * new reader's own checks (check-new-reader-*.mjs) drive the same controls.
 *
 *   t menu         nr-header-t → nr-menu-row[data-row] (chat, talk, catch-me-up, appearance, book-settings,
 *                  audio-settings, ai-settings, library (phone), profile); ids, not labels: the UI may be Danish
 *   Book settings  nr-settings-row[data-row] (main-version, compare-version (desktop only), reading-angle, …)
 *   Aa (desktop)   nr-header-aa → nr-option[data-option] (two-page, margin, compare; themes), nr-aa-row
 *   edition panel  nr-header-edition → nr-panel[data-panel="edition"] → nr-edition-row[data-edition], nr-edition-both,
 *                  nr-edition-one
 *   play           nr-header-play
 * "Show compare" in Book settings is removed (DESIGN-RULES.md § 14); Compare opens from Aa or the edition panel.
 *
 * CommonJS so both the .cjs and the .mjs scripts can load it.
 */
const layout = page => page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') ?? null)

async function waitLayout(page, test, timeout = 30000) {
  await page.waitForFunction(test, null, { timeout })
}

/** Opens a row of the t menu by its id (NrTMenu.tsx `data-row`). */
async function openTMenuRow(page, id) {
  await page.getByTestId('nr-header-t').first().click()
  await page.locator(`[data-testid="nr-menu-row"][data-row="${id}"]`).first().click()
}

/** Closes whatever panel or sheet is open (its ×, its ←, or Escape). */
async function closePanels(page) {
  for (let i = 0; i < 3; i++) {
    const open = await page.locator('[data-testid="nr-panel"]:visible, [data-testid="nr-sheet"]:visible').count()
    if (!open) return
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
  }
}

/** Desktop: Aa → Compare. Resolves once the reader is in Compare. */
async function openCompare(page) {
  await page.mouse.move(1300, 20)
  await page.getByTestId('nr-header-aa').first().click()
  await page.locator('[data-testid="nr-option"][data-option="compare"]').first().click()
  await waitLayout(page, () => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') === 'compare'
    && document.querySelector('[data-testid="lab-root"]')?.dataset.compareActive === 'true')
  await closePanels(page)
}

/** Desktop, in Compare: the edition panel's "Read one edition". Resolves once one edition is read again. */
async function closeCompare(page) {
  await page.mouse.move(720, 20)
  await page.getByTestId('nr-header-edition').first().click()
  await page.getByTestId('nr-edition-one').first().click()
  await waitLayout(page, () => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') !== 'compare'
    && document.querySelector('[data-testid="lab-root"]')?.dataset.compareActive === 'false')
  await closePanels(page)
}

/**
 * Phone: t → Book settings. Returns what it offers ({ rows, compare }) and closes it. The phone has no Compare
 * (10 Nov 2026), in either reader: no Compare version row, no Compare layout.
 */
async function phoneEditionOffer(page) {
  await openTMenuRow(page, 'book-settings')
  await page.locator('[data-testid="nr-settings-row"][data-row="main-version"]').first().waitFor()
  const offer = await page.evaluate(() => {
    const shown = selector => [...document.querySelectorAll(selector)].filter(node => node.getClientRects().length)
    return {
      rows: shown('[data-testid="nr-settings-row"]').map(node => node.dataset.row),
      compare: shown('[data-testid="nr-settings-row"][data-row="compare-version"], [data-testid="nr-edition-both"], [data-testid="nr-option"][data-option="compare"]').length,
    }
  })
  await closePanels(page)
  return offer
}

/** t → Book settings → Main version → an edition. Resolves once the reader reads that edition. */
async function chooseMainEdition(page, edition) {
  await openTMenuRow(page, 'book-settings')
  await page.locator('[data-testid="nr-settings-row"][data-row="main-version"]').first().click()
  // A library book's versions are nr-option rows; the Bible's are nr-version-row (editions/NrBibleVersions.tsx).
  await page.locator(`[data-testid="nr-option"][data-option="${edition}"], [data-testid="nr-version-row"][data-edition="${edition}"]`).first().click()
  await page.waitForFunction(key => document.querySelector('[data-testid="lab-root"]')?.dataset.readerEdition === key, edition, { timeout: 30000 })
  await closePanels(page)
}

/** The new reader's play control (desktop and phone). */
const playControl = page => page.locator('[data-testid="nr-header-play"]:visible').first()

exports.layout = layout
exports.openTMenuRow = openTMenuRow
exports.closePanels = closePanels
exports.openCompare = openCompare
exports.closeCompare = closeCompare
exports.phoneEditionOffer = phoneEditionOffer
exports.chooseMainEdition = chooseMainEdition
exports.playControl = playControl
