# One Hundred and Fifty Chapters — integration notes (for the separately assigned integration step)

1. Register `modern-en` (Tinct translation) and `original-grc` (Migne Greek) from `editions/`. Defaults: primary `modern-en`, Compare `original-grc`. There is no `original-en`. Six units of 25 paragraphs each, aligned exactly; every paragraph starts with its chapter number, `N. `.
2. The reading units "Chapters 1–25" etc. are Tinct groupings; the work itself has no parts.
3. Id `one-hundred-and-fifty-chapters`; not in the live registry at packaging (2026-12-09). If the bare title seems too generic for search, consider the display title "The One Hundred and Fifty Chapters" or the author in the subtitle, and keep the id.
4. Taxonomy: see `taxonomy.md`. Onboarding: `onboarding/one-hundred-and-fifty-chapters.json`; `acclaim` is empty.
5. A painted cover is required at integration (`app/scripts/make-book-cover.mjs`).
6. Narration: not started. Privacy: no personal-data change.
7. Chapter 13 refers to a geometric figure (circles lettered Α–Δ and Ε–Θ, rendered A–D and E–H) that Migne prints after the chapter. The text stands without it. An optional SVG of the two circles could be added later.
