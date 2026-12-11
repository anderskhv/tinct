# Triage of the remaining read-through bugs

What this is: each bug that `READ-THROUGH-2.md` left open, checked again on production on 11 Dec 2026 (07:40–08:40 UTC, deploy of `9e14b6e26f`, which already carries the fixes for bugs A, B, C, D, E, F and most of 6). For each bug: is it real, what causes it, how often it happens, how bad it is for a reader, and what the fix would be. Nothing was fixed here.

How to use it: read the table first. Each section below gives the evidence. "Size" means: small = a few lines and a check; medium = a day or less; large = several days.

## Summary

| Bug | Real? | How often | How bad for a reader | Fix size |
|---|---|---|---|---|
| 14 Bible slow open | **Yes.** About 6 s of blank page, not 13 s any more | **Every** first opening of the Bible from the library on a computer in the two-page view (15 of 15 runs). Later openings: under 1 s signed out, 0.9–2.2 s signed in | Annoying: looks broken on the first visit to the Bible | Small (one line) |
| 15 Chat panel over the right page | **By design.** The approved frames draw it this way | Every chat on the two-page view | Annoying while you want to read the covered page; not a defect against the design | Owner's choice; medium if changed |
| 16a "Cancel" flashes while the voice plays | **Yes** | At every change of recorded sentence group, every 5–15 s of listening (3 times in 32 s measured). Visible for about 0.1 s on a fast computer, longer on a phone | Cosmetic, a little alarming | Small |
| 16b Voice starts ~7 s after ▶ | **Yes, but only for text nobody has listened to before.** Already-made narration starts in about 1.4 s | Every first listen of a passage in a voice | Annoying | Medium |
| 16c 175 narration requests | **Not excessive in cost.** Most are cheap file reads or browser-cache hits; one habit costs money (see 16c) | — | None for the reader | Small (optional) |
| 17 Typography (4 of 5 points) | **Yes**, four small points; the fifth (thousands comma) is now a deliberate choice | Points a, b on chapter openings; c on some facing openings; e while listening over a mark | Cosmetic | Small each |
| 6 Folios (remaining part) | **Yes, much smaller:** a page's number can differ by 2 depending on how you reached it | Opening a chapter directly on a device that has not yet laid out the chapters before it | Cosmetic | Medium (or accept) |
| B Psalm initial lines in the margin reader | **Fixed** on production | — | — | — |
| Crime and Punishment size mismatch | **The check is wrong, not the text.** The live text is identical to the source | The check has failed after every deploy since 2 Dec | None for readers; it hides real failures | Small |
| New: return to a book lands one page on | **Yes** (found while testing 14) | Every time someone opens a book, does not turn a page, leaves, and comes back | Medium: they miss the first page or spread | Small |

## Bug 14: the Bible opens to a blank page for about 6 seconds

**Real.** On a computer, the first time a reader opens the Bible from the library, the screen shows empty linen for about 6 seconds, although the Bible itself is ready in under a second.

**What happens.** Tapping a cover in the library starts the "book opening" motion: a picture of the cover is laid over the reader page, and it waits for the reader to say "my first page is ready, swing the cover open" or "no opening needed, go away". For the Bible neither message is ever sent on the two-page view, so the overlay waits until its safety timer (6 s) runs out, then fades.

