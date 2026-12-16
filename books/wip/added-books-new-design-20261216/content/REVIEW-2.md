# Independent review of the 18 sitting-2 primers (16 Dec 2026)

Each primer was checked against the Original edition it will sit on: the live `/data/editions/pd-*-original-en.json`
(read-only GETs from tinct.app), and for Keats, Montaigne, Seneca's Morals, the Minor Dialogues, Smith and
Wollstonecraft the repaired editions in `../../public-books-treatment-20261216/editions/`. Every name, quotation,
number and example in the openings, structure rows, people and notice items was searched for in the text and read in
its passage. The chapter ranges in `primer-structure-ranges.json` were compared with each edition's chapter list.
No AI API was called; no R2 writes; nothing merged. Each fix is its own commit on
`books/added-books-new-design-content-2-review`. Where an opening changed, `book-openers.json` was changed to the same
text (opening, `wordCount`, `sha256`).

**Totals:** 11 ok, 5 fixed, 2 need attention (the two partial texts; one of them also fixed).

All 18 openings are 60–90 words; no field is over the checker's 80-word limit; no first-person plural anywhere. All
chapter ranges match the editions' divisions (no off-by-one found).

| Book | id | Verdict | What was fixed | Unsure or open |
|---|---|---|---|---|
| A Modest Proposal | pd-pg-1080 | ok | | Paragraph ranges 0–7, 8–18, 19–32 match the turns at "I shall now therefore humbly propose" (¶7) and "I have too long digressed" (¶19). The checker's clause rule still fails unnumbered paragraph labels (README). |
| Gorgias | pd-pg-1672 | fixed | Jowett's image is two men with **casks**, not jars (notice title and text). Socrates calls rhetoric "an experience in producing a sort of delight and gratification", not an art; "a knack for pleasing" replaced with Jowett's wording. | |
| Concerning Christian Liberty (Luther) | pd-pg-1911 | fixed | The proposition reads "the most free lord of all", not "the freest" (opening; `book-openers.json` synced, 81 words). The translation's term is "outward man", not "outer man" (row title and text). | "Autumn of 1520": the letter is dated 6 September 1520 in the text; it is generally held to have been written in October and backdated. Kept. |
| Essays, First Series (Emerson) | pd-pg-2944 | fixed | The notice said "'History' opens with 'I am owner of the sphere'". The epigraph begins "There is no great and no small"; "I am owner of the sphere" is its fifth line. Reworded. | |
| On Benefits (Stewart) | pd-pg-3794 | ok | | |
| Seneca's Morals (L'Estrange) | pd-pg-56075 | ok | | "Did not translate Seneca" is L'Estrange's own account ("A translation … it must not be"); the 1882 title leaf says "Translated by". Kept, since the opening explains it. |
| Minor Dialogues (Stewart) | pd-pg-64576 | fixed | Voice: the aphorism "Comfort offered from exile reads differently from comfort offered at home" replaced with the Helvia passage on Corsica as a bare, precipitous, barren rock. | |
| Poems 1817 (Keats) | pd-pg-8209 | ok | | |
| Micrographia (Hooke) | pd-pg-15491 | ok | | The sensitive-plants piece (ch. 25) is Dr Clark's account appended to Observation XVIII; the primer puts it at the head of the XIX–XXXI row, which matches its range. |
| Ethics (Spinoza) | pd-pg-3800 | ok | | Elwes's 1883 is the edition credit, not stated in the text. |
| A General Introduction to Psychoanalysis | pd-pg-38219 | ok | | "At the University of Vienna" is standard fact, not stated in this text. |
| The Theory of Moral Sentiments | pd-pg-67363 | ok | | The 1777 Dublin title leaf calls itself "The Sixth Edition"; the primer's "before Smith's final revision of 1790" is right but a reader may see "sixth" on the leaf. |
| Thoughts on the Education of Daughters | pd-pg-67466 | ok | | "She had run a school before writing it, and it shows" is a mild aside; kept. |
| A Room of One's Own | pd-ws-en-q131705044-der9ly | ok | | The Chapters 2–3 row names Judith Shakespeare's grave at the Elephant and Castle. It is an essay and Woolf repeats it in Chapter 6, so kept; the gallery entry leaves her death out. |
| The Phenomenology of Mind (partial) | pd-ws-en-q19096385-qdgaow | needs attention | | The primer says in its first sentence that only the Preface and Introduction are here, and the last row says the text stops before the chapters. Correct. Anders to decide whether to replace with the full Baillie text (README). |
| Institutes of the Christian Religion (partial) | pd-ws-en-q371558-5zoa54 | needs attention | Fixed: the "General Index of Chapters" chapter holds only djvu page markers, so the row now says so. "Engraved" changed to Beveridge's "inscribed". | The opening states it is a portion (front matter + Book I ch. 1–4 of 18, of four books); the last row says it ends before chapter 5. The two-thirds front-matter figure checks (12,577 of 18,353 words). Anders to decide on the full text (README). |
| Essays of Montaigne (Cotton/Hazlitt) | pd-pg-3600 | ok | | The "address to the reader" sits inside the letter-16 chapter (ch. 18), as the row says. The notice reads the "no breeches" line as repeating the prejudice; it is an ironic line, and the reading is defensible. |
| The Complete Works of Shakespeare | pd-pg-100 | fixed | The Henry row said "Six history plays" and then listed seven (1–2 Henry IV, Henry V, 1–3 Henry VI, Henry VIII). The opening said "Each play begins with its list of characters": Coriolanus, Cymbeline, Othello, Twelfth Night and The Two Gentlemen of Verona have none in this text. Now "Most plays" (opening synced, 81 words). | The description otherwise matches the volume: Sonnets (ch. 1), 38 plays in alphabetical order (ch. 2–835, checked play by play against each row's list), then A Lover's Complaint, The Passionate Pilgrim, The Phoenix and the Turtle, Lucrece and Venus and Adonis with both Southampton dedications (ch. 836–862). If AUDIT.md (c)5 reorders the volume, the rows change. |

## Shakespeare's Sonnets (Yale), `pd-ws-en-q62656433-1vl0imw`

The writer's claim is **confirmed**. The edition's "The Text" chapter (189 paragraphs) is the 1609 dedication
followed by 154 one-line entries ("Sonnet 1 – _From fairest creatures we desire increase_" … "Sonnet 154 – _The
little Love-god lying once asleep_"): first lines only. The second line of Sonnet 1 ("That thereby beauty's rose
might never die") appears nowhere in the book. The other chapters are Notes, Appendices A–E and the Index. The live
record (`/api/public-books/<id>`) gives wordCount 11,136. No primer should be written for it as it stands.

## Not changed

- No ranges were changed: every row's chapters match the edition.
- The README's statements about the two partial texts and the Yale Sonnets stand.
