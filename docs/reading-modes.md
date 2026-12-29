# Reading modes

The shared names for how Tinct lays out a book, and where each reader feature stands in each mode. Built on
29 Dec 2026 from the code on `main` (`app/src/lab/`, `app/src/lab/newReader/`, `app/public/lab/`), not from memory.
Line numbers are for `main` at that date. "Book" in this page always means the mode, not a book in the library.

Use it whenever a change touches the reader: say which modes it reaches, and check the table below so no mode falls
behind. That has happened before: the phone Contents pills, the AI settings and a keyboard fix never reached the new
reader.

## 1. The terms

**Reading modes** describe how the text is laid out.

| Mode | What the reader sees |
|---|---|
| **Book** | The two-page spread: a book you turn page by page. An iPad held upright is a special case: one page at a time (see §2 for what the code does today). |
| **Scroll** | Continuous text with a notes column beside it (the "margin reader"). |
| **Mobile** | One page at a time on a phone, turned by swiping. |
| **E-ink** | Book or Mobile drawn for an e-ink screen: no motion, greys only, controlled refresh. **Coming soon.** What exists today is in §1.1. |

**Compare is a view, not a mode.** It puts two editions side by side, drawn as a Book spread with one edition on each
page. It is offered where Book is (desktop and an iPad held flat), never on a phone.

**Touchpoints** are where Tinct runs: the website, the Android app, the iOS app, Omarchy, and later Mac and Windows.
They all run the same reader. An app adds only native parts.

| Touchpoint | In the repo today |
|---|---|
| Website | `app/` (the reader at `/reader`, the library at `/library`) |
| Android app | Capacitor shell in `app/android/`; native parts include the e-reader detection in `MainActivity.java:78-95` |
| iOS app | Nothing in the repo yet (no `app/ios/`). iPhone and iPad use the website. |
| Omarchy | `app/public/omarchy/` (installer, bridge, experience page); check: `check-omarchy.mjs` |
| Mac, Windows | Later |

**Devices only pick a mode.** Desktop gets Book or Scroll. Tablet gets Book. Phone gets Mobile. E-reader gets E-ink.
§2 shows where the code differs from this today.

### 1.1 E-ink today

What exists:
- **The switch.** `html[data-eink="true"]`, set by `app/public/lab/display-profile.js:2-18`. It turns on from `?eink=1`
  or a stored choice (`tinct:display-profile`). With no stored choice it is on by default when the user agent carries
  `TinctEink/`, which the Android app adds on a known e-reader: Onyx/Boox, PocketBook, Kobo, Tolino, Bigme, Meebook,
  Boyue, Likebook, Ratta, inkBook, MobiScribe (`MainActivity.java:78-83, 92-95`).
- **The look.** It is global (`app/public/lab/display-profile.css:2-13`): white paper, black ink, every animation and
  transition off, no shadows, images in greyscale. The new reader adds its own `data-eink` rules in about 30 files,
  for example `newReader/realism/styles.css` (64 rules), `realism/paper.lazy.css` (33) and `delight/scrollMode.css`
  (15). Design rule 3.1b draws the book as lines only.
- **No motion in the new reader.** Leaf turn `core/NrLeafTurn.tsx:99`, phone slide `audio/NrPageSlide.tsx:79`, book
  reveal `core/revealBook.ts:4`, the flight from the shelf `delight/flyController.ts:48` and
  `public/lab/library_2/app.js:832-835`, the finish screen `opening/finishMotion.ts:13`, the audio waiting ring
  `audio/styles.css` (`[data-eink="true"] .nr-ribbon-play.is-waiting::before { animation: none }`).
- **In Aa.** An "E-ink" theme button (`newReader/panels/NrSettings.tsx:178-181`). It only shows if e-ink was already on
  when the panel opened (`einkOffered`, line 112), so a reader on an ordinary screen cannot find it.

