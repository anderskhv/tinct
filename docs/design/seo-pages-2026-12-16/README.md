# Public pages in the leather-book design — 16 Dec 2026

The pages search engines see (the book page `/read/{book}`, the chapter pages `/read/{book}/chapter-N`, the shelf hubs
`/read/shelf/{shelf}`) restyled to match the leather-book reader: the same paper, the same EB Garamond, the book's own
leather. Design only; nothing here is wired into the app.

## What is in this folder

| Path | What |
|---|---|
| `seo.css` | The whole design, one stylesheet (29 KB, 7 KB gzipped). Replaces `index-*.css`, `useLabDictation-*.css`, `chapter-page.css` and `tinct-fonts.css` on book and chapter pages, and the hub's inline `<style>` + `tinct-ui.css` on hubs. |
| `mock/book.html`, `mock/chapter.html`, `mock/shelf.html` | The live pages of 16 Dec (`snapshots/`), with only their stylesheets swapped. Add `?theme=dark` (or `white`, `book`). |
| `mock/assets/fonts/` | The three subset fonts (below). |
| `build-mocks.py` | Rebuilds `mock/` from `snapshots/`; it lists every change made to the live markup. |
| `stills/` | Desktop 1440×900 and phone 390×844, Light and Dark, plus Both view and the chapter ends. |

Serve the folder (`python3 -m http.server`) and open `mock/book.html`.

## Fixed, and kept

Words, headings and their order, addresses and links, structured data, the Original / Modern / Both switch, "Continue
reading" and the saved-place line are the live page's own. The markup is untouched except for:

1. **`--leather` and `--leather-2` on `.lab`** (and on each hub `<li>`): the book's binding. Everything leather (title
   band, board round the page, Continue button, hub hardcovers) derives from these two.
2. **One line on the book page**, `<p class="book-head-blurb">`, under the author: the book's existing `meta.blurb`
   from `libraryTaxonomy.ts` (the line the hubs already show). Omit the element when a book has none.
3. The reader's `--lab-font-reader` inline variable is dropped; the page sets its own type.

## Per-book data

Leather: `docs/design/leather-book-2026-12-11/plate/cover-map.json` (128 books → leather) and `plate/covers.json`
(the colours). The same mapping the reader's covers use, so the public page and the book you open are one binding.

| Leather | `--leather` | `--leather-2` |
|---|---|---|
| cognac | `#6a4024` | `#52311c` |
| forest | `#2a3a2f` | `#233127` |
| black | `#252423` | `#1a1918` |
| navy | `#1f2b45` | `#172036` |
| plum | `#3e2438` | `#2e1a2a` |
| oxblood | `#4e1d1c` | `#3c1615` |

A book missing from the map falls back to forest (the stylesheet's default). Dark theme deepens both colours
(62% toward black) in CSS; no extra data.

Title-page line: `meta.blurb` (above). No new copy is needed.

## The design

**Book page.** The page is one leaf of the book on its leather board (11 px of the binding round the paper, a fore-edge
of stacked pages at the right). Across its head a leather title band with a gilt fillet; title blocked in gold
(EB Garamond 500, gold gradient), author in gold italic. Below: the blurb in italic, shelves and "Includes" in small UI
type, the ⁂ (drawn in CSS: the subset font has no glyph), then chapter 1 with a drop cap. After the text: Continue in
the book's leather with gold lettering, the saved-place line in italic, Recap / Quiz me, chapter turns, the edition
note, the contents as a three-column list with hairlines, related books in italic.

**Chapter page.** The same leaf with a slimmer band (book title and author), then "CHAPTER 2." letterspaced as the
reader sets it. Both view widens the leaf to 1120 px, two columns with a centre rule, paragraph-aligned, no drop cap.

**Top bar.** The reader's own, quiet: ← · title · chapter centred · edition pills (chosen one filled in ink) · Aa.
Margin note ("Highlight any passage…", Primer, ask box) hangs right of the leaf from 1420 px; hidden below.

**Phone.** The leaf fills the screen, no board; the band stays as the head (104 px book, 72 px chapter). Text 19 px
ragged-right. Pills centred under the head. Ask box docked at the bottom, as today.

**Shelf hub.** The library's hardcovers: each cover painting set into its own leather board with a gilt fillet and a
groove by the spine, standing on a shelf ledge; title in Garamond, author · year in UI type, blurb in italic.
Playfair 500 for the hub's heading only.

**Themes.** Light (room `#ddd8cd`, paper `#efeadf`) and Dark (room `#111214`, paper `#1d1e21`) shown; White and Book
also defined. Recommendation: with no saved preference, follow `prefers-color-scheme` (today `scene-layout.js`
always picks Light).

## Speed

| | Today | This design |
|---|---|---|
| Fonts, book and chapter pages | ~297 KB (EB Garamond, Literata, Playfair, IBM Plex) | **55 KB**: `ebg-roman-400-600.woff2` 35 KB (variable 400–600) + `ebg-italic-400.woff2` 20 KB |
| Fonts, hubs | (as above) | 74 KB: + `playfair-500.woff2` 19 KB |
| CSS | `index-*.css` 90 KB + `chapter-page.css` | `seo.css` 29 KB (7 KB gzip) |
| Images above the text | none | none: the leather is a gradient plus a 1.3 KB inline SVG grain |

- Subsets: Latin plus punctuation and arrows (fonttools). No `smcp` in the source, so small caps are uppercase + tracking.
- No layout jump: `Garamond fallback` is Georgia with `size-adjust`/ascent/descent overrides matched to EB Garamond;
  `font-display: swap`. In production, `<link rel="preload" as="font" crossorigin>` the roman file only.
- No canvas, no JS for the look; `backdrop-filter` only on the sticky bar.

## Porting notes

- `build-chapter-pages.mjs`: swap the stylesheet links for one `seo.css` (hashed), add the two variables to `.lab`
  from the cover map, add the blurb `<p>`. Hubs: drop the inline `<style>`, set `--leather` per `<li>`.
- `seo.css` assumes the class names of 16 Dec (`.lab`, `.book-head`, `.chapter-pairs`, `.chapter-col-*`,
  `.chapter-continue`, `.scene-turns`, `.book-chapters`, `.hub-books`…). Rename together or not at all.
- Run `check-chapter-pages.mjs` afterwards; text and links must come out byte-identical apart from the blurb line.

## The hand-off (optional)

"Continue reading" opens the reader at the saved place. To make it one movement: the reader's direct-link opening
(`leather-book-2026-12-11/delight/media/p/direct-open.mp4`) already starts from a closed book on the neutral room —
in the same leather this page wears. With the band and board in the binding's colour, the click reads as picking up
the book you were looking at. No new animation on the public page; keep it static and fast.
