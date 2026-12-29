# The native second copy of the reader's place (design, for review)

Status: design only, 29 Dec 2026. Nothing here is built. Anders reviews it before any code.
Plan reference: the apps plan of 25 Dec 2026, section 10.

## Why

In the apps the reader's place lives where the website keeps it: `localStorage` key
`tinct-lab-position` (written synchronously on every note, merge-before-write,
`labPositionStore.writeLabPositionLocal`), a write-only IndexedDB mirror (`tinct-lab`/`kv`/`position`),
and, signed in, the account row behind `/api/lab-position`.

Inside an Android or iOS WebView, `localStorage` and IndexedDB are WebView data. The operating system
or the WebView can drop them on its own: iOS WKWebView storage pressure, "Clear storage" in Android
settings, a WebView update that resets its profile, a signed-out reader (no cloud copy at all), or a
reinstall over a review build. A signed-out reader on an e-reader with no network has nothing else.
Losing someone's place is the worst failure Tinct has (CLAUDE.md, Operating Rules). The apps get one
more copy that only the app itself writes, outside WebView storage.

What this does not change: the reader's merge rules, the cloud record, `/api/lab-position`, or any of
`labPosition.ts`, `labPositionStore.ts`, `useLabPositionSync.ts`. The native copy is a passive backup of
what those already decided. It never decides a place on its own.

## The record

One file per app install, in storage that is not backed up and not WebView data:

- Android: `getNoBackupFilesDir()/reading-place/place.json` (the same directory family as
  `NativeAuthStoragePlugin`'s `sign-in/`; `allowBackup="false"` and the extraction rules already exclude it).
- iOS: `Application Support/reading-place/place.json`, excluded from iCloud backup
  (`isExcludedFromBackup`).

Format (UTF-8 JSON, at most 512 KB; a larger record is refused, not truncated):

```json
{
  "format": 1,
  "savedAt": 1767000000000,
  "owner": "account-uuid-or-null",
  "deviceId": "the tinct-lab-device-id",
  "sha256": "hex of the canonical JSON of `state`",
  "state": { "...": "a LabPositionState exactly as tinct-lab-position holds it" }
}
```

- `state` is the same `LabPositionState` the website stores, byte for byte the value that was just
  written to `tinct-lab-position`. No second format to keep in step: the reader's own
  `parseLabPositionState` reads it.
- `owner` repeats `state.owner` outside the payload so the native side can refuse a cross-account
  write without parsing the state (the 2026-09-07 incident class).
- `sha256` lets the reader tell a torn or edited file from a real one. A file whose hash does not
  match is treated as absent (and kept aside as `place.corrupt.json` for diagnosis, never deleted
  silently).
- The write is atomic: write `place.json.tmp`, `fsync`, rename over `place.json`. The previous good file
  is kept as `place.prev.json` until the rename succeeds, so a crash mid-write leaves one whole copy.

A Capacitor plugin (working name `NativePlace`) exposes two calls to the page: `read()` → the record or
null, and `write(record)` → `{ ok, refused?: reason }`. No delete call from page code (see sign-out).

## When it is written

The native copy follows the local store, never leads it:

1. After every successful `writeLabPositionLocal` (the merged value it returns, not the caller's
   input), from one small wrapper in the app shell. This covers page turns, `open-book`, `pause`,
   `hide`, `chapter-jump`, `mode-change`, `play`, `dwell`, finishes and authoritative cloud merges.
2. Coalesced: at most one native write per 1.5 s per page, plus an immediate write (no coalescing) for
   the `persistImmediate` reasons and on `pagehide`/`visibilitychange → hidden`. On Android the app's
   `onPause` also asks the page to flush; on iOS `applicationWillResignActive` does the same.
3. Only from a page that has finished its first read (below). A page still booting never writes.
4. Never while the reader is signed out of one account and into another mid-switch: the wrapper writes
   only when `state.owner` equals the signed-in account (or both are null).

## The read order at start

At app start, before the reader paints a place:

1. Read `tinct-lab-position` (as today).
2. Read the native copy (`NativePlace.read()`, with a 500 ms budget; a slower answer is ignored for this
   start and logged).
3. Pick:
   - Native copy absent, corrupt or for another owner → use the local store unchanged (today's
     behaviour exactly).
   - Local store empty (no books, no settle) and native copy present for this owner → restore: write the
     native `state` into `tinct-lab-position` through `writeLabPositionLocal` (so the normal
     merge-before-write runs), then continue as today.
   - Both present → merge them with the reader's own `mergeLabPositionStatesByTime` (newest per book,
     union of finished chapters, newest settle), write the result locally, continue as today.
