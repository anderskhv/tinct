// Free reading mode (/reader?…&mode=free): its request guard goes in before any other module runs.
import './lab/freeMode/installFreeMode'
// First: applies and strips ?internal=1|0 before anything reads the address, and shows the badge.
import './utils/internalTraffic'
import { initializeNativeBooks } from './utils/nativeBooks'
import { READER_HANDOFF_KEY, preparePublicBooksForReader } from './utils/publicBooks'
import { nativeEntryDestination } from './utils/nativeEntry'
import { registerReaderOfflineAfterFirstPage } from './utils/registerReaderOffline'
import { readEinkProfile } from '../public/lab/display-profile.js'
// "Added to your shelf", once, when a just-added own book opens here (approved paste flow, 5 Nov 2026).
import '../public/lab/added-toast.js'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { LabApp } from './lab/LabApp'
import { userBookFromSearch } from './lab/userBook/userBookId'
import { marginPreviewMountForPage } from './lab/marginPreview/marginPreviewMount'
import { isLabPhoneSurface, labPhoneSurfaceInput } from './lab/labChrome'
import { labLayoutOverride } from './lab/labRoute'
import { isMarginPreviewBook } from './lab/marginPreview/marginPreviewModel'
import { getBook } from './data/bookRegistry'
import { readCachedSupabaseUser } from './lab/labLibraryBoot'
import { guestPdfHex, GUEST_OWNER } from './lab/userBook/guestPdf'
import { isNativeCapacitor } from './utils/nativePlatform'
import { warmLibraryPreview } from './utils/libraryPreviewWarmup'
import { warmAccountCards } from './cards/warmCards'
import { startReaderLoadTrace } from './utils/readerLoadTrace'
import { storedContentMigrations } from './lab/labStoredContentMigrations'
import { hasOpeningEntry } from './lab/firstVisitHistory'
import { linkCutShort } from './lab/linkCutShort'
import { lastBookTakenOffShelf, readerNamesNoBookToOpen } from './lab/removedLastBook'
import { continueLatestDestination } from './lab/continueLatest'
import { phoneOwnStartDestination } from './lab/phoneOwnStart'
import './index.css'
import { loadDesktopExperience } from './desktopCommands'
import { installStaleChunkRecovery } from './utils/staleChunkRecovery'
import { startMarginPreviewFrame } from './lab/marginPreview/marginPreviewFrame'
import { sharedReaderContinueSearch, sharedReaderDestination, sharedReaderEnabled } from './lab/sharedReader/sharedReaderFlag'
import { FREE_MODE } from './lab/freeMode/freeMode'
import { installReaderFrame, pageLocation } from './lab/readerFrame'
import { applyNewReaderFromUrl, newReaderEnabled } from './lab/newReader/newReaderFlag'
import { book3dForced, book3dGivesUp, book3dOn } from './lab/book3dSeam'
import { askBook3dSwitch, book3dRemoteOff } from './lab/book3dSwitch'
import { drawsWell } from './lab/book3dDrawsWell'
import { countHandledFailure, loadNewReaderCore, readerRecoveryCount, ReaderLoadRecovery } from './lab/newReaderSeam'
installStaleChunkRecovery(window, readerRecoveryCount)
// Before anything reads or writes the address (lab/readerFrame.ts).
installReaderFrame()
loadDesktopExperience()

// Detect Capacitor (Android/iOS native app) and E-ink devices.
// `window.Capacitor` exists in the web bundle too; only the native shell counts.
const isCapacitor = isNativeCapacitor()
const isAndroid = /android/i.test(navigator.userAgent)
// E-ink is an explicit shared display choice, never every Android phone.
const isEink = readEinkProfile()

// Expose platform info globally
;(window as Record<string, unknown>).__TINCT_PLATFORM = {
  isCapacitor,
  isEink,
  isAndroid,
}

