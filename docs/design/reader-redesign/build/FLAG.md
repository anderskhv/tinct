# The switch — how the new reader ships turned off

What this file is: the one mechanism that lets the new reader go to production while every reader except the owner keeps today's reader.
When to read it: in slice S0 before writing any code, and again before every release.
It also says how the owner turns the switch on, how old and new code live side by side, and how the old look is removed at the end.

All file paths are in the Tinct repository. Line numbers are for `origin/main` at commit `19b8f1e` (3 Dec 2026); if a line has moved, search for the quoted name.

## 1. The switch in one table

| Thing | Value |
|---|---|
| Name in code and docs | `newReader` ("the switch") |
| Kind | A per-device switch with a build default. Not tied to an account. |
| Address parameter | `newReader=1` turns it on, `newReader=0` turns it off. Read on `/reader` and `/library` only. Removed from the address at once. |
| Where it is kept | `localStorage['tinct:new-reader']`, value `'1'` (on) or `'0'` (off). No key = use the build default. |
| Build default | `VITE_NEW_READER_DEFAULT`. Unset = off. Production builds never set it until the owner orders the rollout (§ 9). |
| Read | Once, when the page loads. It never changes while a page is open. |
| Needs | The shared reader (`sharedReader`, § 3). Where the shared reader is off, the switch does nothing. |
| Mark on the page | `data-new-reader="1"` on `<html>` and on the reader root (`[data-testid="lab-root"]`). Absent when off: never `"0"`. |

There is no second mechanism. No account list, no percentage, no server setting, no cookie.

Why a device switch and not the owner's account: the reader paints before sign-in is known (`app/src/lab/readerBootEntry.ts:50-70` sets the theme from `localStorage` before the app runs), and the signed-out states (guest limits, first visit) must be testable with the switch on.

## 2. What already exists that this copies

The switch is two existing mechanisms joined. Copy their code shape; do not invent a third.

| Existing mechanism | File | What to copy |
|---|---|---|
| Build default plus address override | `app/src/lab/sharedReader/sharedReaderFlag.ts:1-8` (`SHARED_READER_PARAM`, `SHARED_READER_DEFAULT = import.meta.env.VITE_SHARED_READER_DEFAULT === '1'`, `sharedReaderEnabled(search, defaultOn)`) | The default and the `1` / `0` override |
| The same decision for the plain (non-React) library pages | `app/src/sharedReaderActivation.ts:1-3`, emitted as the fixed file `lab/shared-reader-activation.js` by the plugin in `app/vite.config.ts:136-147` and `app/scripts/build-shared-reader-activation.mjs`; used by `app/public/lab/library_2/add-to-tinct.js:15,36` | A fixed-name file the library can import |
| A device flag set from the address, removed from the address, kept on sign-out | `app/public/lab/internal-traffic.js:9-40` (`INTERNAL_KEY = 'tinct:internal'`, `applyInternalFromUrl` stores the value and calls `history.replaceState`) | Storing the value and stripping the parameter |
| A device flag used for testing a reader variant | `app/src/lab/marginPreview/marginPreviewFlag.ts:1-13` (`tinct:margin-preview`, `?margin=1|0`) | Proof the pattern is accepted in this code base |

## 3. Files to add and lines to change (slice S0)

### New files

| File | Contents |
|---|---|
| `app/src/lab/newReader/newReaderFlag.ts` | The only place the decision is made. Exports below. |
| `app/src/lab/newReader/newReaderFlag.test.ts` | Unit tests, § 8. |
| `app/src/newReaderActivation.ts` | One line: re-export `NEW_READER_DEFAULT`, `newReaderEnabled`, `applyNewReaderFromUrl` from `./lab/newReader/newReaderFlag`. Mirrors `app/src/sharedReaderActivation.ts`. |
| `app/scripts/build-new-reader-activation.mjs` | Copy of `app/scripts/build-shared-reader-activation.mjs` with the new names; bakes the default in. |
| `app/release/new-reader-rollout.json` | `{ "phase": "dark" }`. The only other legal value is `"released"` (§ 9). |

Exports of `newReaderFlag.ts`:

