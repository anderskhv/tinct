# Production read-through: project acceptance item 4

What this is: the record of the read-through that `SLICES.md`, "Acceptance — the whole project", item 4 asks for. It was done on production (`https://tinct.app`, deploy of `b7e8c4b6cd`, served bundle `assets/index-C4E2m3LA.js`) on 10 Dec 2026, 19:09–19:37 UTC, with the new reader switched on (`?newReader=1&sharedReader=1`).
How to use it: read "Result" and "Bugs, ranked" first. Each bug has its steps, what was expected, what happened, a screenshot in this folder and a severity, so a fix can be dispatched from it. Nothing was fixed in this task.

## Result

| Layout | Moby-Dick | Psalm | Every feature used | Place never lost | Verdict |
|---|---|---|---|---|---|
| Margin reader (Chromium, 1440 × 900) | Chapter 23, whole, into 24 | Psalm 23 (BSB, then KJV) | yes | **No**: after BSB → King James on Psalm 23 and a reload, the reader opened at verse 1, not verse 4 (bug 4) | **Fail** |
| Two-page spread (Chromium, 1440 × 900) | Chapters 37–41 whole, into 42 | Psalm 23 (KJV, then BSB), into Psalm 24 | yes | Yes, on every change | **Pass**, with bugs 6–10 |
| Phone upright (WebKit, iPhone 13 profile, 390 × 844) | Chapter 30, whole, into 31 | Psalm 121 (BSB, then KJV) | yes (text size stands in for layout) | Yes on screen; the stored place is invalid after the KJV switch (bug 4) | **Pass**, with bugs 2, 4 and 12 |

Both chapter ends of rule 5.3 behave as the rule says, in Moby-Dick and in the Bible (section "Rule 5.3 on the spread").

Item 4 is **not met yet**: the place was lost once (bug 4), and three high bugs (1–3) are in the path every reader takes. Fix those, then repeat the margin Psalm steps.

## How it was run

- Production, a real test account: `qa-readthrough-5013c5@test.tinct.app`, made with `app/scripts/lib/testAccounts.cjs` (`createTestAccount`, confirmed, `is_test`) and deleted at the end (Supabase admin API, HTTP 200). No other account was read or touched.
- Every browser was marked as Tinct's own traffic with `markInternal` (`app/scripts/lib/internalTraffic.cjs`): `tinct:internal = 1` and `x-tinct-check: 1` on every `/api/` call, so the cost is logged under the `check` key (`app/public/lab/internal-traffic.js:4-5`).
- Headless and muted. Each layout ran in its own fresh browser context, so the device settings (layout, theme, text size) began at their defaults. Microphone access was refused, so Talk was never started.
- The reader was driven only through its own interface: header, Aa, the edition pill, the t menu, the contents search, selection with the mouse (desktop) and touch taps (phone). The one exception: each layout's first open used the reader hand-off (`tinct:lab-reader-handoff`) to start at the chosen chapter.
- A route counter logged every paid request and was set to answer AI routes with a stub once 20 AI actions were used. The budget was never reached, so nothing was stubbed.
- "Place" below is the reader root's `data-place` (`paragraph:word`). "Stored" is the device's position record `tinct-lab-position`, which syncs to the account.

## Paid-action tally

| Budget (`build/RELEASE.md` § 4) | Used | Detail |
|---|---|---|
| 20 AI actions | **13** | 10 explain (`/api/chat`, intent `explain`) and 3 chat (`/api/chat`, intent `ask`). Margin 5, spread 4, phone 4. |
| 6 minutes of narration | **about 4 min 38 s** played | Margin: 1:02 (ch 23) + 0:22 (Ps 23). Spread: 0:11 + 0:39 (ch 42) + 0:13 (Ps 23). Phone: 1:13 (ch 30) + 0:43 (ch 31) + 0:15 (Ps 121). Read from the ribbon's clock. Narration made 191 requests in all (`/api/narration/ensure`, `/api/audio-file`, `/api/audio-manifest`, one `/api/narration/listen`). |
| One 2-minute Talk session | **0** | Not needed for item 4; no Talk route was called. |

