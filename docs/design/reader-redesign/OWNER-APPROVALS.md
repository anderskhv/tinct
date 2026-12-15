# Owner approvals for this project

What this file is: the standing approvals the owner (Anders) gave for the reader redesign on 7 December 2026, so the coder can work without check-ins.
When to read it: before the first release, and whenever a rule elsewhere says "this needs the owner".
Both approvals are also rows in the repository's `DECISIONS.md`. If you bring this package onto a branch whose `DECISIONS.md` lacks them, copy the two rows below into it unchanged; they are the owner's words of approval, not yours.

| # | Approved | Exactly what it covers | What it does not cover |
|---|---|---|---|
| 1 | **Reader redesign: switch-off releases are approved in advance.** | Every release of this project in which the new reader is off for everyone (`build/FLAG.md`) and the old-reader baseline is unchanged (`build/COMPARE.md` § 8). You merge and release each slice without asking. | Turning the switch on by default; removing the old reader; an Android Play release; a database change; a new dependency; a privacy-notice change; any release where the old-reader baseline is not 18 of 18. Each of those is the owner's decision every time. |
| 2 | **Reader redesign: final acceptance may use real AI and narration.** | The one read-through on production in `SLICES.md` project acceptance 4, within the budget in `build/RELEASE.md` § 4: at most 20 AI actions, 6 minutes of narration and one 2-minute Talk session in total. | Any other paid call, at any other time. All other testing uses stubs. The repository's ban on Anthropic API spend in development stands. |

Rows for `DECISIONS.md`:

```
| 2026-12-07 | Reader redesign: switch-off releases are approved in advance (each slice ships with the new reader off for everyone and the old reader proved unchanged; does not cover default-on, removing the old reader, Play releases, database, dependency or privacy changes) | deploy | Yes | Owner wants the coder to work through all slices without check-ins |
| 2026-12-07 | Reader redesign: final acceptance may use real AI and narration (one production read-through; at most 20 AI actions, 6 minutes of narration, one 2-minute Talk) | spend | Yes | Owner: "just test with small real costs" |
```
