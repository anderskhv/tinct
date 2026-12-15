# The Great Gatsby: content package status

- Instruction revision: origin/main 8eb258ca ("docs: make modern Danish an opt-in part of the add-a-book process (#1075)"). Branch: `claude/issue-1078-20261215-1254`.
- Scope: content stage only. No changes outside `books/wip/the-great-gatsby/`.

| Piece | Status |
|---|---|
| original-en | Done. 9 chapters, 1,629 paragraphs, SHA-256 `868d593207465f14bbf4020dc0870e6e94fd550acb97a43207ff55f6e6a9d38f`. See SOURCE.md. |
| modern-en | Done. Written by Claude in conversation. SHA-256 `b4cd80742aa72719562349438a9fe523dfebc8578de2a1494cb74c3dbc0ed46a`. 1,629 paragraphs, aligned 1:1, scene breaks and `\n` line counts match. |
| Similarity gate | PASS: weighted 0.710 (limit 0.75), light+mechanical 0/9, identical long paragraphs 2/913 (0.2%), 0 scaffolding, 0 truncated quotations. Run in a sandbox copy so no protected path was touched. |
| modern-da | NOT STARTED. Needs a continue run. GLOSSARY.md is a draft. |
| Danish review log | NOT STARTED. A native Danish read is also pending. |
| Onboarding, intro, primer, author, opening line (EN+DA) | Drafts in EXTRAS.md, not yet in JSON shape. No acclaim quotes. |

## Notes for integration
- Shelf: `modernist-novels` primary, `american-novels` second. Search title "Den store Gatsby"; add "Wolfshiem" as a search alias.
- Form novel, era 1925; themes: American dream, class and money, illusion and memory.
- The Western canon list has a `missing: true` placeholder between *The Awakening* and *Mrs. Dalloway*.
- Painted cover needed at integration. `OFFERED_DANISH_EDITIONS` only with Anders's go-ahead.
- Period slurs and "Wolfshiem" kept as printed; "Vladimir" and "dumbbell" corrected in modern-en only.
- Decision-log entry for Anders (DECISIONS.md is out of scope here): modern-en keeps "old sport" and the famous lines; American spelling.
- Page-by-page visual QA happens after integration.
