import type { Book } from '../types'

export const ODYSSEY: Book = {
  id: 'odyssey',
  title: 'The Odyssey',
  author: 'Homer',
  description: 'The epic journey of Odysseus as he struggles to return home after the Trojan War. Monsters, gods, and the endurance of the human spirit across twenty years of wandering.',
  year: -800,
  wordCount: 130000,
  coverColor: '#1a3a5c',
  coverAccent: '#c9a45c',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Butler (Prose, 1900)',
      translator: 'Samuel Butler',
      year: 1900,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
    {
      // Optional verse translation (re-added at Anders's request, 5 Nov 2026).
      // Pope's verse paragraphs do not match Butler's prose (1,047 against
      // Butler's 1,027), so it is never paired in Compare or chosen as a default.
      key: 'verse-en',
      language: 'en',
      style: 'verse',
      label: 'Pope (Verse, 1726)',
      translator: 'Alexander Pope',
      year: 1726,
      aligned: false,
    },
  ],
}

export const ULYSSES: Book = {
  id: 'ulysses',
  title: 'Ulysses',
  author: 'James Joyce',
  description: 'One day in Dublin, June 16, 1904. Leopold Bloom wanders through the city in a modern retelling of The Odyssey — stream of consciousness, parody, and the ordinary made extraordinary.',
  year: 1922,
  wordCount: 265000,
  coverColor: '#2c1810',
  coverAccent: '#d4a843',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1922)',
      year: 1922,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const WAR_AND_PEACE: Book = {
  id: 'war-and-peace',
  title: 'War and Peace',
  author: 'Leo Tolstoy',
  description: 'The sweeping epic of Russian society during the Napoleonic Wars. Five aristocratic families navigate love, death, and the search for meaning across battlefields and ballrooms.',
  year: 1869,
  wordCount: 561695,
  coverColor: '#3c1a1a',
  coverAccent: '#c9a45c',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Maude Translation (1922)',
      translator: 'Aylmer & Louise Maude',
      year: 1922,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const BIBLE: Book = {
  id: 'bible',
  title: 'The Bible',
  author: 'Various',
  description: 'The foundational text of Western civilization. 66 books (73 in the Catholic edition) spanning creation, law, history, poetry, prophecy, gospels, and revelation — the story of God and humanity across thousands of years.',
  year: -1400,
  wordCount: 783000,
  coverColor: '#2a1a0e',
  coverAccent: '#d4a843',
  // BSB leads: it is the default for readers without their own saved Bible
  // edition. Bible editions are compared by verse, not paragraph index.
  editions: [
    {
      key: 'bsb-en',
      language: 'en',
      style: 'bsb',
      label: 'Berean Standard Bible',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'kjv-en',
      language: 'en',
      style: 'kjv',
      label: 'King James Version (1611)',
      year: 1611,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'web-en',
      language: 'en',
      style: 'web',
      label: 'World English Bible',
      year: 2000,
      aligned: true,
      hasAudio: true,
    },
    // The 73-book Catholic canon, in the Catholic order: Tobit, Judith,
    // 1-2 Maccabees, Wisdom, Sirach, Baruch and the Greek Esther and Daniel.
    // It shares the other editions' chapter numbers where it has the same
    // chapter (data/bibleEditionChapters.ts). Narration streams on demand.
    {
      key: 'webc-en',
      language: 'en',
      style: 'web',
      label: 'World English Bible, Catholic Edition',
      year: 2020,
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const GILGAMESH: Book = {
  id: 'gilgamesh',
  title: 'The Epic of Gilgamesh',
  author: 'Anonymous',
  description: 'The oldest surviving great work of literature. A king and a wild man become brothers, slay monsters, and defy the gods — then face the one enemy no mortal can defeat.',
  year: -2100,
  wordCount: 14500,
  coverColor: '#4a3728',
  coverAccent: '#c9963a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // Replaced 2026-11-18 (rights): R. Campbell Thompson, The Epic of Gilgamish: a new translation
      // from a collation of the cuneiform tablets in the British Museum rendered literally into English
      // hexameters (London: Luzac, 1928), transcribed from the page images (archive.org
      // thompson-1928-gilgamesh). Thompson died 1941. His three paragraphs of the Hittite version,
      // which he credits as translated from Friedrich (d. 1972) and Ungnad, are left out (Anders,
      // 17 Nov 2026). Modern English and Moderne Dansk are Tinct renderings of this text.
      // Package and provenance: books/wip/gilgamesh-thompson.
      label: 'Thompson (1928)',
      translator: 'R. Campbell Thompson',
      year: 1928,
      aligned: true,
      hasAudio: true,
      // Thompson's verse lines, one per text line, as printed (restored 18 Nov 2026 from the page
      // layout of the archive.org scan); the paragraphs and their words are unchanged.
      newlineVerse: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const HAMLET: Book = {
  id: 'hamlet',
  title: 'Hamlet',
  author: 'William Shakespeare',
  description: 'A prince haunted by his father\'s ghost, paralyzed by doubt, driven toward revenge. The play that invented the modern mind — and the question that never stops: to be, or not to be.',
  year: 1600,
  wordCount: 30000,
  coverColor: '#1a1a2e',
  coverAccent: '#8a7fb5',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original Text',
      aligned: true,
      hasAudio: true,
      hasVerseLines: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const MACBETH: Book = {
  id: 'macbeth',
  title: 'Macbeth',
  author: 'William Shakespeare',
  description: 'A warrior seduced by prophecy and ambition murders his king — then watches his world unravel. Shakespeare\'s darkest, fastest tragedy: blood, guilt, and the wages of unchecked power.',
  year: 1606,
  wordCount: 17000,
  coverColor: '#2a0a0a',
  coverAccent: '#b53a3a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original Text',
      aligned: true,
      hasAudio: true,
      hasVerseLines: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Repaired 1 Dec 2026: 840 paragraphs, aligned 1:1 with the English editions.
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const MIDSUMMER: Book = {
  id: 'midsummer',
  title: 'A Midsummer Night\'s Dream',
  author: 'William Shakespeare',
  description: 'Lovers lost in an enchanted forest, fairies at war, and a weaver turned into a donkey. Shakespeare\'s most magical comedy — where love is ridiculous, wonderful, and completely out of anyone\'s control.',
  year: 1595,
  wordCount: 16000,
  coverColor: '#0e2a1a',
  coverAccent: '#6abf8a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original Text',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const ROMEO_AND_JULIET: Book = {
  id: 'romeo-and-juliet',
  title: 'Romeo and Juliet',
  author: 'William Shakespeare',
  description: 'Two teenagers fall in love across a blood feud and burn through five days that end in a tomb. The original star-crossed lovers — and the play that made tragedy feel like poetry.',
  year: 1597,
  wordCount: 25000,
  coverColor: '#2e1020',
  coverAccent: '#d4667a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original Text',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const THE_TEMPEST: Book = {
  id: 'the-tempest',
  title: 'The Tempest',
  author: 'William Shakespeare',
  description: 'A sorcerer on a remote island conjures a storm to shipwreck his enemies — then chooses mercy over revenge. Shakespeare\'s farewell to the stage: magic, forgiveness, and letting go.',
  year: 1611,
  wordCount: 17000,
  coverColor: '#0e1a2e',
  coverAccent: '#5a9abf',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original Text',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const OTHELLO: Book = {
  id: 'othello',
  title: 'Othello',
  author: 'William Shakespeare',
  description: 'A Moorish general in Venice, a trusted ensign who is nothing but malice, and a wife whose only crime is being innocent. Iago whispers jealousy into Othello\'s ear until he murders the woman he loves — Shakespeare\'s most claustrophobic and racially charged tragedy.',
  year: 1603,
  wordCount: 26000,
  coverColor: '#1a0e0e',
  coverAccent: '#8a3a1f',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Shakespeare (1622)',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

// Staged Shakespeare adds.
export const KING_LEAR: Book = {
  id: 'king-lear',
  title: 'King Lear',
  author: 'William Shakespeare',
  description: 'The aging king divides his kingdom among his daughters by how loudly they will say they love him. Cordelia refuses to play; her sisters lie. By the storm scene on the heath, Lear is mad and stripped of everything. The darkest and most pitiless of the four great tragedies.',
  year: 1606,
  wordCount: 28000,
  coverColor: '#1f1015',
  coverAccent: '#a04050',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1608)', year: 1608, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const JULIUS_CAESAR: Book = {
  id: 'julius-caesar',
  title: 'Julius Caesar',
  author: 'William Shakespeare',
  description: 'Brutus and Cassius lead the conspiracy. Caesar falls at the foot of Pompey\'s statue on the Ides of March. Then Antony walks to the body, asks to speak at the funeral, and turns the crowd with three words: friends, Romans, countrymen. The play that taught the West what rhetoric can do.',
  year: 1599,
  wordCount: 21000,
  coverColor: '#1a2030',
  coverAccent: '#c0b070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: true,
    },
  ],
}

export const TWELFTH_NIGHT: Book = {
  id: 'twelfth-night',
  title: 'Twelfth Night',
  author: 'William Shakespeare',
  description: 'Viola is shipwrecked in Illyria, disguises herself as a boy, and ends up wooing Olivia for Duke Orsino — whom she falls for. Olivia falls for the disguise. Meanwhile Sir Toby and friends gull the steward Malvolio into believing his mistress loves him. Shakespeare\'s most perfectly balanced comedy.',
  year: 1601,
  wordCount: 21000,
  coverColor: '#1a2a3a',
  coverAccent: '#e0c060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const MERCHANT_OF_VENICE: Book = {
  id: 'merchant-of-venice',
  title: 'The Merchant of Venice',
  author: 'William Shakespeare',
  description: 'Antonio guarantees his friend Bassanio\'s loan from the moneylender Shylock; the bond names a pound of Antonio\'s flesh as forfeit. Bassanio woos Portia, who shows up disguised as a lawyer to argue the trial. The most morally complicated comedy in the canon, still alive in every reading.',
  year: 1596,
  wordCount: 21000,
  coverColor: '#2a1a0a',
  coverAccent: '#c89030',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1600)', year: 1600, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: true,
    },
  ],
}

export const MUCH_ADO_ABOUT_NOTHING: Book = {
  id: 'much-ado-about-nothing',
  title: 'Much Ado About Nothing',
  author: 'William Shakespeare',
  description: 'Benedick and Beatrice trade insults so sharp their friends decide it must be love, and trick them into it. Meanwhile the villain Don John engineers the slander of Hero on the night of her wedding. Shakespeare\'s wittiest comedy — and a near-tragedy folded into it.',
  year: 1599,
  wordCount: 22000,
  coverColor: '#2a1820',
  coverAccent: '#d090a0',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1600)', year: 1600, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: true,
    },
  ],
}

export const AS_YOU_LIKE_IT: Book = {
  id: 'as-you-like-it',
  title: 'As You Like It',
  author: 'William Shakespeare',
  description: 'Rosalind, exiled from her uncle\'s court, escapes to the Forest of Arden disguised as a boy and meets the man she loves, who doesn\'t recognize her. The play that gave us "All the world\'s a stage" and the model of pastoral comedy.',
  year: 1599,
  wordCount: 22000,
  coverColor: '#1a2a1a',
  coverAccent: '#a0b070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    // Repaired 1 Dec 2026: 23 scenes and 931 paragraphs, aligned 1:1 with the English editions.
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const TAMING_OF_THE_SHREW: Book = {
  id: 'taming-of-the-shrew',
  title: 'The Taming of the Shrew',
  author: 'William Shakespeare',
  description: 'Petruchio comes to Padua to wive it wealthily and meets Katharina, the unmarriageable elder daughter of Baptista. He undertakes to tame her; she is more than his match. The comedy that has divided readers for four centuries.',
  year: 1592,
  wordCount: 22000,
  coverColor: '#2a1a1a',
  coverAccent: '#d0a070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const ANTONY_AND_CLEOPATRA: Book = {
  id: 'antony-and-cleopatra',
  title: 'Antony and Cleopatra',
  author: 'William Shakespeare',
  description: 'Mark Antony, master of the eastern Roman world, loses everything to a love affair with the queen of Egypt. The most expansive of the tragedies — moving across the Mediterranean in 42 scenes — and the most adult.',
  year: 1606,
  wordCount: 27000,
  coverColor: '#1a1228',
  coverAccent: '#c89060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const RICHARD_III: Book = {
  id: 'richard-iii',
  title: 'Richard III',
  author: 'William Shakespeare',
  description: 'Now is the winter of our discontent. The hunchbacked Duke of Gloucester schemes, seduces, and murders his way to the throne of England, only to lose it at Bosworth Field — "A horse! A horse! My kingdom for a horse!" The young Shakespeare\'s breakthrough in tragic villainy.',
  year: 1593,
  wordCount: 28000,
  coverColor: '#1f0a0a',
  coverAccent: '#a85030',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1597)', year: 1597, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: true,
    },
  ],
}