Not counted as AI actions: 56 `POST /api/recap-preparation` presence signals (`kind: "presence"`), which the reader sends by itself while a book is open. The route only queues recap preparation; any recap the coordinator writes later is a background cost of normal reading.

**Cost note for the owner:** every selection fires a paid Explain call straight away (`/api/chat`, intent `explain`), before the reader picks anything. Three of the 13 actions came from selecting text only to write a note. This is the speculative Explain by design (`explain_speculative`, never charged to the reader), but Tinct pays for it on every selection.

## Margin reader (Chromium 1440 × 900)

| # | Step | Place before → after | Screens |
|---|---|---|---|
| M1 | Open Moby-Dick ch 23 (opens in the spread, the desktop default); Aa → Margin | 23 · 0:0 → 23 · 0:0 | m00, m01, m02, m03 |
| M2 | Select "cold malicious waves," → selection bar → Explain; answer in the margin card | 0:0 → 0:0 | m04, m05 |
| M3 | The card's × does nothing; Esc closes it (**bug 1**) | 0:0 → 0:0 | m06, m07, m08 |
| M4 | Select "land seemed scorching to his feet." → Note → type, × | 0:0 → 0:0 | m09, m10, m11 |
| M5 | t → Chat → "why does Ishmael call this chapter Bulkington's stoneless grave?" → answer; × | 0:0 → 0:0 | m12, m13, m14 |
| M6 | ▶ in the header: voice starts after about 8 s; listened 0:00 → 1:00; the place follows the voice; ■ | 0:0 → 1:151 (stored 23:1:151) | m15, m16, m17 |
| M7 | Aa → Dark: same first line on screen ("Bulkington!", 1:26) | 1:151 → 1:151 | m18, m19, m20 (**bug 3**) |
| M8 | Edition pill → Modern English | 1:151 → 1:151 | m21, m22, m23 (**bug 9**) |
| M9 | Scroll to the end of ch 23 and on into ch 24; reload | 24 · 0:0 → 24 · 0:0 | m24, m25 |
| M10 | Contents (no route to other books there); back → library → the Bible's cover → reader (blank for several seconds, **bug 14**) | Bible, Genesis 1 | m26, m27, m28, m29 |
| M11 | Chapter pill → search "Psalm 23" → Enter (opens in the spread); Aa → Margin | 501 · 0:0 → 0:0 | m30, m31, m32 |
| M12 | Select "valley of the shadow of death," → Explain | 0:0 → 0:0 | m33, m34 |
| M13 | × on the card misses again and starts an empty note on verse 2 (**bug 1**); Esc; ▶, listened 0:00 → 0:19; ■ | 0:0 → 9:3 | m35, m36 |
| M14 | Typed a note into that stray note card; × | 9:3 → 9:3 | m37 |
| M15 | Aa → Book theme | 9:3 → 9:3 | m38 |
| M16 | Edition pill → King James: the view lands on verse 4 | 9:3 → 9:3 (KJV Psalm 23 has 2 paragraphs) | m39, m40 |
| M17 | Reload: the Psalm opens at verse 1 (**bug 4**, place lost) | 9:3 → 0:0 | m41 |

## Two-page spread (Chromium 1440 × 900)

