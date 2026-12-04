# Design directions, 4 December 2026

Status: **agreed** = Anders said yes; **proposed** = shown and liked, not formally approved; **open** = still being explored. Nothing here is built.

## Page typography (research: `reports/Beautiful book page design.md`, specimens: `beautiful-book-pages-2026-12-04.html`)
- **Agreed direction.** One classic face (EB Garamond) with true italics and small caps, no bold on the book page. About 66 characters per line. Margins narrow at the spine, deepest at the foot. 1 em paragraph indents, none after headings.
- **Proposed values.** Body 19 px phone, 21 px desktop, line height about 1.45. Justified on desktop, ragged-right with hyphens on phone.
- **Chapter opening.** Chapter number in spaced teal capitals, title in EB Garamond italic (Playfair stays for app menus only), dropped about a third down the page, teal first letter two lines (phone) or three (desktop), first words in small caps.
- **Running heads and page numbers.** Spaced small caps: book title on the left page, chapter on the right. Page numbers centred, old-style figures. Phone: "% of chapter" at the foot instead.
- **Section breaks.** One centred ornament (⁂).

## AI actions in the book (`ai-actions-in-the-book-2026-12-04.html`, `spread-headpiece-tailpiece-2026-12-04.html`)
- **Agreed.** No pills, boxes or ✧ on the page. Actions are words in small capitals, in the running-head grey with teal links.
- **Headpiece** under the chapter title: "primer · catch me up" (catch me up only from chapter 2 or after a break).
- **Tailpiece** after the last line: ornament, then "recap · quiz · your note", then "Next, [chapter] · nine minutes" (dropped on the desktop spread).
- **Explain, simplify, ask** stay on text selection. The highlighting tip and the sign-up box leave the page; sign-up gets its own page between chapters.

## Desktop two-page spread, phone and e-ink (`spread-headpiece-tailpiece-2026-12-04.html`)
- **Agreed.** Chapters open on a right-hand page; a short last page is fine; the tailpiece always follows the last line on the same page.
- **Phone.** One page at a time, chapter starts on a fresh page, running head names the chapter, thin page-edge hint on the right.
- **E-ink.** Pure black on white, teal becomes black, actions underlined, text weight 500, highlights as a grey underline, rules at least 1.5 px, instant page turns with a full refresh at chapter ends. Needs testing on a real device.

## Colour (`reader-colourways-2026-12-04.html`, `colour-mixer-2026-12-04.html`)
- **Open.** Anders is not yet hooked on any colourway. Current suggestion: keep Light and Night, replace White with a warmer daylight paper, add an Evening paper, and let readers choose paper, ink and accent separately. The mixer has 12 presets, including coloured inks (iron-gall blue-black, sepia).
- **Fix needed in code.** Night's faintest grey (`#776e65` on `#171411`) is about 3.7:1, below the 4.5:1 minimum.

## Book opening (`book-opening-mobile-2026-12-04.html`, `book-opening-desktop-2026-12-04.html`)
- **Agreed.** Desktop in four spreads: the closed book; frontispiece facing the title page; dedication facing the contents (with reading times); chapter one on the right. The note on the type moves to the back of the book.
- **Agreed.** The title page's original/modern switch shows a live sample sentence in the chosen edition.
- **Proposed.** Merge with today's library "flap": the flap (author and blurb) becomes the left page facing the title page; "Structure" becomes the contents page, "People & ideas" becomes "the cast" on the title page; "Begin reading" becomes turning the page. Phone: cover, flap, title page, contents, chapter one.
- **Only on first opening.** Afterwards the book opens at the reader's place.

## Library
- **Proposed, light changes.** Section headings in EB Garamond spaced small caps instead of bold sans; the hero shows the featured book as the same closed book used in the opening; cards show title and author, with year and time on hover. Keep the rows by House and shelf, search and the dark room.

## Margin reader (`margin-reader-marginalia-2026-12-04.html`, `margin-notes-at-scale-2026-12-04.html`)
- **Agreed.** The "Proposed" marginalia version: notes keyed by small teal reference numbers (no leader lines), no cards or shadows, small-caps labels, the reader's question as an italic line, no bold, page in the book system. The notes-on-the-page (Stripe Press) variants were tried and not chosen.
- **Proposed, from today's iterations:**
  - One open note at a time; others fold to number, label and one line, level with their passage.
  - Overflow gathers into "and 3 more · 10 11 12".
  - Follow-ups are open writing lines under the open note, plus "Ask about this page" at the foot. No "ask more" button.
  - Selecting text opens a draft note in the margin (no floating pop-up on desktop). If a pop-up is kept, it is paper-coloured with the field first. Phone: a bottom sheet with the same field.
  - Numbers sit in the gap between text and margin; hovering the gap shows a plus to add a note to that line.
  - Your notes, labelled "note": dark italic, gold rule and number, passage highlighted. A new draft looks the same from the start.
  - AI notes fade to pale grey (except the open one). Faded text is about 2:1, so it must return to full strength on hover; e-ink needs its own treatment.
- **Rejected today:** sticky-note slips and hover-only passage marks.
