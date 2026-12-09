# The reader's interface in Danish: the copy list

Danish step 2 ([CONCEPT.md](CONCEPT.md), row 2), approved to start by Anders on 3 Dec 2026: first this list for him to
check, then the build. Written by Claude without any translation service.

- **Scope:** only what a reader touches while reading: the top bar, the edition switch, the selection bar, the cards,
  the t menu and its sheets, a chapter's start and end, the foot line and free mode. Not the library, sign-in, account
  pages or the landing page.
- **Which language:** the reader's Sprog. Følg bogen (the default) gives a Danish edition Danish words; Dansk or English
  choose. English readers see exactly the English they see today.
- **Source:** the table below is generated from the copy table in the code, `app/src/i18n/readerCopy.ts` (one row per
  string, one column per language). A correction made there is a correction here.
- **Rules:** natural modern Danish, sentence case, "Tinct" unchanged, no invented book titles (titles and chapter names
  come from the edition files and `danishTitles.ts`). Words Tinct already shows in Danish are reused: Notesbog,
  Udseende, Resumé, Quiz mig, Indhold, Margen, Begge (`seo/pageCopy.ts`), Følg bogen, Dansk, Sprog.
- **How to check:** read the Danish column; a "?" in Notes marks a choice I was unsure of, with the alternative. Reply
  with the row's key and your word.

235 strings, 44 marked "?".

### The t menu

Code: labSuperMenu.ts, LabSuperMenu.tsx, freeMode.ts

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `menu.name` | Menu | Menu | The t button and the menu (screen reader) |  |
| `menu.close` | Close menu | Luk menuen | The dim behind the t menu (screen reader) |  |
| `menu.followRequest` | {label}, follow request waiting | {label}, en venneanmodning venter | The t button while a follow request waits (screen reader) | ? Tinct calls it a follow request; "venneanmodning" is the familiar word, "anmodning om at følge dig" the literal one. |
| `menu.chat` | Chat | Chat | t menu: Chat · Talk row; card and sheet buttons |  |
| `menu.talk` | Talk | Tal | t menu: Chat · Talk row; card and sheet buttons | ? "Tal" is short and fits the pair; alternatives "Samtale" or "Tal med". |
| `menu.chatOrTalk` | Chat or Talk | Chat eller tal | t menu: the Chat · Talk row (screen reader) | ? follows menu.talk. |
| `menu.summarize` | Summarize | Opsummér | t menu (an own PDF) |  |
| `menu.summarizeChapter` | Summarize this chapter | Opsummér dette kapitel | Free mode t menu |  |
| `menu.catchUp` | Catch me up | Bring mig ajour | The t menu | ? "Bring mig ajour" is the idiom; shorter alternative "Hvad er sket?". |
| `menu.notebook` | Notebook | Notesbog | The t menu |  |
| `menu.appearance` | Appearance | Udseende | The t menu |  |
| `menu.bookSettings` | Book settings | Bogindstillinger | The t menu |  |
| `menu.audioSettings` | Audio settings | Lydindstillinger | The t menu |  |
| `menu.aiSettings` | AI settings | AI-indstillinger | The t menu |  |
| `menu.readingAngle` | Reading angle | Læsevinkel | The t menu | ? "Læsevinkel" for reading angle; alternative "Læsefokus". |
| `menu.notSet` | Not set | Ikke valgt | t menu: Reading angle row, when none |  |
| `menu.library` | Library | Bibliotek | The t menu |  |
| `menu.yourBooks` | Your books | Dine bøger | The t menu |  |
| `menu.profile` | Profile | Profil | The t menu |  |
| `menu.createProfile` | Create profile | Opret profil | Free mode t menu |  |
| `menu.explainFigure` | Explain a figure | Forklar en figur | t menu (an own PDF; not wired yet) |  |

### The sheets: Appearance, Book settings, Audio settings

