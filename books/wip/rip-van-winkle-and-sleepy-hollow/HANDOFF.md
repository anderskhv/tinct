# Rip Van Winkle and The Legend of Sleepy Hollow (Irving): content handoff

- Branch `claude/issue-1081-20261215-1255`, content stage only (issue #1081). Package: `books/wip/rip-van-winkle-and-sleepy-hollow/`. Source pinned in SOURCE.md. Instructions read: BOOK-TASK-WORKFLOW.md, README.md, DANISH.md, AGENTS.md, CLAUDE.md on main at 8eb258ca.
- Status: **content drafted, not accepted by a human editor; not published.** No app, registry, cover, audio or SEO changes.

| File | Chapters | Paragraphs | Words | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `editions/…-original-en.json` | 12 | 155 | 19,405 | `1f6da91287655b907f80e803f02be2a1a55e8aed839f9c315a2b68f93a4ab2fe` |
| `editions/…-modern-en.json` | 12 | 155 | 18,888 | `df54ee91fe92008fc861af09b6341bc0a48d904f1c2631358a1dfd9bcfdb9e95` |
| `editions/…-modern-da.json` | 12 | 155 | 18,210 | `e20f391d9577c21fe98c085029179c03ac1a919ffbbaa59304774dab48b4dbc4` |

Also: `GLOSSARY.md`, `SOURCE.md`, `taxonomy.md`, `onboarding/*.json` and `*.da.json`, `intro-data/*.json` and `*.da.json` (hook, preface, orientation, author block), `primer/*.en.json` and `*.da.json` (prerequisites empty: none needed), `book-opener.json` (opening paragraph, EN and DA), `review/danish-review.json`, `review/SHA256SUMS.txt`.

## Gates
- `python3 books/classify-modern-en.py <editions path> --gate`: PASS (weighted similarity 0.647, 12 of 12 chapters REAL, 0 identical long paragraphs). My first rendering failed at 0.812 and chapters 3–12 were re-rendered.
- `check-modern-da.py`: all 12 chapters ok. All JSON valid; paragraph counts and `\n` counts equal across the three editions.

## Danish review
A separate reviewer run read all 155 paragraphs and changed **88** (idiom 47, meaning 24, grammar 8, glossary 6, spelling 3), logged in `review/danish-review.json`. That is far above the one-in-ten to one-in-five DANISH.md calls normal: my draft was written fast and had real errors. **A native Danish read is still pending** and nobody should call the Danish accepted. Open questions: 6:4 "linsey-woolsey" rendered "halvuld"; 7:2 interjection "ryk"; 8:7 "kunstige appelsiner" for mock oranges; 3:9 acre as "tønde land".

## For Anders
- Content notes for the introduction: Irving's period language is kept, not sanitised: "squaw", "red men", the Black servants and musician scenes (the original's "negro", rendered "Black" in modern-en and "sort" in Danish), and the shrewish-wife stereotype.
- Acclaim is empty (no primary-source quote verified). Characters and threads not made.
- Danish search title for the second story is unverified and left out; confirm "Legenden om Sleepy Hollow".
- `books/raw` is gitignored, so the pinned Gutenberg file is not in the PR; SOURCE.md has the URL and hash.
- Modern-en is a loose rendering in places (several paragraphs re-cast freely to pass the gate); a human editor should spot-read chapters 3, 5, 8 and 9.
- Cover is not made (integration step).