4. Then the cloud step runs exactly as it does now (`/api/lab-position`, `LAB_INITIAL_CLOUD_WAIT_MS`,
   chapter-existence checks). The native copy never bypasses the cloud rules; it only makes sure the
   device side the cloud step compares against is not empty when it should not be.

## Never let an empty copy overwrite a place

The single rule the code must enforce on both sides of the bridge:

> A record that holds no place may never replace a record that holds one.

"Holds a place" means: at least one entry in `books`, or a non-null `lastSettledBookId`, or any
`finished` chapter. Concretely:

- Native `write`: if the incoming `state` holds no place and the file on disk does, refuse with
  `refused: "empty_over_place"` and keep the file. (A real "start over" never produces an empty record:
  hiding a book keeps its place, and sign-out does not go through `write`.)
- Native `write`: if the incoming record is for a different `owner` than the file on disk, refuse with
  `refused: "owner_mismatch"`. Account switches go through the sign-out path below.
- Native `write`: if the incoming record's newest per-book `updatedAt` is older than the file's newest,
  and it would remove a book the file has, refuse with `refused: "would_drop_book"`. Page code merges
  first, so this only fires on a stale page; the refusal is logged, never shown.
- Page restore (step 3 above) only ever adds: it goes through the same merge, so a native copy cannot
  move a place backwards inside a book.
- Sign-out: the app's existing sign-out wipe (`clearLocalUserData`) asks the native side to move the file
  to `place.signed-out-<time>.json` (kept 30 days, then removed), not to delete it. A reader who signed
  out by mistake and signs back in to the same account gets the place back through step 3; a different
  account never sees it (owner check).

## Failure tests to write first

These are written and failing before any implementation. Page-side tests are vitest with a fake
`NativePlace`; native-side tests are JUnit (Android, run by `testDebugUnitTest`) and XCTest (iOS). None of
them edits an existing reading-position test.

Page side:

1. WebView storage wiped, native copy holds Romans 8:12 → the reader opens at Romans 8:12.
2. WebView storage holds Genesis 1:1 at an older `updatedAt`, native copy holds Genesis 3:4 newer → Genesis 3:4.
3. WebView storage newer than the native copy inside the same book → the WebView place wins (no move back).
4. Native copy for account A, reader signed in as B → ignored; B's local and cloud places only.
5. Native copy corrupt (bad JSON, wrong hash, `format: 2`) → ignored, local place used, no throw.
6. `NativePlace.read()` never answers → the reader paints from local after the 500 ms budget.
7. A page that has not finished its first read calls the wrapper → no native write.
8. After every `writeLabPositionLocal` the wrapper sends exactly the merged value that was stored.
9. Website build (no Capacitor): the wrapper is a no-op and no `NativePlace` call is made.

Native side (each against a temporary directory):

10. Empty state over a file with a place → refused `empty_over_place`, file unchanged byte for byte.
11. Owner B over a file of owner A → refused `owner_mismatch`, file unchanged.
12. Stale record that drops a book → refused `would_drop_book`, file unchanged.
13. Crash between temp write and rename (simulated) → `read()` returns the previous whole record.
14. Record over 512 KB → refused, file unchanged.
15. Sign-out move → file renamed to `place.signed-out-*`, `read()` returns null, a later read for the same
    owner after sign-in restores it, for another owner does not.
16. Two writes racing (two pages) → the file ends as one of the two whole records, never a mix.

Device checks that only a real device can give (not emulator): iOS storage-pressure eviction of
WKWebView data, Android "Clear storage" on a Boox, a WebView component update, and reinstall of the
production package over itself.

## Open questions for Anders

- Keep the signed-out copy for 30 days after sign-out, or remove it at once? (Privacy notice wording:
  the place stays on the device either way; it is never sent anywhere new.)
- Should "start this book over" (if it is ever added) be the one path allowed to shrink a place, and if so
  with an explicit `reset` call rather than through `write`?
- iOS: Application Support (survives app updates, removed on uninstall) is assumed; confirm no iCloud
  backup of the place is wanted.