| # | Step | Place before → after | Screens |
|---|---|---|---|
| S1 | Open Moby-Dick ch 37 (spread is the desktop default); turn with → through ch 37, 38, 39, 40, 41 | 37 · 0:0 → 41 · 22:165 | s00, s-end-ch37-1, s-end-ch38-3, s-end-ch39-4, s-end-ch40-9, s-end2-ch41-4 |
| S2 | Rule 5.3, both cases | see the next section | s10, s11 |
| S3 | Select "“Lord of the White Elephants”" (ch 42, right page) → Explain; × works here | 42 · 0:0 → 0:0 | s12, s13 |
| S4 | Select "was the whiteness … appalled me." → Note → type, × | 0:0 → 0:0 | s14, s15 |
| S5 | t → Chat → "what does Ishmael mean by the whiteness of the whale?" (the thread keeps the ch 23 question); × | 0:0 → 0:0 | s16, s17 |
| S6 | ▶: voice from 0:0 (0:00 → 0:09); tapped "the" (2:199) on the right page: the voice moved there; at about 2:05 the voice turned the spread 304/305 → 306/307; ■ | 0:0 → 2:307 (stored 42:2:307) | s18, s19, s20, s21 |
| S7 | Aa → White: same spread (2:220 … 4:50) | 2:307 → 2:307 | s22 |
| S8 | Edition pill → Modern English: 2:307 on the spread (2:30 … 2:439) | 2:307 → 2:307 | s23 |
| S9 | Aa → Margin, then Aa → Two-page: 2:307 still on screen, but the right page became a left page (**bug 7**) | 2:307 → 2:307 → 2:307 | s24, s25 |
| S10 | Back → library → the Bible: opens Psalm 23 King James (synced place); Psalm 23 ends on the left page, Psalm 24 opens on the facing right page | 501 · 1:3 | s26 |
| S11 | Select "my cup runneth over." → Explain; × | 1:3 → 1:3 | s27 |
| S12 | ▶: voice from the Psalm's start, 0:00 → 0:11; ■ | 1:3 → 0:39 | s28 |
| S13 | Aa → Dark | 0:39 → 0:39 | s29 |
| S14 | Edition pill → Berean Standard | 0:39 → 0:39 (raw index; BSB paragraph 0 has 4 words) | s30 |
| S15 | Aa → Compare, then Aa → Two-page (**bug 10**) | 0:39 → 0:39 → 0:39 | s31, s32 |
| S16 | → past Psalm 23 (BSB ends on the right page): Psalm 24 opens on the left page of a new spread | 501 · 0:39 → 502 · 0:0 | s32, s33 |

## Rule 5.3 on the spread

| Case | Where | Before the turn | After the turn | Pass |
|---|---|---|---|---|
| Chapter ends on a **left-hand** page | Moby-Dick ch 37, folio 260 | ch 38's opening faces it on the right page, up to 1:166 (s-end-ch37-1) | ch 38 goes on from 1:167, the word after the opening's last | yes |
| Same | ch 38 → 39, ch 39 → 40, ch 40 → 41 | openings up to 2:147, 5:64, 1:69 | go on from 2:148, 6:0, 1:70 | yes |
| Same, Bible | Psalm 23 KJV on the left, Psalm 24 on the facing right | s26 | — | yes (opening shown) |
| Chapter ends on a **right-hand** page | Moby-Dick ch 41, folio 295 (s-end2-ch41-4) | no facing opening | ch 42 opens at 0:0 on the left page of a new spread, its head on the left page (s11) | yes |
| Same, Bible | Psalm 23 BSB ends on the right page (s32) | no facing opening | Psalm 24 at 0:0 on the left page of a new spread, head on the left page (s33) | yes |

At 600 ms after the key press the old spread is still standing while the header and the progress line already show the new chapter (s10): the turn is held, then runs (bug 18).

## Phone upright (WebKit, iPhone 13 profile at 390 × 844)

WebKit ran under Playwright with touch; playback worked. The phone has no layout choice in Aa, so the layout change is the text size (a full relayout).

