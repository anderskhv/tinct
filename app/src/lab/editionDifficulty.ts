import { NEW_BOOKS_COPY } from '../social/profileRules'
import type { Edition } from '../types'
import { isAiEdition } from '../data/aiEditions'

export type EditionDifficulty = 'Easy' | 'Medium' | 'Hard'

// Editorial review, 23 September 2026: vocabulary, syntax and conceptual density.
// Ratings are reading guidance, not a measured reading age or a quality judgement.
const reviewed: Record<string, EditionDifficulty> = {
  "odyssey:original-en": "Medium",
  "odyssey:verse-en": "Hard",
  "ulysses:original-en": "Hard",
  "war-and-peace:original-en": "Medium",
  "bible:kjv-en": "Hard",
  "bible:web-en": "Medium",
  "gilgamesh:original-en": "Hard",
  "hamlet:original-en": "Hard",
  "macbeth:original-en": "Hard",
  "midsummer:original-en": "Hard",
  "romeo-and-juliet:original-en": "Hard",
  "the-tempest:original-en": "Hard",
  "the-art-of-war:original-en": "Medium",
  "pride-and-prejudice:original-en": "Medium",
  "crime-and-punishment:original-en": "Medium",
  "the-republic:original-en": "Hard",
  "meditations:original-en": "Hard",
  "divine-comedy:original-en": "Hard",
  "jane-eyre:original-en": "Medium",
  "the-aeneid:original-en": "Hard",
  "paradise-lost:original-en": "Hard",
  "frankenstein:original-en": "Medium",
  "the-manual:original-en": "Medium",
  "apology:original-en": "Medium",
  "symposium:original-en": "Medium",
  "phaedo:original-en": "Hard",
  "crito:original-en": "Medium",
  "phaedrus:original-en": "Hard",
  "poetics:original-en": "Hard",
  "moby-dick:original-en": "Hard",
  "great-expectations:original-en": "Medium",
  "the-histories:original-en": "Medium",
  "niels-lyhne:original-da": "Hard",
  "niels-lyhne:original-en": "Medium",
  "imitation-of-christ:original-en": "Hard",
  "jerusalem:original-en": "Easy",
  "the-awakening:original-en": "Medium",
  "brothers-karamazov:original-en": "Hard",
  "iliad:original-en": "Medium",
  "nicomachean-ethics:original-en": "Hard",
  "the-prince:original-it": "Hard",
  "the-prince:original-en": "Medium",
  "beyond-good-and-evil:original-en": "Hard",
  "kant-groundwork:original-en": "Hard",
  "beowulf:original-en": "Hard",
  "candide:original-en": "Medium",
  "democracy-in-america:original-en": "Hard",
  "oedipus-rex:original-en": "Hard",
  "oedipus-at-colonus:original-en": "Hard",
  "antigone:original-en": "Hard",
  "genealogy-of-morals:original-en": "Hard",
  "descartes-meditations:original-en": "Hard",
  "on-liberty:original-en": "Hard",
  "utilitarianism:original-en": "Hard",
  "peloponnesian-war:original-en": "Hard",
  "aristotle-politics:original-en": "Hard",
  "leviathan:original-en": "Hard",
  "fear-and-trembling:original-da": "Hard",
  "fear-and-trembling:original-en": "Hard",
  "communist-manifesto:original-en": "Medium",
  "second-treatise:original-en": "Hard",
  "hume-enquiry:original-en": "Hard",
  "social-contract:original-en": "Hard",
  "wealth-of-nations:original-en": "Hard",
  "werther:original-en": "Medium",
  "faust-part-1:original-de": "Hard",
  "faust-part-1:original-en": "Medium",
  "oresteia:original-en": "Hard",
  "bacchae:original-en": "Hard",
  "medea:original-en": "Hard",
  "confessions:original-en": "Hard",
  "notes-from-underground:original-en": "Hard",
  "magna-carta:original-en": "Medium",
  "us-founding-documents:original-en": "Hard",
  "federalist-papers:original-en": "Hard",
  "frederick-douglass:original-en": "Easy",
  "a-little-princess:original-en": "Easy",
  "jungle-book:original-en": "Medium",
  "around-the-world-80-days:original-en": "Medium",
  "heart-of-darkness:original-en": "Hard",
  "discourse-on-inequality:original-fr": "Hard",
  "discourse-on-inequality:original-en": "Hard",
  "jekyll-and-hyde:original-en": "Medium",
  "adventures-of-sherlock-holmes:original-en": "Medium",
  "walden:original-en": "Hard",
  "vindication-rights-of-woman:original-en": "Hard",
  "comedy-of-errors:original-en": "Hard",
  "merchant-of-venice:original-en": "Hard",
  "henry-v:original-en": "Hard",
  "as-you-like-it:original-en": "Hard",
  "winters-tale:original-en": "Hard",
  "julius-caesar:original-en": "Hard",
  "twelfth-night:original-en": "Hard",
  "measure-for-measure:original-en": "Hard",
  "henry-iv-part-2:original-en": "Hard",
  "henry-iv-part-1:original-en": "Hard",
  "richard-ii:original-en": "Hard",
  "two-gentlemen-of-verona:original-en": "Hard",
  "sonnets:original-en": "Hard",
  "merry-wives-of-windsor:original-en": "Hard",
  "othello:original-en": "Hard",
  "king-lear:original-en": "Hard",
  "much-ado-about-nothing:original-en": "Hard",
  "taming-of-the-shrew:original-en": "Hard",
  "antony-and-cleopatra:original-en": "Hard",
  "richard-iii:original-en": "Hard",
  "coriolanus:original-en": "Hard",
  "cymbeline:original-en": "Hard",
  "anna-karenina:original-en": "Medium",
  "don-quixote:original-en": "Medium",
  "essays-montaigne:original-en": "Hard",
  "ivan-ilyich:original-ru": "Medium",
  "ivan-ilyich:original-en": "Medium",
  "master-and-margarita:original-ru": "Medium",
  "pinocchio:original-it": "Medium",
  // Editorial review, 30 December 2026: the human editions left unrated, in the same terms, calibrated against the
  // ratings above (Anders: every edition that is not AI-written carries a rating).
  "to-the-lighthouse:original-en": "Hard", // modernist free indirect thought, long shifting sentences (as Ulysses)
  "alice-in-wonderland:original-en": "Easy", // children's prose, short scenes; wordplay rather than hard vocabulary
  "wuthering-heights:original-en": "Medium", // nested narrators and Joseph's Yorkshire dialect (as Jane Eyre)
  "middlemarch:original-en": "Hard", // long essayistic narration, dense allusion and moral analysis
  "sense-and-sensibility:original-en": "Medium", // Regency syntax and irony (as Pride and Prejudice)
  "the-sovereign-child:original-en": "Medium", // plain contemporary prose carrying a sustained philosophical argument
  "lords-of-the-cosmos:original-en": "Medium", // popular philosophy for general readers; abstract but plainly put
  "bold-conjectures-volume-1:original-en": "Hard", // essays and interviews on quantum physics and epistemology
  "bold-conjectures-volume-2:original-en": "Hard", // technical essays (thermodynamics, philosophy of science), cited
  "the-farthest-reaches:original-en": "Medium", // contemporary essay prose on explanation and universality
  "grimms-fairy-tales:original-en": "Easy", // short folk tales, simple narrative syntax
  "arabian-nights:original-en": "Easy", // Lang's retelling for young readers, plain dialogue-led prose
  "odyssey-for-boys-and-girls:original-en": "Medium", // simple retelling in archaic "thou/ye/spake" diction throughout
  "iliad-for-boys-and-girls:original-en": "Medium", // simple retelling in archaic "thou/ye/hath" diction throughout
  "merry-adventures-of-robin-hood:original-en": "Medium", // deliberate mock-archaic English ("quoth", "marry", "thee")
  "wonder-book-and-tanglewood-tales:original-en": "Medium", // ornate 1850s sentences and a digressive frame narrator
  "beautiful-stories-from-shakespeare:original-en": "Easy", // Nesbit's plain prose retellings for children
  "wind-in-the-willows:original-en": "Medium", // rich descriptive vocabulary and lyrical passages (as The Jungle Book)
  "story-of-king-arthur-and-his-knights:original-en": "Medium", // long Malory-style archaic sentences, simple plots
  "the-secret-garden:original-en": "Easy", // Burnett's children's prose (as A Little Princess); dialect in dialogue
  "bible:bsb-en": "Medium", // contemporary translation, but the Bible's range and density (as the WEB)
  "bible:webc-en": "Medium", // the WEB with the deuterocanonical books (as the WEB)
}

