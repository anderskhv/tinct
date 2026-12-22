# The state page — every frame, on demand, with nothing real behind it

What this file is: the specification of a hidden test route that shows the real reader in any of the 351 designed states (and 18 old-reader states) without an account, AI, audio or network.
When to read it: in slice S0, when you build the route; and whenever a frame needs a state you cannot reach yet.
The compare script (`COMPARE.md`) opens this page once per frame. If a frame cannot be reached here, it cannot be accepted.

File paths are in the Tinct repository; line numbers are for `origin/main` at `19b8f1e`.

## 1. What it is

| Question | Answer |
|---|---|
| Address | `/reader?state=<id>` where `<id>` is a frame id `F001`–`F351` or an old-reader baseline id `O01`–`O18`. |
| What renders | The real reader app (`app/src/main.tsx` → `LabApp`), the real components and CSS, from a normal build. Not a mock, not a storybook, not separate markup. |
| What is fake | Everything outside the page: storage contents, every network answer, audio and microphone, the clock. |
| Where it exists | Only on a developer machine and in CI: the Vite dev server and the local server in § 2. |
| In production | It does not exist. The harness script is not in `dist`, the Worker never sends it, and `?state=…` on `tinct.app` is an ignored parameter. |
| Paid calls | None, ever. The harness refuses any request it has no canned answer for. This is the repository's hard rule (`AGENTS.md` Hard Rules: "Do not call Anthropic APIs during development"). |

It is built in two parts with a clean line between them:

| Part | Runs | Does |
|---|---|---|
| **Harness** | In the page, in `<head>`, before the reader's boot script | Reads the fixture, fills storage, replaces `fetch`, `WebSocket`, media, clock; lets the app boot; marks the page ready. |
| **Steps and stills** | In Playwright, from `compare/compare.cjs` (already implemented there) | After the page is ready, scrolls to `state.scroll`, performs the fixture's `steps` with real input (click, hover, type, key, select, scroll, wait), brings the top bar to `state.header`, checks `state.open`, then freezes `state.motion` if the frame is a still from a motion (§ 5). Real input matters: `:hover`, `:focus-visible` and text selection cannot be faked from inside a page. |

## 2. Files and how it is served

All new files go in `app/scripts/reader-states/`. That folder is outside `app/src/` and `app/public/`, so nothing in it can reach `dist`.

| File | Purpose |
|---|---|
| `app/scripts/reader-states/harness.js` | The in-page harness. Plain JavaScript, no imports, one IIFE. Pattern: `app/public/lab/try/reader-demo.js:1-67`, which already replaces storage with memory, answers writes with 204 and scripts AI answers for `/reader?demo=try`. |
| `app/scripts/reader-states/fixtures.mjs` | Loads `docs/design/reader-redesign/states/states.json` and `docs/design/reader-redesign/build/compare/old-reader.json`, returns the fixture for an id, validates it against § 3. Where a fixture names a set (`marks`, `text`), it puts the set from `canned_marks` or `canned_text` of `states.json` in the name's place before the fixture goes to the page. |
| `app/scripts/reader-states/canned/` | Canned answers: `ai/*.json` (texts by name), `chat/*.json`, `own/*.json` (a reader's own PDF: frames F144, F145, F330–F337) and `audio/silence.wav` (1 second of silence). `canned_files` at the top of `../states/states.json` lists every file a fixture names, what it holds and which frames use it. All text comes from the frames (`../states/states.json` and `../spec/`), never from a model call. The S0 harness writes every canned file whose content the package gives: the `own/*.json` files (the `what` of each in `canned_files` gives the object) and `audio/silence.wav`. Only the canned AI and chat answers, which the coder words from the frames, are due later: each in the slice that first judges a frame using it (`judged_in`). Mark sets and text sets are not files: they are shipped in `../states/states.json` (`canned_marks`, `canned_text`). |
| `app/scripts/reader-states/serve.mjs` | A static server for `app/dist` on `http://127.0.0.1:3210`. Copy of `app/scripts/serve-dist.cjs` (static files, `/api/` → 404) plus: `/reader` serves `dist/app.html`; when the query has `state=<id>` it inserts, as the first element of `<head>`, `<script>window.__tinctFixture = <the fixture JSON></script>` followed by the contents of `harness.js` inline. Unknown id → HTTP 404 with the text `unknown state <id>`. Two optional arguments: `--dist <dir>` (the built folder to serve; default `app/dist`, the folder beside `scripts/`) and `--port <n>` (default 3210). `--dist` lets the harness of this commit serve the build of another commit: the old-reader baseline of `COMPARE.md` § 8 serves the build of the commit a slice starts from this way. The harness and the fixtures always come from the commit `serve.mjs` itself is in. |
| `app/vite.config.ts` | In the existing `transformIndexHtml` handler (`:160-175`), add the same insertion for the dev server only, beside the `tryDemo` line: `command !== 'build' && /[?&]state=[A-Z]\d+/.test(ctx.originalUrl)`. The `command !== 'build'` guard is what keeps it out of `dist`, exactly as for `tryDemo`. |

Commands:

```
cd app
npm run build                                   # a normal build; no special env
node scripts/reader-states/serve.mjs            # http://127.0.0.1:3210/reader?state=F021
node ../docs/design/reader-redesign/build/compare/compare.cjs --base http://127.0.0.1:3210/reader --slice S1
```

The dev server (`npm run dev`, port 3001) serves the same route for working on a frame by hand: `http://localhost:3001/reader?state=F021`. Acceptance runs always use the built `dist` through `serve.mjs`, because that is the CSS and chunking production gets.

### Why it cannot leak into production

| Guard | Where |
|---|---|
| Harness and fixtures are outside `src/` and `public/` | Vite never bundles or copies them. |
| The insertion is dev-server and `serve.mjs` only | `command !== 'build'`; the Worker (`app/src/worker/`) is not changed at all. |
| A test proves it | Add to `app/scripts/verify-bundle.cjs`: fail if any file under `dist/` contains the string `__tinctFixture`. `verify-bundle` runs on every PR and every release. |
| Navigation and indexing | No link, menu or sitemap entry points to it. `/reader` is already `Disallow`ed in `app/public/robots.txt`. `serve.mjs` also sends `X-Robots-Tag: noindex`. |
| App code has no test-only branches, with one exception | The reader does not read `window.__tinctFixture`. The harness works only from outside (storage, network, media, clock), and steps work only through real input. If a state cannot be reached that way, the state is wrong or the app is missing a real feature; do not add an `if (test)` to the app. The one exception is the display pin below. |

### The display pin (the one exception)

Where a page breaks depends on the font files and on the browser's line breaking. The same chapter can come to 20 pages in the picture and 21 in the build. The numbers a frame prints (folios, "page 1 of 20", "14% of chapter", the page number at the end of a contents row, "p. 2" on a saved note) would then differ from the picture although nothing is wrong. The fixture key `pagination` (§ 3) pins those numbers. The figures in the pictures are example figures: a reader's own numbers come from `../states/NEW-BEHAVIOUR.md` N-04.

| Rule | |
|---|---|
| One reader | `app/src/lab/newReader/nrDisplayPin.ts` exports one function that returns `window.__nrDisplayPin` when it is an object, else `null`. No other file reads the global. |
| The callers | Every place that prints a page number or a percentage of reading calls it, and only these: (1) the folios; (2) the foot line and the phone's foot line ("page 3 of 20 · 11% of chapter"); (3) the current row of contents (its percentage and the fill of the line under it: `chapterPercent`); (4) the page number at the end of a chapter row in contents and of a chapter-title row in search (`chapterPages`); (5) the page number of the rows "Title page" and "Introduction" in contents (`frontPages`); (6) the "p. 2" of an entry in notes & highlights (`markPages`); (7) the place line of the catch-me-up card ("Chapter 4 — The Counterpane, 34% in": `chapterPercent`). A number the pin holds is printed instead of the reader's own number. A number the pin does not hold is the reader's own. |
| Display only | The pin never changes which text is on the page, how many pages can be turned, the saved place or anything stored or sent. |
| Production | Nothing sets `window.__nrDisplayPin` in production: only the harness does, and the harness is not in `dist` (the guards below). |
| A unit test | `app/src/lab/newReader/nrDisplayPin.test.ts` proves four things: with the global absent the function returns `null`; no file under `app/src/` other than `nrDisplayPin.ts` and this test contains the string `__nrDisplayPin`; no file under `app/public/` contains it; and for each of the seven callers above, with a pin that holds its field the printed string carries the pinned number, and with a pin that lacks the field (or lacks that chapter or mark id) it carries the reader's own. |

## 3. The fixture

One fixture per frame. They live in `../states/states.json` under each frame's `fixture` key (old-reader fixtures are inline in `compare/old-reader.json`). The compare script and the harness read the same object.

```json
{
  "id": "F021",
  "slice": "S1",
  "judged_in": "S4",
  "compare": "pixel",
  "errata": [],
  "fixture": {
    "id": "F021",
    "book": "moby-dick",
    "chapter": 1,
    "edition": "original-en",
    "layout": "spread",
    "theme": "book",
    "viewport": { "width": 1440, "height": 900, "scale": 1 },
    "state": { "place": { "page": 1 }, "marks": "moby-ch1-b", "pagination": { "folio": 2, "chapterPercent": 14 } }
  }
}
```

### Top-level fields

| Field | Type | Values | Default |
|---|---|---|---|
| `id` | string | `F001`–`F351`, `O01`–`O18` | required |
| `book` | string | A book id from `app/src/data/bookRegistry.ts` (`moby-dick`, `bible`, `pride-and-prejudice`, `odyssey`, `hamlet`, `paradise-lost`, `brothers-karamazov`, …), or `own:<name>` for a reader's own PDF described in `canned/own/<name>.json` | required, except `layout: "board"` |
| `chapter` | integer or string | The app's chapter number (the `chapterNumber` of a saved place; the Bible's run past 1000), or the exact chapter title as the book's contents lists it (`"John 3"`, `"Psalms 23"`); the harness resolves a title to its number | `1` |
| `edition` | string | An edition key of that book (`original-en`, `modern-en`, `bsb-en`, `kjv-en`, …). For a reader's own PDF: `text` (the Tinct text) or `pages` (the original pages); absent while the PDF has no text yet (F330, F331). | the book's primary edition |
| `layout` | string | See the layout table | required |
| `theme` | string | `book`, `light`, `white`, `dark`. E-ink is not a theme: see the state key `eink`. | `book` |
| `viewport` | object | `{ "width", "height", "scale" }` in CSS px and device-pixel ratio (`scale` is 1, 2 or 3). Optional `"clip": { "x", "y", "width", "height" }` to screenshot part of the viewport. | From the frame's picture: 780×1688 → 390×844 @2; anything else → the picture's size @1 |
| `state` | object | See the state table | `{}` |

