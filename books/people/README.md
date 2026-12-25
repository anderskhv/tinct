# People and Map

What the reader's cards, People and Map say about a book's characters and places. One folder per book, one `content.json`.
It is written by hand in the conversation when the book is prepared (no API), and checked by a script:

```bash
cd app && node scripts/build-people.mjs          # check, then write app/public/data/people/<book>.v1.json
cd app && node scripts/build-people.mjs --check  # only say whether the written file is up to date (also a test)
```

A new book also needs a line in `BOOKS` in `app/src/lab/nrPeopleSeam.ts`. A changed file for a book already released needs a
new version number there and in the file name.

## Rules

- **No spoilers.** `ch` is the chapter at whose end the entry is true. It is shown from the next chapter. Only a person's
  first `who` is shown at once, when they are first named, so it may say no more than that scene does. A place's `what` is
  shown from the start, so it may not say what happens there.
- **Every stop and every step is quoted.** `quote` is words from that chapter in the `quotedFrom` edition; the script stops
  if they are not there. `a|b` accepts either.
- **Plain words.** Say what happened, in the book's order. No themes, no analysis, no "ties that matter". Full sentences that need nothing
  else on the page: say "Pierre shoots him in a duel", not "Lost the duel".

## Fields

- `people.<id>`: `name`, `weight` (2 main, 1, 0 minor), `named` (how the text names them, without accents), `from` (first
  chapter to look for them, where an earlier namesake would be found), `died`, `parent` / `spouse` for the family lines.
  - `states`: `who` (who they are; empty means as before), `card` (what has just happened to them), `now` (the list's line).
  - `story`: how they got there, one step at a time: `ch`, `text` (one to three sentences in the past tense, that follow from the step
    before), `quote` (words from the chapters after the step before, up to `ch`). A step is shown once a newer `states` entry has
    taken over, so the card and the story don't say the same thing.
  - `trips`: where they go. `text` is whole sentences someone who has forgotten the book can follow: why they are there and what
    happens, true at `ch`. `then` adds what happens there later (`[{ch, text}]`), shown once the reader has passed that chapter. `kind`: `v` passing through, `r` only reported to be there, none for a stay.
- `ties`: what two people are to each other: `[a, b, chapter, b as a sees them, a as b sees them]`.
- `houses`: the order of the list, families together.
- `places`: `at` [longitude, latitude], `rough` where the book leaves it vague, `in` ("In Moscow"), `what`, `notes`. `area` for
  somewhere that is not one spot: `kind` `land` (hatched) or `range` (hills along the line), `at` its outline or line.
- `others`: everyone else the text names, so that no name is a dead end: `name`, `named`, `who` (one line, true when they
  are first named, since it is shown at once), `from` / `to` (chapters, where two people share a name), `mention` (never in
  the story themselves). The script counts the chapters that name them: four or fewer is "In passing", more a "Small part".
- `map`: the outline in `app/public/data/people/map-<name>.v1.json` (Natural Earth, public domain).
