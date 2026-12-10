# Designer defaults — one list of every decision the designer made

What this file is: every rule in this package that is marked "(designer default)", collected in one table per subject. A designer default is a decision the designer made where the owner gave no ruling and production had no answer.
When to read it: once before you start, and whenever you meet the mark "(designer default)" in another file.
This file is an index. The rule itself stands in the file named in the column "Where it stands", and that file is where you read its exact values.

## How firm a designer default is

1. **Every row is binding.** Build it exactly as written, like any other rule. The mark says where the decision came from. It does not say the decision is open.
2. Do not replace a designer default with your own idea, with production's behaviour, or with what a frame seems to show. Do not ask about it and do not list it as a question.
3. A designer default has the rank of the file it stands in (`README.md` § 4). If a higher file contradicts it, the higher file wins, and you write the case in `QUESTIONS.md`.
4. The column "Frames" names the frames that show the decision. "—" means no frame shows it: the row is then the only source, and it is still binding.
5. If you find the mark in a file and no row for it here, the mark still binds. Add the row in the same pull request.

The list has 236 rows.

## 1. Behaviour

Each rule is written in full in `spec/INTERACTION.md` under its number. The line here says what the rule decides.

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-001 | `spec/INTERACTION.md` R-036 | The order in which Escape closes things | — |
| D-002 | `spec/INTERACTION.md` R-037 | `?` opens the command list | F036 |
| D-003 | `spec/INTERACTION.md` R-038, R-039 | Tab order; opening a card from the keyboard | F304 |
| D-004 | `spec/INTERACTION.md` R-040 | Held page keys never queue turns | — |
| D-005 | `spec/INTERACTION.md` R-043 | Cards scroll inside; the page behind is frozen | F083, F189 |
| D-006 | `spec/INTERACTION.md` R-061 | Header lit while a panel is open or focus is in it | F111, F304 |
| D-007 | `spec/INTERACTION.md` R-071 | Where focus lands when a panel opens (other than contents and search) | F111, F128 |
| D-009 | `spec/INTERACTION.md` R-084 | A phone card opened from another replaces it | F153, F165, F166 |
| D-010 | `spec/INTERACTION.md` R-097 | The "copied" line and its `2000 ms` | F097, F099 |
| D-011 | `spec/INTERACTION.md` R-121 | A follow-up from a define card becomes a saved Ask | F091 |
| D-012 | `spec/INTERACTION.md` R-154 | Priority between quiet lines | — |
| D-013 | `spec/INTERACTION.md` R-165 | Marks and cards work on both Compare pages | F324 |
| D-014 | `spec/INTERACTION.md` R-179, R-180, R-181 | Accessible names for marks; live-region politeness; no announcement of the word marker | F085, F213, F304 |
| D-205 | `spec/INTERACTION.md` R-203 | Where the contents list stands when it opens: the current chapter's row is the sixth row from the top on desktop and tablets and the eighth on the phone, or the list stands at its end, with 50px (phone: 134px) of paper under the last row. | F111, F113, F120, F121, F126, F127 |
| D-206 | `spec/INTERACTION.md` R-204 | Short names for every crumb but the last in the phone's Bible breadcrumb ("Old Test.", "Wisdom", …); the last crumb is cut with "…" when the line still does not fit | F125–F127 |
| D-207 | `spec/INTERACTION.md` R-127 | In the Bible's contents "Bible" and the testament's crumb both open the top view; a view reached by a crumb or a row opens at the top of its list | F118, F119, F124, F125 |
| D-209 | `spec/INTERACTION.md` R-153 | A link's hand-over (`#scene=…&sel=…`) is taken in the edition the link names, when the book has that edition; production takes it only in Modern English. | F054 |
| D-210 | `spec/INTERACTION.md` R-100 | A card that a link opened on arrival does not end the first visit: the first-visit hint stays while that card shows its answer. | F054 |
| D-223 | `spec/INTERACTION.md` R-147 | Where the passage stands after a jump from notes & highlights is production's, unchanged; the frame shows one possible position. | F050 |

## 2. Motion

