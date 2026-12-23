# Landing page (`/about`, also `/try`), 23 Dec 2026

Anders: the current page is "not quite to the level of the design itself", wants "something that spellbinds".
Design proposal only. No app code is changed.

Open `index.html` through any static server (it uses ES modules).

## The idea
The page is one continuous shot of the product. A leather Meditations stands in Marcus Aurelius's tent. Scrolling lifts
it, opens it and reads it with you.

| Section | What happens |
|---|---|
| Hero to reader | The cover swings open on the photographed plate. The camera moves in on the book where it stands. A sentence is highlighted, Explain is pressed, and the answer writes itself in the reader's own card, pinned under the passage. You argue back. The page turns to Original beside Modern English. |
| Hear how it begins | Six of the library's rooms, Genesis (King James) first, each with its book and its first line. The book opens to its real first page once the room settles and shuts before the next room comes. Listen plays Tinct's own narration and lights each word. |
| Bring your own | A loose PDF is bound in leather and stamped in gold. |
| Shelf, prices, questions | The library's leather covers; prices printed on an open book; the live page's five answers, unchanged. |

## What is real
- The open spread and the Explain card follow the new reader (`?newReader=1&sharedReader=1&opening=2`), captured 23 Dec 2026: chapter on the left running on across the gutter, Primer · Summary, margin numeral, show-through, card with follow-up line. The lamplight on the paper is this page's own.
- Book plate, leather covers, paper, rooms and room videos: the app's own files (`book-plate.js`, `leather-book.js`, `library_2/assets`).
- Meditations text: both shipped editions, word for word. Explain and argue answers: the live page's approved copy.
- Narration: the shipped clips, cut to the first sentence (`assets/audio`). Word times are set from the pauses in each clip.
- Prices, FAQ and link targets: from the live `/about`.

## For whoever builds it
- Genesis: the reading runs verses 1-3, one verse on screen at a time. The room goes dark as it starts and the sun comes up on the word "light" (12.62 s). Its room is the library's own `scene-bible`; there is no video for it yet. "Open the book" goes to `/reader?book=bible&edition=kjv-en&chapter=1` (checked: opens the King James at Genesis 1).
- Inside each cover is the reader's own marbled endpaper (`newReader/delight/cover.ts` `marble`), drawn once per leather and saved. First pages (`first-pages.js`) are the opening words of the shipped editions.
- Menu: phones get a menu button with the same links and Sign in; from 600px the links stand in the bar.
- Room to room is one timed dissolve (1.15 s), not a scrubbed fade through black: scrolling only picks the room. The books stand in the same place, so one cover becomes the next. Words leave first and arrive last.
- Explain: 28.5% of the spread's width (280-400px) on desktop; on phones a sheet exactly as tall as its text. Under 900px the book shows one page; from 600px up (upright iPad) the answer is the pinned card, not the sheet.
- Bring your own text / Add a PDF go straight to the account page, not `/byob`: an account is required. `returnTo=/library?own=file` opens the library's Add window after sign-in.
- The first screen says "Scroll to open the book" (a button: it scrolls to the open book), and the waiting cover lifts a little every five seconds. Both stop once the reader scrolls.
- One smoothed scroll value per section drives everything (`stage`, `rooms`, `own` in `landing.js`). Reduced motion snaps to finished poses, with no video.
- Videos load only on windows 900 px and wider, and only for the room in view and the next. Phones get still rooms.
- Keep the signed-in redirect, titles, meta and JSON-LD of the live page. They are not in this mock.
- The live page's demo shows a modern Meditations passage that is not the shipped edition's text. This design uses the shipped text.
