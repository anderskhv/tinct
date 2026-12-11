# What Tinct is missing for Adler's ten-year plan (11 December 2026)

Adler's ten-year reading plan (*Great Books of the Western World*, second edition, 1990) has 217 readings. **69 are in Tinct; 148 are not.** The 148 come from **85 authors**: 73 are public domain in the US and 12 are still in copyright.

Checked against every book in `app/src/data/bookRegistry.ts` on `main` (128 books). `Y3·7` means year 3, reading 7. Most readings are parts of books (see `plan.json` for the exact part); one edition of the whole work covers them.

## Per year

| Year | In Tinct | Missing | Of which in copyright |
|---|---|---|---|
| 1 | 15 of 21 | 6 | 1 |
| 2 | 13 of 21 | 8 | 0 |
| 3 | 6 of 21 | 15 | 1 |
| 4 | 7 of 21 | 14 | 1 |
| 5 | 5 of 23 | 18 | 3 |
| 6 | 6 of 21 | 15 | 0 |
| 7 | 6 of 21 | 15 | 2 |
| 8 | 6 of 22 | 16 | 1 |
| 9 | 3 of 24 | 21 | 2 |
| 10 | 2 of 22 | 20 | 1 |
| **All** | **69 of 217** | **148** | **12** |

## Most readings per author

These twelve authors (Freud also has three) account for 59 of the 136 public-domain readings that are missing. Adding them closes the biggest gaps in years 3 to 10.

| Author | Readings | Works needed |
|---|---|---|
| Plato | 8 | Meno, Statesman, Theaetetus, Philebus, Gorgias, Sophist, Timaeus; Laws (Book X) |
| Aristotle | 8 | Categories, On Interpretation, Physics, Metaphysics, On the Soul, Rhetoric, Parts of Animals, Generation of Animals |
| Thomas Aquinas | 8 | Summa Theologica |
| Kant | 7 | Critique of Pure Reason; Critique of Practical Reason; Critique of Judgment; The Science of Right |
| Pascal | 4 | Pensées; Provincial Letters; four scientific treatises |
| Spinoza | 4 | Ethics |
| Locke | 4 | An Essay Concerning Human Understanding; A Letter Concerning Toleration |
| William James | 4 | The Principles of Psychology |
| Plotinus | 3 | Enneads (First, Fifth, Sixth) |
| Augustine | 3 | The City of God; On Christian Doctrine |
| Descartes | 3 | Discourse on the Method; Rules for the Direction of the Mind; Geometry |
| Marx | 3 | Capital |

(59 readings.)

## Everything missing, by period


### Greek and Roman

| Author | Works | Readings | Note |
|---|---|---|---|
| Plato | Meno, Statesman, Theaetetus, Philebus, Gorgias, Sophist, Timaeus; Laws (Book X) | Y2·5, Y3·4, Y4·3, Y6·3, Y7·3, Y8·2, Y9·1, Y10·2 | 8 dialogues; Tinct has 6 others |
| Aristotle | Categories, On Interpretation, Physics, Metaphysics, On the Soul, Rhetoric, Parts of Animals, Generation of Animals | Y3·5, Y4·4, Y4·5, Y5·2, Y5·3, Y6·4, Y8·4, Y10·3 | parts only; Tinct has Ethics, Politics, Poetics |
| Aristophanes | Clouds, Lysistrata, Thesmophoriazusae, Ecclesiazusae, Plutus | Y1·2, Y8·1 | 5 plays |
| Aeschylus | Prometheus Bound | Y3·1 |  |
| Sophocles | Ajax, Electra | Y10·1 | Tinct has the three Theban plays |
| Euripides | Hippolytus, Trojan Women | (partly in Tinct) | Year 4, reading 1 is counted in Tinct, but only Medea and Bacchae are there |
| Plutarch | Lives | Y1·6 | Lycurgus, Numa, Alexander, Caesar |
| Lucretius | On the Nature of Things | Y2·9, Y10·4 |  |
| Virgil | Eclogues, Georgics | Y10·5 | Tinct has the Aeneid |
| Tacitus | Annals, Histories | Y3·8, Y6·5 |  |
| Epictetus | Discourses | Y7·6 | Tinct has the Manual |
| Plotinus | Enneads (First, Fifth, Sixth) | Y5·10, Y6·6, Y7·7 |  |