// Apply the explicit display profile before the reader paints.
if (isEink) {
  document.documentElement.setAttribute('data-eink', 'true')
  document.documentElement.setAttribute('data-theme', 'light')
}

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/'
const nativeDestination = nativeEntryDestination(isCapacitor, pathname, window.location.search, window.location.hash)
// The reader is the only public app surface; /admin/metrics is the private
// dashboard. The Worker serves this bundle at no other path.
// The dashboard's code loads only on its own page, never with the reader.
const AdminApp = React.lazy(() => import('./AdminApp'))
const isAdmin = pathname === '/admin/metrics'
const Root = isAdmin ? AdminApp : LabApp
// A reader's own EPUB from Add a book: /reader?userBook=<hex> (lab/userBook/),
// loaded only on that page.
const userBookHex = pathname === '/reader' ? userBookFromSearch(window.location.search) : null
const sharedReader = pathname === '/reader' && sharedReaderEnabled(window.location.search)
// The new reader's switch (docs/design/reader-redesign/build/FLAG.md): read once, here, and passed down.
// Off unless this device turned it on (?newReader=1); it needs the shared reader.
if (pathname === '/reader') applyNewReaderFromUrl()
const newReader = sharedReader && newReaderEnabled((() => { try { return window.localStorage } catch { return null } })())
// The 3D book (newReader/book3d/): on where it is supported, unless this device or the remote switch turned it off (book3dSeam.ts).
// Whether this machine draws it well (book3dDrawsWell.ts, a throwaway WebGL context) is decided here, before the first render and
// before anything of the book is fetched, so the reader is laid out once, as it will stay; nothing waits for a file.
if (newReader && book3dOn()) {
  if (isEink || (!book3dForced() && !drawsWell())) book3dGivesUp()
  else {
    document.documentElement.dataset.book3d = ''
    if (!book3dForced()) void askBook3dSwitch() // the stage alone waits for it, in book3dStart
    // Missing after a release, it may also come as nothing (staleChunkRecovery.ts): the reader goes on without, and is not loaded again.
    const without = () => { countHandledFailure(); book3dGivesUp() }
    void import('./lab/newReader/book3d/book3dStart').then(file => { if (!file) without() }, without)
  }
} else if (newReader && !isEink && book3dRemoteOff()) void askBook3dSwitch() // switched off for everyone: is it back on?
// The head script marks <html> before the first paint; the native app has no head script.
if (newReader) document.documentElement.setAttribute('data-new-reader', '1')
// Its face (newReaderSeam.ts), requested at once and awaited before the first render, so today's face never paints first.
const newReaderCoreReady = newReader ? loadNewReaderCore() : null
// Read now, before the auth client can drop a lapsed session: Add a book tags
// files with the account even when its sign-in has lapsed.
// Signed out, the one PDF this browser keeps without an account (guestPdf.ts) is the guest's; any other book needs the account.
const userBookOwner = userBookHex ? (readCachedSupabaseUser()?.id ?? (guestPdfHex() === userBookHex ? GUEST_OWNER : null)) : null
// The margin preview (/reader?book=<id>&margin=1, or this device's opt-in): a registered
// book in the margin reader instead of the book reader; loaded only on that page.
const MarginPreview = React.lazy(() => import('./lab/marginPreview/MarginPreview').then(module => ({ default: module.MarginPreview })))
// The PDF status and original-page styles are needed only on a private book route.
const UserBookReader = React.lazy(async () => {
  const [module] = await Promise.all([
    import('./lab/userBook/UserBookReader'),
    newReader && document.documentElement.dataset.newReader === '1' ? import('./lab/newReader/editions/pdf.lazy.css') : null,
  ])
  return { default: module.UserBookReader }
})
// The offline worker installs once the first page is up and the page is idle (registerReaderOffline.ts).
if (Root === LabApp) void registerReaderOfflineAfterFirstPage(isCapacitor)
if (pathname === '/reader') {
  startReaderLoadTrace()
  warmLibraryPreview()
  warmAccountCards()
}

