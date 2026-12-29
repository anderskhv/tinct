/**
 * The reader's interface words, one row per string, one column per language (Danish step 2, Anders 3 Dec 2026;
 * docs/localization/CONCEPT.md). Only what a reader touches while reading: the top bar, the edition switch, the
 * selection bar, the cards, the t menu and its sheets, the chapter's start and end, the foot line and free mode.
 * The library, sign-in, account pages and the landing page stay English.
 *
 * The interface language is the reader's Sprog: Følg bogen gives a Danish edition Danish words; Dansk or English
 * choose (useReaderCopy.ts). English is the fallback for any row without a column of its own, so English readers
 * see exactly the words they saw before.
 *
 * A third language is one more column: add its code to i18n/languages.ts and its words here.
 *
 * `{name}` in a string is filled by readerText's `vars`. Book titles, chapter titles and authors are never here:
 * they come from the registry, the edition files and danishTitles.ts. The Danish words reuse those Tinct already
 * shows in Danish (seo/pageCopy.ts: Notesbog, Udseende, Resumé, Quiz mig, Indhold, Margen, Begge). Anders checks
 * the list (docs/localization/reader-copy-da.md) before it ships.
 *
 * Pure: no browser or React APIs.
 */
import type { LanguageCode } from './languages'
import { NEW_READER_COPY } from './newReaderCopy'
import { READER_COPY_AI } from './readerCopyAi'

/** English always; every other language may leave a row out (English is shown). */
export type ReaderCopyRow = { en: string } & Partial<Record<Exclude<LanguageCode, 'en'>, string>>