Code: labV2Sheet.ts, LabV2Sheet.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `sheet.close` | Close | Luk | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.done` | Done | Færdig | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.mainVersion` | Main version | Hovedudgave | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.compareVersion` | Compare version | Udgave til sammenligning | The sheets: Appearance, Book settings, Audio settings | ? "Udgave til sammenligning"; shorter "Sammenlign med". |
| `sheet.audiobookVersion` | Audiobook version | Lydbogsudgave | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.advanced` | Advanced settings | Flere indstillinger | The sheets: Appearance, Book settings, Audio settings | ? "Flere indstillinger" reads more naturally than "Avancerede indstillinger". |
| `sheet.font` | Font | Skrifttype | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.account` | Account | Konto | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layout` | Layout | Layout | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layoutMargin` | Margin | Margen | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layoutTwoPage` | Two-page | To sider | The sheets: Appearance, Book settings, Audio settings | ? "To sider"; alternative "Opslag". |
| `sheet.layoutCompare` | Compare | Sammenlign | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layoutMarginHint` | Flowing text with room for passage cards. | Løbende tekst med plads til kort i margenen. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layoutTwoPageHint` | Turn through two facing pages. | Bladr gennem to sider ad gangen. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.layoutCompareHint` | Read compatible versions side by side. | Læs to udgaver, der passer sammen, side om side. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.bookScroll` | Whole-book scroll | Rul gennem hele bogen | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.themeBook` | Book | Bog | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.themeLight` | Light | Lys | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.themeWhite` | White | Hvid | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.themeDark` | Dark | Mørk | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.themeEink` | E-ink | E-ink | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.textSize` | Text size | Tekststørrelse | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.bookFormat` | Book format | Bogformat | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.tinctBook` | Tinct book | Tinct-bog | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.originalPages` | Original pages | Originale sider | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.originalPagesHint` | Return to the PDF at this reading place. | Tilbage til PDF’en på dette sted. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.inAiSettings` | In AI settings | Under AI-indstillinger | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.none` | None | Ingen | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.showCompare` | Show compare | Vis sammenligning | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.compareNoVerses` | Side by side isn’t available for these two versions: they share no verse numbers to pair. | Side om side kan ikke bruges med de to udgaver: De har ingen fælles versnumre. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.compareNoChapter` | The {edition} doesn’t include this book, so there is nothing to compare here. | {edition} indeholder ikke denne bog, så der er intet at sammenligne her. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.compareNumbering` | These versions number this chapter differently (the Greek text adds verses), so Compare isn’t available here. | Udgaverne nummererer kapitlet forskelligt (den græske tekst har flere vers), så Sammenlign kan ikke bruges her. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.compareNoParagraphs` | Compare isn’t available for these two versions: their paragraphs don’t line up. | Sammenlign kan ikke bruges med de to udgaver: Deres afsnit passer ikke sammen. | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.followMain` | Follow main version | Følg hovedudgaven | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.missingBook` | Doesn’t include this book | Indeholder ikke denne bog | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.versesDiffer` | Verse numbers differ | Versnumrene er forskellige | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.paragraphsDiffer` | Paragraphs don’t line up | Afsnittene passer ikke sammen | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.difficulty` | Reading difficulty | Sværhedsgrad | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.aiGenerated` | AI-generated | Lavet med AI | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.text` | Text | Tekst | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.alignment` | Alignment | Justering | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.justified` | Justified | Lige margener | The sheets: Appearance, Book settings, Audio settings | ? "Lige margener" (justified) vs "Venstrestillet" (left); "Lige højremargen" is another option. |
| `sheet.left` | Left | Venstrestillet | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.lineSpacing` | Line spacing | Linjeafstand | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.paragraphSpacing` | Paragraph spacing | Afsnitsafstand | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.margins` | Margins | Margener | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.value` | {label} value | {label}, værdi | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.restore` | Restore defaults | Gendan standard | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.readingFont` | Reading font | Læseskrift | The sheets: Appearance, Book settings, Audio settings | ? "Læseskrift"; alternative "Skrift til læsning". |
| `sheet.accessibility` | Accessibility | Tilgængelighed | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.voice` | Voice | Stemme | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.female` | Female | Kvinde | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.male` | Male | Mand | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.speed` | Speed | Hastighed | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.shakespeareLayout` | Shakespeare layout | Opsætning af skuespil | The sheets: Appearance, Book settings, Audio settings | ? the plays' layout row; "Opsætning af skuespil". |
| `sheet.advancedBack` | Advanced | Flere indstillinger | The sheets: Appearance, Book settings, Audio settings | ? the back link from the font list; as sheet.advanced. |
| `sheet.verseLines` | Verse lines | Verslinjer | The sheets: Appearance, Book settings, Audio settings |  |
| `sheet.flowingText` | Flowing text | Løbende tekst | The sheets: Appearance, Book settings, Audio settings |  |

### The top bar and the edition switch

Code: LabApp.tsx header, LabFreeMode.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `top.backToLibrary` | Back to library | Tilbage til biblioteket | The top bar and the edition switch |  |
| `top.backTo` | Back to {place} | Tilbage til {place} | The top bar and the edition switch |  |
| `top.switchBooks` | Switch books, currently {title} | Skift bog, nu {title} | Top bar: book title button (screen reader) | ? screen reader only. |
| `top.contents` | Table of contents | Indhold | Top bar: chapter button (screen reader) |  |
| `top.contentsAt` | Table of contents, {chapter} | Indhold, {chapter} | Top bar: chapter button (screen reader) |  |
| `top.loadingAudio` | Loading audio options | Henter lydvalg | The top bar and the edition switch |  |
| `top.cancelAudio` | Cancel audio loading | Stop indlæsning af lyd | The top bar and the edition switch |  |
| `top.play` | Play | Afspil | The top bar and the edition switch |  |
| `top.pause` | Pause | Pause | The top bar and the edition switch |  |
| `top.appearance` | Reading appearance | Udseende | Desktop top bar: Aa |  |
| `top.edition` | Edition | Udgave | Free mode edition switch (screen reader) |  |
| `edition.original` | Original | Original | Free mode edition switch |  |
| `edition.modern` | Modern | Moderne | Free mode edition switch (Modern English) | ? only shown when Sprog is Dansk on a Modern English free-mode page. |
| `edition.both` | Both | Begge | Free mode edition switch (desktop) |  |

### The selection bar: phone

Code: LabPhoneBar.tsx) and desktop (SelectionDeskBar.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `bar.selection` | Selection | Markering | The selection bar: phone |  |
| `bar.ask` | Ask | Spørg | The selection bar: phone |  |
| `bar.explain` | Explain | Forklar | The selection bar: phone |  |
| `bar.simplify` | Simplify | Forenkl | The selection bar: phone |  |
| `bar.more` | More | Mere | The selection bar: phone |  |
| `bar.addNote` | Add note | Tilføj note | The selection bar: phone |  |
| `bar.editNote` | Edit note | Redigér note | The selection bar: phone |  |
| `bar.removeHighlight` | Remove highlight | Fjern fremhævning | The selection bar: phone | ? as bar.highlightIn. |
| `bar.highlightIn` | Highlight in {color} | Fremhæv med {color} | The selection bar: phone | ? "Fremhæv" for highlight (as Word); "Overstreg" is the pen word. |
| `bar.listen` | Listen from here | Lyt herfra | The selection bar: phone |  |
| `bar.askLabel` | Ask about this passage | Spørg om dette tekststykke | Desktop bar: Ask field; Ask card follow-up field |  |
| `bar.askPlaceholder` | Ask about this passage… | Spørg om dette tekststykke… | Desktop bar: Ask field |  |
| `bar.dictate` | Dictate | Diktér | Ask field and card follow-up: mic (screen reader) |  |
| `bar.sendQuestion` | Send question | Send spørgsmål | The selection bar: phone |  |
| `bar.keyHint` | {label} ({key}) | {label} ({key}) | Desktop bar: tooltip with the key |  |
| `more.define` | Define | Definér | The selection bar: phone |  |
| `more.factcheck` | Evaluate | Vurdér | The selection bar: phone | ? "Vurdér" for Evaluate (checks if a claim still holds). |
| `more.counterpoint` | Counterpoint | Modargument | The selection bar: phone |  |
| `more.quiz` | Quiz me | Quiz mig | The selection bar: phone |  |
| `more.gallery` | People so far | Personer indtil nu | The selection bar: phone |  |
| `more.copy` | Copy | Kopiér | The selection bar: phone |  |
| `more.share` | Share as image | Del som billede | The selection bar: phone |  |
| `more.page` | Show page | Vis siden | The selection bar: phone |  |
| `more.defineHint` | The word, as this text uses it | Ordet, som teksten bruger det | The selection bar: phone |  |
| `more.factcheckHint` | Does it still hold? Searches the web | Holder det stadig? Søger på nettet | The selection bar: phone |  |
| `more.counterpointHint` | The strongest objection to it | Den stærkeste indvending | The selection bar: phone |  |
| `more.quizHint` | A question about this passage | Et spørgsmål om tekststykket | The selection bar: phone |  |
| `more.galleryHint` | Everyone in this passage | Alle i tekststykket | The selection bar: phone |  |
| `more.copyHint` | The passage, to paste elsewhere | Tekststykket, til at sætte ind et andet sted | The selection bar: phone |  |
| `more.shareHint` | The quote as a card to post | Citatet som et kort, du kan dele | The selection bar: phone |  |
| `more.pageHint` | This passage on its original page | Tekststykket på sin originale side | The selection bar: phone |  |
| `color.gold` | Gold | Guld | The selection bar: phone |  |
| `color.rose` | Rose | Rosa | The selection bar: phone |  |
| `color.sage` | Sage | Salvie | The selection bar: phone | ? "Salvie" is the herb's colour name; plain alternative "Grøn". |
| `color.sky` | Sky | Himmelblå | The selection bar: phone | ? "Himmelblå"; plain alternative "Blå". |
| `color.lavender` | Lavender | Lavendel | The selection bar: phone |  |

### The cards

Code: LabPhoneCards.tsx, LabPhoneCard.tsx, LabDesktopCard.tsx, LabApp.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `card.explain` | Explain | Forklaring | The cards | ? Cards are named with nouns in Danish ("Forklaring · Kapitel 3"), the bar with verbs ("Forklar"). Say if you want verbs on the cards too. |
| `card.simplify` | Simplify | Forenklet | The cards | ? see card.explain; "Forenklet" (the passage simplified). |
| `card.factcheck` | Evaluate | Vurdering | The cards | ? see card.explain. |
| `card.counterpoint` | Counterpoint | Modargument | The cards |  |
| `card.define` | Define | Definition | The cards | ? see card.explain. |
| `card.ask` | Ask | Spørgsmål | The cards | ? see card.explain. |
| `card.quiz` | Quiz me | Quiz mig | The cards |  |
| `card.note` | Note | Note | The cards |  |
| `card.talk` | Talk | Tal | The cards |  |
| `card.primer` | Primer | Introduktion | The cards |  |
| `card.summary` | Summary | Resumé | The cards |  |
| `card.recap` | Recap | Tilbageblik | The cards | ? Recap is only the old name of a chapter-end card; "Tilbageblik" keeps it apart from Resumé. |
| `card.catchUp` | Catch me up | Bring mig ajour | The cards | ? as menu.catchUp. |
| `card.delete` | Delete | Slet | The cards |  |
| `card.deleteNote` | Delete note | Slet noten | The cards |  |
| `card.deleteChapterNote` | Delete chapter note | Slet noten til kapitlet | The cards |  |
| `card.close` | Close card | Luk kortet | The cards |  |
| `card.loading` | Loading | Henter | The cards |  |
| `card.followPlaceholder` | Ask a follow-up | Spørg videre | The cards |  |
| `card.followLabel` | Follow up | Spørg videre | The cards |  |
| `card.talkAbout` | Talk about this | Tal om det | The cards |  |
| `card.send` | Send | Send | The cards |  |
| `card.tryAgain` | Try again | Prøv igen | The cards |  |
| `card.guestAiUsedUp` | Free AI for guests is used up for today. | Den gratis AI for gæster er brugt op for i dag. | Chat (signed out, daily AI ceiling spent) | New 9 Dec 2026, for Anders to check |
| `card.guestAiSignIn` | Sign in to keep going. | Log ind for at fortsætte. | Chat (signed out, the sign-in link) | New 9 Dec 2026, for Anders to check |
| `card.retry` | Retry | Prøv igen | The cards |  |
| `card.loadFailed` | The answer could not be loaded. Please try again. | Svaret kunne ikke hentes. Prøv igen. | The cards |  |
| `card.youAreHere` | You are here | Du er her | The cards |  |
| `card.soFar` | {name} · {chapter} so far | {name} · {chapter} indtil nu | The cards |  |
| `card.copy` | Copy | Kopiér | The cards |  |
| `card.copied` | Copied | Kopieret | The cards |  |
| `card.noPrimer` | This book has no primer yet. | Bogen har ingen introduktion endnu. | The cards |  |
| `card.people` | People | Personer | The cards |  |
| `card.peopleSoFar` | People so far | Personer indtil nu | The cards |  |
| `card.inPassage` | In this passage | I dette tekststykke | The cards |  |
| `card.introducedBy` | Introduced by this passage | Introduceret i dette tekststykke | The cards |  |
| `card.backTo` | Back to {name} | Tilbage til {name} | The cards |  |
| `card.roleCentralFigure` | Central figure | Central skikkelse | The cards | ? character roles: "skikkelse" for figure. |
| `card.roleMajorFigure` | Major figure | Vigtig skikkelse | The cards | ? see card.roleCentralFigure. |
| `card.roleSupportingFigure` | Supporting figure | Biperson | The cards | ? "Biperson". |
| `card.roleMinorFigure` | Minor figure | Mindre skikkelse | The cards | ? see card.roleCentralFigure. |
| `card.roleCentral` | Central | Central | The cards |  |
| `card.roleMajor` | Major | Vigtig | The cards | ? for a non-person. |
| `card.roleSupporting` | Supporting | Biperson | The cards | ? for a non-person (a place, a thing). |
| `card.roleMinor` | Minor | Mindre | The cards |  |
| `quiz.right` | Right. | Rigtigt. | The cards |  |
| `quiz.nearly` | Nearly. | Næsten. | The cards |  |
| `quiz.notYet` | Not yet. | Ikke helt. | The cards |  |
| `quiz.writing` | Writing questions… | Skriver spørgsmål… | The cards |  |
| `quiz.checkFailed` | Couldn’t check that answer. Please try again. | Svaret kunne ikke tjekkes. Prøv igen. | The cards |  |
| `quiz.yourAnswer` | Your answer | Dit svar | The cards |  |
| `quiz.showAnswer` | Show answer | Vis svaret | The cards |  |
| `quiz.askAboutAnswer` | Ask about your answer | Spørg om dit svar | The cards |  |
| `quiz.next` | Next question → | Næste spørgsmål → | The cards |  |
| `quiz.another` | Try another quiz | Tag en quiz mere | The cards | ? "Tag en quiz mere"; alternative "Ny quiz". |
| `quiz.count` | {n} of {total} | {n} af {total} | The cards |  |
| `quiz.score` | {right} of {answered} | {right} af {answered} | The cards |  |
| `quiz.allShown` | {n} of {n} shown | Alle {n} svar vist | The cards | ? "Alle 3 svar vist" instead of a literal "3 af 3 vist". |
| `note.placeholder` | Add a note… | Skriv en note… | The cards |  |
| `note.chapterPlaceholder` | A note on this chapter | En note til kapitlet | The cards |  |
| `note.chapterLabel` | Chapter note | Note til kapitlet | The cards |  |
| `note.highlightLabel` | Highlight note | Note til fremhævningen | The cards | ? as bar.highlightIn. |

### The desktop margin's cards

Code: SourceMarginRail.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `rail.move` | Move {label} | Flyt {label} | The desktop margin's cards |  |
| `rail.drag` | Drag to move (⌥↑ ⌥↓) | Træk for at flytte (⌥↑ ⌥↓) | The desktop margin's cards |  |
| `rail.minimise` | Minimise | Fold sammen | The desktop margin's cards |  |
| `rail.open` | Open | Åbn | The desktop margin's cards |  |
| `rail.delete` | Delete {label} | Slet {label} | The desktop margin's cards |  |

### A chapter's start

Code: LabChapterHeading.tsx, the desktop margin's start card in LabApp.tsx, marginFirstHint.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `start.wholeBook` | The whole book | Hele bogen | A chapter's start |  |
| `start.thisChapter` | This chapter | Dette kapitel | A chapter's start |  |
| `start.primer` | Primer | Introduktion | A chapter's start |  |
| `start.summary` | Summary | Resumé | A chapter's start |  |
| `start.catchUp` | Catch me up | Bring mig ajour | A chapter's start | ? as menu.catchUp. |
| `start.primerFor` | Primer for {title} | Introduktion til {title} | A chapter's start |  |
| `start.summaryOf` | Summary of {title} | Resumé af {title} | A chapter's start |  |
| `start.catchUpOn` | Catch me up on what came before {title} | Bring mig ajour med det, der kom før {title} | A chapter's start | ? as menu.catchUp. |
| `start.beforeYouStart` | Before you start | Før du begynder | A chapter's start |  |
| `start.chapterActions` | {chapter} actions | {chapter}: handlinger | A chapter's start |  |
| `start.firstHintDesktop` | Highlight any passage to have it explained, simplified, or to ask about it. | Markér et tekststykke for at få det forklaret eller forenklet, eller for at spørge om det. | A chapter's start |  |
| `start.firstHint` | Press and hold any passage to have it explained, simplified, or to ask about it. | Hold fingeren på et tekststykke for at få det forklaret eller forenklet, eller for at spørge om det. | A chapter's start |  |

### A chapter's end

Code: LabChapterEnd.tsx

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `end.finished` | Chapter finished | Kapitlet er slut | A chapter's end | Screen reader only. |
| `end.summary` | Summary | Resumé | A chapter's end |  |
| `end.summaryAria` | Summary of this chapter | Resumé af kapitlet | A chapter's end |  |
| `end.quiz` | Quiz me | Quiz mig | A chapter's end |  |
| `end.quizAria` | Quiz me on this chapter | Quiz mig i kapitlet | A chapter's end |  |
| `end.next` | Next chapter | Næste kapitel | A chapter's end |  |

### The foot line

Code: LabApp.tsx, labPrefs.ts labReaderProgressLabel

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `foot.chapterPages` | {page} / {total} of chapter · {percent}% | {page} / {total} i kapitlet · {percent} % | The foot line | ? Danish puts a space before % ("15 %") and writes 1.891 for 1,891. |
| `foot.bookPages` | {page} / {total} of book · {percent}% | {page} / {total} i bogen · {percent} % | The foot line | ? as foot.chapterPages. |
| `foot.chapterPercent` | {percent}% of chapter | {percent} % af kapitlet | The foot line | ? as foot.chapterPages. |
| `foot.bookPercent` | {percent}% of book | {percent} % af bogen | The foot line | ? as foot.chapterPages. |
| `foot.overview` | Chapter reading overview | Overblik over kapitlet | The foot line |  |
| `foot.chapterPosition` | Chapter position | Sted i kapitlet | The foot line |  |
| `foot.bookPosition` | Book position | Sted i bogen | The foot line |  |
| `foot.throughChapter` | {percent}% through this chapter | {percent} % gennem kapitlet | The foot line |  |
| `foot.throughBook` | {percent}% through this book | {percent} % gennem bogen | The foot line |  |

### Talk's microphone messages (added 9 Dec 2026)

Code: i18n/talkMicrophoneCopy.ts, voice/microphoneRequest.ts, useLabAsk.ts, LabApp.tsx (the Talk notice)

| Key | English | Danish | Where it appears | Notes |
|---|---|---|---|---|
| `talk.mic.denied` | Microphone access is blocked. Allow it for this site in your browser settings and tap Talk again, or type your question. | Mikrofonen er blokeret. Tillad den for dette websted i browserens indstillinger, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice: microphone blocked, any other browser |  |
| `talk.mic.deniedChrome` | Microphone access is blocked. Tap the site settings icon in the address bar, then Microphone, Allow. Or type your question. | Mikrofonen er blokeret. Tryk på ikonet for webstedsindstillinger i adresselinjen, så Mikrofon og Tillad. Eller skriv dit spørgsmål. | The Talk notice: Chrome on a computer or Android | ? Chrome's Danish menu says "Mikrofon" and "Tillad". |
| `talk.mic.deniedSafariIos` | Microphone access is blocked. Tap aA in the address bar, then Website Settings, Microphone, Allow. Or type your question. | Mikrofonen er blokeret. Tryk på aA i adresselinjen, så Indstillinger for websted, Mikrofon og Tillad. Eller skriv dit spørgsmål. | The Talk notice: Safari on iPhone or iPad | ? Safari's Danish menu item is "Indstillinger for websted". |
| `talk.mic.deniedSafariMac` | Microphone access is blocked. In Safari, open Settings, Websites, Microphone, and allow this site. Or type your question. | Mikrofonen er blokeret. Åbn Indstillinger i Safari, så Websteder og Mikrofon, og tillad dette websted. Eller skriv dit spørgsmål. | The Talk notice: Safari on a Mac | ? Safari's Danish tab is "Websteder". |
| `talk.mic.missing` | No microphone was found. Connect one and tap Talk again, or type your question. | Der blev ikke fundet nogen mikrofon. Tilslut en, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.mic.busy` | The microphone is in use by another app or call. Close it and tap Talk again, or type your question. | Mikrofonen bruges af en anden app eller et opkald. Luk den, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.mic.constraints` | No microphone could start for Talk. Check that one is connected and on, then tap Talk again, or type your question. | Ingen mikrofon kunne starte til Tal. Tjek, at en er tilsluttet og slået til, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.mic.audioSession` | Audio is busy on this device. Stop other audio and tap Talk again, or type your question. | Lyden er optaget på enheden. Stop anden lyd, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.mic.timeout` | Microphone did not become ready. Answer the browser's microphone prompt and tap Talk again, or type your question. | Mikrofonen blev ikke klar. Svar på browserens spørgsmål om mikrofonen, og tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.mic.unavailable` | Couldn't start voice: this browser gives Talk no microphone. Type your question instead. | Tal kunne ikke starte: browseren giver ikke Tal adgang til en mikrofon. Skriv dit spørgsmål i stedet. | The Talk notice |  |
| `talk.mic.unknown` | The microphone could not start. Tap Talk again, or type your question. | Mikrofonen kunne ikke starte. Tryk på Tal igen, eller skriv dit spørgsmål. | The Talk notice |  |
| `talk.typeInstead` | Type instead | Skriv i stedet | The button beside a microphone message: opens the chat |  |

