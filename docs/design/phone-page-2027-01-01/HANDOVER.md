# Phone page: handover for the Coder

Built, tested and **switched off**. Not to be released until Anders says so for the part in question. The design is settled: take the
patch as it is, and ask before changing how anything looks or behaves.

`phone-page.patch` applies to main at `74c5f4ff21` (release bundle 1 Jan): `git apply --index phone-page.patch`. What it looks like: the
try page "Tinct phone page". Why it is so: `README.md` beside this.

## Two parts, one number
`PHONE_PAGE_OUT` in `app/src/lab/phonePage.ts` says what every phone has.

| | What a reader gets | Needs |
|---|---|---|
| `0` | Today's page. **Ships so.** | |
| `1` | Warm paper, the page that bends, text from the top, one figure at the foot, the pills when asked for, a double tap that takes the paragraph | Anders has used it on his iPhone |
| `2` | and Scroll beside Book in Appearance (Book stays the default) | part 1 live and quiet |

A release of a part is that one number, and nothing else, in its own pull request. The patch itself can go in an ordinary bundle with `0`.

- **On one device:** `/reader?phonePage=1` (or `2`, `0`), kept there. `?phonePage=off` forgets it.
- **Phones only**, by the screen's short side (as the 3D book tells them). An upright iPad and a narrow window keep today's page.

## Back without a release
Once a part is out, a phone asks `/api/reader-switches` after its first page is up. KV key `switch:phone-page` in `RATE_LIMIT`: the value
`held` gives today's page from the reader's next opening, never under their hand; deleting the key lets it out again. Allow a minute or two
for KV. With `0` no phone asks. The 3D book can use the same route with a key of its own; it has none yet.

`npx wrangler kv key put --remote --binding RATE_LIMIT switch:phone-page held` is the command; the release owner runs it. **Try it on
staging before part 1 goes out**: it has only been run against a stand-in.

## Tests this changes
With `0`: none. New: `check-new-reader-phone-page.mjs` (off leaves no trace; each part does as approved; the place holds through Book,
Scroll, a reload and Book again), `phonePage.newReader.test.ts`, `worker.readerSwitches.test.ts`. `verify.yml` has the new step and was
repacked with `ci-shards.mjs --pack 14`, so most of its diff is shard numbers: on a conflict take main's file, add the step, pack again.

With `1`, the checks that will say no are listed under "Checks with part 1 on" below. For each, decide test or code as AGENTS.md asks; do
not loosen one.

## Checks with part 1 on
The 29 phone checks were run in Chromium with today's page, and again with part 1 on (`tinct:phone-page=1` seeded). With today's page the
patched build and untouched main gave the same result in every one run on both. With part 1 on, 14 pass and these do not:

| Check (`check-new-reader-…`) | Why | What it should become |
|---|---|---|
| `panels` | Menus grow up from their pill, glass; it wants them under a bar, one colour across the join | With the page on: menu's foot on the pill's top |
| `phone-header` | Waits for a top bar and its rows | Same questions of the pills |
| `phone-fold`, `phone-sideways-paper` | Look for `.nr-fold` and a picture of the page in the document; the turn is a canvas now | Ask the landed page and the kept place. Turning, going back, putting back, chapter changes, reduced motion and a swipe begun on a pill were tried by hand and work |
| `phone-round2` | Lines per page: one more (17 to 18, 25 to 26) | The new counts |
| `phone-standalone` | Wants the text under a 42 px bar | Text from the top; its rules on cut, lost and doubled lines stay |
| `phone-lastline` | Wants flat paper colour below the text; the sheet has a grain and a faint shade | A wider tolerance below the text, no ink |
| `phone-keyboard` | AI settings stands 14 px above the foot once the keyboard is gone | 14 px, for that card only |
| `touch` | Wants the number to open the progress line | The number goes page, chapter, book |
| `phone-page` | Seeded on, its "off" part sees it on | Nothing: run unseeded it passes, 24 of 24 |

Also not passing, and the same on untouched main here (this machine's browser and speed, or what the check waits for): `phone-opening`,
`phone-sheet-holds-page`, `page-foot` and `own-title-line` (both run out of time), and parts of `phone-fold` and `phone-sideways-paper`. So for those four
part 1 has **not** been shown to be clean: read them in CI. `finish` failed once on a browser message under load and passed alone.

## Checked on the finished patch
Unit tests 12,014 pass, 31 skipped. No type error that main does not have. `verify-bundle` passes. Built with `1`: a phone gets the page, an
upright iPad and a narrow window do not. Found and fixed on the way: in the Home Screen app the iPhone's own bar lay over the pills; the AI
settings card turned white over a cream strip with the keyboard up; an upright iPad would have got the page.

## Before part 1 goes out
1. Anders reads with it on his own iPhone, in Safari and from the Home Screen.
2. The new check in WebKit. This machine had no Safari engine, so **nothing here has run in one**. Look first at: the glass of the pills
   (`backdrop-filter`), the foot when Safari's bar folds, the bending page (WebGL) after the app has been in the background.
3. Frame times of a swipe on an older iPhone. Where WebGL is missing the page folds as today.
4. `held` tried on staging, and a phone seen going back to today's page.

## Known, and left
- Double tap (Anders, 1 Jan 2027: "like for desktop"): in Scroll anywhere on the text; in Book only in the middle third, where a tap looks a
  word up. The outer thirds turn pages, and waiting there for a second tap would slow every turn. A looked-up word waits 50 ms, as in the
  3D book; the word's card may start to rise before the second tap replaces it. Its define request is then wasted, as on the desktop.
- Light (Plain, Window, Evening lamp) was built and taken out again the same day: without a room or a direction that moves it is a tint.
- Title pages still fold flat.
- While the voice reads, the pills stand above the player and cover the last lines until they go.
- Sideways is today's. So a phone in Book still changes to Scroll when it is turned (Anders: less important; never two pages there).
- Live today, and fixed only with the page on: in dark mode words turn brown while a page is swiped (last rule of `phoneSheet.css`).
- `?sheet=` from earlier rounds is gone. So is the variant with the pills at the top; its rules remain in `phoneSheet.css` as the base the
  foot's are laid on.
