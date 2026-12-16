# The full Tinct treatment

**Adopted 16 Dec 2026.** What every book in Tinct's library must have before readers see it, whether it arrives as a
content package (`books/wip/<book>/`, [BOOK-TASK-WORKFLOW.md](BOOK-TASK-WORKFLOW.md)) or through Add to Tinct (a
public-domain EPUB converted in the reader and stored in R2, `public-books/<id>/`). Drawn from the best-finished books:
Moby-Dick, Frankenstein, Pride and Prejudice, Hamlet and the Bible. `books/tools/check-book-treatment.mjs` checks the
machine-checkable part and fails the book (CI, the `app` job of `verify`); the rest is the editor's read, page by page,
on phone and desktop.

Rule names in brackets are the gate's (`check-book-treatment.mjs` RULES). **error** fails the gate; **warning** is for
the editor.

## 1. Clean text

- [ ] No Project Gutenberg, Wikisource or producer text: licence, header and footer, "Transcriber's Note(s)", "Original
      comments on the preparation of the E-Text", "Produced by", cover-art notices, "End of Project Gutenberg's …",
      a printed list of corrections. `[boilerplate]` error
- [ ] No raw HTML or entities (`&amp;`, `&rsquo;`, `<b>`, `<br>`). `[markup]` error
- [ ] No printed page numbers or anchors (`[Pg 12]`, `{12}`). `[page-marker]` error
- [ ] No "[Illustration …]" placeholders (a picture's caption, if it says something, becomes a sentence of the text
      only where the author wrote it). `[illustration-tag]` error
- [ ] No empty chapters, titles or paragraphs. `[empty]` error
- [ ] Editor's apparatus out of the reading text: collation notes ("So the later 4tos"), Cambridge Shakespeare
      variants, scene crosswalks, bracket debris. See [CLAUDE.md](CLAUDE.md#edition-format).

## 2. Structure

- [ ] Chapters are the work's own units: chapters, books and parts for prose; acts and scenes (or the Chorus's
      divisions) for plays; one poem or a sequence per chapter for verse; letters for an epistolary novel.
- [ ] No apparatus chapters: contents, index, list of illustrations, transcriber's notes. `[apparatus-chapter]` error
      (a chapter of the book's own notes is a warning: set them as glosses, or drop an editor's collation)
- [ ] The printed contents is not left inside a chapter; the reader has its own chapter menu. `[printed-contents]` error
- [ ] No long book in one chapter (over 30,000 words). `[unsplit-book]` error. No chapter far beyond a sitting
      (over 40,000 words). `[giant-chapter]` warning
- [ ] No runs of tiny chapters (a heading, a part title or a note cut into chapters of its own): over a quarter of
      chapters under 25 words fails. `[tiny-chapters]` error
- [ ] Chapter titles in house style (`public/lab/chapter-title.js`): "Chapter 3", "Act 2, Scene 1 — A Room in the
      Castle", no trailing colon, no shouting capitals, no stray brackets.
- [ ] Front matter in order: title page (title, author, translator or editor), dedication or epigraph where the book
      has one, Dramatis Personae for a play. Nothing before the book's own opening.

## 3. Plays

