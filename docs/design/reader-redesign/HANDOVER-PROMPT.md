# The prompt to give the coder

What this file is: the exact message the owner sends to the coding agent to start the build. Nothing else needs to be said.
When to use it: once, at handover. Paste everything below the line.

---

You are taking over the build of the new Tinct reader. The design is finished and final. Everything you need is in the folder `docs/design/reader-redesign/` on the branch `claude/happy-brown-0x2zcz`. Your first day, step by step:

1. Cut your branch from the newest `origin/main`.
2. Bring the package folder across, and nothing else from that branch: `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign`.
3. Read `docs/design/reader-redesign/README.md` in full.
4. Do the rest of the "First day" list in `README.md` § 9, in its order: add the two rows printed in `OWNER-APPROVALS.md` to `DECISIONS.md` at the repository root, unchanged; run the three package checks; commit; read the rest of the package in the order `README.md` § 2 gives; start slice S0 in `SLICES.md`.

This is an explicitly assigned coding and release task.

**Follow `docs/design/reader-redesign/README.md` exactly.** It gives the reading order, the order of authority between files, what to do when something is unclear, the hard limits, and what "done" means.

The repository's rules: `AGENTS.md` on `origin/main` is the current rulebook. `CLAUDE.md` on `origin/main` is a short file that points to it; its sections "Hard bans", "Working rules" and "Reading-position invariants" apply. The package branch has an older, longer `CLAUDE.md`; do not bring it across and do not follow it.

Before you start, check you have:

1. The right to push branches and to merge pull requests into `main`.
2. Sight of the deploy result (the `deploy` workflow run).
3. Three production test accounts: a guest (no account), a free account and a premium account, for the production checks in `build/RELEASE.md` and the final read-through.
4. The right to dispatch the Android review build.

If one of these is missing, that is not a reason to stop or to ask me. Build everything and prove it on the state page. Mark each slice "ready, waiting for release" in `PROGRESS.md` and say there which of the four is missing.

How I want you to work:

1. **Autonomously, to the end.** Work through all eight slices in `SLICES.md` without checking in. Do not send me progress reports, options, or design questions. When the package is silent, decide by the fallback order in `README.md` § 5, log it in `QUESTIONS.md`, and keep going.
2. **Exactly.** Build what the package specifies: same values, same wording, same behaviour. Do not improve, simplify or reinterpret the design. Do not add anything the package does not contain.
3. **Safely.** Everything ships to production with the new reader switched off for everyone. With the switch off nothing may change for any reader. You turn the switch on only by hand, in your own test browser and on the state page. Never lose a reading position. Record nothing about a reader that production does not record today. My standing approvals are in `OWNER-APPROVALS.md`; anything beyond them needs me.
4. **Proven.** A state is done when the compare script passes it — pixels and exact-value assertions — and you have looked at design and built side by side yourself. A slice is done when it meets every acceptance item in `SLICES.md`. Commit each slice's contact sheet so that I can look too.
5. **Honestly.** Record evidence in `PROGRESS.md` as you go. If something fails or was skipped, say so there. Do not call anything done that has not met its acceptance.

Stop and contact me only for the five reasons in `README.md` § 7. Otherwise, the next message I expect from you is the final one: the whole project meets "Acceptance — the whole project" in `SLICES.md`, with `PROGRESS.md` ending in the section "For the owner" that tells me how to turn the switch on, what to look at, and any slice still waiting for release with the reason. My own test should then take minutes and find nothing.