| # | Step | Place before → after | Screens |
|---|---|---|---|
| P1 | Open Moby-Dick ch 30 ("page 1 of 2") | 30 · 0:0 | p00 |
| P2 | Select "tripod of bones," → selection sheet → Explain; the sheet covers the passage (bug 13); × | 0:0 → 0:0 | p01, p02, p03 |
| P3 | Select "Khan of the plank, and a king of the" → Note → type; × | 0:0 → 0:0 | p04, p05, p06 |
| P4 | t → Chat → "why does Ahab throw his pipe into the sea?"; the answer is not scrolled fully into view (bug 13); × | 0:0 → 0:0 | p07, p08, p09 |
| P5 | t → Appearance → Dark | 0:0 → 0:0 | p10, p11 |
| P6 | Tap the right side: page 2 of 2 | 0:0 → 2:37 | p12, p13 |
| P7 | t → Appearance → text size 1.0 → 1.4 ("page 2 of 4"; 2:37 on the page, 1:10 … 2:48) | 2:37 → 2:37 | p14, p15 |
| P8 | t → Book settings → Edition → Modern English · AI: 2:37 on the page (**bug 2**: marks on the wrong words) | 2:37 → 2:37 | p16, p17, p18 |
| P9 | ▶: the voice starts at the page's first paragraph (0:29); it turns the page itself; it plays on to the end of ch 30 and into ch 31 (**bug 12**); ⏸ at ch 31 0:43 | 2:37 → 31 · 1:137 (stored 31:1:137) | p19, p20, p21, p22 |
| P10 | Chapter pill → Contents; t → Library → the Bible (opens at the synced Psalm 24) | — | p23, p24, p25 |
| P11 | Chapter pill → search "Psalm 121" → Enter; tap to page 2 | 599 · 0:0 → 8:0 | p26, p27, p28 |
| P12 | Aa: text size 1.4 → 1.0 and Book theme (the Psalm now fits on one page) | 8:0 → 8:0 | p29 |
| P13 | Select "LORD is the shade on your right hand." → Explain; × | 8:0 → 8:0 | p30 |
| P14 | ▶ 0:00 → 0:15; the ribbon flips to "Cancel" while it buffers; ⏸ | 8:0 → 7:3 | p31 |
| P15 | t → Book settings → Edition → King James | 7:3 → 7:3 (KJV Psalm 121 has 2 paragraphs, **bug 4**) | p32, p33 |
| P16 | For comparison: the old reader (`newReader=0`) shows no initial; then back to `newReader=1` | — | p34 |

## Bugs, ranked

Severity: **High** loses the place or the reader's work, or breaks a core action. **Medium** is clearly wrong and visible in normal reading. **Low** is a rough edge.

### 1. High: in the margin reader the Explain card's × misses, and the click can create an empty note

- Steps: margin reader, select a phrase, Explain, wait for the answer, click the card's ×.
- Expected: the card closes.
- Actual: nothing happens. The point under the × belongs to another element. In ch 23 it was the new margin note of the same answer (`.nr-margin-note.is-ai.is-open.is-new`, opacity 0, pointer events on). In Psalm 23 it was `.source-margin-room`: the click went through to the margin and started a new **empty note** on the paragraph at that height (verse 2). The note was saved (`tinct-lab-highlights`, `note: ""`) and its card stayed open. Esc does close the Explain card. On the spread and the phone the × works.
- Screens: m05, m06, m07, m08 (ch 23); m34, m35, m36 (Psalm 23, the stray note and its highlight).

### 2. High: on the phone, marks from another edition are drawn on the wrong words

- Steps: phone, Moby-Dick ch 30, Original. Explain "tripod of bones," and note "Khan of the plank, and a king of the" (paragraph 1). Book settings → Edition → Modern English.
- Expected (`build/DATA.md`, cross-edition marks): shown at the same paragraph, with the provenance line.
- Actual: underlines over "great lord of Leviathans." running on into the next paragraph, "Some moments passed, during which the th", ending in the middle of "thick". The marks appear to be laid on by word index in a text where the indices mean other words.
- Screen: p18 (compare p05 for where they belong).

### 3. High: the reader's own margin note is unreadable in Dark

