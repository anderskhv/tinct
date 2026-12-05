# Android APK release

Tinct uses the shared library and reader inside its Capacitor Android app. E-ink is an explicit display preference shared across the library, reader and account pages. The base contains the Bible and Frankenstein, five reader fonts, dictionaries, their cover artwork and annotation recovery assets. Other published books download when opened; their library images arrive on demand (see below).

A book opens at once. Once reading starts, the reader downloads it in the background for offline reading; until it is installed, its text is read from tinct.app (`NativeBooksStore.remote`). The library only registers a book; nothing downloads before reading starts. On a known e-reader (by maker: Onyx Boox, PocketBook, Kobo/tolino, Bigme, Meebook, Boyue/Likebook, Ratta, inkBOOK, MobiScribe) the app adds `TinctEink/1` to its user agent, and e-ink is on until the reader chooses otherwise. In the reader, page keys and the volume keys turn pages; while the voice plays, volume keys stay volume (1.2, 30 Nov 2026).

## E-ink panel (1.4, 1 Dec 2026)

On a known e-reader the screen stays an e-ink panel whichever paper the reader picks (`data-eink-panel`, `public/lab/display-profile.js`); picking Light, White, Book or Night only turns off the E-ink paper. On the panel (`public/lab/display-profile.css`): every light paper is flat white with near-black ink, Night is black (`#000`) with near-white ink (`#eee`) and light grey meta text, every fill is one of the panel's 16 greys so nothing is dithered into grain, saved highlights are flat, the returning reader's room photo and textured spines give way to white paper, and covers are greyed and lifted (`grayscale(1) contrast(.72) brightness(1.3)`) so dark covers keep their title and art. The status bar follows the paper (black with light icons on Night, white with dark icons otherwise) through the app's `TinctStatusBar` plugin; no new dependency. `npm run build:android` builds with `VITE_SHARED_READER_DEFAULT=1`, as production does, so the APK's selection menu and Explain card are the web reader's. Phones and the web are unchanged. 1.4 also leaves out two website-only folders that arrived with the approved covers (the per-book share images in `brand/20261201/books/` and the retired covers in `covers/archive-2026-11/`, about 17 MB), which had put the APK over its 60 MB budget.

Downloaded books are hash checked and activated atomically. While a book downloads, each file that has passed its hash is already read from the device (`NativeBooksStore.servedFile`), so a chapter that has arrived opens without asking tinct.app again; a path an installed copy serves is never replaced before activation (1.13). Book settings shows the app's own download in the offline row (Available offline, or Downloading… with its percentage). Already installed text remains pinned; adding a book or edition never clears private reading records. APK review builds use `app.tinct.reader.review`, separately from the production package `app.tinct.reader`.

## What the APK carries (1.3, 1 Dec 2026)

The APK is about 47 MB (178 MB before 1.3). `app/scripts/android/prepare-assets.mjs` removes from the bundled web build, by the rule in `app/scripts/android/native-assets.mjs`:

- **Website-only files**, never requested by the app: the story page's assets (`assets/about-v20`), the About page's demo (`lab/try`), e-mail art, share images, landing images and the library's desktop films (`lab/library_2/assets/scenes`; phones and e-readers show the still painting). In the app, `/about` and `/story` open the reader shell, as before.
- **Other books' library images and maps, read on demand**: catalogue covers (`covers/v2`), painted covers and their copies, author portraits (`lab/library_2/assets/author-flaps`), pictures inside books (`data/figures`) and edition-revision maps (`data/edition-migrations`).

The app shell, the library's rooms and scenes, fonts, dictionaries and every file of the Bible and Frankenstein stay bundled, so those two read fully offline from first launch.

`NativeBooksStore.remote` serves a missing file under `/data/`, `/covers/`, `/lab/prefaces/` or `/lab/library_2/assets/` from tinct.app (GET on `https://localhost` only, no redirects, no `..`, `//`, `?` or `#`; the films are never fetched). Images (`/covers/`, `/data/figures/`, `/lab/library_2/assets/`) are kept in `remote-cache/` in the app's no-backup files: written atomically, at most 100 MB, oldest first out, read again from tinct.app after 30 days when online and used however old when offline. Book text and revision maps are not cached there; text is kept by downloading the book.

Offline behaviour:

- **First launch, offline**: the library opens with the Bible and Frankenstein whole; other books show the paper cover (title and author) and no author portrait, and open once online.
- **After an image has been shown once online**: it shows offline (until evicted from the 100 MB cache).
- **After a book download**: its text, Cast, introduction and cover work offline; its pictures (`data/figures`) only once shown online. A reader whose saved places predate a text revision of a non-bundled book keeps the old place offline; it moves when the revision map can be read.

The acceptance workflow's `app/scripts/android/inspect-apk.py` fails when the debug APK exceeds 60 MB, when a website-only folder is bundled again, or when one of the bundled books' offline files is missing.

## Review crash reports (1.12, 4 Dec 2026)

Review APKs (the debug build type, `BuildConfig.CRASH_REPORTS`; off in release) keep why the app closed in app-private storage (`TinctCrashReporter.java`): an uncaught Java exception with its stack, a WebView renderer that crashed or was killed (handled in `MainActivity.onRenderProcessGone`, so the app shows the report and relaunches instead of closing), and Android's record of the previous process exit on Android 11 and later (native crash, low-memory kill, ANR). Each entry carries the device model, Android version, WebView package and memory figures. At the next launch the report is shown with Copy and Close, then cleared. Nothing is sent anywhere.

The native file fallback (`NativeBooksStore.remote`) asks tinct.app for the percent-encoded path (a raw `@` in `@2x` covers draws a 307) and never hands a redirect status to `WebResourceResponse`, which throws on 3xx; 1.4 to 1.11 closed on launch from exactly that (1.12c). The interceptor in `MainActivity` also catches anything thrown and falls back to the bundled assets.

## Signing and delivery

The **Android APK acceptance** workflow builds an installable review APK and runs isolated emulator acceptance. The review key is temporary; this artifact is not a permanent update channel. Do not uninstall an older app to resolve a signing mismatch.

The **Signed Android APK** workflow runs manually on main after the PR checks and native acceptance pass. It uses the existing permanent app signing key from these GitHub Actions secrets:

- `TINCT_ANDROID_KEYSTORE_BASE64`
- `TINCT_ANDROID_STORE_PASSWORD`
- `TINCT_ANDROID_KEY_ALIAS`
- `TINCT_ANDROID_KEY_PASSWORD`

The keystore is decoded only into the runner's temporary directory with restricted permissions and removed after signing. It is never included in uploaded artifacts. The workflow verifies the APK signature and publishes the APK plus SHA-256 checksum. Gradle refuses release packaging when permanent signing configuration is missing; it never substitutes the review key.

Before the first permanent release, confirm whether an existing distributed app/key must be preserved. Retain the permanent keystore in secure owner-controlled backup, independently of GitHub. A later APK must use the compatible package/signing identity and a higher version code to update an existing installation.

## Authentication configuration

Follow [Android sign-in return](android-auth-return-2026-09-29.md). The public redirect-configuration probe cancels before Google sign-in and checks the returned destination without accessing an account. It is not a real-provider sign-in test.

## Acceptance limits

The emulator uses synthetic narration and isolated account services. It does not generate paid narration, modify a real account or prove physical e-ink refresh, battery usage, Bluetooth behavior or long-duration Android background survival. Record those results separately; do not label an emulator screenshot as a physical reader test.

References: [Android app signing](https://developer.android.com/studio/publish/app-signing), [Android command-line builds](https://developer.android.com/build/building-cmdline).
