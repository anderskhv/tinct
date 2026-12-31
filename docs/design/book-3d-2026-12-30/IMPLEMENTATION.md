# Shipping the 3D reader

DRAFT, overnight 30-31 Dec 2026. Numbers and results are filled in as the checks finish. Nothing here is merged or deployed.

## In one line
Release it switched off, try it on tinct.app with `?book3d=1`, then switch it on for everyone in a second, separate release.

Off first because the production checks open the ordinary reader: with 3D off they cannot fail because of it. On by default, about ten existing checks describe the flat book and must be pointed at it first.

## What Anders decides
1. The new dependency, three.js (MIT licence), loaded only with the switch on.
2. The merge, which is also the deploy.
3. Before "on for everyone": a small remote off switch.
4. The extras below: keep or drop.

## From "go" to live
| Minutes | Step |
|---|---|
| 0-30 | The last tweaks, and the short local check list |
| 30-75 | Push once; the PR's checks run (42-59 min measured on 30 Dec) |
| 75-80 | Second review, merge |
| 80-85 | Gate and deploy (4-5) |
| 85-100 | Production checks (10-12) |

Under two hours only if the PR was already green before the tweaks, and nobody else merges between its green run and our merge (another merge means about 45 more minutes).

## Extras: more than a new look
Each can be dropped without touching the rest.

| Extra | Where |
|---|---|
| Table, light, where the light comes from | Aa, `NrBook3dRows.tsx` |
| Book tilt, both ways; pinch zooms the book | Aa Advanced, `attach.ts` `hands()` |
| A click at the page's edge turns it | `attach.ts` `edges()`, `edgeAt` |
| Double click selects the paragraph, triple the chapter; Define waits 260 ms for it | `LabPassage.tsx`, two lines under `book3dOn()` |
| The bar and progress line show only when the pointer is near | `book3d.css` |

## Later: a reading plan on the left of the table
Not built. Example: today is Genesis 1-3, then Psalm 46, and you see where you are.

- It mirrors chat: a glass sheet, 268 px wide, 14 px from the left edge, top 56, bottom 11.
- The book already moves over for chat, in Book and Scroll: the 3D page follows `--nr-book-x` and `--nr-book-w`, whatever sets them. A left dock sets the same two values from the other side.
- To decide then: which one gives way when chat is open too and the window is narrow.
- Phone and narrow iPad: a sheet from the plan's own button, not a column.

## Other releases (checked 30 Dec, 23:25 UTC)
- The next production bundle, [R7](https://github.com/anderskhv/tinct/pull/1266), shares no files with this work and merges cleanly. It raises our own daily listening allowance, which caused the last rollback. Let it go live first, then merge main in.
- [#1183](https://github.com/anderskhv/tinct/pull/1183) and [#1184](https://github.com/anderskhv/tinct/pull/1184) (the flat book's page lift) touch the same reader area and already conflict with main. If they are to ship, do them after this.

## State at 00:26 UTC, 31 Dec
| Area | Result |
|---|---|
| Unit tests on merged main | 11,683 passed |
| Build, bundle check | pass |
| Release checks with 3D off: s1, off, omarchy, panels, panel-shell, chat-dock, soft-leaf, audio, marking, margin-feedback, touch, opening | pass (Chromium only) |
| Picture comparison S2, S3, S4 | pass; S1 running |
| desktop-book | 2 of 95 fail on one page error, "ViewTransition opt-in disabled"; being compared with main |
| Controls against today's reader, Book and Scroll | same, plus the light slider |
| Cost while off | about 1 KB gzip before ready; no 3D code downloaded (fix on a side branch) |
| Cost while on | 3D starts after the reader has settled; turning pages no longer piles up pictures (same branch) |
| iPad, phone | seven faults fixed on a side branch, being verified |
| Failure paths, rollback rehearsal | running |
| Safari, a real iPad | not possible here |
