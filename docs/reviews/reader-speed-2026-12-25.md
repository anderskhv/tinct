# How fast the new reader is, and what to do about it (25 December 2026)

## For Anders

- **Turning pages and opening menus is already quick.** Nothing there needs fixing first.
- **The long waits are at the start.** On a mid-range phone, a book opened from a link for the first time shows its first words after about 3 seconds; the next time, about 1.5 seconds.
- **From the library, the opening animation is the longest wait.** On the phone the page is ready about 2 seconds after the tap, but the reader gets it after 5.5 to 6.5 seconds. A tap already skips the rest.
- **Fixed in the draft PR:** a long chapter opened from its start shows its first words in 1.2 seconds instead of 2.0 on a slowed phone. No page break moved in the 162 phone layouts compared.
- **AI answers:** our own part is about 0.1 to 0.2 seconds in most cases. The rest is the network and the model, which I have not timed: that needs paid calls or the production logs.

**Your decisions**

1. May the opening animation be shorter once the page is ready? This is the biggest gain, and it changes something you approved.
2. May I split the reader's code so the phone downloads less before the first page? Nothing should look different, but it touches many files and needs its own PR.
3. May a reader who comes back mid-chapter see their page before the rest of the chapter is laid out? It is a clear gain, but it touches the saved place, so it needs its own careful PR.

## How it was measured

These are emulated devices, **not a real iPhone**. Playwright's WebKit is close to Safari but is not Safari.

- Phone: 390 x 844, 100 ms round trip, 9 Mbit/s. Chromium's processor is slowed four times. WebKit's cannot be slowed, so its phone numbers are a fast processor on a slow line. Desktop: 30 ms, 50 Mbit/s, full speed.
- Built app on this Mac, every AI and account route stubbed. Median (lowest–highest) in ms, five runs for opening and three for the rest. Old and new builds took turns.
- WebKit does not report long tasks. The service worker was off, so "warm" is the browser's own cache.
- Other work ran on this Mac. Treat differences under about 50 ms as noise.

```bash
cd app
node scripts/measure-reader-speed.mjs --dist <old dist> --compare <new dist> --runs 5
node scripts/compare-reader-page-maps.mjs --dist <old dist> --compare <new dist>
```

The page-break proof compared 54 places in three phone set-ups: WebKit and Chromium at 390 x 844, and WebKit at 320 x 568. That is 162 layouts and 3,138 pages, all alike in the final run. The committed script repeats 16 of those kinds of places by default; `--places` takes more. Earlier runs showed one to three differences each. They came from reading a map before it was finished, or from the WebKit variation described at the end, which the old build has too.

## Findings, ranked by time saved against risk

"Measured" numbers come from the runs above. Every expected gain is an **estimate**, except in row 1.

| # | What | Measured today | Cause | Fix | Gain | Risk |
|---|---|---|---|---|---|---|
| 1 | Long chapter opened from its start, phone | First words 2049 (Chromium), 1263 (WebKit) | Hyphens were planned for the whole chapter before its first page: `app/src/lab/LabNativePaginator.tsx`, `planTo` | **In the PR:** plan the opening pages first | **Measured:** 1169 and 1041 | Low |
| 2 | Fitting a chapter's last page, phone | 226 long chapter, 65 ordinary (Chromium) | The hidden chapter was laid out again for every try: `LabNativePaginator.tsx`, `finish` | **In the PR:** put it back after the fit | **Measured:** 2 and 1, in the background | Low |
| 3 | Library to an opened book | Phone: ready 2323, opened 6514 (Chromium); ready 1915, opened 5584 (WebKit). Desktop: ready 475, closed book in place 2207 (Chromium); its cover then swings open for another 700 | The animation runs its full length after the page is ready: `newReader/opening/phoneOpening.ts:182` | Shorten it once the page is ready | 1 to 3 s | Visible; your decision |
| 4 | The same on desktop in WebKit | Ready 803, book moves 3001 | The cover waits for smooth frames, up to 2.5 s: `newReader/opening/phoneHold.ts`, `PHONE_HOLD_CAP_MS`. Uneven frames after loading are the likely reason | Check in real Safari, then lower the limit | Up to 2 s | Low to medium; can bring back a choppy start |
| 5 | First visit on a phone | 3103 to first words, 125 requests, 2.5 MB | The main script is 1.2 MB (375 KB compressed) and is the last file waited for. Accounts, voice and the catalogue load with it | Split out what the first page does not use | 0.3 to 0.8 s | Medium: many files |
| 6 | Returning mid-chapter in a long chapter, phone | About 4.4 s until ready (single run, Chromium) | The whole chapter is laid out before the saved page shows: `LabNativePaginator.tsx`, `headFirst` | Show the saved page first | 1 to 3 s in long chapters | High: touches the saved place |
| 7 | Work after the first page, phone | About 1.1 MB downloaded and about 1 s of processor time on a first visit | Both whole editions are downloaded to verify the name cards: `app/src/services/characters/characterCards.ts:272` | Verify when the book is built and ship the result | About 1 s of quiet | Medium: changes the check |
| 8 | Scroll to Book, desktop | 815 (Chromium), 586 (WebKit) | The book's pages are laid out only once chosen | Lay them out while idle | About 0.5 s | Medium |
| 9 | First AI card soon after opening, phone | First card: words after 433 and 726; second card 201 and 187. After 12 s of rest the first took 247 and 221 (Chromium, single runs) | Not the card's code, which is already loaded. The reader is laying out text in the background: about 1 s of `getClientRects` in `LabNativePaginator.tsx` runs in the way | Let the background layout wait while the selection menu or a card is open | 0.2 to 0.5 s, in the first seconds after opening | Low |
| 10 | Next chapter, phone | 421 (Chromium), 231 (WebKit) | The new chapter is put on screen in one long step | Prepare more of it beforehand | 0.1 to 0.2 s | Medium |
| 11 | Start of a swipe fold, phone | 181, range 83–334 (Chromium); 16, then one 101 ms frame (WebKit) | The neighbouring page is built on the first finger movement: `newReader/audio/NrPageSlide.tsx:332` | Build it when the finger lands | 0.05 to 0.1 s | Medium: an approved gesture |

