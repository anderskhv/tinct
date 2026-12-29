# Motion — every movement in the reader, with exact values

What this file is: the complete list of things that move in the redesigned reader. Each motion has its trigger, the properties animated, start and end states, duration in ms, easing as a cubic-bezier, what interrupts it, and what replaces it under reduced motion and in e-ink mode.
When to read it: before building any transition, and whenever a frame shows a "before" and an "after" but not what happens between them.
How to use it: open [`motion-demo.html`](motion-demo.html) beside this file. It plays the key motions with these exact values (its constant `M`). Copy values from here; never invent one.

Related files: [`../DESIGN-RULES.md`](../DESIGN-RULES.md) wins over this file. Behaviour (what a tap or key does) is in [`INTERACTION.md`](INTERACTION.md). Colours come from `../tokens/tokens.css`; a hex value is written here only where a motion source defines it. Frame ids (`F001`…`F351`) refer to [`../frames.json`](../frames.json).

---

## 0. Ground rules

0.1 **Sources.** Every value below names its source. The three design sources are in [`sources/`](sources/). They record where a value came from. Do not take a value from them: this file holds every value, and where a source differs from this file, this file is right.

| Short name | Source |
|---|---|
| `opening` | [`sources/book-opening-motion-2026-12-04.html`](sources/book-opening-motion-2026-12-04.html) (the first opening the owner approved; M-01 and M-02 no longer take values from it) |
| `opening-r2` | the round 2 prototype of option (a) the owner approved on 9 Dec 2026 (owner round 1, item 11: "Yes option A. Ideally a slightly slower fade of the library background to the reader — but it's good."), in the owner-round review folder item11-opening-r2 (its prototype page, proto.html); its one change by the owner is written into M-01 and M-02 |
| `audio` | [`sources/audio-v2-2026-12-07.html`](sources/audio-v2-2026-12-07.html) (timings only; the trail colour is `#6a6256`, DESIGN-RULES 13.5) |
| `notes` | [`sources/notes-on-the-spread-2026-12-07.html`](sources/notes-on-the-spread-2026-12-07.html) (cards and margin numbers) |
| `production` | the live reader, cited as `app/src/lab/<file>:<line>` on `origin/main` |
| `(designer default)` | no source exists; the value is defined here, in the same family as the sourced ones, and is binding like every other value. All of them are collected in [`../DESIGNER-DEFAULTS.md`](../DESIGNER-DEFAULTS.md). |

0.2 **"Keep production's X"** means: do not change that animation; leave the code that produces it as it is.

0.3 **Easings.** Use only these.