- `app/src/lab/LabApp.tsx:9411`: the reader only treats a book as an "opening" book if it is **not** the Bible (`(book.bookId || 'bible') !== 'bible'`), so it never says "ready" for the Bible.
- `app/src/lab/LabApp.tsx:9455`: but the "go away" message is only sent when `nrFront?.mode === 'land'` is false, and that mode was set for the Bible too (line 616, from the library's "first opening" flag). So it never says "go away" either.
- `app/src/lab/newReader/opening/openingScene.ts:156`: `OPENING_GIVE_UP_MS = 6000`, the safety timer that finally clears it.
- The opening's own trace confirms it: on every slow run `ready` was never called and the overlay ended at 6.45–6.89 s after the tap, while the reader had been ready since 0.7 s.

On the phone and in the margin reader the reader turns the landing into a different mode at once, which does send "go away", so they do not wait (phone: overlay gone after about 1.3 s).

**How often (production, headless browsers, each run a fresh browser with an empty cache):**

| Case | Runs | Text on screen after the tap |
|---|---|---|
| Computer, two-page view, Bible never opened before, signed out | 10 | median 6.5 s (6.45–6.60 s); reader itself ready at 0.7–0.8 s |
| Same, after reading Moby-Dick in the margin reader first (as in the read-through) | 5 | median 6.6 s (6.46–6.89 s) |
| Computer, Bible opened again (it now has a place) | 10 | median 0.5 s (0.45–0.65 s) |
| Computer, signed in, Bible with a saved place | 8 | 0.9–2.2 s (median 1.5 s) |
| Phone, signed in, Bible with a saved place | 3 | 3.7–4.1 s |
| Computer, Frankenstein first opening (control) | 5 | median 1.15 s |
| Phone (WebKit, iPhone 13 profile), Bible first opening | 6 | median 3.3 s (2.8–4.0 s) |
| Phone, Bible again | 6 | median 3.8 s |
| Phone, Frankenstein first opening (control) | 3 | median 6.2 s |

So on a computer it is 15 slow out of 15 first openings, and 0 slow out of 18 later ones on a computer. The phone numbers are about the phone reader's own speed in this test machine's WebKit, not this bug (Frankenstein is just as slow there), and are worth a separate look on a real phone.

**Why it was 13.4 s once.** That run (M11) was on the deploy before `9e14b6e26f`. At that time the reader's start waited for three things one after another, up to 1.5 s + 4 s + 4 s, before drawing anything; `9e14b6e26f` (#1044, "the independent startup waits run together") made them run side by side. The 6 s blank is what is left. No run today went over 7 s.

**Severity:** annoying, not blocking. It happens exactly once per reader per device (the first time they open the Bible), but it is the first impression of the Bible, and 6 s of empty page looks like a crash.

**Fix (small):** make line 9455 use the same Bible-aware condition as line 9411 (`const nrOpeningLands = nrFrontLand || nrFirstFront`), so the reader says "go away" for the Bible and the page shows in under a second. Or give the Bible the same opening as other books. Add the case to `scripts/check-new-reader-opening.mjs`.

## Bug 15: on the two-page view the chat panel covers most of the right page

**By design, not a bug.** The panel is 440 px wide, fixed to the right edge of the window (`app/src/lab/newReader/ai/chat/NrChatPanel.tsx:41`, `NR_CHAT_WIDTH = 440`; on a 1440 px window that is exactly x 1000–1440). The approved frames draw exactly this: `frames/09-asking/F183-d-chat-spread.png` and `F184-d-chat-spread-thread.png` show the right page cut off under the panel. `progress/S4.md` records it as "440 px, flush right ... no scrim", and design rule 9.3 says the desktop chat panel does not dim the page.

**How often:** every chat opened on the two-page view.

**Severity for a reader:** annoying when the question is about something on the right page; a click on the page closes the panel, so nothing is lost.

**What it could do instead (owner's decision):** (1) keep it; (2) slide the book left while the panel is open so both pages stay readable (on 1440 px there is not room for a 1312 px book and a 440 px panel, so the book would need to shrink about a third); (3) show one page while chatting. Option 2 or 3 is medium work and changes an approved frame.

## Bug 16: narration

### 16a. The ribbon shows "Cancel" for a moment while the voice is playing

**Real.** Narration is recorded in short sentence groups. Every time one group ends and the next starts, the player marks itself "pending" until the next recording sounds (`app/src/lab/useLabListen.ts:1573`, `setPending(andPlay)`). The ribbon treats "pending" as "still preparing": it shows the spinner and the word "Cancel" and stops showing the pause sign (`app/src/lab/LabApp.tsx:9733-9734`, `playing={listen.playing && !listen.pending}` and `loading={!!(listen.pending || ...)}`). The player also offers a delayed `loading` flag (shown only after 150 ms) precisely so short gaps do not flash, but the ribbon reads the raw `pending` flag.

**How often:** at every group change. In a 32 s play of Moby-Dick chapter 23 on a computer it flashed 3 times (at 8.7 s, 18.7 s and 32.6 s, each exactly when the next recording started), about 0.1 s each. On a phone or a slower connection the next recording takes longer to start, so the flash lasts longer, which is when the read-through caught it on a screenshot.

**Severity:** cosmetic. The button still pauses (its handler does not change), but "Cancel" mid-listening looks like something went wrong.

**Fix (small):** let the ribbon show "preparing" only before the voice has first started (or use `listen.loading`, the delayed flag), and keep the pause sign through a group change.

### 16b. The voice starts about 7 s after ▶

**Real, but only for passages being narrated for the first time.** Two real plays (signed in, computer):

| Play | Tap → voice | Where the time went |
|---|---|---|
| Moby-Dick ch 23, already narrated before | **about 1.4 s** | narration request 0.7 s (it answers "ready"), audio file 0.5 s, the rest in the browser |
| Moby-Dick ch 97, never narrated before | **5.6 s** | narration request 4.35 s, of which the voice provider (and checking its result) took 2.24 s (`generationMs`) and our own server work around it about 2.1 s; then the first audio file 1.1 s; browser about 0.2 s |

So for a fresh passage, the provider is roughly 40 % of the wait and our own chain roughly 60 %:

- **Our server around the provider (~2 s).** Before the provider is called, the Worker reads the stored recordings, takes a lock so two readers never pay for the same sentence, and reserves budget (several round trips to Cloudflare's storage and coordination service, `app/src/worker/routes/narration.ts` around lines 1340–1380); after, it reads the store again, writes the audio and its timing data, and updates the chapter's map (lines 1440–1455). Each is reasonable on its own; together they roughly double the wait.
- **The first audio download (1.1 s against 0.5 s when warm).** At the very moment the first recording is fetched, the player fires four more narration requests (the next groups, and the opening of the *next chapter*), which compete with it.
- The read-through's 6.8–7.5 s were all first listens (chapter 23, chapter 42, Psalm 23 in Berean Standard, then in World English, a different text), so the provider was probably slower that night than in this one sample.

**Severity:** annoying; it is the moment a listener decides whether the feature works.

**Fix (medium):** (1) start downloading the first recording before the look-ahead requests (delay those by a second or until the voice sounds); (2) let the provider's audio be streamed straight to the reader while it is stored, instead of store-then-download; (3) pre-make the first sentence group of each chapter's opening (the most common start) ahead of time. (1) is small; (2) and (3) are medium.

### 16c. Is 175 requests for 1 min 18 s of listening too many?

**No, mostly.** By kind:

- `/api/audio-file` (85): each sentence group is one file of a few seconds, and the browser asks for some files twice (once to keep a copy in memory, once when it plays; the second comes from the browser's cache in 3–4 ms). Cheap reads.
- `/api/narration/ensure` (40): one per sentence group, plus look-ahead. Only the ones that make new audio cost money; the rest answer "ready" from storage.
- `/api/audio-manifest` (31): not narration. Every chapter the reader loads checks for an old-style recording (`app/src/lab/labSource.ts:319`); the read-through loaded many chapters and editions.
- `/api/narration/voices` (13): one per page load (`LabApp.tsx:1006`); the read-through loaded the reader about 13 times.

**One habit does cost money:** pressing ▶ also asks the server to make the opening of the **next** chapter (seen in the chapter 97 play: chapter 98's opening was generated, 1.25 s of provider time, before the reader had heard 1 s of chapter 97). For a listener who stops after a minute, that is paid audio nobody hears. Suggest warming the next chapter only near the end of the current one (small).

## Bug 17: page typography

Four of the five points are still there on production; the fifth was settled on purpose.

| Point | Still there? | Evidence today | Cause and fix |
|---|---|---|---|
| a. A short first paragraph: the next paragraph's first line wraps beside the initial | **Yes** (ch 23 margin "When on that shivering…"; ch 42 spread "Aside from those…") | Screens of ch 23 in the margin reader and ch 42 on the spread | The initial is a box three lines deep floated to the left (`app/src/lab/newReader/core/styles.css:589-596`); a two-line first paragraph leaves room beside it for the next paragraph. Fix (small): when the first paragraph is shorter than the initial, make the next paragraph start below it, or use a two-line initial for it. Owner to say which looks right. |
| b. Chapter 37's first left page ends about 1.5 lines above the right page | **Yes**: left page's last line at y 739, right page's at y 788 (49 px, 1.5 lines) | ch 37 spread at 1440 × 900 | The chapter heading's height is not a whole number of lines, so the left page fits one line fewer and leaves a gap. Fix (small): round the heading block to whole lines. Chapter 42 shows the same thing at half a line. |
| c. A facing chapter opening stops short of the foot | **Yes, less**: Psalm 24 opposite Psalm 23 (World English) now stops about 1.5 lines short (it was 3) | Psalm 23/24 spread | Same cause as b for the facing opening's heading. Same fix. |
| d. Folios with a thousands comma ("2,170") | **Kept on purpose** | Commit `a1dd5e6fdb`: "Thousands comma kept (N-04)" | Not a bug any more. |
| e. While the voice plays, a mark's underline breaks into pieces | **Yes** (from the read-through's picture r2-m15; not re-played here to save narration) | `r2-m15-audio-playing.jpg`: "cold_ malicious_ waves" | An AI mark's underline is painted on each word including the space before it (`newReader/marking/styles.css:785-791`); while narration plays, the words are redrawn as "hearing" words whose own background rule (`lab.css:425-428`, also `!important`) wins, and the spaces are no longer inside them. Fix (small): let the mark's underline win inside hearing words and keep the space in the word. |

**Severity:** cosmetic for all. How often: a and b on chapters whose first paragraph is short or whose opening page lands on the left; e on every listen over a marked passage.

## Bug 6: folios, the part that remains

**Real, but small.** The read-through found Moby-Dick chapter 42's first spread numbered 294/295 when turned to and 322/323 when opened directly (28 pages apart). Production now (31 of 31 checks pass in `scripts/check-new-reader-spread-bible.mjs` run against tinct.app):

- turned to from chapter 37 in one browser: **354/355**;
- opened directly in a **fresh** browser: **356/357** (and 356/357 again after a reload);
- chapters 37 and 40 opened directly match their turned numbers exactly (314/315, 324/325).

**Cause:** a chapter's first page number is the pages of all chapters before it, counted as *measured on this device* where they have been laid out, and *estimated* where they have not (`app/src/lab/newReader/core/folios.ts:19-24`, which says so: "The estimate of a chapter not yet laid out here stays an estimate"). The estimate for chapters 1–41 is two pages off what chapters 37–41 actually take, so the same page changes number once the reader has paged through those chapters.

**How often:** whenever a reader jumps into a chapter on a device that has not laid out the chapters before it (most first visits by link, contents or Continue on a new device). The difference is a few pages, not dozens.

**Severity:** cosmetic.

**Fix:** accept it (folios are guidance, not citations), or (medium) ship the page counts per layout with the book so every device numbers alike.

## New bug B: the margin reader's Psalm initial

**Fixed on production.** `scripts/check-new-reader-margin-bible.mjs` against tinct.app: 20 of 20, including B1 ("the verse lines beside the initial start at its edge, none under it", gaps 12 px). Psalm 23 in the margin reader shows "Psalm of David. / The LORD is my shepherd; / I shall not want." beside the initial, nothing hidden. Fixed by `a1dd5e6fdb` (#1048).

## Crime and Punishment: 4,674 bytes against 4,715

**The live text is right; the check is out of date.** The failing file is the chapter list (`manifest.json`) of `crime-and-punishment-original-en` (4,715 bytes in the source) and `-modern-en` (4,713). Since chapter packs (#955, 2 Dec 2026) the build serves a newer list that points to packs of chapters instead of one file per chapter (format v2, 4,674 and 4,672 bytes). The "production-content" job of `.github/workflows/verify-crime.yml` checks the live site without building first, so `app/scripts/lib/chapterFiles.cjs:41` (`servedFile`) falls back to the unbuilt source file and compares byte for byte.

- Every live chapter (all 82, both English editions) was downloaded from tinct.app, unpacked and compared with the source chapter files: **0 differences**.
- The byte mismatch first appears on the run for `c918953c4f` (chapter packs) and on every deploy since. Before that, from 6 Nov to 2 Dec, the same job was already failing for another reason (a character card did not appear within 15 s). The last success was 23 Oct. So this check has been red for five weeks and is not guarding anything.

**Fix (small):** build before comparing in that job (as its pull-request job does), or compare chapter content (`readChapter`) instead of raw manifest bytes. Then see whether the older character-card timeout comes back.

## New: coming back to a book you only glanced at skips a page

Found while measuring bug 14. Steps: open a book from the library (first time), do not turn a page, go back to the library, open it again. **Expected:** the same first page. **Actual:** the page after it. The Bible came back at Genesis 1:9 (two-page spread 2/3, "43 % of chapter") instead of 1:1; Frankenstein at paragraph 3, word 98 instead of the start. Seen 3 of 3 times.

**Cause:** on a first opening the reader deliberately stores no place until the first page turn. The library then falls back on the reading log, whose marker is the **end** of the last page seen (`app/src/readingMemory/recorder.ts:74-75`, `pageEnd`), and opens the book there (`app/src/preReader/libraryRecap.ts:272-273`).

**Severity:** medium (the reader misses the page they had not read yet; on the Bible it is the first eight verses of Genesis).

**Fix (small):** let Continue resume at the start of the last page seen (the log already keeps its range), or store the place on the first opening once the reader has stayed a few seconds.

## How this was measured

- Production `https://tinct.app` with the new reader on, headless Chromium at 1440 × 900 and headless WebKit with the iPhone 13 profile, every browser marked as Tinct's own traffic (`markInternal`). Timing runs used no request routing, so the browser cache behaved normally; each run started in a fresh browser (empty cache).
- "Text on screen" = the reader says it is ready **and** the opening overlay is gone or transparent. The opening's own trace (`window.__tinctOpeningLast`) gave when it started, whether the reader said ready, and when it ended.
- One test account `qa-bug-triage-…@test.tinct.app` (made with `app/scripts/lib/testAccounts.cjs`) for the signed-in runs and the two narration plays; deleted at the end.
- Paid use: no AI request was sent. Narration: two plays, about 45 s of already-made audio (chapter 23) and 9 s with new audio (chapter 97 and the warmed opening of chapter 98).