What is only designed:
- **Controlled refresh** (a full-screen flash every few turns to clear ghosting). No code for it, in the web app or in
  the Android app.
- **E-ink as its own mode.** Today it is a theme over whatever layout the device gets, Scroll included. The design
  only defines it over Book and Mobile.

## 2. Which device gets which mode

The decision is made in `app/src/lab/labDesktopLayout.ts` (device class and default layout), `app/src/lab/labChrome.ts`
(phone surface and breakpoints) and `newReader/editions/edges/pane.ts` (one page or a scaled spread on a tablet).
`LabApp.tsx:10253-10255` puts the result together as `nrLayout`.

| Device and window | Default mode | Rule in the code |
|---|---|---|
| Computer, window 940 px wide or more, library book or own EPUB | **Book** | `labDesktopLayout.ts:107-113` (`defaultDesktopReaderLayout`) |
| Computer, any width, pasted article or own PDF | **Scroll** (a PDF opens on its original pages) | `labDesktopLayout.ts:109` |
| Computer, window under 940 px wide | **Mobile** | `labChrome.ts:181-186` and `NR_SPREAD_MIN_WIDTH = 940` (`labChrome.ts:243`). Any window 430 px wide or less is Mobile too (`labChrome.ts:166`). |
| Phone held upright | **Mobile** | `labDesktopLayout.ts:67-71, 76`; `labChrome.ts:163` |
| Phone held sideways, window 740 px wide or more | **Scroll**, no top bar until you scroll up (`nrLayout` `'sideways'`) | `labDesktopLayout.ts:119-135` (`readsMarginOnHandheld`); `NrHeader.tsx:102-105` |
| Phone held sideways, window under 740 px | **Mobile** | `labDesktopLayout.ts:119, 133` |
| iPad held flat (landscape) | **Book**, the spread scaled to the screen (pane `flat`) | `labDesktopLayout.ts:110`; `pane.ts:37` |
| Unfolded iPhone held sideways (951×585 window) | **Book**, treated as an iPad held flat | `labChrome.ts:124-128`; `labDesktopLayout.ts:75` |
| iPad held upright, 740 px wide or more | **Scroll**, with wider text (`marginRoom: 'tablet-portrait'`) | `labDesktopLayout.ts:130-140`; Anders, 25 Dec 2026 |
| Other tablet (Android) | Book when the window is 900 px or wider in landscape; otherwise Mobile | `labChrome.ts:111` (`LAB_PHONE_QUERY`); `pane.ts:26-31` |
| Known e-reader in the Android app | E-ink look over the mode its window gets | §1.1 |

**The iPad upright rule today.** The approved term says an iPad upright is Book shown one page at a time. The code
says otherwise:
- **Default:** Scroll, per Anders's ruling of 25 Dec 2026 (`labDesktopLayout.ts:121-129`; design rule 4.5).
- **One page at a time:** the code has it, as the `tall` pane: `pane.ts:5, 37, 44-46` and `LabApp.tsx:1492-1496`. It is
  only drawn when the window is not on the phone surface.
- **Choosing Book on an upright iPad:** the iPad stops reading Scroll (`readsMarginOnHandheld` returns false). But
  `LAB_PHONE_QUERY` (`labChrome.ts:111`) puts every portrait window up to 1024 px wide on the phone surface. Reading the
  code, the iPad would then get **Mobile**, not the one-page Book. **Unverified.** No check opens a real iPad upright
  with Book chosen. `check-new-reader-place-s7b.mjs:63` tests the `tall` pane at 1024×1366 on the state page only.

**How a reader switches**
- **Computer and iPad flat:** Aa → Layout → Book / Scroll / Compare (`NrSettings.tsx:148-166`, Book first). The choice
  is stored per book on that device in `tinct:reader-desktop-layout` (`labDesktopLayout.ts:6, 16-29`). A stored
  choice always beats the default (`labDesktopLayout.ts:145-165`).