// The 42 books added through Add to Tinct (`pd-…`), rated in the same terms on 16 Dec 2026
// (books/wip/added-books-new-design-20261216/content/difficulty.json; scripts/check-added-books-new-design.mjs keeps the
// two equal). Their records in R2 carry no rating, so the reader falls back to these.
const addedBooks: Record<string, EditionDifficulty> = {
  "pd-pg-779:original-en": "Hard",
  "pd-pg-135:original-en": "Medium",
  "pd-pg-64576:original-en": "Medium",
  "pd-pg-56075:original-en": "Hard",
  "pd-pg-2542:original-en": "Easy",
  "pd-pg-8209:original-en": "Hard",
  "pd-pg-2944:original-en": "Hard",
  "pd-pg-1080:original-en": "Medium",
  "pd-pg-3800:original-en": "Hard",
  "pd-pg-47935:original-en": "Medium",
  "pd-pg-9296:original-en": "Medium",
  "pd-pg-15491:original-en": "Hard",
  "pd-pg-3794:original-en": "Medium",
  "pd-pg-1257:original-en": "Medium",
  "pd-pg-1672:original-en": "Medium",
  "pd-pg-2467:original-en": "Easy",
  "pd-pg-105:original-en": "Medium",
  "pd-pg-2197:original-en": "Medium",
  "pd-pg-202:original-en": "Medium",
  "pd-pg-71865:original-en": "Hard",
  "pd-ws-en-q131705044-der9ly:original-en": "Medium",
  "pd-pg-67466:original-en": "Medium",
  "pd-pg-46:original-en": "Medium",
  "pd-pg-35:original-en": "Easy",
  "pd-pg-550:original-en": "Medium",
  "pd-pg-155:original-en": "Medium",
  "pd-pg-394:original-en": "Medium",
  "pd-pg-308:original-en": "Easy",
  "pd-pg-844:original-en": "Easy",
  "pd-pg-1952:original-en": "Easy",
  "pd-pg-32:original-en": "Easy",
  "pd-pg-97:original-en": "Medium",
  "pd-pg-100:original-en": "Hard",
  "pd-ws-en-q62656433-1vl0imw:original-en": "Hard",
  "pd-pg-2523:original-en": "Medium",
  "pd-ws-en-q30055204-12ry0ne:original-en": "Hard",
  "pd-pg-1911:original-en": "Medium",
  "pd-pg-38219:original-en": "Medium",
  "pd-ws-en-q19096385-qdgaow:original-en": "Hard",
  "pd-pg-3600:original-en": "Hard",
  "pd-ws-en-q371558-5zoa54:original-en": "Hard",
  "pd-pg-67363:original-en": "Hard"
}

/** Tinct's Modern English, in every book. */
const MODERN_ENGLISH: EditionDifficulty = 'Easy'

/**
 * An edition's reviewed rating. Tinct's own AI modernisation in another language (Moderne dansk) is written from the
 * book's Modern English and rated as it is, unless it has a review of its own (Anders, 30 Dec 2026).
 */
export function editionDifficulty(bookId: string, edition: Edition): EditionDifficulty | undefined {
  if (edition.key === 'modern-en') return MODERN_ENGLISH
  const key = bookId + ':' + edition.key
  return reviewed[key] ?? addedBooks[key] ?? (isAiEdition(edition) ? MODERN_ENGLISH : undefined)
}

/** The edition picker names Tinct's modern edition in the same words as sign-up and Settings (NEW_BOOKS_COPY). */
export function readerEditionLabel(edition: Edition): string {
  return edition.key === 'modern-en' ? NEW_BOOKS_COPY.modern.label : edition.label
}