## All measured times

First words on screen, from the address being opened:

| | Old | With the PR |
|---|---|---|
| Phone, Chromium, first visit | 3103 (3087–3211) | 3072 (3019–3103) |
| Phone, Chromium, again | 1512 (1482–1531) | 1435 (1419–1463) |
| Phone, Chromium, long chapter from its start | 2049 (1978–2060) | 1169 (1161–1206) |
| Phone, WebKit, first visit | 2400 (2396–2409) | 2399 (2394–2411) |
| Phone, WebKit, again | 1126 (1123–1143) | 1126 (1112–1130) |
| Phone, WebKit, long chapter from its start | 1263 (1211–1320) | 1041 (1037–1056) |
| Desktop book, Chromium, first visit | 688 (685–700) | 685 (671–702) |
| Desktop book, WebKit, first visit | 856 (848–864) | 857 (847–866) |

- The PR does not change the desktop book. Its warm Chromium time jumps between about 340 and 650 in either build, so I draw nothing from it.
- An ordinary opening gains little or nothing. The real gain is in long chapters.
- Scroll's opening was timed once only: 652 first visit and 313 again (Chromium), 802 and 347 (WebKit).
- Layout shift was 0.0003 or less everywhere. The longest task on opening was about 200 on the phone and 345 on the desktop book.
- After a first opening, the phone answers a press at once. In the long chapter it keeps working in the background until about 7.6 s (8.1 s before).

Presses, old build, Chromium / WebKit:

| | Phone | Desktop book | Scroll |
|---|---|---|---|
| Page turn | 52 / 45 | 51 / 73 | – |
| Contents opens | 67 / 25 | 45 / 24 | 48 / 34 |
| Jump from Contents | 214 / 127 | 61 / 104 | 109 / 574 |
| Next chapter | 421 / 231 | 60 / 80 | – |
| Text size | – | 32 / 41 | 121 / 177 |
| Book to Scroll | – | 138 / 500 | – |

The PR moved none of the phone's press times beyond their spread. Not measured: opening a note, and text size on the phone.

## AI answers

| Part | Time | Basis |
|---|---|---|
| Press to card | 20–86, except the first card on the slowed phone: 265 | Measured |
| Press to request sent | 16–113, except that first card: 426 | Measured |
| Press to words, with an instant stub answer | 65–206, except that first card: 868 | Measured, Explain and Simplify only |
| Worker: sign-in, limits, book context | Not measured | Logged in production as `auth_access_ms` and `context_ready_ms` |
| Model | Not measured | Logged as `provider_headers_ms` and `first_text_ms` (`app/src/worker/routes/chat.ts:171`) |

- Define, Primer, Summary and Chat were read in the code, not timed. Explain, Define and Simplify use the small, fast model. Chat uses the larger one. Primer and Summary are often already stored and then need no model.
- Phone cards show the dancing stars until the **whole** answer is there. That was your choice. It means the wait is for the last word, not the first. Showing words as they arrive would shorten the felt wait, but it changes the design.
- Next step: read those four figures from the production logs. They hold timings, not what readers wrote.

## Tried and dropped

- Two ways of laying out fewer trial pages saved about 15–20% but moved page breaks in WebKit.
- Decoding the desktop book's pictures ahead of time showed no clear gain.

## Also found

- **WebKit can break a chapter's pages in two slightly different ways from one opening to the next.** Seen in The Republic 2, Crime and Punishment 3 and a chapter of Bold Conjectures. It happens in the old build too. The cause is not found; it looks like timing while the page loads. Worth its own investigation, because it concerns page breaks.
- `app/src/services/characters/characterCards.ts` lists three books twice (Frederick Douglass, Gilgamesh, Heart of Darkness), and the later line wins. For Frederick Douglass that looks like the older version.
- `check-new-reader-opening-frames.mjs` cannot run its video steps with a current ffmpeg, which no longer accepts `-vsync`.
- Not looked at closely: how often the reader's main component redraws, and the paint cost of paper, shadows and blurs.