- **A link:** `?view=book`, `?view=scroll` or `?view=compare`. The old ids `two-page` and `margin` work too
  (`labDesktopLayout.ts:8-13`).
- **Phone:** there is no Layout row (`NrSettings.tsx:148`, `!phone`). The reader turns the phone sideways to get
  Scroll.
- **Resizing or turning a device:** moves the reader between modes at the same word (`LabApp.tsx:3394-3433`;
  `marginReaderFirstLine` in `labDesktopLayout.ts:186`). A narrow window hides Compare and brings it back when the
  window is wide again (`LabApp.tsx:956-957`).
- **E-ink:** `?eink=1` or `?eink=0`, or the Aa theme button, which only shows when e-ink is already on (§1.1).
- **For QA only:** `?layout=phone` or `?layout=desktop` forces the surface (`labRoute.ts:73-81`).
- **The new reader itself:** on by default (`newReader/newReaderFlag.ts`). `?newReader=0` returns to the old reader.

## 3. Code names and the mode each one is

Anders's mapping is `margin` = Scroll, `two-page` = Book, `sideways` = Mobile/tablet. The code agrees on the first
two. **`sideways` does not match:** it is Scroll on a phone held sideways.

| Code name | Where | What it is | Mode |
|---|---|---|---|
| `two-page` | `labDesktopLayout.ts:5` (stored layout id) | The spread | **Book** |
| `spread` | `newReader/core/seam.ts:12` (`NrLayout`); `LabApp.tsx:10255` | The new reader drawing the spread. Includes the iPad's `flat` pane and the `tall` one-page pane. | **Book** |
| `margin` | `labDesktopLayout.ts:5`; `seam.ts:12` | The margin reader (`ContinuousReader` / `BookScrollReader`) on a computer or an upright iPad | **Scroll** |
| `sideways` | `seam.ts:12`; `LabApp.tsx:10254` | The margin reader on a **phone held sideways**: no top bar, bare notes column (`LabApp.tsx:13338-13340`), cards in the column (`ai/seam.ts:19-21`) | **Scroll** (not Mobile; question 1) |
| `phone` | `seam.ts:12`; `LabApp.tsx:10253` (`showPhoneChrome`); `labRoute.ts:71` | The phone surface: one page, swipe, phone top bar and sheets | **Mobile** |
| `compare` | `labDesktopLayout.ts:5`; `seam.ts:12` | Two editions side by side, drawn as a spread | Not a mode: a **view** over Book |
| `desktop` | `labRoute.ts:71` (`?layout=desktop`); `labChrome.ts:24` (`LabSurface`); `ReaderDeviceClass` (`labDesktopLayout.ts:60`) | A surface or a device class. Not a layout: on the desktop surface the mode is Book or Scroll. | Not a mode |
| `pages-only` | `userBook/pdfEditions.ts:43` (`PdfLayoutDefault`) | A scanned PDF that has its original pages and no Tinct text. It is content, not layout, and reads in Scroll. | Not a mode |
| `verse` | `labPrefs.ts:120` (`shakespeareLayout`); `NrSettings.tsx:224-228`; `LabApp.tsx:11519` | A play's lines set as verse rather than flowing text. A text setting, offered in every mode. | Not a mode |
| `string` | `spreadRetreat.ts:74` | Not a layout. It is a `typeof … === 'string'` check on the cache key of a spread crossing (`spreadRetreat.ts:13`). | Not a mode |
| `marginPhone` | `LabApp.tsx:831` | The phone reader with its cards and notebook. It is **Mobile**, despite the name. | **Mobile** |
| pane `tall` / `flat` | `pane.ts:19` | One tall page on an upright tablet, or the spread scaled to a flat tablet | **Book** |
| `focus` / `margin` (Add a book) | `public/lab/addbook/` (`margin-check.mjs`) | The old PDF viewer's own Aa choice | Old surface, outside these modes |

