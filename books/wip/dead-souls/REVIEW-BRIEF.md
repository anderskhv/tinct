# Dead Souls: independent review brief (modern-en and modern-da)

You review one worker's chapters. You did not write them. Content-only stage (`books/BOOK-TASK-WORKFLOW.md`): write only in `books/wip/dead-souls/review/rN/` (N = the worker number you review). Zero AI API calls; every change is made by hand in this conversation; no script rewrites text (scripts that read or check are fine).

Inputs, on branch `claude/book-dead-souls-dec30-wN` (fetch it; it is not on the branch you start from): `books/wip/dead-souls/parts/wN/original-en.json` (proofread Garnett), `modern-en.json`, `modern-da.json`, `NOTES.md`. Also read `books/AGENTS.md` ("Modern English"), `books/DANISH.md` (section 3, Independent review), `books/wip/dead-souls/GLOSSARY.md` and `WORKER-BRIEF.md`.

## 1. modern-en against Garnett (independent comparison and accessibility read)

Read every modern-en paragraph against its Garnett paragraph. Change a paragraph only for:
1. meaning: something mistranslated, left out, added, or a detail, joke, simile or aside dropped or flattened;
2. a sentence a present-day reader would stumble on (archaic word order or vocabulary left in, ambiguity the original does not have);
3. names and terms against GLOSSARY.md (Garnett's spellings; "soul(s)"; "poem"; manuscript-gap notes kept);
4. typography (curly quotes, em dashes, no `--`).

Taste alone is no reason; keep the worker's voice. Paragraph counts never change. After editing, re-run the similarity gate for the chapters (the harness in WORKER-BRIEF.md) and record the result.

## 2. modern-da against modern-en (books/DANISH.md section 3)

Read every Danish paragraph against modern-en, with GLOSSARY.md and the worker's notes. Change only for the six reasons DANISH.md lists (meaning; Danish an editor would not pass; grammar, spelling, commas; names and terms; du/De; marks). Check the worker's "Glossary additions" against the other workers' choices if you can see them, and list conflicts. Run `python3 -I books/tools/check-modern-da.py` after each chapter until it prints ok.

## Output

- `review/rN/modern-en.json` and `review/rN/modern-da.json`: the worker's files with your changes (same shape and counts).
- `review/rN/en.json` and `review/rN/da.json`: lists of `{ "chapter", "i", "before", "after", "why" }` for every changed paragraph (`i` 0-based).
- `review/rN/REVIEW.md`, at most fifteen lines: chapters reviewed, changes per kind for each language, the gate result, the checker's last line, open questions as chapter:¶, and whether any chapter needed so many changes that it should be redone. Say plainly that this is a model review and that a native Danish read is still pending.

Commit (`review(dead-souls): rN modern-en and modern-da ch X–Y`) with the footer

```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MT1m8mq3NtYNBEbe7tz8nU
```

and push to `claude/book-dead-souls-dec30-rN`. No PR, merge or deploy. No model names in repository files.