Each motion is written in full in `spec/MOTION.md` under its number, with every value. The line here names what was defined.

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-015 | `spec/MOTION.md` § 0.4 | reduced-motion cross-fade length `200 ms` `linear` | — |
| D-016 | (retired) the closed book sized as the title page's right page | Retired by the owner ruling of 9 Dec 2026 (owner round 1), item 11, option A: the closed book is the open book's right half, and its timings are the approved prototype's (`spec/MOTION.md` M-01). | — |
| D-017 | (retired) phone opening: `520 ms` grow, then leave by M-07 at once, total `840 ms` | Retired by the same ruling: the phone's opening is `spec/MOTION.md` M-02. | — |
| D-018 | `spec/MOTION.md` M-04 | resolve fade `240 ms` `ease-out`; page swapped without a turn when a late place arrives | F037–F043 |
| D-019 | `spec/MOTION.md` M-06 | the backward turn (mirror image) | F023, F238, F305 |
| D-020 | `spec/MOTION.md` M-07 | plays on release, no finger-follow; a vertical swipe slides horizontally | F024, F025, F243 |
| D-021 | `spec/MOTION.md` M-08 | jumps are instant | F017–F019, F235 |
| D-022 | `spec/MOTION.md` M-09 | lit → quiet `240 ms`; `3000 ms` pointer idle; margin reader thresholds `24px` down / `8px` up; lit while a panel is open; lit at a chapter end | F018, F021, F022 |
| D-023 | `spec/MOTION.md` M-10 | all panel timings: bar `120 ms`, unroll `220 ms`, content `120 ms` after `80 ms`, scrim `220 ms`, close `160 ms`, panel switching, content swaps | F111, F112, F141, F146, F155, F156, F295 |
| D-024 | `spec/MOTION.md` M-11 | dismiss `160 ms` `card-in`; scrim out `160 ms` | F068, F090, F093, F107, F152, F165, F188, F308 |
| D-025 | `spec/MOTION.md` M-12 | phone t menu and full-page contents timings | F113, F124, F130, F136, F157 |
| D-026 | `spec/MOTION.md` M-14 | primer and summary cards growing from their link; closing into the selection origin; two cards swapping; card removed on page turn; no height animation while streaming; margin-reader expand `220 ms` / collapse `180 ms`; margin-reader arrival `180 ms` | F027, F033, F077, F079, F088 |
| D-027 | `spec/MOTION.md` M-15 | the page fading to `.78` in `200 ms` | — |
| D-028 | `spec/MOTION.md` M-17 | the seed used while selecting; the left-to-right wipe `140 ms` per line with `60 ms` stagger; colour cross-fade `120 ms`; removal fade `160 ms` | F069, F071–F076 |
| D-029 | `spec/MOTION.md` M-18 | thin pass fading in `320 ms` `ease-out` | F088, F091, F102 |
| D-030 | `spec/MOTION.md` M-19 | underline and number drawn at the first save while the card stays open | F077, F078, F080, F081 |
| D-031 | `spec/MOTION.md` M-20 | More unrolling from the bar in `160 ms` | F063–F068 |
| D-032 | `spec/MOTION.md` M-21 | e-ink: the wash is `rgba(0,0,0,.16)` | F213–F218 |
| D-033 | `spec/MOTION.md` M-23 | ribbon in `240 ms` / out `160 ms`; controls fade; label cross-fade `120 ms` | F213–F215, F219, F221, F223, F233 |
| D-034 | `spec/MOTION.md` M-25 | how "back to the voice ↓" returns; the reduced-motion replacement for the glide | F234–F247 |
| D-035 | `spec/MOTION.md` M-26 | every value of the quiet line: `240 ms` in after `400 ms`, `160 ms` out, `120 ms` progress swap | F042–F053, F300 |
| D-036 | `spec/MOTION.md` M-27 | card shrinking to its number's point; number fade `160 ms` | F085–F087 |
| D-037 | `spec/MOTION.md` M-29 | caret blink `1000 ms` | F109, F194 |
| D-038 | `spec/MOTION.md` M-30 | theme colours changing over `180 ms` | F146, F152, F316–F320 |
| D-039 | `spec/MOTION.md` M-31 | layout change fade `240 ms`; edition change `120 ms` out / `240 ms` in | F146–F154, F295–F297, F306, F307 |
| D-040 | `spec/MOTION.md` M-32 | no linked hover highlight between the two pages | F323–F325 |
| D-041 | `spec/MOTION.md` M-33 | minimised strip fade `160 ms`; "moved to chapter 2 · undo" stays `6000 ms` | F180, F185, F190, F198–F208, F258, F259 |
| D-042 | `spec/MOTION.md` § 10 | full-screen hint stays `4000 ms` | — |

## 3. New behaviour

Each item is written in full in `states/NEW-BEHAVIOUR.md` under its number.

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-043 | `states/NEW-BEHAVIOUR.md` N-04 | Page of a mark in chapter c = first page of c + `Math.floor(wordsBeforeMark / wordsPerPage)`; when chapter c's text is not in memory, use the first page of c. `wordsPerPage` is `measuredWordsPerPage` in a paged layout; in the margin reader it is the value stored for the two-page layout on this device, and 300 when none is stored. | F020–F023, F111–F116, F128–F130, F134–F138, F287–F290 |
| D-044 | `states/NEW-BEHAVIOUR.md` N-11 | When the text request has been pending for more than 400 ms, show the chapter head (number and name come from the contents list, already in memory) and draw the lines as bars: 9 px high, 2 px radius, `rgba(32,26,19,.08)`, full measure, at the text's line spacing; a 71 px square in the same colour stands for the initial with the first three bars beside it; the last bar of each paragraph is 70% wide (F272 draws 94% and 70%). | F272 |
| D-045 | `states/NEW-BEHAVIOUR.md` N-12 | On entering full screen, one key hint under the book for 4 s, once per session. | F036 |
| D-046 | `states/NEW-BEHAVIOUR.md` N-15 | Take it from the chapter text that contents already loads for search (`LabContentsV2.tsx:79`, `:309` `onWarmChapter`): warm the chapters of the book whose view is open, and show a row without a title until its text arrives. | F117–F127 |
| D-047 | `states/NEW-BEHAVIOUR.md` N-16 | The suggestion: compare the query with the distinct words of the chapters in memory, edit distance 1, most frequent wins; no network call. | F128–F131, F313, F314 |
| D-048 | `states/NEW-BEHAVIOUR.md` N-27 | Define cards saved before the switch stay in the reader's history; do not delete stored data: leave them out of the numbered list and out of the Notes & highlights tab. | F091–F093 |
| D-049 | `states/NEW-BEHAVIOUR.md` N-34 | Store the kept question in `sessionStorage` under a key that starts with `tinct:` and includes the card's id, send it once after the return from `labSignInHref` (`app/src/lab/signInEntry.ts`), then delete the key. | F275–F278 |
| D-050 | `states/NEW-BEHAVIOUR.md` N-38 | Connecting adds the line "you are talking with an AI voice" for the first 4 s. | F180, F185, F190, F198–F202, F204–F208, F258–F261, F279, F280 |
| D-051 | `states/NEW-BEHAVIOUR.md` N-45 | During the rest the state is still playing: do not show the paused transport, and do not count the rest toward a guest's five minutes (`app/src/lab/useLabListenTrial.ts:25-93`). | F235, F236, F240, F241, F245, F246 |
| D-052 | `states/NEW-BEHAVIOUR.md` N-47 | The line with no action leaves after 6 s or on the next tap on the page. | F248, F249, F262–F267, F270 |
| D-053 | `states/NEW-BEHAVIOUR.md` N-48 | The top bar returns on the first page turn inside chapter 1. | F002, F004–F012 |
| D-054 | `states/NEW-BEHAVIOUR.md` N-50 | Order when several apply: whole-book line, then account line; the offline line takes the account line's place. | F013–F016, F271 |
| D-055 | `states/NEW-BEHAVIOUR.md` N-60 | "about {time}" is the part's word count ÷ 250 words per minute: under 50 minutes "about {n} minutes" with n rounded to the nearest 5, otherwise the nearest half hour ("about 1 hour", "about 1½ hours"). | F342 |
| D-056 | `states/NEW-BEHAVIOUR.md` N-61 | Verse: one line per verse line, ragged right, no hyphenation, a 1.4em indent on a turned-over line; every tenth line numbered in the outer margin, only for books whose edition data carries line numbers. | F338–F341, F343–F345 |
| D-057 | `states/NEW-BEHAVIOUR.md` N-61 | The letter rule: leading paragraphs shorter than 60 characters that end in a full stop, at most two. | F338–F341, F343–F345 |
| D-168 | `states/NEW-BEHAVIOUR.md` N-48 | Chapter 1 after the introduction: when the introduction's text ends on a left-hand page and the reader turns the page from it, chapter 1 opens on the right-hand page facing it, and no second empty page is inserted. In every other case chapter 1's left page is blank (rule 5.3). | F008 |
| D-169 | `states/NEW-BEHAVIOUR.md` N-10 | The test for the phone foot's unit word: "scene" when the chapter title contains "Scene"; "act" when it starts with "Act" and has no "Scene"; "letter" when it starts with "Letter"; otherwise "chapter". | F344, F345 |
| D-170 | `states/NEW-BEHAVIOUR.md` N-48; `build/DATA.md` § 11 | What the title page and introduction show when a part is absent: no cover art → plain paper; no subtitle, rating, author or portrait → that line or part omitted; no primer-data file → no introduction, and the page turn from the title page opens chapter 1. | F002, F004–F012 |
| D-171 | `states/NEW-BEHAVIOUR.md` N-58 | On a biblical book's half-title, "primer" and "summary" open the primer and the summary of that book's chapter 1 (production has neither for a single biblical book). | F290 |
| D-211 | `states/NEW-BEHAVIOUR.md` N-16 | Search shows the first four title rows and the first three passages; "show more" adds thirty passages at a time. A passage's excerpt starts with the first word that begins at most 69 characters before the match and ends with the last word that ends at most 55 characters after it. | F128–F130 |
| D-222 | `states/NEW-BEHAVIOUR.md` N-18 | In a long notes list an open chapter shows its first two entries, then "{n} more in this chapter", where n counts the entries of the chapter that are not shown. A "removed · undo" line stands where the removed entry stood and is not counted. | F137, F138 |
| D-229 | `states/NEW-BEHAVIOUR.md` N-11 | While a chapter reached directly is loading on the spread, its head and bars stand on the left-hand page and the right-hand page carries bars over its whole text block. | F272 |