## 4. Feature table

The cell values:
- **works:** a check or the code shows it working in that mode. "(code)" means the code path is shared and not gated,
  but no automatic check runs it in that mode.
- **missing:** absent in that mode.
- **by design:** different in that mode on purpose.
- **n/a:** does not apply in that mode.
- **unverified:** the code does not settle it.

The E-ink column is E-ink drawn over Book or Mobile.

| Feature | Book | Scroll | Mobile | E-ink |
|---|---|---|---|---|
| **Opening** (shelf to book) | works: leather flight onto the title page; `opening/openingScene.ts`; `check-new-reader-opening.mjs`, `-opening-cover`, `-frame` | works: the book flies to the top of the sheet and unrolls; `opening/scrollFlight.ts`; `check-new-reader-opening.mjs`, `-opening-first` | works: `opening/phoneOpening.ts`; `check-new-reader-phone-opening.mjs`, `-phone-front` | by design: no flight, the page simply loads; `library_2/app.js:835`, `core/revealBook.ts:4`. Unverified in the new reader: `check-eink-browser.mjs` runs the old reader |
| **Contents** (panel, Contents/Notes tabs, search) | works: one `NrContents` for every mode (`LabApp.tsx:13030`; `NrContents.tsx:521-524`); `check-new-reader-panels.mjs` | works: same component | works: full page under the bar (`NrContents.tsx:505`). Chapter pill "1 · Loomings ∨" in the header (`NrHeader.tsx:7`) | unverified |
| **Contents pills** (which pills?) | unverified | unverified | unverified (question 4) | unverified |
| **Chapter turn** | works: turns like any page, the next chapter facing; `check-new-reader-chapter-turn.mjs`, `-chapter-typesetting`, `-turn-back` | works: chapters run on in one scroll; `sharedReader/useBookScrollChapters.ts`; `check-book-scroll-open-place.mjs`, `check-new-reader-scroll-design.mjs` | works: `check-new-reader-phone-turn.mjs`, `-chapter-ahead` | unverified |
| **Page turn and swipe** | works: leaf turn and soft leaf pull (`LabApp.tsx:12673`; rule 5.7c); a swipe on a tablet (rule 4.6); `check-new-reader-soft-leaf.mjs`, `-peel` | n/a: continuous | works: swipe slide, `NrPageSlide` (`LabApp.tsx:12679`); `check-new-reader-phone-turn.mjs`, `-swipe-not-press` | works: turns with no motion; `NrLeafTurn.tsx:99`, `NrPageSlide.tsx:79`; `check-new-reader-soft-leaf.mjs:140` (Book only) |
| **Place saving and restore** | works: `check-new-reader-place.mjs`, `-layout-place` (Book ↔ Scroll), `-opens-in-place` | works: same checks | works: `check-new-reader-place.mjs`, `-shelf-place` | unverified: no check runs e-ink |
| **Highlight** | works: `NrSelectionBar` (desk); `check-new-reader-marking.mjs`, `-drawn-highlighter`, `-spread-crosspage` | works: `check-new-reader-marking.mjs`, `-drawn-highlighter` | works: `NrSelectionBar` (phone) (`LabApp.tsx:13194-13199`); `check-new-reader-touch-selection.mjs`, `-cross-page-highlight` | works on Book: `check-new-reader-drawn-highlighter.mjs:294`. Mobile unverified |
| **Notes, and opening your own note** | works: paper notes and margin numbers (`LabApp.tsx:13254-13270`, `nrPaged`); `check-new-reader-note-once.mjs`, `-note-facing`, `-note-drag` | works: notes column `NrMarginNotes` (`LabApp.tsx:13338`); `check-new-reader-notes-dec24.mjs`, `-note-once` | works: long press on blank paper; `check-new-reader-paper-note.mjs` (P5 opens own note) | unverified |
| **Cards** (Explain, Ask and others) | by design: on the page under the line (`ai/seam.ts:17-22`, `page`); `check-new-reader-card-wait.mjs`, `-cards-notes` | by design: in the column (`column`); `check-new-reader-margin-cards.mjs`, `-sideways-cards`, `-card-scroll` | by design: a bottom sheet (`sheet`); `check-new-reader-card-scroll.mjs` | works: `check-new-reader-card-wait.mjs:620` (`eink=1`) |
| **Define** | works: `check-new-reader-word-card.mjs`, `-define-after-action`, `check-define-occurrence.mjs` | works: same checks | works: a phone card of kind `define` (`LabApp.tsx:13190-13193`); `check-new-reader-define-after-action.mjs` | unverified |
| **Ask / Chat** | works: chat docked beside the spread; page keys still turn the page (`LabApp.tsx:6880`); `check-new-reader-chat-dock.mjs`, `-chat-talk-place` | works: `check-new-reader-chat-talk-place.mjs`, `-ask-margin` | works: `check-new-reader-chat-talk-keys.mjs`, `-phone-keyboard` | unverified |
| **AI settings** | works: panel at the right (`LabApp.tsx:11905-11914`) | works: same | works: drawn as Appearance's sheet (`LabApp.tsx:11906-11909`) | unverified |
| **Summary** (chapter and whole book) | works: links at the chapter head and end (`NrChapterHead.tsx:217-222`); `check-new-reader-book-summary.mjs` | works: same head; `check-new-reader-book-summary.mjs` (also sideways) | works (code): same `NrChapterHead`, card as a sheet | unverified |
| **Primer** | works: `check-new-reader-title-primer.mjs`, `-primer-followup` | works: `check-new-reader-primer-followup.mjs` | works: `check-new-reader-primer-followup.mjs`, `-bible-book-primer`, `-own-book-primer` | unverified |
| **Cast / People** | works: character card and gallery; `check-new-reader-character-gallery.mjs` | works (code): same character card (`LabApp.tsx:13176-13182`) | works: `check-new-reader-character-gallery.mjs` | unverified |
| **Audio playback and its bar** | works: ribbon under the book (`NrRibbon.tsx:161`); `check-new-reader-audio.mjs` | works: ribbon on the paper (`NrRibbon.tsx:162`); `check-new-reader-audio.mjs` | works: `check-new-reader-audio.mjs`, `-audio-wait`, `-play-veil` | unverified: about 6 e-ink rules in `audio/styles.css`, no check |
| **Loading ring** (round Pause after 1 s of silence) | works (code): shared `NrRibbon` | works (code) | works: `check-narration-download-fails.mjs` (390×844) | by design: still ring (`audio/styles.css`) |
| **Chapter announcements** (not on `main`; branch `claude/chapter-announce-dec29`) | not on main. On the branch: `check-chapter-announcement.mjs` (1280×800, Book) | not on main. On the branch: unverified (audio path is layout-free, `useLabListen.ts`) | not on main. On the branch: unverified | not on main |
| **Search** | works: Contents → search (`NrContents.tsx:508-519`); Bible search `NrBibleSearch.tsx` | works: same | works: same; phone search at 16 px | unverified |
| **Settings / Aa** | works: Aa in the top bar (`LabApp.tsx:11669`; `NrHeader.tsx:4`) | works: same | by design: no Aa button; t → Appearance (`NrTMenu.tsx:60`; `NrHeader.tsx:7`). No Layout row (`NrSettings.tsx:148`) | missing: Aa offers E-ink only if e-ink is already on (`NrSettings.tsx:112, 178`) |
| **Theme and dark** | works: `check-new-reader-desktop-book.mjs:516`, `-paper` | works: `check-new-reader-leather.mjs` | works: `check-new-reader-phone-lastline.mjs` | works: `check-new-reader-desktop-book.mjs:516`, `-leather.mjs:59`, `-paper.mjs:447` (Book and Scroll) |
| **Font size** | works (code): `NrSettings.tsx:183-186`; the desktop keeps its own settings (`LabApp.tsx:815-820`) | works (code): same | works (code): the phone keeps its own settings | unverified |
| **Editions** | works: edition panel from the header (`LabApp.tsx:11693`) | works: same | by design: no header edition panel; t → Book settings → Main version (`NrSettings.tsx:396`) | unverified |
| **Compare** | works as Book's view: `check-new-reader-compare-flow.mjs` | n/a: choosing Compare leaves Scroll | by design: none on a phone (`LabApp.tsx:957`; `NrSettings.tsx:269`; rule 4.7) | unverified |
| **Keyboard shortcuts** | works: ← → PageUp/PageDown Space (`LabApp.tsx:6874-6900`); C and T for Chat and Talk (`NrTMenu.tsx:83`); Esc; `check-new-reader-esc.mjs`, `-chat-talk-keys` | works: scroll keys (`sharedReader/readerScrollKeys.ts`); Esc. `check-reader-scroll-keys.mjs` is in **no** workflow | by design: no page keys. Sheets ride above the soft keyboard (`core/nrKeyboardSheet.ts`); `check-new-reader-phone-keyboard.mjs` (Chromium and WebKit) | unverified |
| **Finished / Finis screen** | works: `check-new-reader-finish.mjs` (desktop) | works: `check-new-reader-finish.mjs:102-105` (continuous reader at 1440) | works: `check-new-reader-finish.mjs` (phone) | by design: no motion (`finishMotion.ts:13`) |
| **Share** | works: `NrShareSheet` in desktop format (`LabApp.tsx:13630-13633`) | works (code): same | works: phone format; `check-new-reader-share-sheet.mjs` | unverified |
| **Offline** (save a book) | works (code): Book settings row (`NrSettings.tsx:427-432`) | works (code) | works (code) | unverified |
| **iPad upright** | unverified: the one-page `tall` pane exists (`pane.ts:5`) but may be unreachable on an iPad (§2) | works: the default (`labDesktopLayout.ts:130-140`); `check-new-reader-ipad-opening.mjs` | unverified: an upright iPad with Book chosen probably lands here (`labChrome.ts:111`) | unverified |