### Ancient science

| Author | Works | Readings | Note |
|---|---|---|---|
| Euclid | Elements | Y3·7 | Book I |
| Nicomachus | Introduction to Arithmetic | Y2·8 | needs translation check |
| Archimedes | Measurement of a Circle, Equilibrium of Planes, Sand-Reckoner, Floating Bodies | Y7·5 |  |
| Apollonius | On Conic Sections | Y9·16 | needs translation check |
| Hippocrates | The Oath and six short works | Y5·4 |  |
| Galen | On the Natural Faculties | Y5·5 |  |
| Ptolemy | Almagest | Y5·7 | Book I, ch. 1–8; needs translation check |

### Medieval and Renaissance

| Author | Works | Readings | Note |
|---|---|---|---|
| Thomas Aquinas | Summa Theologica | Y3·9, Y4·7, Y5·11, Y6·8, Y7·8, Y9·6, Y10·6, Y10·7 | selected questions only |
| Augustine | The City of God; On Christian Doctrine | Y6·7, Y8·5, Y9·5 | Tinct has Confessions |
| Chaucer | Troilus and Criseyde; The Canterbury Tales | Y3·10, Y10·8 |  |
| Rabelais | Gargantua and Pantagruel | Y1·10, Y7·10 |  |
| Erasmus | The Praise of Folly | Y10·19 |  |
| Calvin | Institutes of the Christian Religion | Y4·19 | Book III |

### Scientific revolution

| Author | Works | Readings | Note |
|---|---|---|---|
| Copernicus | On the Revolutions of the Heavenly Spheres | Y5·8 | needs translation check |
| Kepler | Epitome of Copernican Astronomy | Y5·9 | needs translation check |
| Gilbert | On the Loadstone | Y9·7 |  |
| Galileo | Two New Sciences | Y4·9, Y7·12 |  |
| Harvey | The Motion of the Heart and Blood; On the Generation of Animals | Y5·13, Y10·10 |  |
| Francis Bacon | Novum Organum; The Advancement of Learning | Y4·10, Y8·8 |  |
| Newton | Principia; Opticks | Y4·12, Y7·14 |  |
| Huygens | Treatise on Light | Y7·15 |  |

### Seventeenth century

| Author | Works | Readings | Note |
|---|---|---|---|
| Descartes | Discourse on the Method; Rules for the Direction of the Mind; Geometry | Y4·11, Y9·8, Y9·9 | Tinct has the Meditations |
| Pascal | Pensées; Provincial Letters; four scientific treatises | Y2·13, Y2·14, Y6·13, Y9·10 |  |
| Milton | Areopagitica; Samson Agonistes | Y2·12, Y6·12 | Tinct has Paradise Lost |
| Spinoza | Ethics | Y5·15, Y6·11, Y7·13, Y8·10 | all five parts, over four years |
| Locke | An Essay Concerning Human Understanding; A Letter Concerning Toleration | Y3·13, Y4·13, Y6·14, Y8·11 | Tinct has the Second Treatise |
| Molière | Tartuffe | Y9·19 |  |

### Eighteenth century

| Author | Works | Readings | Note |
|---|---|---|---|
| Swift | Gulliver's Travels | Y2·15 |  |
| Berkeley | The Principles of Human Knowledge | Y5·16 |  |
| Montesquieu | The Spirit of Laws | Y9·11 |  |
| Rousseau | A Discourse on Political Economy | Y8·12 | Tinct has the Social Contract and the Discourse on Inequality |
| Gibbon | The Decline and Fall of the Roman Empire | Y1·15, Y6·15 | ch. 1–5, 15–16 and the General Observations |
| Kant | Critique of Pure Reason; Critique of Practical Reason; Critique of Judgment; The Science of Right | Y3·14, Y4·15, Y5·17, Y6·16, Y7·16, Y7·17, Y10·12 | Tinct has the Groundwork |
| Boswell | The Life of Samuel Johnson | Y8·14, Y10·18 |  |
| Sterne | Tristram Shandy | Y8·18 |  |
| Fielding | Tom Jones | Y9·17 |  |
| Lavoisier | Elements of Chemistry | Y3·16 |  |

### Nineteenth century

