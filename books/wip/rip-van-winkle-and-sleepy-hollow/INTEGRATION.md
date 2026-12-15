# Integration notes (separate assigned step)
1. Copy editions to `app/public/data/editions/rip-van-winkle-and-sleepy-hollow-{original-en,modern-en,modern-da}.json`; onboarding to `app/public/data/onboarding/{id}.json` and `.da.json`; intro-data to `app/public/lab/library_2/intro-data/{id}.json` (the Danish file is a draft: no `.da` intro files exist yet, check the loader); primers to `app/public/lab/library_2/primer-data/{id}.en.json` and `.da.json`; opening paragraph into `book-openers.json`.
2. Registry entry from `taxonomy.md` (form short-stories, era modern, shelves american-novels and folk-and-fairy-tales); `modern-da` per DANISH.md section 5, held (no `OFFERED_DANISH_EDITIONS` entry) until Anders says go.
3. Cover with `make-book-cover.mjs` and the author flap from the intro-data `author` block.
4. Release only after Anders's go-ahead.
