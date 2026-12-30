## What changes for a reader

<!-- One or two plain sentences. -->

## Tests this changes

<!-- Written before the code. See "Tests this changes" in AGENTS.md. -->

- Existing checks that assert the old behaviour (search the checks for the screens, timings, requests or text this touches):
  - `check-name`: changes how / stays because ...
- What still protects the reader after each change:
- New checks added:
- None: say why no existing check covers this behaviour.

## When a check failed

<!-- For every red check on this PR, before changing anything: test or code? Evidence. -->

## Verification

- [ ] `npm test`
- [ ] `npm run build` + `npm run verify-bundle`
- [ ] Ran the touched checks locally, also with realistic delays where timing matters
