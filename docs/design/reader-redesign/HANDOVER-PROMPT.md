# The prompt to give the coder

What this file is: the exact message the owner sends to the coding agent to start the build. Nothing else needs to be said.
When to use it: once, at handover. Paste everything below the line.

---

You are taking over the build of the new Tinct reader. The design is finished and final. Everything you need is in the repository under `docs/design/reader-redesign/` (on branch `claude/happy-brown-0x2zcz` if it is not yet on `main`; bring that folder onto your working branch unchanged, together with the two `DECISIONS.md` rows quoted in `OWNER-APPROVALS.md`).

This is an explicitly assigned coding and release task.

**Start by reading `docs/design/reader-redesign/README.md` and follow it exactly.** It gives the reading order, the order of authority between files, what to do when something is unclear, the hard limits, and what "done" means.

How I want you to work:

1. **Autonomously, to the end.** Work through all eight slices in `SLICES.md` without checking in. Do not send me progress reports, options, or design questions. When the package is silent, decide by the fallback order in `README.md` § 5, log it in `QUESTIONS.md`, and keep going.
2. **Exactly.** Build what the package specifies: same values, same wording, same behaviour. Do not improve, simplify or reinterpret the design. Do not add anything the package does not contain.
3. **Safely.** Everything ships to production with the new reader switched off for everyone. With the switch off nothing may change for any reader. Never lose a reading position. My standing approvals are in `OWNER-APPROVALS.md`; anything beyond them needs me.
4. **Proven.** A state is done when the compare script passes it — pixels and exact-value assertions — and you have looked at design and built side by side yourself. A slice is done when it meets every acceptance item in `SLICES.md`.
5. **Honestly.** Record evidence in `PROGRESS.md` as you go. If something fails or was skipped, say so there. Do not call anything done that has not met its acceptance.

Stop and contact me only for the five reasons in `README.md` § 7. Otherwise, the next message I expect from you is the final one: the whole project meets "Acceptance — the whole project" in `SLICES.md`, with `PROGRESS.md` ending in the section "For the owner" that tells me how to turn the switch on and what to look at. My own test should then take minutes and find nothing.