| Author | Works | Readings | Note |
|---|---|---|---|
| Fourier | The Analytical Theory of Heat | Y9·18 |  |
| Faraday | Experimental Researches in Electricity | Y9·12 |  |
| Hegel | The Philosophy of History; The Philosophy of Right | Y6·17, Y9·13 |  |
| Mill | Representative Government | Y3·15 | Tinct has On Liberty and Utilitarianism |
| Marx | Capital | Y8·15, Y9·14, Y10·15 | Tinct has the Manifesto |
| Darwin | The Origin of Species; The Descent of Man | Y5·18, Y10·14 |  |
| William James | The Principles of Psychology | Y4·18, Y5·20, Y8·17, Y10·16 |  |
| Goethe | Faust, Part Two | Y10·13 | Tinct has Part One |
| Austen | Emma | Y9·20 |  |
| Twain | Adventures of Huckleberry Finn | Y3·19 |  |
| Ibsen | The Master Builder | Y1·20 |  |
| Veblen | The Theory of the Leisure Class | Y9·22 |  |
| Frazer | The Golden Bough | Y4·20 | selections |

### Twentieth century

| Author | Works | Readings | Note |
|---|---|---|---|
| Freud | The Origin and Development of Psychoanalysis; A General Introduction to Psychoanalysis; Civilization and Its Discontents | Y3·18, Y9·15, Y10·17 | Civilization: the 1930 Riviere translation is US public domain from 2026 |
| Poincaré | Science and Hypothesis | Y3·21 |  |
| Bergson | An Introduction to Metaphysics | Y8·20 | 1912 Hulme translation |
| Whitehead | Science and the Modern World | Y2·21 | 1925; US public domain since 2021 (the plan source still marks it in copyright) |
| Huizinga | The Waning of the Middle Ages | Y6·20, Y10·20 | 1924 English translation |
| Shaw | Saint Joan | Y6·21 | 1923 |
| Proust | Swann in Love | Y7·20 | 1922 Scott Moncrieff translation |
| Barth | The Word of God and the Word of Man | Y8·19 | 1928 Horton translation; US only |
| Kafka | The Metamorphosis | Y8·22 | needs a public-domain translation |
| Joyce | A Portrait of the Artist as a Young Man | Y9·23 | Tinct has Ulysses |
| T. S. Eliot | The Waste Land | Y10·22 | 1922 |

### In copyright

| Author | Works | Readings | Note |
|---|---|---|---|
| Schrödinger | What Is Life? | Y1·21 | 1944 |
| Lévi-Strauss | Structural Anthropology | Y3·20 | 1958 |
| Heisenberg | Physics and Philosophy | Y4·21 | 1958 |
| Dewey | Experience and Education | Y5·21 | 1938 |
| Waddington | The Nature of Life | Y5·22 | 1961 |
| Orwell | Animal Farm | Y5·23 | 1945; public domain in the UK and EU |
| Weber | Essays in Sociology | Y7·19 | 1946 Gerth and Mills translation |
| Brecht | Mother Courage and Her Children | Y7·21 | 1941 |
| G. H. Hardy | A Mathematician's Apology | Y8·21 | 1940 |
| Planck | Scientific Autobiography | Y9·21 | 1949 translation |
| Hemingway | The Short Happy Life of Francis Macomber | Y9·24 | 1936 |
| Eddington | The Expanding Universe | Y10·21 | 1933 |

## Notes

- **Copyright** is the US status as of December 2026 (works published in 1930 or earlier are public domain). It is a first pass, not legal clearance: check the edition and translation before adding anything. Several public-domain works also need a public-domain *translation* (marked "needs translation check").
- **Partly in Tinct:** Year 4, reading 1 asks for four Euripides plays; Tinct has Medea and The Bacchae, but not Hippolytus or The Trojan Women. Faust Part Two (Y10·13) is missing although Part One is in Tinct. Epictetus's Discourses (Y7·6) are missing; the Manual is in Tinct.
- **Correction:** the first mock-up counted 62 readings in Tinct. It matched against the books the live library page showed, and missed seven readings whose books are in Tinct: Montaigne (Y1·11, Y4·8), The Social Contract (Y1·14), Democracy in America (Y1·18), Discourse on Inequality (Y2·16) and War and Peace (Y5·19, Y6·18). The mock-up is re-rendered with 69.
- `missing_works.py` holds this list as data; every missing reading in `plan.json` maps to exactly one author here.