| Name | Value | Used for | Source |
|---|---|---|---|
| `turn` | `cubic-bezier(.45,0,.55,1)` | page turn halves, phone page slide | `audio` (its ease function `x<.5 ? 2x² : 1-(-2x+2)²/2`, written as a bezier) |
| `card-out` | `cubic-bezier(.25,.7,.3,1)` | a card or panel opening | `notes` |
| `card-in` | `cubic-bezier(.5,0,.75,.35)` | a card, panel or sheet closing | `notes` |
| `grow` | `cubic-bezier(.2,.8,.25,1)` | a card growing from a selection; the opening's lift; (c) settle | `notes`, `opening-r2` |
| `draw` | `cubic-bezier(.45,.05,.55,.95)` | the note underline drawing itself | `notes` |
| `sheet` | `cubic-bezier(.2,.8,.2,1)` | phone bottom card, audio ribbon | `production` `app/src/lab/marginPhone/marginPhone.css:109-139` |
| `fly` | `cubic-bezier(.33,0,.15,1)` | (no longer used: the opening's lift uses `grow`) | `opening` |
| `swing` | `cubic-bezier(.42,0,.2,1)` | the front board opening | `opening`, `opening-r2` |
| `room` | `cubic-bezier(.4,0,.5,1)` | the library fading into the reader's room; the reader's page through the phone's paper | `opening-r2` |
| `shade` | `cubic-bezier(.3,0,.4,1)` | the shade over the right page while the board swings | `opening-r2` |
| `pop` | `cubic-bezier(.32,.72,0,1)` | a card appearing in the margin reader | `production` `app/src/lab/lab.css:1235-1241` |
| `tray` | `cubic-bezier(.22,.8,.3,1)` | the speed tray | `production` `app/src/lab/lab.css:3487` |

0.4 **Reduced motion** (`prefers-reduced-motion: reduce`). The opening, the page turn, cards and panels become a cross-fade of `200 ms` `linear` (designer default for the duration; the rule is DESIGN-RULES 17.3; F305). Every other motion jumps to its end state in `0 ms`. Each entry below states its own replacement.

0.5 **E-ink mode** (`html[data-eink="true"]`). Nothing animates: every motion, including the reduced-motion cross-fades, is `0 ms`. Production already treats e-ink as reduced motion (`app/src/lab/LabApp.tsx:1013-1017`) and removes the scrim fade (`app/src/lab/marginPhone/marginPhone.css:95`).

0.6 **Interruption, in general.** A motion never blocks input. A second trigger of the same motion finishes the first at once (jump to its end state) and starts the new one. Escape, a click, a key press or a scroll during the opening finishes it at once (`opening`: `anims.forEach(a => a.finish())`).

0.7 **The reading place.** No motion may write, move or lose the reading place. Position writes follow `app/src/lab/labPosition.ts` and the invariants in `AGENTS.md` on `origin/main`, "Reader And Position Invariants", which apply to `src/lab/labPosition*`. A motion that changes what is on screen (M-06, M-07, M-31) runs after the place is settled, never before.

0.8 **Text never moves** when a card, panel, sheet, ribbon or chip appears on the spread or the phone page (DESIGN-RULES 5.6). The only layouts where text moves are the margin reader (it scrolls) and a real change of page.

---

## 1. Opening and returning

### M-01 — First opening: the cover lifts and opens in place (spread layouts)

Frames: F001 (the motion), F002 (the landing). Both pictures predate the owner's ruling: `../ERRATA.md`.
Applies to: desktop wide window in the two-page layout (the default of a reader who never chose one, owner ruling, Anders, 10 Dec 2026), tablet lying flat. Trigger: the reader opens a book from the library that has no saved place (production decides; the same test that makes M-03 a "return").
Source: `opening-r2`, with the owner's one change (owner ruling 9 Dec 2026, owner round 1, item 11, option A): the library fades into the reader's room more slowly, finishing at `820 ms` instead of `620 ms`, after the board stands upright (`643 ms`) and before it lies open (`1080 ms`). Times are from the motion's first frame. S is when the front board starts to swing: `400 ms` when the reader's landing is laid out and drawn by then; otherwise the moment it is (the closed book holds until then: DESIGN-RULES 15.1a). The swing is the same either way.

| Step | Time (ms) | What moves | From → to | Easing |
|---|---|---|---|---|
| Lift | 0 – 460 | The closed book: the open book's right half, its board (Book, Light, White) or its paper block (Dark), with the thickness at the fore-edge and tail | From the shelf: `translate(dx,dy) scale(k)`, one uniform scale that lays the cover's art exactly over the shelf's cover, `transform-origin: 0 0` → `none` | `grow` |
| | 0 – 460 | The cover's own ground (the colour its design sits on, sampled at its edges) | `scaleX(art width ÷ board width)` about the art's centre → `none`: the ground widens into the front board; the art is never cropped or stretched | `grow` |
| | 0 – 460 | The cloth spine coming round onto the front board at the hinge (not in Dark) | `translateX(the art's inset)`, `opacity 0` → `none`, `1` | `grow` |
| | 0 – 460 | The thickness at the fore-edge: the page block's leaves, then the board | `translateX(−the art's inset)`, `opacity 0` → `none`, `1` | `grow` |
| | 0 – 460 | The thickness at the tail | `scaleX(art width ÷ book width)` about the art's centre, `opacity 0` → `none`, `1` | `grow` |
| | 0 – 760 | The lifted shadow (static and pre-blurred: never an animated `box-shadow`) | `opacity 0` → `1` at 45 % (widening with the board) → `0` | `ease-in-out` |
| Room | 0 – 820 | The library's picture (the view transition's old image) | `opacity 1 → 0` over the reader's room | `room` |
| Open | S – S+680 (400 – 1080) | The front board | `rotateY(0)` → `rotateY(-180deg)` about the spine, perspective `2400px` at the spine and the book's middle. Its inside is the reader's own left half with the title page on it, so it lands as the left half of the open book; the board under it never moves | `swing` |
| | S – S+243 | Its face darkens until it stands edge-on | black overlay `opacity 0 → .26` | `ease-in` |
| | S+243 – S+680 | Light on its inside | white overlay `opacity .12 → 0` | `ease-out` |
| | max(450, ready) | The reader's own right page and thickness under the closed book | shown in one frame, under the board (the closed book has arrived) | step |
| | from max(450, ready) to S+540 (450 – 940) | Shade over the right page | `opacity 0 → 1` in `10 ms`, then `→ 0` | `shade` |
| | max(780, S+380), `160 ms` | The reader's right half round the book (the book's shadow on its table) | the room over it `opacity 1 → 0` | `ease-out` |
| | S+600 – S+680 (1000 – 1080) | The reader's table round the left board (its shadow) | the room over it `opacity 1 → 0` | `ease-out` |
| Land | S+680 (1080) | The opening | leaves in the next frame: the reader is all there is | — |

End state: the landing (F002 as the ruling draws it): the title page on the left page, with no cover, facing chapter 1's first page on the right; no top bar, no foot; the ← in the page's corner. The margin reader and Compare do not take M-01: they take M-02a.
Interrupt: a key, click, wheel or touch finishes every part at once: a ready reader is simply there; one not ready yet keeps the closed book until it is, then is there.
(c) Settle, where the cover cannot open truly (DESIGN-RULES 15.1a): the library's picture fades into the room, `opacity 1 → 0`, `360 ms`, `ease-out`; when the reader is ready the open book fades in and rises: `opacity 0 → 1`, `translateY(10px) → none`, `360 ms`, `grow` (and so does a book opened at its start by a direct link, in place of M-03's first fade).
Reduced motion: no lift, no swing. The library's picture holds until the reader is ready, then cross-fades to the landing, `200 ms` `linear`. E-ink: `0 ms`.
Where it runs: the library draws none of it. At the tap it stops its scene, writes the hand-off (`tinct:opening`: the cover's rectangle, file and ground, the theme) and navigates at once, with a cross-document view transition that keeps its picture on top in the reader. The reader's head script draws the motion before the app runs (`app/src/lab/newReader/opening/openingRun.ts`); the app says when its landing is laid out (`openingBridge.ts`). Only `transform` and `opacity` animate. Nothing is written as a place while it runs (R-048).

### M-02a — First opening in the margin reader and Compare

Source: M-02, with the owner ruling 10 Dec 2026 on item 11: "No the margin reader should open the margin reader not the two page spread - and show it as two 'pages'", the two pages one under the other.
Applies to: a desktop window whose layout for the book is the margin reader or Compare (the reader's choice for the book; since the owner ruling of 10 Dec 2026 the default on a desktop window is the two-page spread, M-01, so this applies only to a reader who chose the margin reader or Compare).
The owner, 10 Dec 2026: "the book lands on the table (here imagine a set of papers that are connected at the spine), rests and then the front page turns like a real turn"; approved by him the same day as prototyped (after-margin-light-v3, after-margin-dark-v3). Compare takes the same motion. Readability first: nothing lies over the text once the sheet has turned.

| Step | Time (ms) | What moves | From → to | Easing |
|---|---|---|---|---|
| Lift and land | 0 – 560 | The stack of sheets, joined at the spine: the cover on its own ground (drawn down to the art at the first frame), two loose sheets' edges at the fore-edge and foot | From the shelf's cover → 2 % large over the title page's sheet (at 78 %) → lying on it; `transform` only | `grow`, then `cubic-bezier(.3,0,.2,1)` |
| | 0 – 560 | Its shadow | lifted (`opacity 0 → 1 → 0`), then close on the table (`0 → 1` from 78 %) | `ease-in-out`, `ease-out` |
| Room | 0 – 780 | The library's picture | `opacity 1 → 0` over the margin room | `room` |
| Rest | 560 – 840 | The stack lies still; the room over the reader gives way (`opacity 1 → 0`, `200 ms`, from max(560, ready)), so the bar and the notes column show round it | — | `room` |
| Turn | S – S+920 (840 – 1760) | The front sheet, in 20 strips each hinged on the one at its spine side, perspective `1500px` | each strip's angle from `stackAngles` (openingScene.ts): the spine strip follows `swing` from 0° to −180°, the free edge leads it by up to 75° mid-turn (more towards the edge), flat at both ends; each strip shaded by its own angle (face up to `.32` black edge-on, back up to `.26`) | sampled, `linear` |
| | S – S+240 | The loose edges and the close shadow | `opacity 1 → 0` | `ease-out` |
| | S – S+920 | Shade the turning sheet casts on the title page's sheet | `opacity 0 → 1` (35 %) `→ 0` | `ease-in-out` |
| | last 40 % of the turn | The turned sheet, lying past the spine beyond the reader's own sheet | `opacity 1 → 0` | ease-in |

S is 840 ms when the reader's front matter is laid out by 640 ms, otherwise 200 ms after it is.
End state: the reader's bar, the title page's sheet (iii) with the next page's (iv) under it. Interrupt, (c), reduced motion and e-ink: as M-01.

### M-02 — First opening on the phone and the one-pane layouts

Frames: F003 (the motion), F004 (the title page, one swipe back from the landing). Both pictures predate the owner's ruling: `../ERRATA.md`.
Applies to: phone upright, tablet upright, narrow desktop window.
Source: `opening-r2`, with the owner's changes: the library fades into the paper by `780 ms` (`620 ms` in the prototype), before the cover has swung away (`860 ms`); the cover takes the full screen, not the page's width (10 Dec 2026). No thickness is drawn: the board runs off every edge. S is `300 ms` when the reader's chapter 1 is laid out by then, otherwise the moment it is.

| Step | Time (ms) | What moves | From → to | Easing |
|---|---|---|---|---|
| Lift | 0 – 380 | The cover, grown to the full screen, edge to edge (owner ruling 10 Dec 2026: "mobile I'd like the cover to take the full screen then switch rather than say 80% of the height"): its art uncropped at the screen's width (at its height on a window wider than 2 : 3), centred | The art: from the shelf's cover → its full-screen place, `transform-origin: 0 0`; one uniform scale | `grow` |
| | 0 – 380 | The cover's own ground round the art | Drawn down to the art's box (the first frame is the shelf's cover alone) → the whole screen, from the art's centre | `grow` |
| | 0 – 620 | The lifted shadow | `opacity 0` → `1` (45 %) → `0` | `ease-in-out` |
| Room | 0 – 780 | The library's picture | `opacity 1 → 0` over the paper | `room` |
| Open | S – S+560 (300 – 860) | The cover | `rotateY(0)` → `rotateY(-100deg)` about the screen's left edge, perspective `1100px`: it swings away towards the reader | `swing` |
| | S – S+560 | Its face darkens | black overlay `opacity 0 → .3` | `ease-in` |
| | S+100 – max(780, S+480) | The reader's page (chapter 1's first) | the paper over it `opacity 1 → 0` | `room` |
| | S – S+560 | Shade over the page | `opacity 1 → 0` | `ease-in` |

End state: the title page, full screen, the ← in its corner; the author block, Structure, People & ideas and the introduction follow page by page, then chapter 1's first page (owner ruling 10 Dec 2026; DESIGN-RULES 15.2).
Interrupt, (c), reduced motion and e-ink: as M-01. A reader late past S: the cover stands full screen and waits; it swings when the reader is ready, up to 4 s after the tap (DESIGN-RULES 15.1a as changed on 10 Dec 2026), and settles in (c) after that.

### M-03 — Returning: straight to the place

Frames: F038 ret-place-sp, F041 ret-place-p.
Trigger: the reader opens a book that has a saved place.
There is no cover and no title page. The reader's page fades in once, when it is laid out: `opacity 0 → 1`, `240 ms`, `ease-out`. Nothing moves. **Keep production's first reveal**: `app/src/lab/lab.css:147-153` (`lab-first-reveal .24s ease-out`), with the page hidden until it is laid out (`app/src/lab/lab.css:141-143`).
Reduced motion and e-ink: no fade (`app/src/lab/lab.css:156-158`).

### M-04 — "Finding your place…" and its resolution

Frames: F037 ret-find-sp, F039 ret-find-mr, F040 ret-find-p (waiting); F038, F041 (resolved); F042 ret-late-sp, F043 ret-late-p (a later place arrives).
Trigger: the local place is known but the account's place has not answered yet. Production waits at most `3000 ms` (`LAB_INITIAL_CLOUD_WAIT_MS`, `app/src/lab/labPosition.ts:46`).

| State | Book text | Running heads and folios | Foot |
|---|---|---|---|
| Waiting | `opacity .32`, `filter: blur(.4px)` | `opacity .3` | the italic line `finding your place…` in place of the progress text |
| Resolved | `opacity 1`, `blur(0)` | `opacity 1` | the progress text |

Waiting → resolved: all three change together over `240 ms` `ease-out` (designer default; same length as M-03). If the place that arrives is on another page, the page content is swapped at the start of that fade, with no page turn. The foot line is replaced by the progress text with M-26's swap, or by the line "moved to your latest place · continue from chapter 1" (F042) with M-26.
Interrupt: the reader turns a page, scrolls, taps or types. The waiting state resolves at once at the local place, and a late place no longer moves the page (`shouldFollowLateCloudResume`, `app/src/lab/labPosition.ts:558-568`); it is offered as a quiet line instead (M-26).
Reduced motion and e-ink: the same states, changed in `0 ms`.

### M-05 — Leaving the book for the library

Trigger: ← in the header or on the title page; `l`.
**Keep production's veil**: the reader fades to the library's first colour, `opacity 0 → 1`, `180 ms`, `ease`, then the library loads (`LEAVE_FADE_MS`, `app/src/lab/labLeaveForLibrary.ts:10`, `:26-39`). The book does not close or fly back.
Reduced motion: no veil (`app/src/lab/labLeaveForLibrary.ts:28-29`).

---

## 2. Pages

### M-06 — The page turn on the spread

Frames: F023 turn-plain (ordinary turn, mid-way; drawn with the earlier flat turn, its leaf box follows the ruling below), F238 end-s-book-turn (the same turn during audio), F305 a11y-motion-sp (reduced motion). Demo: "M-06".
Applies to: two-page spread on desktop, tablet lying flat, and Compare. There is **one** turn. Audio, keyboard, click and swipe all play this same motion (DESIGN-RULES 5.7).
Trigger: next / previous page (INTERACTION R-011 to R-031). Source: `audio`.

Owner ruling 10 Dec 2026 ("also wonder if we could make page turns slightly more realistic?"; he chose variant C of the review, branch `nr/page-turn-realism`). It was: two flat halves of `300 ms` each, leaf A (the old page) `scaleX(1 → 0)` to the spine, then leaf B (the new page) `scaleX(0 → 1)` from it, each with a flat shade. Implementation: `app/src/lab/newReader/core/NrLeafCurl.ts`.

Forward turn, total `620 ms`. One leaf turns over the spine through 180°: its front is a copy of the old right page, its back a copy of the new left page (`backface-visibility: hidden`). The layer has no perspective (owner, Anders, 16 Dec 2026: the leaf grew taller than the page as it turned; it was `perspective: 8000px` on the spine at mid-height): every strip keeps the page's height and the turn shows in its width alone.

| Time (ms) | What moves | From → to | Easing |
|---|---|---|---|
| 0 | The new spread is put in place underneath. A copy of the old left page is held on top of the new left page | — | — |
| 0 – 558 | The text panel (the page between its inner and outer margin, one rigid strip; it holds the only copy of the text) | `rotateY(0)` → `rotateY(-180deg)` about the spine, lands at 90 % | `lift` `cubic-bezier(.52,0,.36,1)` over 0 – 558 |
| 0 – 558 | The margin strips: the inner margin (50/676 of the page) and the outer margin in two halves (74/676) | turn with the panel, each joined to the strip before it, rotated by `bend × c` more: `c` is −0.35 (inner margin), 0.55 and 1 (outer halves). `bend` = `26° × sin(2π u^0.82)`, `u` = time / 558: the fore-edge leads while the leaf lifts and trails as it falls; the root rises out of the gutter on a curve | as the panel |
| 558 – 620 | The fore-edge (the outer strips) | settles: `bend` = `−4° × sin(π (t − 558)/62)`, it rises a hair once and lands | linear |
| 0 – 620 | Light and shade on each strip (black and warm white `#fffaf0` overlays, `opacity` only) | from each strip's angle to the lamp at the upper left (rule 5.1): up to `.24` shade, `.10` light; at each joint the two strips agree, so the curve shades without bands | follows the geometry |
| 0 – ~300 | The shadow on the page the leaf leaves (the new right page), a band `360px` wide beside the leaf's far edge | `opacity 0 → .20 → 0` while the panel goes 0° → 95°, spreading as the leaf rises | follows the geometry |
| ~330 – 558 | The shadow on the page it comes down on (the held left page), beside the leaf's edge | `opacity 0 → .17 → 0` while the panel goes 100° → 180°, gone as it lands | follows the geometry |
| 620 | The held copy and the leaf are removed | — | — |