## 5. Automatic checks by mode

Most checks run in `.github/workflows/verify.yml`, job `new-reader`, in 8 shards. Each check sets its own window and
`?view=`, `?layout=` or `?eink=`. The mode each one covers is read from those settings.

| Mode | Main checks (shard) |
|---|---|
| Book | `chapter-turn`, `chapter-typesetting`, `empty-pages`, `soft-leaf`, `fullscreen` (4); `desktop-book`, `spread-crosspage`, `page-foot`, `note-facing`, `leather`, `frame` (7); `spread-bible`, `place-s7` (3); `place-s7b` (8, pane); `compare-flow`, `narrow-window` (5); `paper`, `letter-initial`, `title-primer` (1) |
| Scroll | `scroll-design`, `card-scroll`, `sideways-cards` (8); `margin-cards`, `margin-feedback` (4); `margin-bible` (5); `sideways-own-selection` (6); `layout-place`, `default-layouts` (3); `book-scroll-open-place` (`page-layout` job) |
| Mobile | `phone-turn`, `phone-header`, `paper-note`, `share-sheet`, `swipe-not-press` (6); `phone-opening` (5); `phone-front`, `phone-blink` (2); `phone-verse` (4); `phone-lastline`, `phone-round2` (8); `touch`, `touch-selection` (3); `phone-keyboard` (1, and the `phone-webkit` job) |
| Several modes | `place`, `esc`, `drawn-highlighter`, `notes-dec24` (3); `marking`, `finding-place` (8); `audio`, `finish`, `ai-one-request` (6); `card-wait`, `chat-talk-place` (4); `primer-followup`, `define-after-action` (2) |
| iPad | `ipad-opening` (7: flat and upright, WebKit); `frame` (7: flat); `place-s7b` (8: state page only); `contents-jump`, `find-place` (in no workflow) |
| E-ink | `eink-browser.yml` and `android-apk.yml` (`android/check-eink.mjs` imports the same script) run `check-eink-browser.mjs` on the **old reader** (`scripts/lib/oldReader.cjs`). New-reader e-ink is covered only in passing: `desktop-book`, `leather`, `paper`, `card-wait`, `drawn-highlighter`, `soft-leaf` (Book and Scroll), `phone-lastline` (Mobile) |
| Touchpoints | Omarchy: `check-omarchy.mjs` (`omarchy.yml`, `deploy.yml`). Android: `scripts/android/check-*.mjs` (`android-apk.yml`). iOS: none |

