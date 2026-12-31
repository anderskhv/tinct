## What changes for a reader

One thing: on the Bible's title page (any book with four editions or more) the edition list can now be pressed, and has the translations' full names. Otherwise nothing, unless they open the reader with `?book3d=1`. That turns on a 3D book under the new reader's page on that device; `?book3d=0` turns it off again. It is off for everyone else.

New dependency: `three` (and `@types/three` for development). It is downloaded only on a device where the switch is on.

## Tests this changes

1. **What a reader will notice:** with the switch off, only the title page's edition list.
2. **Existing checks that assert the old behaviour:** none change, and no check was edited. These cover the shared files this PR touches:
   - `check-new-reader-audio`, Compare S4: stay. The ribbon's markup is regrouped in the code; with the switch off the DOM is the same.
   - `check-new-reader-panels`, Compare S2: stay. The settings panel shows 3D rows only with the switch on.
   - `check-new-reader-chat-dock`, `check-omarchy`: stay. The bar's new behaviour is behind the switch.
   - `check-new-reader-marking`, `check-new-reader-margin-feedback`, Compare S3: stay. Highlights and notes are measured through a pass-through that only acts with the switch on.
   - `check-new-reader-opening`, `check-new-reader-s1`, `check-new-reader-off`: stay. The 3D code is imported only with the switch on.
3. **What still protects the reader:** all of the above, run with the switch off.
- New checks added (unit tests):
  - the switch is off by default, and turned on, off and kept by the address and the device;
  - the switch and its settings survive signing out;
  - the library's warm list and the service worker's lists leave the 3D bundles out;
  - the ribbon's parts and their order, with the switch off and on;
  - the 3D book is fetched beside the reader (the flat book is kept unseen under the table's colour until it stands, 6 s at most), never on a phone, and a failed download leaves the flat book.
- Turning it on by default will be a separate release, with its own browser checks.

## When a check failed

- `check-new-reader-opening-frames` (1 of 11 local runs) and `check-new-reader-empty-pages` (1 of 7), locally only: cause not found. Main failed opening-frames once in 11 on another line, and empty-pages never in 7.
- `check-new-reader-ipad-opening`, `-phone-opening`, `-turn-words`, `-phone-front`, `-opening-cover`, locally only: they fail on plain `main` here too.
- `check-new-reader-desktop-book`, T2 "no page error", locally only: fails the same way on plain `main` on the same machine. That machine has a newer Chromium than the pinned one, which is the likely cause. CI decides.

## Verification

- [x] `npm test`
- [x] `npm run build` + `npm run verify-bundle`
- [ ] Rerun the touched checks on the round 12 code (31 Dec): the results below are from round 7, except the unit tests and verify-bundle.
- [x] Ran the touched checks locally, in Chromium: s1, off, omarchy, panels, panel-shell, chat-dock, soft-leaf, audio, marking, margin-feedback, touch, opening, Compare S1 to S4. WebKit was not available locally.
- [ ] Realistic delays: not run. 

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01CrNb4L8zhPSfw2DVkfS7sp
