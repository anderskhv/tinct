# Dead Souls: integration requirements

> Integrated 30 Dec 2026 (branch claude/publish-dead-souls-dec30). What changed from this plan (defaults follow the 16 Dec 2026 policy: Garnett, Compare Modern English; edited paragraphs and the published hashes) is in STATUS.md, "Integration, 30 Dec 2026".

For the separately assigned integration and publication step (books/BOOK-TASK-WORKFLOW.md). Nothing here has been done yet. Book id: `dead-souls`.

## Editions

| Key | File in this package | Place at | Registry edition entry |
|---|---|---|---|
| `original-en` | `editions/dead-souls-original-en.json` | `app/public/data/editions/dead-souls-original-en.json` | `{ key: 'original-en', language: 'en', style: 'original', label: 'Garnett (1922)', translator: 'Constance Garnett', year: 1922, aligned: true, hasAudio: true }` |
| `modern-en` | `editions/dead-souls-modern-en.json` | `app/public/data/editions/dead-souls-modern-en.json` | `{ key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true }` |
| `modern-da` | `editions/dead-souls-modern-da.json` | `app/public/data/editions/dead-souls-modern-da.json` | `{ key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }` |

- All three share 16 chapters with identical paragraph counts (checked at merge; see STATUS.md). Sections: Part One (1–11), Part Two (12–16), in the `notes-from-underground` shape.
- `hasAudio` follows the current Grok streaming contract for English editions; verify narration eligibility, do not generate audio here.
- Garnett label: her translation was first published in London in 1922 (Chatto & Windus); the text here is the Modern Library printing of the US edition, copyright 1923. Use "Garnett (1922)" unless the edition-credits convention prefers the copy-text year; the evidence is in SOURCE.md.
- Default primary edition `modern-en`; default Compare edition `original-en` (Garnett): the only human English translation in the package (README edition defaults).
- Chapter shards: `node scripts/split-edition-chapters.cjs --write-registry` for the three edition ids.
- `originalLanguages.ts`: add `dead-souls` under `ru`.
- `editionNotes.generated.json`: the usual note, naming Constance Garnett's public-domain translation (1922).
- `edition-credits.json` / `editionDifficulty`: original-en `Garnett (1922)`, translator Constance Garnett, year 1922, evidence SOURCE.md; difficulty Medium (long periodic sentences, Russian names and ranks, no archaic diction).

## Registry entry (proposal)

```ts
export const DEAD_SOULS: Book = {
  id: 'dead-souls',
  title: 'Dead Souls',
  author: 'Nikolai Gogol',
  description: 'A polite gentleman tours the Russian provinces buying serfs who have already died but still count on the census. Gogol\'s comic "poem" of 1842: five landowners, one town of officials, and a scheme for getting rich on paper, with the surviving chapters of the unfinished Part Two.',
  year: 1842,
  wordCount: 154000,
  coverColor: '…',   // from the painted cover
  coverAccent: '…',
  editions: [ /* the three entries above */ ],
}
```

## Library record and taxonomy

`taxonomy.json`: House Fiction (`novel`); shelves `russian-novels` (primary) and `satirical-novels`; form `novel`; era `modern`; year 1842. The proposed `LIBRARY_BOOK_META` record is in that file. No Tinct reading list includes the book.

## Onboarding and introduction page

| Part | In this package | Place at |
|---|---|---|
| Onboarding (EN) | `onboarding/dead-souls.json` | `app/public/data/onboarding/dead-souls.json` |
| Onboarding (DA) | `onboarding/dead-souls.da.json` | `app/public/data/onboarding/dead-souls.da.json` |
| Reviewed copy (author block, hook, preface) | `book-copy.json` | append its `books[0]` to `books/wip/remaining-content-20260929/book-copy.json` |
| Hook | in the copy | `reviewedHooks` in `app/public/lab/library_2/reviewed-introductions.js` |
| Intro data with character gallery | `intro-data/dead-souls.json` | `app/public/lab/library_2/intro-data/dead-souls.json` |
| Primer EN / DA | `primer/dead-souls.en.json`, `primer/dead-souls.da.json` | `app/public/lab/library_2/primer-data/` |
| Opening | `opening.json` (`entry`) | `app/public/lab/library_2/book-openers.json` `books[]` |
| Author portrait | `author-portrait.json` (and the fact-check's `factcheck/portrait.json`) | `assets/author-flaps/`, `author-images.json`, `ATTRIBUTION.md` |
| Characters | `characters/dead-souls.proposal.json` | character asset build (edition-bound anchors) |

- Acclaim: only the entries verified by the independent fact-check (`factcheck/acclaim.json`, merged into the onboarding files).
- Danish search titles (`danishTitles.ts`): «Døde sjæle» is the title used in the Danish edition and onboarding, but its use by published Danish translations was not confirmed here (STATUS.md, open question 1). Add it only once confirmed.
- Danish edition: `aligned: true` (one Danish paragraph per modern-en paragraph, checked); `check-book-publication.cjs` `NARRATED_EDITIONS` entry `['modern-en','original-en','modern-da']` per DANISH.md step 5. A native Danish read is still pending; say so in the release PR.

## Cover

A painted cover in the series system is required before publication (BOOK-TASK-WORKFLOW.md "Every new book gets a painted cover"; `app/scripts/make-book-cover.mjs`, about $0.04 per painting). Suggested brief: a small sprung chaise with three horses on a muddy autumn road between bare birches, a low grey sky, a village of grey huts far off; neighbours on the Russians shelf must not share its layout or face.

## Accepted content hashes (sha256)

- original-en `f65894f8209839047902df151d8056edc8e57e496f77c44fa5ddf1577d140467`
- modern-en `4250a42ee9bd2fa7b50403aed353ed09692370d673ba0a4a15e80de7baaa784f`
- modern-da `8a25a31d86d42993efc83100ed746cf9a344d91651ac82f4e18c42feb29ffa48`

These are new editions: there are no changed-paragraph coordinates, old-to-new maps or existing character mentions to migrate. Narration caches start empty.

## Checks to run at integration

- `node books/tools/check-book-treatment.mjs --registry dead-souls --warnings`
- `python3 books/classify-modern-en.py dead-souls --gate`
- `python3 -I books/tools/check-modern-da.py app/public/data/editions/dead-souls-modern-en.json app/public/data/editions/dead-souls-modern-da.json`
- App build and verify-bundle; the new reader at `/reader?book=dead-souls&newReader=1&sharedReader=1` at 390×844 and 1440×900 (first chapter's first two pages, a middle chapter, the last chapter, and a Part Two manuscript-gap note), with `/api/**` and service workers blocked.
