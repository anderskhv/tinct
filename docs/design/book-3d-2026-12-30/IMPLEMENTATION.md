# Shipping the 3D reader

31 Dec 2026, round 12 and the first outside review. Nothing here is merged or deployed. The code is `production-reader-3d.patch`, against main at `8a0da31b81` (#1268); the pull request text is `PR-BODY.md`.

## Start here
Anders approved the design on 31 Dec 2026 and asked for it to be implemented. Approved: the look, menu style 1, cards way 1, the three.js dependency, and preparing the release. **The merge and "on for everyone" are his to say.**

1. **Apply the patch as it is.** `git apply --index production-reader-3d.patch` on `8a0da31b81`, then merge current main. Do not redraw, retime or simplify: every number in `book3d/` was settled with him over twelve rounds.
   One change is seen with 3D off too: the edition list on the Bible's title page can be pressed and has full names (README, round 12).
2. **Connect the real library** (below). It is the one piece of the approved design that is not wired: only the try page's shelf has it.
3. **Run the checks** (below), Safari included.
4. **Release it off, then on**, as two releases.

The reference is the try page, https://claude.ai/artifact/2DbempvJoVzaUVB9YN4MCg (private to Anders), and the pictures in this folder. If something looks different in the app, the try page is right.

### Connecting the library
On the try page the 3D book itself is what lifts off the shelf; no flat cover flies. In the app the library still flies its own flat book and the 3D book then stands open.

**The app is not the try page here.** On the try page shelf and reader are one document. In the app the library writes a hand-off record (`tinct:desk-shelf` and the opening record) and *goes* to `/reader`; the reader's own head script (`opening/openingRun.ts`) then draws the shelf's cover where it stood. So `openingRun.ts` is the one that hands over; `library_2/app.js` only has to leave its own flight out. The 3D file is fetched later than that script runs.

| Step | Who | What |
|---|---|---|
| 0 | `library_2/app.js`, on the press | where 3D will run (the same test as step 1), it does not fly its leather book (`leather-book.js`, `delight` in the record) but goes at once, with the cover's `rect` in the record |
| 1 | `openingRun.ts`, at once | decides whether 3D will run here (`book3dOn()`, not phone, not e-ink, WebGL 2). If not: today's flight, unchanged |
| 2 | same | draws frame 0 (the cover at its place on the shelf) and does not start its flight. Sets `data-book3d-arrive="now"` on `<html>` and `window.nrBook3dArrival = { bookId, rect }`; `rect` is the cover's box in this window, `null` for a scroll |
| 3 | 3D book | reads that when its file is there, draws itself exactly at `rect`, sends `nr-book3d-lies` |
| 4 | `openingRun.ts` | fades its overlay over .24 s. For a scroll there is no `nr-book3d-lies`: fade once `.lab[data-nr-b3]` is there |
| 5 | 3D book | comes in, opens, and rests on the title page or the reader's page |

- **Neither side may wait for ever.** The 3D book opens where it lies if nothing was said three seconds after its file came. `openingRun.ts` must have its own limit too: no `nr-book3d-lies` after 4 s (`OPENING_GIVE_UP_MS` is the present one), or `data-book3d` gone from `<html>` (3D gave up): fade anyway.
- A page that holds the reader ready behind its shelf, as the try page does, sets `data-book3d-arrive` without a value and sends the event `nr-book3d-arrive`; then there is no limit.
- `opening/openingRun.ts` writes no place and no preference; keep it so.
- The shelf cover should be the cover as the 3D book draws it (leather, gold frame), or the hand-over shows a change of picture.
- There is no sound in the opening, on either side.
- To test: desktop and iPad, Book and Scroll, 3D on and off, and with `attach-*.js` slow and blocked. A separate pull request, still off by default.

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

## The first outside review (Neon, on b7e0c87df7)
Nine findings, all right, all fixed in this patch. Its reviewer read the code and ran the unit tests; Astra's and Fable's reports are still to come.

| Finding | Now |
|---|---|
| Blocker: the early table could stay over a PDF or a page without the reader | seen only while the reader is waited for; a reader's own book does not wait; the stage is let go |
| The bar stayed unseen and dead when 3D failed while the book opened | cleared with the rest; all 7 of its buttons can be pressed after such a failure |
| The final note was lost on a reload while writing | kept with every letter, one step to undo; the closed book's note too, which had the same fault |
| Canvases kept their room after use | given back at once; on touch 6 backs of pages are kept, not 12 |
| The library plan was written for one document; a missed event held the book shut | rewritten above; the event is not missed, and waited for 3 s at most |
| Four context losses in a tab's life ended 3D | four within a minute |
| The title page and The End turned a leaf with Reduce Motion | they change at once |
| Two small 3D files were downloaded for everyone | none (`book3dStart`, `book3dSettings`; the test reads the names from the code) |
| Another book's title page could show through | let go with its book |

## What was tested
**After the review, with main at #1268:** build and bundle check pass; unit tests 11,849 passed, 0 failed; phone unchanged. Looked at in Chromium: openings, turns and switches frame by frame, both books, dark, Scroll, Compare, cards on either page and with follow-ups. **The release checks in the table below have not been rerun since round 7**, so rerun all of them.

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
1. The remote off switch: one key read by the Worker, asked only when 3D is on. No deploy to flip it. Proposed, not built.
2. Point about ten existing checks at the flat book, and add checks of the 3D one.
3. A week of real use on Safari and iPads.