- Steps: margin reader, make a note, Aa → Dark.
- Expected: the note text is legible.
- Actual: the note text is `rgb(42, 37, 30)` on the page `rgb(21, 22, 24)`; it nearly disappears. The AI note next to it is `rgb(163, 155, 139)` and reads fine.
- Screens: m19, m20.

### 4. High (place lost): the place keeps its raw paragraph and word numbers across Bible editions that are divided differently

- Steps: margin reader, Psalm 23 Berean Standard (one line of verse per paragraph), read to verse 4 (place 9:3). Edition → King James (2 paragraphs). The view lands on verse 4. Reload.
- Expected: the reader stays on verse 4, before and after the reload.
- Actual: `data-place` and the stored place stay 9:3, which does not exist in the King James text. After the reload the Psalm opens at 0:0, verse 1. The same invalid place appears KJV → BSB on the spread (0:39 kept; BSB paragraph 0 has 4 words) and BSB → KJV on the phone (7:3 kept). There the Psalm fits on one page, so nothing moved on screen. The account syncs the invalid place (`psalms: 23:9:3`) to other devices.
- Screens: m40, m41, s30, p33.

### 5. Medium: every Bible chapter shows its first letter twice

- Steps: open any Bible chapter in the new reader, in any edition and layout.
- Expected: the initial replaces the first letter ("A" + "Psalm of David").
- Actual: the initial and then the whole first word: "I" + "In the beginning", "A" + "A Psalm of David.", "T" + "The LORD is my shepherd", "I" + "I will lift up". Moby-Dick is right ("S" + "ome chapters back"). The old reader draws no initial (p34), so this is the new reader only.
- Screens: m29, m32, s26, s33, p27, p33.

### 6. Medium: the folio numbers skip, repeat, run backwards and sit odd on the left

- Steps: spread, Moby-Dick from ch 37; turn with → and read the folios.
- Expected: one number per page, rising by 1, even on the left and odd on the right, the same for the same page every time.
- Actual: 260/261 → 266/267 (262–265 skipped). Ch 39's last spread is 273/274 (odd on the left), then ch 40 shows 270/271 (backwards). Ch 40 ends on 278/279 and ch 41 begins on 278/279 (repeated). 294/295 → 304/305. Modern English ch 42 shows 305/306. After a margin round trip, the page that was 306 is numbered 314. In the Bible, BSB Psalm 23 is 1,042 and KJV Psalm 23 is 1,436.
- Screens: s-end-ch37-1, s-end-ch39-4, s-end-ch40-9, s-end2-ch41-4, s11, s23, s25, s26, s32.

### 7. Medium: a layout round trip changes which page is on the left

- Steps: spread, Modern English, ch 42, place 2:307; Aa → Margin; Aa → Two-page.
- Expected: the same spread as before.
- Actual: the place is kept, but the page that stood on the right ("divine spotlessness and power …", 306) is now the left page (314) of a different pairing.
- Screens: s23, s25.

### 8. Medium: "% of chapter" stays short of 100 % on a chapter's last spread when the chapter ends on the right page

- Steps: spread; go to the last spread of a chapter that ends on a right-hand page.
- Expected: 100 % of chapter, as left-ended chapters show (s-end-ch37-1).
- Actual: Moby-Dick ch 41, 95 %. BSB Psalm 23, 78 %. Psalm 24, wholly on one spread, 59 %.
- Screens: s-end2-ch41-4, s32, s33.

### 9. Medium: marks from another edition in the margin and spread layouts

- Steps: margin reader, ch 23, Original, with an Explain and a note in paragraph 1; switch to Modern English. Spread, ch 42, Explain on "Lord of the White Elephants"; switch to Modern English.
- Expected (`build/DATA.md` rule 1): shown at the same paragraph, with "made in the original · 1851" on the card.
- Actual, margin: the whole of paragraph 1 is underlined. The margin cards switch to another style (a "+" and a bin, italic labels) with no provenance line. Actual, spread: the mark is not drawn at all.
- Screens: m22, m23, s23.

