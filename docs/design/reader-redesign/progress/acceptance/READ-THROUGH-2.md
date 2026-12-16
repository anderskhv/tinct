# Production read-through 2: project acceptance item 4

What this is: the second run of the read-through that `SLICES.md`, "Acceptance — the whole project", item 4 asks for. It repeats the first record (`READ-THROUGH.md`, PR #1037) after round 3 (#1043) and the margin-reader fixes (#1040) went live. It ran on production (`https://tinct.app`, deploy of `ff522ad178`, served bundle `assets/index-oKt4XZei.js`) on 11 Dec 2026, 00:29–00:59 UTC, with the new reader switched on (`?newReader=1&sharedReader=1`).

How to use it: read "Result", then "The 18 bugs of the first record" and "New bugs, ranked". Every row names its screenshot in this folder (`r2-*.jpg`). Nothing was fixed in this task.

## Result

| Layout | Moby-Dick | Psalm | Every feature used | Place never lost | Verdict |
|---|---|---|---|---|---|
| Margin reader (Chromium, 1440 × 900) | Chapter 23 whole, on through 24 and 25 into 26 | Psalm 23 (BSB → KJV → WEB, reload) | yes | **No.** Psalm 23 at its first word shows the top of the Book of Psalms instead; the first scroll then moves the place to Psalm 1 and syncs it (new bug A) | **Fail** |
| Two-page spread (Chromium, 1440 × 900) | Chapters 37–41 whole, into 42 | Psalm 23 (WEB → BSB → KJV → WEB, reload), into Psalm 24 | yes | Yes, on every change | **Pass** |
| Phone upright (WebKit, iPhone 13 profile, 390 × 844) | Chapter 30 whole, into 31 (by voice) | Psalm 121 (BSB → KJV → WEB, reload) | yes (text size stands in for layout) | Yes, on screen and in the stored place | **Pass** |

Rule 5.3 holds at both kinds of chapter end, in Moby-Dick and in the Bible (section "Rule 5.3 on the spread").

Of the 18 bugs: **13 fixed**, **4 still present** (6 in part, 14, 15, 17), **1 partly fixed** (16). The cross-edition place (bug 4) now holds by verse in all three layouts.

Item 4 is **not met yet**, for one new high bug (A): in the margin reader a Bible chapter opened at its first word shows Psalm 1, and scrolling from there loses the place. Fix it, then repeat the margin Psalm steps (M10–M13).

## How it was run

- Production, one test account `qa-readthrough2-c34ba3@test.tinct.app`, made with `app/scripts/lib/testAccounts.cjs` (`createTestAccount`, confirmed, `is_test`) and deleted at the end (Supabase admin API: DELETE 200, lookup afterwards 404). No other account was read or touched. Its password was set fresh once through the admin API after a container restart, never stored or printed.
- Every browser was marked as Tinct's own traffic with `markInternal` (`app/scripts/lib/internalTraffic.cjs`): `tinct:internal = 1` and `x-tinct-check: 1` on every `/api/` call.
- Headless. Each layout ran in its own fresh browser context, so device settings (layout, theme, text size) began at their defaults; notes, chats and the place synced through the account. Microphone access was refused, so Talk was never started.
- The reader was driven through its own interface: header, Aa, the edition pill, the t menu, the contents search, mouse selection (desktop), touch taps and touch selection (phone). Exceptions: each layout's first open used the reader hand-off (`tinct:lab-reader-handoff`); the phone went to the library by address (the phone t menu has no library row); in the margin reader, after bug A, Psalm 23 was brought into view by scrolling the reader's own scroller to its heading.
- A route counter logged every AI request and answered with a stub once 7 real AI actions were used. From 00:37 (margin Psalm) every AI request was stubbed; see "Paid-action tally". Narration was never stubbed.
- The container restarted once (00:42), killing the spread browser seconds after the real spread Explain. The spread was reopened in a new context at the same chapter and continued with stubs.
- "Place" is the reader root's `data-place` (`paragraph:word`). "Stored" is the device's `tinct-lab-position`, which syncs to the account.

## Paid-action tally

Budget for the whole remaining acceptance: 7 AI actions, about 1 min 20 s of narration, one 2-minute Talk.

| Budget | Used | Detail |
|---|---|---|
| 7 AI actions | **7 real requests**, then **8 stubbed** | Real: margin selection "cold malicious waves," + Explain → **2** `POST /api/chat`; margin chat → 1; opening the Bible from the library → **1 `POST /api/lab-recap` the reader sent by itself**; spread selection "Lord of the White Elephants" + Explain → **3** `POST /api/chat` within 7 s. So only 2 Explains and 1 chat were real answers. Stubbed afterwards: margin Psalm Explain; spread Explain again (after the restart), the note's selection, chat, Psalm Explain; phone Explain, chat, Psalm Explain. |
| ~1 min 20 s narration | **about 1 min 18 s** played | Margin: 0:23 (ch 23) + 0:08 (Ps 23). Spread: 0:10 (ch 42) + 0:07 (Ps 23). Phone: about 0:25 (ch 30 → 31) + 0:05 (Ps 121). Read from the ribbon's clock. Narration made 175 requests in all (85 `/api/audio-file`, 40 `/api/narration/ensure`, 31 `/api/audio-manifest`, 13 `/api/narration/voices`, 6 `/api/narration/listen`). |
| One 2-minute Talk | **0** | Not started. |

The AI budget is now spent. Any further acceptance run must stub every AI route.

## Margin reader (Chromium 1440 × 900)

| # | Step | Place before → after | Screens |
|---|---|---|---|
| M1 | Open Moby-Dick ch 23 (opens in the spread); Aa → Margin | 23 · 0:0 → 0:0 | r2-m00, r2-m01, r2-m02 |
| M2 | Select "cold malicious waves," → Explain (real); answer in the margin card | 0:0 → 0:0 | r2-m03, r2-m04 |
| M3 | Click the card's ×: the point is the × button itself; the card closes, no note made (**bug 1 fixed**) | 0:0 → 0:0 | r2-m05 |
| M4 | Click the empty margin: a note card opens on that sentence; × without typing: nothing is saved (`tinct-lab-highlights` = `[]`) | 0:0 → 0:0 | r2-m06, r2-m07, r2-m08 |
| M5 | Click the margin by "The land seemed scorching to his feet." → type a note → ×: saved, numbered 2 | 0:0 → 0:0 | r2-m09, r2-m10 |
| M6 | t → Chat → "Why does Ishmael call this chapter the stoneless grave of Bulkington?" → answer (real); × | 0:0 → 0:0 | r2-m11, r2-m12, r2-m13 |
| M7 | ▶ in the header: voice after 7.5 s; 0:00 → 0:23; the place follows the voice; pause | 0:0 → 1:46 (stored 23:1:46) | r2-m14, r2-m15, r2-m16 |
| M8 | Aa → Dark: same view; the reader's note reads `rgb(207, 202, 192)` on the dark page (**bug 3 fixed**) | 1:46 → 1:46 | r2-m17, r2-m18 |
| M9 | Edition pill → Modern English: the note and the Explain open with "made in the original · 1851"; their paragraph is underlined | 1:46 → 1:46 | r2-m19, r2-m20, r2-m21, r2-m22 |
| M10 | Scroll on through ch 23, 24, 25 into 26; reload | 26 · 0:278 → 26 · 0:278 (on screen 0:187 … 2:62) | r2-m23, r2-m24, r2-m25 |
| M11 | Back → library → the Bible's cover: blank linen at 2 s, reader ready at 13.4 s (**bug 14**); opens Genesis 1 in the spread | Bible 1 · 0:0 | r2-m26, r2-m27, r2-m28, r2-m29 |
| M12 | Chapter pill → search "Psalm 23" → Enter: Psalm 23 in the spread, 100 % of chapter | 501 · 0:0 | r2-m30, r2-m31 |
| M13 | Aa → Margin: the header says Psalm 23 but the page shows the Psalms title and Psalm 1; 4 s later the same; one wheel step: the place becomes **Psalm 1** (chapter 479) and is stored (**new bug A**) | 501 · 0:0 → 479 · 0:0 | r2-m32, r2-m33, r2-m34 |
| M14 | Search "Psalm 23" again from the margin reader: same (Psalm 23's heading 41,199 px down); reload: same | 501 · 0:0 | r2-m35, r2-m36, r2-m37 |
| M15 | Scroll the reader to Psalm 23's heading by hand: the verses beside the initial run under it (**new bug B**) | 501 · 0:0 | r2-m38 |
| M16 | Select "valley of the shadow of death," → Explain (stubbed); × closes, no stray note (**bug 1 fixed**) | 0:0 → 0:0 | r2-m39, r2-m40 |
| M17 | ▶: voice after 7.2 s, 0:00 → 0:08 from the Psalm's start ("AI narration · Psalm 23"); pause | 0:0 → 3:8 | r2-m41 |
| M18 | Aa → Book; scroll to verse 4 | 3:8 → 10:4 (BSB) | r2-m42 |
| M19 | Edition pill → King James: verse 4 in view; the mark sits on "valley of the shadow of death" | 10:4 → 0:66 (KJV, stored 23:0:66:kjv-en) | r2-m43-psalm-kjv-panel, r2-m43 |
| M20 | Edition pill → World English: verse 4 in view | 0:66 → 0:67 (WEB) | r2-m44-psalm-web-panel, r2-m44 |
| M21 | Reload: Psalm 23 at verse 4 (**bug 4 fixed**) | 0:67 → 0:67 | r2-m45 |

## Two-page spread (Chromium 1440 × 900)

| # | Step | Place before → after | Screens |
|---|---|---|---|
| S1 | Open Moby-Dick ch 37 (spread is the desktop default); → through ch 37, 38, 39, 40, 41 into 42. Folios 258/259 … 294/295, each spread +2 | 37 · 0:0 → 42 · 0:0 | r2-s00, r2-s-turn-00, -02, -03, -07, -17 |
| S2 | Rule 5.3, both cases; "% of chapter" 100 % on every chapter's last spread (**bug 8 fixed**) | see the next section | r2-s01 |
| S3 | ← then → over the ch 41 / 42 boundary; at 300 ms the leaf is mid-turn and the header still says ch 41 (**bug 18, third point, fixed**) | 41 · 22:165 → 42 · 0:0 | r2-s02 |
| S4 | Select "“Lord of the White Elephants”" → Explain (real, 3 requests: new bug C) | 0:0 → 0:0 | r2-s03, r2-s04 |
| — | Container restart; reopened at ch 42 in a new context: the same spread is now **322/323** (it was 294/295) (**bug 6, still present in part**). The Explain had not synced | 42 · 0:0 | r2-s05 |
| S5 | Same selection → Explain (stubbed); × works | 0:0 → 0:0 | r2-s06 |
| S6 | Select "was the whiteness … appalled me." → Note → type → × | 0:0 → 0:0 | r2-s07, r2-s08 |
| S7 | t → Chat → "What does Ishmael mean by the whiteness of the whale?" (stubbed). The panel covers x 1001–1440, most of the right page (**bug 15**) | 0:0 → 0:0 | r2-s09 |
| S8 | ▶: voice after 7.1 s; clicked "Romans" on the right page: the voice moved there; pause | 0:0 → 2:165 | r2-s10, r2-s11 |
| S9 | Aa → White: same spread | 2:165 → 2:165 | r2-s12 |
| S10 | Edition pill → Modern English: same spread; the note is redrawn on exactly "It was the whiteness of the whale that appalled me above all things"; the Explain underlines its paragraph (**bug 9 fixed**) | 2:165 → 2:165 | r2-s13 |
| S11 | Aa → Margin, then Aa → Two-page: the same spread, 322/323, same words left and right (**bug 7 fixed**) | 2:165 → 2:165 → 2:165 | r2-s14, r2-s15 |
| S12 | Back → library → the Bible: ready in 1.8 s, opens the synced Psalm 23 World English; Psalm 23 ends on the left page, Psalm 24 opens on the facing right page | 501 · 0:67 | r2-s16 |
| S13 | Select "My cup runs over." → Explain (stubbed); ×. ▶: voice after 6.8 s, 0:00 → 0:07; pause | 0:67 → 0:21 | r2-s17, r2-s18 |
| S14 | Aa → Dark | 0:21 → 0:21 ("pastures. He leads me") | r2-s19 |
| S15 | Edition → Berean Standard → King James → World English: the word at the place is "pastures" each time; folio 1,460 in all three (**bug 4 fixed**, **bug 6 cross-edition part fixed**) | 0:21 → 3:8 → 0:19 → 0:21 | r2-s20, r2-s21, r2-s22 |
| S16 | Reload | 0:21 → 0:21 | r2-s23 |
| S17 | Aa → Compare (World English \| Berean Standard): no raw markup, one centred folio, no gaps (**bug 10 fixed**); Aa → Two-page | 0:21 → 0:21 | r2-s25 |
| S18 | Edition → Berean Standard: Psalm 23 ends on the right page (1,461); → : Psalm 24 opens on the left page of a new spread (1,462) | 501 · 3:8 → 502 · 0:0 | r2-s26, r2-s27 |

## Rule 5.3 on the spread

| Case | Where | Before the turn | After the turn | Pass |
|---|---|---|---|---|
| Chapter ends on a **left-hand** page | Moby-Dick ch 37, folio 260 | ch 38's opening faces it on 261 (r2-s-turn-00) | ch 38 goes on at 1:171 on 262 | yes |
| Same | ch 40 → 41, folio 274 | ch 41's opening on 275 (r2-s-turn-07) | ch 41 goes on at 1:70 on 276 | yes |
| Same, Bible | Psalm 23 WEB on 1,460, Psalm 24 opening on 1,461 | r2-s16 | — | yes |
| Chapter ends on a **right-hand** page | ch 38 (263) → 39, ch 39 (265) → 40, ch 41 (293) → 42 | no facing opening | each next chapter opens at 0:0 on the left page of a new spread, head on the left (r2-s-turn-02, -03, -17) | yes |
| Same, Bible | Psalm 23 BSB ends on 1,461 (r2-s26) | no facing opening | Psalm 24 at 0:0 on the left of 1,462 (r2-s27) | yes |

## Phone upright (WebKit, iPhone 13 profile at 390 × 844)

| # | Step | Place before → after | Screens |
|---|---|---|---|
| P1 | Open Moby-Dick ch 30 ("page 1 of 2") | 30 · 0:0 | r2-p00 |
| P2 | Select "tripod of bones," → Explain (stubbed): the sheet's top is at y 630, the phrase at y 519, still in view (**bug 13, first point, fixed**); × | 0:0 → 0:0 | r2-p01, r2-p02, r2-p03 |
| P3 | Select "Khan of the plank, and a king of the" → Note → type → × | 0:0 → 0:0 | r2-p04, r2-p05 |
| P4 | t → Chat → "Why does Ahab throw his pipe into the sea?" (stubbed with a 9-paragraph answer): the thread scrolls so the answer's start is at the top (**bug 13, second point, fixed**) | 0:0 → 0:0 | r2-p06, r2-p07 |
| P5 | t → Appearance → Dark | 0:0 → 0:0 | r2-p08, r2-p09, r2-p10 |
| P6 | Tap the right side: page 2 of 2 | 0:0 → 2:37 | r2-p11 |
| P7 | t → Appearance → text size 1.0 → 1.4 ("page 2 of 4"; 2:37 on the page, 1:10 … 2:48) | 2:37 → 2:37 | r2-p12, r2-p13 |
| P8 | t → Book settings → Edition → Modern English · AI: both marks on the right words, "tripod of bones," and "Khan of the plank, and a king of the" (**bug 2 fixed**) | 2:37 → 2:37 | r2-p14, r2-p15, r2-p16 |
| P9 | Turn to page 4 of 4; ▶ (first tap shows the header, second plays): the voice reads the chapter's end, turns to ch 31 by itself, and reads on 0:00 → 0:18 smoothly: one sample of a half-laid page (0:0 … 0:5), then the first page 0:0 … 1:68 with the place rising 2–3 words a second, no jump (**bug 12 fixed**); pause | 30 · 3:13 → 31 · 1:55 | r2-p17, r2-p18-audio-0/1/2, r2-p19 |
| P10 | Chapter pill → Contents; library → the Bible (ready in 3.1 s; opens the synced Psalm 24 BSB) | 502 · 0:0 | r2-p20, r2-p21 |
| P11 | Chapter pill → search "Psalm 121" → Enter: verse lines ragged, the initial takes only its own lines (**bug 11 fixed**); tap to page 2 | 599 · 0:0 → 8:0 | r2-p22, r2-p23, r2-p24 |
| P12 | Select "the shade on your right hand." → Explain (stubbed); × | 8:0 → 8:0 | r2-p25 |
| P13 | t → Appearance → text size 1.4 → 1.0: the Psalm fits on one page | 8:0 → 8:0 | r2-p26 |
| P14 | ▶ 0:00 → 0:05 ("AI narration · Psalm 121"); the ribbon shows "Cancel" again for one sample mid-play (**bug 16**); pause | 8:0 → 2:5 | r2-p27 |
| P15 | t → Book settings → Edition → King James → World English: the word at the place is the end of verse 1 each time ("help." / "from?") | 2:5 → 0:14 → 0:19 | r2-p28-psalm121-kjv-panel, r2-p28, r2-p29-psalm121-web-panel, r2-p29 |
| P16 | Reload | 0:19 → 0:19 | r2-p30 |

## The 18 bugs of the first record

| # | First record | Now | Evidence |
|---|---|---|---|
| 1 | High: margin Explain card × misses; can create an empty note | **Fixed.** The × is the top element at its own point and closes the card in ch 23 and Psalm 23; an empty margin note is not saved | r2-m05, r2-m08, r2-m40 |
| 2 | High: phone, marks from another edition on the wrong words | **Fixed.** Both marks on the right words in Modern English | r2-p16 (compare r2-p05) |
| 3 | High: own margin note unreadable in Dark | **Fixed.** Note ink `rgb(207, 202, 192)` | r2-m18 |
| 4 | High: place keeps raw numbers across Bible editions; lost on reload | **Fixed** in all three layouts. Verse kept BSB ↔ KJV ↔ WEB and after reload; stored place valid | r2-m43, r2-m44, r2-m45, r2-s20–s23, r2-p28–p30 |
| 5 | Medium: Bible initial doubled | **Fixed.** "I" + "n the beginning", "A" + "Psalm of David." | r2-m29, r2-m31, r2-p23 |
| 6 | Medium: folios skip, repeat, run backwards | **Still present, in part.** Consecutive within a session (258 … 295), the same across Bible editions (1,460) and after a layout round trip. But the same Moby-Dick spread is 294/295 when reached by turning from ch 37 and 322/323 when ch 42 is opened directly | r2-s-turn-17 vs r2-s05 |
| 7 | Medium: layout round trip changes which page is left | **Fixed.** Same spread, same folios | r2-s13, r2-s15 |
| 8 | Medium: "% of chapter" short of 100 on right-ended chapters | **Fixed.** 100 % on ch 41, Psalm 23 BSB, Psalm 24 | r2-s01, r2-s26, r2-s27 |
| 9 | Medium: cross-edition marks in margin and spread | **Fixed.** Provenance "made in the original · 1851" on note and Explain cards; the spread draws them (note re-anchored on its words, Explain as its paragraph) | r2-m21, r2-m22, r2-s13 |
| 10 | Medium: Compare in the Bible (raw markup, gaps, clipped folio) | **Fixed** | r2-s25 |
| 11 | Medium: Bible verse indented under the initial, justified | **Fixed** in the spread and on the phone. In the margin reader see new bug B | r2-m31, r2-p23 |
| 12 | Medium: phone voice into the next chapter jumps | **Fixed** (one smooth run, ch 30 → 31) | r2-p18-audio-0, P9 log |
| 13 | Low: phone Explain sheet covers passage; chat answer not scrolled | **Fixed** both | r2-p02, r2-p07 |
| 14 | Low: Bible from library blank for seconds | **Still present, intermittent.** 13.4 s to ready in the margin session (blank linen at 2 s); 1.8 s on the spread, 3.1 s on the phone | r2-m27, r2-m28 |
| 15 | Low: desktop chat panel over the page | **Still present** (unchanged; may be intended). Margin: panel from x 1001 over the page's right edge and the notes column. Spread: covers most of the right page | r2-m13, r2-s09 |
| 16 | Low: narration start and buffering | **Partly fixed.** Ribbon label now right ("AI narration · Psalm 23"). Still: 6.8–7.5 s before the voice on desktop; the phone ribbon flips to "Cancel" mid-play | r2-m14, r2-m41, r2-p27 |
| 17 | Low: page typography | **Still present**, four of five points. The paragraph after a short first paragraph still wraps beside the initial (ch 23 margin, ch 42 spread); ch 37's first left page ends about 1.5 lines above the right; Psalm 24's facing opening stops about 3 lines short of the foot; folios use a thousands comma ("1,460"); the underline of a mark breaks into pieces while the voice plays. Fixed: the facing opening's last line is now justified | r2-m02, r2-s08, r2-s00, r2-s16, r2-m15 |
| 18 | Low: wording and caps | **Fixed.** "⁂ Ask"; contents search labels in sentence case, no small caps; header changes after the leaf turns | r2-m07, r2-m30, r2-s02 |

## New bugs, ranked

Severity: **High** loses the place or the reader's work, or breaks a core action. **Medium** is clearly wrong and visible in normal reading, or costs money on every use. **Low** is a rough edge.

### A. High (place lost): the margin reader shows the top of the Book of Psalms for a Psalm at its first word

- Steps: margin reader, the Bible, Berean Standard. Open Psalm 23 at its start by any of: Aa → Margin from the spread at Psalm 23 · 0:0; chapter pill → search "Psalm 23" → Enter; reload at 501 · 0:0.
- Expected: Psalm 23's heading at the top of the view.
- Actual: the header says "Psalm 23" and `data-place` is 501 · 0:0, but the view shows the Psalms title page and Psalm 1 (the scroller `continuous-reader` at scrollTop 0; Psalm 23's heading is 41,199 px down). It stays so after 8 s and after a reload. The first wheel step sets the place to **chapter 479 (Psalm 1) · 0:0** and stores it (`psalms: 1`, `sequentialChapter: 479`), so the reader's place is lost and synced. A mid-chapter place (WEB 0:67) reloads correctly (r2-m45), and Moby-Dick at 23 · 0:0 opened correctly (r2-m02), so it looks specific to a chapter-start place in a Bible book that is not the book's first chapter.
- Screens: r2-m32, r2-m33, r2-m34, r2-m35, r2-m36, r2-m37.

### B. Medium: in the margin reader, Bible verse lines beside the initial are drawn under it

- Steps: margin reader, Berean Standard, Psalm 1 or Psalm 23.
- Expected: the lines beside the initial start at its right edge (as in the spread, r2-m31, and on the phone, r2-p23).
- Actual: the second and third lines start inside the initial box, so their first letters are hidden: "he LORD is my shepherd;", "shall not want." (Psalm 23); "ho does not walk", "r set foot" (Psalm 1).
- Screens: r2-m38, r2-m32.

### C. Medium (cost): one Explain sends two or three paid requests when the answer is real

- Steps: select a phrase with the mouse, press Explain, with the real AI route.
- Expected: one `POST /api/chat` per selection (the speculative Explain, reused when Explain is pressed).
- Actual: margin, "cold malicious waves,": 2 requests 0.9 s apart, both on selection. Spread, "Lord of the White Elephants" + Explain: 3 requests at 00:41:30, :35 and :37. With the stubbed route, which answers at once, the same actions sent exactly 1 request each. So the duplicates seem to come while a real answer is still streaming. Each is a paid call; together they took 5 of the 7 actions in this run.
- Evidence: the route log in "Paid-action tally"; r2-m03, r2-s03, r2-s04.

### D. Low (cost, to confirm): opening a book sends a paid recap request by itself

- Steps: from Moby-Dick, back → library → the Bible.
- Actual: `POST /api/lab-recap` (127-byte body) on opening, with no action by the reader. `/api/lab-recap` is on the paid-route list of `build/RELEASE.md` § 4. It was let through and counted as an AI action; whether it generated anything was not checked. Every later context stubbed it.

### E. Low: after an edition change the narration ribbon loses its clock

- Steps: margin reader, ch 23, play and pause narration (ribbon shows "0:23 / 2:16"); edition pill → Modern English.
- Actual: the ribbon shows "AI narration · The Lee Shore" and an empty bar at the start, with no time.
- Screens: r2-m18 (before), r2-m20, r2-m21.

### F. Low: phone, large text, lines beside the initial are justified with very wide gaps

- Steps: phone, text size 1.4, open a chapter whose first paragraph sits beside the initial (Moby-Dick ch 31).
- Actual: "he     next     morning, / Stubb     approached" (three or four words per line, stretched).
- Screen: r2-p18-audio-0.

## Noted, not counted as reader bugs

- The layout chosen in Aa (Margin) did not carry from Moby-Dick to the Bible: the Bible opened in the spread (r2-m29). The first record saw the same. If layout is meant to be per book this is right; otherwise it is a bug.
- On the phone the header ignores taps while the reader's chrome is hidden (`pointer-events: none`); the first tap shows it, the second acts. Playwright's own `tap()` timed out on the header; touchscreen taps worked.
- In WebKit under Playwright, about 40 "… due to access control checks" errors for the reader's own `/assets/*.js` and fonts on the reload, as in the first record; the reader worked. Probably the harness's request routing in WebKit.
- `GET /api/social/*` answered 403 for the test account (social features exclude test accounts).
- The real spread Explain from before the container restart never reached the account's chat history (the browser was killed seconds after it).