export const HENRY_V: Book = {
  id: 'henry-v',
  title: 'Henry V',
  author: 'William Shakespeare',
  description: 'The young king who once caroused with Falstaff invades France, defeats five-to-one odds at Agincourt, and woos a princess in broken French. "We few, we happy few, we band of brothers" — the most-quoted speech about leadership in English.',
  year: 1599,
  wordCount: 22000,
  coverColor: '#1a2230',
  coverAccent: '#c0a060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1600)', year: 1600, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const CORIOLANUS: Book = {
  id: 'coriolanus',
  title: 'Coriolanus',
  author: 'William Shakespeare',
  description: 'The Roman general Caius Marcius, renamed Coriolanus for sacking the Volscian capital, returns to Rome a hero — and refuses to flatter the plebeians for the consulship. Banished, he joins his old enemy to march on Rome. The most political of the tragedies and the most ruthlessly proud hero in the canon.',
  year: 1608,
  wordCount: 26000,
  coverColor: '#2a1a1a',
  coverAccent: '#8a4030',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: false,
    },
  ],
}

export const WINTERS_TALE: Book = {
  id: 'winters-tale',
  title: "The Winter's Tale",
  author: 'William Shakespeare',
  description: 'King Leontes becomes convinced — without evidence — that his wife is cheating. He destroys his marriage and his family before he realizes what he\'s done. Sixteen years later, the play moves to a pastoral world, a sheep-shearing feast, and the most famous stage direction in literature: Exit, pursued by a bear.',
  year: 1611,
  wordCount: 23000,
  coverColor: '#1a2230',
  coverAccent: '#a8b8c8',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: true,
    },
  ],
}

