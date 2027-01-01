# The phone's page, from today's reader

Proposal, 1 January 2027. Not approved, not in the app. Built into the real phone reader behind `?sheet=1` (`?sheet=0` turns it off);
without it nothing changes. `phone-page.patch` applies to main at `157eea01b7`.

## Already there, kept
Swipe to fold, tap to slide. Print showing through the page's back while it turns. The bar that fades as you read. Menus, highlights,
notes, opening and finish.

## Changed
- **Paper.** The 3D book's sheet as one 16 KB tile, in a warm white. No dark line at the page's edge. A faint shade away from the light.
- **The turn.** The swiped page rolls over a soft cylinder instead of creasing flat. Same hand, same thresholds, same rule for when it
  turns (`pageFold.ts`). One small shader, no 3D library; without WebGL today's fold stays.
- **While reading, nothing but the page.** Title, chapter and page number leave with the bar. A tap on the top edge, the foot, or a blank
  spot in the middle brings them back. The foot says so once per device. With the bar, the foot shows page, percent and a line.

## Left out on purpose
Table, cover edges, page stack, tilt, print showing through at rest (ruled out for phones, 18 December).

## Checked
Chromium at phone size, light and dark: on, back, put back, three quick swipes (same pages as today), chapter change, switching in
place. The landing moves no line. 496 new-reader unit tests pass. Not checked: Safari on a real iPhone, and its speed there.

## Before it goes live
- The title pages still fold flat.
- "Tap here for the menu" needs its place in `i18n`.
- Notes' marks are copied onto the bending page as on today's fold, but no test page here had notes.
- Found on the way, live today: in dark mode the words turn brown while a page is swiped. The fix is the last rule of `phoneSheet.css`.

`try-page/` makes the page that compares the two.
