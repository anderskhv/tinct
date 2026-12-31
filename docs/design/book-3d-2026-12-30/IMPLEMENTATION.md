# Shipping the 3D reader

31 Dec 2026, round 12 and three outside reviews. Nothing here is merged or deployed. The code is two patches, `title-page.patch` and then `production-reader-3d.patch`, against main at `8a0da31b81` (#1268); the pull request text is `PR-BODY.md`.

## Start here
Anders approved the design on 31 Dec 2026 and asked for it to be implemented. Approved: the look, menu style 1, cards way 1, the three.js dependency, and preparing the release. **The merge and "on for everyone" are his to say.**

1. **`title-page.patch` first, as its own small pull request.** The edition list on the Bible's title page can be pressed, has full names, and gives the arrow keys back. It is a repair of today's reader and reaches everyone, so it must not go with 3D or be lost when 3D is rolled back.
2. **`production-reader-3d.patch` on top of it, switched off.** `git apply --index`, then merge current main. Do not redraw, retime or simplify: every number in `book3d/` was settled with Anders over twelve rounds.
3. **Trial on tinct.app with `?book3d=1`:** a real iPad and Mac Safari, `CHECK-ON-DEVICES.md`. No code.
4. **Connect the real library** (below), still switched off, in a pull request of its own after the trial.
5. **The remote off switch, tested, then on for everyone**, as two releases.

The reference is the try page, https://claude.ai/artifact/2DbempvJoVzaUVB9YN4MCg (private to Anders), and the pictures in this folder. If something looks different in the app, the try page is right.

### Connecting the library
On the try page the 3D book itself is what lifts off the shelf; no flat cover flies. In the app the library still flies its own flat book and the 3D book then stands open.

**The app is not the try page here.** On the try page shelf and reader are one document. In the app they are two, and there are two ways in:

- **Framed** (desktop, and an iPad lying flat): `library_2/reader-frame.js` puts `/reader` in an iframe over the library. The library cannot mark the reader's `<html>` before that exists, and an event sent in the frame is not heard in the library's window.
- **A page of its own** (elsewhere, a shared link, a reload, `?openingFrame=0`, or a frame that did not come within 8 s).

In both the library leaves a record in `sessionStorage['tinct:opening']`, and **the reader's own head script, `opening/openingRun.ts`, draws the flight in the reader's document**. That script is the one to hand over to the 3D book.

| Step | Who | What |
|---|---|---|
| 0 | `library_2/app.js`, on the press | where 3D will probably run (switch on, not phone, not e-ink, 3D stood here before), leaves out its own leather-book flight and leaves the record with the cover's `rect` |
| 1 | `openingRun.ts`, at once | the same test, and WebGL 2. If not: today's flight, unchanged |
| 2 | same | draws frame 0 (the cover where it stood) and starts no flight. Sets `data-book3d-arrive="now"` on its own `<html>` and `window.nrBook3dArrival = { bookId, rect }`; `rect` is the cover's box in this window, `null` for a scroll |
| 3 | `reader-frame.js` | shows the frame as soon as frame 0 is drawn. Its `arrived` now asks for `.flybook` or a ready reader and would keep the frame unseen (`opacity: .001`): add this case |
| 4 | 3D book | reads the arrival when its file is there, draws itself exactly at `rect`, sends `nr-book3d-lies` on the reader's window |
| 5 | `openingRun.ts` | fades its cover over .24 s. For a scroll there is no `nr-book3d-lies`: fade once `.lab[data-nr-b3]` is there |
| 6 | 3D book | comes in, opens, and rests on the title page or the reader's page |

- **3D may still fail after the press.** It then sends `nr-book3d-gone` on the reader's window and takes `data-book3d` off `<html>`: fade at once, the flat reader is there.
- **Nobody waits for ever.** The 3D book opens where it lies if nothing was said three seconds after its file came. `openingRun.ts` needs its own limit: neither `lies` nor `gone` after 4 s (`OPENING_GIVE_UP_MS`): fade anyway.
- A page that holds the reader ready behind its shelf, as the try page does, sets `data-book3d-arrive` without a value and sends the event `nr-book3d-arrive`; then there is no limit.
- With 3D on and none of this connected, the flat cover flies and the 3D book then opens by itself: expect a cut between them during the trial.
- `openingRun.ts` writes no place and no preference; keep it so.
- The shelf cover should be the cover as the 3D book draws it (leather, gold frame), or the hand-over shows a change of picture.
- There is no sound in the opening, on either side.
- To test: framed, a page of its own, a reload, a shared link; Book and Scroll; each with 3D working, and with `attach-*.js` slow and blocked.

## In one line
Release it switched off, try it on tinct.app with `?book3d=1`, then switch it on for everyone in a second, separate release.

Off first because the production checks open the ordinary reader: with 3D off they cannot fail because of it. On by default, about ten existing checks describe the flat book and must be pointed at it first.

## What Anders decides
1. ~~The new dependency, three.js.~~ Approved 31 Dec 2026; loaded only with the switch on.
2. The merge, which is also the deploy.
3. Before "on for everyone": a small remote off switch.

## From "go" to live
R7, which raises the daily listening allowance behind the last rollback, and R8 are live and already merged into this code.

**No rollbacks: rehearse on staging.** [#1265](https://github.com/anderskhv/tinct/pull/1265) runs every production check on a copy of Tinct and passed all seven groups in its first full run (31 Dec, 22 minutes). With it, a failed check means a stopped release, not a rollback. #1265 is on main now.

1. **Before the tweaks:** open the pull request as it stands (needs Anders's word), merging main in. Its checks take 42-59 minutes and find what this machine could not: Safari, and about 70 more browser steps. Half of all runs fail the first time, so this is what makes two hours realistic.
2. **The tweaks**, against the try page.
3. **Rerun here:** build and bundle check 1 min, unit tests 6, five browser checks 6. Only `newReader/book3d/` touched: about 7 in all. Exact commands below.
4. **One push.** Its checks: 42-59 minutes (66-105 when runners are busy).
5. **Freeze:** nobody else merges from that push until ours is in. Another merge costs about 45 minutes.
6. **Note the live version** (rollback command below), second review, merge.
7. **Staging rehearsal** about 22 minutes (once #1265 is live), **deploy** 4-5, **production checks** 10-12. All of them open the reader with 3D off.
8. Anders opens `https://tinct.app/reader?book3d=1`, on the laptop and the iPad (`CHECK-ON-DEVICES.md`).

From the push in step 4 to live: about 60 minutes at best, 75-90 as a rule; 85-115 with the staging rehearsal. With the 13 minutes of checks here first, two hours holds only if the pull request was green before the tweaks and the push passes the first time.

### Rerun after the tweaks, from `app/`
```
CI=true npm run build && npm run verify-bundle
npm test
node scripts/reader-states/serve.mjs --port 3230 &
node scripts/check-new-reader-off.mjs
node scripts/check-new-reader-panels.mjs
TINCT_PHONE_CHROMIUM=1 node scripts/check-new-reader-audio.mjs
node scripts/check-new-reader-s1.mjs
node ../docs/design/reader-redesign/build/compare/compare.cjs --base http://127.0.0.1:3230/reader --pictures-report-only --slice S2 --out artifacts/new-reader/S2
```
Also, by file: `LabPassage`, highlights, notes: marking, margin-feedback. `NrHeader`, `core/styles.css`: chat-dock, omarchy. `NrLeafTurn`: soft-leaf. `main.tsx`: opening.

### Off and rollback, from `app/`
- One device: open `/reader?book3d=0`.
- Everyone: before the release, `node scripts/release-tools.cjs current-version`; then `npm run rollback -- <that id>`. About a minute and a half.
- **Then revert the merge on main.** The next merge deploys by itself and would bring it back.
- Open tabs keep the code they loaded until they are loaded again. A device that once used `?book3d=1` gets 3D back with the next release that has it.
- `current-version` prints `version_id=…`: give the rollback only what follows the `=`.
- Rehearsed here: the reader keeps its page, and the saved 3D settings do nothing in the old version.

## Extras: more than a new look
All approved with the design.

| Extra | Where |
|---|---|
| Table, light, where the light comes from | Aa, `NrBook3dRows.tsx` |
| Book tilt, both ways; pinch zooms the book | Aa Advanced, `attach.ts` `hands()` |
| A click at the page's edge turns it | `attach.ts` `edges()`, `edgeAt` |
| Double click selects the paragraph, triple the chapter; Define waits 260 ms for it | `LabPassage.tsx`, two lines under `book3dOn()` |
| The bar and progress line show only when the pointer is near | `book3d.css` |

## Later: a reading plan on the left of the table
Not built. Example: today is Genesis 1-3, then Psalm 46, and you see where you are.

- It mirrors chat: a glass sheet, 268 px wide, 14 px from the left edge, top 56, bottom 11.
- The book already moves over for chat, in Book and Scroll: the 3D page follows `--nr-book-x` and `--nr-book-w`, whatever sets them. A left dock sets the same two values from the other side.
- To decide then: which one gives way when chat is open too and the window is narrow.
- Phone and narrow iPad: a sheet from the plan's own button, not a column.

## Other open pull requests
[#1183](https://github.com/anderskhv/tinct/pull/1183) and [#1184](https://github.com/anderskhv/tinct/pull/1184) already conflict with main and touch the same reader area: after this.

## The three outside reviews
Neon, Astra (GPT-6.3) and Claude Fable 5.2, all on `b7e0c87df7`. What held up is fixed here, unless the last table says otherwise.

| Finding | By | Now |
|---|---|---|
| The early table could stay over a PDF, an error or a page without the reader | all | seen only while the reader is waited for; an error ends the wait; a reader's own book does not wait |
| A final note box left open could delete or overwrite a newer note from another device | Astra | a box only looked at follows the saved note and saves nothing; where both were written both are kept (`opening/keptNote.ts`) |
| The final note was lost on a reload while writing | all | kept with every letter, one step to undo; at most 4,000 characters, as other notes |
| Pictures, equations and tables were blank after the first page | Astra | printed, with their ground, and again when a picture comes in late; formulas light at night |
| A missing `book3dStart` file reloaded the reader | Astra, Fable | the flat reader, no reload |
| The bar stayed unseen when 3D failed while the book opened | Neon, Astra | cleared with the rest |
| A single-page layout could keep a frozen picture | Astra | it is the flat reader's; a page is measured before anything is held still, and every still is let go with the stage |
| Graphics lost during a turn cut the clean-up short | Astra, Fable | let go whole; what waited for a movement is told |
| Four context losses in a tab's life ended 3D | Neon, Fable | four within a minute |
| Canvases kept their room after use | Neon, Astra | given back at once; on touch 6 backs of pages are kept, not 12 |
| Narrow windows of a 3D device got 3D's audio controls and clicks | Astra, Fable | `book3dUp()`: only while the 3D book is on the screen |
| Reduce Motion ignored for the title page and The End | all | they change at once; the setting is followed while reading |
| A word's definition could open after the page had turned | Fable | a key, a press or a swipe takes it back |
| Listeners that hold up scrolling stayed on in Scroll | Fable | there only while the book stands |
| A mark could be missing from one of two pages waiting for it | Fable | every page that asked is told |
| Two small 3D files were downloaded for everyone; the exclusion hung on file names | all | none; `verify-bundle.cjs` reads what is really fetched ahead and refuses any 3D code in it |
| The library plan did not fit the app; a missed event held the book shut | all | rewritten above; `window.nrBook3dArrival`, a limit, and `nr-book3d-gone` |
| Another book's title page could show through | Neon | let go with its book |

**Left open, on purpose**

| What | Why |
|---|---|
| Memory on a real iPad | only a device can tell. If it is short: 3 pages instead of 5, backs at 600 px, scale at most 1.5, no antialias |
| A margin note written while the book is tilted may sit a few pixels off elsewhere (Fable, suspected) | not reproduced; step 13 of the device check |
| The phone's note card in today's reader compares with the live note as the final note did (`closePhoneCard`, `LabApp.tsx`) | in production already, not 3D: its own repair |
| The remote off switch, and one log line saying why 3D gave up | before "on for everyone" |
| `window.__book3d`, and splitting `attach.ts` | the try page and the checks use the first; the second with the library work |

## What was tested
**After the reviews, with main at #1268:** build and bundle check pass; unit tests 11,852 passed, 0 failed; phone unchanged. Looked at in Chromium: openings, turns and switches frame by frame, both books, dark, Scroll, Compare, cards on either page and with follow-ups. After the reviews, in the built app itself (`dist`, `?book3d=1`): a book that cannot load, a blocked 3D file, a picture in light and dark, graphics lost in a turn, an upright iPad with one page, a 700 px window, a first opening in Scroll. **Release checks rerun on this code with 3D off, in Chromium:** off, s1, panels, marking, margin-feedback, audio, opening: pass. The others in the table below have not been rerun since round 7.

"Final code" is main with R8, plus ours. All browser checks ran in Chromium only.

| Area | Result |
|---|---|
| Before the review: unit tests | 11,833 passed, 0 failed |
| Final code: build, bundle check | pass |
| Final code, release checks with 3D off: s1, off, panels, marking, chat-dock, margin-feedback, soft-leaf, audio, opening, Bible opening, Danish edition, picture comparison S2 | pass |
| Final code: page order over seven kinds of turning | no wrong page |
| Before R7 and R8: omarchy, panel-shell, touch, comparison S1, S3, S4, and 30 further steps | pass |
| Before R7 and R8: header, ribbon, panels, cards with 3D off, 141 frames | identical to main |
| With R7: every control in Book and Scroll, 3D on against off | same, plus the light slider |
| desktop-book | 2 of 95 fail, the same 2 on plain main |
| turn-words, phone-front, opening-cover, ipad-opening, phone-opening | fail on plain main here too: no evidence about CI |
| **Failed once, cause not found:** opening-frames (1 of 11 runs; main 1 of 11, another line), empty-pages (1 of 7; main 0 of 7) | if either turns red in CI, look at its timing first |
| Windows from 900 x 560 to 2560 x 1440, five iPads | works; twelve faults fixed |
| Phones, split view | pixel-identical to today's reader |
| 3D fails, is lost, or its files are missing | the flat reader, same place |
| **Never tested** | Safari, real iPads, real graphics speed, slow networks, a real deploy |

### Load, measured before R7 and R8
| | Main | Ours |
|---|---|---|
| Before ready, 3D off | 1,006.9 KB gzip | +1.2 KB |
| 3D code downloaded while off | 0 | 0 (was 156 KB; two small files, 7 KB, until the review) |
| Extra before ready (limit 120 KB, report only) | 120.1 | 120.4 |
| Ready against the old reader (limit x1.10, report only) | x1.271 | x1.302 |

The last two are over on main already and do not block. With 3D on, its 152 KB is fetched when the reader is ready.

## Known
- **Ours, left in:** two opposite turns within about half a second, on a machine drawing about five frames a second, can turn a leaf from a page to that same page. It ends on the right page.
- **Upright iPad in Scroll, in today's reader:** Chat opens off the right edge. Own task.
- **A reload just after a new version arrived sometimes hung** in local rehearsals, main against main too. Cause unknown, not seen on tinct.app. It may matter for every release. Own task.
- Aa pressed while "Reading now" is open seems to do nothing, in today's reader too.

## Before "on for everyone"
1. The remote off switch. Fable's way: an attribute the Worker writes into the `/reader` page it already serves, read before the 3D file is fetched, and asked again when a tab comes back into view. No deploy to flip it. It must win over the address and the saved setting. Proposed, not built.
2. Point about ten existing checks at the flat book, and add checks of the 3D one.
3. A week of real use on Safari and iPads.