export const COMEDY_OF_ERRORS: Book = {
  id: 'comedy-of-errors',
  title: 'The Comedy of Errors',
  author: 'William Shakespeare',
  description: 'Two sets of identical twins, separated as babies, end up in the same city on the same day, leading to ninety minutes of mistaken identity, slapstick, and a final reunion. Shakespeare\'s shortest play and the foundation of every farce written since.',
  year: 1594,
  wordCount: 16000,
  coverColor: '#2a2018',
  coverAccent: '#d0b070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const MEASURE_FOR_MEASURE: Book = {
  id: 'measure-for-measure',
  title: 'Measure for Measure',
  author: 'William Shakespeare',
  description: 'The Duke of Vienna leaves the puritanical Angelo in charge and disappears. Angelo sentences a young man to death for fornication; the man\'s sister, a novice nun, pleads with him; Angelo offers her brother\'s life for her body. The bleakest of the "problem plays" — comedy in name only.',
  year: 1604,
  wordCount: 22000,
  coverColor: '#1f1a2a',
  coverAccent: '#8a7090',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const CYMBELINE: Book = {
  id: 'cymbeline',
  title: 'Cymbeline',
  author: 'William Shakespeare',
  description: 'A late romance: King Cymbeline of Britain, his banished daughter Imogen, the villain Iachimo who bets he can seduce her, the lost princes raised in a Welsh cave. Wagers, severed heads, a poisoned drink, a Roman invasion — and a recognition scene that pulls thirty threads into one.',
  year: 1610,
  wordCount: 26000,
  coverColor: '#1a2528',
  coverAccent: '#a0c0b0',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const HENRY_IV_PART_2: Book = {
  id: 'henry-iv-part-2',
  title: 'Henry IV, Part 2',
  author: 'William Shakespeare',
  description: 'Hal\'s coronation looms. The dying king mistakes the prince\'s grief for greed and rages against him. Falstaff rides toward London to claim the favor of the new king — and gets one of the most devastating dismissals in English: I know thee not, old man.',
  year: 1598,
  wordCount: 26000,
  coverColor: '#1a1a28',
  coverAccent: '#a89060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1600)', year: 1600, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

// Four Shakespeare titles, 30 Nov 2026 (books/wip/<id>; assigned by Anders). No recorded audio.
export const HENRY_IV_PART_1: Book = {
  id: 'henry-iv-part-1',
  title: 'Henry IV, Part 1',
  author: 'William Shakespeare',
  description: 'Henry IV, Part 1 opens a year after Henry Bolingbroke took the crown from Richard II. The new king wants peace and a crusade, but his throne is shaky. The Percy family, who helped him to power, feel cheated and turn against him, led by the fiery young Hotspur. Meanwhile the king\'s own son, Prince Hal, spends his days in the taverns of Eastcheap with Sir John Falstaff, a fat, witty, cowardly and endlessly inventive old knight.',
  year: 1597,
  wordCount: 25000,
  coverColor: '#1c1a26',
  coverAccent: '#b09060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1598)', year: 1598, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const RICHARD_II: Book = {
  id: 'richard-ii',
  title: 'Richard II',
  author: 'William Shakespeare',
  description: 'Richard II tells how an anointed king lost his crown. Richard is eloquent, vain and extravagant. When his cousin Henry Bolingbroke and the Duke of Norfolk accuse each other of treason, Richard stops their trial by combat at the last moment and banishes them both. When Bolingbroke\'s father, John of Gaunt, dies, Richard seizes his lands to pay for a war in Ireland.',
  year: 1595,
  wordCount: 22000,
  coverColor: '#22191c',
  coverAccent: '#c0a060',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1597)', year: 1597, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const TWO_GENTLEMEN_OF_VERONA: Book = {
  id: 'two-gentlemen-of-verona',
  title: 'The Two Gentlemen of Verona',
  author: 'William Shakespeare',
  description: 'The Two Gentlemen of Verona is probably one of Shakespeare\'s first comedies. Valentine and Proteus are best friends. Valentine travels to Milan, where he falls in love with Silvia, the Duke\'s daughter. Proteus stays in Verona with his beloved Julia, but his father soon sends him to Milan too, and the moment he sees Silvia he forgets both his love and his friendship.',
  year: 1590,
  wordCount: 17000,
  coverColor: '#1d2620',
  coverAccent: '#b8a868',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const SONNETS: Book = {
  id: 'sonnets',
  title: 'Shakespeare\'s Sonnets',
  author: 'William Shakespeare',
  description: 'Shakespeare\'s 154 sonnets were published in 1609, though many were probably written in the 1590s. Each is a fourteen-line poem with a fixed rhyme scheme and a turn in the final couplet. Read in order, they tell a loose, mysterious story.',
  year: 1609,
  wordCount: 17800,
  coverColor: '#241a22',
  coverAccent: '#c8a070',
  editions: [
    // Each sonnet's fourteen lines end with a newline; the reader sets them as verse lines, as for Gilgamesh.
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1609)', year: 1609, aligned: true, newlineVerse: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const MERRY_WIVES_OF_WINDSOR: Book = {
  id: 'merry-wives-of-windsor',
  title: 'The Merry Wives of Windsor',
  author: 'William Shakespeare',
  description: 'Falstaff tries to seduce two respectable Windsor matrons for their money, sending each the same love letter. They compare notes and arrange the most humiliating series of punishments in the canon — including a soaking in the Thames in a laundry basket. The most farcical play and the one Queen Elizabeth supposedly demanded.',
  year: 1597,
  wordCount: 22000,
  coverColor: '#1f2820',
  coverAccent: '#c0a850',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Shakespeare (1623)', year: 1623, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const PRIDE_AND_PREJUDICE: Book = {
  id: 'pride-and-prejudice',
  title: 'Pride and Prejudice',
  author: 'Jane Austen',
  description: 'A sharp-tongued woman and a proud gentleman circle each other through balls, misunderstandings, and pride — until they don\'t. The novel that invented the romantic comedy.',
  year: 1813,
  wordCount: 122000,
  coverColor: '#2e2014',
  coverAccent: '#d4a86a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Original (1813)', year: 1813, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    // Keeps the pre-2026-09-25 paragraphing; the English editions were restructured.
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: false },
  ],
}

export const THE_ART_OF_WAR: Book = {
  id: 'the-art-of-war',
  title: 'The Art of War',
  author: 'Sun Tzu',
  description: 'Thirteen chapters on strategy, deception, and the nature of conflict — written 2,500 years ago, still the sharpest manual on how to win without fighting.',
  year: -500,
  wordCount: 13000,
  coverColor: '#2a1a0a',
  coverAccent: '#c4a035',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // Replaced 2026-10-01 (rights): Captain E. F. Calthrop, The Book of War (London: John Murray, 1908),
      // Project Gutenberg #44024. Calthrop died 1915. Modern English is a Tinct rendering of this text.
      label: 'Calthrop Translation (1908)',
      translator: 'E. F. Calthrop',
      year: 1908,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const CRIME_AND_PUNISHMENT: Book = {
  id: 'crime-and-punishment',
  title: 'Crime and Punishment',
  author: 'Fyodor Dostoevsky',
  description: 'A brilliant student commits the perfect murder — then discovers that guilt is a punishment no logic can escape. Dostoevsky\'s masterpiece of conscience, paranoia, and redemption.',
  year: 1866,
  wordCount: 211000,
  coverColor: '#1a1a1a',
  coverAccent: '#8b4513',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Garnett Translation (1914)',
      translator: 'Constance Garnett',
      year: 1914,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const THE_REPUBLIC: Book = {
  id: 'the-republic',
  title: 'The Republic',
  author: 'Plato',
  description: 'Socrates and his friends spend one long night asking the hardest question: what is justice? Along the way they build a city in words, discover the Forms, and descend into a cave. Philosophy begins here.',
  year: -375,
  wordCount: 120000,
  coverColor: '#1a2a3a',
  coverAccent: '#c9b896',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett Translation (1871)',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const MEDITATIONS: Book = {
  id: 'meditations',
  title: 'Meditations',
  author: 'Marcus Aurelius',
  description: 'A Roman emperor\'s private journal — written on campaign, never meant to be read. No self-help platitudes, just a man wrestling with duty, mortality, and how to be good when the world isn\'t.',
  year: 180,
  // The served modern-en, 45,451 words over 487 numbered sections. The
  // previous 45,000 described no served file (the Casaubon-based modern-en
  // it sat next to was 57,236).
  wordCount: 45451,
  coverColor: '#2a2018',
  coverAccent: '#9a8a6a',
  editions: [
    {
      // True as of the 2026-09-12 re-basing, and false before it: the served
      // text under this key was Meric Casaubon 1634 (412 paragraphs) while
      // this label already claimed Long. It is now George Long 1862
      // (Project Gutenberg #15877), 487 paragraphs, one per numbered section.
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Long Translation (1862)',
      translator: 'George Long',
      year: 1862,
      // Verified: 487 paragraphs in both English editions, index for index,
      // every paragraph opening on the same section number.
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const DIVINE_COMEDY: Book = {
  id: 'divine-comedy',
  title: 'The Divine Comedy',
  author: 'Dante Alighieri',
  description: 'A poet walks through Hell, climbs the mountain of Purgatory, and ascends into Paradise — guided first by reason, then by love. The journey that mapped the afterlife and invented Italian literature.',
  year: 1320,
  wordCount: 110000,
  coverColor: '#1a0a0a',
  coverAccent: '#d4a030',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Longfellow Translation (1867)',
      translator: 'Henry Wadsworth Longfellow',
      year: 1867,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const JANE_EYRE: Book = {
  id: 'jane-eyre',
  title: 'Jane Eyre',
  author: 'Charlotte Brontë',
  description: 'An orphan with a fierce will and a quiet voice fights her way from cruelty to independence — then falls in love with a man hiding a terrible secret. "Reader, I married him."',
  year: 1847,
  wordCount: 188000,
  coverColor: '#2a1a2a',
  coverAccent: '#b87aa0',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1847)',
      year: 1847,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Reviewed Danish replacement matches the current English paragraphing (2026-10-24).
      aligned: false,
    },
  ],
}

export const THE_AENEID: Book = {
  id: 'the-aeneid',
  title: 'The Aeneid',
  author: 'Virgil',
  description: 'A Trojan prince flees the ruins of his city, wanders the Mediterranean for seven years, and fights to found a new homeland in Italy. The epic that gave Rome its origin story — and Latin literature its masterpiece.',
  year: -19,
  wordCount: 110000,
  coverColor: '#1a1a0a',
  coverAccent: '#c4a035',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Dryden Translation (1697)',
      translator: 'John Dryden',
      year: 1697,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const PARADISE_LOST: Book = {
  id: 'paradise-lost',
  title: 'Paradise Lost',
  author: 'John Milton',
  description: 'Satan rebels against Heaven, corrupts humanity, and loses everything — but never stops talking. Milton\'s blind epic of free will, disobedience, and the cost of knowledge.',
  year: 1667,
  wordCount: 80000,
  coverColor: '#0a0a1a',
  coverAccent: '#a0a0d4',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1674)',
      year: 1674,
      aligned: true,
      hasAudio: true,
      // Milton's blank verse keeps its lines (Anders, 30 Nov 2026): each line already ends with a newline in the text.
      newlineVerse: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const FRANKENSTEIN: Book = {
  id: 'frankenstein',
  title: 'Frankenstein',
  author: 'Mary Shelley',
  description: 'A young scientist creates life from dead flesh — then abandons it. The creature, articulate and desperate, wants only to be loved. The novel that invented science fiction and never lets you decide who the real monster is.',
  year: 1818,
  wordCount: 75000,
  coverColor: '#0a1a0a',
  coverAccent: '#6ab56a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1831)',
      year: 1831,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const THE_MANUAL: Book = {
  id: 'the-manual',
  title: 'The Manual',
  author: 'Epictetus',
  description: 'The essential handbook of Stoic philosophy. In 52 short sections, Epictetus sets out the single most important idea in Stoicism: distinguish what is in your power from what is not, and concern yourself only with the former.',
  year: 125,
  wordCount: 10000,
  coverColor: '#2c2c1e',
  coverAccent: '#c8b87a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Long (1877)',
      translator: 'George Long',
      year: 1877,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const CONFESSIONS: Book = {
  id: 'confessions',
  title: 'Confessions',
  author: 'Augustine',
  description: 'The first great spiritual autobiography. Augustine traces his journey from youthful sin through Manichaean philosophy to Christian conversion — wrestling with desire, will, and the nature of God across thirteen searingly honest books.',
  year: 397,
  wordCount: 100000,
  coverColor: '#3a2a1a',
  coverAccent: '#c8a060',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Pusey (1838)',
      translator: 'Edward Bouverie Pusey',
      year: 1838,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const IMITATION_OF_CHRIST: Book = {
  id: 'imitation-of-christ',
  title: 'The Imitation of Christ',
  author: 'Thomas à Kempis',
  description: 'The most widely read Christian devotional work after the Bible. In 114 short chapters, Thomas à Kempis counsels the reader toward humility, inner peace, and the practice of following Christ in daily life.',
  year: 1418,
  wordCount: 60000,
  coverColor: '#2a2a3a',
  coverAccent: '#a0a0c8',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Benham (1886)',
      year: 1886,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

// ENCHIRIDION removed 2026-04-27. The registry slot was labeled
// "Augustine's Enchiridion" but the actual content was Epictetus's
// Enchiridion (= same book as the-manual, different translation).
// Sourcing pipeline used Gutenberg #9231 for the Augustine raw text,
// but PG#9231 is actually "Earth's Holocaust" by Hawthorne — the wrong
// ID. The Augustine attempt failed silently; Epictetus content ended
// up in the slot. To re-add Augustine's real Enchiridion, source from
// the correct Gutenberg ID (NOT 9231) and validate the Title:/Author:
// headers match before generating editions.

export const JERUSALEM: Book = {
  id: 'jerusalem',
  title: 'Jerusalem',
  author: 'Selma Lagerlöf',
  description: 'A Swedish farming community is torn apart when a charismatic preacher leads half its people on a pilgrimage to the Holy Land. Lagerlöf\'s Nobel Prize-winning novel of faith, land, and the cost of conviction.',
  year: 1901,
  wordCount: 90000,
  coverColor: '#4a3a2a',
  coverAccent: '#c8b878',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Howard (1915)',
      translator: 'Velma Swanston Howard',
      year: 1915,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Repaired 1 Dec 2026: 17 chapters and 1,782 paragraphs, aligned 1:1 with the English editions.
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const APOLOGY: Book = {
  id: 'apology',
  title: 'Apology',
  author: 'Plato',
  description: 'Socrates stands trial for his life in Athens. Accused of corrupting the youth and denying the gods, he mounts a fearless defense — not of himself, but of the examined life.',
  year: -399,
  wordCount: 14000,
  coverColor: '#3a2f2f',
  coverAccent: '#c4a35a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett (1871)',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const SYMPOSIUM: Book = {
  id: 'symposium',
  title: 'Symposium',
  author: 'Plato',
  description: 'At a dinner party in Athens, seven men take turns praising Love. From Aristophanes\' comic myth of split souls to Socrates\' account of Diotima\'s ladder of beauty — the Western world\'s founding text on love and desire.',
  year: -385,
  wordCount: 23000,
  coverColor: '#4a2040',
  coverAccent: '#d4a0b0',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // PG #1600 does not say which Jowett edition (1871, 1875 or 1892) it reproduces.
      label: 'Jowett',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: false,
      hasAudio: true,
    },
  ],
}

export const PHAEDO: Book = {
  id: 'phaedo',
  title: 'Phaedo',
  author: 'Plato',
  description: 'The last hours of Socrates. In prison awaiting execution, he argues for the immortality of the soul — not from fear, but from philosophical conviction. His friends weep; he drinks the hemlock calmly.',
  year: -385,
  wordCount: 40000,
  coverColor: '#1e2a3a',
  coverAccent: '#8ab4d4',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett (1871)',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const POETICS: Book = {
  id: 'poetics',
  title: 'Poetics',
  author: 'Aristotle',
  description: 'The earliest surviving work of dramatic theory in Western literature. Aristotle defines tragedy, dissects plot and character, and explains why a story moves us — laying the foundation that every subsequent theory of drama, fiction, and storytelling has built on.',
  year: -335,
  wordCount: 18000,
  coverColor: '#1e2516',
  coverAccent: '#a8b078',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Butcher (1895)',
      translator: 'S. H. Butcher',
      year: 1895,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const CRITO: Book = {
  id: 'crito',
  title: 'Crito',
  author: 'Plato',
  description: 'Socrates is in prison awaiting execution. His friend Crito comes at dawn with an escape plan. Socrates refuses — and walks Crito through the argument: justice matters more than life, and a citizen has a contract with the laws of his city. The shortest, most direct of Plato\'s prison dialogues.',
  year: -399,
  wordCount: 7500,
  coverColor: '#1f2a3a',
  coverAccent: '#7aa8c4',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett (1871)',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const PHAEDRUS: Book = {
  id: 'phaedrus',
  title: 'Phaedrus',
  author: 'Plato',
  description: 'Socrates and Phaedrus walk outside Athens to a plane tree by the Ilissus, where Phaedrus reads a speech by Lysias arguing that the non-lover should be preferred to the lover. Socrates answers with two speeches of his own — and the second, the great Palinode, unfolds the soul as a winged charioteer, the immortality of the soul, and divine madness as the source of every great good. The dialogue closes with the famous critique of writing: the myth of Theuth and Thamus, and Socrates\' warning that the written word is a reminder, not a teacher.',
  year: -370,
  wordCount: 22000,
  coverColor: '#2a3a4a',
  coverAccent: '#c4d0a8',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett (1871)',
      translator: 'Benjamin Jowett',
      year: 1871,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const MOBY_DICK: Book = {
  id: 'moby-dick',
  title: 'Moby Dick',
  author: 'Herman Melville',
  description: 'Call me Ishmael. A young sailor boards the whaling ship Pequod, captained by the monomaniac Ahab, who will hunt the great white whale to the ends of the earth — and beyond reason.',
  year: 1851,
  wordCount: 210000,
  coverColor: '#1a2a3e',
  coverAccent: '#a8c8d8',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1851)',
      year: 1851,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const GREAT_EXPECTATIONS: Book = {
  id: 'great-expectations',
  title: 'Great Expectations',
  author: 'Charles Dickens',
  description: 'Pip, an orphan in the Kent marshes, receives a mysterious fortune that transforms his life. But his great expectations carry a price — and the truth about his benefactor will shatter everything he believes.',
  year: 1861,
  wordCount: 185000,
  coverColor: '#3a2a1a',
  coverAccent: '#d4b896',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1861)',
      year: 1861,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const THE_HISTORIES: Book = {
  id: 'the-histories',
  title: 'The Histories',
  author: 'Herodotus',
  description: 'The first great work of history in the Western world. Herodotus travels the ancient world — Egypt, Persia, Scythia, Greece — recording customs, wars, and wonders, building toward the epic clash between Greece and Persia.',
  year: -440,
  wordCount: 280000,
  coverColor: '#4a3a2a',
  coverAccent: '#c8a860',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Macaulay (1890)',
      translator: 'George Campbell Macaulay',
      year: 1890,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const NIELS_LYHNE: Book = {
  id: 'niels-lyhne',
  title: 'Niels Lyhne',
  author: 'J.P. Jacobsen',
  description: 'A young Danish dreamer searches for meaning through art, love, and atheism in nineteenth-century Denmark. Jacobsen\'s masterpiece — the novel Rilke called "the most important book in the world."',
  year: 1880,
  wordCount: 65000,
  coverColor: '#2a3a2e',
  coverAccent: '#a8b89a',
  editions: [
    {
      key: 'original-da',
      language: 'da',
      style: 'original',
      label: 'Original (1880)',
      year: 1880,
      // Danish paragraphing (1,159) differs from the English editions (912).
      aligned: false,
    },
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Larsen (1919)',
      translator: 'Hanna Astrup Larsen',
      year: 1919,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Danish paragraphing (1,159) differs from the English editions (912).
      aligned: false,
    },
  ],
}

export const THE_AWAKENING: Book = {
  id: 'the-awakening',
  title: 'The Awakening',
  author: 'Kate Chopin',
  description: 'A young mother on a Louisiana island begins to feel the pull of the sea — and of a life entirely her own. Chopin\'s 1899 novel scandalized its readers and was forgotten for decades. It is now recognized as one of the first great feminist novels in American literature.',
  year: 1899,
  wordCount: 49000,
  coverColor: '#0d2233',
  coverAccent: '#6aabcc',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1899)',
      year: 1899,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const BROTHERS_KARAMAZOV: Book = {
  id: 'brothers-karamazov',
  title: 'The Brothers Karamazov',
  author: 'Fyodor Dostoevsky',
  description: 'Dostoevsky\'s final novel: three brothers and their father, a murder, a trial, and the deepest questions of faith, doubt, and human freedom. Includes the legendary parable "The Grand Inquisitor."',
  year: 1880,
  wordCount: 360000,
  coverColor: '#5a1a1a',
  coverAccent: '#d4a843',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Garnett (1912)',
      translator: 'Constance Garnett',
      year: 1912,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const NOTES_FROM_UNDERGROUND: Book = {
  id: 'notes-from-underground',
  title: 'Notes from Underground',
  author: 'Fyodor Dostoevsky',
  description: 'The first existentialist novel: a feverish monologue from a self-aware, spiteful man who has retreated from society to attack the rationalist faith of his age. Dostoevsky\'s declaration of war on "the Crystal Palace" and the seed of every novel he wrote afterward.',
  year: 1864,
  wordCount: 45000,
  coverColor: '#1a1a1a',
  coverAccent: '#9c3a3a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Garnett (1918)',
      translator: 'Constance Garnett',
      year: 1918,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const ILIAD: Book = {
  id: 'iliad',
  title: 'The Iliad',
  author: 'Homer',
  description: 'The wrath of Achilles and the final weeks of the Trojan War. Homer\'s first epic — rage, fate, gods at war with men, and the funeral of Hector.',
  year: -750,
  wordCount: 150000,
  coverColor: '#3a1a1a',
  coverAccent: '#c9a04a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Butler (1898)',
      translator: 'Samuel Butler',
      year: 1898,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const NICOMACHEAN_ETHICS: Book = {
  id: 'nicomachean-ethics',
  title: 'Nicomachean Ethics',
  author: 'Aristotle',
  description: 'The foundational work of virtue ethics. Aristotle asks what the good life is for a human being, and answers: flourishing (eudaimonia), achieved through practical wisdom, moral virtue, and contemplation. The golden mean, friendship, justice, and the nature of happiness — the vocabulary ethics has used ever since.',
  year: -350,
  wordCount: 92000,
  coverColor: '#2a2a1a',
  coverAccent: '#b89a4a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Chase (1847) / Ross tradition',
      translator: 'D.P. Chase',
      year: 1847,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const ORESTEIA: Book = {
  id: 'oresteia',
  title: 'The Oresteia',
  author: 'Aeschylus',
  description: 'The only surviving Greek trilogy. A king returns from Troy and is murdered by his wife. Their son returns to avenge him by killing his mother. The Furies pursue him until Athena establishes the first court of law and acquits him. Aeschylus traces the birth of justice itself out of the cycle of blood revenge.',
  year: -458,
  wordCount: 34000,
  coverColor: '#2a0a1a',
  coverAccent: '#a04040',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Morshead (1881)',
      translator: 'E. D. A. Morshead',
      year: 1881,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const BACCHAE: Book = {
  id: 'bacchae',
  title: 'The Bacchae',
  author: 'Euripides',
  description: 'Dionysus comes to Thebes in disguise, demanding that the city worship him. King Pentheus refuses. The god drives the women of Thebes into ecstatic frenzy on Mount Cithaeron, and Pentheus, fatally curious, goes up to spy. His own mother, in the grip of the god, tears him apart with her bare hands. Euripides\' last play and the most disturbing in the Greek tragic canon.',
  year: -405,
  wordCount: 13500,
  coverColor: '#1a0e2a',
  coverAccent: '#9a4ac0',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // Replaced 2026-10-01 (rights): Arthur S. Way, The Tragedies of Euripides in English Verse, vol. 3
      // (Macmillan, 1898), text from the Wikisource transcription (CC BY-SA 4.0, Wikisource contributors).
      // Way died 1930. Modern English is a Tinct rendering of this text, shared under the same licence.
      label: 'Way (1898)',
      translator: 'Arthur S. Way',
      year: 1898,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const MEDEA: Book = {
  id: 'medea',
  title: 'Medea',
  author: 'Euripides',
  description: 'Medea has given up everything for Jason — her father, her country, her brother — and now he is leaving her for a princess of Corinth. Her revenge will be calibrated to destroy what he loves most. The play that gave us a heroine more terrifying than any villain.',
  year: -431,
  wordCount: 11000,
  coverColor: '#2a1a0a',
  coverAccent: '#c96a4a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // Replaced 2026-10-01 (rights): Arthur S. Way, The Tragedies of Euripides in English Verse, vol. 1
      // (Macmillan, 1894), text from the Wikisource transcription (CC BY-SA 4.0, Wikisource contributors).
      // Way died 1930. Modern English is a Tinct rendering of this text, shared under the same licence.
      label: 'Way (1894)',
      translator: 'Arthur S. Way',
      year: 1894,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const COMMUNIST_MANIFESTO: Book = {
  id: 'communist-manifesto',
  title: 'The Communist Manifesto',
  author: 'Karl Marx & Friedrich Engels',
  description: 'Twelve thousand words written in 1848 that changed the political vocabulary of the next century. The bourgeoisie has dissolved every old certainty into the cash nexus; the proletariat will dissolve the bourgeoisie. Class struggle, world history, and the call that ends the book: workers of all countries, unite.',
  year: 1848,
  wordCount: 12000,
  coverColor: '#3a0a0a',
  coverAccent: '#c93a3a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Moore (1888)',
      translator: 'Samuel Moore (edited by Engels)',
      year: 1888,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
      {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
],
}

export const SECOND_TREATISE: Book = {
  id: 'second-treatise',
  title: 'Second Treatise of Government',
  author: 'John Locke',
  description: 'The book Mill is responding to. Locke argues that government exists to protect the natural rights of its citizens — life, liberty, property — and that when it ceases to do so, the people may dissolve it. The blueprint for the American revolution and the entire liberal tradition that followed.',
  year: 1689,
  wordCount: 70000,
  coverColor: '#2a3a2a',
  coverAccent: '#a0c0a0',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1689)',
      year: 1689,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const SOCIAL_CONTRACT: Book = {
  id: 'social-contract',
  title: 'The Social Contract',
  author: 'Jean-Jacques Rousseau',
  description: 'Man is born free, and everywhere he is in chains. Rousseau\'s short, dense argument for the only legitimate form of authority: a contract among equals, governed by the general will. The book the French Revolution thought it was reading.',
  year: 1762,
  wordCount: 50000,
  coverColor: '#1a2a3a',
  coverAccent: '#c0a060',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Cole (1913)',
      translator: 'G. D. H. Cole',
      year: 1913,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const FAUST_PART_1: Book = {
  id: 'faust-part-1',
  title: 'Faust, Part One',
  author: 'Johann Wolfgang von Goethe',
  description: 'The scholar who has mastered every science still finds himself unable to live, makes a pact with Mephistopheles, and is led through pleasure, Walpurgis-Night, and the destruction of Gretchen. The defining work of German literature — and the play that taught the modern world how to talk about ambition, knowledge, and damnation.',
  year: 1808,
  wordCount: 30000,
  coverColor: '#1a0e1a',
  coverAccent: '#c93a3a',
  editions: [
    {
      key: 'original-de',
      language: 'de',
      style: 'original',
      label: 'Goethe (1808)',
      year: 1808,
      // Verse set line by line: 1,095 paragraphs against the English editions' 1,060.
      aligned: false,
    },
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Bayard Taylor (1870)',
      translator: 'Bayard Taylor',
      year: 1870,
      // Same 28 chapters and 1,060 paragraphs as Modern English (Taylor, PG 14591).
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Repaired 1 Dec 2026: rebuilt on the Taylor-based Modern English, 28 chapters and 1,060 paragraphs.
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const FEAR_AND_TREMBLING: Book = {
  id: 'fear-and-trembling',
  title: 'Fear and Trembling',
  author: 'Søren Kierkegaard',
  description: 'A short, savage book about Abraham — the father of faith — who is told by God to murder his son. Kierkegaard, writing under the name Johannes de silentio, refuses every comfortable Hegelian explanation and forces the reader to feel what faith actually demands. The "knight of faith" and the "teleological suspension of the ethical" begin here.',
  year: 1843,
  wordCount: 43700,
  coverColor: '#1a1a24',
  coverAccent: '#a08a4a',
  editions: [
    {
      key: 'original-da',
      language: 'da',
      style: 'original',
      label: 'Original (1843)',
      year: 1843,
      aligned: true,
    },
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (English)',
      // Machine translation on the earlier 232-paragraph structure; the accepted
      // text has 184 printed paragraphs. Never a default (editionDefaults).
      aligned: false,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Tinct Modern English — translated from Danish',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      // Repaired 1 Dec 2026: the accepted 184 paragraphs, aligned 1:1 with Modern English and the 1843 original.
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const PELOPONNESIAN_WAR: Book = {
  id: 'peloponnesian-war',
  title: 'History of the Peloponnesian War',
  author: 'Thucydides',
  description: 'The first great work of political history. Thucydides reports the twenty-seven-year war between Athens and Sparta as he saw it — speeches, plagues, betrayals, and the slow corruption of every virtue under the pressure of war. Pericles\' Funeral Oration, the Plague of Athens, the Melian Dialogue, the Sicilian Expedition: the foundations of how the West thinks about power.',
  year: -400,
  wordCount: 150000,
  coverColor: '#1a2a3a',
  coverAccent: '#9a6a4a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Crawley (1874)',
      translator: 'Richard Crawley',
      year: 1874,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const ARISTOTLE_POLITICS: Book = {
  id: 'aristotle-politics',
  title: 'Politics',
  author: 'Aristotle',
  description: 'The founding text of political science. Aristotle surveys constitutions, citizenship, justice, revolution, and the best possible state — drawing on 158 real constitutions to ask what arrangement of power serves human flourishing. Still the sharpest framework for thinking about democracy, oligarchy, tyranny, and why states rise and fall.',
  year: -335,
  wordCount: 90000,
  coverColor: '#2a1a2a',
  coverAccent: '#8a6a9a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Jowett (1885)',
      translator: 'Benjamin Jowett',
      year: 1885,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const THE_PRINCE: Book = {
  id: 'the-prince',
  title: 'The Prince',
  author: 'Niccolò Machiavelli',
  description: 'The coldest clear-eyed book about power ever written. Machiavelli, exiled from Florence, drafted a manual for the ruler who would unify Italy — and in the process invented modern political realism. Fortune, virtù, the fox and the lion, and whether it is better to be loved or feared.',
  year: 1532,
  wordCount: 32000,
  coverColor: '#3a2018',
  coverAccent: '#b8804a',
  editions: [
    {
      key: 'original-it',
      language: 'it',
      style: 'original',
      label: 'Il Principe (1532)',
      year: 1532,
      aligned: false,
    },
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Marriott (1908)',
      translator: 'W.K. Marriott',
      year: 1908,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const CANDIDE: Book = {
  id: 'candide',
  title: 'Candide',
  author: 'Voltaire',
  description: 'Voltaire\'s attack on Leibnizian optimism. A young man is tutored in the belief that this is "the best of all possible worlds" — then the world systematically dismantles that belief through earthquake, war, plague, Inquisition, and the slave trade. Ends with the most famous closing line in the Enlightenment: "we must cultivate our garden."',
  year: 1759,
  wordCount: 32000,
  coverColor: '#8b2c1e',
  coverAccent: '#d4a574',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Fleming (1901)',
      translator: 'William F. Fleming',
      year: 1901,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const BEOWULF: Book = {
  id: 'beowulf',
  title: 'Beowulf',
  author: 'Anonymous',
  description: 'The oldest surviving epic in English. A Geatish warrior crosses the sea to fight three monsters across a lifetime — Grendel, Grendel\'s mother, and a dragon — in a poem about courage, kingship, and the long defeat that all heroes face.',
  year: 1000,
  wordCount: 24000,
  coverColor: '#1a2332',
  coverAccent: '#a89060',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Hall (1892)',
      translator: 'J. Lesslie Hall',
      year: 1892,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const BEYOND_GOOD_AND_EVIL: Book = {
  id: 'beyond-good-and-evil',
  title: 'Beyond Good and Evil',
  author: 'Friedrich Nietzsche',
  description: 'Nietzsche at his most corrosive and most exhilarating. A frontal attack on the dogmas of philosophers, the pieties of Christianity, and the democratic instinct — and a sketch of the "free spirit" who would live beyond the old moral categories. Master-morality, slave-morality, the will to power, and the question: what is noble?',
  year: 1886,
  wordCount: 63000,
  coverColor: '#1a1a1a',
  coverAccent: '#8b5a3c',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Zimmern (1907)',
      translator: 'Helen Zimmern',
      year: 1907,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const GENEALOGY_OF_MORALS: Book = {
  id: 'genealogy-of-morals',
  title: 'On the Genealogy of Morals',
  author: 'Friedrich Nietzsche',
  description: 'Three essays asking where our moral concepts actually came from. Nietzsche traces "good," "evil," "guilt," and "bad conscience" back through Greek aristocratic codes, Christian inversion, and the priestly imagination — and finds, beneath every moral judgment, a will to power.',
  year: 1887,
  wordCount: 60000,
  coverColor: '#1a1a1a',
  coverAccent: '#9a4a4a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Samuel (1913)',
      translator: 'Horace B. Samuel',
      year: 1913,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
      {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
],
}

export const DESCARTES_MEDITATIONS: Book = {
  id: 'descartes-meditations',
  title: 'Meditations on First Philosophy',
  author: 'René Descartes',
  description: 'Six meditations in which Descartes resolves to doubt everything he can — and from the wreckage retrieves one indubitable point: the thinking self. From this single foothold he reconstructs God, the world, and the foundations of modern philosophy.',
  year: 1641,
  wordCount: 30000,
  coverColor: '#0e2030',
  coverAccent: '#c4a85f',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Veitch (1901)',
      translator: 'John Veitch',
      year: 1901,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
      {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
],
}

export const ON_LIBERTY: Book = {
  id: 'on-liberty',
  title: 'On Liberty',
  author: 'John Stuart Mill',
  description: 'Mill\'s defense of the individual against the social tyranny he saw rising in democratic societies. The "harm principle," the marketplace of ideas, and the case for eccentricity as a public good — the founding text of modern liberal thought.',
  year: 1859,
  wordCount: 35000,
  coverColor: '#2a2a3a',
  coverAccent: '#c0c4d0',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1859)',
      year: 1859,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
      {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
],
}

export const UTILITARIANISM: Book = {
  id: 'utilitarianism',
  title: 'Utilitarianism',
  author: 'John Stuart Mill',
  description: 'Mill\'s defense of the greatest-happiness principle against its critics. Pleasures differ in kind, not just amount; better to be Socrates dissatisfied than a fool satisfied. Where On Liberty drew the political line, Utilitarianism supplies the moral standard behind it.',
  year: 1861,
  wordCount: 30000,
  coverColor: '#3a2a1f',
  coverAccent: '#d4b078',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Mill (1863)',
      year: 1863,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const OEDIPUS_REX: Book = {
  id: 'oedipus-rex',
  title: 'Oedipus Rex',
  author: 'Sophocles',
  description: 'The king who solved the riddle of the Sphinx saves his city from plague — by discovering that the polluter is himself. Sophocles\' archetypal tragedy of fate, knowledge, and the will to see what the gods have forbidden.',
  year: -429,
  wordCount: 17000,
  coverColor: '#2a1a12',
  coverAccent: '#c9a04a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Storr (1912)',
      translator: 'Francis Storr',
      year: 1912,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const OEDIPUS_AT_COLONUS: Book = {
  id: 'oedipus-at-colonus',
  title: 'Oedipus at Colonus',
  author: 'Sophocles',
  description: 'Old, blind, and exiled, Oedipus arrives at a grove outside Athens seeking the death the gods have prepared for him. Sophocles\' final play, written at ninety, is a meditation on suffering, reconciliation, and the hero\'s strange blessing on the land that receives him.',
  year: -406,
  wordCount: 19000,
  coverColor: '#1e2a3a',
  coverAccent: '#a08456',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Storr (1912)',
      translator: 'Francis Storr',
      year: 1912,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const ANTIGONE: Book = {
  id: 'antigone',
  title: 'Antigone',
  author: 'Sophocles',
  description: 'Two brothers have killed each other fighting for Thebes; the new ruler forbids burial to the one who attacked the city. Antigone, sister to both, buries him anyway. Sophocles\' starkest confrontation between the unwritten laws of the gods and the public law of the state.',
  year: -441,
  wordCount: 14000,
  coverColor: '#3a1a1a',
  coverAccent: '#c9a068',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Storr (1912)',
      translator: 'Francis Storr',
      year: 1912,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const DEMOCRACY_IN_AMERICA: Book = {
  id: 'democracy-in-america',
  title: 'Democracy in America',
  author: 'Alexis de Tocqueville',
  description: 'A young French aristocrat travels the United States in 1831 and returns with the first, and still the most penetrating, analysis of democratic life — its equality, its restlessness, its softness, and the strange new tyranny of the majority.',
  year: 1835,
  wordCount: 250000,
  coverColor: '#1f3a5f',
  coverAccent: '#c9a04a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Reeve / Bowen (1862)',
      translator: 'Henry Reeve, revised by Francis Bowen',
      year: 1862,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const MAGNA_CARTA: Book = {
  id: 'magna-carta',
  title: 'Magna Carta',
  author: 'Anonymous (sealed by King John)',
  altTitles: ['The Great Charter', 'Magna Carta Libertatum'],
  description: 'The Great Charter of 1215 — the document that bound a king to law, sealed at Runnymede after the barons rose against royal absolutism. Its iconic Clause 39 ("No freeman shall be taken…") is the seed of due process, habeas corpus, and the rule of law in the English-speaking world.',
  year: 1215,
  wordCount: 5000,
  coverColor: '#3a2d1f',
  coverAccent: '#a87838',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      // Replaced 2026-10-01 (rights): W. S. McKechnie, Magna Carta: A Commentary on the Great Charter of
      // King John, 2nd ed. (Glasgow: MacLehose, 1914), English charter text as published by Liberty Fund
      // (Online Library of Liberty). McKechnie died 1930. Modern English is a Tinct rendering of this text.
      label: 'McKechnie (1914)',
      translator: 'William Sharp McKechnie',
      year: 1914,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const US_FOUNDING_DOCUMENTS: Book = {
  id: 'us-founding-documents',
  title: 'The US Founding Documents',
  author: 'Various (Jefferson, Madison, et al.)',
  altTitles: ['Declaration of Independence', 'Constitution of the United States', 'Bill of Rights'],
  description: 'The four texts that built the American Republic: the Declaration of Independence (1776), the Constitution (1787), the Bill of Rights (1791), and every Amendment since. Together they define how a continental democracy was imagined, codified, and then expanded to include those it once excluded.',
  year: 1776,
  wordCount: 22000,
  coverColor: '#1f2a3a',
  coverAccent: '#c0432a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1776–1992)',
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const FEDERALIST_PAPERS: Book = {
  id: 'federalist-papers',
  title: 'The Federalist Papers',
  author: 'Hamilton, Madison, Jay (as "Publius")',
  description: 'Eighty-five newspaper essays written by Hamilton, Madison, and Jay in 1787-88 to defend the proposed Constitution. The most influential work of political theory in American history — including Madison\'s celebrated "factions" paper (No. 10), the "if men were angels" argument for checks and balances (No. 51), and Hamilton\'s case for judicial review (No. 78).',
  year: 1788,
  wordCount: 175000,
  coverColor: '#2a1f3a',
  coverAccent: '#d4a843',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1788)',
      year: 1788,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const A_LITTLE_PRINCESS: Book = {
  id: 'a-little-princess',
  title: 'A Little Princess',
  author: 'Frances Hodgson Burnett',
  description: 'Sara Crewe, the doted-on daughter of an English captain in India, is placed at Miss Minchin\'s Select Seminary in London. On her eleventh birthday her father dies and his fortune collapses; she is moved to a freezing attic and worked as an unpaid drudge. The book is the story of what survives in a person when status, money, and protection are stripped away in a single afternoon — and of the man who has been searching London for her, living next door.',
  year: 1905,
  wordCount: 66000,
  coverColor: '#3d2a3a',
  coverAccent: '#d4a872',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Original (1905)',
      year: 1905,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
    },
  ],
}

export const THE_JUNGLE_BOOK: Book = {
  id: 'jungle-book',
  title: 'The Jungle Book',
  author: 'Rudyard Kipling',
  description: 'Seven stories from the Indian jungle — Mowgli raised by wolves, Rikki-Tikki-Tavi the mongoose, the White Seal, Toomai of the Elephants. Kipling\'s masterpiece of animal fable and moral adventure, which invented the modern coming-of-age story and shaped how the world imagines the wild.',
  year: 1894,
  wordCount: 55000,
  coverColor: '#1a2a0e',
  coverAccent: '#6b8f3a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Kipling (1894)',
      year: 1894,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
    },
  ],
}

export const AROUND_THE_WORLD_IN_80_DAYS: Book = {
  id: 'around-the-world-80-days',
  title: 'Around the World in Eighty Days',
  author: 'Jules Verne',
  description: 'Phileas Fogg, the most precise man in London, bets his fortune that he can circle the globe in eighty days. From London to Bombay to Yokohama to New York — a race against time, a detective on his heels, and a rescue along the way. Verne\'s great comedy of English phlegm against the chaos of the world.',
  year: 1872,
  wordCount: 65000,
  coverColor: '#0e1a2a',
  coverAccent: '#3a6b8f',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'George Towle (1873)',
      translator: 'George Towle',
      year: 1873,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
    },
  ],
}

export const WALDEN: Book = {
  id: 'walden',
  title: 'Walden',
  author: 'Henry David Thoreau',
  description: 'In 1845 Thoreau built a cabin by Walden Pond and stayed two years to find out what living actually required. Walden is the result: a season-by-season report on solitude, work, food, sound, neighbors, and the price of a life. The founding text of American simplicity, written with a sharper edge than its reputation suggests.',
  year: 1854,
  wordCount: 115000,
  coverColor: '#1b2a1f',
  coverAccent: '#7a8c5a',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Thoreau (1854)',
      year: 1854,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const HEART_OF_DARKNESS: Book = {
  id: 'heart-of-darkness',
  title: 'Heart of Darkness',
  author: 'Joseph Conrad',
  description: 'Marlow sits on a yawl on the Thames and tells the story of his journey up the Congo River to retrieve a company agent named Kurtz who has gone deep into the interior and stopped sending word. The hundred-page novella that founded modern fiction — and the work the colonial project never recovered from.',
  year: 1899,
  wordCount: 38000,
  coverColor: '#1a1410',
  coverAccent: '#8a6035',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Conrad (1899)',
      year: 1899,
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: false,
    },
  ],
}

export const DISCOURSE_ON_INEQUALITY: Book = {
  id: 'discourse-on-inequality',
  title: 'Discourse on the Origin of Inequality',
  author: 'Jean-Jacques Rousseau',
  description: 'Rousseau asks how human beings, who came into the world equal, ended up so radically unequal — and answers that the answer is not in nature but in property, civilization, and the institutions we built to defend them. The argument that set up The Social Contract and put the French Revolution in motion.',
  year: 1755,
  wordCount: 30000,
  coverColor: '#1f2a3a',
  coverAccent: '#a89060',
  editions: [
    {
      key: 'original-fr',
      language: 'fr',
      style: 'original',
      label: 'Original (1755)',
      year: 1755,
      aligned: true,
    },
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Cole (1913)',
      translator: 'G. D. H. Cole',
      year: 1913,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
      hasAudio: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
      hasAudio: true,
    },
  ],
}

export const VINDICATION_RIGHTS_OF_WOMAN: Book = {
  id: 'vindication-rights-of-woman',
  title: 'A Vindication of the Rights of Woman',
  author: 'Mary Wollstonecraft',
  description: 'Written in six weeks in 1792, in furious response to a French Revolution that proclaimed the rights of man while leaving women out, and to Rousseau\'s Emile, which trained girls to be ornaments. Wollstonecraft argues that women are not lesser beings designed for charm and submission but rational creatures whose minds have been deliberately stunted by bad education. The founding text of feminist political philosophy.',
  year: 1792,
  wordCount: 84000,
  coverColor: '#3a2a4a',
  coverAccent: '#c89a5c',
  editions: [
    {
      key: 'original-en',
      language: 'en',
      style: 'original',
      label: 'Wollstonecraft (1792)',
      year: 1792,
      aligned: true,
    },
    {
      key: 'modern-en',
      language: 'en',
      style: 'modern',
      label: 'Modern English',
      aligned: true,
    },
    {
      key: 'modern-da',
      language: 'da',
      style: 'modern',
      label: 'Moderne Dansk',
      aligned: true,
    },
  ],
}

export const LEVIATHAN: Book = {
  id: 'leviathan',
  title: 'Leviathan',
  author: 'Thomas Hobbes',
  description: 'Hobbes\'s founding work of political philosophy, written in the shadow of civil war. Without a sovereign to hold men in awe, life in the state of nature is "solitary, poor, nasty, brutish, and short." The social contract — surrendering freedom to an absolute sovereign — is the only escape. A pitiless and enduringly controversial argument for order over liberty.',
  year: 1651,
  wordCount: 200000,
  coverColor: '#1c1c2e',
  coverAccent: '#8a9bb5',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Hobbes (1651)', year: 1651, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const JEKYLL_AND_HYDE: Book = {
  id: 'jekyll-and-hyde',
  title: 'Strange Case of Dr Jekyll and Mr Hyde',
  author: 'Robert Louis Stevenson',
  description: 'The lawyer Utterson investigates the strange friendship of his upright client Dr Jekyll with the brutish, hated Mr Hyde — and uncovers the experiment that gave English its phrase for the divided self. A short, vicious tale of respectability and the appetites it conceals.',
  year: 1886,
  wordCount: 26000,
  coverColor: '#1b1d24',
  coverAccent: '#a83232',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Stevenson (1886)', year: 1886, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true,
      hasAudio: true,
    },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true,
      hasAudio: false,
    },
  ],
}

export const DON_QUIXOTE: Book = {
  id: 'don-quixote',
  title: 'Don Quixote',
  author: 'Miguel de Cervantes',
  description: 'A country gentleman reads too many books of chivalry and rides out as a knight-errant on a starved horse, with a peasant for a squire and a windmill for a giant. The first modern novel — and the only one that holds up against everything that came after.',
  year: 1605,
  wordCount: 430000,
  coverColor: '#2a1a10',
  coverAccent: '#c08a40',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Ormsby (1885)', translator: 'John Ormsby', year: 1885, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const ESSAYS_MONTAIGNE: Book = {
  id: 'essays-montaigne',
  title: 'Essays',
  author: 'Michel de Montaigne',
  description: 'A French nobleman retires to his tower at age 38 and starts writing about whatever he is thinking — his kidney stones, his cat, what makes a good death, why he prefers travel to staying home. The book that invented the personal essay and the first attempt by a European to write himself onto the page.',
  year: 1580,
  wordCount: 350000,
  coverColor: '#2a2218',
  coverAccent: '#b0a070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Cotton/Hazlitt (1877)', translator: 'Charles Cotton, ed. William Hazlitt', year: 1877, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const HUME_ENQUIRY: Book = {
  id: 'hume-enquiry',
  title: 'An Enquiry Concerning Human Understanding',
  author: 'David Hume',
  description: 'Hume\'s short revision of his abandoned Treatise: what knowledge is, why induction can\'t be justified, why miracles can\'t outweigh ordinary evidence, why the self is just a bundle of perceptions. The clearest statement of empiricism in English, and the book that woke Kant from his "dogmatic slumber."',
  year: 1748,
  wordCount: 50000,
  coverColor: '#1a2030',
  coverAccent: '#a0b0c8',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Hume (1748)', year: 1748, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const KANT_GROUNDWORK: Book = {
  id: 'kant-groundwork',
  title: 'Groundwork of the Metaphysics of Morals',
  author: 'Immanuel Kant',
  altTitles: ['Fundamental Principles of the Metaphysic of Morals', 'Grounding for the Metaphysics of Morals'],
  description: 'Kant\'s shortest book and the entry-point to his ethics. He sets out to derive the moral law from pure reason alone, arrives at the categorical imperative — act only on a maxim you could will as a universal law — and rebuilds the entire foundation of modern ethical philosophy.',
  year: 1785,
  wordCount: 30000,
  coverColor: '#1a1820',
  coverAccent: '#a09090',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Abbott (1879)', translator: 'Thomas Kingsmill Abbott', year: 1879, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const WEALTH_OF_NATIONS: Book = {
  id: 'wealth-of-nations',
  title: 'The Wealth of Nations',
  author: 'Adam Smith',
  description: 'A Scottish moral philosopher writes the founding text of modern economics: the division of labor in the pin factory, the invisible hand of markets, what makes nations rich. The book that shaped two centuries of policy and still anchors the debate.',
  year: 1776,
  wordCount: 350000,
  coverColor: '#1f2820',
  coverAccent: '#c8b070',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Smith (1776)', year: 1776, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

export const WERTHER: Book = {
  id: 'werther',
  title: 'The Sorrows of Young Werther',
  author: 'Johann Wolfgang von Goethe',
  description: 'Goethe\'s explosive early novel of feeling: Werther falls in love with Lotte, who is promised to another man, and turns private longing into a literary event that swept Europe. A short, dangerous book about desire, self-dramatization, and the cost of making life answer to emotion.',
  year: 1774,
  wordCount: 45000,
  coverColor: '#251c24',
  coverAccent: '#c78a6a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Boylan (1779)', translator: 'R. D. Boylan', year: 1779, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const ANNA_KARENINA: Book = {
  id: 'anna-karenina',
  title: 'Anna Karenina',
  author: 'Leo Tolstoy',
  description: 'A married woman falls in love with a cavalry officer in 1870s Russia and ends up under a train. Around that disaster, Tolstoy lays out the lives of nine other people in detail — Levin and his hayfields, Kitty\'s wedding, Stiva\'s expense accounts. The novel many serious readers call the greatest ever written.',
  year: 1877,
  wordCount: 350000,
  coverColor: '#1a1a28',
  coverAccent: '#b09870',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Garnett (1901)', translator: 'Constance Garnett', year: 1901, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: true },
  ],
}

export const FREDERICK_DOUGLASS: Book = {
  id: 'frederick-douglass',
  title: 'Narrative of the Life of Frederick Douglass',
  author: 'Frederick Douglass',
  description: 'Born a slave in Maryland, Frederick Douglass taught himself to read in secret, fought off the man hired to break him, and escaped north in 1838. Three years later he wrote this account — naming the masters, the plantations, and the dates — while still legally a fugitive. The most influential of the American slave narratives.',
  year: 1845,
  wordCount: 36000,
  coverColor: '#201a18',
  coverAccent: '#c0905a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Douglass (1845)', year: 1845, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

/** All books in the library */
// Staged — content package complete (original-en / modern-en / modern-da all aligned,
// onboarding + threads present). NOT in BOOKS: awaiting Kokoro English audio + Codex
// final publication. modern-en gate PASS (weighted 0.712, 0 light/mechanical).
export const TREASURE_ISLAND: Book = {
  id: 'treasure-island',
  title: 'Treasure Island',
  author: 'Robert Louis Stevenson',
  description: 'The book that fixed the shape of every pirate story since — the map marked with an X, the black spot, the one-legged sea-cook with a parrot on his shoulder. Young Jim Hawkins ships out after buried gold and discovers that the most charming man aboard is also the most dangerous. Stevenson\'s tale of Long John Silver, courage, and greed.',
  year: 1883,
  wordCount: 67000,
  coverColor: '#16323f',
  coverAccent: '#c79a3e',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Stevenson (1883)', year: 1883, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true },
  ],
}

// The 100th title. Content package complete: original-ru (reference) + original-en
// (Maude baseline) + modern-en (gate PASS 0.641) + modern-da, all aligned; onboarding
// + threads present. Added to BOOKS per Anders's request. Audio (Kokoro EN) + Codex
// deploy verification still pending before it is truly live.
export const IVAN_ILYICH: Book = {
  id: 'ivan-ilyich',
  title: 'The Death of Ivan Ilyich',
  author: 'Leo Tolstoy',
  description: 'Tolstoy\'s short, pitiless masterpiece. A successful judge who has done everything right falls ill, and over the long course of his dying is forced to face the one question he never asked: whether the correct, pleasant, respectable life he built was the wrong one all along. The most searching account in fiction of what it is to die — with a peasant servant\'s plain kindness the only honest thing in the room.',
  year: 1886,
  wordCount: 20000,
  coverColor: '#262a2e',
  coverAccent: '#b0894e',
  editions: [
    { key: 'original-ru', language: 'ru', style: 'original', label: 'Смерть Ивана Ильича (1886)', year: 1886, aligned: false },
    // Year (1 Dec 2026, Anders): the library catalogue record "Ivan Ilych and Hadji Murad, translated by Louise and
    // Aylmer Maude… London, H. Milford, Oxford University Press [1935], The World's Classics"
    // (ex.catalog.lionlibraries.org).
    { key: 'original-en', language: 'en', style: 'original', label: 'Maude', translator: 'Louise & Aylmer Maude', year: 1935, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// Translated by Tinct from the Russian (L. M. Yanovskaya's 1990 text), with no
// human English edition: Compare defaults to the Russian original (Anders,
// 5 Nov 2026). Package: books/wip/master-and-margarita/package.
export const MASTER_AND_MARGARITA: Book = {
  id: 'master-and-margarita',
  title: 'The Master and Margarita',
  author: 'Mikhail Bulgakov',
  altTitles: ['Master i Margarita', 'Мастер и Маргарита'],
  description: 'Bulgakov\'s great comic novel: the devil and his retinue spend a few spring days turning 1930s Moscow upside down, while a persecuted writer\'s novel tells how Pontius Pilate judged a wandering philosopher. A love story, a satire and a fable about cowardice and mercy.',
  year: 1967,
  wordCount: 150000,
  coverColor: '#17151f',
  coverAccent: '#c9a45c',
  // Public domain in Denmark/EU (Bulgakov d. 1940), but probably protected in the
  // US (posthumous 1966–67 publication, URAA restoration, ~2062) and Russia
  // (~2037), where our translations and narration are derivative works. Not
  // served where the request's country is known to be one of these (Anders,
  // 16 Nov 2026; DECISIONS.md). Unknown country: served.
  restrictedCountries: ['US', 'RU'],
  editions: [
    // Listed first: with no human English edition, defaultCompareEditionKey takes the first comparable edition.
    { key: 'original-ru', language: 'ru', style: 'original', label: 'Мастер и Маргарита (1940)', year: 1990, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
  ],
}

// Translated by Tinct from Collodi's Italian (the 1902 Bemporad text, Project
// Gutenberg #52484), with no human English edition: Compare defaults to the
// Italian original, listed first. Three illustrations, shared by every edition
// as figure paragraphs. Package: books/wip/pinocchio.
export const PINOCCHIO: Book = {
  id: 'pinocchio',
  title: 'The Adventures of Pinocchio',
  author: 'Carlo Collodi',
  altTitles: ['Pinocchio', 'Le avventure di Pinocchio'],
  description: 'Collodi\'s tale of a wooden puppet carved by a poor old woodcarver, who runs away on his first day, lies, boasts, trusts every swindler on the road and keeps promising to do better. Funny, fast and often frightening, it follows Pinocchio through hunger, prison, a Field of Miracles and the belly of a shark, toward the day he stops being a puppet.',
  year: 1883,
  wordCount: 41000,
  coverColor: '#1f2a24',
  coverAccent: '#c8a35a',
  editions: [
    // Listed first: with no human English edition, defaultCompareEditionKey takes the first comparable edition.
    { key: 'original-it', language: 'it', style: 'original', label: 'Le avventure di Pinocchio (1883)', year: 1902, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }, // Streamed Danish narration (narrationLanguage); no recorded audio.
  ],
}

export const TO_THE_LIGHTHOUSE: Book = {
  id: 'to-the-lighthouse',
  title: 'To the Lighthouse',
  author: 'Virginia Woolf',
  description: 'A summer house on the Isle of Skye, a boy who wants to sail to the Lighthouse tomorrow, and a painter trying to finish one picture. Woolf follows the Ramsay family and their guests from mind to mind across one evening, ten silent years, and a final morning — her portrait of her own parents, and of time itself.',
  year: 1927,
  wordCount: 69000,
  coverColor: '#1c2a33',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Woolf (1927)', year: 1927, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    // The only Danish edition Tinct offers (Anders, 2026-10-10; OFFERED_DANISH_EDITIONS).
    // Translated 1:1 from modern-en. Streamed Danish narration since 2026-11-06; no recorded audio.
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// Alice's Adventures in Wonderland, Wuthering Heights and Middlemarch.
// English-only packages, integrated 2026-09-30 on
// integration/new-books-alice-wh-middlemarch; independently accepted 2026-10-02
// (books/wip/<id>/release/HANDOFF.md) and published 2026-10-03 with covers,
// character cards, introductions and SEO pages.
//
// Alice: the original is Gutenberg's Millennium Fulcrum Edition 3.0, which keeps
// two verse continuations from later editions; it is not a transcription of the
// 1865 first impression.
export const ALICE_IN_WONDERLAND: Book = {
  id: 'alice-in-wonderland',
  title: 'Alice\'s Adventures in Wonderland',
  author: 'Lewis Carroll',
  description: 'Alice follows a hurried rabbit down a hole into a world of shifting sizes, disputed meanings and impatient rulers. Carroll\'s twelve-chapter tale turns manners, lessons, arguments and courtroom procedure into nonsense that is stricter than it looks.',
  year: 1865,
  wordCount: 26000,
  coverColor: '#1f3a2c',
  coverAccent: '#d4b25a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Carroll (Original)', year: 1865, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const WUTHERING_HEIGHTS: Book = {
  id: 'wuthering-heights',
  title: 'Wuthering Heights',
  author: 'Emily Brontë',
  description: 'Two Yorkshire households carry a childhood attachment, a family grievance and a struggle over property into another generation. A tenant\'s curiosity and a housekeeper\'s memory tell the story, and neither is a neutral witness.',
  year: 1847,
  wordCount: 116000,
  coverColor: '#26262c',
  coverAccent: '#9fb0bd',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Original (1847)', year: 1847, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// Middlemarch has 88 reading units: Prelude, chapters I-LXXXVI and Finale. The
// source package numbered the Prelude 0 (chapters 1-86, Finale 87), but the
// reader, position store, chat history and worker routes all reject chapter
// numbers below 1. Both editions, the shards and the notes therefore number the
// units 1-88 in reading order: Prelude = 1, Eliot's chapter N = N + 1,
// Finale = 88. Titles keep Eliot's own labels ("Book I: Miss Brooke — Chapter I").
export const MIDDLEMARCH: Book = {
  id: 'middlemarch',
  title: 'Middlemarch',
  author: 'George Eliot',
  description: 'Interwoven lives in a provincial town test what ambition, marriage and sympathy can make possible. Eliot follows Dorothea Brooke, Tertius Lydgate and the households around them on the eve of reform.',
  year: 1871,
  wordCount: 316000,
  coverColor: '#2b2618',
  coverAccent: '#c5a45e',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Original (1871–72)', year: 1871, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// Sense and Sensibility, integrated 2026-10-01 on
// integration/new-book-sense-and-sensibility; independently accepted 2026-10-02
// and published 2026-10-03. Chapters are numbered 1-50 in both editions.
export const SENSE_AND_SENSIBILITY: Book = {
  id: 'sense-and-sensibility',
  title: 'Sense and Sensibility',
  author: 'Jane Austen',
  description: 'Two sisters confront love, money, and the limits of their own judgment after losing the security of their family home.',
  year: 1811,
  wordCount: 118639,
  coverColor: '#263c38',
  coverAccent: '#c6ad7b',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Austen (Original)', year: 1811, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    // Danish batch 2 (books/wip/sense-and-sensibility; Anders, 30 Nov 2026). Text only: no recordings.
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// The Adventures of Sherlock Holmes: integrated 2026-10-01 (staged), published 2026-11-30 with the
// Danish batch 2 edition (Anders). Twelve stories as flat chapters 1-12. No recordings and no character
// cards; Play streams like the other unrecorded editions.
export const ADVENTURES_OF_SHERLOCK_HOLMES: Book = {
  id: 'adventures-of-sherlock-holmes',
  title: 'The Adventures of Sherlock Holmes',
  author: 'Arthur Conan Doyle',
  description: 'Twelve cases from Baker Street, told by Watson, in which an apparently trivial detail turns an entire explanation.',
  year: 1892,
  wordCount: 104347,
  coverColor: '#2a2e38',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Doyle (Original)', year: 1892, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

// Dead Souls: Constance Garnett's public-domain translation (Chatto & Windus 1922; copy text the Modern
// Library printing; the default edition under the 16 Dec 2026 policy), Modern English and Moderne Dansk, all
// paragraph-aligned. Part One (chapters
// 1-11) and the surviving chapters of Part Two (12-16). Published 2026-12-30 (Anders). Package:
// books/wip/dead-souls. No recordings: the English editions stream (audioAvailability.json), the Danish
// edition streams in Danish (narrationLanguage).
export const DEAD_SOULS: Book = {
  id: 'dead-souls',
  title: 'Dead Souls',
  author: 'Nikolai Gogol',
  description: 'A polite gentleman tours the Russian provinces buying serfs who have already died but still count on the census. Gogol\'s comic "poem" of 1842: five landowners, one town of officials, and a scheme for getting rich on paper, with the surviving chapters of the unfinished Part Two.',
  year: 1842,
  wordCount: 154000,
  coverColor: '#66371a',
  coverAccent: '#f3e1d6',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Garnett (1922)', translator: 'Constance Garnett', year: 1922, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }, // Streamed Danish narration (narrationLanguage); no recorded audio.
  ],
}

// Conjecture Institute / Conjecture Press books (shelf Critical Rationalism),
// integrated 2026-10-08 from books/wip/conjecture-books-2026-10. In copyright,
// published on Tinct with the publisher's permission (Logan Chipkin, 8 Oct 2026;
// rights/permission.md in the package). Never label them public domain.
// One edition each: the publisher's text as published. They are contemporary
// English, so there is no Modern English edition and none may be offered
// (noModernEdition). No narration yet (hasAudio absent). Acclaim is empty.
// Publishers: Conjecture Institute (Bold Conjectures I per the book's own page;
// its OPF says Brownstone Institute); Bold Conjectures II: Conjecture Press.
export const THE_SOVEREIGN_CHILD: Book = {
  id: 'the-sovereign-child',
  title: 'The Sovereign Child',
  author: 'Aaron Stupple with Logan Chipkin',
  altTitles: ['The Sovereign Child: How a Forgotten Philosophy Can Liberate Kids and Their Parents'],
  description: 'A physician and father of five makes the case for raising children with no rules, grounded in Karl Popper\'s theory of how knowledge grows.',
  year: 2025,
  wordCount: 55213,
  coverColor: '#0099d3',
  coverAccent: '#f4d03f',
  noModernEdition: true,
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Stupple (Original)', year: 2025, aligned: false },
  ],
}

export const LORDS_OF_THE_COSMOS: Book = {
  id: 'lords-of-the-cosmos',
  title: 'Lords of the Cosmos',
  author: 'Arjun Khemani and Logan Chipkin',
  altTitles: ['Lords of the Cosmos: From Stasis to Stars'],
  description: 'The story of the universe and of human progress, from cosmic stagnation to the Enlightenment and beyond, told through David Deutsch\'s ideas about knowledge.',
  year: 2025,
  wordCount: 44090,
  coverColor: '#392d4b',
  coverAccent: '#e9c3b8',
  noModernEdition: true,
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Khemani & Chipkin (Original)', year: 2025, aligned: false },
  ],
}

export const BOLD_CONJECTURES_VOLUME_1: Book = {
  id: 'bold-conjectures-volume-1',
  title: 'Bold Conjectures, Volume I',
  author: 'Logan Chipkin (ed.)',
  altTitles: ['Bold Conjectures: Select Interviews of David Deutsch'],
  description: 'Fourteen interviews with physicist and philosopher David Deutsch, from 2012 to 2024, on quantum theory, knowledge, AI, freedom and progress.',
  year: 2025,
  wordCount: 141161,
  coverColor: '#f3eee3',
  coverAccent: '#8b7b22',
  noModernEdition: true,
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Chipkin, ed. (Original)', year: 2025, aligned: false },
  ],
}

export const BOLD_CONJECTURES_VOLUME_2: Book = {
  id: 'bold-conjectures-volume-2',
  title: 'Bold Conjectures, Volume II',
  author: 'Logan Chipkin (ed.)',
  altTitles: ['Bold Conjectures: Essays Across Physics'],
  description: 'Thirteen essays by physicists on gravity, time, locality, entropy, probability and the many-worlds view of quantum theory.',
  year: 2026,
  wordCount: 74611,
  coverColor: '#0e2b4b',
  coverAccent: '#f3e08a',
  noModernEdition: true,
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Chipkin, ed. (Original)', year: 2026, aligned: false },
  ],
}

export const THE_FARTHEST_REACHES: Book = {
  id: 'the-farthest-reaches',
  title: 'The Farthest Reaches',
  author: 'Brett Hall',
  altTitles: ['The Farthest Reaches: Why People Are the Most Important Entities in the Universe'],
  description: 'An argument that people, as universal explainers, are the most important entities in the universe, applied to education, IQ, culture, mental illness and AI.',
  year: 2026,
  wordCount: 39924,
  coverColor: '#f169ab',
  coverAccent: '#6675d5',
  noModernEdition: true,
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Hall (Original)', year: 2026, aligned: false },
  ],
}

// Grimms' Fairy Tales and The Arabian Nights (Lang), integrated 2026-10-19 from the
// content packages in books/wip/grimms-fairy-tales and books/wip/arabian-nights
// (branch claude/inspiring-ritchie-zi00fu, 6f4ab42cf). Danish (modern-da) is an
// offered edition (OFFERED_DANISH_EDITIONS, Anders 2026-10-19), narrated in Danish by streaming since 2026-11-06. No cast. Chapters
// are numbered 1-65 and 1-35, one reading unit per tale (Lang's preface is 1).
export const GRIMMS_FAIRY_TALES: Book = {
  id: 'grimms-fairy-tales',
  title: 'Grimms\' Fairy Tales',
  author: 'Jacob and Wilhelm Grimm',
  altTitles: ['Household Tales', 'Children\'s and Household Tales'],
  description: 'Sixty-five tales of kings, tailors, stepmothers and talking animals, told in plain, repeated patterns.',
  year: 1812,
  wordCount: 100401,
  coverColor: '#2c2219',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Taylor & Edwardes', translator: 'Edgar Taylor and Marian Edwardes', aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
  ],
}

export const ARABIAN_NIGHTS: Book = {
  id: 'arabian-nights',
  title: 'The Arabian Nights Entertainments',
  author: 'Andrew Lang',
  altTitles: ['The Arabian Nights'],
  description: 'A sultan\'s nightly story-bargain opens tales of genies, sailors, merchants and a magic lamp.',
  year: 1898,
  wordCount: 111099,
  coverColor: '#1d2738',
  coverAccent: '#d6b05a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Lang (1898)', year: 1898, aligned: true, hasAudio: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }, // Streamed Danish narration since 2026-11-06 (narrationLanguage); no recorded audio.
  ],
}

// Eight books for young readers (Anders, 20 Nov 2026), from their content packages
// (books/wip/<id>). English originals with Tinct Modern English; six with Moderne Dansk.
// Text only: no recorded audio, no character cards, no Cast.

export const STORY_OF_THE_ODYSSEY: Book = {
  id: 'odyssey-for-boys-and-girls',
  title: 'The Story of the Odyssey',
  author: 'Alfred J. Church',
  description: 'Alfred John Church (1829–1912) retold Homer’s Odyssey for young readers. The story opens with Telemachus searching for news of his father while suitors consume the household of Ulysses on Ithaca. It then follows Ulysses himself, held on Calypso’s island, wrecked near the Phaeacians, and telling the tale of his ten years of wandering: the Cyclops, Circe, the dead, the Sirens, Scylla, and the cattle of the Sun.',
  year: 1892,
  wordCount: 43000,
  coverColor: '#1c2a3a',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Story of the Odyssey (1892)', year: 1892, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const STORY_OF_THE_ILIAD: Book = {
  id: 'iliad-for-boys-and-girls',
  title: 'The Story of the Iliad',
  author: 'Alfred J. Church',
  description: 'This is a prose retelling of Homer’s Iliad for young readers by Alfred John Church (1829–1912), in the Macmillan edition of 1920 that Project Gutenberg digitised. It follows the story of the last year of the siege of Troy: the quarrel between Agamemnon and Achilles, the duels and battles, the death of Patroclus, the killing of Hector, and the ransom of his body by his father Priam.',
  year: 1920,
  wordCount: 41000,
  coverColor: '#3a2418',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Story of the Iliad (1920)', year: 1920, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const MERRY_ADVENTURES_OF_ROBIN_HOOD: Book = {
  id: 'merry-adventures-of-robin-hood',
  title: 'The Merry Adventures of Robin Hood',
  author: 'Howard Pyle',
  description: 'Howard Pyle (1853–1911) gathered the old ballads of Robin Hood into a single connected story, first published in 1883. Robin becomes an outlaw, wins Little John, Will Scarlet and Friar Tuck to his band, outwits the Sheriff of Nottingham, helps a sorrowful knight, and finally meets King Richard in Sherwood Forest.',
  year: 1883,
  wordCount: 108000,
  coverColor: '#1e2e1c',
  coverAccent: '#c8a35a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Merry Adventures of Robin Hood (1883)', year: 1883, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const WONDER_BOOK_AND_TANGLEWOOD_TALES: Book = {
  id: 'wonder-book-and-tanglewood-tales',
  title: 'A Wonder Book and Tanglewood Tales',
  author: 'Nathaniel Hawthorne',
  description: 'In 1851 and 1853 Nathaniel Hawthorne retold Greek myths for children. This edition (illustrated by Maxfield Parrish) combines A Wonder Book and Tanglewood Tales. The first half tells Perseus and the Gorgon, King Midas, Pandora, Hercules, Baucis and Philemon, and Bellerophon. In the second half, after a short introduction, come Theseus and the Minotaur, the Pygmies (Hercules and Antaeus), Cadmus and the dragon’s teeth, Circe, Proserpina and Jason.',
  year: 1851,
  wordCount: 112000,
  coverColor: '#2e2614',
  coverAccent: '#d4b25a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'A Wonder Book and Tanglewood Tales (1851–1853)', year: 1851, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const BEAUTIFUL_STORIES_FROM_SHAKESPEARE: Book = {
  id: 'beautiful-stories-from-shakespeare',
  title: 'Beautiful Stories from Shakespeare',
  author: 'E. Nesbit',
  description: 'Edith Nesbit (1858–1924), the author of The Railway Children, retold twenty of Shakespeare’s plays as short prose stories. This volume opens with a preface and a brief life of Shakespeare. It then tells, in turn, A Midsummer Night’s Dream, The Tempest, As You Like It, The Winter’s Tale, King Lear, Twelfth Night, Much Ado About Nothing, Romeo and Juliet and twelve more, ending with All’s Well That Ends Well.',
  year: 1907,
  wordCount: 43000,
  coverColor: '#2a1f3a',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'Beautiful Stories from Shakespeare (1907)', year: 1907, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const WIND_IN_THE_WILLOWS: Book = {
  id: 'wind-in-the-willows',
  title: 'The Wind in the Willows',
  author: 'Kenneth Grahame',
  description: 'Kenneth Grahame (1859–1932) published The Wind in the Willows in 1908. Mole leaves his spring-cleaning for the river, where he meets Rat, who takes him boating and picnicking. The two visit gruff Badger in the Wild Wood and try, again and again, to keep their friend Toad out of trouble as he moves from caravans to motor-cars to prison to a bold return to Toad Hall.',
  year: 1908,
  wordCount: 59000,
  coverColor: '#1c3024',
  coverAccent: '#c8a35a',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Wind in the Willows (1908)', year: 1908, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const STORY_OF_KING_ARTHUR: Book = {
  id: 'story-of-king-arthur-and-his-knights',
  title: 'The Story of King Arthur and His Knights',
  author: 'Howard Pyle',
  description: 'Howard Pyle (1853–1911) wrote and illustrated this retelling of the Arthurian legend, published in 1903. It follows Arthur from the sword in the stone to the founding of the Round Table, then tells the stories of Merlin, Sir Pellias and Sir Gawaine.',
  year: 1903,
  wordCount: 99000,
  coverColor: '#2a1c1c',
  coverAccent: '#c9a45c',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Story of King Arthur and His Knights (1903)', year: 1903, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

export const THE_SECRET_GARDEN: Book = {
  id: 'the-secret-garden',
  title: 'The Secret Garden',
  author: 'Frances Hodgson Burnett',
  description: 'Frances Hodgson Burnett (1849–1924) published The Secret Garden in 1911. Mary Lennox, a sour and neglected child, is sent from India to her uncle’s great house on the Yorkshire moor. There she finds a garden that has been locked for ten years, a servant boy who understands animals, and a hidden cousin who believes he is dying.',
  year: 1911,
  wordCount: 79000,
  coverColor: '#1f3324',
  coverAccent: '#d4a872',
  editions: [
    { key: 'original-en', language: 'en', style: 'original', label: 'The Secret Garden (1911)', year: 1911, aligned: true },
    { key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true },
    { key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false },
  ],
}

/** The five Conjecture books, in publication order (shelf Critical Rationalism). */
export const CONJECTURE_BOOKS: Book[] = [THE_SOVEREIGN_CHILD, LORDS_OF_THE_COSMOS, BOLD_CONJECTURES_VOLUME_1, BOLD_CONJECTURES_VOLUME_2, THE_FARTHEST_REACHES]

export const BOOKS: Book[] = [TO_THE_LIGHTHOUSE, ODYSSEY, ULYSSES, WAR_AND_PEACE, BIBLE, GILGAMESH, HAMLET, MACBETH, MIDSUMMER, ROMEO_AND_JULIET, THE_TEMPEST, THE_ART_OF_WAR, PRIDE_AND_PREJUDICE, CRIME_AND_PUNISHMENT, THE_REPUBLIC, MEDITATIONS, DIVINE_COMEDY, JANE_EYRE, THE_AENEID, PARADISE_LOST, FRANKENSTEIN, THE_MANUAL, APOLOGY, SYMPOSIUM, PHAEDO, CRITO, PHAEDRUS, POETICS, MOBY_DICK, GREAT_EXPECTATIONS, THE_HISTORIES, NIELS_LYHNE, IMITATION_OF_CHRIST, JERUSALEM, THE_AWAKENING, BROTHERS_KARAMAZOV, ILIAD, NICOMACHEAN_ETHICS, THE_PRINCE, BEYOND_GOOD_AND_EVIL, KANT_GROUNDWORK, BEOWULF, CANDIDE, DEMOCRACY_IN_AMERICA, OEDIPUS_REX, OEDIPUS_AT_COLONUS, ANTIGONE, GENEALOGY_OF_MORALS, DESCARTES_MEDITATIONS, ON_LIBERTY, UTILITARIANISM, PELOPONNESIAN_WAR, ARISTOTLE_POLITICS, LEVIATHAN, FEAR_AND_TREMBLING, COMMUNIST_MANIFESTO, SECOND_TREATISE, HUME_ENQUIRY, SOCIAL_CONTRACT, WEALTH_OF_NATIONS, WERTHER, FAUST_PART_1, ORESTEIA, BACCHAE, MEDEA, CONFESSIONS, NOTES_FROM_UNDERGROUND, MAGNA_CARTA, US_FOUNDING_DOCUMENTS, FEDERALIST_PAPERS, FREDERICK_DOUGLASS, A_LITTLE_PRINCESS, THE_JUNGLE_BOOK, AROUND_THE_WORLD_IN_80_DAYS, HEART_OF_DARKNESS, DISCOURSE_ON_INEQUALITY, JEKYLL_AND_HYDE, WALDEN, VINDICATION_RIGHTS_OF_WOMAN, COMEDY_OF_ERRORS, MERCHANT_OF_VENICE, HENRY_V, AS_YOU_LIKE_IT, WINTERS_TALE, JULIUS_CAESAR, TWELFTH_NIGHT, MEASURE_FOR_MEASURE, HENRY_IV_PART_2, MERRY_WIVES_OF_WINDSOR, OTHELLO, KING_LEAR, MUCH_ADO_ABOUT_NOTHING, TAMING_OF_THE_SHREW, ANTONY_AND_CLEOPATRA, RICHARD_III, CORIOLANUS, CYMBELINE, ANNA_KARENINA, DON_QUIXOTE, ESSAYS_MONTAIGNE, IVAN_ILYICH, ALICE_IN_WONDERLAND, WUTHERING_HEIGHTS, MIDDLEMARCH, SENSE_AND_SENSIBILITY, THE_SOVEREIGN_CHILD, LORDS_OF_THE_COSMOS, BOLD_CONJECTURES_VOLUME_1, BOLD_CONJECTURES_VOLUME_2, THE_FARTHEST_REACHES, GRIMMS_FAIRY_TALES, ARABIAN_NIGHTS, MASTER_AND_MARGARITA, PINOCCHIO, STORY_OF_THE_ODYSSEY, STORY_OF_THE_ILIAD, MERRY_ADVENTURES_OF_ROBIN_HOOD, WONDER_BOOK_AND_TANGLEWOOD_TALES, BEAUTIFUL_STORIES_FROM_SHAKESPEARE, WIND_IN_THE_WILLOWS, STORY_OF_KING_ARTHUR, THE_SECRET_GARDEN, HENRY_IV_PART_1, RICHARD_II, TWO_GENTLEMEN_OF_VERONA, SONNETS, ADVENTURES_OF_SHERLOCK_HOLMES, DEAD_SOULS]

export const ALL_BOOKS: Book[] = BOOKS

export function getBook(id: string): Book | undefined {
  return ALL_BOOKS.find(b => b.id === id)
}