The `margin-layout` job (`npm run check:margin`) tests the old Add-a-book PDF viewer (`public/lab/addbook/`), not the
Scroll mode of the new reader.

**Gaps**
1. **E-ink has no check of its own in the new reader.** The e-ink workflow tests the old reader. Place, notes, audio
   and Mobile e-ink are never opened together.
2. **Upright iPad with Book chosen:** no check on a real iPad window. The `tall` pane is only tested on the state page.
3. **Scroll keyboard:** `check-reader-scroll-keys.mjs` is in no workflow.
4. **Loading ring:** checked on Mobile only.
5. **Chapter announcements:** the branch check covers Book only.
6. **Checks in no workflow:** `check-new-reader-contents-jump`, `-find-place`, `-phone-sideways-paper`, `-note-number`
   (sideways), `-rotate-wait`, `-picture-turn`, `-quiz`, `-menu-language`, `-flyleaf`, `-production`, `-s6`.
7. **Font size, offline, share in Scroll, Summary on Mobile:** shared code, no check in that mode.

## 6. Missing and unverified, by how much a reader would notice

1. **Upright iPad with Book chosen** probably shows Mobile, not one page of the book (§2). Every iPad reader who picks
   Book would see it.
2. **E-ink cannot be turned on from Aa** on an ordinary screen (`NrSettings.tsx:112, 178`). It needs `?eink=1` or the
   Android e-reader default.
