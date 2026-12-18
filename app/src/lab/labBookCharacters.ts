/**
 * Whether a book has characters, for the new reader's title page (newReader/opening/NrFrontMatter.tsx: the whole-book
 * line offers the Character gallery only then). Read by LabApp with the switch on; nothing else reads it. It stands
 * here, beside LabApp, and not in the new reader's opening chunk, because that chunk is fetched before the first page
 * (the switch-on budget, TESTS.md § 6 V2).
 */
/** Library forms (`libraryTaxonomy.ts` `form`) whose books are argument, not story: essays, treatises, manuals. */
const FORMS_WITHOUT_CHARACTERS: ReadonlySet<string> = new Set(['philosophy', 'political', 'strategy'])
/** Shelves of those forms whose books are conversations between named people: Plato's dialogues. */
const SHELVES_WITH_CHARACTERS: ReadonlySet<string> = new Set(['plato'])

/**
 * Whether the book has characters, so the title page offers the Character gallery (Anders, 18 Dec 2026, Poetics:
 * "there's a character gallery when there's no characters - let's cut that for books that don't have characters").
 * The library's own classification says so: a book whose form is argument has none, Plato's dialogues aside. A book the
 * library has not classified (an added book, a reader's own) keeps the gallery its introduction names people for.
 * The introduction's `people` rows cannot say it themselves: they hold people and ideas alike ("Plot", "Custom").
 */
export function bookHasCharacters(meta: { form?: string | null; shelves?: readonly string[] | null } | null | undefined): boolean {
  if (!meta?.form || !FORMS_WITHOUT_CHARACTERS.has(meta.form)) return true
  return (meta.shelves ?? []).some(shelf => SHELVES_WITH_CHARACTERS.has(shelf))
}