Every part is a Web Animation of `transform` or `opacity`, sampled from one geometry (21 keyframes, linear between them), all the same length, so a still can be taken at any share of it. A shade or light that never shows is not made. The leaf never reaches beyond the book's head or tail (16 Dec 2026; it reached about `30px` in perspective, accepted on 10 Dec and then ruled out: "the left page becomes too big (height) when it turns"). `app/scripts/check-new-reader-desktop-book.mjs` L1 samples its box every frame.

Owner ruling 26 Dec 2026 (he chose "Soft leaf" of three prototypes, branch `claude/desktop-turn-lab`; "it actually looks like a real page peel"): **on a desktop with a mouse the leaf is a soft one**, `app/src/lab/newReader/core/softLeaf.ts`, `560 ms`. The page is bent as a cone whose point lies 1.35 page heights below its foot (further below a page wider than it is high, so its head never rises over a low book): six flat facets meet along five creases fanning from there, the head's outer corner lifts first and the spine follows `.23` of the turn behind. Each facet carries its own cut of both pages, with the strokes, note and AI marks, initial and print from behind that stand on it (owner, same day: "we have to maintain the see through - keeping the highlights, notes on the pages as they turn"). One shadow, the leaf's own shape thrown on the pages beneath, follows the leaf's own steps; it is drawn small and soft while the reader reads, never blurred during a turn (27 Dec 2026). The first frame is the resting page and the last the page that stays. The table above holds for a tablet, and for a turn made before that file is in (it is fetched after the first page). The phone's turns (M-07) are untouched. The page is not dragged by the mouse: turning on the grab would move the saved place before the page was let go. Check: `app/scripts/check-new-reader-soft-leaf.mjs`.

In any window (27 Dec 2026): the copies stand on whole pixels, the photographed spine laid over the turn stays between the columns, and a book that changes size during a turn (window resized, chat docked) ends it.

The time runs once the frames come in time (27 Dec 2026): while they take over 40 ms, the turn moves no further than 40 ms in each, for its first 8 frames at most. Drawing the leaf for the first time is slow in Safari and slower without a graphics card, and no longer uses up the turn.

On a machine that cannot keep up (27 Dec 2026): where the soft leaf takes over 160 ms to be drawn lying flat, the earlier leaf (above, `620 ms`) takes its place before anything has moved, with the same words, highlights and notes; after two such turns it is the leaf for the rest of the session.

Backward turn: the mirror image. Hold the old right page; the leaf is the old left page with the new right page on its back, turning over the spine to the right. The light still comes from the upper left, so the leaf darkens as it lifts and brightens as it falls.

Pulled by hand (owner ruling, Anders, 27 Dec 2026; DESIGN-RULES 5.7c; `core/leafPull.ts`): a press on the outer 50 px of bare paper (58 for a finger), drawn 6 px inward, lifts the soft leaf, on a touch tablet too. Its paused tracks are set so that the leaf's edge, at the height it is held, stays under the hand (`softLeaf.followEdge`); held still, everything is still. Let go, it turns when it was drawn 40 % of a page (54 % until 28 Dec 2026) and not taken back more than 65 px (12 % of a narrow page), or flicked inward faster than .58 px/ms after 22 px; an outward flick over .32 px/ms sends it back. It falls on from where it is at 1.08 times the turn's speed, or lies back in at most `260 ms`. The reader's page changes once, when the leaf is down. Escape, a resize or leaving the window calls it off until then.

Into another chapter (owner ruling 10 Dec 2026; DESIGN-RULES 5.7): the same turn. The next chapter's text arrives a moment after the press and settles over a few renders, so at the press the old spread is copied and held, still, over the book; once the chapter has arrived and its pages and place have settled (at most 1200 ms), the turn above runs from those copies. Nothing of the arriving chapter shows before the turn. When the chapter is slow enough for its loading leaf (N-11) or fails (N-64), the held copies are lifted without a turn. A biblical book's half-title and a part title turn with their page.

Not animated: the cloth, the room, the header, the foot, margin numbers outside the leaves. Running heads and folios are part of their page and turn with it.
Cards: an open card closes at once (`0 ms`) when a turn starts.
Interrupt: a new turn while one is running finishes the first at once and starts the next, so holding an arrow key turns at the key-repeat rate without queueing.
Reduced motion: the old spread cross-fades out over the new one, `opacity 1 → 0`, `200 ms`, `linear` (F305). E-ink: `0 ms`.
Production today: the new page enters in `190 ms` from `opacity .45`, `translateX(±1.35rem)` (`app/src/lab/lab.css:627-643`). On the spread this is **replaced** by the leaf turn.

### M-07 — The page change on the phone and the one-pane layouts

Frames: F024 ph-first, F025 rd-phone2, F243 end-p-book-turn. Demo: "M-07".
Applies to: phone upright, tablet upright, narrow desktop window.
Total `320 ms`, easing `turn`. Source: `audio`.

| Direction | Old page | New page |
|---|---|---|
| Next | `translateX(0)` → `translateX(-100%)` | `translateX(100%)` → `translateX(0)` |
| Previous | `translateX(0)` → `translateX(100%)` | `translateX(-100%)` → `translateX(0)` |

The whole sheet of paper moves, the full height of the window. The words of the top bar and the foot stay still over it; the foot's numbers change at the start. (Anders, 24 Dec 2026, on the phone's “blinking”: “its the top bar”. When only the page area moved, the fold's shade jumped across the bar and the foot in one frame.)
Both sheets carry their paper as drawn pixels: Safari paints a new layer once without a large CSS image, which flashed at every turn.
A turn into the next or previous chapter is the same slide. A jump from the contents or search is not a turn and does not slide.
The slide plays when the gesture is recognised (on release). The page does not follow the finger (designer default; production also turns on release, `app/src/lab/labChrome.ts:1177-1185`). A vertical swipe (INTERACTION R-015) plays the same horizontal slide (designer default).
Interrupt: as M-06. Reduced motion: cross-fade `200 ms` `linear`. E-ink: `0 ms`.
Production today: the same `190 ms` enter as on the spread (`app/src/lab/lab.css:627-643`); **replaced** by this slide.

### M-08 — The margin reader: scrolling, sheets, chapter boundaries

Frames: F017 mr-first, F018 mr-read, F019 mr-end, F235 end-m-book-rest.
The margin reader is one native scroll through the whole book. Nothing is animated by the app while the reader scrolls: no snapping, no sticky chapter head, no parallax. Each chapter is a sheet; after the chapter-end line the paper ends, `28px` of room follows, then the next sheet begins with its cloth top border and chapter head. The sheets simply scroll past.

| Case | Motion | Source |
|---|---|---|
| Wheel, trackpad, touch | native scrolling | — |
| Arrow, Page, Space keys | a smooth native scroll (`behavior: 'smooth'`) for a single press; instant for a held key | **keep production** `app/src/lab/sharedReader/readerScrollKeys.ts:22-37`, `:103` |
| A jump (contents, notes & highlights, a quiet line, a link) | instant: the target is placed in `0 ms`, then M-26 offers the way back | (designer default) |
| Following the voice | M-25 | `audio` |

Reduced motion: key scrolling is instant (`app/src/lab/sharedReader/readerScrollKeys.ts:103`).

---

## 3. The top bar

### M-09 — The header going quiet while reading, and returning

Frames: F021 rd-show (lit), F022 rd-dim (dimmed), F018 mr-read (see `../ERRATA.md`: the frame is drawn lit; the rule is that it hides). Demo: "M-09".

Owner ruling 9 Dec 2026 (owner round 1), item 5: the margin reader's bar **hides** (option i) and the title **never moves** (option iii). On the spread the bar goes quiet as below; in the margin reader "quiet" is the hidden bar of the second table. In both, "Book · Chapter" is centred on the window lit and quiet alike: the line no longer slides to its centre when the edition part fades (it slid 98px), because the edition part now stands beside the icons (DESIGN-RULES 9.1).

One behaviour for the desktop header in both desktop layouts. The header is lit when the reader opens (`production` `app/src/lab/LabApp.tsx:985`). It stays lit until a row of "What makes it quiet" applies. A fixture sets the state with its `header` key (`"lit"` or `"quiet"`, `../build/STATE-PAGE.md`); the reader exposes the quiet state as `data-quiet` on `nr-header`.

| | Lit | Quiet |
|---|---|---|
| ←, the edition part ("Original · 1851 ∨", beside the icons), ▶ or ■, Aa, t | `opacity 1` | `opacity 0`; still clickable and focusable |
| "Moby-Dick · Chapter 1 — Loomings" | header ink | dim grey `--nr-chrome-paper-dim` (Book `#a59c88`), in place: it keeps its weight and position. The other themes' values are in `../tokens/tokens.css` |
| The ∨ after the chapter | `opacity 1` | `opacity 0` |
| The band and its hairline (DESIGN-RULES 9.2a) | `--nr-bar` | unchanged: the spread's quiet bar keeps its band |

Margin reader (Owner ruling 9 Dec 2026 (owner round 1), option i): the whole bar, band, hairline and words together, slides up by its own height and fades. Nothing of it is left on the page.

| | Shown | Hidden |
|---|---|---|
| The bar (`nr-header`) | `transform: none`, `opacity 1` | `transform: translateY(-100%)`, `opacity 0` |

| Change | Duration | Easing | Source |
|---|---|---|---|
| Lit → quiet | `240 ms` | `ease` | (designer default) |
| Quiet → lit | `140 ms` | `ease` | `production` `app/src/lab/lab.css:8054-8058` (its `color 140ms ease`) |

What makes it quiet:

| Layout | Trigger | Source |
|---|---|---|
| Spread | a page turn | `production` `app/src/lab/LabApp.tsx:5240-5246` |
| Spread | the pointer has not moved for `3000 ms` and no panel is open | (designer default) |
| Margin reader | the reader has scrolled down `24px` or more since the bar last returned | (designer default; rule: DESIGN-RULES 6.8) |

A resting pointer no longer hides the margin reader's bar; only scrolling down does (Owner ruling 9 Dec 2026 (owner round 1)).

What brings it back:

| Layout | Trigger | Source |
|---|---|---|
| Both | the pointer enters the top `56px` of the window | DESIGN-RULES 5.4 |
| Both | keyboard focus enters the header | DESIGN-RULES 5.4 |
| Both | a press on the header (the press also acts: one click, not two) | `production` `app/src/lab/LabApp.tsx:7886-7900` |
| Both | a panel opens (the header stays lit while any panel is open) | (designer default) |
| Margin reader | an upward scroll of `8px` or more | (designer default; rule: DESIGN-RULES 6.8) |
| Both | the reader reaches a chapter end line or the top of the book | (designer default) |

Audio does not change this: the header goes quiet during narration like at any other time (F214, F222). While the ribbon is up the lit header shows ■ where ▶ stands (DESIGN-RULES 13.4); ■ fades and returns with the other controls.
Phone: **keep production**, mirrored exactly (owner ruling 10 Dec 2026, DESIGN-RULES 9.2a-phone). The bar is the page's own paper, no band, no hairline. Its quiet state is production's (`app/src/lab/lab.css`, "Passive reading" and "Hidden chrome"): book title and chapter at `opacity var(--lab-quiet-chrome-opacity, .58)`, `160 ms` `ease`; the pill's bubble goes (`160 ms` `ease`) and its ∨ goes; ▶ and t fade out over `160 ms` and are then hidden (production does not draw them). A page turn quiets it; a tap in the centre of the page toggles it; a press on the quiet bar lights it and does nothing else. Rule 6.8's hiding is the margin reader's only; the phone does not hide its bar.
Reduced motion and e-ink: the same states, changed in `0 ms`.

### M-10 — A panel flowing out of the top bar (the paper strip), and closing

Frames: F111 s-a-mr, F112 s-a-sp (contents), F141 rnow-d, F146 f-appearance-mr, F155 f-tmenu-mr, F156 f-tmenu-sp, F295 r8-ed-open-d. Demo: "M-10".
Applies to: every desktop header control (chapter line, book title, edition, Aa, t) in the margin reader, spread, Compare, tablet upright, tablet flat and narrow window. All values (designer default); the easings are the card easings from `notes`, so panels and cards move alike.

The bar (DESIGN-RULES 9.2a, 9.2c; Owner ruling 9 Dec 2026 (owner round 1), item 4, scenario 5). The bar does not change colour when a panel opens or closes: it is `--nr-bar`, with its 1px hairline `--nr-bar-line`, before, during and after. The panel is the same `--nr-bar` surface; it starts 1px up, over the bar's hairline, and the hairline runs on down its open sides, along its foot and around the curved joins. Its shadow `--nr-bar-shadow` falls on the page only. Only the words and controls in the bar change: the open control in ink, the others stepping back (`../tokens/measurements.md`, row "Desktop header bar (56 px)"). It was: the whole bar turned from dark (spread) or the room colour (margin reader) to the panel's paper `--nr-panel` and back.

The scrim (DESIGN-RULES 9.3). These panels put no scrim over the page: Appearance, Advanced, Font, the desktop chat panel, the Talk panel, catch me up. Every other panel does. INTERACTION R-072 and R-073 list them.

Opening, total `220 ms`:

| Time (ms) | What moves | From → to | Easing |
|---|---|---|---|
| 0 – 120 | The bar's words and controls | the open control → ink, the others step back (the band does not change) | `ease` |
| 0 – 220 | The panel, hanging from the header's bottom edge | `clip-path: inset(0 0 100% 0)` → `inset(0)` (it unrolls downward; it does not slide or scale) | `card-out` |
| 80 – 200 | The panel's content | `opacity 0 → 1` | `ease-out` |
| 0 – 220 | The scrim over the page (only for a panel that has one) | `opacity 0 → 1` | `ease-out` |
| 0 | The trigger's ∨ | becomes ∧ | — |

Closing, total `160 ms` (+ the bar):

| Time (ms) | What moves | From → to | Easing |
|---|---|---|---|
| 0 – 160 | The panel | `clip-path: inset(0)` → `inset(0 0 100% 0)` | `card-in` |
| 0 – 160 | The content and the scrim | `opacity 1 → 0` | `ease-in` |
| 120 – 240 | The bar's words and controls | → header ink (the band does not change) | `ease` |

The panel's shadow is clipped with it; let the clip extend `60px` below the panel at the end state so the shadow shows.

The joins (DESIGN-RULES 9.2b) are part of the panel's shape. They are clipped by the same unroll, so they are the first part of the panel to show and the last to go; the clip extends `16px` to each side of the panel to take them in. They have no motion of their own.

| Case | Motion |
|---|---|
| Opening another header panel while one is open | The old panel is removed in `0 ms`. The bar stays as it is. The new panel opens with the table above. The scrim stays when both panels have one (no flicker). |
| From a panel with a scrim to a panel without one, or back | The scrim fades out or in over `160 ms` `ease-out` |
| Into a sub-panel (t menu → Book settings; Appearance → Advanced → Font) and back with ← | The panel's height changes over `150 ms` `ease` (the value production uses for its popup's height, `app/src/lab/lab.css:717`); the old content goes in `0 ms`; the new content fades in `120 ms` `ease-out` |
| Contents ↔ notes & highlights tab; the search field replacing the top row | The content cross-fades: out `0 ms`, in `120 ms` `ease-out`. The panel's height changes over `150 ms` `ease` |
| A setting changed in Aa | The page updates at once (see M-30, M-31). The panel does not move |

Interrupt: closing during the opening reverses from the current state using the closing values. Reduced motion: the panel and scrim cross-fade, `200 ms` `linear`, no unroll. E-ink: `0 ms`.

### M-11 — Phone bottom cards: open, drag, dismiss, scrim

Frames: F090 ex-phone, F093 define-p, F107 ph-ask-ans, F188 p-chat, F165 p-book, F068 more-phone, F152 p-appearance (no scrim), F308 kb-ask-p (keyboard up). Demo: "M-11".
Applies to: every bottom card on the phone upright (DESIGN-RULES 7.5).

| Motion | Property | From → to | Duration | Easing | Source |
|---|---|---|---|---|---|
| Open | card | `translateY(100%)` → `translateY(0)` | `220 ms` | `sheet` | **keep production** `app/src/lab/marginPhone/marginPhone.css:109-139` |
| Open | scrim, over the page **and the top bar** | `opacity 0 → 1` | `220 ms` | `ease-out` | **keep production** `app/src/lab/marginPhone/marginPhone.css:91-97`; covering the top bar is DESIGN-RULES 7.7 |
| Drag | card follows the finger downward only, 1:1 | `translateY(0)` → `translateY(dy)` | — | — | **keep production** `app/src/lab/marginPhone/LabPhoneCard.tsx:238` |
| Release, not far enough | card springs back | `translateY(dy)` → `translateY(0)` | `180 ms` | `sheet` | **keep production** `app/src/lab/marginPhone/LabPhoneCard.tsx:242` |
| Dismiss (drag, tap outside, ×, Escape, Back) | card | `translateY(current)` → `translateY(100%)` | `160 ms` | `card-in` | (designer default; production removes the card in `0 ms`) |
| Dismiss | scrim | `opacity 1 → 0` | `160 ms` | `ease-in` | (designer default) |

A release closes the card when the drag is longer than `min(120, max(60, 20% of the card's height))` px, or when it is a flick: faster than `0.6 px/ms` over at least `20px` (**keep production**, `app/src/lab/marginPhone/LabPhoneCard.tsx:357-362`). The drag starts anywhere on the card while its content is scrolled to the top; movement under `6px` is not a drag (`app/src/lab/marginPhone/LabPhoneCard.tsx:353`).

| Case | Motion |
|---|---|
| Appearance, Advanced, Font | No scrim at all; the card moves as above (DESIGN-RULES 7.7, 9.3; F152–F154) |
| One card replaces another (t menu item → its card; settings sub-sheet; More → a result) | The old card is removed in `0 ms`; the new one opens with the table above. The scrim stays |
| The card's height changes (a sub-sheet, a status line) | `height`, `150 ms`, `ease` (the value production uses for its popup's height, `app/src/lab/lab.css:717`). While an answer streams the card grows line by line with no animation, up to its maximum height (70% of the visible room, `app/src/lab/marginPhone/marginPhone.css:110`), then scrolls inside |
| The keyboard opens (F308–F310) | The card sits on the keyboard: its bottom edge follows the keyboard's top with the system's own animation; the card shrinks to the quoted line plus the field. No app animation |
| The page behind | Never moves and never scrolls while a card is open |

Reduced motion: card and scrim cross-fade `200 ms` `linear`; the drag still follows the finger; the spring-back is `0 ms`. E-ink: `0 ms`; scrim `rgba(255,255,255,.82)` (`app/src/lab/marginPhone/marginPhone.css:95`).

### M-12 — Phone: the t menu from the lit bar, and contents taking the full page

Frames: F157 p-tmenu (t menu), F113 moby-p, F124 bib-top-p, F130 find-p, F136 nh-p (contents). All values (designer default), in M-10's family.

| | t menu | Contents |
|---|---|---|
| Origin | the top bar's bottom edge (y `91px`, 1px up over the bar's hairline), `232px` wide, flush right under the t, with its one curved join (owner ruling 9 Dec 2026, owner round 1, W1; it was full width) | the top bar's bottom edge, full width, under the chapter pill |
| Open | `clip-path: inset(0 0 100% 0)` → `inset(0)`, `220 ms`, `card-out` | the same unroll to the bottom of the screen, `260 ms`, `card-out` |
| Content | `opacity 0 → 1`, `120 ms`, after `80 ms` | `opacity 0 → 1`, `120 ms`, after `100 ms` |
| Scrim | over the page only, from y `92px` down; the bar stays lit; `opacity 0 → 1`, `220 ms`, `ease-out` | none (the page is covered) |
| Pill | — | ∨ becomes ∧ at `0 ms` |
| Close | reverse unroll, `160 ms`, `card-in`; scrim `160 ms` `ease-in` | reverse unroll, `180 ms`, `card-in` |
| Choosing an item | the menu closes with its close motion while the item's bottom card opens (M-11). Both run together | the page behind is already at the chosen place when the panel has gone; then M-26 if a way back is offered |

Reduced motion: cross-fade `200 ms` `linear`. E-ink: `0 ms`.

### M-13 — The t mark

**Keep production's** spin and pulse on the t: `lab-super-spin` `440 ms` (0° → 405° → 360°), the arrive pulse `240 ms` `ease-out` (`app/src/lab/lab.css:5303-5375`). Reduced motion: a fade in place of the spin (`app/src/lab/labSuperGlyph.ts:60`).