// The reader's surface (phone or desktop), as Tinct's books are decided below: an own book's phone reader or margin frame.
const phoneSurface = () => isLabPhoneSurface(labPhoneSurfaceInput(labLayoutOverride(pathname, window.location.search)))
/**
 * The reader inside the margin reader's frame (an own book's or a Tinct book's, MarginPreview.tsx): a navigation
 * the frame made itself (a link, the switcher) that should have gone through the top window. It goes there now,
 * before anything is drawn or kept here, so the reader is never mounted twice.
 */
function framedByMarginHost(): boolean {
  try { return window.parent !== window && Boolean((window.parent as Window).TinctMarginPreview) } catch { return false }
}

function sessionStorageOrNull(): Storage | null {
  try { return window.sessionStorage } catch { return null }
}

async function render(marginPhone = false) {
  const failed = newReaderCoreReady && !await newReaderCoreReady
  const root = ReactDOM.createRoot(document.getElementById('root')!)
  const enter = (newReader: boolean) => root.render(
    <React.StrictMode>
      {userBookHex ? <React.Suspense fallback={null}><UserBookReader hex={userBookHex} owner={userBookOwner} phone={phoneSurface()} sharedReader={sharedReader} newReader={newReader} /></React.Suspense> : isAdmin ? <React.Suspense fallback={null}><AdminApp /></React.Suspense> : FREE_MODE && newReader ? <LabApp sharedReader newReader marginPhone={phoneSurface()} authToken={null} /> : FREE_MODE ? <LabApp sharedReader marginPhone={phoneSurface()} authToken={null} /> : sharedReader ? <LabApp sharedReader newReader={newReader} marginPhone={phoneSurface()} /> :<LabApp marginPhone={marginPhone || undefined} />}
    </React.StrictMode>,
  )
  if (!failed) return enter(newReader)
  if (book3dOn()) book3dGivesUp() // its table is not to lie over what is said here
  // No reader has mounted or consumed the library handoff. Retry the same
  // address, or use the standard reader for this document only.
  const opening = window as Window & { __tinctOpening?: { abort(): void }; __tinctOpeningAbortWanted?: boolean }
  opening.__tinctOpeningAbortWanted = true
  opening.__tinctOpening?.abort()
  root.render(<div className="lab" data-testid="nr-loading">
    <ReaderLoadRecovery core onContinue={() => {
      document.documentElement.removeAttribute('data-new-reader')
      enter(false)
    }} />
  </div>)
}