- [ ] One paragraph per speech, opening on its speaker: `HAMLET. To be, or not to be …`, the way Tinct's plays are set
      (the reader's speaker styling reads it, `lab/labVerseLines.ts isPlayText`).
      - never several speeches in one paragraph `[flattened-play]` error
      - never the speaker as a paragraph of its own above the speech (`NORA.` / `Hide the …`) `[split-speaker]` error;
        a speaker above a bracketed direction (`CORDELIA.` / `[_Aside._] …`) is the registry convention and passes
- [ ] Stage directions set apart in brackets or italics: `[Enter CHORUS.]`, `_[Exit.]_`. `[stage-direction]` warning.
      A chapter never opens on an unbracketed direction (the reader puts its drop cap on the first paragraph).
- [ ] Verse speeches keep their lines (a paragraph per line, or `\n` inside the speech with a verse sidecar); prose
      speeches run on. No play paragraph over 6,000 characters. `[giant-paragraph]` error
- [ ] Dramatis Personae as a list, one person per line.

## 4. Poetry

- [ ] Line breaks kept: each line its own paragraph of kind `line`, or `\n` within a stanza. Never a sonnet run into
      prose. `[flattened-verse]` warning, `[giant-paragraph]` error over 6,000 characters
- [ ] A poem's title is a heading or the chapter title, not the first line of the poem.

## 5. Notes and glosses

- [ ] No bracketed note calls or `[Footnote …]` blocks inside the reading text. `[footnote-marker]` warning
- [ ] An author's own notes stay, as glosses or as an end chapter; an editor's textual notes go.

## 6. Typography

- [ ] Curly quotes and apostrophes throughout; no straight double quotes beside curly ones. `[typography]` warning
- [ ] Em dashes, not `--`. `[typography]` warning. Ellipses as the source has them.
- [ ] `_italics_` on whole words (the reader's emphasis parser), small capitals only where the reader sets them
      (speakers, running heads).
- [ ] Drop caps only on a prose opening: never on a stage direction, a title line in capitals, a verse line or front
      matter. Content's part: open each chapter on its first real sentence. (The reader's part is listed with the
      audit, 16 Dec 2026.)

## 7. Editions

- [ ] `original-en` (the English original, or the pinned human translation) and a reviewed `modern-en`, paragraph for
      paragraph, `aligned: true` only after the mapping is verified. Danish (`modern-da`) only when the request says
      "also modern Danish" ([DANISH.md](DANISH.md)).
- [ ] Every edition has the same chapters as the others it is aligned with; structural changes carry an old-to-new map
      so readers' places, highlights and notes move with the text.
- [ ] The similarity gate passes for `modern-en` (`python3 books/classify-modern-en.py <id> --gate`).

## 8. The library record and front matter

- [ ] Classified: House, Shelf, form, era and year, and the form belongs in its House (a play in Drama, poems in
      Poetry & Epic, essays and psychology with the philosophers). `[classification]` error
- [ ] A real description: never "Public-domain text from Project Gutenberg." `[description]` error
- [ ] The introduction page ([README.md](README.md#introduction-page)): reviewed copy (author block, hook, preface),
      intro data, primer with suggested prerequisites, opening line, author portrait with its licence.
      `[front-matter]` error
- [ ] A painted cover in the series system ([BOOK-TASK-WORKFLOW.md](BOOK-TASK-WORKFLOW.md#every-new-book-gets-a-painted-cover)).
- [ ] Onboarding (about, acclaim, why it still matters), cast where the book has one.

## 9. Seen on the page

- [ ] Opened in the new reader (`/reader?book=<id>&newReader=1&sharedReader=1`) at 390×844 and 1440×900, light mode:
      the first chapter's first two pages, a middle chapter and the last, with `/api/**` blocked and service workers
      blocked (no AI spend). Every play: a scene opening and a verse speech. Every poem book: a whole poem.

## Books added through Add to Tinct

Add to Tinct converts a reader-chosen EPUB with the reader's own converter (`app/src/lab/userBook/epubEdition.ts`,
conversion rules in `userEdition.ts`) and the Worker classifies and publishes it (`app/src/worker/routes/publicBooks.ts`,
`lib/publicBookClassify.ts`). Rules 14 (16 Dec 2026) keep a `<pre>` play or poem in lines, keep `<br/>` verse in lines, and leave out a
producer's note and a printed contents; the classifier puts poems on the Poetry shelf, essays and psychology with the
philosophers and a novel filed as "Epic literature" with the novels. What the converter cannot know (a description,
the right shelf where the catalogue's subjects mislead, an editor's notes, act and scene divisions) is a repair
package: `books/wip/<repair>/` with `treatment.json` (`"kind": "public-book-repair"`), `metadata.json` and the repaired
`editions/`; the gate checks it, and its `INTEGRATION.md` names the R2 objects to replace at release.

Check any added book offline, through the exact add path, with
`node app/scripts/check-gutenberg-adds.mjs --ids <n> --epub-dir <dir> --download --save <dir>` and then
`node books/tools/check-book-treatment.mjs --edition <dir>/public-books/<id>/original-en.json`.