```ts
export const NEW_READER_PARAM = 'newReader'
export const NEW_READER_KEY = 'tinct:new-reader'
export const NEW_READER_DEFAULT = import.meta.env.VITE_NEW_READER_DEFAULT === '1'

/** Reads newReader=1|0 from the address, stores it, strips it. Storage failures are ignored. */
export function applyNewReaderFromUrl(win: Window = window): void

/** stored '1' → true; stored '0' → false; nothing stored → defaultOn. Never throws. */
export function newReaderEnabled(storage?: Pick<Storage, 'getItem'> | null, defaultOn = NEW_READER_DEFAULT): boolean
```

Rules for these two functions:

1. `applyNewReaderFromUrl` accepts exactly `1` and `0`. Any other value is removed from the address and stores nothing.
2. It keeps every other parameter and the hash, and uses `history.replaceState` (never a reload, never a new history entry).
3. If `localStorage` throws (private mode, blocked storage), `newReader=1` still applies to this page load: keep the value in a module variable and have `newReaderEnabled` return it.
4. `newReaderEnabled` is called once per page load; callers pass the result down. No component calls it again.

### Existing lines to change

| File | Change |
|---|---|
| `app/src/services/storage.ts:83-104` (`PRESERVED_KEYS`) | Add `'tinct:new-reader'` with a comment like the one on `'tinct:internal'`. Without this, `clearLocalUserData()` (`storage.ts:152-171`) deletes the switch on every sign-out because the key starts with `tinct:`. |
| `app/src/lab/readerBootEntry.ts:50-70` | Inside the `location.pathname === '/reader'` block, before the theme is set: read the parameter and the stored value with the same rules, and when the result is on **and** the shared reader is on, set `document.documentElement.setAttribute('data-new-reader', '1')`. This runs in the page head before the first paint, so the new page colours are there from the first frame. The boot script cannot import the flag module's `import.meta.env`; pass the default in as a build-time define the same way `__READER_BOOT_PRIMARY_EXCEPTIONS__` is passed (`readerBootEntry.ts:80`, the `reader-boot` plugin, `app/vite.config.ts:151-165`). |
| `app/src/main.tsx:68` | After `const sharedReader = …` add: `applyNewReaderFromUrl(); const newReader = sharedReader && newReaderEnabled(safeLocalStorage())`. |
| `app/src/main.tsx:96` (the `render` function) | Pass `newReader={newReader}` to all three reader mounts on that line: `UserBookReader` (a reader's own book), the `FREE_MODE` `LabApp`, and the `sharedReader` `LabApp`. The fourth mount (`<LabApp marginPhone=… />`, the old non-shared reader) never gets it. |
| `app/src/lab/LabApp.tsx:495-519` (props) | Add `newReader?: boolean`. |
| `app/src/lab/LabApp.tsx:7799-7814` (the root element) | Add `data-new-reader={newReader ? '1' : undefined}` beside `data-shared-reader`. |
| `app/src/lab/userBook/UserBookReader.tsx` | Accept `newReader` and pass it to the `LabApp` it renders, exactly as it passes `sharedReader`. |
| `app/vite.config.ts:136-147` (the `shared-reader-activation` plugin) | Add a second plugin entry beside it that emits `lab/new-reader-activation.js` from `buildNewReaderActivation(env.VITE_NEW_READER_DEFAULT === '1')`. |
| `app/public/lab/library_2/add-to-tinct.js:15,36` | Only in slice S6 (the opening motion starts in the library): import `/lab/new-reader-activation.js` beside the shared-reader import, call `applyNewReaderFromUrl()`, and branch the opening motion on `newReaderEnabled()`. Before S6 the library does not read the switch. This plumbing and the opening motion (`motion.js`, `app.js`) are the only two changes allowed in the library's code (`../DESIGN-RULES.md` 1.2a). The library's look, layout and every other behaviour stay untouched. |
| `app/scripts/verify-bundle.cjs` | Add the release gate of § 8. |

Do not change `.github/workflows/deploy.yml`, `app/scripts/release-tools.cjs` or `app/scripts/check-release-activation.mjs` for the switch. They govern the shared reader's rollout and are release-critical.

## 4. How the owner turns it on

The owner does each of these once per device and browser. The switch then stays on across visits, sign-in and sign-out.

"The owner's devices" means every browser or app where the switch has been turned on this way. Your own test browser and the state page (`STATE-PAGE.md`) count: you turn the switch on there yourself, with the same link, to build and to check. You never turn it on for anyone else (§ 9).

| Where | Turn on | Turn off |
|---|---|---|
| Desktop browser | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Phone browser (Safari, Chrome) | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Tinct installed to the phone's home screen (web app) | Open the same link in the phone's browser first, then open the home-screen app. They share storage on Android Chrome. On iPhone they do not: tap the link from inside the home-screen app (send it to yourself in a note or message and choose "Open in Tinct"), or use the phone browser for testing. | Same with `newReader=0` |
| Android app | Install the review build (below). It has the switch on by default. The Play Store app stays as it is. | Use the Play Store app; it has the old reader. The review build has no off position. |

The link works on `/library` too (`https://tinct.app/library?newReader=1`) from slice S6 on.

How the owner can tell which reader they are in: the new reader has no notebook button in the header (`../DESIGN-RULES.md` rule 9.1). No badge or label marks the switch (same decision as the internal-traffic flag, `app/public/lab/internal-traffic.js:5-6`).

A private or incognito window starts with the switch off, because it has empty storage. Use `…/reader?newReader=1` as the address in that window.

### The Android review build

The Android app is a Capacitor shell that carries its own copy of the web files (`app/capacitor.config.ts`: `webDir: 'dist'`), so it has no address bar and does not change when the website is released.

1. The debug build installs beside the Play Store app under its own id (`app/android/app/build.gradle`: debug `applicationIdSuffix '.review'`).
2. `.github/workflows/android-apk.yml` builds it on `workflow_dispatch` (`npm run build:android`, line 43) and uploads it as the artifact `tinct-android-review` (line 75).
3. Add one line to that workflow's build step `env:` in slice S0: `VITE_NEW_READER_DEFAULT: '1'` and `VITE_SHARED_READER_DEFAULT: '1'`. That workflow builds review APKs only; the signed Play build is `.github/workflows/android-release.yml` and must not get these lines.
4. At the end of every slice, dispatch `android-apk.yml` on the slice's merge commit and put the artifact link in `../PROGRESS.md`. The owner installs it when they want to test in the app.

No Play Store release is part of this project until the rollout (§ 9).

## 5. How old and new code live together

One rule decides everything: **with the switch off, the page must load the same code, apply the same CSS and write the same data as it does today.**

### Code

| Rule | Detail |
|---|---|
| New drawing code lives in one folder | `app/src/lab/newReader/`. Components, hooks that only the new look needs, and its CSS. |
| It is loaded on demand | `LabApp.tsx` reaches it only through `React.lazy(() => import('./newReader/…'))` or `await import(…)`, and only when `newReader` is true. With the switch off the browser never requests the new chunk. |
| The first page stays small | `app/src/readerInitialGraph.test.ts` walks the static imports from `src/main.tsx`. Add `src/lab/newReader/` (every file except `newReaderFlag.ts`) to the list it asserts is reached only through `import()`. |
| Branch points are explicit | Existing files change only at branch points: `newReader ? <new> : <old>` or `if (newReader) { … }`. The old branch keeps its code byte for byte. No "small tidy-ups" to old code in a redesign PR. When `../states/NEW-BEHAVIOUR.md` cites a line in an existing file, that line is where the branch goes; it never means "rewrite the old code". |
| New components get the engines from `LabApp` | Every engine, hook and handler stays where it is, inside the `LabApp` component (`app/src/lab/LabApp.tsx`). At a branch point `LabApp` renders the new component and hands it what it needs as props, or through one React context that `LabApp` provides (`NewReaderContext`, defined in `app/src/lab/newReader/`; its type is imported into `LabApp.tsx` with `import type`, so it adds nothing to the first page). No engine, hook or handler moves out of `LabApp`, and none is copied into `newReader/`. |
| Shared engines stay shared | Position, highlights, notes, preferences, audio, AI chat, allowance and sync are the existing hooks and stores, used by both looks. The new reader is a new face on the same engines. Never fork a store. |
| No mid-session switching | The prop is read once in `main.tsx`. Nothing listens for storage events on the key. |

### CSS

| Rule | Detail |
|---|---|
| New CSS is in new files | `app/src/lab/newReader/*.css`, imported only by modules inside that folder, so the styles arrive with the lazy chunk. |
| Every selector is scoped | Each rule starts with `[data-new-reader="1"]` (on `<html>`), e.g. `[data-new-reader="1"] .nr-page { … }`. |
| New class names have their own prefix | `nr-`. Never reuse or restyle an existing `lab-` class from new CSS; if the new reader needs an old element to look different, give it an additional `nr-` class in the `newReader` branch. |
| An old rule is overridden, never changed | Where an element keeps an old `lab-` class and the new look differs, the new rule `[data-new-reader="1"] .nr-…` wins by specificity or resets the old property (`animation: none`, `opacity: 1`). A new animation is a new `@keyframes nr-…` in the new CSS. When `../states/NEW-BEHAVIOUR.md` cites a `lab.css` line, it names the old rule the new CSS overrides. |
| Tokens are scoped the same way | `[data-new-reader="1"] { --nr-…: … }` and `[data-new-reader="1"][data-theme="dark"] { … }` from `../tokens/tokens.css`. E-ink is not a theme: production marks it with `data-eink="true"` on `<html>` (`app/src/main.tsx:53`), over whichever theme is chosen, so the e-ink tokens are scoped `[data-new-reader="1"][data-eink="true"]`. There is no `data-theme="eink"`. The custom properties are prefixed `--nr-` so they cannot collide with `app/public/lab/tinct-ui.css` or `lab.css`. |
| `app/src/lab/lab.css` is not edited | Not one existing rule changes and no rule is added while the switch exists. The same holds for every other existing stylesheet (`selectionDeskBar.css`, `marginPhone.css`, `app/public/lab/tinct-ui.css`). |
| The few rules that must exist before the chunk loads | Page background and text colour for the first paint. Put them in the boot path: `readerBootEntry.ts` sets `root.style.backgroundColor` already (`:69`); with the switch on it sets the new theme's page colour instead. |

### Data

| Rule | Detail |
|---|---|
| Formats do not change | `tinct-lab-prefs` (`app/src/lab/labPrefs.ts:38`), highlights (`tinct-lab-highlights`, `app/src/lab/labHighlights.ts:91`), the position record (`app/src/lab/labPosition.ts`), chapter notes, reading time: same keys, same shapes, same server routes. |
| New fields are additive and optional | A new preference (for example the highlighter strength) is a new optional field that the old reader ignores. Add it to the stored type with `?`, never repurpose an existing field. |
| Old values keep their meaning | The old reader must read data written by the new one and the other way round, on the same device and across devices, because the owner will have the switch on on some devices and off on others, and a rollback must lose nothing. |
| New keys are written only with the switch on | And each new `tinct-`/`tinct:` key is either reading data (then it must be wiped on sign-out, which `clearLocalUserData` does by prefix) or a device preference (then it goes in `PRESERVED_KEYS`, with a comment). Check each against `build/DATA.md` § 5 and the privacy rule in `build/RELEASE.md` § 7. |

## 6. What "switch off = unchanged" means, and how it is proved

For a reader with the switch off, after any slice is released:

| Must be identical | Proof |
|---|---|
| Pixels of the old reader | `COMPARE.md` § 8: the old reader built from the commit the slice starts from and the old reader built from the slice's last commit are shown in 18 states by the same harness (`serve.mjs --dist`) and compared with zero tolerance. In CI this is the step "Old reader unchanged" of the job `new-reader` (`COMPARE.md` § 10). |
| Network requests on first load | New check `app/scripts/check-new-reader-off.mjs` (§ 8): no request whose URL contains the new chunk's name. `app/src/readerInitialGraph.test.ts`, extended (§ 8): no file under `src/lab/newReader/` except `newReaderFlag.ts` is in the first-page graph. The two together are the proof; the number of JS and CSS files is not compared with the base commit (designer default), because a slice may change how the old code is split into files without changing what a reader loads. |
| Behaviour | Every existing suite in `TESTS.md` § 1–2 stays green without being edited. |
| Stored data | The position and sync suites in `TESTS.md` § 3; plus the new cross-switch tests in `TESTS.md` § 6 (S0). |
| `<html>` and root attributes | `data-new-reader` absent. Asserted in `check-new-reader-off.mjs`. |

## 7. What the switch does not do

1. It does not change which account, book, edition or place opens.
2. It does not send anything to the server. The Worker cannot tell which look a reader has. (Do not add it to analytics events; that would be new data and a privacy-notice change.) Nothing in this build records anything about a reader that production does not record today.
3. It does not appear in any menu, settings page or tour.
4. It is not offered to readers. `newReader=1` is not secret, but nothing links to it. `/reader` is already excluded from search engines (`app/public/robots.txt`: `Disallow: /reader`).

## 8. Tests and the release gate

Add in slice S0:

| Test | What it asserts |
|---|---|
| `app/src/lab/newReader/newReaderFlag.test.ts` (Vitest) | Default off with the env unset. `?newReader=1` stores `'1'` and strips only that parameter. `?newReader=0` stores `'0'`. `?newReader=2` stores nothing and is stripped. Stored `'1'` wins over default off; stored `'0'` wins over default on. Throwing storage: the parameter still applies for the page load. |
| `app/src/services/storage.newReader.test.ts` (Vitest) | After `clearLocalUserData()`, `tinct:new-reader` is still there and a sample reading key is gone. |
| `app/src/readerInitialGraph.test.ts` (extend) | No file under `src/lab/newReader/` except `newReaderFlag.ts` is in the first-page graph. |
| `app/scripts/check-new-reader-off.mjs` (Playwright, pattern of `app/scripts/check-reader-panels.mjs:56-134`) | Against the built `dist`, or against the origin in `TINCT_ORIGIN` when that is set, as the existing acceptance scripts do (`RELEASE.md` § 4, check R4 runs it against production): open `/reader?layout=desktop&sharedReader=1` and `/reader?layout=phone&sharedReader=1` with empty storage; assert no `data-new-reader` attribute, no request whose URL contains the new chunk's name, reader ready. Then open with `&newReader=1`: assert the attribute is `"1"`, the parameter is gone from the address, and after a reload without the parameter the attribute is still `"1"`. Then `&newReader=0`: attribute absent after reload. Add it to the job `new-reader` of `.github/workflows/verify.yml` (`TESTS.md` § 7), not to the existing job `reader-panels`, which is only its pattern. |
| `app/scripts/verify-bundle.cjs` (extend; runs on every PR and every release) | Import `dist/lab/new-reader-activation.js` the way `app/scripts/check-release-activation.mjs:9-13` imports the shared-reader file. If `app/release/new-reader-rollout.json` is `{"phase":"dark"}`: fail unless `NEW_READER_DEFAULT === false`. If `{"phase":"released"}`: fail unless it is `true`. This makes it impossible to release the new look to everyone by accident. |

## 9. Rollout and removal (the owner decides when; you prepare it, you do not do it)

You never turn the switch on for other readers and never remove the old look on your own. When the owner says "roll it out", these are the steps, each its own PR and release:

| Step | Change | Result |
|---|---|---|
| R1 Default on | In `newReaderFlag.ts` change the default to `import.meta.env.VITE_NEW_READER_DEFAULT !== '0'`; set `app/release/new-reader-rollout.json` to `{"phase":"released"}`; update the two unit tests that assert the default. | Everyone gets the new reader. `…/reader?newReader=0` still returns one device to the old reader. Roll back by reverting this one PR. |
| R2 Watch | No code. At least 14 days with R1 live (designer default), zero open P0 or position bugs against the new reader. The owner ends the watch. | — |
| R3 Android | A Play Store release from `main` through `.github/workflows/android-release.yml` (owner dispatches). Remove the two env lines from `android-apk.yml`. | The app carries the new reader. |
| R4 Remove the old look | Delete every `newReader ? … : <old>` old branch and the components, CSS rules and tests only the old look used; delete `lab.css` rules that no remaining element uses (prove with a coverage run over the state page); delete `build/compare/old-reader.json` fixtures. After each deletion, search `app/src/` for every reference to a removed symbol before building (`CLAUDE.md` "Working rules"). | One reader. |
| R5 Remove the switch | Delete `newReaderFlag.ts`, `newReaderActivation.ts`, the emitted file, the boot-script branch, the `data-new-reader` attribute and its selector prefix (a mechanical replace in the `nr` CSS), `check-new-reader-off.mjs`, the `verify-bundle.cjs` gate and `app/release/new-reader-rollout.json`. Leave `'tinct:new-reader'` in `PRESERVED_KEYS` for one more release and add a one-time `localStorage.removeItem('tinct:new-reader')` in the reader boot, then remove both in the following release. | No trace. |

Before R1, list for the owner (in `../PROGRESS.md` → "For the owner") the two things R1 changes for readers that are not visual: the removed features in `../DESIGN-RULES.md` § 14, and that a reader whose interface is Danish sees English for the new reader's new strings (see `TESTS.md` § 5).