### 10. Medium: Compare in the Bible (Berean Standard | World English)

- Steps: spread, Psalm 23, Aa → Compare.
- Actual: the World English column shows raw markup ("Psalm by David.>>") and a "<<A" that its initial half covers. Large gaps open in that column. The left folio is clipped by the gutter ("1,(").
- Screen: s31.

### 11. Medium: in Bible verse, every line under the initial is indented, and verse lines are justified

- Steps: open a Psalm in Berean Standard (verse lines) in any layout.
- Expected: the initial takes the first lines only; the verses below it start at the text edge, ragged right.
- Actual: every verse of the Psalm starts at the initial's right edge, all the way down. On the phone at text size 1.4, and beside the initial on the spread, verse lines are justified with wide gaps ("From   where   does").
- Screens: m32, s32, s33, p27, p29.

### 12. Medium (to confirm): the phone's voice going on into the next chapter jumps

- Steps: phone, ch 30 Modern English, ▶, let the voice play past the end of the chapter.
- Actual (samples 7–8 s apart): ch 31 first showed a page starting at 1:0, then the first page 0:0 … 1:68 while the voice was at 1:21. Then the clock went from 0:16 to 0:40 in about 7 s, and the place from 1:45 to 1:127: about 80 words in 7 s, so audio was probably skipped. Seen once; needs a frame-level repeat.
- Screens: p20, p21, p22.

### 13. Low: phone panels

- The Explain sheet covers the passage it explains ("tripod of bones" lies under the sheet; the page does not move). Screen: p02.
- Chat: after the answer arrives, the thread is not scrolled to the end; the new answer is cut off at the bottom. Screen: p09.

### 14. Low: opening the Bible from the library shows a blank page for several seconds

- Library → the Bible's cover goes straight to `/reader`. At 3.5 s the screen was still empty linen; the reader was ready at about 8 s. Screens: m28, m29.

### 15. Low: chat placement on desktop

- Margin: the chat panel lies 40 px over the page's right edge (m14). Spread: it covers most of the right page while open (s17). This may be intended; it is listed so it can be checked against the spec.

### 16. Low: narration start and buffering

- The voice starts 6–10 s after ▶. Until then the ribbon shows "Cancel" and a spinner (m15, s28, p19). On the phone the ribbon flipped back to "Cancel" partway through a 40-second Psalm (p31). After an edition change the ribbon's label is cut to "Psalms 1…", which reads as Psalm 1 (p33).

### 17. Low: typography on the page

- The paragraph after a short first paragraph wraps beside the initial's box: "When on that…" in ch 23 (m03) and "Aside from those…" in ch 42 (s11).
- A facing opening ends on a ragged, unjustified mid-paragraph line, and the KJV Psalm 24 opening stops about 3 lines short of the page foot (s-end-ch37-1, s26).
- On the spread, ch 37's first left page ends about 1.5 lines above the right page (s00).
- Folios use a thousands comma ("1,436") (s26).
- While the voice plays, the underline of a nearby mark breaks into pieces (m15).

### 18. Low: wording and caps

- The note card's Ask button reads "⁂ ask" in lower case (m10, s14, p05).
- The contents search uses small-caps labels ("All", "Book", "Chats", "Go to", "Verses in Psalm 23"), which read as capitals, against the no-caps ruling (m30).
- On a chapter turn, the header and "% of chapter" change to the new chapter before the leaf turns (s10).

## Noted, not counted as reader bugs

- In WebKit under Playwright, moving from the library into the reader logged about 70 "… due to access control checks" errors for the reader's own `/assets/*.js` and fonts. The reader worked. This is probably the harness's request routing in WebKit; worth one check on a real iPhone.
- `GET /api/social/find?only=following-you` answered 403 for the test account (social features exclude test accounts).
- Notes and the chat history are synced across the account. The spread and phone sessions showed the notes and questions made earlier in the margin session, as they should.
