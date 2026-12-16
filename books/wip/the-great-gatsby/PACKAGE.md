# The Great Gatsby: content package status

- Instruction revision: origin/main 8eb258ca ("docs: make modern Danish an opt-in part of the add-a-book process (#1075)"). Branch: `claude/issue-1078-20261215-1254`.
- Scope: content stage only. No changes outside `books/wip/the-great-gatsby/`.

| Piece | Status |
|---|---|
| original-en | Done. 9 chapters, 1,629 paragraphs, SHA-256 `868d593207465f14bbf4020dc0870e6e94fd550acb97a43207ff55f6e6a9d38f`. See SOURCE.md. |
| modern-en | Done. Written by Claude in conversation. SHA-256 `b4cd80742aa72719562349438a9fe523dfebc8578de2a1494cb74c3dbc0ed46a`. 1,629 paragraphs, aligned 1:1, scene breaks and `\n` line counts match. |
| Similarity gate | PASS: weighted 0.710 (limit 0.75), light+mechanical 0/9, identical long paragraphs 2/913 (0.2%), 0 scaffolding, 0 truncated quotations. Run in a sandbox copy so no protected path was touched. |
| modern-da | Written by Claude in conversation, chapter by chapter (`batches/chN-modern-da.json`, assembled to `editions/the-great-gatsby-modern-da.json`, SHA-256 `79df5a55f1be2fdbb187ef67a22a0861077f4c55f29eb63eeb0d67fef5124c96`). 9 chapters, 1,629 paragraphs, aligned 1:1 with modern-en. `check-modern-da.py`: ok for all chapters; ch1 ¶76 flags the English book title *The Rise of the Colored Empires*, kept on purpose. GLOSSARY.md confirmed by Anders and updated to the choices used. |
| Danish review log | Independent model review in three separate runs (ch1-3, ch4-6, ch7-9): 249 of 1,629 paragraphs changed (83, 58, 108), logged in `review/*.json`. **A native Danish read is still pending; this is not human review.** Open questions are listed below. |
| Onboarding, intro, primer, author, opening line (EN+DA) | Drafts in EXTRAS.md, not yet in JSON shape. No acclaim quotes. |

## Notes for integration
- Shelf: `modernist-novels` primary, `american-novels` second. Search title "Den store Gatsby"; add "Wolfshiem" as a search alias.
- Form novel, era 1925; themes: American dream, class and money, illusion and memory.
- The Western canon list has a `missing: true` placeholder between *The Awakening* and *Mrs. Dalloway*.
- Painted cover needed at integration. `OFFERED_DANISH_EDITIONS` only with Anders's go-ahead.
- Period slurs and "Wolfshiem" kept as printed; "Vladimir" and "dumbbell" corrected in modern-en only.
- Decision-log entry for Anders (DECISIONS.md is out of scope here): modern-en keeps "old sport" and the famous lines; American spelling.
- Page-by-page visual QA happens after integration.

## Open questions for a native Danish read (chapter:paragraph, one-based)
- Period slurs: 2:107 "kike", the "negre" lines (4:56, 7:346, 7:357), Tom's racist passage 1:76 and 1:79-81. "neger/negre" rendered "sort/sorte" per Anders's rule of 16 Dec 2026 (4:56, 7:346, 7:357; logged in `review/`); "bucks" at 4:56 rendered "to fyre og en pige" (Anders, 16 Dec 2026, logged in `review/ch4-6.json`); "kike" kept as printed for the native read; Tom's passage has no Black-people words, so it is unchanged.
- "Rot-Gut" as "Rævegift" (4:10), "gonnektion" (4:80), "Guds handling" for "act of God" (6:80), drugstores as "apoteker" (6:114), "Den viser det bare" for "It just shows you" (9:115), "inden for en kilometer af hende" (9:249), "Min finske hushjælp" for "my Finn".
- 3:76 Gatsby's smile uses a repeated "én" for "you": stiff, left as the translator's voice.
- Final line (9:162) is "Så vi kæmper videre, joller mod strømmen, uafladeligt båret tilbage i fortiden"; read it aloud.

## Process notes
- Push access in the Claude (grant) run was limited to `claude/issue-1078-20261215-1422`. The 1254 branch (earlier content) had an unrelated history, so its Gatsby folder was copied onto this branch; the PR comes from 1422.
- Danish extras (onboarding, primer, search title) are drafts in EXTRAS.md; JSON shapes belong to the integration step.