Beside `fixture`, each `states.json` entry carries these fields, which `compare.cjs` reads:

| Field | Values | Meaning |
|---|---|---|
| `slice` | `S1`–`S7` | The slice that builds the frame's own part. |
| `judged_in` | `S1`–`S7`, never earlier than `slice` | The first slice in which everything the frame shows exists. The frame must pass from that slice on. `judged_in_why` says what a later slice adds. |
| `owner_sample` | `true` on twelve frames judged in each slice; absent on every other frame | The frames the owner looks at in the contact sheet (`COMPARE.md` § 7). |
| `compare` | `pixel`, `structural`, `manual` | Which test the frame gets (`COMPARE.md` § 5). |
| `errata` | list of `{ "shows", "build", "rule" }` | The rows of `../ERRATA.md` that name the frame. `build` is what to build. |

The fixtures are locked. `../states/states.lock.json` holds a checksum of every fixture and of every named set. Do not edit a fixture to make a frame pass. When a fixture is wrong, change it and add `{ "frame": "<id or set name>", "reason": "<why, 20 or more characters>" }` to `../states/fixture-changes.json`; `compare.cjs` stops with exit code 2 on a changed fixture that is not listed, and prints every listed change at the top of its report (`COMPARE.md` § 7). Never edit `states.lock.json`.

### Layouts

The harness turns a layout into the address parameters and stored preferences production already understands (`app/src/lab/labRoute.ts:71-82` `?layout=phone|desktop`; `?view=two-page|margin|compare` as used by `app/scripts/check-reader-panels.mjs:118`). It always adds `sharedReader=1`.

| `layout` | The reader mode | Address parameters | Design viewport |
|---|---|---|---|
| `spread` | Two-page spread | `layout=desktop&view=two-page` | 1440×900 |
| `margin` | Margin reader | `layout=desktop&view=margin` | 1440×900 |
| `compare` | Compare, two editions | `layout=desktop&view=compare` | 1440×900 |
| `one-pane` | One page, narrow desktop window | `layout=desktop&view=two-page` | 1100×760 |
| `tablet-upright` | Tablet, upright | `layout=desktop` | 1024×1366 |
| `tablet-flat` | Tablet, on its side | `layout=desktop&view=two-page` | 1366×1024 |
| `phone` | Phone page | `layout=phone` | 390×844 @2 |
| `phone-sideways` | Phone turned on its side | `layout=phone` | 844×390 |
| `library` | The library page, for frames where the opening motion starts there | page `/library` instead of `/reader` | 1440×900 or 390×844 @2 |
| `board` | Not an app screen (an explanation board or a device picture). The state page answers with a blank ready page; the frame's `compare` is `manual`. | — | the picture's size |

### `state` keys

Every key is optional. A key that is absent means "the ordinary case": signed-in Premium reader, returning (no first-visit hints), nothing open, nothing selected, AI and audio idle, online.