## 4. Rulings on single frames

Each ruling stands in the block of the first frame named, in `states/STATES.md` and `states/states.json`. Several repeat a ruling of sections 1 to 3 for the frame that shows it.

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-059 | `states/STATES.md` F002 | Difficulty dots: Easy 2, Medium 3, Hard 4, of 5, from production's `editionDifficulty()`. An edition with no rating has no difficulty line. Nobody writes new ratings. | F002, F004–F013 |
| D-060 | `states/STATES.md` F008 | The top bar returns on the first page turn inside chapter 1. | F008 |
| D-061 | `states/STATES.md` F014 | When this line shows, the whole-book line of F013 sits above it. | F014 |
| D-062 | `states/STATES.md` F036 | On entering full screen show this key hint once per session under the book for 4 s, then fade. | F036 |
| D-063 | `states/STATES.md` F108 | Waiting: three dots pulsing in sequence (1.2 s loop) in the answer area. | F108 |
| D-065 | `states/STATES.md` F150 | The sample text is the opening words of the open book (first three words of chapter 1, ending with a full stop). | F150, F151, F154 |
| D-066 | `states/STATES.md` F163 | Difficulty as dots replaces production's words: Easy = 2 filled, Medium = 3, Hard = 4. | F163, F164, F166, F167 |
| D-067 | `states/STATES.md` F198 | Under the connecting line, add the disclosure "you are talking with an AI voice" in small italic grey. It stays for the first 4 s of the call, then leaves. | F198 |
| D-068 | `states/STATES.md` F213 | While `listen.chapterDurationEstimated` is true the total is prefixed "~". | F213–F218, F220, F222, F224, F234, F238, F239, F243 |
| D-069 | `states/STATES.md` F257 | After the failure the thread scrolls so the line is in view (the frame shows the card before that scroll). | F257 |
| D-070 | `states/STATES.md` F266 | The bar leaves after 6 s or on the next tap on the page. | F266 |
| D-071 | `states/STATES.md` F272 | Chapter text request pending for more than 400 ms while the chapter head is known from the contents data. | F272 |
| D-072 | `states/STATES.md` F272 | The last bar of each paragraph is 70% wide (F272 draws 94% and 70%). | F272 |
| D-073 | `states/STATES.md` F275 | After sign-in the kept question is sent (store it in sessionStorage under the card's id). | F275–F278 |
| D-074 | `states/STATES.md` F287 | The edition control shows the short name of the translation: "Berean Standard", "King James", "World English", "WEB Catholic" (for the three the frames do not show). | F287–F289, F291 |
| D-075 | `states/STATES.md` F289 | A line too long for the measure turns over with a further 1.2em indent (no frame shows a turned-over line). | F289, F292 |
| D-076 | `states/STATES.md` F289 | Rule to tell poetry from prose in a Bible chapter: a paragraph that does not begin with a verse number and follows one that does is a continuation line; a chapter where more than half the paragraphs are continuation lines is set as poetry. | F289, F292 |
| D-077 | `states/STATES.md` F295 | Dots replace production's Easy / Medium / Hard words (Easy 2, Medium 3, Hard 4). | F295 |
| D-078 | `states/STATES.md` F297 | Production's version pill (the edition's name shown for about one second after a switch on the phone) stays, restyled as a quiet line in the foot position. | F297 |
| D-079 | `states/STATES.md` F304 | The tooltip adds " · t", the glyph on the button; it appears on keyboard focus and after 600 ms of hover. | F304 |
| D-080 | `states/STATES.md` F311 | The hint line is new copy; on touch devices it reads "hold a passage to highlight it or write a note". | F311, F312 |
| D-081 | `states/STATES.md` F327 | The header's edition part is not shown in free mode: the switch names the edition (the frame still draws "· original · 1851 ∨"). | F327 |
| D-082 | `states/STATES.md` F332 | Under the chapter name, in place of "⁂ primer · summary", the source line "from your pdf · {author}, {title}" in spaced small caps; "⁂ primer · summary" follows on the next line when the book has AI turned on. | F332 |
| D-083 | `states/STATES.md` F341 | A book with no `short` entry shows its title, cut with "…" where the bar is too narrow. | F341 |
| D-084 | `states/STATES.md` F342 | Reading time of a part: words in the part / 250 words per minute, under 50 minutes "about {n} minutes" with n rounded to the nearest 5, else the nearest half hour ("about 1 hour", "about 1½ hours"). | F342 |
| D-085 | `states/STATES.md` F343 | Every tenth line carries its number in small grey figures in the outer margin (only for books whose edition data has line numbers; Paradise Lost's text carries them). | F343 |
| D-086 | `states/STATES.md` F345 | Rule to find the lines: leading paragraphs shorter than 60 characters that end in a full stop and contain no verb-length sentence are address/date lines (at most two). | F345 |

## 5. Data, tests, the switch, the state page, compare

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-087 | `build/DATA.md` § 1 | A psalm takes its initial on its title line when it has one, and on its first verse line when it has none, set beside the lines as in F343. | F047, F289, F292, F343 |
| D-088 | `build/DATA.md` § 2 | A book with no entry in the cloth table gets the default cloth `#3b3329` → `#2d271f`. A reader's own book or PDF always uses the default. | — |
| D-089 | `build/DATA.md` § 3 | Difficulty "Medium" is three filled dots of five (Easy two, Hard four). | F002, F004–F012, F163, F164, F166, F167, F295 |
| D-090 | `build/DATA.md` § 4 | While the chapter's audio length is still an estimate, the total is prefixed with "~": `2:28 / ~14:12`. | F213 |
| D-091 | `build/DATA.md` § 5 | The End page of a book read on one day shows "read on 7 December" in place of the begun and finished line. | F301–F303 |
| D-092 | `build/DATA.md` § 9 | Registry titles are not changed. Display titles, subtitles and short titles come from the table `DISPLAY_TITLES`, which has two entries. | F341 |
| D-093 | `build/FLAG.md` § 9 | The watch after the switch is turned on for everyone (step R2) lasts at least 14 days. | — |
| D-094 | `build/STATE-PAGE.md` § 6 | The fixed list of `data-testid` names of the new reader, all starting with `nr-`. | — |
| D-095 | `build/COMPARE.md` § 5 | Fewer than 10 elements in the whole project may carry `data-compare="ignore"`. | — |
| D-096 | `build/TESTS.md` § 5 | The performance budgets V1 to V9. V1: with the switch off, the new chunk is not requested and the total is at most 15 KB gzip above the commit before S0. | — |
| D-097 | `build/TESTS.md` § 5, "Interface language" | A string the new reader words differently from production is a new row of `READER_COPY`; new rows have keys that start with `nr.`. | — |
| D-098 | `states/STATES.md`, "Copy rules that hold in every frame" | Text checks compare the element's own text exactly. A Copy table gives each string as the screen shows it; where CSS draws capitals or small caps over a string production stores in another case, the row gives the stored spelling after "production spells it". A `text` check uses the first, a `domText` check the second; `build/COMPARE.md` § 6, "Capitals and small caps", says how. | — |
| D-192 | `build/STATE-PAGE.md` § 2, "The display pin (the one exception)" | The harness may hand the display layer the figures of a fixture's `pagination` key through `window.__nrDisplayPin`, read in one file only; it changes no text, no page turn and nothing stored | — |
| D-193 | `build/STATE-PAGE.md` § 3, key `hyphenation` | The state page turns hyphenation off unless the fixture says otherwise; real readers keep production's hyphenation | — |
| D-194 | `build/STATE-PAGE.md` § 4, "Word timings" | When a fixture names `audio.at`, the harness makes word timings of equal length, shifted so that word starts at `audio.time` | F213–F247 |
| D-195 | `build/STATE-PAGE.md` § 5 | The order in which a frame is set up before its picture is taken; the header state is set by moving the pointer, never by a class | — |
| D-196 | `build/COMPARE.md` § 5, "Area caps" | How much of a `pixel` frame may be declared flowing text (33–66% by layout), accepted difference (15%) and anchored (30%) | — |
| D-197 | `build/COMPARE.md` § 5 and § 6, `anchored` | Tolerance 2px; a card that opens below its passage is held from the passage's last line; a phone sheet is not anchored | F021, F077–F110 |
| D-198 | `build/COMPARE.md` § 6, `pattern` | A pattern in place of an exact pagination string is refused when the fixture has a `pagination` pin | — |
| D-199 | `build/COMPARE.md` § 7, "The fixtures are locked" | A fixture that differs from `states/states.lock.json` needs an entry in `states/fixture-changes.json`, or compare exits with status 2 | — |
| D-200 | `build/COMPARE.md` § 7, the owner's sample | Twelve frames per slice, spaced evenly through the slice's `pixel` frames; S1 adds F023; S3 adds F137 and F138 | — |
| D-201 | `build/COMPARE.md` § 2, `--boot` | The S0 check is a flag of the compare script | — |
| D-202 | `states/STATES.md` F233, fixture | The picture is taken after a wheel scroll that moves the spoken paragraph 129px above the window, once the "return" control is shown | F233 |
| D-203 | `states/STATES.md` F078, changes | A new note takes the next number at once: production creates the mark when the note card opens, so the number shows while the card is still empty (rule 5.5a) | F078 |
| D-204 | `build/check/make-skeletons.cjs` | Box numbers 0.5px or less apart count as equal when a skeleton is checked | — |
| D-208 | build/COMPARE.md § 5 difference 3 and § 6 key `anchored`; build/STATE-PAGE.md § 6 | The More list that drops from the selection bar is an anchored part (`data-anchor="selection"`), and a part checked with `"anchored": {}` (selection bar, More list) is not held to the picture's x and y: its `box` x and y only tell the script where the picture drew it, so that both places are left out of the pixel test when production's placement rule (R-088) puts it elsewhere. | F063–F067, F070–F072 |
| D-216 | `build/STATE-PAGE.md` § 3, `place`; § 5 row 1 | `place.front: "last"`: a first opening taken on the last spread of the title-and-introduction pages. `compare.cjs` reaches it by pressing ArrowRight until the head of chapter 1 is in view, at most 60 times. | F008 |
| D-217 | `build/STATE-PAGE.md` § 3, `place` | For the `pages` edition of a reader's own PDF, `place.page` is the PDF's own page number, counted from 1. | F333 |
| D-218 | `build/STATE-PAGE.md` § 3, `link` | A shared-passage link is given like a mark (paragraph, characters, anchor); the harness turns it into production's share record and uses the share id `share22`. | F098, F101 |
| D-219 | `build/STATE-PAGE.md` § 3, Marks, `toParagraph` | A mark may run on into a later paragraph; its `anchor` is the parts joined by one space. | F084 |
| D-220 | `build/STATE-PAGE.md` § 4, `/api/dictation` | The canned dictation answer is `{ "text": "" }` (nothing heard) unless the fixture makes the route hang. | F210, F211 |
| D-221 | `build/STATE-PAGE.md` § 3, `cloudPlace` | This device's own place is written one day before the account's place, so the account's place is the newer one. | F037–F047 |
| D-231 | `build/STATE-PAGE.md` § 3, "A book whose Modern English is sold" | A fixture with `modernOffer` or `modernWait` opens its book as an added copy, `pd-nr-<book>`, served by the harness with the library book's text; the record, the status and the edition file it answers with are given there. | F167, F298, F299, F300 |
| D-233 | `build/COMPARE.md` § 5, "Book text under a part that lies over the page", rules 4 and 6 | A text region inside a part that lies over the page (a passage quoted in a card) belongs to that part and is not cut by it. A dimming layer over the whole page is not such a part: the text under it stays a text region, held by its mean colour | — |
| D-234 | `build/COMPARE.md` § 5, difference 2; `build/STATE-PAGE.md` § 6, row `nr-text` | `nr-text` goes on the containers of the book's running text only. A passage quoted inside a card carries `data-compare="flow"` and no `nr-text` | — |
| D-235 | `build/COMPARE.md` § 5, "The eleven frames with a chapter's ending beside the next head" | Which skeleton checks of these structural frames are kept, moved and deleted; the skeleton of F054 is the model of a spread whose left page opens a chapter | F048, F058, F059, F203, F240–F242, F289, F343, F348, F349 |
| D-236 | `build/COMPARE.md` § 8 | A run against the old-reader baseline (`--design`) exempts nothing: no text region, no ignored or accepted region, no anchored part | — |
| D-237 | `build/COMPARE.md` § 10 | In CI the step "Old reader unchanged" runs only on pull requests whose branch name starts `reader-redesign/` | — |
| D-238 | `build/TESTS.md` § 5, item 6 | The unit test that every `nr.` string is in the copy list sets capitals aside (lower-case on both sides). The text checks of `compare.cjs` do not | — |
| D-239 | `build/FLAG.md` § 6, "Network requests on first load" | The number of JS and CSS files on first load is not compared with the base commit. The proof is: no request for the new chunk, and the first-page graph test | — |

## 6. Token values no frame shows

These tokens have a value in a theme that no frame draws. The value in `tokens/tokens.css` is the value to build. `tokens/tokens.json` lists the same themes per token in `designer_default`.

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-099 | `tokens/tokens.css` `--nr-chrome-paper-dim` | Header text on the margin reader while reading (header quiet; spec/MOTION.md M-09). Book `#a59c88`; Dark `#5d5b58`; E-ink `#000000`. | — |
| D-100 | `tokens/tokens.css` `--nr-room-margin` | Room behind the margin-reader sheet; also the header background in the margin reader. Light `#d6cfbf`; White `#e9e9e6`; E-ink `#ffffff`. | — |
| D-101 | `tokens/tokens.css` `--nr-card` | Card background (explain, ask, define, your note, primer, summary, selection bar, More list). Light `#fffdf8`; White `#ffffff`; Dark `#27282c`; E-ink `#ffffff`. | — |
| D-102 | `tokens/tokens.css` `--nr-sheet` | Phone bottom-sheet background. Light `#fffdf8`; White `#ffffff`; Dark `#27282c`; E-ink `#ffffff`. | — |
| D-103 | `tokens/tokens.css` `--nr-panel` | Desktop panel background (contents, Aa, t menu, chat, Talk, catch me up) and the header strip above an open panel. Light `#fffdf8`; White `#ffffff`; E-ink `#ffffff`. | — |
| D-104 | `tokens/tokens.css` `--nr-chrome-dim` | Header text over the spread room while reading (header quiet; spec/MOTION.md M-09). Light `#a59c88`; White `#a59c88`; Dark `#5d5b58`; E-ink `#000000`. | — |
| D-105 | `tokens/tokens.css` `--nr-quiet-link-room` | Link of a quiet line that sits on the dark spread room (foot line). Light `#1f4a5c`; White `#1f4a5c`; Dark `#b3aea4`; E-ink `#000000`. | — |
| D-106 | `tokens/tokens.css` `--nr-quiet-sep-room` | Middle dot of a quiet line on the dark spread room. Light `#635b50`; White `#5c5c5c`; Dark `#8f8b84`; E-ink `#000000`. | — |
| D-107 | `tokens/tokens.css` `--nr-row-line` | Hairline under a settings row. Dark `rgba(255,255,255,.08)`; E-ink `#000000`. | — |
| D-108 | `tokens/tokens.css` `--nr-head-line` | Hairline under a panel head row and between Chat / Talk. Dark `rgba(255,255,255,.08)`; E-ink `#000000`. | — |
| D-109 | `tokens/tokens.css` `--nr-label-line` | Hairline under a tool panel label row ("chat", "talk", "catch me up"). Dark `rgba(255,255,255,.08)`; E-ink `#000000`. | — |
| D-110 | `tokens/tokens.css` `--nr-ink-note` | Text you wrote: your note, your question in a thread, typed text in an ask field. Dark `#cfcac0`; E-ink `#000000`. | — |
| D-111 | `tokens/tokens.css` `--nr-placeholder` | Placeholder text in ask fields; close x on cards; panel tools. Dark `#8f8b84`; E-ink `#000000`. | — |
| D-112 | `tokens/tokens.css` `--nr-note-mine-label` | "your note" label in the notes column. Dark `#c2bba9`; E-ink `#000000`. | — |
| D-113 | `tokens/tokens.css` `--nr-note-entry-rule` | 2px rule left of a note in the notes & highlights list. Dark `#8f8778`; E-ink `#000000`. | — |
| D-114 | `tokens/tokens.css` `--nr-note-mine-open` | Underline of your note while its card is open; the passage also gets a wash rgba(166,124,18,.10) from 6% to 90%. Dark `rgba(194,187,169,.85)`; E-ink `#000000`. | — |
| D-115 | `tokens/tokens.css` `--nr-note-ai-open` | Underline of an AI passage while its card is open: box-shadow inset 0 -1.5px 0 in the accent colour. Dark `#b3aea4`; E-ink `#000000`. | — |
| D-116 | `tokens/tokens.css` `--nr-sheet-spine` | Spine shade down the left 44px of a margin-reader sheet. Dark `none`; E-ink `none`. | — |
| D-117 | `tokens/tokens.css` `--nr-field-line` | 1px outline of ask fields, text areas and outlined pills. Dark `rgba(255,255,255,.14)`; E-ink `#000000`. | — |
| D-118 | `tokens/tokens.css` `--nr-field-fill` | Ask field fill. Dark `rgba(255,255,255,.04)`; E-ink `#ffffff`. | — |
| D-119 | `tokens/tokens.css` `--nr-bubble` | Your message bubble in a chat thread; the chapter pill on the phone uses rgba(32,26,19,.07). Dark `rgba(207,202,192,.08)`; E-ink `#ffffff`. | — |
| D-120 | `tokens/tokens.css` `--nr-grab` | Grab handle of a phone sheet (38 x 5, radius 3). Dark `#45474a`; E-ink `#000000`. | — |
| D-121 | `tokens/tokens.css` `--nr-track` | Slider track (2px high); slider knob is 18 x 18, #fffdf8. Dark `#45474a`; E-ink `#000000`. | — |
| D-122 | `tokens/tokens.css` `--nr-pill-on-fill` | Chosen edition pill: fill = ink, text = paper. Dark `#cfcac0`; E-ink `#000000`. | — |
| D-123 | `tokens/tokens.css` `--nr-scrim-sheet` | Scrim behind a phone sheet and behind the phone t menu. Dark `rgba(0,0,0,.45)`; E-ink `rgba(0,0,0,.2)`. | — |
| D-124 | `tokens/tokens.css` `--nr-scrim-panel` | Scrim behind the contents panel on desktop. Dark `rgba(0,0,0,.3)`; E-ink `rgba(0,0,0,.1)`. | — |
| D-125 | `tokens/tokens.css` `--nr-scrim-menu` | Scrim behind the t menu on desktop. Dark `rgba(0,0,0,.3)`; E-ink `rgba(0,0,0,.1)`. | — |
| D-126 | `tokens/tokens.css` `--nr-sh-card` | Spread card. Dark `0 0 0 1px rgba(255,255,255,.08), 0 16px 36px rgba(0,0,0,.5)`; E-ink `0 0 0 1px #000000`. | — |
| D-127 | `tokens/tokens.css` `--nr-sh-card-margin` | Card in the margin-reader notes column. Dark `0 10px 30px rgba(0,0,0,.4), 0 0 0 1px rgba(255,255,255,.08)`; E-ink `0 0 0 1px #000000`. | — |
| D-128 | `tokens/tokens.css` `--nr-sh-bar` | Selection bar. Dark `0 0 0 1px rgba(255,255,255,.08), 0 10px 26px rgba(0,0,0,.5)`; E-ink `0 0 0 1px #000000`. | — |
| D-129 | `tokens/tokens.css` `--nr-sh-menu` | More list. Dark `0 0 0 1px rgba(255,255,255,.08), 0 16px 36px rgba(0,0,0,.5)`; E-ink `0 0 0 1px #000000`. | — |
| D-130 | `tokens/tokens.css` `--nr-sh-sheet` | Phone bottom sheet. Dark `0 -8px 30px rgba(0,0,0,.5)`; E-ink `0 0 0 1px #000000`. | — |
| D-131 | `tokens/tokens.css` `--nr-sh-phone-menu` | Phone t menu. Dark `0 22px 34px rgba(0,0,0,.5)`; E-ink `0 0 0 1px #000000`. | — |
| D-132 | `tokens/tokens.css` `--nr-sh-sheet-edge` | Hairline round a margin-reader sheet. Dark `0 0 0 1px rgba(255,255,255,.04)`; E-ink `0 0 0 1px #000000`. | — |
| D-133 | `tokens/tokens.css` `--nr-sh-tray` | Speed tray. Dark `0 -10px 24px rgba(0,0,0,.4)`; E-ink `0 0 0 1px #000000`. | — |
| D-134 | `tokens/tokens.css` `--nr-panel-line` | Hairline between panel regions; also the 1px line under the header when a panel is open. E-ink `#000000`. | — |
| D-135 | `tokens/tokens.css` `--nr-audio-trail` | Words the voice has already read. E-ink `#6b6b6b`. | — |
| D-136 | `tokens/tokens.css` `--nr-audio-word` | Wash behind the word being read: background plus box-shadow 0 0 0 2.5px of the same colour, radius 3px. E-ink `#dcdcdc`. | — |
| D-240 | `tokens/tokens.css` `--nr-audio-word-in-highlight` | The spoken word inside a saved highlight (DESIGN-RULES 13.5b, owner ruling 9 Dec 2026, owner round 1). The owner ruled the Book, Light, White and Dark values; e-ink was not shown to him. E-ink `rgba(0,0,0,.16)`, the e-ink marker ink. | — |
| D-137 | `tokens/tokens.css` `--nr-focus-ring` | Keyboard focus ring: outline 2px solid, outline-offset 2px (../DESIGN-RULES.md 17.1), border-radius 5px. E-ink `#000000`. | — |
| D-138 | `tokens/tokens.css` `--nr-sh-panel` | Desktop panels. E-ink `0 0 0 1px #000000`. | — |
| D-139 | `tokens/tokens.css` `--nr-sh-header-open` | Header while a panel is open. E-ink `0 0 0 1px #000000`. | — |
| D-172 | `tokens/tokens.css` `--nr-hint` | The first-visit hint line of the margin reader and of the two-page spread. Dark `#8f8b84`; E-ink `#000000`. | — |
| D-173 | `tokens/tokens.css` `--nr-cloth-top` | Cloth gradient, top stop. In e-ink the cloth is black for every book and over every theme. E-ink `#000000`. | — |
| D-174 | `tokens/tokens.css` `--nr-cloth-bottom` | Cloth gradient, bottom stop. E-ink `#000000`. | — |
| D-175 | `tokens/tokens.css` `--nr-cloth-sheen` | Light on the cloth from the left. E-ink `none`. | — |
| D-176 | `tokens/tokens.css` `--nr-cloth-flat` | Flat cloth colour: play-button glyph on the ribbon, speed tray background. E-ink `#000000`. | — |
| D-177 | `tokens/tokens.css` `--nr-on-cloth` | Text and icons on the cloth (audio ribbon). E-ink `#ffffff`. | — |
| D-178 | `tokens/tokens.css` `--nr-on-cloth-2` | Secondary text on the cloth: "ai narration", time, tray label. E-ink `#ffffff`. | — |
| D-179 | `tokens/tokens.css` `--nr-on-cloth-3` | Lines on the cloth: separator, chip outline, open chip fill. E-ink `#ffffff`. | — |
| D-180 | (retired) the paper block's edge token | Retired by the owner ruling of 9 Dec 2026 (owner round 1), item 1: the page stacks are drawn by `app/src/lab/newReader/realism/styles.css` with their own tokens; e-ink draws them as black lines. | — |
| D-181 | `tokens/tokens.css` `--nr-focus-ring-on-dark` | Keyboard focus ring on the dark room and the dark top bar of the two-page spread and Compare. E-ink `#000000`. | — |

## 7. Values where frames disagree, and measured sizes

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-140 | `tokens/inconsistencies.md` § 1, row 1 | Dark theme: page, secondary text, accent: page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4` | F073, F114–F117, F216–F218, F230, F232, F319, F321 |
| D-141 | `tokens/inconsistencies.md` § 1, row 4 | The ⁂ sign in the primer line: 16.1px, no tracking | F008, F017, F024, F028–F031, F063–F073, F097–F099, F101 |
| D-142 | `tokens/inconsistencies.md` § 1, row 5 | Phone tool sheet "chat": label and top corners: label small caps 14px with the rule. Radius: 22px; 14px only while the sheet sits on the keyboard. | F143–F145, F188–F192, F196, F204–F207, F212, F257, F260, F261, F269, F280, F286, F309 |
| D-143 | `tokens/inconsistencies.md` § 1, row 8 | Margin reader: chapter head below the sheet top: 84px | F017, F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 |
| D-144 | `tokens/inconsistencies.md` § 1, row 9 | Margin reader: scroll area and its edge fades: ends at y 886; fades 26px top, 30px bottom. While the audio ribbon shows: no bottom fade, the ribbon covers the last 58px. | F017–F019, F064, F071, F146, F148, F150, F155, F161, F163, F168, F171, F173, F178–F180 |
| D-145 | `tokens/inconsistencies.md` § 1, row 10 | Card in the notes column: padding and outline: padding 13px 16px 12px; outline `rgba(32,26,19,.07)`; note tools system UI 700 13.5px (as F077) | F056, F060, F079, F089, F092, F096, F104, F105, F109, F181, F182, F253, F276, F282, F335–F337 |
| D-146 | `tokens/inconsistencies.md` § 1, row 11 | AI use row in the t menu and in limit messages: padding: 6px 0 | F158, F281–F286 |
| D-147 | `tokens/inconsistencies.md` § 1, row 13 | Chapter head rule in the audio frames: opacity 1 | F008, F017, F023, F024, F213–F249, F262–F267, F270 |
| D-148 | `tokens/inconsistencies.md` § 1, row 14 | Book shadow and cloth sheen in the audio frames: `rgba(0,0,0,.55)` and `rgba(255,240,210,.09)` | F021, F023, F214, F221, F222, F229, F238–F242, F248, F262–F264 |
| D-149 | `tokens/measurements.md` § 1, "Rules that hold in every layout" | Window height other than 900px (spread): header 56px and the margins stay; the page and the text block grow or shrink in whole lines of 29.25px | — |
| D-150 | `tokens/measurements.md` § 4 | Header: back arrow: Hit area 44 x 56 (full header height). | F021 |
| D-151 | `tokens/measurements.md` § 4 | Header: play icon: Hit area 44 x 56, centred on the glyph. | F111 |
| D-152 | `tokens/measurements.md` § 4 | Header: Aa: Hit area 44 x 56. | F111 |
| D-153 | `tokens/measurements.md` § 4 | Header: t: Hit area 44 x 56. | F111 |
| D-154 | `tokens/measurements.md` § 4 | Phone: chapter pill: Hit area 44px high. | F025 |
| D-155 | `tokens/measurements.md` § 4 | Phone: t: Hit area 44 x 44. | F143 |
| D-156 | `tokens/measurements.md` § 4 | Selection bar button, phone: Hit area 44px high. | F065 |
| D-157 | `tokens/measurements.md` § 4 | Swatch, phone: Hit area 44 x 44. | F065 |
| D-158 | `tokens/measurements.md` § 4 | Card close x: Hit area 32 x 32 on desktop, 44 x 44 on phone. | F088 |
| D-159 | `tokens/measurements.md` § 4 | Ask buttons (mic, Talk, send): each icon: Phone hit area 44px high. | F088 |
| D-160 | `tokens/measurements.md` § 4 | Contents row, phone: Hit area 44px high. | F113 |
| D-161 | `tokens/measurements.md` § 4 | Slider knob: Hit area 44 x 44. | F146 |
| D-162 | `tokens/measurements.md` § 4 | Edition pill, phone: Hit area 44px high. | F009 |
| D-163 | `tokens/measurements.md` § 4 | Ribbon: play / pause, phone: Hit area 44 x 44. | F215 |
| D-164 | `tokens/measurements.md` § 4 | Ribbon: speed chip: Hit area 44px high on phone. | F214 |
| D-165 | `tokens/measurements.md` § 4 | Margin number: hit area 44px wide and one text line high, centred on the figure, so the areas of numbers on neighbouring lines never overlap. | F021 |
| D-182 | `tokens/measurements.md` § 4 | Header: stop ■, phone: Hit area 44 x 44. | F223 |
| D-183 | `tokens/measurements.md` § 1, "Geometry as formulas of the window" | On a device with a bottom safe-area inset, the foot line, the ribbon and the bottom sheets add `env(safe-area-inset-bottom, 0px)` under themselves. The frames draw no bottom inset. | — |
| D-186 | `tokens/measurements.md` § 1, "Text size: production scale value → px" | Book text size = frame size × setting ÷ production's default setting for the window the reader has now, so a reader who never moved the slider reads at the frame size at every window width. Phone sideways and tablets count as the desktop surface | F146 |
| D-187 | `tokens/measurements.md` § 1, "Geometry as formulas of the window" | The formulas for windows other than the frames' (spread, one pane, both tablets, phone sideways) and the production constants each replaces | F021, F026, F032, F034, F035 |
| D-188 | `tokens/measurements.md` § 1, "Geometry as formulas of the window", row "Notes column" | Below 1440px the margin reader's notes column narrows first and never goes under 240px; below 1380px the sheet narrows and the measure stays 620px | F017, F018 |
| D-189 | `tokens/measurements.md`, "Rules that hold in every layout", row "Two-line initial" | The two-line initial's side = the three-line side minus one line of text; margins unchanged | — |
| D-190 | `tokens/measurements.md` § 5, row "Stack mark" | Numbers that start on one line are drawn in one box, each in its own colour, in order, the last on top; no other glyph | F082 |
| D-191 | `tokens/tokens.css`, `--nr-safe-top` | The phone's top inset is read through one token, `env(safe-area-inset-top, 0px)` | F025 |

## 8. Errata rulings

| Id | Where it stands | What was decided | Frames |
|---|---|---|---|
| D-166 | `ERRATA.md`, row F327 | No edition part in free mode; the switch "original · modern · both" names the edition | F327 |
| D-184 | `ERRATA.md`, row F137, F138 | After one entry is removed the summary line reads "300 entries · 10 chapters"; the list quotes the edition's own text in reading order, so its rows are not the picture's rows | F137, F138 |
| D-185 | `ERRATA.md`, row F082; `spec/INTERACTION.md` R-113 | The chooser lists only the notes whose passages start on the clicked line, and its title counts them: "2 notes on this line" in F082's state. A note that starts one line lower keeps its own number there | F082 |
| D-212 | `ERRATA.md`, row F128, F129, F130 | The search rows are the ones production's search finds in the edition's text: fourth title row chapter 57 (page 461 pinned), "779 passages", one row per paragraph, "show more · 776 remaining". F130 is compared `structural`. | F128–F130 |
| D-213 | `ERRATA.md`, row F108, F252, F268 | The waiting or failed card is a fresh card with nothing saved: no margin number, no underline; the marks beside it are 1 to 3 and 4, 5. | F108, F252, F268 |
| D-214 | `ERRATA.md`, row F189, F196, F257, F286 | The phone chat thread stands at its newest line (production's pinning); the four frames are compared `structural`. | F189, F196, F257, F286 |
| D-215 | `ERRATA.md`, row F189, F196, F257, F286 (was the row F257) | After a failure the thread scrolls so the line is in view, as after any new line. | F257 |
| D-224 | `ERRATA.md`, row F048 … F349 | Frames that draw a chapter's end facing the next head are judged on their subject's parts only; which fixtures open at the end and which arrive directly. | F048, F058, F059, F203, F240–F242, F289, F343, F348, F349 |
| D-225 | `ERRATA.md`, row F033, F054, F091, F095, F103 | An answered card carries its margin number at once, because production saves the answer when it arrives; the numbers each frame prints. | F033, F054, F091, F095, F103 |
| D-226 | `ERRATA.md`, row F078 | A note being written is drawn as a saved note (gold number, full stroke), not as a lit AI card. | F078 |
| D-227 | `ERRATA.md`, rows F139; F144, F145; F192; F225; F301, F302 | Five small rulings: the header names the fixture's edition; the open book's row prints its own place; the card's place line prints the foot line's percentage; the wash covers the whole word; the header prints the edition's title for the Epilogue. | F139, F144, F145, F192, F225, F301, F302 |
| D-228 | `ERRATA.md`, row F266, F267, F270 | Narration that never began leaves no trail and no wash; F267 shows the fixture's edition. | F266, F267, F270 |
| D-230 | `ERRATA.md`, row F197 | The page behind the chat shows the chapter the header names, chapter 9, not the chapter 1 the picture draws. | F197 |
| D-232 | `ERRATA.md`, row F167, F298, F299, F300 | The four frames that draw a library book with a Modern English that is sold are judged as `structural`, on an added copy with the default cloth and no difficulty line for its original. | F167, F298, F299, F300 |
