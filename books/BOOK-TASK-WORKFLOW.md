# Book-task workflow

**Approved by Anders: 2026-09-24.** This is the mandatory entry point for a Claude book-content assignment, from any working directory.

## Activate from the request

“Add [book]”, “prepare [book]”, book translation/modernization/repair, and equivalent content requests enter this workflow automatically. Anders does not need to repeat these instructions in the prompt.

Before writing, read the current versions of:

1. `books/README.md` — adding-book strategy, edition sourcing and reader defaults.
2. `STRATEGY.md` — language scope and edition selection.
3. `books/DANISH.md` — only when the request asks for modern Danish ("also modern Danish").
3. `AGENTS.md`, `books/AGENTS.md` and `books/CLAUDE.md` — applicable content rules.
4. `docs/workflow-boundaries.md` — ownership and handoff.

Use current remote main instructions or a newer explicitly assigned policy revision. Fetch/read those instructions without merging another agent's unfinished work or replacing your candidate. Record the instruction revision and owned paths in the handoff. If instructions cannot be accessed, report that exact dependency rather than guessing an older workflow.

## Content-only ownership

Claude owns research, source acquisition, edition text, onboarding, character content, editorial QA and the release package. **Since 8 October 2026 Claude also owns integration and publication** (Codex is retired): parsers/tool changes, application integration, registry edits, generated runtime data, builds and release. Integration is a separate, explicitly assigned step on its own branch; the content stage below stays content-only.

Work on an isolated branch/checkout. Confirm active assignments and choose one owned staging folder under `books/wip/{assignment}/` (or an already assigned `books/staged-replacements/` folder). Put sources, edition candidates, proposed metadata/taxonomy, onboarding, character material, hashes, review records and integration notes there. Do not write another stream's folder or shared trackers.

During this task:
- Do not create or modify application code, scripts, tests, configuration, dependencies, CI, Worker code or shared pipeline tooling, including code placed inside a content folder.
- Do not edit `app/**`, the live edition/onboarding paths, the registry, production character files or shared repository policy.
- You may run existing read-only parsing/validation tools with outputs confined to your owned staging folder. If a tool needs code changes or writes to protected paths, document the needed change for the integration step and continue independent content work.
- Do not merge to main, deploy, publish assets, start narration generation or change production settings. Commit and push your owned content package only. “Push” here means pushing the content branch, never deploying.
- Never stash, reset, clean, overwrite or cherry-pick another agent's work to unblock yourself.
- An unrelated application failure is an integration note, not permission to fix code.

These restrictions override broader path lists, auto-documentation rules, “push means deploy” language and general finish-to-publish instructions for this content assignment.

## Completion and handoff

Complete the authorized content work and independent reviews. Supply source provenance, pinned baselines, accepted candidate hashes, changed paragraph lists, character identity decisions and structural mappings where relevant. Record remaining issues honestly.

For third-party evidence (dealer listings, articles, reviews), record the URL, retrieval date and the exact passage you rely on. Never save whole third-party web pages into the repository: they are public once pushed and can carry tracking links and signed URLs that secret scanners flag.

Before committing, inspect the diff: every changed file must be a content artifact in the owned staging folder, with no code or shared/runtime files. If unexpected changes exist, preserve them and exclude them from your commit; do not revert someone else's work.

Push the package and record the branch, exact commit, package path, acceptance status and integration requirements for the integration step. “Content accepted / handed off” and “published” are distinct statuses. The integration step (Claude, when assigned) performs integration, required app verification and serialized release.

## Every book gets the full Tinct treatment

The checklist is [TREATMENT.md](TREATMENT.md): clean text, the work's own structure, plays set speech by speech with
their directions apart, verse in lines, notes as glosses, house typography, editions, classification, description and
the introduction page. Before handing off, run the gate on the package and fix every error:

```bash
node books/tools/check-book-treatment.mjs --package books/wip/{book} --warnings
```

CI runs the same gate on every book a pull request touches (`--changed`, the `app` job of `verify`), so a package that
misses the treatment does not pass. Read each warning and fix it or say why it stays. Then look at the book on the
page (TREATMENT.md § 9): the gate does not see a drop cap on a stage direction or a chapter that opens mid-scene.

## Every new book gets an introduction page

Draft it in `books/wip/{book}/` during the content stage: reviewed copy (author block, hook, preface), `intro-data/{id}.json`, `primer/{id}.en.json` with suggested prerequisites, the opening line, and the author portrait with its public-domain or free-licence credit (or the id of the existing portrait to reuse). The integration step places them in `app/public/lab/library_2/` (`reviewed-introductions.js`, `intro-data/`, `primer-data/`, `book-openers.json`, `author-images.json`, `assets/author-flaps/` and its `ATTRIBUTION.md`) and appends the copy to `books/wip/remaining-content-20260929/book-copy.json` so `app/scripts/check-reviewed-introductions.mjs` covers it. Parts, formats and the check are described in [README.md](README.md#introduction-page).

## Every new book gets a painted cover

A book is not ready to publish with the plain paper cover (Anders, 6 Nov 2026). At integration, make its cover in the series system approved on 30 Nov 2026 with `app/scripts/make-book-cover.mjs` (xAI image model, `XAI_API_KEY`; about $0.04 per painting):

- **Brief.** Describe a scene only this book has, a different kind of picture from its shelf neighbours, in its own colour and light (not a dark still life). The script adds the series style note (painterly, quiet space at top and bottom, no lettering).
- **Layout and type.** Choose one of the six layouts (`--layout band | arch | round | full | panel | plate`) and a title face suited to the book's era and voice (`--face`, a code from `FACES` in `app/scripts/lib/cover-design.mjs`). Pass the books beside it on its shelf as `--neighbours`: their grounds are skipped, and a shared layout or face is flagged, so neighbours never match. The title is auto-fitted (`|` forces a line break); ground and ink come from the fixed palette.
- **Readable title.** The script measures the title against its ground (on a full-picture cover, against the brightest 2% behind it) and refuses any cover under 4.5:1; pick another layout, `--ground` or `--ink`.
- **Files.** Generate three candidates, choose the one that sits best on its shelf, and copy `<id>-<k>@2x.webp` (1080×1620, the cover) to `app/public/covers/v2/<id>@2x.webp` and `<id>-<k>.webp` (540×810) to `app/public/covers/v2/<id>.webp`; add its `<id>-<k>.json` row to `app/scripts/cover-plan-2026-11-30.json`. When a cover replaces an existing one, archive the old files and bump `COVER_ART_TAG` in `app/public/lab/book-cover.js`.

The title faces are bundled in `app/scripts/cover-fonts/` (OFL); nothing is fetched from Google. `--painting <file>` sets the type over a painting you already have, at no cost. Show Anders the chosen cover with the release. The author flap needs the reviewed introduction's `author` block (name, years, occupation, biography); never ship a book whose flap would fall back to the book's description.

## Explicit coding assignments remain possible

This is not a global ban on Claude coding. If Anders explicitly assigns Claude a coding or release task, follow the normal code/release rules and coordinate with the current deployment owner. Treat that as a separately scoped task/branch. Do not silently turn a book assignment into a coding task to achieve publication.