3. **E-ink is largely unchecked in the new reader:** opening, place, notes, Define, chat, audio, Mobile.
4. **Controlled refresh for e-ink** does not exist yet.
5. **Chapter announcements** are not on `main`. On the branch they are checked in Book only.
6. **Scroll keyboard keys** have no check in CI.
7. **The loading ring** is checked on Mobile only.
8. **Summary and Cast in Scroll and on Mobile, share in Scroll, font size and offline everywhere** work by shared code
   and have no check in that mode.
9. **Which "Contents pills"** were lost: the table cannot say (question 4).

## Questions for Anders

1. **`sideways`** in the code is Scroll on a phone held sideways (`LabApp.tsx:10254`), not Mobile or tablet. Should the
   term follow the code (sideways phone = Scroll), or should a sideways phone become Mobile?
2. **Upright iPad.** The approved term says Book, one page at a time. Your ruling of 25 Dec 2026, which the code
   follows, says Scroll. Which one stands? If Book one-page is wanted when chosen, the phone-surface query
   (`labChrome.ts:111`) has to leave iPads out.
3. **Desktop breakpoint.** The code moves to Mobile below 940 px (`labChrome.ts:243`). Design rule 4.2 still says 1070
   px. Is 940 right, so the rule needs updating?
4. **Contents pills.** Which pills do you mean: the phone header's chapter pill, the Contents/Notes tabs, or the old
   Contents' Primer and Summary pills per chapter? The table can then mark them.
5. **E-ink over Scroll.** Today e-ink also applies to Scroll, for example on a computer. Keep it, or limit E-ink to Book
   and Mobile as the term says?