---

## 4. Cards beside the text

### M-14 — A card opening from its margin number and closing into it

Frames: F077 nt-mine, F079 mn-gold-open, F088 ex-spread, F027 ph-side-note, F033 tab-card. Demo: "M-14". Source: `notes`.
Applies to: the spread, Compare, tablet upright, tablet flat, narrow window (wherever numbers show and the text does not scroll), and phone sideways.
The card sits under its passage with a `12px` gap, or above it when it would pass the page's foot; it never covers its own passage. Placement and sizes: `../tokens/measurements.md`.

Opening, total `340 ms`:

| What moves | Keyframes | Duration | Easing |
|---|---|---|---|
| The card, `transform-origin` = the centre of its margin number, in the card's own coordinates | `scale(.04)`, `opacity 0` → (at 40%) `opacity 1` → `scale(1)`, `opacity 1` | `340 ms` | `card-out` |
| The number | `opacity 1 → .4` | `200 ms` | `ease-out` |
| The rest of the page | M-15 | | |

Closing, total `550 ms` (the card is gone at `320 ms`):

| What moves | Keyframes | Duration | Delay | Easing |
|---|---|---|---|---|
| The card, same origin | `scale(1)`, `opacity 1` → (at 60%) `opacity 1` → `scale(.04)`, `opacity 0` | `320 ms` | 0 | `card-in` |
| The number | `opacity .4`, `scale(1)` → (at 35%) `opacity 1`, `scale(1.18)` → `opacity 1`, `scale(1)` | `260 ms` | `290 ms` | `ease-out` |
| The rest of the page | M-15, back | | | |

| Case | Motion | Source |
|---|---|---|
| A card with no number yet: a new Ask, Explain, Simplify, Evaluate, Counterpoint, Define, or a new note, on a fresh selection | It grows from the selection: `transform-origin` = `30px` right of the selection's start, on the bottom edge of its first line (the top edge when the card sits above). Keyframes as "Opening". `300 ms`, `grow` | `notes` |
| A primer or summary card on the spread (F055 ai-primer, F059 end-recap) | It grows from the centre of its link ("primer" or "summary") with the keyframes of "Opening", `300 ms`, `grow`, and closes back into the link with "Closing". No number is involved | (designer default) |
| That card closing when its result is saved (it now has a number) | "Closing", into the new number | `notes` |
| That card closing when nothing is saved (Define, People, an Ask closed before sending) | "Closing", back into the selection origin; no number settle | (designer default) |
| Opening a second card while one is open | The first closes with "Closing" and the second opens with "Opening", both starting at `0 ms` | (designer default) |
| A page turn while a card is open | The card is removed in `0 ms`; the number returns to `opacity 1` in `0 ms` | (designer default) |
| The card's height changes (an answer streams in) | The card grows downward as text arrives; no height animation; its top edge and origin do not move. If it would pass the page's foot it scrolls inside itself | (designer default) |
| Margin reader: a collapsed note expanding in its column | It expands in place: `height` from the collapsed line to the full card, `220 ms`, `card-out`; notes below are pushed down over the same `220 ms`. Collapsing: `180 ms`, `card-in`. **Keep production's** placement logic (`app/src/lab/sharedReader/SourceMarginRail.tsx`, `app/src/lab/sharedReader/desktopCardPlace.ts`) | (designer default) for the timing |
| Margin reader: a new AI card arriving beside its passage | `opacity 0 → 1`, `translateY(6px) → 0`, `180 ms`, `pop` | `production` family: `app/src/lab/lab.css:1235-1241` |
| Phone upright | No numbers: cards are bottom cards (M-11) | DESIGN-RULES 7.4 |

Interrupt: closing during opening reverses from the current state. Reduced motion: the card cross-fades, `200 ms` `linear`; the number changes opacity in `0 ms`; no scale. E-ink: `0 ms`.

### M-15 — The spread fading back while a card is open

Rule: DESIGN-RULES 5.6. The frames draw the page at full strength (see `../ERRATA.md`); this entry is the rule. Demo: "M-14" (the text around the card).
Applies to: the same layouts as M-14, except the margin reader (nothing fades there).

| What | Closed | Card open |
|---|---|---|
| Page text, running heads, folios, other margin numbers, other underlines and highlights, on **both** pages | `opacity 1` | `opacity .78` |
| The card, its passage, its underline or marker, its number (at `.4`, M-14) | `opacity 1` | `opacity 1` |
| Paper, fold shading, cloth, room, header, foot | unchanged | unchanged |

Fade out and back: `200 ms`, `ease-out`, starting with the card's motion. All values (designer default).
Reduced motion and e-ink: `0 ms`.

---

## 5. The marker

### M-16 — Selecting: the thin first pass

Frames: F063 sel-spread, F064 sel-margin, F065 sel-phone, F074 hl-zoom-d. Demo: "M-16–M-18", button "select".
Trigger: a text selection exists (while dragging, and after release).
The selection is drawn as the marker itself at `0.42` of the chosen ink's alpha (M-17 "Construction"), in the reader's current highlight colour (default: soft ochre). There is no flat system-selection box at any moment: set `::selection { background: transparent }` inside the book text and draw the strokes under the text.
Timing: `0 ms`. The strokes are redrawn on every selection change, in the same frame; nothing fades in. A line already drawn keeps its shape while the selection grows (the stroke is seeded per line, M-17).
Source: DESIGN-RULES 11.3 for the two strengths; `0.42` is the value used in frames F063–F076.
Reduced motion and e-ink: the same (there is no animation). E-ink ink: black at alpha `.16`, thin pass `.067`.

### M-17 — Highlighting: the full stroke, and how it is made

Frames: F069 hl-spread, F071 hl-margin, F072 hl-phone, F074 hl-zoom-d, F075 hl-zoom-p, F076 hl-zoom-p2, F073 hl-phone-dark. Demo: "M-16–M-18", button "highlight".
Trigger: the reader taps the highlighter or a colour dot on a selection.

Motion (all designer default): the full-strength stroke is drawn over the thin pass and wiped in, line by line, in reading order.

| What | From → to | Duration | Delay | Easing |
|---|---|---|---|---|
| Each line's full stroke | `clip-path: inset(0 100% 0 0)` → `inset(0)` (left to right) | `140 ms` | `60 ms` × line index, capped at the 5th line (`240 ms`); later lines start with the 5th | `ease-out` |
| The thin pass | removed when the last line's wipe ends | — | — | — |

Longest total: `380 ms`. The selection is cleared when the wipe starts. The selection bar stays, now showing the saved-highlight state (F067).

| Case | Motion |
|---|---|
| Changing a saved highlight's colour | The stroke's colour cross-fades, `120 ms`, `ease`; the shape does not change |
| Removing a highlight ("Remove") | `opacity 1 → 0`, `160 ms`, `ease-in`; then M-27 with "highlight removed · undo" |
| Undo | The stroke returns with the wipe above |
| A highlight coming into view (page turn, scroll, sync) | No animation; it is part of the page |

**Construction — why it looks applied by hand.** Keep production's stroke builder as it is: `careStroke()`, `careSeed()` and `careStrokeBox()` in `app/src/lab/careHighlight.ts:40-107`, with the stroke layer's CSS in `app/src/lab/lab.css:1324-1330`. The design changes exactly four things in it:

| Change | Production today | Design |
|---|---|---|
| The inks | `CARE_INKS`, `CARE_INKS_NIGHT` (`app/src/lab/careHighlight.ts:17-35`) | the table of inks below |
| Streak mask (`feColorMatrix`, alpha row) | `0.28 0 0 0 0.8` | `0.46 0 0 0 0.64` (the dry streaks show more) |
| Edge roughness (`feDisplacementMap` `scale`) | `0.9` | `2.2` |
| Strength | one strength | two: full, and the thin pass at ink alpha `× 0.42` (M-16) |

What the builder does (unchanged; listed so nobody replaces it with a box):

| Part | Value |
|---|---|
| Shape | One closed SVG path per line of the passage, drawn at true size. Not a rectangle |
| Height and place | `h = 1.18 ×` the font size, centred on the middle of the line's text box and moved down by `0.04 ×` the font size |
| Top and bottom edges | inset `1.2px` (± `0.25px`) from the band's top and bottom; drifting by up to `± 0.6px` along the line; carrying a `0.25px` sine wave |
| Start and end | `1.5px` before the first letter (± `0.5px`) and `1.5px` after the last (± `0.75px`); `3px` past a line end where the passage continues on the next line |
| End slant | Each end leans its own way: `h × (−0.12 … +0.20)`, limited to `± min(8px, 15% of the width)`, then halved |
| End bow | Each end bows outward by `4%–14%` of `h` |
| Ink density | A vertical gradient: alpha `× 1.32` at the top edge, `× 1.0` at 16%, `× 0.96` at 84%, `× 1.26` at the bottom edge (ink pools at the edges of a felt tip) |
| Where the tip lands and lifts | A second fill of the same path with a horizontal gradient: alpha `× 0.55` at the start of the passage's first line, fading to 0 over `min(14px, 25% of the width)`; alpha `× 0.4` at the end of its last line, over `min(9px, 20% of the width)` |
| Streaks | `feTurbulence` `fractalNoise`, `baseFrequency` `0.006–0.010` (along the line) and `0.55` (across it), 2 octaves, used as the alpha mask above |
| Rough edge | `feTurbulence` `baseFrequency 0.9`, 1 octave, into `feDisplacementMap`; then `feGaussianBlur` `stdDeviation 0.3` |
| Blend | The stroke sits **behind** the text (`z-index: -1` inside an isolated line) with `mix-blend-mode: multiply`, so the text's ink is untouched. In Dark the blend is `normal` (dark paper cannot be multiplied) |
| Seed | Every random value comes from a seed: the FNV-1a hash of the highlight's id plus the line's index. The same highlight has the same shape on every visit, at both strengths, on every device. While selecting (no id yet) the seed is the hash of the selection's first 40 characters plus the line's index (designer default) |
| Never | a `background-color` on the text, a `border-radius` box, a flat fill, or the system selection colour |

Inks (`r,g,b` and full-strength alpha). In the Book, Light and White themes:

| Name | Ink | Full | Thin pass (× 0.42) |
|---|---|---|---|
| ochre (default) | `206,156,58` | `.40` | `.168` |
| rose | `232,104,150` | `.32` | `.134` |
| sage | `112,186,86` | `.34` | `.143` |
| sky | `86,156,222` | `.30` | `.126` |
| lavender | `150,112,222` | `.30` | `.126` |

