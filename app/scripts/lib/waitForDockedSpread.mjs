// The book narrows before the reader repaginates. At that point even two
// identical width readings can still describe the old, overflowing text.
// These two-page fixtures have live words on both leaves after the refit.
export async function waitForDockedSpread(page) {
  await page.waitForFunction(() => {
    const wrap = document.querySelector('.lab[data-nr-chat-dock="open"] .lab-page-wrap[data-nr-surface="spread"]')
    if (!wrap || !document.querySelector('[data-testid="nr-book"][data-nr-plate="ready"]')) return false
    const columns = [...wrap.querySelectorAll('.lab-book-col')].filter(col => !col.closest('.nr-leaf-layer'))
    return columns.length === 2 && columns.every(col =>
      col.clientHeight > 0 && col.scrollHeight <= col.clientHeight && col.querySelector('[data-testid="lab-word"]'))
  }, null, { timeout: 8000 })
}
