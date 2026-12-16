# Independent review of the 23 primers (16 Dec 2026)

Each primer was checked against the Original edition it will sit on: the live `/data/editions/pd-*-original-en.json`
(read-only GETs), and for Doctor Faustus, A Doll's House, Mrs Dalloway and the Memoirs of Victor Hugo the repaired
editions in `../../public-books-treatment-20261216/editions/`. Names, relationships, events and the chapters each
structure row covers were checked against the text by search and by reading the passages. Spoilers were judged
against the curated Frankenstein, Pride and Prejudice and Hamlet primers. No AI API was called; no R2 writes; nothing
merged. Every fix is its own commit on `books/added-books-new-design-content-1-review`. Where an opening changed,
`book-openers.json` was changed to the same text.

**Totals:** 12 ok, 10 fixed, 1 needs attention (fixed, with one open question).

| Book | id | Verdict | What was fixed | Unsure or open |
|---|---|---|---|---|
| Doctor Faustus | pd-pg-779 | ok | | "Part One/Two/Three" are the edition's divisions at the Chorus speeches, not Marlowe's acts; the rows describe them correctly. |
| Les Misérables | pd-pg-135 | fixed | Volume II row said "a promise made to a dying woman", which gives away Fantine's death before Volume I is read. The names notice listed Fantine, who keeps one name throughout; it now names Cosette (the Lark, Euphrasie). Ranges: the heading chapters "VOLUME III MARIUS" (149) and "VOLUME V JEAN VALJEAN" (305) were counted in the previous volume; Volume II is now 72–148, III–IV 149–304, V 305–376. | |
| A Doll's House | pd-pg-2542 | ok | | |
| Fathers and Sons | pd-pg-47935 | fixed | Hogarth spells Odintsov's estate "Nikolsköe", not "Nikolskoe" (structure title and Return row). | |
| Clarissa (vol. 1) | pd-pg-9296 | ok | | Credit year 1748: volumes 1–2 came out in December 1747 with 1748 title pages. Persuasion's credit uses the issue year (1817) over the title page (1818), so the two policies disagree. Not changed. |
| The Three Musketeers | pd-pg-1257 | fixed | This translation makes Constance "seamstress to the queen", not "linen-maid" (row and role). D'Artagnan wants a musketeer's uniform; "cassock" is Aramis's priestly garment in this text. The father's advice is "Endure nothing from anyone except Monsieur the Cardinal and the king", not "never put up with an insult". The opening was trimmed back to 90 words. Byline: Dumas drew on Courtilz de Sandras's invented memoirs of d'Artagnan, not the musketeer's own memoirs. | |
| Ghosts | pd-pg-2467 | ok | | The id/text mismatch (Gutenberg #2467 is Sharp's translation; the live text is Archer's) is already in the content README. The Gutenberg record confirms it names Sharp. |
| Persuasion | pd-pg-105 | ok | | |
| The Gambler | pd-pg-2197 | fixed | The Chapters 13–16 row said "success brings its own kind of ruin in Paris", which reveals that Alexis wins. Byline: the under-a-month dictation was forced by Stellovsky's contract deadline, under which he would have lost the rights to his works. It was not caused by gambling debt. | |
| My Bondage and My Freedom | pd-pg-202 | fixed | Grandmother is "Betsey Baily" in this text, not "Bailey". Covey's role was "a farmer hired to break him"; Douglass is hired out *to* Covey, "a farm renter" with a name for breaking slaves. | |
| Mrs Dalloway | pd-pg-71865 | ok | | 1923 is not stated in the text; it is the standard dating. The rows follow Tinct's Sections 3–5, which are not Woolf's divisions (she has none). |
| A Christmas Carol | pd-pg-46 | ok | | |
| The Time Machine | pd-pg-35 | ok | | |
| Silas Marner | pd-pg-550 | ok | | |
| The Moonstone | pd-pg-155 | fixed | Opening said Herncastle took the diamond "from an Indian shrine". In the Prologue he takes it in the armoury of Tippoo's palace, set in a dagger's handle. The shrine was where Aurungzebe's officer seized it a century before. | |
| Cranford | pd-pg-394 | ok | | |
| Three Men in a Boat | pd-pg-308 | fixed | Voice: the aphorism "The digressions are the book." was replaced with a plain statement. | |
| The Importance of Being Earnest | pd-pg-844 | fixed | "Half-Moon Street" as the play spells it. Voice: the chiasmus "Wilde makes the serious things trivial and the trivial things serious" was replaced with a pointer to the play's own subtitle. | |
| The Yellow Wallpaper | pd-pg-1952 | ok | | |
| Herland | pd-pg-32 | fixed | The Chapters 9–12 row said "The three men marry the three young women". The weddings come in chapter 10, so the row now says courtship begins. | |
| Flatland | pd-pg-97 | ok | | |
| The Memoirs of Victor Hugo | pd-pg-2523 | fixed | "Love in Prison" was described as "an essay on the love letters of criminals". It has no letters: it is about painted bouquets that prisoners send to the women held at Saint Lazare, who then take them as fiancés. "Duchess d'Orleans" as the edition names her. | The edition signs the preface "PAUL MAURICE", a typo; the primer keeps the correct "Paul Meurice". |
| The New Life | pd-ws-en-q30055204-12ry0ne | needs attention | The resolve to write only in Beatrice's praise ("Ladies that have intelligence in love") is in Section 5, not Sections 6–8. The rows were moved, and 6–8 now mention the passage on Love as a person. The opening's "May feast in Florence" is Boccaccio's detail from Rossetti's note, not Dante's, so it was removed. Dante has her near the start of her ninth year and himself near the end of his, so the opening now says "nearly nine". Gallery: name and role were swapped; the name is now Guido Cavalcanti and the role "The first among my friends". | Beatrice's death is named in the last structure row and in the lady-at-the-window entry. I kept it: Dante foreshadows it in the Section 7 vision and the book is built around it. It is still stricter-policy territory, so Anders should decide. |

## Voice

There is no first-person plural outside Gaskell's and Gilman's chapter titles. Two lines broke the house voice and
were fixed (Earnest, Three Men). The remaining notice items are declarative and point at something checkable in
the text.

## Format check (`app/scripts/check-primer-data.mjs`)

The script was run unchanged in logic on a scratch copy. Its paths pointed at this package (primer-data,
book-openers.json, primer-structure-ranges.json), the 23 live or repaired editions, and a stub catalogue of the 23
`pd-` ids with `defaultEditionKey: original-en`.

- Schema, field limits, word counts (openings 60–90), plain text, and the opener sha all **pass** for all 23.
- **Ranges:** before review, 30 errors. Les Misérables' ranges were corrected (above). The rows of The Moonstone,
  A Christmas Carol, Clarissa and Flatland, and Douglass's "Appendix" row, use the work's own divisions, which the
  unrepaired contents do not number. Their recorded chapters were checked by hand and marked `kept: true`, which
  makes them warnings, as the package README defines.
- **16 errors remain, all integration:**
  - 13 "chapters before the first range are not front matter": title-leaf, Dramatis Personae, contents and
    "Author's Preface" chapters that the `FRONT` regex does not accept. The chapter-1 repairs clear the title
    leaves. The checker's `FRONT` list needs "dramatis personae", "persons in the play", "list of illustrations"
    and "author's preface" for the rest.
  - 3 for The Yellow Wallpaper: the checker's paragraph mode (`paragraphs: true`) only accepts clause-numbered
    labels (Magna Carta). It needs an exception for unnumbered paragraph ranges.
- The `pd-` id path (catalogue membership, editions from R2) is still needed, as the README's integration note 4
  says.

## Bylines and credits

All 42 bylines were read. Years, names and occupations were spot-checked against the Gutenberg bibliographic
records for 20 books: 2197, 47935, 135, 2542, 2467, 1257, 9296, 2523, 3800, 3794, 1672, 64576, 202, 844, 97, 2944,
1911, 38219, 71865 and 3600. The biographies were checked against standard reference facts. Two bylines were
corrected (Musketeers, Gambler; see above). The credits agree with the records:

- Hapgood, Hogarth ×2, Sharp, Elwes, Stewart ×2, Jowett, and Cotton/Hazlitt all match.
- Mrs Dalloway's record gives Harcourt 1925.
- Gutenberg lists Hall as translator for #38219. The package's correction (Hall wrote the preface) stands on the
  title leaf.
- Gutenberg lists Maquet as co-author of #1257. The byline names him in the biography.
