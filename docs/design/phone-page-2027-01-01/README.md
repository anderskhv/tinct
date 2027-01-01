# The phone's page, from today's reader

Proposal, 1 January 2027. Not approved, not in the app. Built into the real phone reader behind `?sheet=foot` or `?sheet=top` (where the pills
stand; `?sheet=0` turns it off);
without it nothing changes. `phone-page.patch` applies to main at `157eea01b7`.

## Already there, kept
Swipe to fold, tap to slide. Print showing through the page's back while it turns. The bar that fades as you read. Menus, highlights,
notes, opening and finish.

## Changed
- **Paper.** The 3D book's sheet as one 16 KB tile, in a warm white. No dark line at the page's edge. A faint shade away from the light.
- **The turn.** The swiped page rolls over a soft cylinder instead of creasing flat. Same hand, same thresholds, same rule for when it
  turns (`pageFold.ts`). One small shader, no 3D library; without WebGL today's fold stays.
- **While reading, the page and one quiet number.** Title and chapter are gone until asked for. The foot has the page number (round 4:
  "we should show page numbers that can turn into % chapter/book"); a tap on it goes on to the percent of the chapter, then of the book,
  then back, and the choice is kept on the device (`tinct:phone-foot`). It is printed on the page: it bends and leaves with it.
  Anywhere else along the foot brings the pills.
- **Asked for, glass pills** (round 2: "the real gain could be the pills menu that only shows up when you request it"). A tap on the
  foot, the top edge or a blank spot in the middle brings the 3D book's pills: book and chapter; play and t. They stand in the page's
  margin and cover no line, except while the voice reads with the pills at the foot: then they stand above the player, over the last line.
  The full page line comes with them, in the left pill. The next page turn takes them away.
- **A menu is its pill opened out.** t and Contents grow from their pill as one piece of glass. Settings and Reading now are cards of the
  same glass. Nothing dims the page. All of it is the existing bar and panels restyled: no wiring changed.
- **At the foot, and the text from the top** (round 3: "pills at bottom ... the book shud start all the way at the top"). The top margin is
  24 px, or 6 px under a status bar. One line more per page (390 x 760: 23 to 24; under a 50 px status bar 21 to 22). The page number
  moved into the left pill. Each card takes the pills' place. `?sheet=top` is still built, for comparison; the try page shows the foot only.
- **The price.** While the voice reads, the pills stand above the player and cover the last lines until they go. A tap on the top edge no
  longer has a strip of its own.

## Scroll, upright (round 5)
1 January 2027: "should we introduce scroll mode on mobile too? so we have book and scroll for both mobile and desktop?"
- Appearance offers Book and Scroll on the phone, in the desktop's words. Book is the default. `?read=scroll` or `?read=book`, kept on the
  device (`tinct:phone-read`); only with the sheet on. Changing keeps the place, both ways.
- It is the desktop's scrolling reader (`BookScrollReader`) under the phone's own pills and cards. `LabApp` now tells two things apart:
  `continuousReader` (the text scrolls) and `marginReader` (there is a margin for cards). The phone has the first and not the second.
- One long sheet: the paper moves with its words, chapters follow with room between them, and the text runs out softly above the number.
- The number is the percent of the chapter or of the book; there are no pages. A tap on a word defines it, as in Book. A tap on blank
  paper (the sides, the strip at the foot) brings the pills; reading on sends them away.
- The End is the foot of the same sheet, and "Close scroll" goes on to the finish as on the desktop.
- **Sideways is left as it is.** Two pages are ruled out (too little space) and one wide page is less important (Anders, 1 January 2027).
  So a phone in Book still changes to Scroll when it is turned.

## Light, and the pills on scrolling up (round 6)
- Appearance has **Light** under Theme: Plain (the default), Window, Evening lamp, the 3D book's two lights by their names there.
  `?light=plain|window|lamp`, kept on the device (`tinct:phone-light`), only with the sheet on, and not in e-ink. One still layer
  (`realism/phoneLight.css` on the sheet's own `.lab::after`): pages turn and scroll under it, nothing is drawn anew. It has a night of its own.
  No room, table or book edges, and no tilting the phone for the light.
- In Scroll the pills also come when the reader scrolls back up some four lines (112 px), or reaches the book's start; a few pixels to
  reread a line do not bring them. Reading on sends them away. Jumps, the voice's own scrolling and chapters growing above do not count.
- "Light" and its three names are English only so far, as they are in the 3D book.

## Found in this round
- The pills round had broken a reader's own PDF on an upright phone: the curl's code was loaded for everyone. It now comes only with the sheet
  on. Eight tests in `sharedReader/pdf` caught it; the earlier round had not run them.
- The tap that brings the pills at the foot also pressed the page line under it, in Book too. Fixed.

## Left out on purpose
Table, cover edges, page stack, tilt, print showing through at rest (ruled out for phones, 18 December).

## Checked
Chromium at phone size, light and dark: on, back, put back, three quick swipes (same pages as today), chapter change, switching in
place. The landing moves no line. 852 new-reader and shared-reader unit tests pass (round 5). Round 2: pills, t, Contents, Appearance, Reading now and listening, light and dark; a
308 px wide phone. Not checked: Safari on a real iPhone, and its speed there.

## Before it goes live
- The title pages still fold flat.
- "Tap here for the menu" needs its place in `i18n`.
- Notes' marks are copied onto the bending page as on today's fold, but no test page here had notes.
- Found on the way, live today: in dark mode the words turn brown while a page is swiped. The fix is the last rule of `phoneSheet.css`.

`try-page/` makes the page that compares the two.