## Not in this PR yet: proposed Danish

These are in scope but not wired in the first PR (see the PR for why). Proposed now so you can check them in one go.

| Where | English | Danish (proposed) | Notes |
|---|---|---|---|
| Sprog: the note under its title (i18n/languages.ts) | Sproget, Tinct svarer på. | Sproget, Tinct svarer og vises på. | ? Sprog now sets the interface too, so the note could say so. Unchanged in this PR until you choose. |
| AI settings: title | AI settings | AI-indstillinger |  |
| AI settings: tabs | General / This book | Generelt / Denne bog |  |
| AI settings: length | Length: Brief / Standard / Detailed | Længde: Kort / Standard / Udførlig |  |
| AI settings: rows | Summary and Recap | Resumé og tilbageblik | ? follows card.recap. |
| AI settings | Reset to defaults | Nulstil til standard |  |
| AI settings: This book | Anything set here applies to this book only. | Det, du vælger her, gælder kun denne bog. |  |
| AI settings | Your instructions | Dine instruktioner |  |
| AI settings | Upload .md | Upload .md |  |
| AI settings | Loaded as context in every AI interaction: answers, explanations, summaries, quizzes and Talk. | Bruges som baggrund i alt, hvad AI’en laver: svar, forklaringer, resuméer, quizzer og Tal. |  |
| AI settings | Per action (optional): Explain, Ask, Primer, Summary, Recap, Quiz me, Counterpoint | Pr. handling (valgfrit): Forklar, Spørg, Introduktion, Resumé, Tilbageblik, Quiz mig, Modargument |  |
| AI settings: reading angle | Why you are reading this book, or what you want to get out of it. Every Explain, Ask, Primer and Summary in this book is written with it in mind. | Hvorfor du læser bogen, eller hvad du vil have ud af den. Alle forklaringer, svar, introduktioner og resuméer i bogen skrives med den for øje. |  |
| AI settings: reading angle field | For example: I’m preparing a seminar on this book. Or: I want to follow how the main character changes. | For eksempel: Jeg forbereder et seminar om bogen. Eller: Jeg vil følge, hvordan hovedpersonen forandrer sig. |  |
| AI settings: upload | The file was longer than {max} characters: its first {max} are kept. | Filen var længere end {max} tegn: De første {max} er gemt. |  |
| AI settings: upload | That file could not be read. Choose a .md or .txt file. | Filen kunne ikke læses. Vælg en .md- eller .txt-fil. |  |
| AI settings | Set reading angle / Same as General | Vælg læsevinkel / Som under Generelt |  |
| AI settings: mic | Dictate your reading angle / Stop dictation | Diktér din læsevinkel / Stop diktering |  |
| Cards: notices (labCopy.ts) | AI is resting — try again later. | AI’en hviler – prøv igen senere. |  |
| Cards: notices | Chat is unavailable right now. | Chatten er ikke tilgængelig lige nu. |  |
| Cards: notices | No answer — this question did not get through. | Intet svar – spørgsmålet kom ikke igennem. |  |
| Cards: notices | A reply is on the way. | Et svar er på vej. |  |
| Cards: notices | Your AI chat balance is empty. Top up to continue. | Din AI-saldo er brugt. Fyld op for at fortsætte. |  |
| Cards: own-book storage | This answer could not be saved. Copy the answer before leaving the reader. | Svaret kunne ikke gemmes. Kopiér svaret, før du forlader læseren. |  |
| Talk (the call) | Listening / Speaking / Connecting / Ready to speak / Stop talking | Lytter / Taler / Forbinder / Klar til at tale / Stop samtalen |  |
| Talk (the call) | Leave the conversation. | Forlad samtalen. |  |
| Listening | Preparing narration… / AI narration | Gør oplæsningen klar… / AI-oplæsning |  |

Also still English after this PR: server error messages shown in a card, the Notebook and Contents panels, the
save-your-place box for signed-out readers (it asks for an account), and the desktop bar's key letters (E, A, N, H stay
the English initials).