export const READER_COPY = {
  // ── The t menu (labSuperMenu.ts, LabSuperMenu.tsx, freeMode.ts) ──
  'menu.name': { en: 'Menu', da: 'Menu' },
  'menu.close': { en: 'Close menu', da: 'Luk menuen' },
  'menu.followRequest': { en: '{label}, follow request waiting', da: '{label}, en venneanmodning venter' },
  'menu.chat': { en: 'Chat', da: 'Chat' },
  'menu.talk': { en: 'Talk', da: 'Tal' },
  'menu.chatOrTalk': { en: 'Chat or Talk', da: 'Chat eller tal' },
  'menu.summarize': { en: 'Summarize', da: 'Opsummér' },
  'menu.summarizeChapter': { en: 'Summarize this chapter', da: 'Opsummér dette kapitel' },
  'menu.catchUp': { en: 'Catch me up', da: 'Bring mig ajour' },
  'menu.notebook': { en: 'Notebook', da: 'Notesbog' },
  'menu.appearance': { en: 'Appearance', da: 'Udseende' },
  'menu.bookSettings': { en: 'Book settings', da: 'Bogindstillinger' },
  'menu.audioSettings': { en: 'Audio settings', da: 'Lydindstillinger' },
  'menu.aiSettings': { en: 'AI settings', da: 'AI-indstillinger' },
  'menu.readingAngle': { en: 'Reading angle', da: 'Læsevinkel' },
  'menu.notSet': { en: 'Not set', da: 'Ikke valgt' },
  'menu.library': { en: 'Library', da: 'Bibliotek' },
  'menu.yourBooks': { en: 'Your books', da: 'Dine bøger' },
  'menu.profile': { en: 'Profile', da: 'Profil' },
  'menu.createProfile': { en: 'Create profile', da: 'Opret profil' },
  // The row that chooses the language of the answers and the menus, and its own page. A language's own name (Dansk,
  // English) is never translated (i18n/languages.ts).
  'menu.language': { en: 'Language', da: 'Sprog' },
  'language.followBook': { en: 'Follow the book', da: 'Følg bogen' },
  'language.note': { en: 'The language Tinct answers in.', da: 'Sproget, Tinct svarer på.' },
  'menu.explainFigure': { en: 'Explain a figure', da: 'Forklar en figur' },
  'menu.print': { en: 'Print', da: 'Udskriv' },

  // ── Print (print/PrintPanel.tsx) ──
  'print.pages': { en: 'Pages', da: 'Sider' },
  'print.chapter': { en: 'This chapter', da: 'Dette kapitel' },
  'print.marked': { en: 'Pages with notes', da: 'Sider med noter' },
  'print.wholeBook': { en: 'The whole book', da: 'Hele bogen' },
  'print.allPages': { en: 'All pages', da: 'Alle sider' },
  'print.beside': { en: 'Beside the text', da: 'Ved siden af teksten' },
  'print.notes': { en: 'My notes', da: 'Mine noter' },
  'print.answers': { en: 'AI answers', da: 'AI-svar' },
  'print.preparing': { en: 'Preparing…', da: 'Gør klar…' },
  'print.progress': { en: 'Preparing {n} of {total}', da: 'Gør {n} af {total} klar' },
  'print.stop': { en: 'Stop', da: 'Stop' },
  'print.cancel': { en: 'Cancel', da: 'Annuller' },
  'print.failed': { en: 'This could not be prepared. Try again.', da: 'Det kunne ikke gøres klar. Prøv igen.' },

  // ── The sheets: Appearance, Book settings, Audio settings (labV2Sheet.ts, LabV2Sheet.tsx) ──
  'sheet.close': { en: 'Close', da: 'Luk' },
  'sheet.done': { en: 'Done', da: 'Færdig' },
  'sheet.mainVersion': { en: 'Main version', da: 'Hovedudgave' },
  'sheet.compareVersion': { en: 'Compare version', da: 'Udgave til sammenligning' },
  'sheet.audiobookVersion': { en: 'Audiobook version', da: 'Lydbogsudgave' },
  'sheet.advanced': { en: 'Advanced settings', da: 'Flere indstillinger' },
  'sheet.font': { en: 'Font', da: 'Skrifttype' },
  'sheet.account': { en: 'Account', da: 'Konto' },
  'sheet.layout': { en: 'Layout', da: 'Layout' },
  'sheet.layoutMargin': { en: 'Margin', da: 'Margen' },
  'sheet.layoutTwoPage': { en: 'Two-page', da: 'To sider' },
  'sheet.layoutCompare': { en: 'Compare', da: 'Sammenlign' },
  'sheet.layoutMarginHint': { en: 'Flowing text with room for passage cards.', da: 'Løbende tekst med plads til kort i margenen.' },
  'sheet.layoutTwoPageHint': { en: 'Turn through two facing pages.', da: 'Bladr gennem to sider ad gangen.' },
  'sheet.layoutCompareHint': { en: 'Read compatible versions side by side.', da: 'Læs to udgaver, der passer sammen, side om side.' },
  'sheet.bookScroll': { en: 'Whole-book scroll', da: 'Rul gennem hele bogen' },
  'sheet.themeBook': { en: 'Book', da: 'Bog' },
  // The new reader's names (NrSettings), Anders 16 Dec 2026 (leather book): Two-page is Book, Margin is Scroll, the theme Book is
  // Paper (one "Book" in the sheet). Stored ids stay two-page / margin / book. The old reader (frozen) keeps its names.
  'sheet.layoutScroll': { en: 'Scroll', da: 'Margen' },
  'sheet.layoutBook': { en: 'Book', da: 'To sider' },
  'sheet.layoutScrollHint': { en: 'One long page, with room for passage cards beside it.', da: 'Løbende tekst med plads til kort i margenen.' },
  'sheet.layoutBookHint': { en: 'Turn the pages of the book.', da: 'Bladr gennem to sider ad gangen.' },
  'sheet.themePaper': { en: 'Paper', da: 'Bog' },
  'sheet.themeLight': { en: 'Light', da: 'Lys' },
  'sheet.themeWhite': { en: 'White', da: 'Hvid' },
  'sheet.themeDark': { en: 'Dark', da: 'Mørk' },
  'sheet.themeEink': { en: 'E-ink', da: 'E-ink' },
  'sheet.textSize': { en: 'Text size', da: 'Tekststørrelse' },
  'sheet.bookFormat': { en: 'Book format', da: 'Bogformat' },
  'sheet.tinctBook': { en: 'Tinct typeset', da: 'Tinct-sats' },
  'sheet.originalPages': { en: 'Original PDF', da: 'Original PDF' },
  'sheet.originalPagesHint': { en: 'Return to the PDF at this reading place.', da: 'Tilbage til PDF’en på dette sted.' },
  'sheet.inAiSettings': { en: 'In AI settings', da: 'Under AI-indstillinger' },
  'sheet.none': { en: 'None', da: 'Ingen' },
  'sheet.showCompare': { en: 'Show compare', da: 'Vis sammenligning' },
  'sheet.compareNoVerses': { en: 'Side by side isn’t available for these two versions: they share no verse numbers to pair.', da: 'Side om side kan ikke bruges med de to udgaver: De har ingen fælles versnumre.' },
  'sheet.compareNoChapter': { en: 'The {edition} doesn’t include this book, so there is nothing to compare here.', da: '{edition} indeholder ikke denne bog, så der er intet at sammenligne her.' },
  'sheet.compareNumbering': { en: 'These versions number this chapter differently (the Greek text adds verses), so Compare isn’t available here.', da: 'Udgaverne nummererer kapitlet forskelligt (den græske tekst har flere vers), så Sammenlign kan ikke bruges her.' },
  'sheet.compareNoParagraphs': { en: 'Compare isn’t available for these two versions: their paragraphs don’t line up.', da: 'Sammenlign kan ikke bruges med de to udgaver: Deres afsnit passer ikke sammen.' },
  'sheet.followMain': { en: 'Follow main version', da: 'Følg hovedudgaven' },
  'sheet.missingBook': { en: 'Doesn’t include this book', da: 'Indeholder ikke denne bog' },
  'sheet.versesDiffer': { en: 'Verse numbers differ', da: 'Versnumrene er forskellige' },
  'sheet.paragraphsDiffer': { en: 'Paragraphs don’t line up', da: 'Afsnittene passer ikke sammen' },
  'sheet.difficulty': { en: 'Reading difficulty', da: 'Sværhedsgrad' },
  'sheet.aiGenerated': { en: 'AI-generated', da: 'Lavet med AI' },
  'sheet.text': { en: 'Text', da: 'Tekst' },
  'sheet.alignment': { en: 'Alignment', da: 'Justering' },
  'sheet.justified': { en: 'Justified', da: 'Lige margener' },
  'sheet.left': { en: 'Left', da: 'Venstrestillet' },
  'sheet.lineSpacing': { en: 'Line spacing', da: 'Linjeafstand' },
  'sheet.paragraphSpacing': { en: 'Paragraph spacing', da: 'Afsnitsafstand' },
  'sheet.margins': { en: 'Margins', da: 'Margener' },
  'sheet.value': { en: '{label} value', da: '{label}, værdi' },
  'sheet.restore': { en: 'Restore defaults', da: 'Gendan standard' },
  'sheet.readingFont': { en: 'Reading font', da: 'Læseskrift' },
  'sheet.accessibility': { en: 'Accessibility', da: 'Tilgængelighed' },
  'sheet.voice': { en: 'Voice', da: 'Stemme' },
  'sheet.female': { en: 'Female', da: 'Kvinde' },
  'sheet.male': { en: 'Male', da: 'Mand' },
  'sheet.speed': { en: 'Speed', da: 'Hastighed' },
  'sheet.shakespeareLayout': { en: 'Shakespeare layout', da: 'Opsætning af skuespil' },
  'sheet.advancedBack': { en: 'Advanced', da: 'Flere indstillinger' },
  'sheet.verseLines': { en: 'Verse lines', da: 'Verslinjer' },
  'sheet.flowingText': { en: 'Flowing text', da: 'Løbende tekst' },

  // ── The top bar and the edition switch (LabApp.tsx header, LabFreeMode.tsx) ──
  'top.backToLibrary': { en: 'Back to library', da: 'Tilbage til biblioteket' },
  'top.backTo': { en: 'Back to {place}', da: 'Tilbage til {place}' },
  'top.switchBooks': { en: 'Switch books, currently {title}', da: 'Skift bog, nu {title}' },
  'top.contents': { en: 'Table of contents', da: 'Indhold' },
  'top.contentsAt': { en: 'Table of contents, {chapter}', da: 'Indhold, {chapter}' },
  'top.loadingAudio': { en: 'Loading audio options', da: 'Henter lydvalg' },
  'top.cancelAudio': { en: 'Cancel audio loading', da: 'Stop indlæsning af lyd' },
  'top.play': { en: 'Play', da: 'Afspil' },
  'top.pause': { en: 'Pause', da: 'Pause' },
  'top.appearance': { en: 'Reading appearance', da: 'Udseende' },
  'top.edition': { en: 'Edition', da: 'Udgave' },
  'edition.original': { en: 'Original', da: 'Original' },
  'edition.modern': { en: 'Modern', da: 'Moderne' },
  'edition.both': { en: 'Both', da: 'Begge' },

  // ── The selection bar: phone (LabPhoneBar.tsx) and desktop (SelectionDeskBar.tsx) ──
  'bar.selection': { en: 'Selection', da: 'Markering' },
  'bar.ask': { en: 'Ask', da: 'Spørg' },
  'bar.explain': { en: 'Explain', da: 'Forklar' },
  'bar.simplify': { en: 'Simplify', da: 'Forenkl' },
  'bar.more': { en: 'More', da: 'Mere' },
  'bar.addNote': { en: 'Add note', da: 'Tilføj note' },
  'bar.editNote': { en: 'Edit note', da: 'Redigér note' },
  'bar.removeHighlight': { en: 'Remove highlight', da: 'Fjern fremhævning' },
  'bar.highlightIn': { en: 'Highlight in {color}', da: 'Fremhæv med {color}' },
  'bar.listen': { en: 'Listen from here', da: 'Lyt herfra' },
  'bar.askLabel': { en: 'Ask about this passage', da: 'Spørg om dette tekststykke' },
  'bar.askPlaceholder': { en: 'Ask about this passage…', da: 'Spørg om dette tekststykke…' },
  'bar.dictate': { en: 'Dictate', da: 'Diktér' },
  'bar.sendQuestion': { en: 'Send question', da: 'Send spørgsmål' },
  'bar.keyHint': { en: '{label} ({key})', da: '{label} ({key})' },
  'more.define': { en: 'Define', da: 'Definér' },
  'more.factcheck': { en: 'Evaluate', da: 'Vurdér' },
  'more.counterpoint': { en: 'Counterpoint', da: 'Modargument' },
  'more.quiz': { en: 'Quiz me', da: 'Quiz mig' },
  'more.gallery': { en: 'People so far', da: 'Personer indtil nu' },
  'more.copy': { en: 'Copy', da: 'Kopiér' },
  'more.share': { en: 'Share as image', da: 'Del som billede' },
  'more.page': { en: 'Show page', da: 'Vis siden' },
  'more.defineHint': { en: 'The word, as this text uses it', da: 'Ordet, som teksten bruger det' },
  'more.factcheckHint': { en: 'Does it still hold? Searches the web', da: 'Holder det stadig? Søger på nettet' },
  'more.counterpointHint': { en: 'The strongest objection to it', da: 'Den stærkeste indvending' },
  'more.quizHint': { en: 'A question about this passage', da: 'Et spørgsmål om tekststykket' },
  'more.galleryHint': { en: 'Everyone in this passage', da: 'Alle i tekststykket' },
  'more.copyHint': { en: 'The passage, to paste elsewhere', da: 'Tekststykket, til at sætte ind et andet sted' },
  'more.shareHint': { en: 'The quote as a card to post', da: 'Citatet som et kort, du kan dele' },
  'more.pageHint': { en: 'This passage on its original page', da: 'Tekststykket på sin originale side' },
  // Notes & highlights in the new reader (docs/design/reader-redesign F139, F140; DATA.md § 6): the marks made in
  // another edition. The forms the package does not word itself (one mark, one kind only) are rows of their own, whole
  // sentences; the package's own form is S3's nr.notes.otherBoth.
  // The count line of a long list (N-18; F137, F138; the package words it only in its erratum): it counts entries
  // (highlights, notes and AI cards), "poster" in Danish.
  'notes.count': { en: '{entries} entries · {chapters} chapters', da: '{entries} poster · {chapters} kapitler' },
  'notes.otherHighlights': { en: '{h} highlights were made in {title}', da: '{h} fremhævninger blev lavet i {title}' },
  'notes.otherHighlight': { en: '1 highlight was made in {title}', da: '1 fremhævning blev lavet i {title}' },
  'notes.otherNotes': { en: '{n} notes were made in {title}', da: '{n} noter blev lavet i {title}' },
  'notes.otherNote': { en: '1 note was made in {title}', da: '1 note blev lavet i {title}' },
  'notes.otherHighlightNote': { en: '1 highlight and 1 note were made in {title}', da: '1 fremhævning og 1 note blev lavet i {title}' },
  'notes.otherHighlightNotes': { en: '1 highlight and {n} notes were made in {title}', da: '1 fremhævning og {n} noter blev lavet i {title}' },
  'notes.otherHighlightsNote': { en: '{h} highlights and 1 note were made in {title}', da: '{h} fremhævninger og 1 note blev lavet i {title}' },
  // The note card's format tools (new reader, NrNoteCard; production's NoteField names them in English only).
  'note.format': { en: 'Format', da: 'Formatering' },
  'note.bold': { en: 'Bold', da: 'Fed' },
  'note.italic': { en: 'Italic', da: 'Kursiv' },
  'note.bulletedList': { en: 'Bulleted list', da: 'Punktopstilling' },
  'color.gold': { en: 'Gold', da: 'Guld' },
  'color.rose': { en: 'Rose', da: 'Rosa' },
  'color.sage': { en: 'Sage', da: 'Salvie' },
  'color.sky': { en: 'Sky', da: 'Himmelblå' },
  'color.lavender': { en: 'Lavender', da: 'Lavendel' },

  // ── The cards (LabPhoneCards.tsx, LabPhoneCard.tsx, LabDesktopCard.tsx, LabApp.tsx) ──
  'card.explain': { en: 'Explain', da: 'Forklaring' },
  'card.simplify': { en: 'Simplify', da: 'Forenklet' },
  'card.factcheck': { en: 'Evaluate', da: 'Vurdering' },
  'card.counterpoint': { en: 'Counterpoint', da: 'Modargument' },
  'card.define': { en: 'Define', da: 'Definition' },
  'card.ask': { en: 'Ask', da: 'Spørgsmål' },
  'card.quiz': { en: 'Quiz me', da: 'Quiz mig' },
  'card.note': { en: 'Note', da: 'Note' },
  'card.talk': { en: 'Talk', da: 'Tal' },
  'card.primer': { en: 'Primer', da: 'Introduktion' },
  'card.summary': { en: 'Summary', da: 'Resumé' },
  // The book's people, opened from the title page's whole-book line (Anders, 16 Dec 2026).
  'card.characters': { en: 'Character gallery', da: 'Persongalleri' },
  'card.recap': { en: 'Recap', da: 'Tilbageblik' },
  'card.catchUp': { en: 'Catch me up', da: 'Bring mig ajour' },
  'card.delete': { en: 'Delete', da: 'Slet' },
  'card.deleteNote': { en: 'Delete note', da: 'Slet noten' },
  'card.deleteChapterNote': { en: 'Delete chapter note', da: 'Slet noten til kapitlet' },
  'card.close': { en: 'Close card', da: 'Luk kortet' },
  'card.loading': { en: 'Loading', da: 'Henter' },
  'card.followPlaceholder': { en: 'Ask a follow-up', da: 'Spørg videre' },
  'card.followLabel': { en: 'Follow up', da: 'Spørg videre' },
  'card.talkAbout': { en: 'Talk about this', da: 'Tal om det' },
  'card.send': { en: 'Send', da: 'Send' },
  'card.tryAgain': { en: 'Try again', da: 'Prøv igen' },
  // The signed-out daily AI ceiling is spent (labCompanion isGuestAiUsedUpNotice); the second line is the sign-in link.
  'card.guestAiUsedUp': { en: 'Free AI for guests is used up for today.', da: 'Den gratis AI for gæster er brugt op for i dag.' },
  'card.guestAiSignIn': { en: 'Sign in to keep going.', da: 'Log ind for at fortsætte.' },
  'card.retry': { en: 'Retry', da: 'Prøv igen' },
  'card.loadFailed': { en: 'The answer could not be loaded. Please try again.', da: 'Svaret kunne ikke hentes. Prøv igen.' },
  'card.youAreHere': { en: 'You are here', da: 'Du er her' },
  'card.soFar': { en: '{name} · {chapter} so far', da: '{name} · {chapter} indtil nu' },
  'card.copy': { en: 'Copy', da: 'Kopiér' },
  'card.copied': { en: 'Copied', da: 'Kopieret' },
  'card.noPrimer': { en: 'This book has no primer yet.', da: 'Bogen har ingen introduktion endnu.' },
  'card.people': { en: 'People', da: 'Personer' },
  'card.peopleSoFar': { en: 'People so far', da: 'Personer indtil nu' },
  'card.inPassage': { en: 'In this passage', da: 'I dette tekststykke' },
  'card.introducedBy': { en: 'Introduced by this passage', da: 'Introduceret i dette tekststykke' },
  'card.backTo': { en: 'Back to {name}', da: 'Tilbage til {name}' },
  'card.roleCentralFigure': { en: 'Central figure', da: 'Central skikkelse' },
  'card.roleMajorFigure': { en: 'Major figure', da: 'Vigtig skikkelse' },
  'card.roleSupportingFigure': { en: 'Supporting figure', da: 'Biperson' },
  'card.roleMinorFigure': { en: 'Minor figure', da: 'Mindre skikkelse' },
  'card.roleCentral': { en: 'Central', da: 'Central' },
  'card.roleMajor': { en: 'Major', da: 'Vigtig' },
  'card.roleSupporting': { en: 'Supporting', da: 'Biperson' },
  'card.roleMinor': { en: 'Minor', da: 'Mindre' },
  'quiz.right': { en: 'Right.', da: 'Rigtigt.' },
  'quiz.nearly': { en: 'Nearly.', da: 'Næsten.' },
  'quiz.notYet': { en: 'Not yet.', da: 'Ikke helt.' },
  'quiz.writing': { en: 'Writing questions…', da: 'Skriver spørgsmål…' },
  'quiz.checkFailed': { en: 'Couldn’t check that answer. Please try again.', da: 'Svaret kunne ikke tjekkes. Prøv igen.' },
  'quiz.yourAnswer': { en: 'Your answer', da: 'Dit svar' },
  'quiz.showAnswer': { en: 'Show answer', da: 'Vis svaret' },
  'quiz.askAboutAnswer': { en: 'Ask about your answer', da: 'Spørg om dit svar' },
  'quiz.next': { en: 'Next question →', da: 'Næste spørgsmål →' },
  'quiz.another': { en: 'Try another quiz', da: 'Tag en quiz mere' },
  'quiz.count': { en: '{n} of {total}', da: '{n} af {total}' },
  'quiz.score': { en: '{right} of {answered}', da: '{right} af {answered}' },
  'quiz.allShown': { en: '{n} of {n} shown', da: 'Alle {n} svar vist' },
  'note.placeholder': { en: 'Add a note…', da: 'Skriv en note…' },
  'note.chapterPlaceholder': { en: 'A note on this chapter', da: 'En note til kapitlet' },
  'note.chapterLabel': { en: 'Chapter note', da: 'Note til kapitlet' },
  'note.highlightLabel': { en: 'Highlight note', da: 'Note til fremhævningen' },

  // ── The desktop margin's cards (SourceMarginRail.tsx) ──
  'rail.move': { en: 'Move {label}', da: 'Flyt {label}' },
  'rail.drag': { en: 'Drag to move (⌥↑ ⌥↓)', da: 'Træk for at flytte (⌥↑ ⌥↓)' },
  'rail.minimise': { en: 'Minimise', da: 'Fold sammen' },
  'rail.open': { en: 'Open', da: 'Åbn' },
  'rail.delete': { en: 'Delete {label}', da: 'Slet {label}' },

  // ── A chapter's start (LabChapterHeading.tsx, the desktop margin's start card in LabApp.tsx, marginFirstHint.tsx) ──
  'start.wholeBook': { en: 'The whole book', da: 'Hele bogen' },
  'start.thisChapter': { en: 'This chapter', da: 'Dette kapitel' },
  'start.primer': { en: 'Primer', da: 'Introduktion' },
  'start.summary': { en: 'Summary', da: 'Resumé' },
  'start.catchUp': { en: 'Catch me up', da: 'Bring mig ajour' },
  'start.primerFor': { en: 'Primer for {title}', da: 'Introduktion til {title}' },
  'start.summaryOf': { en: 'Summary of {title}', da: 'Resumé af {title}' },
  'start.catchUpOn': { en: 'Catch me up on what came before {title}', da: 'Bring mig ajour med det, der kom før {title}' },
  'start.beforeYouStart': { en: 'Before you start', da: 'Før du begynder' },
  'start.chapterActions': { en: '{chapter} actions', da: '{chapter}: handlinger' },
  'start.firstHintDesktop': { en: 'Highlight any passage to have it explained, simplified, or to ask about it.', da: 'Markér et tekststykke for at få det forklaret eller forenklet, eller for at spørge om det.' },

  // ── A chapter's end (LabChapterEnd.tsx) ──
  'end.finished': { en: 'Chapter finished', da: 'Kapitlet er slut' },
  'end.summary': { en: 'Summary', da: 'Resumé' },
  'end.summaryAria': { en: 'Summary of this chapter', da: 'Resumé af kapitlet' },
  'end.quiz': { en: 'Quiz me', da: 'Quiz mig' },
  'end.quizAria': { en: 'Quiz me on this chapter', da: 'Quiz mig i kapitlet' },
  'end.next': { en: 'Next chapter', da: 'Næste kapitel' },

  // ── The foot line (LabApp.tsx, labPrefs.ts labReaderProgressLabel) ──
  'foot.chapterPages': { en: '{page} / {total} of chapter · {percent}%', da: '{page} / {total} i kapitlet · {percent} %' },
  'foot.bookPages': { en: '{page} / {total} of book · {percent}%', da: '{page} / {total} i bogen · {percent} %' },
  'foot.chapterPercent': { en: '{percent}% of chapter', da: '{percent} % af kapitlet' },
  'foot.bookPercent': { en: '{percent}% of book', da: '{percent} % af bogen' },
  'foot.overview': { en: 'Chapter reading overview', da: 'Overblik over kapitlet' },
  'foot.chapterPosition': { en: 'Chapter position', da: 'Sted i kapitlet' },
  'foot.bookPosition': { en: 'Book position', da: 'Sted i bogen' },
  'foot.throughChapter': { en: '{percent}% through this chapter', da: '{percent} % gennem kapitlet' },
  'foot.throughBook': { en: '{percent}% through this book', da: '{percent} % gennem bogen' },
  // ── Contents, search, Notebook, Reading now (LabContentsV2.tsx, LabBookSwitcher.tsx, LabApp.tsx): production's
  // English-only words, given Danish for the new reader's panels (slice S2; owner ruling on Danish, 8 Dec 2026). ──
  'contents.loading': { en: 'Loading contents…', da: 'Henter indhold…' },
  'contents.backToContents': { en: 'Back to contents', da: 'Tilbage til indhold' },
  'contents.searchField': { en: 'Search {title}', da: 'Søg i {title}' },
  'contents.searchPlaceholder': { en: 'Search book or chats…', da: 'Søg i bogen eller samtaler…' },
  'contents.onePassage': { en: '1 passage', da: '1 sted' },
  'contents.searchEmpty': { en: 'Search chapters, passages and chats.', da: 'Søg i kapitler, tekst og samtaler.' },
  'contents.noMatches': { en: 'No matches.', da: 'Ingen resultater.' },
  'contents.loadingText': { en: 'Loading passage text…', da: 'Henter teksten…' },
  'contents.textFailed': { en: 'Text could not be loaded.', da: 'Teksten kunne ikke hentes.' },
  'contents.historyLoading': { en: 'Loading saved conversations…', da: 'Henter gemte samtaler…' },
  'contents.historyLocal': { en: 'Showing conversations saved on this device. Cloud history is unavailable.', da: 'Viser samtaler gemt på denne enhed. Historikken i skyen kan ikke hentes.' },
  'contents.notebookCopied': { en: 'Notebook copied.', da: 'Noterne er kopieret.' },
  'contents.notebookCopyFailed': { en: 'Could not copy the Notebook. Download is still available.', da: 'Noterne kunne ikke kopieres. Du kan stadig hente dem.' },
  'contents.notebookDownloaded': { en: 'Notebook downloaded.', da: 'Noterne er hentet.' },
  'contents.readwiseDownloaded': { en: 'Downloaded. Add it at readwise.io/import_bulk.', da: 'Hentet. Tilføj filen på readwise.io/import_bulk.' },
  'contents.readwiseEmpty': { en: 'No highlights or notes to export yet.', da: 'Ingen fremhævninger eller noter at hente endnu.' },
  'contents.emptyHintTouch': { en: 'hold a passage to highlight it or write a note', da: 'hold på et tekststykke for at fremhæve det eller skrive en note' },
  'contents.chapterNote': { en: 'Chapter note', da: 'Kapitelnote' },
  'switcher.offline': { en: 'Showing books saved on this device.', da: 'Viser bøger gemt på denne enhed.' },
  'switcher.loading': { en: 'Loading your books…', da: 'Henter dine bøger…' },
  'switcher.unavailable': { en: 'That saved place is temporarily unavailable.', da: 'Det gemte sted kan ikke åbnes lige nu.' },
  'menu.followRequestsCount': { en: '{n} follow requests', da: '{n} venneanmodninger' },
  'sheet.offlineSaving': { en: 'Saving…', da: 'Gemmer…' },
  'sheet.makeOffline': { en: 'Make available offline', da: 'Gør tilgængelig offline' },
  'menu.aiResets': { en: 'Resets {date}', da: 'Nulstilles {date}' },
  'sheet.offlineSavingCount': { en: 'Saving… {done} of {total}', da: 'Gemmer… {done} af {total}' },
  // A saved place or link in a book removed from the library (editionAvailability.ts removedBooks): one quiet line, then the library.
  'notice.bookLeft': { en: 'That book has left the library.', da: 'Den bog er ikke længere i biblioteket.' },
  'notice.bookLeftLibrary': { en: 'Go to the library', da: 'Gå til biblioteket' },
  // ── The AI surfaces' production words outside this table, for the new reader (readerCopyAi.ts) ──
  ...READER_COPY_AI,
  // ── The new reader (docs/design/reader-redesign/), one file per slice: newReaderCopy/ ──
  ...NEW_READER_COPY,
} as const satisfies Record<string, ReaderCopyRow>

export type ReaderCopyKey = keyof typeof READER_COPY

/** One string in `lang`, its `{name}`s filled from `vars`; English where the language has no word of its own. */
export function readerText(lang: LanguageCode, key: ReaderCopyKey, vars?: Readonly<Record<string, string | number>>): string {
  const row: ReaderCopyRow = READER_COPY[key]
  const text = row[lang as Exclude<LanguageCode, 'en'>] ?? row.en
  return vars ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole)) : text
}

/** A whole number as the language writes it: "1,891" in English, "1.891" in Danish. */
export function readerNumber(lang: LanguageCode, value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString(lang === 'da' ? 'da-DK' : 'en-US')
}

/** A function bound to one language, for code that passes the words on. */
export type ReaderText = (key: ReaderCopyKey, vars?: Readonly<Record<string, string | number>>) => string
export function readerTextFor(lang: LanguageCode): ReaderText {
  return (key, vars) => readerText(lang, key, vars)
}