In Dark: ochre `214,170,90` at `.24`; the other four keep their `r,g,b` with alpha rose `.30`, sage `.22`, sky `.28`, lavender `.32`. E-ink: `0,0,0` at `.16` for every colour. The thin pass is `× 0.42` of these in every theme. If `../tokens/tokens.css` names these inks, the tokens win.
Reduced motion and e-ink: the full stroke replaces the thin pass in `0 ms`.

### M-18 — The thin pass fading when its card closes

Frames: F088 ex-spread, F091 define-sp, F102 sp-ask-type (thin pass under the passage while the card is open). Demo: "M-16–M-18", button "ask, then close the card".
Trigger: the card of an Ask, Explain, Simplify, Evaluate, Counterpoint or Define closes, or the selection is dropped without any action.

| What | From → to | Duration | Easing |
|---|---|---|---|
| The thin pass | `opacity 1 → 0`, then removed | `320 ms` (the length of the card's close, M-14) | `ease-out` |
| If the result is saved as an AI note | The thin AI underline is already in place under the thin pass; it stays | — | — |

A plain click that drops a selection (no card was open): the thin pass is removed in `0 ms`, like a selection.
All values (designer default). Reduced motion and e-ink: `0 ms`.

### M-19 — A new note: the underline draws, the number appears

Frames: F078 nt-write (writing), F077 nt-mine (saved), F080 ph-gold, F081 ph-gold-open. Source: `notes` for every value; the trigger is adapted to production's autosave (designer default).
Trigger: a new note is saved for the first time with text in it (production saves as the reader types). The card stays open.

| Time (ms) | What moves | From → to | Easing |
|---|---|---|---|
| 0 – 500 | The thin gold underline under the passage | `background-size: 0% 100%` → `100% 100%` (it runs along the passage in reading order) | `draw` |
| 0 – 320 | The thin first pass of the selection | M-18 | `ease-out` |
| 540 – 790 | The new margin number | `opacity 0`, `scale(.7)` → `opacity .4`, `scale(1)` (`.4` because its card is open) | `ease-out` |

After this the card closes with M-14 "Closing", into the new number. If the note is closed empty, nothing is drawn and the card closes into the selection origin.
Phone upright: only the underline draws (no numbers).
Margin reader: the underline draws the same way; the note is already in its column, so no number animates.
Reduced motion and e-ink: underline and number appear in `0 ms`.

### M-20 — The selection bar

Frames: F063 sel-spread, F064 sel-margin, F065 sel-phone, F066 more-spread, F067 more-saved-spread, F068 more-phone.

| What | Motion | Source |
|---|---|---|
| The bar appearing over a selection | `opacity 0 → 1`, `scale(.97) → 1`, `150 ms`, `ease-out`, `transform-origin` at the edge nearest the selection | `production` family: `app/src/lab/lab.css:17`, `:7691` |
| The bar going (selection dropped, an action chosen) | `0 ms` | **keep production** |
| The colour row appearing | `opacity 0 → 1`, `scale(.97) → 1`, `150 ms`, `ease-out` | **keep production** `app/src/lab/lab.css:7691` |
| More opening from the bar (desktop) | The list unrolls downward from the bar's bottom edge: `clip-path: inset(0 0 100% 0)` → `inset(0)`, `160 ms`, `card-out`; closes in `0 ms` | (designer default) |
| More on the phone | A bottom card (M-11) | DESIGN-RULES 7.5 |
| The bar following the selection | It is re-placed in the same frame, no animation | **keep production** |

Reduced motion (`app/src/lab/lab.css:7692`) and e-ink: `0 ms`.

---

## 6. Audio

Source for this section: `audio`, unless a row says otherwise. Demo: the card "M-21–M-25".

### M-21 — The spoken word

Frames: F213 m-A-book-play, F214 s-A-book-play, F215 p-A-book-play, F216–F218 (Dark).
Trigger: narration reaches a word (production's word timings).

| State of a word | Text colour | Background |
|---|---|---|
| Not yet read | ink | none |
| Being spoken | ink | wash `rgba(204,160,80,.27)` with `box-shadow: 0 0 0 2.5px` of the same colour, `border-radius: 3px` (Dark: `rgba(207,202,192,.14)`) |
| Being spoken, inside a saved highlight | ink | a deeper pass of the same highlighter: `--nr-audio-word-in-highlight` (`rgba(70,55,25,.24)`, multiplied under the stroke; Dark `rgba(207,202,192,.12)`, over the stroke), no `box-shadow`, `border-radius: 1px` (DESIGN-RULES 13.5b) |
| Read | grey `#6a6256` (Dark: `#8e8b85`) | none |

The row "inside a saved highlight" is an owner ruling (9 Dec 2026, owner round 1, item 13: option iv). The package drew no frame of the voice inside a highlight; the tan wash and its rim mixed with the highlight to olive and spilled past its edge. No line, paragraph or page behind a highlight carries a backdrop, whether the voice plays or not (DESIGN-RULES 11.3a).

Transitions on every word: `color 280 ms ease`, `background-color 160 ms ease`, `box-shadow 160 ms ease`. The wash leaves the previous word and arrives on the next in the same `160 ms` (a short cross-fade; it does not slide).
The text does not reflow: no weight change, no size change, the same justified lines (DESIGN-RULES 2.4).
Reduced motion: the same colours with `0 ms` transitions. E-ink: `0 ms` transitions; the wash is the e-ink marker ink `rgba(0,0,0,.16)`; read words use the theme's meta grey (designer default).

### M-22 — The grey trail, pause, stop

Frames: F220 m-A-book-pause-42, F222 s-A-book-pause-50, F224 p-A-book-pause-45 (paused), F225–F227 (progressing).

| Event | What happens |
|---|---|
| Playing | Every word before the spoken word in the chapter is "Read" (M-21). The trail grows one word at a time |
| Pause (ribbon ‖) | Nothing changes on the page: the trail stays grey, the wash stays on the word where the voice stopped. The ribbon's ‖ becomes ▶ in `0 ms` |
| Resume | The voice continues from that word; no motion |
| Stop (header ■, or the ribbon closing) | The wash leaves in `160 ms`; all grey text returns to ink in `280 ms` `ease` (the same transitions, M-21); the ribbon leaves (M-23) |
| The reader taps a word while the voice plays | The voice moves there (**keep production** `seekAudioToWord`, `app/src/lab/LabApp.tsx:3121`); words before it turn grey and words after it turn ink with the same `280 ms` transition. On the spread the pages do not move: a word on either page keeps the spread exactly as it is (owner ruling 9 Dec 2026 (owner round 1), item 14; DESIGN-RULES 13.5a) |
| A page turn or a chapter change by the voice | The new page's words start as "not yet read"; no transition on arrival |
| Seeking with the skip buttons | Trail and wash jump to the new word; the `280 ms` / `160 ms` transitions apply |

Reduced motion and e-ink: `0 ms`.

### M-23 — The ribbon arriving and leaving

Frames: F219 m-A-book-load-0, F221 s-A-book-load-0, F223 p-A-book-load-0 (loading), F213–F215 (playing), F233 end-m-book-browse ("back to the voice ↓"). All durations (designer default); geometry from `audio`.

| Layout | In (`240 ms`, `sheet`) | Out (`160 ms`, `card-in`) |
|---|---|---|
| Spread | The cloth board grows below the pages: its bottom edge from `13px` to `60px` below the page block. The ribbon's controls (in that band, `34px` high) fade in, `opacity 0 → 1`, `160 ms` `ease-out`, after `80 ms`. The pages do not move. The foot text under the book moves down with the cloth's edge | Controls fade out `120 ms`; the cloth returns to `13px` |
| Margin reader | The ribbon (`58px` high, pinned to the bottom of the window, the width of the sheet) slides up: `translateY(100%)` → `0` | `translateY(0)` → `100%` |
| Phone upright | The ribbon (`84px` high, pinned to the bottom) slides up: `translateY(100%)` → `0`. The foot text is replaced by the ribbon | `translateY(0)` → `100%`; the foot text returns in `0 ms` |
| Phone sideways, tablet upright, narrow window | As the margin reader | As the margin reader |

| Detail | Motion | Source |
|---|---|---|
| The header ▶ | becomes ■ in `0 ms` when the ribbon starts to arrive; back to ▶ when it has left. ■ is a filled square as wide as the ▶ glyph, as F219 draws it, in the same colour and place (size: `../tokens/measurements.md`, row "Header: stop ■"). At the end of the book the header shows ▶ while the ribbon is still up (M-25) | DESIGN-RULES 13.4, 13.4a |
| Loading | A spinner on the ribbon's play disc: one turn per `900 ms`, `linear`, endless. Still under reduced motion | **keep production** `app/src/lab/lab.css:7` |
| A message on the ribbon (errors, limits, "back to the voice ↓", "cancel" while loading) | The label text cross-fades: out `120 ms`, in `120 ms`, `ease` | (designer default) |
| When the ribbon leaves | On stop (the header ■). Also when a page is turned while narration is paused (**keep production**, `app/src/lab/LabApp.tsx:5240-5246`); while narration plays it stays up wherever the reader goes. The end-of-book ribbon leaves as M-25 says | `production` |
| "back to the voice ↓" | Shown after the spoken word has been off screen for `500 ms`; withdrawn in `0 ms` when the word is on screen again | **keep production** `LISTEN_PILLS_SETTLE_MS`, `app/src/lab/LabApp.tsx:326` |

Text never reflows when the ribbon arrives. In the margin reader and on the phone the ribbon covers the bottom of the view; the follow line (M-25) keeps the spoken word clear of it.
Reduced motion: cross-fade `200 ms` `linear`. E-ink: `0 ms`.

### M-24 — The speed tray

Frames: F228 m-A-book-play-x1.25-v1, F229 s-A-book-play-v1, F230 m-A-dark-play-x1.5-v1, F231 p-A-book-play-spd, F232 p-A-dark-play-spd; F170 p-audio (the same control in Audio settings).
Trigger: a tap on the speed chip.

| What | From → to | Duration | Easing | Source |
|---|---|---|---|---|
| The tray, rising from behind the chip | `opacity 0`, `translateY(.35rem) scale(.985)` → `opacity 1`, `translateY(0) scale(1)` | `170 ms` | `tray` | **keep production** `app/src/lab/lab.css:3487`, `:3567-3570` |
| Closing (tap outside, Escape, the chip again; owner ruling 9 Dec 2026 (owner round 1): choosing a speed no longer closes it) | removed in `0 ms` | — | — | **keep production** |
| The figures under the pill (owner ruling 9 Dec 2026 (owner round 1)) | slide to the chosen speed | `180 ms` | `cubic-bezier(.2,.8,.2,1)` | — |
| The chip's number | changes in `0 ms` | — | — | — |
| The voice | changes speed at once, without restarting | — | — | **keep production** |

Reduced motion and e-ink: `0 ms`.

### M-25 — The page following the voice; the rest at a chapter's end

Frames: F234 end-m-book-follow, F235 end-m-book-rest, F236 end-m-book-title, F237 end-m-book-end, F238–F242 (spread), F243–F247 (phone).

| Layout | How the page follows |
|---|---|
| Margin reader, phone sideways | A continuous glide. Target scroll = the spoken line `40%` down the view. Each frame: `scroll += (target − scroll) × (1 − e^(−dt / 0.45 s))`. It never jumps, snaps or eases per line |
| Spread | When the last word of the right page has been spoken the voice continues and the page turns with M-06. One turn per spread |
| Phone upright, one-pane | When the last word of the page has been spoken the page changes with M-07 |

| Event | Timing |
|---|---|
| The reader scrolls or turns away from the voice | Following stops at once. After `500 ms` the ribbon offers "back to the voice ↓" (M-23). Choosing it (designer default): margin reader — glide to the spoken word with the same `0.45 s` time constant; spread and phone — go to the spoken page in `0 ms` (no turn) |
| The last word of a chapter | The wash leaves that word (`160 ms`); the trail stays grey. The voice rests `2000 ms`. Nothing moves during the rest |
| After the rest | Margin reader: the glide carries on to the next sheet's chapter head; the voice reads the chapter number and name, then the text. Spread: M-06 if the next chapter starts over the page (F238–F241). Phone: M-07 |
| The last word of the book | The wash leaves that word (`160 ms`); the trail stays grey. The ribbon's ‖ becomes ▶ and its label becomes "the end · moby-dick", with the two links "↺ replay" and "back to the library" (F237, F242, F247; the frames' "back to library" is an erratum), with the label cross-fade (M-23). The header ■ becomes ▶ in `0 ms`; pressing it does what "replay" does. The ribbon leaves (M-23 "Out") when the reader turns back a page, opens another chapter or leaves the book (DESIGN-RULES 13.4a) |

Reduced motion (designer default): the margin reader moves to the next line's place in `0 ms` each time the spoken line changes, in place of the glide; turns follow M-06 / M-07's replacement. E-ink: the same as reduced motion.

---

## 7. Quiet lines, toasts, AI answers

### M-26 — A quiet line appearing in the foot, and withdrawing

Frames: F042 ret-late-sp ("moved to your latest place · continue from chapter 1"), F043 ret-late-p, F044 cont-sp, F045 cont-mr, F046 cont-p ("further on this device · continue from chapter 5"), F047 bib-cont-sp, F048 back-toc-sp, F049 back-toc-p ("continue from last position"), F050 back-nh-mr ("back to reading"), F051 wb-sp, F052 wb-mr, F053 wb-p ("welcome back · …"), F300 modern-ready-sp. Demo: "M-26". All values (designer default); when a line shows and goes is production's logic (`app/src/lab/LabApp.tsx:8644-8667`, `app/src/lab/labFurtherPlace.ts:1-12`).

The line takes the place of the progress text in the foot (spread: under the book; margin reader: bottom-left; phone: the foot).

| Step | What moves | From → to | Duration | Delay | Easing |
|---|---|---|---|---|---|
| In | The progress text | `opacity 1 → 0` | `120 ms` | `280 ms` after the page has settled | `ease-in` |
| In | The line | `opacity 0`, `translateY(4px)` → `opacity 1`, `translateY(0)` | `240 ms` | `400 ms` after the page has settled | `ease-out` |
| Out (withdrawn) | The line | `opacity 1 → 0` | `160 ms` | 0 | `ease-in` |
| Out | The progress text | `opacity 0 → 1` | `120 ms` | `160 ms` | `ease-out` |

"The page has settled" = the end of M-03, M-04, M-06, M-07 or a jump.
Withdrawn by: a page turn, scrolling on, a chapter change, choosing the link, or opening a panel that replaces the place. A page turn does not wait for the line: both run together.
Choosing the link: the page goes to the offered place (spread and phone: content swapped in `0 ms`, no page turn; margin reader: instant jump), and the line goes with "Out".
Reduced motion and e-ink: the line and the progress text swap in `0 ms`.

### M-27 — "note removed · undo"

Frames: F085 nt-undo-sp, F086 nt-undo-mr, F087 nt-undo-p.
Trigger: a note or highlight is removed, or a colour or note text is changed and can be undone (**keep production's** undo cases, `app/src/lab/labHighlightUndo.ts:50-58`).
The line shows in the foot exactly like M-26 "In", but with no `400 ms` wait: the progress text goes in `120 ms`, the line arrives in `240 ms` `ease-out` right after.
It stays `6000 ms` (**keep production**, `MARGIN_UNDO_MS`, `app/src/lab/LabApp.tsx:336`), then leaves with M-26 "Out".

| Event | Motion |
|---|---|
| The removed note's card | Closes with M-14 "Closing" but shrinks to the point where its number was; the number and underline fade `opacity 1 → 0` in `160 ms` `ease-in` |
| Undo (click, or Ctrl/Cmd+Z) | The underline and number return with `opacity 0 → 1`, `160 ms`, `ease-out`; the line leaves with "Out" |
| A second removal while the line shows | The text is replaced in `0 ms` and the `6000 ms` start again |
| A page turn | The line stays for its `6000 ms` (undo still works from the next page) |

Reduced motion and e-ink: `0 ms` changes; the `6000 ms` stay the same.

### M-28 — An AI answer pending

Frames: F108 ai-pend-sp, F110 ai-pend-p, F193 r8-chat-pend-d, F196 r8-chat-pend-p, F094 ev-look-sp ("looking it up"), F335 pdf-quiz-wait ("Writing questions…").
Three dots, each `5px`, `5px` apart. **Keep production's** breathing: each dot `opacity 1 → .25 → 1`, `1400 ms`, `ease-in-out`, endless; the second dot starts `200 ms` later, the third `400 ms` later (`app/src/lab/marginPhone/marginPhone.css:170-175`).
The dots appear in `0 ms` when the question is sent, in the place where the answer's first line will be. They are removed in `0 ms` when the first text arrives.
A status line ("I’ll look that up.", "Still looking, back in a moment.", "Writing questions…") is plain italic text under the dots, where production puts it (`app/src/lab/LabAskPane.tsx:678-681`). There is one line at a time: a new line takes the earlier one's place in `0 ms`. F094 and F195 draw two lines and no dots; that is an erratum (`../ERRATA.md`).
Reduced motion and e-ink: three still dots, no breathing (**keep production**, `app/src/lab/marginPhone/marginPhone.css:175`).

**Wait, then rise** (owner ruling, Anders, 18 Dec 2026: "not a fan of the load icon at the bottom of cards and then the cards springing up"; he picked the mock's "wait, then rise" for "all AI cards everywhere (phone, two page spread) - but not margin reader/scroll there we just do what we currently do"). On the phone and on a page (the spread, Compare, one pane, the tablets, the phone held sideways) no card stands while its answer is on its way: no dots, no loading bar, no short card that grows. The wait shows on what the reader pressed: a `1px` ink line under the pressed control ("Explain" in the selection's bar, the ··· of a More row, "Summary" or "Primer" under a title, the t of catch me up, the send arrow of type-to-ask) draws `scaleX(0) → scaleX(1)` and back, `1100 ms`, `ease-in-out`, alternating, endless; the selected passage's marker pass breathes `opacity 1 → .45 → 1` on the same clock; the selection's bar stays. The control carries `aria-busy`, and a polite live region says "Preparing the answer", then "The answer is ready". Then the card appears once, whole, at its final size: the phone's sheet rises `translateY(100%) → 0`, `320 ms`, `cubic-bezier(.2, .8, .2, 1)`, at the height it keeps (afterwards only the reader's drag moves it; what arrives later scrolls inside it); a card on a page appears where it stays (M-14's fade). A failure rises the same way with its notice. What is already there (a kept Primer, a kept Summary, an answer that came before the tap) opens at once with no wait shown. Calling it off: the waiting control pressed again, Escape, a press elsewhere, a page turn. A follow-up in a card that stands: the card stays as it is, the line draws under the field's send arrow, and the answer is added whole. An Ask card's first answer, and Try again, come into a card that already stands: the phone's sheet takes that answer's height in one frame and rises into it by `transform` alone, `320 ms`, once. Reduced motion and e-ink: the line is drawn whole and still, the passage's tint is steady, the card appears with no rise. The margin reader keeps the dots' successor of 17 Dec 2026 (the slim loading bar, `../ERRATA.md`).

**The same day's feedback** (Anders, 18 Dec 2026). The margin reader (Scroll) waits the same way: "don't like the scroll loading horizontal bar in the margin, but I guess we could do the same type of loading on the explain itself as we decided for mobile?". No loading bar and no card stand in the notes column while an answer is on its way; the line draws under the pressed control, the passage breathes, and the card arrives in the column once, complete. A question sent from a field (type-to-ask's slim field, a card's follow-up) waits as a ring around its send arrow, not a line under it: "we also need a loading sequence for ask where you just start typing, whilst thinking, maybe a ring around ask?". The ring is `1px`, the arrow's box plus `1px` each way, two of its four sides in ink, turning `360deg` in `900 ms`, linear, endless; reduced motion and e-ink: the whole ring in ink, still. A chapter's notes (Primer, Summary) or a catch-me-up entry that times out or fails with a server error is asked for once more after `1200 ms`, inside the same wait, before a failure is shown; a card that failed shows its notice and Try again with no follow-up field. A note dragged to another line is carried with the pointer by `transform` alone, once a frame, with no line drawn in the text ("Dragging notes up/down should not have a horizontal line that follows in the text, and rn it feels laggy and slow"); let go, it glides to its line in `180 ms`, `cubic-bezier(.2, .8, .2, 1)` (reduced motion and e-ink: at once).

### M-29 — An AI answer streaming

Frames: F109 ai-stream-mr, F194 r8-chat-stream-d.
Text is added as it arrives, whole words at a time. No per-word or per-letter fade, no typewriter timing. A caret — a `1px` × 1em ink bar — follows the last word and blinks: `opacity 1 → 0 → 1`, `1000 ms`, `steps(1)`, endless (designer default). The caret is removed in `0 ms` when the answer ends.
The card grows downward as lines are added (M-14: no height animation). In a scrolling card or sheet the view stays pinned to the newest line unless the reader has scrolled up (**keep production's** chat behaviour).
Stop, failure, "interrupted": the caret is removed in `0 ms`; the status line (states in `../states/STATES.md`) appears in `0 ms`.
Reduced motion and e-ink: no blink; the caret is steady.

---

## 8. Changing how the book looks

### M-30 — Theme change

Frames: F316 th-book, F317 th-light, F318 th-white, F319 th-dark, F320 th-eink, F146 f-appearance-mr, F152 p-appearance.
Trigger: a theme chosen in Appearance. The page behind the panel is live (DESIGN-RULES 9.3).
Room, cloth, paper, text, header and panel colours change together: `background-color`, `color`, `border-color`, `fill`, `180 ms`, `ease` (designer default). Images (the engraved initial, portraits) cross-fade in the same `180 ms` if they have a per-theme version. Marker strokes are redrawn for the new theme's inks in `0 ms` at the start.
Nothing moves and the text does not reflow.
To e-ink or from e-ink, reduced motion: `0 ms`.

### M-31 — Text size, font, spacing, margins, alignment, layout, edition

Frames: F146–F154 (Aa panels), F295 r8-ed-open-d, F296 ed-after-sp, F297 ed-after-p, F306 a11y-big-p, F307 a11y-small-p.
These all re-lay the text. One rule: **the paragraph the reader was on stays on screen; nothing slides.**

| Change | Motion | Source |
|---|---|---|
| Text size, font, line spacing, paragraph spacing, margins, alignment | The page is re-laid in `0 ms`, already at the kept paragraph. No fade (the reader is comparing settings live) | **keep production** |
| Layout (Margin ↔ Two-page ↔ Compare) | The new layout appears at the kept paragraph with M-03's fade: `opacity 0 → 1`, `240 ms`, `ease-out` | (designer default) |
| Edition (original ↔ modern english · ai) | The old text fades out `opacity 1 → 0`, `120 ms`, `ease-in`; the new text, already at the same paragraph, fades in `opacity 0 → 1`, `240 ms`, `ease-out`. Header, cloth, foot and margin numbers stay. The header's edition label changes at `0 ms`. No page turn, no scroll animation | (designer default); the paragraph rule is `app/src/lab/labEditionSwitch.ts:1-12` |
| The modern edition still being written (F298 fr-wait-d, F299 fr-wait-p) | The progress bar's width follows the count: `width`, `600 ms`, `sheet` | **keep production** `app/src/lab/lab.css:4402` |
| "modern english is ready · switch" (F300) | M-26 | — |
| A setting's switch | The knob slides in `160 ms` | **keep production** `app/src/lab/lab.css:5949-5954` |

Reduced motion and e-ink: `0 ms` for all.

### M-32 — Compare: paragraphs lining up

Frames: F323 cmp-c, F324 cmp-c-open, F325 cmp-c-next.
Paragraph n starts at the same height on both pages: the page with the shorter paragraph gains the space after it. The left page dictates where pages break. When the right page's last paragraph is longer than the room the left page gives it, the rest continues at the top of the next right-hand page, and both pages are level again from the next paragraph (DESIGN-RULES 16.1; INTERACTION R-163). The alignment is part of layout: it is computed before the spread is shown and nothing animates into place.

| Event | Motion |
|---|---|
| Entering Compare | M-31 "Layout" |
| Page turn | M-06, one turn for both pages; the new spread is already aligned underneath |
| A change that re-lays the text (size, font) | Re-laid and re-aligned in `0 ms` (M-31) |
| A card opening on either page | M-14 and M-15; the alignment does not change, because cards never move text |
| Hovering or selecting a paragraph | No linked highlight on the other page (designer default: the labels and the shared height already say they match) |

Reduced motion and e-ink: as M-06.

---

## 9. Talk and dictation

### M-33 — Talk states

Frames: F198 r8-talk-conn-d, F199 r8-talk-think-d, F200 r8-talk-speak-d, F201 r8-talk-muted-d, F202 r8-talk-min-d, F203 r8-talk-move-d, F204–F208 (phone), F258 r8-talk-lost-d, F259 r8-talk-mic-d, F180 d-talk-margin, F185 d-talk-spread, F190 p-talk.
The Talk panel opens like any t-menu item: M-10 on desktop, M-11 on the phone. On desktop it puts no scrim over the page (DESIGN-RULES 9.3; F198).
**Keep production's** Talk mark and all of its motion: the dotted sphere drawn by `app/src/lab/VoiceOrb.tsx`, driven by the state map in `app/src/lab/labVoiceCall.ts:102-112`. Do not re-time it and do not replace it with CSS animations.

| State (label) | What the mark does (production) |
|---|---|
| Connecting ("Connecting to AI…") | patches of dots fade in and out while the sphere turns slowly |
| Listening ("Listening") | a wave rolls down the sphere |
| Thinking ("Thinking") | the sphere spins faster, its tilt wobbles, dots flicker |
| Speaking ("Speaking") | the sphere swells with the assistant's real loudness; with no level it rests at base size (it never runs a timed pulse) |
| Muted ("Microphone off") | still, fainter |
| Disconnected ("Disconnected" · "Reconnect") | still, fainter |

The small status glyph beside a voice label in an ask field keeps production's values too: three bars waving, `900 ms`, `ease-in-out`, alternating, the second and third bars offset by `300 ms` and `600 ms`; thinking is three dots at `1100 ms` with `140 ms` steps (`app/src/lab/lab.css:1534-1560`).

| Event | Motion | Source |
|---|---|---|
| A state's label changing | text swap in `0 ms` | **keep production** |
| Connecting for more than `8000 ms` | the failed state appears in `0 ms` | **keep production** `LAB_CONNECTING_FAIL_MS`, `app/src/lab/labChrome.ts:79` |
| Minimise (–) | The panel closes with M-10 / M-11's close; the small strip "talk · listening" (F202, F208) fades in at the foot, `opacity 0 → 1`, `160 ms`, `ease-out` | (designer default) |
| Open again from the strip | The strip goes in `0 ms`; the panel opens with M-10 / M-11 | (designer default) |
| Talk moves the book ("moved to chapter 2 · undo", F203) | The page changes with M-06 / M-07 (margin reader: instant jump); the line appears inside the Talk panel in `0 ms` and stays `6000 ms` (as M-27) | (designer default) for the stay |
| End | The panel closes with M-10 / M-11's close | — |

Dictation in an ask field (F209 r8-dict-listen-d, F210 r8-dict-write-d, F211 r8-dict-none-d, F212 r8-dict-listen-p): the field's placeholder text changes in `0 ms` ("Listening — tap stop to finish", "Writing down what you said…"); the microphone icon becomes a stop square in `0 ms`. **Keep production**; no added motion.
Reduced motion and e-ink: every mark is still; states are told by the label alone.

---

## 10. Small production motions that stay as they are

| Motion | Value | Production |
|---|---|---|
| Focus ring | appears in `0 ms` on `:focus-visible` | browser default timing |
| Tooltip on an icon button (F304 a11y-focus-sp) | appears after the browser's or production's existing delay, `0 ms` fade | **keep production** |
| The "saved" mark beside a note after it is stored | `opacity`, `200 ms`, `ease` | `app/src/lab/lab.css:8161` |
| The version pill that names the edition after a switch | `opacity`: in `240 ms`, hold `1760 ms`, out `600 ms` (total `2600 ms`, `linear`) | `app/src/lab/lab.css:6195-6204` |
| The explain wait shimmer and spinners | as production | `app/src/lab/lab.css:1199-1208`, `:7` |
| Full-screen hint "j · k turn the page · f leaves full screen · ? all keys" (F036 full-sp) | M-26's "In", stays `4000 ms`, M-26's "Out" | (designer default) |
| Chapter-end and chapter-start links, the account line | no motion; hover changes colour in `0 ms` | — |
| The first-visit hint line (margin reader F017; spread, chapter 1's opening F020; spread, any other page F054; phone F024) | present from the first paint; removed in `0 ms` after the first Ask, Explain or Simplify | `app/src/lab/labSelectionActions.ts:6-32` |

---

## 11. Every "(designer default)" in this file

| Motion | What was defined here |
|---|---|
| 0.4 | reduced-motion cross-fade length `200 ms` `linear` |
| M-04 | resolve fade `240 ms` `ease-out`; page swapped without a turn when a late place arrives |
| M-06 | the backward turn (mirror image) |
| M-07 | plays on release, no finger-follow; a vertical swipe slides horizontally |
| M-08 | jumps are instant |
| M-09 | lit → quiet `240 ms`; `3000 ms` pointer idle (spread); margin reader hides on `24px` down, returns on `8px` up (Owner ruling 9 Dec 2026 (owner round 1)); lit while a panel is open; lit at a chapter end |
| M-10 | all panel timings: bar `120 ms`, unroll `220 ms`, content `120 ms` after `80 ms`, scrim `220 ms`, close `160 ms`, panel switching, content swaps |
| M-11 | dismiss `160 ms` `card-in`; scrim out `160 ms` |
| M-12 | phone t menu and full-page contents timings |
| M-14 | primer and summary cards growing from their link; closing into the selection origin; two cards swapping; card removed on page turn; no height animation while streaming; margin-reader expand `220 ms` / collapse `180 ms`; margin-reader arrival `180 ms` |
| M-15 | the page fading to `.78` in `200 ms` |
| M-17 | the seed used while selecting; the left-to-right wipe `140 ms` per line with `60 ms` stagger; colour cross-fade `120 ms`; removal fade `160 ms` |
| M-18 | thin pass fading in `320 ms` `ease-out` |
| M-19 | underline and number drawn at the first save while the card stays open |
| M-20 | More unrolling from the bar in `160 ms` |
| M-21 | e-ink: the wash is `rgba(0,0,0,.16)` |
| M-23 | ribbon in `240 ms` / out `160 ms`; controls fade; label cross-fade `120 ms` |
| M-25 | how "back to the voice ↓" returns; the reduced-motion replacement for the glide |
| M-26 | every value of the quiet line: `240 ms` in after `400 ms`, `160 ms` out, `120 ms` progress swap |
| M-27 | card shrinking to its number's point; number fade `160 ms` |
| M-29 | caret blink `1000 ms` |
| M-30 | theme colours changing over `180 ms` |
| M-31 | layout change fade `240 ms`; edition change `120 ms` out / `240 ms` in |
| M-32 | no linked hover highlight between the two pages |
| M-33 | minimised strip fade `160 ms`; "moved to chapter 2 · undo" stays `6000 ms` |
| §10 | full-screen hint stays `4000 ms` |
