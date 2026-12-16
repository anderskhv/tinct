# Adding books to Tinct

For every book assignment, start with [BOOK-TASK-WORKFLOW.md](BOOK-TASK-WORKFLOW.md). It is selected automatically by the root Claude instructions: content-only staging first, then integration and publication as a separately assigned step. Claude owns both since 8 October 2026 (Codex retired).

**Updated: 2026-09-24.** Current scope: English reading editions and Grok streaming narration.

This is the starting guide for adding a book. Follow [book instructions](AGENTS.md), [Claude's content guide](CLAUDE.md), and the [workflow boundaries](../docs/workflow-boundaries.md). Claude prepares and reviews content; the coding agent integrates and publishes through the existing serialized release process.

## Current scope

- Prepare the original/source edition and an authoritative public-domain human English translation where the work is not originally English, then the reviewed modern-English edition.
- English by default; modern Danish when the request asks for it, following [books/DANISH.md](DANISH.md). No Danish narration generation, and Danish is never a publication requirement unless requested. Preserve existing assets.
- English narration uses Grok streaming with shared caching under the [current audio architecture](../docs/audiobook-architecture-2026-09-21.md) and [Grok release contract](../docs/grok-narration-2026-09-23.md).
- There is no book-by-book Kokoro, Edge TTS, RunPod or GPU generation step. A complete prerecorded audiobook, legacy manifests and legacy word timings are not prerequisites for adding a book.
- Opening prewarming is a separately scoped optimization. The approved featured-ten preparation does not automatically authorize prewarming every new book.
- SEO and additional languages require their own assignment.

## Edition selection and reader defaults

**Approved by Anders, 2026-09-24.**

- Fetch the original-language text when a suitable, verifiable source is available. Document any availability gap; do not invent an original or silently substitute a translation.
- For works not originally written in English, fetch multiple good human English translations when available and permitted for Tinct's use. Select for fidelity, completeness and readability, not quantity. Record each translator, edition, provenance and rights evidence separately.
- Select and pin one authoritative human English baseline for Tinct Modern E. Other translations may inform review, but do not silently mix their readings; document substantive source variants.
- Default primary reading edition: **Tinct Modern E** (`modern-en`), once reviewed and accepted.
- Default Compare edition: **the most accessible suitable human English translation**, or **the English original** for works originally written in English. Record the editorial choice and its reason. A non-English original remains an optional edition, not the automatic comparison default for an English reader.
- Additional translations remain selectable. Preserve each translation's own text and paragraph structure; verify cross-edition mappings before marking it aligned. Do not force independent human translations into false paragraph equality.
- These are initial defaults, not instructions to overwrite readers' saved edition choices. App changes implementing them belong to the coding agent.

For an English-original work such as Virginia Woolf's *To the Lighthouse*, fetch the original English text; there is no separate English human translation to source. The intended reading pair is accepted Tinct Modern E as primary and Woolf's original as Compare. The original is the fetched source, not the only eventual reading edition. Preserve deliberate literary ambiguity and voice in any modernization.

## How to request a book

Open an issue titled `@claude add <book>`, for example `@claude add The Brothers Karamazov`. The body can name the source or translation and any priorities. Add a line **"also modern Danish"** to get a reviewed `modern-da` edition next to `modern-en`, following [DANISH.md](DANISH.md). Without that line the book stays English-only. The request starts the content stage only; integration, merging and release are separately assigned and Anders merges.

## Adding a book

1. **Choose and scope the book.** Check current inventory and active assignments; finish near-ready content first unless Anders sets another priority. Agree on the source, editions, natural chapter/scene units and taxonomy. Use an isolated branch and one writer per candidate.
2. **Validate the source.** Record the exact edition, translator, source URL, rights evidence and source hash. Confirm completeness against the source, including openings, endings and speeches. Remove parser apparatus and duplicated captions without losing reading text.
3. **Prepare aligned editions.** Preserve the agreed chapter and paragraph identities. Structural corrections need explicit old-to-new mappings across affected editions and reader dependencies.
4. **Prepare modern English.** Improve comprehension while preserving meaning, detail, voice, ambiguity and argument. Follow the editorial protocol and resolve flagged passages against the source; automated scores alone do not establish quality.
4b. **Give it the full treatment.** Follow [TREATMENT.md](TREATMENT.md) and run `node books/tools/check-book-treatment.mjs --package books/wip/{book} --warnings`; every error fixed before review.
5. **Review the whole candidate.** Compare every paragraph with the source, obtain an independent accessibility read, fix confirmed defects and independently recheck changed passages. Run JSON, structure, alignment and truncation checks. Record unresolved issues instead of declaring them accepted.
6. **Prepare the book package.** Include specific onboarding, metadata, taxonomy and threads where appropriate, plus reviewed character-card material and the impact of changed text on existing mentions.
6b. **Modern Danish, only if requested.** After `modern-en` passes its similarity gate, follow [DANISH.md](DANISH.md): translate, check with `tools/check-modern-da.py`, independent review with a log, Danish onboarding, primer and search titles.
6c. **Introduction page.** Draft the library introduction page parts as described in [Introduction page](#introduction-page).
7. **Hand off accepted content.** Supply the pinned source/baseline, final candidate hash, review and acceptance records, changed-paragraph list and character-card/structure mappings. Commit and push the package so cloud reviewers and the coding agent can access it.
8. **Integrate and publish.** The coding agent places the introduction page files, verifies the package against current main, registers the actual editions, handles character references and cache compatibility, runs applicable app checks, and releases through the serialized deployment owner.
9. **Verify the reader.** Check book visibility, chapters, edition switching, comparison alignment, onboarding and character links. Verify narration eligibility against the current Grok contract; actual provider generation follows the audio task's authorized scope and budget.

## Introduction page

Every new book gets the full library introduction page (hook question, opening, primer, author flap), not only onboarding. The content stage drafts it in `books/wip/{book}/`; the publish step places the files. Formats follow existing books (`frankenstein`, `pride-and-prejudice`).

| Part | Drafted in `books/wip/{book}/` | Placed at publish |
|---|---|---|
| Reviewed copy: `id`, `title`, `author` (name, years, occupation, biography), `hook.text`, `preface.paragraphs` (as `featured-copy.json` entries) | `book-copy.json` | appended to `books/wip/remaining-content-20260929/book-copy.json` (`books[]`) |
| Hook question | in the copy | `reviewedHooks` in `app/public/lab/library_2/reviewed-introductions.js` (plus `reviewedCast` only if the book uses it) |
| Intro data | `intro-data/{id}.json` | `app/public/lab/library_2/intro-data/{id}.json` |
| Primer with suggested prerequisites (`prerequisites[]`: `title`, `text`, optional `bookId` of a library book) | `primer/{id}.en.json` | `app/public/lab/library_2/primer-data/{id}.en.json` |
| Opening line | `opening` text | an entry in `app/public/lab/library_2/book-openers.json` |
| Author flap portrait | image + source and licence notes | `app/public/lab/library_2/assets/author-flaps/`, an image row in `author-images.json` (source page, licence, credit line, alt, sha256, `publicPath`) and a `books` row (`bookId`, `imageIds`), plus a line in `assets/author-flaps/ATTRIBUTION.md` |

Portraits must be public domain or free-licence (no noncommercial or no-derivatives), with the credit in `author-images.json` and `ATTRIBUTION.md`. Reuse an existing portrait (by image id) when the author already has one. Never ship a book whose flap would fall back to the book's description.

`app/scripts/check-reviewed-introductions.mjs` (run by `.github/workflows/reviewed-introductions.yml`) reads `books/wip/featured-content-20260929/featured-copy.json` and `books/wip/remaining-content-20260929/book-copy.json`, joined into one list. For every book there it checks that the id is unique, the author block, hook and preface are complete, an `author-images.json` entry exists, then drives the page in a browser: flap biography, portrait count, opening text from `book-openers.json`, and prerequisites from `primer-data/{id}.en.json`. A new book's reviewed copy therefore goes in `book-copy.json`; the check picks it up with no count to update. That workflow only triggers on `remaining-content-20260929/**` and `app/public/lab/library_2/**`, not on `featured-content-20260929/`.

## Narration when text changes

The coding agent must ensure cached speech matches the exact accepted text, language, provider, model, voice and settings. Changed text must not select stale recordings. Unchanged compatible cache entries remain reusable. Playback uses the current Play-triggered streaming path; publication does not queue a full audiobook rebuild or change voices.

Keep existing audio for rollback until separately authorized cleanup. Do not revive a historical audio backlog.

## Readiness and status

Report text acceptance, integration/publication and runtime narration support separately. “Text accepted” does not mean “live”; “streaming supported” does not mean “the entire audiobook is already cached.” No Danish coverage or legacy recording count should block an otherwise complete English package.

Use the current registry and inventory rather than historical completion tables:

```bash
python3 books/wip_inventory.py
```

Use audio inventory only when investigating stored audio coverage; interpret legacy missing-file results under the current streaming contract.

## Tools and sources

- `parse-gutenberg.py`: source parsing; inspect the resulting reading units.
- `tools/check-book-treatment.mjs`: the treatment gate ([TREATMENT.md](TREATMENT.md)); CI runs it on changed books.
- `raw/{book-id}/`: source files and provenance.
- `wip/` or the assigned staging folder: isolated candidates, reviews and release packets.