// Saved places and highlights written against text a structural edition
// release has since replaced move before the reader first reads them. Only a
// reader holding such data waits, and never for more than a few seconds.
async function begin() {
  if (nativeDestination) { pageLocation().replace(nativeDestination); return }
  if (pathname === '/reader' && framedByMarginHost()) { window.top!.location.replace(window.location.href); return }
  if (isCapacitor) await initializeNativeBooks()
  // The waits below are independent, so they start together, each with its own bound, and are read in the order
  // they decide: one after another they added up (up to 1.5 s + 4 s + 4 s before the first render, 10 Dec 2026).
  const libraryReader = Root === LabApp && !userBookHex
  // Free reading mode (lab/freeMode/freeMode.ts) is the shared reader as a guest, never the margin preview.
  const sharedEntry = (sharedReader || FREE_MODE) && libraryReader
  // /reader with no book: an own PDF/EPUB read later than the registered book
  // opens instead, decided before anything paints. Desktop asks this device and
  // the account (lab/continueLatest.ts); phones and the native app ask only this
  // device, and a newer place from another device is offered once the reader is
  // open (lab/phoneOwnStart.ts; Anders, 30 Dec 2026).
  const latestSearch = sharedReader ? sharedReaderContinueSearch(window.location.search) : window.location.search
  const latestWait = libraryReader && !(newReader && hasOpeningEntry()) && !linkCutShort()
    ? (isCapacitor || phoneSurface()
      ? phoneOwnStartDestination({ pathname, search: latestSearch })
      : continueLatestDestination({ pathname, search: latestSearch })).catch(() => null)
    : null
  // Books readers added (pd-…) are registered before the reader reads the registry; bounded wait.
  const publicBooksWait = libraryReader ? preparePublicBooksForReader() : null
  publicBooksWait?.catch(() => { /* read below, where a failure still ends in the reader's error flow */ })
  // The shared reader's stored-data migrations, bounded (they are read only on that path, as before).
  const sharedMigrations = sharedEntry ? storedContentMigrations() : null
  const migrationsWait = sharedMigrations ? Promise.race([sharedMigrations, new Promise(resolve => setTimeout(resolve, 4000))]) : null
  if (latestWait) {
    const latest = await latestWait
    if (latest) { pageLocation().replace(sharedReader ? sharedReaderDestination(latest) : latest); return }
  }
  // `/reader` naming no book resumes the book read last; one the reader has taken off My shelf since is not continued:
  // the library opens, and the book opened from there starts as a new book (lab/removedLastBook.ts).
  if (libraryReader && !FREE_MODE && pathname === '/reader' && !linkCutShort() && !hasOpeningEntry()
    && readerNamesNoBookToOpen(window.location.search, sessionStorageOrNull(), READER_HANDOFF_KEY) && lastBookTakenOffShelf()) {
    pageLocation().replace(sharedReader ? '/library?sharedReader=1' : '/library')
    return
  }
  if (publicBooksWait) {
    const missing = await publicBooksWait
    // The hand-off opens a book that could not be registered: the library shows that book
    // (its ?book= link) rather than the reader silently opening another one.
    if (missing) {
      try { sessionStorage.removeItem(READER_HANDOFF_KEY) } catch { /* the library still opens */ }
      pageLocation().replace(`/library?book=${encodeURIComponent(missing)}${newReader ? '&sharedReader=1' : ''}`)
      return
    }
  }
  // Decided once the added books are registered. On a desktop the book reader is not mounted; the
  // margin view keeps the place, highlights and notes through the book reader's stores (MarginPreviewSync),
  // so the stored-data migrations run first, as they do for the book reader. On a phone the preview is
  // the book reader itself with the new bar, cards and pills (marginPreviewMount.ts).
  // The private shared-reader entry must bypass the old preview before it can
  // consume a handoff, store a sticky margin preference or rewrite a deep link.
  // LabApp still owns the same layout and position writer in this first slice.
  if (sharedEntry) {
    if (migrationsWait) await migrationsWait
    await render()
    return
  }
  const phone = phoneSurface()
  const preview = pathname === '/reader' && !userBookHex ? marginPreviewMountForPage(id => isMarginPreviewBook(getBook(id)), phone) : null
  // The margin view's frame and code start now, not after the migrations and MarginPreview's chunk (the first
  // chapter first, 22 Oct 2026): the frame only asks this page for the book once MarginPreview is there.
  const frame = preview?.mount === 'frame' && preview.bookId ? startMarginPreviewFrame(preview.bookId) : null
  if (frame) void import('./lab/marginPreview/MarginPreview').catch(() => {})
  const contentMigrations = Root === LabApp ? storedContentMigrations() : null
  if (contentMigrations) await Promise.race([contentMigrations, new Promise(resolve => setTimeout(resolve, 4000))])
  if (preview?.mount === 'frame' && preview.bookId) {
    const previewBookId = preview.bookId
    ReactDOM.createRoot(document.getElementById('root')!).render(<React.Suspense fallback={null}><MarginPreview bookId={previewBookId} frame={frame} /></React.Suspense>)
    return
  }
  await render(preview?.mount === 'phone')
}
void begin().catch(() => {
  // Render the ordinary reader error/retry flow; never clear its saved data.
  render()
})