| Key | Type | Meaning | How the harness makes it true |
|---|---|---|---|
| `newReader` | boolean, default `true` | The switch (`FLAG.md`) | `localStorage['tinct:new-reader'] = '1'` or `'0'` |
| `account` | `"guest"`, `"free"`, `"premium"`; default `"premium"` | Who is reading. With `freeMode` it must be `"guest"`. | `guest`: no session. Others: a fake Supabase session key `sb-<project>-auth-token` and a canned `/auth/v1/user`, as `app/scripts/check-follow-request-t-dot.mjs:42-46,93` does; canned `/api/profile` and `/api/subscription-info`. |
| `place` | `{ "paragraph": n, "word": n, "page": n }`, or `{ "front": "last" }` | Where the book opens. `page` is production's page index within the chapter: single pages counted from 0, and on the spread the index of the left-hand page (chapter 1's blank left page is not counted, so the spread of folios 2 and 3 is page 1). For the `pages` edition of a reader's own PDF, `page` is the PDF's own page number, counted from 1 (F333) (designer default). `{ "front": "last" }` is a first opening taken at the book's landing, chapter 1's first page (on the spread the title page faces it; owner ruling 9 Dec 2026 (owner round 1), item 11): the front matter is one page turn back from there, so a fixture that turns back reaches the title page (on the phone) or the introduction's first spread (F004, F008–F012, F015, F016). | The library hand-off: `sessionStorage['tinct:lab-reader-handoff'] = {kind:'open-reader', bookId, primaryEditionKey, savedPlace:{bookId, chapterNumber, paragraphIndex, wordIndex, page}}` (same as `check-reader-panels.mjs:107`). `front`: the hand-off of a first opening (rule 5); `compare.cjs` then turns the pages (§ 5, row 1). |
| `cloudPlace` | `{ "chapter", "paragraph", "device": "phone", "at": ISO time, "delay": ms or "hang" }`; `chapter` is a number or a chapter title, as the fixture's own `chapter` | The place the account holds, saved by another device; or the answer is slow ("finding your place"). The account's place is the newer one: the device's own place (`place`, or the head of `chapter`) is written with this device's id and a time one day before `at`, and `cloudPlace` with another device's id and the time `at`. `chapter` may be an earlier chapter than the fixture's: the reader then moves back to it and offers this device's place (F044–F047; production `furtherPlaceHere`, `app/src/lab/labFurtherPlace.ts:30`). | Canned answer for `/api/lab-position`, delayed or never answered; this device's own place in the position store (`app/src/lab/labPosition.ts`) |
| `freeMode` | boolean, default `false`; only with `account: "guest"` | The visitor reads in production's free mode (frames F327–F329) | Before the reader boots the harness adds `mode=free` to the address with `history.replaceState` (`/reader?book=…&mode=free`, `app/src/lab/freeMode/freeMode.ts:76-114`) |
| `link` | `{ "scene": "explain" \| "ask" \| "simplify", "sel": "<paragraph>.<first word>-<paragraph>.<last word + 1>" }`, or `{ "share": { "paragraph": n, "from": n, "to": n, "anchor": text } }`; never with `place` | The reader arrives by a link. `scene`: a link that runs an action on a passage on arrival (F054; production's scene hand-over, `app/src/lab/labSceneHandoff.ts`; words are counted from 0 and split at white space). `share`: the link of a shared passage (F098, F101), whose passage is given like a mark: characters `from`–`to` of paragraph `paragraph`, with the text between them in `anchor`. | Before the reader boots the harness rewrites the address with `history.replaceState`. `scene`: `/reader?book=<book>&chapter=<chapter>&edition=<edition>#scene=<scene>&sel=<sel>`. `share`: `/reader?book=<book>&chapter=<chapter>&paragraph=<paragraph>&share=share22` (`app/src/lab/labReaderHandoff.ts:264`), and the canned `/api/share/share22` answers `{ bookId, editionKey, chapterNumber, paragraphIndex, fromWord, endParagraphIndex, toWord }` for that passage, the shape `app/src/lab/LabApp.tsx:2848-2855` reads. |
| `firstVisit` | boolean, default `false` | First-visit hints show | When `false`: `localStorage['tinct:selection-actions-used'] = '1'` and the seen-once marks in `tinct-lab-prefs` (`app/src/lab/labPrefs.ts:176-188`). When `true`: neither. |
| `lastReadAt` | ISO time, on an earlier day than `now`; only with `account: "guest"` | When this visitor last read here, so that "welcome back" is due (frames F051–F053; production `welcomeBackDue`, `app/src/lab/labSavePlace.ts:126-150`) | One session for the fixture's book in `localStorage['tinct:reading-memory']` whose `startedAt` and `lastActiveAt` are this time (`app/src/readingMemory/deviceStore.ts:9`), and `returnDay` of `localStorage['tinct:lab-save-place']` set to that day (`labSavePlace.ts:19`) |
| `prefs` | object | Any reader preference, by production's own key in `LabPrefs` (`app/src/lab/labPrefs.ts:38-170`): `fontSize`, `fontFamily`, `alignment`, `lineSpacing`, `margins`, `paragraphSpacing`, `shakespeareLayout` (`"verse"` or `"flowing"`), `narrationVoice` (a voice key from `/api/narration/voices`: `"f"`, `"m"`, `"orion"`, `"eve"`), audio speed, new-reader preferences | Merged into `localStorage['tinct-lab-prefs']` (`labPrefs.ts:38`) |
| `marks` | the name of a set in `canned_marks` (top level of `../states/states.json`), or an array of marks (schema below) | Highlights, notes and saved AI cards present in the book | See "Marks" below |
| `finished` | array whose entries are chapter numbers or pairs `[first, last]` (every chapter from `first` to `last`; the Bible frames F117–F127, F132, F133 use pairs) | Chapters marked read (the ✓ in contents, and the "read" counts of the Bible's books and groups) | The `finished` map of the position record (`app/src/lab/labPosition.ts:126-129`) |
| `compareWith` | edition key | The second edition for Compare. With `layout: "compare"` the reader shows Compare. With `layout: "spread"` it only stores the choice: frame F326, where Compare is ticked in Aa but the two editions do not line up, so the page stays a spread. | Compare preference in `tinct-lab-prefs` |
| `ai` | `{ "kind": "ask" \| "explain" \| "simplify" \| "evaluate" \| "counterpoint" \| "define" \| "primer" \| "summary" \| "catch-up" \| "quiz", "mode": "waiting" \| "streaming" \| "interrupted" \| "done" \| "error", "text": "<file in canned/ai/>", "chars": n, "status": [text, …], "error": "offline" \| "server" \| "busy" \| "overloaded" \| "allowance" \| "guest-limit" }` | What the AI route answers when a step triggers it. `ai` is present only where a step sends a request (or, kind `quiz`, where the frame is a quiz). `status`: wait lines the stream sends before any word of the answer (F094, F195: "I’ll look that up.", "Still looking, back in a moment."). The canned answer sends them in order with no pause between them; the reader shows one at a time, so the last one stands (`nr-wait-line`), under the wait dots. Frame F254: `interrupted` with `chars: 0`, so no word of the answer shows before the failure | Canned server-sent-events answer for `/api/lab-chat`, `/api/chat`, `/api/lab-chapter-notes`, `/api/lab-catch-up`, `/api/lab-recap`. `waiting`: the answer never starts. `streaming`: sends the first `chars` characters, then holds the stream open. `interrupted`: sends the first `chars` characters, then fails the stream with the failure named in `error` (frame F254). `done`: sends everything and closes. `error`: the matching failure (network error, HTTP 500, HTTP 402/429 as the Worker sends them; `busy` is the stream failure of type `rate_limit_error` and `overloaded` of type `overloaded_error`, for which production has its own lines, `app/src/lab/labCompanion.ts:296-308`). `status`: each line is sent as one status event of the stream (`TINCT_STATUS_EVENT`, `labCompanion.ts:381`; shown by `app/src/lab/useLabAsk.ts:1126`), in order, before anything else. With no `text` the answer is `canned/ai/default-<kind>.json`. Kind `quiz` answers the quiz route for a reader's own PDF with the state in the `quiz` key. |
| `quiz` | `{ "status": "loading" }`, or `{ "question": n, "of": n, "verdict": "right" \| "nearly" \| "wrong" }`, or `{ "question": n, "of": n, "right": n, "done": true }`; only with `ai.kind: "quiz"` | Where the quiz stands (frames F335–F337) | `status: "loading"`: the quiz route never answers. Otherwise the canned quiz answer is cut to that question, with that verdict on the reader's last answer, or the final count. |
| `chat` | string (a file in `canned/chat/`, listed in `canned_files`) | Earlier chat in the t menu. Every chat file is named for its number of exchanges; an exchange is one question and its answer. | Canned `/api/lab-chat-history` |
| `allowance` | `{ "usedFraction": 0–1, "state": "ok" \| "low" \| "used_up", "hasTopUp": bool, "resetsAt": ISO time }` | The Premium AI allowance | Canned `/api/ai-allowance`; the shape of `app/src/lab/labAiAllowance.ts:28-45` |
| `readingTime` | array of `{ "day": "YYYY-MM-DD", "bookId", "read": seconds, "listen": seconds }` | The reader's reading-time ledger (The End page, F301–F303) | Canned `GET /api/reading-time`; the `LedgerRow` shape, `app/src/readingTime/model.ts:39-44` |
| `guestAiActions` | integer | How many free AI actions a guest has used | `localStorage['tinct:lab-ai-actions']` (`app/src/lab/labAccountPrompt.ts:30`) |
| `progressMode` | `"chapter"` or `"book"`; default `"chapter"` | Which figure the foot line shows (frames F028–F031) | `localStorage['tinct:reader-progress-mode'] = { "<bookId>": "<mode>" }` (`app/src/lab/labPrefs.ts:595-650`; it is not part of `tinct-lab-prefs`) |
| `offlineBooks` | array of book ids | Books saved for offline reading (frames F145, F161, F162, F165) | The offline store that `offlineBookSaved()` reads (`app/src/lab/labOfflineBook.ts`, used by `app/src/lab/LabOfflineRow.tsx:29`), filled for each id with the current build version |
| `otherBooks` | array of `{ "book", "chapter", "paragraph" }` | Other books the reader has begun, for "Reading now" (frames F144, F145) | One saved position record per entry, in the same store as the open book's (`app/src/lab/labPosition.ts`) |
| `followRequests` | integer; default `0` | How many follow requests wait (frames F159, F160) | The canned `/api/social/…` answer lists that many requests, none of them seen (`app/src/social/followRequests.ts`) |
| `modernWait` | `{ "kind": "writing", "done": n, "total": n, "estimate": text, "offerOriginal": boolean }` | Modern English is bought and still being written for the fixture's chapter: `done` of its `total` paragraphs are written, the status line carries `estimate` (F298, F299). With `done` equal to `total` the status counts the whole chapter written while the reader's copy still holds it unwritten (F300). `offerOriginal: true`: the picture is taken after the wait page offers the original; the fixture's steps wait for it. The fixture's `edition` is `modern-en`. | The added copy and its canned answers: "A book whose Modern English is sold" below. Production: `app/src/lab/labModernEdition.ts`, `app/src/lab/LabModernWait.tsx:26-94`. |
| `modernOffer` | `{ "cents": n }` | The book's Modern English is not written and is offered at this price (F167: 299, shown as "$2.99"). The account is signed in. | The added copy and its canned answers: "A book whose Modern English is sold" below. The price is formatted by production's `formatModernPrice` (`app/src/lab/LabApp.tsx:8108`). |
| `audio` | `{ "status": "loading" \| "playing" \| "paused" \| "ended" \| "error" \| "trial-ended", "time": seconds, "duration": seconds, "speed": 0.5–3, "at": { "paragraph": n, "word": n } or { "title": true, "word": n }, "error": "budget_exhausted" \| "text_mismatch" \| "start_failed" \| "stalled", "unavailable": "chapter" \| "edition" }` | Narration. `at` is the word being spoken: word `n` (0-based, split at white space) of paragraph `n`, or of the chapter title as it is spoken: the title "Chapter 2 — The Carpet-Bag" has five words, the dash is one of them, and "The" is word 3; `at` may carry `"chapter": n` when the voice is in another chapter than the fixture's. `error` (only with `status: "error"`) is production's reason code (`app/src/lab/useLabListen.ts`); `unavailable` (only with `status: "error"`) says narration does not exist for this chapter or for this edition. With `status: "error"` and `at`, `at` is the word the voice had reached when it failed; with `status: "error"` and no `at` no word was spoken, so there is no trail and no wash. | The media stub of § 4. `time` and `duration` are fixed; the fake clock does not advance. The narration answer carries word timings made by the harness (§ 4, "Word timings"), so that the word at `at` is the current word at `time`. Guest trial: `localStorage['tinct:lab-listen-trial']` (`app/src/lab/labListenTrial.ts`). `error`: the narration route fails with that code (`stalled`: the clip request hangs after `time`). `unavailable`: `/api/narration/ensure` answers "unavailable" for the chapter, or for every chapter of the edition. `status: "loading"`: the narration answer arrives with every clip's length, and the media never becomes playable; so the time text shows and the disc shows the wait. `status: "error"` with `at`: the first narration answer carries the timings and the clips play to `time`; the failure comes on the next request. |
| `talk` | `{ "status": "connecting" \| "listening" \| "thinking" \| "speaking" \| "error" \| "mic-denied" \| "trial-ended", "heard": text, "caption": text, "tool": "next_chapter" \| "previous_chapter" \| "restart_chapter" \| "next_paragraph" \| "previous_paragraph", "muted": boolean, "minimised": boolean }` | Talk (voice). `heard`: what the reader said, as the panel quotes it. `caption`: the words of the voice the panel shows (with `status: "error"`: the failure line, F260). `tool`: the canned session calls this tool of production's Talk after `heard` (`app/src/lab/labAsk.ts:281-324`), and the book moves as that tool moves it (F203: `next_chapter`). `muted`: the reader's microphone is off (production shows "Unmute"). `minimised`: Talk is the small bar, not the panel. | The `WebSocket` and microphone stubs of § 4. `muted` and `minimised` are not storage: after the fixture's own steps `compare.cjs` clicks `nr-talk-mute`, then `nr-talk-minimise`, when the key is `true`. |
| `network` | `"online"` or `"offline"`; default `"online"` | Whole-device connectivity | `navigator.onLine` override and every request failing as a network error |
| `routes` | `{ "<path or path prefix>": "hang" \| "offline" \| 500 \| 401 \| 402 \| 429 }` | One route failing | Per-route override. The key is a path, or a path prefix ending in `/`. It may be an `/api/…` route, a static book file under `/data/…` (frames F272–F274: the chapter or edition file fails), or the account write `/rest/v1/rpc/commit_user_data` (frame F255). For a `/data/…` key the request does not pass through to the local server; it hangs or fails as told. |
| `now` | ISO time; default `"2026-12-07T10:00:00Z"` | The clock | § 4 |
| `reducedMotion` | boolean | The reader asked the device for reduced motion | Not the harness: `compare.cjs` opens the browser with `reducedMotion: 'reduce'` when this is `true` |
| `motion` | `{ "id": "M-06", "progress": 0–1 }` — a motion id from `../spec/MOTION.md` | A still from the middle of a motion | Not the harness: after the steps, `compare.cjs` takes every animation running on or inside an element marked `data-motion="<id>"`, pauses it and sets it to `progress` × its length, then screenshots without fast-forwarding. The app must therefore (a) build each motion as CSS transitions, CSS animations or Web Animations (never a hand-written `requestAnimationFrame` loop that sets styles), and (b) put `data-motion="M-nn"` on the moving element or a common ancestor for as long as the motion runs. If no animation is found the frame fails. |
| `cloth` | `{ "top": "#rrggbb", "bottom": "#rrggbb" }` | Only for the 14 frames listed in `DATA.md` § 2, whose pictures draw a cloth that is not the table's | Sets `--nr-cloth-top` and `--nr-cloth-bottom` on `<html>` after boot |
| `header` | `"lit"` or `"quiet"`; default `"lit"` | What the top bar is when the picture is taken (`../spec/MOTION.md` M-09). Read on desktop and tablet layouts only. | Not the harness: `compare.cjs`, § 5. The reader says which it is with `data-quiet="true"` or `"false"` on `nr-header`. |
| `scroll` | `{ "paragraph": n, "top": px }`, optional `"chapter": n` when the paragraph is not in the fixture's chapter | Margin reader and phone held sideways: how far the reader has scrolled. The top of paragraph `n` stands `top` CSS px below the top of the window; a negative `top` is above it. It is applied after the account's place has arrived (§ 5). | Not the harness: `compare.cjs`, § 5 |
| `pagination` | `{ "pages": n, "page": n, "folio": n, "chapterPercent": n, "bookPercent": n, "chapterPages": { "<chapter number>": n }, "frontPages": { "title": n, "introduction": n }, "markPages": { "<mark id>": n } }`, every part optional | The numbers the frame prints. `pages`: pages in the chapter; with `progressMode: "book"`, pages in the book (F031). `page`: the page shown, counted from 1. `folio`: the folio of the left-hand page of a spread, or of the one page shown; the right-hand page prints `folio + 1`. `chapterPercent`, `bookPercent`: the figure of the foot line; `chapterPercent` is also the percentage on the current row of contents and in the place line of the catch-me-up card ("34% in"). `chapterPages`: the page number printed at the end of the row of that chapter, in contents and in the chapter-title rows of search; the key is the app's chapter number. `frontPages`: the page numbers of the rows "Title page" and "Introduction", which the reader prints as lower-case roman numerals (3 → "iii"). `markPages`: the page number in "p. 2" on the entry of that mark in notes & highlights; the key is the mark's `id`. A row whose chapter or mark the pin does not name prints the reader's own number. | `window.__nrDisplayPin = <this object>`, set before the reader boots (§ 2, "The display pin") |
| `open` | `{ "panel": "<data-panel>" }`, `{ "card": "<data-kind>" }`, `{ "talk": true }` or `{ "chat": true }` | What is open when the picture is taken. It is a statement to check, not an instruction: the steps open things. | Not the harness: `compare.cjs`, § 5 |
| `eink` | boolean, default `false` | E-ink mode is on (frames F320, F322). The fixture's `theme` is the theme under it. | `localStorage['tinct:display-profile'] = 'eink'`, which production's `app/public/lab/display-profile.js` turns into `data-eink="true"` on `<html>` (`app/src/main.tsx:53`) |
| `text` | the name of a set in `canned_text` (top level of `../states/states.json`) | The exact words of the page, for a book whose text is not in the repository (the reader's own PDF, frames F332, F333, F335–F337) | The set's `paragraphs` are served as the text of the set's `book` and `chapter` |
| `hyphenation` | boolean, default `false` | Whether book text may be hyphenated on the state page. No fixture sets it to `true`. | When `false` the harness adds one style rule to the page: `[data-testid="nr-text"], [data-testid="nr-text"] * { -webkit-hyphens: manual !important; hyphens: manual !important; }`. The second selector is needed: production sets `hyphens: auto` on the word spans inside a paragraph, not only on the paragraph (`app/src/lab/lab.css:330-338`), and a rule on the container alone would not reach them. The pictures were drawn without hyphenation, so line breaks match them. The reader a person uses always hyphenates as production does (`../DESIGN-RULES.md` 2.4). |
| `safeAreaTop` | integer px; default `50` for layout `phone`, `0` for every other layout | The top safe-area inset the device reports (`../DESIGN-RULES.md` 4.10; `../tokens/measurements.md`, "Geometry as formulas of the window") | The reader must read the inset through one custom property, `--nr-safe-top`, whose value in the stylesheet is `env(safe-area-inset-top, 0px)`. The harness sets `--nr-safe-top` to this many px on `<html>` before boot. |
| `steps` | array | What a person does next | Not the harness: run by `compare.cjs`, § 5 |

### Marks

One schema for every mark, in a fixture's `marks` array and in a set of `canned_marks` (a set is `{ "what": text, "marks": [ … ] }`).

| Key | Type | Meaning |
|---|---|---|
| `id` | string, required, unique in the list | The mark's id. The reader puts it on the passage as `data-anchor-id` (§ 6). |
| `kind` | `"highlight"`, `"note"` or `"ai"`, required | A highlight; a note by the reader; a saved AI card |
| `paragraph`, `from`, `to` | integers, required, `to` > `from` ≥ 0 | The passage: characters `from`–`to` of paragraph `paragraph` (0-based) of the chapter's text in the fixture's edition |
| `toParagraph` | integer > `paragraph` | The passage runs on into a later paragraph (production's `endParagraphIndex`, `app/src/lab/labHighlights.ts:22-47`): it starts at character `from` of `paragraph` and ends before character `to` of `toParagraph`. `to` then needs only to be ≥ 1 (F084). |
| `anchor` | string, required | The text between `from` and `to`. With `toParagraph`: the part in each paragraph, joined by one space. `validate-fixtures.mjs` fails when the edition's text does not have exactly this text there. |
| `chapter` | integer | The chapter the mark is in, when it is not the fixture's chapter |
| `edition` | edition key | The edition the mark was made in, when it is not the fixture's edition (F139, F140) |
| `color` | `"gold"`, `"rose"`, `"sage"`, `"sky"`, `"lavender"` | The colour of a highlight or note (production's keys, `app/src/types/index.ts:296`) |
| `note` | string, only with `kind: "note"` | The note's text |
| `ai` | `"ask"`, `"explain"`, `"simplify"`, `"evaluate"`, `"counterpoint"`, `"define"`; required with `kind: "ai"` | Which action made the card |
| `answer` | string, only with `kind: "ai"` | The saved answer. Absent: the frame never opens the card, so any answer does. |
| `number` | integer ≥ 1 | The margin number the frame prints for the mark. Notes and AI cards have one; a plain highlight has none. The reader derives numbers itself (reading order); the fixture states them so a check can find `nr-margin-number` by `data-number`. They are the numbers when the picture is taken: a mark the steps remove has none (F085, F087), and marks that follow a card the steps make count it (F078, F103, F255). |

Where the harness puts them:

| Kind | Production storage |
|---|---|
| `highlight`, `note` | `localStorage['tinct-lab-highlights']`, in the shape of `app/src/lab/labHighlights.ts:22-47`. A note is a highlight row with its `note` text. |
| `ai` | One conversation per card in `localStorage['tinct:chat-history:<bookId>']` (`app/src/lab/labChatHistory.ts`): a `ChatConversation` whose `card` is a `ChatCard` (`app/src/types/index.ts:242-292`) with the passage, the action and the answer, and whose id is `mc_<mark id>`, as `app/src/lab/sharedReader/sharedReaderCards.ts` writes them. |

Rules:

1. A fixture describes the situation, never the pixels. No fixture key may name a component, a class or a size.
2. The same fixture must give the same screen on every run. No `Math.random`, no real time, no real network.
3. If a frame needs a key that is not in this table, add the key here in the same PR, with its storage or route. Do not add ad-hoc keys.
4. An unknown key is an error: the harness sets `data-state-error="unknown state key <name>"`.
5. **First opening.** A fixture with no `place` whose first step waits for `nr-title-page`, and a fixture with `place.front`, is a first opening of the book. The harness writes the hand-off with no `savedPlace` and with the first-opening mark, so the reader starts on its landing: on the spread the title page facing chapter 1's first page, the front matter one page turn back (owner ruling 9 Dec 2026 (owner round 1), item 11; `../states/NEW-BEHAVIOUR.md` N-48, N-49); on the phone the title page itself, the front matter and chapter 1 following page by page (owner ruling 10 Dec 2026). Every other fixture opens the book as one already begun: at `place`, or at the head of `chapter` when `place` is absent.
6. **The route.** A fixture reaches its state the way a reader would. Each step uses only what the opening state or an earlier step put on the screen: a card needs the step that opens it, a row of a panel needs the panel, the selection bar needs a selection or a click on a saved highlight. A step that names a mark names one the fixture has. `ai` is present only where a step (or `link.scene`) sends a request of that kind, and `open` names only what the steps open. `validate-fixtures.mjs` follows the steps of every frame fixture and fails on each of these.
7. `validate-fixtures.mjs` (in `check/` beside this file) checks every fixture in `../states/states.json` and `compare/old-reader.json` against this section and § 5–6: `node docs/design/reader-redesign/build/check/validate-fixtures.mjs`. It fails on an unknown key, on a named set or canned file that is not declared in `states.json`, and on a mark or a `select` step whose characters are not in the text (it reads the edition files under `app/public/data/editions-chapters/` and the text sets). It must print `0 problems`. Run it after any change to a fixture or to this file; `fixtures.mjs` (§ 2) applies the same rules.

### A book whose Modern English is sold

Production sells Modern English only for a public-domain book a reader added: a book whose id starts with `pd-` (`isPublicBookId`, `app/public/lab/public-books.js:45`, used at `app/src/lab/LabApp.tsx:1274`). A library book never asks the route. The four frames that show this (F167, F298, F299, F300) draw Moby-Dick and Great Expectations, which are library books. So a fixture with `modernOffer` or `modernWait` opens its book as **an added copy** (designer default): the harness writes the hand-off for the book id `pd-nr-<book>` (`pd-nr-moby-dick`, `pd-nr-great-expectations`) and answers the requests below. Nothing in the app knows about it: the reader meets an added book as it does on production.

| Request | Answer |
|---|---|
| `GET /api/public-books/pd-nr-<book>` | `{ "book": <the record below> }` (the shape production registers: `app/src/utils/publicBooks.ts:79-86`) |
| `GET /api/public-books` | `{ "books": [] }` |
| Any file under `/data/` or `/covers/` whose path holds `pd-nr-<book>` | The file of the same path with `<book>` in place of `pd-nr-<book>`: the added copy has the library book's text |
| `GET /data/editions/pd-nr-<book>-modern-en.json` (`modernWait` only; the reader asks it with `?fresh=1`) | The library file `/data/editions/<book>-modern-en.json` with one key added: `"modern": { "complete": false, "chapters": { "<chapter>": "preparing" }, "written": { "<chapter>": <runs> } }`, where `<chapter>` is the fixture's chapter. `<runs>` is `[[total - done, total]]`: the last `done` paragraphs are written, so the pages before them are covered by the wait page. With `done` equal to `total`, `<runs>` is `[]`. This is what production's Worker sends while an edition is written (`labModernEdition.ts:40-49`). |
| `GET /api/public-books/pd-nr-<book>/modern-en`, `POST …/modern-en/priority` | The status (`ModernStatus`, `app/src/lab/labModernEditionApi.ts:11-28`). `modernOffer`: `{ "state": "none", "chapters": {}, "offer": { "tier": 1, "cents": n } }`. `modernWait`: `{ "state": "paid", "chapters": { "<chapter>": "preparing" }, "offer": null, "progress": { "chapters": { "<chapter>": { "done": done, "total": total, "ranges": <live>, "startsIn": <s>, "eta": <e> } }, "wordsPerMinute": 1 } }`. `<live>` is `[[total - done, total]]`, and `[[0, total]]` when `done` equals `total`. With `estimate`: `<s>` is 0 and `<e>` is the seconds production words that way (`formatModernWait`, `labModernEdition.ts:104-109`): "Under a minute" 30, "About a minute" 60, "About n minutes" 60 × n. Without `estimate` both are `null`. |

The record of the added copy:

```json
{ "id": "pd-nr-<book>", "title": "<title>", "author": "<author>", "year": <year>,
  "editions": [
    { "key": "original-en", "language": "en", "style": "original", "label": "Original (<year>)", "year": <year>, "aligned": true, "hasAudio": false },
    { "key": "modern-en", "language": "en", "style": "modern", "label": "Modern English", "aligned": true, "hasAudio": false }
  ] }
```

The `modern-en` edition is in the record only with `modernWait` (it is bought). With `modernOffer` the record has the original alone, with `"aligned": false`; that is what makes production show the offer (`LabApp.tsx:8108`).

| `<book>` | `<title>` | `<author>` | `<year>` |
|---|---|---|---|
| `moby-dick` | Moby-Dick | Herman Melville | 1851 |
| `great-expectations` | Great Expectations | Charles Dickens | 1861 |

What an added copy changes on the screen: it has no entry in the cloth table, so it lies on the default cloth (`DATA.md` § 2), and its original has no difficulty rating, so the row "original · 1851" has no difficulty line (`DATA.md` § 3). The four pictures draw the library book. For that reason the four frames are `structural` (`../ERRATA.md`).

The wait page offers "read the original meanwhile" after production's 30 seconds (`OFFER_ORIGINAL_AFTER_MS`, `labModernEdition.ts:114`). Timers are real on the state page (§ 4), so the fixtures of F298, F299 and F300 wait six times 5 seconds and then wait for `nr-modern-original`. F300 then clicks it: the reader goes to the original at the same paragraph and, because the status counts the chapter written, shows the line `nr-modern-ready`.

### Address overrides

Five optional address parameters change a fixture for whole-set runs (`COMPARE.md` § 9) or a check. They are read by the harness only.

| Parameter | Effect |
|---|---|
| `theme=book\|light\|white\|dark` | Replaces the fixture's `theme` |
| `eink=1` | Sets `state.eink` to `true` |
| `textSize=smallest\|largest` | Replaces `state.prefs.fontSize` with the smallest or largest size the Aa panel offers, and marks it as chosen by the reader (`fontSizeExplicit`, `app/src/lab/labPrefs.ts:106-125`) |
| `layoutChoice=none\|margin\|two-page\|compare` | Desktop fixtures (spread, margin, compare) only: the address carries no `view=`, so the reader decides the layout. `none` stores no layout (a reader who never chose); the others store that layout for the book (`tinct:reader-desktop-layout`, `app/src/lab/labDesktopLayout.ts`; an own book under `userbook-<hex>`). Used by `app/scripts/check-new-reader-default-layouts.mjs` |
| `ownEdition=untold` | A reader's own PDF with a Tinct text (`own:symposium`): no edition choice is stored on the device (`tinct-addbook:edition:<hex>`), so the PDF opens as production opens an unchosen PDF on the desktop: its original pages (`app/src/lab/userBook/pdfEditions.ts`). Used by the same check |

Example: `/reader?theme=dark&state=F113`.

## 4. What the harness replaces

The harness runs before `lab/reader-boot.js`. Order: read `window.__tinctFixture` → install the replacements → fill storage → let the page continue.

| Real thing | Replacement | Detail |
|---|---|---|
| `localStorage`, `sessionStorage` | In-memory objects with the same interface, pre-filled from the fixture | As `reader-demo.js` does. Nothing a state page writes survives a reload or touches the developer's own reader data on the same origin. |
| IndexedDB databases `tinct-addbook`, `tinct-addbook-covers` | Deleted at start, then filled from `canned/own/` when `book` is `own:<name>` or `otherBooks` names one | Names from `app/src/services/storage.ts:148-150`. |
| `fetch` and `XMLHttpRequest` | A router | Same-origin static files (the app's own JS, CSS, fonts, book JSON under `/data/`, covers) pass through to the local server. Every `/api/…`, `/auth/…` and every other origin gets a canned answer from the table below. **No canned answer → the request is refused** (rejected like a network error) and its URL is pushed to `window.__tinctStates.blocked`. `compare.cjs` fails a frame whose `blocked` list is not empty, so a missing canned answer is always visible and never becomes a real call. |
| `WebSocket`, `EventSource` | A scripted fake | Talk and voice relay (`/api/lab-voice-session`, `/api/voice-session`, `/api/lab-voice-relay`) follow `state.talk`. Any other URL: refused and recorded in `blocked`. |
| `navigator.sendBeacon` | Returns `true`, sends nothing | Analytics (`/api/events`) and reading-time beats (`/api/reading-time/beat`). |
| `HTMLMediaElement` (`play`, `pause`, `currentTime`, `duration`, `playbackRate`, `paused`, `ended`, `readyState`, events) | A silent fake clock per element | `play()` resolves and fires `play`/`playing`; `currentTime` and `duration` come from `state.audio`; nothing is decoded and nothing sounds. `AudioContext` is replaced by a no-op that reports `state: 'running'`. This also satisfies `AGENTS.md` Hard Rules: browser checks are headless, muted, never touch the microphone. |
| `navigator.mediaDevices.getUserMedia` | Resolves with an empty silent stream; rejects with `NotAllowedError` when `state.talk.status` is `"mic-denied"` | Never opens the real microphone. |
| `Date`, `Date.now`, `performance.now` | Fixed at `state.now`. `setTimeout`, `setInterval` and `requestAnimationFrame` stay real, so the app still runs and animations still finish. | A date printed on screen is therefore stable. |
| `navigator.clipboard`, `navigator.share` | Record into `window.__tinctStates.copied` / `.shared` | So share and copy states can be asserted. |
| `navigator.serviceWorker` | `register` resolves and does nothing | `compare.cjs` also opens the browser with `serviceWorkers: 'block'`. |
| `navigator.onLine` and the `online`/`offline` events | From `state.network` | |
| `window.print`, `window.open`, `location.assign` to another origin | Recorded, not performed | |

### Canned answers the router must have

Every route the reader calls needs an entry. This is the list found in the code on `19b8f1e`; `window.__tinctStates.blocked` will tell you if the reader calls one that is missing.

| Route | Canned answer |
|---|---|
| `/auth/v1/user`, `/auth/v1/token` | The fake user for `account`, or 401 for `guest` |
| `/api/profile`, `/api/subscription-info` | Free or Premium per `account` |
| The book's text, when the fixture has `state.text` | The paragraphs of the named set in `canned_text`, in the shape the reader loads for that book |
| `/api/lab-position` (read and write) | Read: the place in `place` or `cloudPlace`. Write: 204, and the body is appended to `window.__tinctStates.positionWrites` (tests in `TESTS.md` § 3 read it). |
| `/api/user-books…`, `/api/public-books…`, `/api/edition-patches` | Empty lists |
| `/api/social/…` | Empty lists; with `state.followRequests` that many waiting requests |
| `/api/public-books/<bookId>/modern-en` | `{ "state": "complete", "chapters": {}, "offer": null }`. With `state.modernWait` or `state.modernOffer`: the answers of § 3, "A book whose Modern English is sold", which also names the other requests an added copy makes |
| `/rest/v1/rpc/commit_user_data` (the account write) | 200 with the next `rev`; per `state.routes` |
| `/api/lab-chat`, `/api/chat`, `/api/lab-chapter-notes`, `/api/lab-catch-up`, `/api/lab-recap` | Per `state.ai`; default: `canned/ai/default-<kind>.json`, mode `done` |
| `/api/lab-chat-history` | Per `state.chat`; default empty |
| `/api/ai-allowance` | Per `state.allowance`; default `{ "usedFraction": 0.2, "state": "ok", "hasTopUp": false }` |
| `/api/narration/voices` | `{ enabled: true, voices: [{key:'f',label:'Ara',persona:'female'},{key:'m',label:'Helios',persona:'male'},{key:'orion',label:'Orion',persona:'male'},{key:'eve',label:'Eve',persona:'female'}] }` (the four voices of `app/src/worker/routes/narration.ts:190-193`; the shape of `check-reader-panels.mjs:71`) |
| `/api/narration/ensure`, `/api/narration/listen`, `/api/narration/own/ensure`, `/api/audio-manifest`, `/api/audio-file` | A manifest of clips whose durations add up to `state.audio.duration`, each clip pointing at `canned/audio/silence.wav`, with the word timings below |
| `/api/lab-voice-session`, `/api/voice-session`, `/api/lab-voice-relay` | Per `state.talk` |
| `/api/dictation` | `{ "text": "" }`: nothing was heard (F211); per `state.routes` when the fixture names the route (F210: it hangs) |
| `/api/reading-time`, `/api/reading-time/status`, `/api/reading-time/beat`, `/api/reading-time/flush` | Read: rows from the fixture (`state.readingTime`, used by The End frames F301–F303; see `DATA.md` § 5). Write: 204. |
| `/api/share/<id>` (read) | Per `state.link.share`; without it 404 |
| `/api/events`, `/api/share` (write), `/api/create-checkout` | 204 / a fixed fake URL that is recorded, not opened |
| `/data/dict/…` | `{}` unless the frame is a "define" frame, then `canned/ai/define-<word>.json` |
| Google Fonts or any other origin | Refused. Fonts must be self-hosted files in `dist` (they already are for the reader). |

### Word timings

No fixture carries word timings. The harness makes them from the fixture, the same way every run:

1. Take the words of the chapter in reading order: the title's words, then each paragraph's, split at white space.
2. Give every word the same length: `duration` ÷ the number of words.
3. Shift the whole list so that the word at `state.audio.at` starts exactly at `state.audio.time` (0 when `time` is absent). Words that would start before 0 start at 0.

The reader then shows the word at `at` as the current word, every word before it as read, and the ribbon's time as `time`.

### The ready signal

The harness owns one attribute on `<html>`:

| Attribute | Set when |
|---|---|
| `data-state-ready="true"` | All of: the reader root reports `[data-testid="lab-root"][data-reader-ready="true"]` (the signal every existing check waits for, `check-reader-panels.mjs:122`); `document.fonts.ready` has resolved; every `<img>` in the viewport has decoded; no canned answer in mode `done` is still streaming; two animation frames have passed. For `layout: "board"`: immediately. One more case: when `state.routes` names a `/data/…` file and the reader shows its load-error page (`[data-testid="lab-reader-load-error"]`), that page is what the fixture asks for, and the page is ready once fonts have loaded and two animation frames have passed (frame F273: the edition file fails as the book opens). |
| `data-state-error="<message>"` | The fixture is invalid, the book or chapter does not exist, the reader showed its load-error state (`[data-testid="lab-reader-load-error"]`) although `state.routes` names no `/data/…` file, or 20 seconds passed without ready. |

`compare.cjs` waits for either, then does what § 5 lists, then inspects and screenshots. With `--boot` it stops here: the frame passes when the page is ready with no state-page error, no blocked request and no page error (§ 8).

`window.__tinctStates` (read by `compare.cjs` and by tests): `{ fixture, blocked: string[], positionWrites: object[], copied: string[], shared: object[] }`.

## 5. Steps

Steps are for things a person does after the page has loaded: open a panel, select a sentence, hover a number, type a question. They run with real mouse and keyboard through Playwright.

| `do` | Fields | Does |
|---|---|---|
| `click` | `target`, optional `index` | Clicks the element |
| `hover` | `target`, optional `index` | Moves the pointer onto it and leaves it there |
| `focus` | `target` | Focuses it |
| `key` | `key` (`"Tab"`, `"Escape"`, `"ArrowRight"`, `"Shift+Tab"`) | Presses a key. Keyboard focus rings (frame F304) are reached with `Tab` steps. |
| `type` | `target`, `text` | Types the text key by key |
| `select` | `target`, `from`, `to`, optional `"via": "range"`, optional `index` (the element of that many before it that match; a paragraph split over two pages has two, release 2, 16 Dec 2026) | Selects characters `from`–`to` of the element's text by dragging the mouse. With `"via": "range"` (phone layouts, where a drag scrolls) it sets the selection directly and fires `selectionchange`, `mouseup` and `pointerup`. |
| `scroll` | `paragraph`, `top`, optional `chapter` | The same movement as `state.scroll`, made at this point of the steps. For a frame where the reader scrolls after something else has happened (F233: the voice starts, then the reader scrolls away). |
| `wait` | `for` (selector), optional `"gone": true`; or `ms` (at most 5000) | Waits for an element to appear or disappear |

What `compare.cjs` does after the ready signal, in this order:

| # | It does | From |
|---|---|---|
| 1 | When the fixture has `place.front: "last"`: presses `ArrowRight` until a `nr-chapter-head` is visible in the window, letting each turn finish before the next press; at most 60 presses, then the frame fails with "place.front: the head of chapter 1 never came". No press when the head is already in the window. Visible means: the element has a box, is not hidden, no container of it has opacity 0, and the window and every clipping container leave at least 1 px by 1 px of it. Real key presses, so the reader's own page turn runs. Not done with `--boot`. | `state.place.front` |
| 2 | Turns the mouse wheel, with the pointer over the book text, until the top of the paragraph stands `top` px below the top of the window (within 0.5px). Real wheel input, so the reader's own scroll handling runs. The reader does not report ready while it is still finding the reader's place (`initialResolving`, `app/src/lab/LabApp.tsx:2109`, `:6152`), so with `cloudPlace.delay: 0` the account's place has arrived before this: `scroll` then acts on the chapter the reader moved to, named in `scroll.chapter` (F045). | `state.scroll` |
| 3 | Performs the steps, in order | `state.steps` |
| 4 | Clicks `nr-talk-mute`, then `nr-talk-minimise`, when the key is `true` | `state.talk.muted`, `state.talk.minimised` |
| 5 | Brings the top bar to its state. `"quiet"`: rests the pointer in the middle of the window and waits up to 6 seconds for `data-quiet="true"` on `nr-header`. `"lit"` or absent: when the bar is quiet, moves the pointer to the top-left corner of the window (2px in from each edge) and waits until `data-quiet` is not `"true"`. When the last step is a `hover`, the pointer is not moved. Skipped for layouts `phone`, `phone-sideways`, `library` and `board`. | `state.header` |
| 6 | Checks that the named thing is visible: `nr-panel` with that `data-panel`, `nr-card` with that `data-kind`, `nr-talk`, or `nr-chat`. When it is not, the frame fails with the message "the fixture says … is open". | `state.open` |
| 7 | Freezes the motion (the `motion` row of § 3), or fast-forwards every finite animation to its end | `state.motion` |
| 8 | Reads the assertions, then takes the picture | `COMPARE.md` § 4–6 |

`target` and `for` are CSS selectors made only of `[data-testid="…"]` followed by `[data-…="…"]` parts, with the ids and attributes of § 6. The 18 old-reader fixtures (`O01`–`O18`) use production's existing `lab-…` ids instead; the one selection among them (`O08`) targets `p.lab-hearing-line`, the first line of text, because the old reader has no id on a paragraph. After the last step `compare.cjs` waits two animation frames and for fonts. Then, if the fixture has `state.motion`, it freezes that motion and screenshots as is; otherwise it screenshots with every finite animation fast-forwarded to its end.

Example — frame "the selection bar after selecting a sentence":

```json
"state": {
  "place": { "page": 1 },
  "steps": [
    { "do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 0, "to": 62 },
    { "do": "wait", "for": "[data-testid=\"nr-selection-bar\"]" }
  ]
}
```

## 6. Names the new reader must expose

Fixtures and assertions find things by `data-testid`. The new reader's ids start with `nr-`; the old reader's `lab-…` ids are left alone. These are the fixed ones (designer default); add more as frames need them, in kebab-case, named for what the thing is, never for how it looks.

| `data-testid` | Element |
|---|---|
| `lab-root` (existing) with `data-new-reader="1"`, `data-reader-ready`, `data-theme`, `data-place` | The reader root (`app/src/lab/LabApp.tsx:7799-7814`) |
| `lab-root` with `data-nr-arrive="settle"` | The settle (`../spec/MOTION.md` M-01 (c), `app/src/lab/newReader/opening/styles.css` `nr-settle`): a book opened at its start with no book opening over it (a direct link, an own book) rises 10px into place over 360ms after the ready signal can already have come. LabApp drops the attribute with the first reveal (400ms). A step that clicks on the page first waits for it to be gone (`"gone": true`), so it acts on a page that has stopped moving (F335–F337) |
| `lab-root` with `data-nr-scroll="1"`, `data-nr-scroll-open="1"` | Scroll mode (`app/src/lab/newReader/delight/scrollMode.ts`): `data-nr-scroll` stands while Scroll mode is mounted, `data-nr-scroll-open` while its opening unrolls the sheet, which can begin after the ready signal. The sheet is clipped while it unrolls, so its text takes no click. A step that clicks on the sheet at the top of a chapter first waits for `data-nr-scroll`, then for `data-nr-scroll-open` to be gone (F056) |
| `nr-header` with `data-quiet="true" \| "false"`, `nr-header-back`, `nr-header-title`, `nr-header-chapter`, `nr-header-edition`, `nr-header-play`, `nr-header-aa`, `nr-header-t` | The top bar and its controls. `data-quiet` is `"true"` while the bar is quiet (`../spec/MOTION.md` M-09), else `"false"`. `nr-header-play` is the one button that draws ▶ or ■. |
| `nr-book`, `nr-page-left`, `nr-page-right`, `nr-running-head-left`, `nr-running-head-right`, `nr-folio-left`, `nr-folio-right`, `nr-progress` | The spread |
| `nr-sheet`, `nr-margin-left`, `nr-margin-right` | The margin reader |
| `nr-text` on every container of the book's running text: a page, a column, the margin reader's text column; plus `data-compare="flow"`. A passage quoted inside a card is `data-compare="flow"` without this id. | Book text (see `COMPARE.md` § 5, difference 2) |
| `nr-paragraph` with `data-paragraph="<index>"`, `data-chapter="<chapter number>"` and `data-anchor-id="<chapter number>:<index>"` | One paragraph. `data-paragraph` counts from 0 within the chapter. |
| `nr-audio-word` with `data-anchor-id="audio"` | The word being spoken, while narration is playing or paused |
| `nr-chapter-head`, `nr-initial`, `nr-primer-line`, `nr-primer-line-mark` (its ⁂), `nr-primer-line-primer`, `nr-primer-line-summary` | Chapter opening. The last two are the words "primer" and "summary" of the primer line, each a control. |
| `nr-chapter-end`, `nr-chapter-end-summary`, `nr-chapter-end-next`, `nr-chapter-end-quiz` | The chapter-end line and its links ("quiz me" only in a reader's own PDF) |
| A reader's own PDF that is not a Tinct book yet (slice S7; F330, F331): `nr-pdf-status-head`, `nr-pdf-stage` with `data-stage="loading" \| "scanning" \| "saving"` and `data-state="done" \| "now" \| "next"`, `nr-pdf-status-note`, `nr-pdf-status-line`, `nr-pdf-action` with `data-action="pages" \| "library"` | The sheet that stands in for the book (`app/src/lab/newReader/editions/NrPdfStatus.tsx`): "your PDF · 84 pages", one line per conversion stage (done, the current one, to come), the line that the reader may leave, a scan's error sentence and its two links. The sheet reports `data-reader-ready` as soon as it is drawn, in whatever stage production is in, so a frame of one stage waits for `nr-pdf-stage` with that `data-stage` and `data-state="now"` (F330) |
| Quiz me (slice S7; F335–F337): `nr-quiz-count`, `nr-quiz-question`, `nr-quiz-answer`, `nr-quiz-verdict` with `data-number="<the question's number>"`, `nr-quiz-feedback`, `nr-quiz-action` with `data-action="show" \| "next" \| "again" \| "retry"` | The quiz card's parts (`app/src/lab/newReader/editions/NrQuizCard.tsx`): the count or score, the open question, the reader's answer, the verdict of a question, its reply, and the links "show answer", "next question →", "try another quiz" and "try again" |
| `nr-selection-bar`, `nr-selection-<action>` (`actions`, `palette`, `ask`, `explain`, `simplify`, `more`, `highlight`, `note`, `remove`, and one per colour dot: `color-gold`, `color-rose`, `color-sage`, `color-sky`, `color-lavender`) | Selection bar and saved-highlight bar |
| `nr-more`, `nr-more-row` with `data-row="evaluate" \| "counterpoint" \| "copy" \| "share-image" \| "define" \| "show-page"` | The More list and its six rows |
| `nr-mark` with `data-kind="highlight" \| "note" \| "ai"` and `data-anchor-id="<mark id>"` | A marked passage in the book text (the highlight or the underline). One per mark, in reading order. On the state page the mark id is the fixture's `id` for that mark. |
| `nr-margin-number` with `data-kind="ai" \| "note" \| "highlight"` and `data-number="<the figure it prints>"`, `nr-margin-note` with `data-number="<the figure it prints>"` (a collapsed note line in the notes column of the margin reader), `nr-card` with `data-kind` (`ask`, `explain`, `simplify`, `evaluate`, `counterpoint`, `define`, `primer`, `summary`, `catch-up`, `note`, `quiz`), `nr-card-input` (the field inside a card: the ask or follow-up field of an AI card, the text field of a note card), `nr-card-remove` (the bin in a note card) | Margin numbers, margin notes and cards |
| `nr-panel` with `data-panel="contents" \| "notes" \| "search" \| "reading-now" \| "edition" \| "aa" \| "advanced" \| "font" \| "t" \| "book-settings" \| "main-version" \| "audio-settings" \| "ai-settings" \| "share"` | Any open panel, sheet or bottom card that is not an AI card. Inside the share panel: `nr-share-option` with `data-option="context" \| "highlight" \| "tagline"`, the three tick boxes ("Surrounding text", "Highlight colour", "Read free at tinct.app"). On the phone "Appearance" is the `aa` panel. |
| `nr-contents-tab` with `data-tab="contents" \| "notes"`, `nr-contents-search` (the search icon), `nr-search-input`, `nr-search-scope` with `data-scope="all" \| "book" \| "chats"` (the scopes of search), `nr-contents-row` with `data-label="<the row's name>"` and, on a chapter row, `data-chapter="<chapter number>"`, `nr-contents-crumb` with `data-label="<the crumb's full name>"`, `nr-notes-filter` with `data-filter="ai" \| "highlights" \| "notes" \| "all"`, `nr-notes-chapter` with `data-chapter="<chapter number>"` (the row of a folded or unfolded chapter in a long notes list), `nr-entry` and `nr-entry-remove` (one per row of the notes list), `nr-entry-type` (the entry's label: "Note", "Highlight", "⁂ Summary" …), `nr-contents-row-marks` with `nr-contents-row-highlights` and `nr-contents-row-notes` (a row's counts of the reader's marks; owner ruling 10 Dec 2026) | Inside the contents panel. `data-label` is the row's name alone, without range, status, count, page number or arrow: "Loomings", "Wisdom & Poetry", "Psalms", "Psalm 23", "Title page". A crumb's `data-label` is its full name ("Bible", "Old Testament", "Wisdom & Poetry", "Psalms"), also where the phone prints a short name (`../spec/INTERACTION.md` R-204). The testament names in the Bible's top view are headings, not rows, and carry no id. |
| `nr-aa-row` with `data-row="advanced" \| "font"` | The two rows of the Aa panel that open a sub-panel |
| `nr-menu-row` with `data-row="chat" \| "talk" \| "catch-me-up" \| "appearance" \| "book-settings" \| "audio-settings" \| "ai-settings" \| "profile" \| "library"`, `nr-settings-row` with `data-row="main-version" \| "reading-angle"`, `nr-settings-tab` with `data-tab="this-book" \| "general"` | The rows of the t menu, the rows of Book settings that open another panel, and the two tabs of AI settings |
| `nr-ribbon`, `nr-ribbon-play`, `nr-ribbon-back`, `nr-ribbon-forward`, `nr-ribbon-time`, `nr-ribbon-speed`, `nr-ribbon-label`, `nr-ribbon-return` (the link "back to the voice ↓") | The audio ribbon |
| `nr-talk`, `nr-talk-mute`, `nr-talk-minimise`, `nr-chat`, `nr-chat-input`, `nr-chat-mic` (the dictation microphone in the chat field) | Talk and chat |
| `nr-card` parts (slice S4 part a): `nr-card-label` (with `nr-card-label-mark`, the ⁂), `nr-card-close`, `nr-card-minimise`, `nr-card-quote` (the passage an Ask card quotes, `data-compare="flow"`), `nr-card-question`, `nr-card-answer`, `nr-card-source` (one per source of Evaluate and Counterpoint), `nr-card-input` (the card's follow-up field) and `nr-card-input-button` (its microphone, Talk and send), `nr-define-word`, `nr-define-sense`, `nr-card-scrim` (the phone's sheet scrim) | An AI card: Explain, Simplify, Ask, Evaluate, Counterpoint, define, primer, summary, catch me up |
| Chat (slice S4 part b): `nr-chat-thread`, `nr-chat-question`, `nr-chat-answer`, `nr-chat-divider`, `nr-chat-older`, `nr-chat-send`, `nr-chat-talk`, `nr-chat-close`, `nr-chat-minimise`, `nr-dictation-status` | The chat panel's parts and dictation's status line |
| Talk (slice S4 part b): `nr-talk-open` (the minimised Talk), `nr-talk-head`, `nr-talk-label`, `nr-talk-tab-label`, `nr-talk-body`, `nr-talk-orb`, `nr-talk-status`, `nr-talk-caption`, `nr-talk-heard`, `nr-talk-words`, `nr-talk-word`, `nr-talk-controls`, `nr-talk-speed`, `nr-talk-end`, `nr-talk-close`, `nr-talk-reconnect`, `nr-talk-tools`, `nr-talk-tool`, `nr-talk-link`, `nr-talk-strip-links` | Talk's parts |
| AI settings and states (slice S4 part c): `nr-ai-settings`, `nr-settings-label`, `nr-settings-input`, `nr-settings-hint`, `nr-settings-notice`, `nr-settings-per-action`, `nr-settings-reset`, `nr-settings-mic`, `nr-settings-file`, `nr-settings-upload`, `nr-length-head`, `nr-length-row`, `nr-length-choice`; `nr-ai-use` (the allowance line), `nr-top-up`, `nr-top-up-pill`, `nr-catch-up`, `nr-catch-up-entry`, `nr-wait-dots`, `nr-stream-caret` | AI settings, the allowance and top-ups, catch me up, waiting and streaming |
| `nr-panel-join` | The curved join between the bar and an open desktop panel (`../DESIGN-RULES.md` 9.2b): one element per join, 16 by 16 px, left join first. A panel flush with the window's edge has one; a phone panel has none |
| `nr-card-load` (the slim loading bar a card in the margin reader is while it waits for its answer: Anders, 17 Dec 2026), `nr-wait-u` (the 1px ink line that draws under the pressed control while a card's answer is on its way on the phone and on a page, where no card stands until then: Anders, 18 Dec 2026, ERRATA F094, F108, F110), `nr-wait-live` (the polite live region that says the answer is being prepared, then ready), `nr-card-holder` (the unseen holder of a card that is not shown yet; never a card), `nr-wait-line` (the one status line under the wait dots of the chat while an answer is pending), `nr-speed-tray` (the tray of speeds that opens from `nr-ribbon-speed`) | Waiting, and the speed tray |
| `nr-title-page`, `nr-edition-pill`, `nr-difficulty`, `nr-end-page` | Title page and The End |
| `nr-hint` | The key hint on entering full screen (F036) |
| `nr-notice` with `data-notice="<name>"` (`late-place`, `finding-place`, `guest-limit`, `offline`, `copied`, `removed`, `no-speech`, …) | Any one-line notice (limits, errors, "finding your place") |
| `nr-modern-wait`, `nr-modern-original`, `nr-modern-ready`, `nr-modern-switch` | The page that stands in for a page of Modern English not yet written (F298, F299) and its action "read the original meanwhile"; the line "modern english is ready · switch" (it stands inside `nr-progress`, in the place of the progress text; F300) and its action "switch" |
| `nr-selection-ask`, `nr-selection-explain`, `nr-selection-simplify`, `nr-selection-more`, `nr-selection-highlight` (the highlighter of a new selection, desktop), `nr-selection-color-<gold \| rose \| sage \| sky \| lavender>`, `nr-selection-note`, `nr-selection-remove`, `nr-selection-mark` (the bar's ⁂), `nr-tooltip`; `nr-more-row` with `data-row="evaluate" \| "counterpoint" \| "copy" \| "share-image" \| "define" \| "show-page"` and inside it `nr-more-label`, `nr-more-hint`, `nr-more-ast`; `nr-more-title`, `nr-more-quote`, `nr-close`, `nr-scrim`; `nr-card-label`, `nr-card-number`, `nr-card-choice` (a row of the chooser over a stack of numbers), `nr-margin-notes` (the notes column), `nr-card-grip`, `nr-card-minimise`, `nr-note-tool` with `data-tool="bold" \| "italic" \| "list" \| "ask"`; `nr-share-title`, `nr-share-card-head`, `nr-share-card-context`, `nr-share-card-passage`, `nr-share-card-foot`, `nr-share-option` with `data-option="context" \| "highlight" \| "tagline"` and `aria-checked`, `nr-share-option-label`, `nr-share-tick`, `nr-share-action` with `data-action="share" \| "copy" \| "download"`; `nr-notes-count`, `nr-notes-chapter` with `data-chapter` and `aria-expanded`, `nr-notes-chapter-title`, `nr-notes-chapter-count`, `nr-notes-more`, `nr-entry`, `nr-entry-page`, `nr-entry-remove`, `nr-notes-other-edition`, `nr-notes-show-other`, `nr-notice-action` | Slice S3 (added in its pull request, as this section allows): the selection bar's parts, More, the note card's parts, the share sheet, and the notes list's parts. A scrim is not a part over the page (`COMPARE.md` § 5, rule 6); `nr-tooltip` is |

Three attributes tell the compare script how to treat a region (`COMPARE.md` § 5):

| Attribute | On | Meaning |
|---|---|---|
| `data-compare="flow"` | every `nr-text` container | Book text. It may break into lines differently from the picture. |
| `data-compare="ignore"` | a region the app cannot hold still | Never compared. |
| `data-compare="anchored"` with `data-anchor="<anchor id>"` | every `nr-margin-number`, every `nr-margin-note`, every `nr-card` that opens from a passage on a desktop or tablet layout (under or over its line on the spread, beside it in the notes column), the `nr-selection-bar`, the `nr-more` list where it drops from the selection bar (desktop and tablet layouts; `data-anchor="selection"`), and the wash on the spoken word. A phone sheet is not anchored, and neither is the More list on the phone, where it is a bottom card. | The part is placed from a line of book text. The anchor id is the `data-anchor-id` of the passage it belongs to: a `nr-mark`, a `nr-paragraph` or `nr-audio-word`. `data-anchor="selection"` means the live text selection. `data-anchor-line="last"` goes on a part that hangs on the last line of the passage, not the first: a card that opens below its passage. |

### Parts that lie over the page

<!-- over-page:start -->
`nr-header`, `nr-progress`, `nr-panel`, `nr-card`, `nr-more`, `nr-selection-bar`, `nr-ribbon`, `nr-talk`, `nr-chat`, `nr-notice`, `nr-speed-tray`, `nr-tooltip`
<!-- over-page:end -->

These parts are drawn over the page, not in it. `compare.cjs` reads the ids between the two marker comments: where a visible element with one of these ids lies over a book-text region, that part of the region is compared to the pixel like the rest of the screen (`COMPARE.md` § 5, difference 2). The test id goes on the element that draws the part's surface, never on an invisible wrapper round it. When you add a test id for a new part that lies over the page (a tray, a menu, a dialog), add it between the markers in the same PR.

## 7. Existing test seams to reuse (do not rebuild these)

| Seam | Where | Use it for |
|---|---|---|
| Serving `dist` to a browser with every `/api` call stubbed | `app/scripts/check-reader-panels.mjs:56-134` (`boot()`) | The model for `serve.mjs` and for new acceptance checks |
| The library hand-off | `sessionStorage['tinct:lab-reader-handoff']`, `check-reader-panels.mjs:107` | Opening a book at a place |
| The reader-ready signal | `[data-testid="lab-root"][data-reader-ready="true"]`, `check-reader-panels.mjs:122` | Knowing the first page is laid out |
| Fake account data and sync | `app/scripts/lib/fakeUserData.mjs` | Signed-in states, cross-device position |
| A fake signed-in session | `app/scripts/check-follow-request-t-dot.mjs:42-46,93` | `account: "free" \| "premium"` |
| In-memory storage and scripted AI inside the page | `app/public/lab/try/reader-demo.js:1-67` | The harness's storage and AI stubs |
| Marking automated traffic | `app/scripts/lib/internalTraffic.cjs` (`markInternal`) | Any check that does reach production (`RELEASE.md` § 4) |
| Unit tests cannot reach the network | `app/src/test/noNetwork.ts`, wired in `app/vitest.config.ts` | Already on for every Vitest file |
| Static server for a build | `app/scripts/serve-dist.cjs` | The base of `serve.mjs` |
| Layout and view overrides | `?layout=phone\|desktop` (`app/src/lab/labRoute.ts:71-82`), `?view=two-page\|margin\|compare` | Forcing a layout |
| Stubbed narration voices and SSE chat answers | `check-reader-panels.mjs:69-84` | The shapes of canned narration and chat answers |

## 8. Building it in slice S0

1. `serve.mjs`, `fixtures.mjs`, the harness with storage, router, media, clock and ready signal.
2. Every id in `../states/states.json` is served. For a frame whose slice is not built yet, the page still becomes ready: it shows whatever the reader shows today for that book and place. For `layout: "library"` (F001, F003, which are `manual` and are not booted) the state page answers with the library page, the fixture's storage applied; that is built in slice S6, and before S6 nothing opens those two ids. For `layout: "board"` the state page answers with an empty page that is ready at once (§ 4, "The ready signal").
3. The 18 old-reader fixtures in `compare/old-reader.json` render the old reader (`newReader: false`). They use only storage, canned routes and production's own `lab-…` test ids, so they also render on a build that has no new-reader code at all (the base commit of slice S0); `COMPARE.md` § 8 depends on this.
4. The boot check passes: `node compare/compare.cjs --base http://127.0.0.1:3210/reader --boot` prints `boot: 0 of 342 fixture(s) failed the boot check` (the 9 manual frames are skipped and counted on the line before). With `--boot` the script opens every state that is not `manual`, waits for the ready signal, runs no steps and compares nothing. A frame fails on a state-page error, a blocked request or a page error.
5. Unit test `app/scripts/reader-states/fixtures.test.mjs` (run by `node --test` in the job `new-reader` of `.github/workflows/verify.yml`, `TESTS.md` § 7): every frame id has a fixture, every fixture validates, every `book` and `edition` exists in the registry or in `canned_files`.
6. The `verify-bundle.cjs` guards of § 2.

Acceptance of the state page in S0, recorded in `../PROGRESS.md` under S0: every one of the 351 fixtures validates (`validate-fixtures.mjs` prints `0 problems`), and every fixture that is not `manual` (342 of them) boots the state page to its ready signal with its steps skipped, with no state-page error and no blocked request (the command of step 4, with its last two lines). No frame has to pass the compare script in S0. The harness of S0 writes every canned file whose content the package gives (§ 2, the `canned/` row); a canned AI or chat answer is due in the slice that first judges a frame using it.
