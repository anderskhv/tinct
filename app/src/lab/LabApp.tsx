import { book3dOn, book3dUp, leafFirst } from './book3dSeam'
import { pageLocation } from './readerFrame'
import { readingChatTurns, readingChatFocusTurn, freshAskConversation, freshAskTurns, type FreshAsk } from './readingChatTurns'
import { useReadingScrollActivity } from './sharedReader/useReadingScrollActivity'
import { ReaderNotebookIcon } from './ReaderNotebookIcon'
import { bibleBookTransition } from '../narration/bookTransition'
import { highlightMenuBoxes, highlightMenuHasKeyboard, selectionMenuScrollGone, watchHighlightMenuLeave } from './labHighlightMenuLeave'
import { consumeDismissGesture } from '../utils/consumeDismissGesture'
import { useRecapPreparation } from './useRecapPreparation'
import type {ChapterSelectionPart,SelectionChapter} from './labChapterSelection'
import { readNarrationReplay, storeNarrationReplay } from './narrationReplayCache'
import { useDesktopCommands, useDesktopAppearance } from '../desktopCommands'
import { lookupWordAtPoint } from './labLookupWord'
import { markedOccurrence } from './labDefineOccurrence'
import { registerLoadedChapter } from './labPoetry'
import { useBackCloses } from './useBackCloses'
import { editionHold, isBookRemoved, TEMPORARY_HOLD_NOTICE } from '../data/editionAvailability'
import { EditionHoldPanel } from './EditionHoldPanel'
import { BOOK_LEFT_PAUSE_MS, BookLeftNotice, goToLibraryFromRemovedBook } from './BookLeftNotice'
import { usesRetainedBella } from '../narration/bellaRetention'
import { ReadIcon, ChatIcon, TalkIcon, LoadingIcon, LibraryBackIcon } from './LabReaderIcons'
import { useDesktopDockPlacement } from './labAudioDock'
import { isAudioHeld } from '../data/audioAvailability'
import { useCharacterCards } from '../services/characters/useCharacterCards'
import { useLabAutoOffline } from './useLabAutoOffline'
import { useLabLibraryWarm } from './useLabLibraryWarm'
import { offlineEditionKeys } from './labOfflineBook'
import { footnotesInHand, useChapterFootnotes, type PlacedFootnote } from './labFootnotes'
import { LabFootnote, type OpenFootnote } from './LabFootnote'
import { namesakesAt, resolveCharacter, wordSelectionOffsets } from '../services/characters/characterCards'
import { LabBookSwitcher } from './LabBookSwitcher'
import { LabWait } from './LabWait'
import { LabChapterEnd } from './LabChapterEnd'
import { LabChapterNoteEditor } from './LabChapterNoteEditor'
import { useFinishedCard } from '../social/useFinishedCard'
import { CHAPTER_CHAT_MESSAGES, createChapterChatRequest, recapHighlightPassages } from './labChapterChat'
import { LabDesktopPaginator, type LabLeafCapacity } from './LabDesktopPaginator'
import { cloneElement, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type ReactElement, type ReactNode, type MutableRefObject, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { sourceAuthorship, withAuthorship } from '../companion/authorship'
import {
  applyNarrationPilotFlag,
  ensureNarration,
  ensureOwnNarration,
  fetchNarrationPilotInfo,
  initialNarrationPilotInfo,
  narrationPilotApplies,
  narrationPilotFlag,
  resolveNarrationVoice,
  type NarrationPilotInfo,
  type NarrationParagraphResult,
} from './labNarration'
import { narrationLanguage } from '../narration/narrationCore'
import { readSupabaseAccessToken } from './labAuth'
import { useLabFunnel } from './useLabFunnel'
import { useLabListenReport } from './useLabListenReport'
import { useLabListenTrial } from './useLabListenTrial'
import { listenTrialUsedToday } from './labListenTrial'
import { trackFunnel, trackFunnelOnce } from '../utils/funnel'
import { apiUrl } from '../utils/apiUrl'
import { useNarrationPrefetch } from './useNarrationPrefetch'
import { useVoicePersonaSync } from './useVoicePersonaSync'
import { useAiSettingsAccountSync } from './labAiAccount'
import { useSelectionActions } from './labSelectionActions'
import { aiPrefsFor, setAiSettingsBook, useAiSettings, writeReplyLanguageChoice } from './labAiPrefs'
import { aiReplyLanguage } from '../aiSettings'
import { ENGLISH, editionLanguage, languagePackage } from '../i18n/languages'
import { readerNumber, readerTextFor, type ReaderCopyKey } from '../i18n/readerCopy'
import { ReaderLanguageContext } from '../i18n/useReaderCopy'
import { parseReplyLanguageChoice, resolveReplyLanguage } from '../companion/replyLanguage'
import { readerEditionChoices } from '../social/readingLanguages'
import { LanguageNoticeContext, readReadingLanguages, replyLanguageMenuLanguages, useLanguageNotice } from './labLanguageNotice'
import { useSwipeDownClose } from './useSwipeDownClose'
import { flushSync } from 'react-dom'
import { readerPreviewSearch } from '../../public/lab/library-model.js'
import { sharedReaderDestination } from './sharedReader/sharedReaderFlag'
import { phoneOwnElsewhere } from './phoneOwnStart'
import { ContinuousReader } from './sharedReader/ContinuousReader'
import { BookScrollReader, type BookScrollControl } from './sharedReader/BookScrollReader'
import { BOOK_SCROLL_DEVICE_KEY, bookScrollSwitch, bookScrollUnit } from './sharedReader/bookScroll'
import { refreshSiteAdmin } from './labSiteAdmin'
import { useBookScrollChapters } from './sharedReader/useBookScrollChapters'
import { useCrossEditionMarks } from './sharedReader/crossEditionMarks'
import { answerLead, foldedPreview } from './sharedReader/cardPreview'
import { pdfReaderViewUrl } from './userBook/pdfReaderHandoff'
import { marginChapterBoundary, marginSourceWord, type MarginSourceAnchor } from './sharedReader/marginSource'
import { withConvertedNote, askCardSource, isSourcePoint } from './sharedReader/sharedReaderCards'
import { SourceMarginRail, type SourceMarginEntry } from './sharedReader/SourceMarginRail'
import { noteYFromPlace, notePlaceFromY, orderOfPlace, placeApplies } from './notes/notePlace'
import { LabFigurePreview } from './LabFigurePreview'
import { LabInlineMarkdown } from './LabMarkdown'
import { LabDesktopCard } from './sharedReader/LabDesktopCard'
import { acceptContinuousReaderPlace, type ContinuousReaderEpoch } from './sharedReader/continuousReaderEpoch'
import { leaveForLibrary } from './labLeaveForLibrary'
import { LAB_COPY } from './labCopy'
import { fetchAiAllowance } from './labAiAllowance'
import { PLAN_LIMIT_EVENT, type PlanLimitDetail, type PlanNote } from './planLimit'
import {
  LAB_DESKTOP_PANES,
  labShouldAutofocusComposer,
  labPageMapFitsShell,
  bindLabVisualViewportHeight,
  isLabPhoneSurface,
  shouldShowLabPhoneFooter,
  LAB_CONNECTING_FAIL_MS,
  labAfterTalk,
  labPhoneBarMode,
  labShowPhoneBar,
  labShowReaderRail,
  labStatusLine,
  labVisibleChrome,
  afterLabPaint,
  LAB_OVERFLOW_CLEAR_PX,
  labPageFitsPaint,
  labPageGeometryChanged,
  labBarMoved,
  measureLabBarTop,
  measureLabOnScreenBarTop,
  describeLabOnScreenBarTop,
  measureLabPageMetrics,
  measurePaintedOverflow,
  labPaginationPaintRoot,
  stabilizeLabPageMetrics,
  labKeyboardPageDirection,
  labUndoShortcut,
  labFindShortcut,
  nextPaintShrinkTo,
  type LabPageAdjust,
  type LabPageMetrics,
  type LabChromeState,
  type LabReturnTo,
  LAB_PHONE_QUERY,
  labPageTurnAffordance,
  labPageTurnSurfaceEnabled,
  labNeedsGestureAudioUnlock,
  labPhoneSurfaceInput,
  labAppearanceDevice,
  labAppearanceDeviceInput,
} from './labChrome'
import { LabContentsV2, type LegacyOwnEpubNotebookItem } from './LabContentsV2'
import { readAloudText } from './userBook/noteMarks'
import type { OwnTextCardsSync } from './userBook/ownTextCardsSync'
import { userBookEditionKey as ownSourceEditionKey } from './userBook/userBookSource'
import type { ContentsPlace } from './labContents'
import { readLabBookChat } from './labChatHistory'
import { answerSaveDetails } from './labSaveDiagnostics'
import { labChapterStatuses } from './labChapterStatus'
import { loadChapterText, readDeviceReadingMemory } from '../readingMemory'
import { useAuth } from '../hooks/useAuth'
import { useLabReadingYear } from './useLabReadingYear'
import { LabSuperButton } from './LabSuperButton'
import { LabSuperMenu } from './LabSuperMenu.tsx'
import { installLayoutTraceListeners, layoutTrace, layoutTraceOn, setLayoutTraceOpenGetter, tracePage, tracePainted } from './labLayoutTrace'
import { LabLayoutTraceCopy } from './LabLayoutTraceCopy'
import { LabV2Sheet, type LabV2SheetProps } from './LabV2Sheet.tsx'
import type { NrSettingsProps } from './newReader/panels/NrSettings'
import { PhoneIcon } from './marginPhone/LabPhoneCard'
import { BOOK_SUMMARY_TITLE, CATCH_UP_TITLE, LabCatchUpSheet } from './LabCatchUpSheet'
import { BOOK_CHARACTERS_TITLE, BOOK_PRIMER_TITLE, LabBookPrimerSheet, useBookPrimerAvailable } from './LabBookPrimerSheet'
import { LabOwnCatchUpSheet, OWN_CATCH_UP_ENTRY_TITLE } from './userBook/LabOwnCatchUpSheet'
import { getLibraryMeta } from '../data/libraryTaxonomy'
import { bookHasCharacters, CHARACTER_GALLERY_OFFERED } from './labBookCharacters'
import { useNrOpeningBusy } from './useNrOpeningBusy'
import { LabFigureCard } from './LabFigure'
import { figureReadingText, type LabFigure } from './labFigures'
import { figureImageBlock } from './labFigureImage'
import { LabShareSheet, type LabShareTarget } from './LabShareSheet'
import { OWN_BOOK_PRIMER_CHAPTER, type OwnChapterNotesSource } from './userBook/ownChapterNotes'
import { LabChapterNotesSheet } from './LabChapterNotesSheet'
import { CHAPTER_SUMMARY_KIND, chapterNotesText, chapterNotesTitle, saveExplanation, storedChapterNotes } from './labChapterNotes'
import type { ChapterNotesBeat, ChapterNotesKind, ChapterNotesRequest } from '../chapterNotes'
import { WHOLE_BOOK_SCOPE, bookScope, bookScopeName, notesScopeSlug } from '../chapterNotes'
import { LAB_V2_VERSION_PILL_MS, labPrefsForMainEdition, type LabV2SheetLayer } from './labV2Sheet'
import { formatModernPrice, markPendingPurchase, MODERN_EDITION_KEY, MODERN_PREMIUM_REQUIRED, startModernCheckout, useLabModernEdition, type ModernVisible } from './labModernEdition'
import { LabModernReadyNotice, LabModernWait, MODERN_WAIT_COPY } from './LabModernWait'
import { cancelModernCheckout } from './labModernEditionApi'
import { CARDS_COPY } from '../cards/cardsCopy'
import { isPublicBookId, modernEditionsEnabled } from '../../public/lab/public-books.js'
import { LAB_SUPER_FIRST_VIEW_DELAY_MS, LAB_V2_PLAY_PX } from './labSuperGlyph'
import type { LabSuperMenuId } from './labSuperMenu'
import {
  labLineHeight, labMarginScale, labParagraphGap,
  LAB_LIBRARY_URL,
  labLibraryIntroductionUrl,
  bibleEditions,
  labFontFamilyCss,
  labFontMetrics,
  labReadingFont,
  labDesktopDefaultFontSize,
  labReadingFontSize,
  labFootProgress,
  labBookPageEstimate,
  labChapterWordWeights,
  labPageFolio,
  labReaderProgressLabel,
  readStoredWordsPerPage,
  proseChapter,
  MIN_WORDS_PER_PAGE,
  storeWordsPerPage,
  defaultReaderProgressMode,
  readStoredReaderProgressMode,
  storeReaderProgressMode,
  initialLabCompareView,
  readStoredCompareView,
  storeCompareView,
  LAB_PROGRESS_HOLD_MS,
  editionLabelFor,
  readLabPrefs,
  writeLabPrefs,
  syncLabAudioEdition,
  effectiveLabAudioEdition,
  migrateLabPrefsEditions,
  selectableLabEditions,
  type LabPrefs,
  type LabAppearanceProfile,
  type LabReaderProgressMode,
  labSignInUrl,
} from './labPrefs'
import { consumeCardParam } from '../cards/cardsBoot'
import { useFollowRequests } from '../social/useFollowRequestDot'
import { markRequestsSeen, menuRequest, readSeenRequests, type MenuRequest } from '../social/followRequests'
import { socialAction, type FindRow } from '../social/friendsClient'
import { LabMenuRequest, type MenuFollowBack } from './LabMenuRequest'
import type { CardName } from '../cards/cardRoutes'
import { savedPlaceFallbackEditionKey } from '../data/editionDefaults'
import { matchingAudioEditions, resolvedAudioIsAvailable } from '../utils/audioEditionSelection'
import { labLayoutOverride } from './labRoute'
import { chapterAnchorMap, loadEditionAnchors, mapPlaceThroughAnchors } from './labEditionAnchors'
import { chapterEditionKey, chapterWordFraction, editionSwitchReturn, leadingPreface, mapPlaceByWords, rememberEditionSwitch } from './labEditionSwitch'
import { biblePlaceWritable, mapPlaceByVerse, nearestPlace, placeInText } from './labVersePlace'
import { bibleRestoreRepair } from './labBibleRestore'
import { nextOpeningCacheKey } from './labNextOpening'
import { holdPlaceWrite, labRestoreChapterKey, restoreLanded, restoreRetryIndex, restoreTargetFor, restoreTargetIn, type LabRestoreView, type LabRestoreWatch } from './labRestoreTarget'
import { sameListenPlace, voiceReadingPlace, voiceSaveStep, voiceStep, type ListenPlace, type ListenSaveMark } from './labListenPlace'
import { useLabDictation } from './useLabDictation'
import { cardInMargin, cardShownMessages } from './marginPreview/marginPreviewCards'
import { buildDictationKeyterms } from './labDictationKeyterms'
import { LabAskPane } from './LabAskPane'
import { LabNativePaginator, shrinkNativePageAfterPaint, type LabNativeMapProgressReader } from './LabNativePaginator'
import { LabChapterCover } from './LabChapterCover'
import { LabVoiceActionPanel } from './LabVoiceActionPanel'
import { LabVoiceCall } from './LabVoiceCall.tsx'
import { LabAudioSpeedPopover } from './LabAudioSpeedPopover.tsx'
import { LabVoiceDesktopPanel, LabVoicePill } from './LabVoiceDesktop.tsx'
import { labCallRestore, labCallView, type LabCallAnchor } from './labVoiceCall'
import { LabPageMeasurePaint, LabPassage, labPassageScrolledToTopThisCommit } from './LabPassage'
import { LabInTheBook } from './LabInTheBook'
import { editionDifficulty, readerEditionLabel } from './editionDifficulty'
import { bibleEditionHasChapter, bibleVerseNumbersCorrespond } from '../data/bibleEditionChapters'
import { withTextRetries } from './labTextRetry'
import { usePrintCommand } from './print/printShortcut'
import { bibleBookOpeningTitle, bibleFallbackSource, loadLabBookSource, nextLabChapter, prevLabChapter, prefetchLabChapterTexts, type LabMark, type LabSource } from './labSource'
import { bootLabReading, remoteResumeAudioEditionKey, remoteResumeSelection, useLabPositionSync } from './useLabPositionSync'
import { readCachedSupabaseUser, readLabLibraryBootSnapshot, snapshotWithReaderPlace, writeLabLibraryBootSnapshot } from './labLibraryBoot'
import { LAB_THEME_PAPER, READER_BOOT_POSITION_PREFETCH } from './readerBoot'
import { hyphenLangForEdition, loadHyphenator } from './labHyphenate'
import { markOpeningEntered } from './firstVisitHistory'
import { firstOpeningForPage, modernReturnHandoff } from './labReaderHandoff'
import { LAB_READER_HANDOFF_KEY, consumeLabReaderHandoffForPage, deepLinkViewForPage, linkedEditionForPage, modernReturnForPage, sharedLinkForPage, pendingLabSourceForHandoff, prefsFromLabReaderHandoff, prefsFromLabResumePlace, releaseLabReaderHandoffForPage, savedPlaceForMissingChapter, sceneHandoffForPage, type PageSceneHandoff } from './labReaderHandoff'
import { chosenDesktopReaderLayout, defaultDesktopReaderLayout, desktopLayoutDevice, initialDesktopReaderLayout, marginReaderFirstLine, marginTextStayed, marginReaderRoom, printsFromMenu, readerDeviceClass, readsMarginOnHandheld, storeDesktopReaderLayout, type DesktopLayoutDevice, type DesktopReaderLayout } from './labDesktopLayout'
import { marginPreviewOptedIn } from './marginPreview/marginPreviewFlag'
import { isMarginPreviewBook, marginPreviewReturnHref } from './marginPreview/marginPreviewModel'
import { LAB_INITIAL_CLOUD_WAIT_MS, accountLabPositionRecord, biblicalBookId, recentChapterPlace, type LabBookPlace, type LabReaderStateSnapshot } from './labPosition'
import { furtherPlaceLabel, furtherPlaceTarget, type FurtherPlace } from './labFurtherPlace'
import { isResumeListenCommand, resolveLabPlaybackSkip, type LabPlaybackSkip } from './labAsk'
import { LabParagraphListen, LISTEN_OFFER_MS } from './LabParagraphListen'
import { boxOnScreen, firstSentenceStartOnPage, firstSentenceStartOnScreen, sentenceStartTest, type ScreenWord, type SentenceStartTest } from './labListenFromHere'
import { isPlayText, isPlayBook } from './labVerseLines'
import { paragraphSetRagged, titleCreditLines } from './labParagraphStyle'
import { adjacentPageIndex, applyPaintShrink, canUseLabPageBudget, chapterHearingPages, chapterPageSegments, chapterPageTail, clampedChapterProgress, cutPageTailTo, followOnReadingPage, growPageByFirstOmittedWord, growPageByWords, growPaintedPageIfSlack, labChapterPageStartPercent, labChapterPercentAtPlace, labChapterProgress, labNavPageList, labPageBudgetFromMetrics, leftoverWordCount, listeningSentenceStart, pageAnchorOf, pageIndexForPlace, reflowAfterCut, restorePageIndexForAnchor, sameChapterPages, snapShrinkEndToSentence, spreadIndexForPlace, tokenizeHearingWords, type ChapterHearingPage } from './labHearing'
import { SelectionPopup, type PopupMode, type SelectionInfo } from '../components/reader/SelectionPopup'
import { useDefine } from '../components/reader/useDefine'
import { defaultPopupMode } from '../components/reader/selectionPopupMode'
import type { ChatConversation, HighlightColor } from '../types'
import { buildHighlightRange, isLabChapterNote, labHighlightContinued, notesOnPassage, type LabHighlight, type LabHighlightColor, type LabHighlightRange } from './labHighlights'
import { TRY_DEMO, TRY_DEMO_DESKTOP_FONT_SIZE, tryDemoTell, useTryDemo, type TryDemoHandles } from './tryDemo/tryDemo'
import { MarginFirstHint, marginStartCard } from './marginFirstHint'
import { FREE_MODE, FREE_MODE_COMMANDS, FREE_MODE_HOME, FREE_MODE_HOME_NAME, FREE_MODE_REF, freeModeAllowsAccountPrompt, freeModeBothMain, freeModeEditionFor, freeModeEditions, freeModeMenuRows, freeModeSourceLine, otherFreeModeEdition, withFreeMode } from './freeMode/freeMode'
import { freeModeAiRowKey, pressFreeModeAiRow } from './freeMode/freeModeAiRows'
import { LabFreeModeEditions, LabFreeModePhoneBand } from './freeMode/LabFreeMode'
import { FreeModeSourceContext } from './freeMode/freeModeContext'
import { useLabHighlights } from './useLabHighlights'
import { labHighlightUndoMessage } from './labHighlightUndo'
import { useLabAsk } from './useLabAsk'
import { readLabPositionLocal } from './labPositionStore'
import { markReaderLoadTrace } from '../utils/readerLoadTrace'
import { LabAccountSheet } from './LabAccountPrompt.tsx'
import { rememberSignInBook } from './signInEntry'
import { LabSavePlaceWelcome, SavePlaceContext, type SavePlaceReader } from './LabSavePlaceBox'
import { markWelcomeBackSeen, previousReadingAtThisLoad, readSavePlace, welcomeBackDue } from './labSavePlace'
import { isGuestAiUsedUpNotice } from './labCompanion'
import { clearLabAiActionCount, labCurrentPath, labSignInHref, type LabAccountPromptRequest } from './labAccountPrompt'
import { narrationBridgeUrls, openingCueOutcome, useLabListen, type NextChapterAudio } from './useLabListen'
import { labComparePassagePages, mapLabCompareAnchor, mapLabCompareEnd, type LabCompareAnchor } from './labCompare'
import { buildVerseAlignment, needsVerseAlignment } from './labVerseAlignment'
import {
  createLabVoiceToolAdapter,
  getLabVoiceReadingHistory,
  type LabVoiceActionEntry,
  type LabVoiceViewSnapshot,
  shouldResumePlaybackAfterNavigation,
  type LabPlaybackNavigationOutcome,
} from './labVoiceControls'
import type { VoiceTinctView } from '../voice/tinctTools'
import { isShakespearePhone } from './labShakespeare'
import { BOOKS, getBook } from '../data/bookRegistry'
import { useLabReadingMemory } from '../readingMemory/useLabReadingMemory'
import { isUserBookId, ownBookOpenUrl, USER_BOOKS_SHELF_URL, userBookHex } from './userBook/userBookId'
import { crossingBack, keepSpreadCrossing, readSpreadCrossings, spreadRetreatLanding, type SpreadCrossing, type SpreadRetreat } from './spreadRetreat'
import { registerUserBook, registeredUserBook, userBookLabSource } from './userBook/userBookSource'
import { userBookLangAttribute } from './userBook/userBookLanguage'
import { readUserBookPlace, writeUserBookPlace } from './userBook/userBookPlace'
import { flushOwnPlaces, noteOwnPlace, notePdfPlace } from './userBook/ownSync'
import { choosePdfPageAt, PDF_PAGES_EDITION_KEY, showPdfPageAt } from './userBook/pdfEditions'
import { chooseEpubMargin, EPUB_MARGIN_EDITION_KEY } from './userBook/epubView'
import type { LoadedUserBook } from './userBook/userBookStore'
import { readerMediaSession, readerMediaMetadata } from '../utils/readerMediaSession'
import { useHeardBookTitle } from './useHeardBookTitle'
import { continueHandoff } from '../preReader/continueHandoff'
import { ownQuickBookRows, quickBookCompletedIds, quickBookPositions, quickBookRows, withOwnBookRows, type QuickAddedBooks, type QuickBookCatalogueEntry, type QuickBookRow } from '../preReader/quickBookSwitcher'
import { ownContinueReading, readOwnShelf } from './userBook/ownShelf'
import { keepContinueListing, noteContinueTurn, ownPlaceAt, readContinueGate, syncContinueGate } from '../preReader/continueGate'
import { ownReadingNowWithAccount } from './userBook/ownSync'
import { loadShelfMembership, readShelfMembership, readShelfChoices } from '../libraryTwoSaved'
import { coverArtSrc, resolveBookCover } from '../../public/lab/book-cover.js'
import { READER_FIRST_PAGE_EVENT } from '../utils/registerReaderOffline'
import { fetchPublicBooksIndex, mentionsPublicBook, registeredPublicCover, registeredPublicEntries } from '../utils/publicBooks'
import { useReadingAngle } from './labReadingAngle'
import { MarginPhoneContext, catchUpAvailable, unitName, type MarginPhonePills } from './marginPhone/marginPhoneContext'
import { LabPhoneBar, lastHighlightColor, type PhoneMoreId } from './marginPhone/LabPhoneBar'
import { LabPhoneCard, PhoneAnswer } from './marginPhone/LabPhoneCard'
import { flashNotebookPassage } from './marginPhone/flashNotebookPassage'
import { markPhoneCardPassage, onlyFieldEdits, type PhoneCardRange } from './marginPhone/phoneCardPassage'
import { createDraftStore, WithDraft } from './labDraftStore'
import { liveCardFollowupTurns, PHONE_CARD_NAMES, phoneCardName, PhoneCharacterBody, PhoneFollowField, PhoneNoteBody, PhonePassageBody, PhoneThread, PhoneQuizBody, PhoneStreamAnswer, PhoneTalkFrame, type PhoneCard, type PhonePassage } from './marginPhone/LabPhoneCards'
import { contextualLookupPreview } from '../components/reader/contextualLookup'
import { DefinitionWithHeadword, SavedDefineAnswer, headwordRepeatsSelection } from '../components/reader/DefinitionFallback'
import './lab.css'
import { NewReaderSeamContext, ReaderLoadRecovery, loadNewReaderLater, newReaderAiFailed, newReaderCore, newReaderOpening, newReaderPanels, newReaderPanelsSettled, requestNewReaderPanels, onNewReaderOpening, onNewReaderPanels, useNewReaderAi, useNewReaderLater } from './newReaderSeam'
import { loadNewReaderMarking, newReaderMarking, newReaderMarkingSettled, onNewReaderMarking } from './newReaderMarkingSeam'
import type { NrLayout, NrSeam } from './newReader/core/seam'
import type { NrPassageKind } from './newReader/ai/cards/NrPassageCard'
import type { NrNeighbour } from './newReader/audio/NrPageSlide'
import type { ChapterPages, NrBeside, NrPull, Spread, SpreadBeside } from './newReader/core'
import type { FrontFold } from './newReader/opening/frontFold'
import { newReaderCarried } from './newReader/newReaderFlag'

const PHONE_QUERY = LAB_PHONE_QUERY

type LabFullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

type LabFullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}

function phoneSurfaceInput(layoutOverride: ReturnType<typeof labLayoutOverride>) {
  return labPhoneSurfaceInput(layoutOverride)
}

/** How long the first page's fade-in class stays; the animation itself is shorter (lab.css). */
const LAB_FIRST_REVEAL_MS = 400
/** Listen from here's pills wait for the view to rest this long off the voice (no settle delay before them). */
const LISTEN_PILLS_SETTLE_MS = 500
/** Longest a page turn waits for the rest of a head-first chapter map before using the one it has. */
const LAB_HEAD_FIRST_HOLD_MS = 3000
/** The longest the old spread is held for a chapter to be laid out, ms; then the bars of a chapter on its way take its place. */
const NR_TURN_WAIT_MS = 2000
/** Turns waiting in line (LabApp `nrTurnsToCome`): how many at most, how often the line is looked at, and when one is given up. */
const NR_TURNS_TO_COME = 12, NR_TURNS_LOOK_MS = 40, NR_TURN_GIVEN_UP_MS = 4000
/** How often a held page turn asks the paginator whether the page it wants is laid out yet. */
const LAB_HEAD_FIRST_POLL_MS = 60
/** Whether the map on screen is a head-first map whose rest is still being laid out (LabNativePaginator `headFirst`). */
function headFirstPending(since: number): boolean {
  return since > 0 && performance.now() - since < LAB_HEAD_FIRST_HOLD_MS
}
/** Longest the first text waits for hyphenation patterns before paging without them. */
const LAB_HYPHENATION_WAIT_MS = 300
/** How long the text of a newer place may take before the reader is told it cannot be shown. */
const LAB_REMOTE_PLACE_WAIT_MS = 10_000
/** How long "Deleted. Undo" stays after a margin card or note is deleted. */
/** The whole edition's Summary on a page or the phone hangs on no line: its wait shows on the bar's t (nrWaitMark.ts). */
const NR_WHOLE_SUMMARY_ANCHOR = { element: () => document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-header-t"]') }
const MARGIN_UNDO_MS = 6000
/** How long the line saying what Ctrl+Z undid stays. */
const HIGHLIGHT_UNDO_NOTICE_MS = 2500
const CHECKOUT_CANCELLED_MS = 6000

/** The account cards' code (views, styles), fetched the first time a card opens. */
const PlanNoteView = lazy(() => import('./PlanNoteView'))
const BookPrint = lazy(() => import('./print/BookPrint'))
/** A refusal at zero, as useLabAsk words it. */
const isAllowanceNotice = (notice: string | null | undefined) => !!notice && (/AI credits/i.test(notice) || notice === LAB_COPY.balanceEmpty)
/**
 * Scroll mode's lazy entry (newReader/delight), kept once it is in. A switch to Scroll mounts it in the commit that shows
 * the margin reader, so no frame shows the bare margin surface (its flat bar, its leather edge) before the scroll is
 * drawn (Anders's recording, 1 Jan 2027). Fetched ahead once the desktop reader has settled; a switch made before it is in
 * waits for it (chooseSharedDesktopLayout).
 */
let delightModule: typeof import('./newReader/delight') | null = null
let delightLoad: Promise<typeof import('./newReader/delight')> | null = null
function loadDelight(): Promise<typeof import('./newReader/delight')> {
  delightLoad ??= import('./newReader/delight').then(module => { delightModule = module; return module }, (error) => { delightLoad = null; throw error })
  return delightLoad
}
let accountCardsModule: Promise<typeof import('../cards/openCards')> | null = null
function loadAccountCards(): Promise<typeof import('../cards/openCards')> {
  accountCardsModule ??= import('../cards/openCards').catch((error) => {
    accountCardsModule = null
    throw error
  })
  return accountCardsModule
}
/** Close the cards if they were ever opened in this page (never loads them to close). */
function closeLoadedAccountCards(): void {
  void accountCardsModule?.then(cards => cards.closeAccountCards(), () => {})
}

function readPhoneSurface(layoutOverride: ReturnType<typeof labLayoutOverride>): boolean {
  if (typeof window === 'undefined') return layoutOverride === 'phone'
  return isLabPhoneSurface(phoneSurfaceInput(layoutOverride))
}

function readPhoneFooter(layoutOverride: ReturnType<typeof labLayoutOverride>, isPhone: boolean): boolean {
  if (typeof window === 'undefined') return layoutOverride === 'phone' || isPhone
  return shouldShowLabPhoneFooter({
    isPhone,
    ...phoneSurfaceInput(layoutOverride),
  })
}

const POINTER_QUERIES = [
  '(any-pointer: fine)',
  '(any-hover: hover)',
  '(any-pointer: coarse)',
  '(pointer: coarse)',
  '(hover: none)',
] as const

/**
 * The pointer, not the window width, decides how pages are turned. A narrow
 * desktop window is still a mouse: it keeps the visible previous/next buttons.
 */
function readPageTurnAffordance(layoutOverride: ReturnType<typeof labLayoutOverride>) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return labPageTurnAffordance({ override: layoutOverride })
  }
  const matches = (query: string) => {
    try { return window.matchMedia(query).matches } catch { return false }
  }
  return labPageTurnAffordance({
    override: layoutOverride,
    finePointer: matches(POINTER_QUERIES[0]),
    hover: matches(POINTER_QUERIES[1]),
    coarsePointer: matches(POINTER_QUERIES[2]),
    primaryCoarse: matches(POINTER_QUERIES[3]),
    primaryHoverNone: matches(POINTER_QUERIES[4]),
  })
}

/** The device needs the narration element unlocked inside a companion-opening tap (labNeedsGestureAudioUnlock). */
function readNeedsGestureAudioUnlock(): boolean {
  if (typeof window === 'undefined') return false
  const matches = (query: string) => {
    try { return typeof window.matchMedia === 'function' && window.matchMedia(query).matches } catch { return false }
  }
  return labNeedsGestureAudioUnlock({
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
    primaryCoarse: matches(POINTER_QUERIES[3]),
    primaryHoverNone: matches(POINTER_QUERIES[4]),
  })
}

function browserHasNativePaging(): boolean {
  return typeof CSS !== 'undefined'
    && typeof CSS.supports === 'function'
    && CSS.supports('column-width', '1px')
    && CSS.supports('column-fill', 'auto')
}

function measureVisiblePageOverflow(
  wrap: HTMLElement,
  passage: HTMLElement,
  chromeEl: HTMLElement,
) {
  // Compare is two synchronized paints of one page map. Only the primary
  // column may author that map; including both columns here can make the
  // compare tail repeatedly peel valid primary text after a resize.
  const paintRoot = labPaginationPaintRoot(passage)
  let painted = measurePaintedOverflow(paintRoot, chromeEl)
  // The direct-entry reveal translates the paper down by up to 10px.
  // Compare resting ink to the stationary footer, even on the first frame.
  // Keep the actual scrollport overflow flag and other transforms intact.
  let revealY = 0
  if (wrap.hasAttribute('data-nr-surface') && wrap.closest('[data-nr-arrive="settle"]')) {
    const style = getComputedStyle(wrap)
    if (style.animationName === 'nr-settle' && style.transform !== 'none') {
      revealY = new DOMMatrixReadOnly(style.transform).m42
      if (painted) painted.lastBottom -= revealY
    }
  }
  const onScreenTop = measureLabOnScreenBarTop(wrap.ownerDocument, chromeEl)
  if (onScreenTop <= 0) return painted
  const inkBottom = [...paintRoot.querySelectorAll('.lab-hearing-line > span, .lab-hearing-word')]
    .reduce((max, node) => {
      const rect = node.getBoundingClientRect()
      return rect.height > 8 ? Math.max(max, rect.bottom) : max
    }, 0) - revealY
  if (inkBottom >= onScreenTop - LAB_OVERFLOW_CLEAR_PX) {
    painted = {
      lastBottom: inkBottom,
      chromeTop: onScreenTop,
      lineHeight: painted?.lineHeight || 40,
      lastLineWords: painted?.lastLineWords || 0,
      scrollOverflow: true,
    }
  }
  return painted
}


function PlayIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8.6 6.4v11.2L17.8 12 8.6 6.4Z" fill="currentColor" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    </svg>
  )
}

function PauseIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="0.5" />
      <rect x="14" y="5" width="4" height="14" rx="0.5" />
    </svg>
  )
}

function SkipIcon({ direction, seconds = 15 }: { direction: 'back' | 'forward'; seconds?: number }) {
  const path = direction === 'back'
    ? 'M8.25 7.15H4.7v-3.5M4.9 7.05A8 8 0 1 1 4.15 15'
    : 'M15.75 7.15h3.55v-3.5M19.1 7.05A8 8 0 1 0 19.85 15'
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
      <text x="12" y="14.15" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">{seconds}</text>
    </svg>
  )
}

/** The new reader's full screen is put away (Anders, 23 Dec 2026: "lets disable full screen mode for now, doesn't work well
 *  yet"): no row in Aa, no F, no command. The code stays; `localStorage['tinct:nr-fullscreen'] = '1'` offers it to its check. */
function nrFullscreenOffered(): boolean {
  try { return window.localStorage.getItem('tinct:nr-fullscreen') === '1' } catch { return false }
}

function FullscreenIcon({ on }: { on?: boolean }) {
  return (
    <svg data-icon={on ? 'close' : 'fullscreen'} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {on ? (
        <>
          <path d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5" />
        </>
      ) : (
        <>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </>
      )}
    </svg>
  )
}


export interface LabAppProps {
  pathname?: string
  /** Query string. Only `?voice=v2` on `/reader` selects the Voice V2 preview. */
  search?: string
  online?: boolean
  source?: LabSource
  authToken?: string | null
  /**
   * A reader's own EPUB (`/reader?userBook=…`, see userBook/). Its text,
   * place, highlights and chat stay on this device; registry-only features
   * (Cast, narration, Compare, editions, Talk, library progress) are hidden.
   */
  userBook?: LoadedUserBook
  /**
   * The phone's margin mode (`/reader?book=<id>&margin=1` on a phone,
   * marginPreview/marginPreviewMount.ts): this reader as it is, with the dark
   * selection bar, bottom cards in place of every pop-up, and the chapter pills.
   */
  marginPhone?: boolean
  /** URL-only shared-reader entry; the initial slice retains this reader's layout and single position owner. */
  sharedReader?: boolean
  /** The new reader's switch (newReader/newReaderFlag.ts), read once in main.tsx; only with the shared reader. */
  newReader?: boolean
  /** Owner-gated, unresolved original EPUB page marks, read-only in Notebook. */
  legacyOwnEpubItems?: LegacyOwnEpubNotebookItem[]
  ownNotebookRecovery?: ReactNode
  /** Preopened, owner-gated private text cards and Talk history. */
  ownCardController?: OwnTextCardsSync | null
}

function readOnline(override?: boolean): boolean {
  if (typeof override === 'boolean') return override
  if (typeof navigator === 'undefined') return true
  return navigator.onLine
}

/** Built-in books only: added books (`pd-…`) have no `/covers/v2` art and come with their own entries (registeredPublicEntries). */
function quickCatalogueFallback(current: LabSource): QuickBookCatalogueEntry[] {
  const currentBookId = current.bookId || 'bible'
  return BOOKS.filter(book => !isPublicBookId(book.id)).map(book => ({
    id: book.id,
    title: book.title,
    author: book.author,
    art: { src: coverArtSrc(book.id) },
    readingStructure: book.id === currentBookId
      ? { chapters: current.chapters.map(chapter => ({ number: chapter.number, title: chapter.title })) }
      : null,
  }))
}

/**
 * The switcher's cover for the book open now, by the library's rule (book-cover.js):
 * its painting, else its catalogue art, else an own book's kept picture (or the account's copy of it).
 */
function currentSwitcherCover(bookId: string, ownBook: { cover?: string | null; storedCover?: string | null } | null | undefined): { coverSrc: string; coverSrcSet: string | null } {
  const cover = ownBook
    ? resolveBookCover({ bookId, ownCover: ownBook.cover ?? null, storedCover: ownBook.storedCover ?? null })
    : resolveBookCover({ bookId, art: isPublicBookId(bookId) ? registeredPublicCover(bookId) : coverArtSrc(bookId) })
  return { coverSrc: cover?.src ?? '', coverSrcSet: cover?.srcSet ?? null }
}

/** Desktop commands that do not apply to a user book: one edition; Listen only when own-book narration is on. */
const USER_BOOK_HIDDEN_COMMANDS = new Set(['listen', 'editions', 'original', 'modern', 'compare'])

/** The view (Read or Compare) this device's latest place in the book was left in; null when it keeps none. */
function labBookSavedReaderMode(bookId: string): 'read' | 'compare' | null {
  const latest = Object.values(readLabPositionLocal().books)
    .filter(place => bookId === 'bible'
      ? place.bookId === 'bible' || (!getBook(place.bookId) && !isUserBookId(place.bookId))
      : place.bookId === bookId)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  return latest ? latest.readerMode ?? 'read' : null
}

/** A user book reads in its one edition; the reader's edition choices for other books are left as they are. */
function userBookPrefs(prefs: LabPrefs, editionKey: string): LabPrefs {
  if (prefs.primaryEdition === editionKey && prefs.compareEdition === editionKey && prefs.audioEdition === editionKey && !prefs.compareOpen) return prefs
  return { ...prefs, primaryEdition: editionKey, compareEdition: editionKey, audioEdition: editionKey, audioFollowsPrimary: true, compareOpen: false }
}

function privateLibraryDestination(destination: string, enabled: boolean): string {
  if (!enabled || !destination.startsWith('/') || destination.startsWith('//')) return destination
  const url = new URL(destination, 'https://tinct.app')
  if (url.pathname !== '/library') return destination
  url.searchParams.set('sharedReader', '1')
  return `${url.pathname}${url.search}${url.hash}`
}

/** How far the reader scrolls on before the highlight menu goes (LabApp's selection menu). */

/** The new reader: the longest its companion edition waits for an idle moment after the first page (ms). */
const NR_COMPARE_IDLE_TIMEOUT_MS = 2000

/** The new reader: how long a ribbon line with no link stays (NEW-BEHAVIOUR.md N-47, designer default). */
const NR_LINE_LEAVES_MS = 6000

export function LabApp({ pathname, search, online, source, authToken, userBook, marginPhone: marginPhoneRequested = false, sharedReader = false, newReader = false, legacyOwnEpubItems, ownNotebookRecovery, ownCardController }: LabAppProps) {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/reader')
  const layoutOverride = labLayoutOverride(path, search ?? (typeof window !== 'undefined' ? window.location.search : ''))
  const voiceVersion = 'v2'
  const [pageTurnAffordance, setPageTurnAffordance] = useState(() => readPageTurnAffordance(layoutOverride))
  const [readerHandoff] = useState(() => source || userBook ? null : consumeLabReaderHandoffForPage())
  // The new reader's landing, title page and introduction (newReader/opening, slice S6; owner ruling 9 Dec 2026, item 11):
  // a book's first opening from the library (the hand-off's `firstOpening`) lands on chapter 1's first page, full screen,
  // with the title page facing it on the spread ('land'; `fresh` until the first turn: no place is written, R-048).
  // 'open': the title page (phone) and the introduction in front, one turn back from there; on a layout with no landing
  // spread (the margin reader, Compare, and since the owner ruling of 10 Dec 2026 the phone and one pane) the first
  // opening lands on them instead (`first`). Null with the switch off. The Bible lands on its own title page like every
  // library book (its version picker, Primer · Summary; Anders, 30 Dec 2026: "the bible also doesnt open on the edition
  // picker but straight on genesis 1"), so its place is held back there and saved from the first turn, as Frankenstein's.
  const [nrFront, setNrFront] = useState<{ mode: 'open'; startAtEnd: boolean; first?: boolean; revisit?: boolean } | { mode: 'land'; fresh: boolean } | null>(
    () => newReader && !source && !userBook && !FREE_MODE && !TRY_DEMO && firstOpeningForPage() ? { mode: 'land', fresh: true } : null)
  useEffect(() => {
    if (newReader && readerHandoff && firstOpeningForPage() && (!nrFront || (nrFront.mode === 'land' && !nrFront.fresh))) {
      markOpeningEntered(readerHandoff.bookId)
    }
  }, [newReader, readerHandoff, nrFront])
  const nrFrontOpenRef = useRef(false)
  nrFrontOpenRef.current = nrFront?.mode === 'open'
  // The account's place as the page's head script asked for it (readerBootEntry.ts): when its answer came, measured
  // against when this reader opened, for the new reader's late-place offer (R-150). Read only; the store consumes it.
  const nrAccountAnswerRef = useRef<{ sentAt: number; openedAt: number; answeredAt: number | null; afterSettle: boolean } | null>(null)
  // Whether the reader had stopped waiting for the account (its first wait over, or its own place settled) when the
  // answer came.
  const nrSettledRef = useRef(false)
  useState(() => {
    if (!newReader || typeof window === 'undefined' || typeof performance === 'undefined') return null
    const early = (window as unknown as Record<string, { body?: Promise<unknown> } | undefined>)[READER_BOOT_POSITION_PREFETCH]
    if (!early?.body) return null
    // The head script runs as the page's response ends: that is when its request set out.
    const navigation = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
    const record = { sentAt: navigation?.responseEnd ?? 0, openedAt: performance.now(), answeredAt: null as number | null, afterSettle: false }
    nrAccountAnswerRef.current = record
    void early.body.then(() => { record.answeredAt = performance.now(); record.afterSettle = nrSettledRef.current }, () => {})
    return null
  })
  // The End (N-54) on the phone and after a last spread that is full: a page after the last text page. Never a place.
  const [nrEndOpen, setNrEndOpen] = useState(false)
  // A static scene page's hand-over (labSceneHandoff.ts), run once the deep-linked chapter is open (runSceneHandoff below).
  const sceneHandoffRef = useRef(readerHandoff ? sceneHandoffForPage() : null)
  // The new reader (newReader/, docs/design/reader-redesign/build/FLAG.md § 5): its styles come with
  // its own chunk, requested only when the switch is on.
  useEffect(() => {
    if (newReader) void import('./newReader/newReaderStyles').catch(() => {})
  }, [newReader])
  // The new reader's core (newReaderSeam.ts): loaded by main.tsx before the first render when the switch is on.
  // Null with the switch off, so every branch point below keeps today's reader.
  const nr = newReader ? newReaderCore() : null
  // An Escape that an input method is still composing (isComposing, keyCode 229) belongs to the IME, which cancels the
  // composition with it: no chat, card, panel or sheet closes on it. Window capture, registered before any surface's
  // own Escape listener, so one guard covers them all (Anders, 16 Dec 2026: "escape should always close the fields").
  // The new reader only: today's reader is frozen in this release and keeps its own Escape handling.
  useEffect(() => {
    if (!newReader) return
    const ime = (event: KeyboardEvent) => { if (event.key === 'Escape' && (event.isComposing || event.keyCode === 229)) event.stopImmediatePropagation() }
    window.addEventListener('keydown', ime, true)
    return () => window.removeEventListener('keydown', ime, true)
  }, [newReader])
  // Slice S4's AI cards, chat, Talk and settings (newReader/ai): asked for after the core, null until they arrive.
  // A book opening behind ?opening=2 is still playing: the reader's later loads wait for it (useNrOpeningBusy.ts).
  const nrOpeningBusy = useNrOpeningBusy(newReader)
  const nrAi = useNewReaderAi(!!nr && !nrOpeningBusy)
  // Chat and Talk (newReader/ai/chat, S4 part b): drawn in place of LabAskPane and the voice surfaces with the same
  // engines and handlers. Null with the switch off.
  const nrChat = nrAi
  const nrAiRef = useRef(nrAi)
  nrAiRef.current = nrAi
  // `from`: the t menu (the panel's ← leads back to it) or anywhere else (Profile's AI settings row, a reading angle entry): × only.
  const [printing, setPrinting] = useState(false)
  const [nrAiSettings, setNrAiSettings] = useState<{ tab: 'general' | 'this-book'; focusAngle: boolean; from: 'menu' | 'direct' } | null>(null)
  const nrOnRef = useRef(!!nr)
  // The new reader's panels (newReader/panels, slice S2), and which control opened the settings panel: the t menu (its
  // panels have ← back to it), Aa, or the header's edition control. Null and unused with the switch off.
  const nrp = nr ? newReaderPanels() : null
  nrOnRef.current = !!nr
  // S7's panel-only parts (editions/later.ts): asked for once the first page is up (below), never before it.
  const nrLater = useNewReaderLater()
  // The panels arrive just after the first page (they never wait it, V3). Until they have, no panel of either kind is
  // drawn, so today's panel never shows under the new reader; a panel asked for meanwhile opens when they arrive.
  const nrPanelsPending = !!nr && !nrp && !newReaderPanelsSettled()
  const [, setNrPanelsArrived] = useState(0)
  useEffect(() => (nrPanelsPending ? onNewReaderPanels(() => setNrPanelsArrived(n => n + 1)) : undefined), [nrPanelsPending])
  // The marking (slice S3) is asked for once the first page is ready, so it never holds the reader back (V3): the
  // reader draws again when it arrives, its passages too (the seam below changes with it). While it is on its way the
  // root says so (data-nr-marking="loading"), for the state page's ready signal.
  const nrMarkingPending = !!nr && !newReaderMarking() && !newReaderMarkingSettled()
  const [nrMarkingArrived, setNrMarkingArrived] = useState(0)
  useEffect(() => (nrMarkingPending ? onNewReaderMarking(() => setNrMarkingArrived(n => n + 1)) : undefined), [nrMarkingPending])
  useLayoutEffect(() => {
    const root = document.documentElement
    if (nrMarkingPending) root.setAttribute('data-nr-marking', 'loading')
    else root.removeAttribute('data-nr-marking')
  }, [nrMarkingPending])
  // Slice S6's module arrives beside the core (newReaderSeam.ts); the reader draws its parts once it is there.
  const [, setNrOpeningArrived] = useState(0)
  const nrOpeningPending = !!nr && !newReaderOpening()
  useEffect(() => (nrOpeningPending ? onNewReaderOpening(() => setNrOpeningArrived(n => n + 1)) : undefined), [nrOpeningPending])
  // Where the new reader's open settings panel came from: its head shows ← back to the t menu only when it came from
  // there; opened directly (Aa, the edition part, the ribbon's settings button) it shows × (owner ruling 9 Dec 2026).
  const [nrSheetOrigin, setNrSheetOrigin] = useState<'menu' | 'aa' | 'edition' | 'ribbon'>('menu')
  // Back from Checkout without paying: the buyer's own session is ended at once, so the
  // book is not held from other buyers until it lapses (the Worker checks it is theirs).
  useEffect(() => {
    const back = modernReturnForPage()
    if (back?.kind !== 'cancel') return
    setCheckoutCancelled(true)
    void readSupabaseAccessToken().then(token => token ? cancelModernCheckout(back.bookId, token) : false).catch(() => false)
  }, [])
  const auth = useAuth()
  // Free reading mode reads as a guest whoever is signed in: nothing of the account is read or written here.
  const authUser = FREE_MODE ? null : auth.user
  const likelyAuthenticated = FREE_MODE ? false : auth.likelyAuthenticated
  const privateBook = Boolean(userBook)
  // A reader's own PDF read as its Tinct text: Book editions also offers its Original pages.
  const ownPdf = userBook?.kind === 'pdf'
  // A user book opens at its own saved place (userBookStore.ts), never the
  // reader's registry place; it is registered so chapter loads find it.
  const [userBookBoot] = useState(() => {
    if (!userBook) return null
    registerUserBook(userBook.bookId, userBook.edition)
    const place = userBook.place
    return {
      book: userBookLabSource(userBook.bookId, userBook.edition, place?.chapterNumber ?? 1),
      place: place ? { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex } : { paragraphIndex: 0, wordIndex: 0 },
      resume: null,
    }
  })
  const boot = userBookBoot ?? bootLabReading(source)
  const [book, setBook] = useState<LabSource>(() => readerHandoff ? pendingLabSourceForHandoff(readerHandoff) : boot.book)
  const userBookEditionKey = userBookBoot ? userBookBoot.book.editions![0].key : null
  // A phone held sideways and an iPad held upright read a Tinct book in the
  // Margin reader (the desktop surface) when Margin is the book's layout
  // (Anders, 4 Nov 2026; labDesktopLayout.readsMarginOnHandheld). Read at
  // mount from the same inputs as the layout below, then on every resize.
  // In the new reader a reader's own book does so too on an iPad held upright (Anders, 25 Dec 2026).
  const handheldMarginFor = (device: DesktopLayoutDevice, layout: DesktopReaderLayout, phoneCompare: boolean) =>
    sharedReader && (!userBook || (newReader && readerDeviceClass(device) === 'ipad-portrait')) && layoutOverride === null && readsMarginOnHandheld(device, layout, phoneCompare)
  const [initialHandheldMargin] = useState(() => {
    if (typeof window === 'undefined' || !sharedReader || (userBook && !newReader) || layoutOverride !== null) return false
    const bookId = book.bookId || 'bible'
    const savedMode = labBookSavedReaderMode(bookId)
    const linked = readerHandoff ? deepLinkViewForPage() : null
    const device = desktopLayoutDevice()
    const layout = initialDesktopReaderLayout({ bookId, search: linked ? `?view=${linked}` : (search ?? window.location.search), kind: userBook?.kind, pasted: userBook?.pasted, hex: userBook?.hex, savedMode, device, newReader })
    const phoneCompare = initialLabCompareView({ profile: 'phone', stored: readStoredCompareView('phone', bookId), savedMode })
    return handheldMarginFor(device, layout, phoneCompare)
  })
  const [handheldMargin, setHandheldMargin] = useState(initialHandheldMargin)
  const [marginRoom, setMarginRoom] = useState(() => typeof window === 'undefined' ? undefined : marginReaderRoom(desktopLayoutDevice(), initialHandheldMargin))
  // The new reader (S7b, newReader/editions/edges/pane.ts): a narrow window or a tablet upright reads one page, a tablet
  // lying flat the spread scaled to its height. Always null with the switch off; nothing is stored.
  const [nrPaneNow, setNrPaneNow] = useState(() => nr && typeof window !== 'undefined' ? nr.nrPaneFor() : null)
  const surfaceOverride = (handheld: boolean): ReturnType<typeof labLayoutOverride> => handheld ? 'desktop' : layoutOverride
  const [isPhone, setIsPhone] = useState(() => readPhoneSurface(surfaceOverride(initialHandheldMargin)))
  const [showPhoneChrome, setShowPhoneChrome] = useState(() => {
    const phone = readPhoneSurface(surfaceOverride(initialHandheldMargin))
    return readPhoneFooter(surfaceOverride(initialHandheldMargin), phone)
  })
  // Settings follow the device, layout the window (Anders, 17 Dec 2026): in the new reader a computer keeps its
  // desktop appearance in a window narrow enough for the phone layout, and a phone its phone appearance held sideways
  // (labChrome.labAppearanceDevice). A tablet, and the old reader, keep the surface's profile.
  const [appearanceDevice] = useState(() => newReader ? labAppearanceDevice(labAppearanceDeviceInput()) : null)
  const layoutProfile: LabAppearanceProfile = showPhoneChrome ? 'phone' : 'desktop'
  const appearanceProfile: LabAppearanceProfile = appearanceDevice ?? layoutProfile
  // The full-screen call interface is Chrome V2, phone only. Every other
  // surface keeps the conversation overlay it ships with, untouched.
  // Chrome V2 models Talk as a call on both platforms: the reader's own
  // `callOpen` intent, an anchor for their place, and one `LabCallView`. The
  // phone draws it full screen; the desktop draws it in the companion panel
  // (or, minimized, as a pill) — see the 2026-09-11 voice surface brief.
  const voicePanelSurface = !showPhoneChrome
  // The phone's margin mode on the phone reader: a registered book, and a reader's own book as Tinct's books (22 Oct 2026).
  const marginPhone = (sharedReader || marginPhoneRequested) && showPhoneChrome
  // Stored prefs keep the reader's own edition choices: a user book writes appearance only.
  const persistPrefs = useCallback((next: LabPrefs, profile: LabAppearanceProfile) => {
    if (!userBookEditionKey) { writeLabPrefs(next, profile); return }
    const stored = readLabPrefs(profile)
    writeLabPrefs({
      ...next,
      primaryEdition: stored.primaryEdition,
      compareEdition: stored.compareEdition,
      audioEdition: stored.audioEdition,
      audioFollowsPrimary: stored.audioFollowsPrimary,
      compareOpen: stored.compareOpen,
      ...(stored.compareChosen ? { compareChosen: stored.compareChosen } : {}),
    }, profile)
  }, [userBookEditionKey])
  const [readerLoadError, setReaderLoadError] = useState('')
  /** A way out of a load error: a Bible chapter another version has. */
  const [readerLoadAction, setReaderLoadAction] = useState<{ label: string; primaryEdition: string } | null>(null)
  const [prefs, setPrefs] = useState<LabPrefs>(() => {
    // Resolve audio only after the handoff identifies the book. Bible defaults
    // would otherwise erase another book's explicit audiobook on reload.
    const stored = readLabPrefs(appearanceProfile)
    const restored = readerHandoff
      ? prefsFromLabReaderHandoff(stored, readerHandoff)
      : prefsFromLabResumePlace(stored, boot.resume)
    const migrated = migrateLabPrefsEditions(restored, book.bookId || 'bible')
    // Fish narration pilot opt-in/out from the URL, applied before the first
    // render so every write of these prefs already carries it.
    const flagged = applyNarrationPilotFlag(migrated, narrationPilotFlag(search ?? (typeof window !== 'undefined' ? window.location.search : '')))
    const synced = syncLabAudioEdition(flagged, book.editions?.length ? book.editions : bibleEditions())
    if (userBookEditionKey) return userBookPrefs(synced, userBookEditionKey)
    // Free reading mode reads Original or Modern English, with the other beside it for Both (freeMode.ts).
    if (FREE_MODE) {
      // Opened in Both on the desktop (a /shakespeare cover): the page's main edition for Both, the original on the left.
      const openedInBoth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'compare'
      const bothMain = !showPhoneChrome && openedInBoth ? freeModeBothMain(FREE_MODE_REF) : null
      const primary = freeModeEditionFor(book.editions ?? [], bothMain ?? synced.primaryEdition)
      if (primary) return syncLabAudioEdition({ ...synced, primaryEdition: primary, compareEdition: otherFreeModeEdition(primary), compareOpen: true, compareChosen: true }, book.editions ?? [])
    }
    // Compare chosen in the margin preview's Layout: its compare edition is shown, even after an earlier None.
    return readerHandoff && deepLinkViewForPage() === 'compare' && !synced.compareOpen && synced.compareEdition !== synced.primaryEdition
      ? { ...synced, compareOpen: true }
      : synced
  })
  const allBookEditions = book.editions?.length ? book.editions : bibleEditions()
  const selectableEditions = selectableLabEditions(book.bookId || 'bible', allBookEditions)
  // A stable list: effects depend on it, so free mode's filtered copy is made only when the editions change. A book
  // with neither Original nor Modern English (the Bible, reached from the book picker) keeps its own editions.
  const freeEditions = useMemo(() => {
    if (!FREE_MODE) return null
    const offered = freeModeEditions(selectableEditions)
    return offered.length ? offered : null
  }, [selectableEditions])
  const bookEditions = freeEditions ?? selectableEditions
  // An own EPUB on the desktop has two editions too: its text here, and Margin view (Add a book's margin reader; epubView.ts).
  const ownEpubMargin = !!userBook && userBook.kind !== 'pdf' && bookEditions.some(edition => edition.key === EPUB_MARGIN_EDITION_KEY)
  const ownEditions = ownPdf || ownEpubMargin
  const heldPrimary = editionHold(book.bookId || 'bible', prefs.primaryEdition)
  const heldCompare = prefs.compareOpen ? editionHold(book.bookId || 'bible', prefs.compareEdition) : undefined
  const temporaryHold = heldPrimary || heldCompare
  const heldEditionKey = heldPrimary ? prefs.primaryEdition : prefs.compareEdition
  const holdIdentity = (book.bookId || 'bible') + '/' + heldEditionKey
  const [recoveredHold, setRecoveredHold] = useState<string | null>(null)
  // A book removed from the library (editionAvailability.ts removedBooks), from a saved place, the library's hand-off or
  // a link: never the hold panel. One quiet line in the reader's language, then the library. Latched for the page, so
  // whatever the reader loads next cannot write a place or show a book here. Nothing of the reader's is changed.
  const bookLeftRef = useRef(false)
  if (!userBook && isBookRemoved(book.bookId)) bookLeftRef.current = true
  const bookLeft = bookLeftRef.current
  useEffect(() => {
    if (!bookLeft) return
    const timer = window.setTimeout(goToLibraryFromRemovedBook, BOOK_LEFT_PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [bookLeft])
  const holdRecovery = recoveredHold === holdIdentity
  const isShakespeare = getBook(book.bookId || 'bible')?.author === 'William Shakespeare'
  // Long books read by chapter; a reader's own tap is remembered per book.
  const progressBookId = book.bookId || 'bible'
  // The new reader opens every book at chapter progress (DESIGN-RULES.md 7.3: "one unit per state", a tap switches to
  // the book); a reader's own stored choice still wins. With the switch off, production's default by length.
  const progressModeFor = (bookId: string) => readStoredReaderProgressMode(bookId) ?? (newReader ? 'chapter' : defaultReaderProgressMode(getBook(bookId)?.wordCount))
  const [readerProgressMode, setReaderProgressMode] = useState<LabReaderProgressMode>(() => progressModeFor(progressBookId))
  useEffect(() => { setReaderProgressMode(progressModeFor(progressBookId)) }, [progressBookId])
  const toggleReaderProgressMode = useCallback(() => setReaderProgressMode(mode => {
    const next = mode === 'book' ? 'chapter' : 'book'
    storeReaderProgressMode(progressBookId, next)
    return next
  }), [progressBookId])
  // Tablet reader chrome can look like a phone. Flowing verse is a physical
  // phone preference, independent of that responsive chrome breakpoint.
  const phoneShakespeare = isPhone && isShakespeare && isShakespearePhone()
  // The new reader (S7, F177) sets a play as flowing text on the desktop too, when the reader chose it in Advanced.
  const flowingShakespeare = (phoneShakespeare || (!!nr && isShakespeare && !isPhone)) && prefs.shakespeareLayout === 'flowing'
  // The new reader justifies a play too when the reader never chose (rule 2.4, F177; Q-S7-44).
  const readingAlignment = prefs.alignmentExplicit === false ? (isShakespeare && !nr ? 'left' : 'justify') : prefs.alignment
  // A reader who never set a size reads at the size for their window on the
  // desktop (labDesktopDefaultFontSize) and at the phone default on a phone;
  // a size they chose is kept exactly (labReadingFontSize).
  // The /try page's reader (tryDemo.ts TRY_DEMO_DESKTOP_FONT_SIZE) reads a step smaller, so a card and its follow-up fit beside the passage.
  const [desktopDefaultFontSize, setDesktopDefaultFontSize] = useState(() => TRY_DEMO ? TRY_DEMO_DESKTOP_FONT_SIZE : labDesktopDefaultFontSize(typeof window === 'undefined' ? 0 : window.innerWidth))
  const readingFontSize = labReadingFontSize(prefs, appearanceProfile, desktopDefaultFontSize)
  const displayPrefs = { ...prefs, alignment: readingAlignment, fontSize: readingFontSize }
  // The new reader reads a reader who never chose a face in EB Garamond (rule 3.1a, N-67); nothing is stored.
  const readingFont = nr ? (prefs.fontFamily ?? 'garamond') : labReadingFont(prefs.fontFamily)
  const [systemDark, setSystemDark] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches)
  const desktopAppearance = useDesktopAppearance()
  const resolvedDarkMode = desktopAppearance?.dark ?? (prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark))
  const resolvedTheme = desktopAppearance ? (desktopAppearance.dark ? 'dark' : 'light') : prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme
  const compareViewBookId = book.bookId || 'bible'
  const [compareViewSavedMode] = useState(() => userBook ? null : labBookSavedReaderMode(compareViewBookId))
  const initialCompareView = (profile: LabAppearanceProfile) => !userBook && initialLabCompareView({
    profile,
    stored: readStoredCompareView(profile, compareViewBookId),
    savedMode: compareViewSavedMode,
  })
  const [mobileCompareActive, setMobileCompareActive] = useState(() => initialCompareView('phone'))
  // Two-page or Compare chosen in the margin preview's Layout (`view`, a deep link's): that layout, kept for the book.
  const [deepLinkDesktopView] = useState(() => readerHandoff && !userBook ? deepLinkViewForPage() : null)
  const desktopLayoutBookId = compareViewBookId
  const desktopLayoutSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const initialDesktopLayout = () => initialDesktopReaderLayout({
    bookId: desktopLayoutBookId, search: deepLinkDesktopView ? `?view=${deepLinkDesktopView}` : desktopLayoutSearch, kind: userBook?.kind, pasted: userBook?.pasted, hex: userBook?.hex,
    savedMode: labBookSavedReaderMode(desktopLayoutBookId), newReader,
  })
  const [desktopCompareChosen, setDesktopCompareActive] = useState(() => sharedReader ? initialDesktopLayout() === 'compare' : deepLinkDesktopView ? deepLinkDesktopView === 'compare' : initialCompareView('desktop'))
  // A narrow viewport temporarily hides Compare. Keep the desktop choice for rotation back.
  const desktopCompareActive = desktopCompareChosen && !(newReader && showPhoneChrome)
  const [privateDesktopClassic, setPrivateDesktopClassic] = useState(() => sharedReader ? initialDesktopLayout() === 'two-page' : new URLSearchParams(desktopLayoutSearch).get('view') === 'two-page')
  const desktopLayoutBookRef = useRef(desktopLayoutBookId)
  useLayoutEffect(() => {
    if (!sharedReader || desktopLayoutBookRef.current === desktopLayoutBookId) return
    desktopLayoutBookRef.current = desktopLayoutBookId
    // An in-page book switch must derive that book's layout, never inherit the outgoing one.
    const layout = initialDesktopReaderLayout({ bookId: desktopLayoutBookId, kind: userBook?.kind, pasted: userBook?.pasted, hex: userBook?.hex, savedMode: labBookSavedReaderMode(desktopLayoutBookId), newReader })
    setDesktopCompareActive(layout === 'compare')
    setPrivateDesktopClassic(layout === 'two-page')
  }, [desktopLayoutBookId, newReader, sharedReader, userBook?.hex, userBook?.kind, userBook?.pasted])
  const desktopLayoutNow: DesktopReaderLayout = desktopCompareActive ? 'compare' : privateDesktopClassic ? 'two-page' : 'margin'
  // The layout this device reads the book in now: the reader's choice for the
  // book, else the device's default (an iPad turned sideways reads Two-page,
  // turned upright Margin). The default is applied by `applyDeviceLayoutRef`;
  // a choice decides only whether a handheld reads the Margin reader (the phone
  // reader clears desktop Compare from state, so the choice is read from storage).
  const deviceLayoutFor = (device: DesktopLayoutDevice): { layout: DesktopReaderLayout; chosen: boolean } => {
    if (!sharedReader) return { layout: desktopLayoutNow, chosen: true }
    const search = deepLinkDesktopView ? `?view=${deepLinkDesktopView}` : (typeof window !== 'undefined' ? window.location.search : '')
    const chosen = chosenDesktopReaderLayout({ bookId: desktopLayoutBookId, search, kind: userBook?.kind, pasted: userBook?.pasted, hex: userBook?.hex, savedMode: labBookSavedReaderMode(desktopLayoutBookId) })
    return chosen ? { layout: chosen, chosen: true } : { layout: defaultDesktopReaderLayout(device, { kind: userBook?.kind, pasted: userBook?.pasted, newReader }), chosen: false }
  }
  useEffect(() => {
    if (deepLinkDesktopView) storeCompareView('desktop', compareViewBookId, deepLinkDesktopView === 'compare')
    const linked = deepLinkDesktopView ?? new URLSearchParams(desktopLayoutSearch).get('view')
    if (sharedReader && !showPhoneChrome && (linked === 'margin' || linked === 'two-page' || linked === 'compare')) storeDesktopReaderLayout(desktopLayoutBookId, linked)
  // Once, for the link this page opened with.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /** The reader's own Compare toggle: remembered for this book in this layout (the phone's or the desktop's, by the window). */
  const rememberCompareView = useCallback((on: boolean) => {
    if (!userBook) storeCompareView(layoutProfile, compareViewBookId, on)
  }, [layoutProfile, compareViewBookId, userBook])
  // Read by the text load (not one of its triggers): until the first page is
  // up, a Compare view that is not on screen gets its edition after it.
  const firstPageShownRef = useRef(false)
  // Set once the first page is on screen. Work the opening page does not
  // need (character cards, neighbouring chapters, Talk's session code) waits
  // for it rather than sharing the network and main thread with the reader's
  // first text.
  const [firstPageShown, setFirstPageShown] = useState(false)
  const compareOnScreenRef = useRef(mobileCompareActive || desktopCompareActive)
  compareOnScreenRef.current = mobileCompareActive || desktopCompareActive
  const [speedPopoverOpen, setSpeedPopoverOpen] = useState(false)
  const speedButtonRef = useRef<HTMLButtonElement | null>(null)
  // Closing the speed popover (Escape, a tap outside, the button again) hands focus back to its button.
  const speedPopoverWasOpenRef = useRef(false)
  useEffect(() => {
    if (speedPopoverWasOpenRef.current && !speedPopoverOpen) {
      const active = document.activeElement
      if (!active || active === document.body || active === speedButtonRef.current) speedButtonRef.current?.focus({ preventScroll: true })
    }
    speedPopoverWasOpenRef.current = speedPopoverOpen
  }, [speedPopoverOpen])
  const [bookSwitcherOpen, setBookSwitcherOpen] = useState(false)
  const [bookSwitcherRows, setBookSwitcherRows] = useState<QuickBookRow[]>([])
  const [bookSwitcherLoading, setBookSwitcherLoading] = useState(false)
  const [bookSwitcherError, setBookSwitcherError] = useState('')
  const bookTitleButtonRef = useRef<HTMLButtonElement>(null)
  const bookSwitcherWasOpenRef = useRef(false)
  useEffect(() => {
    if (!speedPopoverOpen) return
    const outside = (event: PointerEvent) => {
      const target = event.target
      // The new reader's tray stays open while its speed control steps; its chip toggles it (owner round 1, rule 13.2).
      if (target instanceof Element && target.closest('#lab-audio-speed-popover, [data-testid="lab-hearing-speed"], [data-testid="nr-speed-tray"], [data-testid="nr-ribbon-speed"]')) return
      consumeDismissGesture(event)
      setSpeedPopoverOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSpeedPopoverOpen(false)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [speedPopoverOpen])
  useEffect(() => {
    if (!bookSwitcherOpen) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setBookSwitcherOpen(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [bookSwitcherOpen])
  useEffect(() => {
    if (bookSwitcherWasOpenRef.current && !bookSwitcherOpen) bookTitleButtonRef.current?.focus()
    bookSwitcherWasOpenRef.current = bookSwitcherOpen
  }, [bookSwitcherOpen])

  const audioEditionKey = effectiveLabAudioEdition(prefs, allBookEditions)
  const audioHeld = Boolean(editionHold(book.bookId || 'bible', audioEditionKey)) || isAudioHeld(book.bookId || 'bible', audioEditionKey, book.chapterNumber)
  const audioUnavailable = audioHeld || !resolvedAudioIsAvailable(audioEditionKey, prefs.primaryEdition, bookEditions)
  const [audioUnavailableNotice, setAudioUnavailableNotice] = useState(false)
  useEffect(() => setAudioUnavailableNotice(false), [book.bookId, book.chapterNumber, audioEditionKey])
  const updatePrefs = useCallback((next: LabPrefs) => {
    const synced = syncLabAudioEdition(migrateLabPrefsEditions(next, book.bookId || 'bible'), allBookEditions)
    setPrefs(synced)
    persistPrefs(synced, appearanceProfile)
  }, [appearanceProfile, book.bookId, allBookEditions, persistPrefs])
  // Talk's speaking speed is saved with the reader's other shared prefs, as
  // narration speed is; a functional update so a voice request mid-render
  // never writes over a newer choice.
  const applyTalkSpeed = useCallback((talkSpeed: number) => {
    setPrefs(current => {
      if (current.talkSpeed === talkSpeed) return current
      const next = { ...current, talkSpeed }
      persistPrefs(next, appearanceProfile)
      return next
    })
  }, [appearanceProfile, persistPrefs])
  const applyRemoteVoicePersona = useCallback((voicePersona: 'female' | 'male') => {
    setPrefs(current => {
      if (current.voicePersona === voicePersona && current.voicePersonaChosen) return current
      const next = { ...current, voicePersona, voicePersonaChosen: true }
      persistPrefs(next, appearanceProfile)
      return next
    })
  }, [appearanceProfile, persistPrefs])
  useVoicePersonaSync({ userId: authUser?.id ?? null, value: prefs.voicePersona, chosen: prefs.voicePersonaChosen === true, onRemote: applyRemoteVoicePersona })
  // AI settings and the books' reading angles follow the reader's account (labAiAccount.ts).
  useAiSettingsAccountSync(authUser?.id ?? null)
  // The simple first page (Anders, 16 Nov 2026): until the reader has used Ask, Explain or Simplify once, the reader
  // shows one line on how to use them instead of the start actions (labSelectionActions.ts). 'unknown' while a
  // signed-in reader's account is read: then neither the hint nor anything that could flash.
  const selectionActions = useSelectionActions(authUser?.id ?? null, !authUser && likelyAuthenticated)
  const firstVisit = selectionActions === 'new'
  // Refresh the cached site-admin answer for the next visit.
  useEffect(() => { if (authUser?.id) void refreshSiteAdmin(authUser.id) }, [authUser?.id])
  // English narration is available across the published catalogue. Female
  // original editions on the verified retention list stay on Bella; all
  // other tuples resolve to the exact on-demand voice returned by the Worker.
  const narrationFlag = narrationPilotFlag(search ?? (typeof window !== 'undefined' ? window.location.search : ''))
  const [narrationInfo, setNarrationInfo] = useState<NarrationPilotInfo | null>(initialNarrationPilotInfo)
  // Once the pilot has been on during this page load the Settings row stays,
  // so "Off" is reversible without the URL flag.
  useEffect(() => {
    // A user book asks only once the reader is signed in (below).
    if (privateBook) return
    let cancelled = false
    void fetchNarrationPilotInfo().then((info) => { if (!cancelled) setNarrationInfo(info) })
    return () => { cancelled = true }
  }, [privateBook])
  /** The voices request failed (HTTP error, network, timeout): narration is unreachable, not absent. */
  const narrationUnreachable = !!narrationInfo && !narrationInfo.loading && !narrationInfo.enabled && /^(?:http_\d+|network|timeout)$/.test(narrationInfo.reason ?? '')
  const narrationRetryPlayRef = useRef(false)
  const retryNarrationInfo = useCallback(() => {
    narrationRetryPlayRef.current = true
    setAudioUnavailableNotice(false)
    void fetchNarrationPilotInfo().then((info) => {
      setNarrationInfo(info)
      if (!info.enabled) { narrationRetryPlayRef.current = false; setAudioUnavailableNotice(true) }
    })
  }, [])
  // Ten shared anonymous AI interactions; opening or reading books never prompts.
  const signedIn = authToken !== undefined ? Boolean(authToken) : (Boolean(authUser) || likelyAuthenticated)
  // Signed out, Orion and Eve play as Ara or Helios (cache-only openings); the stored choice stays.
  const narrationVoice = narrationInfo ? resolveNarrationVoice(prefs, narrationInfo.voices, { signedIn }) : null
  // Narration follows the text on the page: the primary edition, not the
  // Kokoro audio edition, so painted words and spoken words are one text.
  const narrationApplies = !privateBook && narrationInfo?.enabled === true
    && narrationVoice != null
    && narrationPilotApplies(prefs, book.bookId || 'bible', prefs.primaryEdition, book.chapterNumber, narrationInfo.provider)
  const retainedBella = narrationInfo?.provider !== 'grok' && usesRetainedBella(book.bookId || 'bible', prefs.primaryEdition, prefs.voicePersona)
  // The edition's narrated language: English editions, and the offered Danish
  // editions since 2026-11-06 (Anders, after a Grok sample). Null: not narrated.
  const editionNarrationLanguage = privateBook ? null : narrationLanguage(book.bookId || 'bible', prefs.primaryEdition)
  const streamedNarrationEdition = editionNarrationLanguage !== null
  const prefsProfileRef = useRef(appearanceProfile)
  useLayoutEffect(() => {
    if (prefsProfileRef.current === appearanceProfile) return
    prefsProfileRef.current = appearanceProfile
    const next = syncLabAudioEdition(
      migrateLabPrefsEditions(readLabPrefs(appearanceProfile), book.bookId || 'bible'),
      allBookEditions,
    )
    setPrefs(userBookEditionKey ? userBookPrefs(next, userBookEditionKey) : next)
  }, [appearanceProfile, book.bookId, bookEditions])
  // The book on screen is not known until its source loads (a handoff mounts a
  // placeholder first), so a withdrawn edition is corrected the moment we know
  // which book it belongs to — and written back, so the dead key is gone from
  // storage rather than waiting to break the next request.
  useEffect(() => {
    const migrated = migrateLabPrefsEditions(prefs, book.bookId || 'bible')
    if (migrated !== prefs) updatePrefs(migrated)
  }, [book.bookId, prefs, updatePrefs])
  useEffect(() => {
    releaseLabReaderHandoffForPage(readerHandoff)
    if (readerHandoff) writeLabPrefs(prefs, appearanceProfile)
    // The narration flag was folded into the initial prefs; remember it.
    else if (narrationFlag) persistPrefs(prefs, appearanceProfile)
    // This effect only releases the StrictMode bridge after the committed mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [tocOpen, setTocOpen] = useState(false)
  // The phone's Notebook row (t menu, 22 Oct 2026): the Contents opened at its Highlights & notes, closed back to the book.
  const [contentsNotebook, setContentsNotebook] = useState(false)
  const [contentsSearch, setContentsSearch] = useState(false)
  useEffect(() => { if (!tocOpen) { setContentsNotebook(false); setContentsSearch(false) } }, [tocOpen])
  const desktopUnitPositionsRef = useRef(new Map<string, number>())
  const desktopUnitAnchorsRef = useRef(new Map<string, MarginSourceAnchor>())
  const desktopDraftsRef = useRef<Record<string, string>>({})
  const desktopNoteConversionRef = useRef(new Map<number, { highlightId?: string; created?: boolean; chapterNumber?: number; text: string }>())
  // The new reader's Ask cards of this chapter (newReader/ai, R-101): a typed Ask about a passage is saved with its
  // passage, as the margin's Ask is, once its answer is complete (Anders, 10 Dec 2026: "Ask should also land in the margin").
  const nrAskCardsRef = useRef<Extract<PhoneCard, { kind: 'ask' }>[]>([])
  // Define pop-ups of this visit in Scroll and the definitions they showed: one that is asked something is kept.
  const nrDefineCardsRef = useRef<Extract<PhoneCard, { kind: 'define' }>[]>([])
  const nrDefineAnswersRef = useRef(new Map<number, string>())
  // A definition that arrived: the promotion of an asked Define looks again (its answer can come first).
  const [nrDefineArrived, setNrDefineArrived] = useState(0)
  // The card whose question was just sent from a field the reader typed in (the slim Ask, a Define pop-up): the
  // card that takes its place puts the caret in its follow-up field.
  const nrSentFromFieldRef = useRef<number | null>(null)
  const [desktopOpenId, setDesktopOpenId] = useState<string | null>(null)
  // The new reader (newReader/marking, slice S3): the note card open on the spread (its mark and the page part it
  // opened from), and the quiet undo line after a removal (R-111).
  const [nrNoteOpen, setNrNoteOpen] = useState<{ id: string; part: number; fromMarker?: boolean; fromNotebook?: boolean; created?: boolean; ask?: boolean; askAt?: number; page?: boolean; pageAsk?: boolean; spreadPoint?: LabHighlightRange['spreadPoint']; clickY?: number } | null>(null)
  // The chooser over a stack of margin numbers (newReader/marking NrChooser; F082): the ids it lists, or null.
  const [nrChoice, setNrChoice] = useState<string[] | null>(null)
  // What opens a margin number's card (set where the numbers are drawn; the chooser's rows open through it).
  const nrOpenNumberRef = useRef<(id: string, part: number) => void>(() => {})
  const nrUnitCardIdRef = useRef<() => string | null>(() => null)
  const nrOpenAiAtRef = useRef<(chapterNumber: number, paragraphIndex: number, word: number) => boolean>(() => false)
  /** A click on a word in the new reader: its definition opens as the Define card, the one card shell Explain uses. */
  const nrOpenDefineRef = useRef<(selection: NonNullable<typeof selectionPopup>) => boolean>(() => false)
  const [nrUndo, setNrUndo] = useState<{ kind: 'note' | 'highlight'; at: number; marks: LabHighlight[] } | null>(null)
  const nrOpenNoteRef = useRef<(markId: string) => boolean>(() => false)
  const [desktopContinuationId, setDesktopContinuationId] = useState<string | null>(null)
  const menuMarginChatRef = useRef<() => void>(() => {})
  const [marginHost, setMarginHost] = useState<HTMLElement | null>(null)
  const readingScrollActive = useReadingScrollActivity(marginHost)
  const [marginUndo, setMarginUndo] = useState<(() => void) | null>(null)
  // "Deleted. Undo" leaves on its own after a few seconds, as an undo notice does; it held the screen until Undo (Anders, 2 Nov 2026).
  useEffect(() => {
    if (!marginUndo) return
    const timer = window.setTimeout(() => setMarginUndo(null), MARGIN_UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [marginUndo])
  const [highlightUndoNotice, setHighlightUndoNotice] = useState<{ text: string; at: number } | null>(null)
  useEffect(() => {
    if (!highlightUndoNotice) return
    const timer = window.setTimeout(() => setHighlightUndoNotice(null), HIGHLIGHT_UNDO_NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [highlightUndoNotice])
  // Back from a Modern English checkout without paying: one quiet line, as the account cards say it (Anders, 24 Dec 2026).
  const [checkoutCancelled, setCheckoutCancelled] = useState(false)
  const checkoutCancelledPill = checkoutCancelled && !nr && !book.chaptersProvisional
  useEffect(() => {
    if (!checkoutCancelledPill) return
    const timer = window.setTimeout(() => setCheckoutCancelled(false), CHECKOUT_CANCELLED_MS)
    return () => window.clearTimeout(timer)
  }, [checkoutCancelledPill])
  const [notebookCard, setNotebookCard] = useState<ChatConversation | null>(null)
  const [contentsConversation, setContentsConversation] = useState<ChatConversation | null>(null)
  const [recentChapterReturn, setRecentChapterReturn] = useState<(LabBookPlace & { libraryBookId: string }) | null>(null)
  // "Continue from chapter 5": another device moved this book back a chapter or more; the place this device had
  // read to is offered on the page the reader lands on, until they read on from there (labFurtherPlace.ts).
  const [furtherPlace, setFurtherPlace] = useState<FurtherPlace | null>(null)
  // An own book read on another device after the place this phone opened (phoneOwnStart.ts): offered as one quiet
  // line, never followed. Only its address is held; it goes nowhere but the page opened from the line.
  const [ownElsewhere, setOwnElsewhere] = useState<string | null>(null)
  useEffect(() => {
    const check = source || userBook ? null : phoneOwnElsewhere()
    if (!check) return
    let live = true
    void check.then(found => { if (live && found) setOwnElsewhere(found.href) })
    return () => { live = false }
    // Asked once, for the page this phone opened at its start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const furtherPlaceSeenRef = useRef(false)
  // "Back to reading" after a Notebook jump: an offer made right after the jump.
  // It leaves when tapped, when the reader goes somewhere else on purpose
  // (Contents, search, another chapter) or once they read on at the destination
  // (a page turn or a scroll of their own). The landing itself is none of these.
  const [notebookReturn, setNotebookReturn] = useState<(ContentsPlace & { bookId: string; editionKey: string }) | null>(null)
  const [contentsTarget, setContentsTarget] = useState<(ContentsPlace & { bookId: string; navigation: number; within?: boolean; chapterOnly?: boolean; chat?: ChatConversation; flash?: PhoneCardRange['range'] }) | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [readerControlsVisible, setReaderControlsVisible] = useState(true)
  const [superMenuOpen, setSuperMenuOpen] = useState(false)
  const [superSheet, setSuperSheet] = useState<LabV2SheetLayer | null>(null)
  const [compareFromLayout, setCompareFromLayout] = useState(false)
  // The book's reading angle (labReadingAngle.ts), set in AI settings' This book tab: from the t menu's Reading angle
  // row and the first chapter's end (Anders, 16 Nov 2026: offered once the reader has started, never before the first page).
  const [bookAngle, setBookAngle] = useReadingAngle(book.bookId || 'bible')
  // The book's "Before you start" card opens folded (Anders, 10 Nov 2026); the reader opens it with its +.
  const [startCardOpen, setStartCardOpen] = useState(false)
  // AI settings' This book reads the open book here (its own lengths ride on this book's requests: labAiPrefs.ts).
  useEffect(() => { setAiSettingsBook(book.bookId || 'bible'); return () => setAiSettingsBook(null) }, [book.bookId])
  // Summarize, chapter-end summary and Primer: a card of beats, kept out of the chat feed.
  const [chapterNotes, setChapterNotes] = useState<{ request: ChapterNotesRequest; title: string; own?: OwnChapterNotesSource; railAnchor?: MarginSourceAnchor; /** The chapter pill's Summary: the chapter-end request under the pill's name, at the chapter's start. */ as?: 'summary'; /** Summary opened from the chapter's end (11 Nov 2026): the same card, beside the chapter end. */ atEnd?: boolean; /** Opened from a Bible book's title page: the card hangs on that page's own link, and is the whole book's (its request's `scope`, `book:<name>`; 16 Dec 2026). */ titlePage?: boolean } | null>(null)
  const [desktopChapterCards, setDesktopChapterCards] = useState<Array<NonNullable<typeof chapterNotes>>>([])
  const [desktopCatchup, setDesktopCatchup] = useState(false)
  // The whole book's Primer or Summary, from the book's start actions (approved mockup, Anders 9 Nov 2026).
  const [bookAction, setBookAction] = useState<{ kind: 'primer' | 'summary' | 'characters'; openedAt: number } | null>(null)
  // The desktop Margin reader: the whole book's Primer and Summary as margin cards beside the book's opening.
  const [desktopBookCards, setDesktopBookCards] = useState<Array<'primer' | 'summary' | 'characters'>>([])
  const [desktopBookPreviews, setDesktopBookPreviews] = useState<{ primer?: string; summary?: string; characters?: string }>({})
  const [desktopCatchupAsSummary, setDesktopCatchupAsSummary] = useState(false)
  useEffect(() => { setDesktopBookCards([]); setDesktopBookPreviews({}) }, [book.bookId])
  // Catch me up opened as a chapter's Summary: its card is named for the pill.
  const [catchUpAsSummary, setCatchUpAsSummary] = useState(false)
  useEffect(() => { if (superSheet !== 'catchup') setCatchUpAsSummary(false) }, [superSheet])
  const [superFirstView, setSuperFirstView] = useState(false)
  const superFirstViewRef = useRef(false)
  const revealOnlyRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(query.matches || document.documentElement.dataset.eink === 'true')
    onChange()
    query.addEventListener?.('change', onChange)
    window.addEventListener('tinct:display-profile', onChange)
    return () => { query.removeEventListener?.('change', onChange); window.removeEventListener('tinct:display-profile', onChange) }
  }, [])
  // A pointer can be plugged in or unplugged mid-session; re-read it when the
  // capability queries change rather than only at mount.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const onChange = () => setPageTurnAffordance(readPageTurnAffordance(layoutOverride))
    onChange()
    const queries = POINTER_QUERIES.map(query => {
      try { return window.matchMedia(query) } catch { return null }
    })
    for (const query of queries) query?.addEventListener?.('change', onChange)
    return () => { for (const query of queries) query?.removeEventListener?.('change', onChange) }
  }, [layoutOverride])
  // The chapter the reader last entered by reading on from the one before it.
  const enteredForwardRef = useRef<number | null>(null)
  // The chapter whose last page the reader reached by reading forward. Leaving
  // it from there for another chapter (Contents, a highlight, a chat) finishes
  // it, the same as turning past that page.
  const readToEndRef = useRef<number | null>(null)
  // The reader's own saved place, as the reader reopened on it: this device's record, the account's, another
  // device's, or an own book's. Reopening on a chapter's last page at that place arms readToEndRef too: reading
  // put the place there. Anders, 3 Dec 2026: Proverbs 27 read to its last page one morning, the reader reopened
  // there the next, and his jump on from Contents left it without a read mark.
  const resumedPlaceRef = useRef<{ chapterNumber: number; paragraphIndex: number; wordIndex: number } | null>(
    readerHandoff ? null
      : userBook ? (userBook.place ? { chapterNumber: userBook.place.chapterNumber, paragraphIndex: userBook.place.paragraphIndex, wordIndex: userBook.place.wordIndex } : null)
      : boot.resume ? { chapterNumber: boot.resume.sequentialChapter, paragraphIndex: boot.resume.paragraphIndex, wordIndex: boot.resume.wordIndex } : null,
  )
  const [pageTurn, setPageTurn] = useState<{
    direction: 'next' | 'previous'
    nonce: number
  } | null>(null)
  // The new reader's spread: a page turn into another chapter (goNext, goPrev) holds the old spread over the book
  // (`nrTurnHold`, NrLeafTurn) until the chapter it goes to has arrived and settled, then turns it like any other page
  // (owner, 10 Dec 2026). The ref names the chapter awaited; nothing here touches the place. Null with the switch off.
  const [nrTurnHold, setNrTurnHold] = useState<{ direction: 'next' | 'previous'; nonce: number } | null>(null)
  const nrChapterTurnRef = useRef<{ chapter: number; direction: 'next' | 'previous'; asked: number } | null>(null)
  const nrChapterTurnOnRef = useRef(false)
  /** The chapter the reader has waited for already, behind bars or a held spread: its bars stand on until its pages do. */
  const nrLateChapter = useRef<number | null>(null)
  /** The turn under way was made by hand (NrLeafTurn): its leaf is already down. */
  const nrPulledOver = useRef(false)
  // The phone's turn into another chapter: which way the held page leaves (NrPageSlide `chapterTurn`). A jump sets none.
  const nrPhoneChapterTurnRef = useRef<{ chapter: number; direction: 'next' | 'previous' } | null>(null)
  // While the old spread is held and then turns, the bar's chapter and the foot's figures stay those of the spread on
  // screen; they change as the leaf comes down (read-through 10 Dec 2026, bug 18: the header and "% of chapter" named
  // the new chapter while the old spread still stood). Each render leaves its own in `nrShownChromeRef`.
  const nrShownChromeRef = useRef<{ chapter: string; foot: unknown } | null>(null)
  const [nrHeldChrome, setNrHeldChrome] = useState<{ chapter: string; foot: unknown } | null>(null)
  const nrHeldChromeTimer = useRef(0)
  const releaseNrHeldChrome = useCallback((after = 0) => {
    window.clearTimeout(nrHeldChromeTimer.current)
    if (!after) { setNrHeldChrome(null); return }
    nrHeldChromeTimer.current = window.setTimeout(() => setNrHeldChrome(null), after)
  }, [])
  useEffect(() => () => window.clearTimeout(nrHeldChromeTimer.current), [])
  const cancelNrChapterTurn = useCallback(() => {
    if (!nrChapterTurnRef.current) return
    nrChapterTurnRef.current = null
    setNrTurnHold(null)
    releaseNrHeldChrome()
  }, [releaseNrHeldChrome])
  const requestNrChapterTurn = useCallback((chapter: number, direction: 'next' | 'previous') => {
    if (!nrChapterTurnOnRef.current) return
    nrChapterTurnRef.current = { chapter, direction, asked: performance.now() }
    nrLateChapter.current = null
    nrPulledOver.current = false
    setNrHeldChrome(current => current ?? nrShownChromeRef.current)
    // At the latest a moment after a hold is given up (NR_TURN_WAIT_MS), the bar names the chapter shown.
    window.clearTimeout(nrHeldChromeTimer.current)
    nrHeldChromeTimer.current = window.setTimeout(() => setNrHeldChrome(null), 2600)
    setNrTurnHold(current => ({ direction, nonce: (current?.nonce ?? 0) + 1 }))
  }, [])
  // The new reader: a chapter whose text is still on its way after 400 ms (N-11; NrLoadingLeaf). Null with the switch off.
  const [nrLoadingChapter, setNrLoadingChapter] = useState<{ number: number; title: string } | null>(null)
  // The new reader's edition panel under the bar's edition part (S7, rule 15.9; F295). Null with the switch off.
  const [nrEditionOpen, setNrEditionOpen] = useState(false)
  const nrLoadingTimerRef = useRef<number | null>(null)
  useEffect(() => {
    if (!pageTurn) return
    const nonce = pageTurn.nonce
    const timer = window.setTimeout(() => {
      setPageTurn(current => current?.nonce === nonce ? null : current)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [pageTurn])
  const [voiceLabView, setVoiceLabView] = useState<VoiceTinctView>('read')
  const [voiceHistoryFixture, setVoiceHistoryFixture] = useState(false)
  const [voiceActions, setVoiceActions] = useState<LabVoiceActionEntry[]>([])
  const [inTheBookOpen, setInTheBookOpen] = useState(false)
  const [peekBook, setPeekBook] = useState(false)
  // Back (phone back gesture, browser Back) closes the panel in front instead
  // of leaving the reader.
  useBackCloses(tocOpen, () => setTocOpen(false))
  useBackCloses(superMenuOpen, () => setSuperMenuOpen(false))
  useBackCloses(superSheet !== null, () => setSuperSheet(null))
  // The new reader's AI settings card: Android Back (and Escape, in its frame) closes it, as every other card.
  useBackCloses(nrAiSettings !== null, () => setNrAiSettings(null))
  useBackCloses(printing, () => setPrinting(false))
  // The account cards (src/cards, CARDS-BRIEF.md) open over the reader while the
  // layer is 'account', so every overlay guard above applies to them; the
  // reader never unloads. An old account link arrives as ?card=<name>.
  const accountCardRef = useRef<CardName | null>(null)
  useEffect(() => {
    const card = consumeCardParam()
    if (!card) return
    accountCardRef.current = card
    setSuperSheet('account')
  }, [])
  const accountCardsWanted = superSheet === 'account'
  const [planNote, setPlanNote] = useState<PlanNote | null>(null)
  // A reader on Free (no month of Premium): asked once per open, after the page is up. Until it is known, Play works and
  // the Worker decides; older recordings, which it serves to everyone, stop when the answer comes.
  const [freePlan, setFreePlan] = useState(false)
  const freePlanRef = useRef(false)
  freePlanRef.current = freePlan
  const openPlans = useCallback(() => { accountCardRef.current = 'account'; setSuperSheet('account') }, [])
  // The menu's Profile row shows a dot while someone asks to be friends (social/followRequests.ts).
  const requestDotUser = signedIn && !privateBook ? (authUser?.id ?? (authToken === undefined ? readCachedSupabaseUser()?.id ?? null : null)) : null
  const readRequestToken = useCallback(async () => authToken ?? await readSupabaseAccessToken(), [authToken])
  const followRequests = useFollowRequests(requestDotUser, readRequestToken)
  // The same dot on the t button (Anders, 16 Nov 2026), and the menu's request row: shown for the one open of the
  // menu that found a request due (that open marks them seen, as Following you does), so Follow back can be used.
  const profileDot = followRequests.due
  const settleFollowRequest = followRequests.settle
  const [menuRequestShown, setMenuRequestShown] = useState<{ request: MenuRequest<FindRow>; followBack: MenuFollowBack } | null>(null)
  useEffect(() => {
    if (!accountCardsWanted) { closeLoadedAccountCards(); return }
    const start = accountCardRef.current ?? 'you'
    accountCardRef.current = null
    let live = true
    void loadAccountCards().then(cards => cards.openAccountCards({
      start,
      dark: resolvedDarkMode,
      deskTop: 76,
      // Profile's AI settings row: the new reader's card, not today's full-screen dialog (12 Dec 2026).
      onOpenAiSettings: nrOnRef.current ? () => openAiSettingsRef.current(false, 'direct') : undefined,
      onClose: () => setSuperSheet(layer => (layer === 'account' ? null : layer)),
    })).then(opened => {
      if (opened || !live) return
      // Signed out: the account lives behind sign-in, which says "Keep your place" and names the book.
      setSuperSheet(null)
      rememberSignInBook(book.bookTitle)
      pageLocation().assign(labSignInUrl(labCurrentPath(), 'save_place'))
    }, () => {
      // The cards' code could not load (offline before first use): nothing opened.
      if (live) setSuperSheet(layer => (layer === 'account' ? null : layer))
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opened once per 'account'; the theme is read at open
  }, [accountCardsWanted])
  useEffect(() => () => closeLoadedAccountCards(), [])
  useBackCloses(bookSwitcherOpen, () => setBookSwitcherOpen(false))
  useBackCloses(chapterNotes !== null, () => setChapterNotes(null))
  useBackCloses(bookAction !== null, () => setBookAction(null))
  useBackCloses(inTheBookOpen, () => { setInTheBookOpen(false); setPeekBook(false) })
  const [phoneAskOpen, setPhoneAskOpen] = useState(false)
  const [phoneKeyboardOpen, setPhoneKeyboardOpen] = useState(false)
  const askInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  /** Rendered page for the companion's reading trail; written once chapter progress is known. */
  const askPageRef = useRef<{ pageNumber: number; totalPages: number } | null>(null)
  /** Words per page held for one leaf geometry, with the leaf it was measured at. */
  const wordsPerPageRef = useRef<{ wordsPerPage: number; leafHeight: number; stored?: boolean } | null>(null)
  const storedCapacityRef = useRef('')
  const progressTotalRef = useRef<{ key: string; total: number } | null>(null)
  /** The new reader: words per leaf first measured for each leaf geometry this visit, so a layout round trip (spread →
   *  margin → spread) comes back to the same figure, and with it the same folios (read-through bug 6). */
  const nrLeafCapacityMemoRef = useRef(new Map<string, number>())
  /** The new reader's spread folios (newReader/core/folios.ts). */
  const nrFolioChainRef = useRef<ReturnType<NonNullable<typeof nr>['nrFolioChain']> | null>(null)
  /** The spread's fixed page measure for folios (LabLeafCapacity.folioWordsPerLine), the first taken in this layout and type. */
  const nrFolioMeasureRef = useRef<{ key: string; measure: { wordsPerLine: number; linesPerLeaf: number } } | null>(null)
  /** Words one desktop leaf holds, measured from the layout by the paginator. */
  const [desktopLeafCapacity, setDesktopLeafCapacity] = useState<LabLeafCapacity | null>(null)
  const playbackInterruptedRef = useRef<() => boolean>(() => false)
  const [desktopAskOpen, setDesktopAskOpenState] = useState(false)
  // Each opening of chat is counted: the new reader's margin column shows Chat again on every opening (rule 10.4a).
  const [nrChatShow, setNrChatShow] = useState(0)
  const setDesktopAskOpen = useCallback((open: boolean) => {
    if (open) setNrChatShow(count => count + 1)
    setDesktopAskOpenState(open)
  }, [])
  // Desktop Chat minimized: hidden, with no orb or tab standing in for it
  // (chat pill removed 2026-10-08). The menu's Librarian row restores it.
  const [desktopChatMinimized, setDesktopChatMinimized] = useState(false)
  useEffect(() => { if (!desktopAskOpen) setDesktopChatMinimized(false) }, [desktopAskOpen])
  const [marks, setMarks] = useState<LabMark[]>([])
  const [focusParagraph, setFocusParagraph] = useState<number | null>(null)
  const [chrome, setChrome] = useState<LabChromeState>('reading')
  // Bible editions keep their own paragraphing (BSB sets poetry line by line):
  // desktop pairs those verse by verse (labVerseAlignment). Only a Bible pair
  // with no shared verse numbers cannot be set side by side.
  const pairedCompareUnavailable = useMemo(() => (book.bookId || 'bible') === 'bible'
    && needsVerseAlignment(book.paragraphs, book.compareParagraphs)
    && !buildVerseAlignment(book.paragraphs, book.compareParagraphs), [book.bookId, book.paragraphs, book.compareParagraphs])
  // Outside the Bible, compare pairs paragraph by paragraph: an edition marked
  // unaligned (Jane Eyre / Pride and Prejudice Danish keep the paragraphing
  // the English editions left on 2026-09-25) cannot be paired on any device.
  const unalignedCompare = (book.bookId || 'bible') !== 'bible'
    && [prefs.primaryEdition, prefs.compareEdition].some(key => allBookEditions.find(edition => edition.key === key)?.aligned === false)
  // Bible editions do not all have the same chapters (WEB Catholic has Tobit;
  // the others do not), and Greek Daniel 3 numbers its verses differently from
  // the Hebrew: Compare says so rather than pairing different passages.
  const compareChapterMissing = (book.bookId || 'bible') === 'bible' && prefs.compareOpen
    && !bibleEditionHasChapter(prefs.compareEdition, book.chapterNumber)
  const compareNumberingDiffers = (book.bookId || 'bible') === 'bible' && prefs.compareOpen
    && !bibleVerseNumbersCorrespond(prefs.primaryEdition, prefs.compareEdition, book.chapterNumber)
  // Compare is a desktop view (Anders, 10 Nov 2026): the phone reads one edition, chosen as Main version in Book settings.
  const mobileCompareEnabled = false
  const desktopCompareEnabled = !showPhoneChrome && prefs.compareOpen && prefs.primaryEdition !== prefs.compareEdition
    && book.compareParagraphs.length > 0 && !pairedCompareUnavailable && !unalignedCompare && !compareNumberingDiffers
  // Aa can offer Compare before a second edition has been chosen. Choosing it
  // then opens the existing version picker instead of comparing the main text
  // with itself or mounting an unavailable pair.
  const desktopCompareChoiceAvailableOff = !showPhoneChrome && !privateBook && bookEditions.some(edition =>
    edition.key !== prefs.primaryEdition && edition.aligned !== false
    && allBookEditions.find(main => main.key === prefs.primaryEdition)?.aligned !== false
    && ((book.bookId || 'bible') !== 'bible' || bibleEditionHasChapter(edition.key, book.chapterNumber)
      && bibleVerseNumbersCorrespond(prefs.primaryEdition, edition.key, book.chapterNumber)))
  const readerParagraphs = mobileCompareActive && mobileCompareEnabled
    ? book.compareParagraphs
    : book.paragraphs
  const readerEditionKey = mobileCompareActive && mobileCompareEnabled
    ? prefs.compareEdition
    : prefs.primaryEdition
  // The edition that is not on screen. While Compare is available the reader
  // is always one swipe from it, so it is paginated in the background and the
  // swap has nothing left to measure.
  const standbyParagraphs = mobileCompareActive && mobileCompareEnabled
    ? book.paragraphs
    : book.compareParagraphs
  const standbyEditionKey = mobileCompareActive && mobileCompareEnabled
    ? prefs.primaryEdition
    : prefs.compareEdition
  const primaryEditionLabel = editionLabelFor(prefs.primaryEdition, allBookEditions)
  const compareEditionLabel = editionLabelFor(prefs.compareEdition, allBookEditions)
  // The new reader's pane (S7b): only off the phone surface; Compare keeps its two pages.
  // An iPad upright reading Scroll has no pane: it is the margin reader (Anders, 25 Dec 2026).
  const nrPane = nr && !showPhoneChrome && !handheldMargin ? nrPaneNow : null
  const nrSingle = !!nr && !!nrPane && nr.nrSinglePane(nrPane) && !desktopCompareActive
  const continuousReader = sharedReader && !showPhoneChrome && !desktopCompareActive && !privateDesktopClassic && !nrSingle
  // Free reading mode names what the Modern English was made from under each chapter heading, but not in Both, where
  // the column labels say it (freeMode.ts freeModeSourceLine).
  const freeModeSourceBook = FREE_MODE ? getBook(book.bookId || 'bible') : undefined
  const freeModeSource = freeModeSourceBook && !(desktopCompareActive && !showPhoneChrome) ? freeModeSourceLine(freeModeSourceBook) : null
  // Book scroll (Anders, 11 Nov 2026): the desktop Margin reader scrolls a whole scroll unit (a biblical book, a
  // titled division, else the whole book). Library books and, since 13 Nov 2026, a reader's own EPUBs, pasted texts
  // (no gap between their sections) and PDFs read as Tinct text; phone, two-page and Compare as before. A PDF's
  // original pages are read in their own viewer and never reach this reader.
  // On for every reader (Anders, 13 Nov 2026; an admin try-out from 11 Nov). Decided once, at first paint, so the
  // surface never changes mid-read; `?bookScroll=0` switches it off for the session, Appearance on this device.
  const [bookScrollOn] = useState(() => typeof window !== 'undefined' && bookScrollSwitch(search ?? window.location.search,
    (() => { try { return window.sessionStorage } catch { return null } })(), (() => { try { return window.localStorage } catch { return null } })()))
  const bookScroll = bookScrollOn && continuousReader && !book.chaptersProvisional
  const pastedSections = userBook?.pasted === true
  // Insert link gives the article a linked “From …” line (paste-text.js).
  // Identify it without changing the saved edition or treating ordinary EPUBs as articles.
  const sourceChapter = pastedSections ? userBook?.edition.chapters[0] : undefined
  const linkedArticle = sourceChapter?.links?.[0]?.[0] === 0 && sourceChapter.paragraphs[0]?.startsWith('From ')
  const bookScrollUnitNow = useMemo(() => bookScroll ? bookScrollUnit(book.bookId || 'bible', book.chapters, book.chapterNumber, { sections: pastedSections }) : null,
    [bookScroll, book.bookId, book.chapters, book.chapterNumber, pastedSections])
  const bookScrollTexts = useBookScrollChapters(bookScroll, book.bookId || 'bible', prefs.primaryEdition)
  /** The chapters book scroll paints now, the reader's own included: their start actions and margin cards are shown. */
  const [bookScrollPainted, setBookScrollPainted] = useState<readonly number[]>([])
  const bookScrollControl = useRef<BookScrollControl | null>(null)
  /** An action on a neighbouring chapter, waiting for that chapter to become the reader's own (actOnChapter). */
  const pendingChapterAction = useRef<{ chapter: number; run: () => void; at: number } | null>(null)
  const toggleMarginRef = useRef<(id: string) => void>(() => {})
  const openNoteRef = useRef<(markId: string) => void>(() => {})
  /** The next chapter handoff is the reader's own act (a pill, a selection, a card), not the reading line moving. */
  const explicitAdoption = useRef(false)
  const desktopPaging = !continuousReader && !showPhoneChrome && browserHasNativePaging()
  const desktopSpread = desktopPaging && !desktopCompareActive && !nrSingle
  // N-58 (S7, F290): on the new reader's spread a biblical book opens on its half-title page, never on production's
  // cover page. `faced`: the book's chapter 1 whose half-title has just faced the end of the book before it, so that
  // chapter opens on the next page, the left-hand page (rule 5.3). Null with the switch off: nothing changes.
  const nrHalfTitleRef = useRef<{ spread: boolean; faced: number | null }>({ spread: false, faced: null })
  nrHalfTitleRef.current.spread = !!nr && desktopSpread
  const measuredPaging = !continuousReader && (showPhoneChrome || desktopPaging) && browserHasNativePaging()
  const [desktopMeasuredKey, setDesktopMeasuredKey] = useState('')
  const [returnTo, setReturnTo] = useState<LabReturnTo>('reading')
  // The composer draft lives outside this component's state, so a keystroke renders only the field (labDraftStore).
  const [draftStore] = useState(() => createDraftStore())
  const setDraft = draftStore.set
  // An Ask (a passage or a figure) opens blank and is its own conversation; Chat shows the whole thread (1 Dec 2026).
  const [askFresh, setAskFresh] = useState<FreshAsk | null>(null)
  // Closing the companion ends an Ask; the next open is Chat.
  useEffect(() => { if (!phoneAskOpen && !desktopAskOpen) setAskFresh(null) }, [phoneAskOpen, desktopAskOpen])
  const [askAttachment, setAskAttachment] = useState<{ bookId: string; text: string; figure?: LabFigure; sourceLocation?: { chapterNumber: number; chapterLabel: string; paragraphIndex: number } } | null>(null)
  // The figure card over the page (LabFigure.tsx); an overlay only, it never moves the reader.
  const [figureCard, setFigureCard] = useState<LabFigure | null>(null)
  useEffect(() => {
    setAskAttachment(current => current?.bookId === book.bookId ? current : null)
  }, [book.bookId])
  // The phone call surface. `callOpen` is the reader's own intent: it stays
  // true through a dropped connection, so a call that lost its transport can
  // say so and offer to reconnect instead of vanishing.
  const [callOpen, setCallOpen] = useState(false)
  const callOpenRef = useRef(false)
  callOpenRef.current = callOpen
  const callAnchorRef = useRef<LabCallAnchor | null>(null)
  const endCallRef = useRef<() => void>(() => {})
  const talkTrialEndedRef = useRef<() => void>(() => {})
  // Desktop only: the panel collapsed to the corner pill. Rendering state; it
  // never touches the session or the reader's place.
  const [callMinimized, setCallMinimized] = useState(false)
  // The new reader: a chapter move Talk made, kept for its "moved to chapter {n} · undo" line (NEW-BEHAVIOUR.md N-39).
  const [nrTalkMove, setNrTalkMove] = useState<{ chapter: number; from: { chapter: number; paragraphIndex: number; wordIndex: number } } | null>(null)
  // The paragraph the conversation is about, tinted on the desktop page.
  const [callParagraph, setCallParagraph] = useState<number | null>(null)
  // True from the moment the reader asks for a call until the session reports
  // its first transport fact. It is the only place "no report yet" is read as
  // connecting; after that, no session means no connection.
  const [callAwaitingConnection, setCallAwaitingConnection] = useState(false)
  // A user book is read aloud only for its signed-in owner, and only when the
  // server says own-book narration is on; the voices request names no book.
  useEffect(() => {
    if (!privateBook || !signedIn) return
    let cancelled = false
    void fetchNarrationPilotInfo().then((info) => { if (!cancelled) setNarrationInfo(info) })
    return () => { cancelled = true }
  }, [privateBook, signedIn])
  const ownNarration = privateBook && signedIn && narrationInfo?.enabled === true && narrationInfo.ownBooks === true
    && narrationInfo.provider === 'grok' && narrationVoice != null && prefs.primaryEdition === 'own-en'
  const [accountPrompt, setAccountPrompt] = useState<LabAccountPromptRequest | null>(null)
  useEffect(() => {
    if (signedIn) {
      setAccountPrompt(null)
      // Signing in spends nothing: the anonymous allowance is handed back, so
      // a later sign-out on the same device starts from ten again.
      clearLabAiActionCount()
    }
  }, [signedIn])
  const signInReturnTo = labCurrentPath()
  // Paid Modern English editions of added public-domain books (labModernEdition.ts).
  const modernBookId = book.bookId || 'bible'
  const modernPrefsRef = useRef(prefs)
  modernPrefsRef.current = prefs
  const modernEnabled = !privateBook && isPublicBookId(modernBookId) && modernEditionsEnabled()
  // The paragraphs on the page in view (set below, once the pages are known): a
  // page with any paragraph not yet in Modern English is covered, never shown.
  const [modernVisible, setModernVisible] = useState<ModernVisible | null>(null)
  const modern = useLabModernEdition({
    enabled: modernEnabled,
    bookId: modernBookId,
    editionKey: prefs.primaryEdition,
    chapterNumber: book.chapterNumber,
    pending: !!book.modernPending,
    written: book.modernWritten,
    visible: modernVisible,
    paragraphCount: book.paragraphs.length,
    // Signed in, the status carries an offer only for Premium (trial included).
    readToken: signedIn ? readSupabaseAccessToken : undefined,
    // Back from a completed purchase: read the edition just bought.
    onPurchased: () => {
      const registered = getBook(modernBookId)
      if (!registered?.editions.some(edition => edition.key === MODERN_EDITION_KEY)) return
      updatePrefs(labPrefsForMainEdition(modernPrefsRef.current, MODERN_EDITION_KEY, modernBookId, registered.editions, registered.year))
    },
  })
  const modernBlocksNextRef = useRef(false)
  modernBlocksNextRef.current = modern.wait !== null
  const [modernNoteDismissed, setModernNoteDismissed] = useState<string | null>(null)
  const [modernCheckoutBusy, setModernCheckoutBusy] = useState(false)
  const buyModernEdition = useCallback(async () => {
    const token = await readSupabaseAccessToken()
    if (!token) return
    setModernCheckoutBusy(true)
    try {
      const url = await startModernCheckout(modernBookId, book.chapterNumber, token)
      markPendingPurchase(modernBookId)
      pageLocation().assign(url)
    } catch (error) {
      setModernCheckoutBusy(false)
      // Premium only (trial included): the account sheet, with its Premium offer, says the rest.
      if (error instanceof Error && error.message === MODERN_PREMIUM_REQUIRED) setSuperSheet('account')
    }
  }, [modernBookId, book.chapterNumber])
  const [readingPageIndex, setReadingPageIndex] = useState(
    readerHandoff?.savedPlace?.page ?? boot.resume?.pageIndex ?? 0,
  )
  const [nativePagesRevision, setNativePagesRevision] = useState(0)
  const [nativeMeasuredContent, setNativeMeasuredContent] = useState<string[] | null>(null)
  // A head-first map (LabNativePaginator `headFirst`): its opening page is
  // laid out, the rest of the chapter follows a moment later. The page is
  // shown; nothing turns onto, counts or verifies the rest until it is in.
  const [nativeHeadContent, setNativeHeadContent] = useState<string[] | null>(null)
  // When the head-first map on screen arrived (0: none). Page turns wait for
  // the full map, never for long (LAB_HEAD_FIRST_HOLD_MS).
  const nativeHeadOnlyRef = useRef(0)
  // A forward turn asked for while that map was on screen, taken once the
  // full map arrives or the existing provisional-map deadline expires.
  const headFirstTurnRef = useRef(false)
  const headFirstTurnTimerRef = useRef<number | null>(null)
  // How many leading pages of the head-first map on screen are exactly laid out (the rest are the column flow's
  // stand-ins), the paginator's reader of the pages it has closed since, and when the turn now held began waiting.
  // A turn takes a page only once it is exact (owner, 11 Dec 2026, on a real iPhone: a page turned onto a stand-in
  // showed a line too few, then changed under the reader when the full map came in).
  const nativeExactPagesRef = useRef(Infinity)
  const nativeMapProgressRef = useRef<LabNativeMapProgressReader | null>(null)
  const headFirstHoldSinceRef = useRef(0)
  const cancelHeadFirstTurn = useCallback(() => {
    headFirstTurnRef.current = false
    headFirstHoldSinceRef.current = 0
    if (headFirstTurnTimerRef.current !== null) window.clearTimeout(headFirstTurnTimerRef.current)
    headFirstTurnTimerRef.current = null
  }, [])
  useLayoutEffect(() => cancelHeadFirstTurn, [book.bookId, book.chapterNumber, readerEditionKey, desktopPaging, cancelHeadFirstTurn])
  // Scroll in between counts too: a phone turned sideways and back estimates its pages afresh, and with the map from
  // before the turn still taken for theirs, a long chapter showed a wrong page until it was laid out.
  useLayoutEffect(() => { setNativeMeasuredContent(null); setNativeHeadContent(null); nativeHeadOnlyRef.current = 0 }, [desktopPaging, measuredPaging])
  const nativeContentRef = useRef(readerParagraphs)
  nativeContentRef.current = readerParagraphs
  // The edition a saved place is numbered in. A switch between editions whose paragraphs do not line up changes the
  // preference first and the text a moment later; until that text is on screen the place still counts the outgoing
  // edition's paragraphs, and is saved as that edition's (a coherent tuple), never as the incoming one's.
  const shownEditionKey = chapterEditionKey(book.paragraphs)
  // Bible editions are all marked aligned, but a Psalm has 20 paragraphs in one and 2 in another: their places are
  // numbered in the edition on screen too (read-through bug 4, 10 Dec 2026: "psalms 23:9:3" was saved as King James).
  const placeEditionKey = shownEditionKey && shownEditionKey !== prefs.primaryEdition
    && ((book.bookId || 'bible') === 'bible' || [shownEditionKey, prefs.primaryEdition].some(key => allBookEditions.find(edition => edition.key === key)?.aligned === false))
    ? shownEditionKey
    : prefs.primaryEdition
  const placeEditionKeyRef = useRef(placeEditionKey)
  placeEditionKeyRef.current = placeEditionKey
  const readerStateRef = useRef<LabReaderStateSnapshot>({
    pageIndex: readingPageIndex,
    primaryEditionKey: placeEditionKey,
    compareEditionKey: prefs.compareOpen && prefs.compareEdition !== prefs.primaryEdition ? prefs.compareEdition : undefined,
    readerMode: (showPhoneChrome ? mobileCompareActive : desktopCompareActive) ? 'compare' : 'read',
  })
  readerStateRef.current = {
    pageIndex: readingPageIndex,
    primaryEditionKey: placeEditionKey,
    compareEditionKey: prefs.compareOpen && prefs.compareEdition !== prefs.primaryEdition ? prefs.compareEdition : undefined,
    readerMode: (showPhoneChrome ? mobileCompareActive : desktopCompareActive) ? 'compare' : 'read',
  }
  // Only a Bible book opening (Genesis, Exodus, ...) shows a cover page.
  const [chapterCoverTitle, setChapterCoverTitle] = useState<string | null>(null)
  // A deep link to a word (a shared highlight, `paragraph=&word=`) opens the
  // page that holds it as the chapter naturally lays out — the page the
  // sharer was reading — through the same saved-place restore as Continue
  // (`restorePlaceRef`). It used to cut the map so a page began AT the word:
  // that page was built from a word-count estimate instead of the measured
  // layout, so it showed the highlight's few lines and then blank paper, and
  // on desktop both leaves stopped half-way (nightly QA, /q/fv7btyc, Oct 2026).
  const pendingMapHighlightRef = useRef<LabHighlight | null>(null)
  const [openAtEnd, setOpenAtEnd] = useState(false)
  const [pageMetrics, setPageMetrics] = useState<LabPageMetrics | null>(null)
  const [readingPages, setReadingPages] = useState<ChapterHearingPage[]>(() => chapterHearingPages(readerParagraphs, null))
  const [draftPages, setDraftPages] = useState<ChapterHearingPage[]>(readingPages)
  const [settleIndex, setSettleIndex] = useState<number | null>(0)
  const labRootRef = useRef<HTMLDivElement | null>(null)
  const pageWrapRef = useRef<HTMLDivElement | null>(null)
  const measureHostRef = useRef<HTMLDivElement | null>(null)
  const bottomChromeRef = useRef<HTMLDivElement | null>(null)
  const nativeFullscreenRef = useRef(false)
  const readingPagesRef = useRef(readingPages)
  readingPagesRef.current = readingPages
  const workingPagesRef = useRef(draftPages)
  workingPagesRef.current = draftPages
  const mobilePrimaryPagesRef = useRef<ChapterHearingPage[] | null>(null)
  const mobileCompareReturnPlaceRef = useRef<{ paragraphIndex: number; wordIndex: number } | null>(null)
  /**
   * The standby edition's page map, measured off-screen and keyed by the
   * layout it was measured in. A swap reads it instead of paginating, so the
   * incoming page is committed in the same paint as everything else.
   */
  const standbyPagesRef = useRef<{ key: string; pages: ChapterHearingPage[] } | null>(null)
  /**
   * The page map a swap has just committed, with the paragraphs it belongs
   * to. The content-change effect below re-paginates whenever the reader's
   * paragraphs change — which a swap is — and its estimate would overwrite
   * the measured map for the one frame before the native pass restores it.
   * That overwrite is what the reader saw as the flicker.
   */
  const swapCommittedRef = useRef<{ paragraphs: string[]; pages: ChapterHearingPage[] } | null>(null)
  /**
   * Phone Compare's passage: the compare edition's equivalent [start, end) of
   * the main page the flip started from, and the main place to return to
   * from its first page. Every compare page map is cut to it (when it fits a
   * page) so re-measuring cannot undo the cut.
   */
  const comparePassageRef = useRef<{ paragraphs: string[]; start: LabCompareAnchor; end: LabCompareAnchor; entryPlace: LabCompareAnchor } | null>(null)
  const withComparePassage = useCallback((pages: ChapterHearingPage[], paragraphs: string[]) => {
    const passage = comparePassageRef.current
    return passage && passage.paragraphs === paragraphs ? labComparePassagePages(pages, passage.start, passage.end).pages : pages
  }, [])
  /** The transient pill that names the version just swapped to. */
  const [versionPill, setVersionPill] = useState<{ label: string; nonce: number } | null>(null)
  // A later page or chapter action owns the reader. This prevents an older
  // async chapter response from replacing the tuple after the user turned back.
  const chapterNavigationRef = useRef(0)
  /** The chapter last asked for, for a page pulled by hand (NrLeafTurn): until it has come, no page of the old one turns. */
  const nrAwaitedRef = useRef<{ navigation: number; number: number } | null>(null)
  /** Places chosen in Contents and search: one on the page in view asks for no chapter and no other page. */
  const nrChosenRef = useRef(0)
  /** Chapters gone into on the way to where one turn back leads (retreatOver): the same turn, not another. */
  const nrSameTurnRef = useRef(0)
  /** Turns asked for while one into another chapter is under way on the spread; they follow it, unless the reader goes elsewhere. */
  const nrTurnsToCome = useRef({ turns: [] as { direction: number; asked: number; waited: number }[], wait: (_direction: number): boolean => false, look: () => {}, timer: 0, looked: 0, made: false, frames: 0, frame: -1, drawing: false, into: 0 })
  /** Lands a page falling into its turn (NrLeafTurn), before a key turns the next. */
  const nrLandLeaf = useRef(() => {})


  useEffect(() => {
    if (!mobileCompareEnabled && book.paragraphs.length > 0) setMobileCompareActive(false)
  }, [book.paragraphs.length, mobileCompareEnabled])

  // The passage belongs to one flip: it ends when Compare does.
  useEffect(() => {
    if (mobileCompareActive) return
    comparePassageRef.current = null
  }, [mobileCompareActive])

  useEffect(() => {
    if (!desktopCompareEnabled && !(newReader && showPhoneChrome) && book.paragraphs.length > 0) setDesktopCompareActive(false)
  }, [book.paragraphs.length, desktopCompareEnabled, newReader, showPhoneChrome])

  const toggleFullscreen = useCallback(async () => {
    setTocOpen(false)
    setPhoneAskOpen(false)
    if (typeof document === 'undefined') {
      setFullscreen(on => !on)
      return
    }
    const doc = document as LabFullscreenDocument
    const active = document.fullscreenElement || doc.webkitFullscreenElement
    if (active) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen()
        else await doc.webkitExitFullscreen?.()
        setFullscreen(false)
        return
      } catch {
        setFullscreen(false)
        return
      }
    }
    if (fullscreen) {
      setFullscreen(false)
      return
    }
    const root = labRootRef.current as LabFullscreenElement | null
    try {
      if (root?.requestFullscreen) await root.requestFullscreen()
      else if (root?.webkitRequestFullscreen) await root.webkitRequestFullscreen()
      else {
        setFullscreen(on => !on)
        return
      }
      setFullscreen(true)
    } catch {
      // Embedded previews and iPhone Safari can reject the native API. The
      // app-level layout still provides a useful distraction-free fallback.
      setFullscreen(on => !on)
    }
  }, [fullscreen])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const doc = document as LabFullscreenDocument
    const sync = () => {
      const active = !!(document.fullscreenElement || doc.webkitFullscreenElement)
      if (active) {
        nativeFullscreenRef.current = true
        setFullscreen(true)
      } else if (nativeFullscreenRef.current) {
        nativeFullscreenRef.current = false
        setFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])
  const readingPageIndexRef = useRef(readingPageIndex)
  readingPageIndexRef.current = readingPageIndex
  // How the desktop spread pairs its pages, for the voice's jumps (spreadIndexForPlace): set each render once the
  // chapter's opening side is known (below, next to openingOnRight).
  const spreadPairingRef = useRef<{ spread: boolean; firstPageOnRight: boolean }>({ spread: false, firstPageOnRight: false })
  /** The new reader's spread: the first page index on a left-hand page in the chapter shown (null elsewhere). */
  const nrSpreadFirstLeftRef = useRef<number | null>(null)
  /** The new reader's spread: for each chapter of the book open, whether its first page stands on the right this visit. */
  const nrPageZeroSideRef = useRef<{ book: string; right: Map<number, boolean> }>({ book: '', right: new Map() })
  /**
   * The page index to show a place the voice jumps to (a tapped word, Back to the voice, Play from a word chosen
   * while paused): on the desktop spread the pairing of pages is kept, so a right page never becomes a left page
   * (owner round 1, item 14). `current`: the left page in view.
   */
  const voiceJumpIndex = useCallback((pages: ChapterHearingPage[], place: { paragraphIndex: number; wordIndex: number }, current = readingPageIndexRef.current) =>
    spreadIndexForPlace(pages, place, current, spreadPairingRef.current), [])
  const settleIndexRef = useRef<number | null>(settleIndex)
  settleIndexRef.current = settleIndex
  const pagesStableRef = useRef(false)
  const unmeasuredTriesRef = useRef(0)
  const consumedOpeningRef = useRef<{ bookId: string; editionKey: string; chapterNumber: number; anchor: { paragraphIndex: number; wordIndex: number } } | null>(null)
  // The two-page spread: each crossing into a chapter, by the chapter it went into, and the turn back under way
  // (spreadRetreat.ts). `asked` until the chapter's text is in hand, then `landing` until its pages are.
  const [spreadCrossings] = useState(() => readSpreadCrossings<{ text: typeof nextOpening; page: typeof nextOpeningPage }>())
  const spreadRetreatRef = useRef<{ asked: SpreadRetreat | null; landing: SpreadRetreat | null }>({ asked: null, landing: null })
  /** The reader's moves asked for as it began: a later one ends it. */
  const spreadRetreatAskedRef = useRef(0)
  const spreadOpensAloneRef = useRef(false)
  /** The spread's pages are the ones measured for the chapter, type and window shown. */
  const spreadMeasuredRef = useRef(false)
  const retreatOverRef = useRef<(retreat: SpreadRetreat, to: 'before' | 'after') => boolean>(() => false)
  const chapterLandingRef = useRef<'start' | 'end' | null>(null)
  const landingChapterRef = useRef<number | null>(null)
  const handoffPlace = readerHandoff
    ? { paragraphIndex: readerHandoff.savedPlace?.paragraphIndex ?? 0, wordIndex: readerHandoff.savedPlace?.wordIndex ?? 0 }
    : null
  const initialPlace = handoffPlace ?? boot.place
  const placeRef = useRef(initialPlace)
  const [continuousAnchor, setContinuousAnchor] = useState(initialPlace)
  const restorePlaceRef = useRef<{ paragraphIndex: number; wordIndex: number } | null>(
    handoffPlace
      ? (handoffPlace.paragraphIndex || handoffPlace.wordIndex ? handoffPlace : null)
      : (boot.place.paragraphIndex || boot.place.wordIndex ? boot.place : null),
  )
  // The book on screen, for the edition switch (below): the place is carried from its text.
  const shownBookRef = useRef(book)
  shownBookRef.current = book
  // An edition whose paragraphs do not line up with the one on screen: the place as the incoming text numbers it
  // (labEditionSwitch.ts), applied in the commit that shows that text and never before it.
  const editionSwitchPlaceRef = useRef<{ content: string[]; place: { paragraphIndex: number; wordIndex: number } } | null>(null)
  const restorePageRef = useRef<number | null>(
    readerHandoff
      ? (readerHandoff.savedPlace?.paragraphIndex === undefined ? (readerHandoff.savedPlace?.page ?? null) : null)
      : (boot.resume && (boot.resume.paragraphIndex || boot.resume.wordIndex)
          ? null
          : (boot.resume?.pageIndex ?? null)),
  )
  const handoffActivatedRef = useRef(false)
  /** Whether the reader has scrolled the Margin reader on screen since it opened (placeForLayoutSwitch). */
  const marginScrolledRef = useRef(false)
  /** The Margin reader's first whole line at its last rest, and where its box and scroll stood then (placeForLayoutSwitch). */
  const marginSeenRef = useRef<{ chapterNumber: number; boxTop: number; scrollTop: number; place: { paragraphIndex: number; wordIndex: number } } | null>(null)
  const deepLinkCheckedRef = useRef(false)
  const headlineHeightRef = useRef(0)
  const chapterTitleRef = useRef(book.chapterTitle)
  const chapterNumberRef = useRef(book.chapterNumber)
  chapterNumberRef.current = book.chapterNumber
  const startHearingRef = useRef<() => void>(() => {})
  // Retry after the narration service was unreachable: Play once the voices have arrived (the render with them is in).
  useEffect(() => {
    if (!narrationRetryPlayRef.current || !narrationInfo?.enabled) return
    narrationRetryPlayRef.current = false
    const timer = window.setTimeout(() => startHearingRef.current(), 0)
    return () => window.clearTimeout(timer)
  }, [narrationInfo])
  const resumeListenRef = useRef<(forceAudio?: boolean) => void>(() => {})
  const setSpeedRef = useRef<(rate: number) => void>(() => {})
  const listenSpeedRef = useRef(1)
  const skipRef = useRef<(kind: LabPlaybackSkip) => void | LabPlaybackNavigationOutcome | Promise<void | LabPlaybackNavigationOutcome>>(() => {})

  const openLabVoiceView = useCallback((view: VoiceTinctView) => {
    if (view === 'read') {
      endCallRef.current()
      return
    }
    setVoiceLabView(view)
    setTocOpen(false)
    if (view !== 'cast') setInTheBookOpen(false)
    if (view !== 'chat') setPhoneAskOpen(false)
    if (view !== 'chat') setDesktopAskOpen(false)
    setPeekBook(false)

    if (view === 'settings') {
      setSuperSheet('reading')
    } else if (view === 'chat') {
      setPhoneAskOpen(showPhoneChrome)
      setDesktopAskOpen(!showPhoneChrome)
    } else if (view === 'cast') {
      setInTheBookOpen(true)
    }
  }, [showPhoneChrome])

  const restoreLabVoiceView = useCallback((snapshot: LabVoiceViewSnapshot) => {
    setVoiceLabView(snapshot.view)
    setPhoneAskOpen(snapshot.phoneAskOpen)
    setDesktopAskOpenState(snapshot.desktopAskOpen)
    setTocOpen(snapshot.tocOpen)
    setInTheBookOpen(snapshot.inTheBookOpen)
    setPeekBook(snapshot.peekBook)
  }, [])

  const voiceToolAdapter = createLabVoiceToolAdapter<LabVoiceViewSnapshot>({
    getViewSnapshot: () => ({
      view: voiceLabView,
      phoneAskOpen,
      desktopAskOpen,
      tocOpen,
      inTheBookOpen,
      peekBook,
    }),
    openView: openLabVoiceView,
    restoreView: restoreLabVoiceView,
    getTheme: () => resolvedDarkMode ? 'dark' : 'light',
    setTheme: theme => updatePrefs({ ...prefs, theme, darkMode: theme === 'dark' }),
    getFontSize: () => readingFontSize,
    setFontSize: fontSize => updatePrefs({ ...prefs, fontSize, fontSizeExplicit: true }),
    getAudioSpeed: () => listenSpeedRef.current,
    setAudioSpeed: speed => {
      listenSpeedRef.current = speed
      setSpeedRef.current(speed)
    },
    getReadingHistory: (period, bookQuery) => getLabVoiceReadingHistory({
      period,
      bookQuery,
      source: book,
      paragraphIndex: focusParagraph ?? placeRef.current.paragraphIndex,
      fixtureEnabled: voiceHistoryFixture,
      userId: authUser?.id ?? null,
    }),
  })

  const [listenSource, setListenSource] = useState(() => ({
    bookId: book.bookId || 'bible',
    chapterNumber: book.chapterNumber,
    paragraphs: book.paragraphs,
    followParagraphs: book.followParagraphs,
    audioTitle: book.audioTitle,
      chapters: book.chapters,
  }))
  // An own book is read without its footnote numbers and the notes at a chapter's end: the same words in the same places (userBook/noteMarks.ts).
  const listenText = useMemo(() => {
    const { paragraphs, quietFrom } = privateBook
      ? readAloudText(listenSource.paragraphs, registeredUserBook(listenSource.bookId)?.chapters.find(chapter => chapter.number === listenSource.chapterNumber)?.notes)
      : { paragraphs: listenSource.paragraphs }
    if (paragraphs === listenSource.paragraphs) return { paragraphs, quietFrom, followParagraphs: listenSource.followParagraphs }
    return { paragraphs, quietFrom, followParagraphs: listenSource.followParagraphs.map(item => ({ ...item, text: paragraphs[item.index] ?? item.text })) }
  }, [privateBook, listenSource.bookId, listenSource.chapterNumber, listenSource.paragraphs, listenSource.followParagraphs])
  const [browseWhileListening, setBrowseWhileListening] = useState(false)
  const [audioChapterTransitioning, setAudioChapterTransitioning] = useState(false)
  const audioChapterCompleteRef = useRef<() => boolean>(() => false)
  /** The next chapter's warmed narration opening, played straight from `ended` on a locked phone. */
  const nextChapterAudioRef = useRef<() => NextChapterAudio | null>(() => null)
  const browseWhileListeningRef = useRef(false)
  /** A word the reader tapped while audio was paused: the place Play resumes from. */
  const pausedJumpRef = useRef<{ bookId: string; chapterNumber: number; paragraphIndex: number; wordIndex: number } | null>(null)
  const listenPlayingRef = useRef(false)

  const lockPaginationRef = useRef(false)

  useLabFunnel({ bookId: book.bookId || 'bible', ready: book.paragraphs.length > 0, signedIn, authToken })

  // An essay collection's chapters are by their own writers (companion/authorship.ts).
  const authorshipOf = useMemo(() => book.collection
    ? (chapterNumber: number | undefined) => sourceAuthorship(book, chapterNumber)
    : undefined, [book])
  const ask = useLabAsk({
    voiceWarm: firstPageShown,
    bookTitle: book.bookTitle,
    bookAuthor: book.bookAuthor,
    authorshipOf,
    headerBook: book.headerBook,
    chapterLabel: book.chapterLabel,
    chapterNumber: book.chapterNumber,
    editionLabel: book.editionLabel,
    paragraphs: book.paragraphs,
    // A user book sends only a window around this paragraph: the page on screen when nothing is in focus.
    paragraphIndex: focusParagraph ?? (privateBook ? readingPages[readingPageIndex]?.paragraphIndex ?? 0 : 0),
    authToken,
    signedIn,
    onTalkTrialEnded: () => talkTrialEndedRef.current(),
    onAccountPrompt: (request) => {
      setAccountPrompt(request)
      // Keep the unsent question in the composer; a held-back Talk never connects.
      if (request.text) setDraft(request.text)
    },
    bookId: book.bookId || 'bible',
    editionKey: readerEditionKey,
    conversationId: (sharedReader && !showPhoneChrome && desktopContinuationId) || (contentsConversation?.bookId === (book.bookId || 'bible') ? contentsConversation.id : undefined),
    chapterCount: book.chapters.length,
    getPage: () => askPageRef.current,
    playbackInterrupted: () => playbackInterruptedRef.current(),
    onResumeListen: forceAudio => resumeListenRef.current(forceAudio),
    onSetPlaybackSpeed: (rate) => setSpeedRef.current(rate),
    onPlaybackSkip: (kind) => skipRef.current(kind),
    // A user book's chat stays on this device: no account row to sync with.
    userId: userBook ? null : authToken !== undefined ? (authToken ? (authUser?.id ?? null) : null) : undefined,
    ownCardController: sharedReader && userBook ? ownCardController : null,
    privateChatGuard: sharedReader && !!userBook,
    sharedReader,
    voiceToolAdapter,
    voiceVersion,
    voicePersona: prefs.voicePersona,
    talkSpeed: prefs.talkSpeed ?? 1,
    onTalkSpeedChange: applyTalkSpeed,
    onVoiceToolAction: (entry) => {
      setVoiceActions(current => {
        const next = [...current, entry].slice(-20)
        if (typeof window !== 'undefined') {
          ;(window as Window & { __tinctLabVoiceActions?: LabVoiceActionEntry[] }).__tinctLabVoiceActions = next
        }
        return next
      })
    },
    onVoiceToolSessionStart: () => {
      setVoiceActions([])
      if (typeof window !== 'undefined') {
        ;(window as Window & { __tinctLabVoiceActions?: LabVoiceActionEntry[] }).__tinctLabVoiceActions = []
      }
    },
  })

  const narrationCacheIdentity = narrationInfo?.voices.find(voice => voice.key === narrationVoice)?.cacheIdentity ?? null
  const narrationContextRef = useRef({ bookId: listenSource.bookId, editionKey: prefs.primaryEdition, chapter: listenSource.chapterNumber, paragraphs: listenText.paragraphs, voice: narrationVoice, identity: narrationCacheIdentity })
  narrationContextRef.current = { bookId: listenSource.bookId, editionKey: prefs.primaryEdition, chapter: listenSource.chapterNumber, paragraphs: listenText.paragraphs, voice: narrationVoice, identity: narrationCacheIdentity }
  // Keep only a few warmed chapter openings in this reader session. The
  // player still validates each paragraph against the exact current text.
  const warmedNarrationRef = useRef(new Map<string, NarrationParagraphResult[]>())
  const warmedNarrationKey = (bookId: string, edition: string, chapter: number, voice: string | null) =>
    JSON.stringify([bookId, edition, chapter, voice])
  const narrationPrepared = useCallback(() => {
    const c = narrationContextRef.current
    if (privateBook) return []
    return [...readNarrationReplay(c), ...(warmedNarrationRef.current.get(warmedNarrationKey(c.bookId, c.editionKey, c.chapter, c.voice)) ?? [])]
  }, [privateBook])
  const narrationEnsure = useCallback(async (indexes: number[], signal: AbortSignal, mode?: 'next' | 'all', fromChunks?: Record<number, number>) => {
    const context = narrationContextRef.current
    if (!context.voice) return []
    const token = authToken ?? await readSupabaseAccessToken()
    if (privateBook) {
      // An own book: its text goes to the own-book route only, nothing is kept in the replay cache.
      const bookHex = userBookHex(context.bookId)
      if (!bookHex) return []
      return ensureOwnNarration({
        bookHex,
        voice: context.voice,
        paragraphs: indexes
          .filter(index => index >= 0 && index < context.paragraphs.length)
          .map(index => ({ index, text: context.paragraphs[index], fromChunk: fromChunks?.[index] })),
        mode: mode ?? 'next',
      }, { signal, authToken: token })
    }
    const results = await ensureNarration({
      bookId: context.bookId,
      editionKey: context.editionKey,
      chapter: context.chapter,
      voice: context.voice,
      paragraphs: indexes
        .filter(index => index >= 0 && index < context.paragraphs.length)
        .map(index => ({ index, text: context.paragraphs[index], fromChunk: fromChunks?.[index] })),
      mode: mode ?? 'next',
    }, { signal, authToken: token })
    if (!signal.aborted) storeNarrationReplay(context, results)
    return results
  }, [authToken, privateBook])
  /** The session for an own book's Catch me up (signed-in only, like its narration). */
  const ownCatchUpToken = useCallback(async () => authToken !== undefined ? authToken : await readSupabaseAccessToken(), [authToken])
  const bookTransition = useMemo(() => narrationInfo?.provider === 'grok' && !privateBook
    ? bibleBookTransition(listenSource.bookId, listenSource.chapters, listenSource.chapterNumber) : null,
  [narrationInfo?.provider, privateBook, listenSource.bookId, listenSource.chapters, listenSource.chapterNumber])
  const narrationEndingEnsure = useCallback(async (signal: AbortSignal, mode?: 'next' | 'all', fromChunk?: number) => {
    if (!bookTransition || !narrationVoice) return []
    const token = authToken ?? await readSupabaseAccessToken()
    if (signal.aborted) return []
    return ensureNarration({
      kind: 'book-transition', nextChapter: bookTransition.nextChapter,
      bookId: listenSource.bookId, editionKey: prefs.primaryEdition,
      chapter: listenSource.chapterNumber, voice: narrationVoice,
      paragraphs: [{ index: 0, text: bookTransition.text, fromChunk }], mode,
    }, { signal, authToken: token })
  }, [bookTransition, narrationVoice, authToken, listenSource.bookId, listenSource.chapterNumber, prefs.primaryEdition])
  const nextChapterRequestsRef = useRef(0)
  // The spoken chapter announcement ("Chapter 1. Loomings."): asked for by chapter, never by words; the server builds
  // them from the book's chapter list (an own book's from its number and title on this device). Answers are kept here
  // beside the warmed openings, so a chapter warmed as the one before ran out starts with it at once.
  const announcementsRef = useRef(new Map<string, NarrationParagraphResult[]>())
  const keepAnnouncement = useCallback((key: string, results: NarrationParagraphResult[]) => {
    const cache = announcementsRef.current
    cache.delete(key)
    cache.set(key, results)
    while (cache.size > 8) cache.delete(cache.keys().next().value!)
  }, [])
  const announcesChapters = ownNarration || narrationInfo?.provider === 'grok'
  /** The chapter the voice went on into by itself (the chapter before ran out), until the reader goes elsewhere. */
  const arrivedByVoiceRef = useRef<number | null>(null)
  /**
   * The Bible's between-books line ("Next book: Exodus.") was just heard before `chapter`: its announcement is then only
   * "Chapter 1." (Anders, 29 Dec 2026); jumped to straight, it is "Exodus 1.". The server checks the line exists.
   */
  const afterBookTransition = (chapter: number, byVoice: boolean) => {
    if (!byVoice || privateBook || listenSource.bookId !== 'bible') return false
    const at = listenSource.chapters.findIndex(item => item.number === chapter)
    const previous = at > 0 ? listenSource.chapters[at - 1].number : undefined
    return previous != null && bibleBookTransition('bible', listenSource.chapters, previous)?.nextChapter === chapter
  }
  const announcementKey = (bookId: string, edition: string, chapter: number, voice: string | null, after: boolean) =>
    `${warmedNarrationKey(bookId, edition, chapter, voice)}${after ? '|after-book-transition' : ''}`
  const narrationOpeningEnsure = useCallback(async (signal: AbortSignal) => {
    const context = narrationContextRef.current
    if (!context.voice) return []
    const token = authToken ?? await readSupabaseAccessToken()
    if (signal.aborted) return []
    if (privateBook) {
      const bookHex = userBookHex(context.bookId)
      const title = listenSource.chapters.find(chapter => chapter.number === context.chapter)?.title
      if (!bookHex || !title || listenSource.chapterNumber !== context.chapter) return []
      return ensureOwnNarration({
        bookHex, voice: context.voice, paragraphs: [],
        announce: { number: context.chapter, title, opening: (context.paragraphs[0] ?? '').slice(0, 600) },
      }, { signal, authToken: token })
    }
    const after = afterBookTransition(context.chapter, arrivedByVoiceRef.current === context.chapter)
    return ensureNarration({
      kind: 'chapter-announcement', bookId: context.bookId, editionKey: context.editionKey,
      chapter: context.chapter, voice: context.voice, paragraphs: [{ index: 0 }], mode: 'next',
      ...(after ? { after: 'book-transition' as const } : {}),
    }, { signal, authToken: token })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, privateBook, listenSource.bookId, listenSource.chapters, listenSource.chapterNumber])
  const openingCue = useMemo(() => (announcesChapters ? {
    ensure: narrationOpeningEnsure,
    prepared: () => {
      const c = narrationContextRef.current
      const after = afterBookTransition(c.chapter, arrivedByVoiceRef.current === c.chapter)
      return announcementsRef.current.get(announcementKey(c.bookId, c.editionKey, c.chapter, c.voice, after)) ?? null
    },
    onResult: (results: NarrationParagraphResult[]) => {
      const c = narrationContextRef.current
      const after = afterBookTransition(c.chapter, arrivedByVoiceRef.current === c.chapter)
      keepAnnouncement(announcementKey(c.bookId, c.editionKey, c.chapter, c.voice, after), results)
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  } : undefined), [announcesChapters, narrationOpeningEnsure, keepAnnouncement, listenSource.bookId, listenSource.chapters])
  const narrationOption = useMemo(
    () => ((narrationApplies || ownNarration) && narrationVoice ? {
      voice: narrationVoice, ensure: narrationEnsure, prepared: narrationPrepared,
      // Own books are cut as the own-book route cuts them (English rules).
      language: editionNarrationLanguage ?? 'en',
      endingCue: bookTransition ? { text: bookTransition.text, ensure: narrationEndingEnsure } : undefined,
      openingCue,
      nextChapterRequests: nextChapterRequestsRef,
    } : null),
    [narrationApplies, ownNarration, narrationVoice, narrationEnsure, narrationPrepared, bookTransition, narrationEndingEnsure, editionNarrationLanguage, openingCue],
  )
  /** Nothing can be heard here: the player refuses to start, and Listen from here's gutter ▶ is never offered. */
  const listenPlaybackUnavailable = (privateBook && !ownNarration) || Boolean(temporaryHold) || (narrationInfo?.provider === 'grok' && streamedNarrationEdition ? !narrationOption : narrationOption || retainedBella ? false : audioUnavailable)
  const heardBookTitle = useHeardBookTitle(book.bookId || 'bible', editionNarrationLanguage, book.bookTitle)
  const listen = useLabListen({
    guardPlaybackRequests: true,
    playbackUnavailable: listenPlaybackUnavailable,
    bookId: listenSource.bookId,
    bookTitle: heardBookTitle,
    // The lock screen's second line (F1): the author, never for an own book.
    author: privateBook ? undefined : getBook(listenSource.bookId || book.bookId || 'bible')?.author,
    chapterTitle: book.chapterLabel,
    // An own book has no cover on the server; asking for one would name it.
    coverSrc: privateBook ? undefined : coverArtSrc(book.bookId || 'bible'),
    paragraphs: listenText.paragraphs,
    followParagraphs: listenText.followParagraphs,
    quietFrom: listenText.quietFrom,
    chapterNumber: listenSource.chapterNumber,
    audioEdition: narrationOption || retainedBella ? prefs.primaryEdition : audioEditionKey,
    narration: narrationOption,
    playbackSpeed: prefs.audioSpeed,
    onPlaybackSpeedChange: (audioSpeed) => updatePrefs({ ...prefs, audioSpeed }),
    titleClip: listenSource.audioTitle,
    onChapterComplete: () => audioChapterCompleteRef.current(),
    shownPlace: () => listenSource.bookId === (book.bookId || 'bible') && listenSource.chapterNumber === book.chapterNumber ? placeRef.current : null,
    nextChapterAudio: () => nextChapterAudioRef.current(),
    // The new reader rests two seconds between a chapter's last word and the next chapter (N-45, M-25). Off with the switch off.
    restBeforeNextChapter: nr ? () => nextLabChapter(book.chapters, book.chapterNumber) != null : undefined,
  })
  listenSpeedRef.current = listen.speed
  listenPlayingRef.current = listen.playing
  // Listening to an own book is not reported: the report would carry its id.
  useLabListenReport(listen.playing && !privateBook, listenSource.bookId || book.bookId || 'bible')
  // A signed-out reader listens five minutes a day (labListenTrial.ts); at 5:00 the sentence finishes, then the account sheet.
  const listenTrialEndRef = useRef<() => void>(() => {})
  useLabListenTrial({
    active: !signedIn && !FREE_MODE && !privateBook,
    // The new reader's rest between chapters is not counted (N-45, designer default); always false with the switch off.
    playing: listen.playing && !listen.pending && !listen.buffering && !listen.resting,
    follow: listen.follow,
    paragraphs: listenSource.paragraphs,
    onEnd: () => listenTrialEndRef.current(),
  })
  /** The Margin reader's newest paragraph in view at the foot: its page turns for reading time. */
  const [continuousTailParagraph, setContinuousTailParagraph] = useState<number | undefined>(undefined)
  // The new reader: no place while its title page and introduction, the first landing (with the book opening over it),
  // or The End page, are in front (R-048, N-54). The first turn on from the landing is the first place written.
  const nrHoldsPlace = newReader && (nrFront?.mode === 'open' || (nrFront?.mode === 'land' && nrFront.fresh) || nrEndOpen)
  // The library can resume from reading memory even without a position pin.
  // Never count the chapter laid out behind the unopened title as reading.
  useLabReadingYear({
    userId: authUser?.id ?? null,
    bookId: book.bookId || 'bible',
    chapter: book.chapterNumber,
    page: readingPageIndex,
    // A user book is not counted in the reading year (no pages, no device
    // time); with the reading-time ledger on, its time counts under the one
    // private bucket, never its id.
    onCover: privateBook || Boolean(chapterCoverTitle) || nrHoldsPlace,
    paused: tocOpen,
    listeningRef: listenPlayingRef,
    privateBook,
    // Margin keeps no pages: a new paragraph scrolled into view at the foot is its page turn (10 Nov 2026).
    turn: continuousReader ? continuousTailParagraph : undefined,
  })
  // Warm narration ahead of the listener: the next chapter's opening when the
  // chapter being heard nears its end. It follows the chapter playing
  // (listenSource), not the page shown, so browsing elsewhere while listening
  // does not stop the next chapter from being prepared.
  const narrationCurrentParagraph = listen.playing && listen.follow.kind !== 'none'
    ? listen.follow.paragraphIndex
    : listenSource.chapterNumber === book.chapterNumber ? (readingPages[readingPageIndex]?.paragraphIndex ?? 0) : 0
  useNarrationPrefetch({
    // Never for an own book: it is narrated on demand only, nothing ahead.
    active: !privateBook && !temporaryHold && Boolean(narrationOption) && listen.playing,
    voice: narrationVoice,
    bookId: listenSource.bookId,
    editionKey: prefs.primaryEdition,
    chapter: listenSource.chapterNumber,
    nextChapter: nextLabChapter(listenSource.chapters, listenSource.chapterNumber),
    paragraphCount: listenSource.paragraphs.length,
    currentParagraph: narrationCurrentParagraph,
    remainingSeconds: listen.chapterDuration > 0 ? Math.max(0, listen.chapterDuration - listen.chapterTime) / listen.speed : undefined,
    onPrepared: (target, results) => {
      storeNarrationReplay({ bookId: listenSource.bookId, editionKey: prefs.primaryEdition, chapter: target, identity: narrationCacheIdentity }, results)
      const cache = warmedNarrationRef.current
      const key = warmedNarrationKey(listenSource.bookId, prefs.primaryEdition, target, narrationVoice)
      cache.delete(key)
      cache.set(key, results)
      while (cache.size > 4) cache.delete(cache.keys().next().value!)
    },
    // The next chapter's announcement is asked for with its first sentences, and kept for its start.
    // Warmed only for the voice going on into it: after a between-books line, "Chapter 1.".
    announce: announcesChapters && narrationVoice ? async (target, signal, token) => ensureNarration({
      kind: 'chapter-announcement', bookId: listenSource.bookId, editionKey: prefs.primaryEdition,
      chapter: target, voice: narrationVoice, paragraphs: [{ index: 0 }], mode: 'next',
      ...(afterBookTransition(target, true) ? { after: 'book-transition' as const } : {}),
    }, { signal, authToken: token }) : undefined,
    onAnnouncement: (target, results) => keepAnnouncement(announcementKey(listenSource.bookId, prefs.primaryEdition, target, narrationVoice, afterBookTransition(target, true)), results),
    speed: listen.speed,
    requestsOut: () => listen.requestsOut() + listen.placesWaiting(),
    requestRef: nextChapterRequestsRef,
    authToken,
    readToken: readSupabaseAccessToken,
  })

  useEffect(() => {
    if (listen.playing || browseWhileListening) return
    setListenSource({
      bookId: book.bookId || 'bible',
      chapterNumber: book.chapterNumber,
      paragraphs: book.paragraphs,
      followParagraphs: book.followParagraphs,
      audioTitle: book.audioTitle,
      chapters: book.chapters,
    })
  }, [book.bookId, book.chapterNumber, book.paragraphs, book.followParagraphs, book.audioTitle, book.chapters, listen.playing, browseWhileListening])

  const handoffWritesSuspended = Boolean(
    readerHandoff
    && ((book.bookId || 'bible') !== readerHandoff.bookId || book.paragraphs.length === 0),
  )
  // A resolved place in another chapter is loading; the reader keeps its
  // resolving state (no chapter heading, no passage) until it lands.
  const [remoteResumePending, setRemoteResumePending] = useState(false)
  // The newer place being fetched, by its own number: other loads count up chapterNavigationRef too, and one of them (the
  // edition the place itself brought) left the page at "finding your place…" for good, saving nothing (28 Dec 2026).
  // `unshown`: its text did not come. Turns stay held behind that message, for a turn of the old page would be saved over it.
  const remoteResumeRef = useRef<{ number: number; pending: boolean; landing?: LabRestoreWatch | null; unshown?: LabBookPlace }>({ number: 0, pending: false })
  const endRemoteResume = useCallback((number: number) => {
    if (remoteResumeRef.current.number !== number || !remoteResumeRef.current.pending) return
    remoteResumeRef.current.pending = false
    setRemoteResumePending(false)
  }, [])
  /** A chapter chosen while a newer place was on its way, or did not come, is newer still. */
  const dropRemoteResume = useCallback(() => {
    remoteResumeRef.current = { number: remoteResumeRef.current.number + 1, pending: false }
    setRemoteResumePending(false)
  }, [])
  const showRemotePlaceRef = useRef<(place: LabBookPlace) => void>(() => {})
  // Set by the first tap, key or wheel on the reader; a cloud record that
  // lands after that never moves the page.
  const interactionRef = useRef(false)
  // Every tap, key, wheel or touch anywhere in the document: a reader action
  // after a saved-place restore was set owns the place from then on.
  const interactionCountRef = useRef(0)
  // A fresh start (readerHandoff.startFresh) holds every place write, and the reading memory, until the reader reads
  // in that book (the notePlace wrapper below). Tied to the book: another book opened in this page is not held.
  const freshStartHoldRef = useRef<{ bookId: string } | null>(readerHandoff?.startFresh ? { bookId: readerHandoff.bookId } : null)
  const [freshStartHeld, setFreshStartHeld] = useState(() => !!readerHandoff?.startFresh)
  // When the reader last touched the page (performance.now()): a page turn ends the hold only right after their input.
  const lastInteractionAtRef = useRef(-Infinity)
  // The account's place being restored (labRestoreTarget.ts): no place is
  // written until the settled page on screen holds it or the reader acts.
  const restoreWatchRef = useRef<LabRestoreWatch | null>(null)
  // The chapter whose page map is on screen, as restore targets are keyed.
  const shownChapterKeyRef = useRef(labRestoreChapterKey(book.bookId, book.chapterNumber))
  const restoreViewNow = (): LabRestoreView => ({
    chapterKey: shownChapterKeyRef.current,
    settled: pagesStableRef.current && !headFirstPending(nativeHeadOnlyRef.current),
    pages: readingPagesRef.current,
    pageIndex: readingPageIndexRef.current,
  })
  const watchRestore = (place: { paragraphIndex: number; wordIndex: number }, chapterKey: string) => {
    restoreWatchRef.current = { ...place, chapterKey, interactions: interactionCountRef.current, retries: 0 }
  }
  // A newer place is being fetched, did not come, or its text is in and its page not yet on screen.
  const movingToNewerPlaceRef = useRef<() => boolean>(() => false)
  movingToNewerPlaceRef.current = () => {
    const { pending, landing, unshown } = remoteResumeRef.current
    return pending || !!unshown || (!!landing && landing === restoreWatchRef.current && !restoreLanded(landing, restoreViewNow()))
  }
  // The new reader: a place from the account that arrives after this device painted its own and moves the page
  // (R-053, shouldFollowLateCloudResume, unchanged) keeps the painted place in memory only, to offer the way back
  // (R-150, N-52). `nrPaintedRef` holds the place on screen once the page has settled; null while resolving.
  const nrPaintedRef = useRef<{ chapterNumber: number; paragraphIndex: number; wordIndex: number; editionKey: string } | null>(null)
  const [nrLate, setNrLate] = useState<{ chapterNumber: number; paragraphIndex: number; wordIndex: number; editionKey: string; toChapter: number } | null>(null)
  // M-04, R-053: the account's place is waited for at most the first cloud wait. A place that comes after it, while
  // the device's place stands painted under the veil or after, is a late place: it moves the page as production does
  // and the way back is offered (R-150). Only the offer is added: production's resolution and writes are untouched.
  // A move back to an earlier chapter is offered as "further on this device" (production's offer), not as a late place.
  const nrMovedBackRef = useRef(false)
  const [nrWaited, setNrWaited] = useState(false)
  useEffect(() => {
    if (!newReader) return
    // The first wait for the account is over: an answer after this is late (nrNoteLateMove).
    const id = window.setTimeout(() => { nrSettledRef.current = true; setNrWaited(true) }, LAB_INITIAL_CLOUD_WAIT_MS)
    return () => window.clearTimeout(id)
  }, [newReader])
  const nrNoteLateMove = (toChapter: number, toParagraph = 0) => {
    // The title page stands only before the book's first words (N-49): an account place further on closes it, and the
    // landing with it (the book opening, if still running, leaves: it never opens onto a page that is not the place).
    if (newReader && (toChapter > 1 || toParagraph > 0)) setNrFront(front => (front?.mode === 'open' && !front.startAtEnd) || front?.mode === 'land' ? null : front)
    // Late: the account's answer to the head script's request (readerBootEntry.ts, sent as the page arrived) came after
    // the first cloud wait, and after this reader had opened. Without that request no late place is offered.
    const answer = nrAccountAnswerRef.current
    // Late (R-150): the answer came after the reader had stopped waiting for it and shown this device's place. Read
    // from the reader's own state when the answer arrived, not from a clock, so a busy device cannot misjudge it.
    const waited = !!answer && answer.answeredAt != null && answer.afterSettle && answer.answeredAt >= answer.openedAt
    const movedBack = nrMovedBackRef.current
    nrMovedBackRef.current = false
    const painted = newReader && waited && !movedBack ? nrPaintedRef.current : null
    if (painted && (painted.chapterNumber !== toChapter || painted.paragraphIndex !== placeRef.current.paragraphIndex)) setNrLate({ ...painted, toChapter })
  }
  const placeWritesSuspended = Boolean(temporaryHold) || bookLeft || Boolean(chapterCoverTitle) || handoffWritesSuspended || remoteResumePending || Boolean(readerLoadError) || tocOpen || nrHoldsPlace
  const positionSync = useLabPositionSync({
    book,
    placeRef,
    readerStateRef,
    sourceLocked: Boolean(source || userBook || (readerHandoff && !readerHandoff.resumeLatest)),
    resumeLibraryBookId: readerHandoff?.resumeLatest ? readerHandoff.bookId : undefined,
    resolveBeforePaint: true,
    writesSuspended: placeWritesSuspended,
    // A user book never reads or writes the account's position record: as a
    // signed-out reader it has no cloud to wait for, and its own place is
    // kept on this device below (userBookPlace).
    authToken: userBook ? null : authToken,
    // Same shape the reading-memory hook takes: an explicit token means an
    // explicit identity, so the position record is reconciled against the
    // same account the memory is.
    ownerId: userBook ? null : authToken !== undefined ? (authToken ? (authUser?.id ?? null) : null) : undefined,
    interactedRef: interactionRef,
    onMovedBack: (further) => { furtherPlaceSeenRef.current = false; nrMovedBackRef.current = true; setFurtherPlace(further) },
    onResolvedPlace: (resolved) => {
      const apply = (place: { sequentialChapter: number; paragraphIndex: number; wordIndex: number }) => {
        nrNoteLateMove(place.sequentialChapter, place.paragraphIndex)
        resumedPlaceRef.current = { chapterNumber: place.sequentialChapter, paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
        restorePlaceRef.current = { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
        watchRestore(restorePlaceRef.current, labRestoreChapterKey(book.bookId, book.chapterNumber))
        placeRef.current = { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
        setContinuousAnchor(placeRef.current)
        restorePageRef.current = null
        // On a head-first map the full map restores it (applyNativePages).
        if (pagesStableRef.current && readingPagesRef.current.length > 0 && !headFirstPending(nativeHeadOnlyRef.current)) {
          const idx = pageIndexForPlace(readingPagesRef.current, place.paragraphIndex, place.wordIndex)
          restorePlaceRef.current = null
          pageAnchorRef.current = { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
          readingPageIndexRef.current = idx
          setReadingPageIndex(idx)
        }
      }
      // A Bible place this edition does not have (read-through bug 4): at once the nearest place there is, then its
      // verse once the other editions' chapter is read, unless the reader has moved meanwhile.
      const shown = book
      if ((shown.bookId || 'bible') === 'bible' && shown.paragraphs.length && !placeInText(shown.paragraphs, resolved)) {
        const near = { ...nearestPlace(shown.paragraphs, resolved), sequentialChapter: resolved.sequentialChapter }
        apply(near)
        void bibleRestoreRepair(shown, resolved).then(repair => {
          if (!repair || shownBookRef.current.paragraphs !== shown.paragraphs) return
          if (placeRef.current.paragraphIndex !== near.paragraphIndex || placeRef.current.wordIndex !== near.wordIndex) return
          apply({ ...repair.place, sequentialChapter: resolved.sequentialChapter })
        })
        return
      }
      apply(resolved)
    },
    onRemoteResume: showRemotePlaceRef.current = (place) => {
      // The place names the book to load: a biblical pin is the Bible, a
      // registry pin is that book (never this book's loader with another
      // book's chapter number: a Crito 3 pin must not open Genesis 3).
      const currentLibraryBookId = book.bookId || 'bible'
      const selection = remoteResumeSelection(place, { libraryBookId: currentLibraryBookId, prefs })
      if (!selection) return
      if (selection.bookId === currentLibraryBookId) nrNoteLateMove(place.sequentialChapter, place.paragraphIndex)
      setChapterCoverTitle(null)
      // Own the reader like any chapter navigation: an older in-flight load
      // (the local chapter, an edition change) must not land after this one.
      const navigation = ++chapterNavigationRef.current
      const resume: typeof remoteResumeRef.current = remoteResumeRef.current = { number: remoteResumeRef.current.number + 1, pending: true }
      setRemoteResumePending(true)
      // A chapter still loading gives way with all it set: left behind, its loading page stood over this place for good.
      cancelNrChapterTurn()
      nrAwaitedRef.current = null
      if (nrLoadingTimerRef.current !== null) window.clearTimeout(nrLoadingTimerRef.current)
      nrLoadingTimerRef.current = null
      setNrLoadingChapter(null)
      if (keepPlayingChapterRef.current !== null) listen.stop()
      keepPlayingChapterRef.current = null
      setAudioChapterTransitioning(false)
      const notShown = () => { resume.unshown = place; setReaderLoadError('Your saved chapter is temporarily unavailable. Please reload to try again.') }
      // Late text still opens the place, after the message too.
      const late = window.setTimeout(() => {
        if (resume !== remoteResumeRef.current || !resume.pending) return
        notShown()
        endRemoteResume(resume.number)
      }, LAB_REMOTE_PLACE_WAIT_MS)
      void loadLabBookSource({
        readingFirst: true,
        bookId: selection.bookId,
        chapterNumber: place.sequentialChapter,
        primaryEditionKey: selection.primaryEditionKey,
        compareEditionKey: selection.compareEditionKey,
        // The place's own audio edition, never the one this device had open (remoteResumeAudioEditionKey).
        audioEditionKey: selection.bookId === currentLibraryBookId ? remoteResumeAudioEditionKey(selection) : undefined,
      }).then((loaded) => {
        if (navigation !== chapterNavigationRef.current) {
          // Overtaken by another edition's load or a new layout, not by a chosen chapter (dropRemoteResume): still to be shown.
          if (resume === remoteResumeRef.current) showRemotePlaceRef.current(place)
          return
        }
        if (loaded.chapterNumber !== place.sequentialChapter || !loaded.paragraphs.length) {
          throw new Error('Resume chapter unavailable')
        }
        // Install the anchor only with its own chapter. An outgoing native
        // measurement must never consume the incoming chapter's saved word.
        const paragraphIndex = Math.min(place.paragraphIndex, loaded.paragraphs.length - 1)
        const wordIndex = Math.min(place.wordIndex, Math.max(0, tokenizeHearingWords(loaded.paragraphs[paragraphIndex]).length - 1))
        // Bound to the incoming chapter: the outgoing chapter's paginator can
        // still finish a measurement before this chapter commits, and must
        // not take this place as its own (labRestoreTarget.ts).
        const loadedKey = labRestoreChapterKey(loaded.bookId, loaded.chapterNumber)
        restorePlaceRef.current = restoreTargetIn({ paragraphIndex, wordIndex }, loadedKey)
        watchRestore(restorePlaceRef.current, loadedKey)
        resume.landing = restoreWatchRef.current
        resume.unshown = undefined
        resumedPlaceRef.current = { chapterNumber: loaded.chapterNumber, paragraphIndex, wordIndex }
        placeRef.current = { paragraphIndex, wordIndex }
        setContinuousAnchor(placeRef.current)
        restorePageRef.current = null
        setReaderLoadError('')
        if (selection.prefs !== prefs) updatePrefs(selection.prefs)
        setBook(loaded)
      }).catch(() => {
        if (resume === remoteResumeRef.current) notShown()
      }).finally(() => {
        window.clearTimeout(late)
        endRemoteResume(resume.number)
      })
    },
  })
  const { initialPositionResolved, biblicalBook, readPositionState } = positionSync
  // Before the reader moves on to another chapter by itself (the voice reading on, a turn past the last page, the book
  // scroll reaching a chapter): a newer place is on its way, or another tab on this device stored one in this book that
  // this tab has not taken in yet. The latter is taken and shown now. Either way the reader does not move on: moving on
  // is written as a chapter entered and would outrank that newer place (30 Dec 2026). A chapter chosen from Contents,
  // or a book opened, is still the reader's own choice and is written as it is.
  const newerPlaceFirstRef = useRef<() => boolean>(() => false)
  newerPlaceFirstRef.current = () => movingToNewerPlaceRef.current() || (!userBook && positionSync.followNewerStoredPlace())
  // A user book's place: the same tuple, kept on this device under the same
  // suspensions, and saved a moment later to the reader's private copy in
  // their account (userBook/ownSync.ts: never the shared position stores),
  // so it opens there on their other devices. 'hide' sends what is waiting.
  const userPlaceBookRef = useRef(book)
  userPlaceBookRef.current = book
  // The place last handed on to be saved: the voice's word is never saved twice (labListenPlace.ts).
  const lastPlaceNoteRef = useRef<ListenPlace | null>(null)
  // Continue lists a book after three page turns in it (preReader/continueGate.ts, Anders 10 Dec 2026).
  // A turn here is each page turn the reader makes (goNext, goPrev) and, in the Margin reader, each
  // three quarters of a screen they scroll. Only the listing waits: the place is saved as always.
  const countContinueTurn = useCallback(() => { noteContinueTurn(userPlaceBookRef.current.bookId || 'bible') }, [])
  // A book read before that rule stays on Continue: before this visit's first place for it is
  // written (which is newer than the rule), its older stored place marks it listed. Until a stored
  // place is there (the account's record not yet taken in), it is looked at again.
  const continueKeptRef = useRef(new Set<string>())
  const keepContinueOnce = () => {
    const current = userPlaceBookRef.current
    const listId = current.bookId || 'bible'
    if (continueKeptRef.current.has(listId)) return
    const own = userBook && userBook.bookId === listId ? userBook.hex : null
    const positionKey = current.bookId && current.bookId !== 'bible' ? current.bookId : biblicalBookId(current.headerBook)
    const prior = own ? ownPlaceAt(own) : readLabPositionLocal().books[positionKey]?.updatedAt
    // Called with no place too: the gate then begins before the first place this visit writes.
    keepContinueListing(listId, prior)
    if (prior) continueKeptRef.current.add(listId)
  }
  // The turn off the first landing ends the hold only once its page is drawn: that turn is saved then.
  const nrHeldTurnRef = useRef(false)
  const nrLandingHolds = newReader && nrFront?.mode === 'land' && nrFront.fresh
  const notePlace = useCallback<typeof positionSync.notePlace>((reason, at) => {
    if (reason === 'page-turn' && nrLandingHolds) nrHeldTurnRef.current = true
    // A restore that has not landed is retried, never saved as the page on screen.
    const watch = restoreWatchRef.current
    if (watch && holdPlaceWrite({ watch, reason, interactions: interactionCountRef.current, landed: restoreLanded(watch, restoreViewNow()) })) return
    if (reason !== 'hide' && !placeWritesSuspended) {
      keepContinueOnce()
      lastPlaceNoteRef.current = {
        sequentialChapter: at?.sequentialChapter ?? userPlaceBookRef.current.chapterNumber,
        paragraphIndex: at?.paragraphIndex ?? placeRef.current.paragraphIndex,
        wordIndex: at?.wordIndex ?? placeRef.current.wordIndex,
      }
    }
    if (!userBook) {
      // A book taken off the shelf since it was read opens as a new book (startFresh, Anders 30 Dec 2026). Its saved
      // place is kept: nothing is written over it until the reader acts on the page (a tap, key, wheel or touch).
      // From then on the new place saves as any other.
      if (freshStartHoldRef.current !== null && reason !== 'hide') {
        // Released only by reading: a page turn, a chapter chosen, the voice, after the reader's own input. Opening the
        // book, a layout or edition change, a turned device or a tap on Contents write nothing yet (second review).
        // A page turn counts only within moments of the reader's input: a reflow after a type-size change also reports
        // a page turn, with no reading (second review of the widening).
        // Another book opened in this page (the switcher, the end page) is not held; the hold stays with its book.
        if (freshStartHoldRef.current.bookId === (shownBookRef.current.bookId || 'bible')) {
          const recentInput = performance.now() - lastInteractionAtRef.current < 1500
          const reading = (reason === 'page-turn' && recentInput) || reason === 'chapter-jump' || reason === 'play' || reason === 'pause' || reason === 'word'
          if (!reading || interactionCountRef.current === 0) return
          freshStartHoldRef.current = null
          setFreshStartHeld(false)
        }
      }
      // A Bible place that names no word of the text on screen (another edition's numbering: read-through bug 4,
      // 10 Dec 2026) would sync a place no device can open. It is not written; the next place the reader shows is.
      const shown = shownBookRef.current
      if (reason !== 'hide' && (at?.sequentialChapter === undefined || at.sequentialChapter === shown.chapterNumber)
        && !biblePlaceWritable(shown, { paragraphIndex: at?.paragraphIndex ?? placeRef.current.paragraphIndex, wordIndex: at?.wordIndex ?? placeRef.current.wordIndex })) return
      positionSync.notePlace(reason, at)
      return
    }
    if (reason === 'hide') { flushOwnPlaces(); return }
    if (placeWritesSuspended) return
    const current = userPlaceBookRef.current
    if (current.bookId !== userBook.bookId || current.paragraphs.length === 0) return
    writeUserBookPlace(userBook.hex, {
      chapterNumber: at?.sequentialChapter ?? current.chapterNumber,
      paragraphIndex: at?.paragraphIndex ?? placeRef.current.paragraphIndex,
      wordIndex: at?.wordIndex ?? placeRef.current.wordIndex,
      updatedAt: Date.now(),
      // The rules of the conversion this place is in: converted again, the book keeps its words where they were.
      converter: userBook.edition.converter,
    })
    // A PDF's place is the one it shares with its Original pages (userBook/pdfEditions.ts).
    if (userBook.kind === 'pdf') noteOwnPlace(userBook.hex, userBook.edition.chapters, { pdf: { pages: userBook.pdfPages } })
    else noteOwnPlace(userBook.hex, userBook.edition.chapters)
  // positionSync.notePlace is the stable callback the hook returns.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userBook, placeWritesSuspended, positionSync.notePlace, nrLandingHolds])
  useEffect(() => {
    if (nrHoldsPlace || !nrHeldTurnRef.current) return
    nrHeldTurnRef.current = false
    notePlace('page-turn')
  }, [nrHoldsPlace, notePlace])
  // For a save made when a load ends: under the suspensions of that moment, not of the press that began it.
  const notePlaceRef = useRef(notePlace)
  notePlaceRef.current = notePlace
  /**
   * The place a layout switch carries. In the new reader, leaving a Margin reader the reader has scrolled, for a paged
   * view, it is the first line the reader saw whole there (marginReaderFirstLine; UX audit 16 Dec 2026, A1), not its reading-line place a
   * quarter of the screen down: the paged view then opens on the page that holds that line. Anywhere else, the place as
   * it stands. Only the reader's own choice reads the page: a window or device turning has already reflowed it, and its
   * place is the one the reflow kept. The old design keeps its exact-word switch (frozen, Anders, 10 Dec 2026).
   */
  const placeForLayoutSwitch = () => {
    const host = nr && continuousReader && !listen.playing ? marginHost : null
    const kept = marginSeenRef.current
    // The line seen at the last rest, while the text still stands where it stood then (only the bar has come or gone).
    const keptHolds = !!host && !!kept && kept.chapterNumber === book.chapterNumber && marginTextStayed(kept, host.getBoundingClientRect().top, host.scrollTop)
    // A Margin reader the reader has not scrolled since it opened stands at the place it opened at (a saved place, a
    // link, the page it came from): that place is carried, so a round trip never walks back to the page before.
    if (host && !marginScrolledRef.current) return { ...placeRef.current }
    const seen = !host ? null : keptHolds ? kept!.place : marginReaderFirstLine(labRootRef.current, book.chapterNumber)
    if (!seen || book.paragraphs[seen.paragraphIndex] === undefined) return { ...placeRef.current }
    // Straight back to the Margin reader, with no reading in between, it opens as it was left, at its own place: a
    // round trip never walks the reader back by the distance between the top line and the reading line.
    marginLeftRef.current = { chapterNumber: book.chapterNumber, seen: { ...seen }, place: { ...placeRef.current } }
    placeRef.current = seen
    return { ...seen }
  }
  /** The Margin reader's own place when a switch left it for its first whole line (placeForLayoutSwitch). */
  const marginLeftRef = useRef<{ chapterNumber: number; seen: { paragraphIndex: number; wordIndex: number }; place: { paragraphIndex: number; wordIndex: number } } | null>(null)
  /** Shows another desktop layout at the reader's place: the incoming view opens at the word the outgoing one was at. */
  const switchDesktopLayoutAtPlace = (layout: DesktopReaderLayout, chosen = false) => {
    const classic = layout === 'two-page'
    const compare = layout === 'compare'
    const left = marginLeftRef.current
    const unmoved = !!left && left.chapterNumber === book.chapterNumber
      && left.seen.paragraphIndex === placeRef.current.paragraphIndex && left.seen.wordIndex === placeRef.current.wordIndex
    // Kept across Two-page and Compare while the reader has not moved; used, and forgotten, on the way back.
    marginLeftRef.current = unmoved && (classic || compare) ? left : null
    if (unmoved && !classic && !compare) placeRef.current = { ...left!.place }
    const anchor = chosen ? placeForLayoutSwitch() : { ...placeRef.current }
    chapterNavigationRef.current += 1
    readerStateRef.current = { ...readerStateRef.current, readerMode: compare ? 'compare' : 'read' }
    setDesktopCompareActive(compare)
    setPrivateDesktopClassic(classic)
    if (!classic && !compare) setContinuousAnchor(anchor)
    else {
      pageAnchorRef.current = anchor
      restorePlaceRef.current = restoreTargetIn(anchor, labRestoreChapterKey(book.bookId, book.chapterNumber))
    }
    return anchor
  }
  // A reader who has chosen no layout reads the device's default as the device
  // turns (deviceLayoutFor). Called from the surface sync in the same batch that
  // sets the surface: when the desktop surface stays on screen (an iPad turned
  // between Two-page and Margin), the incoming layout opens at the reader's
  // place; when the desktop surface appears, it mounts in that layout.
  const applyDeviceLayoutRef = useRef((_device: { layout: DesktopReaderLayout; chosen: boolean }, _desktopStays: boolean, _fromPhone: boolean) => {})
  applyDeviceLayoutRef.current = ({ layout: deviceLayout, chosen }, desktopStays, fromPhone) => {
    if (!sharedReader) return
    const layout = chosen ? desktopLayoutNow : deviceLayout
    // The Margin reader mounting as the phone reader goes (a phone turned
    // sideways) opens at the phone's place, not the place the page opened at.
    if (fromPhone && layout === 'margin') setContinuousAnchor({ ...placeRef.current })
    if (layout === desktopLayoutNow) return
    if (desktopStays) { switchDesktopLayoutAtPlace(layout); return }
    setDesktopCompareActive(layout === 'compare')
    setPrivateDesktopClassic(layout === 'two-page')
  }
  // The phone reader taking over from the Margin reader (a phone turned
  // upright again) pages to the word the Margin reader was at: its own page
  // anchor is still the one it had before the Margin reader scrolled on.
  const phoneFromMarginRef = useRef(() => {})
  phoneFromMarginRef.current = () => {
    if (!sharedReader || desktopLayoutNow !== 'margin') return
    const anchor = { ...placeRef.current }
    pageAnchorRef.current = anchor
    restorePlaceRef.current = restoreTargetIn(anchor, labRestoreChapterKey(book.bookId, book.chapterNumber))
  }
  // The new reader (S7b): a window crossing into or out of one page is a view change. The place is carried as a layout
  // switch carries it (switchDesktopLayoutAtPlace), and the stored layout is not touched (NEW-BEHAVIOUR.md N-05, N-62).
  const nrPaneSyncRef = useRef((_pane: ReturnType<NonNullable<typeof nr>['nrPaneFor']>, _phoneChrome: boolean) => {})
  nrPaneSyncRef.current = (pane, phoneChrome) => {
    if (!nr || phoneChrome || showPhoneChrome) return
    const single = nr.nrSinglePane(pane) && !desktopCompareActive
    if (single === nrSingle) return
    const anchor = { ...placeRef.current }
    chapterNavigationRef.current += 1
    if (!single && desktopLayoutNow === 'margin' && sharedReader) setContinuousAnchor(anchor)
    else {
      pageAnchorRef.current = anchor
      restorePlaceRef.current = restoreTargetIn(anchor, labRestoreChapterKey(book.bookId, book.chapterNumber))
    }
  }
  const deviceLayoutRef = useRef(deviceLayoutFor)
  deviceLayoutRef.current = deviceLayoutFor
  const phoneCompareRef = useRef(mobileCompareActive)
  phoneCompareRef.current = mobileCompareActive
  const surfaceSyncRef = useRef(() => {})
  // S7 (the owner's ruling of 9 Dec 2026, item 11; diagnosis D): choosing a partner opens Compare. The pair is stored
  // first; Compare opens once its text has arrived (desktopCompareEnabled), at the reader's paragraph.
  const nrCompareWantedRef = useRef(false)
  const [nrCompareAsked, setNrCompareAsked] = useState(0)
  const nrOpenCompare = (editionKey: string) => {
    nrCompareWantedRef.current = true
    setSuperSheet(null)
    if (!(prefs.compareOpen && prefs.compareEdition === editionKey)) sheetPrefs({ ...prefs, compareEdition: editionKey, compareOpen: true, compareChosen: true })
    setNrCompareAsked(n => n + 1)
  }
  // The edition bar's "Read both side by side" opens Compare's chooser, hanging from the edition part, so the reader picks the
  // pair; with one partner it opens with that partner chosen, so one press on Compare confirms (the owner's ruling of
  // 10 Dec 2026, item 2: it was straight into Compare with the stored partner).
  const nrSideBySide = () => {
    setSuperMenuOpen(false); setNrEditionOpen(false); setCompareFromLayout(false); setNrSheetOrigin('edition'); setSuperSheet('compareEdition')
  }
  // The single layout the reader came to Compare from, so leaving Compare returns to it (the owner's ruling of 10 Dec
  // 2026, item 3). When it is not known (a book opened straight in Compare, or a reload in Compare) it is the two-page
  // spread (owner ruling 11 Dec 2026: "Return to the previous layout; when unsure, two-page"; it was the margin reader).
  // It is taken when the reader turns Compare on (chooseSharedDesktopLayout), never from a render: a render with Compare
  // not yet on (its text still on its way) had set it to the margin reader.
  const nrBeforeCompareRef = useRef<'margin' | 'two-page'>('two-page')
  /** The reader's latest layout choice, counted: a switch to Scroll waiting for its code applies only if still the latest. */
  const layoutAskedRef = useRef(0)
  // In Compare the edition panel's rows read one edition: Compare closes at the reader's place (the layout switch
  // carries it) and the chosen edition is read alone, as production's Main version choice keeps the paragraph.
  const nrReadOneEdition = (key: string) => {
    chooseSharedDesktopLayoutRef.current(nrBeforeCompareRef.current)
    if (key !== prefs.primaryEdition) sheetPrefs(labPrefsForMainEdition(prefs, key, book.bookId || 'bible', bookEditions, getBook(book.bookId || 'bible')?.year))
  }
  const chooseSharedDesktopLayout = (layout: 'margin' | 'two-page' | 'compare') => {
    // Each choice supersedes any earlier one still waiting for Scroll's code.
    const asked = ++layoutAskedRef.current
    // Scroll is drawn in the same frame as the margin reader appears: its code first, when it is not in yet. Applied only
    // if Scroll is still the reader's latest choice when the code arrives; if it cannot be fetched, the reader stays in
    // its layout and the next choice of Scroll asks for it again (loadDelight forgets a failed fetch).
    if (layout === 'margin' && nr && !showPhoneChrome && !delightModule) {
      void loadDelight().then(() => { if (layoutAskedRef.current === asked) chooseSharedDesktopLayoutRef.current(layout) }, () => {})
      return
    }
    applySharedDesktopLayout(layout)
  }
  const applySharedDesktopLayout = (layout: 'margin' | 'two-page' | 'compare') => {
    if (layout === 'compare' && !desktopCompareEnabled) {
      if (desktopCompareChoiceAvailable) { setCompareFromLayout(true); setSuperSheet('compareEdition') }
      return
    }
    const classic = layout === 'two-page'
    const compare = layout === 'compare'
    // The title is an edition chooser. Once a pair is committed, show its text at the same anchor.
    if (nr && compare) setNrFront(null)
    if (compare && !desktopCompareActive) nrBeforeCompareRef.current = privateDesktopClassic ? 'two-page' : 'margin'
    storeDesktopReaderLayout(compareViewBookId, layout)
    if (privateDesktopClassic === classic && desktopCompareActive === compare) { setSuperSheet(null); return }
    rememberCompareView(compare)
    const anchor = switchDesktopLayoutAtPlace(layout, true)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (classic) url.searchParams.set('view', 'two-page')
      else if (compare) url.searchParams.set('view', 'compare')
      else url.searchParams.delete('view')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
    notePlace('mode-change', anchor)
    setSuperSheet(null)
  }
  const chooseSharedDesktopLayoutRef = useRef(chooseSharedDesktopLayout)
  chooseSharedDesktopLayoutRef.current = chooseSharedDesktopLayout
  useEffect(() => {
    if (!nrCompareWantedRef.current || !desktopCompareEnabled) return
    nrCompareWantedRef.current = false
    if (!desktopCompareActive) chooseSharedDesktopLayoutRef.current('compare')
  }, [desktopCompareEnabled, desktopCompareActive, nrCompareAsked])
  /**
   * Free reading mode's switch (freeMode.ts): Original or Modern is the main edition, with the other kept as the
   * Compare edition, so Both (desktop only) is the reader's own Compare view of the two. Both paths keep the place:
   * the editions are paragraph-aligned and the layout switch opens at the word the outgoing view was at.
   */
  const chooseFreeModeView = (view: string) => {
    if (view === 'both') {
      if (showPhoneChrome) return
      // From /shakespeare, Both reads the original on the left and the modern on the right (freeModeBothMain).
      const main = freeModeBothMain(FREE_MODE_REF)
      if (main && prefs.primaryEdition !== main && bookEditions.some(edition => edition.key === main)) updatePrefs({ ...prefs, primaryEdition: main, compareEdition: otherFreeModeEdition(main), compareOpen: true })
      chooseSharedDesktopLayout('compare')
      return
    }
    const target = bookEditions.find(edition => edition.key === view)
    if (!target) return
    if (!showPhoneChrome && desktopCompareActive) chooseSharedDesktopLayout(privateDesktopClassic ? 'two-page' : 'margin')
    if (prefs.primaryEdition !== target.key) updatePrefs({ ...prefs, primaryEdition: target.key, compareEdition: otherFreeModeEdition(target.key), compareOpen: true })
  }
  // Leaving or hiding the page sends the own book's place still waiting (keepalive).
  useEffect(() => {
    if (!userBook) return
    const onVisibility = () => { if (document.visibilityState === 'hidden') flushOwnPlaces() }
    window.addEventListener('pagehide', flushOwnPlaces)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flushOwnPlaces)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [userBook])
  // An own book opened without a saved place is being read from its start: it
  // joins Currently reading as a Tinct book does when it is opened. The mark
  // carries no reading time (updatedAt 0), so it is never sent to the account
  // and never outranks a place read on another device.
  const userBookOpenNotedRef = useRef(false)
  useEffect(() => {
    if (!userBook || userBook.place || userBookOpenNotedRef.current || placeWritesSuspended) return
    userBookOpenNotedRef.current = true
    if (readUserBookPlace(userBook.hex, userBook.edition)) return
    writeUserBookPlace(userBook.hex, { chapterNumber: userBookBoot?.book.chapterNumber ?? 1, paragraphIndex: 0, wordIndex: 0, updatedAt: 0 })
  }, [userBook, userBookBoot, placeWritesSuspended])
  const [userBookFinished, setUserBookFinished] = useState<Set<number>>(() => new Set())
  const finishedChapters = userBook ? userBookFinished : positionSync.finishedChapters
  const markChapterFinished = useCallback((chapterNumber: number) => {
    if (!userBook) { positionSync.markChapterFinished(chapterNumber); return }
    setUserBookFinished(current => current.has(chapterNumber) ? current : new Set([...current, chapterNumber]))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userBook, positionSync.markChapterFinished])
  const initialResolving = !initialPositionResolved || remoteResumePending
  const ownElsewhereShown = !!ownElsewhere && !initialResolving && !readerLoadError && !contentsTarget && !tocOpen && !listen.playing
  // The old reader's button withdraws as the new reader's line does (R-151): once the reader turns on from the page
  // it appeared on. The page settling on its restored place is not the reader's move (interactionCountRef).
  const ownElsewhereSeenRef = useRef<{ key: string; interactions: number } | null>(null)
  useEffect(() => {
    if (nr || !ownElsewhereShown) return
    const key = `${book.bookId || 'bible'}:${book.chapterNumber}:${readingPageIndex}`
    const seen = ownElsewhereSeenRef.current
    if (!seen) { ownElsewhereSeenRef.current = { key, interactions: interactionCountRef.current }; return }
    if (seen.key === key) return
    if (interactionCountRef.current === seen.interactions) { seen.key = key; return }
    setOwnElsewhere(null)
  })
  const openOwnElsewhere = () => {
    const href = ownElsewhere
    if (!href) return
    setOwnElsewhere(null)
    notePlace('hide')
    pageLocation().assign(sharedReader ? sharedReaderDestination(href) : href)
  }
  // The place on screen for the new reader's late-move offer (nrNoteLateMove): kept only once the page has settled.
  useEffect(() => {
    if (!newReader) return
    if (!initialResolving) nrSettledRef.current = true
    nrPaintedRef.current = !book.paragraphs.length || !!book.chaptersProvisional ? null
      : { chapterNumber: book.chapterNumber, paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex, editionKey: prefs.primaryEdition }
  })
  // Danish step 1 (Anders, 1 Dec 2026). The edition's language, on the allowlist (i18n/languages.ts); the reader's
  // Sprog (their AI settings' reply language, labAiPrefs.ts); the one-time line the first time an edition in another
  // language opens (labLanguageNotice.ts), decided once the reader's place and edition are resolved.
  const readerLanguage = privateBook ? 'en' : editionLanguage(book.bookId || 'bible', readerEditionKey)
  const [readerAiSettings] = useAiSettings()
  const replyChoice = aiReplyLanguage(readerAiSettings)
  // The language Tinct answers in here: the Sprog, or the edition's for Følg bogen (as the Worker resolves it).
  const replyCode = resolveReplyLanguage(privateBook ? null : book.bookId || 'bible', readerEditionKey, replyChoice).code
  // Danish step 2 (Anders, 3 Dec 2026): the interface speaks the language Tinct answers in (i18n/readerCopy.ts), so a
  // Danish edition under Følg bogen has Danish menus, bar, cards and foot; English everywhere else, as before.
  const uiLang = replyCode
  // Profile reading languages are independent of the language chosen for AI replies.
  const readingLanguages = readReadingLanguages()
  const languageKey = readingLanguages.join(',')
  const offeredEditions = useMemo(() => nr ? readerEditionChoices(bookEditions, readingLanguages,
    typeof navigator === 'undefined' ? [] : navigator.languages ?? [], prefs.primaryEdition,
    prefs.compareOpen ? prefs.compareEdition : undefined) : bookEditions,
  [nr, languageKey, bookEditions, prefs.primaryEdition, prefs.compareOpen, prefs.compareEdition])
  const ui = readerTextFor(uiLang)
  // The new reader (S7; the owner's ruling of 9 Dec 2026, item 11): Compare is offered only when its picker has a
  // partner to choose, by the one filter the picker uses (editions/comparePartners.ts). The switch off keeps
  // production's check below.
  const nrPartnersOf = (main: string): string[] => nr && !showPhoneChrome && !privateBook
    ? nr.nrComparePartners(offeredEditions, main, (book.bookId || 'bible') === 'bible'
      ? { has: key => bibleEditionHasChapter(key, book.chapterNumber), corresponds: key => bibleVerseNumbersCorrespond(main, key, book.chapterNumber) }
      : null).partners.map(edition => edition.key)
    : []
  const nrComparePartnerKeys = nrPartnersOf(prefs.primaryEdition)
  // Aa › Layout offers Compare whenever the book has two editions that line up, whichever is read (the owner's ruling
  // of 10 Dec 2026, item 4); its chooser then names the partners of the edition read, or says none lines up with it.
  const desktopCompareChoiceAvailable = nr
    ? nrComparePartnerKeys.length > 0 || (!showPhoneChrome && !privateBook && (book.bookId || 'bible') !== 'bible' && nr.nrBookHasComparePair(offeredEditions))
    : desktopCompareChoiceAvailableOff
  // The new reader (S7; Q-S7-43, from the owner's ruling of 9 Dec 2026, item 11): Compare never pairs editions whose
  // paragraphs do not line up, so a stored choice of such a pair (made before the ruling) silently becomes None, as
  // choosing None does; there is no greyed Compare row. Desktop only, where Compare is chosen. The Bible's
  // per-chapter reasons are production's and stay.
  const nrStaleUnalignedCompare = Boolean(nr) && !showPhoneChrome && !privateBook && !FREE_MODE && unalignedCompare
    && prefs.compareEdition !== prefs.primaryEdition
  useEffect(() => {
    if (!nrStaleUnalignedCompare) return
    updatePrefs({ ...prefs, compareEdition: prefs.primaryEdition, compareOpen: false, compareChosen: true })
  }, [nrStaleUnalignedCompare]) // eslint-disable-line react-hooks/exhaustive-deps -- once per stale pair
  // A spent guest AI day reads in the reader's language, with the sign-in link (production's save-place link style).
  // On Free nothing is used up: the line names Premium instead of a top-up.
  const askNoticeText = freePlan && isAllowanceNotice(ask.notice) ? ui('ai.planLimitAsk') : ask.notice
  const askNotice: ReactNode = isGuestAiUsedUpNotice(ask.notice)
    ? <>{ui('card.guestAiUsedUp')} <a className="lab-save-place-link" data-testid="lab-guest-ai-sign-in" href={labSignInHref('signin', labCurrentPath())}
        onClick={event => { event.currentTarget.href = labSignInHref('signin', labCurrentPath()) }}>{ui('card.guestAiSignIn')}</a></>
    : askNoticeText
  const languageNoticeState = useLanguageNotice(authUser?.id ?? null, !authUser && likelyAuthenticated, initialResolving ? null : readerLanguage)
  const languageNoticeLang = languageNoticeState.notice?.lang ?? null
  const languageNoticeText = languageNoticeState.notice?.text ?? null
  const languageNotice = useMemo(() => languageNoticeLang && languageNoticeText ? { lang: languageNoticeLang, text: languageNoticeText } : null, [languageNoticeLang, languageNoticeText])
  // Sprog in the t menu: only for a reader who reads a language besides English (labLanguageNotice.ts).
  const menuLanguages = replyLanguageMenuLanguages({ readingLanguages, opened: languageNoticeState.opened, current: readerLanguage, chosen: replyChoice })
  // The t menu's row names only "Language"; the choice shows in its own menu (Anders, 29 Dec 2026).
  const languageMenu = menuLanguages.length ? {
    choices: [
      { value: 'book', label: ui('language.followBook'), detail: languagePackage(readerLanguage).name },
      ...menuLanguages.map(code => ({ value: code, label: languagePackage(code).name })),
      { value: 'en', label: ENGLISH.name },
    ],
  } : null
  // A book opened from the Danish page is read in Danish (labReaderHandoff.ts linkedEditionKey). The reader's place
  // is resolved first, as for any open; then the edition changes the way the reader's own edition choice does,
  // which keeps the place. The link asks again on a reload (the place is saved in Danish only at the next page
  // turn), until the reader picks another edition of the book in this tab: after that their choice stands.
  const linkedEditionRef = useRef(readerHandoff && !FREE_MODE && !userBook ? linkedEditionForPage() : null)
  const linkedEditionState = useRef<'waiting' | 'asked' | 'shown' | 'done'>('waiting')
  useEffect(() => {
    const linked = linkedEditionRef.current
    if (!linked || linkedEditionState.current === 'done') return
    const declined = `tinct:linked-edition-declined:${linked.bookId}:${linked.editionKey}`
    if (linkedEditionState.current === 'waiting') {
      if (initialResolving || readerLoadError || book.paragraphs.length === 0) return
      let asked = (book.bookId || 'bible') === linked.bookId && selectableEditions.some(edition => edition.key === linked.editionKey)
      try { if (sessionStorage.getItem(declined)) asked = false } catch { /* storage refused: ask */ }
      if (!asked) { linkedEditionState.current = 'done'; return }
      linkedEditionState.current = 'asked'
      if (prefs.primaryEdition !== linked.editionKey) {
        updatePrefs({ ...prefs, primaryEdition: linked.editionKey, compareOpen: prefs.compareOpen && prefs.compareEdition !== linked.editionKey })
        return
      }
    }
    if ((book.bookId || 'bible') !== linked.bookId) { linkedEditionState.current = 'done'; return }
    if (linkedEditionState.current === 'asked') {
      if (prefs.primaryEdition === linked.editionKey) linkedEditionState.current = 'shown'
      return
    }
    // Shown, and the reader has since picked another edition: the link does not ask again in this tab.
    if (prefs.primaryEdition !== linked.editionKey) {
      linkedEditionState.current = 'done'
      try { sessionStorage.setItem(declined, '1') } catch { /* this page only */ }
    }
  }, [book.bookId, book.paragraphs.length, initialResolving, prefs, readerLoadError, selectableEditions, updatePrefs])
  // The save-your-place boxes for a signed-out reader (LabSavePlaceBox.tsx, Anders 25 Nov 2026): under a chapter's end, and
  // welcome back on a later day than this device's previous reading. Never signed in, in free reading mode or in an own book.
  const savePlaceOn = !signedIn && !FREE_MODE && !privateBook
  // The phone's pages keep room for the chapter-end box under the chapter end (LabSavePlaceRoom).
  const savePlaceRoom = savePlaceOn && showPhoneChrome && !continuousReader
  const savePlaceReader = useMemo<SavePlaceReader | null>(() => savePlaceOn ? { bookId: book.bookId || 'bible', bookTitle: book.bookTitle || '', finished: finishedChapters, reserveRoom: savePlaceRoom, scrolling: continuousReader } : null,
    [savePlaceOn, savePlaceRoom, continuousReader, book.bookId, book.bookTitle, finishedChapters])
  // Decided once, at the first render: before this load's own reading session is written.
  const [welcomeBackOpen, setWelcomeBackOpen] = useState(() => !FREE_MODE && welcomeBackDue({ signedIn: false, previousReadingAt: previousReadingAtThisLoad(), now: Date.now(), returnDay: readSavePlace().returnDay }))
  const showWelcomeBack = welcomeBackOpen && savePlaceOn && !initialResolving && !readerLoadError
  const closeWelcomeBack = useCallback(() => setWelcomeBackOpen(false), [])
  // The plan notes (Anders, 24 Dec 2026; planNotes.ts): after sign-up, before free Premium ends, after it has ended, and
  // when a reader on Free tries something in Premium. The code loads after the page is up and never holds it.
  const planNoteAnchorRef = useRef<{ chapter: number; paragraphIndex: number; fromWord: number } | null>(null)
  const planUserId = authUser?.id ?? null
  const planCreatedAt = authUser?.created_at ?? null
  useEffect(() => {
    if (!planUserId || initialResolving || readerLoadError) return
    let live = true
    const timer = setTimeout(() => {
      void import('./planNotes').then(notes => notes.loadPlanNote({ userId: planUserId, createdAt: planCreatedAt, getToken: readRequestToken }))
        .then(note => { if (live && note) setPlanNote(current => current ?? note) }, () => {})
    }, 1500)
    return () => { live = false; clearTimeout(timer) }
  }, [planUserId, planCreatedAt, initialResolving, readerLoadError, readRequestToken])
  useEffect(() => {
    if (!planUserId || initialResolving || readerLoadError) { if (!planUserId) setFreePlan(false); return }
    let live = true
    const timer = setTimeout(() => {
      void readRequestToken().then(token => token ? fetchAiAllowance(token) : null)
        .then(allowance => { if (live && allowance) setFreePlan(!allowance.hasAllowance) }, () => {})
    }, 600)
    return () => { live = false; clearTimeout(timer) }
  }, [planUserId, initialResolving, readerLoadError, readRequestToken])
  useEffect(() => {
    if (!freePlan || !listen.playing) return
    listen.pause()
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setChrome('reading')
    setReturnTo('reading')
    setPlanNote({ kind: 'limit', feature: 'listen' })
  }, [freePlan, listen.playing, listen.pause])
  useEffect(() => {
    if (!planUserId) return
    let live = true
    const onLimit = (event: Event) => {
      const detail = (event as CustomEvent<PlanLimitDetail>).detail
      void import('./planNotes').then(notes => notes.planLimitNote(detail, readRequestToken))
        .then(note => { if (live && note) setPlanNote(note) }, () => {})
    }
    window.addEventListener(PLAN_LIMIT_EVENT, onLimit)
    return () => { live = false; window.removeEventListener(PLAN_LIMIT_EVENT, onLimit) }
  }, [planUserId, readRequestToken])
  const positionWritesSuspended = Boolean(temporaryHold) || bookLeft || Boolean(chapterCoverTitle) || handoffWritesSuspended || initialResolving || Boolean(readerLoadError)
  const continuousEpoch: ContinuousReaderEpoch = {
    bookId: book.bookId || 'bible', editionKey: prefs.primaryEdition,
    chapterNumber: book.chapterNumber, navigation: chapterNavigationRef.current,
  }
  const continuousEpochRef = useRef(continuousEpoch)
  continuousEpochRef.current = continuousEpoch
  const continuousVisibleRef = useRef(continuousAnchor)
  const currentContinuousEpoch = (): ContinuousReaderEpoch => ({ ...continuousEpochRef.current, navigation: chapterNavigationRef.current })
  const continuousReady = book.paragraphs.length > 0 && !initialResolving && !handoffWritesSuspended
  const onContinuousLanded = (reported: ContinuousReaderEpoch, anchor: { paragraphIndex: number; wordIndex: number }) => {
    if (!acceptContinuousReaderPlace(reported, currentContinuousEpoch(), continuousReady, placeWritesSuspended, anchor, book.paragraphs)) return
    continuousVisibleRef.current = anchor
    const watch = restoreWatchRef.current
    if (watch?.chapterKey === labRestoreChapterKey(book.bookId, book.chapterNumber)
      && watch.paragraphIndex === anchor.paragraphIndex && watch.wordIndex === anchor.wordIndex) restoreWatchRef.current = null
  }
  // Margin keeps no page list: the chapter's share read is the last word in
  // view (the page tail Two-page uses), and scrolling the chapter's last line
  // into view finishes it (Anders, 5 Nov 2026: 2 Maccabees 11 read to its end
  // showed 0% in Contents). Neither touches the saved place.
  const [continuousTail, setContinuousTail] = useState<{ key: string; paragraphIndex: number; wordIndex: number } | null>(null)
  const continuousContentKey = `${continuousEpoch.bookId}/${continuousEpoch.editionKey}/${continuousEpoch.chapterNumber}`
  const continuousPercent = continuousTail?.key === continuousContentKey
    ? labChapterProgress({ paragraphs: book.paragraphs, pages: [], pageIndex: 0, paragraphIndex: continuousTail.paragraphIndex, wordIndex: continuousTail.wordIndex + 1 }).percent
    : undefined
  // Catch me up on the upright iPad counts from the reading place, the word at the top of the screen, not the last word
  // in view: a chapter's top reads "at the start", as on the computer (Anders, 30 Dec 2026). Read when the card opens.
  const continuousPlacePercent = (): number | undefined => {
    const place = placeRef.current
    return place.paragraphIndex >= 0 && place.paragraphIndex < book.paragraphs.length ? labChapterPercentAtPlace(book.paragraphs, place) : undefined
  }
  const onContinuousTail = (reported: ContinuousReaderEpoch, anchor: { paragraphIndex: number; wordIndex: number }) => {
    if (!acceptContinuousReaderPlace(reported, currentContinuousEpoch(), continuousReady, false, anchor, book.paragraphs)) return
    const key = `${reported.bookId}/${reported.editionKey}/${reported.chapterNumber}`
    setContinuousTailParagraph(anchor.paragraphIndex)
    setContinuousTail(previous => previous?.key === key && previous.paragraphIndex === anchor.paragraphIndex && previous.wordIndex === anchor.wordIndex ? previous : { key, ...anchor })
  }
  const onContinuousReadToEnd = (reported: ContinuousReaderEpoch, anchor: { paragraphIndex: number; wordIndex: number }) => {
    if (finishedChapters.has(book.chapterNumber)) return
    if (!acceptContinuousReaderPlace(reported, currentContinuousEpoch(), continuousReady, placeWritesSuspended, anchor, book.paragraphs)) return
    markChapterFinished(book.chapterNumber)
  }
  const onContinuousVisible = (reported: ContinuousReaderEpoch, anchor: { paragraphIndex: number; wordIndex: number }) => {
    if (!acceptContinuousReaderPlace(reported, currentContinuousEpoch(), continuousReady, placeWritesSuspended, anchor, book.paragraphs)) return
    continuousVisibleRef.current = anchor
    // A human scroll while audio plays belongs to the visible reader place;
    // the spoken cursor remains in listen.follow until they choose to follow.
    if (listen.playing && !browseWhileListeningRef.current) return
    placeRef.current = anchor
    notePlace('page-turn', anchor)
  }
  // The library's first paint comes from a snapshot (labLibraryBoot.ts). The
  // reader knows the account and the place: hand them over when leaving for
  // the library and whenever the page is hidden, so the library never has to
  // wait for the network to show "Reading now".
  const rememberLibraryPlace = useCallback(() => {
    // On the desktop an own book read here leads the library's first paint too, so its
    // Continue opens what was read last (continueLatest.ts). This device only; phones unchanged.
    if (nrHoldsPlace || (userBook && isPhone) || positionWritesSuspended || readerLoadError || book.paragraphs.length === 0) return
    const userId = authUser?.id ?? (authToken === undefined ? readCachedSupabaseUser()?.id ?? null : null)
    writeLabLibraryBootSnapshot(snapshotWithReaderPlace(readLabLibraryBootSnapshot(), {
      userId,
      bookId: userBook ? userBook.bookId : book.bookId || 'bible',
      title: book.bookTitle,
      chapterLabel: book.chapterLabel,
      now: Date.now(),
    }))
  }, [authToken, authUser?.id, book.bookId, book.bookTitle, book.chapterLabel, book.paragraphs.length, isPhone, nrHoldsPlace, positionWritesSuspended, readerLoadError, userBook])
  const rememberLibraryPlaceRef = useRef(rememberLibraryPlace)
  rememberLibraryPlaceRef.current = rememberLibraryPlace
  useEffect(() => {
    const onHide = () => rememberLibraryPlaceRef.current()
    const onVisibility = () => { if (document.visibilityState === 'hidden') onHide() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  const rowsForQuickCatalogue = useCallback((catalogue: QuickBookCatalogueEntry[], added: QuickAddedBooks) => {
    try {
      const viewer = authToken !== undefined
        ? (authToken ? (authUser?.id ?? null) : null)
        : (authUser?.id ?? null)
      const local = accountLabPositionRecord(readLabPositionLocal(), null, viewer)
      const positions = quickBookPositions(local, catalogue, key => localStorage.getItem(key))
      return quickBookRows({
        catalogue,
        positions,
        memory: readDeviceReadingMemory(),
        viewer,
        completedBookIds: quickBookCompletedIds(localStorage),
        added,
        // My shelf's removals, as the library last synced them here (readingNow.ts).
        membership: readShelfMembership(viewer),
        // Only books read enough to be listed (continueGate.ts).
        continued: readContinueGate(viewer),
      })
    } catch {
      return []
    }
  }, [authToken, authUser?.id])

  const openBookSwitcher = useCallback(() => {
    if (showPhoneChrome && !readerControlsVisible && !tocOpen) {
      setReaderControlsVisible(true)
      return
    }
    setTocOpen(false)
    setSuperMenuOpen(false)
    setSuperSheet(null)
    setReaderControlsVisible(true)
    setBookSwitcherError('')
    setBookSwitcherOpen(true)
    const fallback = quickCatalogueFallback(book)
    // The built catalogue never lists books added from the public catalogue
    // (`pd-…`): their titles, painted covers and chapters come from the books
    // registered on this page and, when the reading history names an added
    // book, the public-books index (the library merges the same index).
    const registered: QuickAddedBooks = { entries: registeredPublicEntries(), complete: false }
    let historyNamesAddedBook = false
    try { historyNamesAddedBook = mentionsPublicBook(localStorage.getItem('tinct-lab-position'), JSON.stringify(readDeviceReadingMemory())) } catch { /* registered books still apply */ }
    const addedReady: Promise<QuickAddedBooks> = historyNamesAddedBook
      ? fetchPublicBooksIndex().then(index => index
        ? { entries: [...registered.entries, ...index], complete: true }
        : registered)
      : Promise.resolve(registered)
    // The reader's own books being read join the list exactly like Tinct's books
    // (userBook/ownShelf.ts: this account's records on this device; nothing is sent).
    let catalogueRows: { catalogue: QuickBookCatalogueEntry[]; added: QuickAddedBooks } = { catalogue: fallback, added: registered }
    let tinctRows = rowsForQuickCatalogue(fallback, registered)
    let ownRows: QuickBookRow[] = []
    const paint = () => setBookSwitcherRows(withOwnBookRows(tinctRows, ownRows))
    paint()
    setBookSwitcherLoading(true)
    const owner = signedIn ? (authUser?.id ?? readCachedSupabaseUser()?.id ?? null) : null
    // The account's Continue gate, as the library reconciles it (libraryTwoReading.ts): a book that earned its place
    // on another device or browser is listed here too. An iPhone home-screen app keeps its own storage, apart from
    // Safari's, so a book read there first was on the library's Reading now but missing here (1 Jan 2027: The Story
    // of the Iliad could be opened from the library but not picked here). Free mode sends nothing (freeMode.ts).
    if (owner && !FREE_MODE) {
      void syncContinueGate(owner).then(() => {
        tinctRows = rowsForQuickCatalogue(catalogueRows.catalogue, catalogueRows.added)
        paint()
      }, () => { /* offline: this device's gate, as before */ })
    }
    // This device's own books paint at once; the account's (a book added or read on
    // another device) follow, exactly as the library lists them (ownSync.ts).
    let ownSettled = false
    void readOwnShelf(owner)
      .then(books => { if (!ownSettled) { ownRows = ownQuickBookRows(ownContinueReading(books, readContinueGate(owner))); paint() } }, () => {})
    // Refresh removals even when this browser enters the reader directly,
    // without first visiting the Library that normally syncs membership.
    const membershipReady = loadShelfMembership().catch(() => null)
    const ownReady = ownReadingNowWithAccount(owner, { token: authToken ?? undefined })
      .then(books => { ownSettled = true; ownRows = ownQuickBookRows(books); paint() }, () => {})
    void fetch('/lab/catalogue.json')
      .then(async response => {
        if (!response.ok) throw new Error(String(response.status))
        const payload = await response.json() as { books?: QuickBookCatalogueEntry[] }
        if (!Array.isArray(payload.books)) throw new Error('Invalid catalogue')
        const [added] = await Promise.all([addedReady, membershipReady])
        catalogueRows = { catalogue: payload.books, added }
        tinctRows = rowsForQuickCatalogue(payload.books, added)
        paint()
      })
      .catch(() => setBookSwitcherError('Showing books saved on this device.'))
      .finally(() => { void ownReady.finally(() => setBookSwitcherLoading(false)) })
  }, [authToken, authUser?.id, book, readerControlsVisible, rowsForQuickCatalogue, showPhoneChrome, signedIn, tocOpen])

  const switchQuickBook = useCallback((row: QuickBookRow) => {
    if (row.href) {
      // A reader's own book opens at its own URL, at the place kept on this device.
      notePlace('hide')
      rememberLibraryPlace()
      setBookSwitcherOpen(false)
      pageLocation().assign(sharedReader ? sharedReaderDestination(row.href) : row.href)
      return
    }
    const intent = continueHandoff(row.target)
    if (!intent) {
      setBookSwitcherError('That saved place is temporarily unavailable.')
      return
    }
    // Persist the outgoing coherent tuple before the document navigation. The
    // handoff then installs the selected book and its own tuple together.
    notePlace('hide')
    rememberLibraryPlace()
    try { sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify(intent)) } catch {
      setBookSwitcherError('That saved place is temporarily unavailable.')
      return
    }
    setBookSwitcherOpen(false)
    // Free reading mode stays free in the next book (freeMode.ts): Original or Modern, place on this device only.
    const destination = FREE_MODE ? withFreeMode(`/reader?book=${encodeURIComponent(intent.bookId)}`) : `/reader${readerPreviewSearch(window.location.search)}`
    pageLocation().assign(sharedReader ? sharedReaderDestination(destination) : destination)
  }, [notePlace, rememberLibraryPlace, sharedReader])

  useEffect(() => {
    const root = labRootRef.current
    if (!root) return
    // The new reader's title page is not reading (R-048): a click, swipe or key there leaves the account's late place
    // free to be followed (shouldFollowLateCloudResume), as an untouched page does.
    const mark = () => { if (nrFrontOpenRef.current) return; interactionRef.current = true }
    const options: AddEventListenerOptions = { capture: true, passive: true }
    root.addEventListener('pointerdown', mark, options)
    root.addEventListener('keydown', mark, options)
    root.addEventListener('wheel', mark, options)
    root.addEventListener('touchstart', mark, options)
    return () => {
      root.removeEventListener('pointerdown', mark, options)
      root.removeEventListener('keydown', mark, options)
      root.removeEventListener('wheel', mark, options)
      root.removeEventListener('touchstart', mark, options)
    }
  }, [])
  useEffect(() => {
    const count = () => { interactionCountRef.current += 1; lastInteractionAtRef.current = performance.now() }
    const options: AddEventListenerOptions = { capture: true, passive: true }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    for (const name of events) document.addEventListener(name, count, options)
    return () => { for (const name of events) document.removeEventListener(name, count, options) }
  }, [])

  const editionTupleRef = useRef(`${prefs.primaryEdition}\u0000${prefs.compareEdition}\u0000${prefs.compareOpen}`)
  useEffect(() => {
    const next = `${prefs.primaryEdition}\u0000${prefs.compareEdition}\u0000${prefs.compareOpen}`
    if (next === editionTupleRef.current) return
    editionTupleRef.current = next
    readerStateRef.current = {
      ...readerStateRef.current,
      primaryEditionKey: placeEditionKeyRef.current,
      compareEditionKey: prefs.compareOpen && prefs.compareEdition !== prefs.primaryEdition
        ? prefs.compareEdition
        : undefined,
    }
    notePlace('mode-change')
  }, [notePlace, prefs.compareEdition, prefs.compareOpen, prefs.primaryEdition])
  // The carried place of an edition switch between unaligned editions, saved once its text is on screen.
  const editionSwitchNoteRef = useRef(false)
  useEffect(() => {
    if (!editionSwitchNoteRef.current) return
    editionSwitchNoteRef.current = false
    notePlace('mode-change')
  }, [notePlace, book.paragraphs])

  useLayoutEffect(() => {
    if (!readerHandoff || positionWritesSuspended || handoffActivatedRef.current) return
    handoffActivatedRef.current = true
    // A first opening is not reading yet: its page 1 must not replace an account's place that could not be read.
    if (newReader && firstOpeningForPage()) return
    notePlace('open-book', {
      sequentialChapter: book.chapterNumber,
      paragraphIndex: placeRef.current.paragraphIndex,
      wordIndex: placeRef.current.wordIndex,
    })
  }, [book.chapterNumber, notePlace, positionWritesSuspended, readerHandoff])

  useEffect(() => {
    document.title = userBook ? `${userBook.edition.title} · ${LAB_COPY.documentTitle}` : LAB_COPY.documentTitle
    const existing = document.querySelector('meta[name="robots"]')
    if (existing) {
      existing.setAttribute('content', 'noindex, noarchive')
    } else {
      const meta = document.createElement('meta')
      meta.name = 'robots'
      meta.content = 'noindex, noarchive'
      document.head.appendChild(meta)
    }
  }, [])

  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useLayoutEffect(() => {
    const root = document.documentElement
    const prev = root.getAttribute('data-theme')
    const prevColorScheme = root.style.colorScheme
    const prevRootBackground = root.style.backgroundColor
    const prevBodyBackground = document.body.style.backgroundColor
    const existingThemeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const themeColor = existingThemeColor ?? document.createElement('meta')
    const previousThemeColor = themeColor.getAttribute('content')
    if (!existingThemeColor) {
      themeColor.name = 'theme-color'
      document.head.appendChild(themeColor)
    }
    root.setAttribute('data-theme', resolvedTheme)
    root.style.colorScheme = resolvedDarkMode ? 'dark' : 'light'
    // The new reader's phone page is its own paper (--nr-paper, newReader/tokens.css, read on the document for this
    // theme): the window under and round the shell (Safari's toolbars, the home indicator) and Safari's toolbar tint
    // take that, so nothing below the text is another shade (owner, 11 Dec 2026, iPhone: "bottom should be same color
    // as the rest"). The desktop keeps its room colour.
    const nrPaper = showPhoneChrome && root.getAttribute('data-new-reader') === '1' ? getComputedStyle(root).getPropertyValue('--nr-paper').trim() : ''
    themeColor.content = nrPaper || LAB_THEME_PAPER[resolvedTheme]
    root.style.backgroundColor = themeColor.content
    document.body.style.backgroundColor = themeColor.content
    return () => {
      root.setAttribute('data-theme', prev ?? 'light')
      root.style.colorScheme = prevColorScheme
      root.style.backgroundColor = prevRootBackground
      document.body.style.backgroundColor = prevBodyBackground
      if (!existingThemeColor) themeColor.remove()
      else if (previousThemeColor == null) themeColor.removeAttribute('content')
      else themeColor.content = previousThemeColor
    }
  }, [resolvedDarkMode, resolvedTheme, showPhoneChrome])

  useEffect(() => {
    if (source) {
      markReaderLoadTrace('required_text_ready', { outcome: 'success' })
      chapterNavigationRef.current += 1
      setChapterCoverTitle(null)
      setBook(source)
      return
    }
    // A user book mounts with its chapter in hand and has one edition; its
    // chapter loads go through the navigation handlers.
    if (userBook) {
      markReaderLoadTrace('required_text_ready', { outcome: 'success' })
      return
    }
    let cancelled = false
    const navigation = ++chapterNavigationRef.current
    const wanted = chapterNumberRef.current
    const activeBookId = book.bookId || 'bible'
    const primaryEditionKey = (getBook(activeBookId)?.editions || bookEditions).some(edition => edition.key === prefs.primaryEdition)
      ? prefs.primaryEdition
      // New readers arrive with an edition (library handoff, Bible default);
      // a resumed place without one predates edition keys and reads the original.
      : savedPlaceFallbackEditionKey(activeBookId, bookEditions)
    if (!primaryEditionKey) {
      setReaderLoadError('This book does not currently have a readable edition.')
      return
    }
    if (activeBookId === 'bible' && !bibleEditionHasChapter(primaryEditionKey, wanted)) {
      // Never show another chapter in its place: say which version has it.
      const title = book.chapters.find(chapter => chapter.number === wanted)?.title || 'This chapter'
      const holder = bookEditions.find(edition => bibleEditionHasChapter(edition.key, wanted))
      const missingFrom = bookEditions.find(edition => edition.key === primaryEditionKey)
      setReaderLoadError(`${title} isn’t in the ${missingFrom ? readerEditionLabel(missingFrom) : primaryEditionKey}.`)
      setReaderLoadAction(holder ? { label: `Read it in the ${readerEditionLabel(holder)}`, primaryEdition: holder.key } : null)
      return
    }
    setReaderLoadAction(null)
    const compareEditionKey = prefs.compareOpen
      && prefs.compareEdition !== primaryEditionKey
      && (getBook(activeBookId)?.editions || bookEditions).some(edition => edition.key === prefs.compareEdition)
      ? prefs.compareEdition
      : undefined
    markReaderLoadTrace('required_text_start', { startOf: 'required_text' })
    // The paginators measure a chapter once with dictionary breaks instead of
    // once without and again when the patterns land. They are small and
    // preloaded with the page, so waiting (bounded) costs the text nothing.
    const hyphenLang = hyphenLangForEdition(primaryEditionKey)
    const hyphensSettled = hyphenLang
      ? Promise.race([loadHyphenator(hyphenLang), new Promise<void>(resolve => window.setTimeout(resolve, LAB_HYPHENATION_WAIT_MS))])
      : null
    const compareAfterFirstPage = !firstPageShownRef.current && !compareOnScreenRef.current
    // The new reader: the companion edition waits for the first page and an idle moment, or for the edition menu or
    // Compare (the release effect below); today's reader asks for it as soon as the main text is in.
    const compareWhen = newReader && compareAfterFirstPage && compareEditionKey ? nrCompareGate() : undefined
    withTextRetries(() => loadLabBookSource({
        readingFirst: true,
      bookId: activeBookId,
      chapterNumber: wanted,
      primaryEditionKey,
      compareEditionKey,
      compareAfterFirstPage,
      compareWhen,
      audioEditionKey: bookEditions.some(edition => edition.key === audioEditionKey && edition.hasAudio) ? audioEditionKey : undefined,
    }), () => !cancelled && navigation === chapterNavigationRef.current).then(loaded => {
      // A deep link to a chapter the book does not have opens the reader's saved place in the book, never the first
      // chapter written over it (savedPlaceForMissingChapter; UX audit 16 Dec 2026, A2). Asked once, for the link's load.
      if (deepLinkCheckedRef.current || !readerHandoff || loaded.bookId !== readerHandoff.bookId) return loaded
      deepLinkCheckedRef.current = true
      const saved = savedPlaceForMissingChapter(readerHandoff, loaded.chapterNumber)
      if (!saved) return loaded
      const place = { paragraphIndex: saved.paragraphIndex, wordIndex: saved.wordIndex }
      const settle = (opened: LabSource) => {
        if (opened.chapterNumber !== saved.chapterNumber) return opened
        restorePlaceRef.current = place.paragraphIndex || place.wordIndex ? restoreTargetIn({ ...place }, labRestoreChapterKey(opened.bookId, opened.chapterNumber)) : null
        restorePageRef.current = null
        placeRef.current = { ...place }
        setContinuousAnchor(placeRef.current)
        return opened
      }
      if (saved.chapterNumber === loaded.chapterNumber) return settle(loaded)
      return loadLabBookSource({
        readingFirst: true, bookId: activeBookId, chapterNumber: saved.chapterNumber, primaryEditionKey, compareEditionKey,
        compareAfterFirstPage, compareWhen,
        audioEditionKey: bookEditions.some(edition => edition.key === audioEditionKey && edition.hasAudio) ? audioEditionKey : undefined,
      }).then(settle, () => loaded)
    }).then(loaded => hyphensSettled ? hyphensSettled.then(() => loaded) : loaded)
    // The book's edition anchors, for a switch between editions whose paragraphs do not line up (cached per book).
    // The Bible has none: its editions share verses (labVersePlace.ts). There a saved place this edition does not have
    // (one synced before edition changes carried places by verse) is read at its verse first (bibleRestoreRepair).
    .then(loaded => (activeBookId === 'bible'
      ? bibleRestoreRepair(loaded, restoreTargetFor(restorePlaceRef.current, labRestoreChapterKey(loaded.bookId, loaded.chapterNumber))).then(repair => [loaded, null, repair] as const)
      : loadEditionAnchors(activeBookId).then(anchors => [loaded, anchors, null] as const, () => [loaded, null, null] as const)))
    .then(([loaded, anchorFile, bibleRepair]) => {
      if (cancelled || navigation !== chapterNavigationRef.current) return
      // Bible's legacy loader has a Genesis fallback for network failures;
      // never let that replace a requested Bible chapter. Generic books may
      // safely normalize an invalid saved chapter to their own first chapter.
      if (activeBookId === 'bible' && loaded.chapterNumber !== wanted && wanted !== 1) return
      // Another edition chosen where a newer place could not be shown: that place, in this edition.
      const { unshown } = remoteResumeRef.current
      if (unshown) {
        setReaderLoadError('')
        showRemotePlaceRef.current({ ...unshown, primaryEditionKey })
        return
      }
      const loadedKey = labRestoreChapterKey(loaded.bookId, loaded.chapterNumber)
      const loadedTarget = restoreTargetFor(restorePlaceRef.current, loadedKey)
      if (loadedTarget && activeBookId === 'bible' && !placeInText(loaded.paragraphs, loadedTarget)) {
        // Never the chapter's top: the verse the place was in, read where it exists (else the nearest place there is).
        const place = bibleRepair?.target === loadedTarget ? bibleRepair.place : nearestPlace(loaded.paragraphs, loadedTarget)
        restorePlaceRef.current = restoreTargetIn({ ...place }, loadedKey)
        placeRef.current = { ...place }
        if (restoreWatchRef.current?.chapterKey === loadedKey) watchRestore(restorePlaceRef.current, loadedKey)
      } else if (loadedTarget) {
        const paragraphIndex = loadedTarget.paragraphIndex
        if (paragraphIndex >= loaded.paragraphs.length) {
          restorePlaceRef.current = { paragraphIndex: 0, wordIndex: 0 }
          placeRef.current = restorePlaceRef.current
        }
      }
      // Editions whose paragraphs do not line up share only the chapter: the place is carried as how far into the
      // chapter the reader is, by words (Anders, 11 Nov 2026). Going straight back restores the place left, exactly.
      editionSwitchPlaceRef.current = null
      const shown = shownBookRef.current
      const fromEdition = chapterEditionKey(shown.paragraphs)
      const toEdition = chapterEditionKey(loaded.paragraphs)
      const paragraphsAlign = (key: string) => (getBook(activeBookId)?.editions || bookEditions).find(edition => edition.key === key)?.aligned !== false
      // A saved place still being restored into this chapter owns the place. The Margin reader keeps its opening
      // target for the visit (nothing paginates to consume it), so there only a watched restore counts.
      const restoring = continuousReader
        ? restoreWatchRef.current?.chapterKey === labRestoreChapterKey(loaded.bookId, loaded.chapterNumber)
        : Boolean(loadedTarget)
      // Bible editions are all marked aligned but divide a chapter differently (a Psalm in 20 paragraphs or in 2): their
      // places are carried by verse (labVersePlace.ts; read-through bug 4, 10 Dec 2026).
      const bible = activeBookId === 'bible'
      if (!restoring && fromEdition && toEdition && fromEdition !== toEdition
        && shown.bookId === loaded.bookId && shown.chapterNumber === loaded.chapterNumber
        && shown.paragraphs.length > 0 && loaded.paragraphs.length > 0
        && (bible || !(paragraphsAlign(fromEdition) && paragraphsAlign(toEdition)))) {
        const left = { paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex }
        const count = (text: string) => tokenizeHearingWords(text).length
        const sourceCounts = shown.paragraphs.map(count)
        const pages = readingPagesRef.current
        const back = editionSwitchReturn({ bookId: activeBookId, chapterNumber: loaded.chapterNumber, editionKey: fromEdition, targetEditionKey: toEdition, place: left }, {
          // Still on the page the switch landed on: the reader has not moved.
          samePlace: (landed, current) => (landed.paragraphIndex === current.paragraphIndex && landed.wordIndex === current.wordIndex)
            || (pages.length > 0 && pageIndexForPlace(pages, landed.paragraphIndex, landed.wordIndex) === pageIndexForPlace(pages, current.paragraphIndex, current.wordIndex)),
        })
        const inText = back && (bible ? placeInText(loaded.paragraphs, back) : back.paragraphIndex < loaded.paragraphs.length) ? back : null
        const preface = { source: leadingPreface(shown.paragraphs), target: leadingPreface(loaded.paragraphs) }
        const targetCounts = loaded.paragraphs.map(count)
        const anchors = inText || bible ? null : chapterAnchorMap(anchorFile, {
          bookId: activeBookId, chapterNumber: loaded.chapterNumber,
          from: { edition: fromEdition, counts: sourceCounts }, to: { edition: toEdition, counts: targetCounts },
          aligned: paragraphsAlign,
        })
        const byVerse = bible && !inText ? mapPlaceByVerse(shown.paragraphs, loaded.paragraphs, left) : null
        const place = inText ?? byVerse ?? (bible && placeInText(loaded.paragraphs, left) ? left : null) ?? (anchors
          ? mapPlaceThroughAnchors(anchors, sourceCounts, targetCounts, left)
          : mapPlaceByWords(sourceCounts, targetCounts, left, preface))
        editionSwitchPlaceRef.current = { content: loaded.paragraphs, place }
        rememberEditionSwitch(inText ? null : {
          bookId: activeBookId, chapterNumber: loaded.chapterNumber, fraction: chapterWordFraction(sourceCounts, left, preface.source),
          from: { editionKey: fromEdition, ...left }, to: { editionKey: toEdition, ...place },
        })
      }
      setReaderLoadError('')
      setBook(loaded)
      markReaderLoadTrace('required_text_ready', { endOf: 'required_text', outcome: 'success' })
    }).catch((error) => {
      if (!cancelled && navigation === chapterNavigationRef.current) {
        markReaderLoadTrace('required_text_error', { endOf: 'required_text', outcome: 'error' })
        console.warn('[labReader] Failed to load selected edition', error)
        setReaderLoadError('This edition is temporarily unavailable. Choose another edition from settings or return to the library.')
      }
    })
    return () => { cancelled = true }
    // modern.refresh: a Modern English chapter shown in its original text is now written; reload it in place.
  }, [source, userBook, book.bookId, bookEditions, prefs.primaryEdition, prefs.compareEdition, prefs.compareOpen, audioEditionKey, modern.refresh])

  useEffect(() => {
    markReaderLoadTrace('fonts_start', { startOf: 'fonts' })
    let cancelled = false
    void Promise.resolve(document.fonts?.ready).then(() => {
      if (!cancelled) markReaderLoadTrace('fonts_ready', { endOf: 'fonts', outcome: 'success' })
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const pending = book.supplement
    // Audio timings and the cast are not on the opening page: they are asked
    // for once it is on screen.
    if (!pending || !firstPageShown) return
    let cancelled = false
    // Keyed by the load's own request, not the book object: the Compare
    // edition (below) may land first and replace the object, same load.
    void pending().then(supporting => {
      if (!cancelled) setBook(current => current.supplement === pending ? { ...current, ...supporting, supplement: undefined } : current)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [book, firstPageShown])

  const openAtEndRef = useRef(false)

  useEffect(() => {
    const host = labRootRef.current
    if (!host || !isPhone) return
    return bindLabVisualViewportHeight(host)
  }, [isPhone])

  useEffect(() => {
    if (typeof window === 'undefined') return
    let phoneChrome: boolean | null = null
    const sync = () => {
      const device = desktopLayoutDevice()
      const deviceLayout = deviceLayoutRef.current(device)
      const handheld = handheldMarginFor(device, deviceLayout.layout, phoneCompareRef.current)
      const override = surfaceOverride(handheld)
      const phone = readPhoneSurface(override)
      const nextPhoneChrome = readPhoneFooter(override, phone)
      if (!nextPhoneChrome) applyDeviceLayoutRef.current(deviceLayout, phoneChrome === false, phoneChrome === true)
      else if (phoneChrome === false) phoneFromMarginRef.current()
      phoneChrome = nextPhoneChrome
      if (newReader) {
        const pane = handheld ? null : newReaderCore()?.nrPaneFor(device) ?? null
        nrPaneSyncRef.current(pane, nextPhoneChrome)
        setNrPaneNow(pane)
      }
      setHandheldMargin(handheld)
      setMarginRoom(marginReaderRoom(device, handheld))
      setIsPhone(phone)
      setShowPhoneChrome(nextPhoneChrome)
      setDesktopDefaultFontSize(TRY_DEMO ? TRY_DEMO_DESKTOP_FONT_SIZE : labDesktopDefaultFontSize(window.innerWidth))
    }
    surfaceSyncRef.current = sync
    sync()
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_QUERY) : null
    mq?.addEventListener('change', sync)
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    return () => {
      mq?.removeEventListener('change', sync)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      surfaceSyncRef.current = () => {}
    }
  // handheldMarginFor and surfaceOverride read only props fixed for the page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutOverride])
  // A book switch, or Compare turned on or off on the phone, can move a
  // handheld between the phone reader and the Margin reader.
  useLayoutEffect(() => { surfaceSyncRef.current() }, [desktopLayoutNow, mobileCompareActive])

  const didBudgetPageRef = useRef(false)
  // Edition titles may differ for the same chapter. Treat only book/chapter
  // navigation as a chapter change so switching language preserves place.
  const chapterKey = `${book.bookId}:${book.chapterNumber}`
  const chapterKeyRef = useRef(chapterKey)
  const chapterContentRef = useRef(readerParagraphs)
  const chapterPagingRef = useRef(measuredPaging)

  useLayoutEffect(() => {
    // An edition switch between unaligned editions: its place takes effect with its text, in this commit.
    const switched = editionSwitchPlaceRef.current?.content === book.paragraphs ? editionSwitchPlaceRef.current.place : null
    if (switched) {
      editionSwitchPlaceRef.current = null
      placeRef.current = { ...switched }
      pageAnchorRef.current = { ...switched }
      restorePageRef.current = null
      // The opening target belonged to the edition left: it must not be read against this text.
      restorePlaceRef.current = null
      editionSwitchNoteRef.current = true
    }
    if (continuousReader) {
      shownChapterKeyRef.current = labRestoreChapterKey(book.bookId, book.chapterNumber)
      if (chapterKeyRef.current !== chapterKey || chapterContentRef.current !== readerParagraphs) {
        chapterKeyRef.current = chapterKey
        chapterContentRef.current = readerParagraphs
        const incoming = chapterLandingRef.current === 'end' && landingChapterRef.current === book.chapterNumber
          ? { paragraphIndex: Math.max(0, book.paragraphs.length - 1), wordIndex: Math.max(0, tokenizeHearingWords(book.paragraphs[book.paragraphs.length - 1] || '').length - 1) }
          : { ...placeRef.current }
        placeRef.current = incoming
        setContinuousAnchor(incoming)
        chapterLandingRef.current = null
        landingChapterRef.current = null
      }
      return
    }
    const chapterChanged = chapterKeyRef.current !== chapterKey
    const contentChanged = chapterContentRef.current !== readerParagraphs
    const pagingChanged = chapterPagingRef.current !== measuredPaging
    chapterKeyRef.current = chapterKey
    shownChapterKeyRef.current = labRestoreChapterKey(book.bookId, book.chapterNumber)
    chapterContentRef.current = readerParagraphs
    chapterPagingRef.current = measuredPaging
    // Same chapter, same text, same paging: nothing this effect lays out has
    // changed (on the desktop, a resumed phone-Compare flag clearing itself
    // after load). Re-estimating here replaced the measured map with a draft
    // one under the same page index, so a reload at the chapter's last page
    // showed the page before it (check-chapter-preview, desktop Compare).
    if (!chapterChanged && !contentChanged && !pagingChanged && pagesStableRef.current && readingPagesRef.current.length > 0) return
    if (chapterChanged || contentChanged) {
      pagesStableRef.current = false
      didBudgetPageRef.current = false
      unmeasuredTriesRef.current = 0
      setSettleIndex(measuredPaging ? null : 0)
      settleIndexRef.current = measuredPaging ? null : 0
    }
    if (readerParagraphs.length === 0) return
    const budget = pageMetrics ? labPageBudgetFromMetrics(pageMetrics) : null
    if (canUseLabPageBudget(budget)) didBudgetPageRef.current = true
    const settledPrimaryPages = contentChanged && !mobileCompareActive
      ? mobilePrimaryPagesRef.current
      : null
    // Entering Compare is the mirror of leaving it: the map is already
    // settled, so it is adopted rather than estimated again.
    const swapped = contentChanged && swapCommittedRef.current?.paragraphs === readerParagraphs
      ? swapCommittedRef.current.pages
      : null
    const naturalNext = settledPrimaryPages
      ?? swapped
      ?? chapterHearingPages(readerParagraphs, canUseLabPageBudget(budget) ? budget : null)
    const next = withComparePassage(naturalNext, readerParagraphs)
    swapCommittedRef.current = null
    if (settledPrimaryPages || swapped) {
      if (settledPrimaryPages) mobilePrimaryPagesRef.current = null
      pagesStableRef.current = true
      didBudgetPageRef.current = true
      setSettleIndex(null)
      settleIndexRef.current = null
    }
    readingPagesRef.current = next
    workingPagesRef.current = next
    setReadingPages(next)
    setDraftPages(next)
    const landing = chapterLandingRef.current
    if (landing === 'end' && next.length > 0) {
      const last = next.length - 1
      const page = next[last]
      pageAnchorRef.current = page ? { paragraphIndex: page.paragraphIndex, wordIndex: page.from } : null
      if (page) placeRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      readingPageIndexRef.current = last
      setReadingPageIndex(last)
    } else if (switched && !chapterChanged) {
      // The draft map's page for the carried place; the measured map keeps it by the same anchor.
      const idx = pageIndexForPlace(next, switched.paragraphIndex, switched.wordIndex)
      readingPageIndexRef.current = idx
      setReadingPageIndex(idx)
    } else if (chapterChanged) {
      const target = restoreTargetFor(restorePlaceRef.current, shownChapterKeyRef.current)
      if (target) {
        const place = target
        restorePlaceRef.current = null
        placeRef.current = place
        const idx = pageIndexForPlace(next, place.paragraphIndex, place.wordIndex)
        // A draft page boundary is not the saved reading place. Carry the
        // exact word through to the font-settled paginator on refresh.
        pageAnchorRef.current = place
        readingPageIndexRef.current = idx
        setReadingPageIndex(idx)
      } else if (!measuredPaging && restorePageRef.current != null) {
        const idx = Math.max(0, Math.min(restorePageRef.current, next.length - 1))
        restorePageRef.current = null
        const anchor = pageAnchorOf(next[idx])
        if (anchor) {
          pageAnchorRef.current = anchor
          placeRef.current = anchor
        }
        readingPageIndexRef.current = idx
        setReadingPageIndex(idx)
      } else if (landing !== 'end') {
        pageAnchorRef.current = pageAnchorOf(next[0])
        placeRef.current = { paragraphIndex: 0, wordIndex: 0 }
        readingPageIndexRef.current = 0
        setReadingPageIndex(0)
      }
    }
  }, [book.chapterNumber, book.bookId, chapterKey, mobileCompareActive, readerParagraphs, measuredPaging, continuousReader])

  useEffect(() => {
    mobilePrimaryPagesRef.current = null
  }, [book.bookId, book.chapterNumber, readingFont, readingFontSize, readingAlignment, flowingShakespeare, prefs.lineSpacing, prefs.margins, prefs.paragraphSpacing])

  useLayoutEffect(() => {
    if (continuousReader) return
    if (measuredPaging) return
    if (!pageMetrics || didBudgetPageRef.current || pagesStableRef.current) return
    if (readerParagraphs.length === 0) return
    const budget = labPageBudgetFromMetrics(pageMetrics)
    if (!canUseLabPageBudget(budget)) return
    didBudgetPageRef.current = true
    const naturalNext = chapterHearingPages(readerParagraphs, budget)
    const next = withComparePassage(naturalNext, readerParagraphs)
    const keep = pageAnchorRef.current
    const landing = chapterLandingRef.current
    readingPagesRef.current = next
    workingPagesRef.current = next
    setReadingPages(next)
    setDraftPages(next)
    if (landing === 'end' && next.length > 0) {
      const last = next.length - 1
      const page = next[last]
      pageAnchorRef.current = page ? { paragraphIndex: page.paragraphIndex, wordIndex: page.from } : null
      if (page) placeRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      readingPageIndexRef.current = last
      setReadingPageIndex(last)
    } else if (keep) {
      const idx = restorePageIndexForAnchor(next, keep)
      readingPageIndexRef.current = idx
      setReadingPageIndex(idx)
    }
    pagesStableRef.current = false
    setSettleIndex(0)
    settleIndexRef.current = 0
  }, [pageMetrics, readerParagraphs, measuredPaging, continuousReader])

  useLayoutEffect(() => {
    if (continuousReader) return
    didBudgetPageRef.current = false
    pagesStableRef.current = false
    unmeasuredTriesRef.current = 0
    setSettleIndex(measuredPaging ? null : 0)
    settleIndexRef.current = measuredPaging ? null : 0
  }, [readingFont, readingFontSize, readingAlignment, flowingShakespeare, prefs.lineSpacing, prefs.margins, prefs.paragraphSpacing, measuredPaging, continuousReader])

  const lastVvRef = useRef(0)
  const lastBarTopRef = useRef(0)
  const lastAdjustRef = useRef<LabPageAdjust>(null)
  const beforeGrowPagesRef = useRef<ChapterHearingPage[] | null>(null)
  // A shared highlight link (/q/{id} → /reader?…&share=id): its passage is
  // painted for this visit only, never saved to the visitor's highlights.
  const [sharedHighlight, setSharedHighlight] = useState<LabHighlight | null>(null)
  useEffect(() => {
    const link = sharedLinkForPage()
    if (!link) return
    trackFunnel('share_link_opened', { share_id: link.id, referrer_domain: link.ref || null })
    let active = true
    fetch(apiUrl(`/api/share/${link.id}`)).then(response => response.ok ? response.json() : null).then((record: { bookId?: string; editionKey?: string; chapterNumber?: number; paragraphIndex?: number; fromWord?: number; endParagraphIndex?: number; toWord?: number } | null) => {
      if (!active || !record?.bookId || !record.editionKey || typeof record.chapterNumber !== 'number') return
      setSharedHighlight({
        id: `shared-${link.id}`, bookId: record.bookId, editionKey: record.editionKey, chapterNumber: record.chapterNumber,
        paragraphIndex: record.paragraphIndex ?? 0, fromWord: record.fromWord ?? 0, endParagraphIndex: record.endParagraphIndex ?? 0, toWord: record.toWord ?? 0,
        color: 'gold',
      })
    }).catch(() => {})
    return () => { active = false }
  }, [])
  const [shareTarget, setShareTarget] = useState<LabShareTarget | null>(null)
  const highlightsApi = useLabHighlights(book.chapterNumber, { shared: sharedHighlight, bookId: book.bookId || 'bible', editionKey: prefs.primaryEdition, paragraphs: book.paragraphs, compareEditionKey: prefs.compareEdition, compareParagraphs: book.compareParagraphs, userId: userBook ? null : authToken !== undefined ? (authToken ? (authUser?.id ?? null) : null) : (authUser?.id ?? null) })
  // Cards and highlights made in another edition, at their passage in this one (crossEditionMarks.ts; Anders, 13 Nov
  // 2026: Luke 2 and 3 cards made in the World English Bible were missing from the King James margin and overview).
  // The Margin reader's own chapter, and in book scroll every chapter of the unit.
  const crossEditionTarget = useCallback((chapterNumber: number) => chapterNumber === book.chapterNumber ? readerParagraphs : bookScrollTexts.texts.get(chapterNumber)?.paragraphs,
    [book.chapterNumber, readerParagraphs, bookScrollTexts.texts])
  const crossEdition = useCrossEditionMarks({
    // The new reader shows them on its pages too (S7, rule 15.9; F296, F297): a note made in the original stands on
    // the matching words of Modern English, with the line that says where it was made.
    enabled: continuousReader || !!nr, bookId: book.bookId || 'bible', editionKey: readerEditionKey, editions: allBookEditions,
    chapters: bookScroll && bookScrollUnitNow ? bookScrollUnitNow.chapters.map(chapter => chapter.number) : [book.chapterNumber],
    conversations: ask.conversations, highlights: highlightsApi.allHighlights, target: crossEditionTarget, targetKey: crossEditionTarget,
    // The new reader narrows a paragraph-wide fallback to its clause, in every layout (crossClause.ts). Not in the
    // Bible, whose editions are carried by verse and are not divided into the same clauses.
    refine: nr && (book.bookId || 'bible') !== 'bible' ? nr.refineCrossEditionRange : undefined,
  })
  /** A conversation as the margin shows it: a card of another edition with its anchor in this one. */
  const inReaderEdition = (item: ChatConversation) => crossEdition.cards.get(item.id) ?? item
  // Book scroll (try-out): a neighbouring chapter paints its own highlights.
  const bookScrollHighlights = useMemo(() => bookScroll
    ? [...highlightsApi.allHighlights.filter(mark => mark.bookId === (book.bookId || 'bible') && mark.editionKey === prefs.primaryEdition), ...crossEdition.highlights]
    : undefined, [bookScroll, highlightsApi.allHighlights, book.bookId, prefs.primaryEdition, crossEdition.highlights])
  // Book scroll: the cards of the unit's other chapters, for the overview (the reader's own chapter's come with `cards`).
  const bookScrollCards = useMemo(() => {
    if (!bookScrollUnitNow) return undefined
    const unit = new Set(bookScrollUnitNow.chapters.map(chapter => chapter.number))
    return ask.conversations.map(item => crossEdition.cards.get(item.id) ?? item).flatMap(item => item.bookId === (book.bookId || 'bible') && item.chapterNumber !== book.chapterNumber && unit.has(item.chapterNumber)
      && item.card?.anchor && !item.card.gone && item.card.anchor.editionKey === readerEditionKey && cardInMargin(item.card.kind, item.messages)
      ? [{ id: item.id, chapterNumber: item.chapterNumber, paragraphIndex: item.card.anchor.paragraphIndex, wordIndex: item.card.anchor.fromWord,
        label: `${item.card.kind.charAt(0).toUpperCase() + item.card.kind.slice(1)} · ${item.card.text || ''}` }] : [])
  }, [bookScrollUnitNow, ask.conversations, crossEdition.cards, book.bookId, book.chapterNumber, readerEditionKey])
  // The new reader's companion edition (labSource compareWhen): released once the first page is up and the page is
  // idle (at most NR_COMPARE_IDLE_TIMEOUT_MS later), or at once when the edition menu or Compare opens.
  const nrCompareRelease = useRef<(() => void) | null>(null)
  const [nrCompareWaiting, setNrCompareWaiting] = useState(0)
  const nrCompareGate = useCallback(() => {
    // A gate an earlier load left waiting stays shut: that load has been replaced.
    const gate = new Promise<void>(resolve => { nrCompareRelease.current = () => { nrCompareRelease.current = null; resolve() } })
    setNrCompareWaiting(n => n + 1)
    return gate
  }, [])
  const nrCompareWanted = mobileCompareActive || nrEditionOpen || superSheet === 'mainEdition' || superSheet === 'compareEdition' || superSheet === 'editions'
  useEffect(() => {
    if (!nrCompareRelease.current) return
    if (nrCompareWanted) { nrCompareRelease.current(); return }
    if (!firstPageShown) return
    const release = () => nrCompareRelease.current?.()
    if (typeof window.requestIdleCallback !== 'function') { const timer = window.setTimeout(release, 0); return () => window.clearTimeout(timer) }
    const idle = window.requestIdleCallback(release, { timeout: NR_COMPARE_IDLE_TIMEOUT_MS })
    return () => window.cancelIdleCallback(idle)
  }, [nrCompareWanted, firstPageShown, nrCompareWaiting])
  // The Compare edition of a cold open, once the first page is up. Only the
  // load that asked for it receives it; a newer load has its own.
  useEffect(() => {
    const pending = book.compareLater
    if (!pending || !firstPageShown) return
    let cancelled = false
    void pending.then(paragraphs => {
      if (!cancelled) setBook(current => current.compareLater === pending ? { ...current, compareParagraphs: paragraphs, compareLater: undefined } : current)
    })
    return () => { cancelled = true }
  }, [book.compareLater, firstPageShown])
  // The new reader checks the cards at idle or at the first selection, once per text version (useCharacterCards).
  const primaryCharacters = useCharacterCards(firstPageShown && !privateBook && !nrOpeningBusy ? book.bookId : undefined, prefs.primaryEdition, newReader)
  // Verifying cards downloads their complete source edition. Do not fetch an
  // unused second book alongside the chapter when Compare is disabled.
  const compareCharacters = useCharacterCards(firstPageShown && prefs.compareOpen && !privateBook && !nrOpeningBusy ? book.bookId : undefined, prefs.compareEdition, newReader)
  // The whole book, readable offline with no tap: main edition plus compare,
  // saved in the background once the first page is up (useLabAutoOffline.ts).
  // A reader's own books are already on this device; an added book's paid
  // Modern English edition is written on the server and read fresh.
  const offlineBookId = book.bookId || 'bible'
  const autoOfflineEditions = offlineEditionKeys(prefs.primaryEdition, prefs.compareOpen ? prefs.compareEdition : null)
    .filter(key => bookEditions.some(edition => edition.key === key) && !editionHold(offlineBookId, key)
      && !(isPublicBookId(offlineBookId) && key === MODERN_EDITION_KEY))
  useLabAutoOffline({
    bookId: offlineBookId,
    editionKeys: autoOfflineEditions,
    hasVerseLines: bookEditions.some(edition => edition.hasVerseLines),
    enabled: firstPageShown && !privateBook && !ownPdf && !isUserBookId(offlineBookId) && !nrOpeningBusy,
  })
  // Back to the library opens at once, and offline: its exact address (the one the library button below goes to)
  // is kept by the service worker once the first page is up (useLabLibraryWarm.ts).
  useLabLibraryWarm(firstPageShown && !nrOpeningBusy && typeof window !== 'undefined'
    ? privateLibraryDestination(privateBook ? USER_BOOKS_SHELF_URL : `${LAB_LIBRARY_URL}${readerPreviewSearch(window.location.search)}`, sharedReader)
    : null)
  // Author footnotes, for the edition actually on the page; other editions never request any.
  const chapterFootnotes = useChapterFootnotes(firstPageShown && !privateBook ? book.bookId : undefined, readerEditionKey, book.chapterNumber, readerParagraphs)
  const [openFootnote, setOpenFootnote] = useState<OpenFootnote | null>(null)
  const showFootnote = useCallback((note: PlacedFootnote, marker: HTMLElement) => {
    const rect = marker.getBoundingClientRect()
    const showBelow = window.innerHeight - rect.bottom > rect.top
    setOpenFootnote({ note, x: Math.max(24, Math.min(window.innerWidth - 24, rect.left + rect.width / 2)), y: showBelow ? rect.bottom + 8 : rect.top - 8, showBelow })
  }, [])
  const define = useDefine()
  const [crossSelecting, setCrossSelecting] = useState<ChapterSelectionPart[] | null>(null)
  /** The chapter-end Note pill's editor: a private note on the whole chapter. */
  const [chapterNoteEditor, setChapterNoteEditor] = useState<{ bookId: string; chapterNumber: number; left: number; top: number; bottom: number } | null>(null)
  const openChapterNoteRef = useRef<(chapterNumber: number, pill: DOMRect) => void>(() => {})
  const [selectionPopup, setSelectionPopup] = useState<(SelectionInfo & { chapterRanges?: ChapterSelectionPart[]; range?: LabHighlightRange; editionKey?: string; side?: 'compare'; defineText?: string; /** The pressed word marked in its sentence, for Define (labDefineOccurrence.ts). */ defineSentence?: string; chapterNumber?: number; chapterLabel?: string; paragraphs?: string[]; openedAt?: number; joinsHighlightId?: string }) | null>(null)
  const selectionPopupRef = useRef(selectionPopup)
  selectionPopupRef.current = selectionPopup
  const [popupMode, setPopupMode] = useState<PopupMode>('colors')
  const popupModeRef = useRef(popupMode)
  popupModeRef.current = popupMode
  const [noteInput, setNoteInput] = useState('')
  const popupRef = useRef<HTMLDivElement | null>(null)
  // The phone's margin mode: the one bottom card open (marginPhone/), the text in its field, and its answer once whole.
  const [phoneCard, setPhoneCard] = useState<PhoneCard | null>(null)
  const [desktopLiveCards, setDesktopLiveCards] = useState<PhoneCard[]>([])
  useLayoutEffect(() => {
    const host = continuousReader ? pageWrapRef.current?.querySelector<HTMLElement>('[data-testid="continuous-reader"]') ?? null : null
    // Do not enqueue a layout update on every commit, even with a same-value
    // updater. Pending page updates can prevent React's eager bailout and
    // keep the synchronous commit loop alive on the paged reader.
    if (marginHost !== host) setMarginHost(host)
  })
  // The first whole line the Margin reader showed when its scrolling last came to rest, for a layout switch
  // (placeForLayoutSwitch). The top bar coming back (the pointer going up to Aa) moves the reader down and scrolls it
  // by the same amount, so the text stays where it was and the lines under the bar drop out of the reader's box: they
  // were read, and the switch keeps them. That shift is not the reader moving, so it does not replace the line.
  useEffect(() => {
    if (!marginHost) { marginSeenRef.current = null; return }
    let rest = 0
    // The reader's own scrolling (wheel, touch, keys, the scroll bar) is reading on from where the reader opened: a
    // scroll that follows their input by a moment. A landing, a reflow or the bar's shift scrolls with no input.
    let inputAt = -Infinity
    marginScrolledRef.current = false
    const input = () => { inputAt = performance.now() }
    const note = () => {
      if (performance.now() - inputAt < 1000) marginScrolledRef.current = true
      window.clearTimeout(rest)
      rest = window.setTimeout(() => {
        const chapterNumber = shownBookRef.current.chapterNumber
        const boxTop = marginHost.getBoundingClientRect().top
        const scrollTop = marginHost.scrollTop
        const seen = marginSeenRef.current
        if (seen && seen.chapterNumber === chapterNumber && seen.boxTop !== boxTop && marginTextStayed(seen, boxTop, scrollTop)) return
        const place = marginReaderFirstLine(labRootRef.current, chapterNumber)
        marginSeenRef.current = place ? { chapterNumber, boxTop, scrollTop, place } : null
      }, 150)
    }
    const inputs = ['wheel', 'touchmove', 'pointerdown'] as const
    note()
    marginHost.addEventListener('scroll', note, { passive: true })
    for (const type of inputs) marginHost.addEventListener(type, input, { passive: true, capture: true })
    window.addEventListener('keydown', input, { passive: true, capture: true })
    return () => {
      window.clearTimeout(rest)
      marginHost.removeEventListener('scroll', note)
      for (const type of inputs) marginHost.removeEventListener(type, input, { capture: true })
      window.removeEventListener('keydown', input, { capture: true })
    }
  }, [marginHost])
  const [sharedCardSaveError, setSharedCardSaveError] = useState(false)
  const [saveDetailsCopied, setSaveDetailsCopied] = useState(false)
  useEffect(() => { setSaveDetailsCopied(false) }, [sharedCardSaveError])
  // A card the device could not store goes to the account at once. The reader is told only when that copy is not
  // confirmed either, after a few seconds: an answer kept in the account is safe, and a notice about this device's
  // storage read as a broken app (iPhone, 31 Oct 2026).
  const [saveWarningDue, setSaveWarningDue] = useState(false)
  useEffect(() => {
    setSaveWarningDue(false)
    if (!sharedCardSaveError) return
    const timer = setTimeout(() => setSaveWarningDue(true), 6000)
    return () => clearTimeout(timer)
  }, [sharedCardSaveError])
  const cardSaveWarning = sharedCardSaveError && saveWarningDue && !ask.cardAccountSaved
  const desktopCardRequestRef = useRef<{ key: string; id: string; at: number; savedAnswer?: string } | null>(null)
  const [phoneNote, setPhoneNote] = useState('')
  const phoneFieldRef = useRef<HTMLTextAreaElement | null>(null)
  const phoneAnswerRef = useRef<{ card: PhoneCard; answer: string; kept: boolean } | null>(null)
  const quizChapterRef = useRef<(anchor?: DOMRect, atStart?: boolean) => void>(() => {})
  const desktopQuizAnchorRef = useRef<DOMRect | null>(null)
  /** The chapter's quiz was started from its start card (desktop Margin): its card sits at the chapter's start. */
  const desktopQuizAtStartRef = useRef(false)
  /** The phone's margin mode: the chapter's Note pill opens its card (true), not the editor beside the pill. */
  const marginPhoneNoteRef = useRef<(chapterNumber: number) => boolean>(() => false)
  const pageMetricsRef = useRef<LabPageMetrics | null>(pageMetrics)
  // The chapter the layout trace names (labLayoutTrace.ts); read only while it is on.
  const traceChapterRef = useRef(book.chapterNumber)
  traceChapterRef.current = book.chapterNumber
  pageMetricsRef.current = pageMetrics
  const pageMetricGeometryRef = useRef<{ width: number; height: number } | null>(null)
  const pageMetricDepsRef = useRef<unknown[] | null>(null)
  const settledPageGeometryRef = useRef<{ width: number; height: number } | null>(null)
  // How tall the shell was when the page map on screen was laid out (0: not measured). A page freeze carries it.
  const settledShellHeightRef = useRef(0)
  const pageAnchorRef = useRef<{ paragraphIndex: number; wordIndex: number } | null>(null)
  // V2 phone: the audio transport opening or closing changes the reserved
  // foot. The page on screen (and those before it) is kept exactly; only the
  // pages after it are laid out at the new height (see labPagesKeepingPrefix).
  // `transportOpenRef` is the foot now; `mapTransportOpenRef` the foot the
  // native map in use was measured against.
  // `shell`: how tall the shell was when those pages were laid out. They are kept only in a shell of that height: a
  // follow-up typed in the People card opened Chat while the keyboard had the chapter in half-height pages, and the
  // half page was kept at full height until the chapter changed (iPhone, 26 and 27 Nov 2026).
  const [pageFreeze, setPageFreeze] = useState<{ content: string[]; layoutKey: string; pages: ChapterHearingPage[]; shell: number } | null>(null)
  const pageFreezeRef = useRef(pageFreeze)
  pageFreezeRef.current = pageFreeze
  const transportOpenRef = useRef(false)
  const mapTransportOpenRef = useRef<boolean | null>(null)
  const keepPlayingChapterRef = useRef<number | null>(null)
  // The voice going on into the next chapter: until it speaks a word there, the voice's word is still the last one of
  // the chapter before (useLabListen keeps it through the hand-over), and must not move or save the new chapter's
  // place (AGENTS.md: a signal from chapter N never applies to chapter N+1). Read-through 10 Dec 2026, bug 12: on the
  // phone ch 30's last word, 3:37, turned ch 31 to its paragraph 3 and back, and was taken as ch 31's place.
  const followBeforeChapterRef = useRef<{ paragraphIndex: number; wordIndex: number } | null>(null)
  const followFromChapterBefore = (follow: { kind: string; paragraphIndex?: number; wordIndex?: number }): boolean => {
    if (keepPlayingChapterRef.current != null) return true
    const before = followBeforeChapterRef.current
    if (!before) return false
    if (follow.kind === 'none') return false
    if (follow.paragraphIndex === before.paragraphIndex && (follow.kind !== 'word' || follow.wordIndex === before.wordIndex)) return true
    followBeforeChapterRef.current = null
    return false
  }
  const listenStartRef = useRef(listen.start)
  listenStartRef.current = listen.start

  const applyNativePages = useCallback((incoming: ChapterHearingPage[], measuredContent?: string[], partial = false, shellHeight?: number, exact?: number) => {
    if (measuredContent && measuredContent !== nativeContentRef.current) return
    // Every session, a deep link's included, adopts the measured map verbatim.
    const next = withComparePassage(incoming, nativeContentRef.current)
    // Audio chrome temporarily changes the available box. Keep the reading
    // page map as the single authority instead of repaginating mid-playback.
    // The transport opens and closes over the page, and the column changes
    // height with it: the new map is taken, anchored on the word being
    // spoken, so the reader stays on their paragraph and follow resolves the
    // right page of the new map on its next tick.
    const playing = listenPlayingRef.current
    if (
      !measuredPaging
      || next.length === 0
    ) return
    // More of a head-first map laid out exactly (a page turn read it from the paginator): taken only while the page
    // on screen and every page before it stay as they are, so nothing the reader sees moves.
    const growing = partial && (exact ?? 1) > 1
    if (growing) {
      const current = readingPagesRef.current
      const index = readingPageIndexRef.current
      if (nativeHeadOnlyRef.current <= 0 || (exact ?? 1) <= nativeExactPagesRef.current || index >= (exact ?? 1)
        || !sameChapterPages(current.slice(0, index + 1), next.slice(0, index + 1))) return
    } else if (partial) {
      // A head-first map shows its opening page only. Any other place to
      // land on (a saved word, a page, the chapter's end, the word being
      // spoken) waits for the full map, so the reader never lands on a
      // stand-in page and never moves when the rest arrives.
      const wanted = restoreTargetFor(restorePlaceRef.current, shownChapterKeyRef.current) ?? (playing ? placeRef.current : null) ?? mobileCompareReturnPlaceRef.current ?? pageAnchorRef.current
      const atOpening = !wanted || pageIndexForPlace(next, wanted.paragraphIndex, wanted.wordIndex) === 0
      if (!atOpening || (restorePageRef.current ?? 0) > 0 || chapterLandingRef.current === 'end' || openAtEndRef.current) return
    }
    nativeExactPagesRef.current = partial ? (exact ?? 1) : Infinity
    if (!growing) nativeHeadOnlyRef.current = partial ? performance.now() : 0
    if (growing) { /* the head-first map stays on screen, longer by its exact pages */ }
    else if (partial) setNativeHeadContent(measuredContent ?? nativeContentRef.current)
    else {
      setNativeMeasuredContent(measuredContent ?? nativeContentRef.current)
      setNativeHeadContent(null)
      if (headFirstTurnRef.current) {
        if (headFirstTurnTimerRef.current !== null) window.clearTimeout(headFirstTurnTimerRef.current)
        headFirstTurnTimerRef.current = window.setTimeout(() => {
          headFirstTurnTimerRef.current = null
          if (!headFirstTurnRef.current) return
          headFirstTurnRef.current = false
          goNextRef.current()
        }, 0)
      }
    }
    mapTransportOpenRef.current = transportOpenRef.current
    if (new URLSearchParams(location.search).has('qaLayoutTrace')) console.log('NATIVE_MAP', JSON.stringify({layout: readerStateRef.current, incoming: incoming.slice(0,5), next: next.slice(0,5), current:readingPagesRef.current.slice(0,5), keep:pageAnchorRef.current}))
    const current = readingPagesRef.current
    const working = workingPagesRef.current
    const currentIndex = Math.max(0, Math.min(readingPageIndexRef.current, Math.max(0, current.length - 1)))
    // The first native map replaces an estimated map. Restore from the saved
    // word itself, never from the estimated page that happened to contain it.
    // Only a target for the chapter this map lays out: the outgoing chapter's
    // last measurement can land after the next chapter's place was set.
    const target = restoreTargetFor(restorePlaceRef.current, shownChapterKeyRef.current)
    const restoring = target
      && next.some(page => chapterPageSegments(page).some(segment => segment.paragraphIndex === target.paragraphIndex))
      ? target : null
    if (restoring) {
      pageAnchorRef.current = restoring
      restorePlaceRef.current = null
    }
    const keep = restoring ?? (playing && !browseWhileListeningRef.current
      ? (placeRef.current ?? pageAnchorRef.current)
      : (mobileCompareReturnPlaceRef.current ?? pageAnchorRef.current ?? pageAnchorOf(current[currentIndex])))
    const landing = chapterLandingRef.current

    pagesStableRef.current = true
    didBudgetPageRef.current = true
    unmeasuredTriesRef.current = 0
    lastAdjustRef.current = null
    beforeGrowPagesRef.current = null
    settleIndexRef.current = null
    setSettleIndex(null)
    const wrapRect = pageWrapRef.current?.getBoundingClientRect()
    if (wrapRect) settledPageGeometryRef.current = { width: wrapRect.width, height: wrapRect.height }
    settledShellHeightRef.current = shellHeight || (labRootRef.current?.getBoundingClientRect().height ?? 0)

    workingPagesRef.current = next
    if (!sameChapterPages(working, next)) setDraftPages(next)
    if (!sameChapterPages(current, next)) {
      readingPagesRef.current = next
      setReadingPages(next)
    }

    let nextIndex = keep ? restorePageIndexForAnchor(next, keep) : 0
    // A new map taken while the voice plays on the spread (the transport, a resize, a font): the spoken word stays in
    // view without re-pairing the pages around it, the left page in view staying the left page where it can (owner
    // round 1, item 14).
    const leftInView = pageAnchorRef.current
    if (keep && !restoring && playing && !browseWhileListeningRef.current && keep === placeRef.current && leftInView && spreadPairingRef.current.spread)
      nextIndex = voiceJumpIndex(next, keep, restorePageIndexForAnchor(next, leftInView))
    if (restorePageRef.current != null) {
      nextIndex = Math.max(0, Math.min(restorePageRef.current, next.length - 1))
      restorePageRef.current = null
      const restored = pageAnchorOf(next[nextIndex])
      if (restored) {
        pageAnchorRef.current = restored
        placeRef.current = restored
      }
    }
    if (landing === 'end') {
      nextIndex = next.length - 1
      // The new reader's spread keeps the chapter's pairing: its last spread, the last page on the right-hand page
      // when that is its side (read-through bug 7).
      const firstLeft = nrSpreadFirstLeftRef.current
      const retreat = spreadRetreatRef.current.landing
      if (retreat) {
        const at = spreadRetreatLanding(next, retreat, spreadOpensAloneRef.current)
        nextIndex = typeof at === 'number' ? at : 0
      } else if (firstLeft != null && nr) nextIndex = nr.nrSpreadLeftIndex(nextIndex, next.length, firstLeft)
      const page = next[nextIndex]
      const anchor = pageAnchorOf(page)
      if (anchor) {
        pageAnchorRef.current = anchor
        placeRef.current = anchor
      }
    }
    nextIndex = Math.max(0, Math.min(nextIndex, next.length - 1))
    if (layoutTraceOn()) layoutTrace('apply-map', { ch: traceChapterRef.current, partial, before: current.length, after: next.length, from: currentIndex, to: nextIndex, keepP: keep?.paragraphIndex ?? null, restoring: !!restoring, landing, playing })
    readingPageIndexRef.current = nextIndex
    setReadingPageIndex(currentValue => currentValue === nextIndex ? currentValue : nextIndex)
    // The native map can equal the provisional map. Still schedule the
    // rendered-page verification now that the font-settled preflight is the
    // authority; refs alone do not trigger that verification effect.
    setNativePagesRevision(revision => revision + 1)
  }, [measuredPaging, withComparePassage, voiceJumpIndex, nr])

  /**
   * The standby map, off the critical path entirely: a ref write, no state,
   * so measuring the edition nobody is reading can never cause a render.
   */
  const applyStandbyPages = useCallback((pages: ChapterHearingPage[]) => {
    if (pages.length === 0) return
    standbyPagesRef.current = { key: standbyKeyRef.current, pages }
  }, [])

  /**
   * Shows the page of a word the voice jumps to. On the desktop spread a word on either page in view keeps the spread
   * exactly as it is, and a word elsewhere turns whole spreads (owner round 1, item 14). The place saved is still the
   * word: only the view moves.
   */
  const showVoiceJump = useCallback((place: { paragraphIndex: number; wordIndex: number }) => {
    const pages = readingPagesRef.current
    const next = voiceJumpIndex(pages, place)
    if (spreadPairingRef.current.spread && next !== readingPageIndexRef.current) {
      const anchor = pageAnchorOf(pages[next])
      if (anchor) pageAnchorRef.current = anchor
      readingPageIndexRef.current = next
    }
    setReadingPageIndex(next)
  }, [voiceJumpIndex])

  /**
   * A tap on a word while the transport is up (playing or paused). It is a
   * jump: audio moves to exactly that word. Playing, it carries on from there;
   * paused, it stays paused and Play later resumes from the start of that
   * word's sentence (see resumeListeningPlace).
   */
  const seekAudioToWord = useCallback(async (paragraphIndex: number, wordIndex: number) => {
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    const snapped = wordIndex
    const place = { paragraphIndex, wordIndex: snapped }
    placeRef.current = place
    const playingNow = listen.playing || listen.isPending()
    if (!playingNow) {
      const sameChapter = listenSource.bookId === (book.bookId || 'bible') && listenSource.chapterNumber === book.chapterNumber
      // The player's own cursor moves too, so every later resume path (Play,
      // the lock screen, the end of Talk) starts from the word chosen here.
      if (sameChapter && listen.src) listen.seekToPlace(paragraphIndex, snapped)
      pausedJumpRef.current = { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber, ...place }
      showVoiceJump(place)
      notePlace('pause', place)
      return
    }
    pausedJumpRef.current = null
    const nextSource = {
      bookId: book.bookId || 'bible',
      chapterNumber: book.chapterNumber,
      paragraphs: book.paragraphs,
      followParagraphs: book.followParagraphs,
      audioTitle: book.audioTitle,
      chapters: book.chapters,
    }
    const chapterChanged = nextSource.chapterNumber !== listenSource.chapterNumber
    if (chapterChanged) {
      listen.stop()
      flushSync(() => setListenSource(nextSource))
    }
    setReturnTo('hearing')
    returnToRef.current = 'hearing'
    setChrome('hearing')
    showVoiceJump(place)
    notePlace('play', place)
    if (!chapterChanged && listen.src && listen.playing) {
      listen.seekToPlace(paragraphIndex, snapped)
      return
    }
    // Still loading (or nothing loaded yet): this tap supersedes that start.
    await listen.startAtPlace(place)
  }, [book, listen, listenSource.bookId, listenSource.chapterNumber, notePlace, showVoiceJump])

  /** The first word of the sentence holding `place`, in the chapter audio is on. */
  const sentenceStartPlace = useCallback((place: { paragraphIndex: number; wordIndex: number }) => {
    const sameChapter = listenSource.bookId === (book.bookId || 'bible') && listenSource.chapterNumber === book.chapterNumber
    const paragraphs = sameChapter ? book.paragraphs : listenSource.paragraphs
    const words = tokenizeHearingWords(paragraphs[place.paragraphIndex] || '')
    return { paragraphIndex: place.paragraphIndex, wordIndex: listeningSentenceStart(words, place.wordIndex) }
  }, [book.bookId, book.chapterNumber, book.paragraphs, listenSource.bookId, listenSource.chapterNumber, listenSource.paragraphs])

  /**
   * Where paused listening picks up on this chapter: the word the reader
   * tapped since pausing, else the word last heard — always from the start
   * of its sentence, so audio never resumes mid-sentence.
   */
  const resumeListeningPlace = useCallback((): { paragraphIndex: number; wordIndex: number } | null => {
    const jump = pausedJumpRef.current
    if (jump && jump.bookId === (book.bookId || 'bible') && jump.chapterNumber === book.chapterNumber) return sentenceStartPlace(jump)
    const follow = listen.follow
    if (follow.kind === 'word') return sentenceStartPlace(follow)
    if (follow.kind === 'paragraph') return { paragraphIndex: follow.paragraphIndex, wordIndex: 0 }
    return null
  }, [book.bookId, book.chapterNumber, listen.follow, sentenceStartPlace])

  useLayoutEffect(() => {
    lastVvRef.current = 0
    lastBarTopRef.current = 0
    lastAdjustRef.current = null
    beforeGrowPagesRef.current = null
    mobileCompareReturnPlaceRef.current = null
    pagesStableRef.current = false
    settleIndexRef.current = measuredPaging ? null : 0
    setSettleIndex(measuredPaging ? null : 0)
  }, [book.chapterTitle, measuredPaging])

  useLayoutEffect(() => {
    if (continuousReader) return
    if (measuredPaging) return
    const wrap = pageWrapRef.current
    const chromeEl = bottomChromeRef.current
    if (!wrap || !chromeEl || phoneAskOpen) return
    const pinLandingEnd = (pages: ChapterHearingPage[]) => {
      if (chapterLandingRef.current !== 'end' || pages.length === 0) return
      const last = pages.length - 1
      const page = pages[last]
      readingPageIndexRef.current = last
      setReadingPageIndex(last)
      if (page) {
        placeRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
        pageAnchorRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      }
    }
    const fixVisiblePagePaint = (pages: ChapterHearingPage[]): ChapterHearingPage[] => {
      if (listenPlayingRef.current || browseWhileListeningRef.current) return pages
      const passage = visiblePassage()
      if (!passage) return pages
      const pageIdx = Math.max(0, Math.min(readingPageIndexRef.current, pages.length - 1))
      const live = pages[pageIdx]
      if (!live) return pages
      const painted = measureVisiblePageOverflow(wrap, passage, chromeEl)
      if (!painted) return pages
      const tail = chapterPageTail(live)
      if (!tail) return pages
      const paraWords = tokenizeHearingWords(readerParagraphs[tail.paragraphIndex] || '')
      if (!labPageFitsPaint(painted)) {
        if (tail.to <= tail.from + 1) return pages
        const overflowPx = Math.max(0, painted.lastBottom - painted.chromeTop)
        let nextTo = nextPaintShrinkTo(tail.from, tail.to, painted.lastLineWords, overflowPx, painted.lineHeight)
        nextTo = snapShrinkEndToSentence(
          paraWords,
          tail.from,
          tail.to,
          nextTo,
          Math.max(6, painted.lastLineWords || 0),
        )
        if (nextTo >= tail.to) return pages
        const shrunk = chapterPageSegments(live).length > 1
          ? cutPageTailTo(pages, pageIdx, nextTo)
          : applyPaintShrink(pages, pageIdx, nextTo, {
              lastLineWords: painted.lastLineWords,
              overflowing: true,
            })
        return sameChapterPages(shrunk, pages) ? pages : shrunk
      }
      return pages
    }
    const finishSettle = () => {
      const keep = pageAnchorRef.current
      const pages = workingPagesRef.current
      setDraftPages(pages)
      const fixed = fixVisiblePagePaint(pages)
      if (!sameChapterPages(fixed, pages)) {
        if (layoutTraceOn()) layoutTrace('settle-fix-visible', { ch: traceChapterRef.current, idx: readingPageIndexRef.current, before: pages.length, after: fixed.length, ...describeLabOnScreenBarTop(wrap.ownerDocument, chromeEl) })
        pagesStableRef.current = false
        workingPagesRef.current = fixed
        readingPagesRef.current = fixed
        setDraftPages(fixed)
        setReadingPages(fixed)
        const pageIdx = Math.max(0, Math.min(readingPageIndexRef.current, fixed.length - 1))
        settleIndexRef.current = pageIdx
        setSettleIndex(pageIdx)
        return
      }
      pagesStableRef.current = true
      const settledRect = wrap.getBoundingClientRect()
      settledPageGeometryRef.current = { width: settledRect.width, height: settledRect.height }
      setSettleIndex(null)
      settleIndexRef.current = null
      unmeasuredTriesRef.current = 0
      if (!sameChapterPages(readingPagesRef.current, pages)) {
        readingPagesRef.current = pages
        setReadingPages(pages)
      }
      if (keep) {
        const idx = restorePageIndexForAnchor(pages, keep)
        const clamped = Math.max(0, Math.min(idx, Math.max(0, pages.length - 1)))
        if (clamped !== readingPageIndexRef.current) {
          readingPageIndexRef.current = clamped
          setReadingPageIndex(clamped)
        }
      }
      if (chapterLandingRef.current === 'end') {
        pinLandingEnd(pages)
        // Keep landing=end until the readingPages effect sees a stable
        // list. Clearing it here lets a leftover {0,0} place snap to p1.
      }
    }
    const advanceSettle = (from: number, pages: ChapterHearingPage[]) => {
      unmeasuredTriesRef.current = 0
      lastAdjustRef.current = null
      beforeGrowPagesRef.current = null
      const nextIdx = from + 1
      if (nextIdx >= pages.length) {
        finishSettle()
        return
      }
      settleIndexRef.current = nextIdx
      setSettleIndex(nextIdx)
    }
    const applyPageList = (pages: ChapterHearingPage[], updateVisible: boolean) => {
      workingPagesRef.current = pages
      setDraftPages(pages)
      if (updateVisible) {
        readingPagesRef.current = pages
        setReadingPages(pages)
      }
      return 'peeled' as const
    }
    const visiblePassage = () => [...wrap.querySelectorAll('.lab-passage')].find(el => !el.closest('.lab-page-measure')) as HTMLElement | undefined
    const peelHost = (pageIdx: number): 'peeled' | 'fits' | 'unmeasured' => {
      const host = measureHostRef.current ?? wrap.querySelector('.lab-page-measure') as HTMLElement | null
      const passage = visiblePassage()
      if (!host && !passage) return 'unmeasured'
      const pages = workingPagesRef.current
      const live = pages[pageIdx]
      if (!live) return 'fits'
      let painted = host ? measurePaintedOverflow(host, chromeEl) : null
      const shown = readingPagesRef.current[Math.max(0, Math.min(readingPageIndexRef.current, readingPagesRef.current.length - 1))]
      const sameAsVisible = !!shown && sameChapterPages([shown], [live])
      if (passage && sameAsVisible) {
        const paintRoot = labPaginationPaintRoot(passage)
        painted = measurePaintedOverflow(paintRoot, chromeEl) ?? painted
        const hasWordInk = [...paintRoot.querySelectorAll('.lab-hearing-line > span, .lab-hearing-word')]
          .some(node => {
            const rect = node.getBoundingClientRect()
            return rect.height > 8 && rect.bottom > 40
          })
        if (!hasWordInk) {
          const line = paintRoot.querySelector('.lab-hearing-line') as HTMLElement | null
          const barTop = painted?.chromeTop || measureLabBarTop(wrap.ownerDocument, chromeEl)
          if (line && barTop > 0) {
            const box = line.getBoundingClientRect()
            if (box.height > 8 && box.bottom >= barTop - 8) {
              painted = {
                lastBottom: box.bottom,
                chromeTop: barTop,
                lineHeight: painted?.lineHeight || 40,
                lastLineWords: painted?.lastLineWords || 0,
                scrollOverflow: true,
              }
            }
          }
        } else {
          const onScreenTop = measureLabOnScreenBarTop(wrap.ownerDocument, chromeEl)
          if (onScreenTop > 0) {
            const inkBottom = [...paintRoot.querySelectorAll('.lab-hearing-line > span, .lab-hearing-word')]
              .reduce((max, node) => {
                const rect = node.getBoundingClientRect()
                return rect.height > 8 ? Math.max(max, rect.bottom) : max
              }, 0)
            if (inkBottom >= onScreenTop - 8) {
              painted = {
                lastBottom: inkBottom,
                chromeTop: onScreenTop,
                lineHeight: painted?.lineHeight || 40,
                lastLineWords: painted?.lastLineWords || 0,
                scrollOverflow: true,
              }
            }
          }
        }
      }
      const vv = typeof window !== 'undefined' ? (window.visualViewport?.height ?? 0) : 0
      if (painted) {
        lastVvRef.current = vv
        lastBarTopRef.current = painted.chromeTop
      }
      if (!painted) return lastBarTopRef.current > 0 ? 'unmeasured' : 'fits'
      if (labPageFitsPaint(painted)) {
        if (
          !listenPlayingRef.current
          && !browseWhileListeningRef.current
          && lastAdjustRef.current !== 'bounded'
        ) {
          const estimated = growPaintedPageIfSlack(pages, pageIdx, painted, lastAdjustRef.current, readerParagraphs)
          const grown = sameChapterPages(estimated, pages)
            ? growPageByFirstOmittedWord(pages, pageIdx, readerParagraphs)
            : estimated
          if (!sameChapterPages(grown, pages)) {
            beforeGrowPagesRef.current = pages
            lastAdjustRef.current = 'grow'
            return applyPageList(grown, sameAsVisible)
          }
        }
        return 'fits'
      }
      if (lastAdjustRef.current === 'grow' && beforeGrowPagesRef.current) {
        const reverted = beforeGrowPagesRef.current
        const trialWords = Math.max(
          1,
          leftoverWordCount(live) - leftoverWordCount(reverted[pageIdx]),
        )
        if (trialWords > 1) {
          const refined = growPageByWords(reverted, pageIdx, Math.max(1, Math.floor(trialWords / 2)))
          if (!sameChapterPages(refined, reverted)) {
            beforeGrowPagesRef.current = reverted
            lastAdjustRef.current = 'grow'
            return applyPageList(refined, sameAsVisible)
          }
        }
        beforeGrowPagesRef.current = null
        lastAdjustRef.current = 'bounded'
        return applyPageList(reverted, sameAsVisible)
      }
      const tail = chapterPageTail(live)
      if (!tail || tail.to <= tail.from + 1) return 'fits'
      const overflowPx = Math.max(0, painted.lastBottom - painted.chromeTop)
      let nextTo = nextPaintShrinkTo(tail.from, tail.to, painted.lastLineWords, overflowPx, painted.lineHeight)
      const paraWords = tokenizeHearingWords(readerParagraphs[tail.paragraphIndex] || '')
      nextTo = snapShrinkEndToSentence(
        paraWords,
        tail.from,
        tail.to,
        nextTo,
        Math.max(6, painted.lastLineWords || 0),
      )
      if (nextTo >= tail.to) return 'fits'
      const metrics = pageMetricsRef.current
      const budget = metrics ? labPageBudgetFromMetrics(metrics) : null
      const shrunk = chapterPageSegments(live).length > 1
        ? cutPageTailTo(pages, pageIdx, nextTo)
        : reflowAfterCut(
            readerParagraphs,
            pages,
            pageIdx,
            nextTo,
            canUseLabPageBudget(budget) ? budget : null,
            { lastLineWords: painted.lastLineWords, overflowing: true },
          )
      lastAdjustRef.current = 'peel'
      return applyPageList(shrunk, sameAsVisible)
    }
    const shrinkIfNeeded = () => {
      if (pagesStableRef.current) return
      if (lockPaginationRef.current) {
        finishSettle()
        return
      }
      const pages = workingPagesRef.current
      if (pages.length === 0) {
        finishSettle()
        return
      }
      const measureIdx = Math.max(0, Math.min(settleIndexRef.current ?? 0, pages.length - 1))
      const measured = peelHost(measureIdx)
      if (layoutTraceOn()) layoutTrace('peel', { ch: traceChapterRef.current, idx: measureIdx, result: measured, before: pages.length, after: workingPagesRef.current.length, barTop: Math.round(lastBarTopRef.current), ...describeLabOnScreenBarTop(wrap.ownerDocument, chromeEl) })
      if (measured === 'peeled') return
      if (measured === 'unmeasured') {
        unmeasuredTriesRef.current += 1
        if (unmeasuredTriesRef.current <= 4) {
          afterLabPaint(shrinkIfNeeded)
          return
        }
      }
      advanceSettle(measureIdx, workingPagesRef.current)
    }
    const cancelPaint = pagesStableRef.current ? (() => {}) : afterLabPaint(shrinkIfNeeded)
    const onJump = () => {
      if (lockPaginationRef.current) return
      // Hearing chrome (slim transport, browse) changes bar metrics — do not re-settle mid-session.
      if (listenPlayingRef.current || browseWhileListeningRef.current) return
      // After settle, bar jitter should not re-paginate the whole chapter on every page turn.
      if (pagesStableRef.current) return
      const barTop = measureLabBarTop(wrap.ownerDocument, chromeEl)
      if (!labBarMoved(lastBarTopRef.current, barTop)) return
      lastBarTopRef.current = barTop
      pagesStableRef.current = false
      workingPagesRef.current = readingPagesRef.current
      setDraftPages(readingPagesRef.current)
      settleIndexRef.current = 0
      setSettleIndex(0)
    }
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    viewport?.addEventListener('resize', onJump)
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onJump)
      window.addEventListener('orientationchange', onJump)
    }
    return () => {
      cancelPaint()
      viewport?.removeEventListener('resize', onJump)
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onJump)
        window.removeEventListener('orientationchange', onJump)
      }
    }
  }, [settleIndex, draftPages, phoneAskOpen, readerParagraphs, book.chapterTitle, measuredPaging])

  useLayoutEffect(() => {
    // A run caused only by the desktop's controls hiding or showing (the first page turn on the spread hides them)
    // measures in the next frame, still before its paint, instead of forcing a layout inside the turn's own task;
    // every other cause measures here as before.
    const deps = [isPhone, showPhoneChrome, listen.playing, chrome, phoneAskOpen, readingFont, readingFontSize, readingAlignment, flowingShakespeare, prefs.lineSpacing, prefs.margins, prefs.paragraphSpacing, fullscreen, measuredPaging]
    const before = pageMetricDepsRef.current
    pageMetricDepsRef.current = deps
    const controlsOnly = !isPhone && !showPhoneChrome && before !== null && deps.every((value, index) => Object.is(value, before[index]))
    const wrap = pageWrapRef.current
    if (!wrap) return
    pageMetricGeometryRef.current = null
    const apply = () => {
      const wrapRect = wrap.getBoundingClientRect()
      const geometry = { width: wrapRect.width, height: wrapRect.height }
      const previous = pageMetricGeometryRef.current
      if (
        previous
        && previous.width === geometry.width
        && previous.height === geometry.height
        && pageMetricsRef.current
      ) return
      if (
        !measuredPaging
        && pagesStableRef.current
        && labPageGeometryChanged(settledPageGeometryRef.current, geometry)
        && !lockPaginationRef.current
        && !listenPlayingRef.current
        && !browseWhileListeningRef.current
      ) {
        // Page breaks belong to the readable box that produced them. A phone
        // resize (including device emulation/orientation) must invalidate them.
        if (layoutTraceOn()) layoutTrace('geometry-repaginate', { ch: traceChapterRef.current, was: settledPageGeometryRef.current, now: { width: Math.round(geometry.width), height: Math.round(geometry.height) } })
        pagesStableRef.current = false
        settledPageGeometryRef.current = null
        // The words-per-page figure was measured in the old box; the new
        // pages set it afresh (a page that came back short after a Stripe
        // round trip kept the short figure, 10 Oct 2026).
        wordsPerPageRef.current = null
        didBudgetPageRef.current = false
        unmeasuredTriesRef.current = 0
        workingPagesRef.current = readingPagesRef.current
        setDraftPages(readingPagesRef.current)
        settleIndexRef.current = 0
        setSettleIndex(0)
      }
      const measured = measureLabPageMetrics(wrap, bottomChromeRef.current)
      if (!measured) return
      const metrics = stabilizeLabPageMetrics(pageMetricsRef.current, measured, headlineHeightRef.current)
      if (layoutTraceOn() && (!pageMetricsRef.current || pageMetricsRef.current.height !== metrics.height || pageMetricsRef.current.width !== metrics.width)) {
        layoutTrace('page-metrics', { ch: traceChapterRef.current, h: Math.round(metrics.height), w: Math.round(metrics.width), lh: Math.round(metrics.lineHeight), wrapH: Math.round(geometry.height), prevH: pageMetricsRef.current ? Math.round(pageMetricsRef.current.height) : null })
      }
      pageMetricGeometryRef.current = geometry
      if (metrics.headlineHeight > 0) headlineHeightRef.current = metrics.headlineHeight
      pageMetricsRef.current = metrics
      setPageMetrics((current) => {
        if (
          current
          && current.height === metrics.height
          && current.width === metrics.width
          && current.lineHeight === metrics.lineHeight
          && current.headlineHeight === metrics.headlineHeight
          && Math.abs(current.avgCharWidth - metrics.avgCharWidth) < 0.01
        ) {
          return current
        }
        return metrics
      })
    }
    let frame = 0
    if (controlsOnly && typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(() => { frame = 0; flushSync(apply) })
    else apply()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null
    ro?.observe(wrap)
    if (bottomChromeRef.current) ro?.observe(bottomChromeRef.current)
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    viewport?.addEventListener('resize', apply)
    const cancelPaint = afterLabPaint(() => {
      pageMetricGeometryRef.current = null
      apply()
    })
    return () => {
      if (frame) cancelAnimationFrame(frame)
      cancelPaint()
      ro?.disconnect()
      viewport?.removeEventListener('resize', apply)
    }
  }, [isPhone, showPhoneChrome, listen.playing, chrome, phoneAskOpen, readerControlsVisible, readingFont, readingFontSize, readingAlignment, flowingShakespeare, prefs.lineSpacing, prefs.margins, prefs.paragraphSpacing, fullscreen, measuredPaging])

  useLayoutEffect(() => {
    if (continuousReader) return
    if (
      (measuredPaging ? nativePagesRevision === 0 : !pagesStableRef.current)
      || phoneAskOpen
      || listenPlayingRef.current
      || browseWhileListeningRef.current
    ) return
    const wrap = pageWrapRef.current
    const chromeEl = bottomChromeRef.current
    if (!wrap || !chromeEl) return
    const passage = [...wrap.querySelectorAll('.lab-passage')]
      .find(el => !el.closest('.lab-page-measure')) as HTMLElement | undefined
    if (!passage || (measuredPaging && nativeMeasuredContent !== readerParagraphs)) return
    if (desktopPaging) return
    const painted = measureVisiblePageOverflow(wrap, passage, chromeEl)
    if (!painted) return

    // Hidden preflight catches most pages. This visible-page check is the final
    // invariant for font/browser rounding differences on a page turn.
    const pageIdx = Math.max(0, Math.min(readingPageIndexRef.current, readingPagesRef.current.length - 1))
    if (measuredPaging) {
      const pages = readingPagesRef.current
      // The native chapter map already supplies a complete page. Growing it
      // word by word here causes repeated synchronous layouts before paint
      // and changes later page boundaries on every navigation.
      if (labPageFitsPaint(painted)) return
      // The foot just changed height under this page (the transport opened
      // or closed) and the map has not caught up, or this is a page kept
      // through that change: its words stay where they are and the
      // transport covers its last line. Peeling it would move them.
      const frozen = pageFreezeRef.current
      if (
        mapTransportOpenRef.current !== transportOpenRef.current
        || (frozen && frozen.content === readerParagraphs && pageIdx < frozen.pages.length
          && labPageMapFitsShell(frozen.shell, labRootRef.current?.getBoundingClientRect().height))
      ) {
        if (layoutTraceOn()) layoutTrace('paint-shrink-skip', { ch: traceChapterRef.current, idx: pageIdx, n: pages.length, frozen: !!frozen, ...tracePainted(painted), ...describeLabOnScreenBarTop(wrap.ownerDocument, chromeEl) })
        return
      }

      const next = shrinkNativePageAfterPaint(readerParagraphs, pages, pageIdx, painted)
      if (new URLSearchParams(location.search).has('qaLayoutTrace')) console.log('PAINT_SHRINK', JSON.stringify({pageIdx,painted,before:pages.slice(0,5),after:next.slice(0,5)}))
      if (layoutTraceOn()) layoutTrace('paint-shrink', { ch: traceChapterRef.current, idx: pageIdx, before: pages.length, after: next.length, changed: !sameChapterPages(next, pages), page: tracePage(pages[pageIdx]), shrunk: tracePage(next[pageIdx]), ...tracePainted(painted), ...describeLabOnScreenBarTop(wrap.ownerDocument, chromeEl) })
      if (sameChapterPages(next, pages)) return
      lastAdjustRef.current = 'peel'
      workingPagesRef.current = next
      readingPagesRef.current = next
      setDraftPages(next)
      setReadingPages(next)
      return
    }
    if (labPageFitsPaint(painted)) return
    if (layoutTraceOn()) layoutTrace('settle-restart', { ch: traceChapterRef.current, idx: pageIdx, n: readingPagesRef.current.length, ...tracePainted(painted), ...describeLabOnScreenBarTop(wrap.ownerDocument, chromeEl) })
    pagesStableRef.current = false
    unmeasuredTriesRef.current = 0
    workingPagesRef.current = readingPagesRef.current
    setDraftPages(readingPagesRef.current)
    settleIndexRef.current = pageIdx
    setSettleIndex(pageIdx)
  }, [readingPageIndex, readingPages, nativePagesRevision, nativeMeasuredContent, phoneAskOpen, listen.playing, browseWhileListening, measuredPaging, readerControlsVisible, chrome, readerParagraphs, book.chapterNumber, continuousReader])

  // Turned upright or made narrow in the middle of a turn back: the chapter is read from its end, as on one page.
  useLayoutEffect(() => { if (!desktopSpread) spreadRetreatRef.current = { asked: null, landing: null } }, [desktopSpread])

  useEffect(() => {
    if (continuousReader) return
    // A queued effect may still hold the provisional map after measurement
    // has committed a newer one. It must not rewrite the exact saved anchor.
    if (measuredPaging && readingPages !== readingPagesRef.current) return
    if (chapterLandingRef.current === 'end') {
      // Prev-from-next-chapter sets landing=end before the new book
      // arrives. Applying it to the still-settled outgoing chapter pins
      // that chapter's last page and then clears landing, so the incoming
      // chapter snaps to page 1 (Gen2 p1 prev → Gen1 p1).
      if (landingChapterRef.current != null && landingChapterRef.current !== book.chapterNumber) {
        return
      }
      if (readingPages.length === 0) return
      // The new reader's spread lands on the chapter's last spread, its pairing kept (read-through bug 7).
      const firstLeft = nrSpreadFirstLeftRef.current
      const retreat = spreadRetreatRef.current.landing
      const at = retreat ? spreadRetreatLanding(readingPages, retreat, spreadOpensAloneRef.current) : null
      const counted = !retreat || spreadMeasuredRef.current
      if (retreat && typeof at === 'string' && pagesStableRef.current && counted && retreatOverRef.current(retreat, at)) return
      const last = at != null ? (typeof at === 'number' ? at : 0)
        : firstLeft != null && nr ? nr.nrSpreadLeftIndex(readingPages.length - 1, readingPages.length, firstLeft) : readingPages.length - 1
      const page = readingPages[last]
      readingPageIndexRef.current = last
      setReadingPageIndex(last)
      if (page) {
        placeRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
        pageAnchorRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      }
      // Stay on the last page until the chapter list has settled. Do not
      // let a leftover {0,0} anchor snap Genesis 1 back to page 1.
      if (pagesStableRef.current && counted) {
        chapterLandingRef.current = null
        landingChapterRef.current = null
        openAtEndRef.current = false
        setOpenAtEnd(false)
        // The side the chapter's first page stands on follows the spread turned back to; another type or window may have
        // changed it since the chapter was last read.
        if (retreat && nr) nrPageZeroSideRef.current.right.set(book.chapterNumber, last % 2 === 1)
        spreadRetreatRef.current.landing = null
        // The page turned back onto is the reader's place now: entering the chapter saved only its start, so a reload
        // here opened the chapter's first page (UX check, 25 Dec 2026).
        if (page) notePlaceRef.current('page-turn', { sequentialChapter: book.chapterNumber, paragraphIndex: page.paragraphIndex, wordIndex: page.from })
      }
      return
    }
    // A measured-map commit already resolves the page from the semantic
    // anchor on phones and desktop. A queued provisional-map effect must
    // never overwrite that index after the font-settled map is committed.
    if (measuredPaging) return
    setReadingPageIndex((current) => {
      const keep = mobileCompareReturnPlaceRef.current ?? pageAnchorRef.current
      const next = keep
        ? restorePageIndexForAnchor(readingPages, keep)
        : pageIndexForPlace(
          readingPages,
          placeRef.current.paragraphIndex,
          placeRef.current.wordIndex,
        )
      if (next !== current) {
        const page = readingPages[next]
        const anchor = pageAnchorOf(page)
        // A Compare edition switch first produces an estimated map and then
        // the font-painted map. Keep the semantic transition anchor until the
        // latter is stable, otherwise the provisional page can snap Read back
        // to an earlier page even while the persisted place stays unchanged.
        if (anchor && pagesStableRef.current && !mobileCompareReturnPlaceRef.current) pageAnchorRef.current = anchor
      }
      readingPageIndexRef.current = next
      return next === current ? current : next
    })
  }, [readingPages, openAtEnd, book.chapterNumber, measuredPaging, continuousReader, nr, desktopSpread ? `${nativePagesRevision}:${desktopMeasuredKey}` : ''])

  const chromeRef = useRef(chrome)
  chromeRef.current = chrome
  const returnToRef = useRef(returnTo)
  returnToRef.current = returnTo
  const pausedForAskRef = useRef(false)
  playbackInterruptedRef.current = () => pausedForAskRef.current
  const stayInAskRef = useRef(false)
  const phoneAskOpenRef = useRef(phoneAskOpen)
  phoneAskOpenRef.current = phoneAskOpen
  const desktopAskOpenRef = useRef(desktopAskOpen)
  desktopAskOpenRef.current = desktopAskOpen
  const askNoticeRef = useRef(ask.notice)
  askNoticeRef.current = ask.notice

  const interruptHearForAsk = useCallback((options?: { alwaysUnlock?: boolean }) => {
    // Captured as the companion opens: only audio that was actually playing
    // (or starting) then comes back when it closes. Paused audio stays paused.
    const hearingNow = listen.playing || listen.isPending()
    // This tap may be the last gesture before the companion starts audio
    // ("play the audiobook"), which then runs outside any gesture. Only
    // iOS/touch devices need that unlock; on a desktop it starts audio output
    // and can take shared headphones from the reader's phone (stopping its
    // music), so it is skipped there. Talk and Listen unlock on their own taps.
    if (options?.alwaysUnlock || readNeedsGestureAudioUnlock()) listen.unlockPlayback()
    // Opening a companion pauses audio once. Follow-up actions inside that
    // same companion must not overwrite the original return mode after the
    // audio element is already paused. A companion opened afresh always
    // captures anew: a flag left over from an earlier session (Talk handed
    // to Chat, a call surface) must not resume audio the reader paused.
    const companionOpen = phoneAskOpenRef.current || desktopAskOpenRef.current || callOpenRef.current || chromeRef.current === 'talking'
    if (!hearingNow && pausedForAskRef.current && companionOpen) return
    const returnMode: LabReturnTo = hearingNow ? 'hearing' : 'reading'
    pausedForAskRef.current = hearingNow
    setReturnTo(returnMode)
    returnToRef.current = returnMode
    if (hearingNow) listen.pause()
  }, [listen])

  const resumeListenAfterAsk = useCallback((forceHearing = false) => {
    if (callOpen) {
      // An explicit resume command ends the call successfully. Leaving the
      // surface mounted would mislabel that intentional stop as a disconnect.
      setCallOpen(false)
    }
    ask.stopVoice()
    ask.dismissNotice()
    if (stayInAskRef.current) {
      stayInAskRef.current = false
      setPhoneAskOpen(true)
      setChrome(current => (current === 'talking' ? (pausedForAskRef.current || returnToRef.current === 'hearing' ? 'hearing' : 'reading') : current))
      return
    }
    setPhoneAskOpen(false)
    setDesktopAskOpen(false)
    setPeekBook(false)
    // Closing Talk returns to the mode it interrupted: audio resumes only if
    // it was playing when Talk opened (captured then, in pausedForAskRef).
    // The explicit voice command "resume the audiobook" is different: it
    // must begin audio even when Talk was opened from ordinary reading.
    const interruptedAudio = pausedForAskRef.current
    const shouldHear = forceHearing || interruptedAudio
    pausedForAskRef.current = false
    if (!shouldHear) {
      setChrome('reading')
      return
    }
    if (forceHearing && !interruptedAudio) {
      startHearingRef.current()
      return
    }
    setReturnTo('hearing')
    returnToRef.current = 'hearing'
    setChrome('hearing')
    // A voice return uses the same source/follow boundary as pressing Play.
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setInTheBookOpen(false)
    // A return from Talk, Chat or a prompt starts at the sentence's first word.
    if (listen.src) listen.resume(true)
    else {
      const place = sentenceStartPlace(placeRef.current)
      placeRef.current = place
      void listen.startAtPlace(place)
    }
  }, [ask, listen, callOpen, sentenceStartPlace])
  resumeListenRef.current = (forceAudio = true) => resumeListenAfterAsk(forceAudio)
  const closeAccountPrompt = useCallback(() => {
    const request = accountPrompt
    setAccountPrompt(null)
    // A held-back Talk leaves the talking chrome the way a closed Talk does.
    if (request?.action === 'voice') resumeListenAfterAsk()
  }, [accountPrompt, resumeListenAfterAsk])
  // A speed change alone never decides whether audio resumes after Talk:
  // that is fixed by whether audio was playing when Talk opened.
  setSpeedRef.current = (rate) => {
    listen.setSpeed(rate)
  }

  useEffect(() => {
    if (ask.voiceActive) listen.pause()
  }, [ask.voiceActive, listen.pause])

  const talkingRef = useRef(false)
  useEffect(() => {
    const wasTalking = talkingRef.current
    talkingRef.current = ask.voiceActive
    if (ask.voiceActive) {
      setChrome('talking')
      setPeekBook(false)
      // A V2 call draws its own desktop panel; the chat pane stays closed.
      // (The raw setter: this effect runs on every voice state, and is not the reader opening chat.)
      if (!callOpenRef.current) setDesktopAskOpenState(true)
      return
    }
    if (!wasTalking) return
    // The call surface owns its own ending. A dropped connection leaves it
    // standing so it can say "Disconnected" and offer to reconnect; only End
    // conversation (or Reconnect failing) takes it down.
    if (callOpenRef.current) {
      return
    }
    if (phoneAskOpenRef.current) {
      setChrome(current => {
        if (current !== 'talking') return current
        return pausedForAskRef.current || returnToRef.current === 'hearing' ? 'hearing' : 'reading'
      })
      return
    }
    if (pausedForAskRef.current) {
      resumeListenAfterAsk()
    } else {
      // Voice that ended with a notice (mic refused, token missing, timed
      // out) keeps the desktop companion open as Chat, the way the phone
      // sheet stays up, so the reader sees why and can type instead. So does
      // a V2 call the reader handed over to Chat: its chrome is already
      // 'reading' and the companion it opened is Chat's, not Talk's.
      if (!askNoticeRef.current && chromeRef.current === 'talking') setDesktopAskOpen(false)
      setChrome(current => (current === 'talking' ? labAfterTalk(returnToRef.current) : current))
    }
  }, [ask.voiceActive, ask.voiceConnection, resumeListenAfterAsk])

  const typedLoadingRef = useRef(false)
  useEffect(() => {
    const wasLoading = typedLoadingRef.current
    typedLoadingRef.current = ask.typedLoading
    if (!wasLoading || ask.typedLoading || ask.voiceActive) return
    if (phoneAskOpenRef.current || desktopAskOpenRef.current) return
    if (!pausedForAskRef.current) return
    if (chromeRef.current === 'talking') return
    resumeListenAfterAsk()
  }, [ask.typedLoading, ask.voiceActive, resumeListenAfterAsk])

  const readingPage = readingPages[Math.max(0, Math.min(readingPageIndex, Math.max(0, readingPages.length - 1)))]
  useLayoutEffect(() => {
    const wrap = pageWrapRef.current
    if (!wrap) return
    const passage = [...wrap.querySelectorAll('.lab-passage')]
      .find(node => !node.closest('.lab-page-measure')) as HTMLElement | undefined
    if (!passage) return
    // The passage's own effect put it at its top earlier in this commit (every page turn): writing scrollTop again
    // here, after the turning leaf has dirtied the whole book's style, forces a second full layout inside the turn.
    // The write is kept, in the next frame before its paint, in case anything scrolled the passage since.
    if (!labPassageScrolledToTopThisCommit(passage) || typeof requestAnimationFrame !== 'function') {
      passage.scrollTop = 0
      return
    }
    const frame = requestAnimationFrame(() => { passage.scrollTop = 0 })
    return () => cancelAnimationFrame(frame)
  }, [book.chapterTitle, readingPageIndex, readingPage?.paragraphIndex, readingPage?.from, readingPage?.to, readingPage?.segments])
  const readingTail = chapterPageTail(readingPage)
  // Typography that reaches the page as root CSS variables; LabPassage
  // re-measures continued page tails only when it changes.
  const layoutKeyFor = (editionKey: string, chapterNumber = book.chapterNumber) => [
    chapterNumber,
    editionKey,
    readingFont,
    readingFontSize,
    readingAlignment, flowingShakespeare,
    prefs.lineSpacing,
    prefs.margins,
    prefs.paragraphSpacing,
    fullscreen ? 'fullscreen' : 'windowed',
    // What the chapter heading and end draw (the simple first page, 16 Nov 2026): the first visit's line and pills, and
    // the first chapter's "Read with an angle". A change lays the chapter out again, anchored on the reader's word,
    // as a type change is, so the place never moves.
    marginPhone || sharedReader || nr ? `${firstVisit && !nr ? 'first' : 'used'}/${!bookAngle.trim() && book.chapters[0]?.number === chapterNumber ? 'angle' : ''}` : '',
    // The one-time language line under the heading (labLanguageNotice.ts): its arrival lays the chapter out again,
    // anchored on the reader's word, as the first visit's line does.
    languageNotice ? `notice-${languageNotice.lang}` : '',
  ].join(':')
  // The new reader's one page and flat tablet (S7b) are their own layouts: words per page are measured per pane.
  const desktopLayoutKey = `${layoutKeyFor(readerEditionKey)}:${desktopCompareActive}:${book.bookId}${nrPane ? `:nr-${nrPane}` : ''}`
  const [desktopEndInFooter, setDesktopEndInFooter] = useState(false)
  const applyDesktopPages = useCallback((pages: ChapterHearingPage[], content: string[], key: string, capacity: LabLeafCapacity | null, endInFooter = false) => {
    if (content !== nativeContentRef.current) return
    setDesktopEndInFooter(endInFooter)
    applyNativePages(pages, content)
    setDesktopMeasuredKey(key)
    setDesktopLeafCapacity(capacity)
  }, [applyNativePages])
  const standbyKey = layoutKeyFor(standbyEditionKey)
  const standbyKeyRef = useRef(standbyKey)
  standbyKeyRef.current = standbyKey
  const readerLayoutKey = [
    readingFont,
    readingFontSize,
    readingAlignment, flowingShakespeare,
    prefs.lineSpacing,
    prefs.margins,
    prefs.paragraphSpacing,
    // Book scroll and the page tails measure the heading too: the one-time language line is part of it.
    ...(languageNotice ? [`notice-${languageNotice.lang}`] : []),
    ...(nrPane ? [`nr-${nrPane}`] : []),
  ].join('|')
  // The held words-per-page belongs to one type setting; the leaf height it was
  // measured at is carried with it so a resized leaf re-measures on its own.
  useEffect(() => { wordsPerPageRef.current = null }, [readerLayoutKey])
  const isOnline = readOnline(online)
  // Desktop Compare (Anders, 1 Jan 2027): a biblical book opens on its half-title, one on each page, the left edition's
  // on the left and the right edition's on the right, each inside its page; the page turn forward lands on chapter 1 in
  // both. It keeps the book-opening cover's state (chapterCoverTitle: not a place, place writes held) but is drawn by the
  // new reader as a spread of the book, with its header, rail and cards, never the legacy cover's block across the spine.
  const nrCompareCover = !!nr && chapterCoverTitle != null && desktopPaging && desktopCompareActive && !privateBook && (book.bookId || 'bible') === 'bible'
  const frontispieceVisible = chapterCoverTitle != null && !nrCompareCover
  // The chapter heading appears once, naming the chapter that will be read:
  // not the local guess a cloud record may replace, not the placeholder label
  // of a handoff whose chapter is still loading. A signed-out boot from the
  // device record is final and paints at once.
  // Book scroll: the top bar names the chapter at the reading line at once, before it becomes the reader's own.
  const [bookScrollLineChapter, setBookScrollLineChapter] = useState<number | null>(null)
  const lineChapterTitle = bookScrollLineChapter != null && bookScrollLineChapter !== book.chapterNumber
    ? book.chapters.find(chapter => chapter.number === bookScrollLineChapter)?.title : undefined
  const paintedChapterLabel = initialResolving || handoffWritesSuspended ? '' : lineChapterTitle || book.chapterLabel
  // The full-screen call, and what is left of it while the transcript is open.
  const callFullScreen = showPhoneChrome && callOpen && !phoneAskOpen
  // The desktop conversation: the companion panel, or the pill while minimized.
  const desktopVoiceOpen = voicePanelSurface && callOpen
  const callConnection = callAwaitingConnection && ask.voiceConnection === 'idle'
    ? ('connecting' as const)
    : ask.voiceConnection
  const callView = labCallView({
    connection: callConnection,
    activity: ask.conversationState,
    fullDuplex: false,
    micMuted: ask.micMuted,
  })
  // The first transport fact the session reports ends the grace window.
  useEffect(() => {
    if (ask.voiceConnection === 'idle') return
    setCallAwaitingConnection(false)
  }, [ask.voiceConnection])
  // A connect that never lands is a failed call, not a permanent "Connecting to AI…"
  useEffect(() => {
    if (!callOpen || callConnection !== 'connecting') return
    const timer = window.setTimeout(() => {
      setCallAwaitingConnection(false)
      ask.failStart()
    }, LAB_CONNECTING_FAIL_MS)
    return () => window.clearTimeout(timer)
  }, [ask.failStart, callConnection, callOpen])
  const phoneAsk = showPhoneChrome && phoneAskOpen
  const showHearing = !(showPhoneChrome && mobileCompareActive) && !peekBook && !phoneAsk && (
    chrome === 'hearing' || (chrome === 'talking' && returnTo === 'hearing')
  )
  const phoneBarPossible = !frontispieceVisible && !fullscreen && labShowPhoneBar({
    phoneChrome: showPhoneChrome,
    fullscreen,
    phoneAsk,
  })
  const [pausedTransportVisible, setPausedTransportVisible] = useState(false)
  useEffect(() => {
    // Desktop errors use a separate inline Retry row. Release the unused
    // playback reserve; the phone error remains above its transport bar.
    if (!showPhoneChrome && listen.narration.status === 'error') setPausedTransportVisible(false)
    else if (listen.playing || listen.pending) setPausedTransportVisible(true)
  }, [showPhoneChrome, listen.playing, listen.pending, listen.narration.status])
  useEffect(() => { setPausedTransportVisible(false) }, [book.bookId, book.chapterNumber])
  // The new reader's ribbon lines (S5; NEW-BEHAVIOUR.md N-46, N-47): a guest's five minutes used, and the end of the
  // book. Never set with the switch off.
  const [nrTrialLine, setNrTrialLine] = useState(false)
  const [nrBookEnded, setNrBookEnded] = useState(false)
  // "listen to the original" (N-47): the edition it switched to, and the text it switched from.
  const nrPlayAfterSwitchRef = useRef<{ edition: string; paragraphs: unknown } | null>(null)
  useEffect(() => { setNrBookEnded(false) }, [book.bookId, book.chapterNumber])
  useEffect(() => { if (listen.playing) { setNrTrialLine(false); setNrBookEnded(false) } }, [listen.playing])
  const audioBarActive = showPhoneChrome
    && phoneBarPossible
    && !phoneAsk
    && !mobileCompareActive
    && (listen.pending || listen.playing || audioChapterTransitioning || pausedTransportVisible)
  const desktopAudioBarActive = !showPhoneChrome && (listen.pending || listen.playing || pausedTransportVisible)
  // Desktop: from Play until 4 s into the voice, a faint ▶ beside each paragraph on screen offers another start
  // (Anders, 16 Nov 2026: the narration's load time is a chance to choose where to start).
  const [listenOffer, setListenOffer] = useState(false)
  useEffect(() => {
    if (showPhoneChrome) { setListenOffer(false); return }
    if (listen.pending) { setListenOffer(true); return }
    if (!listen.playing) { setListenOffer(false); return }
    const timer = window.setTimeout(() => setListenOffer(false), LISTEN_OFFER_MS)
    return () => window.clearTimeout(timer)
  }, [showPhoneChrome, listen.pending, listen.playing])
  // The dock rides over the leaf's foot, never over its text (labAudioDock).
  const desktopDockRef = useRef<HTMLElement | null>(null)
  useDesktopDockPlacement(desktopDockRef, desktopAudioBarActive && desktopPaging)
  const phoneTransportOpen = showPhoneChrome && audioBarActive
  transportOpenRef.current = phoneTransportOpen
  const lastPhoneTransportRef = useRef(phoneTransportOpen)
  // The page that was on screen as of the previous commit. A page turn can
  // close the paused transport in the same commit; the page turned to was
  // never seen under the old foot, so it is laid out afresh, not kept.
  const shownPageIndexRef = useRef(readingPageIndex)
  useLayoutEffect(() => {
    const previous = lastPhoneTransportRef.current
    const shownIndex = shownPageIndexRef.current
    lastPhoneTransportRef.current = phoneTransportOpen
    shownPageIndexRef.current = readingPageIndex
    if (previous === phoneTransportOpen) return
    const pages = readingPagesRef.current
    if (
      !measuredPaging || desktopPaging
      || nativeMeasuredContent !== readerParagraphs || pages.length === 0
      || comparePassageRef.current?.paragraphs === readerParagraphs
    ) {
      setPageFreeze(null)
      return
    }
    // Keep the page on screen, and every page before it, exactly as laid
    // out. The paginator lays out only what follows at the new foot, from
    // the word after the kept page — so a page reached in this same commit
    // still begins on the same word (Play never moves a word on screen:
    // scripts/check-inline-audio-loading.mjs).
    const current = Math.max(0, Math.min(readingPageIndexRef.current, pages.length - 1))
    const index = Math.min(current, Math.max(0, shownIndex))
    setPageFreeze({ content: readerParagraphs, layoutKey: layoutKeyFor(readerEditionKey), pages: pages.slice(0, index + 1), shell: settledShellHeightRef.current })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fires on the foot changing only; tracks the shown page every commit
  })
  // Phone Chat takes the page surface's place: the page and its paginator are
  // unmounted while Chat is open and lay the chapter out again on the way
  // back. A fresh layout is not the map the reader turned through (the visible
  // page check may have peeled those pages), so the saved page start can fall
  // inside an earlier page of it. Keep the page the reader left, and every
  // page before it, exactly as it was on screen; only what follows is laid
  // out afresh. Declared after the foot freeze so that it wins in the commit
  // Chat opens in.
  const phoneAskShownRef = useRef(phoneAsk)
  useLayoutEffect(() => {
    const wasOpen = phoneAskShownRef.current
    phoneAskShownRef.current = phoneAsk
    if (!phoneAsk || wasOpen) return
    const pages = readingPagesRef.current
    if (!measuredPaging || desktopPaging || nativeMeasuredContent !== readerParagraphs || pages.length === 0) return
    const current = Math.max(0, Math.min(readingPageIndexRef.current, pages.length - 1))
    setPageFreeze({ content: readerParagraphs, layoutKey: layoutKeyFor(readerEditionKey), pages: pages.slice(0, current + 1), shell: settledShellHeightRef.current })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fires on Chat opening only; reads the page map as it is then
  }, [phoneAsk])
  // Chat on screen: warm the companion's reading trail (read-only) so the
  // first question is not held back loading earlier chapters' opening lines.
  const askPaneShown = (!showPhoneChrome && desktopAskOpen && !desktopVoiceOpen) || phoneAsk
  const warmAskTrail = ask.warmTrail
  useEffect(() => {
    if (askPaneShown) warmAskTrail()
  }, [askPaneShown, warmAskTrail, book.bookId, book.chapterNumber, readerEditionKey])
  // A new chapter, edition or typography lays the whole chapter out afresh.
  const nativeLayoutKey = layoutKeyFor(readerEditionKey)
  useEffect(() => { setPageFreeze(null) }, [readerParagraphs, nativeLayoutKey])
  // There is no reading bar. Play is in the top bar and Chat, Talk and Compare
  // are in the menu; what the foot holds is the progress line, and the
  // transport for as long as audio plays. The space the bar took goes to the
  // page.
  const showPhoneBar = phoneBarPossible && audioBarActive
  // The paused phone player puts itself away from its grab handle or a swipe
  // down; while audio plays it stays.
  const phonePausedCloseAllowed = audioBarActive && !listen.playing && !listen.pending && listen.narration.status !== 'error' && !phoneAsk
  const closePausedTransport = useCallback(() => { setPausedTransportVisible(false); setSpeedPopoverOpen(false) }, [])
  const phoneBarSwipe = useSwipeDownClose<HTMLElement>(phonePausedCloseAllowed, reducedMotion, closePausedTransport)
  useEffect(() => {
    if (showPhoneChrome ? !audioBarActive : !desktopAudioBarActive) setSpeedPopoverOpen(false)
  }, [audioBarActive, desktopAudioBarActive, showPhoneChrome])
  // The chrome may hide while audio plays — the transport is what stays
  // on screen, at full opacity, so playback can always be seen and stopped.
  const phoneReaderControlsVisible = readerControlsVisible
    || phoneAsk
    || chrome === 'talking'
    || superMenuOpen
    || superSheet !== null
  const canPrevChapter = prevLabChapter(book.chapters, book.chapterNumber) != null
  const canNextChapter = nextLabChapter(book.chapters, book.chapterNumber) != null
  const currentOpeningTitle = book.bookTitle === LAB_COPY.bookTitle
    ? bibleBookOpeningTitle(book.chapters, book.chapterNumber)
    : null
  // Desktop spread, not in Compare: when a chapter ends on the left leaf, the
  // right leaf shows the next chapter's opening, cut exactly as that chapter
  // will paginate, instead of a blank page. Not where the next chapter opens a
  // new Bible book: that opens on the book's cover.
  const nextChapterNumber = nextLabChapter(book.chapters, book.chapterNumber)
  const nextChapterTitle = nextChapterNumber != null ? book.chapters.find(chapter => chapter.number === nextChapterNumber)?.title ?? null : null
  const nextOpensBibleBook = book.bookTitle === LAB_COPY.bookTitle && nextChapterNumber != null && bibleBookOpeningTitle(book.chapters, nextChapterNumber) != null
  const nextOpeningKey = nextOpeningCacheKey({
    desktopSpread, bookId: book.bookId || 'bible', readerEditionKey, shownEditionKey,
    nextChapterNumber, nextChapterTitle, nextOpensBibleBook, chaptersProvisional: book.chaptersProvisional,
  })
  // A facing leaf and the idle page map must use the destination's typesetting. Raw text
  // has no speaker blocks, verse lineation or paragraph structure and can overfill every
  // page after a chapter crossing. As in Scroll, request only the reading source.
  const nextLayoutText = async (chapterNumber: number) => {
    const bookId = book.bookId || 'bible'
    if (!privateBook && bookId !== 'bible') {
      const source = await loadLabBookSource({ bookId, primaryEditionKey: readerEditionKey, chapterNumber, readingFirst: true })
      return source.chapterNumber === chapterNumber ? source : null
    }
    const chapter = await loadChapterText({
      bookId, editionKey: readerEditionKey, chapterNumber,
      version: typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : undefined,
    })
    if (chapter?.paragraphs.length) registerLoadedChapter(readerEditionKey, chapter.paragraphs)
    return chapter
  }
  // Print (Anders, 27 Dec 2026): the t menu's row, Cmd+P / Ctrl+P, and the browser's own command. Always Scroll's layout,
  // whatever layout is on screen; loaded when asked for, or once the page has long settled (File, Print cannot wait).
  const printRunRef = useRef<typeof import('./print/printBookRun') | null>(null)
  const printSource = (run: typeof import('./print/printBookRun')) => {
    const bookId = book.bookId || 'bible', at = Math.max(0, book.chapters.findIndex(chapter => chapter.number === book.chapterNumber))
    // The Bible is a shelf of books: the whole book is the one that is open.
    const opens = (index: number) => bookId === 'bible' && bibleBookOpeningTitle(book.chapters, book.chapters[index].number) != null
    let first = bookId === 'bible' ? at : 0, last = bookId === 'bible' ? at + 1 : book.chapters.length
    if (bookId === 'bible' && book.chapters.length) { while (first > 0 && !opens(first)) first -= 1; while (last < book.chapters.length && !opens(last)) last += 1 }
    return run.bookPrintSource({
      bookId, title: nr ? nr.displayTitle(privateBook ? null : bookId, book.bookTitle) : book.bookTitle, editionKey: readerEditionKey, language: readerLanguage, plain: ownPdf, editions: allBookEditions,
      chapters: book.chapters.slice(first, last), open: { number: book.chapterNumber, title: book.chapterTitle, paragraphs: readerParagraphs },
      highlights: highlightsApi.allHighlights, conversations: ask.conversations,
      refine: nr && bookId !== 'bible' ? nr.refineCrossEditionRange : undefined,
      answerName: kind => kind in PHONE_CARD_NAMES ? phoneCardName(kind as PhoneCard['kind'], uiLang) : kind.charAt(0).toUpperCase() + kind.slice(1),
      load: nextLayoutText,
    })
  }
  const notebookPrint = printsFromMenu() ? undefined : () => { setTocOpen(false); setPrinting(true) }
  const printReady = !initialResolving && !book.chaptersProvisional && readerParagraphs.length > 0
  usePrintCommand(() => { if (printReady) { setSuperMenuOpen(false); setSuperSheet(null); setPrinting(true) } }, () => { const run = printRunRef.current; if (run && printReady) run.layOpenChapter(printSource(run)) })
  useEffect(() => {
    if (!printReady || printRunRef.current) return
    const later = window.setTimeout(() => { void import('./print/printBookRun').then(run => { printRunRef.current = run }, () => {}) }, 8000)
    return () => window.clearTimeout(later)
  }, [printReady])
  const [printRun, setPrintRun] = useState<typeof import('./print/printBookRun') | null>(null)
  useEffect(() => { if (printing) void import('./print/printBookRun').then(run => { printRunRef.current = run; setPrintRun(run) }, () => setPrinting(false)) }, [printing])
  const [nextOpeningFetched, setNextOpening] = useState<{ key: string; title: string; paragraphs: string[] } | null>(null)
  const [nextOpeningPageFetched, setNextOpeningPage] = useState<{ key: string; paragraphs: string[]; page: ChapterHearingPage; continuation: { paragraphIndex: number; wordIndex: number } | null } | null>(null)
  useEffect(() => {
    if (!nextOpeningKey || nextChapterNumber == null || !nextChapterTitle || nextOpeningFetched?.key === nextOpeningKey) return
    let live = true
    void nextLayoutText(nextChapterNumber).then(chapter => {
      if (!live || !chapter?.paragraphs.length) return
      // Use the same complete source as the destination paginator. A truncated
      // sample can mistake its last paragraph for the real chapter ending.
      setNextOpening({ key: nextOpeningKey, title: nextChapterTitle, paragraphs: chapter.paragraphs })
    }).catch(() => {})
    return () => { live = false }
  }, [nextOpeningKey])
  const applyNextOpeningPages = useCallback((pages: ChapterHearingPage[], content: string[], key: string) => {
    setNextOpeningPage(pages[0] ? { key, paragraphs: content, page: pages[0], continuation: pageAnchorOf(pages[1]) } : null)
  }, [])
  // The new reader lays the next chapter out ahead (speed pass, 10 Dec 2026): near a chapter's end, once the reader has
  // been still for a moment, a hidden paginator measures the next chapter as the reader will (same props, its own layout
  // key), and the paginators' shared map (LabNativePaginator sharedChapterMap; LabDesktopPaginator) hands that map to
  // the one that lays the chapter out after the crossing, so a crossing no longer waits on a whole-chapter layout. It
  // writes nothing and changes no state of the reader: its pages go only to that shared map.
  const aheadChapterNumber = nr && !book.chaptersProvisional && !initialResolving && !userBook ? nextChapterNumber : null
  // Not under a book opening behind ?opening=2 (useNrOpeningBusy.ts): the next chapter is laid out when it is over.
  const aheadWanted = aheadChapterNumber != null && !!nextChapterTitle && readingPages.length > 0 && !nrOpeningBusy && !readerLoadError
    // Any page, once it has settled (the timers below wait for stillness): the next chapter is laid out in idle time, not
    // only near the end, so a chapter change is instant (Anders, 17 Dec 2026, D14). Never before this chapter's own whole
    // map is in: a hidden paginator measuring beside the live one kept the reader from ever becoming ready (WebKit, a
    // reload a few pages into a chapter on the phone layout; check-new-reader-narrow-window W5). Near the end, as
    // before D14, the whole map is always in.
    && (!measuredPaging || (nativeMeasuredContent === readerParagraphs && (!desktopPaging || desktopMeasuredKey === desktopLayoutKey)))
  const aheadKey = aheadWanted ? `${book.bookId || 'bible'}:${readerEditionKey}:${aheadChapterNumber}` : null
  const [ahead, setAhead] = useState<{ key: string; title: string; paragraphs: string[] } | null>(null)
  useEffect(() => {
    if (!aheadKey || ahead?.key === aheadKey) return
    let live = true
    // After the reader has been still for a moment: the measurement's slices never meet a page turn in progress.
    const timer = window.setTimeout(() => {
      void nextLayoutText(aheadChapterNumber!).then(chapter => {
        if (!live || !chapter?.paragraphs.length) return
        setAhead({ key: aheadKey, title: nextChapterTitle!, paragraphs: chapter.paragraphs })
      }).catch(() => {})
    }, showPhoneChrome && readingPageIndex >= readingPages.length - 2 ? 300 : 1200)
    return () => { live = false; window.clearTimeout(timer) }
  }, [aheadKey, readingPageIndex, showPhoneChrome, readingPages.length])
  // Measured only while the reader rests on a page: a turn unmounts the measurement at once (it never competes with
  // the turn), and it starts again from the beginning once the reader has been still for a moment.
  const [aheadResting, setAheadResting] = useState(false)
  useEffect(() => {
    setAheadResting(false)
    if (!aheadKey) return
    const nearPhoneEnd = showPhoneChrome && readingPageIndex >= readingPages.length - 2
    const timer = window.setTimeout(() => setAheadResting(true), nearPhoneEnd ? 700 : 1500)
    return () => window.clearTimeout(timer)
  }, [aheadKey, readingPageIndex, showPhoneChrome, readingPages.length])
  const aheadText = ahead && ahead.key === aheadKey ? ahead : null
  // The chapter before, laid out the same way while a phone reader rests on a chapter's first page: its last page is what
  // a swipe back uncovers (NrPageSlide `neighbour`; Anders, 24 Dec 2026). A chapter just read on from is kept as it was
  // painted (nrEndings, written where the page is laid out), so folding back into it needs no wait.
  const nrEndings = useRef(new Map<number, { key: string; title: string; paragraphs: string[]; page: ChapterHearingPage; total: number }>())
  const nrEndingKey = (chapterNumber: number) => `${book.bookId || 'bible'}:${layoutKeyFor(readerEditionKey, chapterNumber)}:${window.innerWidth}x${window.innerHeight}`
  const behindNumber = nr && showPhoneChrome && measuredPaging && !desktopPaging && !userBook && !book.chaptersProvisional && !initialResolving
    && readingPageIndex === 0 && readingPages.length > 0 && nativeMeasuredContent === readerParagraphs && !nrOpeningBusy
    ? prevLabChapter(book.chapters, book.chapterNumber) : null
  const behindEnding = behindNumber != null ? nrEndings.current.get(behindNumber) : undefined
  const behindKey = behindNumber != null ? nrEndingKey(behindNumber) : null
  const behindKnown = !!behindKey && behindEnding?.key === behindKey
  const [behind, setBehind] = useState<{ key: string; number: number; title: string; paragraphs: string[] } | null>(null)
  const [, setBehindLaidOut] = useState<string | null>(null)
  useEffect(() => {
    if (!behindKey || behindNumber == null || behindKnown) { setBehind(null); return }
    let live = true
    const title = book.chapters.find(chapter => chapter.number === behindNumber)?.title
    const timer = window.setTimeout(() => {
      void nextLayoutText(behindNumber).then(chapter => {
        if (live && title && chapter?.paragraphs.length) setBehind({ key: behindKey, number: behindNumber, title, paragraphs: chapter.paragraphs })
      }).catch(() => {})
    }, 400)
    return () => { live = false; window.clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [behindKey, behindNumber, behindKnown])
  const behindCurrent = behind && behind.key === behindKey && !behindKnown ? behind : null
  const keepBehindPages = useCallback((pages: ChapterHearingPage[], content?: string[], partial?: boolean) => {
    if (!behindCurrent || partial || !pages.length || content !== behindCurrent.paragraphs) return
    const { number, key, title, paragraphs } = behindCurrent
    nrEndings.current.set(number, { key, title, paragraphs, page: pages[pages.length - 1], total: pages.length })
    setBehindLaidOut(key)
  }, [behindCurrent])
  // One hidden layout at a time: the chapter before first, as only this page can fold back into it.
  const aheadCurrent = aheadResting && !behindCurrent ? aheadText : null
  const ignoreAheadPages = useCallback(() => {}, [])
  // The next chapter's first page, for a picture of it under a fold (NrPageSlide `neighbour`).
  const nrAheadFirst = useRef<{ paragraphs: string[]; page: ChapterHearingPage } | null>(null)
  const keepAheadPages = useCallback((pages: ChapterHearingPage[], content?: string[], partial?: boolean) => {
    if (content && pages[0] && !partial) nrAheadFirst.current = { paragraphs: content, page: pages[0] }
  }, [])
  const goNextRef = useRef<() => void>(() => {})
  // The new reader's two ends of the book (slice S6): back from chapter 1's first page into the introduction, and on
  // past the last page to The End. Each returns whether it acted; both stay null with the switch off.
  const nrTurnBackRef = useRef<(() => boolean) | null>(null)
  /** The phone: back from a biblical book's chapter 1 first page shows the book's title page, a page of its own (16 Dec 2026). */
  const nrHalfBackRef = useRef<(() => boolean) | null>(null)
  const nrTurnPastEndRef = useRef<(() => boolean) | null>(null)
  const nrTurnEndRef = useRef<(on: boolean) => void>(() => {})
  const nrEndBackRef = useRef<(() => void) | null>(null)
  const [carriedEnding, setCarriedEnding] = useState<{
    bookId: string; editionKey: string; targetChapter: number; layoutKey: string; width: number; height: number;
    title: string; chapterNumber: number; paragraphs: string[]; page: ChapterHearingPage; previousAnchor: {paragraphIndex:number;wordIndex:number} | null;
    folio: number; chapterEnd: ReactNode; onPrimer?: () => void;
  } | null>(null)
  const carriedEndingCurrent = desktopSpread && carriedEnding?.bookId === (book.bookId || 'bible')
    && carriedEnding.editionKey === readerEditionKey && carriedEnding.targetChapter === book.chapterNumber
    && carriedEnding.layoutKey === `${readerLayoutKey}:${fullscreen}` && carriedEnding.width === window.innerWidth && carriedEnding.height === window.innerHeight
    ? carriedEnding : null
  // The new reader opens chapter 1 of a book on the right-hand page, its left page blank (DESIGN-RULES.md 5.3;
  // NEW-BEHAVIOUR.md N-03): treated as production treats a carried ending, which also puts the chapter's opening on
  // the right. Every later chapter keeps production's rule.
  // S7b (N-60, F342): the part a library book's chapter belongs to; its first chapter opens on the right-hand page, the
  // part's title on the left-hand page facing it, as chapter 1 does with its blank page.
  const nrPartHere = nr && !privateBook && (book.bookId || 'bible') !== 'bible' && !book.chaptersProvisional
    ? nr.partOf(book.sections, book.chapterNumber) : null
  const nrOpensPart = !!nr && !!nrPartHere && nr.opensPart(nrPartHere, book.chapterNumber)
  // N-58 (F290): the biblical book this chapter belongs to; its chapter 1 opens facing the book's half-title, unless the
  // half-title already faced the end of the book before it.
  const nrBibleBook = nr && !privateBook && (book.bookId || 'bible') === 'bible' && !book.chaptersProvisional
    ? nr.bibleBookOf(book.sections, book.chapterNumber) : null
  const nrOpensBibleBook = !!nr && nr.opensBibleBook(nrBibleBook, book.chapterNumber) && nrHalfTitleRef.current.faced !== book.chapterNumber
  const nrChapterOneOnRight = !!nr && desktopSpread && !desktopCompareActive && !carriedEndingCurrent && readingPageIndex === 0
    && book.chapters.length > 0 && (book.chapterNumber === book.chapters[0].number || nrOpensPart || nrOpensBibleBook) && !book.chaptersProvisional
  spreadMeasuredRef.current = desktopMeasuredKey === desktopLayoutKey && nativeMeasuredContent === readerParagraphs
  spreadOpensAloneRef.current = !!nr && desktopSpread && book.chapters.length > 0 && (book.chapterNumber === book.chapters[0].number || nrOpensPart || nrOpensBibleBook)
  const openingOnRight = Boolean(carriedEndingCurrent && readingPageIndex === 0) || nrChapterOneOnRight
  // The same two conditions on any page of the chapter: its first page is drawn alone on the right, so the spreads
  // after it begin on page 1 (the voice's jumps keep that pairing).
  spreadPairingRef.current = {
    spread: desktopSpread,
    firstPageOnRight: Boolean(carriedEndingCurrent) || (!!nr && desktopSpread && !desktopCompareActive
      && book.chapters.length > 0 && book.chapterNumber === book.chapters[0].number && !book.chaptersProvisional),
  }
  // The new reader: the chapter read on into from a facing opening (its first page stood on the right-hand page of
  // the spread before): its spreads begin at the page after the opening (goPrev's firstAfterOpening).
  const nrConsumed = consumedOpeningRef.current
  const nrFacingFirstLeft = nr && desktopSpread && nrConsumed?.bookId === (book.bookId || 'bible') && nrConsumed.editionKey === readerEditionKey
    && nrConsumed.chapterNumber === book.chapterNumber && readingPages.length > 0
    ? pageIndexForPlace(readingPages, nrConsumed.anchor.paragraphIndex, nrConsumed.anchor.wordIndex) : null
  // Which side the chapter's first page stands on, for this visit (read-through bugs 6 and 7). It is taken from the first
  // settled spread of the chapter: its first page alone on the right (chapter 1, a carried ending), or the pairing the
  // chapter opened in (at its start, at its last page, or at a saved place, whose page production shows on the left).
  // From then on every new map keeps that pairing (a layout, type or edition change, a jump), and the folios follow it:
  // a left-hand page even, a right-hand page odd. Showing the chapter's first page on the left puts it there again.
  const nrSides = nrPageZeroSideRef.current
  if (nrSides.book !== (book.bookId || 'bible')) { nrSides.book = book.bookId || 'bible'; nrSides.right.clear() }
  const nrSpreadSettled = !!nr && desktopSpread && !desktopCompareActive && !initialResolving && !nrLoadingChapter && settleIndex === null
    && readingPages.length > 0 && desktopMeasuredKey === desktopLayoutKey && nativeMeasuredContent === readerParagraphs && !book.chaptersProvisional
  // Not while a landing on the chapter's last page is still to be made (a retreat): the landing sets the pairing.
  const nrPairingDecided = nrSpreadSettled && !openAtEnd && chapterLandingRef.current !== 'end'
  if (nrPairingDecided) {
    // Kept as "the left-hand pages are the odd page indexes": the same as "the first page stands on the right", and for a
    // facing opening's chapter the parity of the page its spreads begin at.
    if (nrFacingFirstLeft != null) nrSides.right.set(book.chapterNumber, nrFacingFirstLeft % 2 === 1)
    else if (openingOnRight) nrSides.right.set(book.chapterNumber, true)
    else if (readingPageIndex === 0 || !nrSides.right.has(book.chapterNumber)) nrSides.right.set(book.chapterNumber, readingPageIndex % 2 === 1)
  }
  const nrPageZeroOnRight = nrSides.right.get(book.chapterNumber)
    ?? (!!carriedEndingCurrent || (book.chapters.length > 0 && !book.chaptersProvisional && (book.chapterNumber === book.chapters[0].number || nrOpensPart || nrOpensBibleBook)))
  // The chapter's first page stands on a right-hand page (a facing opening's chapter too: its opening stood there), and
  // the first page index that stands on a left-hand page (newReader/core/folios.ts nrSpreadLeftIndex).
  const nrChapterFirstOnRight = !!nr && desktopSpread && !desktopCompareActive && (nrFacingFirstLeft != null || nrPageZeroOnRight)
  const nrSpreadFirstLeft = nrFacingFirstLeft ?? (nrChapterFirstOnRight ? 1 : 0)
  // Landing on a chapter's last page keeps a pairing already seen this visit; a chapter not seen yet lands as production
  // lands it (its last page on the left), and that pairing is the chapter's from then on.
  nrSpreadFirstLeftRef.current = nr && desktopSpread && !desktopCompareActive && (nrFacingFirstLeft != null || nrSides.right.has(book.chapterNumber)) ? nrSpreadFirstLeft : null
  // The paragraphs on the page (or spread) in view, for an added book's Modern
  // English edition still being written (labModernEdition.ts).
  const modernSpreadPage = desktopSpread && !openingOnRight ? readingPages[readingPageIndex + 1] : undefined
  // Before paint: a page turned onto unwritten paragraphs is covered in the same frame, never shown first.
  useLayoutEffect(() => {
    if (!modernEnabled) return
    const pages = [readingPage, modernSpreadPage].filter((page): page is ChapterHearingPage => !!page)
    const indexes = pages.flatMap(page => [page.paragraphIndex, ...(page.segments ?? []).map(segment => segment.paragraphIndex)])
    const place = placeRef.current.paragraphIndex
    const next = indexes.length ? { first: Math.min(...indexes), last: Math.max(...indexes) } : { first: place, last: place }
    setModernVisible(prev => prev && prev.first === next.first && prev.last === next.last ? prev : next)
  }, [modernEnabled, readingPage, modernSpreadPage])
  const nextOpeningLayoutKey = `${desktopLayoutKey}:next:${nextOpeningKey ?? ''}`
  // The chapters laid out for this spread (see nrSpreadBeside below). The 3D book keeps more of them, further ahead.
  const nrFar = book3dOn() && !!nr && desktopSpread && !desktopCompareActive
  const nrSpreadMaps = useRef(new Map<number, ChapterPages & { key: string }>())
  const nrSpreadMapKey = (chapterNumber: number) => `${layoutKeyFor(readerEditionKey, chapterNumber)}:${desktopCompareActive}:${book.bookId}${nrPane ? `:nr-${nrPane}` : ''}|${fullscreen}|${window.innerWidth}x${window.innerHeight}`
  const [, setNrSpreadMapped] = useState('')
  const keepSpreadMap = (chapterNumber: number, title: string, paragraphs: string[], pages: ChapterHearingPage[], endInFooter?: boolean) => {
    if (!pages.length) return
    const maps = nrSpreadMaps.current
    maps.delete(chapterNumber)
    maps.set(chapterNumber, { key: nrSpreadMapKey(chapterNumber), title, paragraphs, pages, endInFooter })
    for (const number of maps.keys()) { if (maps.size <= (nrFar ? 24 : 6)) break; maps.delete(number) }
  }
  const nrSpreadMap = (chapterNumber: number) => {
    const map = nrSpreadMaps.current.get(chapterNumber)
    return map?.key === nrSpreadMapKey(chapterNumber) ? map : null
  }
  // The 3D book turns onto pages that are there: a next chapter already laid out for this spread gives its opening at once.
  // Fetched and laid out only after the turn, the page beside a chapter's end lay blank for a third of a second.
  const nrOpeningMapped = nrFar && nextOpeningKey && nextChapterNumber != null && nextChapterTitle ? nrSpreadMap(nextChapterNumber) : null
  const nextOpening = useMemo(() => nrOpeningMapped ? { key: nextOpeningKey!, title: nextChapterTitle!, paragraphs: nrOpeningMapped.paragraphs } : nextOpeningFetched,
    [nrOpeningMapped, nextOpeningKey, nextChapterTitle, nextOpeningFetched])
  const nextOpeningPage = useMemo(() => nrOpeningMapped ? { key: nextOpeningLayoutKey, paragraphs: nrOpeningMapped.paragraphs, page: nrOpeningMapped.pages[0], continuation: pageAnchorOf(nrOpeningMapped.pages[1]) } : nextOpeningPageFetched,
    [nrOpeningMapped, nextOpeningLayoutKey, nextOpeningPageFetched])
  const nextOpeningCurrent = nextOpening && nextOpening.key === nextOpeningKey ? nextOpening : null
  // N-58 (F290): the book ends on a left-hand page and the next chapter opens the next biblical book: its half-title
  // is the facing right-hand page (production leaves that page blank).
  const nrHalfTitleNext = nr && desktopSpread && !desktopCompareActive && nextOpensBibleBook && !openingOnRight
    && readingPages.length > 0 && readingPageIndex === readingPages.length - 1 && nextChapterNumber != null && !book.chaptersProvisional
    ? nr.bibleBookOf(book.sections, nextChapterNumber) : null
  const nrHalfTitleFacingRef = useRef(false)
  nrHalfTitleFacingRef.current = !!nrHalfTitleNext
  useEffect(() => {
    // Any other chapter clears the hand-over: a later visit to the book's chapter 1 opens facing its half-title again.
    if (nrHalfTitleRef.current.faced != null && nrHalfTitleRef.current.faced !== book.chapterNumber) nrHalfTitleRef.current.faced = null
  }, [book.chapterNumber])
  const nextChapterOpening = nextOpeningCurrent && nextOpeningPage?.key === nextOpeningLayoutKey && nextOpeningPage.paragraphs === nextOpeningCurrent.paragraphs
    && !openingOnRight && readingPages.length > 0 && readingPageIndex >= readingPages.length - 1
    && (nextOpeningPage.continuation || nextLabChapter(book.chapters, nextChapterNumber!) != null)
    ? { title: nextOpeningCurrent.title, chapterNumber: nextChapterNumber!, paragraphs: nextOpeningCurrent.paragraphs, page: nextOpeningPage.page }
    : undefined
  // The 3D book: this spread's right-hand page is the next chapter's opening, and it is not there yet.
  const nrFacingLate = useRef(false)
  nrFacingLate.current = nrFar && !!nextOpeningKey && !nextChapterOpening && !openingOnRight && readingPages.length > 0 && readingPageIndex >= readingPages.length - 1
  // A page of the spread pulled over by hand (Anders, 27 Dec 2026; newReader/core/leafPull.ts) shows the next page's real
  // words under it before anything turns. The spread a turn would land on is worked out from the chapters laid out for this
  // spread (spreadBeside.ts), kept here as they are measured; one it still needs is laid out once the reader has been still
  // for a moment, as the next chapter is. Read only: no place, page or chapter of the reader's is touched.
  const nrOpensBibleBookAt = (chapterNumber: number) => book.bookTitle === LAB_COPY.bookTitle && bibleBookOpeningTitle(book.chapters, chapterNumber) != null
  const nrPartOpenedBy = (chapterNumber: number) => {
    const part = nr && !privateBook && (book.bookId || 'bible') !== 'bible' ? nr.partOf(book.sections, chapterNumber) : null
    return part && nr!.opensPart(part, chapterNumber) ? part : null
  }
  if (nrSpreadSettled) keepSpreadMap(book.chapterNumber, book.chapterTitle, readerParagraphs, readingPages, desktopEndInFooter)
  const spreadCrossingLayout = `${book.bookId || 'bible'}:${readerEditionKey}:${readerLayoutKey}:${fullscreen}:${typeof window === 'undefined' ? '' : `${window.innerWidth}x${window.innerHeight}`}`
  const nrSpreadBeside = (direction: 1 | -1): SpreadBeside => !nr || !nrPairingDecided ? { kind: 'none' } : nr.spreadBeside(direction, {
    chapter: book.chapterNumber, index: readingPageIndex, alone: openingOnRight, first: nrFacingFirstLeft ?? 0, faced: nrHalfTitleRef.current.faced === book.chapterNumber,
    carried: carriedEndingCurrent ? { chapter: carriedEndingCurrent.chapterNumber, from: carriedEndingCurrent.previousAnchor } : null,
    facing: nextChapterOpening ? { kind: 'opening', next: nextOpeningPage?.continuation ?? null } : nrHalfTitleNext ? { kind: 'half-title' } : null,
    crossing: crossingBack(spreadCrossings.get(book.chapterNumber), spreadCrossingLayout, readingPages, readingPageIndex),
  }, {
    before: chapter => prevLabChapter(book.chapters, chapter) ?? null,
    after: chapter => nextLabChapter(book.chapters, chapter) ?? null,
    pages: nrSpreadMap,
    opening: chapter => {
      const map = nrSpreadMap(chapter)
      if (map) return { next: pageAnchorOf(map.pages[1]) }
      return chapter === nextChapterNumber && nextOpeningCurrent && nextOpeningPage?.key === nextOpeningLayoutKey && nextOpeningPage.paragraphs === nextOpeningCurrent.paragraphs
        ? { next: nextOpeningPage.continuation } : null
    },
    opensAlone: chapter => chapter === book.chapters[0]?.number || !!nrPartOpenedBy(chapter) || nrOpensBibleBookAt(chapter),
    opensHalfTitle: nrOpensBibleBookAt,
    firstOnRight: chapter => nrSides.right.get(chapter),
  })
  const nrLayable = nrPairingDecided && !nrOpeningBusy && !nrSingle && !readerLoadError && !!nr
  const nrLayNext = !nrLayable || !nr?.pullsPages() ? null : ([1, -1] as const).map(nrSpreadBeside)
    .find((beside): beside is Extract<SpreadBeside, { kind: 'wait' }> => beside.kind === 'wait' && !nrSpreadMap(beside.chapter))?.chapter ?? null
  /** The 3D book: the first chapter not laid out within the next pages, or the last few. A psalm is a page: turned quickly, several chapters go by. */
  const nrLayFar = (() => {
    if (!nrFar || !nrLayable || book.chaptersProvisional || !nrSpreadMap(book.chapterNumber)) return null
    for (const [step, far] of [[nextLabChapter, 24], [prevLabChapter, 6]] as const) {
      let has = step === nextLabChapter ? readingPages.length - readingPageIndex : readingPageIndex
      for (let at = step(book.chapters, book.chapterNumber); at != null && has < far; at = step(book.chapters, at)) {
        const map = nrSpreadMap(at)
        if (!map) return { number: at, soon: has < 12 }
        has += map.pages.length
      }
    }
    return null
  })()
  const nrLayNumber = nrLayNext ?? nrLayFar?.number ?? null
  const nrLayKey = nrLayNumber != null ? nrSpreadMapKey(nrLayNumber) : null
  const [nrLay, setNrLay] = useState<{ key: string; number: number; title: string; paragraphs: string[] } | null>(null)
  useEffect(() => {
    if (!nrLayKey || nrLayNumber == null || nrLay?.key === nrLayKey) return
    let live = true
    const title = book.chapters.find(chapter => chapter.number === nrLayNumber)?.title
    const timer = window.setTimeout(() => {
      void nextLayoutText(nrLayNumber).then(chapter => {
        if (live && title && chapter?.paragraphs.length) setNrLay({ key: nrLayKey, number: nrLayNumber, title, paragraphs: chapter.paragraphs })
      }).catch(() => {})
    }, !nrFar ? 400 : nrLayNext != null || nrLayFar?.soon ? 30 : 500)
    return () => { live = false; window.clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrLayKey, readingPageIndex])
  const nrLaying = nrLay && nrLay.key === nrLayKey ? nrLay : null
  // Turning back into the chapter before (owner, 11 Dec 2026: "turning back to a chapter-opening page shows a blank
  // page for ~1 s"): the chapter turned back from is the next chapter there, and when that chapter ends on a left-hand
  // page its opening faces it on the right. That opening used to be fetched and laid out again only after the turn
  // arrived, so the right-hand page stood empty for about a second. The chapter being left is already laid out, by the
  // same rules the next-opening paginator uses: its first page and the page after it are handed over before the turn,
  // under the keys the chapter before will look them up by. The paginator still measures it there and keeps the same
  // page; with the switch off nothing is handed over.
  const nrRetreatOpeningRef = useRef<(previous: number, over?: number) => void>(() => {})
  nrRetreatOpeningRef.current = (previous, over = book.chapterNumber) => {
    if (!nr || !desktopSpread || desktopCompareActive || book.chaptersProvisional || (over === book.chapterNumber && openingOnRight)) return
    // A one-page chapter passed over on the way back faces that chapter's end.
    const passed = over === book.chapterNumber ? null : nrSpreadMap(over), pagesNow = passed?.pages ?? readingPagesRef.current
    if ((over !== book.chapterNumber && !passed) || !pagesNow.length || nativeMeasuredContent !== readerParagraphs || desktopMeasuredKey !== desktopLayoutKey) return
    const bookId = book.bookId || 'bible'
    const title = book.chapters.find(chapter => chapter.number === over)?.title ?? null
    const key = nextOpeningCacheKey({
      desktopSpread, bookId, readerEditionKey, shownEditionKey, nextChapterNumber: over, nextChapterTitle: title,
      nextOpensBibleBook: book.bookTitle === LAB_COPY.bookTitle && bibleBookOpeningTitle(book.chapters, over) != null,
      chaptersProvisional: book.chaptersProvisional,
    })
    if (!key || !title) return
    const layoutKey = `${layoutKeyFor(readerEditionKey, previous)}:${desktopCompareActive}:${book.bookId}${nrPane ? `:nr-${nrPane}` : ''}:next:${key}`
    const paragraphs = passed?.paragraphs ?? readerParagraphs
    setNextOpening({ key, title, paragraphs })
    setNextOpeningPage({ key: layoutKey, paragraphs, page: pagesNow[0], continuation: pageAnchorOf(pagesNow[1]) })
  }
  const showReaderRail = !frontispieceVisible && (!fullscreen || (!!nr && desktopSpread)) && (desktopPaging || labShowReaderRail({
    // The new reader's chat is a bottom card over the page; the line under the page stays (rule 5.8; F188).
    phoneAsk: nr ? false : phoneAsk,
    phoneChrome: showPhoneChrome,
    pageCount: Math.max(readingPages.length, draftPages.length, workingPagesRef.current.length),
    playing: listen.playing,
    canPrevChapter,
    canNextChapter,
  }))
  const markedIndexes = useMemo(() => new Set(marks.map(mark => mark.paragraphIndex)), [marks])
  // The new reader's spread: on a chapter's last spread "% of chapter" counts its right-hand page too, so it reads 100 %
  // whichever page the chapter ends on (read-through bug 8: 95 %, 78 %, 59 % on a chapter ending on the right page).
  // Every other spread keeps production's figure, the left-hand page's.
  const nrRightPageTail = nr && desktopSpread && !openingOnRight && readingPageIndex + 1 === readingPages.length - 1
    ? chapterPageTail(readingPages[readingPageIndex + 1]) : null
  const shownTail = nrRightPageTail ?? readingTail
  const rawChapterProgress = labChapterProgress({
    paragraphs: readerParagraphs,
    pages: readingPages,
    pageIndex: readingPageIndex,
    paragraphIndex: showHearing && listen.follow.kind === 'word' ? listen.follow.paragraphIndex : shownTail?.paragraphIndex,
    wordIndex: showHearing && listen.follow.kind === 'word' ? listen.follow.wordIndex : shownTail?.to,
  })
  // The new reader's figure is the share read before the visible page (labChapterPageStartPercent): page 1 reads 0 %.
  // Narration following a word keeps its own (the word it is on).
  const nrPageStartPercent = nr && !(showHearing && listen.follow.kind === 'word') && readingPages.length > 0
    ? labChapterPageStartPercent({ paragraphs: readerParagraphs, pages: readingPages, pageIndex: readingPageIndex,
      reachesEnd: nrRightPageTail != null || readingPageIndex >= readingPages.length - 1 })
    : null
  const chapterProgress = clampedChapterProgress(nrPageStartPercent == null ? rawChapterProgress : { ...rawChapterProgress, percent: nrPageStartPercent })
  askPageRef.current = { pageNumber: chapterProgress.currentPage, totalPages: chapterProgress.totalPages }
  // Talk on the lock screen: the book's cover and title while a call is open,
  // then back to the chapter details narration shows.
  useEffect(() => {
    if (!callOpen) return
    const session = readerMediaSession()
    if (!session) return
    const title = book.bookTitle || 'Tinct'
    // A reader's own book has no cover: its id never goes into an artwork URL.
    const artwork = privateBook ? [] : [{ src: new URL(coverArtSrc(book.bookId || 'bible'), window.location.href).href, sizes: '540x810', type: 'image/webp' }]
    try {
      session.metadata = readerMediaMetadata({ title: `Talking about ${title}`, artist: 'Tinct', album: title, artwork })
      session.playbackState = 'playing'
    } catch { /* unsupported */ }
    return () => {
      try {
        session.metadata = readerMediaMetadata({ title: book.chapterTitle || title, artist: `${title} · ${LAB_COPY.aiNarration}`, album: title, artwork })
        session.playbackState = 'paused'
      } catch { /* unsupported */ }
    }
  }, [callOpen, book.bookId, book.bookTitle, book.chapterTitle, privateBook])
  // Durable reading memory: a read-only observer of the rendered tuple. It
  // records sessions for the library recap and never touches position logic.
  const freshHoldsBook = freshStartHeld && (book.bookId || 'bible') === readerHandoff?.bookId
  useLabReadingMemory({
    bookId: book.bookId || 'bible',
    editionKey: readerEditionKey,
    chapterNumber: book.chapterNumber,
    chapterLabel: book.chapterTitle,
    paragraphs: readerParagraphs,
    pageIndex: readingPageIndex,
    pages: readingPages,
    pagesSettled: measuredPaging ? nativePagesRevision > 0 : settleIndex === null,
    // A user book is not recorded in the reading memory (it syncs to the account).
    // Nor a book opened as new (startFresh) before the reader reads in it: an opening alone is not reading again.
    ready: !privateBook && !nrHoldsPlace && !frontispieceVisible && !positionWritesSuspended && !readerLoadError && readerParagraphs.length > 0 && !tocOpen && !freshHoldsBook,
    pageTurnDirection: pageTurn?.direction ?? null,
    finishedChapters,
  })
  useRecapPreparation({
    playing: listen.playing,
    userId: authUser?.id ?? null,
    ready: !privateBook && !nrHoldsPlace && !frontispieceVisible && !positionWritesSuspended && !readerLoadError && readerParagraphs.length > 0 && initialPositionResolved && !freshHoldsBook,
    request: {
      bookId: book.bookId || 'bible', editionKey: readerEditionKey,
      chapterNumber: book.chapterNumber, paragraphIndex: Math.max(0, placeRef.current.paragraphIndex),
      completed: finishedChapters.has(book.chapterNumber),
    },
    readToken: readSupabaseAccessToken,
  })
  // Picker rows: the position record's finished signal cross-checked with
  // reading memory (a `completed` session marks Finished even if the flag was
  // missed; any session or pin marks In progress; a chat in a chapter with no
  // surviving reading record marks Visited). Read when the picker opens.
  const pickerStatuses = useMemo(() => {
    if (!tocOpen) return new Map()
    return labChapterStatuses({
      bookId: book.bookId || 'bible',
      chapterNumbers: book.chapters.map(chapter => chapter.number),
      finished: finishedChapters,
      memory: readDeviceReadingMemory(),
      position: readPositionState(),
      viewer: authUser?.id ?? null,
      conversations: sharedReader && userBook ? ownCardController?.read() ?? [] : readLabBookChat(book.bookId || 'bible'),
    })
  }, [authUser?.id, book.bookId, book.chapters, finishedChapters, readPositionState, tocOpen, sharedReader, userBook, ownCardController])
  const footProgress = labFootProgress({
    chapterNumber: book.chapterNumber,
    chapterLabel: book.chapterLabel,
    currentPage: chapterProgress.currentPage,
    totalPages: chapterProgress.totalPages,
    percent: chapterProgress.percent,
    chapterCount: book.chapters.length,
    metric: prefs.progressDisplay.metric,
    scope: prefs.progressDisplay.scope,
  })
  const barReturnsFromConversation = phoneAsk || chrome === 'talking'
  const barPrimaryLabel = mobileCompareActive
    ? LAB_COPY.read
    : barReturnsFromConversation
      ? (returnTo === 'hearing' ? LAB_COPY.play : LAB_COPY.read)
      : (listen.playing ? LAB_COPY.pause : LAB_COPY.play)
  lockPaginationRef.current = showHearing && listen.playing && !browseWhileListening
  // Only pages before the last two are full: the last is short by nature, and
  // reserving the chapter actions can split it, leaving a short page before it
  // too. To the Lighthouse opened on The Window 2 (two paragraphs) measured
  // that 34-word page and read 2,029 pages instead of about 960.
  // Nor is the first: it carries the chapter's title. Constructor Theory's first chapter (its
  // abstract, three pages) measured its title page and set the book at 192 pages, then 177 a page
  // later (Anders, 16 Oct 2026).
  const fullPageWordCounts = readingPages
    .slice(1, Math.max(1, readingPages.length - 2))
    .map(page => chapterPageSegments(page).reduce((total, segment) => total + Math.max(0, segment.to - segment.from), 0))
    .filter(count => count > 0)
    .sort((a, b) => a - b)
  // Words per page belongs to the layout, not to the chapter in front of the
  // reader. Chapters differ in word length by a few percent, and re-scaling the
  // whole book's page count on every chapter change made the number walk
  // backwards on a page turn. So the first chapter measured in a layout sets
  // the figure and every later chapter reuses it, until the type size or the
  // window changes and it is measured afresh. (A one-page Psalm has no full
  // page of its own to measure, which is the other reason not to ask it.)
  // Only a chapter of prose measures it (proseChapter): a printed contents or a list of dates
  // holds a few words a page.
  // A head-first map's pages after its first are stand-ins: words per page waits for the full map.
  const headFirstOnScreen = measuredPaging && nativeHeadContent === readerParagraphs && nativeMeasuredContent !== readerParagraphs
  const phoneMedian = fullPageWordCounts.length > 0 && proseChapter(book.paragraphs) && !headFirstOnScreen ? fullPageWordCounts[Math.floor(fullPageWordCounts.length / 2)] : 0
  const capacityKey = `${readerLayoutKey}|${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : ''}`
  const nrLeafMemoKey = nr && desktopPaging && desktopLeafCapacity !== null ? `${book.bookId}|${capacityKey}|${desktopLeafCapacity.leafHeight}` : null
  if (nrLeafMemoKey !== null && !nrLeafCapacityMemoRef.current.has(nrLeafMemoKey)) nrLeafCapacityMemoRef.current.set(nrLeafMemoKey, desktopLeafCapacity!.wordsPerPage)
  const freshCapacity: { wordsPerPage: number; leafHeight: number } | null = desktopPaging && desktopLeafCapacity !== null
    ? (nrLeafMemoKey !== null ? { wordsPerPage: nrLeafCapacityMemoRef.current.get(nrLeafMemoKey)!, leafHeight: desktopLeafCapacity.leafHeight } : desktopLeafCapacity)
    : phoneMedian >= MIN_WORDS_PER_PAGE
      ? { wordsPerPage: phoneMedian, leafHeight: 0 }
      : null
  const held = wordsPerPageRef.current
  if (freshCapacity !== null && (held === null || held.leafHeight !== freshCapacity.leafHeight || (held.stored && !desktopPaging))) {
    // A figure kept from an earlier visit in this layout, once shown, stays for this visit: the
    // page count never moves under the reader. The new measurement is kept for the next visit.
    // (Constructor Theory read "2 / 266 of book", then "3 / 161" a chapter later: 16 Oct 2026.)
    if (!desktopPaging && storedCapacityRef.current !== `${capacityKey}=${freshCapacity.wordsPerPage}`) {
      storedCapacityRef.current = `${capacityKey}=${freshCapacity.wordsPerPage}`
      storeWordsPerPage(capacityKey, freshCapacity.wordsPerPage)
    }
    if (!held?.stored || desktopPaging) wordsPerPageRef.current = freshCapacity
  }
  if (wordsPerPageRef.current === null && freshCapacity === null && !desktopPaging) {
    const stored = readStoredWordsPerPage(capacityKey)
    if (stored !== null) wordsPerPageRef.current = { wordsPerPage: stored, leafHeight: 0, stored: true }
  }
  const phoneWordsPerPage = wordsPerPageRef.current?.wordsPerPage
    ?? freshCapacity?.wordsPerPage
    ?? null
  // During a phone reflow the previous layout's density can be off by a factor of five.
  // Use the actual complete map when available, including very large type below the legacy floor.
  const nrPhoneMeasured = nr && showPhoneChrome && !continuousReader && !desktopPaging && !headFirstOnScreen && readingPages.length > 1
  const measuredWordsPerPage = nrPhoneMeasured ? (phoneMedian || Math.max(1, Math.round(chapterProgress.wordsTotal / readingPages.length))) : phoneWordsPerPage
    ?? Math.max(1, Math.round(chapterProgress.wordsTotal / Math.max(1, chapterProgress.totalPages)))
  const bookWordCount = getBook(book.bookId || 'bible')?.wordCount
  // The chapters' words and paragraphs, for the spread's folio estimate (newReader/core/folios.ts).
  // Exact word counts only when every chapter has one: a book loaded chapter by chapter knows the words of the chapters
  // near the one opened, and weights that depend on which chapter was opened gave each route its own folios (bug 6).
  // Otherwise the book's words are shared out by paragraphs, the same whichever chapter is open.
  const nrFolioWeights = useMemo(() => {
    const exact = book.chapters.every(chapter => typeof chapter.wordCount === 'number' && chapter.wordCount >= 0)
    const weights = labChapterWordWeights(exact ? book.chapters : book.chapters.map(chapter => ({ number: chapter.number, paragraphCount: chapter.paragraphCount })), bookWordCount)
    const paragraphs = new Map(book.chapters.map(chapter => [chapter.number, chapter.paragraphCount]))
    const known = weights.some(chapter => chapter.wordCount > 0)
    return weights.map(chapter => ({ number: chapter.number, paragraphCount: paragraphs.get(chapter.number),
      wordCount: known ? chapter.wordCount : Math.max(1, paragraphs.get(chapter.number) ?? 1) * 80 }))
  }, [book.chapters, bookWordCount])
  // Scroll over the 3D book has the book's own page numbers: as they were laid out this visit, else as the folios are estimated.
  const nrScrollFirsts = () => {
    if (!nr) return new Map<number, number>()
    const chain = nrFolioChainRef.current, spans = chain?.spans ?? new Map<number, number>()
    const bases = nr.nrFolioBases(nrFolioWeights, nrFolioMeasureRef.current?.measure ?? { wordsPerLine: 9.3, linesPerLeaf: 22 }, spans)
    return new Map([...bases].map(([chapter, base]) => [chapter, chain?.starts.get(chapter) ?? nr.nrFolioOnSide(base, chapter === book.chapters[0]?.number)]))
  }
  const nrScrollPagesOf = (chapter: number) => {
    const firsts = nrScrollFirsts(), first = firsts.get(chapter) ?? 1, next = book.chapters[book.chapters.findIndex(c => c.number === chapter) + 1]
    const words = nrFolioWeights.find(c => c.number === chapter)?.wordCount ?? 0
    return { first, pages: next && firsts.has(next.number) ? Math.max(1, firsts.get(next.number)! - first) : Math.max(1, Math.ceil(words / 205)) }
  }
  // The new reader's contents: the first page of every chapter (NEW-BEHAVIOUR.md N-04), with the folio's own
  // arithmetic, computed while contents is open and never stored. The margin reader counts 300 words to a page (D-043).
  // On the spread, a chapter whose first page has a folio this visit (newReader/core/folios.ts) shows that folio, so
  // contents and the page agree (N-04).
  const nrChapterPages = useMemo(() => {
    if (!nrp || !tocOpen) return new Map<number, number>()
    if (continuousReader && book3dOn()) return nrScrollFirsts()
    const pages = nrp.nrChapterFirstPages(book.chapters, continuousReader ? 300 : measuredWordsPerPage, bookWordCount)
    if (nrPhoneMeasured) {
      const current = pages.get(book.chapterNumber)
      const next = book.chapters[book.chapters.findIndex(c => c.number === book.chapterNumber) + 1]
      const estimated = next && pages.get(next.number)
      if (current && estimated) {
        const correction = current + chapterProgress.totalPages - estimated
        for (const [chapter, page] of pages) if (chapter >= next.number) pages.set(chapter, page + correction)
      }
    }
    const chain = nrFolioChainRef.current
    if (desktopSpread && !desktopCompareActive && chain?.key.startsWith(`${book.bookId || 'bible'}|`)) {
      // The spread's own estimate (folios.ts), the one a chapter opened from here starts at: put on the side a chapter
      // opens on (a left-hand page; the first chapter on the right-hand page 1).
      const measure = nrFolioMeasureRef.current?.measure
      if (nr && measure && chain.key.includes(`|${measure.linesPerLeaf}|${measure.wordsPerLine}|`)) {
        for (const [chapter, base] of nr.nrFolioBases(nrFolioWeights, measure, chain.spans)) pages.set(chapter, nr.nrFolioOnSide(base, chapter === book.chapters[0]?.number))
      }
      for (const [chapter, start] of chain.starts) pages.set(chapter, start)
    }
    return pages
  // nrFolioWeights and the chain are read when contents opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrp, tocOpen, book.chapters, book.bookId, continuousReader, measuredWordsPerPage, bookWordCount, desktopSpread, desktopCompareActive, nrPhoneMeasured, book.chapterNumber, chapterProgress.totalPages])
  const progressInput = {
    mode: readerProgressMode,
    currentPage: chapterProgress.currentPage,
    totalPages: chapterProgress.totalPages,
    chapterPercent: chapterProgress.percent,
    chapterNumber: book.chapterNumber,
    chapterWordsRead: chapterProgress.wordsRead,
    chapterWordCounts: book.chapters,
    wordsPerPage: desktopPaging ? measuredWordsPerPage : phoneWordsPerPage,
    bookWordCount,
    heldTotalPages: null as number | null,
    lang: uiLang,
  }
  // Printed books, Bibles included, number continuously through the volume.
  // The desktop spread therefore shows the book page, not the chapter page,
  // and the percentage in the foot is derived from the very same estimate so
  // the two figures can never contradict each other.
  const bookPageEstimate = labBookPageEstimate({
    currentPage: chapterProgress.currentPage,
    totalPages: chapterProgress.totalPages,
    chapterNumber: book.chapterNumber,
    chapterWeights: book.chapters,
    wordsPerPage: measuredWordsPerPage,
    bookWordCount,
  })
  // Both of the pill's numbers must come from one measured layout. Words per
  // page is now held across a chapter change, so the book scale no longer
  // moves under the reader — but the pages of the chapter in front of them
  // are still the provisional map for a moment after a chapter turn, and both
  // the chapter pair ("N / M of chapter") and the book estimate are drawn
  // through that M. Crossing Odyssey Book 1 into Book 2 the pill read
  // "68 / 1,891 of book" for as long as a second and a half before settling
  // on "50 / 1,413". So while the map on screen was not measured for the text
  // on screen, the last measured label is held and no pair is shown that no
  // layout produced. The hold is bounded: a measurement that never arrives —
  // audio holds the paginator still — releases the pill rather than freezing
  // it. The desktop leaf folios need no hold; they are already painted only
  // on a measured map.
  const progressMeasured = !measuredPaging || nativeMeasuredContent === readerParagraphs
  // The book's page count on the phone, held from the first one shown in this layout: the pages
  // of the chapter in front of the reader are counted and the rest estimated, so a chapter change
  // would otherwise move it (Constructor Theory: "2 / 266 of book", then "3 / 161"; 16 Oct 2026).
  const progressTotalKey = !desktopPaging && progressInput.wordsPerPage != null && !book.chaptersProvisional && !initialResolving && !headFirstOnScreen && progressMeasured
    ? `${book.bookId}|${capacityKey}|${progressInput.wordsPerPage}|${bookWordCount ?? ''}|${book.chapters.length}`
    : null
  if (progressTotalKey !== null && progressTotalRef.current?.key !== progressTotalKey) {
    progressTotalRef.current = { key: progressTotalKey, total: labBookPageEstimate({ currentPage: chapterProgress.currentPage, totalPages: chapterProgress.totalPages, chapterNumber: book.chapterNumber, chapterWeights: book.chapters, wordsPerPage: progressInput.wordsPerPage as number, bookWordCount }).totalPages }
  }
  if (!desktopPaging && progressTotalRef.current && progressTotalRef.current.key.startsWith(`${book.bookId}|${capacityKey}|${progressInput.wordsPerPage}|`)) progressInput.heldTotalPages = progressTotalRef.current.total
  const [progressHoldReleased, setProgressHoldReleased] = useState(false)
  useEffect(() => {
    if (progressMeasured) { setProgressHoldReleased(false); return }
    const timer = window.setTimeout(() => setProgressHoldReleased(true), LAB_PROGRESS_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [progressMeasured])
  const liveProgressLabels = {
    phone: labReaderProgressLabel(progressInput),
    book: readerProgressMode === 'book' ? ui('foot.bookPercent', { percent: bookPageEstimate.percent }) : ui('foot.chapterPercent', { percent: chapterProgress.percent }),
  }
  const measuredProgressLabelsRef = useRef(liveProgressLabels)
  if (progressMeasured) measuredProgressLabelsRef.current = liveProgressLabels
  const shownProgressLabels = progressMeasured || progressHoldReleased
    ? liveProgressLabels
    : measuredProgressLabelsRef.current
  const phoneProgressLabel = shownProgressLabels.phone
  const desktopProgressLabel = shownProgressLabels.book
  // No figure until the chapter list is real and the place is resolved: the
  // boot list has two chapters and would read "1 / 2 of book" for a moment.
  // Nor while a head-first map's rest is still being laid out: its page count is a stand-in.
  const footProgressLabel = initialResolving || (book.chaptersProvisional && book.paragraphs.length === 0)
    || headFirstOnScreen
    ? ''
    : showPhoneChrome
      ? phoneProgressLabel
      : desktopProgressLabel
  // Reading the original while Modern English is written: the folio names it, like the compare mark.
  const readingFootLabel = modern.originalNote && footProgressLabel ? `${MODERN_WAIT_COPY.originalLabel} · ${footProgressLabel}` : footProgressLabel

  useEffect(() => {
    if (!showHearing || listen.pending || followFromChapterBefore(listen.follow)) return
    const follow = listen.follow
    if (continuousReader) {
      if (browseWhileListeningRef.current) return
      if (follow.kind === 'word') {
        const place = { paragraphIndex: follow.paragraphIndex, wordIndex: follow.wordIndex }
        placeRef.current = place
        // The mounted scroll surface follows spoken words itself. Re-anchor
        // only when narration leaves its bounded source window; otherwise
        // replacing the destination for every token repaints/recenters three
        // windows and can displace an exact saved location.
        const host = pageWrapRef.current?.querySelector('[data-testid="continuous-reader"]')
        if (!host?.querySelector(`[data-testid="lab-word"][data-paragraph-index="${place.paragraphIndex}"][data-word-index="${place.wordIndex}"]`))
          setContinuousAnchor(current => current.paragraphIndex === place.paragraphIndex && current.wordIndex === place.wordIndex ? current : place)
      } else if (follow.kind === 'paragraph') {
        const place = { paragraphIndex: follow.paragraphIndex, wordIndex: 0 }
        placeRef.current = place
        const host = pageWrapRef.current?.querySelector('[data-testid="continuous-reader"]')
        if (!host?.querySelector(`[data-testid="lab-word"][data-paragraph-index="${place.paragraphIndex}"]`))
          setContinuousAnchor(current => current.paragraphIndex === place.paragraphIndex ? current : place)
      }
      return
    }
    const pageIdx = Math.max(0, Math.min(readingPageIndex, Math.max(0, readingPages.length - 1)))
    if (browseWhileListeningRef.current) {
      if (followOnReadingPage(follow, readingPages, pageIdx)) return
      // Keep browse mode until the user pauses or taps a word — do not snap text mid-browse.
      return
    }
    if (follow.kind === 'word') {
      const page = readingPages[readingPageIndex]
      const midBook = !!page && (page.paragraphIndex > 0 || page.from > 0)
      const resetToStart = follow.paragraphIndex === 0 && follow.wordIndex === 0
      const inFirst15 = listen.clipIndex === 0 && listen.currentTime < 15
      if (resetToStart && midBook && !inFirst15) return
      placeRef.current = { paragraphIndex: follow.paragraphIndex, wordIndex: follow.wordIndex }
      const followAlreadyVisible = showPhoneChrome
        ? !!page && page.paragraphIndex === follow.paragraphIndex
          && follow.wordIndex < page.to && follow.wordIndex >= page.from
        : (followOnReadingPage(follow, readingPages, readingPageIndex) || desktopSpread && !openingOnRight && followOnReadingPage(follow, readingPages, readingPageIndex + 1))
      if (followAlreadyVisible) return
      setReadingPageIndex((current) => {
        const next = pageIndexForPlace(readingPages, follow.paragraphIndex, follow.wordIndex)
        if (next !== current) {
          const page = readingPages[next]
          const anchor = pageAnchorOf(page)
          if (anchor) pageAnchorRef.current = anchor
        }
        return next === current ? current : next
      })
    } else if (follow.kind === 'paragraph') {
      const page = readingPages[readingPageIndex]
      const midBook = !!page && page.paragraphIndex > 0
      if (follow.paragraphIndex === 0 && midBook && !(listen.clipIndex === 0 && listen.currentTime < 15)) return
      // A paragraph-level follow names no word. When the open page already
      // begins inside that paragraph, its first word is the place: moving
      // the place back to the paragraph's start (on the leaf before) let the
      // next map adoption, e.g. when the transport opens, turn the reader
      // back a leaf on Play (check-audio-spread).
      placeRef.current = page && page.paragraphIndex === follow.paragraphIndex
        ? { paragraphIndex: follow.paragraphIndex, wordIndex: page.from }
        : { paragraphIndex: follow.paragraphIndex, wordIndex: 0 }
      const followAlreadyVisible = showPhoneChrome
        ? !!page && page.paragraphIndex === follow.paragraphIndex
        : (followOnReadingPage(follow, readingPages, readingPageIndex) || desktopSpread && !openingOnRight && followOnReadingPage(follow, readingPages, readingPageIndex + 1))
      if (followAlreadyVisible) return
      setReadingPageIndex((current) => {
        const next = pageIndexForPlace(readingPages, follow.paragraphIndex, 0)
        if (next !== current) {
          const page = readingPages[next]
          const anchor = pageAnchorOf(page)
          if (anchor) pageAnchorRef.current = anchor
        }
        return next === current ? current : next
      })
    }
  }, [listen.follow, listen.pending, readingPages, readingPageIndex, showHearing, showPhoneChrome, desktopSpread, openingOnRight, listen.clipIndex, listen.currentTime, continuousReader])

  useEffect(() => {
    if (!showHearing || listen.pending || !listen.playing || browseWhileListeningRef.current || followFromChapterBefore(listen.follow)) return
    const follow = listen.follow
    if (follow.kind !== 'word' && follow.kind !== 'paragraph') return
    if (!showPhoneChrome && (followOnReadingPage(follow, readingPages, readingPageIndexRef.current) || desktopSpread && !openingOnRight && followOnReadingPage(follow, readingPages, readingPageIndexRef.current + 1))) return
    const next = follow.kind === 'word'
      ? pageIndexForPlace(readingPages, follow.paragraphIndex, follow.wordIndex)
      : pageIndexForPlace(readingPages, follow.paragraphIndex, 0)
    if (next === readingPageIndexRef.current) return
    const page = readingPages[next]
    const anchor = pageAnchorOf(page)
    if (anchor) pageAnchorRef.current = anchor
    readingPageIndexRef.current = next
    setReadingPageIndex(next)
  }, [readingPages, showHearing, showPhoneChrome, desktopSpread, openingOnRight, listen.pending, listen.playing, listen.follow])

  // Listening is reading (labListenPlace.ts; a reader's report, 26 Nov 2026): while the reader follows the voice,
  // its place is saved as it reads on, when audio stops without the reader's own Pause button (the lock screen,
  // headphones, a call) and when the page goes out of sight. Declared after the follow effects above: they are
  // what makes the voice's word the page's place.
  const voicePlaceNow = () => voiceReadingPlace({
    follow: listen.follow,
    place: placeRef.current,
    following: showHearing && !listen.pending,
    browsing: browseWhileListeningRef.current,
    changingChapter: keepPlayingChapterRef.current != null || followFromChapterBefore(listen.follow),
    listening: { bookId: listenSource.bookId, chapterNumber: listenSource.chapterNumber },
    shown: { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber },
  })
  /** Hand the voice's place on to be saved, unless it is the place last saved. `leaving`: send it as a leaving page does. */
  const saveVoicePlace = (reason: 'word' | 'pause', leaving = false) => {
    const voice = voicePlaceNow()
    if (!voice || sameListenPlace(voice, lastPlaceNoteRef.current)) return
    // The saved tuple names the page that holds the word, as a page turn's does.
    const step = voiceStep(voice, continuousReader ? null : readingPagesRef.current)
    if (step.pageIndex !== null) readerStateRef.current = { ...readerStateRef.current, pageIndex: step.pageIndex }
    notePlace(reason, voice)
    if (leaving) notePlace('hide')
  }
  const saveVoicePlaceRef = useRef(saveVoicePlace)
  saveVoicePlaceRef.current = saveVoicePlace
  const voiceSaveMarkRef = useRef<ListenSaveMark | null>(null)
  useEffect(() => {
    if (!listen.playing) { voiceSaveMarkRef.current = null; return }
    const voice = voicePlaceNow()
    if (!voice) return
    const step = voiceSaveStep(voiceSaveMarkRef.current, voiceStep(voice, continuousReader ? null : readingPages).key, Date.now())
    voiceSaveMarkRef.current = step.mark
    if (step.save) saveVoicePlace('word')
  // The voice's word drives this; everything else is read as it stands when the word changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listen.follow, listen.playing, readingPages, continuousReader])
  const voiceWasPlayingRef = useRef(false)
  useEffect(() => {
    const wasPlaying = voiceWasPlayingRef.current
    voiceWasPlayingRef.current = listen.playing
    if (wasPlaying && !listen.playing) saveVoicePlace('pause')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listen.playing])
  useEffect(() => {
    // Saved in the same turn as the event: a phone may freeze the page right after it.
    const onHide = () => saveVoicePlaceRef.current('word', true)
    const onVisibility = () => { if (document.visibilityState === 'hidden') onHide() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  useEffect(() => {
    if ((book.bookId || 'bible') !== 'bible' || !firstPageShown) return
    const editions = {
      primary: prefs.primaryEdition,
      compare: prefs.compareEdition,
      audio: audioEditionKey,
    }
    prefetchLabChapterTexts(book.chapterNumber, editions, 3)
  }, [book.bookId, book.chapterNumber, book.chapters, prefs.primaryEdition, prefs.compareEdition, audioEditionKey, firstPageShown])

  const warmChapterTexts = useCallback((number: number) => {
    if ((book.bookId || 'bible') !== 'bible') return
    prefetchLabChapterTexts(number, {
      primary: prefs.primaryEdition,
      compare: prefs.compareEdition,
    }, 1)
  }, [book.bookId, prefs.primaryEdition, prefs.compareEdition])

  useLayoutEffect(() => {
    if (!selectionPopup) return
    const el = popupRef.current
    // The new reader's bar places itself. Moved from here too, one hidden for want of a place was moved without end, and
    // the reader went blank (a line at the top of a phone held sideways, 24 Dec 2026).
    if (!el || el.classList.contains('is-lab') || el.dataset.testid === 'nr-selection-bar') return
    const clamp = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      // The entrance animation scales the popup about its centre, so the
      // painted rect is narrower than the box it settles into. Clamp the
      // resting box: a character card measured mid-fade was pushed only as
      // far as its shrunken width needed and settled flush against the edge.
      const width = el.offsetWidth || rect.width
      const height = el.offsetHeight || rect.height
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const box = { left: cx - width / 2, right: cx + width / 2, top: cy - height / 2, bottom: cy + height / 2 }
      const vw = window.innerWidth
      const vh = window.innerHeight
      const margin = 8
      let dx = 0
      let dy = 0
      if (box.left < margin) dx = margin - box.left
      else if (box.right > vw - margin) dx = (vw - margin) - box.right
      if (box.top < margin) dy = margin - box.top
      else if (box.bottom > vh - margin) dy = (vh - margin) - box.bottom
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      setSelectionPopup(sp => sp ? { ...sp, x: sp.x + dx, y: sp.y + dy } : null)
    }
    clamp()
    // Measured again once the card has its final size (a define result, a
    // gallery), not only when its coordinates change.
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(clamp)
    observer.observe(el)
    return () => observer.disconnect()
  }, [selectionPopup?.x, selectionPopup?.y, selectionPopup?.showBelow, popupMode, noteInput])

  // Explain is fetched on speculation once a selection has settled under the
  // finger for a moment, so the opener is usually there before Explain is
  // tapped. The Worker meters it as explain_speculative, outside every
  // allowance (11 Oct 2026); a dismissed popup drops the fetch.
  const speculateExplanation = useCallback((text: string, paragraphIndex: number, comparison: boolean, context?: { chapterNumber?: number; chapterLabel?: string; paragraphs?: string[] }) => {
    if (text.trim().split(/\s+/).length < 2) return
    const editionKey = comparison ? prefs.compareEdition : prefs.primaryEdition
    void ask.explainSelection({ text, editionKey,
      editionLabel: editionLabelFor(editionKey, allBookEditions),
      paragraphs: context?.paragraphs ?? (comparison ? book.compareParagraphs : book.paragraphs),
      chapterNumber: context?.chapterNumber, chapterLabel: context?.chapterLabel,
      paragraphIndex, speculative: true,
    }, () => {}).catch(() => { /* Speculation must never open an error or account prompt. */ })
  }, [ask.explainSelection, bookEditions, book.compareParagraphs, book.paragraphs, prefs.compareEdition, prefs.primaryEdition])
  // The new phone menu is the single settle signal. Its live range and its popup used to arm two
  // separate Explain timers, even before the reader could choose Ask from the menu.
  const nrPhoneMenu = !!nr && showPhoneChrome
  const selectingTimerRef = useRef<number | null>(null)
  const handleSelectingChange = useCallback((range: LabHighlightRange | null) => {
    if (selectingTimerRef.current) window.clearTimeout(selectingTimerRef.current)
    selectingTimerRef.current = null
    if (!range || phoneAskOpen || nrPhoneMenu) return
    selectingTimerRef.current = window.setTimeout(() => {
      selectingTimerRef.current = null
      speculateExplanation(range.text, range.paragraphIndex, mobileCompareActive)
    }, 700)
  }, [mobileCompareActive, phoneAskOpen, nrPhoneMenu, speculateExplanation])
  useEffect(() => () => { if (selectingTimerRef.current) window.clearTimeout(selectingTimerRef.current) }, [])
  useEffect(() => {
    // Desktop native selection never reports in progress; the popup opening is its settle.
    if (!selectionPopup || selectionPopup.existingHighlightId) return
    // A cold phone layout can occupy the main thread longer than the settle delay. During reflow the
    // menu is not reliably interactive yet. Skip prefetch for that selection. A tap still works immediately.
    const measuring = () => nrPhoneMenu && !!document.querySelector('.lab-native-page-measure.is-measuring')
    if (measuring()) return
    const editionKey = selectionPopup.editionKey || readerEditionKey
    const timer = window.setTimeout(() => {
      if (measuring()) return
      speculateExplanation(selectionPopup.text, selectionPopup.paragraphIndex, editionKey === prefs.compareEdition && editionKey !== prefs.primaryEdition, selectionPopup)
    }, nrPhoneMenu ? 700 : 500)
    return () => window.clearTimeout(timer)
  }, [selectionPopup, readerEditionKey, prefs.compareEdition, prefs.primaryEdition, nrPhoneMenu, speculateExplanation])

  const dismissSelectionPopup = useCallback(() => {
    // An explicit new selection may ask the same question again. Keep the
    // in-flight request object in its promise closures, but never reuse its
    // Notebook identity for a later popup.
    desktopCardRequestRef.current = null
    selectionPopupRef.current = null
    phoneAnswerRef.current = null
    setSharedCardSaveError(false)
    setSelectionPopup(null)
    setPopupMode('colors')
    setNoteInput('')
    define.setQuery('')
    ask.discardSpeculativeExplanation()
  }, [ask.discardSpeculativeExplanation, define])

  // The selection menu stays while the reader is still and goes once they scroll on: a fresh selection's after more
  // than a few lines (Anders, 2 Nov 2026); a saved highlight's (its colours, waiting for a change) at once, and on
  // the desktop also when the mouse leaves it (Anders, 11 Nov 2026; labHighlightMenuLeave.ts). Never on a scroll made
  // while a finger or the mouse is still down (dragging a selection's handle scrolls the page too). An answer the
  // menu opened into stays.
  const scrollDismissRef = useRef(dismissSelectionPopup)
  scrollDismissRef.current = dismissSelectionPopup
  const selectionMenuOpen = !!selectionPopup && (popupMode === 'main' || popupMode === 'colors')
  const highlightMenuOpen = selectionMenuOpen && !!selectionPopup?.existingHighlightId
  useEffect(() => {
    if (!highlightMenuOpen || showPhoneChrome) return
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    return watchHighlightMenuLeave({ boxes: () => highlightMenuBoxes(), keyboardInside: () => highlightMenuHasKeyboard(), onLeave: () => scrollDismissRef.current() })
  }, [highlightMenuOpen, showPhoneChrome])
  useEffect(() => {
    if (!selectionMenuOpen) return
    const start = new Map<EventTarget, number>()
    let down = false
    // The page itself (the window or the document) or a scrolling element.
    const offset = (target: EventTarget) => target instanceof Element ? target.scrollTop : window.scrollY || document.scrollingElement?.scrollTop || 0
    const onDown = () => { down = true }
    const onUp = () => { down = false; start.clear() }
    const onScroll = (event: Event) => {
      const target = event.target ?? document
      if (target instanceof Element && target.closest('[role="toolbar"], .selection-popup, [data-testid="lab-phone-bar"]')) return
      if (!start.has(target)) { start.set(target, offset(target)); return }
      if (!down && selectionMenuScrollGone(offset(target) - (start.get(target) ?? 0), highlightMenuOpen)) scrollDismissRef.current()
    }
    // A turn of the wheel over the page is the reader scrolling on: a saved highlight's menu goes with it at once,
    // before the page has moved two frames.
    const onWheel = (event: WheelEvent) => {
      if (!highlightMenuOpen || down || !(event.deltaY || event.deltaX)) return
      if (event.target instanceof Element && event.target.closest('[role="toolbar"], .selection-popup, [data-testid="lab-phone-bar"]')) return
      scrollDismissRef.current()
    }
    window.addEventListener('wheel', onWheel, { capture: true, passive: true })
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('wheel', onWheel, true)
    }
  }, [selectionMenuOpen, highlightMenuOpen])

  // Rendered inside the pill's tap (flushSync), so the editor's field takes
  // focus within the gesture and iOS raises the keyboard.
  openChapterNoteRef.current = (chapterNumber: number, pill: DOMRect) => {
    if (initialResolving) return
    dismissSelectionPopup()
    if (marginPhoneNoteRef.current(chapterNumber)) return
    flushSync(() => setChapterNoteEditor({ bookId: book.bookId || 'bible', chapterNumber, left: pill.left, top: pill.top, bottom: pill.bottom }))
  }
  useLayoutEffect(() => { setChapterNoteEditor(current => (current && current.bookId !== (book.bookId || 'bible') ? null : current)) }, [book.bookId])


  // A new passage/view invalidates a frozen card, including while edition data loads.
  useLayoutEffect(() => { setSelectionPopup(null) }, [book.bookId, book.chapterNumber, book.paragraphs, prefs.primaryEdition, prefs.compareEdition, mobileCompareActive, desktopCompareActive, initialResolving, phoneAskOpen, frontispieceVisible])
  // New Compare text invalidates a selection too, except a cold open's Compare edition landing after the first page
  // (compareLater): it replaces no text, so nothing on screen could have been selected in it, and the reader's
  // selection of the main text stays (16 Nov 2026: it closed the bar under the reader's finger).
  const selectionCompareRef = useRef(book.compareParagraphs)
  useLayoutEffect(() => {
    const before = selectionCompareRef.current
    selectionCompareRef.current = book.compareParagraphs
    if (before !== book.compareParagraphs && before.length > 0) setSelectionPopup(null)
  }, [book.compareParagraphs])
  // A new passage or view invalidates an open note, as it does a selection card.
  useLayoutEffect(() => { setOpenFootnote(null) }, [book.bookId, book.chapterNumber, readerParagraphs, readerEditionKey, desktopCompareActive, initialResolving, phoneAskOpen, frontispieceVisible])

  const handleSelectRange = useCallback((range: LabHighlightRange, clientX: number, clientY: number, side?: 'compare', intent?: 'lookup' | 'word', highlightId?: string, context?: { chapterNumber: number; chapterLabel: string; paragraphs: string[] }) => {
    if (initialResolving || frontispieceVisible || phoneAskOpen) return
    // On a phone, a plain word tap must not rediscover a note or saved answer here.
    // LabPassage still passes the highlight's own ID and 'lookup' when the reader taps ink.
    const lookup = intent === 'lookup' || intent === 'word'
    if (nr && intent === 'lookup' && highlightId && nrOpenNoteRef.current(highlightId)) return
    if (nr && intent === 'lookup' && !highlightId && nrOpenAiAtRef.current(context?.chapterNumber ?? book.chapterNumber, range.paragraphIndex, range.fromWord)) return
    // New reader: a word click right after an action (a bar's button, a card's ×, Escape) only dismisses; the reader's
    // next click defines (nrDismissGuard.ts; owner ruling, Anders, 16 Dec 2026).
    if (nr && lookup && !highlightId && newReaderMarking()?.nrTakeDismissClick()) return
    // With the 3D book a click on a word while the voice reads moves the voice there (Anders, 31 Dec 2026); paused, it defines as always.
    if (lookup && !highlightId && side !== 'compare' && book3dUp() && (listenPlayingRef.current || listenRef.current.isPending())) {
      actOnChapterRef.current(context?.chapterNumber ?? book.chapterNumber, () => { void seekAudioToWordRef.current(range.paragraphIndex, range.fromWord) })
      return
    }
    const selectedChapter = context?.chapterNumber ?? book.chapterNumber
    const comparison = side === 'compare' || mobileCompareActive
    const editionKey = comparison ? prefs.compareEdition : prefs.primaryEdition
    const paragraphs = context?.paragraphs ?? (comparison ? book.compareParagraphs : book.paragraphs)
    const paragraph = paragraphs[range.paragraphIndex] || ''
    const offsets = range.endParagraphIndex === range.paragraphIndex ? wordSelectionOffsets(paragraph, range.fromWord, range.toWord) : null
    // Selection is temporary. Only an explicit Highlight or note action writes a mark.
    // A click carries the identity that painted the word/space/fragment.
    // Do not reinterpret a rendered mark as a new dictionary selection.
    const painted = intent === 'lookup' && highlightId
      ? (comparison ? highlightsApi.compareHighlights : highlightsApi.highlights).find(mark => mark.id === highlightId && mark.chapterNumber === selectedChapter)
      : undefined
    const existing = intent === 'word' ? undefined : painted ?? highlightsApi.findRange(range, editionKey, selectedChapter)
      ?? (intent === 'lookup' ? highlightsApi.findContainingRange(range, editionKey, selectedChapter) : undefined)
    const character = offsets ? resolveCharacter(comparison ? compareCharacters : primaryCharacters, selectedChapter, range.paragraphIndex, ...offsets, paragraph, !!existing || highlightsApi.allHighlights.some(h => h.bookId === book.bookId && h.editionKey === editionKey && h.chapterNumber === selectedChapter && (h.paragraphIndex < range.paragraphIndex || h.paragraphIndex === range.paragraphIndex && h.fromWord < range.toWord) && (h.endParagraphIndex > range.paragraphIndex || h.endParagraphIndex === range.paragraphIndex && h.toWord > range.fromWord))) : null
    const highlight = existing
    // A click inside an existing highlight is about the thing the reader
    // marked, not the word under the cursor: Copy, Ask, Note and the note
    // editor all take the whole highlight, across paragraph boundaries.
    // Define stays word-scoped — a dictionary lookup of a whole sentence is
    // meaningless. A fresh drag has just expressed a different intent, so it
    // always keeps what was dragged even where it overlaps a highlight.
    const pickedOneWord = range.paragraphIndex === range.endParagraphIndex && range.toWord - range.fromWord <= 1
    // A shared name that no reviewed mention claims is named as shared, not guessed at.
    const namesakes = offsets && !character && !existing && pickedOneWord ? namesakesAt(comparison ? compareCharacters : primaryCharacters, selectedChapter, range.paragraphIndex, ...offsets, paragraph) : null
    const clickedWordText = pickedOneWord ? lookupWordAtPoint(range.text, range.paragraphIndex, range.fromWord, clientX, clientY, side === 'compare', Boolean(context)) : range.text
    const widerHighlight = highlight && (highlight.paragraphIndex !== range.paragraphIndex
      || highlight.endParagraphIndex !== range.endParagraphIndex
      || highlight.fromWord !== range.fromWord
      || highlight.toWord !== range.toWord)
    const subject = (intent === 'lookup' && highlight && widerHighlight
      ? buildHighlightRange(
          paragraphs,
          { paragraphIndex: highlight.paragraphIndex, wordIndex: highlight.fromWord },
          { paragraphIndex: highlight.endParagraphIndex, wordIndex: Math.max(0, highlight.toWord - 1) },
        )
      : null) ?? range
    // A saved highlight is an explicit reader object. Its own controls take
    // precedence over an incidental dictionary/character match at the same
    // words, so tapping it always exposes Delete highlight first.
    // The new reader: a word the reader dragged over is a selection like any other, its bar with Define in More
    // (rule 11.2; F096); a click on a word still defines it, as production does.
    // A fresh selection that starts at the top of a page, right where a plain highlight ends at the foot of the page
    // before, continues that highlight: the two pages' parts save as one continuous range (owner, 11 Dec 2026, on a
    // real iPhone: "you can't highlight across a page boundary"). The highlight it continues is replaced by the joined
    // one when the reader marks it (markSelection); nothing is written before.
    const joined = !existing && !lookup && !comparison && !context ? labHighlightContinued(
      highlightsApi.highlights.filter(mark => mark.chapterNumber === selectedChapter && !isLabChapterNote(mark) && !mark.note?.trim() && !mark.groupId && (!mark.editionKey || mark.editionKey === editionKey)),
      range, pageAnchorOf(readingPagesRef.current[readingPageIndexRef.current]), index => tokenizeHearingWords(paragraphs[index] || '').length) : null
    const joinedRange = joined ? buildHighlightRange(paragraphs, { paragraphIndex: joined.paragraphIndex, wordIndex: joined.fromWord },
      { paragraphIndex: range.endParagraphIndex, wordIndex: Math.max(range.fromWord, range.toWord - 1) }) : null
    const chosen = joinedRange ?? subject
    const mode = existing ? 'main' as const : character ? 'character' as const : nr && !lookup ? 'main' as const : defaultPopupMode(subject.text)
    setPopupMode(mode)
    setNoteInput(highlight?.note || '')
    if (mode === 'define') define.begin(clickedWordText)
    const anchorY = clientY
    const showBelow = window.innerHeight - anchorY > anchorY
    const mobile = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(max-width: 768px)').matches
    const estimatedHeight = mode === 'define' || mode === 'character' ? 280 : 64
    const chromeEl = bottomChromeRef.current
    const chromeTop = chromeEl?.getBoundingClientRect().top ?? window.innerHeight
    const bottomInset = Math.max(48, window.innerHeight - chromeTop + 8)
    const bottomSheetTop = chromeTop - estimatedHeight - 12
    const safeTop = 88
    const floatingY = anchorY - estimatedHeight - 12
    const hasRoomAboveSelection = floatingY >= safeTop
    const shouldFloatAbove = mobile && anchorY > bottomSheetTop - bottomInset && hasRoomAboveSelection
    desktopCardRequestRef.current = null
    phoneAnswerRef.current = null
    setSharedCardSaveError(false)
    const nextSelection: NonNullable<typeof selectionPopup> = {
      x: Math.max(24, Math.min(window.innerWidth - 24, clientX)),
      y: shouldFloatAbove ? floatingY : showBelow ? anchorY + 12 : anchorY - 12,
      text: intent === 'lookup' ? highlight?.groupText || subject.text : chosen.text,
      paragraphIndex: chosen.paragraphIndex,
      startOffset: chosen.fromWord,
      endOffset: chosen.toWord,
      defineText: clickedWordText,
      // Which use of the word was pressed: from the pressed word's own place (the click's range), not the highlight around it.
      defineSentence: pickedOneWord ? markedOccurrence(paragraph, range.fromWord, clickedWordText) : undefined,
      showBelow,
      mobilePlacement: shouldFloatAbove ? 'above-selection' : 'bottom',
      existingHighlightId: highlight?.id,
      existingNote: highlight?.note,
      homeMode: character ? 'main' : defaultPopupMode(subject.text, existing?.id),
      character: character ?? undefined,
      namesakes: namesakes ?? undefined,
      editionKey,
      side,
      range: chosen,
      ...(joined && joinedRange ? { joinsHighlightId: joined.id } : {}),
      chapterNumber: selectedChapter,
      chapterLabel: context?.chapterLabel ?? book.chapterLabel,
      paragraphs,
      openedAt: Date.now(),
    }
    // The new reader draws a word's definition as the Define card, not production's dark popover (owner, 16 Dec 2026).
    if (nr && mode === 'define' && nrOpenDefineRef.current(nextSelection)) return
    selectionPopupRef.current = nextSelection
    setSelectionPopup(nextSelection)
  }, [nr, define, highlightsApi, primaryCharacters, compareCharacters, book, prefs.primaryEdition, prefs.compareEdition, mobileCompareActive, initialResolving, frontispieceVisible, phoneAskOpen])

  // Marks a selection; a selection that continues a highlight from the page before replaces it with the joined one.
  const markSelection = (selection: { range?: LabHighlightRange; editionKey?: string; chapterNumber?: number; joinsHighlightId?: string }, color: LabHighlightColor) => {
    const created = highlightsApi.addOrReuse(selection.range!, color, selection.editionKey, selection.chapterNumber)
    if (selection.joinsHighlightId && selection.joinsHighlightId !== created.id) highlightsApi.remove(selection.joinsHighlightId, { undoable: false })
    return created
  }
  const selectAcrossChapters = (parts: ChapterSelectionPart[], x: number, y: number) => {
    if(parts.length<2)return
    const first=parts[0]
    handleSelectRange(first.range,x,y,undefined,undefined,undefined,first)
    setSelectionPopup(current=>current?{...current,chapterRanges:parts,text:parts.map(p=>p.range.text).join(' '),existingHighlightId:undefined,existingNote:undefined,character:undefined,namesakes:undefined,homeMode:'main'}:current)
    setPopupMode('main')
    setCrossSelecting(null)
  }
  const crossChapterRange = (chapter: number) => (crossSelecting ?? selectionPopup?.chapterRanges)?.find(part=>part.chapterNumber===chapter)?.range
  const selectionChapters: SelectionChapter[] = [
    ...(openingOnRight && carriedEndingCurrent ? [{chapterNumber:carriedEndingCurrent.chapterNumber,chapterLabel:carriedEndingCurrent.title,paragraphs:carriedEndingCurrent.paragraphs}]:[]),
    {chapterNumber:book.chapterNumber,chapterLabel:book.chapterLabel,paragraphs:readerParagraphs},
    ...(nextChapterOpening ? [{chapterNumber:nextChapterOpening.chapterNumber,chapterLabel:nextChapterOpening.title,paragraphs:nextChapterOpening.paragraphs}]:[]),
  ]

  useEffect(() => {
    if (!phoneAskOpen) setPhoneKeyboardOpen(false)
  }, [phoneAskOpen])

  const commitUnsettledNav = useCallback((pages: ChapterHearingPage[]) => {
    if (pagesStableRef.current) return
    pagesStableRef.current = true
    setSettleIndex(null)
    settleIndexRef.current = null
    unmeasuredTriesRef.current = 0
    workingPagesRef.current = pages
    setDraftPages(pages)
    if (!sameChapterPages(readingPagesRef.current, pages)) {
      readingPagesRef.current = pages
      setReadingPages(pages)
    }
  }, [])

  const primaryAnchorFor = useCallback((anchor: { paragraphIndex: number; wordIndex: number }) => {
    if (!(showPhoneChrome && mobileCompareActive)) return anchor
    // Back on the page the flip opened, the one holding the passage's start:
    // the main place it came from, exactly.
    const passage = comparePassageRef.current
    if (passage?.paragraphs === readerParagraphs) {
      const pages = readingPagesRef.current
      const entry = pageAnchorOf(pages[pageIndexForPlace(pages, passage.start.paragraphIndex, passage.start.wordIndex)])
      if (entry?.paragraphIndex === anchor.paragraphIndex && entry.wordIndex === anchor.wordIndex) return passage.entryPlace
    }
    return mapLabCompareAnchor(readerParagraphs, book.paragraphs, anchor)
  }, [book.paragraphs, mobileCompareActive, readerParagraphs, showPhoneChrome])

  const goToPage = useCallback((index: number) => {
    cancelHeadFirstTurn()
    cancelNrChapterTurn()
    setRecentChapterReturn(null)
    mobileCompareReturnPlaceRef.current = null
    chapterNavigationRef.current += 1
    const reading = readingPagesRef.current
    const working = workingPagesRef.current
    const navPages = labNavPageList(pagesStableRef.current, working, reading)
    let page = navPages[index]
    if (!page) page = reading[index]
    if (!page) return
    setChapterCoverTitle(null)
    const committed = navPages[index] ? navPages : reading
    commitUnsettledNav(committed)
    chapterLandingRef.current = null
    landingChapterRef.current = null
    spreadRetreatRef.current.landing = null
    openAtEndRef.current = false
    setOpenAtEnd(false)
    const activeAnchor = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
    pageAnchorRef.current = activeAnchor
    const clamped = Math.max(0, Math.min(index, Math.max(0, committed.length - 1)))
    const previousPageIndex = readingPageIndexRef.current
    if (clamped !== previousPageIndex) {
      // Reading on from the page the offer was made on withdraws it.
      setFurtherPlace(null)
      setPageTurn(current => ({
        direction: clamped > previousPageIndex ? 'next' : 'previous',
        nonce: (current?.nonce ?? 0) + 1,
      }))
    }
    readingPageIndexRef.current = clamped
    readerStateRef.current = { ...readerStateRef.current, pageIndex: clamped }
    setReadingPageIndex(clamped)
    if (listen.playing || browseWhileListeningRef.current) {
      browseWhileListeningRef.current = true
      setBrowseWhileListening(true)
    } else {
      const primaryAnchor = primaryAnchorFor(activeAnchor)
      placeRef.current = primaryAnchor
      notePlace('page-turn', primaryAnchor)
    }
  }, [cancelHeadFirstTurn, cancelNrChapterTurn, commitUnsettledNav, listen, mobileCompareActive, notePlace, primaryAnchorFor])

  const handleMobileCompare = useCallback(() => {
    if (!mobileCompareEnabled) return
    const current = readingPagesRef.current
    const currentIndex = Math.max(0, Math.min(readingPageIndexRef.current, Math.max(0, current.length - 1)))
    const nextActive = !mobileCompareActive
    const visiblePageAnchor = pageAnchorOf(current[currentIndex]) ?? pageAnchorRef.current ?? { paragraphIndex: 0, wordIndex: 0 }
    // Enter Compare from the precise primary ReaderSession place. Playback can
    // pause between page boundaries, and falling back to the visible page head
    // would silently rewind that semantic word.
    const sourceAnchor = nextActive ? { ...placeRef.current } : visiblePageAnchor
    if (nextActive) mobilePrimaryPagesRef.current = current
    const targetParagraphs = nextActive ? book.compareParagraphs : book.paragraphs
    // The compare page is anchored on the primary page's FIRST WORD, carried
    // to the same aligned paragraph — the persisted place is a separate thing
    // and is left exactly where it is.
    const compareHead = nextActive
      ? mapLabCompareAnchor(readerParagraphs, targetParagraphs, visiblePageAnchor)
      : null
    const mapped = compareHead
      ?? (nextActive
        ? mapLabCompareAnchor(readerParagraphs, targetParagraphs, sourceAnchor)
        : { ...placeRef.current })
    const primaryAnchor = nextActive ? sourceAnchor : mapped
    const budget = pageMetricsRef.current ? labPageBudgetFromMetrics(pageMetricsRef.current) : null
    const settledPrimaryPages = !nextActive ? mobilePrimaryPagesRef.current : null
    // The measured map beats the budget estimate, and it is the map the
    // native pass would have produced 50ms later anyway: taking it here is
    // what turns the swap from two paints into one.
    const measured = standbyPagesRef.current?.key === standbyKey ? standbyPagesRef.current.pages : null
    const naturalPages = settledPrimaryPages
      ?? (measured?.length ? measured : chapterHearingPages(targetParagraphs, canUseLabPageBudget(budget) ? budget : null))
    // The whole main page, not just its first word: its end is carried over
    // too, and the compare page is cut to exactly that passage when it fits
    // one page. When it does not, pagination stays as it is. Nothing here
    // writes a place; the font is the reader's own.
    const mainTail = compareHead ? chapterPageTail(current[currentIndex]) : null
    const compareEnd = mainTail
      ? mapLabCompareEnd(readerParagraphs, targetParagraphs, { paragraphIndex: mainTail.paragraphIndex, wordIndex: mainTail.to })
      : null
    comparePassageRef.current = compareHead && compareEnd
      ? { paragraphs: targetParagraphs, start: compareHead, end: compareEnd, entryPlace: { ...sourceAnchor } }
      : null
    const nextPages = withComparePassage(naturalPages, targetParagraphs)
    // Find the natural page containing the mapped verse. Splitting at the
    // anchor creates a short leftover page without reflowing the chapter.
    swapCommittedRef.current = { paragraphs: targetParagraphs, pages: nextPages }
    const nextIndex = compareHead
      ? restorePageIndexForAnchor(nextPages, compareHead)
      : pageIndexForPlace(nextPages, mapped.paragraphIndex, mapped.wordIndex)
    setVersionPill(pill => ({
      label: nextActive ? compareEditionLabel : primaryEditionLabel,
      nonce: (pill?.nonce ?? 0) + 1,
    }))

    // Entering Compare interrupts playback, but returning to Read is a pure
    // reader-mode transition. The Read action must not mutate the audio tuple.
    if (nextActive && listen.playing) listen.pause()
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setChrome('reading')
    setReturnTo('reading')
    setPeekBook(false)
    setInTheBookOpen(false)
    setChapterCoverTitle(null)
    pageAnchorRef.current = mapped
    placeRef.current = primaryAnchor
    mobileCompareReturnPlaceRef.current = nextActive ? null : primaryAnchor
    readerStateRef.current = {
      ...readerStateRef.current,
      pageIndex: nextIndex,
      readerMode: nextActive ? 'compare' : 'read',
    }
    notePlace('mode-change', primaryAnchor)
    pagesStableRef.current = false
    readingPagesRef.current = nextPages
    workingPagesRef.current = nextPages
    readingPageIndexRef.current = nextIndex
    setReadingPages(nextPages)
    setDraftPages(nextPages)
    setReadingPageIndex(nextIndex)
    setMobileCompareActive(nextActive)
  }, [book.compareParagraphs, book.paragraphs, compareEditionLabel, listen, mobileCompareActive, mobileCompareEnabled, notePlace, primaryEditionLabel, readerParagraphs, standbyKey, withComparePassage])

  const handleDesktopCompare = useCallback(() => {
    if (!desktopCompareEnabled) return
    const nextActive = !desktopCompareActive
    if (nextActive) nrBeforeCompareRef.current = privateDesktopClassic ? 'two-page' : 'margin'
    readerStateRef.current = {
      ...readerStateRef.current,
      pageIndex: readingPageIndexRef.current,
      readerMode: nextActive ? 'compare' : 'read',
    }
    setDesktopCompareActive(nextActive)
    notePlace('mode-change')
  }, [desktopCompareActive, desktopCompareEnabled, notePlace, privateDesktopClassic])
  // The reader's own toggles (the Show compare switch, the swipe, the bar,
  // the commands) are remembered for the book; a jump that leaves Compare is not.
  const toggleMobileCompareByReader = useCallback(() => {
    if (!mobileCompareEnabled) return
    rememberCompareView(!mobileCompareActive)
    handleMobileCompare()
  }, [handleMobileCompare, mobileCompareActive, mobileCompareEnabled, rememberCompareView])
  const toggleDesktopCompareByReader = useCallback(() => {
    if (!desktopCompareEnabled) return
    layoutAskedRef.current += 1 // a later choice than a Scroll still waiting for its code
    rememberCompareView(!desktopCompareActive)
    if (sharedReader) {
      const layout = !desktopCompareActive ? 'compare' : privateDesktopClassic ? 'two-page' : 'margin'
      storeDesktopReaderLayout(compareViewBookId, layout)
      const url = new URL(window.location.href)
      if (layout === 'margin') url.searchParams.delete('view')
      else url.searchParams.set('view', layout)
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
    handleDesktopCompare()
  }, [compareViewBookId, desktopCompareActive, desktopCompareEnabled, handleDesktopCompare, privateDesktopClassic, rememberCompareView, sharedReader])

  // The new reader's "try again" on a chapter that failed to load (S7b, N-64): the chapter asked for, and where.
  const nrFailedChapterRef = useRef<{ number: number; landing: 'start' | 'end' } | null>(null)
  // Asking for a chapter again, or for another, takes the failure off the page: while it shows, no place is saved.
  const dismissFailedChapter = useCallback(() => {
    if (!nrFailedChapterRef.current) return
    nrFailedChapterRef.current = null
    setReaderLoadError('')
  }, [])
  // The Margin reader lands on its anchor again whenever a navigation begins: give it the place the reader has
  // scrolled to, not the older one it last landed on. (A chapter scrolled into moves nothing: BookScrollReader.)
  const holdContinuousPlace = useCallback(() => {
    if (continuousReader) setContinuousAnchor({ ...placeRef.current })
  }, [continuousReader])
  /**
   * The reader's place moves to a chapter only once its text is in hand, in the turn of the event loop that shows it
   * (23 Dec 2026). Moved when the chapter was asked for, a chapter that then failed to load had already replaced the
   * saved place, here and in the account, with a chapter the reader never saw.
   * `saved`: false for a jump from Contents, which saves its own exact place once it has landed.
   */
  const enterChapter = useCallback((number: number, landing: 'start' | 'end', saved: boolean, paragraphs: number) => {
    const asked = spreadRetreatRef.current.asked
    const retreat = landing === 'end' && asked?.chapter === number ? asked : null
    spreadRetreatRef.current = { asked: null, landing: retreat }
    if (retreat?.titleFaced) nrHalfTitleRef.current.faced = number
    pageAnchorRef.current = null
    restorePlaceRef.current = null
    restoreWatchRef.current = null
    chapterLandingRef.current = landing
    landingChapterRef.current = number
    openAtEndRef.current = landing === 'end'
    // Do not flip openAtEnd until the new book is in place. Doing it
    // here retriggers the landing effect on the outgoing chapter.
    if (landing === 'start') {
      placeRef.current = { paragraphIndex: 0, wordIndex: 0 }
    }
    readerStateRef.current = {
      ...readerStateRef.current,
      pageIndex: landing === 'start' ? 0 : readerStateRef.current.pageIndex,
    }
    if (saved) notePlaceRef.current('chapter-jump', {
      sequentialChapter: number,
      // Turned back into, the chapter is read from its end: its last paragraph, until its pages are laid out and the page
      // itself is saved. Its first word stood here, and a phone that was reloaded or closed in between (seconds, on a
      // slow one) came back to the chapter's start (25 Dec 2026).
      paragraphIndex: retreat?.left ? retreat.left.paragraphIndex : landing === 'end' ? Math.max(0, paragraphs - 1) : 0,
      wordIndex: retreat?.left?.wordIndex ?? 0,
    })
  }, [])
  const browseToChapter = useCallback(async (number: number, landing: 'start' | 'end', continuation?: { paragraphIndex: number; wordIndex: number }) => {
    cancelNrChapterTurn()
    dismissFailedChapter()
    holdContinuousPlace()
    setRecentChapterReturn(null)
    setNotebookReturn(null)
    const navigation = ++chapterNavigationRef.current
    dropRemoteResume()
    nrAwaitedRef.current = { navigation, number }
    if (listen.playing) {
      browseWhileListeningRef.current = true
      setBrowseWhileListening(true)
    }
    if ((book.bookId || 'bible') === 'bible') {
      prefetchLabChapterTexts(number, {
        primary: prefs.primaryEdition,
        compare: prefs.compareEdition,
      }, 3)
    }
    let loaded: LabSource
    try {
      loaded = await loadLabBookSource({
        readingFirst: true,
        bookId: book.bookId || 'bible',
        chapterNumber: number,
        primaryEditionKey: prefs.primaryEdition,
        compareEditionKey: prefs.compareOpen && prefs.compareEdition !== prefs.primaryEdition ? prefs.compareEdition : undefined,
        audioEditionKey: bookEditions.some(edition => edition.key === audioEditionKey && edition.hasAudio) ? audioEditionKey : undefined,
      })
    } catch {
      if (navigation === chapterNavigationRef.current) {
        setContentsTarget(null)
        nrFailedChapterRef.current = { number, landing }
        nrAwaitedRef.current = null
        setReaderLoadError('That chapter is temporarily unavailable. Your current reading place has been preserved.')
      }
      return
    }
    if (
      navigation !== chapterNavigationRef.current
      || loaded.chapterNumber !== number
      || loaded.paragraphs.length === 0
    ) {
      if (navigation === chapterNavigationRef.current) nrAwaitedRef.current = null
      return
    }
    enterChapter(number, landing, !tocOpen, loaded.paragraphs.length)
    setReaderLoadError('')
    setChapterCoverTitle(null)
    consumedOpeningRef.current = continuation
      ? { bookId: loaded.bookId || 'bible', editionKey: prefs.primaryEdition, chapterNumber: number, anchor: continuation }
      : spreadRetreatRef.current.landing?.consumed
        ? { bookId: loaded.bookId || 'bible', editionKey: prefs.primaryEdition, chapterNumber: number, anchor: spreadRetreatRef.current.landing.consumed }
        : null
    if (continuation) {
      restorePlaceRef.current = restoreTargetIn(continuation, labRestoreChapterKey(loaded.bookId, loaded.chapterNumber))
      pageAnchorRef.current = continuation
      placeRef.current = continuation
      // This page turn has already consumed the opening on the right leaf.
      // Persist the actual next word now; hiding the tab only flushes activity.
      notePlaceRef.current('page-turn', { sequentialChapter: number, ...continuation })
    }
    setBook(loaded)
    setOpenAtEnd(landing === 'end')
  }, [book.bookId, bookEditions, cancelNrChapterTurn, dismissFailedChapter, enterChapter, holdContinuousPlace, listen.playing, tocOpen, prefs.compareEdition, prefs.compareOpen, prefs.primaryEdition, audioEditionKey])

  const goToChapter = useCallback(async (number: number, landing: 'start' | 'end', preserveAudioSession = false, continuation?: { paragraphIndex: number; wordIndex: number }, scrolledInto = false, onEntered?: () => void) => {
    // A chapter the reader chose is not one the voice went on into.
    if (!preserveAudioSession) arrivedByVoiceRef.current = null
    // The old text's scroll is not a chosen chapter.
    if (scrolledInto && newerPlaceFirstRef.current()) return
    cancelNrChapterTurn()
    dismissFailedChapter()
    if (!scrolledInto) holdContinuousPlace()
    setRecentChapterReturn(null)
    // A chapter adopted from the book scroll's reading line is not a choice;
    // the scroll that reached it already dismissed the offer (onUserBrowse).
    if (!scrolledInto) setNotebookReturn(null)
    const navigation = ++chapterNavigationRef.current
    dropRemoteResume()
    nrAwaitedRef.current = { navigation, number }
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    if ((book.bookId || 'bible') === 'bible') {
      prefetchLabChapterTexts(number, {
        primary: prefs.primaryEdition,
        compare: prefs.compareEdition,
      }, 1)
    }
    keepPlayingChapterRef.current = listen.playing ? number : null
    if (listen.playing) setAudioChapterTransitioning(true)
    if (preserveAudioSession && listen.playing) listen.handoffChapter()
    else listen.stop()
    if (newReader) {
      // N-11: after 400 ms of waiting the chapter's head and bars stand in for its text.
      if (nrLoadingTimerRef.current !== null) window.clearTimeout(nrLoadingTimerRef.current)
      const title = book.chapters.find(chapter => chapter.number === number)?.title ?? ''
      nrLoadingTimerRef.current = window.setTimeout(() => {
        nrLoadingTimerRef.current = null
        if (navigation === chapterNavigationRef.current) setNrLoadingChapter({ number, title })
      }, 400)
    }
    const endNrLoading = () => {
      if (!newReader || navigation !== chapterNavigationRef.current) return
      if (nrLoadingTimerRef.current !== null) window.clearTimeout(nrLoadingTimerRef.current)
      nrLoadingTimerRef.current = null
      setNrLoadingChapter(null)
    }
    let loaded: LabSource
    try {
      loaded = await loadLabBookSource({
        readingFirst: true,
        bookId: book.bookId || 'bible',
        chapterNumber: number,
        primaryEditionKey: prefs.primaryEdition,
        compareEditionKey: prefs.compareOpen && prefs.compareEdition !== prefs.primaryEdition ? prefs.compareEdition : undefined,
        audioEditionKey: bookEditions.some(edition => edition.key === audioEditionKey && edition.hasAudio) ? audioEditionKey : undefined,
      })
      endNrLoading()
    } catch {
      endNrLoading()
      if (navigation === chapterNavigationRef.current) {
        if (preserveAudioSession) listen.stop()
        // No chapter change is under way any more: listening here again saves its place (voicePlaceNow).
        keepPlayingChapterRef.current = null
        setAudioChapterTransitioning(false)
        setContentsTarget(null)
        nrFailedChapterRef.current = { number, landing }
        nrAwaitedRef.current = null
        setReaderLoadError('That chapter is temporarily unavailable. Your current reading place has been preserved.')
      }
      return
    }
    if (
      navigation !== chapterNavigationRef.current
      || loaded.chapterNumber !== number
      || loaded.paragraphs.length === 0
    ) {
      if (navigation === chapterNavigationRef.current) {
        nrAwaitedRef.current = null
        if (preserveAudioSession) listen.stop()
        keepPlayingChapterRef.current = null
        setAudioChapterTransitioning(false)
      }
      return
    }
    enterChapter(number, landing, !tocOpen, loaded.paragraphs.length)
    onEntered?.()
    setReaderLoadError('')
    setChapterCoverTitle(
      // Book scroll (try-out): a chapter scrolled into is already on the page; no opening page covers it.
      !preserveAudioSession && !scrolledInto && landing === 'start' && loaded.bookTitle === LAB_COPY.bookTitle && !nrHalfTitleRef.current.spread
        ? bibleBookOpeningTitle(loaded.chapters, number)
        : null,
    )
    setListenSource({
      bookId: loaded.bookId || 'bible',
      chapterNumber: loaded.chapterNumber,
      paragraphs: loaded.paragraphs,
      followParagraphs: loaded.followParagraphs,
      audioTitle: loaded.audioTitle,
      chapters: loaded.chapters,
    })
    consumedOpeningRef.current = continuation
      ? { bookId: loaded.bookId || 'bible', editionKey: prefs.primaryEdition, chapterNumber: number, anchor: continuation }
      : spreadRetreatRef.current.landing?.consumed
        ? { bookId: loaded.bookId || 'bible', editionKey: prefs.primaryEdition, chapterNumber: number, anchor: spreadRetreatRef.current.landing.consumed }
        : null
    if (continuation) {
      restorePlaceRef.current = restoreTargetIn(continuation, labRestoreChapterKey(loaded.bookId, loaded.chapterNumber))
      pageAnchorRef.current = continuation
      placeRef.current = continuation
      // This page turn has already consumed the opening on the right leaf.
      // Persist the actual next word now; hiding the tab only flushes activity.
      notePlaceRef.current('page-turn', { sequentialChapter: number, ...continuation })
    }
    setBook(loaded)
    setOpenAtEnd(landing === 'end')
  }, [book.bookId, bookEditions, cancelNrChapterTurn, dismissFailedChapter, enterChapter, holdContinuousPlace, listen, tocOpen, prefs.compareEdition, prefs.compareOpen, prefs.primaryEdition, audioEditionKey])

  nextChapterAudioRef.current = () => {
    // Only where the chapter-complete handler below continues: the chapter
    // heard is the chapter shown, warmed narration, never an own book.
    if (privateBook || !narrationOption || !narrationVoice) return null
    if (listenSource.bookId !== (book.bookId || 'bible') || listenSource.chapterNumber !== book.chapterNumber) return null
    const next = nextLabChapter(book.chapters, book.chapterNumber)
    if (next == null) return null
    const scope = { ...narrationContextRef.current, chapter: next }
    const results = [
      ...readNarrationReplay(scope),
      ...(warmedNarrationRef.current.get(warmedNarrationKey(scope.bookId, scope.editionKey, next, scope.voice)) ?? []),
    ]
    const urls = narrationBridgeUrls(results)
    // Its announcement first, when it is made already (the opening then plays as the chapter itself would start).
    const announced = openingCue ? announcementsRef.current.get(announcementKey(scope.bookId, scope.editionKey, next, scope.voice, afterBookTransition(next, true))) : undefined
    const cue = announced ? openingCueOutcome(announced) : null
    if (urls.length === 0) return null
    return cue?.status === 'ready' ? { chapterNumber: next, urls: [cue.url, ...urls], announced: true } : { chapterNumber: next, urls }
  }

  audioChapterCompleteRef.current = () => {
    const next = nextLabChapter(book.chapters, book.chapterNumber)
    // The voice reading on is not a chosen chapter: it ends here, and the newer place opens when its text comes. Asked
    // first, so the chapter finished below is saved with the newer place taken in, never with the page left behind.
    const newerFirst = next != null && newerPlaceFirstRef.current()
    // Hearing a chapter out is finishing it, same as turning past the last
    // page — on the book's final chapter too, where there is nothing to open.
    if (!temporaryHold) markChapterFinished(book.chapterNumber)
    // The new reader: the last word of the book has been read; the ribbon says so (N-46).
    if (next == null && newReader) setNrBookEnded(true)
    if (next == null || newerFirst) return false
    if (nextChapterOpening?.chapterNumber === next && readingPage) {
      const endedChapter = book.chapterNumber
      setCarriedEnding({
        bookId: book.bookId || 'bible', editionKey: readerEditionKey, targetChapter: next,
        layoutKey: `${readerLayoutKey}:${fullscreen}`, width: window.innerWidth, height: window.innerHeight,
        title: book.chapterTitle, chapterNumber: book.chapterNumber, paragraphs: readerParagraphs, page: readingPage,
        previousAnchor: readingPageIndex > 0 ? pageAnchorOf(readingPages[Math.max(0, readingPageIndex - 2)]) : null,
        folio: bookPageEstimate.page, onPrimer: privateBook ? undefined : () => openChapterNotes('primer', endedChapter),
        chapterEnd: <LabChapterEnd chapterTitle={book.chapterTitle} chapterNumber={endedChapter} docked={desktopEndInFooter} hasNext recap={!privateBook}
          onContinue={() => goNextRef.current()} busy={false} onDiscuss={privateBook ? undefined : () => openChapterNotes(CHAPTER_SUMMARY_KIND, endedChapter, 'pill', 'summary', 'end')}
          onNote={pill => openChapterNoteRef.current(endedChapter, pill)} />,
      })
    } else setCarriedEnding(null)
    arrivedByVoiceRef.current = next
    void goToChapter(next, 'start', true)
    return true
  }

  useEffect(() => {
    const target = keepPlayingChapterRef.current
    if (target == null || target !== book.chapterNumber) return
    keepPlayingChapterRef.current = null
    const before = listen.follow
    followBeforeChapterRef.current = before.kind === 'word' ? { paragraphIndex: before.paragraphIndex, wordIndex: before.wordIndex }
      : before.kind === 'paragraph' ? { paragraphIndex: before.paragraphIndex, wordIndex: -1 } : null
    setReturnTo('hearing')
    returnToRef.current = 'hearing'
    setChrome('hearing')
    const place = openAtEndRef.current
      ? { paragraphIndex: Math.max(0, book.paragraphs.length - 1), wordIndex: 0 }
      : { paragraphIndex: 0, wordIndex: 0 }
    placeRef.current = place
    void listenStartRef.current(place).finally(() => setAudioChapterTransitioning(false))
    return () => {
      if (keepPlayingChapterRef.current == null) keepPlayingChapterRef.current = target
    }
  }, [book.chapterNumber])

  const goToParagraph = useCallback((index: number, opts?: { seekAudio?: boolean }) => {
    const last = Math.max(0, book.paragraphs.length - 1)
    const next = Math.max(0, Math.min(last, index))
    setFocusParagraph(next)
    setReadingPageIndex(pageIndexForPlace(readingPages, next, 0))
    if (listen.playing || browseWhileListeningRef.current) {
      browseWhileListeningRef.current = true
      setBrowseWhileListening(true)
      return
    }
    placeRef.current = { paragraphIndex: next, wordIndex: 0 }
    if (continuousReader) setContinuousAnchor(placeRef.current)
    notePlace('page-turn', { paragraphIndex: next, wordIndex: 0 })
    if (opts?.seekAudio && listen.src) listen.seekToPlace(next, 0)
  }, [book.paragraphs.length, continuousReader, listen, notePlace, readingPages])

  useEffect(() => {
    const highlight = pendingMapHighlightRef.current
    if (!highlight || highlight.chapterNumber !== book.chapterNumber) return
    pendingMapHighlightRef.current = null
    goToParagraph(highlight.paragraphIndex)
  }, [book.chapterNumber, goToParagraph])

  const applyPlaybackSkip = useCallback(async (kind: LabPlaybackSkip): Promise<LabPlaybackNavigationOutcome> => {
    // A companion-initiated move opens the reader at the new place. It only
    // brings the audiobook back when this companion session paused it; a move
    // from ordinary reading (or one made to look something up) stays silent.
    // "Restart the chapter" asks to hear it from the top: it plays after the
    // confirmation whatever the audio was doing when the companion opened.
    const outcome: LabPlaybackNavigationOutcome = {
      resumePlayback: kind === 'restart_chapter' || shouldResumePlaybackAfterNavigation({ sessionStartedFromPlayback: pausedForAskRef.current }),
    }
    const resolved = resolveLabPlaybackSkip({
      kind,
      chapterNumber: book.chapterNumber,
      paragraphIndex: placeRef.current.paragraphIndex,
      paragraphCount: book.paragraphs.length,
      chapters: book.chapters,
    })
    if (resolved.chapterChanged) {
      if (nr && callOpenRef.current) setNrTalkMove({ chapter: resolved.chapterNumber, from: { chapter: book.chapterNumber, paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex ?? 0 } })
      if (resolved.chapterNumber > book.chapterNumber) {
        if (!temporaryHold) markChapterFinished(book.chapterNumber)
      }
      await goToChapter(resolved.chapterNumber, resolved.landing)
      return outcome
    }
    goToParagraph(resolved.paragraphIndex, { seekAudio: outcome.resumePlayback })
    return outcome
  }, [book.chapterNumber, book.chapters, book.paragraphs.length, goToChapter, goToParagraph, markChapterFinished, temporaryHold])
  skipRef.current = applyPlaybackSkip

  const quietDesktopAfterTurn = useCallback(() => {
    // A page turn while audio is paused puts the transport away on every
    // chrome; while audio plays it stays up wherever the reader goes.
    if (!listen.playing) { setPausedTransportVisible(false); setSpeedPopoverOpen(false) }
    if (!desktopPaging) return
    setReaderControlsVisible(false)
  }, [desktopPaging, listen.playing])

  // A pair chosen on the title page is only committed when the reader turns into the text.
  const nrReadTitlePair = useRef<(() => void) | null>(null)
  const consumedOpeningCurrent = () => {
    const consumed = consumedOpeningRef.current
    return consumed?.bookId === (book.bookId || 'bible') && consumed.editionKey === readerEditionKey && consumed.chapterNumber === book.chapterNumber ? consumed.anchor : null
  }
  /** Back over the chapter's start: the spread before, as the crossing left it or as the page counts give it. */
  const retreatSpread = (prev: number, lastPage: SpreadRetreat['lastPage'], pages: ChapterHearingPage[], index: number) => {
    const crossing = crossingBack(spreadCrossings.get(book.chapterNumber), spreadCrossingLayout, pages, index)
    // The spread before is laid out already, as a page pulled back shows it: straight there, past a one-page chapter too.
    const beside = !crossing && pages.length > 0 && index === readingPageIndex ? nrSpreadBeside(-1) : null, shown = beside?.kind === 'spread' ? beside.spread : null
    const target = crossing?.from ?? shown?.chapter ?? prev
    if (crossing?.opening) { setNextOpening(crossing.opening.text); setNextOpeningPage(crossing.opening.page) }
    else if (target === prev) nrRetreatOpeningRef.current(prev)
    else if (shown?.facing?.kind === 'opening') nrRetreatOpeningRef.current(target, shown.facing.chapter)
    spreadRetreatRef.current = { asked: { chapter: target, left: crossing?.left ?? (shown && pageAnchorOf(nrSpreadMap(shown.chapter)?.pages[shown.index])) ?? null, consumed: crossing?.consumed ?? null, titleFaced: !!crossing?.titleFaced, lastPage, over: null }, landing: null }
    if (listen.playing) void browseToChapter(target, 'end')
    else void goToChapter(target, 'end')
    spreadRetreatAskedRef.current = chapterNavigationRef.current + nrChosenRef.current
    requestNrChapterTurn(target, 'previous')
  }
  const retreatSpreadRef = useRef(retreatSpread)
  retreatSpreadRef.current = retreatSpread
  retreatOverRef.current = (retreat, to) => {
    const target = to === 'before' ? prevLabChapter(book.chapters, book.chapterNumber) : retreat.over
    // The reader has asked to be elsewhere since: the turn back ends where it is.
    if (target == null || spreadRetreatAskedRef.current !== chapterNavigationRef.current + nrChosenRef.current) return false
    const landing = to === 'before' ? 'end' : 'start', pulledOver = nrPulledOver.current
    spreadRetreatRef.current = { asked: to === 'before' ? { chapter: target, left: null, consumed: null, titleFaced: false, lastPage: 'left', over: book.chapterNumber } : null, landing: null }
    if (to === 'before') nrRetreatOpeningRef.current(target)
    if (browseWhileListeningRef.current) void browseToChapter(target, landing)
    else void goToChapter(target, landing)
    spreadRetreatAskedRef.current = chapterNavigationRef.current + nrChosenRef.current
    nrSameTurnRef.current += 1
    requestNrChapterTurn(target, 'previous')
    nrPulledOver.current = pulledOver
    return true
  }
  const goNext = useCallback(() => {
    // The page is on its way to a newer place ("finding your place…"): a turn of the old one would call that off.
    if (movingToNewerPlaceRef.current()) return
    if (nrReadTitlePair.current) { nrReadTitlePair.current(); return }
    // Book mode (leather book): forward from the title page turns the flyleaf (newReader/opening/flyTrigger.ts).
    if (newReaderOpening()?.flyForward()) return
    // A page still being written in Modern English is covered: the reader waits there, never turning on into text they cannot see.
    if (modernBlocksNextRef.current) return
    setNotebookReturn(null)
    if (continuousReader && !chapterCoverTitle) {
      countContinueTurn()
      const next = nextLabChapter(book.chapters, book.chapterNumber)
      const newerFirst = next != null && newerPlaceFirstRef.current()
      if (!temporaryHold) markChapterFinished(book.chapterNumber)
      if (next != null && !newerFirst) void goToChapter(next, 'start')
      return
    }
    // A head-first map on screen: the page turned to must be laid out exactly. The paginator's pages closed so far
    // are taken at once when they reach it; otherwise the turn waits for them (polling the paginator) or for the full
    // map, never longer than LAB_HEAD_FIRST_HOLD_MS, then uses the stand-in map (which covers every source word).
    // Without a reader of the paginator's progress, the turn waits as long as the map is fresh. A queued tap also
    // needs this timer.
    if (nativeHeadOnlyRef.current > 0) {
      const at = Math.max(0, Math.min(readingPageIndexRef.current, readingPagesRef.current.length - 1))
      const needed = at + (desktopSpread ? (openingOnRight ? 2 : 3) : 2)
      const progress = nativeMapProgressRef.current
      if (needed > nativeExactPagesRef.current && progress) {
        const read = progress()
        if (read && read.exact > nativeExactPagesRef.current) applyNativePages(read.pages, read.paragraphs, true, read.shellHeight, read.exact)
      }
      const now = performance.now()
      // With the paginator's reader the turn waits from the moment it was asked, also while the reader has nothing to
      // give (its rest was restarted): the full map, or the next closed page, ends the wait.
      const waiting = needed > nativeExactPagesRef.current && (progress
        ? now - (headFirstHoldSinceRef.current || now) < LAB_HEAD_FIRST_HOLD_MS
        : headFirstPending(nativeHeadOnlyRef.current))
      if (waiting) {
        if (!headFirstHoldSinceRef.current) headFirstHoldSinceRef.current = now
        headFirstTurnRef.current = true
        if (headFirstTurnTimerRef.current === null) {
          headFirstTurnTimerRef.current = window.setTimeout(() => {
            headFirstTurnTimerRef.current = null
            if (!headFirstTurnRef.current) return
            headFirstTurnRef.current = false
            goNextRef.current()
          }, progress ? LAB_HEAD_FIRST_POLL_MS : Math.max(0, LAB_HEAD_FIRST_HOLD_MS - (performance.now() - nativeHeadOnlyRef.current)))
        }
        return
      }
    }
    headFirstHoldSinceRef.current = 0
    countContinueTurn()
    quietDesktopAfterTurn()
    if (chapterCoverTitle) {
      if (book.paragraphs.length === 0) return
      chapterNavigationRef.current += 1
      setChapterCoverTitle(null)
      chapterLandingRef.current = null
      landingChapterRef.current = null
      openAtEndRef.current = false
      setOpenAtEnd(false)
      const first = readingPagesRef.current[0]
      pageAnchorRef.current = pageAnchorOf(first)
      readingPageIndexRef.current = 0
      setReadingPageIndex(0)
      return
    }
    const reading = readingPagesRef.current
    const working = workingPagesRef.current
    const pages = labNavPageList(pagesStableRef.current, working, reading)
    const index = Math.max(0, Math.min(readingPageIndexRef.current, Math.max(0, pages.length - 1)))
    const nextPage = desktopSpread ? (index + (openingOnRight ? 1 : 2) < pages.length ? index + (openingOnRight ? 1 : 2) : null) : adjacentPageIndex(pages.length, index, 1)
    if (nextPage != null) {
      trackFunnelOnce('first_page_turn', { book_id: book.bookId || 'bible' }, book.bookId || 'bible')
      goToPage(nextPage)
      return
    }
    trackFunnelOnce('first_page_turn', { book_id: book.bookId || 'bible' }, book.bookId || 'bible')
    const next = nextLabChapter(book.chapters, book.chapterNumber)
    // A turn past the last page of a page another tab has since read beyond: that newer place is shown instead.
    const newerFirst = next != null && newerPlaceFirstRef.current()
    // Turning past the last page finishes the chapter — on the book's final
    // chapter too, so the library can show the book as finished without
    // depending on a reading-memory session that may since have been pruned.
    if (!temporaryHold) markChapterFinished(book.chapterNumber)
    if (newerFirst) return
    if (next != null) {
      // Only consume text actually painted on the outgoing right leaf.
      // The target is a source-word anchor, never a guessed page offset.
      const opening = desktopSpread && nextChapterOpening ? nextOpeningPage : null
      const continuation = opening?.continuation ?? undefined
      const afterOpening = opening && !continuation ? nextLabChapter(book.chapters, next) : null
      if (afterOpening != null && !temporaryHold) markChapterFinished(next)
      const target = afterOpening ?? next
      enteredForwardRef.current = target
      const left = desktopSpread ? pageAnchorOf(pages[index]) : null
      if (left) keepSpreadCrossing(spreadCrossings, target, {
        layout: spreadCrossingLayout, from: book.chapterNumber, left, to: continuation ?? null,
        consumed: consumedOpeningCurrent(), titleFaced: nrHalfTitleRef.current.faced === book.chapterNumber, opening: opening ? { text: nextOpening, page: nextOpeningPage } : null,
      })
      if (nrHalfTitleFacingRef.current) nrHalfTitleRef.current.faced = target
      if (listen.playing) void browseToChapter(target, 'start', continuation)
      else void goToChapter(target, 'start', false, continuation)
      // The new spread turns into the next chapter as it turns any page (NrLeafTurn).
      if (desktopSpread) requestNrChapterTurn(target, 'next')
      nrPhoneChapterTurnRef.current = { chapter: target, direction: 'next' }
    } else nrTurnPastEndRef.current?.()
  }, [book.chapterNumber, book.chapters, book.paragraphs.length, browseToChapter, chapterCoverTitle, goToChapter, goToPage, listen.playing, markChapterFinished, temporaryHold, desktopSpread, quietDesktopAfterTurn, nextChapterOpening, nextOpeningPage, openingOnRight, continuousReader, requestNrChapterTurn, countContinueTurn, applyNativePages, spreadCrossingLayout, nextOpening])

  goNextRef.current = goNext

  const goPrev = useCallback(() => {
    if (movingToNewerPlaceRef.current()) return
    cancelHeadFirstTurn()
    setNotebookReturn(null)
    countContinueTurn()
    quietDesktopAfterTurn()
    if (continuousReader && !chapterCoverTitle) {
      const previous = prevLabChapter(book.chapters, book.chapterNumber)
      if (previous != null) void goToChapter(previous, 'end')
      return
    }
    if (chapterCoverTitle) {
      chapterNavigationRef.current += 1
      const previousChapter = prevLabChapter(book.chapters, book.chapterNumber)
      if (previousChapter != null) {
        if (desktopSpread) retreatSpreadRef.current(previousChapter, 'left', [], 0)
        else if (listen.playing) void browseToChapter(previousChapter, 'end')
        else void goToChapter(previousChapter, 'end')
      }
      return
    }
    const reading = readingPagesRef.current
    const working = workingPagesRef.current
    const pages = labNavPageList(pagesStableRef.current, working, reading)
    const index = Math.max(0, Math.min(readingPageIndexRef.current, Math.max(0, pages.length - 1)))
    // Only the Bible has opening pages (one per biblical book). Other books
    // have no cover in the reader: their introduction lives in the library.
    const openingTitle = book.bookTitle === LAB_COPY.bookTitle
      ? bibleBookOpeningTitle(book.chapters, book.chapterNumber)
      : null
    if (index === 0 && openingTitle && !listen.playing && !nrHalfTitleRef.current.spread) {
      setChapterCoverTitle(openingTitle)
      return
    }
    // The chapter's first page faced the end of the chapter before: back from the page after it, that spread again.
    const consumed = consumedOpeningCurrent()
    const openingFaced = index === 1 && !carriedEndingCurrent && (!!crossingBack(spreadCrossings.get(book.chapterNumber), spreadCrossingLayout, pages, index)
      || (!!consumed && pageIndexForPlace(pages, consumed.paragraphIndex, consumed.wordIndex) === 1)
      || (!spreadOpensAloneRef.current && !openingTitle && prevLabChapter(book.chapters, book.chapterNumber) != null))
    const prevPage = desktopSpread ? (index > 0 && !openingFaced ? Math.max(0, index - 2) : null) : adjacentPageIndex(pages.length, index, -1)
    if (prevPage != null) {
      if (desktopSpread && index === 2 && spreadOpensAloneRef.current) {
        // Its first page would stand alone on the right and the second be passed over. A biblical book's third page is on
        // the left only when its title page faced the book before, so its first page goes on the left too.
        if (nrOpensBibleBook) nrHalfTitleRef.current.faced = book.chapterNumber
        else { nrPageZeroSideRef.current.right.set(book.chapterNumber, true); goToPage(1); return }
      }
      goToPage(prevPage)
      return
    }
    if (openingOnRight && carriedEndingCurrent) {
      const {chapterNumber, previousAnchor} = carriedEndingCurrent
      const target = previousAnchor ? chapterNumber : prevLabChapter(book.chapters, chapterNumber)
      if (target != null) {
        const move = listen.playing
          ? browseToChapter(target, previousAnchor ? 'start' : 'end', previousAnchor ?? undefined)
          : goToChapter(target, previousAnchor ? 'start' : 'end', false, previousAnchor ?? undefined)
        // This is a backward landing, not an opening consumed on the next leaf.
        void move.then(() => { consumedOpeningRef.current = null })
        requestNrChapterTurn(target, 'previous')
      }
      return
    }
    const prev = prevLabChapter(book.chapters, book.chapterNumber)
    // The phone: a biblical book's title page stands on its own page before its chapter 1 (Anders, 16 Dec 2026).
    if (nrHalfBackRef.current?.()) return
    // The new reader: back from chapter 1's first page is the introduction's last page (rule 15.2; null switched off).
    if (prev == null && nrTurnBackRef.current?.()) return
    if (prev != null && desktopSpread) {
      retreatSpreadRef.current(prev, index === 1 || (!!openingTitle && !openingOnRight) ? 'left' : 'right', pages, index)
      return
    }
    if (prev != null) {
      if (listen.playing) void browseToChapter(prev, 'end')
      else void goToChapter(prev, 'end')
      nrPhoneChapterTurnRef.current = { chapter: prev, direction: 'previous' }
    }
  }, [book.bookId, book.chapterNumber, book.chapters, readerEditionKey, browseToChapter, chapterCoverTitle, goToChapter, goToPage, listen.playing, desktopSpread, quietDesktopAfterTurn, openingOnRight, carriedEndingCurrent, continuousReader, cancelHeadFirstTurn, requestNrChapterTurn, countContinueTurn, nrOpensBibleBook, spreadCrossingLayout])

  // Every turn the reader asks for (a key, a tap, a swipe, an arrow) comes through here: a page pulled over by hand and still
  // falling lands first, so its turn is made too and this one counts from it.
  const turnPage = useCallback((direction: number) => {
    const turn = () => {
      nrLandLeaf.current()
      // The turn before this one goes into another chapter, which has not come yet: this one is made from there.
      if (nrTurnsToCome.current.wait(direction)) return
      if (direction < 0 && nrEndBackRef.current) { nrEndBackRef.current(); return }
      if (direction > 0) goNextRef.current()
      else nrGoPrevRef.current()
    }
    // The 3D book's leaf may go first, the page turning under it as it lies (book3dSeam.ts leafFirst).
    leafFirst(direction, turn, () => flushSync(turn))
  }, [])

  // Keyboard page turns, matching the classic Reader: ArrowRight / PageDown /
  // Space turn forward, ArrowLeft / PageUp turn back. Typing surfaces and open
  // overlays keep their keys; the chapter cover handles its own arrows and
  // marks the event handled, so it never double-turns here.
  const nrTitleAidOpen = !!nr && !!nrFront && (!!bookAction || chapterNotes?.request.scope === WHOLE_BOOK_SCOPE)
  const keyboardPageTurnsBlocked = nrTitleAidOpen || (!!nr && (nrAiSettings != null || nrNoteOpen != null || nrChoice != null || (showPhoneChrome && phoneCard != null))) || (Boolean(temporaryHold) && !holdRecovery) || tocOpen || phoneAskOpen || inTheBookOpen || speedPopoverOpen || selectionPopup != null || chapterNoteEditor != null
  const dockedAskAllowsKeys = Boolean(nr && desktopSpread && desktopAskOpen)
  useLayoutEffect(() => {
    if (continuousReader || keyboardPageTurnsBlocked || (desktopAskOpen && !dockedAskAllowsKeys) || callOpen || bookSwitcherOpen || superMenuOpen || superSheet !== null || accountPrompt !== null) cancelHeadFirstTurn()
  }, [continuousReader, keyboardPageTurnsBlocked, desktopAskOpen, dockedAskAllowsKeys, callOpen, bookSwitcherOpen, superMenuOpen, superSheet, accountPrompt, cancelHeadFirstTurn])
  useEffect(() => {
    if (continuousReader) return
    if (keyboardPageTurnsBlocked || (desktopAskOpen && !dockedAskAllowsKeys) || callOpen || bookSwitcherOpen || superMenuOpen || superSheet !== null || accountPrompt !== null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || document.documentElement.dataset.tinctCommandsOpen === 'true') return
      const direction = labKeyboardPageDirection(event.key, event.shiftKey)
      if (direction == null) return
      const target = event.target as HTMLElement | null
      if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.closest('[role=slider]') || target.isContentEditable)) return
      // Space activates a focused control. Arrow/Page keys still turn the
      // reader after a transport button was clicked, matching existing use.
      if (event.key === ' ' && target instanceof HTMLElement && target.closest('button,a,summary,[role=button]')) return
      event.preventDefault()
      turnPage(direction)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, goPrev, keyboardPageTurnsBlocked, desktopAskOpen, dockedAskAllowsKeys, callOpen, bookSwitcherOpen, superMenuOpen, superSheet, accountPrompt])

  // Ctrl+Z / Cmd+Z undoes the reader's last highlight or note action in this
  // book (useLabHighlights undo). A focused field keeps its native undo. The
  // page stays where it is: an undo never moves the reader.
  const highlightUndoRef = useRef<() => boolean>(() => false)
  highlightUndoRef.current = () => {
    const undone = highlightsApi.undo()
    if (!undone) return false
    if (selectionPopup) dismissSelectionPopup()
    if (undone.kind === 'delete') setMarginUndo(null)
    setHighlightUndoNotice({ text: labHighlightUndoMessage(undone), at: Date.now() })
    return true
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.documentElement.dataset.tinctCommandsOpen === 'true') return
      if (!labUndoShortcut(event, document.activeElement)) return
      if (highlightUndoRef.current()) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Ctrl+F / Cmd+F opens the book's own search, which finds text in every chapter; the browser's Find
  // only sees the pages on screen (Anders, 17 Nov 2026). A reader's own PDF keeps the browser's Find:
  // its pages are the text, and Contents has no search over them.
  const findShortcutRef = useRef<(event: KeyboardEvent) => void>(() => {})
  findShortcutRef.current = event => {
    if (ownPdf || document.documentElement.dataset.tinctCommandsOpen === 'true') return
    if (!labFindShortcut(event, document.activeElement)) return
    event.preventDefault()
    setReaderControlsVisible(true)
    setContentsNotebook(false)
    setContentsSearch(true)
    setTocOpen(true)
    // Pressed again while the search is open: back to its field.
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.overlay input[type=search]')?.focus())
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => findShortcutRef.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const audioAccountRequiredRef = useRef(false)
  // Audiobooks and own books read aloud are Premium (trial included): the Worker refused, and the plan note says so.
  const ownNarrationPremiumRequired = listen.narration.status === 'error' && listen.narration.reason === 'own_book_premium'
  useEffect(() => {
    if (!ownNarrationPremiumRequired) return
    listen.dismissNarration()
    listen.pause()
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setChrome('reading')
    setReturnTo('reading')
    setPlanNote({ kind: 'limit', feature: 'listen' })
  }, [ownNarrationPremiumRequired, listen.dismissNarration, listen.pause])
  const narrationAccountRequired = listen.narration.status === 'error' && listen.narration.reason === 'unauthenticated'
  useEffect(() => {
    if (!narrationAccountRequired) return
    // Signed-out readers cannot listen. Stop the request, leave the listening
    // chrome (its transport bar would replay the previous audio) and remember
    // it, so the next Play asks again instead of starting anything.
    audioAccountRequiredRef.current = true
    listen.dismissNarration()
    listen.pause()
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setChrome('reading')
    setReturnTo('reading')
    setPeekBook(false)
    setAccountPrompt({ action: 'audio' })
  }, [narrationAccountRequired, listen.dismissNarration, listen.pause])
  useEffect(() => { if (signedIn) audioAccountRequiredRef.current = false }, [signedIn])

  const startHearing = useCallback((opts?: { force?: boolean; at?: { paragraphIndex: number; wordIndex: number } }) => {
    if (temporaryHold || narrationInfo?.loading) return
    // An edition with no audio at all (To the Lighthouse in Danish) says so,
    // rather than asking a signed-out reader to sign in for audio.
    if (audioUnavailable && !narrationOption && !retainedBella && !streamedNarrationEdition && !listen.isPending()) { setAudioUnavailableNotice(true); return }
    if (audioAccountRequiredRef.current && !signedIn) { setAccountPrompt({ action: 'audio' }); return }
    if (freePlanRef.current && !listen.playing) { setPlanNote({ kind: 'limit', feature: 'listen' }); return }
    // A second Play once today's five minutes are used goes straight to the sheet (labListenTrial.ts).
    // The new reader says so in the ribbon instead, with its one link to the account (N-47): no sheet as the first thing.
    if (!signedIn && !FREE_MODE && !privateBook && !listen.playing && listenTrialUsedToday()) { if (newReader) setNrTrialLine(true); else setAccountPrompt({ action: 'audio' }); return }
    if (listen.isPending()) { listen.pause(); return }
    if ((audioUnavailable && !narrationOption && !retainedBella) || (narrationInfo?.provider === 'grok' && streamedNarrationEdition && !narrationOption)) { setAudioUnavailableNotice(true); return }
    setAudioUnavailableNotice(false)
    mobileCompareReturnPlaceRef.current = null
    setChapterCoverTitle(null)
    if (chrome === 'talking' && !opts?.force) return
    // Audio keeps its own chapter while the reader browses. Its follow place
    // is only meaningful on the page when both are the same chapter; applied
    // to another chapter it would resume, and persist, the wrong words.
    const listeningHere = listenSource.bookId === (book.bookId || 'bible') && listenSource.chapterNumber === book.chapterNumber
    if (chrome === 'hearing' && !opts?.force && listen.playing) {
      listen.pause()
      if (continuousReader) {
        const follow = listeningHere ? listen.follow : { kind: 'none' as const }
        const place = browseWhileListeningRef.current ? continuousVisibleRef.current
          : follow.kind === 'word' ? { paragraphIndex: follow.paragraphIndex, wordIndex: follow.wordIndex }
          : follow.kind === 'paragraph' ? { paragraphIndex: follow.paragraphIndex, wordIndex: 0 }
          : continuousVisibleRef.current
        placeRef.current = place
        // The new reader keeps the page where it is when the voice's word is on it (F220): the place is the word all the same.
        if (!(newReader && voiceOnScreenRef.current().onScreen)) setContinuousAnchor(place)
        browseWhileListeningRef.current = false
        setBrowseWhileListening(false)
        setChrome('reading')
        setReturnTo('reading')
        setPeekBook(false)
        notePlace('pause', place)
        return
      }
      browseWhileListeningRef.current = false
      setBrowseWhileListening(false)
      const follow = listeningHere ? listen.follow : { kind: 'none' as const }
      const page = readingPages[readingPageIndex]
      if (!listeningHere && page) {
        placeRef.current = { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      } else if (follow.kind === 'word') {
        const jumpedBack = !!page && (
          follow.paragraphIndex < page.paragraphIndex
          || (follow.paragraphIndex === page.paragraphIndex && follow.wordIndex < page.from)
        )
        if (!jumpedBack) {
          placeRef.current = { paragraphIndex: follow.paragraphIndex, wordIndex: follow.wordIndex }
          // The new reader keeps the spread or page in view when the voice's word is on it (F222, F224): the place is
          // the word all the same. Both readers keep the spread's pairing (owner round 1, item 14).
          if (!(newReader && voiceOnScreenRef.current().onScreen)) showVoiceJump({ paragraphIndex: follow.paragraphIndex, wordIndex: follow.wordIndex })
        }
      } else if (follow.kind === 'paragraph') {
        if (!(page && follow.paragraphIndex < page.paragraphIndex)) {
          placeRef.current = { paragraphIndex: follow.paragraphIndex, wordIndex: 0 }
          showVoiceJump({ paragraphIndex: follow.paragraphIndex, wordIndex: 0 })
        }
      }
      setChrome('reading')
      setReturnTo('reading')
      setPeekBook(false)
      notePlace('pause')
      return
    }
    const page = readingPages[Math.max(0, Math.min(readingPageIndex, Math.max(0, readingPages.length - 1)))]
    const firstVisibleWord = pageWrapRef.current?.querySelector<HTMLElement>('[data-testid="lab-word"]')
    const visibleParagraphIndex = Number(firstVisibleWord?.dataset.paragraphIndex)
    const visibleWordIndex = Number(firstVisibleWord?.dataset.wordIndex)
    const visiblePlace = Number.isInteger(visibleParagraphIndex) && Number.isInteger(visibleWordIndex)
      ? { paragraphIndex: visibleParagraphIndex, wordIndex: visibleWordIndex }
      : null
    // Paused with the transport still up on this chapter (a page turn puts it
    // away): Play resumes the listening place — the word last heard, or the
    // word the reader tapped since — from the start of its sentence.
    // A place the reader chose (Listen from here's gutter ▶) is where Play starts, paused cursor or not.
    const resumePlace = opts?.at ?? (listeningHere && pausedTransportVisible ? resumeListeningPlace() : null)
    const place = continuousReader ? (resumePlace ?? continuousVisibleRef.current) : resumePlace ?? visiblePlace ?? (page
      ? { paragraphIndex: page.paragraphIndex, wordIndex: page.from }
      : placeRef.current)
    // Otherwise Reader Play starts the visible page. A saved audio cursor can
    // belong to an earlier page (or a later word on this page), so never resume it here.
    pausedJumpRef.current = null
    placeRef.current = place
    if (continuousReader) setContinuousAnchor(place)
    else {
      // Play from a word chosen while paused: on the spread the pages stay paired as they are (owner round 1, item 14).
      const shown = resumePlace ? voiceJumpIndex(readingPages, resumePlace) : null
      if (shown !== null) setReadingPageIndex(shown)
      pageAnchorRef.current = pageAnchorOf(shown !== null && spreadPairingRef.current.spread ? readingPages[shown] : page)
    }
    flushSync(() => setListenSource({
      bookId: book.bookId || 'bible',
      chapterNumber: book.chapterNumber,
      paragraphs: book.paragraphs,
      followParagraphs: book.followParagraphs,
      audioTitle: book.audioTitle,
      chapters: book.chapters,
    }))
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setReturnTo('hearing')
    setChrome('hearing')
    setPeekBook(false)
    setInTheBookOpen(false)
    notePlace('play')
    void listen.startAtPlace(place)
  }, [temporaryHold, signedIn, audioUnavailable, narrationOption, narrationInfo, prefs.primaryEdition, retainedBella, streamedNarrationEdition, book, chrome, listen, listenSource.bookId, listenSource.chapterNumber, measuredPaging, notePlace, pausedTransportVisible, readingPageIndex, readingPages, resumeListeningPlace, showPhoneChrome, continuousReader, privateBook, newReader, showVoiceJump, voiceJumpIndex])

  startHearingRef.current = () => startHearing({ force: true })
  // Today's five minutes are up (useLabListenTrial): pause the way the Pause button does, so the
  // place is kept at the sentence just heard, then the account sheet. Play again asks again.
  listenTrialEndRef.current = () => {
    if (chrome === 'hearing' && listen.playing) startHearing()
    else {
      listen.pause()
      browseWhileListeningRef.current = false
      setBrowseWhileListening(false)
      setChrome('reading')
      setReturnTo('reading')
      setPeekBook(false)
    }
    // The new reader: the ribbon says the five minutes are used, with its one link (N-47); no sheet opens by itself,
    // now or at the next ▶ (which meets the used day and says so again in startHearing).
    if (newReader) { setNrTrialLine(true); return }
    audioAccountRequiredRef.current = true
    setAccountPrompt({ action: 'audio' })
  }

  const handleHeaderListen = useCallback(() => {
    if (listen.isPending()) { listen.pause(); return }
    if (peekBook && chrome === 'hearing') {
      setPeekBook(false)
      setInTheBookOpen(false)
      return
    }
    startHearing()
  }, [chrome, listen, peekBook, startHearing])

  /**
   * Listen from here (Anders approved the mockups, 16 Nov 2026). While audio plays (or waits paused) and the reader
   * has moved away from the voice — "Back to audio"'s own trigger, browseWhileListening, which the reader's scrolling
   * and page turns set and the voice's own follow turns never do — and the voice's word is off screen, two pills offer
   * "Back to the voice" and "Listen from here". They come once the view has rested off the voice for 500 ms and go
   * when the voice's word is back on screen, when either is tapped (both end the browse) and when audio stops.
   */
  const voicePillsBase = browseWhileListening && (listen.playing || pausedTransportVisible) && !phoneAsk
    && listen.follow.kind !== 'none' && !mobileCompareActive
  const [voicePills, setVoicePills] = useState(false)
  /** The scrolling reader's view: below the top bar, above the audio player. */
  const continuousView = useCallback((host: HTMLElement) => {
    const box = host.getBoundingClientRect()
    const header = document.querySelector<HTMLElement>('.lab-header')?.getBoundingClientRect()
    // The new reader's ribbon (S5) lies where production's dock was: a word under it is not in view.
    const dock = document.querySelector<HTMLElement>('[data-testid="lab-desktop-audio-dock"], [data-testid="nr-ribbon"]')?.getBoundingClientRect()
    return {
      top: Math.max(box.top, header && header.height > 0 && header.bottom < box.top + box.height / 2 ? header.bottom : box.top),
      bottom: Math.min(box.bottom, dock && dock.height > 0 ? dock.top : box.bottom),
    }
  }, [])
  const voiceOnScreenRef = useRef<() => { onScreen: boolean; view: string }>(() => ({ onScreen: true, view: '' }))
  voiceOnScreenRef.current = () => {
    const follow = listen.follow
    if (follow.kind === 'none') return { onScreen: true, view: '' }
    const sameBook = listenSource.bookId === (book.bookId || 'bible')
    const wordIndex = follow.kind === 'word' ? follow.wordIndex : 0
    if (continuousReader) {
      const host = document.querySelector<HTMLElement>('[data-testid="continuous-reader"]')
      if (!host) return { onScreen: true, view: '' }
      const view = `${Math.round(host.scrollTop)}`
      if (!sameBook) return { onScreen: false, view }
      const scope = host.querySelector<HTMLElement>(`[data-book-scroll-chapter="${listenSource.chapterNumber}"]`)
        ?? (listenSource.chapterNumber === book.chapterNumber && !host.dataset.bookScroll ? host : null)
      const word = scope?.querySelector<HTMLElement>(`[data-paragraph-index="${follow.paragraphIndex}"][data-word-index="${wordIndex}"]:is([data-testid="lab-word"],[data-testid="lab-opening-word"])`)
      // The new reader counts a word half under the ribbon (or the sheet's foot) as away: the whole word must be in view.
      const wordBox = word?.getBoundingClientRect()
      const inView = continuousView(host)
      return { onScreen: !!wordBox && (newReader ? wordBox.height > 0 && wordBox.top >= inView.top && wordBox.bottom <= inView.bottom : boxOnScreen(wordBox, inView)), view }
    }
    const view = `${book.chapterNumber}:${readingPageIndex}`
    if (!sameBook || listenSource.chapterNumber !== book.chapterNumber || chapterCoverTitle) return { onScreen: false, view }
    return {
      onScreen: followOnReadingPage(follow, readingPages, readingPageIndex)
        || (desktopSpread && !openingOnRight && followOnReadingPage(follow, readingPages, readingPageIndex + 1)),
      view,
    }
  }
  useEffect(() => {
    if (!voicePillsBase) { setVoicePills(false); return }
    let restingSince = performance.now()
    let lastView: string | null = null
    const tick = () => {
      const { onScreen, view } = voiceOnScreenRef.current()
      const now = performance.now()
      // The view moved: the 500 ms count starts again once it rests.
      if (view !== lastView) { lastView = view; restingSince = now }
      if (onScreen) { restingSince = now; setVoicePills(false); return }
      if (now - restingSince >= LISTEN_PILLS_SETTLE_MS) setVoicePills(true)
    }
    tick()
    const timer = window.setInterval(tick, 100)
    return () => window.clearInterval(timer)
  }, [voicePillsBase])
  const showVoicePills = voicePillsBase && voicePills

  /** Back to the voice: what "Back to audio" did. */
  const backToVoice = useCallback(() => {
    const follow = listen.follow
    if (follow.kind === 'none') return
    const wordIndex = follow.kind === 'word' ? follow.wordIndex : 0
    browseWhileListeningRef.current = false
    setBrowseWhileListening(false)
    setVoicePills(false)
    setChapterCoverTitle(null)
    showVoiceJump({ paragraphIndex: follow.paragraphIndex, wordIndex })
  }, [listen.follow, showVoiceJump])

  /**
   * Listen from here: the voice moves to the first sentence that begins on screen (on the phone, on this page), by
   * the path a tap on a word takes — playing it carries on there, paused it stays paused with its cursor moved — and
   * the reading place becomes that spot.
   */
  const listenFromHere = useCallback(() => {
    setVoicePills(false)
    if (!continuousReader) {
      const place = firstSentenceStartOnPage(readingPages[readingPageIndex], sentenceStartTest(book.paragraphs))
      if (place) void seekAudioToWord(place.paragraphIndex, place.wordIndex)
      return
    }
    const host = document.querySelector<HTMLElement>('[data-testid="continuous-reader"]')
    if (!host) return
    const view = continuousView(host)
    // Book scroll paints the neighbouring chapters too: the first sentence on screen may be in one of them.
    const blocks = host.dataset.bookScroll ? Array.from(host.querySelectorAll<HTMLElement>('[data-book-scroll-chapter]')) : [host]
    const texts = new Map<number, SentenceStartTest>()
    const startsIn = (chapter: number) => {
      let test = texts.get(chapter)
      if (!test) {
        test = sentenceStartTest(chapter === book.chapterNumber ? book.paragraphs : bookScrollTexts.texts.get(chapter)?.paragraphs ?? [])
        texts.set(chapter, test)
      }
      return test
    }
    const words: ScreenWord[] = []
    for (const block of blocks) {
      const chapterNumber = block === host ? book.chapterNumber : Number(block.dataset.bookScrollChapter)
      const box = block.getBoundingClientRect()
      if (!Number.isFinite(chapterNumber) || box.bottom <= view.top || box.top >= view.bottom) continue
      for (const line of block.querySelectorAll<HTMLElement>('p.lab-hearing-line')) {
        const lineBox = line.getBoundingClientRect()
        if (lineBox.bottom <= view.top || lineBox.top >= view.bottom) continue
        for (const word of line.querySelectorAll<HTMLElement>(':is([data-testid="lab-word"],[data-testid="lab-opening-word"])[data-paragraph-index][data-word-index]')) {
          const rect = word.getBoundingClientRect()
          words.push({ chapterNumber, paragraphIndex: Number(word.dataset.paragraphIndex), wordIndex: Number(word.dataset.wordIndex), top: rect.top, bottom: rect.bottom })
        }
      }
    }
    const place = firstSentenceStartOnScreen(words, view, (paragraphIndex, wordIndex, chapter) => startsIn(chapter ?? book.chapterNumber)(paragraphIndex, wordIndex))
      ?? { ...continuousVisibleRef.current, chapterNumber: book.chapterNumber }
    const chapter = place.chapterNumber ?? book.chapterNumber
    // A neighbour becomes the reader's own where it stands first, as a tap on its words does; then the voice moves.
    actOnChapterRef.current(chapter, () => { void seekAudioToWordRef.current(place.paragraphIndex, place.wordIndex) })
  }, [book.chapterNumber, book.paragraphs, bookScrollTexts.texts, continuousReader, continuousView, readingPageIndex, readingPages, seekAudioToWord])

  /** The gutter ▶ beside a paragraph: the voice starts at its first word, playing (from a stop it starts there). */
  const listenFromParagraph = useCallback((chapter: number, paragraphIndex: number) => {
    actOnChapterRef.current(chapter, () => {
      if (listenPlayingRef.current || listenRef.current.isPending()) { void seekAudioToWordRef.current(paragraphIndex, 0); return }
      startHearingAtRef.current({ paragraphIndex, wordIndex: 0 })
    })
  }, [])
  const seekAudioToWordRef = useRef(seekAudioToWord)
  seekAudioToWordRef.current = seekAudioToWord
  const listenRef = useRef(listen)
  listenRef.current = listen
  const startHearingAtRef = useRef((at: { paragraphIndex: number; wordIndex: number }) => startHearing({ force: true, at }))
  startHearingAtRef.current = at => startHearing({ force: true, at })
  /** Book scroll's act-on-a-neighbour (set where it is defined, below). */
  const actOnChapterRef = useRef<(chapter: number, run: () => void) => void>((_chapter, run) => run())

  // Vocabulary hints are read when a clip is sent, so they follow the open
  // chapter. A reader's own file sends none: its names stay on the device.
  const dictationBookRef = useRef(book)
  dictationBookRef.current = book
  // Dictation writes to the chat and card composer, or, started from the desktop bar's Ask field, to that field.
  const deskDictationRef = useRef<((text: string) => void) | null>(null)
  const dictation = useLabDictation(book.bookId || 'bible', text => { const desk = deskDictationRef.current; if (desk) desk(text); else setDraft(text) }, {
    signedIn,
    getAuthToken: () => authToken ?? readSupabaseAccessToken(),
    getKeyterms: () => {
      const current = dictationBookRef.current
      return privateBook ? [] : buildDictationKeyterms({
        bookId: current.bookId || 'bible',
        chapters: current.chapters,
        paragraphs: current.paragraphs,
        cast: current.cast,
        chapterTitle: current.chapterTitle,
      })
    },
    language: allBookEditions.find(edition => edition.key === prefs.primaryEdition)?.language || 'en',
  })

  const handleMic = useCallback(() => {
    if (FREE_MODE) return // no dictation in free reading mode (freeMode.ts); its buttons are not drawn
    deskDictationRef.current = null
    dictation.toggle(draftStore.get())
  }, [dictation, draftStore])
  const dictateDeskAsk = useCallback((current: string, onText: (text: string) => void) => {
    if (dictation.state !== 'idle' && deskDictationRef.current) { dictation.stop(); deskDictationRef.current = null; return }
    deskDictationRef.current = onText
    dictation.toggle(current)
  }, [dictation])

  const openPhoneAsk = useCallback(() => {
    interruptHearForAsk()
    setPhoneAskOpen(true)
    setInTheBookOpen(false)
    setPeekBook(false)
  }, [interruptHearForAsk])

  /** Where the dialogue began, captured before anything the call does can move it. */
  const captureCallAnchor = useCallback(() => {
    callAnchorRef.current = {
      bookId: book.bookId || 'bible',
      chapterNumber: book.chapterNumber,
      pageIndex: readingPageIndexRef.current,
      paragraphIndex: placeRef.current.paragraphIndex,
      wordIndex: placeRef.current.wordIndex,
    }
  }, [book.bookId, book.chapterNumber])

  /**
   * Give the reading place back. Same book only, and only when the call
   * actually moved it — a restore that would be a no-op writes nothing.
   */
  const restoreCallAnchor = useCallback(() => {
    const anchor = callAnchorRef.current
    callAnchorRef.current = null
    const restore = labCallRestore(anchor, {
      bookId: book.bookId || 'bible',
      chapterNumber: book.chapterNumber,
      pageIndex: readingPageIndexRef.current,
    })
    if (restore.kind === 'none') return
    const place = { paragraphIndex: restore.paragraphIndex, wordIndex: restore.wordIndex }
    if (restore.kind === 'page') {
      placeRef.current = place
      pageAnchorRef.current = place
      readingPageIndexRef.current = restore.pageIndex
      readerStateRef.current = { ...readerStateRef.current, pageIndex: restore.pageIndex }
      setReadingPageIndex(restore.pageIndex)
      notePlace('mode-change', place)
      return
    }
    // A chapter move: hand the landing effect the page and place to restore.
    // goToChapter clears both refs as it enters the chapter, so they are set
    // right after that, before the chapter is shown.
    void goToChapter(restore.chapterNumber, 'start', false, undefined, false, () => {
      restorePlaceRef.current = restoreTargetIn(place, labRestoreChapterKey(book.bookId, restore.chapterNumber))
      restorePageRef.current = restore.pageIndex
      placeRef.current = place
    })
  }, [book.bookId, book.chapterNumber, goToChapter, notePlace])

  const startCallVoice = useCallback(() => {
    void ask.startVoice().then((started) => {
      // A cancelled older attempt must not close Reconnect or a newer call.
      // A start the account policy or the microphone refused leaves nothing to
      // show a call for; the notice already says why.
      if (started === false && !nr) setCallOpen(false)
    })
  }, [ask])

  const handleTalk = useCallback(() => {
    if (FREE_MODE) return // no Talk in free reading mode (freeMode.ts); its buttons are not drawn
    // A reader's own book too (2026-10-08): the session hears the passage on
    // screen and the recent conversation, never the chapter (useLabAsk).
    dictation.stop()
    setTocOpen(false)
    // Talk is an explicit audio start: it keeps unlocking narration on every device.
    interruptHearForAsk({ alwaysUnlock: true })
    captureCallAnchor()
    setCallAwaitingConnection(true)
    setChrome('talking')
    setPhoneAskOpen(false)
    setDesktopAskOpen(false)
    setInTheBookOpen(false)
    setPeekBook(false)
    setCallMinimized(false)
    setCallParagraph(focusParagraph ?? placeRef.current.paragraphIndex)
    setCallOpen(true)
    startCallVoice()
  }, [captureCallAnchor, dictation.stop, focusParagraph, interruptHearForAsk, startCallVoice])

  // A move the conversation makes (a jump to a paragraph) moves the tint.
  useEffect(() => {
    if (!callOpen || focusParagraph == null) return
    setCallParagraph(focusParagraph)
  }, [callOpen, focusParagraph])

  /** The call's own end: stop the session, close the surface, give the place back. */
  const endCall = useCallback(() => {
    setCallOpen(false)
    setCallMinimized(false)
    ask.stopVoice()
    ask.setMicMuted(false)
    resumeListenAfterAsk()
    restoreCallAnchor()
  }, [ask, restoreCallAnchor, resumeListenAfterAsk])

  endCallRef.current = endCall
  useEffect(() => { if (!callOpen) setNrTalkMove(null) }, [callOpen])

  // A guest's two-minute Talk trial ran out: the call closes (its place given
  // back) and the account sheet opens; closing the sheet returns to reading
  // the way a held-back Talk does (closeAccountPrompt).
  talkTrialEndedRef.current = () => {
    setCallOpen(false)
    setCallMinimized(false)
    ask.setMicMuted(false)
    restoreCallAnchor()
    setAccountPrompt({ action: 'voice' })
  }

  const reconnectCall = useCallback(() => {
    ask.stopVoice()
    setCallAwaitingConnection(true)
    startCallVoice()
  }, [ask, startCallVoice])

  const toggleCallMute = useCallback(() => {
    ask.setMicMuted(!ask.micMuted)
  }, [ask])

  const handleChat = useCallback(() => {
    setAskFresh(null)
    setContentsConversation(null)
    setTocOpen(false)
    if (!showPhoneChrome) {
      if (desktopAskOpen && chrome !== 'talking') {
        // A minimized chat is restored, not replaced.
        if (desktopChatMinimized) { setDesktopChatMinimized(false); return }
        resumeListenAfterAsk()
        return
      }
      if (callOpen) {
        // Chat chosen during a desktop call: the call ends here (its place
        // given back), and the companion opens as Chat in its stead. Audio
        // the call interrupted stays paused for Chat and resumes on close.
        setCallOpen(false)
        setCallMinimized(false)
        ask.setMicMuted(false)
        restoreCallAnchor()
        setChrome(current => (current === 'talking' ? 'reading' : current))
      }
      interruptHearForAsk()
      setDesktopAskOpen(true)
      if (ask.voiceActive) ask.stopVoice()
      return
    }
    stayInAskRef.current = true
    // The phone sheet opens on the conversation, scrolled to the newest
    // message, with no focus(): a programmatic focus raises the keyboard
    // over the thread. The reader taps the field when they want to type.
    // Talk → Chat, the account sheet handing a draft back, and Ask about
    // all come through here or openPhoneAsk and stay unfocused as well.
    openPhoneAsk()
    if (ask.voiceActive) ask.stopVoice()
    else stayInAskRef.current = false
  }, [ask, callOpen, chrome, desktopAskOpen, desktopChatMinimized, interruptHearForAsk, openPhoneAsk, restoreCallAnchor, resumeListenAfterAsk, showPhoneChrome])

  /** The chat, open (never toggled shut), for a figure the reader asks about. */
  const openChatForFigure = useCallback(() => {
    setFigureCard(null)
    setContentsConversation(null)
    setTocOpen(false)
    if (!showPhoneChrome) {
      interruptHearForAsk()
      setDesktopAskOpen(true)
      if (ask.voiceActive) ask.stopVoice()
      return
    }
    openPhoneAsk()
  }, [ask, interruptHearForAsk, openPhoneAsk, showPhoneChrome])
  const explainFigure = useCallback((figure: LabFigure) => {
    openChatForFigure()
    void ask.sendTyped('Explain this figure.', undefined, undefined, {
      highlightedText: figureReadingText(figure),
      image: () => figureImageBlock(figure),
    })
  }, [ask, openChatForFigure])
  const askAboutFigure = useCallback((figure: LabFigure) => {
    openChatForFigure()
    setAskFresh({ bookId: book.bookId || 'bible', since: Date.now() })
    setAskAttachment({ bookId: book.bookId || 'bible', text: figureReadingText(figure), figure })
    setDraft('')
  }, [book.bookId, openChatForFigure])

  useEffect(() => { setNotebookReturn(null) }, [book.bookId, prefs.primaryEdition])
  // A Notebook jump offers "Back to reading" to the place it left. The origin
  // is taken before the jump moves the reader, and set again after it: the
  // jump itself goes through openContentsPassage, which dismisses the offer for
  // every other Contents or search choice. A second Notebook jump keeps the
  // first origin.
  const openFromNotebook = (place: ContentsPlace, flash?: PhoneCardRange['range']) => {
    const origin = notebookReturn ?? {
      bookId: book.bookId || 'bible', editionKey: prefs.primaryEdition,
      chapterNumber: book.chapterNumber, ...placeRef.current,
    }
    openContentsPassage(place, undefined, false, flash)
    setNotebookReturn(origin)
  }
  const openContentsPassage = useCallback((place: ContentsPlace, chat?: ChatConversation, chapterOnly = false, flash?: PhoneCardRange['range']) => {
    const bookId = book.bookId || 'bible'
    if (!book.chapters.some(ch => ch.number === place.chapterNumber) || (chat && chat.bookId !== bookId)) return
    // A title page in front goes: over the chapter chosen it hid the text and held its place back (28 Dec 2026).
    setNrFront(null)
    const chapter = book.chapters.find(ch => ch.number === place.chapterNumber)!
    const remembered = chapterOnly ? recentChapterPlace(readPositionState(), bookId, chapter, prefs.primaryEdition) : null
    nrChosenRef.current += 1
    setNotebookReturn(null)
    if (place.chapterNumber !== book.chapterNumber && readToEndRef.current === book.chapterNumber && !temporaryHold) markChapterFinished(book.chapterNumber)
    setTocOpen(false)
    setPhoneAskOpen(false)
    setDesktopAskOpen(false)
    setContentsConversation(chat || null)
    if (chat) interruptHearForAsk()
    if (mobileCompareActive) handleMobileCompare()
    setContentsTarget({ ...place, bookId, navigation: chapterNavigationRef.current + (place.chapterNumber !== book.chapterNumber ? 1 : 0), within: place.chapterNumber === book.chapterNumber, chapterOnly, chat, flash })
    if (place.chapterNumber !== book.chapterNumber) {
      if (listen.playing && !chat) void browseToChapter(place.chapterNumber, 'start')
      else {
        void goToChapter(place.chapterNumber, 'start')
        // Continuing a conversation pauses playback through its source move.
        if (chat) { keepPlayingChapterRef.current = null; setAudioChapterTransitioning(false) }
      }
    }
    setRecentChapterReturn(remembered ? { ...remembered, libraryBookId: bookId } : null)
  }, [book.bookId, book.chapterNumber, book.chapters, browseToChapter, goToChapter, handleMobileCompare, interruptHearForAsk, listen.playing, markChapterFinished, mobileCompareActive, readPositionState, prefs.primaryEdition, temporaryHold])

  useEffect(() => {
    if (!contentsTarget || tocOpen || initialResolving) return
    if (contentsTarget.navigation !== chapterNavigationRef.current || contentsTarget.bookId !== (book.bookId || 'bible')) { setContentsTarget(null); return }
    if (contentsTarget.chapterNumber !== book.chapterNumber || mobileCompareActive) return
    if (chapterCoverTitle && !contentsTarget.chapterOnly) { setChapterCoverTitle(null); return }
    if (!continuousReader && !chapterCoverTitle && !pagesStableRef.current) return
    const paragraphIndex = Math.max(0, Math.min(book.paragraphs.length - 1, contentsTarget.paragraphIndex))
    const wordIndex = Math.max(0, Math.min(Math.max(0, (book.paragraphs[paragraphIndex] || '').split(/\s+/).length - 1), contentsTarget.wordIndex))
    const place = { paragraphIndex, wordIndex }
    const pageIndex = contentsTarget.chapterOnly ? 0 : pageIndexForPlace(readingPages, paragraphIndex, wordIndex)
    placeRef.current = place
    if (continuousReader) {
      // A jump inside the chapter on screen is a navigation of its own, as a layout switch is: the Margin reader lands
      // on its anchor even when that is the anchor it last landed on. Searching "Psalm 23" from further down Psalm 23
      // set the place to 0:0 and left the page where it was (read-through 2, bug A).
      if (contentsTarget.within) { chapterNavigationRef.current += 1; dropRemoteResume() }
      setContinuousAnchor(place)
    }
    pageAnchorRef.current = place
    readingPageIndexRef.current = pageIndex
    readerStateRef.current = { ...readerStateRef.current, pageIndex }
    setReadingPageIndex(pageIndex)
    setFocusParagraph(paragraphIndex)
    // The contents overlay suspended writes. Commit only the loaded, coherent
    // destination, never the book/range that was merely browsed in the menu.
    notePlace('chapter-jump', place)
    if (contentsTarget.chat) {
      setPhoneAskOpen(showPhoneChrome)
      setDesktopAskOpen(!showPhoneChrome)
    }
    if (contentsTarget.flash) setNotebookFlash({ chapterNumber: contentsTarget.chapterNumber, range: contentsTarget.flash })
    setContentsTarget(null)
  }, [book.bookId, book.chapterNumber, book.paragraphs, chapterCoverTitle, contentsTarget, initialResolving, mobileCompareActive, nativePagesRevision, notePlace, readingPages, settleIndex, showPhoneChrome, tocOpen, continuousReader])

  const furtherPlaceShown = !!furtherPlace && !initialResolving && !readerLoadError && !contentsTarget && !tocOpen && !phoneAsk
    && !desktopAskOpen && !notebookCard && !mobileCompareActive && !listen.playing
    && furtherPlace.libraryBookId === (book.bookId || 'bible')
    && furtherPlace.fromChapter === book.chapterNumber
    && book.chapters.some(chapter => chapter.number === furtherPlace.place.sequentialChapter)
  useEffect(() => {
    if (!furtherPlace) { furtherPlaceSeenRef.current = false; return }
    if (furtherPlaceShown) { furtherPlaceSeenRef.current = true; return }
    // Once offered it belongs to that chapter of that book: gone when the reader has gone somewhere else.
    if (furtherPlaceSeenRef.current && !initialResolving
      && (furtherPlace.libraryBookId !== (book.bookId || 'bible') || furtherPlace.fromChapter !== book.chapterNumber)) setFurtherPlace(null)
  }, [book.bookId, book.chapterNumber, furtherPlace, furtherPlaceShown, initialResolving])

  const [notebookFlash, setNotebookFlash] = useState<{ chapterNumber: number; range: PhoneCardRange['range'] } | null>(null)
  useEffect(() => {
    if (!notebookFlash || notebookFlash.chapterNumber !== book.chapterNumber) return
    const clear = flashNotebookPassage(document.querySelector('[data-testid="lab-root"]'), notebookFlash, book.chapterNumber)
    const timer = window.setTimeout(() => setNotebookFlash(null), 1800)
    return () => { window.clearTimeout(timer); clear() }
  }, [notebookFlash, book.chapterNumber, book.bookId])

  const returnToContents = useCallback(() => {
    setPhoneAskOpen(false)
    setDesktopAskOpen(false)
    setTocOpen(true)
  }, [])

  // Desktop keeps the autofocus: when the companion opens as Chat (from the
  // rail, from a Talk that fell back to Chat, from Ask about) the caret goes
  // to the composer — but only on a fine-pointer surface. A tablet showing
  // the desktop layout would get the keyboard instead, so it is left alone.
  const desktopChatOpen = !showPhoneChrome && desktopAskOpen && chrome !== 'talking'
  const desktopChatWasOpenRef = useRef(false)
  useEffect(() => {
    const wasOpen = desktopChatWasOpenRef.current
    desktopChatWasOpenRef.current = desktopChatOpen
    if (!desktopChatOpen || wasOpen) return
    const pointerFine = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: fine)').matches
      : null
    const autofocus = labShouldAutofocusComposer({
      phoneChrome: showPhoneChrome,
      pointerFine,
      maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
    })
    if (autofocus) askInputRef.current?.focus({ preventScroll: true })
  }, [desktopChatOpen, showPhoneChrome])

  const handleBarListen = useCallback(() => {
    if (listen.isPending()) { listen.pause(); return }
    if (phoneAskOpen || chrome === 'talking') {
      resumeListenAfterAsk()
      return
    }
    if (mobileCompareActive) {
      toggleMobileCompareByReader()
      return
    }
    if (chrome === 'hearing') {
      if (listen.playing) {
        // The phone Pause control is also the explicit return to the reading
        // surface. Reuse the full transition so the visible page, persisted
        // place and contextual Chat/Talk return label stay coherent.
        startHearing()
        return
      }
      startHearing({ force: true })
      return
    }
    startHearing()
  }, [chrome, listen, mobileCompareActive, phoneAskOpen, resumeListenAfterAsk, startHearing, toggleMobileCompareByReader])

  // ── Chrome V2 ────────────────────────────────────────────────────────
  const accountId = authUser?.id ?? null

  const openSuperMenu = useCallback(() => {
    setTocOpen(false)
    // A request due: its row leads the menu for this open, and the requests count as seen (the dot goes).
    const request = followRequests.due && requestDotUser ? menuRequest(followRequests.rows, readSeenRequests(requestDotUser)) : null
    setMenuRequestShown(request ? { request, followBack: 'idle' } : null)
    if (request) markRequestsSeen(requestDotUser, followRequests.rows)
    setSuperMenuOpen(true)
  }, [followRequests.due, followRequests.rows, requestDotUser])
  useEffect(() => { if (!superMenuOpen) setMenuRequestShown(null) }, [superMenuOpen])
  // Follow back from the menu: the call Following you makes (POST /api/social/follow), answered in place.
  const followBackFromMenu = useCallback(async () => {
    const shown = menuRequestShown
    if (!shown || shown.request.others > 0 || shown.followBack === 'pending' || shown.followBack === 'done') return
    const handle = shown.request.first.handle
    const mark = (followBack: MenuFollowBack) => setMenuRequestShown(current => current && current.request.first.handle === handle ? { ...current, followBack } : current)
    mark('pending')
    const token = await readRequestToken().catch(() => null)
    const result = token ? await socialAction(token, 'follow', handle) : { ok: false as const, relation: undefined }
    if (result.ok) {
      settleFollowRequest(handle, result.relation ?? 'friend')
      mark('done')
    } else mark('failed')
  }, [menuRequestShown, readRequestToken, settleFollowRequest])
  // Several requests: Find readers, where Following you lists them (the account cards over the reader).
  const openRequestsFromMenu = useCallback(() => {
    setSuperMenuOpen(false)
    accountCardRef.current = 'find'
    setSuperSheet('account')
  }, [])

  const handleSuperToggle = useCallback(() => {
    if (superMenuOpen) setSuperMenuOpen(false)
    else openSuperMenu()
  }, [openSuperMenu, superMenuOpen])



  // The first view: the mark spins once per reader load, 400 ms after the
  // first page has laid out, and never over playing audio. `superFirstViewRef`
  // is the per-mount latch, so nothing that re-runs this effect later — a late
  // auth resolve, a re-layout — can arm it a second time in the same visit.
  // It is not persisted: a fresh load spins again. (It used to be once-ever
  // per identity, which with the identity flipping from device to account on
  // sign-in meant it replayed at the wrong moments and then never again.)
  const readerLaidOut = book.paragraphs.length > 0 && !initialResolving
  const readerReady = readerLaidOut
    && (continuousReader || !measuredPaging || nativeMeasuredContent === readerParagraphs || nativeHeadContent === readerParagraphs)
    && (!desktopPaging || desktopMeasuredKey === desktopLayoutKey)
  // The new reader paints the device's place while the account's is awaited (N-51): once the first cloud wait has
  // passed with no answer, that veiled page is the reader at rest.
  const nrPageLaidOut = !!newReader && book.paragraphs.length > 0
    && (continuousReader || !measuredPaging || nativeMeasuredContent === readerParagraphs || nativeHeadContent === readerParagraphs)
    && (!desktopPaging || desktopMeasuredKey === desktopLayoutKey)
  // The edition preference changes before its text. Compare the actual sources so the
  // outgoing page stays readable until LabPassage hides the incoming, unmeasured one.
  const nrPhoneText = nr && showPhoneChrome && measuredPaging ? chapterEditionKey(readerParagraphs) : undefined
  const nrPaintedPhone = useRef<{ bookId: typeof book.bookId; chapter: number; edition: string } | null>(null)
  useLayoutEffect(() => {
    if (!nrPhoneText) nrPaintedPhone.current = null
    else if (nrPageLaidOut) {
      nrPaintedPhone.current = { bookId: book.bookId, chapter: book.chapterNumber, edition: nrPhoneText }
      if (nrPhoneChapterTurnRef.current?.chapter === book.chapterNumber) nrPhoneChapterTurnRef.current = null
    }
  }, [nrPhoneText, nrPageLaidOut, book.bookId, book.chapterNumber])
  const nrPhoneEditionWait = !!nrPhoneText && !nrPageLaidOut && !initialResolving && !modern.wait && !readerLoadError
    && !!nrPaintedPhone.current && nrPaintedPhone.current.bookId === book.bookId
    && nrPaintedPhone.current.chapter === book.chapterNumber && nrPaintedPhone.current.edition !== nrPhoneText
  // A chapter already read here is laid out again for the page's new shape (a tablet or phone turned, the type changed):
  // its text is hidden until the whole chapter is, seconds for a long one, and the book stood empty meanwhile. The bars
  // of a chapter on its way stand in for it (N-11, with its 400 ms). Only a picture: the pages and the place are not touched.
  // So does the book's next chapter on the spread, once its text is here: a jump from Contents to a far chapter showed two
  // empty pages for seconds (28 Dec 2026). The phone holds its old page instead.
  // Where the old text has gone already (another chapter, or Scroll turned to the two pages) the bars stand after 180 ms,
  // so that a quick one shows none; the browser may time them itself while laying out keeps this page from drawing. A
  // tablet turned on its side, whose whole screen changes, shows them at once, and so does a chapter waited for already.
  const nrLaidOutChapter = useRef<string | null>(null)
  const nrLaidOutInScroll = useRef(continuousReader ? window.innerWidth : 0)
  const nrChapterShown = `${book.bookId || 'bible'}:${book.chapterNumber}`
  useLayoutEffect(() => { if (nrPageLaidOut && !initialResolving) { nrLaidOutChapter.current = nrChapterShown; nrLaidOutInScroll.current = continuousReader ? window.innerWidth : 0; nrLateChapter.current = null } }, [nrPageLaidOut, initialResolving, nrChapterShown, continuousReader])
  if (nrLoadingChapter) nrLateChapter.current = nrLoadingChapter.number
  const nrChapterLaying = desktopPaging && nrLaidOutChapter.current !== nrChapterShown && !!nrLaidOutChapter.current?.startsWith(`${book.bookId || 'bible'}:`)
  const nrRelayoutWait = !!nr && measuredPaging && !nrPageLaidOut && (nrChapterLaying || nrLaidOutChapter.current === nrChapterShown)
    && !initialResolving && !chapterCoverTitle && !modern.wait && !readerLoadError && !nrPhoneEditionWait
  const nrPhonePaged = !!nr && showPhoneChrome && measuredPaging && !desktopPaging && !mobileCompareActive
    && !chapterCoverTitle && !readerLoadError && !initialResolving && !modern.wait
  // This chapter's own last page, as painted: read on from here, it is the page a swipe back uncovers.
  useEffect(() => {
    if (!nrPhonePaged || userBook || nativeMeasuredContent !== readerParagraphs || !readingPages.length) return
    const endings = nrEndings.current
    endings.delete(book.chapterNumber)
    endings.set(book.chapterNumber, { key: nrEndingKey(book.chapterNumber), title: book.chapterTitle, paragraphs: readerParagraphs, page: readingPages[readingPages.length - 1], total: readingPages.length })
    for (const number of endings.keys()) { if (endings.size <= 3) break; endings.delete(number) }
  })
  // The page beside this one, drawn as this one is but deaf: NrPageSlide pictures it under a page folded from the finger.
  // Null whenever a swipe would do anything but turn to it at once; the swipe then turns when it ends, as a tap does.
  const nrPassageRef = useRef<ReactElement<ComponentProps<typeof LabPassage>> | null>(null)
  const nrGoPrevRef = useRef(goPrev)
  nrGoPrevRef.current = goPrev
  const nrNeighbourRef = useRef<(direction: 1 | -1) => NrNeighbour | null>(() => null)
  const nrPaperItemsRef = useRef<(wrap: HTMLElement, chapter: number | undefined, top: number) => HTMLElement[]>(() => [])
  const nrPrintNotes = useCallback((wrap: HTMLElement, chapter: number | undefined, top: number) => nrPaperItemsRef.current(wrap, chapter, top), [])
  const nrFrontFold = useRef<FrontFold>({ beside: null, taken: false, title: null }).current
  const nrEdgeTurn = useCallback((direction: 1 | -1 | 0) => {
    const onPageTurn = nrPhonePagedRef.current ? nrPassageRef.current?.props.onPageTurn : undefined
    if (direction) onPageTurn?.(direction)
    return !!onPageTurn
  }, [])
  const nrPhonePagedRef = useRef(false)
  nrPhonePagedRef.current = nrPhonePaged
  const nrNeighbour = useCallback((direction: 1 | -1) => nrNeighbourRef.current(direction), [])
  nrNeighbourRef.current = direction => {
    // The title pages over the reader fold as its own pages do, the last of them onto the page behind it.
    if (nrFrontFold.beside) {
      const front = nrPhonePaged && nrPageLaidOut ? nrFrontFold.beside(direction) : null
      return front && { chapter: book.chapterNumber, foot: null, ...front }
    }
    const passage = nrPassageRef.current
    if (!passage?.props.onPageTurn || !nrPhonePaged || !nrPageLaidOut || nativeHeadOnlyRef.current > 0 || nrReadTitlePair.current
      || (direction > 0 && modernBlocksNextRef.current)) return null
    const turn = () => { setReaderControlsVisible(false); if (direction > 0) goNextRef.current(); else nrGoPrevRef.current() }
    const deaf = { inertWords: true, pictured: true, keyboardSelection: false, selectingRange: null, chapterEnd: undefined, follow: { kind: 'none' as const }, playing: false, inlineHearingPaint: false,
      onPageTurn: undefined, onSelectionPageTurn: undefined, onSelectRange: undefined, onSelectingChange: undefined, onCrossChapterSelecting: undefined, onToggleControls: undefined, onSeekToWord: undefined }
    const pages = labNavPageList(pagesStableRef.current, workingPagesRef.current, readingPagesRef.current)
    const index = Math.max(0, Math.min(readingPageIndexRef.current, Math.max(0, pages.length - 1))) + direction
    if (pages[index]) {
      const figure = labBookPageEstimate({ currentPage: index + 1, totalPages: pages.length, chapterNumber: book.chapterNumber, chapterWeights: book.chapters, wordsPerPage: measuredWordsPerPage, bookWordCount }).page
      return { chapter: book.chapterNumber, foot: footProgressLabel ? readerNumber(uiLang, readerProgressMode === 'book' ? figure : index + 1) : null, turn,
        page: cloneElement(passage, { ...deaf, readingPage: pages[index], chapterEnd: index === pages.length - 1 && !book.chaptersProvisional ? passageChapterEnd() : undefined }) }
    }
    // Back from the book's first page: its title page, as it last stood.
    if (direction < 0 && nrTurnBackRef.current) {
      const title = nrFrontFold.title
      return title?.fits(book.bookId || 'bible', prefs.primaryEdition) ? { chapter: book.chapterNumber, foot: null, picture: title.picture, turn } : null
    }
    if (direction < 0) {
      // Back from a chapter's first page: the last page of the chapter before, unless a title page stands between them.
      const number = prevLabChapter(book.chapters, book.chapterNumber), ending = number == null ? undefined : nrEndings.current.get(number)
      if (number == null || !ending || ending.key !== nrEndingKey(number) || !nrSeam || nrHalfBackRef.current
        || (book.bookTitle === LAB_COPY.bookTitle && bibleBookOpeningTitle(book.chapters, book.chapterNumber))) return null
      const figure = readerProgressMode === 'book' ? labBookPageEstimate({ currentPage: ending.total, totalPages: ending.total, chapterNumber: number, chapterWeights: book.chapters, wordsPerPage: measuredWordsPerPage, bookWordCount }).page : ending.total
      return { chapter: number, foot: footProgressLabel ? readerNumber(uiLang, figure) : null, turn,
        page: <NewReaderSeamContext.Provider value={{ ...nrSeam, liveChapter: number, nextFacing: false }}>{cloneElement(passage, { ...deaf, readingPage: ending.page, chapterPages: [ending.page], paragraphs: ending.paragraphs, chapterTitle: ending.title,
          chapterNumber: number, highlights: highlightsApi.highlights.filter(mark => mark.chapterNumber === number), markedIndexes: new Set<number>(), footnotes: undefined, focusParagraph: null, discussedParagraph: null,
          chapterEnd: passageChapterEnd(number, ending.title) })}</NewReaderSeamContext.Provider> }
    }
    // On into the next chapter, unless a biblical book's title page stands between them (Anders, 26 Dec 2026: the half-title's
    // own flag is up on every Bible chapter on the phone, so no Bible chapter folded into the next).
    const first = nrAheadFirst.current
    if (!aheadText || aheadChapterNumber == null || first?.paragraphs !== aheadText.paragraphs || !nrAheadSeam || nextOpensBibleBook) return null
    return { chapter: aheadChapterNumber, foot: null, turn,
      page: <NewReaderSeamContext.Provider value={nrAheadSeam}>{cloneElement(passage, { ...deaf, readingPage: first.page, chapterPages: [first.page], paragraphs: aheadText.paragraphs, chapterTitle: aheadText.title,
        chapterNumber: aheadChapterNumber, highlights: highlightsApi.highlights.filter(mark => mark.chapterNumber === aheadChapterNumber), markedIndexes: new Set<number>(), footnotes: undefined, focusParagraph: null, discussedParagraph: null })}</NewReaderSeamContext.Provider> }
  }
  const nrPhoneChapterWait = nrPhonePaged && !nrPageLaidOut && nrPaintedPhone.current?.bookId === book.bookId
    && nrPaintedPhone.current?.chapter !== book.chapterNumber
  const nrFindingReady = nrPageLaidOut && nrWaited && initialResolving
  // The first landing under the book opening is drawn while the account is still asked (nothing is written meanwhile):
  // its finest drawings settle then too, so the board swings onto the finished book.
  const nrLandingLaidOut = nrPageLaidOut && nrFront?.mode === 'land' && nrFront.fresh
  const [nrSettledNow, setNrSettledNow] = useState(false)
  // A menu request during a slow load takes priority. Otherwise leave the
  // initial connection free for the chapter, its type and opening artwork.
  useEffect(() => {
    if (!nrPanelsPending) return
    if (tocOpen || bookSwitcherOpen || superMenuOpen || superSheet || nrEditionOpen) {
      requestNewReaderPanels()
      return
    }
    if (!readerReady && !nrFindingReady && !nrLandingLaidOut) return
    const frame = requestAnimationFrame(requestNewReaderPanels)
    return () => cancelAnimationFrame(frame)
  }, [nrPanelsPending, tocOpen, bookSwitcherOpen, superMenuOpen, superSheet, nrEditionOpen, readerReady, nrFindingReady, nrLandingLaidOut])
  // S7's panel-only parts (editions/later.ts) are asked for once the first page is up and has settled (a second on,
  // when the browser is idle); a panel that needs them sooner asks for them itself.
  useEffect(() => {
    if (!nr || !readerReady || selectionActions === 'unknown' || nrOpeningBusy) return
    let idle = 0
    const id = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(() => { void loadNewReaderLater() }, { timeout: 2000 })
      else void loadNewReaderLater()
    }, 1000)
    return () => { window.clearTimeout(id); if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle) }
  }, [nr, readerReady, selectionActions, nrOpeningBusy])
  // The book's finest drawings (its leaf edges, the board's weave and its deep shadows, newReader/realism) wait until
  // the reader has first been ready and the page is idle, so they add no work before it (TESTS.md V3); once drawn they
  // stay. A styling flag only: set on the root itself, so nothing renders again for it.
  useEffect(() => {
    const root = labRootRef.current
    if (!newReader || !root || root.dataset.nrSettled === 'true' || !(readerReady || nrFindingReady || nrLandingLaidOut)) return
    // With it come the paper stock's rules (newReader/realism/paperStock.ts), which draw nothing before this.
    const settle = () => { root.dataset.nrSettled = 'true'; setNrSettledNow(true); void import('./newReader/realism/paperStock').catch(() => {}) }
    // A first landing under the book opening, once ready, is hidden behind the flying book and the swing waits for its
    // finished plate: the next frame, not an idle moment. Behind a busy flight the idle wait ran to its 300 ms timeout
    // while the enlarged cover stood still (Anders's Macbeth recording, 30 Dec 2026). Not before ready: the plate's
    // drawing then held the reader's ready back by as long.
    if (nrLandingLaidOut && readerReady) {
      const frame = window.requestAnimationFrame(settle)
      return () => window.cancelAnimationFrame(frame)
    }
    if (typeof window.requestIdleCallback === 'function') {
      const idle = window.requestIdleCallback(settle, { timeout: 300 })
      return () => window.cancelIdleCallback(idle)
    }
    // On WebKit a returning spread is still behind the library until its plate
    // is painted. The words are ready, so give them a frame and begin the plate
    // instead of holding a finished page for the generic idle fallback.
    if (readerReady && root.dataset.nrEnter === 'hold') {
      const frame = window.requestAnimationFrame(settle)
      return () => window.cancelAnimationFrame(frame)
    }
    const timer = window.setTimeout(settle, 200)
    return () => window.clearTimeout(timer)
  }, [newReader, readerReady, nrFindingReady, nrLandingLaidOut])
  // The new reader's marking (slice S3) is asked for once the reader is ready (V3; newReaderMarkingSeam.ts).
  const nrAskMarking = !!nr && (readerReady || nrFindingReady) && selectionActions !== 'unknown' && !nrOpeningBusy
  // It waits a moment past the first page and then for an idle main thread, so its parse and the redraw it causes do
  // not land on the frames right after the reader says ready. The root says data-nr-marking="loading" meanwhile.
  useEffect(() => {
    if (!nrAskMarking || newReaderMarkingSettled()) return
    let idle = 0
    const idleWindow = window as Window & { requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number, cancelIdleCallback?: (handle: number) => void }
    const timer = window.setTimeout(() => {
      if (idleWindow.requestIdleCallback) idle = idleWindow.requestIdleCallback(() => { idle = 0; void loadNewReaderMarking() }, { timeout: 500 })
      else void loadNewReaderMarking()
    }, 200)
    return () => { window.clearTimeout(timer); if (idle) idleWindow.cancelIdleCallback?.(idle) }
  }, [nrAskMarking])
  // The account's place, once its chapter is on screen and settled: landed,
  // the watch ends; on another page (a stale map, a reflow), restore it again.
  // The reader acting first ends the watch: their page is the place.
  useEffect(() => {
    if (continuousReader) return
    const watch = restoreWatchRef.current
    if (!watch) return
    if (interactionCountRef.current > watch.interactions) { restoreWatchRef.current = null; return }
    if (!readerReady) return
    const view = restoreViewNow()
    if (restoreLanded(watch, view)) { restoreWatchRef.current = null; return }
    const index = restoreRetryIndex(watch, view, interactionCountRef.current)
    if (index === null) return
    watch.retries += 1
    const place = { paragraphIndex: watch.paragraphIndex, wordIndex: watch.wordIndex }
    pageAnchorRef.current = place
    placeRef.current = place
    readingPageIndexRef.current = index
    setReadingPageIndex(index)
  })
  // The first page fades in once, in the render that makes it visible. Not under the new reader's book opening
  // (newReader/opening/openingRun.ts, marked on <html> before this mounts): the board opens onto the page, already there.
  const [firstRevealDone, setFirstRevealDone] = useState(false)
  const [nrOpenedByMotion] = useState(() => newReader && typeof document !== 'undefined' && document.documentElement.hasAttribute('data-nr-book-opening'))
  // An immediate chapter turn can interrupt the first reveal before its timer.
  // Never run the opening fade a second time over the incoming text.
  useLayoutEffect(() => { if (nrPhoneChapterWait) setFirstRevealDone(true) }, [nrPhoneChapterWait])
  const firstReveal = readerReady && !firstRevealDone && !nrOpenedByMotion
  useEffect(() => {
    if (!readerReady) return
    firstPageShownRef.current = true
    setFirstPageShown(true)
    // The offline worker waits for this (registerReaderOffline.ts registerReaderOfflineAfterFirstPage).
    window.dispatchEvent(new Event(READER_FIRST_PAGE_EVENT))
    const timer = window.setTimeout(() => setFirstRevealDone(true), LAB_FIRST_REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [readerReady])
  useEffect(() => {
    if (!readerReady) return
    markReaderLoadTrace('pagination_ready', { outcome: 'success' })
    return afterLabPaint(() => {
      const passage = [...(labRootRef.current?.querySelectorAll<HTMLElement>('.lab-passage') ?? [])]
        .find(element => !element.closest('.lab-page-measure') && element.getBoundingClientRect().height > 0)
      if (passage) markReaderLoadTrace('first_visible_passage', { outcome: 'success' })
    })
  }, [readerReady])
  useEffect(() => {
    if (!readerLaidOut) return
    if (superFirstViewRef.current) return
    const timer = window.setTimeout(() => {
      if (superFirstViewRef.current || listenPlayingRef.current) return
      superFirstViewRef.current = true
      setSuperFirstView(true)
    }, LAB_SUPER_FIRST_VIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [readerLaidOut])

  // The version pill leaves on a clock, not on animationend: a clock still
  // runs when the animation was cut short, and it is the same clock in both
  // motion settings. Its length is the animation's.
  useEffect(() => {
    if (!versionPill) return
    const timer = window.setTimeout(() => {
      setVersionPill(current => current?.nonce === versionPill.nonce ? null : current)
    }, LAB_V2_VERSION_PILL_MS)
    return () => window.clearTimeout(timer)
  }, [versionPill])

  const handleFirstViewEnd = useCallback(() => {
    setSuperFirstView(false)
  }, [])

  const closePhoneAsk = useCallback(() => {
    setDraft('')
    setAskAttachment(null)
    if (callOpen) endCall()
    else resumeListenAfterAsk()
  }, [callOpen, endCall, resumeListenAfterAsk])

  // Escape closes the Chat panel like every other sheet, on the phone as well
  // as the desktop — a phone with a hardware or Bluetooth keyboard is a real
  // reader, so this is not gated on pointer type. A menu, a settings sheet,
  // the contents, a card, a prompt or a call already answer Escape for
  // themselves and are left to it: while one of them is in front, this stays
  // out of the way and the layer on top closes first. The composer's own
  // unsent draft is discarded when the discussion surface is left.
  const chatPanelEscapes = chrome !== 'talking'
    && (showPhoneChrome ? phoneAskOpen : desktopAskOpen)
    && !superMenuOpen && superSheet === null && !tocOpen && !inTheBookOpen && !callOpen && selectionPopup == null
    && !speedPopoverOpen && accountPrompt == null
  useEffect(() => {
    if (!chatPanelEscapes) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      dictation.stop()
      closePhoneAsk()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chatPanelEscapes, closePhoneAsk, dictation])

  const handleAsk = useCallback((value: string) => {
    if (isResumeListenCommand(value)) {
      setDraft('')
      resumeListenAfterAsk()
      return
    }
    interruptHearForAsk()
    setDesktopAskOpen(true)
    const attachment = askAttachment?.bookId === book.bookId ? askAttachment : null
    const figure = attachment?.figure
    // In an Ask: the first question starts its conversation, follow-ups continue it.
    const fresh = askFresh && askFresh.bookId === (book.bookId || 'bible') ? askFresh : null
    const freshConversation = fresh ? freshAskConversation(ask.turns, fresh) : null
    void ask.sendTyped(value, undefined, undefined, {
      ...(fresh ? { conversationId: freshConversation, fresh: !freshConversation } : {}),
      highlightedText: attachment?.text, sourceLocation: attachment?.sourceLocation,
      ...(figure ? { image: () => figureImageBlock(figure) } : {}),
      onAccepted: () => {
        setDraft('')
        setAskAttachment(null)
      },
    })
  }, [ask, askAttachment, askFresh, book.bookId, interruptHearForAsk, resumeListenAfterAsk])

  const handleChapterChat = useCallback((kind: 'discuss' | 'prepare' | 'preview') => {
    if (ask.typedLoading || initialResolving || book.chaptersProvisional) return
    if (privateBook) {
      // A user book's chapter actions are ordinary questions about the
      // chapter on screen: its text goes with them, nothing is looked up.
      dictation.stop()
      interruptHearForAsk()
      setDesktopAskOpen(true)
      if (showPhoneChrome) setPhoneAskOpen(true)
      void ask.askAboutChapter(CHAPTER_CHAT_MESSAGES[kind])
      return
    }
    // Capture one coherent tuple before opening Chat or awaiting a chapter fetch.
    const request = createChapterChatRequest(kind, {
      bookId: book.bookId || 'bible', bookTitle: book.bookTitle, bookAuthor: book.bookAuthor,
      ...withAuthorship(authorshipOf?.(book.chapterNumber)),
      editionKey: readerEditionKey, editionLabel: editionLabelFor(readerEditionKey, allBookEditions),
      chapterNumber: book.chapterNumber, chapterLabel: book.chapterLabel,
      paragraphs: readerParagraphs, paragraphIndex: placeRef.current.paragraphIndex,
      chapterCount: book.chapters.length,
    }, book.chapters)
    if (!request) return
    if (kind === 'discuss') request.activity = {
      questions: ask.turns.filter(turn => turn.role === 'user' && turn.chapterNumber === book.chapterNumber && (!turn.bookId || turn.bookId === book.bookId) && !turn.chapterAction).map(turn => turn.content).slice(-3),
      highlights: recapHighlightPassages(highlightsApi.allHighlights, { bookId: book.bookId, chapterNumber: book.chapterNumber, editionKey: readerEditionKey, paragraphs: readerParagraphs }),
    }
    dictation.stop()
    interruptHearForAsk()
    setDesktopAskOpen(true)
    if (showPhoneChrome) setPhoneAskOpen(true)
    void ask.sendTyped(CHAPTER_CHAT_MESSAGES[kind], request)
  }, [ask, initialResolving, book, readerParagraphs, readerEditionKey, bookEditions, dictation, interruptHearForAsk, showPhoneChrome, highlightsApi.allHighlights, privateBook])

  // Free reading mode: the AI cards this page has already counted against the device's free actions (freeModeAiRows.ts).
  const freeModeAiMadeRef = useRef(new Set<string>())
  const openChapterNotes = useCallback((kind: ChapterNotesKind, chapterNumber = book.chapterNumber, from: 'pill' | 'menu' = 'menu', as?: 'summary', at?: 'end', titlePage?: boolean, wholeBook?: string, wholeEdition?: boolean) => {
    if (initialResolving || book.chaptersProvisional) return
    const chapter = book.chapters.find(item => item.number === chapterNumber)
    // A reader's own book: Primer and Recap are made from this device's text of the chapter (userBook/ownChapterNotes.ts),
    // as the margin reader's own-book pills are; Tinct's chapter notes are made and cached on the server from its own
    // editions. The pills only: Summarize in the t menu stays a recap in the chat (One Tinct, 22 Oct 2026).
    const ownParagraphs = privateBook && chapterNumber === book.chapterNumber ? book.paragraphs : null
    if (privateBook && (kind === 'sofar' || (kind === 'end' && from !== 'pill') || !ownParagraphs?.length)) {
      setSuperMenuOpen(false)
      if (kind !== 'primer' && chapterNumber === book.chapterNumber) handleChapterChat('discuss')
      return
    }
    // A biblical book's title page: the whole book's card ("Primer · Colossians"), scope `book:<name>` (16 Dec 2026).
    // The book's own title page: the whole edition's Summary ("Summary · Moby Dick"), scope `whole` (18 Dec 2026).
    const label = wholeEdition ? book.bookTitle || 'This book' : wholeBook ?? (chapter?.title || `Chapter ${chapterNumber}`).split(/\s+[—–:]\s+/)[0]
    // The sheets carry the names the page uses for them: the heading's ✧ Primer, the chapter end's ✧ Recap (Anders, 10 Oct 2026).
    // 'sofar' is the chapter pill's Summary (start actions, 9 Nov 2026).
    // The chapter pill's Summary is the whole chapter, the chapter end's Recap under the pill's own name (Anders, 11 Nov 2026).
    const title = chapterNotesTitle(kind, label, as)
    const request: ChapterNotesRequest = {
      bookId: book.bookId || 'bible', editionKey: readerEditionKey, chapterNumber, kind, bookTitle: book.bookTitle,
      ...(kind === 'sofar' ? { paragraphIndex: Math.max(0, placeRef.current.paragraphIndex) } : {}),
      ...(wholeEdition && kind === 'end' ? { scope: WHOLE_BOOK_SCOPE } : wholeBook && kind !== 'sofar' ? { scope: bookScope(wholeBook) } : {}),
    }
    dictation.stop()
    setSuperMenuOpen(false)
    // Free reading mode (freeModeAiRows.ts): a chapter card is one of the device's free AI actions, counted here,
    // whatever opened it, before the card can ask for anything; once they are used, the account sheet instead. A
    // card this device already holds (as the sheet looks it up, with the reader's AI settings) is shown uncounted.
    if (FREE_MODE) {
      const ai = aiPrefsFor(kind === 'primer' ? 'primer' : 'summary')
      const outcome = pressFreeModeAiRow({
        key: `${request.scope ? `${request.scope}:` : ''}${freeModeAiRowKey(kind === 'end' ? 'summary' : kind, request)}`, made: freeModeAiMadeRef.current,
        held: !!storedChapterNotes(ai ? { ...request, ai } : request),
      })
      if (outcome === 'account') { setAccountPrompt({ action: 'chat' }); return }
    }
    // A chapter link replaces any title-page Primer left open over the first chapter.
    if (nr) setBookAction(null)
    setChapterNotes({
      ...(continuousReader ? {railAnchor: from === 'pill' ? marginChapterBoundary(readerParagraphs, kind === 'end' && (as !== 'summary' || at === 'end')) ?? undefined : {paragraphIndex:placeRef.current.paragraphIndex,fromWord:placeRef.current.wordIndex ?? 0}} : {}),
      title,
      ...(as ? { as } : {}),
      ...(at === 'end' ? { atEnd: true } : {}),
      ...(titlePage ? { titlePage: true } : {}),
      request,
      ...(privateBook && ownParagraphs ? { own: { bookTitle: book.bookTitle || 'Your book', bookAuthor: book.bookAuthor || '', chapterNumber, chapterTitle: chapter?.title || book.chapterLabel || label, paragraphs: ownParagraphs, chapters: book.chapters.map(item => ({ number: item.number, title: item.title })) } } : {}),
    })
  }, [book, dictation, initialResolving, readerEditionKey, privateBook, handleChapterChat, continuousReader, readerParagraphs, nr])

  // Chat and Talk carry the card into the conversation the reader chose.
  const continueChapterNotes = useCallback((mode: 'chat' | 'talk', title: string, beats: ChapterNotesBeat[] | null) => {
    const notes = chapterNotes
    setChapterNotes(null)
    if (notes && beats) ask.keepExplanation(title, chapterNotesText(title, beats), Math.max(0, placeRef.current.paragraphIndex), { bookId: notes.request.bookId, chapterNumber: notes.request.chapterNumber || book.chapterNumber })
    if (mode === 'chat') handleChat()
    else { ask.primeVoice(); requestAnimationFrame(() => handleTalk()) }
  }, [ask, chapterNotes, handleChat, handleTalk])

  // Catch me up hands what it showed to Chat or Talk the way Explain and
  // chapter notes do: kept as a shown explanation, then the companion opens.
  // The sheet never moved the reader, so the place is the one it opened at.
  const continueCatchUp = useCallback((mode: 'chat' | 'talk', text: string) => {
    setSuperSheet(null)
    if (text) ask.keepExplanation(CATCH_UP_TITLE, text, Math.max(0, placeRef.current.paragraphIndex), { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber })
    if (mode === 'chat') handleChat()
    else { ask.primeVoice(); requestAnimationFrame(() => handleTalk()) }
  }, [ask, book.bookId, book.chapterNumber, handleChat, handleTalk])

  // AI settings: its own dialog (openAiSettingsLayer), from the t menu's row and the desktop command alike.
  // `angle`: a "Set reading angle" entry opens on This book with the caret in the reading angle (Anders, 11 Nov 2026).
  const openAiSettings = useCallback((angle = false, from: 'menu' | 'direct' = 'menu') => {
    // The new reader (newReader/ai/settings, part c of S4): a sub-panel of the t menu in S2's frame (F171–F176), a card
    // on the phone. Never today's full-screen dialog under the new reader, even before the panel's code has arrived: the
    // panel is drawn the moment it does (12 Dec 2026: Profile's AI settings row opened that dialog, with no card and no way out).
    if (nrOnRef.current) { setNrAiSettings({ tab: angle ? 'this-book' : 'general', focusAngle: angle, from }); return }
    void import('./openAiSettingsLayer').then(layer => layer.openAiSettingsLayer({
      dark: resolvedDarkMode, phone: showPhoneChrome, userId: authUser?.id ?? null,
      book: { id: book.bookId || 'bible', title: book.bookTitle || '' },
      ...(angle ? { tab: 'book' as const, focusAngle: true } : {}),
      dictation: { signedIn, getAuthToken: () => authToken ?? readSupabaseAccessToken() },
    }))
  }, [resolvedDarkMode, showPhoneChrome, authUser?.id, book.bookId, book.bookTitle, signedIn, authToken])
  const openAiSettingsRef = useRef(openAiSettings)
  openAiSettingsRef.current = openAiSettings
  const handleSuperMenuSelect = useCallback((id: LabSuperMenuId, from: 'menu' | 'elsewhere' = 'menu') => {
    setSuperMenuOpen(false)
    // Sprog: its choices, in the settings sheet (free mode keeps it too: /nudansk opens there).
    if (id === 'language') { setSuperSheet('language'); return }
    if (id === 'print') { setPrinting(true); return }
    if (FREE_MODE) {
      // Free reading mode's own rows (freeMode.ts freeModeMenuRows; Anders, 27 Nov 2026). Appearance, Book settings
      // and, with no page to go back to, Library are the reader's own below.
      // Summarize this chapter: the chapter's Summary card, at the reader's place; counted in openChapterNotes.
      if (id === 'summarize') { openChapterNotes(CHAPTER_SUMMARY_KIND, book.chapterNumber, 'menu', 'summary'); return }
      if (id === 'catchup') {
        if (initialResolving || book.chaptersProvisional) return
        // Catch me up is one of the device's free AI actions (freeModeAiRows.ts); in the book's first chapter there
        // is nothing before the reader, so nothing is asked for or counted.
        const outcome = pressFreeModeAiRow({
          key: freeModeAiRowKey('catchup', { bookId: book.bookId || 'bible', editionKey: readerEditionKey, chapterNumber: book.chapterNumber }),
          made: freeModeAiMadeRef.current, held: book.chapters.findIndex(chapter => chapter.number === book.chapterNumber) <= 0,
        })
        if (outcome === 'account') setAccountPrompt({ action: 'chat' })
        else setSuperSheet('catchup')
        return
      }
      // The way back to the page the reader came from, as the back arrow goes (the book picker's Library and the
      // L key are still the full library).
      if (id === 'library' && FREE_MODE_REF && from === 'menu' && typeof window !== 'undefined') { notePlace('hide'); pageLocation().assign(FREE_MODE_HOME); return }
      // Create profile: the sign-up sheet, as the account sheet's own button opens it. It returns to this address,
      // where a signed-in visitor gets the normal reader at the place this device kept (freeMode.ts).
      if (id === 'account') {
        if (typeof window === 'undefined') return
        rememberSignInBook(book.bookTitle)
        notePlace('hide')
        pageLocation().assign(labSignInHref('create', labCurrentPath(), 'save_place'))
        return
      }
    }
    if (id === 'ai') { openAiSettings(); return }
    // Reading angle: AI settings' This book with the caret in the angle, the existing flow (16 Nov 2026).
    if (id === 'angle') { openReadingAngleRef.current(); return }
    // The Librarian row's body sends its mode; a bare 'librarian' never leaves the reader.
    if (id === 'chat' || id === 'librarian') { if (continuousReader) menuMarginChatRef.current(); else handleChat(); return }
    // Notebook: the existing Contents list of highlights and notes (no position write: Contents suspends them).
    if (id === 'notebook') { setReaderControlsVisible(true); setContentsNotebook(true); setTocOpen(true); return }
    if (privateBook) {
      // Back to Add a book's Your books; one edition (a PDF two), so no editions layer but a PDF's.
      // Catch me up builds its recap from this device's text, signed in only.
      if (id === 'talk') handleTalk()
      else if (id === 'catchup') { if (signedIn) setSuperSheet('catchup'); else setAccountPrompt({ action: 'chat' }) }
      else if (id === 'summarize') openChapterNotes('end')
      // Aa and Audio settings as for any book; Book settings only for a PDF (its Tinct text and Original pages).
      else if (id === 'text') setSuperSheet('reading')
      else if (id === 'audio') setSuperSheet('audio')
      else if (id === 'account') setSuperSheet('account')
      else if (id === 'editions' && ownEditions) setSuperSheet('editions')
      // Back from an own book is to My shelf, where the reader's own books are (tester, 9 Nov 2026: the reading table
      // read as "the main page with all the books"; this replaces Anders's 2026-10-12 reading-table rule).
      else if (id === 'library' && typeof window !== 'undefined') leaveForLibrary(privateLibraryDestination(USER_BOOKS_SHELF_URL, sharedReader))
      return
    }
    if (id === 'talk') { handleTalk(); return }
    // Summarize is the whole current chapter (Anders, 2026-10-02); the reading
    // so far is Catch me up's job.
    if (id === 'summarize') { openChapterNotes('end'); return }
    if (id === 'catchup') { setSuperSheet('catchup'); return }
    // The settings groups (22 Oct 2026), the same on the phone and the desktop: Aa, Book settings, Audio settings.
    if (id === 'text') { setSuperSheet('reading'); return }
    if (id === 'editions') { setSuperSheet('editions'); return }
    if (id === 'audio') { setSuperSheet('audio'); return }
    if (id === 'account') { setSuperSheet('account'); return }
    rememberLibraryPlace()
    if (typeof window === 'undefined') return
    const libraryUrl = privateLibraryDestination(`${LAB_LIBRARY_URL}${readerPreviewSearch(window.location.search)}`, sharedReader)
    // Leaving a book goes straight to the library: no book closes on the way (Anders, 30 Dec 2026: "as you jump out of a
    // book to library, you shouldn't see it close - just go straight to library ... it's only the opening and finishing").
    // The phone's reverse opening (leather book step 6) is gone; finishing a book keeps its own close (opening/finishMotion.ts).
    leaveForLibrary(libraryUrl)
  }, [handleChat, handleTalk, handleChapterChat, rememberLibraryPlace, privateBook, ownEditions, openChapterNotes, signedIn, sharedReader, continuousReader, openAiSettings, book.bookId, book.bookTitle, book.chapterNumber, book.chapters, book.chaptersProvisional, initialResolving, readerEditionKey, notePlace])

  // A PDF's Original pages, picked in Book editions: the same spot, kept as the
  // place it shares with its Tinct text and sent at once, opens in Add a book's viewer.
  // "Show page" (a selection's, a figure's): a look at that paragraph's page (&frac=: how far down it), the
  // book still read as Tinct text (&pages: the viewer does not send it back), so Back or the viewer's
  // "Tinct text" returns to the same paragraph.
  const openPdfPages = useCallback((at?: { chapterNumber: number; paragraphIndex: number; wordIndex: number }) => {
    if (!userBook || userBook.kind !== 'pdf') return
    const current = userPlaceBookRef.current
    const spot = at ?? { chapterNumber: current.chapterNumber, paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex }
    const place = { ...spot, updatedAt: Date.now(), converter: userBook.edition.converter }
    const { page, frac } = at
      ? showPdfPageAt(userBook.hex, userBook.edition.chapters, place, userBook.pdfPages)
      : choosePdfPageAt(userBook.hex, userBook.edition.chapters, place, userBook.pdfPages)
    if (!at) { notePdfPlace(userBook.hex, { now: true }); flushOwnPlaces() }
    setSuperSheet(null)
    pageLocation().assign(sharedReader ? pdfReaderViewUrl(userBook.hex,'pages',{page,frac},window.location.search,!!newReader) : `${ownBookOpenUrl(userBook.hex)}&page=${page}${at ? `&frac=${frac}&pages` : ''}`)
  }, [userBook,sharedReader])
  // An EPUB's Margin view, picked in Book editions: this device reads it in Add a book's margin reader from now
  // on, at the same words (epubView.ts chooseEpubMargin; the place is also sent as the reader's own first).
  const openEpubMargin = useCallback(() => {
    if (!userBook || userBook.kind === 'pdf') return
    chooseEpubMargin(userBook.hex, userBook.edition, { chapterNumber: userPlaceBookRef.current.chapterNumber, paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex })
    flushOwnPlaces()
    setSuperSheet(null)
    pageLocation().assign(ownBookOpenUrl(userBook.hex))
  }, [userBook])
  const sheetPrefs = useCallback((next: LabPrefs) => {
    if (ownPdf && next.primaryEdition === PDF_PAGES_EDITION_KEY) { openPdfPages(); return }
    if (ownEpubMargin && next.primaryEdition === EPUB_MARGIN_EDITION_KEY) { openEpubMargin(); return }
    updatePrefs(next)
  }, [ownPdf, openPdfPages, ownEpubMargin, openEpubMargin, updatePrefs])

  // Contents -> Introduction opens the book's introduction in the library.
  // The navigation waits for the commit that closes Contents: writes are
  // suspended while Contents is open, and the place must be flushed (the
  // 'hide' flush uses keepalive) before the reader document is left.
  const [introductionRequested, setIntroductionRequested] = useState(false)
  const openIntroduction = useCallback(() => {
    if (privateBook) return
    listen.pause()
    setTocOpen(false)
    setIntroductionRequested(true)
  }, [listen, privateBook])
  useEffect(() => {
    if (!introductionRequested || tocOpen) return
    setIntroductionRequested(false)
    notePlace('hide')
    rememberLibraryPlace()
    leaveForLibrary(privateLibraryDestination(labLibraryIntroductionUrl(book.bookId || 'bible', prefs.primaryEdition, readerPreviewSearch(window.location.search)), sharedReader))
  }, [book.bookId, introductionRequested, notePlace, prefs.primaryEdition, rememberLibraryPlace, tocOpen, sharedReader])

  const passageChapterEnd = (chapterNumber = book.chapterNumber, chapterTitle = book.chapterTitle, endInFooter = desktopEndInFooter) => <LabChapterEnd
    chapterTitle={chapterTitle} chapterNumber={chapterNumber}
    docked={desktopPaging && endInFooter}
    hasNext={nextLabChapter(book.chapters, chapterNumber) != null} onContinue={goNext}
    busy={false} onDiscuss={() => openChapterNotes(CHAPTER_SUMMARY_KIND, chapterNumber, 'pill', 'summary', 'end')}
    onNote={pill => openChapterNoteRef.current(chapterNumber, pill)}
    finishedCard={finishedCard}
  />
  const showChapterEnd = !initialResolving && !book.chaptersProvisional
    && nativeMeasuredContent === readerParagraphs && readingPages.length > 0
    && readingPageIndex + (desktopSpread && !openingOnRight ? 1 : 0) >= readingPages.length - 1

  // Reading on to the book's last page finishes it: there is no page to turn
  // past, and readers stop here. Browsing to the end (Contents, a search) does not.
  const finalPageReached = showChapterEnd && nextLabChapter(book.chapters, book.chapterNumber) == null
    && (pageTurn?.direction === 'next' || enteredForwardRef.current === book.chapterNumber)
  useEffect(() => {
    if (finalPageReached && !temporaryHold && !finishedChapters.has(book.chapterNumber)) markChapterFinished(book.chapterNumber)
  }, [finalPageReached, temporaryHold, finishedChapters, book.chapterNumber, markChapterFinished])
  // Reaching a chapter's last page by reading on arms readToEndRef, and so
  // does reopening on the reader's own saved place there (resumedPlaceRef;
  // a place at the chapter's first word is only an opened chapter). Turning
  // back off it, or arriving anywhere else, disarms it. Browsing to the end
  // (Contents, a search) never arms it.
  const onLastPage = !initialResolving && !book.chaptersProvisional && progressMeasured && readingPages.length > 0
    && readingPageIndex + (desktopSpread && !openingOnRight ? 1 : 0) >= readingPages.length - 1
  useEffect(() => {
    const resumed = resumedPlaceRef.current
    const reopenedHere = onLastPage && !pageTurn && resumed !== null && resumed.chapterNumber === book.chapterNumber
      && (resumed.paragraphIndex > 0 || resumed.wordIndex > 0)
      && pageIndexForPlace(readingPages, resumed.paragraphIndex, resumed.wordIndex) >= readingPageIndex
    if (onLastPage && (pageTurn?.direction === 'next' || (enteredForwardRef.current === book.chapterNumber && readingPageIndex === 0) || reopenedHere)) readToEndRef.current = book.chapterNumber
    else if (readToEndRef.current !== book.chapterNumber || (!onLastPage && pageTurn?.direction === 'previous')) readToEndRef.current = null
  }, [onLastPage, pageTurn, book.chapterNumber, readingPageIndex, readingPages])
  // Social ship 3: the "Finished {book}" reading card at the end of a book (nothing while SOCIAL_FRIENDS is off).
  const finishedCard = useFinishedCard({ bookId: book.bookId || 'bible', title: book.bookTitle || 'the book', signedIn, privateBook })

  const handleAskAbout = useCallback((name: string) => {
    const question = `Who is ${name} on this page?`
    setInTheBookOpen(false)
    if (showPhoneChrome) {
      openPhoneAsk()
      return
    }
    interruptHearForAsk()
    setDesktopAskOpen(true)
    setDraft('')
    void ask.sendTyped(question)
  }, [ask, interruptHearForAsk, openPhoneAsk, showPhoneChrome])

  const handleMark = useCallback((index: number) => {
    setMarks((current) => {
      if (current.some(mark => mark.paragraphIndex === index)) {
        return current.filter(mark => mark.paragraphIndex !== index)
      }
      return [
        ...current,
        { id: `mark-${index}`, paragraphIndex: index, text: book.paragraphs[index] || '' },
      ]
    })
  }, [book.paragraphs])

  const handleInTheBook = useCallback(() => {
    setPhoneAskOpen(false)
    setInTheBookOpen(open => {
      const next = !open
      setPeekBook(chrome === 'hearing' ? next : false)
      return next
    })
  }, [chrome])

  // The command menu invokes the same actions as the visible controls. No alternate
  // navigation, audio or account path: their existing saved-place guards still apply.
  // ── The phone's margin mode (marginPhone/): the bar, the one bottom card, the chapter pills ──
  // Every card is fixed over the page: opening or closing one never turns a page or writes a place.
  const phoneChapterName = unitName(paintedChapterLabel || book.chapterLabel || book.chapterTitle || '')
  // Talk's line under its title: the book and the chapter as the reader names it.
  const talkContext = [book.bookTitle, phoneChapterName].filter(Boolean).join(' · ')
  const phoneCardLabel = (name: string, chapterLabel?: string) => {
    const chapter = unitName(chapterLabel || '') || phoneChapterName
    return chapter ? `${name} · ${chapter}` : name
  }
  /** The selection as a card's passage, with the same edition and chapter the popup's Explain used. */
  const phonePassageOf = (selection: NonNullable<typeof selectionPopup>): PhonePassage => {
    const editionKey = selection.editionKey || readerEditionKey
    const compare = editionKey === prefs.compareEdition && editionKey !== prefs.primaryEdition
    return {
      text: selection.text, paragraphIndex: selection.paragraphIndex,
      chapterNumber: selection.chapterNumber ?? book.chapterNumber, chapterLabel: selection.chapterLabel ?? book.chapterLabel,
      editionKey, paragraphs: selection.paragraphs ?? (compare ? book.compareParagraphs : book.paragraphs),
      ranges: selection.chapterRanges?.length
        ? selection.chapterRanges.map(part => ({ chapterNumber: part.chapterNumber, range: part.range }))
        : selection.range ? [{ chapterNumber: selection.chapterNumber ?? book.chapterNumber, range: selection.range }] : [],
      compare: selection.side === 'compare',
    }
  }
  /** One of the companion's actions on a passage, on the routes Explain uses (useLabAsk.explainSelection). */
  const phoneCompanion = (passage: PhonePassage, intent: 'define' | 'simplify' | 'factcheck' | 'counterpoint' | 'quiz' | 'quiz_check' | undefined, onDelta: (text: string) => void, quiz?: { question: string; expected: string; why?: string; answer: string; turns?: import('../companion/companionRequest').QuizTurn[] }, inSentence?: string, asked?: import('../companion/marginPrompts').QuizAsked[]) => ask.explainSelection({
    text: passage.text, intent, quiz, inSentence, asked,
    editionKey: passage.editionKey, editionLabel: editionLabelFor(passage.editionKey, allBookEditions),
    paragraphs: passage.paragraphs, chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel,
    paragraphIndex: passage.paragraphIndex,
  }, onDelta)
  /** The whole chapter on screen as a passage without words: Quiz me from the chapter's end. */
  const phoneChapterPassage = (): PhonePassage => ({
    text: '', paragraphIndex: Math.max(0, placeRef.current.paragraphIndex), chapterNumber: book.chapterNumber,
    chapterLabel: book.chapterLabel, editionKey: readerEditionKey, paragraphs: readerParagraphs,
  })
  /** Close the open card. A note is kept as typed; a highlight made only for an empty note goes again. */
  const phoneCardRef = useRef(phoneCard)
  phoneCardRef.current = phoneCard
  const phoneNoteRef = useRef(phoneNote)
  phoneNoteRef.current = phoneNote
  const closePhoneCard = useCallback(() => {
    const current = phoneCardRef.current
    phoneCardRef.current = null
    if (current?.kind === 'note') {
      const note = phoneNoteRef.current.trim()
      const mark = highlightsApi.allHighlights.find(item => item.id === current.highlightId)
      if (current.created && !note) { highlightsApi.remove(current.highlightId, { undoable: false }); setDesktopLiveCards(cards => cards.filter(card => !(card.kind === 'note' && card.highlightId === current.highlightId))) }
      else if (mark && note !== (mark.note || '').trim()) highlightsApi.setNote(current.highlightId, note)
    }
    if (current?.kind === 'chapter-note') {
      const note = phoneNoteRef.current.trim()
      const saved = highlightsApi.chapterNotes.find(item => item.chapterNumber === current.chapterNumber)?.note ?? ''
      if (note !== saved.trim()) highlightsApi.setChapterNote(current.chapterNumber, note)
    }
    setPhoneCard(null)
    setDraft('')
    phoneAnswerRef.current = null
    dictation.stop()
  }, [dictation, highlightsApi])
  // A rail card belongs to Margin. Leaving that layout folds its presentation;
  // the retained source entry, conversation and per-card draft remain available.
  const previousMarginLayout = useRef(continuousReader)
  useLayoutEffect(() => {
    const leaving = previousMarginLayout.current && !continuousReader
    previousMarginLayout.current = continuousReader
    if (!leaving) return
    if (desktopOpenId) delete desktopDraftsRef.current[desktopOpenId]
    closePhoneCard()
    setNotebookCard(null)
    setDesktopOpenId(null)
    setDesktopContinuationId(null)
    setChapterNotes(null)
    setDraft('')
  }, [continuousReader, desktopOpenId, closePhoneCard])
  useEffect(() => {
    if (!continuousReader || !phoneCard || !['note','chapter-note'].includes(phoneCard.kind)) return
    const timer = window.setTimeout(() => {
      const text = phoneNote.trim()
      if (phoneCard.kind === 'note') {
        const mark = highlightsApi.allHighlights.find(mark => mark.id === phoneCard.highlightId)
        if (mark && text !== (mark.note || '').trim()) highlightsApi.setNote(phoneCard.highlightId, text)
      } else if (phoneCard.kind === 'chapter-note') {
        const saved = highlightsApi.chapterNotes.find(note => note.chapterNumber === phoneCard.chapterNumber)?.note || ''
        if (saved.trim() !== text) highlightsApi.setChapterNote(phoneCard.chapterNumber, text)
      }
    }, 500)
    return () => window.clearTimeout(timer)
  // Only editing a desktop note schedules a write; persistence changes do not restart it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuousReader, phoneCard, phoneNote])
  /** The bin: a note's words go (and a highlight made only for it); any other card is put away. */
  const deletePhoneCard = (current = phoneCardRef.current) => {
    if (current?.kind === 'note') {
      if (current.created) highlightsApi.remove(current.highlightId)
      else highlightsApi.setNote(current.highlightId, '')
    }
    if (current?.kind === 'chapter-note') highlightsApi.setChapterNote(current.chapterNumber, '')
    if (current) setDesktopLiveCards(cards => cards.filter(card => desktopCardId(card) !== desktopCardId(current)))
    setDesktopOpenId(null)
    phoneNoteRef.current = ''
    setPhoneNote('')
    phoneCardRef.current = null
    setPhoneCard(null)
    phoneAnswerRef.current = null
    dictation.stop()
  }
  /** One card at a time: anything else that pops up closes first. */
  const desktopCardId = (card: PhoneCard) => card.kind === 'note' ? `highlight:${card.highlightId}` : card.kind === 'chapter-note' ? `chapter-note:${card.chapterNumber}` : `mc_react_${card.kind === 'quiz' ? 'quiz_' : ''}${card.openedAt}`
  // Keep the initiating control for a page's waits. The phone's actions, Define too (Anders, 25 Dec 2026), dismiss the
  // selection and put the wait inside the sheet immediately.
  const nrWaitSelectionRef = useRef<number | null>(null)
  // The margin reader's cards stand at once too, the wait inside the card as Ask's is (Anders, 24 Dec 2026: "in scroll
  // reader the cards (e.g. explain) should pop immediatly and u should say the load in the margin card itself").
  const nrImmediateSheet = (card: PhoneCard) => !!nrPassageKindOf(card)
    && ((nrLayout === 'margin' && card.kind !== 'ask') || nrLayout === 'phone' || nrLayout === 'sideways')
  const nrCardsWaitWhole = !!nrAi
  const openPhoneCard = (card: PhoneCard) => {
    setDesktopAskOpen(false)
    setDraft('')
    setNotebookCard(null)
    // The new reader draws a passage's card in its notes column itself (newReader/ai, R-101), not in the rail.
    if (continuousReader && !(nrAi && (nrPassageKindOf(card) || nrQuizNew(card)))) {
      if (desktopOpenId) delete desktopDraftsRef.current[desktopOpenId]
      const id = desktopCardId(card)
      setDesktopOpenId(id); setDesktopContinuationId(id.startsWith('mc_') ? id : null)
      setDesktopLiveCards(current => [...current.filter(item => desktopCardId(item) !== id), card])
    }
    if (nrAi && card.kind === 'ask') nrAskCardsRef.current = [...nrAskCardsRef.current.filter(item => item.openedAt !== card.openedAt), card]
    if (phoneCardRef.current) closePhoneCard()
    setChapterNotes(null)
    setSuperSheet(current => (current === 'catchup' ? null : current))
    if (phoneAskOpen) { dictation.stop(); closePhoneAsk() }
    if (callOpen) endCall()
    const nrWaits = nrCardsWaitWhole && !!selectionPopup && 'openedAt' in card
      && card.kind !== 'ask' && (nrQuizNew(card) ? nrAi!.nrCardPlacement(nrLayout) === 'page' : !!nrPassageKindOf(card) && !nrImmediateSheet(card))
    nrWaitSelectionRef.current = nrWaits && 'openedAt' in card ? card.openedAt : null
    if (!nrWaits) setSelectionPopup(null)
    phoneAnswerRef.current = null
    setSharedCardSaveError(false)
    setPhoneCard(card)
    // The new reader asks for a passage card's answer in the tap itself, not after the card has mounted: the card's
    // own request then joins this one (useLabAsk explainSelection keeps the request in flight for the same passage).
    nrAskEarly(card)
  }
  // The selection dismissed while its card's answer was on its way: the answer is called off with it.
  useEffect(() => {
    const waitingFor = nrWaitSelectionRef.current
    if (selectionPopup || waitingFor == null) return
    nrWaitSelectionRef.current = null
    const open = phoneCardRef.current
    if (open && 'openedAt' in open && open.openedAt === waitingFor) closePhoneCard()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionPopup])
  const nrCardShown = (openedAt: number) => () => {
    if (nrWaitSelectionRef.current !== openedAt) return
    nrWaitSelectionRef.current = null
    setSelectionPopup(null)
  }
  useLayoutEffect(() => {
    if (showPhoneChrome || !phoneCard || !['note', 'chapter-note', 'ask'].includes(phoneCard.kind)) return
    const root = continuousReader ? document.querySelector(`.source-margin-item[data-card-id="${desktopCardId(phoneCard)}"]`) : document.querySelector('.lab-desktop-card')
    const field = root?.querySelector<HTMLTextAreaElement>('.lab-pcard-note, .lab-pcard-follow-input')
    field?.focus({ preventScroll: true })
    // A new rail entry is hidden until its source geometry is measured.
    const frame = requestAnimationFrame(() => { if (phoneCardRef.current === phoneCard && field && document.activeElement !== field) field.focus({ preventScroll: true }) })
    return () => cancelAnimationFrame(frame)
  }, [phoneCard, showPhoneChrome, continuousReader])
  menuMarginChatRef.current = () => {
    closePhoneCard()
    setNotebookCard(null)
    setDesktopOpenId(null)
    setDesktopContinuationId(null)
    setContentsConversation(null)
    setTocOpen(false)
    setSuperSheet(null)
    setAskAttachment(null)
    setDraft('')
    setPhoneAskOpen(showPhoneChrome)
    setDesktopAskOpen(!showPhoneChrome)
  }
  useLayoutEffect(() => {
    if (!(phoneAskOpen || desktopAskOpen)) return
    setNotebookCard(null)
    setPhoneCard(null)
    setDesktopOpenId(null)
  }, [phoneAskOpen, desktopAskOpen])
  // Chat, Talk, Primer, Recap and Catch me up are cards too: opening one closes the card that was open.
  useEffect(() => {
    if (!marginPhone) return
    if (phoneAskOpen || callOpen || chapterNotes || superSheet === 'catchup') setPhoneCard(null)
  }, [marginPhone, phoneAskOpen, callOpen, chapterNotes, superSheet])
  useEffect(() => {
    if (!marginPhone || !(chapterNotes || superSheet === 'catchup')) return
    if (phoneAskOpen) { dictation.stop(); closePhoneAsk() }
    else if (callOpen) endCall()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marginPhone, chapterNotes, superSheet])
  // A new book or chapter closes the card, as it does a selection. Not in the new reader's margin reader when only the
  // chapter changed: there the reader scrolls from one chapter into the next, and its open card is carried with its
  // passage (owner ruling 11 Dec 2026: the Summary card "vanishes on scroll for good").
  const cardsClosedFor = useRef({ bookId: book.bookId, user: authUser?.id, signedIn })
  useLayoutEffect(() => {
    const was = cardsClosedFor.current
    cardsClosedFor.current = { bookId: book.bookId, user: authUser?.id, signedIn }
    const scrolledOn = !!nrAiRef.current && continuousReader && was.bookId === book.bookId && was.user === authUser?.id && was.signedIn === signedIn
    desktopDraftsRef.current = {}; desktopNoteConversionRef.current.clear(); desktopUnitAnchorsRef.current.clear(); desktopUnitPositionsRef.current.clear()
    setMarginUndo(null); setNotebookCard(null); setNotebookFlash(null); setDesktopLiveCards([]); setDesktopOpenId(null); setDesktopContinuationId(null); setDesktopChapterCards([]); setDesktopCatchup(false)
    if (scrolledOn) return
    nrAskCardsRef.current = []
    setDraft(''); setPhoneNote(''); setPhoneCard(null); setChapterNotes(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.bookId, book.chapterNumber, authUser?.id, signedIn, authUser?.id ? undefined : authToken])
  // The card's passage stays underlined on the page while the card is open (the card does not quote it).
  const phoneCardPassage = phoneCard && 'passage' in phoneCard ? phoneCard.passage : null
  useLayoutEffect(() => {
    if (!(marginPhone || sharedReader) || !phoneCardPassage?.ranges?.length) return
    return markPhoneCardPassage(document.querySelector('[data-testid="lab-root"]'), phoneCardPassage.ranges, book.chapterNumber, !!phoneCardPassage.compare)
  }, [marginPhone, sharedReader, phoneCardPassage, book.chapterNumber])
  /** A follow-up from a card: the chat's own question, with the passage attached and the card's answer as what the reader was shown. */
  const sendPhoneFollow = (passage: PhonePassage | null, question: string) => {
    const card = phoneCardRef.current
    const conversationId = card && 'openedAt' in card ? desktopCardId(card) : desktopContinuationId ?? undefined
    const saved = conversationId ? ask.revealConversation(conversationId) : null
    const shown = phoneAnswerRef.current
    if (!saved && passage && shown && !shown.kept && shown.answer) {
      ask.keepExplanation(passage.text, shown.answer, passage.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: passage.chapterNumber })
      shown.kept = true
    }
    dictation.stop()
    void ask.sendTyped(question, undefined, undefined, {
      highlightedText: passage?.text || undefined, conversationId,
      onAccepted: () => {
        // The margin and the phone keep the card: its follow-ups answer in it until it is closed (iPhone, 29 Oct 2026).
        // So does the new reader's card in every layout: the answer arrives in the card (R-101; F103).
        if (continuousReader || showPhoneChrome || nrAiRef.current) {
          setDraft('')
          return
        }
        closePhoneCard()
        setDesktopOpenId(null)
        setSelectionPopup(null)
        setDesktopContinuationId(conversationId ?? null)
        setContentsConversation(saved)
        setDraft('')
        setPhoneAskOpen(showPhoneChrome)
        setDesktopAskOpen(!showPhoneChrome)
      },
    })
  }
  const discussSavedCard = (id: string, question: string, text?: string) => {
    const saved = ask.revealConversation(id)
    dictation.stop()
    void ask.sendTyped(question, undefined, undefined, { conversationId: id, highlightedText: text,
      onAccepted: () => {
        // A saved card opened again answers its follow-up in itself, as a new card does (sendPhoneFollow): it never
        // opens Chat (Anders, 1 Jan 2027: a reopened card's follow-up "went really bananas" on the spread).
        if (continuousReader || showPhoneChrome || nrAiRef.current) {
          setDraft('')
          return
        }
        closePhoneCard(); setNotebookCard(null); setDesktopOpenId(null)
        setChapterNotes(null); setSuperSheet(null); setSelectionPopup(null)
        setDesktopContinuationId(id); setContentsConversation(saved); setDraft('')
        setPhoneAskOpen(showPhoneChrome); setDesktopAskOpen(!showPhoneChrome)
      } })
  }
  // A saved conversation's turns that its stored messages do not hold yet: a follow-up's answer while it arrives (it is
  // recorded only once it is whole). A reopened card draws them after its messages, so the answer streams in the card.
  const savedLiveTurns = (conversation: ChatConversation) => {
    const stored = new Set(conversation.messages.map(message => message.id))
    return ask.turns.filter(turn => turn.conversationId === conversation.id && !stored.has(turn.id) && !turn.shownExplanation && !turn.cancelled && turn.content.trim())
      .map(turn => ({ id: turn.id, role: turn.role, content: turn.content }))
  }
  // A card's own turns. The new reader takes them by the card's conversation in every layout, never Talk's: on the spread
  // every turn since the card opened was taken, so a Talk held while a card was open wrote its transcript into the card
  // (owner report 11 Dec 2026: a card "popped up on its own" with the Talk transcript, anchored to a line).
  const phoneCardTurns = (openedAt: number) => ask.turns.filter(turn => !turn.shownExplanation && (continuousReader || nrAiRef.current
    ? (turn.conversationId === `mc_react_${openedAt}` || turn.conversationId === `mc_react_quiz_${openedAt}`) && !(nrAiRef.current && turn.source === 'voice')
    : (turn.timestamp ?? 0) >= openedAt))
  const phoneBarHighlight = (color: HighlightColor) => {
    const selection = selectionPopup
    if (!selection) return
    if (selection.existingHighlightId) { highlightsApi.setColor(selection.existingHighlightId, color); return }
    if (!selection.range) return
    const created = selection.chapterRanges ? highlightsApi.addGroup(selection.chapterRanges, color, selection.editionKey)[0] : markSelection(selection, color)
    setSelectionPopup(current => current ? { ...current, existingHighlightId: created.id, existingNote: created.note } : current)
  }
  const phoneBarNote = () => {
    const selection = selectionPopup
    if (!selection) return
    let id = selection.existingHighlightId
    let created = false
    if (!id && selection.range) {
      const mark = selection.chapterRanges ? highlightsApi.addGroup(selection.chapterRanges, lastHighlightColor(), selection.editionKey)[0] : markSelection(selection, lastHighlightColor())
      id = mark.id
      created = !mark.note
    }
    if (!id) return
    const note = highlightsApi.allHighlights.find(item => item.id === id)?.note ?? selection.existingNote ?? ''
    // The field is not focused: the keyboard comes up only when the reader taps it (iPhone feedback, 20 Oct 2026).
    setPhoneNote(note)
    openPhoneCard({ kind: 'note', passage: phonePassageOf(selection), highlightId: id!, created })
  }
  const phoneBarAsk = (initialQuestion?: string) => {
    const selection = selectionPopup
    if (!selection) return
    const passage = phonePassageOf(selection)
    // The new reader asks in a card on the passage in every layout (newReader/ai, R-101; F102–F110).
    if (continuousReader || nrAiRef.current) {
      openPhoneCard({ kind: 'ask', passage, openedAt: Date.now() })
      setDraft(initialQuestion ?? '')
      return
    }
    closePhoneCard()
    setDesktopOpenId(null)
    setContentsConversation(null)
    setDesktopContinuationId(null)
    setAskFresh({ bookId: book.bookId || 'bible', since: Date.now() })
    setAskAttachment({ bookId: book.bookId || 'bible', text: passage.text, sourceLocation: { chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex } })
    setSelectionPopup(null)
    setDraft(initialQuestion ?? '')
    setPhoneAskOpen(showPhoneChrome)
    setDesktopAskOpen(!showPhoneChrome)
  }
  const phoneBarAction = (kind: 'explain' | 'simplify' | PhoneMoreId) => {
    const selection = selectionPopup
    if (!selection) return
    if (kind === 'copy') {
      const text = selection.text
      const done = () => dismissSelectionPopup()
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, done)
      else done()
      return
    }
    const passage = phonePassageOf(selection)
    setDraft('')
    if (kind === 'define') {
      const word = selection.defineText || selection.text
      define.begin(word)
      openPhoneCard({ kind: 'define', passage, word, inSentence: selection.defineSentence, namesakes: selection.namesakes, openedAt: Date.now() })
      return
    }
    if (kind === 'quiz') { openPhoneCard({ kind: 'quiz', passage, chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, openedAt: Date.now() }); return }
    openPhoneCard({ kind, passage, openedAt: Date.now() })
  }
  // The new reader (newReader/marking, slice S3): Share as image for any selection. A fresh selection is highlighted
  // first, in the colour last used, then shared (NEW-BEHAVIOUR.md N-25); a saved one is shared as it is.
  const nrMarking = nr ? newReaderMarking() : null
  const nrShareSelection = privateBook || !nrMarking ? undefined : () => {
    const selection = selectionPopup
    if (!selection) return
    let mark = selection.existingHighlightId
      ? highlightsApi.allHighlights.find(item => item.id === selection.existingHighlightId)
      : undefined
    if (!mark && selection.range) {
      mark = selection.chapterRanges ? highlightsApi.addGroup(selection.chapterRanges, lastHighlightColor(), selection.editionKey)[0] : markSelection(selection, lastHighlightColor())
    }
    dismissSelectionPopup()
    if (!mark) return
    const editionKey = mark.editionKey || selection.editionKey || readerEditionKey
    setShareTarget({
      bookId: mark.bookId || book.bookId || 'bible', editionKey, editionLabel: editionLabelFor(editionKey, allBookEditions),
      chapterNumber: mark.chapterNumber, paragraphIndex: mark.paragraphIndex, fromWord: mark.fromWord,
      endParagraphIndex: mark.endParagraphIndex, toWord: mark.toWord,
    })
  }
  // The new reader's notes on the spread (newReader/marking): numbers in the margin, the note card, the undo line.
  const nrPaged = !!nrMarking && !showPhoneChrome && !continuousReader
  // Marks made in another edition, on this chapter's matching words (S7; crossEditionMarks), already narrowed to the
  // clause they were made on where production could only find their paragraph (crossClause.ts). In every layout: the
  // margin reader drew production's whole paragraph (read-through bug 9, 10 Dec 2026).
  const nrCrossOnPage = useMemo(() => nr ? crossEdition.highlights.filter(mark => mark.chapterNumber === book.chapterNumber && mark.kind !== 'chapter') : [],
    [nr, crossEdition.highlights, book.chapterNumber])
  // Production's own projection (useLabHighlights) already lays such a mark over the whole paragraph; the narrowed one
  // takes its place, so a mark is drawn and numbered once.
  const nrCrossIds = new Set(nrCrossOnPage.map(mark => mark.id))
  const nrWithCross = (list: LabHighlight[]) => nrCrossOnPage.length ? [...list.filter(mark => !nrCrossIds.has(mark.id)), ...nrCrossOnPage] : list
  const nrNoteChapters = desktopSpread && !desktopCompareActive && !nrPane ? selectionChapters.map(chapter => chapter.chapterNumber) : [book.chapterNumber]
  const nrNoteMarks = nrMarking ? nrWithCross(highlightsApi.highlights).filter(mark => nrNoteChapters.includes(mark.chapterNumber) && nrMarking.hasNote(mark)) : []
  // Every saved AI card of this book and edition has its number and names its passage, with or without its answer
  // yet (a card seeded or saved before its answer keeps its place in the numbering).
  // A card made in another edition stands at its passage in this one (crossEditionMarks; read-through bug 9: on the
  // spread an Explain made in the original was not drawn at all in Modern English).
  const nrAiAnchors = nrMarking ? ask.conversations.map(inReaderEdition).filter(item => item.bookId === (book.bookId || 'bible') && item.card && !item.card.gone && item.card.anchor
    // A Define is kept only once it was asked something (the approved Define mockup, 1 Jan 2027; R-120 before it: never).
    && (item.card.kind !== 'define' || item.messages.slice(item.messages.findIndex(message => message.role === 'assistant') + 1).some(message => message.role === 'user'))
    && item.card.anchor.editionKey === readerEditionKey)
    .map(item => ({ id: item.card!.id, kind: item.card!.kind as string, paragraphIndex: item.card!.anchor!.paragraphIndex, fromWord: item.card!.anchor!.fromWord, endParagraphIndex: item.card!.anchor!.endParagraphIndex, toWord: item.card!.anchor!.toWord, chapterNumber: item.card!.anchor!.chapterNumber ?? item.chapterNumber })) : []
  // A chapter's Primer and Summary kept in the margin reader's notes column (owner feedback 18 Dec 2026: "all actions
  // should stay") stand at their chapter's first or last paragraph; they are no passage: no word carries them.
  const nrAiPassages = nrAiAnchors.filter(item => item.kind !== 'primer' && item.kind !== 'recap')
  const nrAiAnchorsKey = nrAiAnchors.map(item => `${item.id}:${item.chapterNumber}:${item.paragraphIndex}:${item.fromWord}:${item.endParagraphIndex}:${item.toWord}`).join(',')
  const nrNumberedOf = (notes: LabHighlight[], aiChapter: number) => nrMarking ? [
    ...notes.map(mark => ({ id: mark.id, kind: 'note' as const, spreadPoint: mark.spreadPoint, paragraphIndex: mark.paragraphIndex, fromWord: mark.fromWord, endParagraphIndex: mark.endParagraphIndex, toWord: mark.toWord, chapterNumber: mark.chapterNumber })),
    ...nrAiPassages.filter(item => item.chapterNumber === aiChapter).map(item => ({ ...item, kind: 'ai' as const })),
  ] : []
  const nrNumbered = nrNumberedOf(nrNoteMarks, book.chapterNumber)
  // The notes column of the margin reader and the phone held sideways (newReader/marking NrMarginNotes; F018, F026):
  // every note and saved AI card of the chapters on the sheet, numbered per chapter in reading order.
  /** A kept Primer or Summary is stored as its title and then a line per part ("What happens: …"). Opened again it is
   *  the card it was: a Primer's parts each under its heading, a Summary's as paragraphs without theirs (NrChapterNotesBody). */
  const nrUnitBody = (kind: string | undefined, raw: string, headed = false) => {
    if (kind !== 'primer' && kind !== 'recap') return raw
    const parts = raw.split('\n').slice(1).map(line => { const cut = line.indexOf(': '); return cut > 0 ? { title: line.slice(0, cut), text: line.slice(cut + 2) } : { title: '', text: line } }).filter(part => part.text.trim())
    if (!parts.length) return raw
    return parts.map(part => headed && kind === 'primer' && part.title ? `**${part.title}**\n\n${part.text}` : headed ? part.text : `${part.title ? `${part.title}: ` : ''}${part.text}`).join('\n\n')
  }
  const nrAnswerOf = (id: string) => {
    const conversation = ask.conversations.find(item => item.card?.id === id)
    const raw = conversation?.messages.find(message => message.role === 'assistant')?.content ?? ''
    if (conversation?.card?.kind === 'define') return raw ? contextualLookupPreview(raw) : ''
    return raw ? answerLead(nrUnitBody(conversation?.card?.kind, raw)) : ''
  }
  // An AI card's kind as the margin names it, in sentence case and the reader's language (owner ruling 10 Dec 2026: no
  // all caps; the label was the kind's id drawn in small capitals).
  const nrKindLabel = (kind: string) => {
    const known: Record<string, ReaderCopyKey> = { explain: 'card.explain', simplify: 'card.simplify', factcheck: 'nr.more.factcheck' as ReaderCopyKey, counterpoint: 'card.counterpoint', define: 'card.define', ask: 'card.ask', primer: 'card.primer', summary: 'card.summary', recap: 'card.summary' }
    return known[kind] ? ui(known[kind]) : kind.charAt(0).toUpperCase() + kind.slice(1)
  }
  const nrMarginNoteItems = nrMarking && continuousReader ? (() => {
    // Notes made in another edition too, at their passage in this one (crossEditionMarks; read-through bug 9: they fell
    // back to production's folded rail cards, with no "made in" line).
    const notes = [...highlightsApi.allHighlights.filter(mark => mark.bookId === (book.bookId || 'bible') && (!mark.editionKey || mark.editionKey === readerEditionKey)),
      ...crossEdition.highlights].filter(mark => mark.kind !== 'chapter' && nrMarking.hasNote(mark))
    const all = [
      ...notes.map(mark => ({ id: mark.id, kind: 'note' as const, label: ui('nr.note.label' as ReaderCopyKey), text: (mark.note ?? '').trim(), chapterNumber: mark.chapterNumber, paragraphIndex: mark.paragraphIndex, fromWord: mark.fromWord,
        // A note's fold is kept with the note, in the account (owner, 18 Dec 2026); an own book's stays on the device.
        folded: !!mark.folded, keepsFold: !userBook && !crossEdition.highlights.includes(mark) })),
      ...nrAiAnchors.map(item => ({ id: item.id, kind: 'ai' as const, label: nrKindLabel(item.kind), text: nrAnswerOf(item.id), chapterNumber: item.chapterNumber, paragraphIndex: item.paragraphIndex, fromWord: item.fromWord, endParagraphIndex: item.endParagraphIndex, toWord: item.toWord })),
    ]
    const chapters = [...new Set(all.map(item => item.chapterNumber))].sort((a, b) => a - b)
    return chapters.flatMap(chapter => nrMarking.numberMarks(all.filter(item => item.chapterNumber === chapter)))
  })() : []
  // The undo line brings back exactly what it said was removed (R-111): the marks themselves, captured before they went,
  // restored together, whatever else the reader undid or did meanwhile. Removals in one moment (Remove over several
  // marks) share one line.
  const nrMarksOf = (id: string) => {
    const mark = highlightsApi.allHighlights.find(item => item.id === id)
    return mark ? highlightsApi.allHighlights.filter(item => item.id === id || (!!mark.groupId && item.groupId === mark.groupId)) : []
  }
  const nrRemoved = (kind: 'note' | 'highlight', marks: LabHighlight[]) => {
    const now = Date.now()
    setNrUndo(current => current && now - current.at < 400
      ? { kind: current.kind === 'note' || kind === 'note' ? 'note' : 'highlight', at: current.at, marks: [...current.marks, ...marks.filter(mark => !current.marks.some(item => item.id === mark.id))] }
      : { kind, at: now, marks })
  }
  // A note's card opens from its number, its line in the notes column or its passage, in every layout (rule 5.6; R-026,
  // R-110): the new reader's note card. A saved AI card's opens through the same door (slice S4 adds that branch).
  const nrOpenMarkAt = (id: string, part: number, source: 'marker' | 'text' | 'margin'): boolean => {
    setNrChoice(null)
    const mark = nrMarking ? highlightsApi.allHighlights.find(item => item.id === id) : undefined
    if (!mark || !nrMarking?.hasNote(mark)) return false
    setSelectionPopup(null)
    setNrNoteOpen(current => source !== 'text' && current?.id === id && current.part === part ? null : { id, part, fromMarker: source === 'marker' })
    return true
  }
  nrOpenNumberRef.current = (id, part) => {
    if (nrOpenMarkAt(id, part, 'marker')) return
    // S4: a saved AI card opens again from its number, its line in the notes column or its passage (R-110; F027, F089,
    // F090, F096), never asked again: the same answer, in the layout's placement.
    if (!nrAi || !nrAiAnchors.some(item => item.id === id)) return
    setSelectionPopup(null)
    if (phoneCardRef.current) closePhoneCard()
    setNrNoteOpen(null)
    setNrSavedCard(current => current === id ? null : id)
  }
  nrOpenNoteRef.current = markId => nrOpenMarkAt(markId, 0, 'text')
  // A click on a saved AI card's passage opens its card, as its number does (R-110).
  nrOpenDefineRef.current = selection => {
    if (!nrAiRef.current) return false
    const word = selection.defineText || selection.text
    selectionPopupRef.current = null
    openPhoneCard({ kind: 'define', passage: phonePassageOf(selection), word, inSentence: selection.defineSentence, namesakes: selection.namesakes, openedAt: Date.now() })
    return true
  }
  nrOpenAiAtRef.current = (chapterNumber, paragraphIndex, word) => {
    const anchor = nrAiPassages.find(item => item.chapterNumber === chapterNumber && (paragraphIndex > item.paragraphIndex || (paragraphIndex === item.paragraphIndex && word >= item.fromWord))
      && (paragraphIndex < item.endParagraphIndex || (paragraphIndex === item.endParagraphIndex && word < item.toWord)))
    if (!anchor) return false
    nrOpenNumberRef.current(anchor.id, 0)
    return true
  }
  const nrOpenNote = nrNoteOpen ? nrCrossOnPage.find(mark => mark.id === nrNoteOpen.id) ?? highlightsApi.allHighlights.find(mark => mark.id === nrNoteOpen.id) : undefined
  // The undo line stands in the foot's place (spread, phone) or at the foot of the margin reader's sheet (R-111).
  const nrUndoLine = nrMarking && nrUndo ? (() => {
    const NrUndoLine = nrMarking.NrUndoLine
    return <NrUndoLine key={nrUndo.at} kind={nrUndo.kind} layout={showPhoneChrome ? 'phone' : continuousReader ? 'margin' : 'spread'}
      onUndo={() => { highlightsApi.restore(nrUndo.marks); setNrUndo(null) }} onDone={() => setNrUndo(current => current?.at === nrUndo.at ? null : current)} />
  })() : null
  // The pencil on a new selection: the passage gets its note card, empty, the cursor in it (R-094), in every layout:
  // beside the passage on the spread, in the notes column of the margin reader (F079), at the foot on the phone (F081).
  const nrNewNote = nrMarking ? () => {
    const selection = selectionPopup
    if (!selection) return
    // Whether the pencil made the mark: only a mark the note made goes again when the note is closed empty (production's
    // closePhoneCard: `current.created && !note`). A highlight the reader had keeps its place, whatever the note does.
    const before = new Set(highlightsApi.allHighlights.map(mark => mark.id))
    let id = selection.existingHighlightId
    if (!id && selection.range) id = (selection.chapterRanges ? highlightsApi.addGroup(selection.chapterRanges, lastHighlightColor(), selection.editionKey)[0] : markSelection(selection, lastHighlightColor())).id
    if (!id) return
    // Highlighted first, then given a note: it stays the highlight it was, in its colour (Anders, 24 Dec 2026).
    if (before.has(id) && !nrMarking.hasNote(highlightsApi.allHighlights.find(mark => mark.id === id))) highlightsApi.setInked(id)
    dismissSelectionPopup()
    setNrNoteOpen({ id, part: 0, created: !before.has(id) })
  } : undefined
  // A click in the spread's or margin reader's blank margin beside a line (owner ruling, Anders, 14 Dec 2026:
  // "if I click at a certain point in the margin or in the two-page spread to make a note... it should make no
  // highlight at all, it should just start me on my note"): anchor as a point note (fromWord === toWord) so zero
  // words are highlighted or underlined while the note card and margin number still anchor right beside that line.
  // `clickY`: where the click landed (the window's y): the note box opens there, not on the line the click snapped to
  // (owner, 16 Dec 2026: "it comes lower than where I clicked it, the box should be exactly where I clicked").
  const nrMarginLineNote = (line: { chapterNumber?: number; paragraphIndex: number; fromWord: number; endParagraphIndex: number; endWord: number; spreadPoint?: LabHighlightRange['spreadPoint']; clickY?: number }) => {
    const range: LabHighlightRange = { paragraphIndex: line.paragraphIndex, fromWord: line.fromWord, endParagraphIndex: line.paragraphIndex, toWord: line.fromWord, text: '', spreadPoint: line.spreadPoint }
    const before = new Set(highlightsApi.allHighlights.map(mark => mark.id))
    const owner = line.chapterNumber ?? book.chapterNumber
    if (!nrNoteChapters.includes(owner)) return
    const mark = highlightsApi.addOrReuse(range, lastHighlightColor(), readerEditionKey, owner)
    setSelectionPopup(null)
    setNrChoice(null)
    setNrNoteOpen({ id: mark.id, part: 0, created: !before.has(mark.id), clickY: line.clickY, spreadPoint: mark.spreadPoint ?? line.spreadPoint })
  }
  // The phone's notes on no words have their mark on the paper, where they were put (marking/paperNote; Anders, 25 Dec
  // 2026). A note on a passage is still known by its underline alone (rule 7.4).
  const nrPaperItems = (chapter: number) => !nrMarking || nrLayout !== 'phone' ? [] : (chapter === book.chapterNumber ? nrNoteMarks : highlightsApi.highlights.filter(mark => mark.chapterNumber === chapter && nrMarking.hasNote(mark)))
    .filter(mark => nrMarking.isPaperNote(mark)).map(mark => ({ id: mark.id, kind: 'note' as const, spreadPoint: mark.spreadPoint, paragraphIndex: mark.paragraphIndex, fromWord: mark.fromWord, endParagraphIndex: mark.endParagraphIndex, toWord: mark.toWord, chapterNumber: mark.chapterNumber }))
  nrPaperItemsRef.current = (wrap, chapter, top) => nrMarking ? nrMarking.printPaperNotes(wrap, nrPaperItems(chapter ?? book.chapterNumber), top) : []
  // A note dragged to another line of its chapter (Anders, 16 Dec 2026: "you should also be able to drag and drop
  // them"; noteDrag): the same mark re-attached there, in the edition it was written in. A note on no words stays a
  // point beside its new line; a note on a passage takes the line's words as its passage. Its card, if open, follows.
  const nrMoveNote = (id: string, line: { paragraphIndex: number; fromWord: number; lastWord: number; text: string }) => {
    const mark = highlightsApi.allHighlights.find(item => item.id === id)
    if (!mark || (mark.editionKey && mark.editionKey !== readerEditionKey)) return
    const point = mark.paragraphIndex === mark.endParagraphIndex && mark.fromWord === mark.toWord
    const moved = highlightsApi.moveTo(id, point
      ? { paragraphIndex: line.paragraphIndex, fromWord: line.fromWord, endParagraphIndex: line.paragraphIndex, toWord: line.fromWord, text: '' }
      : { paragraphIndex: line.paragraphIndex, fromWord: line.fromWord, endParagraphIndex: line.paragraphIndex, toWord: line.lastWord + 1, text: line.text })
    if (moved) setNrNoteOpen(current => current && current.id === id ? { ...current, part: 0, clickY: undefined, spreadPoint: undefined } : current)
  }
  // Called after a neighbouring chapter is adopted (margin reader's book scroll): the newest render's paragraphs.
  const nrMarginLineNoteRef = useRef(nrMarginLineNote)
  nrMarginLineNoteRef.current = nrMarginLineNote
  // The new reader's note card closed (minimise, Escape, a click in the blank margin): a note closed empty leaves
  // nothing behind when the note made its mark (R-107; production's closePhoneCard removes only `created` marks). A
  // highlight the reader already had stays, its note emptied.
  const nrCloseNote = () => {
    const open = nrNoteOpen
    if (!open) return
    const current = highlightsApi.allHighlights.find(item => item.id === open.id)
    if (current && !current.note?.trim()) {
      if (open.created) highlightsApi.remove(open.id, { undoable: false })
      else if (current.note) highlightsApi.setNote(open.id, '')
    }
    setNrNoteOpen(null)
  }
  // Whatever closes a note card the pencil or a margin click made (its ×, Escape, another card or number opened over it,
  // the chooser, the page being left), a card closed with no text leaves no mark behind: an empty note is never saved
  // (read-through 10 Dec 2026, bug 1). nrCloseNote does this for its own paths; this catches every other one.
  const nrNoteWasOpen = useRef(nrNoteOpen)
  const nrDropEmptyCreated = useRef<(open: { id: string; created?: boolean } | null) => void>(() => {})
  nrDropEmptyCreated.current = open => {
    if (!open?.created) return
    const mark = highlightsApi.allHighlights.find(item => item.id === open.id)
    if (mark && !mark.note?.trim()) highlightsApi.remove(open.id, { undoable: false })
  }
  useEffect(() => {
    const was = nrNoteWasOpen.current
    nrNoteWasOpen.current = nrNoteOpen
    if (was && was.id !== nrNoteOpen?.id) nrDropEmptyCreated.current(was)
  }, [nrNoteOpen])
  useEffect(() => {
    if (!nrMarking) return
    // Synchronously, so the marks are stored again before the page goes (useLabHighlights stores them after a render).
    const leave = () => flushSync(() => nrDropEmptyCreated.current(nrNoteWasOpen.current))
    window.addEventListener('pagehide', leave)
    return () => window.removeEventListener('pagehide', leave)
  }, [nrMarking])
  const marginCatchUp =catchUpAvailable(book.chapters, book.chapterNumber)
  // A whole-book link tapped while the reader is still settling (its place resolving, its chapters provisional) is
  // kept and opened once it has settled, not dropped (31 Dec 2026: the title page's Summary, tapped on a slow
  // connection, did nothing at all; check-new-reader-ipad-scroll waited 30 s for the card). The last tap wins, and
  // only for the book it was tapped in.
  const settlingTapRef = useRef<{ bookId: string | undefined; run: () => void } | null>(null)
  const keepUntilSettled = (run: () => void) => {
    if (!initialResolving && !book.chaptersProvisional) return false
    settlingTapRef.current = { bookId: book.bookId, run }
    return true
  }
  useEffect(() => {
    const kept = settlingTapRef.current
    if (!kept || initialResolving || book.chaptersProvisional) return
    settlingTapRef.current = null
    if (kept.bookId === book.bookId) kept.run()
  }, [initialResolving, book.chaptersProvisional, book.bookId])
  // The start actions (approved mockup, Anders 9 Nov 2026). The whole book: Primer (a Tinct book's introduction),
  // Summary (every chapter, through the catch-up timeline). The reading angle (AI settings, the field focused) is the
  // t menu's Reading angle and the first chapter's end since 16 Nov 2026.
  const openBookAction = (kind: 'primer' | 'summary' | 'characters') => {
    if (keepUntilSettled(() => openBookActionRef.current(kind))) return
    closePhoneCard(); setChapterNotes(null); setSuperSheet(null); setSuperMenuOpen(false)
    setBookAction({ kind, openedAt: Date.now() })
  }
  const openBookActionRef = useRef(openBookAction)
  openBookActionRef.current = openBookAction
  const openDesktopBookCard = (kind: 'primer' | 'summary' | 'characters') => {
    if (keepUntilSettled(() => openDesktopBookCardRef.current(kind))) return
    setDesktopBookCards(current => current.includes(kind) ? current : [...current, kind])
    const id = `mc_book_${kind}_${book.bookId || 'bible'}`
    setDesktopOpenId(id); setDesktopContinuationId(id)
  }
  const openDesktopBookCardRef = useRef(openDesktopBookCard)
  openDesktopBookCardRef.current = openDesktopBookCard
  // The new reader's whole-book links (the title page, The End, an own book's first chapter): the margin reader keeps
  // the whole book's cards in its margin; every other layout (the spread, Compare, the phone) opens them over the
  // page as the start actions do. The spread had opened margin cards it never draws, so nothing opened there.
  // The Summary of a library book is one summary of the whole book, written once and shared (Anders, 18 Dec 2026:
  // "generate by book and store"): the chapter-notes card with scope `whole`, in every layout. It was Catch me up's
  // timeline over the whole book. An own book keeps that: its text is on this device only.
  const nrOpenBookCard = (kind: 'primer' | 'summary' | 'characters') => {
    if (keepUntilSettled(() => nrOpenBookCardRef.current(kind))) return
    if (kind === 'summary' && nr && !privateBook && book.chapters[0]) {
      closePhoneCard(); setSuperSheet(null); setBookAction(null)
      openChapterNotes(CHAPTER_SUMMARY_KIND, book.chapters[0].number, 'pill', 'summary', undefined, true, undefined, true)
      return
    }
    (continuousReader && !showPhoneChrome ? openDesktopBookCard : openBookAction)(kind)
  }
  const nrOpenBookCardRef = useRef(nrOpenBookCard)
  nrOpenBookCardRef.current = nrOpenBookCard
  // An own book's whole-book Primer in the new reader (Anders, 10 Dec 2026: "book-level primers are missing from your
  // own books"). A library book's is its authored introduction (LabBookPrimerSheet); an own book's is made as its
  // chapters' primers are (userBook/ownChapterNotes.ts): from this device's text, every chapter of it, with no book id,
  // shown in the same card and kept on this device under the same key as chapter "0" (labChapterNotes.ts).
  const ownWholeBookChapters = nr && privateBook && userBook && userBook.edition.chapters.filter(chapter => chapter.paragraphs.length > 0).length >= 2
    ? userBook.edition.chapters : null
  const openOwnBookPrimer = () => {
    if (!ownWholeBookChapters || initialResolving || book.chaptersProvisional) return
    const bookTitle = book.bookTitle || 'Your book'
    dictation.stop()
    setSuperMenuOpen(false); setBookAction(null)
    setChapterNotes({
      title: chapterNotesTitle('primer', bookTitle),
      request: { bookId: book.bookId || 'bible', editionKey: readerEditionKey, chapterNumber: OWN_BOOK_PRIMER_CHAPTER, kind: 'primer', bookTitle: book.bookTitle },
      own: { bookTitle, bookAuthor: book.bookAuthor || '', chapterNumber: OWN_BOOK_PRIMER_CHAPTER, chapterTitle: bookTitle, paragraphs: [],
        book: ownWholeBookChapters.map(chapter => ({ number: chapter.number, title: chapter.title, paragraphs: chapter.paragraphs })) },
    })
  }
  const openOwnBookPrimerRef = useRef(openOwnBookPrimer)
  openOwnBookPrimerRef.current = openOwnBookPrimer
  const openReadingAngle = () => { closePhoneCard(); setChapterNotes(null); setBookAction(null); setSuperSheet(null); openAiSettings(true, 'direct') }
  const openReadingAngleRef = useRef(openReadingAngle)
  openReadingAngleRef.current = openReadingAngle
  // A chapter's Summary is a summary of that chapter, the whole of it, wherever the reader is in it (Anders,
  // 11 Nov 2026: it had been the chapter so far, and at a chapter's start Catch me up's "what came before"). What
  // came before stays Catch me up's own job, in the t menu. A reader's own book: the chapter from this device's text.
  const chapterSummaryRef = useRef<() => void>(() => {})
  chapterSummaryRef.current = () => {
    if (initialResolving || book.chaptersProvisional) return
    closePhoneCard(); setBookAction(null)
    openChapterNotes(CHAPTER_SUMMARY_KIND, book.chapterNumber, 'pill', 'summary')
  }
  // A static scene page (/read/{bookId}/{scene}) handed over to do one thing here, in the chapter it linked to: what
  // its margin, its selection bar, its ask field or its top bar asked for, run through the reader's own actions, as
  // if the reader had pressed them. A passage is words by index in the page's edition (modern-en, or modern-da from a
  // Danish page) and is taken only when the reader shows that edition; anything
  // that does not fit this chapter's text is dropped, never guessed at. Nothing here writes the reading place: the
  // deep link already opened the chapter.
  const runSceneHandoffRef = useRef<(intent: PageSceneHandoff) => void>(() => {})
  runSceneHandoffRef.current = intent => {
    const chapter = { chapterNumber: book.chapterNumber, chapterLabel: book.chapterLabel }
    const passageAt = (range: LabHighlightRange): PhonePassage => ({ text: range.text, paragraphIndex: range.paragraphIndex, ...chapter,
      editionKey: readerEditionKey, paragraphs: book.paragraphs, ranges: [{ chapterNumber: book.chapterNumber, range }] })
    const selected = () => {
      const s = intent.selection
      if (!s || readerEditionKey !== intent.editionKey) return null
      const words = (index: number) => (book.paragraphs[index] || '').split(/\s+/).filter(Boolean).length
      if (s.endParagraphIndex >= book.paragraphs.length || s.wordIndex >= words(s.paragraphIndex) || s.endWordIndex >= words(s.endParagraphIndex)) return null
      return buildHighlightRange(book.paragraphs, { paragraphIndex: s.paragraphIndex, wordIndex: s.wordIndex }, { paragraphIndex: s.endParagraphIndex, wordIndex: s.endWordIndex })
    }
    switch (intent.action) {
      case 'explain': case 'simplify': case 'ask': case 'more': {
        if (intent.question) {
          // A question about the scene: an Ask card at the scene's opening, answered in the margin.
          const openedAt = Date.now()
          const point: LabHighlightRange = { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0, text: '' }
          openPhoneCard({ kind: 'ask', passage: { ...passageAt(point), text: '' }, openedAt })
          dictation.stop()
          void ask.sendTyped(intent.question, undefined, undefined, {
            conversationId: `mc_react_${openedAt}`, sourceLocation: { ...chapter, paragraphIndex: 0 },
          })
          return
        }
        const range = selected()
        if (!range) return
        if (intent.action === 'more') {
          // The reader's own selection bar over the passage, with its full menu.
          const word = marginHost?.querySelector<HTMLElement>(`[data-testid="lab-word"][data-paragraph-index="${range.paragraphIndex}"][data-word-index="${range.fromWord}"]`)
            ?? document.querySelector<HTMLElement>(`[data-testid="lab-word"][data-paragraph-index="${range.paragraphIndex}"][data-word-index="${range.fromWord}"]`)
          const box = word?.getBoundingClientRect()
          handleSelectRange(range, box ? box.left + box.width / 2 : window.innerWidth / 2, box ? box.top : window.innerHeight / 3)
          return
        }
        openPhoneCard({ kind: intent.action, passage: passageAt(range), openedAt: Date.now() })
        return
      }
      case 'primer': openChapterNotes('primer', book.chapterNumber, 'pill'); return
      case 'summary': chapterSummaryRef.current(); return
      case 'recap': openChapterNotes(CHAPTER_SUMMARY_KIND, book.chapterNumber, 'pill', 'summary', 'end'); return
      case 'quiz': quizChapterRef.current(undefined, true); return
      case 'contents': setReaderControlsVisible(true); setTocOpen(true); return
      case 'notebook': handleSuperMenuSelect('notebook'); return
      case 'appearance': setSuperMenuOpen(false); setCompareFromLayout(false); setSuperSheet('reading'); return
      case 'menu': openSuperMenu(); return
    }
  }
  useEffect(() => {
    const intent = sceneHandoffRef.current
    if (!intent || !readerReady || initialResolving || book.chaptersProvisional) return
    // Once, and only in the chapter the scene page linked to.
    sceneHandoffRef.current = null
    if ((book.bookId || 'bible') !== intent.bookId || book.chapterNumber !== intent.chapterNumber) return
    runSceneHandoffRef.current(intent)
  }, [readerReady, initialResolving, book.chaptersProvisional, book.bookId, book.chapterNumber])
  // Book scroll: an action on a neighbouring chapter (its pills, a selection in it, one of its margin cards) first makes
  // that chapter the reader's own where it stands (nothing on the page moves), then runs as in any chapter. The action
  // reads the reader's state through refs, so it sees the adopted chapter, not the one it was asked from.
  const bookScrollActs = useRef({ handleSelectRange, openChapterNotes })
  bookScrollActs.current.handleSelectRange = handleSelectRange
  bookScrollActs.current.openChapterNotes = openChapterNotes
  const actOnChapter = (chapter: number, run: () => void, where: 'start' | 'end' = 'start') => {
    if (chapter === book.chapterNumber) { run(); return }
    pendingChapterAction.current = { chapter, run, at: Date.now() }
    explicitAdoption.current = true
    const adopted = bookScrollControl.current?.adopt(chapter, where) ?? false
    explicitAdoption.current = false
    if (!adopted) pendingChapterAction.current = null
  }
  actOnChapterRef.current = (chapter, run) => actOnChapter(chapter, run)
  useEffect(() => {
    const pending = pendingChapterAction.current
    if (!pending) return
    // A handoff the reader refused (an overlay, a restore) is dropped rather than run later, somewhere else.
    if (Date.now() - pending.at > 8000) { pendingChapterAction.current = null; return }
    if (pending.chapter !== book.chapterNumber || !continuousReady) return
    pendingChapterAction.current = null
    // After the adopted chapter's words are painted as the reader's own.
    const frame = requestAnimationFrame(() => pending.run())
    return () => cancelAnimationFrame(frame)
  }, [book.chapterNumber, continuousReady, book.paragraphs])
  const marginCatchUpRef = useRef<() => void>(() => {})
  const bookPrimer = useBookPrimerAvailable(privateBook ? null : book.bookId || null)
  const firstChapterTitle = book.chapters[0]?.title ?? ''
  const angleOfferOn = !!firstChapterTitle && !bookAngle.trim()
  const marginPills: MarginPhonePills | null = useMemo(() => (marginPhone || sharedReader) ? {
    ...(marginPhone ? {
      layout: 'phone' as const,
      onSummary: () => chapterSummaryRef.current(),
      // Every chapter has its Summary, the first included (Anders, 10 Nov 2026).
      summary: true,
      book: firstChapterTitle ? {
        firstChapterTitle, title: book.bookTitle, author: book.bookAuthor || undefined, primer: bookPrimer,
        onPrimer: () => openBookActionRef.current('primer'), onSummary: () => openBookActionRef.current('summary'),
      } : null,
      // The simple first page (16 Nov 2026): until the reader first uses Ask, Explain or Simplify.
      firstVisit,
    } : continuousReader ? { layout: 'desktop' as const } : {}),
    catchUp: marginCatchUp,
    onCatchUp: () => { if (!initialResolving && !book.chaptersProvisional) { if (continuousReader) { if (phoneCardRef.current?.kind === 'note' || phoneCardRef.current?.kind === 'chapter-note') closePhoneCard(); desktopUnitAnchorsRef.current.set(`mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`, {paragraphIndex:placeRef.current.paragraphIndex,fromWord:placeRef.current.wordIndex ?? 0}); setDesktopCatchup(true); setDesktopOpenId(`mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`); setDesktopContinuationId(`mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`) } else setSuperSheet('catchup') } },
    onQuiz: anchor => { if (!initialResolving && !book.chaptersProvisional) quizChapterRef.current(anchor) },
    // The reading angle is offered at the end of the book's first chapter while the book has none (16 Nov 2026).
    angleOffer: angleOfferOn ? { chapterTitle: firstChapterTitle, onOpen: () => openReadingAngleRef.current() } : null,
  } : null, [marginPhone, sharedReader, marginCatchUp, initialResolving, book.chaptersProvisional, continuousReader, book.chapterNumber, readerEditionKey, privateBook, firstChapterTitle, book.bookTitle, book.bookAuthor, bookPrimer, firstVisit, angleOfferOn])
  marginCatchUpRef.current = () => marginPills?.onCatchUp?.()
  marginPhoneNoteRef.current = (chapterNumber: number) => {
    if (!(marginPhone || sharedReader)) return false
    const chapter = book.chapters.find(item => item.number === chapterNumber)
    setPhoneNote(highlightsApi.chapterNotes.find(note => note.chapterNumber === chapterNumber)?.note ?? '')
    openPhoneCard({ kind: 'chapter-note', chapterNumber, chapterLabel: chapter?.title || book.chapterLabel })
    return true
  }
  quizChapterRef.current = (anchor, atStart = false) => { desktopQuizAnchorRef.current = anchor ?? null; desktopQuizAtStartRef.current = atStart; setDraft(''); openPhoneCard({ kind: 'quiz', passage: null, chapterNumber: book.chapterNumber, chapterLabel: book.chapterLabel, openedAt: Date.now() }) }

  // The layout trace (labLayoutTrace.ts, ?layoutTrace=1): which cards and
  // sheets are open, each open and close, and every page the reader lands on.
  // Off, these are a cached false and nothing else runs.
  const traceOn = layoutTraceOn()
  const traceOpen = traceOn ? [
    selectionPopup && (marginPhone
      ? popupMode === 'character' && selectionPopup.character ? 'card:character' : popupMode === 'define' ? 'card:define' : `selection-bar:${popupMode}`
      : `popup:${popupMode}`),
    phoneCard && `card:${phoneCard.kind}`,
    phoneAskOpen && 'ask-sheet',
    tocOpen && 'contents',
    superMenuOpen && 't-menu',
    superSheet && `sheet:${superSheet}`,
    chapterNotes && 'chapter-notes',
    figureCard && 'figure',
    inTheBookOpen && 'in-the-book',
    bookSwitcherOpen && 'book-switcher',
    speedPopoverOpen && 'speed',
    accountPrompt && 'account-prompt',
  ].filter((name): name is string => typeof name === 'string') : []
  const traceOpenKey = traceOpen.join(',')
  const traceOpenRef = useRef<string[]>([])
  traceOpenRef.current = traceOpen
  const tracedOpenRef = useRef('')
  useEffect(() => {
    if (!traceOn) return
    setLayoutTraceOpenGetter(() => traceOpenRef.current)
    return installLayoutTraceListeners()
  }, [traceOn])
  useEffect(() => {
    if (!traceOn) return
    const before = tracedOpenRef.current ? tracedOpenRef.current.split(',') : []
    const now = traceOpenKey ? traceOpenKey.split(',') : []
    tracedOpenRef.current = traceOpenKey
    before.filter(name => !now.includes(name)).forEach(card => layoutTrace('close', { card, ch: book.chapterNumber, idx: readingPageIndexRef.current, n: readingPagesRef.current.length }))
    now.filter(name => !before.includes(name)).forEach(card => layoutTrace('open', { card, ch: book.chapterNumber, idx: readingPageIndexRef.current, n: readingPagesRef.current.length }))
  }, [traceOn, traceOpenKey, book.chapterNumber])
  useEffect(() => {
    if (!traceOn) return
    layoutTrace('page', { ch: book.chapterNumber, idx: readingPageIndex, n: readingPages.length, page: tracePage(readingPages[readingPageIndex]), layout: showPhoneChrome ? 'phone' : 'desktop', measured: measuredPaging })
  }, [traceOn, book.chapterNumber, readingPageIndex, readingPages, showPhoneChrome, measuredPaging])

  const commandOverlay = tocOpen || inTheBookOpen || speedPopoverOpen || phoneCard !== null
    || selectionPopup !== null || superMenuOpen || superSheet !== null || bookSwitcherOpen || accountPrompt !== null
  const canReadCommand = () => !initialResolving && !frontispieceVisible && !temporaryHold

  const canTurnCommand = () => !initialResolving && !temporaryHold && !phoneAskOpen && !desktopAskOpen && !callOpen
  const editionCommand = (kind: string) => bookEditions.find(e => e.key === `${kind}-en`)
  useDesktopCommands({
    blocked: () => commandOverlay || initialResolving || Boolean(temporaryHold),
    prepare: () => { setTocOpen(false); setSuperMenuOpen(false); setSuperSheet(null); setBookSwitcherOpen(false); setSpeedPopoverOpen(false); setSelectionPopup(null); setInTheBookOpen(false); setAccountPrompt(null) },
    commands: [
      { id: 'chat', label: 'Chat about this book', key: 'c', enabled: canReadCommand, run: () => { handleChat(); requestAnimationFrame(() => askInputRef.current?.focus({ preventScroll: true })) } },
      { id: 'talk', label: callOpen || ask.voiceActive ? 'End voice conversation' : 'Talk about this book', key: 't', enabled: canReadCommand, run: () => { if (callOpen) endCall(); else if (ask.voiceActive) closePhoneAsk(); else handleTalk() } },
      { id: 'listen', label: listen.playing ? 'Pause narration' : 'Listen to this page', key: 'p', enabled: () => canReadCommand() && !callOpen && !ask.voiceActive, run: handleBarListen },
      { id: 'read', label: 'Return to reading', key: 'r', run: () => { if(callOpen || phoneAskOpen || desktopAskOpen) closePhoneAsk(); else if(showPhoneChrome ? mobileCompareActive : desktopCompareActive) (showPhoneChrome ? toggleMobileCompareByReader : toggleDesktopCompareByReader)() } },
      { id: 'next', label: 'Next page', key: 'j', enabled: canTurnCommand, run: () => turnPage(1) },
      { id: 'previous', label: 'Previous page', key: 'k', enabled: canTurnCommand, run: () => turnPage(-1) },
      { id: 'next-chapter', label: 'Next chapter', key: ']', enabled: () => canTurnCommand() && nextLabChapter(book.chapters, book.chapterNumber) != null, run: () => { const n=nextLabChapter(book.chapters,book.chapterNumber); if(n!=null)void (listen.playing?browseToChapter(n,'start'):goToChapter(n,'start')) } },
      { id: 'previous-chapter', label: 'Previous chapter', key: '[', enabled: () => canTurnCommand() && prevLabChapter(book.chapters, book.chapterNumber) != null, run: () => { const n=prevLabChapter(book.chapters,book.chapterNumber); if(n!=null)void (listen.playing?browseToChapter(n,'start'):goToChapter(n,'start')) } },
      { id: 'contents', label: 'Contents, highlights and notes', key: 'i', enabled: canReadCommand, run: () => { setReaderControlsVisible(true); setTocOpen(true) } },
      { id: 'editions', label: 'Book settings', key: 'e', enabled: canReadCommand, run: () => handleSuperMenuSelect('editions') },
      { id: 'original', label: 'Read original English', key: 'o', enabled: () => canReadCommand() && !!editionCommand('original'), run: () => { const e=editionCommand('original');if(e)updatePrefs({...prefs,primaryEdition:e.key,compareOpen:prefs.compareOpen && prefs.compareEdition!==e.key}) } },
      { id: 'modern', label: 'Read modern English', key: 'm', enabled: () => canReadCommand() && !!editionCommand('modern'), run: () => { const e=editionCommand('modern');if(e)updatePrefs({...prefs,primaryEdition:e.key,compareOpen:prefs.compareOpen && prefs.compareEdition!==e.key}) } },
      { id: 'compare', label: 'Compare editions', key: 'x', enabled: () => canReadCommand() && !handheldMargin && (showPhoneChrome ? mobileCompareEnabled : desktopCompareEnabled), run: () => (showPhoneChrome ? toggleMobileCompareByReader : toggleDesktopCompareByReader)() },
      { id: 'books', label: 'Switch book', key: 'b', run: openBookSwitcher },
      { id: 'library', label: 'Open the library', key: 'l', run: () => handleSuperMenuSelect('library', 'elsewhere') },
      { id: 'settings', label: 'Aa', key: 's', run: () => handleSuperMenuSelect('text') },
      { id: 'audio', label: 'Audio settings', key: 'v', run: () => handleSuperMenuSelect('audio') },
      { id: 'account', label: 'Profile', key: 'a', run: () => handleSuperMenuSelect('account') },
      { id: 'ai-settings', label: 'AI settings', run: () => openAiSettings(false, 'direct') },
      { id: 'fullscreen', label: 'Toggle full screen', key: 'f', run: () => { void toggleFullscreen() } },
      { id: 'undo-highlight', label: 'Undo last highlight or note change', enabled: highlightsApi.canUndo, run: () => { highlightUndoRef.current() } },
    ].filter(command => command.id !== 'fullscreen' || !newReader || nrFullscreenOffered())
      .filter(command => !privateBook || !USER_BOOK_HIDDEN_COMMANDS.has(command.id) || (command.id === 'listen' && ownNarration) || (command.id === 'editions' && ownEditions))
      // Free reading mode keeps reading, moving and the editions (freeMode.ts FREE_MODE_COMMANDS); its O and M are its own switch.
      .filter(command => !FREE_MODE || FREE_MODE_COMMANDS.has(command.id))
      .map(command => FREE_MODE && (command.id === 'original' || command.id === 'modern') ? { ...command, run: () => chooseFreeModeView(`${command.id}-en`) } : command),
  })

  // The /try page's reader (tryDemo/tryDemo.ts): the page's own Original | Modern English switch (phone) runs here
  // as the reader's own; nothing else is ever done for the visitor. What they do is reported back by useTryDemo.
  const tryDemoHandles = useRef<TryDemoHandles>(null as unknown as TryDemoHandles)
  tryDemoHandles.current = {
    edition: kind => {
      const target = editionCommand(kind)
      // On the phone the Explain sheet would cover the page that changes (M6): close it; the note stays in the margin.
      if (showPhoneChrome && phoneCardRef.current) closePhoneCard()
      if (target && prefs.primaryEdition !== target.key) updatePrefs({ ...prefs, primaryEdition: target.key, compareOpen: prefs.compareOpen && prefs.compareEdition !== target.key })
    },
  }
  useTryDemo(tryDemoHandles, {
    ready: readerReady && !initialResolving,
    phone: showPhoneChrome,
    edition: readerEditionKey,
    playing: listen.playing,
    card: phoneCard?.kind ?? null,
    selection: selectionPopup !== null,
    chapterCard: chapterNotes ? (chapterNotes.as ?? chapterNotes.request.kind) : null,
  })
  useEffect(() => {
    // Free reading mode asks for nothing but an account once the device's free AI actions are used (freeMode.ts):
    // no other sign-in, Premium or keep-your-place prompt is ever shown.
    if (FREE_MODE && accountPrompt && !freeModeAllowsAccountPrompt(accountPrompt.action)) { setAccountPrompt(null); return }
    if (!TRY_DEMO || !accountPrompt) return
    // The page shows its own card ("Keep the conversation going"; for Listen, the reader's listening copy).
    tryDemoTell({ type: 'account', action: accountPrompt.action })
    setAccountPrompt(null)
  }, [accountPrompt])

  const openNotebookConversation = (conversation: ChatConversation) => {
    if (conversation.bookId !== (book.bookId || 'bible')) return
    closePhoneCard()
    setDesktopOpenId(null)
    setTocOpen(false)
    setSelectionPopup(null)
    setDraft('')
    setAskAttachment(null)
    const firstAnswer = conversation.messages.findIndex(message => message.role === 'assistant')
    const discussed = !conversation.card || conversation.card.kind === 'ask'
      || conversation.messages.slice(firstAnswer + 1).some(message => message.role === 'user')
    if (discussed && conversation.card?.kind !== 'quiz') {
      ask.revealConversation(conversation.id)
      setNotebookCard(null)
      setContentsConversation(conversation)
      setDesktopContinuationId(conversation.id)
      setPhoneAskOpen(showPhoneChrome)
      setDesktopAskOpen(!showPhoneChrome)
    } else {
      setNotebookCard(conversation)
      setContentsConversation(null)
      setDesktopContinuationId(null)
      setPhoneAskOpen(false)
      setDesktopAskOpen(false)
    }
  }

  // The chat's thread and composer: the desktop panel, the phone's Chat sheet, or (margin mode) the Chat card.
  // The new reader draws its chat (newReader/ai/chat, N-32) with exactly these props.
  const AskPane = nrChat ? nrChat.NrChatPanel : LabAskPane
  const askPaneElement = (
          <WithDraft store={draftStore}>{draft => <AskPane
            focusTurnId={readingChatFocusTurn(ask.turns, contentsConversation)}
            onBackToContents={contentsConversation ? returnToContents : undefined}
            dictationState={dictation.state}
            onStopVoice={callOpen ? endCall : ask.stopVoice}
            conversationState={ask.conversationState}
            voiceActive={ask.voiceActive}
            typedLoading={ask.typedLoading}
            typedStatus={ask.typedStatus}
            turns={askFresh && askFresh.bookId === (book.bookId || 'bible') ? freshAskTurns(readingChatTurns(ask.turns, ask.conversations), askFresh) : readingChatTurns(ask.turns, ask.conversations)}
            historyStatus={ask.historyStatus}
            draft={draft}
            attachment={askAttachment && askAttachment.bookId === book.bookId ? { text: askAttachment.text, kind: askAttachment.figure ? 'figure' : 'highlight' } : null}
            onRemoveAttachment={() => setAskAttachment(null)}
            onDraftChange={(text) => { dictation.stop(); setDraft(text) }}
            onSubmit={(text) => { dictation.stop(); handleAsk(text) }}
            onMic={FREE_MODE ? undefined : handleMic}
            onVoiceMode={FREE_MODE ? undefined : () => {
              dictation.stop()
              handleTalk()
            }}
            onRetry={ask.retryTyped}
            notice={dictation.notice || (nrChat ? askNoticeText : askNotice)}
            onDone={marginPhone && !nrChat ? undefined : () => { dictation.stop(); closePhoneAsk() }}
            phoneSheet={!!phoneAsk}
            embeddedPhoneCard={!!(marginPhone && phoneAsk)}
            composerPlaceholder={marginPhone && phoneAsk ? `Ask about ${paintedChapterLabel || book.chapterLabel || book.bookTitle}…` : undefined}
            desktopCompanion={!showPhoneChrome ? (chrome === 'talking' ? 'talk' : 'chat') : undefined}
            onKeyboardOpenChange={marginPhone ? undefined : setPhoneKeyboardOpen}
            inputRef={askInputRef}
            chapterLabels={Object.fromEntries(book.chapters.map(chapter => [chapter.number, chapter.title]))}
            minimized={!showPhoneChrome ? desktopChatMinimized : undefined}
            // The new chat's account read-out: the allowance row and a guest's limit (N-34, N-35). Not a LabAskPane prop.
            {...(nrChat ? { nrAccount: { signedIn, bookId: book.bookId || 'bible', getToken: async () => authToken ?? await readSupabaseAccessToken() }, nrChatShow } : {}) as object}
            onMinimizedChange={!showPhoneChrome ? setDesktopChatMinimized : undefined}

          />}</WithDraft>
  )


  // The new reader's Talk (newReader/ai/talk; N-38, N-39): the call's view and production's handlers, drawn as the
  // narration ribbon's row in every layout (owner ruling 11 Dec 2026, option A refined; DESIGN-RULES.md 12.5a). A guest
  // whose two minutes are used sees it in the ribbon, not in the account sheet.
  const nrTalkTrial = !!nrChat && accountPrompt?.action === 'voice'
  const nrTalkRow = (layout: NrLayout) => nrChat && <nrChat.NrTalkRibbon
    layout={layout}
    view={callView}
    getAssistantLevel={ask.getAssistantLevel}
    reducedMotion={reducedMotion}
    notice={askNoticeText}
    onMuteToggle={toggleCallMute}
    onEnd={() => { if (nrTalkTrial) closeAccountPrompt(); if (callOpen) endCall() }}
    onReconnect={reconnectCall}
    talkSpeed={ask.talkSpeed}
    onTalkSpeedChange={ask.setTalkSpeed}
    turns={ask.turns}
    moved={nrTalkMove ? { chapter: nrTalkMove.chapter, onUndo: () => {
      const from = nrTalkMove.from
      setNrTalkMove(null)
      void goToChapter(from.chapter, 'start', false, { paragraphIndex: from.paragraphIndex, wordIndex: from.wordIndex })
    } } : null}
    trialEnded={nrTalkTrial ? {
      createHref: labSignInHref('create', signInReturnTo, 'save_place'),
      signInHref: labSignInHref('signin', signInReturnTo, 'save_place'),
      onFollow: () => rememberSignInBook(book.bookTitle),
    } : null}
  />

  /** The open card's body: the passage, what the action shows, and the follow-up line. */
  const leaveSelectionInfo = (showActions = false) => {
    dictation.stop()
    phoneAnswerRef.current = null
    setSharedCardSaveError(false)
    if (showActions) setPopupMode('main')
    else dismissSelectionPopup()
  }
  const renderPhoneCard = (card: PhoneCard, fromSelection = false) => {
    const ResponseCard = sharedReader && !showPhoneChrome ? LabDesktopCard : LabPhoneCard
    // Talk about the card: what it showed is kept first (as a follow-up keeps it), then the voice conversation opens.
    const talkAbout = (passage: PhonePassage | null) => () => {
      const shown = phoneAnswerRef.current
      if (passage && shown && !shown.kept && shown.answer) {
        ask.keepExplanation(passage.text, shown.answer, passage.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: passage.chapterNumber })
        shown.kept = true
      }
      dictation.stop()
      ask.primeVoice()
      requestAnimationFrame(() => handleTalk())
    }
    const follow = (passage: PhonePassage | null, placeholder?: string) => (
      <><PhoneFollowField draft={draftStore} onChange={text => { dictation.stop(); setDraft(text) }} onSend={text => sendPhoneFollow(passage, text)}
        onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={talkAbout(passage)} inputRef={phoneFieldRef} placeholder={placeholder} disabled={ask.typedLoading} /></>
    )
    // The card's name as shown, in the reader's interface language; what is kept in the Notebook keeps the English name.
    const name = phoneCardName(card.kind, uiLang)
    const keptName = PHONE_CARD_NAMES[card.kind]
    if (card.kind === 'note' || card.kind === 'chapter-note') {
      return (
        <ResponseCard {...(continuousReader ? { embedded: true } : {})} {...(sharedReader && !showPhoneChrome && 'passage' in card ? { passageText: card.passage?.text } : {})} {...(sharedReader && !showPhoneChrome ? { hasPassage: 'passage' in card && !!card.passage?.ranges?.length } : {})} label={phoneCardLabel(name, card.kind === 'note' ? card.passage.chapterLabel : card.chapterLabel)} kind={card.kind} onClose={closePhoneCard} onDelete={() => deletePhoneCard(card)} deleteLabel={ui(card.kind === 'note' ? 'card.deleteNote' : 'card.deleteChapterNote')} foot={continuousReader ? <div className="lab-pcard-note-ask"><button type="button" className="lab-pcard-link" data-testid="lab-note-ask" onPointerDown={event => event.preventDefault()} onClick={() => {
          // "Ask" (Anders, 20 Nov 2026): the note's own field is gone (#879); this opens an Ask card about the note, with
          // the note on top and its question field ready. Nothing is sent until the reader asks, and the field is not
          // focused: no card field takes the focus by itself (iPhone feedback, 20 Oct 2026).
          const text = phoneNoteRef.current.trim()
          const openedAt = Date.now()
          const source = card.kind === 'note' ? card.passage : phoneChapterPassage()
          const passage = text ? { ...source, text } : source
          if (text) desktopNoteConversionRef.current.set(openedAt, { ...(card.kind === 'note' ? {highlightId:card.highlightId, created:card.created} : {chapterNumber:card.chapterNumber}), text })
          closePhoneCard()
          openPhoneCard({kind:'ask', passage, openedAt})
          setDraft('')
        }}>{ui('bar.ask')}</button></div> : undefined}>
          <PhoneNoteBody value={phoneNote} onChange={text => { setPhoneNote(text); if (continuousReader) { if (card.kind === 'note') highlightsApi.setNote(card.highlightId, text); else highlightsApi.setChapterNote(card.chapterNumber, text) } }} inputRef={phoneFieldRef as unknown as MutableRefObject<HTMLElement | null>} chapter={card.kind === 'chapter-note'} phone={showPhoneChrome} />
        </ResponseCard>
      )
    }
    if (card.kind === 'quiz') {
      const passage = card.passage ?? phoneChapterPassage()
      return (
        <ResponseCard {...(continuousReader ? { embedded: true } : {})} {...(sharedReader && !showPhoneChrome && 'passage' in card ? { passageText: card.passage?.text } : {})} {...(sharedReader && !showPhoneChrome ? { hasPassage: 'passage' in card && !!card.passage?.ranges?.length } : {})} {...(sharedReader && !showPhoneChrome && !card.passage && desktopQuizAnchorRef.current ? { getAnchor: () => desktopQuizAnchorRef.current } : {})} label={phoneCardLabel(name, card.chapterLabel)} kind="quiz" onClose={closePhoneCard} onDelete={closePhoneCard}>
          <WithDraft store={draftStore}>{draft => <PhoneQuizBody
            request={onDelta => phoneCompanion(passage, 'quiz', onDelta)}
            mark={(question, answer, turns) => phoneCompanion({ ...passage, text: '' }, 'quiz_check', () => {}, { question: question.q, expected: question.answer, why: question.why, answer, turns })}
            onComplete={summary => {
              if (!sharedReader) return
              const range = passage.ranges?.find(part => part.chapterNumber === passage.chapterNumber)?.range
              const saved = ask.saveCard({
                source: userBook
                  ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' }
                  : { kind: 'catalogue', bookId: book.bookId || 'bible' },
                id: `react_quiz_${card.openedAt}`, kind: 'quiz', chapterNumber: passage.chapterNumber,
                ...(range ? { anchor: { editionKey: passage.editionKey, chapterNumber: passage.chapterNumber,
                  paragraphIndex: range.paragraphIndex, fromWord: range.fromWord,
                  endParagraphIndex: range.endParagraphIndex, toWord: range.toWord } } : {}),
                text: passage.text, turns: [{ role: 'assistant', content: summary }],
                at: card.openedAt, u: Date.now(),
              })
              setSharedCardSaveError(!saved)
            }}
            draft={draft} setDraft={setDraft} onMic={handleMic} micOn={dictation.state !== 'idle'} inputRef={phoneFieldRef}
            follow={summary => {
              const key = `quiz:${card.openedAt}`
              const keep = () => { ask.keepExplanation(phoneCardLabel(keptName, card.chapterLabel), summary, passage.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: card.chapterNumber }); return true }
              return pillCardFollow(key, keep, () => {
                if (pillCardKeptRef.current !== key && keep()) pillCardKeptRef.current = key
                ask.primeVoice()
                requestAnimationFrame(() => handleTalk())
              })
            }}
            thread={pillCardThread(card.openedAt)} />}</WithDraft>
          {sharedReader && cardSaveWarning && <p role="status">This quiz is here for now. It could not be saved on this device. Copy it before leaving the reader.</p>}
        </ResponseCard>
      )
    }
    const cardTurns = phoneCardTurns(card.openedAt)
    const turns = card.kind === 'ask' ? cardTurns : liveCardFollowupTurns(cardTurns, card.openedAt)
    const pending = ask.typedLoading && turns.length > 0
    const keep = (answer: string) => {
      if (fromSelection && (selectionPopupRef.current !== selectionPopup || popupModeRef.current !== 'define')) return
      if (!continuousReader || phoneCardRef.current === card) phoneAnswerRef.current = { card, answer, kept: false }
      // Shared cards already persist the answer in the book's chat history.
      // Do not spend local quota on a second, unread legacy explanation copy.
      if (!sharedReader && card.kind === 'explain') saveExplanation({ bookId: book.bookId || 'bible', chapterNumber: card.passage.chapterNumber, paragraphIndex: card.passage.paragraphIndex, passage: card.passage.text, answer })
      if (sharedReader && card.kind !== 'ask' && answer.trim()) {
        const range = card.passage.ranges?.find(part => part.chapterNumber === card.passage.chapterNumber)?.range
        const at = card.openedAt
        const saved = ask.saveCard({
          source: userBook
            ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' }
            : { kind: 'catalogue', bookId: book.bookId || 'bible' }, id: `react_${card.openedAt}`,
          kind: card.kind, chapterNumber: card.passage.chapterNumber,
          ...(range ? { anchor: { editionKey: card.passage.editionKey, chapterNumber: card.passage.chapterNumber,
            paragraphIndex: range.paragraphIndex, fromWord: range.fromWord,
            endParagraphIndex: range.endParagraphIndex, toWord: range.toWord } } : {}),
          text: card.passage.text, turns: [{ role: 'assistant', content: answer }], at, u: Date.now(),
        })
        setSharedCardSaveError(!saved)
      }
    }
    const lead = card.kind === 'ask' ? null
      : card.kind === 'define' ? (
        <div className="lab-pcard-define" data-testid="lab-phone-define">
          <DefinitionWithHeadword key={card.word} className="lab-pcard-headword popup-define-word" headword={!/\s/.test(card.word.trim()) ? define.result?.word || card.word : undefined} word={card.word} namesakes={card.namesakes}
            request={(onDelta, word) => phoneCompanion({ ...card.passage, text: word }, 'define', onDelta, undefined, word === card.word ? card.inSentence : undefined).then(answer => { keep(answer); return answer })}
            dictionaryDefinitions={define.loading ? undefined : define.result?.definitions} />
        </div>
      )
      : <PhoneStreamAnswer key={`${card.kind}:${card.openedAt}`} request={onDelta => phoneCompanion(card.passage, card.kind === 'explain' ? undefined : card.kind, onDelta)} onReady={keep} plain={card.kind === 'simplify'} />
    return (
      <ResponseCard {...(continuousReader ? { embedded: true } : {})} {...(sharedReader && !showPhoneChrome && 'passage' in card ? { passageText: card.passage?.text } : {})} {...(sharedReader && !showPhoneChrome ? { hasPassage: 'passage' in card && !!card.passage?.ranges?.length } : {})} label={phoneCardLabel(name, card.passage.chapterLabel)} kind={card.kind} onClose={fromSelection ? () => leaveSelectionInfo() : closePhoneCard} onDelete={fromSelection ? () => leaveSelectionInfo() : closePhoneCard}
        foot={follow(card.passage, card.kind === 'ask' ? ui('bar.askLabel') : undefined)}>
        {desktopNoteConversionRef.current.get(card.openedAt) && turns[0]?.content !== desktopNoteConversionRef.current.get(card.openedAt)!.text && <div className="lab-pcard-you"><LabInlineMarkdown>{desktopNoteConversionRef.current.get(card.openedAt)!.text}</LabInlineMarkdown></div>}
        <PhonePassageBody lead={lead} turns={turns} pending={pending} />
        {/* A follow-up that failed stays in the card with Chat's notice and its Try again (29 Oct 2026). */}
        {turns.length > 0 && ask.notice && !ask.typedLoading && <p className="lab-pcard-status" role="status" data-testid="lab-phone-card-notice">{askNotice}{ask.retryTyped && <> <button type="button" className="lab-pcard-link" onPointerDown={event => { event.preventDefault(); event.stopPropagation() }} onClick={ask.retryTyped}>{ui('card.tryAgain')}</button></>}</p>}
        {sharedReader && cardSaveWarning && <p role="status">
          {<>{ask.cardSaveFailure === 'quota' ? 'Tinct’s storage on this device is full. This answer could not be saved.' : ask.cardSaveFailure === 'access' ? 'This device is blocking storage. This answer could not be saved.' : 'This answer could not be saved.'} Copy the answer before leaving the reader.</>}{' '}
          <button type="button" onClick={() => { const retained = phoneAnswerRef.current; if (retained?.card.openedAt === card.openedAt) keep(retained.answer) }}>Retry saving</button>{' '}
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(answerSaveDetails(ask.cardSaveFailure, ask.cardAccountSaved)).then(() => setSaveDetailsCopied(true), () => setSaveDetailsCopied(false)) }}>{saveDetailsCopied ? 'Save details copied' : 'Copy save details'}</button>
        </p>}
      </ResponseCard>
    )
  }

  // ── S4 (newReader/ai, part a): the cards on a passage — Explain, Simplify, Evaluate, Counterpoint, Define, Ask ──
  // Production's requests, saves and follow-ups; the new card shell (NrPassageCard). With the switch off nothing here runs.
  const nrQuizNew = (card: PhoneCard | null) => !!nr && !!nrAi && card?.kind === 'quiz'
  const nrPassageKindOf = (card: PhoneCard | null): NrPassageKind | null => !card ? null
    : card.kind === 'explain' || card.kind === 'simplify' || card.kind === 'counterpoint' || card.kind === 'define' || card.kind === 'ask' ? card.kind
    : card.kind === 'factcheck' ? 'evaluate' : null
  const nrPassageAnchors = useRef(new Map<string, NonNullable<Parameters<NonNullable<typeof nrAi>['NrPassageCard']>[0]['anchor']>>())
  /** The card's line: the passage's words on screen (LabPassage's `lab-word` spans), first and last line. */
  const nrPassageAnchor = (key: string, ranges: { chapterNumber: number; range: { paragraphIndex: number; fromWord: number; endParagraphIndex?: number; toWord: number } }[],
    from?: { left: number; top: number; bottom: number; below: boolean; word: { left: number; top: number } | null }) => {
    let anchor = nrPassageAnchors.current.get(key)
    if (anchor) return anchor
    const words = () => {
      const found: Element[] = []
      for (const { chapterNumber, range } of ranges) {
        const last = range.endParagraphIndex ?? range.paragraphIndex
        for (let p = range.paragraphIndex; p <= last; p++) {
          const from = p === range.paragraphIndex ? range.fromWord : 0
          // A printed paragraph can contain several source verses. Match each word’s
          // own paragraph, even when the enclosing block starts in an earlier verse.
          // At least one word, should a range ever arrive empty.
          const to = p === last ? Math.max(range.toWord, p === range.paragraphIndex ? range.fromWord + 1 : 1) : Infinity
          document.querySelectorAll(`[data-testid="nr-text"] [data-testid="nr-paragraph"][data-chapter="${chapterNumber}"] [data-paragraph-index="${p}"][data-word-index]`).forEach(word => {
            const index = Number(word.getAttribute('data-word-index'))
            // `toWord` is exclusive (LabHighlightRange, marginPreviewAnchors.ts).
            if (index < from || index >= to) return
            const box = word.getBoundingClientRect()
            if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) found.push(word)
          })
        }
      }
      // A passage that runs from the left page onto the right: the card hangs on the page that holds more of it. Measured
      // as one box, from the right page's head to the left page's foot, it left the answer no room (UX check, 25 Dec 2026).
      const pages = new Map<Element | null, Element[]>()
      for (const word of found) { const page = word.closest('.lab-book-col'); pages.set(page, [...(pages.get(page) ?? []), word]) }
      return [...pages.values()].reduce<Element[]>((most, page) => page.length > most.length ? page : most, [])
    }
    const rows = (list: Element[]) => {
      // A word broken over two lines ("plaster—tied") has a box on each: its client rects, not its bounding box. The
      // passage's last word ends on its first line ("lath and plaster" ends before "tied": F268's card hangs under it).
      const boxes = list.flatMap((word, i) => {
        const rects = [...word.getClientRects()].filter(rect => rect.width > 0)
        return i === list.length - 1 ? rects.slice(0, 1) : rects
      })
      if (!boxes.length) return null
      const top = Math.min(...boxes.map(b => b.top)), bottom = Math.max(...boxes.map(b => b.bottom))
      const row = (on: DOMRect[]) => ({ left: Math.min(...on.map(b => b.left)), right: Math.max(...on.map(b => b.right)), top: Math.min(...on.map(b => b.top)), bottom: Math.max(...on.map(b => b.bottom)) })
      return { first: row(boxes.filter(b => Math.abs(b.top - top) < 4)), last: row(boxes.filter(b => Math.abs(b.bottom - bottom) < 4)), words: list, boxes }
    }
    const id = `card:${key}`
    anchor = {
      id,
      element: () => words()[0] ?? null,
      lines: () => { const r = rows(words()); return r ? { first: r.first, last: r.last } : null },
      // Sent from the Ask field once it was a card (NrSelectionBar): the card stands where that card stood, moved with
      // the passage's first word if the text has moved since.
      ...(from ? { from: () => {
        const word = words()[0]?.getBoundingClientRect()
        const dx = word && from.word ? word.left - from.word.left : 0, dy = word && from.word ? word.top - from.word.top : 0
        return { left: from.left + dx, top: from.top + dy, bottom: from.bottom + dy, below: from.below }
      } } : null),
      // The compare anchor (STATE-PAGE.md § 6): the word the card hangs on, the passage's first word or its last.
      onPlaced: side => {
        document.querySelectorAll(`[data-anchor-id="${id}"]`).forEach(el => el.removeAttribute('data-anchor-id'))
        const list = words()
        // Below: the last word that ends on the passage's last line (a word broken onto the next line, "plaster—tied",
        // would name that line instead: F268).
        const r = rows(list)
        const onLast = (word: Element) => { const rects = [...word.getClientRects()].filter(rect => rect.width > 0); return !!r && rects.length > 0 && Math.abs(rects[rects.length - 1].bottom - r.last.bottom) < 4 }
        // A one-word passage broken onto the next line ("reveries—stand", F091): the word before it on its line.
        const before = (word: Element | undefined) => {
          const index = Number(word?.getAttribute('data-word-index'))
          const previous = word && Number.isFinite(index) ? word.closest('[data-testid="nr-paragraph"]')?.querySelector(`[data-testid="lab-word"][data-word-index="${index - 1}"]`) : null
          return previous && onLast(previous) ? previous : undefined
        }
        const word = side === 'below' ? ([...list].reverse().find(onLast) ?? before(list[0]) ?? list[list.length - 1]) : list[0]
        word?.setAttribute('data-anchor-id', id)
      },
    }
    nrPassageAnchors.current.set(key, anchor)
    return anchor
  }
  const nrAiAccount = { signedIn, getToken: async () => authToken ?? await readSupabaseAccessToken() }
  // A guest's eleventh AI action (N-34, R-185): the question stays in the field, the card says why (part c's line).
  const [nrGuestLine, setNrGuestLine] = useState<string | null>(null)
  const nrGuestGate = (key: string, text: string): boolean => {
    if (!nrAi || signedIn || !nrAi.nrGuestLimited(false)) return true
    nrAi.nrKeepQuestion(key, text)
    setNrGuestLine(key)
    return false
  }
  // A question asked from a card that failed (production's ask.notice): part c's quiet line, with production's retry.
  const nrTurnFailure = (turns: readonly { role: string }[]) => {
    if (!nrAi || !ask.notice || ask.typedLoading || !turns.length || turns[turns.length - 1].role !== 'user') return null
    // A used-up allowance (production's "Not enough AI credits…" or LAB_COPY.balanceEmpty, the typed Ask's 402): the
    // card's allowance block says it, with the top-ups (F283).
    // On Free there is no allowance to block: the line names Premium.
    if (isAllowanceNotice(ask.notice)) return freePlan ? <nrAi.NrAiFailureLine notice={{ kind: 'allowance', text: { key: 'ai.planLimitAsk' }, retry: false }} /> : null
    const key = (['ai.busyService', 'ai.busyChat', 'ai.interrupted', 'ai.unavailable', 'ai.resting'] as const).find(name => ui(name) === ask.notice)
    const kind = key === 'ai.interrupted' ? 'ai-interrupted' as const : key === 'ai.busyService' || key === 'ai.busyChat' || key === 'ai.resting' ? 'ai-busy' as const : 'ai-error' as const
    return <nrAi.NrAiFailureLine notice={{ kind, text: { key: key ?? 'card.loadFailed' }, retry: !!ask.retryTyped && key !== 'ai.resting' }} onRetry={ask.retryTyped} />
  }
  const nrGuestLineFor = (key: string) => nrAi && nrGuestLine === key ? (() => {
    const hrefs = nrAi.nrGuestLimitHrefs()
    return <nrAi.NrGuestLimitLine createHref={hrefs.create} signInHref={hrefs.signIn} onLeave={() => notePlace('hide')} />
  })() : null
  // Catch me up in the notes column (R-104): beside its chapter's head while the head is on screen (F181), else at the
  // column's foot (F182).
  const nrCatchUpAnchors = useRef(new Map<number, { element: () => Element | null; columnFoot: true }>())
  const nrCatchUpAnchor = (chapterNumber: number) => {
    let anchor = nrCatchUpAnchors.current.get(chapterNumber)
    if (!anchor) {
      anchor = { columnFoot: true, element: () => [...document.querySelectorAll(`[data-testid="nr-chapter-head"][data-chapter="${chapterNumber}"] .nr-primer-run`)]
        .find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top > 56 && r.bottom < window.innerHeight }) ?? null }
      nrCatchUpAnchors.current.set(chapterNumber, anchor)
    }
    return anchor
  }
  const nrSourceOf = () => userBook
    ? { kind: 'own-text' as const, bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' }
    : { kind: 'catalogue' as const, bookId: book.bookId || 'bible' }
  const nrWaitLine = useRef<{ key: string; line: string } | null>(null)
  const [, nrRedraw] = useState(0)
  const nrStatus = (key: string) => (line: string) => { nrWaitLine.current = { key, line }; nrRedraw(n => n + 1) }
  const nrTalkAbout = (passage: PhonePassage | null) => () => {
    const shown = phoneAnswerRef.current
    if (passage && shown && !shown.kept && shown.answer) {
      ask.keepExplanation(passage.text, shown.answer, passage.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: passage.chapterNumber })
      shown.kept = true
    }
    dictation.stop()
    ask.primeVoice()
    requestAnimationFrame(() => handleTalk())
  }
  // Quiz me in the new reader's card, for the new reader only: on a selected passage (Anders, 28 Dec 2026), its card at the passage.
  const renderNrQuizCard = (card: PhoneCard) => {
    if (!nr || !nrAi || card.kind !== 'quiz') return null
    const passage = card.passage ?? phoneChapterPassage()
    return <WithDraft key={`quiz:${card.openedAt}`} store={draftStore}>{draft => <nrAi.NrQuizCard parts={{ Shell: nrAi.NrAiCard as never, Field: nrAi.NrAskField as never, Wait: nrAi.NrWait as never }}
      placement={nrAi.nrCardPlacement(nrLayout, nrCentredScroll)} account={nrAiAccount}
      anchor={nrPassageAnchor(`quiz:${card.openedAt}`, passage.ranges ?? [])}
      onClose={closePhoneCard} onShown={nrCardShown(card.openedAt)}
      request={(onDelta, asked) => phoneCompanion(passage, 'quiz', onDelta, undefined, undefined, asked)}
      mark={(question, answer, turns) => phoneCompanion({ ...passage, text: '' }, 'quiz_check', () => {}, { question: question.q, expected: question.answer, why: question.why, answer, turns })}
      draft={draft} setDraft={setDraft} onMic={handleMic} micOn={dictation.state !== 'idle'} />}</WithDraft>
  }
  /** A passage card's answer request (production's explainSelection); null for Ask, whose answers are the chat's turns. */
  const nrCardRequest = (card: PhoneCard): ((onDelta: (text: string) => void) => Promise<string>) | null => {
    if (!nrPassageKindOf(card) || card.kind === 'ask' || !('passage' in card) || !card.passage || !('openedAt' in card)) return null
    const passage = card.passage
    const intent = card.kind === 'explain' ? undefined : card.kind as 'define' | 'simplify' | 'factcheck' | 'counterpoint'
    const word = card.kind === 'define' ? card.word : undefined
    const key = `${card.kind}:${card.openedAt}`
    const fresh = (onDelta: (text: string) => void) => ask.explainSelection({
      text: word ?? passage.text, intent, editionKey: passage.editionKey, editionLabel: editionLabelFor(passage.editionKey, allBookEditions),
      paragraphs: passage.paragraphs, chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex,
      ...(card.kind === 'define' ? { inSentence: card.inSentence } : {}),
      onStatus: nrStatus(key),
    }, onDelta)
    return onDelta => {
      // The request the tap started (openPhoneCard): joined, its answer so far first; a failed one is handed to the
      // card once, and the card's Try again asks afresh.
      const early = nrEarlyAnswers.current.get(key)
      if (!early || (early.failed && early.joined)) return fresh(onDelta)
      early.joined = true
      if (early.text) onDelta(early.text)
      early.listeners.add(onDelta)
      return early.promise.finally(() => { early.listeners.delete(onDelta) })
    }
  }
  /** A passage card's answer asked for at the tap, by card (`${kind}:${openedAt}`): the card joins it (nrCardRequest). */
  const nrEarlyAnswers = useRef(new Map<string, { promise: Promise<string>; text: string; listeners: Set<(text: string) => void>; joined: boolean; failed: boolean }>())
  const nrAskEarly = (card: PhoneCard) => {
    const request = nrAi ? nrCardRequest(card) : null
    nrEarlyAnswers.current.clear()
    if (!request || !('openedAt' in card)) return
    const key = `${card.kind}:${card.openedAt}`
    // Asked before this card is in the map, so the card's request (null here) asks through `fresh`.
    const early = { promise: Promise.resolve(''), text: '', listeners: new Set<(text: string) => void>(), joined: false, failed: false }
    early.promise = request(text => { early.text = text; early.listeners.forEach(listener => listener(text)) })
    early.promise.catch(() => { early.failed = true })
    nrEarlyAnswers.current.set(key, early)
  }
  // Type-to-ask (desktop, spread and margin reader): what is typed over a selection opens a slim Ask field where the bar
  // stood, with no label and no quoted passage; the passage stays painted in the text. Sent, it opens the Ask card with
  // the question asked about the selection (owner ruling, Anders, 16 Dec 2026: "it shouldn't sort of quote the full
  // paragraph. It should just open a slim text field where the pop-up was"). The bar's Ask button still opens the card.
  const nrSlimAsk = sharedReader && nrAi ? {
    start: (seed: string) => { dictation.stop(); setDraft(seed) },
    cardWidth: () => nrAi.nrSlipWidth(nrAi.NR_ASK_WIDTH),
    field: (box: () => { left: number; top: number; bottom: number; below: boolean; card: boolean; word: { left: number; top: number } | null } | null) => <WithDraft store={draftStore}>{draft => <nrAi.NrAskField autoFocus noSpellcheck maxLines={8} value={draft} placeholder={ui('bar.askLabel')}
      onChange={text => { dictation.stop(); setDraft(text) }}
      onSend={question => {
        const selection = selectionPopup
        if (!selection) return
        const passage = phonePassageOf(selection)
        const openedAt = Date.now()
        // A question that had grown the field into a card: the Ask card stands where that card stood.
        const stood = box()
        nrSentFromFieldRef.current = openedAt
        openPhoneCard({ kind: 'ask', passage, openedAt, ...(stood?.card ? { from: { left: stood.left, top: stood.top, bottom: stood.bottom, below: stood.below, word: stood.word } } : null) })
        // A guest past the free questions: the card keeps the question and says so (as the card's own field).
        if (!nrGuestGate(`ask:${openedAt}`, question)) return
        dictation.stop()
        void ask.sendTyped(question, undefined, undefined, {
          highlightedText: passage.text, conversationId: `mc_react_${openedAt}`,
          sourceLocation: { chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex },
          onAccepted: () => setDraft(''),
        })
      }}
      onMic={handleMic} micOn={dictation.state !== 'idle'}
      onTalk={() => { const passage = selectionPopup ? phonePassageOf(selectionPopup) : null; dismissSelectionPopup(); nrTalkAbout(passage)() }}
      disabled={ask.typedLoading} />}</WithDraft>,
  } : undefined
  /** The bin of an AI line or card in the notes column: its kept card goes, with production's undo. */
  const nrRemoveAiCard = (id: string) => {
    const item = ask.conversations.find(entry => entry.card?.id === id)
    if (nrSavedCard === id) setNrSavedCard(null)
    const open = phoneCardRef.current as { openedAt?: number } | null
    if (open?.openedAt != null && `react_${open.openedAt}` === id) closePhoneCard()
    // An Ask of this visit is not saved again from its turns once it is removed.
    nrAskCardsRef.current = nrAskCardsRef.current.filter(card => `react_${card.openedAt}` !== id)
    // Nor is a Define that was asked something: its card and its definition are forgotten with it.
    for (const card of nrDefineCardsRef.current) if (`react_${card.openedAt}` === id) nrDefineAnswersRef.current.delete(card.openedAt)
    nrDefineCardsRef.current = nrDefineCardsRef.current.filter(card => `react_${card.openedAt}` !== id)
    if (item) deleteMarginConversationRef.current(item)
  }
  const renderNrPassageCard = (card: PhoneCard) => {
    const kind = nrPassageKindOf(card)
    if (!nrAi || !kind || !('passage' in card) || !card.passage || !('openedAt' in card)) return null
    const passage = card.passage
    const key = `${card.kind}:${card.openedAt}`
    const cardTurns = phoneCardTurns(card.openedAt)
    const turns = card.kind === 'ask' ? cardTurns : liveCardFollowupTurns(cardTurns, card.openedAt)
    // Define in Scroll on a desktop (the approved mockup "Define as a pop-up in Scroll", 1 Jan 2027): a small pop-up
    // under the word, kept nowhere. Asked a question, it moves into the margin and is kept as a card (the promotion
    // below). Each is its own card (key): the pop-up hangs under the word, the card stands in the notes column.
    const definePop = card.kind === 'define' && nrLayout === 'margin' && !nrCentredScroll
    const defineAsked = definePop && turns.length > 0
    const keep = (answer: string) => {
      phoneAnswerRef.current = { card, answer, kept: false }
      if (card.kind === 'define') { const shown = nrDefineAnswersRef.current; if (shown.get(card.openedAt) !== answer && answer.trim()) setNrDefineArrived(count => count + 1); shown.set(card.openedAt, answer); if (shown.size > 24) shown.delete(shown.keys().next().value!); if (definePop && !nrDefineCardsRef.current.includes(card)) nrDefineCardsRef.current = [...nrDefineCardsRef.current.slice(-7), card] }
      // Define is never saved (R-120); Ask is saved with its turns once they are complete (the promotion below).
      if (!sharedReader || card.kind === 'ask' || card.kind === 'define' || !answer.trim()) return
      const range = passage.ranges?.find(part => part.chapterNumber === passage.chapterNumber)?.range
      const saved = ask.saveCard({
        source: nrSourceOf(), id: `react_${card.openedAt}`, kind: card.kind, chapterNumber: passage.chapterNumber,
        ...(range ? { anchor: { editionKey: passage.editionKey, chapterNumber: passage.chapterNumber, paragraphIndex: range.paragraphIndex, fromWord: range.fromWord, endParagraphIndex: range.endParagraphIndex, toWord: range.toWord } } : {}),
        text: passage.text, turns: [{ role: 'assistant', content: answer }], at: card.openedAt, u: Date.now(),
      })
      setSharedCardSaveError(!saved)
    }
    const word = card.kind === 'define' ? card.word : undefined
    const wait = nrWaitLine.current?.key === key ? nrWaitLine.current.line : card.kind === 'ask' ? ask.typedStatus : null
    return <nrAi.NrPassageCard key={definePop ? `${key}:${defineAsked ? 'card' : 'pop'}` : key} kind={kind} immediate={nrImmediateSheet(card)} account={nrAiAccount}
      placement={definePop && !defineAsked ? 'scroll-page' : nrAi.nrCardPlacement(nrLayout, nrCentredScroll)} pop={definePop && !defineAsked}
      pane={nrLayout === 'sideways' ? 'sideways' : nrPane}
      anchor={nrPassageAnchor(key, passage.ranges ?? [], card.kind === 'ask' ? card.from : undefined)}
      passage={passage.text}
      // Already asked for at the tap (openPhoneCard): explainSelection joins that request rather than asking again.
      // The pop-up's definition is not asked for again when it becomes the card: the answer it showed.
      request={defineAsked && nrDefineAnswersRef.current.has(card.openedAt) ? () => Promise.resolve(nrDefineAnswersRef.current.get(card.openedAt)!) : nrCardRequest(card) ?? undefined}
      onReady={keep}
      word={word}
      dictionary={card.kind === 'define' ? (define.loading ? null : define.result?.definitions) : undefined}
      turns={turns.map(turn => ({ id: turn.id, role: turn.role, content: turn.content }))}
      pending={ask.typedLoading && (card.kind === 'ask' || turns.length > 0)}
      waitLine={wait}
      onClose={closePhoneCard}
      turnFailure={nrTurnFailure(turns)}
      onShown={nrCardShown(card.openedAt)}
      onRemove={continuousReader && (card.kind !== 'define' || defineAsked) ? () => nrRemoveAiCard(`react_${card.openedAt}`) : undefined}
      kept={nrGuestLine === key}
      after={nrGuestLineFor(key)}
      under={sharedReader && (cardSaveWarning || ask.cardAccountFailed(`react_${card.openedAt}`)) && card.kind !== 'ask' && card.kind !== 'define' && <nrAi.NrKeptOnDeviceLine
        onRetrySaving={() => {
          // Only the account copy failed (N-36): send the same versioned write again. Otherwise store it again.
          if (!cardSaveWarning) { ask.retryCardAccountSave(`react_${card.openedAt}`); return }
          const retained = phoneAnswerRef.current
          if (retained?.card === card) keep(retained.answer)
        }}
        onCopy={() => { const retained = phoneAnswerRef.current; if (retained?.answer) void navigator.clipboard?.writeText(retained.answer).catch(() => {}) }} />}
      field={<WithDraft store={draftStore}>{draft => <nrAi.NrAskField noTalk={nrLayout === 'phone' || nrLayout === 'sideways'} big={nrLayout === 'phone' && nrGuestLine !== key} value={draft}
        // An Ask card's first question on its way (phone and pages): the card stays as it stood, the question shown in its field.
        placeholder={card.kind === 'define' && !defineAsked ? ui('nr.ai.defineAsk') : card.kind === 'ask' && !turns.length ? ui('bar.askLabel') : undefined}
        autoFocus={(card.kind === 'ask' && !turns.length) || nrSentFromFieldRef.current === card.openedAt}
        onChange={text => { dictation.stop(); setDraft(text) }}
        onSend={text => { if (definePop && !defineAsked) nrSentFromFieldRef.current = card.openedAt; if (nrGuestGate(key, text)) sendPhoneFollow(word ? { ...passage, text: word } : passage, text) }}
        onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={nrTalkAbout(passage)} disabled={ask.typedLoading} />}</WithDraft>} />
  }
  // A saved AI card opened again from its margin number (R-110): the same answer, never asked again.
  const [nrSavedCard, setNrSavedCard] = useState<string | null>(null)
  // Talk closes the new reader's passage cards (owner ruling 11 Dec 2026: Talk must never leave or open a card): the
  // conversation is the Talk panel's; a card's question was kept for it before the call (nrTalkAbout).
  useEffect(() => {
    if (!callOpen || !nrAiRef.current) return
    setNrSavedCard(null)
    const open = phoneCardRef.current
    if (open && (open.kind === 'explain' || open.kind === 'simplify' || open.kind === 'factcheck' || open.kind === 'counterpoint' || open.kind === 'define' || open.kind === 'ask')) closePhoneCard()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callOpen])
  // One Escape closes Chat or a card even from its field (Anders, 16 Dec 2026: "escape should always close the fields"),
  // but an unsent question is not lost by it: it is kept for that chat or card and is in the field again when the same
  // one reopens. Kept only when the Escape did close it (the draft was cleared); a note saves itself (closePhoneCard).
  // The new reader only: today's reader keeps its rule that leaving Chat or a card discards an unsent line.
  const escapedDraftRef = useRef<{ key: string; text: string } | null>(null)
  const draftKeys = (): { chat: string | null; card: string | null } => {
    const card = phoneCardRef.current
    return {
      chat: phoneAskOpen || desktopAskOpen ? 'chat' : null,
      card: card && card.kind !== 'note' && card.kind !== 'chapter-note' && card.passage ? `${card.kind}:${card.passage.text}`
        : nrSavedCard ? `saved:${nrSavedCard}` : chapterNotes ? `notes:${chapterNotes.request.kind}:${chapterNotes.request.chapterNumber}` : null,
    }
  }
  const draftKeysRef = useRef(draftKeys)
  draftKeysRef.current = draftKeys
  useEffect(() => {
    if (!newReader) return
    const keep = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return
      const text = draftStore.get()
      if (!text.trim()) return
      const keys = draftKeysRef.current()
      const inChat = document.activeElement?.closest('[data-testid="nr-chat"]')
      const key = (inChat ? keys.chat : keys.card ?? keys.chat)
      if (!key) return
      const kept = { key, text }
      escapedDraftRef.current = kept
      // Still in its field (the Escape closed something else on top): nothing was lost, nothing to keep.
      setTimeout(() => { if (draftStore.get() && escapedDraftRef.current === kept) escapedDraftRef.current = null }, 0)
    }
    window.addEventListener('keydown', keep, true)
    return () => window.removeEventListener('keydown', keep, true)
  }, [newReader, draftStore])
  useEffect(() => {
    const kept = escapedDraftRef.current
    if (!kept || draftStore.get()) return
    const keys = draftKeysRef.current()
    if (kept.key !== keys.chat && kept.key !== keys.card) return
    escapedDraftRef.current = null
    setDraft(kept.text)
  }, [phoneAskOpen, desktopAskOpen, phoneCard, nrSavedCard, chapterNotes, draftStore, setDraft])
  // The saved AI card whose card is open: one opened again from its number, or a new card once its answer is saved.
  const nrOpenAiCardId = (): string | null => !nrAi ? null : nrSavedCard
    ?? (phoneCard && nrPassageKindOf(phoneCard) ? ask.conversations.find(item => item.id === desktopCardId(phoneCard))?.card?.id ?? null : null)
  /** "made in the original · 1851": where a note or card shown in another edition was made (rule 15.9; DATA.md § 6). */
  const nrMadeIn = (editionKey: string) => ui('nr.card.madeIn', { title: nr ? nr.nrEditionName(allBookEditions.find(edition => edition.key === editionKey) ?? null, ui) : editionKey })
  const renderNrSavedCard = () => {
    if (!nrAi || !nrSavedCard) return null
    const stored = ask.conversations.find(item => item.card?.id === nrSavedCard)
    // A card made in another edition hangs on its passage in this one, and says where it was made (rule 15.9).
    const saved = stored ? inReaderEdition(stored) : undefined
    const madeInKey = stored?.card?.anchor?.editionKey && stored.card.anchor.editionKey !== readerEditionKey ? stored.card.anchor.editionKey : null
    const savedCard = saved?.card
    if (!saved || !savedCard?.anchor) return null
    // A quiz kept by the earlier reader: its questions and answers, as Notes & highlights shows them.
    if (savedCard.kind === 'quiz') return <nrAi.NrAiCard key={`saved:${savedCard.id}`} kind="quiz" label={ui('nr.end.quiz' as ReaderCopyKey)} mark placement={nrAi.nrCardPlacement(nrLayout, nrCentredScroll)}
      width={nrLayout === 'sideways' ? 300 : undefined} anchor={nrPassageAnchor(`saved:${savedCard.id}`, [{ chapterNumber: savedCard.anchor.chapterNumber, range: savedCard.anchor }])} account={nrAiAccount} onClose={() => setNrSavedCard(null)}
      onRemove={continuousReader ? () => nrRemoveAiCard(savedCard.id) : undefined}>
      {saved.messages.filter(message => message.role === 'assistant' && message.content?.trim()).map(message => <nrAi.NrAnswer key={message.id} text={message.content} streaming={false} />)}
      {madeInKey ? <p className="nr-card-made-in" data-testid="nr-card-made-in">{nrMadeIn(madeInKey)}</p> : null}
    </nrAi.NrAiCard>
    const kind = savedCard.kind === 'factcheck' ? 'evaluate'
      : savedCard.kind === 'recap' ? 'summary'
      : (['explain', 'simplify', 'counterpoint', 'define', 'ask', 'primer', 'summary'] as const).find(name => name === savedCard.kind)
    if (!kind) return null
    const messages = saved.messages.filter(message => message.content?.trim())
    const firstAnswer = messages.findIndex(message => message.role === 'assistant')
    const answer = firstAnswer >= 0 ? nrUnitBody(savedCard.kind, messages[firstAnswer].content, true) : ''
    const live = savedLiveTurns(saved)
    const rest = [...messages.slice(firstAnswer + 1).map((message, i) => ({ id: `${saved.id}:${i}`, role: message.role as 'user' | 'assistant', content: message.content })), ...live]
    const anchorRange = { chapterNumber: savedCard.anchor.chapterNumber, range: savedCard.anchor }
    const anchor = nrPassageAnchor(`saved:${savedCard.id}`, [anchorRange])
    // Held sideways, the card comes out of its ringed number, beside its passage (F027; R-045). Elsewhere it hangs on
    // the passage: the number is looked up only while the reader is sideways.
    const numberId = savedCard.id
    if (!anchor.fromNumber) anchor.fromNumber = () => document.querySelector(`.lab[data-new-reader="1"][data-nr-layout="sideways"] [data-testid="nr-margin-number"][data-anchor="${CSS.escape(numberId)}"]`)
    return <nrAi.NrPassageCard key={`saved:${savedCard.id}`} kind={kind} account={nrAiAccount} placement={nrAi.nrCardPlacement(nrLayout, nrCentredScroll)}
      pane={nrLayout === 'sideways' ? 'sideways' : nrPane}
      anchor={anchor}
      passage={savedCard.text ?? ''}
      word={kind === 'define' ? savedCard.text ?? '' : undefined}
      request={() => Promise.resolve(answer)}
      under={madeInKey ? <p className="nr-card-made-in" data-testid="nr-card-made-in">{nrMadeIn(madeInKey)}</p> : undefined}
      turns={kind === 'ask' ? [...messages.map((message, i) => ({ id: `${saved.id}:${i}`, role: message.role as 'user' | 'assistant', content: message.content })), ...live] : rest}
      // Its own answer only: the wait shows while this conversation's question waits, never another card's or Chat's.
      pending={ask.typedLoading && (live.length > 0 || messages[messages.length - 1]?.role === 'user')}
      onClose={() => setNrSavedCard(null)}
      onRemove={continuousReader ? () => nrRemoveAiCard(savedCard.id) : undefined}
      field={<WithDraft store={draftStore}>{draft => <nrAi.NrAskField noTalk={nrLayout === 'phone' || nrLayout === 'sideways'} big={nrLayout === 'phone'} value={draft}
        onChange={text => { dictation.stop(); setDraft(text) }}
        onSend={text => discussSavedCard(saved.id, text, savedCard.text)}
        onMic={handleMic} micOn={dictation.state !== 'idle'}
        onTalk={() => { dictation.stop(); ask.primeVoice(); requestAnimationFrame(() => handleTalk()) }} disabled={ask.typedLoading} />}</WithDraft>} />
  }

  // Primer, Recap, Summarize and Catch me up end with the follow-up field too (iPhone feedback, 21 Oct 2026), as a
  // margin card or as the phone's sheet: a follow-up joins the chat's conversation with what the card showed kept
  // first (as Chat from the card did); Talk starts the voice conversation about it.
  // Where the card draws only its own conversation's turns (the margin reader's cards and every new-reader card,
  // phoneCardTurns), the follow-up and what the card showed go under that conversation, `mc_react_<openedAt>`: sent
  // under none, the question was asked and answered but never drawn (Primer follow-up, Anders 16 Dec 2026).
  const pillCardKeptRef = useRef<string | null>(null)
  const pillCardConversation = (openedAt: number) => continuousReader || nrAiRef.current ? `mc_react_${openedAt}` : undefined
  const pillCardFollow = (key: string, keep: (conversationId?: string) => boolean, talk: () => void, openedAt?: number, inSheet = false) => {
    const props = {
      onChange: (text: string) => { dictation.stop(); setDraft(text) },
      onSend: (question: string) => {
        const conversationId = openedAt == null ? undefined : pillCardConversation(openedAt)
        if (pillCardKeptRef.current !== key && keep(conversationId)) pillCardKeptRef.current = key
        dictation.stop()
        void ask.sendTyped(question, undefined, undefined, { ...(conversationId ? { conversationId } : {}), onAccepted: () => setDraft('') })
      },
      onMic: handleMic, micOn: dictation.state !== 'idle', onTalk: () => { dictation.stop(); talk() }, disabled: ask.typedLoading,
    }
    return inSheet && nrAi
      ? <WithDraft store={draftStore}>{draft => <nrAi.NrAskField big value={draft} {...props} />}</WithDraft>
      : <PhoneFollowField draft={draftStore} inputRef={phoneFieldRef} {...props} />
  }
  const pillCardThread = (openedAt: number, whole = false) => {
    const all = phoneCardTurns(openedAt)
    // Keep a new-reader follow-up at the question while it waits. PhonePassageBody
    // follows the tail on each reply, which would scroll a long answer past its start.
    const turns = whole && ask.typedLoading && all[all.length - 1]?.role === 'assistant' ? all.slice(0, -1) : all
    return turns.length ? <div className="lab-pcard-thread" data-testid="lab-pill-card-thread">
      {whole ? <><PhoneThread turns={turns} pending={false} />
        {ask.typedLoading && turns[turns.length - 1]?.role === 'user' &&
          nrAi && <nrAi.NrCardStars />}
      </> : <PhonePassageBody turns={turns} pending={ask.typedLoading} />}
    </div> : null
  }

  // During a cold import, keep the chapter request in state for NrChapterNotesCard.
  // Mounting the old sheet or rail here would start a second request and flash the wrong card.
  const legacyChapterCards = !nr || newReaderAiFailed()
  const unitRailId = (notes: NonNullable<typeof chapterNotes>) => `mc_unit_${notes.as === 'summary' ? 'summary' : notes.request.kind === 'end' ? 'recap' : notes.request.kind}_${notes.request.chapterNumber}_${notes.request.editionKey}`
  useEffect(() => {
    // The new reader draws the chapter's card in its notes column itself (newReader/ai, R-103).
    if (!continuousReader || !chapterNotes || !legacyChapterCards) return
    const id = unitRailId(chapterNotes)
    if (chapterNotes.railAnchor) desktopUnitAnchorsRef.current.set(id, chapterNotes.railAnchor)
    if (phoneCardRef.current?.kind === 'note' || phoneCardRef.current?.kind === 'chapter-note') closePhoneCard()
    // One card per chapter Summary: opened again from the other end of the chapter, it moves there (never a second card).
    setDesktopChapterCards(current => current.some(item => unitRailId(item) === id) ? current.map(item => unitRailId(item) === id && !!item.atEnd !== !!chapterNotes.atEnd ? chapterNotes : item) : [...current, chapterNotes])
    setDesktopOpenId(current => current === id ? null : id)
    setDesktopContinuationId(id)
  // A deliberate pill activation opens or minimises its retained unit card.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuousReader, chapterNotes, legacyChapterCards])
  // Ask starts without an AI answer. Promote it into the same source-card store
  // only when a complete response exists, retaining its source and full thread.
  // The new reader's Ask card (every layout) is promoted the same way, but only when it was asked about a passage: an
  // Ask about the chapter or the book (no words chosen) stays a conversation, as before.
  useEffect(() => {
    if (!(continuousReader || nrAi) || ask.typedLoading) return
    const nrAsks = nrAi ? nrAskCardsRef.current.filter(card => card.passage.chapterNumber === book.chapterNumber) : []
    for (const card of [...(continuousReader ? desktopLiveCards : []), ...nrAsks]) {
      if (card.kind !== 'ask') continue
      const nrCard = nrAsks.includes(card)
      const turns = ask.turns.filter(turn => !turn.shownExplanation && !turn.cancelled && turn.conversationId === `mc_react_${card.openedAt}`)
      if (!turns.some(turn => turn.role === 'assistant' && turn.content.trim())) continue
      const id = `mc_react_${card.openedAt}`
      const existing = ask.conversations.find(item => item.id === id)
      const convertedNote = desktopNoteConversionRef.current.get(card.openedAt)
      const savedTurns = withConvertedNote(turns.map(turn => ({id:turn.id,role:turn.role,content:turn.content,at:turn.timestamp})), convertedNote ? {text:convertedNote.text,at:card.openedAt} : undefined)
      if (existing?.card && existing.messages.map(message => message.content).join('\n') === savedTurns.map(turn => turn.content).join('\n')) continue
      const range = card.passage.ranges?.find(part => part.chapterNumber === card.passage.chapterNumber)?.range
      const source = askCardSource(range, card.passage.editionKey, card.passage.chapterNumber)
      if (nrCard && !source.anchor) continue
      const saved = ask.saveCard({ source: userBook ? { kind:'own-text', bookId:userBook.bookId, ownHex:userBook.hex, converter:userBook.edition.converter, editionKey:ownSourceEditionKey(userBook.edition) as 'own'|'own-en'|'own-da' } : { kind:'catalogue', bookId:book.bookId || 'bible' },
        id:`react_${card.openedAt}`, kind:'ask', chapterNumber:card.passage.chapterNumber, text:card.passage.text,
        ...source,
        turns:savedTurns, at:card.openedAt, u:Date.now() })
      if (saved && convertedNote) { if (convertedNote.highlightId) { if (convertedNote.created) highlightsApi.remove(convertedNote.highlightId, { undoable: false }); else highlightsApi.setNote(convertedNote.highlightId, '', { undoable: false }); setDesktopLiveCards(cards => cards.filter(item => !(item.kind === 'note' && item.highlightId === convertedNote.highlightId))) }; if (convertedNote.chapterNumber != null) { highlightsApi.setChapterNote(convertedNote.chapterNumber, '', { undoable: false }); setDesktopLiveCards(cards => cards.filter(item => !(item.kind === 'chapter-note' && item.chapterNumber === convertedNote.chapterNumber))) } }
    }
  // The store mutation is guarded by completed content equality.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuousReader, desktopLiveCards, ask.turns, ask.typedLoading, book.chapterNumber])
  // A Define pop-up that was asked something is kept the same way, with its definition first: a Define card in the
  // margin like Explain, which survives scrolling and reopening (the approved mockup, 1 Jan 2027). One never asked
  // anything is kept nowhere, as before (R-120).
  useEffect(() => {
    if (!nrAi || !sharedReader || ask.typedLoading) return
    for (const card of nrDefineCardsRef.current) {
      const definition = nrDefineAnswersRef.current.get(card.openedAt)
      if (!definition?.trim()) continue
      const id = `mc_react_${card.openedAt}`
      const turns = liveCardFollowupTurns(ask.turns.filter(turn => !turn.shownExplanation && !turn.cancelled && turn.conversationId === id && turn.source !== 'voice'), card.openedAt)
      if (!turns.some(turn => turn.role === 'assistant' && turn.content.trim())) continue
      // The definition takes the store's own id (after the "Define …" line it writes first), the turns keep theirs.
      const shown = turns.filter(turn => turn.id !== `${id}:1`)
      const savedTurns = [{ role: 'assistant' as const, content: definition.trim(), at: card.openedAt }, ...shown.map(turn => ({ id: turn.id, role: turn.role, content: turn.content, at: turn.timestamp }))]
      const existing = ask.conversations.find(item => item.id === id)
      if (existing?.card && existing.messages.slice(-savedTurns.length).map(message => message.content.trim()).join('\n') === savedTurns.map(turn => turn.content.trim()).join('\n')) continue
      const range = card.passage.ranges?.find(part => part.chapterNumber === card.passage.chapterNumber)?.range
      if (!range) continue
      ask.saveCard({ source: userBook ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' } : { kind: 'catalogue', bookId: book.bookId || 'bible' },
        id: `react_${card.openedAt}`, kind: 'define', chapterNumber: card.passage.chapterNumber, text: card.word,
        anchor: { editionKey: card.passage.editionKey, chapterNumber: card.passage.chapterNumber, paragraphIndex: range.paragraphIndex, fromWord: range.fromWord, endParagraphIndex: range.endParagraphIndex, toWord: range.toWord },
        turns: savedTurns, at: card.openedAt, u: Date.now() })
    }
  // The store mutation is guarded by completed content equality.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask.turns, ask.typedLoading, nrDefineArrived])
  const chapterBoundaryAnchors = useMemo(() => ({start:marginChapterBoundary(readerParagraphs),end:marginChapterBoundary(readerParagraphs,true)}), [readerParagraphs])
  const sourceForFreeUnit = (id:string) => () => {
    const y=desktopUnitPositionsRef.current.get(id)
    if (!marginHost || y == null) return null
    const frame=marginHost.getBoundingClientRect()
    return {left:frame.left,right:frame.right,top:frame.top+y-marginHost.scrollTop,bottom:frame.top+y-marginHost.scrollTop+1}
  }
  useEffect(() => {
    // The new reader draws catch me up in its notes column itself (newReader/ai, R-104).
    if (!continuousReader || superSheet !== 'catchup' || !legacyChapterCards) return
    if (phoneCardRef.current?.kind === 'note' || phoneCardRef.current?.kind === 'chapter-note') closePhoneCard()
    const id=`mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`
    desktopUnitAnchorsRef.current.set(id,{paragraphIndex:placeRef.current.paragraphIndex,fromWord:placeRef.current.wordIndex ?? 0})
    if (marginHost) desktopUnitPositionsRef.current.set(id,marginHost.scrollTop+Math.min(140,marginHost.clientHeight*.24))
    setDesktopCatchup(true); setDesktopCatchupAsSummary(false); setDesktopOpenId(id); setDesktopContinuationId(id); setSuperSheet(null)
  // A menu activation is a free unit companion at this reading position, even if a boundary is virtualised away.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuousReader, superSheet, legacyChapterCards])
  const marginConversations = ask.conversations.map(inReaderEdition).filter(item => item.bookId === (book.bookId || 'bible') && item.card && !item.card.gone && item.chapterNumber === book.chapterNumber && (!item.card.anchor || item.card.anchor.editionKey === readerEditionKey))
  // A Catch me up card sorts by the place it was opened at, like every card by its passage (Anders, 10 Nov 2026:
  // ordered first, it pushed every earlier passage's card below it into one stack).
  const catchUpOrder = (id: string) => { const at = desktopUnitAnchorsRef.current.get(id); return at ? at.paragraphIndex * 100000 + at.fromWord : -1 }
  const sourceForMargin = (anchor?: { paragraphIndex: number; fromWord: number }, atEnd = false) => () => {
    const host = marginHost
    if (!host) return null
    const sourceAnchor = anchor ?? (atEnd ? chapterBoundaryAnchors.end : chapterBoundaryAnchors.start)
    const word = sourceAnchor ? marginSourceWord(host, sourceAnchor) : null
    if (!word) return null
    const rect = word.getBoundingClientRect()
    if (!rect.height) return null
    return { left: rect.left, right: rect.right, top: rect.top + rect.height * .75, bottom: rect.bottom }
  }
  /**
   * A note's card moved in the desktop margin (Anders, 13 Nov 2026): its kept place (labHighlights cardPlace, in this
   * edition's paragraphs), where that is now, its sort key, and the drop that moves it (notes/notePlace.ts).
   */
  const notePlacing = (mark: LabHighlight | undefined): Pick<SourceMarginEntry, 'placeTop' | 'placeKey' | 'onMove'> & { order?: number } => {
    if (!mark || showPhoneChrome) return {}
    const place = placeApplies(mark.cardPlace, readerEditionKey) ? mark.cardPlace : undefined
    const onMove = (top: number) => {
      const host = marginHost
      const next = host ? notePlaceFromY(host, top, readerEditionKey) : null
      if (next) highlightsApi.setCardPlace(mark.id, next)
    }
    if (!place) return { onMove }
    const words = String(book.paragraphs[place.paragraphIndex] ?? '').split(/\s+/).filter(Boolean).length
    return { onMove, placeKey: `${place.paragraphIndex}:${place.fraction}`, order: orderOfPlace(place, words),
      placeTop: () => marginHost ? noteYFromPlace(marginHost, place) : null }
  }
  const toggleMargin = (id: string, live?: PhoneCard) => {
    if (desktopOpenId) delete desktopDraftsRef.current[desktopOpenId]
    if (desktopOpenId === id) { setDraft(''); if (live?.kind === 'note' || live?.kind === 'chapter-note') closePhoneCard(); setPhoneCard(null); setDesktopOpenId(null); setDesktopContinuationId(null); return }
    if (phoneCardRef.current?.kind === 'note' || phoneCardRef.current?.kind === 'chapter-note') closePhoneCard()
    setNotebookCard(null); setPhoneAskOpen(false); setDesktopAskOpen(false)
    setSelectionPopup(null); setDraft(''); setDesktopOpenId(id); setDesktopContinuationId(id.startsWith('mc_') ? id : null)
    if (live) {
      setPhoneCard(live)
      if (live.kind === 'note') setPhoneNote(highlightsApi.allHighlights.find(mark => mark.id === live.highlightId)?.note ?? '')
      if (live.kind === 'chapter-note') setPhoneNote(highlightsApi.chapterNotes.find(note => note.chapterNumber === live.chapterNumber)?.note ?? '')
    } else setPhoneCard(null)
  }
  toggleMarginRef.current = toggleMargin
  const deleteMarginConversationRef = useRef<(item: ChatConversation) => void>(() => {})
  const deleteMarginConversation = (item: ChatConversation) => {
    const undo = ask.deleteCard(item.id)
    if (undo) { setMarginUndo(() => () => { undo() }); setDesktopLiveCards(current => current.filter(card => desktopCardId(card) !== item.id)); if (desktopOpenId === item.id) { setDesktopOpenId(null); setPhoneCard(null) } }
  }
  deleteMarginConversationRef.current = deleteMarginConversation
  // The margin's Catch me up card follows the reader's chapter and edition, asking for each anew. Free reading mode
  // draws it only where one was counted (freeModeAiRows.ts; the book's first chapter asks for nothing), so a change
  // of edition or chapter never makes, and asks for, another by itself.
  const desktopCatchupShown = desktopCatchup && (!FREE_MODE
    || freeModeAiMadeRef.current.has(freeModeAiRowKey('catchup', { bookId: book.bookId || 'bible', editionKey: readerEditionKey, chapterNumber: book.chapterNumber }))
    || book.chapters.findIndex(chapter => chapter.number === book.chapterNumber) <= 0)
  const liveIds = new Set([...desktopLiveCards.map(desktopCardId), ...desktopChapterCards.map(unitRailId), ...(desktopCatchupShown ? [`mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`] : [])])
  // A folded card's line (cardPreview.ts): a definition's own line, a structured answer as saved, else the bottom line.
  const marginAnswerPreview = (kind: string, raw: string) => kind === 'define' ? contextualLookupPreview(raw) : /^\s*[{[]/.test(raw) ? raw : answerLead(raw)
  const marginActionLabel = (kind: string) => kind === 'catchup' ? ui('card.catchUp') : kind === 'primer' ? ui('card.primer') : kind === 'recap' ? ui('card.recap')
    : kind in PHONE_CARD_NAMES ? phoneCardName(kind as PhoneCard['kind'], uiLang) : kind.charAt(0).toUpperCase() + kind.slice(1)
  // Not over a cover, a title page, a menu or the account; a refusal answers what the reader just did, so it waits for nothing but those cards.
  const planNoteShown = planNote && superSheet === null && !initialResolving && !frontispieceVisible
    && (planNote.kind === 'limit' || (!nrFrontOpenRef.current && !commandOverlay && !phoneAskOpen && !desktopAskOpen && !callOpen)) ? planNote : null
  const planNotePlace = showPhoneChrome ? 'sheet' as const : continuousReader ? 'margin' as const : 'card' as const
  if (!planNoteShown || planNoteAnchorRef.current?.chapter !== book.chapterNumber) planNoteAnchorRef.current = planNoteShown
    ? { chapter: book.chapterNumber, paragraphIndex: continuousAnchor.paragraphIndex, fromWord: continuousAnchor.wordIndex } : null
  const planNoteAnchor = planNoteAnchorRef.current ?? { paragraphIndex: 0, fromWord: 0 }
  const planNoteView = planNoteShown && <Suspense fallback={null}><PlanNoteView note={planNoteShown} place={planNotePlace} onPlans={openPlans}
    onSeen={() => { if (planUserId) void import('./planNotes').then(notes => notes.markPlanNoteSeen(planUserId, planNoteShown.kind)) }}
    onClose={() => setPlanNote(null)} /></Suspense>
  const desktopMarginEntries: SourceMarginEntry[] = continuousReader ? marginConversations.filter(item => !liveIds.has(item.id) && cardInMargin(item.card!.kind, item.messages)).map(item => ({
    id: item.id, label: marginActionLabel(item.card!.kind),
    source: sourceForMargin(item.card!.anchor || (item.card!.data as {freeAnchor?: MarginSourceAnchor; unitAnchor?:MarginSourceAnchor} | undefined)?.freeAnchor || (item.card!.data as {unitAnchor?:MarginSourceAnchor} | undefined)?.unitAnchor, item.card!.kind === 'recap'), order: item.card!.kind === 'recap' ? 1e12 - 2 : item.card!.kind === 'primer' ? -2 : (item.card!.anchor?.paragraphIndex ?? (item.card!.data as {freeAnchor?: {paragraphIndex:number}} | undefined)?.freeAnchor?.paragraphIndex ?? 0) * 100000 + (item.card!.anchor?.fromWord ?? (item.card!.data as {freeAnchor?: {fromWord:number}} | undefined)?.freeAnchor?.fromWord ?? 0) + item.startTimestamp / 1e16,
    free: !item.card!.anchor, open: desktopOpenId === item.id, ...foldedPreview(item.card!.kind, item.messages, raw => marginAnswerPreview(item.card!.kind, raw)), sourceText: item.card!.text,
    onToggle: () => toggleMargin(item.id), onDelete: () => deleteMarginConversation(item),
    content: <LabDesktopCard embedded label={item.card!.kind} kind={item.card!.kind} onClose={() => setDesktopOpenId(null)}>
      {cardShownMessages(item.card!.kind, item.messages).map((message, index, shown) => <div key={message.id} className={message.role === 'user' ? 'lab-pcard-you' : 'lab-pcard-answer'}>{item.card!.kind === 'define' && message.role === 'assistant' ? <SavedDefineAnswer selection={item.card!.text || ''} content={message.content} first={shown.findIndex(entry => entry.role === 'assistant') === index} /> : message.role === 'assistant' ? <PhoneAnswer text={message.content} plain={item.card!.kind === 'simplify'} /> : <LabInlineMarkdown>{message.content}</LabInlineMarkdown>}</div>)}
      {desktopOpenId === item.id && <PhonePassageBody turns={ask.turns.filter(turn => !turn.shownExplanation && turn.conversationId === item.id && (turn.timestamp ?? 0) > item.endTimestamp)} pending={ask.typedLoading} />}
      <PhoneFollowField draft={draftStore} active={desktopOpenId === item.id} onChange={setDraft} onSend={question => discussSavedCard(item.id, question, item.card!.text)} onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={() => { ask.primeVoice(); requestAnimationFrame(() => handleTalk()) }} disabled={ask.typedLoading} />
    </LabDesktopCard>,
  })) : []
  if (continuousReader) for (const live of desktopLiveCards) {
    const id = desktopCardId(live)
    const passage = 'passage' in live ? live.passage : null
    const range = passage?.ranges?.find(part => part.chapterNumber === book.chapterNumber)?.range
    const saved = marginConversations.find(item => item.id === id)
    // A chapter's Quiz me from its start card sits at the chapter's start; from its end, at its end.
    const quizAtStart = live.kind === 'quiz' && !passage && desktopQuizAtStartRef.current
    desktopMarginEntries.push({ id, label: phoneCardName(live.kind, uiLang), source: sourceForMargin(range, !quizAtStart && (live.kind === 'chapter-note' || live.kind === 'quiz' && !passage)),
      order: quizAtStart ? -3 : live.kind === 'chapter-note' || live.kind === 'quiz' && !passage ? 1e12 : (range?.paragraphIndex ?? 0) * 100000 + (range?.fromWord ?? 0),
      open: desktopOpenId === id, focusEditor: live.kind === 'note' || live.kind === 'chapter-note' || live.kind === 'ask', ...(saved ? foldedPreview(live.kind, saved.messages, raw => marginAnswerPreview(live.kind, raw)) : {}), ...(!saved?.messages.some(message => message.role === 'assistant') && live.kind === 'note' ? { preview: highlightsApi.allHighlights.find(mark => mark.id === live.highlightId)?.note, previewStyle: 'note' as const, previewNote: true } : {}),
      sourceText: passage?.text, free: live.kind === 'chapter-note' || (live.kind === 'note' || live.kind === 'ask') && isSourcePoint(range),
      ...(live.kind === 'note' ? notePlacing(highlightsApi.allHighlights.find(mark => mark.id === live.highlightId)) : live.kind === 'chapter-note' ? notePlacing(highlightsApi.chapterNotes.find(note => note.chapterNumber === live.chapterNumber)) : {}),
      onToggle: () => toggleMargin(id, live), onDelete: () => {
        if (saved) deleteMarginConversation(saved)
        else if (live.kind === 'note') { const marks = highlightsApi.allHighlights.filter(mark => mark.id === live.highlightId); highlightsApi.remove(live.highlightId); setMarginUndo(() => () => { highlightsApi.restore(marks) }); setDesktopLiveCards(current => current.filter(card => desktopCardId(card) !== id)); setDesktopOpenId(null); setPhoneCard(null) }
        else { if (live.kind === 'chapter-note') { const note = highlightsApi.chapterNotes.find(note => note.chapterNumber === live.chapterNumber)?.note || ''; highlightsApi.setChapterNote(live.chapterNumber, ''); setMarginUndo(() => () => { highlightsApi.setChapterNote(live.chapterNumber, note) }) }; setDesktopLiveCards(current => current.filter(card => desktopCardId(card) !== id)); setDesktopOpenId(null); setPhoneCard(null) }
      }, content: renderPhoneCard(live),
    })
  }
  if (continuousReader) for (const mark of [...highlightsApi.allHighlights, ...crossEdition.highlights].filter(mark => mark.bookId === (book.bookId || 'bible') && mark.chapterNumber === book.chapterNumber && (!mark.editionKey || mark.editionKey === readerEditionKey || crossEdition.highlights.includes(mark)) && !!mark.note && mark.kind !== 'chapter')) {
    const id = `highlight:${mark.id}`
    if (liveIds.has(id)) continue
    const passage: PhonePassage = { text: mark.text || '', paragraphIndex: mark.paragraphIndex, chapterNumber: mark.chapterNumber, chapterLabel: book.chapterLabel, editionKey: mark.editionKey || readerEditionKey, paragraphs: book.paragraphs, ranges: [{ chapterNumber: mark.chapterNumber, range: mark }] }
    const live: PhoneCard = { kind: 'note', passage, highlightId: mark.id, created: false }
    desktopMarginEntries.push({ id, label: 'Note', source: sourceForMargin(mark), order: mark.paragraphIndex * 100000 + mark.fromWord, open: false, preview: mark.note, previewStyle: 'note', previewNote: true, free: isSourcePoint(mark), ...notePlacing(highlightsApi.allHighlights.find(item => item.id === mark.id) ?? mark),
      onToggle: () => { setPhoneNote(mark.note || ''); openPhoneCard(live) }, onDelete: () => { highlightsApi.remove(mark.id); setMarginUndo(() => () => { highlightsApi.restore([mark]) }) }, content: null })
  }
  // A note's card in the reader's own chapter, opened by its highlight id (book scroll: after its chapter was adopted).
  openNoteRef.current = (markId: string) => {
    const mark = crossEdition.highlights.find(item => item.id === markId && item.chapterNumber === book.chapterNumber)
      ?? highlightsApi.allHighlights.find(item => item.id === markId && item.chapterNumber === book.chapterNumber)
    if (!mark) return
    const passage: PhonePassage = { text: mark.text || '', paragraphIndex: mark.paragraphIndex, chapterNumber: mark.chapterNumber, chapterLabel: book.chapterLabel, editionKey: mark.editionKey || readerEditionKey, paragraphs: book.paragraphs, ranges: [{ chapterNumber: mark.chapterNumber, range: mark }] }
    setPhoneNote(mark.note || ''); openPhoneCard({ kind: 'note', passage, highlightId: mark.id, created: false })
  }
  const saveUnitRailAnswer = (id: string, kind: 'primer' | 'recap' | 'catchup', text: string, chapterNumber = book.chapterNumber) => {
    const existing = ask.conversations.find(item => item.id === id)
    if (!text.trim() || existing?.messages.find(message => message.role === 'assistant')?.content === text) return
    const at = existing?.card?.at ?? Date.now()
    ask.saveCard({ source: userBook ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' } : { kind: 'catalogue', bookId: book.bookId || 'bible' },
      id: id.replace(/^mc_/, ''), kind, chapterNumber, ...(desktopUnitAnchorsRef.current.has(id) ? {data:{unitAnchor:desktopUnitAnchorsRef.current.get(id)}} : {}), text: '', turns: [{ role: 'assistant', content: text }], at, u: Date.now() })
  }
  const unitRailThread = (id: string) => {
    const saved = marginConversations.find(item => item.id === id)
    return <>
      {saved?.messages.slice(2).map(message => <div key={message.id} className={message.role === 'user' ? 'lab-pcard-you' : 'lab-pcard-answer'}>{message.role === 'assistant' ? <PhoneAnswer text={message.content} /> : <LabInlineMarkdown>{message.content}</LabInlineMarkdown>}</div>)}
      {desktopOpenId === id && <PhonePassageBody turns={ask.turns.filter(turn => !turn.shownExplanation && turn.conversationId === id && (turn.timestamp ?? 0) > (saved?.endTimestamp ?? Infinity))} pending={ask.typedLoading} />}
    </>
  }
  // The desktop Margin reader's start actions (approved mockup, Anders 9 Nov 2026): beside the book's opening, one
  // "Before you start" card (the whole book's Primer and Summary, then the first chapter's Primer, Summary and Quiz
  // me); at every later chapter's start, the same chapter actions in a greyed card. Nothing is asked for until an
  // action is chosen; it then becomes an ordinary margin card there. The reading angle is no longer here (Anders,
  // 16 Nov 2026): it is the t menu's Reading angle and the first chapter's end.
  // A reader who has never used Ask, Explain or Simplify sees only how to, and the chapter's Primer (the simple first
  // page, 16 Nov 2026); while a signed-in reader's account is read, nothing.
  // Free reading mode (freeMode.ts) keeps only the first-visit hint, without its Primer: no chapter notes there.
  const startCard = marginStartCard({ freeMode: FREE_MODE, firstVisit })
  // The new reader has no start cards: the head's line "⁂ primer · summary" and its first-visit hint replace them (N-08, N-09).
  if (startCard && !nr && continuousReader && !book.chaptersProvisional && !initialResolving && selectionActions !== 'unknown') {
    const first = book.chapters[0]?.number === book.chapterNumber
    // "Before you start" sits at the very top of the book, level with the opening heading (Anders, 10 Nov 2026),
    // not at the first line of text below it.
    const startCardSource = () => {
      const head = marginHost?.querySelector<HTMLElement>('[data-testid="lab-passage-headline"]')
      const rect = head?.getBoundingClientRect()
      return rect?.height ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : sourceForMargin(undefined)()
    }
    const chapterTitle = unitName(book.chapterLabel || '') || book.chapterLabel || ui('start.thisChapter')
    const act = (label: string, testId: string, run: (anchor: DOMRect) => void) => <button type="button" data-testid={testId}
      onClick={event => run(event.currentTarget.getBoundingClientRect())}><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{label}</button>
    const chapterActs = <div className="lab-start-acts" role="group" aria-label={ui('start.chapterActions', { chapter: chapterTitle })}>
      {act(ui('start.primer'), 'margin-start-primer', () => openChapterNotes('primer', book.chapterNumber, 'pill'))}
      {act(ui('start.summary'), 'margin-start-summary', () => chapterSummaryRef.current())}
      {act(ui('end.quiz'), 'margin-start-quiz', anchor => { if (!initialResolving && !book.chaptersProvisional) quizChapterRef.current(anchor, true) })}
    </div>
    // Book scroll: level with the chapter's heading, where they stood while the chapter was a neighbour; anchored to
    // the first line of text they dropped by the heading's height at every chapter swap (Anders, 12 Nov 2026).
    const ownHeadingSource = () => {
      const head = marginHost?.querySelector<HTMLElement>(`[data-book-scroll-chapter="${book.chapterNumber}"][data-book-scroll-painted="true"] .lab-passage-headline:not([hidden])`)
      const rect = head?.getBoundingClientRect()
      return rect?.height ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : sourceForMargin(undefined)()
    }
    if (startCard === 'hint') desktopMarginEntries.push({ id: `start:${book.chapterNumber}`, label: chapterTitle, actions: true, variant: 'hint',
      source: first ? startCardSource : bookScroll ? ownHeadingSource : sourceForMargin(undefined), order: -10, free: true, open: true, onToggle: () => {},
      content: <MarginFirstHint chapterTitle={chapterTitle} onPrimer={FREE_MODE ? undefined : () => openChapterNotes('primer', book.chapterNumber, 'pill')} /> })
    else desktopMarginEntries.push({ id: `start:${book.chapterNumber}`, label: first ? ui('start.beforeYouStart') : chapterTitle, actions: true, variant: first ? 'start' : 'start-later',
      source: first ? startCardSource : bookScroll ? ownHeadingSource : sourceForMargin(undefined), order: -10, free: true,
      // "Before you start" opens folded to its greyed label and a + (Anders, 10 Nov 2026); later chapters' actions stay open.
      ...(first ? { collapsible: true, open: startCardOpen, onToggle: () => setStartCardOpen(open => !open) } : { open: true, onToggle: () => {} }),
      content: first ? <div className="lab-start-card" data-testid="margin-start-card">
        <p className="lab-start-head">{ui('start.wholeBook')}</p>
        <div className="lab-start-acts" role="group" aria-label={ui('start.wholeBook')}>
          {bookPrimer && act(ui('start.primer'), 'margin-book-primer', () => openDesktopBookCard('primer'))}
          {act(ui('start.summary'), 'margin-book-summary', () => openDesktopBookCard('summary'))}
        </div>
        <p className="lab-start-head">{chapterTitle}</p>
        {chapterActs}
      </div> : <div className="lab-start-card is-later" data-testid="margin-start-card">{chapterActs}</div> })
  }
  // The first-visit hint steps aside whenever a card is open in the margin (the simple first page, 16 Nov 2026).
  // A plan note (planNotes.ts) in the scrolling reader: beside the place it came up at, and it stays there.
  if (planNoteShown && planNotePlace === 'margin') desktopMarginEntries.push({ id: 'plan-note', label: 'Tinct', actions: true, variant: 'hint', free: true, open: true, onToggle: () => {},
    source: sourceForMargin(planNoteAnchor), order: planNoteAnchor.paragraphIndex * 100000 + planNoteAnchor.fromWord - .4, content: planNoteView })
  const withFirstHint = (entries: SourceMarginEntry[]) => entries.some(entry => (entry.open && !entry.actions) || entry.id === 'plan-note') ? entries.filter(entry => entry.variant !== 'hint' || entry.id === 'plan-note') : entries
  // Welcome back (LabSavePlaceBox.tsx): beside the place the reader reopened at, below the chapter's start actions and the
  // Primer when the place is the chapter's start.
  if (showWelcomeBack && !nr && continuousReader && !showPhoneChrome && !book.chaptersProvisional) desktopMarginEntries.push({ id: 'save-place-welcome', label: 'Welcome back',
    actions: true, variant: 'reminder', free: true, open: true, onToggle: () => {},
    source: sourceForMargin({ paragraphIndex: continuousAnchor.paragraphIndex, fromWord: continuousAnchor.wordIndex }),
    order: continuousAnchor.paragraphIndex * 100000 + continuousAnchor.wordIndex - .5,
    content: <LabSavePlaceWelcome bookTitle={book.bookTitle} chapters={finishedChapters.size} onGone={closeWelcomeBack} /> })
  // Book scroll: a painted neighbour's start actions beside its heading and its saved cards and notes folded beside their
  // passages, as they will be when it is the reader's own. Acting on one makes the chapter the reader's own first.
  if (bookScroll && bookScrollUnitNow && !book.chaptersProvisional && !initialResolving) {
    // The simple first page: a reader who has never used the selection actions sees no neighbour's start actions either.
    // Free reading mode (freeMode.ts) draws no start actions at all.
    const neighbourStarts = !nr && !FREE_MODE && selectionActions === 'used'
    const unitChapters = bookScrollUnitNow.chapters
    const ownIndex = unitChapters.findIndex(chapter => chapter.number === book.chapterNumber)
    const neighbourSource = (number: number, place?: { paragraphIndex: number; fromWord: number } | null, atEnd = false) => () => {
      const block = marginHost?.querySelector<HTMLElement>(`[data-book-scroll-chapter="${number}"][data-book-scroll-painted="true"]`)
      if (!block) return null
      const node = place
        ? block.querySelector<HTMLElement>(`[data-testid="lab-opening-word"][data-paragraph-index="${place.paragraphIndex}"][data-word-index="${place.fromWord}"]`)
        : atEnd ? [...block.querySelectorAll<HTMLElement>('[data-testid="lab-opening-word"]')].pop() ?? null
          : block.querySelector<HTMLElement>('.lab-passage-headline:not([hidden])') ?? block.querySelector<HTMLElement>('[data-testid="lab-opening-word"]')
      const rect = node?.getBoundingClientRect()
      if (!rect?.height) return null
      return place || atEnd ? { left: rect.left, right: rect.right, top: rect.top + rect.height * .75, bottom: rect.bottom } : { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
    }
    const neighbourAct = (label: string, testId: string, run: (anchor: DOMRect) => void) => <button type="button" data-testid={testId}
      onClick={event => run(event.currentTarget.getBoundingClientRect())}><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{label}</button>
    // A card already in the margin is not added again as a neighbour's folded entry (one id, one section).
    const placed = new Set(desktopMarginEntries.map(entry => entry.id))
    for (const number of bookScrollPainted) {
      const index = unitChapters.findIndex(chapter => chapter.number === number)
      if (number === book.chapterNumber || index < 0 || ownIndex < 0) continue
      // Above the reader's chapter, then the reader's chapter (orders -10 … 1e12), then below it.
      const base = index < ownIndex ? -1e16 + index * 1e13 : 1e15 + index * 1e13
      const chapter = unitChapters[index]
      const title = unitName(chapter.title || '') || chapter.title || ui('start.thisChapter')
      if (neighbourStarts) desktopMarginEntries.push({ id: `start:${number}`, label: title, actions: true, variant: 'start-later', source: neighbourSource(number), order: base - 10, free: true,
        open: true, onToggle: () => {},
        content: <div className="lab-start-card is-later" data-testid="margin-neighbour-start-card" data-chapter={number}>
          <div className="lab-start-acts" role="group" aria-label={ui('start.chapterActions', { chapter: title })}>
            {neighbourAct(ui('start.primer'), 'margin-neighbour-start-primer', () => actOnChapter(number, () => bookScrollActs.current.openChapterNotes('primer', number, 'pill')))}
            {neighbourAct(ui('start.summary'), 'margin-neighbour-start-summary', () => actOnChapter(number, () => chapterSummaryRef.current()))}
            {neighbourAct(ui('end.quiz'), 'margin-neighbour-start-quiz', anchor => actOnChapter(number, () => quizChapterRef.current(anchor, true)))}
          </div>
        </div> })
      for (const item of ask.conversations.map(inReaderEdition)) {
        if (item.bookId !== (book.bookId || 'bible') || item.chapterNumber !== number || !item.card || item.card.gone) continue
        if (item.card.anchor && item.card.anchor.editionKey !== readerEditionKey) continue
        if (!cardInMargin(item.card.kind, item.messages) || placed.has(item.id)) continue
        const data = item.card.data as { freeAnchor?: MarginSourceAnchor; unitAnchor?: MarginSourceAnchor } | undefined
        const place = item.card.anchor || data?.freeAnchor || data?.unitAnchor || null
        const local = item.card.kind === 'recap' ? 1e12 - 2 : item.card.kind === 'primer' ? -2 : (place?.paragraphIndex ?? 0) * 100000 + (place?.fromWord ?? 0) + item.startTimestamp / 1e16
        desktopMarginEntries.push({ id: item.id, label: marginActionLabel(item.card.kind), source: neighbourSource(number, place, item.card.kind === 'recap'), order: base + local,
          free: !item.card.anchor, open: false, ...foldedPreview(item.card.kind, item.messages, raw => marginAnswerPreview(item.card!.kind, raw)), sourceText: item.card.text,
          onToggle: () => actOnChapter(number, () => toggleMarginRef.current(item.id)), content: null })
      }
      for (const mark of bookScrollHighlights ?? []) {
        if (mark.bookId !== (book.bookId || 'bible') || mark.chapterNumber !== number || (mark.editionKey && mark.editionKey !== readerEditionKey) || !mark.note || mark.kind === 'chapter' || placed.has(`highlight:${mark.id}`)) continue
        desktopMarginEntries.push({ id: `highlight:${mark.id}`, label: 'Note', source: neighbourSource(number, mark), order: base + mark.paragraphIndex * 100000 + mark.fromWord, open: false, preview: mark.note, free: isSourcePoint(mark),
          onToggle: () => actOnChapter(number, () => openNoteRef.current(mark.id)), content: null })
      }
    }
  }
  // The whole book's cards (Primer, Summary) belong to "Before you start", at the book's opening heading, wherever the
  // reader is (Anders, 13 Nov 2026: anchored to the current chapter's start, the Summary followed him into every chapter).
  // Book scroll: beside the first chapter's heading while that chapter is painted; elsewhere, only in the first chapter.
  const bookStartSource = () => {
    const firstNumber = book.chapters[0]?.number
    if (!marginHost || firstNumber == null) return null
    let head: HTMLElement | null = null
    if (bookScroll) {
      const block = marginHost.querySelector<HTMLElement>(`[data-book-scroll-chapter="${firstNumber}"][data-book-scroll-painted="true"]`)
      if (!block) return null
      head = block.querySelector<HTMLElement>('.lab-passage-headline:not([hidden])') ?? block.querySelector<HTMLElement>('[data-testid="lab-opening-word"]')
    } else {
      if (book.chapterNumber !== firstNumber) return null
      head = marginHost.querySelector<HTMLElement>('[data-testid="lab-passage-headline"]')
      if (!head) return sourceForMargin(undefined)()
    }
    const rect = head?.getBoundingClientRect()
    return rect?.height ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null
  }
  // In book scroll, from a later chapter, the first chapter is a neighbour above the reader's: the whole book's cards
  // sit in its band of the margin (the neighbours' orders above), not after the reader's own chapter's start actions,
  // which pushed them down beside a later chapter (13 Nov 2026, own EPUB with short front matter).
  const bookCardBand = bookScroll && book.chapters[0] != null && book.chapters[0].number !== book.chapterNumber
    && (bookScrollUnitNow?.chapters[0]?.number === book.chapters[0].number) ? -1e16 : 0
  if (continuousReader) for (const kind of desktopBookCards) {
    const id = `mc_book_${kind}_${book.bookId || 'bible'}`
    const title = book.bookTitle || 'This book'
    const close = () => { setDesktopBookCards(current => current.filter(item => item !== kind)); if (desktopOpenId === id) setDesktopOpenId(null) }
    const keep = (text: string) => { if (!text) return false; ask.keepExplanation(`${kind === 'primer' ? BOOK_PRIMER_TITLE : kind === 'characters' ? BOOK_CHARACTERS_TITLE : BOOK_SUMMARY_TITLE} · ${title}`, text, Math.max(0, placeRef.current.paragraphIndex), { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber }); return true }
    const follow = (shown: () => string) => <PhoneFollowField draft={draftStore} active={desktopOpenId === id} onChange={setDraft}
      onSend={question => { keep(shown()); dictation.stop(); void ask.sendTyped(question, undefined, undefined, { onAccepted: () => setDraft('') }) }}
      onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={() => continueCatchUp('talk', shown())} disabled={ask.typedLoading} />
    desktopMarginEntries.push({ id, label: `${ui(kind === 'primer' ? 'card.primer' : kind === 'characters' ? 'card.characters' : 'card.summary')} · ${title}`, source: bookStartSource, order: bookCardBand + (kind === 'primer' ? -9 : kind === 'characters' ? -8.5 : -8), free: true,
      open: desktopOpenId === id, preview: desktopBookPreviews[kind], onToggle: () => toggleMargin(id), onDelete: close,
      content: kind === 'primer' || kind === 'characters'
        ? <LabBookPrimerSheet embedded view={kind} peopleInPrimer={!nr} bookId={book.bookId || 'bible'} bookTitle={title} language={replyCode} onClose={() => setDesktopOpenId(null)} follow={follow} onReady={text => setDesktopBookPreviews(current => current[kind] === text ? current : { ...current, [kind]: text })} />
        : userBook
          ? <LabOwnCatchUpSheet embedded wholeBook bookHex={userBook.hex} bookTitle={book.bookTitle} chapters={userBook.edition.chapters} chapterNumber={book.chapterNumber} paragraphIndex={0} completed readToken={ownCatchUpToken}
              onClose={() => setDesktopOpenId(null)} onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)} follow={follow}
              onReady={text => setDesktopBookPreviews(current => current.summary === text ? current : { ...current, summary: text })} />
          : <LabCatchUpSheet embedded wholeBook bookId={book.bookId || 'bible'} editionKey={readerEditionKey} bookTitle={book.bookTitle} chapters={book.chapters} sections={book.sections} chapterNumber={book.chapterNumber} paragraphIndex={0} completed={false} readToken={readSupabaseAccessToken}
              onClose={() => setDesktopOpenId(null)} onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)} follow={follow}
              onReady={text => setDesktopBookPreviews(current => current.summary === text ? current : { ...current, summary: text })} /> })
  }
  if (continuousReader) for (const notes of desktopChapterCards) {
    const id = unitRailId(notes), kind = notes.request.kind === 'end' || notes.request.kind === 'sofar' ? 'recap' : 'primer'
    // 'sofar' is a chapter's Summary from its start card: at the chapter's start, named for the action.
    const atStart = notes.request.kind !== 'end' || (notes.as === 'summary' && !notes.atEnd)
    desktopMarginEntries.push({ id, label: ui(notes.request.kind === 'sofar' || notes.as === 'summary' ? 'card.summary' : kind === 'recap' ? 'card.recap' : 'card.primer'), source: sourceForMargin(notes.railAnchor, !atStart), order: atStart ? -2 : 1e12 - 2, open: desktopOpenId === id,
      preview: marginConversations.find(item => item.id === id)?.messages.find(message => message.role === 'assistant')?.content,
      onToggle: () => toggleMargin(id), onDelete: () => { const saved = marginConversations.find(item => item.id === id); if (saved) deleteMarginConversation(saved); setDesktopChapterCards(current => current.filter(item => unitRailId(item) !== id)); setDesktopOpenId(null) }, free: true,
      content: <LabChapterNotesSheet embedded request={notes.request} title={notes.title} own={notes.own} onClose={() => setDesktopOpenId(null)} onChat={(title, beats) => continueChapterNotes('chat', title, beats)} onTalk={(title, beats) => continueChapterNotes('talk', title, beats)} readToken={readSupabaseAccessToken}
        onReady={beats => saveUnitRailAnswer(id, kind, chapterNotesText(notes.title, beats), notes.request.chapterNumber)}
        follow={beats => <>{unitRailThread(id)}<PhoneFollowField draft={draftStore} active={desktopOpenId === id} onChange={setDraft} onSend={question => { if (beats) saveUnitRailAnswer(id, kind, chapterNotesText(notes.title, beats)); discussSavedCard(id, question) }} onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={() => continueChapterNotes('talk', notes.title, beats)} disabled={ask.typedLoading} /></>} /> })
  }
  if (continuousReader && desktopCatchupShown && !userBook) {
    const id = `mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`
    desktopMarginEntries.push({ id, label: ui(desktopCatchupAsSummary ? 'card.summary' : 'card.catchUp'), source: () => sourceForMargin(desktopUnitAnchorsRef.current.get(id))() ?? sourceForFreeUnit(id)(), order: catchUpOrder(id), open: desktopOpenId === id, free: true,
      preview: marginConversations.find(item => item.id === id)?.messages.find(message => message.role === 'assistant')?.content,
      onToggle: () => toggleMargin(id), onDelete: () => { const saved = marginConversations.find(item => item.id === id); if (saved) deleteMarginConversation(saved); setDesktopCatchup(false); setDesktopOpenId(null) },
      content: <LabCatchUpSheet embedded bookId={book.bookId || 'bible'} editionKey={readerEditionKey} bookTitle={book.bookTitle} chapters={book.chapters} sections={book.sections} chapterNumber={book.chapterNumber} paragraphIndex={0} completed={false} readToken={readSupabaseAccessToken}
        onClose={() => setDesktopOpenId(null)} onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)}
        onReady={text => saveUnitRailAnswer(id, 'catchup', text)}
        follow={shown => <>{unitRailThread(id)}<PhoneFollowField draft={draftStore} active={desktopOpenId === id} onChange={setDraft} onSend={question => { saveUnitRailAnswer(id, 'catchup', shown()); discussSavedCard(id, question) }} onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={() => continueCatchUp('talk', shown())} disabled={ask.typedLoading} /></>} /> })
  }
  if (continuousReader) for (const note of highlightsApi.chapterNotes.filter(note => note.chapterNumber === book.chapterNumber)) {
    const id = `chapter-note:${note.chapterNumber}`
    if (liveIds.has(id)) continue
    desktopMarginEntries.push({ id, label: ui('card.note'), source: sourceForMargin(undefined, true), order: 1e12, open: false, preview: note.note, previewStyle: 'note', previewNote: true, free: true, ...notePlacing(note),
      onToggle: () => { setPhoneNote(note.note || ''); openPhoneCard({ kind: 'chapter-note', chapterNumber: note.chapterNumber, chapterLabel: book.chapterLabel }) },
      onDelete: () => { highlightsApi.setChapterNote(note.chapterNumber, ''); setMarginUndo(() => () => { highlightsApi.setChapterNote(note.chapterNumber, note.note || '') }) }, content: null })
  }
  if (continuousReader && desktopCatchup && userBook) {
    const id = `mc_unit_catchup_${book.chapterNumber}_${readerEditionKey}`
    desktopMarginEntries.push({ id, label: ui(desktopCatchupAsSummary ? 'card.summary' : 'card.catchUp'), source: () => sourceForMargin(desktopUnitAnchorsRef.current.get(id))() ?? sourceForFreeUnit(id)(), order: catchUpOrder(id), open: desktopOpenId === id, free: true,
      preview: marginConversations.find(item => item.id === id)?.messages.find(message => message.role === 'assistant')?.content,
      onToggle: () => toggleMargin(id), onDelete: () => { const saved = marginConversations.find(item => item.id === id); if (saved) deleteMarginConversation(saved); setDesktopCatchup(false); setDesktopOpenId(null) },
      content: <LabOwnCatchUpSheet embedded bookHex={userBook.hex} bookTitle={book.bookTitle} chapters={userBook.edition.chapters} chapterNumber={book.chapterNumber} paragraphIndex={0} completed={false} readToken={ownCatchUpToken}
        onClose={() => setDesktopOpenId(null)} onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)} onReady={text => saveUnitRailAnswer(id, 'catchup', text)}
        follow={shown => <>{unitRailThread(id)}<PhoneFollowField draft={draftStore} active={desktopOpenId === id} onChange={setDraft} onSend={question => { saveUnitRailAnswer(id, 'catchup', shown()); discussSavedCard(id, question) }} onMic={handleMic} micOn={dictation.state !== 'idle'} onTalk={() => continueCatchUp('talk', shown())} disabled={ask.typedLoading} /></>} /> })
  }
  // A note in the blank margin goes on the word beside the click. In book scroll that word can be in a neighbouring
  // chapter (its words are lab-opening-word spans): that chapter becomes the reader's own first, as for a selection
  // in it, so the note is saved on the chapter that owns the word (13 Nov 2026: it went on the reader's chapter).
  const blankMarginNoteAt = useRef<(paragraphIndex: number, fromWord: number) => void>(() => {})
  blankMarginNoteAt.current = (paragraphIndex, fromWord) => {
    const range: LabHighlightRange = { paragraphIndex, fromWord, endParagraphIndex: paragraphIndex, toWord: fromWord, text: '' }
    const mark = highlightsApi.addOrReuse(range, lastHighlightColor(), readerEditionKey, book.chapterNumber)
    setPhoneNote('')
    openPhoneCard({ kind: 'note', created: true, highlightId: mark.id, passage: { text: '', paragraphIndex, chapterNumber: book.chapterNumber, chapterLabel: book.chapterLabel, editionKey: readerEditionKey, paragraphs: book.paragraphs, ranges: [{ chapterNumber: book.chapterNumber, range }] } })
  }
  const openBlankMarginNote = ({ clientY }: { clientY: number; sourceY: number }) => {
    if (desktopOpenId) { toggleMargin(desktopOpenId, desktopLiveCards.find(card => desktopCardId(card) === desktopOpenId)); return }
    // An open note card closes first, as an open rail card does.
    if (nrMarking && nrNoteOpen) { nrCloseNote(); return }
    // So does the new reader's AI card in the notes column (an Explain, an Ask, one opened again from its number): a
    // click in the margin beside it only closes it, never starts a note (read-through 10 Dec 2026, bug 1: a click meant
    // for the card's × fell through to the margin and left an empty note on the line at that height).
    if (nrAi && nrSavedCard) { setNrSavedCard(null); return }
    if (nrAi && phoneCard && nrPassageKindOf(phoneCard)) { closePhoneCard(); return }
    const words = [...(marginHost?.querySelectorAll<HTMLElement>('[data-testid="lab-word"], [data-book-scroll-chapter] [data-testid="lab-opening-word"]') ?? [])]
    let word: HTMLElement | undefined
    let rect: DOMRect | undefined
    for (const candidate of words) {
      const hit = Array.from(candidate.getClientRects()).find(box => box.width > 0 && box.bottom >= clientY)
      if (hit) { word = candidate; rect = hit; break }
    }
    if (!word) {
      word = words[words.length - 1]
      rect = word ? Array.from(word.getClientRects()).find(box => box.width > 0) ?? word.getClientRects()[0] : undefined
    }
    if (!word) return
    const paragraphIndex = Number(word.dataset.paragraphIndex), fromWord = Number(word.dataset.wordIndex)
    if (!Number.isFinite(paragraphIndex) || !Number.isFinite(fromWord)) return
    const owner = Number(word.closest<HTMLElement>('[data-book-scroll-chapter]')?.dataset.bookScrollChapter ?? book.chapterNumber)
    if (nrMarking) {
      // The new reader (owner ruling 14 Dec 2026): S3's note card in the notes column on the clicked line,
      // anchored as a highlight-free point note on the line's first word.
      if (!rect) return
      const mid = (rect.top + rect.bottom) / 2
      const line = words.filter(item => item.dataset.paragraphIndex === word.dataset.paragraphIndex && item.closest('[data-book-scroll-chapter]') === word.closest('[data-book-scroll-chapter]')
        && Array.from(item.getClientRects()).some(box => box.width && Math.abs((box.top + box.bottom) / 2 - mid) < rect.height / 2))
        .map(item => Number(item.dataset.wordIndex)).filter(Number.isFinite)
      if (!line.length) return
      const fromLine = Math.min(...line), toLine = Math.max(...line)
      actOnChapter(Number.isFinite(owner) ? owner : book.chapterNumber, () => nrMarginLineNoteRef.current({ paragraphIndex, fromWord: fromLine, endParagraphIndex: paragraphIndex, endWord: toLine, clickY: clientY }))
      return
    }
    actOnChapter(Number.isFinite(owner) ? owner : book.chapterNumber, () => blankMarginNoteAt.current(paragraphIndex, fromWord))
  }
  const marginPointerDownRef = useRef({ x: 0, y: 0, cardId: '' })
  const nrLayout: NrLayout = showPhoneChrome ? 'phone'
    : continuousReader ? (handheldMargin && readerDeviceClass(desktopLayoutDevice()) === 'phone-landscape' ? 'sideways' : 'margin')
    : desktopCompareActive ? 'compare' : 'spread'
  const nrCentredScroll = nrLayout === 'margin' && marginRoom === 'tablet-portrait'
  useLayoutEffect(() => {
    if (!continuousReader || !marginHost) return
    const active = marginConversations.find(item => item.id === desktopOpenId)
    const range = active?.card?.anchor
    const undoMark = range ? markPhoneCardPassage(marginHost, [{ chapterNumber: active.chapterNumber, range }], book.chapterNumber) : undefined
    // Runs again after every change of the page's nodes (a book-scroll chapter painted or released): the newest card
    // first, and with no card anchored only the words still marked are touched, never a long chapter's every word.
    const paint = () => {
      const anchored = [...marginConversations].reverse().filter(item => item.card?.anchor)
      // A neighbour's words (book scroll) are no card's targets, though they were while the chapter was the reader's.
      for (const word of marginHost.querySelectorAll<HTMLElement>('[data-source-card-id]:not([data-testid="lab-word"])')) delete word.dataset.sourceCardId
      if (!anchored.length) {
        for (const word of marginHost.querySelectorAll<HTMLElement>('[data-testid="lab-word"][data-source-card-id]')) delete word.dataset.sourceCardId
        return
      }
      for (const word of marginHost.querySelectorAll<HTMLElement>('[data-testid="lab-word"]')) {
        const p = Number(word.dataset.paragraphIndex), w = Number(word.dataset.wordIndex)
        const item = anchored.find(item => { const a = item.card?.anchor; return a && p >= a.paragraphIndex && p <= a.endParagraphIndex && (p > a.paragraphIndex || w >= a.fromWord) && (p < a.endParagraphIndex || w < a.toWord) })
        if (item) word.dataset.sourceCardId = item.id
        else delete word.dataset.sourceCardId
      }
    }
    paint()
    let frame = 0
    const observer = new MutationObserver(records => { if (!frame && !onlyFieldEdits(records)) frame = requestAnimationFrame(() => { frame = 0; paint() }) })
    // A book-scroll chapter changing role keeps its words and only rewrites their test ids: their card targets follow.
    observer.observe(marginHost, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-testid'] })
    const start = (event: PointerEvent) => { marginPointerDownRef.current = { x: event.clientX, y: event.clientY, cardId: (event.target as Element)?.closest<HTMLElement>('[data-source-card-id]')?.dataset.sourceCardId || '' } }
    const click = (event: MouseEvent) => {
      const word = (event.target as Element)?.closest<HTMLElement>('[data-source-card-id]')
      const id = word?.dataset.sourceCardId || marginPointerDownRef.current.cardId
      if (!id || Math.hypot(event.clientX - marginPointerDownRef.current.x, event.clientY - marginPointerDownRef.current.y) > 5) return
      // Mobile passage taps have already been handled on pointerup. The
      // margin rail must not dismiss a highlight overlapping a saved answer.
      if (newReader && (nrLayout === 'phone' || nrLayout === 'sideways')) return
      event.preventDefault(); event.stopPropagation(); setSelectionPopup(null)
      const live = desktopLiveCards.find(card => desktopCardId(card) === id)
      // The new reader opens a saved card from its passage itself, in its notes column (nrOpenAiAtRef): never the rail's too.
      if (!nrAiRef.current) toggleMargin(id, live)
    }
    marginHost.addEventListener('pointerdown', start, true); marginHost.addEventListener('click', click, true)
    return () => { undoMark?.(); observer.disconnect(); cancelAnimationFrame(frame); marginHost.removeEventListener('pointerdown', start, true); marginHost.removeEventListener('click', click, true) }
  // Only source identity/open state changes require replacing the hit targets.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuousReader, marginHost, desktopOpenId, newReader, nrLayout, marginConversations.map(item => `${item.id}:${item.endTimestamp}`).join('|')])

  const notesOpenedAt = useMemo(() => Date.now(), [chapterNotes])
  const catchUpShown = superSheet === 'catchup'
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const catchUpOpenedAt = useMemo(() => Date.now(), [catchUpShown])
  const catchUpFollowProps = {
    follow: (shown: () => string) => pillCardFollow(`catchup:${catchUpOpenedAt}`,
      conversationId => { const text = shown(); if (!text) return false; ask.keepExplanation(CATCH_UP_TITLE, text, Math.max(0, placeRef.current.paragraphIndex), { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber }, conversationId); return true },
      () => continueCatchUp('talk', shown()), catchUpOpenedAt),
    thread: pillCardThread(catchUpOpenedAt),
  }

  // Modern English being written (labModernEdition.ts): the original meanwhile, and back once it is ready. Shared by
  // today's wait page and notice and the new reader's (S7, N-53).
  const modernReadOriginal = () => {
    // The edition toggle, to the original (paragraph-aligned: the place is kept).
    const original = editionCommand('original')
    modern.readOriginal()
    if (original && prefs.primaryEdition !== original.key) updatePrefs({ ...prefs, primaryEdition: original.key, compareOpen: prefs.compareOpen && prefs.compareEdition !== original.key })
  }
  const modernSwitchBack = () => {
    const modernEdition = editionCommand('modern')
    modern.backToModern()
    if (modernEdition) updatePrefs({ ...prefs, primaryEdition: modernEdition.key, compareOpen: prefs.compareOpen && prefs.compareEdition !== modernEdition.key })
  }
  const modernReadyShown = modern.originalNote === 'ready' && modernNoteDismissed !== `${book.bookId}:${book.chapterNumber}` && !modern.wait && !readerLoadError && !chapterCoverTitle

  // ── The new reader (newReader/core, slice S1): what its components read from this reader ──────────────────────
  // Everything below is derived from the engines above; nothing here writes a place or a preference.
  // The optional desktop command runtime handles F in capture. Plain Book
  // also needs it, and Escape must work when native fullscreen was refused.
  useEffect(() => {
    if (!nr || (!fullscreen && (nrLayout !== 'spread' || frontispieceVisible || !nrFullscreenOffered()))) return
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (event.key !== 'f' && !(fullscreen && event.key === 'Escape')) return
      if (commandOverlay || initialResolving || temporaryHold || phoneAskOpen || desktopAskOpen || document.querySelector('dialog[open], [aria-modal="true"]')) return
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input, textarea, select, [role="textbox"]'))) return
      if (window.getSelection()?.toString()) return
      event.preventDefault()
      void toggleFullscreen()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [nr, fullscreen, nrLayout, frontispieceVisible, commandOverlay, initialResolving, temporaryHold, phoneAskOpen, desktopAskOpen, toggleFullscreen])
  // The turn tabs show only while a pointer is over the book, never after a key turned the page (Anders, 16 Dec 2026).
  // Register before the first hover, even when fullscreen opens before the idle panel import.
  const nrTurnTabs = !!nr && (nrLayout === 'spread' || nrLayout === 'compare')
  useEffect(() => {
    const root = labRootRef.current
    if (!nrTurnTabs || !root || !nr) return
    return nr.installTurnTabs(root, { book: () => root.querySelector('.lab-page-wrap[data-nr-surface]')?.getBoundingClientRect() ?? null })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrTurnTabs, nr])
  // The default setting for this window and surface: the size the frames draw (DESIGN-RULES.md 2.9, N-68).
  const nrDefaultFontSize = labReadingFontSize({ fontSize: readingFontSize, fontSizeExplicit: false }, layoutProfile, desktopDefaultFontSize)
  const nrCloth = nr ? nr.clothFor(privateBook ? null : book.bookId || 'bible') : null
  const nrLeather = nr ? nr.leatherFor(privateBook ? null : book.bookId || 'bible') : null
  const nrRootStyle: Record<string, string> = nrCloth && nrLeather ? {
    // At phone measures the wider Literata face otherwise strands one or two
    // words on justified lines. Use the same tracking for measurement and ink.
    '--nr-phone-tracking': readingFont === 'literata' && readingAlignment === 'justify' ? 'clamp(-.012em, (100vw - 52px - 18em) / 100, 0px)' : '0px',
    '--nr-setting-scale': String(readingFontSize / Math.max(.1, nrDefaultFontSize)),
    '--nr-book-cloth-top': nrCloth.top,
    '--nr-book-cloth-bottom': nrCloth.bottom,
    '--nr-book-leather-top': nrLeather.top,
    '--nr-book-leather-bottom': nrLeather.bottom,
  } : {}
  // Only the Danish interface needs the alternate catalogue. Keep edition and position keys unchanged.
  const [danishTitles, setDanishTitles] = useState<typeof import('../data/danishTitles') | null>(null)
  useEffect(() => {
    if (newReader && uiLang === 'da' && !privateBook && !danishTitles) {
      void import('../data/danishTitles').then(setDanishTitles).catch(() => { /* offline: keep the registry title */ })
    }
  }, [newReader, uiLang, privateBook, danishTitles])
  const nrDanishTitle = nr && uiLang === 'da' && !privateBook ? danishTitles?.danishTitlesFor(book.bookId || 'bible')[0] : undefined
  const nrBookTitle = nrDanishTitle || (nr ? nr.displayTitle(privateBook ? null : book.bookId, book.bookTitle) : book.bookTitle)
  // S7b (F345): a letter's address and date lines come first; the initial opens the paragraph after them.
  const nrChapterParagraphs = (chapterNumber: number): readonly string[] | null => chapterNumber === book.chapterNumber
    ? (book.paragraphs.length ? readerParagraphs : null)
    : nextOpeningCurrent && nextChapterNumber === chapterNumber ? nextOpeningCurrent.paragraphs
    : aheadText && aheadChapterNumber === chapterNumber ? aheadText.paragraphs
    : carriedEndingCurrent?.chapterNumber === chapterNumber ? carriedEndingCurrent.paragraphs
    : bookScrollTexts.texts.get(chapterNumber)?.paragraphs ?? (behindCurrent?.number === chapterNumber ? behindCurrent.paragraphs : nrEndings.current.get(chapterNumber)?.paragraphs)
      ?? (nrLaying?.number === chapterNumber ? nrLaying.paragraphs : nrSpreadMaps.current.get(chapterNumber)?.paragraphs) ?? null
  const nrAddressLines = (chapterNumber: number): number => nr && !privateBook
    ? nr.letterAddressLines(book.chapters.find(chapter => chapter.number === chapterNumber)?.title, nrChapterParagraphs(chapterNumber)) : 0
  const nrFirstParagraph = (chapterNumber: number) => nrChapterParagraphs(chapterNumber)?.[nrAddressLines(chapterNumber)]
  // DATA.md § 1 "When there is no initial": a play, or a chapter that opens with a line set apart (verse set as lines,
  // a letter's address, a heading, a label, a list).
  const nrPlainOpenings = useRef(new WeakMap<readonly string[], boolean>())
  const nrPlainOpening = (chapterNumber: number): boolean => {
    // A linked article begins with a source credit, not a paragraph of prose.
    if (pastedSections && book.chapters[0]?.number === chapterNumber) return true
    const paragraphs = nrChapterParagraphs(chapterNumber)
    // A tall engraving can cross the page boundary after a letter's address. In a short
    // measure at large type keep the ordinary first letter in the same word in both layouts.
    if (nrLayout === 'phone' && readingFontSize >= nrDefaultFontSize * 1.6 &&
      (window.innerHeight < 500 || window.innerWidth < 340 || (nrAddressLines(chapterNumber) > 0 && window.innerHeight < 760))) return true
    if (!paragraphs?.length) return false
    let plain = nrPlainOpenings.current.get(paragraphs)
    if (plain === undefined) {
      plain = nrAddressLines(chapterNumber) > 0 ? false : paragraphSetRagged(paragraphs[0]) || isPlayText(paragraphs)
      nrPlainOpenings.current.set(paragraphs, plain)
    }
    return plain
  }
  // Any play, not only the registry's Shakespeare, sets its speakers on their own line (see labSource).
  const nrPlayChapter = useMemo(() => !!nr && !isShakespeare && (isPlayBook(book.bookId || 'bible') || (readerParagraphs.length > 0 && isPlayText(readerParagraphs))), [nr, isShakespeare, readerParagraphs, book.bookId])
  const nrPlainOpeningRef = useRef(nrPlainOpening)
  nrPlainOpeningRef.current = nrPlainOpening
  const nrAddressLinesRef = useRef(nrAddressLines)
  nrAddressLinesRef.current = nrAddressLines
  const nrFirstParagraphRef = useRef(nrFirstParagraph)
  nrFirstParagraphRef.current = nrFirstParagraph
  const openChapterNotesRef = useRef(openChapterNotes)
  openChapterNotesRef.current = openChapterNotes
  // Rule 17.4 (S7b; measurements.md "Two-line initial"): the initial is two lines deep when three lines of it would be
  // wider than a third of the text block, at this text size and window.
  const nrInitialLines: 2 | 3 = (() => {
    if (!nr || typeof window === 'undefined') return 3
    const width = window.innerWidth
    // The three-line side follows the text (rule 2.8, owner ruling 11 Dec 2026): two line heights and a capital at the
    // layout's text size (tokens --nr-text-*-size), the line height and the face's capital height.
    const text = nrLayout === 'phone' ? 19 : nrLayout === 'margin' ? 21.5 : nrLayout === 'sideways' ? 17.5 : 19.5
    const side = (2 * 1.5 * labLineHeight(prefs.lineSpacing) / 1.48 + labFontMetrics(readingFont).cap) * text
    // A computer's window in the phone layout centres the page at 532 px (editions/edges.css, 17 Dec 2026).
    const block = nrLayout === 'phone' ? (appearanceDevice === 'desktop' ? Math.min(532, width - 52) : width - 52)
      // The margin reader's measure (core/styles.css; owner ruling 10 Dec 2026): 744 px, less where the window is narrow.
      : nrLayout === 'margin' ? Math.min(744, Math.max(620, width - Math.min(112, Math.max(64, width * 104 / 1440)) - 30 - Math.min(300, Math.max(240, 300 - (1440 - width))) - 22 - 192))
      : nrLayout === 'sideways' ? width - 370
      : nrPane === 'tall' ? Math.min(532, Math.min(788, width - 48) - 96)
      : nrPane === 'flat' ? (width - 40) / 2 - (window.innerHeight < 640 ? 90 : 100)
      : Math.min(1312, width - 128) / 2 - 124
    const scale = readingFontSize / Math.max(.1, nrDefaultFontSize)
    // Count the float's gutter too. Leave at least 12.5 em for justified
    // lines beside the initial before falling back to the two-line cut.
    if (nrLayout === 'phone' && readingAlignment === 'justify' && block < (side * 1.15 + 12.5 * text) * scale) return 2
    return side * scale > block / 3 ? 2 : 3
  })()
  // S4: the chapter's primer or summary as a card (R-103): from the head (primer, the head's summary) or the end.
  const nrChapterCardKind = chapterNotes ? (chapterNotes.request.kind === 'primer' ? 'primer' as const : 'summary' as const) : null
  const nrChapterCardAt = chapterNotes ? (chapterNotes.request.kind === 'primer' || (chapterNotes.as === 'summary' && !chapterNotes.atEnd) ? 'head' as const : 'end' as const) : null
  const nrChapterCard = useMemo(() => nrAi && chapterNotes && nrChapterCardKind && nrChapterCardAt
    ? { kind: nrChapterCardKind, chapterNumber: chapterNotes.request.chapterNumber, at: nrChapterCardAt, ...(chapterNotes.titlePage ? { titlePage: true } : {}) } : null,
  [nrAi, chapterNotes, nrChapterCardKind, nrChapterCardAt])
  // The line the card hangs on: the head's "⁂ primer · summary" (its arrow at the link pressed), or the end's "summary".
  const nrChapterCardAnchors = useRef(new Map<string, { element: () => Element | null; pointAt: () => number | null; prefer?: 'above'; id?: string }>())
  // The id a chapter's (or a whole book's) Primer or Summary is kept under in the margin reader: its line in the notes
  // column stands down while its card is open, as a passage card's does. A whole book's card is its own entry.
  nrUnitCardIdRef.current = () => {
    if (!chapterNotes || !nrChapterCard) return null
    const wholeBook = notesScopeSlug(chapterNotes.request.scope)
    return `unit_${nrChapterCard.kind}_${wholeBook ? `${wholeBook}_` : ''}${nrChapterCard.chapterNumber}_${readerEditionKey}`
  }
  const nrChapterCardAnchor = (card: NonNullable<typeof nrChapterCard>) => {
    const key = `${card.at}:${card.chapterNumber}:${card.kind}:${nrLayout}${card.titlePage ? ':title' : ''}`
    let anchor = nrChapterCardAnchors.current.get(key)
    if (!anchor) {
      const onScreen = (selector: string) => [...document.querySelectorAll(selector)].find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight }) ?? null
      // A card opened from a Bible book's title page hangs on that page's own "primer · summary" line, not chapter 1's.
      const head = card.titlePage ? '[data-testid="nr-half-title"]' : `[data-testid="nr-chapter-head"][data-chapter="${card.chapterNumber}"]`
      // An own book's whole-book Primer hangs on its line in the first chapter's head (NrOwnWholeBook).
      const whole = privateBook && card.chapterNumber === OWN_BOOK_PRIMER_CHAPTER ? '[data-testid="nr-whole-book-line"]' : null
      const link = whole ? `${whole} [data-testid="nr-primer-line-${card.kind}"]`
        : card.at === 'end' ? '[data-testid="nr-chapter-end-summary"]' : `${head} [data-testid="nr-primer-line"] [data-testid="nr-primer-line-${card.kind}"]`
      const centre = () => { const el = onScreen(link); if (!el) return null; const r = el.getBoundingClientRect(); return (r.left + r.right) / 2 }
      anchor = whole ? { element: () => onScreen(`${whole} .nr-own-whole-run`), pointAt: centre }
        : card.at === 'head'
        ? { element: () => onScreen(card.titlePage ? `${head} .nr-primer-line` : `${head} .nr-primer-run`), pointAt: centre }
        : { element: () => onScreen(link), pointAt: centre, prefer: 'above', ...(nrLayout === 'margin' ? {} : { id: `end:${card.chapterNumber}` }) }
      nrChapterCardAnchors.current.set(key, anchor)
    }
    return anchor
  }
  // The whole edition's Summary: in the margin reader it stands where Catch me up does; elsewhere it needs no line, and
  // its wait shows on the pressed link, falling back to the bar’s t.
  const nrWholeSummary = chapterNotes?.request.scope === WHOLE_BOOK_SCOPE
  const nrWholeSummaryAnchor = (chapterNumber: number) => nrLayout === 'margin' && !nrFrontOpenRef.current ? nrCatchUpAnchor(chapterNumber) : NR_WHOLE_SUMMARY_ANCHOR
  // The paragraphs of the open AI card's passage stay at full strength under the card (rule 5.6, as an open note's do).
  const nrOpenAiPassage = (() => {
    if (!nrAi) return null
    if (nrSavedCard) {
      const anchor = ask.conversations.find(item => item.card?.id === nrSavedCard)?.card?.anchor
      return anchor ? [{ chapterNumber: anchor.chapterNumber ?? book.chapterNumber, paragraphIndex: anchor.paragraphIndex, endParagraphIndex: anchor.endParagraphIndex }] : null
    }
    if (!phoneCard || !nrPassageKindOf(phoneCard) || !('passage' in phoneCard) || !phoneCard.passage?.ranges?.length) return null
    return phoneCard.passage.ranges.map(part => ({ chapterNumber: part.chapterNumber, paragraphIndex: part.range.paragraphIndex, endParagraphIndex: part.range.endParagraphIndex }))
  })()
  const nrOpenAiPassageKey = nrOpenAiPassage?.map(part => `${part.chapterNumber}:${part.paragraphIndex}:${part.endParagraphIndex}`).join(',') ?? ''
  // S6: The End's sheet after the last chapter in the margin reader (set below, read through the seam).
  const nrEndExtraRef = useRef<(chapterNumber: number | undefined) => ReactNode>(() => null)
  const nrRibbonUpRef = useRef(false)
  const nrSeam = useMemo<NrSeam | null>(() => nr ? {
    layout: nrLayout,
    pane: nrPane,
    initialLines: nrInitialLines,
    // Free mode (S7b, rule 16.2a): production's source line under the chapter name.
    headExtra: FREE_MODE ? () => <nr.NrEditionSource /> : undefined,
    bookId: book.bookId || 'bible',
    bookTitle: nrBookTitle,
    chapters: book.chapters,
    liveChapter: book.chapterNumber,
    accountLine: savePlaceOn,
    nextFacing: !!nextChapterOpening || !!nrHalfTitleNext,
    freeMode: FREE_MODE,
    addressLines: chapterNumber => nrAddressLinesRef.current(chapterNumber),
    firstParagraph: chapterNumber => nrFirstParagraphRef.current(chapterNumber),
    plainOpening: chapterNumber => nrPlainOpeningRef.current(chapterNumber),
    onPrimer: chapterNumber => openChapterNotesRef.current('primer', chapterNumber, 'pill'),
    onSummary: chapterNumber => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, chapterNumber, 'pill', 'summary'),
    // S7: the Bible's head, "JOHN" over the rule and "CHAPTER 3." (NEW-BEHAVIOUR.md N-57).
    headLines: !privateBook && (book.bookId || 'bible') === 'bible' ? title => nr.bibleHeadLines(title, ui)
      // S7: a reader's own book whose sections have names only: "CHAPTER 1." over the name (F332; N-63).
      // Numbered among the chapters that are not front matter: the chapter after a "Dedication" is "Chapter 1" (ownHeadNumber).
      : (pastedSections || ownPdf) ? (title, chapterNumber) => {
        const number = nr.ownHeadNumber(book.chapters, chapterNumber)
        return (pastedSections ? chapterNumber === book.chapters[0]?.number : number === nr.ownHeadNumber(book.chapters, book.chapters[0]?.number ?? 1) && (/^Pages \d+[-–]\d+$/i.test(title) || title === nrBookTitle))
          ? { book: nrBookTitle, unit: nrBookTitle, name: null }
          : nr.ownHeadLines(title, number, nrBookTitle, ui)
      }
      : privateBook ? (title, chapterNumber) => nr.ownHeadLines(title, nr.ownHeadNumber(book.chapters, chapterNumber), nrBookTitle, ui)
      // S7b: a chapter titled "I. Name" or by its name alone gets its unit line (F341, F342).
      : (title, chapterNumber) => nr.edgeHeadLines(title, chapterNumber, nrBookTitle),
    // S7 (N-58): on the phone and in the margin reader a biblical book's half-title is the top of its first page or
    // sheet, above chapter 1's head; on the spread it stands on a leaf of its own (below).
    // Since 16 Dec 2026 (Anders) the phone shows it on a page of its own before chapter 1 (nrHalfPage, below), and the
    // margin reader sets it a sheet's height tall, so chapter 1 starts fresh after it (editions/styles.css).
    headBefore: (nrLayout === 'margin' || nrLayout === 'sideways') && !privateBook && (book.bookId || 'bible') === 'bible'
      ? (chapterNumber, measuring) => {
          const biblical = nr.bibleBookOf(book.sections, chapterNumber)
          return biblical && nr.opensBibleBook(biblical, chapterNumber)
            ? <nr.NrHalfTitle book={biblical} side="top" measuring={measuring}
              onPrimer={(number, name) => openChapterNotesRef.current('primer', number, 'pill', undefined, undefined, true, name)}
              onSummary={(number, name) => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, number, 'pill', 'summary', undefined, true, name)} />
            : null
        }
      : undefined,
    // An own book of two or more chapters: "the whole book · Primer · Summary" under its first chapter's title and the
    // author lines that belong to it (NrOwnWholeBook; Anders, 28 Dec 2026: "should be under the title as they are in
    // library books").
    headAids: ownWholeBookChapters
      ? (chapterNumber, measuring) => chapterNumber === book.chapters[0]?.number
        ? <nr.NrOwnWholeBook measuring={measuring} open={nrChapterCard?.chapterNumber === OWN_BOOK_PRIMER_CHAPTER ? nrChapterCard.kind : null}
          onPrimer={() => openOwnBookPrimerRef.current()} onSummary={() => nrOpenBookCardRef.current('summary')} />
        : null
      : undefined,
    creditLines: privateBook ? chapterNumber => chapterNumber === book.chapters[0]?.number ? titleCreditLines(nrChapterParagraphs(chapterNumber)) : 0 : undefined,
    articleAuthor: linkedArticle ? userBook?.edition.author?.trim() : undefined,
    headSource: ownPdf && userBook ? (book.chapterNumber === 1 && userBook.edition.author && (/^Pages \d+[-–]\d+$/i.test(userBook.edition.chapters[0]?.title ?? '') || userBook.edition.chapters[0]?.title === nrBookTitle)
      ? userBook.edition.author : nr.ownPdfSource(userBook.edition, ui)) : null,
    ownPdf,
    endExtra: chapterNumber => nrEndExtraRef.current(chapterNumber),
    chapterCard: nrChapterCard,
    openMarkId: nrNoteOpen?.id ?? null,
    openAiPassage: nrOpenAiPassage,
    openAiId: nrAi ? nrSavedCard : null,
    aiAnchors: nrAiPassages,
  } : null, [nrMarkingArrived, nrNoteOpen?.id, nrOpenAiPassageKey, nrSavedCard, nrAiAnchorsKey, nr, nrChapterCard, nrLayout, nrPane, nrInitialLines, book.bookId, nrBookTitle, book.chapters, book.sections, book.chapterNumber, firstVisit, savePlaceOn, !!nextChapterOpening, !!nrHalfTitleNext,
    // The first paragraphs the head draws its initial from: a new chapter's text arriving redraws it.
    readerParagraphs, nextOpeningCurrent?.paragraphs, carriedEndingCurrent?.paragraphs, aheadText?.paragraphs, behindCurrent?.paragraphs, nrLaying?.paragraphs, bookScrollTexts.texts, uiLang, privateBook, userBook, !!ownWholeBookChapters])
  // The next chapter laid out ahead is measured as it will be drawn once it is the live chapter (its head's first-visit
  // line, its initial): the same seam with that chapter live. Anything else that differs only misses the shared map.
  // A facing opening belongs to the outgoing spread. The incoming chapter still needs its own Next chapter line
  // in the measured end, just as on entry. Otherwise the shared map misses whenever the old right leaf is full.
  const nrAheadSeam = useMemo(() => nrSeam && aheadChapterNumber != null ? { ...nrSeam, liveChapter: aheadChapterNumber, nextFacing: false } : null, [nrSeam, aheadChapterNumber])
  // The spread's leaves: running heads and folios (rule 5.1, 5.3; N-04). The display pin holds the folio on the state
  // page (STATE-PAGE.md § 2); the right-hand page prints the next number.
  // On the spread the folios run on by one through the chapters read, even on the left and odd on the right, and a
  // page keeps its number (newReader/core/folios.ts; read-through bugs 6 and 7). Compare keeps the estimate.
  // Every chapter's base folio for this layout and type (newReader/core/folios.ts, read-through 2 bug 6): from the
  // chapters' words and paragraphs and the page's fixed words per line, with the spans measured on this device.
  // Taken from the spread's own settled map (not a Compare or one-pane map still on screen after a switch), then kept.
  if (nr && desktopSpread && !desktopCompareActive && nrSpreadSettled && desktopLeafCapacity?.folioWordsPerLine && desktopLeafCapacity.linesPerLeaf
    && nrFolioMeasureRef.current?.key !== capacityKey) {
    nrFolioMeasureRef.current = { key: capacityKey, measure: { wordsPerLine: desktopLeafCapacity.folioWordsPerLine, linesPerLeaf: desktopLeafCapacity.linesPerLeaf } }
  }
  const nrFolioMeasure = nrFolioMeasureRef.current?.key === capacityKey ? nrFolioMeasureRef.current.measure : null
  const nrFolioKey = nrFolioMeasure ? `${book.bookId || 'bible'}|${capacityKey}|${nrFolioMeasure.linesPerLeaf}|${nrFolioMeasure.wordsPerLine}|${bookWordCount ?? ''}|${book.chapters.length}` : null
  const nrFolioKeyRef = useRef<string | null>(null)
  nrFolioKeyRef.current = null
  const nrSpreadFolio = (() => {
    if (!nr || !desktopSpread || desktopCompareActive || book.chaptersProvisional || phoneWordsPerPage == null) return null
    const chain = nrFolioChainRef.current ??= nr.nrFolioChain()
    // Settled and paired: while a landing on the chapter's last page is still to be made, the chapter's side is not yet
    // known (the landing sets it), and a first folio noted then would keep the wrong parity for the visit (F4: chapter
    // 41 of 20 pages, turned back into from 42, kept 336 for a first page that the landing put on the right).
    const pagesSettled = nrPairingDecided
    // Read on from a facing opening, the page holding the next word stands on the left-hand page after the opening's.
    const offset = nrFacingFirstLeft != null ? 1 - nrFacingFirstLeft : 0
    const key = nrFolioKey ?? `${book.bookId || 'bible'}|${capacityKey}|${phoneWordsPerPage}|${bookWordCount ?? ''}|${book.chapters.length}`
    if (nrFolioKey) nr.nrFolioChainFor(chain, key, () => nr.nrStoredFolioSpans(key))
    nrFolioKeyRef.current = key
    const base = nrFolioMeasure ? nr.nrFolioBases(nrFolioWeights, nrFolioMeasure, chain.spans).get(book.chapterNumber) : undefined
    const start = nr.nrChapterStartFolio(chain, {
      key, chapter: book.chapterNumber,
      previous: prevLabChapter(book.chapters, book.chapterNumber) ?? null, next: nextLabChapter(book.chapters, book.chapterNumber) ?? null,
      estimate: base ?? bookPageEstimate.page - Math.max(0, chapterProgress.currentPage - 1),
      firstOnRight: nrChapterFirstOnRight, pageCount: pagesSettled ? readingPages.length : null, offset,
    })
    if (pagesSettled) {
      const atStart = openingOnRight || readingPageIndex <= Math.max(0, nrFacingFirstLeft ?? 0)
      const atEnd = openingOnRight ? readingPages.length === 1 : readingPageIndex >= readingPages.length - 2
      // The chapter's span is stored once it is laid out: the chapter after it is then numbered on from it, however it is reached.
      if (nr.nrNoteFolioView(chain, { key, chapter: book.chapterNumber, start, pageCount: readingPages.length, offset, atStart, atEnd, base })) nr.nrStoreFolioSpans(chain)
    }
    if (openingOnRight) return start - 1
    // A left-hand page is even, whatever the chapter's opening was (a facing opening read in another edition).
    return nr.nrFolioOnSide(start + readingPageIndex + (nrFacingFirstLeft != null && readingPageIndex >= nrFacingFirstLeft ? offset : 0), false)
  })()
  // The spread keeps its pairing on any new map: a place restored after a layout or edition change, a type change or
  // a jump stands on the page it stood on, a right-hand page staying a right-hand page (read-through bug 7). Before
  // paint; the place itself is not moved.
  const nrPairingSettled = nrSpreadSettled && !continuousReader && !chapterCoverTitle
  useLayoutEffect(() => {
    if (!nrPairingSettled || !nr || !pagesStableRef.current || spreadRetreatRef.current.landing) return
    const want = nr.nrSpreadLeftIndex(readingPageIndex, readingPages.length, nrSpreadFirstLeft)
    if (want === readingPageIndex) return
    readingPageIndexRef.current = want
    setReadingPageIndex(want)
  }, [nrPairingSettled, nr, readingPageIndex, readingPages, nrSpreadFirstLeft])
  const nrLeftFolio = (() => {
    const pinned = nr?.nrDisplayPin()?.folio
    if (pinned != null) return pinned
    if (nrSpreadFolio != null) return nrSpreadFolio
    if (openingOnRight && carriedEndingCurrent) return carriedEndingCurrent.folio
    return nrChapterOneOnRight ? bookPageEstimate.page - 1 : bookPageEstimate.page
  })()
  // S7: the Bible names a psalm in the singular ("Psalm 23"; STATES.md F289, F292).
  const nrBibleLabel = (title: string) => nr && !privateBook && (book.bookId || 'bible') === 'bible' ? nr.bibleChapterLabel(title, ui) : title
  const nrChapterName = (title: string) => nr ? nr.runningHeadName(nrBibleLabel(title)) : title
  const nrCompareLabel = (key: string) => {
    const edition = allBookEditions.find(item => item.key === key) ?? bookEditions.find(item => item.key === key) ?? null
    return nr ? ((book.bookId || 'bible') === 'bible' ? nr.BIBLE_SHORT_NAMES[key] : undefined) ?? (nr.nrEditionLabel(edition, ui) || null) : null
  }
  // The End faces a final left page. If the last words occupy the right
  // page, turn to an unnumbered closing spread without moving the text map.
  const nrLastChapter = !book.chaptersProvisional && book.chapters.length > 0 && nextLabChapter(book.chapters, book.chapterNumber) == null
  const nrEndRightReady = !!nr && desktopSpread && !desktopCompareActive && !initialResolving && nrLastChapter && showChapterEnd
    && !nextChapterOpening
  // In the 3D book a last page with nothing beside it has The End there already: it is the same sheet of paper.
  const nrEndBeside = nrEndRightReady && book3dOn() && !openingOnRight && !readingPages[readingPageIndex + 1]
  const nrEndOnRight = nrEndRightReady && (nrEndOpen || nrEndBeside)
  const nrClosingSpread = nrEndOnRight && (openingOnRight || !!readingPages[readingPageIndex + 1])
  // S6 (N-51, M-04): while the account's place is awaited, the device's own place is painted under a veil.
  const nrFinding = !!nr && initialResolving && book.paragraphs.length > 0 && !readerLoadError && !book.chaptersProvisional
  // The first landing is not veiled: it is the book's start, which the account cannot move back from (a later place
  // closes the landing, nrNoteLateMove), and nothing is written while it stands.
  const nrFindingShown = nrFinding && !(nrFront?.mode === 'land' && nrFront.fresh)
  const nrSpreadLeaves = nr && (nrLayout === 'spread' || nrLayout === 'compare') && (!initialResolving || nrFinding) && nrLoadingChapter ? {
    // A chapter on its way opens on the left-hand page (rule 5.3; ERRATA F272): its head there, bars on both pages. No
    // running heads, except Compare's edition labels (owner, Anders, 16 Dec 2026: "we should actually cut these top
    // headers, except for compare mode where they are serving a purpose"; rule 5.1).
    left: { runningHead: nrLayout === 'compare' ? nrCompareLabel(readerEditionKey) : null, folio: labPageFolio(nrLeftFolio) },
    right: { runningHead: nrLayout === 'compare' ? nrCompareLabel(prefs.compareEdition) : null, folio: labPageFolio(nrLeftFolio + 1) },
  } : nr && nrLayout === 'compare' && (!initialResolving || nrFinding) ? {
    // Compare (S7, rule 16.1; F323-F325): each page labelled with its edition in the running head's place, on every
    // page, and the same folio at the foot of both pages (owner ruling 11 Dec 2026; it was one folio under the gutter).
    left: { runningHead: nrCompareLabel(readerEditionKey), folio: labPageFolio(nrLeftFolio) },
    right: { runningHead: nrCompareLabel(prefs.compareEdition), folio: labPageFolio(nrLeftFolio) },
  } : nr && nrLayout === 'spread' && (!initialResolving || nrFinding) ? {
    // No running heads on the spread (owner, Anders, 16 Dec 2026: "we should actually cut these top headers, except for
    // compare mode where they are serving a purpose"): the book's title and the chapter stand in the top bar.
    left: { blank: nrChapterOneOnRight || nrClosingSpread, runningHead: null, folio: labPageFolio(nrLeftFolio) },
    right: { runningHead: null,
      folio: !nrClosingSpread && (openingOnRight || (desktopSpread && readingPages[readingPageIndex + 1]) || nextChapterOpening) ? labPageFolio(nrLeftFolio + 1) : null },
  } : null
  // The 3D book: a page's number, pressed, says how far in the book it is; pressed again, in the chapter; and is a number again.
  const [nrNumberTold, setNrNumberTold] = useState<{ side: number; at: number; whole: boolean } | null>(null)
  const nrNumberRef = useRef<(side: number) => void>(() => {})
  nrNumberRef.current = side => setNrNumberTold(now => now?.side !== side || now.at !== nrLeftFolio ? { side, at: nrLeftFolio ?? 0, whole: true } : now.whole ? { ...now, whole: false } : null)
  useEffect(() => {
    if (!book3dOn()) return
    const told = (event: Event) => nrNumberRef.current((event as CustomEvent<number>).detail)
    window.addEventListener('nr-book3d-number', told)
    return () => window.removeEventListener('nr-book3d-number', told)
  }, [])
  useEffect(() => { if (!nrNumberTold) return; const timer = window.setTimeout(() => setNrNumberTold(null), 4000); return () => window.clearTimeout(timer) }, [nrNumberTold])
  if (nrNumberTold && nrSpreadLeaves && nrNumberTold.at === nrLeftFolio && shownProgressLabels.book) {
    const leaf = nrNumberTold.side ? nrSpreadLeaves.right : nrSpreadLeaves.left
    if (leaf.folio) leaf.folio += ` · ${nrNumberTold.whole ? ui('foot.bookPercent', { percent: bookPageEstimate.percent }) : ui('foot.chapterPercent', { percent: chapterProgress.percent })}`
  }
  // A page turn into another chapter (requestNrChapterTurn): only on the new spread, where NrLeafTurn stands.
  nrChapterTurnOnRef.current = !!nrSpreadLeaves && desktopSpread && !nrLoadingChapter
  /** The left-hand page's number on a spread the reader is not on yet, by the same chain. */
  const nrFolioOf = ({ chapter, index, alone, first }: Spread, pageCount: number): number | null => {
    const chain = nrFolioChainRef.current, key = nrFolioKeyRef.current
    if (!nr || !chain || !key) return null
    const base = nrFolioMeasure ? nr.nrFolioBases(nrFolioWeights, nrFolioMeasure, chain.spans).get(chapter) : undefined
    const offset = first != null ? 1 - first : 0
    const start = nr.nrChapterStartFolio(chain, {
      key, chapter, previous: prevLabChapter(book.chapters, chapter) ?? null, next: nextLabChapter(book.chapters, chapter) ?? null,
      estimate: base ?? labBookPageEstimate({ currentPage: 1, totalPages: pageCount, chapterNumber: chapter, chapterWeights: book.chapters, wordsPerPage: measuredWordsPerPage, bookWordCount }).page,
      firstOnRight: alone || first != null || index % 2 === 1, pageCount, offset,
    })
    return alone ? start - 1 : nr.nrFolioOnSide(start + index + offset, false)
  }
  const nrMarksIn = (chapter: number) => {
    const cross = nr ? crossEdition.highlights.filter(mark => mark.chapterNumber === chapter && mark.kind !== 'chapter') : [], ids = new Set(cross.map(mark => mark.id))
    return [...highlightsApi.highlights.filter(mark => mark.chapterNumber === chapter && !ids.has(mark.id)), ...cross]
  }
  // The spread beside this one as the reader would draw it, but deaf, for a picture under a page being pulled (NrLeafTurn).
  const nrBesideNow = (direction: 1 | -1): NrBeside | 'wait' | null => {
    const passage = nrPassageRef.current, beside = nrSpreadBeside(direction)
    if (beside.kind === 'wait') return 'wait'
    if (beside.kind === 'none' || !passage || !nr || !nrSeam) return null
    const { spread } = beside, map = nrSpreadMap(spread.chapter)
    if (!map) return 'wait'
    const { chapter, index, alone, facing } = spread, home = chapter === book.chapterNumber, titled = alone && !spread.carried
    const opening = facing?.kind === 'opening' ? nrSpreadMap(facing.chapter) ?? (nextOpeningCurrent && nextOpeningPage && facing.chapter === nextChapterNumber
      ? { title: nextOpeningCurrent.title, paragraphs: nextOpeningCurrent.paragraphs, pages: [nextOpeningPage.page] } : null) : null
    if (facing?.kind === 'opening' && !opening) return 'wait'
    const biblical = titled && nrOpensBibleBookAt(chapter) && !privateBook ? nr.bibleBookOf(book.sections, chapter) : null
    const faced = facing?.kind === 'half-title' ? nr.bibleBookOf(book.sections, facing.chapter) : null
    const opened = titled ? nrPartOpenedBy(chapter) : null, part = opened && !(nrDelightBook && chapter === book.chapters[0]?.number) ? opened : null
    const folio = nr.nrDisplayPin()?.folio ?? nrFolioOf(spread, map.pages.length)
    const deafText = { inertWords: true, pictured: true, keyboardSelection: false, selectingRange: null, follow: { kind: 'none' as const }, playing: false, inlineHearingPaint: false, focusParagraph: null, discussedParagraph: null,
      onPageTurn: undefined, onSelectionPageTurn: undefined, onSelectionExtendTurn: undefined, onSelectRange: undefined, onSelectingChange: undefined, onCrossChapterSelect: undefined, onCrossChapterSelecting: undefined, onToggleControls: undefined, onSeekToWord: undefined }
    const noted = [chapter, ...(opening ? [facing!.chapter] : []), ...(spread.carried && carriedEndingCurrent ? [carriedEndingCurrent.chapterNumber] : [])]
    const ends = !book.chaptersProvisional && (spread.right ?? index) === map.pages.length - 1
    return {
      left: { blank: titled, runningHead: null, folio: folio == null ? null : labPageFolio(folio) },
      right: { runningHead: null, folio: folio != null && (alone || spread.right != null || opening) ? labPageFolio(folio + 1) : null },
      frontispiece: titled && !part && !biblical && !privateBook && book.bookId !== 'bible' ? book.bookId || undefined : undefined,
      alone: titled,
      title: biblical ? <nr.NrHalfTitle book={biblical} side="left" onPrimer={() => {}} onSummary={() => {}} />
        : faced ? <nr.NrHalfTitle book={faced} side="right" onPrimer={() => {}} onSummary={() => {}} />
        : part ? <nr.NrPartTitle part={part} bookId={book.bookId || 'bible'} editionKey={readerEditionKey} /> : null,
      through: { pages: map.pages, index, paragraphs: map.paragraphs, right: alone, first: titled, blankReverse: titled && privateBook, bibleTitle: !!biblical,
        next: opening?.paragraphs ?? nrSpreadMap(nextLabChapter(book.chapters, chapter) ?? -1)?.paragraphs,
        continuation: opening ? pageAnchorOf(opening.pages[1]) ?? (facing!.chapter === nextChapterNumber ? nextOpeningPage?.continuation : null) : undefined },
      marks: host => {
        const Printed = nrMarking?.NrPrintedNumbers
        const notes = noted.flatMap(nrMarksIn).filter(mark => nrMarking!.hasNote(mark))
        const items = nrNumberedOf(notes, chapter)
        return Printed && items.length ? <Printed host={host} items={items} chapters={noted} /> : null
      },
      turn: () => nrTurnPulled(direction),
      page: <NewReaderSeamContext.Provider value={{ ...nrSeam, liveChapter: chapter, nextFacing: !!facing }}>{cloneElement(passage, {
        ...deafText, readingPage: map.pages[index], nextReadingPage: spread.right != null ? map.pages[spread.right] : undefined,
        chapterPages: map.pages, paragraphs: map.paragraphs, chapterTitle: map.title, chapterNumber: chapter,
        chapterEnd: ends ? passageChapterEnd(chapter, map.title, map.endInFooter) : undefined,
        ...(home ? null : { highlights: nrMarksIn(chapter), markedIndexes: new Set<number>(), footnotes: footnotesInHand(book.bookId || 'bible', readerEditionKey, chapter, map.paragraphs) }),
        nextChapterOpening: opening ? { title: opening.title, chapterNumber: facing!.chapter, paragraphs: opening.paragraphs, page: opening.pages[0], highlights: highlightsApi.highlights, selectingRange: null, onPrimer: privateBook ? undefined : () => {} } : undefined,
        previousChapterEnding: spread.carried && carriedEndingCurrent ? { ...carriedEndingCurrent, highlights: highlightsApi.highlights, selectingRange: null } : undefined,
      })}</NewReaderSeamContext.Provider>,
    }
  }
  /** A page let go past its turn: the reader's ordinary turn, once. */
  const nrTurnPulled = (direction: 1 | -1) => {
    if (direction > 0) goNextRef.current(); else nrGoPrevRef.current()
    nrPulledOver.current = !!nrChapterTurnRef.current
  }
  const nrChapterAwaited = () => nrAwaitedRef.current?.navigation === chapterNavigationRef.current && nrAwaitedRef.current.number !== book.chapterNumber
  const nrPullNow = useRef<Omit<NrPull, 'land'>>(null!)
  nrPullNow.current = {
    free: direction => !!nrSpreadLeaves && nrLayout === 'spread' && !nrSingle && !nrLoadingChapter && !initialResolving && !nrFrontShown && (nrFront ? nrDelight && direction > 0 && !!nrOpening?.flyPulls() : !nrOpeningBusy) && !nrEndOpen && !chapterCoverTitle && !readerLoadError && !modern.wait
      && !nrReadTitlePair.current && !keyboardPageTurnsBlocked && !desktopAskOpen && !callOpen && !bookSwitcherOpen && !superMenuOpen && superSheet === null && accountPrompt === null,
    asked: () => chapterNavigationRef.current + nrChosenRef.current - nrSameTurnRef.current,
    title: off => nrFront && nrOpening ? nrOpening.flyPull(off) : null,
    beside: direction => nrChapterAwaited() ? 'wait' : direction > 0 && modernBlocksNextRef.current ? null : nrBesideNow(direction),
    turn: direction => { if (nrChapterAwaited()) return; if (direction > 0) goNextRef.current(); else nrGoPrevRef.current() },
  }
  const nrPull = useRef<NrPull>({ free: direction => nrPullNow.current.free(direction), title: off => nrPullNow.current.title(off), beside: direction => nrPullNow.current.beside(direction), turn: direction => nrPullNow.current.turn(direction), asked: () => nrPullNow.current.asked(), land: nrLandLeaf }).current
  /** The 3D book, turned faster than its pages are laid out: the spread this turn goes to is not ready. It waits for it, not turned over blank pages. */
  const nrTurnUnready = (direction: number) => nrFar && nrLayout === 'spread' && !nrFrontShown && !nrFront && !nrEndOpen && !nrOpeningBusy && !nrLoadingChapter && !readerLoadError && !book.chaptersProvisional && !modern.wait
    && (!nrPairingSettled || !pagesStableRef.current || nrSpreadBeside(direction > 0 ? 1 : -1).kind === 'wait')
  // Turns the open book cannot make yet wait in line and are made in the order asked, each once (2 Jan 2027: quick keys
  // were lost). One waits while the turn before it goes into another chapter that has not come, or has come and is
  // not laid out (a key let through there turned in a map that was then replaced, and its turn was gone), while the 3D
  // book's next spread is not ready, and behind any turn that waits. The line is looked at on every render and, as
  // what it waits for is mostly held in refs, every NR_TURNS_LOOK_MS while a turn waits. A turn is given up, and all
  // behind it, only for a reason, noted for the checks in `window.__nrTurnKeys` when a check has set it:
  //   layout     the book is no longer open as a spread;
  //   error      the chapter turned into failed to load (the place stays, check-failed-chapter-keeps-place);
  //   loading    its text is late and the loading page stands: nothing is turned from there;
  //   elsewhere  the reader has since gone to another place (a jump, a chapter chosen): `asked` is no longer theirs;
  //   stuck      the book could not turn for NR_TURN_GIVEN_UP_MS, counted from when this turn came first in line;
  //              only time in which the line was looked at and the page drew counts (NR_TURNS_LOOK_MS a frame at
  //              most): a key pressed while the page was busy, as when the 3D book prints its first pages, is not old
  //              when it is first seen, and a held spread, which turns on a frame, is not stuck where frames come slowly;
  //   full       NR_TURNS_TO_COME wait already (a key held down repeats 30 times a second).
  const nrTurnNote = (what: string, detail?: object) => { (window as unknown as { __nrTurnKeys?: object[] }).__nrTurnKeys?.push({ what, at: Math.round(performance.now()), ...detail }) }
  /** A turn into another chapter is under way: the chapter is on its way, or has come and its held spread has yet to turn (at most NR_TURN_WAIT_MS). */
  const nrTurnHeld = () => { const turn = nrChapterTurnRef.current; return !!turn && (nrChapterAwaited() || turn.chapter === book.chapterNumber) }
  // The chapter a page turn has just gone into, until its spread is settled: its pages are still those of a first count,
  // which a turn would be made on and lost with (a chapter from the cache is here, and its held turn made, before the
  // next key 80 ms on). Only a chapter turned into: while a newer place is found (`initialResolving` too) a key is not
  // kept to be made after it (check-new-reader-finding-place, "twice"), nor where the new reader's spread is not the page.
  {
    const line = nrTurnsToCome.current, turn = nrChapterTurnRef.current
    if (turn && turn.chapter === book.chapterNumber) line.into = turn.chapter
    if (!nr || nrSpreadSettled || nrLoadingChapter || readerLoadError || line.into !== book.chapterNumber) line.into = 0
  }
  const nrSpreadUnsettled = () => !!nrTurnsToCome.current.into
  const [, nrLookAgain] = useState(0)
  nrTurnsToCome.current.wait = direction => {
    const line = nrTurnsToCome.current, { turns } = line
    if (!desktopSpread) return false
    if (!turns.length && !nrTurnHeld() && !nrSpreadUnsettled() && !nrTurnUnready(direction)) { nrTurnNote('straight', { direction }); return false }
    if (turns.length >= NR_TURNS_TO_COME) { nrTurnNote('given up', { why: 'full', turns: 1 }); return true }
    if (!turns.length) line.looked = performance.now()
    if (!line.drawing) {
      line.drawing = true
      const drawn = () => { line.frames += 1; if (line.turns.length) requestAnimationFrame(drawn); else line.drawing = false }
      requestAnimationFrame(drawn)
    }
    turns.push({ direction, asked: nrPullNow.current.asked(), waited: 0 })
    nrTurnNote('waits', { direction, behind: turns.length - 1 })
    if (!line.timer) line.timer = window.setTimeout(() => nrTurnsToCome.current.look(), NR_TURNS_LOOK_MS)
    return true
  }
  nrTurnsToCome.current.look = () => {
    const line = nrTurnsToCome.current, { turns } = line
    window.clearTimeout(line.timer)
    line.timer = 0
    if (!turns.length) return
    const first = turns[0], now = performance.now()
    const waited = first.waited += line.frame === line.frames ? 0 : Math.min(now - line.looked, NR_TURNS_LOOK_MS)
    line.looked = now
    line.frame = line.frames
    const why = !desktopSpread ? 'layout' : readerLoadError ? 'error' : nrLoadingChapter ? 'loading' : first.asked !== nrPullNow.current.asked() ? 'elsewhere' : waited > NR_TURN_GIVEN_UP_MS ? 'stuck' : null
    if (why) {
      nrTurnNote('given up', { why, turns: turns.length, ...(why === 'stuck' ? { waitedFor: nrTurnHeld() ? 'the chapter turn' : nrChapterAwaited() ? 'the chapter' : nrSpreadUnsettled() ? 'the spread to settle' : !pagesStableRef.current ? 'the pages' : 'the next spread' } : null) })
      turns.length = 0
      return
    }
    // One turn a render: the next is made from the book as the turn before it left it. The 3D book waits a second at
    // most for its next spread: then it turns to what there is.
    if (!line.made && !nrTurnHeld() && !nrChapterAwaited() && !nrSpreadUnsettled() && pagesStableRef.current && !(waited <= 1000 && nrTurnUnready(first.direction))) {
      const { direction } = turns.shift()!
      line.made = true
      nrLookAgain(n => n + 1)
      nrTurnNote('made', { direction, behind: turns.length })
      nrLandLeaf.current()
      if (direction < 0 && nrEndBackRef.current) nrEndBackRef.current()
      else if (direction > 0) goNextRef.current()
      else nrGoPrevRef.current()
      // Those behind it are asked from where it went, and the next one's wait starts now.
      for (const turn of turns) turn.asked = nrPullNow.current.asked()
      if (turns.length) turns[0].waited = 0
    }
    if (turns.length) line.timer = window.setTimeout(() => nrTurnsToCome.current.look(), NR_TURNS_LOOK_MS)
  }
  useEffect(() => { nrTurnsToCome.current.made = false; nrTurnsToCome.current.look() })
  useEffect(() => () => window.clearTimeout(nrTurnsToCome.current.timer), [])
  // The chapter's text is late (its loading leaf shows, N-11) or failed (N-64): lift the held spread, no turn.
  useEffect(() => {
    if (nrLoadingChapter || readerLoadError) cancelNrChapterTurn()
  }, [nrLoadingChapter, readerLoadError, cancelNrChapterTurn])
  // The chapter turned to has arrived: once its pages have settled (the measured map, and the place it opens at:
  // a continuation's word or the last spread), the held spread turns over it like any other page. The arriving
  // chapter's own settling stays under the held copies, so none of it shows.
  useEffect(() => {
    const pending = nrChapterTurnRef.current
    if (!pending || pending.chapter !== book.chapterNumber) return
    let frame = 0
    const tick = () => {
      if (nrChapterTurnRef.current !== pending) return
      if (!pagesStableRef.current) {
        // Never turned over pages not laid out: they showed a few words of the chapter, or none (28 Dec 2026).
        if (performance.now() - pending.asked < NR_TURN_WAIT_MS) frame = requestAnimationFrame(tick)
        else { nrLateChapter.current = pending.chapter; cancelNrChapterTurn() }
        return
      }
      // Nor over a blank page beside its end, while the chapter that opens there is being laid out.
      if (nrFacingLate.current && performance.now() - pending.asked < NR_TURN_WAIT_MS / 2) { frame = requestAnimationFrame(tick); return }
      nrChapterTurnRef.current = null
      const pulledOver = nrPulledOver.current
      setNrTurnHold(null)
      setPageTurn(current => ({ direction: pending.direction, nonce: (current?.nonce ?? 0) + 1 }))
      // The leaf takes 620 ms to come down (NrLeafTurn; a fade 200 ms, none on e-ink): the new chapter's names follow it.
      // A page pulled over by hand has come down already.
      releaseNrHeldChrome(document.documentElement.dataset.eink === 'true' || pulledOver ? 0 : window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 200 : 620)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [book.chapterNumber, readingPages, readingPageIndex, cancelNrChapterTurn])
  const nrLiveFootNumbers = nr ? {
    mode: readerProgressMode,
    page: chapterProgress.currentPage,
    pages: chapterProgress.totalPages,
    chapterPercent: chapterProgress.percent,
    bookPage: bookPageEstimate.page,
    bookPages: bookPageEstimate.totalPages,
    bookPercent: bookPageEstimate.percent,
    chapterTitle: book.chapterTitle,
  } : null
  const nrEdition = nr && !FREE_MODE && !privateBook
    // Compare names the edition part (F323), the Bible its translation's short name; else the edition in
    // sentence case (the owner's ruling of 9 Dec 2026, owner round 1 item 5).
    ? (nrLayout === 'compare' ? ui('sheet.layoutCompare') : undefined)
      || ((book.bookId || 'bible') === 'bible' ? nr.BIBLE_SHORT_NAMES[readerEditionKey] : undefined)
      || nr.nrHeaderEditionName(bookEditions.find(edition => edition.key === readerEditionKey) ?? null, ui) || null
    : null
  // Rule 17.3 (S7b): how the pages change, named on the book. NrLeafTurn reads the same media query and e-ink mark.
  const nrBookMotion: 'fade' | 'none' | undefined = !reducedMotion ? undefined
    : typeof document !== 'undefined' && document.documentElement.dataset.eink === 'true' ? 'none' : 'fade'
  // A page that failed to load (S7b, N-64): production's two messages tell the edition's failure from a chapter's.
  const nrFailKind: 'edition' | 'chapter' | null = nr && readerLoadError
    ? (readerLoadError.startsWith('That chapter') ? 'chapter' : 'edition') : null
  const nrFailedChapter = nrFailKind === 'chapter' ? nrFailedChapterRef.current : null
  // The edition failed before its text came: the bar still names the chapter, from the edition's chapter list.
  const [nrFailedTitle, setNrFailedTitle] = useState<{ key: string; title: string } | null>(null)
  const nrFailedTitleKey = `${book.bookId || 'bible'}:${prefs.primaryEdition}:${book.chapterNumber}`
  useEffect(() => {
    if (!nr || nrFailKind !== 'edition' || !book.chaptersProvisional) return
    let live = true
    const key = nrFailedTitleKey
    void nr.nrChapterTitle(book.bookId || 'bible', prefs.primaryEdition, book.chapterNumber)
      .then(title => { if (live && title) setNrFailedTitle({ key, title }) })
    return () => { live = false }
  }, [nr, nrFailKind, book.chaptersProvisional, nrFailedTitleKey, book.bookId, prefs.primaryEdition, book.chapterNumber])
  // S7b (F341, F342): the bar's and the pill's label for a chapter titled "I. Name" or by its name alone.
  const nrEdgeLabel = (title: string) => {
    if (!nr || !title || privateBook || (book.bookId || 'bible') === 'bible') return title
    const number = book.chapters.find(chapter => chapter.title === title)?.number ?? book.chapterNumber
    return nr.edgeChapterLabel(title, number, nr.partOf(book.sections, number)?.title)
  }
  const nrHeaderChapterTitle = nrLoadingChapter?.title
    || (nrFailedChapter ? book.chapters.find(chapter => chapter.number === nrFailedChapter.number)?.title : undefined)
    || (nrFailKind === 'edition' && book.chaptersProvisional && nrFailedTitle?.key === nrFailedTitleKey ? nrFailedTitle.title : undefined)
    || paintedChapterLabel

  // ── The new reader's opening, returning and end (newReader/opening, slice S6) ───────────────────────────────────
  // Read-outs of this reader's state and production's own conditions; the only writes are production's handlers.
  const nrOpening = nr ? newReaderOpening() : null
  const nrNoFrontBook = privateBook || FREE_MODE || TRY_DEMO
  const nrLibraryBook = !!nrOpening && !nrNoFrontBook
  // A reader who sees the text has no title page in front of it: this book has none, or its code never came. The place is
  // held back only while one is shown (nrHoldsPlace).
  const nrFrontMissing = !!nrFront && !!nr && book.paragraphs.length > 0 && !nrLibraryBook
  useEffect(() => nrFrontMissing ? onNewReaderOpening(() => { if (nrNoFrontBook || !newReaderOpening()) setNrFront(null) }) : undefined, [nrFrontMissing, nrNoFrontBook])
  const nrAtBookStart = book.chapters.length > 0 && book.chapterNumber === book.chapters[0].number
  const nrFrontShown = nrLibraryBook && nrFront?.mode === 'open'
  // Leather book (Anders, 16 Dec 2026): Scroll mode for the desktop margin reader, from the one lazy entry
  // newReader/delight/index.ts (rollers, unroll, the bar). Its sheet geometry is set from the first render (data-nr-scroll-sheet).
  const nrScrollSheet = !!nr && nrLayout === 'margin' && !isPhone && !(typeof document !== 'undefined' && document.documentElement.dataset.eink === 'true')
  const nrScrollReader = useRef({ book, cloth: nrCloth, start: nrAtBookStart, reducedMotion })
  nrScrollReader.current = { book, cloth: nrCloth, start: nrAtBookStart, reducedMotion }
  // Scroll mode's bar, quiet or not, as it tells it (null: no Scroll mode); NrHeader takes it (scrollTold).
  const [nrScrollTold, setNrScrollTold] = useState<{ quiet: boolean } | null>(null)
  // Up once the reader is first ready, Scroll mode stays up while the reader lays out more of the book (readerReady can
  // drop for a moment as chapters load on a slow machine): a remount would retell the bar and replay its state.
  const nrScrollUp = useRef(false)
  const nrScrollBook = useRef(book.bookId)
  if (nrScrollBook.current !== book.bookId) { nrScrollBook.current = book.bookId; nrScrollUp.current = false }
  if (!nrScrollSheet) nrScrollUp.current = false
  else if (readerReady) nrScrollUp.current = true
  const nrScrollOn = nrScrollSheet && nrScrollUp.current
  // The book this page has shown in another layout: Scroll reached from there is a switch, not an arrival, so it does
  // not unroll (the rollers growing over an empty table were a blank page between the two layouts).
  const nrOtherLayoutShown = useRef<string | null>(null)
  if (readerReady && nr && nrLayout !== 'margin') nrOtherLayoutShown.current = book.bookId || 'bible'
  // Fetched ahead on a desktop reader, so a later switch to Scroll draws it at once (loadDelight).
  useEffect(() => { if (nr && nrSettledNow && !isPhone) void loadDelight().catch(() => {}) }, [nr, nrSettledNow, isPhone])
  // Mounted and taken down in the commit that shows or leaves the margin reader (a layout effect, before the frame is
  // drawn): neither the bare margin surface nor the rollers over the next layout is ever seen.
  useLayoutEffect(() => {
    const root = labRootRef.current
    if (!nrScrollOn || !root) return
    const told = (event: Event) => { const d = (event as CustomEvent<{ quiet: boolean; gone?: boolean }>).detail; setNrScrollTold(d.gone ? null : { quiet: d.quiet }) }
    root.addEventListener('nr-scroll-bar', told)
    let off: (() => void) | undefined, gone = false
    const reader = () => ({ ...nrScrollReader.current, switched: nrOtherLayoutShown.current === (nrScrollReader.current.book.bookId || 'bible') })
    if (delightModule) off = delightModule.scrollMode(root, reader)
    else void loadDelight().then(d => { if (!gone) off = d.scrollMode(root, reader) }, () => {})
    return () => { gone = true; off?.(); root.removeEventListener('nr-scroll-bar', told); setNrScrollTold(null) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrScrollOn, book.bookId])
  // A biblical book's title page on the phone, a page of its own (Anders, 16 Dec 2026: never a chapter opening cut
  // mid-page): shown on arriving forward at the book's chapter 1, and on turning back from that chapter's first page.
  // Not a place: it lies over chapter 1's first page, whose place is the chapter's start; nothing here writes a place.
  const nrHalfBook = nr && showPhoneChrome && !privateBook && (book.bookId || 'bible') === 'bible' ? nr.bibleBookOf(book.sections, book.chapterNumber) : null
  const nrHalfOpens = !!nrHalfBook && nr!.opensBibleBook(nrHalfBook, book.chapterNumber)
  // Sideways Scroll already supplies this title through headBefore. A legacy cover would hide the scroll and header.
  if (nrHalfBook || nrScrollSheet || (nr && nrLayout === 'sideways')) nrHalfTitleRef.current.spread = true
  const [nrHalfPage, setNrHalfPage] = useState<number | null>(null)
  // Desktop Compare's half-titles (nrCompareCover, above).
  const nrCompareHalf = nr && nrCompareCover ? nr.bibleBookOf(book.sections, book.chapterNumber) : null
  // NrHalfTitlePage comes with editions/later (after the first page, S1 V2): until then the page is not drawn or turned to.
  const nrHalfShown = nrHalfOpens && !!nrLater && nrHalfPage === book.chapterNumber && !nrFrontShown && !nrLoadingChapter && !initialResolving
  // A biblical book's chapter 1 on the phone asks for editions/later as soon as the page is up, so its title page is there
  // to turn back to (the idle load comes a second or more later).
  useEffect(() => { if (nrHalfOpens && readerReady) void loadNewReaderLater() }, [nrHalfOpens, readerReady])
  // Turned to before editions/later is in, the title page shows the moment it arrives (never skipped for the chapter before).
  nrHalfBackRef.current = nrHalfOpens && !nrHalfShown && !nrFrontShown
    ? () => {
      if (placeRef.current.paragraphIndex > 0 || placeRef.current.wordIndex > 0) return false
      void loadNewReaderLater()
      setNrHalfPage(book.chapterNumber); return true
    } : null
  const nrHalfChapterBefore = useRef(book.chapterNumber)
  useEffect(() => {
    const before = nrHalfChapterBefore.current
    nrHalfChapterBefore.current = book.chapterNumber
    if (nrHalfOpens && book.chapterNumber > before) setNrHalfPage(book.chapterNumber)
    else if (nrHalfPage != null && nrHalfPage !== book.chapterNumber) setNrHalfPage(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.chapterNumber, nrHalfOpens])
  // Read on past the book's title page (the phone's welcome page) into a biblical book's chapter 1: its own title page first.
  const nrHalfFrontBefore = useRef(nrFrontShown)
  useEffect(() => {
    const was = nrHalfFrontBefore.current
    nrHalfFrontBefore.current = nrFrontShown
    if (was && !nrFrontShown && nrHalfOpens && placeRef.current.paragraphIndex === 0 && placeRef.current.wordIndex === 0) setNrHalfPage(book.chapterNumber)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrFrontShown])
  const nrHalfForward = () => setNrHalfPage(null)
  // Biblical half-titles keep the phone header and omit the progress line.
  useEffect(() => {
    const root = labRootRef.current
    if (!root) return
    if (nrHalfShown) root.setAttribute('data-nr-half', '1'); else root.removeAttribute('data-nr-half')
  }, [nrHalfShown])
  // While the title page shows, nrHalfBackRef is null, so this back turn goes on to the chapter before.
  const nrHalfBack = () => { setNrHalfPage(null); goPrev() }
  const nrLiveHeaderChapter = !nr ? '' : nrFrontShown ? ui('nr.title.introduction')
    : (pastedSections || ownPdf) && nrAtBookStart && book.chapterTitle === nrBookTitle ? ui('top.contents')
    : nr.localizedUnit(nr.headerChapterLabel(nrBibleLabel(nrEdgeLabel(nrHeaderChapterTitle || (initialResolving && !nrFinding ? '' : book.chapterTitle)))), uiLang).replace(/(\p{L})'(\p{L})/gu, '$1\u2019$2')
  const heldChrome = nrHeldChrome ?? (nrPhoneChapterWait ? nrShownChromeRef.current : null)
  const nrHeaderChapter = heldChrome ? heldChrome.chapter : nrLiveHeaderChapter
  const nrFootNumbers = heldChrome ? heldChrome.foot as typeof nrLiveFootNumbers : nrLiveFootNumbers
  nrShownChromeRef.current = nr ? { chapter: nrHeaderChapter, foot: nrFootNumbers } : null
  const nrFrontLand = nrLibraryBook && nrFront?.mode === 'land'
  // The front matter's surface: one page at a time on the phone and one pane; the two-page spread; and in the margin
  // reader and Compare (and e-ink there) the reader's own layout, the title page's sheet over the next page's, scrolling
  // under the reader's bar (owner ruling 10 Dec 2026 on item 11: "the margin reader should open the margin reader not
  // the two page spread - and show it as two 'pages'", two pages one under the other).
  const nrFrontSurface: 'spread' | 'page' | 'sheet' = showPhoneChrome || (!(continuousReader && marginRoom === 'tablet-portrait') && typeof window !== 'undefined' && window.innerWidth < 900) ? 'page'
    : nrLayout === 'spread' ? 'spread' : 'sheet'
  // The title page, the landing and chapter 1's first page are full screen: no top bar, no foot (rule 15.2; N-48). The
  // margin reader's and Compare's front matter keeps the reader's bar.
  // On the spread the landing's left page is the title page (no cover; owner ruling 9 Dec 2026, item 11). The margin
  // reader and Compare have no left page to land on: their first opening lands on the front matter's sheets (`first`).
  const nrLandingLeaf = nrFrontLand && nrFrontSurface === 'spread' && nrLayout === 'spread'
  const nrTitleInFront = nrFrontSurface === 'page' || nrLayout !== 'spread'
  // Book mode's opening on the desktop's leather book (Anders, 16 Dec 2026; newReader/delight/readerOpening.ts, ported
  // from the design's `S.open`): the closed book on the table, the board swings open and the book glides to the centre,
  // onto the marbled endpaper | the title page (the title page on the RIGHT); turning the page turns the flyleaf onto a
  // blank page | page 1; paging back from page 1 turns it back over the endpaper. Desktop plate only (the board, the
  // endpaper and the flyleaf are cut from it), a tablet held sideways included (25 Dec 2026); e-ink keeps the landing.
  const nrDelightBook = !!nr && desktopSpread && nrFrontSurface === 'spread' && !showPhoneChrome
    && !!window.matchMedia?.(nr.LEATHER_QUERY).matches && document.documentElement.dataset.eink !== 'true'
  const nrDelight = nrDelightBook && nrLandingLeaf
  // The page facing the book's first chapter is the back of the title leaf there: the same page however it is reached,
  // the engraving in every book. A later part still opens facing its title.
  const nrFacesPartTitle = nrOpensPart && !(nrDelightBook && book.chapterNumber === book.chapters[0]?.number)
  // Book mode's opening lands with the top bar quiet (the design's S.open: the bar at QUIET from the start), the book where
  // it reads: no jump when the bar would come back on the first turn.
  const nrBarHidden = (nrFrontShown && nrFrontSurface !== 'sheet') || (nrFrontLand && !nrDelight)
  useEffect(() => {
    // The phone and one pane land on the title page too (owner ruling 10 Dec 2026: "Phone opening is missing the pages
    // where you select edition, people and ideas etc"): the reader pages forward through the front matter into chapter 1.
    if (nrFront?.mode === 'land' && nrFront.fresh && (nrFrontSurface === 'sheet' || nrFrontSurface === 'page')) setNrFront({ mode: 'open', startAtEnd: false, first: true })
  }, [nrFront, nrFrontSurface])
  useEffect(() => {
    // The top bar returns on the first turn inside chapter 1, or on any move away from its first page.
    // Text that scrolls has no page to turn: there it returns with chapter 1 itself (a phone held sideways had no bar).
    if (nrFront?.mode === 'land' && (!nrAtBookStart || readingPageIndex !== 0 || (continuousReader && !nrFront.fresh))) setNrFront(null)
  }, [nrFront, nrAtBookStart, readingPageIndex, continuousReader])
  // The book opening (newReader/opening/openingRun.ts, drawn before the app ran) swings onto the landing once it is laid
  // out: chapter 1's first page, the title page beside it on the spread, the book's finest drawings settled. When the
  // landing goes first (a later place, not a first opening after all), the opening leaves instead.
  const [nrLandingLeafReady, setNrLandingLeafReady] = useState(false)
  const onNrLandingLeafReady = useCallback(() => setNrLandingLeafReady(true), [])
  const [nrFrontLaidOut, setNrFrontLaidOut] = useState(false)
  const onNrFrontLayout = useCallback(() => setNrFrontLaidOut(true), [])
  const nrFirstFront = nrFrontShown && nrFront?.mode === 'open' && nrFront.first === true
  const nrLandingReady = nrSettledNow && (nrFirstFront ? nrFrontLaidOut
    : nrFrontLand && nrFront?.mode === 'land' && nrFront.fresh && nrPageLaidOut && nrAtBookStart && readingPageIndex === 0 && (!nrLandingLeaf || nrLandingLeafReady))
  useEffect(() => {
    // Book mode: the library's picture goes once the reader's closed book is drawn where the flight left it.
    if (nrLandingReady && nrOpening && !nrDelight) nrOpening.openingReady(nrFirstFront ? nrFrontSurface : nrLandingLeaf ? 'spread' : 'page')
  }, [nrLandingReady, nrOpening, nrFirstFront, nrFrontSurface, nrLandingLeaf, nrDelight])
  // The same book condition as the landing itself (`nrLibraryBook`): a book with no landing (a private book, free mode)
  // must have its opening leave at once rather than wait for a "ready" that never comes (its 6 s give-up; triage 11 Dec
  // 2026, bug 14).
  const nrOpeningLands = nrFrontLand || nrFirstFront
  // Book mode (leather book, 16 Dec 2026): the opening's state machine is a lazy chunk (newReader/opening/flyTrigger.ts,
  // delight/flyController.ts), which reads the reader's state from the root's attributes after each render.
  useEffect(() => { nrOpening?.fly(nrDelight, () => setNrFront({ mode: 'land', fresh: false }), () => turnPage(1)) })
  useEffect(() => {
    if (nrOpening && !nrOpeningLands) nrOpening.openingAbort()
  }, [nrOpening, nrOpeningLands])
  const nrFrontEditions = useMemo(() => !nrOpening || !nr ? [] : offeredEditions
    .map(edition => ({ key: edition.key, name: nr.BIBLE_SHORT_NAMES[edition.key] ?? nr.nrEditionLabel(edition, ui), dots: nrOpening.difficultyFilled(editionDifficulty(book.bookId || 'bible', edition)) })),
  [nrOpening, nr, offeredEditions, ui, book.bookId])
  // The title page stays in place under all three aids, including the scroll reader's front sheets.
  const nrTitleAids = !isOnline || !(nrFrontShown || nrLandingLeaf) ? null : {
    primer: bookPrimer,
    onPrimer: () => openBookAction('primer'),
    onCharacters: CHARACTER_GALLERY_OFFERED && bookHasCharacters(getLibraryMeta(book.bookId || 'bible')) ? () => openBookAction('characters') : undefined,
    onSummary: () => nrOpenBookCard('summary'),
  }
  // Only this title's current visit can have an uncommitted pair. The bar's chooser is unchanged.
  const [nrTitlePair, setNrTitlePair] = useState<typeof nrFront>(null)
  const nrTitleCanPair = nrFrontSurface === 'spread' && nrFrontEditions.length === 2 && nrComparePartnerKeys.length === 1
  const nrTitleBoth = nrTitleCanPair && !!nrTitlePair && nrTitlePair === nrFront && (nrFrontShown || nrLandingLeaf)
  nrReadTitlePair.current = nrTitleBoth ? () => nrOpenCompare(nrComparePartnerKeys[0]) : null
  const nrFinishFront = useCallback(() => {
    if (nrReadTitlePair.current) nrReadTitlePair.current()
    else setNrFront(nrFrontSurface === 'sheet' || (nrFront?.mode === 'open' && nrFront.revisit) ? null : { mode: 'land', fresh: false })
  }, [nrFrontSurface, nrFront])
  const nrSheetSwipe = nrLibraryBook && nrFrontSurface === 'sheet' && !nrOpeningBusy && !commandOverlay
    && !keyboardPageTurnsBlocked && !nrEditionOpen && !desktopAskOpen && !callOpen && readerReady
    ? nrFrontShown ? 'title' : continuousReader && nrAtBookStart ? 'chapter' : null
    : null
  useEffect(() => {
    const root = labRootRef.current
    if (!root || !nrOpening || !nrSheetSwipe) return
    return nrOpening.watchSheetSwipe(root, nrSheetSwipe, nrSheetSwipe === 'title'
      ? nrFinishFront : () => setNrFront({ mode: 'open', startAtEnd: true }))
  }, [nrOpening, nrSheetSwipe, nrFinishFront, book.bookId])
  const nrTitleChoices = {
    both: nrTitleBoth,
    aidOpen: nrTitleAidOpen,
    onSideBySide: nrLayout === 'spread' && nrComparePartnerKeys.length
      ? nrTitleCanPair ? () => setNrTitlePair(nrFront) : nrSideBySide : undefined,
    onChoose: (key: string) => {
      setNrTitlePair(null)
      if (key !== prefs.primaryEdition) updatePrefs({ ...prefs, primaryEdition: key, compareOpen: prefs.compareOpen && prefs.compareEdition !== key })
    },
  }
  const nrSignInHref = () => labSignInHref('create', labCurrentPath(), 'save_place')
  const nrTitleNotice: import('./newReader/opening').NrNotice | null = !nrOpening ? null : !isOnline ? {
    kind: 'offline', statement: [ui('nr.title.offline')],
    action: { template: ui('nr.title.downloadedBooks'), onAct: () => { setNrFront(null); openBookSwitcher() } },
  } : savePlaceOn ? {
    kind: 'account', statement: [ui('nr.title.accountLine')],
    action: { template: ui('nr.title.createOne'), href: nrSignInHref() },
  } : null
  // The End's way out (NrEndPage libraryIsDestination): free mode leaves for its own home, never the library.
  const nrLeave = () => {
    if (FREE_MODE) { notePlace('hide'); pageLocation().assign(FREE_MODE_HOME); return }
    handleSuperMenuSelect('library')
  }
  // Back from chapter 1's first page (the landing): the front matter from its start, the introduction's first spread (on
  // the phone the title page), read on into the landing again (owner ruling 9 Dec 2026, item 11). On past the last
  // page: The End.
  nrTurnBackRef.current = nrLibraryBook && !continuousReader && nrAtBookStart && !nrFrontShown && nrDelightBook && readingPageIndex === 0
    // Book mode: back from page 1 turns the flyleaf back over the endpaper, onto the title page.
    ? () => !!nrOpening?.flyBack()
    : nrLibraryBook && nrLayout === 'compare' && nrAtBookStart && !nrFrontShown && !nrFront && book3dOn()
    // The 3D book in Compare has the same title page: turned back to like any leaf, the pair still chosen on it.
    ? () => {
      const title = { mode: 'land', fresh: false } as const
      const change = () => flushSync(() => { chooseSharedDesktopLayoutRef.current('two-page'); setNrFront(title); setNrTitlePair(title) })
      const turn = (window as { nrTurnToEnd?: (forward: boolean, change: () => void) => void }).nrTurnToEnd
      if (turn) turn(false, change); else change()
      return true
    }
    : nrLibraryBook && !continuousReader && nrAtBookStart && !nrFrontShown
    ? () => { setNrFront({ mode: 'open', startAtEnd: false }); return true } : null
  // The End is turned to and back from like any other leaf of the 3D book (newReader/book3d); elsewhere it only changes.
  const nrTurnEnd = (on: boolean) => {
    const turn = book3dOn() && nrEndRightReady ? (window as { nrTurnToEnd?: (forward: boolean, change: () => void) => void }).nrTurnToEnd : undefined
    if (turn) turn(on, () => flushSync(() => setNrEndOpen(on))); else setNrEndOpen(on)
  }
  nrTurnEndRef.current = nrTurnEnd
  nrEndBackRef.current = nrEndOpen && nrClosingSpread && book3dOn() ? () => nrTurnEnd(false) : null
  nrTurnPastEndRef.current = nr && !continuousReader && nrLastChapter && !nrEndOpen && (showPhoneChrome || nrEndRightReady)
    ? () => { if (!nrEndBeside) nrTurnEnd(true); return true } : null
  // The End leaves with the last page: another chapter, the margin reader, or (on the spread) a turn back off it.
  useEffect(() => {
    if (nrEndOpen && (!nrLastChapter || continuousReader || (desktopSpread && !showPhoneChrome && !nrEndRightReady))) setNrEndOpen(false)
  }, [nrEndOpen, nrLastChapter, continuousReader, desktopSpread, showPhoneChrome, nrEndRightReady])
  useEffect(() => {
    if (!nrEndOpen) return
    // The reader can return from the closed cover without leaving the final passage.
    // The End takes the keys while it is in front: back returns to the last page, nothing turns on past it.
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (document.querySelector('dialog.nr-finished')) return
      // The final chapter's note editor sits above The End. Every typed
      // character, including spaces, j and k, belongs to that field.
      if (event.target instanceof HTMLElement && (event.target.isContentEditable
        || event.target.closest('input, textarea, select, [role="textbox"]'))) return
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.closest('button')) return
      if (event.key === 'ArrowLeft' || event.key === 'PageUp' || event.key === 'k') { event.preventDefault(); event.stopImmediatePropagation(); nrTurnEndRef.current(false) }
      else if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ' || event.key === 'j') { event.preventDefault(); event.stopImmediatePropagation() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [nrEndOpen])
  useBackCloses(nrEndOpen, () => setNrEndOpen(false))
  const nrEndShown = !!nrOpening && (nrEndOnRight || (nrEndOpen && nrLastChapter && !continuousReader))
  // The margin reader: The End is its own sheet after the last chapter's (N-54).
  const nrEndSheetChapter = nrOpening && continuousReader && !book.chaptersProvisional && book.chapters.length ? book.chapters[book.chapters.length - 1].number : null
  // The End's figures are read by the page itself when it shows (DATA.md § 5): recomputed each time, never stored.
  const nrSubtitle = nrDanishTitle ? null : nrOpening?.displaySubtitle(privateBook ? null : book.bookId) ?? null
  const nrFullTitle = nrSubtitle ? `${nrBookTitle}; ${nrSubtitle}` : nrBookTitle
  // Only derive an account-scoped list after a deliberate close. Never copy
  // a reading position into the completion view or save a recommendation.
  const nrFinish = (number: number) => ({
    cover: (id: string) => currentSwitcherCover(id, id === book.bookId ? userBook : null).coverSrc,
    chats: () => signedIn && (!authUser || ask.historyStatus === 'loading') ? [] : ask.conversations,
    chapterTitle: (number: number) => book.chapters.find(chapter => chapter.number === number)?.title ?? '',
    marks: signedIn && !authUser ? [] : highlightsApi.allHighlights,
    canRecommend: !FREE_MODE && !privateBook && (!signedIn || !!authUser),
    shelf: () => readShelfChoices(authUser?.id ?? null),
    opened: () => {
      const covered = quickBookCompletedIds(localStorage)
      const viewer = authUser?.id ?? null
      const positions = quickBookPositions(accountLabPositionRecord(readLabPositionLocal(), null, viewer),
        quickCatalogueFallback(book), key => localStorage.getItem(key))
      for (const place of Object.values(positions.books)) covered.add(place.bookId)
      for (const session of Object.values(readDeviceReadingMemory().sessions)) {
        if (session.owner === viewer) covered.add(session.anchor.bookId)
      }
      return covered
    },
    onNote: (box: DOMRect) => openChapterNoteRef.current(number, box),
    note: highlightsApi.chapterNotes.find(note => note.chapterNumber === number)?.note ?? '',
    onSaveNote: book3dOn() ? (note: string, more: boolean) => highlightsApi.setChapterNote(number, note, { undoable: !more }) : undefined,
    onReview: () => handleSuperMenuSelect('notebook'),
    onRead: (id: string) => {
      // Use the ordinary library handoff. Do not write a position or manufacture a place for a suggestion.
      if (FREE_MODE || privateBook || (signedIn && !authUser)) return false
      try {
        if (!modernReturnHandoff(id)) return false
        const params = new URLSearchParams(readerPreviewSearch(window.location.search))
        params.set('book', id)
        if (newReaderCarried(true)) params.set('newReader', '1')
        const destination = `/reader?${params}`
        // A library handoff can leave /reader unqualified. Once the suggested
        // book becomes the latest, Back must still reopen the book just read.
        const from = new URL(window.location.href)
        from.searchParams.set('book', book.bookId || 'bible')
        window.history.replaceState(window.history.state, '', from.href)
        pageLocation().assign(sharedReader ? sharedReaderDestination(destination) : destination)
        return true
      } catch {
        return false
      }
    },
  })
  const nrEndPage = nrEndShown && nrOpening ? <nrOpening.NrEndPage
    surface={showPhoneChrome ? 'page' : 'spread'} finish={nrFinish(book.chapterNumber)}
    fullTitle={nrFullTitle}
    source={{ bookId: book.bookId || 'bible', privateBook, chapters: book.chapters.length, signedIn, owner: signedIn ? (authUser?.id ?? null) : null,
      token: signedIn && authUser && auth.session?.user.id === authUser.id ? auth.session.access_token : null }}
    onSummary={() => nrOpenBookCard('summary')}
    share={finishedCard ? { title: nrBookTitle, busy: finishedCard.busy, onShare: finishedCard.onShare } : null}
    onLibrary={nrLeave} libraryIsDestination={!FREE_MODE} /> : null

  // While the narration's ribbon stands at the book's end it is the end (F237, S5); The End's sheet follows once it is down.
  nrEndExtraRef.current = chapterNumber => <>{nr && book3dOn() && !showPhoneChrome && continuousReader && chapterNumber != null && nrFolioWeights.length > 0
    && <nr.NrScrollPages chapters={nrFolioWeights} chapter={chapterNumber} {...nrScrollPagesOf(chapterNumber)} />}{nrEndSheetChapter != null && chapterNumber === nrEndSheetChapter && nrOpening && !nrRibbonUpRef.current ? <nrOpening.NrEndPage
    surface="sheet" finish={nrFinish(nrEndSheetChapter)} fullTitle={nrFullTitle}
    source={{ bookId: book.bookId || 'bible', privateBook, chapters: book.chapters.length, signedIn, owner: signedIn ? (authUser?.id ?? null) : null,
      token: signedIn && authUser && auth.session?.user.id === authUser.id ? auth.session.access_token : null }}
    onSummary={() => nrOpenBookCard('summary')}
    share={finishedCard ? { title: nrBookTitle, busy: finishedCard.busy, onShare: finishedCard.onShare } : null}
    onLibrary={nrLeave} libraryIsDestination={!FREE_MODE} /> : null}</>

  // The one quiet line under the book (rule 15.8, 12.2; R-146–R-154; N-51–N-53). Each line's own condition is
  // production's (the buttons it replaces below); R-154 picks one.
  const nrPhone = showPhoneChrome
  const nrPlaceName = (label: string): string => {
    const rest = label.replace(/^Continue from\s+/, '')
    const numbered = /^chapter\s+(\S+)$/i.exec(rest)
    return numbered ? ui('nr.place.chapter', { n: numbered[1] }) : rest
  }
  const nrContinueAction = (name: string, onAct: () => void) => ({ template: ui('nr.place.continueFrom', { place: '{place}' }), vars: { place: name }, onAct })
  // Production's condition for "Continue from chapter N" less its pane test: the new reader's foot line stands beside
  // the margin reader's ask pane, which production's floating button would have covered.
  const nrFurtherShown = !!furtherPlace && !initialResolving && !readerLoadError && !contentsTarget && !tocOpen && !notebookCard
    && !mobileCompareActive && !listen.playing && furtherPlace.libraryBookId === (book.bookId || 'bible')
    && furtherPlace.fromChapter === book.chapterNumber && book.chapters.some(chapter => chapter.number === furtherPlace.place.sequentialChapter)
  // Shown once the account's chapter is laid out on screen, so the line never stands over a page still arriving.
  const nrLateShown = !!nrLate && !initialResolving && !readerLoadError && nrLate.toChapter === book.chapterNumber && nrPageLaidOut
    && book.chapters.some(chapter => chapter.number === nrLate.chapterNumber)
  const nrRecentShown = !!recentChapterReturn && !initialResolving && !contentsTarget && !phoneAsk && !desktopAskOpen
    && !mobileCompareActive && !listen.playing && readingPageIndex === 0
    && recentChapterReturn.libraryBookId === (book.bookId || 'bible')
    && recentChapterReturn.sequentialChapter === book.chapterNumber
    && recentChapterReturn.paragraphIndex < book.paragraphs.length
    && (!recentChapterReturn.primaryEditionKey || recentChapterReturn.primaryEditionKey === prefs.primaryEdition)
  const nrNotebookShown = !!notebookReturn && notebookReturn.bookId === (book.bookId || 'bible') && notebookReturn.editionKey === prefs.primaryEdition
    && !initialResolving && !contentsTarget && !tocOpen && !phoneAsk && !desktopAskOpen && !notebookCard
  type NrNoticeT = import('./newReader/opening').NrNotice & { id: string }
  const nrNotice: NrNoticeT | null = !nrOpening || nrBarHidden || nrEndShown ? null : nrOpening.pickNotice<NrNoticeT>([
    nrFindingShown && { id: 'finding', kind: 'finding-place', statement: [ui('nr.place.finding')] },
    checkoutCancelled && { id: 'checkout-cancelled', kind: 'checkout-cancelled', statement: [CARDS_COPY.checkoutCancelled] },
    nrLateShown && nrLate && (() => {
      const name = nrPlaceName(furtherPlaceLabel({ place: { bookId: book.bookId || 'bible', headerBook: book.bookTitle, chapterNumber: nrLate.chapterNumber, sequentialChapter: nrLate.chapterNumber } as unknown as LabBookPlace,
        libraryBookId: (book.bookId || 'bible') === 'bible' ? 'bible' : book.bookId!, fromChapter: nrLate.toChapter },
        book.chapters.find(chapter => chapter.number === nrLate.chapterNumber)?.title))
      const back = () => { const late = nrLate; setNrLate(null); openContentsPassage({ chapterNumber: late.chapterNumber, paragraphIndex: late.paragraphIndex, wordIndex: late.wordIndex }) }
      return { id: `late:${nrLate.toChapter}`, kind: 'late-place' as const, statement: [ui('nr.place.moved')],
        action: nrPhone ? { template: name.charAt(0).toUpperCase() + name.slice(1), onAct: back } : nrContinueAction(name, back) }
    })(),
    nrFurtherShown && furtherPlace && (() => {
      const name = nrPlaceName(furtherPlaceLabel(furtherPlace, book.chapters.find(chapter => chapter.number === furtherPlace.place.sequentialChapter)?.title))
      const go = () => {
        const target = furtherPlaceTarget(furtherPlace, prefs.primaryEdition, key => book.editions?.find(edition => edition.key === key)?.aligned === true)
        setFurtherPlace(null)
        openContentsPassage(target)
      }
      return { id: `further:${furtherPlace.fromChapter}`, kind: 'further-place' as const, statement: nrPhone ? [] : [ui('nr.place.further')], action: nrContinueAction(name, go) }
    })(),
    ownElsewhereShown && !notebookCard && !mobileCompareActive && { id: 'own-book', kind: 'own-book' as const, statement: [ui('nr.place.ownElsewhere')],
      action: { template: ui('nr.place.continueOwn'), onAct: openOwnElsewhere } },
    nrRecentShown && recentChapterReturn && { id: `recent:${book.chapterNumber}`, kind: 'last-position', statement: [],
      action: { template: ui('nr.place.lastPosition'), onAct: () => openContentsPassage({ chapterNumber: book.chapterNumber, paragraphIndex: recentChapterReturn.paragraphIndex, wordIndex: recentChapterReturn.wordIndex }) } },
    nrNotebookShown && notebookReturn && { id: `notebook:${notebookReturn.chapterNumber}:${notebookReturn.paragraphIndex}`, kind: 'back-to-reading', statement: [],
      action: { template: ui('nr.place.backToReading'), onAct: () => { setNotebookFlash(null); openContentsPassage(notebookReturn); setNotebookReturn(null) } } },
    showWelcomeBack && !book.chaptersProvisional && { id: 'welcome', kind: 'welcome-back',
      statement: nrPhone ? [ui('nr.place.welcomeBack')] : [ui('nr.place.welcomeBack'), ui('nr.place.whereYouLeft')],
      action: { template: ui('nr.place.createAccount'), href: nrSignInHref() } },
  ])
  // R-151: a line belongs to the page it appeared on; a turn, or a new chapter, withdraws it. In the margin reader,
  // where scrolling has no pages, a new chapter does (production's rule for "Continue from chapter N").
  const nrPageKey = `${book.bookId || 'bible'}:${book.chapterNumber}:${continuousReader ? '' : readingPageIndex}`
  // Only the reader's own move counts (interactionCountRef): the page settling on its restored place does not.
  const nrNoticeSeenRef = useRef<{ id: string; key: string; interactions: number } | null>(null)
  useEffect(() => {
    if (!nrNotice || nrNotice.kind === 'finding-place') return
    const seen = nrNoticeSeenRef.current
    if (!seen || seen.id !== nrNotice.id) {
      nrNoticeSeenRef.current = { id: nrNotice.id, key: nrPageKey, interactions: interactionCountRef.current }
      if (nrNotice.kind === 'welcome-back') markWelcomeBackSeen()
      return
    }
    if (seen.key === nrPageKey) return
    // The margin reader keeps production's own end for each line (a line belongs to its chapter): scrolling there is
    // reading on through one long page, and the line stays at the foot until it is used or the chapter is left.
    if (continuousReader || interactionCountRef.current === seen.interactions) { seen.key = nrPageKey; return }
    if (nrNotice.kind === 'checkout-cancelled') setCheckoutCancelled(false)
    else if (nrNotice.kind === 'late-place') setNrLate(null)
    else if (nrNotice.kind === 'further-place') setFurtherPlace(null)
    else if (nrNotice.kind === 'own-book') setOwnElsewhere(null)
    else if (nrNotice.kind === 'welcome-back') closeWelcomeBack()
    else if (nrNotice.kind === 'back-to-reading') setNotebookReturn(null)
  })
  const nrNoticeLine = nrNotice && nrOpening ? <nrOpening.NrQuietLine notice={nrNotice} /> : null
  // ── The new reader's audio (newReader/audio, slice S5): the cloth ribbon in place of the dock and the phone bar ──────
  // It shows under production's conditions (desktopAudioBarActive, audioBarActive), and while it has a line to say:
  // a narration failure, no audio, the guest's five minutes, the end of the book (N-41, N-46, N-47). Null with the switch off.
  const nrNarrationError = listen.narration.status === 'error' && listen.narration.reason !== 'unauthenticated' && listen.narration.reason !== 'own_book_premium'
  const nrRibbonLine = nrNarrationError || audioUnavailableNotice || nrTrialLine || nrBookEnded
  // Paused, or stopped by a failure, the trail and the spoken word stay on the page (F220, F222, F224; N-47).
  // A failure clears production's follow (finishPlayback); the new reader keeps the trail to the last word heard, with no
  // word washed, while the ribbon says what went wrong (N-47). While the narration still loads nothing is spoken yet (F219).
  const nrLastFollowRef = useRef(listen.follow)
  if (listen.follow.kind !== 'none') nrLastFollowRef.current = listen.follow
  useEffect(() => { nrLastFollowRef.current = { kind: 'none' } }, [book.bookId, book.chapterNumber])
  const nrHeardFollow = nrLastFollowRef.current
  const nrFollow: typeof listen.follow = !nr ? listen.follow
    : listen.pending ? { kind: 'none' }
    // Resting between chapters, or at the end of the book: the whole chapter is in the trail and no word is washed (F235, F247).
    : listen.resting || nrBookEnded ? { kind: 'word', paragraphIndex: readerParagraphs.length, wordIndex: 0 }
    : nrNarrationError && nrHeardFollow.kind === 'word' ? { kind: 'word', paragraphIndex: nrHeardFollow.paragraphIndex, wordIndex: nrHeardFollow.wordIndex }
    : listen.follow
  const nrPausedPaint = !!nr && !listen.playing && !listen.pending && (pausedTransportVisible || nrNarrationError) && nrFollow.kind !== 'none'
  const nrRibbonUp = !!nr && !frontispieceVisible && (showPhoneChrome
    ? audioBarActive || (phoneBarPossible && !phoneAsk && nrRibbonLine)
    : desktopAudioBarActive || nrRibbonLine)
  nrRibbonUpRef.current = nrRibbonUp
  // Talk is the narration ribbon (owner ruling 11 Dec 2026, option A, "Yes A", refined: same frame, size, place and
  // motion in every layout, phone included): while Talk runs the ribbon holds Talk's row, the foot line steps aside as
  // for narration, and narration's row comes back when Talk ends (production's hand-over: paused, then resumed).
  const nrTalkUp = !!nrChat && !!nr && !frontispieceVisible && (showPhoneChrome ? marginPhone && (callOpen || nrTalkTrial) : (desktopVoiceOpen || nrTalkTrial))
  // Where the ribbon lies: along the book's foot on the spread, under the sheet in the margin reader (measurements.md § 2).
  const [nrBookBox, setNrBookBox] = useState<{ left: number; width: number; bottom: number } | null>(null)
  const [nrSheetBox, setNrSheetBox] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    if (!nrRibbonUp && !nrTalkUp) return
    const measure = () => {
      const bookBox = document.querySelector('[data-testid="nr-book"]')?.getBoundingClientRect()
      setNrBookBox(prev => !bookBox ? null : prev && prev.left === bookBox.left && prev.width === bookBox.width && prev.bottom === bookBox.bottom ? prev
        : { left: bookBox.left, width: bookBox.width, bottom: bookBox.bottom })
      const sheetBox = document.querySelector('[data-testid="nr-sheet"]')?.getBoundingClientRect()
      setNrSheetBox(prev => !sheetBox ? null : prev && prev.left === sheetBox.left && prev.width === sheetBox.width ? prev : { left: sheetBox.left, width: sheetBox.width })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  const nrStopNarration = () => {
    // ■ (rule 13.4, N-43): stops narration and closes the ribbon, through the handlers behind production's Pause and its dismiss.
    if (listen.playing || listen.isPending()) handleHeaderListen()
    if (nrNarrationError) listen.dismissNarration()
    setAudioUnavailableNotice(false)
    setNrTrialLine(false)
    setNrBookEnded(false)
    setPausedTransportVisible(false)
    setSpeedPopoverOpen(false)
  }
  // "replay" and the header ▶ at the end of the book: the last chapter again from its first word (N-46).
  const nrReplay = () => { setNrBookEnded(false); startHearing({ force: true, at: { paragraphIndex: 0, wordIndex: 0 } }) }
  const nrVoiceDirection = (): 'up' | 'down' => {
    const word = typeof document !== 'undefined' ? document.querySelector('[data-testid="nr-audio-word"]') : null
    if (word) return word.getBoundingClientRect().top < window.innerHeight / 2 ? 'up' : 'down'
    const follow = listen.follow
    if (follow.kind === 'none') return 'down'
    if (continuousReader) return follow.paragraphIndex < continuousVisibleRef.current.paragraphIndex ? 'up' : 'down'
    return pageIndexForPlace(readingPages, follow.paragraphIndex, follow.kind === 'word' ? follow.wordIndex : 0) < readingPageIndex ? 'up' : 'down'
  }
  const nrRibbonMessage = ((): import('./newReader/audio').NrRibbonMessage | null => {
    if (!nr) return null
    if (nrBookEnded) return { kind: 'the-end', text: `${ui('nr.ribbon.theEnd')} · ${nrBookTitle}`, actions: [
      { kind: 'replay', label: ui('nr.ribbon.replay'), onPress: nrReplay },
      { kind: 'library', label: ui('nr.ribbon.backToLibrary'), onPress: () => handleSuperMenuSelect('library') },
    ] }
    if (nrTrialLine) return { kind: 'trial', text: ui('nr.ribbon.trialUsed'), actions: [
      { kind: 'account', label: ui('nr.ribbon.createAccount'), onPress: () => setAccountPrompt({ action: 'audio' }) },
    ] }
    // Offline, whatever stopped the voice: it needs a connection (N-47, F270).
    if (!isOnline && (nrNarrationError || audioUnavailableNotice)) return { kind: 'offline', text: ui('nr.ribbon.needsConnection'), actions: [{ kind: 'downloads', label: ui('nr.ribbon.downloadedChapters'), onPress: () => { setReaderControlsVisible(true); setTocOpen(true) } }] }
    const nrEditionWithoutAudio = (): import('./newReader/audio').NrRibbonMessage => {
      const original = bookEditions.find(edition => edition.hasAudio && edition.key !== prefs.primaryEdition)
      return { kind: 'unavailable', text: ui('nr.ribbon.noEditionAudio'), actions: original ? [{ kind: 'original', label: ui('nr.ribbon.listenOriginal'), onPress: () => {
        setAudioUnavailableNotice(false)
        listen.dismissNarration()
        // Production's edition switch, which keeps the place, then Play once the original's text has arrived (N-47).
        nrPlayAfterSwitchRef.current = { edition: original.key, paragraphs: book.paragraphs }
        sheetPrefs(labPrefsForMainEdition(prefs, original.key, book.bookId || 'bible', bookEditions, getBook(book.bookId || 'bible')?.year))
      } }] : undefined }
    }
    if (nrNarrationError) {
      const reason = listen.narration.status === 'error' ? listen.narration.reason : undefined
      // The narration has none for this passage (F266, F267): in the original, the chapter has no audio yet; in any other
      // edition, the edition has none, and the original is one link away.
      if (reason === 'unavailable') return /^original/.test(prefs.primaryEdition) ? { kind: 'unavailable', text: ui('nr.ribbon.noChapterAudio') } : nrEditionWithoutAudio()
      if (reason === 'budget_exhausted') return { kind: 'error', text: ui('nr.ribbon.dailyLimit'), name: ui('nr.ribbon.dailyLimitName') }
      if (reason === 'text_mismatch') return { kind: 'error', text: ui('nr.ribbon.passageChanged'), actions: [{ kind: 'reload', label: ui('nr.ribbon.reloadToPlay'), onPress: () => { notePlace('hide'); pageLocation().reload() } }] }
      if (reason === 'stalled') return { kind: 'error', text: ui('nr.ribbon.stoppedLoading'), actions: [{ kind: 'retry', label: ui('card.retry'), onPress: listen.retryNarration }] }
      if (reason === 'own_book_limit' || reason === 'own_book_unavailable') return { kind: 'error', text: listen.narration.status === 'error' ? listen.narration.message : '' }
      return { kind: 'error', text: ui('nr.ribbon.couldNotStart'), actions: [{ kind: 'retry', label: ui('card.retry'), onPress: listen.retryNarration }] }
    }
    if (audioUnavailableNotice) {
      if (audioHeld && !isAudioHeld(book.bookId || 'bible', audioEditionKey)) return { kind: 'unavailable', text: ui('nr.ribbon.noChapterAudio') }
      // The narration service could not be reached (its voices request failed): the edition is not without audio, the
      // start failed. Say so and offer Retry, never "No audio for this edition yet" (desktop audit 16 Dec 2026, item 4).
      if (narrationUnreachable && streamedNarrationEdition) return { kind: 'error', text: ui('nr.ribbon.couldNotStart'), actions: [{ kind: 'retry', label: ui('card.retry'), onPress: retryNarrationInfo }] }
      return nrEditionWithoutAudio()
    }
    return null
  })()
  // "listen to the original" (N-47): Play once the switched edition's text is the page's.
  useEffect(() => {
    const pending = nrPlayAfterSwitchRef.current
    if (!pending || prefs.primaryEdition !== pending.edition || book.paragraphs === pending.paragraphs) return
    nrPlayAfterSwitchRef.current = null
    const timer = window.setTimeout(() => startHearingRef.current(), 0)
    return () => window.clearTimeout(timer)
  }, [prefs.primaryEdition, book.paragraphs])
  // A line with no link leaves after 6 s or on the next tap on the page (N-47, designer default).
  const nrLineLeaves = !!nrRibbonMessage && !nrRibbonMessage.actions?.length && (nrRibbonMessage.kind === 'error' || nrRibbonMessage.kind === 'unavailable')
  const nrLeaveLineRef = useRef<() => void>(() => {})
  nrLeaveLineRef.current = () => {
    if (nrNarrationError) listen.dismissNarration()
    setAudioUnavailableNotice(false)
  }
  useEffect(() => {
    if (!nrLineLeaves) return
    const timer = window.setTimeout(() => nrLeaveLineRef.current(), NR_LINE_LEAVES_MS)
    const tap = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('[data-testid="nr-ribbon"], [data-testid="nr-header"]')) return
      nrLeaveLineRef.current()
    }
    document.addEventListener('pointerdown', tap, true)
    return () => { window.clearTimeout(timer); document.removeEventListener('pointerdown', tap, true) }
  }, [nrLineLeaves])
  const nrNarratedTitle = book.chapters.find(chapter => chapter.number === listenSource.chapterNumber)?.title ?? book.chapterTitle
  // The ribbon's clock. After an edition change the voice's clips are dropped until the next Play (useLabListen's tuple
  // reset): the clock is then estimated from the narrated text at the place Play starts from, as production estimates
  // a clip not yet in (read-through 2, bug E: the ribbon had lost its time and bar).
  const nrClock = !nr || listen.chapterDuration > 0
    ? { time: listen.chapterTime, duration: listen.chapterDuration }
    : nr.estimatedChapterClock(listenSource.paragraphs,
      listenSource.bookId === (book.bookId || 'bible') && listenSource.chapterNumber === book.chapterNumber ? placeRef.current : null)
  // The toggle between narration and Talk (rule 12.5a): ▶ in Talk's row ends the call and plays the book from the place
  // (resuming it where Talk paused it); Talk's mark in narration's row opens Talk, which pauses narration as today.
  const nrTalkToNarration = () => {
    setCallMinimized(false)
    ask.setMicMuted(false)
    restoreCallAnchor()
    resumeListenAfterAsk(true)
  }
  // C opens Chat (closes it when open) and T starts Talk (ends a running call) in the new reader on desktop and tablet
  // (Anders, 16 Dec 2026). Same guards as the page-turn keys: typing, selected text, any panel/card/sheet/dialog, Ctrl/Cmd/Alt.
  // The opt-in command palette keeps C and T too: it handles the key first (capture, preventDefault), so this one backs off.
  const chatTalkKeyRef = useRef<(event: KeyboardEvent) => void>(() => {})
  chatTalkKeyRef.current = event => {
    if (!nr || !nrChat || showPhoneChrome || event.defaultPrevented || event.isComposing || event.repeat || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
    const key = event.key.toLowerCase()
    if (key !== 'c' && key !== 't') return
    if (document.documentElement.dataset.tinctCommandsOpen === 'true') return
    if (key === 't' && FREE_MODE) return
    if (initialResolving || frontispieceVisible || temporaryHold || chapterNoteEditor != null) return
    if (tocOpen || inTheBookOpen || speedPopoverOpen || selectionPopup != null || superMenuOpen || superSheet !== null || bookSwitcherOpen || accountPrompt !== null
      || phoneCard !== null || nrSavedCard != null || chapterNotes != null || figureCard != null || nrEditionOpen || nrChapterCard != null || nrAiSettings != null) return
    if (event.composedPath().some(n => n instanceof HTMLElement && (n.isContentEditable || n.matches('input,textarea,select,[role="textbox"],[role="combobox"],[role="slider"]')))) return
    if (window.getSelection()?.toString()) return
    event.preventDefault()
    if (key === 'c') {
      if (desktopAskOpen && chrome !== 'talking' && !callOpen) closePhoneAsk()
      else handleChat()
      return
    }
    if (callOpen) endCall()
    else if (ask.voiceActive) closePhoneAsk()
    else handleTalk()
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => chatTalkKeyRef.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const nrRibbonToggle = nrTalkUp
    ? (nrTalkTrial ? null : { to: 'narration' as const, onPress: nrTalkToNarration })
    : nrChat && !FREE_MODE ? { to: 'talk' as const, onPress: () => { setSpeedPopoverOpen(false); handleTalk() } } : null
  const nrRibbon = nr && (nrRibbonUp || nrTalkUp) ? <nr.NrRibbon
    layout={nrLayout}
    talk={nrTalkUp ? nrTalkRow(nrLayout) : undefined}
    toggle={nrRibbonToggle}
    onClose={book3dOn() && !showPhoneChrome ? nrStopNarration : undefined}
    // Only a wait to start shows the spinner and Cancel (R-136). Once the voice has sounded, the gap between two
    // sentence groups, and the look-ahead's "next recording not here yet" (buffering), keep Pause: the button pauses
    // then anyway (triage 11 Dec 2026, bug 16a: "Cancel" flashed at every group change). A silence over a second is
    // shown, on the disc alone: a ring round Pause (Anders, 28 Dec 2026: a minute of silence looked like playing).
    playing={listen.playing && !listen.starting}
    loading={listen.starting}
    waiting={listen.waiting}
    narration={ui('nr.ribbon.aiNarration')}
    // The Bible names the chapter as the bar does ("Psalm 121", not "Psalms 121"; read-through 10 Dec 2026, bug 16).
    chapter={!privateBook && (book.bookId || 'bible') === 'bible' ? nrBibleLabel(nrNarratedTitle) : nr.runningHeadName(nrNarratedTitle)}
    time={nr.chapterTimeText(nrClock.time, nrClock.duration)}
    share={nr.chapterShare(nrClock.time, nrClock.duration)}
    slider={{
      min: 0,
      max: Math.max(1, Math.round(nrClock.duration)),
      now: Math.round(nrClock.time),
      // Said as the ribbon shows it ("2:28 / 14:12"), so it needs no words in any language.
      text: nr.chapterTimeText(nrClock.time, nrClock.duration) ?? '',
      onSeek: fraction => listen.seekChapter(Math.max(0, Math.min(1, fraction)) * listen.chapterDuration),
      onKey: key => listen.seekChapter(key === 'ArrowLeft' ? Math.max(0, listen.chapterTime - (showPhoneChrome ? 15 : 30)) : Math.min(listen.chapterDuration, listen.chapterTime + (showPhoneChrome ? 15 : 30))),
    }}
    speed={listen.speed}
    trayOpen={speedPopoverOpen}
    onSpeed={() => setSpeedPopoverOpen(open => !open)}
    onChooseSpeed={listen.setSpeed}
    onCloseTray={() => setSpeedPopoverOpen(false)}
    onPlay={() => {
      if (nrBookEnded) { nrReplay(); return }
      if (nrTrialLine) { setAccountPrompt({ action: 'audio' }); return }
      if (nrNarrationError && !listen.playing) { listen.retryNarration(); return }
      if (showPhoneChrome) handleBarListen(); else handleHeaderListen()
    }}
    onCancel={listen.pause}
    onBack={() => listen.seek(showPhoneChrome ? -15 : -30)}
    onForward={() => listen.seek(showPhoneChrome ? 15 : 30)}
    onSettings={() => { setSpeedPopoverOpen(false); setSuperMenuOpen(false); setNrSheetOrigin('ribbon'); setSuperSheet('audio') }}
    voiceAway={showVoicePills && !nrRibbonMessage ? { direction: nrVoiceDirection(), onPress: backToVoice } : null}
    message={nrRibbonMessage}
    bookBox={nrLayout === 'spread' ? nrBookBox : null}
    sheetBox={nrLayout === 'margin' || nrLayout === 'sideways' ? nrSheetBox : null}
  /> : null
  // The settings sheet: production's LabV2Sheet, or with the switch on the new reader's panels (NrSettings takes the
  // same props, plus where it was opened from). With the switch off this is LabV2Sheet and no extra prop.
  const V2Sheet = (nrp ? nrp.NrSettings : LabV2Sheet) as ComponentType<LabV2SheetProps & Partial<Pick<NrSettingsProps, 'phone' | 'fromMenu' | 'fromHeader' | 'onBackToMenu' | 'fullscreenControl' | 'plays' | 'onCompareOpen'>>>
  const nrSheetExtras: Partial<Pick<NrSettingsProps, 'phone' | 'fromMenu' | 'fromHeader' | 'onBackToMenu' | 'fullscreenControl'>> = nrp ? {
    phone: showPhoneChrome,
    fromMenu: nrSheetOrigin === 'menu',
    fromHeader: nrSheetOrigin === 'edition',
    fullscreenControl: nrFullscreenOffered() && nrLayout === 'spread' && !showPhoneChrome && (
      <button type="button" className="nr-s-row nr-s-fullscreen" data-testid="nr-aa-fullscreen"
        aria-keyshortcuts="f" onClick={() => { setSuperSheet(null); void toggleFullscreen() }}>
        <FullscreenIcon /><span>{LAB_COPY.fullScreen}</span><kbd>F</kbd>
      </button>
    ),
    onBackToMenu: () => { setSuperSheet(null); openSuperMenu() },
  } : {}

  if (bookLeft) return <BookLeftNotice text={ui('notice.bookLeft')} link={ui('notice.bookLeftLibrary')} />
  if (temporaryHold && !holdRecovery) return (
    <EditionHoldPanel
      libraryHref={privateLibraryDestination('/library', !!nr)}
      title={book.bookTitle}
      edition={getBook(book.bookId || 'bible')?.editions.find(edition => edition.key === heldEditionKey)?.label || heldEditionKey}
      highlights={highlightsApi.allHighlights.filter(mark => mark.bookId === book.bookId)}
      onRecover={() => setRecoveredHold(holdIdentity)}
    />
  )

  return (
    <ReaderLanguageContext.Provider value={uiLang}>
    <NewReaderSeamContext.Provider value={nrSeam}>
    <FreeModeSourceContext.Provider value={freeModeSource}>
    <LanguageNoticeContext.Provider value={languageNotice}>
    <SavePlaceContext.Provider value={savePlaceReader}>
    <MarginPhoneContext.Provider value={marginPills}>
    <div
      ref={labRootRef}
      lang={userBook ? userBookLangAttribute(userBook.edition) : allBookEditions.find(edition => edition.key === readerEditionKey)?.language || 'en'}
      className={`lab ${isPhone ? 'is-phone' : 'is-desktop'}${frontispieceVisible ? ' is-frontispiece' : ''}${showPhoneChrome ? ' has-phone-chrome' : ''}${showPhoneChrome && phoneReaderControlsVisible ? ' has-reader-controls' : ''}${ask.notice ? ' has-notice' : ''}${phoneAskOpen && !marginPhone ? ' has-phone-ask' : ''}${marginPhone ? ' is-margin-phone' : ''}${phoneKeyboardOpen ? ' has-phone-keyboard' : ''}${resolvedDarkMode ? ' is-night' : ''}${prefs.theme === 'book' ? ' is-book-theme' : ''}${resolvedTheme === 'white' ? ' is-white-theme' : ''}${fullscreen ? ' is-fullscreen' : ''}${pageTurnAffordance.buttons ? ' has-page-buttons' : ''}`}
      data-testid="lab-root"
      data-shared-reader={sharedReader ? 'true' : undefined}
      data-new-reader={newReader ? '1' : undefined}
      data-nr-layout={nr ? nrLayout : undefined}
      data-nr-article={nr && ownPdf ? "pdf" : nr && linkedArticle ? "link" : undefined}
      data-nr-scroll-sheet={nrScrollSheet ? '1' : undefined}
      // Large text (1.2 times the layout's default and up): the phone sets the lines beside the initial ragged (bug F).
      data-nr-text={nr && readingFontSize / Math.max(.1, nrDefaultFontSize) >= 1.2 ? 'large' : undefined}
      data-nr-pane={nrPane ?? undefined}
      data-nr-failed={nrFailKind ?? undefined}
      data-nr-front={nrFrontShown ? 'open' : nrFrontLand ? 'tail' : undefined}
      data-nr-landing={nrLandingLeaf ? 'title' : undefined}
      data-nr-fly-boot={nrDelight ? (nrFront?.mode === 'land' && nrFront.fresh ? 'pending' : 'rest') : undefined}
      // (c) settle (owner ruling 9 Dec 2026, item 11): a book opened at its start with no book opening over it (a direct
      // link, an own book) settles in, fading in and rising 10 px, in place of the plain first fade (MOTION.md M-03).
      data-nr-arrive={nr && firstReveal && nrAtBookStart && readingPageIndex === 0 && typeof document !== 'undefined' && !document.documentElement.hasAttribute('data-nr-book-opening') ? 'settle' : undefined}
      data-nr-end={nrClosingSpread ? 'spread' : nrEndOnRight ? 'right' : undefined}
      // The phone's page is a right-hand page (the chapter's 1st, 3rd, …) or a left-hand one: its fold lies on the spine side.
      data-nr-leaf={nr && nrLayout === 'phone' ? (readingPageIndex % 2 === 0 ? 'right' : 'left') : undefined}
      data-nr-veil={nrFindingShown ? 'true' : undefined}      // The tokens' theme blocks match this root too (it carries data-new-reader and data-theme), so e-ink is named here
      // as on <html> (main.tsx), or the root's theme block would win over the e-ink block.
      data-eink={nr && typeof document !== 'undefined' && document.documentElement.dataset.eink === 'true' ? 'true' : undefined}
      data-build={newReader && typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : undefined}
      data-try-demo={TRY_DEMO ? 'true' : undefined}
      data-free-mode={FREE_MODE ? 'true' : undefined}
      data-reading-scroll={readingScrollActive ? 'true' : undefined}
      data-continuous-reader={continuousReader ? 'true' : undefined}
      data-margin-room={continuousReader ? marginRoom : undefined}
      data-page-turn-zones={pageTurnAffordance.tapZones === 'all' ? undefined : pageTurnAffordance.tapZones}
      data-theme={resolvedTheme}
      data-lab-layout={showPhoneChrome ? 'phone' : 'desktop'}
      data-chrome-state={chrome}
      data-phone-bar={showPhoneBar ? labPhoneBarMode(chrome, peekBook, phoneAskOpen && !marginPhone) : 'none'}
      data-page-height={pageMetrics ? String(pageMetrics.height) : ''}
      data-chapter={String(book.chapterNumber)}
      data-book-id={book.bookId || 'bible'}
      data-book-words={bookWordCount || undefined}
      data-cover-page={chapterCoverTitle ? 'true' : 'false'}
      data-reader-ready={(readerReady || nrFindingReady) && !(nr && selectionActions === 'unknown') ? 'true' : 'false'}
      data-characters-ready={primaryCharacters ? 'true' : 'false'}
      data-position-resolving={initialResolving ? 'true' : 'false'}
      data-biblical-book={biblicalBook}
      data-place={`${placeRef.current.paragraphIndex}:${placeRef.current.wordIndex}`}
      data-playing={listen.playing ? 'true' : 'false'}
      data-fullscreen={fullscreen ? 'true' : 'false'}
      data-shakespeare={isShakespeare || nrPlayChapter || undefined}
      data-shakespeare-layout={isShakespeare ? (flowingShakespeare ? 'flowing' : 'verse') : nrPlayChapter ? 'verse' : undefined}
      data-reader-controls={frontispieceVisible
        ? 'hidden'
        : showPhoneChrome || desktopPaging ? (phoneReaderControlsVisible ? 'visible' : 'hidden') : 'desktop'}
      data-reader-edition={readerEditionKey}
      data-compare-active={(showPhoneChrome ? mobileCompareActive : desktopCompareActive) ? 'true' : 'false'}
      data-desktop-paging={desktopPaging ? 'true' : undefined}
      data-desktop-view={desktopCompareActive ? 'compare' : 'read'}
      data-desktop-panel={desktopVoiceOpen
        ? (callMinimized ? 'pill' : 'talk')
        : !showPhoneChrome && desktopAskOpen ? (chrome === 'talking' ? 'talk' : 'chat') : 'none'}
      data-voice-surface={voiceLabView}
      data-voice-version={voiceVersion}
      data-chrome-version="v2"
      data-transport={(showPhoneChrome ? audioBarActive : desktopAudioBarActive) ? 'open' : 'closed'}
      data-super-menu={superMenuOpen ? 'open' : 'closed'}
      data-super-sheet={superSheet ?? 'closed'}
      data-voice-history-fixture={voiceHistoryFixture ? 'true' : 'false'}
      data-audio-speed={String(listen.speed)}
      style={{
        // Scroll mode's sheet (leather book step 5; delight.js scrollGeo): x 117, min(946 px, window − 494 px) wide, from
        // the first render so the text is laid out once; the measure is unchanged, so only the side margins deepen.
        ...(nrScrollSheet && !nrCentredScroll ? { ['--nr-sheet-left' as string]: '117px', ['--nr-sheet-width' as string]: 'min(946px, calc(100vw - 494px))' } : null),
        ['--lab-font-reader' as string]: labFontFamilyCss(readingFont),
        ['--lab-font-ascent' as string]: String(labFontMetrics(readingFont).ascent),
        ['--lab-font-descent' as string]: String(labFontMetrics(readingFont).descent),
        ['--lab-font-cap' as string]: String(labFontMetrics(readingFont).cap),
        ['--lab-font-size' as string]: String(readingFontSize),
        ['--lab-text-align' as string]: readingAlignment,
        ['--lab-line-height' as string]: String(labLineHeight(prefs.lineSpacing)),
        ['--lab-reader-margin' as string]: typeof prefs.margins === 'number' ? `${1.55 * prefs.margins}rem` : prefs.margins === 'narrow' ? '1.1rem' : prefs.margins === 'wide' ? '2.2rem' : '1.55rem',
        // The desktop leaves set their side padding from their own measured
        // scale, not from a rem figure sized for the phone, so the Margins
        // preference reaches them as a factor on that scale. Both the painted
        // passage and the hidden measure box read it, so pagination and paint
        // stay in step.
        ['--lab-reader-margin-scale' as string]: String(labMarginScale(prefs.margins)),
        ['--lab-paragraph-gap' as string]: typeof prefs.paragraphSpacing === 'number' ? `${labParagraphGap(prefs.paragraphSpacing)}em` : prefs.paragraphSpacing === 'compact' ? '.08em' : prefs.paragraphSpacing === 'generous' ? '.55em' : '.28em',
        ...(nr ? nrRootStyle : {}),
      }}
    >
      {fullscreen && (!showPhoneChrome || nr) && (
        <button
          type="button"
          className="lab-fullscreen-exit-hotspot"
          onClick={() => { void toggleFullscreen() }}
          aria-label={LAB_COPY.exitFullScreen}
          data-testid="lab-fullscreen-exit"
        >
          <FullscreenIcon on />
        </button>
      )}
      {/* The new reader's room behind the book (DESIGN-RULES.md 3.3). */}
      {nr && nrLayout === 'phone' && <nr.NrPaperBleed />}
      {nr && <div className="nr-room" aria-hidden="true" />}
      {/* S6: the title page and introduction over the reader, full screen (rule 15.2), one turn back from the landing; the
          landing is chapter 1's first page, still without the bar, with the ← in its corner, and on the spread the title
          page facing it (owner ruling 9 Dec 2026, item 11). */}
      {nrFrontShown && nrOpening && <nrOpening.NrFrontMatter
        surface={nrFrontSurface}
        fold={nrFrontFold}
        bookId={book.bookId || 'bible'}
        title={nrBookTitle}
        subtitle={nrSubtitle}
        editions={nrFrontEditions}
        chosen={prefs.primaryEdition}
        wholeBook={nrTitleAids}
        {...nrTitleChoices}
        notice={nrTitleNotice}
        offline={!isOnline}
        startAtEnd={nrFront?.mode === 'open' && nrFront.startAtEnd}
        withTitle={nrTitleInFront || (nrFront?.mode === 'open' && nrFront.revisit)}
        onBack={nrLeave}
        onLayout={onNrFrontLayout}
        // Past the margin reader's front matter: the margin reader itself at chapter 1, as it opens with no front matter.
        onFinish={nrFinishFront}
      />}
      {nrLandingLeaf && nrOpening && <nrOpening.NrFrontMatter
        surface="spread" landing bookId={book.bookId || 'bible'} title={nrBookTitle} subtitle={nrSubtitle} editions={nrFrontEditions}
        chosen={prefs.primaryEdition}
        wholeBook={nrTitleAids}
        {...nrTitleChoices}
        notice={nrTitleNotice} offline={!isOnline}
        onBack={nrLeave} onFinish={() => {}} onReady={onNrLandingLeafReady} />}
      {/* No ← on the title page inside the book (Book, Scroll; Anders, 16 Dec 2026); the phone keeps its ←. */}
      {nrFrontLand && showPhoneChrome && <button type="button" className="nr-title-back" data-testid="nr-title-back" aria-label={ui('top.backToLibrary')} onClick={nrLeave}>←</button>}
      {nrEndShown && showPhoneChrome && nrEndPage}
      {nrHalfShown && nrLater && nrHalfBook && <nrLater.NrHalfTitlePage book={nrHalfBook} onForward={nrHalfForward} onBack={nrHalfBack}
        onPrimer={(number, name) => openChapterNotesRef.current('primer', number, 'pill', undefined, undefined, true, name)}
        onSummary={(number, name) => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, number, 'pill', 'summary', undefined, true, name)} />}
      {/* The audio ribbon (S5): a child of the reader root, above the page and its sheets (N-41). */}
      {nrRibbon}
      {nr && nrScrollOn && !nrFrontShown && !fullscreen && !nrRibbonUp && !nrTalkUp &&
        <nr.NrScrollProgress key={book.bookId} chapters={nrFolioWeights} chapter={book.chapterNumber} percent={continuousPercent} />}
      {nr && !showPhoneChrome && <nr.NrFullScreenHint fullscreen={fullscreen} ready={(readerReady || nrFindingReady) && selectionActions !== 'unknown'} />}
      {nr && !showPhoneChrome && <nr.NrTooltip />}
      {!frontispieceVisible && nr && !(fullscreen && !showPhoneChrome) && !nrBarHidden && <nr.NrHeader
        layout={nrLayout}
        // The phone's bar prints the short title where the display-title table has one (DATA.md § 9; F341).
        title={showPhoneChrome && !nrDanishTitle ? nr.displayShortTitle(privateBook ? null : book.bookId, nrBookTitle) : nrBookTitle}
        // The printed apostrophe in a unit's title (F301: "The Drama’s Done"; DESIGN-RULES.md 9.1).
        // On the front matter (the title page, the author block, the introduction) the bar names the section the reader is
        // in, "Introduction", not chapter 1 behind it (owner ruling 10 Dec 2026), in every layout that shows the bar there.
        chapter={nrHeaderChapter}
        edition={nrEdition}
        controlsLit={readerControlsVisible}
        scrollTold={nrScrollTold}
        // An AI card lights the bar, except on the phone held sideways, which reads with no bar (F027: the card open
        // from its number, the bar away).
        panelOpen={tocOpen || bookSwitcherOpen || superSheet != null || nrEditionOpen || !!nrChapterCard || !!nrAiSettings || !!(nrAi && nrLayout !== 'sideways' && (nrSavedCard || nrPassageKindOf(phoneCard)))}
        cardOpen={!!nrAi && nrLayout === 'sideways' && !!(nrSavedCard || nrPassageKindOf(phoneCard))}
        phoneLit={phoneReaderControlsVisible}
        onPhoneReveal={() => setReaderControlsVisible(true)}
        onBack={TRY_DEMO ? undefined : () => {
          if (FREE_MODE) { notePlace('hide'); pageLocation().assign(FREE_MODE_HOME); return }
          handleSuperMenuSelect('library')
        }}
        onTitle={TRY_DEMO ? undefined : () => { if (bookSwitcherOpen) setBookSwitcherOpen(false); else openBookSwitcher() }}
        titleExpanded={bookSwitcherOpen}
        onChapter={() => {
          if (tocOpen) { setTocOpen(false); return }
          setSuperMenuOpen(false); setSuperSheet(null); setBookSwitcherOpen(false); setNrEditionOpen(false)
          setReaderControlsVisible(true); setTocOpen(true)
        }}
        // The bar's edition part opens the edition panel (S7, rule 15.9; F295); Main version stays in Book settings (S2).
        onEdition={() => {
          setSuperMenuOpen(false); setTocOpen(false); void loadNewReaderLater()
          // The trigger closes its own panel (R-069): Compare's chooser opened from here closes too.
          if (superSheet === 'compareEdition' && nrSheetOrigin === 'edition') { setSuperSheet(null); return }
          setSuperSheet(null); setNrEditionOpen(open => !open)
        }}
        // Which panel is open, for aria-expanded and the open control's ink (A2; rule 9.2): a settings panel says so on
        // the control that opened it (Aa, the edition control, or t for every panel chosen in the t menu).
        open={{ chapter: tocOpen, edition: nrEditionOpen || (superSheet === 'compareEdition' && nrSheetOrigin === 'edition'),
          aa: nrSheetOrigin === 'aa' && (superSheet === 'reading' || superSheet === 'advanced' || superSheet === 'font' || superSheet === 'compareEdition') }}
        // While the ribbon is up the ▶ is ■ and closes it (rule 13.4, N-43); at the end of the book ▶ again, as "replay" (N-46).
        play={FREE_MODE || (privateBook && !ownNarration) ? null : nrBookEnded ? { label: ui('nr.ribbon.replay'), icon: 'play', onPress: nrReplay }
          : nrTalkUp ? { label: ui('nr.ribbon.stop'), icon: 'stop', onPress: () => { if (nrTalkTrial) closeAccountPrompt(); if (callOpen) endCall() } }
          // ■ only while the voice is actually going (playing, starting or resting between chapters): a ribbon up only to
          // say there is no audio, or paused, keeps ▶ (desktop audit 16 Dec 2026, item 4).
          // With the 3D book it pauses, and the player has its own way out (onClose).
          : nrRibbonUp && (!book3dOn() || showPhoneChrome) && (listen.playing || listen.pending || listen.resting) ? { label: ui('nr.ribbon.stop'), icon: 'stop', onPress: nrStopNarration } : {
          label: narrationInfo?.loading ? ui('top.loadingAudio') : listen.pending ? ui('top.cancelAudio') : listen.playing ? ui('top.pause') : ui('top.play'),
          disabled: narrationInfo?.loading === true,
          busy: !!(narrationInfo?.loading || listen.pending),
          icon: listen.playing && !listen.pending ? 'pause' : 'play',
          onPress: handleBarListen,
        }}
        onAa={FREE_MODE ? null : () => {
          setSuperMenuOpen(false); setCompareFromLayout(false); setNrSheetOrigin('aa'); setNrEditionOpen(false)
          // The trigger closes its own panel (R-069).
          setSuperSheet(layer => nrSheetOrigin === 'aa' && (layer === 'reading' || layer === 'advanced' || layer === 'font') ? null : 'reading')
        }}
        t={{ open: superMenuOpen || (superSheet !== null && superSheet !== 'account' && nrSheetOrigin === 'menu')
            // S4: chat and Talk are the t's panels too (F179: the t in ink while chat is open).
            // Talk lives in the bar at the foot (rule 12.5a), not under the t: the t is open for chat only.
            || (!!nrChat && !showPhoneChrome && !desktopVoiceOpen && desktopAskOpen), spin: superFirstView, onSpinEnd: handleFirstViewEnd,
          onToggle: () => {
            // One panel at a time (R-068); the t closes whatever it opened (R-069).
            setNrEditionOpen(false)
            if (superSheet !== null && nrSheetOrigin === 'menu') { setSuperSheet(null); return }
            if (superSheet !== null) setSuperSheet(null)
            setBookSwitcherOpen(false)
            handleSuperToggle()
          },
          // The dot stays on the t while the menu shows the request (F160).
          dot: profileDot || (superMenuOpen && !!menuRequestShown) }}
        chapterChevron={!FREE_MODE}
        // Free mode (S7b, rule 16.2a): "original · modern · both" before the t, in place of ▶ and Aa.
        extra={FREE_MODE && !showPhoneChrome ? <nr.NrFreeSwitch editions={bookEditions} current={desktopCompareActive ? 'both' : prefs.primaryEdition}
          both={desktopCompareEnabled || desktopCompareActive} onChoose={chooseFreeModeView} /> : undefined}
      />}
      {nr && nrLater && nrEditionOpen && !showPhoneChrome && !frontispieceVisible && <nrLater.NrEditionPanel
        bookId={book.bookId || 'bible'}
        editions={offeredEditions}
        current={prefs.primaryEdition}
        onChoose={key => desktopCompareActive && !FREE_MODE ? nrReadOneEdition(key)
          : sheetPrefs(labPrefsForMainEdition(prefs, key, book.bookId || 'bible', bookEditions, getBook(book.bookId || 'bible')?.year))}
        onSideBySide={!desktopCompareActive && !FREE_MODE && nrComparePartnerKeys.length > 0 ? nrSideBySide : null}
        pair={desktopCompareActive && !FREE_MODE ? {
          left: prefs.primaryEdition, right: prefs.compareEdition, partners: nrPartnersOf,
          onPair: (left, right) => sheetPrefs({ ...prefs, primaryEdition: left, compareEdition: right, compareOpen: true, compareChosen: true }),
        } : null}
        onClose={() => setNrEditionOpen(false)}
      />}
      {!frontispieceVisible && !nr && <header
        className="lab-header"
        {...((showPhoneChrome || desktopPaging) ? {
          // Hidden chrome: a press anywhere in the top bar reveals it and does
          // nothing else. Caught on the way down, and the click that follows
          // the same press is swallowed too — otherwise the chapter pill under
          // the finger would open the contents on the press that revealed it.
          onPointerDownCapture: (event: ReactPointerEvent) => {
            // The swallow belongs to the press that revealed, and to nothing
            // after it. A press that never became a click — a finger that
            // slid off, a touch the browser took as a scroll — left the flag
            // set, and the next tap on the pill was swallowed as if it were
            // the reveal. Every press starts clean; only a press on hidden
            // chrome sets the flag, and only the click of that press is
            // swallowed.
            revealOnlyRef.current = false
            if (phoneReaderControlsVisible) return
            // Desktop chrome only dims after a page turn — every control is
            // still drawn, so a press on one is a press on it. Restore the
            // chrome and let the click through: swallowing it made the first
            // click on Menu, Play or the chapter pill after an arrow-key turn
            // do nothing.
            if (!showPhoneChrome) {
              setReaderControlsVisible(true)
              return
            }
            event.preventDefault()
            event.stopPropagation()
            revealOnlyRef.current = true
            setReaderControlsVisible(true)
          },
          onClickCapture: (event: ReactMouseEvent) => {
            if (!revealOnlyRef.current) return
            revealOnlyRef.current = false
            event.preventDefault()
            event.stopPropagation()
          },
        } : {})}
      >
        {/* Desktop: the way back to the library, icon only. The phone keeps
            Library in the t menu and has its own Back. */}
        {!showPhoneChrome && !TRY_DEMO && (
          <button
            type="button"
            className="lab-v2-library-back"
            data-testid="lab-library-back"
            aria-label={FREE_MODE ? ui('top.backTo', { place: FREE_MODE_HOME_NAME }) : ui('top.backToLibrary')}
            title={FREE_MODE ? FREE_MODE_HOME_NAME : privateBook ? ui('menu.yourBooks') : ui('menu.library')}
            onClick={() => {
              // Free reading mode goes back to the page it came from (/modern-english, /nudansk, /shakespeare), its
              // place kept on this device; the t menu's back row goes to the same page.
              if (FREE_MODE) { notePlace('hide'); pageLocation().assign(FREE_MODE_HOME); return }
              handleSuperMenuSelect('library')
            }}
          >
            <LibraryBackIcon size={LAB_V2_PLAY_PX} />
          </button>
        )}
        <div
          className="lab-header-brand"
          onClick={showPhoneChrome && !phoneReaderControlsVisible ? () => setReaderControlsVisible(true) : undefined}
        >
          {/* Free reading mode on the phone: the same way back to the page it came from as the desktop's arrow and
              the t menu's back row (the picker's Library → leave free mode for the full library). */}
          {FREE_MODE && showPhoneChrome && (
            <button
              type="button"
              className="lab-free-back"
              data-testid="lab-free-back"
              aria-label={ui('top.backTo', { place: FREE_MODE_HOME_NAME })}
              title={FREE_MODE_HOME_NAME}
              onClick={() => { notePlace('hide'); pageLocation().assign(FREE_MODE_HOME) }}
            >
              <LibraryBackIcon size={22} />
            </button>
          )}
          <h1 className="lab-header-work" data-testid="lab-header-work">
            <button
              ref={bookTitleButtonRef}
              type="button"
              className="lab-header-book"
              data-testid="lab-header-book"
              aria-label={ui('top.switchBooks', { title: book.bookTitle })}
              aria-expanded={bookSwitcherOpen}
              aria-haspopup="dialog"
              onClick={TRY_DEMO ? undefined : openBookSwitcher}
            >
              <span>{book.bookTitle}</span>
            </button>
          </h1>
          <span className="lab-title-sep" aria-hidden="true"> · </span>
          <button
            type="button"
            className="lab-header-chapter"
            data-testid="lab-header-chapter"
            aria-label={paintedChapterLabel ? ui('top.contentsAt', { chapter: paintedChapterLabel }) : ui('top.contents')}
            onClick={() => { setReaderControlsVisible(true); setTocOpen(true) }}
          >
            <span className="lab-header-chapter-label">{paintedChapterLabel}</span>
            <span className="lab-header-chevron" aria-hidden="true">∨</span>
          </button>
          {/* The /try page's Original | Modern switch, in the top bar on desktop (the phone has it above the reader,
              on the page). Demo only: in the reader it stays in Book settings until Anders decides otherwise. */}
          {TRY_DEMO && !showPhoneChrome && editionCommand('original') && editionCommand('modern') && (
            <span className="lab-try-editions" role="group" aria-label="Edition" data-testid="lab-try-editions">
              {(['original', 'modern'] as const).map(kind => (
                <button key={kind} type="button" aria-pressed={readerEditionKey === `${kind}-en`}
                  onClick={() => tryDemoHandles.current.edition(kind)}>{kind === 'original' ? 'Original' : 'Modern'}</button>
              ))}
            </span>
          )}
        </div>
        <div className="lab-header-controls">
          {(!showPhoneChrome || phoneReaderControlsVisible) ? (
            <>
              {/* Free reading mode (freeMode.ts): Original · Modern · Both on the desktop, beside the t menu; no
                  Notebook, Play or Aa. The phone has its switch in the bottom band. */}
              {FREE_MODE && !showPhoneChrome && (
                <LabFreeModeEditions
                  editions={bookEditions}
                  current={desktopCompareActive ? 'both' : prefs.primaryEdition}
                  both={desktopCompareEnabled || desktopCompareActive}
                  onChoose={chooseFreeModeView}
                />
              )}
              {!FREE_MODE && !isPhone && <button type="button" className="lab-header-notebook" data-testid="lab-header-notebook"
                aria-label={ui('menu.notebook')} title={ui('menu.notebook')}
                onClick={() => handleSuperMenuSelect('notebook')}><ReaderNotebookIcon /></button>}
              {!FREE_MODE && (!privateBook || ownNarration) && <button
                type="button"
                className="lab-v2-play"
                data-testid="lab-v2-play"
                // Only a start waits to be cancelled; the gap between two recordings once the voice has sounded keeps Pause (listen.starting).
                aria-label={narrationInfo?.loading ? ui('top.loadingAudio') : listen.starting ? ui('top.cancelAudio') : listen.playing ? ui('top.pause') : ui('top.play')}
                disabled={narrationInfo?.loading === true}
                aria-busy={narrationInfo?.loading || listen.starting || undefined}
                onClick={handleBarListen}
              >
                {narrationInfo?.loading || listen.loading || listen.buffering ? <LoadingIcon size={LAB_V2_PLAY_PX} /> : listen.playing && !listen.starting ? <PauseIcon size={LAB_V2_PLAY_PX} /> : <PlayIcon size={LAB_V2_PLAY_PX} />}
              </button>}
              {/* The /try page's phone reader has no menu (demo mode), so Aa stands in for the menu's Appearance there. */}
              {!FREE_MODE && (!showPhoneChrome || TRY_DEMO) && <button type="button" className="lab-v2-aa" data-testid="lab-header-aa"
                aria-label={ui('top.appearance')} title={ui('top.appearance')}
                onClick={() => { setSuperMenuOpen(false); setCompareFromLayout(false); setSuperSheet('reading') }}>Aa</button>}
{!TRY_DEMO && <LabSuperButton
                open={superMenuOpen}
                onToggle={handleSuperToggle}
                firstView={superFirstView}
                onFirstViewEnd={handleFirstViewEnd}
                reducedMotion={reducedMotion}
                dot={profileDot && !superMenuOpen}
              />}
            </>
          ) : null}
        </div>
        <p className="lab-status" data-testid="lab-status">
          {labStatusLine(
            labVisibleChrome(chrome, peekBook),
            paintedChapterLabel,
            showPhoneChrome ? 'phone' : 'desktop',
          )}
        </p>
      </header>}
      {nr && !nrp && !nrPanelsPending && !frontispieceVisible &&
        (tocOpen || bookSwitcherOpen || superMenuOpen || superSheet || nrEditionOpen || nrAiSettings) &&
        <ReaderLoadRecovery beforeReload={() => notePlace('hide')} onContinue={() => {
          setTocOpen(false); setBookSwitcherOpen(false); setSuperMenuOpen(false)
          setSuperSheet(null); setNrEditionOpen(false); setNrAiSettings(null); setCompareFromLayout(false)
        }} />}
      {bookSwitcherOpen && !frontispieceVisible && nrp && <nrp.NrReadingNow
        phone={showPhoneChrome}
        current={{ bookId: book.bookId || 'bible', title: book.bookTitle, chapterLabel: paintedChapterLabel, ...currentSwitcherCover(book.bookId || 'bible', userBook) }}
        rows={bookSwitcherRows}
        loading={bookSwitcherLoading}
        error={bookSwitcherError}
        offline={!readOnline(online)}
        onClose={() => setBookSwitcherOpen(false)}
        onSelect={switchQuickBook}
        onLibrary={() => { setBookSwitcherOpen(false); handleSuperMenuSelect('library', 'elsewhere') }}
      />}
      {bookSwitcherOpen && !frontispieceVisible && !nr && <LabBookSwitcher
        current={{ bookId: book.bookId || 'bible', title: book.bookTitle, chapterLabel: paintedChapterLabel, ...currentSwitcherCover(book.bookId || 'bible', userBook), coverTone: userBook ? null : getBook(book.bookId || 'bible')?.coverColor ?? null }}
        rows={bookSwitcherRows}
        loading={bookSwitcherLoading}
        error={bookSwitcherError}
        onClose={() => setBookSwitcherOpen(false)}
        onSelect={switchQuickBook}
        onLibrary={() => { setBookSwitcherOpen(false); handleSuperMenuSelect('library', 'elsewhere') }}
      />}
      {!frontispieceVisible && nrp && superMenuOpen && <nrp.NrTMenu
        phone={showPhoneChrome}
        privateBook={privateBook}
        ownPdf={ownEditions}
        libraryLabel={privateBook ? ui('menu.yourBooks') : undefined}
        followRequests={menuRequestShown ? menuRequestShown.request.others + 1 : 0}
        language={!!languageMenu}
        onSelect={id => { setNrSheetOrigin('menu'); handleSuperMenuSelect(id) }}
        onClose={() => setSuperMenuOpen(false)}
      />}
      {printing && printRun && <Suspense fallback={null}><BookPrint source={printSource(printRun)} onClose={() => setPrinting(false)} /></Suspense>}
      {!frontispieceVisible && nrp && nrAi && nrAiSettings && <nrp.NrPanelFrame panel="ai-settings"
        place={showPhoneChrome ? { kind: 'sheet' } : { kind: 'desktop', x: window.innerWidth - 540, width: 540 }}
        scrim={showPhoneChrome ? 'sheet' : 'menu'} from="icons" label={ui('menu.aiSettings')} onClose={() => setNrAiSettings(null)}
        // On the phone, Appearance's own card (nr-s ... is-phone: its head, type scale and rows; owner, 19 Dec 2026).
        className={showPhoneChrome ? 'nr-s is-ai-settings is-phone' : undefined}>
        <nrp.NrPanelHead title={ui('menu.aiSettings')} backLabel={ui('nr.panel.back')} closeLabel={ui('sheet.close')}
          onBack={nrAiSettings.from === 'menu' ? () => { setNrAiSettings(null); setSuperMenuOpen(true) } : null} onClose={() => setNrAiSettings(null)} />
        <nrAi.NrAiSettings book={privateBook ? null : { id: book.bookId || 'bible', title: nrBookTitle }} tab={nrAiSettings.tab} focusAngle={nrAiSettings.focusAngle}
          dictation={{ signedIn, getAuthToken: async () => authToken ?? await readSupabaseAccessToken() }} phone={showPhoneChrome} />
      </nrp.NrPanelFrame>}
      {!frontispieceVisible && !nr && (
        <LabSuperMenu
          open={superMenuOpen}
          rows={FREE_MODE ? freeModeMenuRows(undefined, !!languageMenu, uiLang) : undefined}
          language={!!languageMenu}
          phone={showPhoneChrome}
          privateBook={privateBook}
          ownPdf={ownEditions}
          sharedReader={sharedReader}
          profileDot={profileDot}
          request={!FREE_MODE && menuRequestShown && <LabMenuRequest
            request={menuRequestShown.request}
            followBack={menuRequestShown.followBack}
            getToken={readRequestToken}
            onFollowBack={() => { void followBackFromMenu() }}
            onOpenRequests={openRequestsFromMenu}
          />}
          // No Reading angle row: the angle is set in AI settings, This book (Anders, 18 Nov 2026).
          footer={traceOn ? <LabLayoutTraceCopy /> : undefined}
          onSelect={handleSuperMenuSelect}
          onClose={() => setSuperMenuOpen(false)}
        />
      )}
      {!frontispieceVisible && nr && superSheet === 'audio' && (() => {
        // Audio settings in the new reader (N-22; S5): voices as rows, the one speed list. The handlers are LabV2Sheet's.
        // Production's four voices (narration.ts:190-193) whenever the server offers them.
        const grok = narrationInfo?.provider === 'grok' || (narrationInfo?.voices.length ?? 0) >= 4
        const value = !grok ? displayPrefs.voicePersona
          : !signedIn && !FREE_MODE ? (narrationVoice === 'm' ? 'male' : narrationVoice === 'f' ? 'female' : displayPrefs.voicePersona)
          : displayPrefs.audiobookVoice || displayPrefs.voicePersona
        const audioEdition = bookEditions.find(edition => edition.key === prefs.audioEdition)
        return <nr.NrAudioSettings
          phone={showPhoneChrome}
          windowWidth={typeof window === 'undefined' ? 1440 : window.innerWidth}
          voice={value === 'male' ? 'm' : value === 'female' ? 'f' : value === 'orion' || value === 'eve' ? value : 'f'}
          voices={grok ? nr.NR_AUDIO_VOICES : nr.NR_AUDIO_VOICES.filter(voice => voice.key === 'm' || voice.key === 'f')}
          locked={!signedIn && !FREE_MODE}
          onVoice={key => {
            const chosen = key === 'm' ? 'male' : key === 'f' ? 'female' : key
            if (chosen !== 'orion' && chosen !== 'eve') sheetPrefs({ ...displayPrefs, audiobookVoice: null, voicePersona: chosen === 'male' ? 'male' : 'female', voicePersonaChosen: true })
            else if (!signedIn && !FREE_MODE) { setSuperSheet(null); setAccountPrompt({ action: 'audio' }) }
            else sheetPrefs({ ...displayPrefs, audiobookVoice: chosen, voicePersonaChosen: true })
          }}
          // Owner ruling 9 Dec 2026 (owner round 1): "Audiobook · Original", the edition the narration reads named plainly.
          audiobookVersion={(!privateBook || ownEditions) && !ownEditions
            ? (prefs.audioFollowsPrimary === false
              ? (audioEdition ? nr.nrEditionPlainName(audioEdition, ui) : prefs.audioEdition)
              : nr.nrEditionPlainName(bookEditions.find(edition => edition.key === prefs.primaryEdition), ui) || ui('nr.audio.sameAsText'))
            : null}
          onAudiobookVersion={() => setSuperSheet('audioEdition')}
          speed={listen.speed}
          onSpeed={speed => { listen.setSpeed(speed) }}
          // ← only when Audio settings was chosen in the t menu; from the ribbon's settings button it has × only.
          onBack={nrSheetOrigin === 'menu' ? () => { setSuperSheet(null); openSuperMenu() } : null}
          onClose={() => setSuperSheet(null)}
        />
      })()}
      {!frontispieceVisible && (!nr || nrp) && !(nr && superSheet === 'audio') && (
        // The new reader draws the same sheet, with the same props, as its settings panels (newReader/panels, S2).
        <V2Sheet
          {...nrSheetExtras}
          bookId={book.bookId || 'bible'}
          chapterNumber={book.chapterNumber}
          layer={superSheet}
          onLayer={layer => { setSuperSheet(layer); if (layer !== 'compareEdition') setCompareFromLayout(false) }}
          onClose={() => { setSuperSheet(null); setCompareFromLayout(false) }}
          prefs={displayPrefs}
          phoneShakespeare={phoneShakespeare}
          // S7 (F177): the new reader's Advanced offers a play's layout on the desktop too.
          {...(nrp ? { plays: isShakespeare && !showPhoneChrome } : {})}
          onPrefs={sheetPrefs}
          ownPdf={ownEditions}
          editionRows={!privateBook || ownEditions}
          editions={offeredEditions}
          audioEditions={matchingAudioEditions(prefs.primaryEdition, offeredEditions).filter(edition => !isAudioHeld(book.bookId || 'bible', edition.key))}
          compare={!handheldMargin && (showPhoneChrome ? mobileCompareEnabled : desktopCompareEnabled)
            ? { active: showPhoneChrome ? mobileCompareActive : desktopCompareActive, onToggle: () => { setSuperSheet(null); (showPhoneChrome ? toggleMobileCompareByReader : toggleDesktopCompareByReader)() } }
            : null}
          margin={!FREE_MODE && !showPhoneChrome && !userBook && marginPreviewOptedIn() && isMarginPreviewBook(getBook(book.bookId || 'bible'))
            ? { onOpen: () => {
                const bookId = book.bookId!
                notePlace('hide')
                pageLocation().assign(marginPreviewReturnHref(bookId, { editionKey: prefs.primaryEdition, chapterNumber: book.chapterNumber, paragraphIndex: placeRef.current.paragraphIndex, wordIndex: placeRef.current.wordIndex }))
              } }
            : null}
          pdfSource={sharedReader && ownPdf ? {onOriginalPages:()=>openPdfPages()} : undefined}
          readerLayout={sharedReader && !showPhoneChrome && !handheldMargin
            ? { active: desktopCompareActive ? 'compare' : continuousReader ? 'margin' : 'two-page',
                compareAvailable: desktopCompareChoiceAvailable,
                onChoose: layout => {
                  if (layout === 'compare' && (nrFrontShown || nrFrontLand) && nrComparePartnerKeys.length) {
                    setCompareFromLayout(true)
                    setSuperSheet('compareEdition')
                  } else if (continuousReader && layout === 'two-page' && nr) {
                    nr.revealBook(() => chooseSharedDesktopLayout(layout))
                  } else chooseSharedDesktopLayout(layout)
                } }
            : null}
          bookScroll={sharedReader && !showPhoneChrome && !handheldMargin
            ? { on: bookScrollOn, onToggle: () => {
                try { window.localStorage.setItem(BOOK_SCROLL_DEVICE_KEY, bookScrollOn ? 'off' : 'on'); window.sessionStorage.removeItem('tinct-book-scroll-off') } catch { /* storage blocked */ }
                notePlace('hide')
                const url = new URL(window.location.href); url.searchParams.delete('bookScroll')
                pageLocation().replace(url.toString())
              } }
            : null}
          compareFromLayout={compareFromLayout}
          {...(nr && !showPhoneChrome ? { onCompareOpen: nrOpenCompare } : {})}
          compareChoice={!showPhoneChrome && !FREE_MODE}
          compareUnavailable={!prefs.compareOpen ? false : unalignedCompare ? 'paragraphs' : compareChapterMissing ? 'chapter' : compareNumberingDiffers ? 'numbering' : !showPhoneChrome && pairedCompareUnavailable ? 'verses' : false}
          narrationPilot={{ info: narrationInfo, voice: narrationVoice }}
          onAccountVoice={signedIn || FREE_MODE ? undefined : () => { setSuperSheet(null); setAccountPrompt({ action: 'audio' }) }}
          modernOffer={signedIn && modern.status?.offer && !bookEditions.some(edition => edition.key === MODERN_EDITION_KEY)
            ? { price: formatModernPrice(modern.status.offer.cents), busy: modernCheckoutBusy, onBuy: () => { void buyModernEdition() } }
            : undefined}
          readingAngle={FREE_MODE ? null : { onOpen: openReadingAngle }}
          language={languageMenu ? {
            choice: replyChoice,
            note: ui('language.note'),
            choices: languageMenu.choices,
            onChoose: value => writeReplyLanguageChoice(parseReplyLanguageChoice(value)),
          } : null}
        />
      )}
      {figureCard && (
        <LabFigureCard figure={figureCard} {...(nr ? { aiSign: '⁂' } : {})} onClose={() => setFigureCard(null)}
          onExplain={explainFigure} onAsk={askAboutFigure}
          onShowPage={ownPdf && figureCard.chapterNumber != null && figureCard.paragraphIndex != null
            ? figure => openPdfPages({ chapterNumber: figure.chapterNumber!, paragraphIndex: figure.paragraphIndex!, wordIndex: 0 })
            : undefined} />
      )}
      {!frontispieceVisible && superSheet === 'catchup' && !continuousReader && userBook && (
        // The Margin reader shows Catch me up as a margin card (the effect above), never also as this sheet (10 Nov 2026).
        // A reader's own book: one cumulative recap, built from this device's text a chapter at a time.
        <LabOwnCatchUpSheet
          bookHex={userBook.hex} bookTitle={book.bookTitle}
          chapters={userBook.edition.chapters}
          chapterNumber={book.chapterNumber} paragraphIndex={Math.max(0, placeRef.current.paragraphIndex)}
          completed={finishedChapters.has(book.chapterNumber)}
          readToken={ownCatchUpToken}
          onClose={() => setSuperSheet(null)}
          onChat={text => continueCatchUp('chat', text)}
          onTalk={text => continueCatchUp('talk', text)}
          onTopUp={() => setSuperSheet('account')}
          {...(showPhoneChrome ? catchUpFollowProps : {})}
        />
      )}
      {!frontispieceVisible && nrAi && superSheet === 'catchup' && (userBook ? continuousReader : !book.chaptersProvisional) && <nrAi.NrCatchUpCard
        key={catchUpOpenedAt}
        placement={nrCentredScroll ? 'page' : nrAi.nrCardPlacement(nrLayout)}
        anchor={nrLayout === 'margin' || nrLayout === 'sideways' ? nrCatchUpAnchor(book.chapterNumber) : undefined}
        bookId={book.bookId || 'bible'} editionKey={readerEditionKey} bookTitle={book.bookTitle}
        chapters={book.chapters} sections={book.sections}
        chapterNumber={book.chapterNumber} chapterTitle={book.chapterTitle}
        paragraphIndex={Math.max(0, placeRef.current.paragraphIndex)}
        completed={finishedChapters.has(book.chapterNumber)}
        paragraphs={readerParagraphs}
        form={getLibraryMeta(book.bookId || 'bible')?.form ?? null}
        chapterPercent={nr?.nrDisplayPin()?.chapterPercent ?? (nrCentredScroll ? continuousPlacePercent() : undefined) ?? chapterProgress.percent}
        own={userBook ? { hex: userBook.hex, chapters: userBook.edition.chapters, title: OWN_CATCH_UP_ENTRY_TITLE } : undefined}
        readToken={userBook ? ownCatchUpToken : readSupabaseAccessToken}
        onClose={() => setSuperSheet(null)}
        field={shown => <WithDraft store={draftStore}>{draft => <nrAi.NrAskField noTalk={nrLayout === 'phone' || nrLayout === 'sideways'} big={nrLayout === 'phone'} value={draft}
          onChange={text => { dictation.stop(); setDraft(text) }}
          onSend={question => {
            const key = `catchup:${catchUpOpenedAt}`
            const conversationId = `mc_react_${catchUpOpenedAt}`
            const text = shown()
            if (pillCardKeptRef.current !== key && text) { ask.keepExplanation(CATCH_UP_TITLE, text, Math.max(0, placeRef.current.paragraphIndex), { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber }, conversationId); pillCardKeptRef.current = key }
            dictation.stop()
            void ask.sendTyped(question, undefined, undefined, { conversationId, onAccepted: () => setDraft('') })
          }}
          onMic={handleMic} micOn={dictation.state !== 'idle'}
          onTalk={() => { dictation.stop(); continueCatchUp('talk', shown()) }} disabled={ask.typedLoading} />}</WithDraft>}
        thread={pillCardThread(catchUpOpenedAt, nrCardsWaitWhole)}
      />}
      {!frontispieceVisible && superSheet === 'catchup' && !continuousReader && !userBook && !book.chaptersProvisional && !nrAi && (
        // Read-only over the reader: it takes the place once, at open, and never writes one.
        <LabCatchUpSheet
          bookId={book.bookId || 'bible'} editionKey={readerEditionKey} bookTitle={book.bookTitle}
          chapters={book.chapters} sections={book.sections}
          chapterNumber={book.chapterNumber} paragraphIndex={Math.max(0, placeRef.current.paragraphIndex)}
          completed={finishedChapters.has(book.chapterNumber)}
          form={getLibraryMeta(book.bookId || 'bible')?.form ?? null}
          readToken={readSupabaseAccessToken}
          onClose={() => setSuperSheet(null)}
          onChat={text => continueCatchUp('chat', text)}
          onTalk={text => continueCatchUp('talk', text)}
          onTopUp={() => setSuperSheet('account')}
          card={marginPhone ? { label: phoneCardLabel(ui(catchUpAsSummary ? 'card.summary' : 'card.catchUp')) } : undefined}
          {...(showPhoneChrome ? catchUpFollowProps : {})}
        />
      )}
      {!frontispieceVisible && bookAction && (!continuousReader || (nrAi && nrFrontShown)) && (() => {
        // The whole book's Primer or Summary (start actions): a card over the page, which it never moves.
        const title = book.bookTitle || 'This book'
        const name = bookAction.kind === 'primer' ? BOOK_PRIMER_TITLE : bookAction.kind === 'characters' ? BOOK_CHARACTERS_TITLE : BOOK_SUMMARY_TITLE
        const keep = (text: string, conversationId?: string) => { if (!text) return false; ask.keepExplanation(`${name} · ${title}`, text, Math.max(0, placeRef.current.paragraphIndex), { bookId: book.bookId || 'bible', chapterNumber: book.chapterNumber }, conversationId); return true }
        const shownName = ui(bookAction.kind === 'primer' ? 'card.primer' : bookAction.kind === 'characters' ? 'card.characters' : 'card.summary')
        const newBookCard = nrAi && bookAction.kind !== 'summary' ? nrAi : null
        const phoneFollow = showPhoneChrome ? {
          follow: (shown: () => string) => pillCardFollow(`book:${bookAction.openedAt}`, conversationId => keep(shown(), conversationId), () => continueCatchUp('talk', shown()), bookAction.openedAt, !!newBookCard),
          thread: pillCardThread(bookAction.openedAt, !!newBookCard),
        } : {}
        const close = () => setBookAction(null)
        if (bookAction.kind === 'primer' || bookAction.kind === 'characters') return <LabBookPrimerSheet key={bookAction.openedAt} view={bookAction.kind} peopleInPrimer={!nr} bookId={book.bookId || 'bible'} bookTitle={title} language={replyCode} onClose={close}
          renderCard={newBookCard ? (body, field) => <newBookCard.NrAiCard kind={bookAction.kind === 'primer' ? 'primer' : 'character'}
            placement={showPhoneChrome ? 'sheet' : 'panel'} label={shownName} mark={false}
            onClose={() => { dictation.stop(); close() }} field={field}>{body}</newBookCard.NrAiCard> : undefined}
          card={marginPhone ? { label: `${shownName} · ${title}` } : undefined} {...phoneFollow} />
        if (userBook) return <LabOwnCatchUpSheet key={bookAction.openedAt} wholeBook bookHex={userBook.hex} bookTitle={book.bookTitle} chapters={userBook.edition.chapters}
          chapterNumber={book.chapterNumber} paragraphIndex={0} completed readToken={ownCatchUpToken} onClose={close}
          onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)} onTopUp={() => { close(); setSuperSheet('account') }} {...phoneFollow} />
        return <LabCatchUpSheet key={bookAction.openedAt} wholeBook bookId={book.bookId || 'bible'} editionKey={readerEditionKey} bookTitle={book.bookTitle}
          chapters={book.chapters} sections={book.sections} chapterNumber={book.chapterNumber} paragraphIndex={0} completed={false}
          readToken={readSupabaseAccessToken} onClose={close} onChat={text => continueCatchUp('chat', text)} onTalk={text => continueCatchUp('talk', text)}
          onTopUp={() => { close(); setSuperSheet('account') }} card={marginPhone ? { label: `${shownName} · ${title}` } : undefined} {...phoneFollow} />
      })()}
      {!frontispieceVisible && chapterNotes && !continuousReader && legacyChapterCards && (
        <LabChapterNotesSheet
          key={JSON.stringify(chapterNotes.request)}
          request={chapterNotes.request}
          own={chapterNotes.own}
          title={chapterNotes.title}
          onClose={() => setChapterNotes(null)}
          onChat={(title, beats) => continueChapterNotes('chat', title, beats)}
          onTalk={(title, beats) => continueChapterNotes('talk', title, beats)}
          readToken={readSupabaseAccessToken}
          onTopUp={() => { setChapterNotes(null); setSuperSheet('account') }}
          card={marginPhone}
          {...(showPhoneChrome ? {
            follow: (beats: ChapterNotesBeat[] | null) => pillCardFollow(`notes:${notesOpenedAt}`,
              conversationId => { if (!beats) return false; ask.keepExplanation(chapterNotes.title, chapterNotesText(chapterNotes.title, beats), Math.max(0, placeRef.current.paragraphIndex), { bookId: chapterNotes.request.bookId, chapterNumber: chapterNotes.request.chapterNumber || book.chapterNumber }, conversationId); return true },
              () => continueChapterNotes('talk', chapterNotes.title, beats), notesOpenedAt),
            thread: pillCardThread(notesOpenedAt),
          } : {})}
        />
      )}
      {!frontispieceVisible && chapterNotes && nrAi && nrChapterCard && <nrAi.NrChapterNotesCard account={nrAiAccount}
        key={`${JSON.stringify(chapterNotes.request)}:${nrChapterCard.at}`}
        request={chapterNotes.request}
        kind={nrChapterCard.kind}
        own={chapterNotes.own}
        scopeLabel={nrWholeSummary ? book.bookTitle || undefined : bookScopeName(chapterNotes.request.scope) ?? undefined}
        // On the front sheets show the Summary above the title, never behind it in the notes column.
        placement={nrWholeSummary && nrLayout !== 'phone' && (nrFrontShown || nrLayout !== 'margin' || nrCentredScroll) ? 'panel' : nrAi.nrCardPlacement(nrLayout, nrCentredScroll)}
        anchor={nrWholeSummary ? nrWholeSummaryAnchor(chapterNotes.request.chapterNumber) : nrChapterCardAnchor(nrChapterCard)}
        onClose={() => {
          if (nrHalfShown && chapterNotes.titlePage) setNrHalfPage(null)
          setChapterNotes(null)
        }}
        onReady={continuousReader ? beats => {
          const text = chapterNotesText(chapterNotes.title, beats)
          if (!text.trim()) return
          // A whole book's card is its own entry, never chapter 1's.
          const id = nrUnitCardIdRef.current()!
          const existing = ask.conversations.find(item => item.card?.id === id)
          if (existing?.messages.find(message => message.role === 'assistant')?.content === text) return
          const anchorPara = nrChapterCard.at === 'end' ? Math.max(0, book.paragraphs.length - 1) : 0
          ask.saveCard({
            source: userBook ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' } : { kind: 'catalogue', bookId: book.bookId || 'bible' },
            id,
            kind: nrChapterCard.kind === 'primer' ? 'primer' : 'recap',
            chapterNumber: nrChapterCard.chapterNumber,
            anchor: { editionKey: readerEditionKey, chapterNumber: nrChapterCard.chapterNumber, paragraphIndex: anchorPara, fromWord: 0, endParagraphIndex: anchorPara, toWord: 1 },
            text: '',
            turns: [{ role: 'assistant', content: text }],
            at: existing?.card?.at ?? Date.now(),
            u: Date.now(),
          })
        } : undefined}
        readToken={readSupabaseAccessToken}
        field={beats => <WithDraft store={draftStore}>{draft => <nrAi.NrAskField noTalk={nrLayout === 'phone' || nrLayout === 'sideways'} big={nrLayout === 'phone'} value={draft}
          onChange={text => { dictation.stop(); setDraft(text) }}
          onSend={question => {
            // The card draws its own conversation (pillCardThread): the follow-up is asked under it, with the beats kept first.
            const key = `notes:${notesOpenedAt}`
            const conversationId = `mc_react_${notesOpenedAt}`
            if (pillCardKeptRef.current !== key && beats) {
              ask.keepExplanation(chapterNotes.title, chapterNotesText(chapterNotes.title, beats), Math.max(0, placeRef.current.paragraphIndex), { bookId: chapterNotes.request.bookId, chapterNumber: chapterNotes.request.chapterNumber || book.chapterNumber }, conversationId)
              pillCardKeptRef.current = key
            }
            dictation.stop()
            void ask.sendTyped(question, undefined, undefined, { conversationId, onAccepted: () => setDraft('') })
          }}
          onMic={handleMic} micOn={dictation.state !== 'idle'}
          onTalk={() => { dictation.stop(); continueChapterNotes('talk', chapterNotes.title, beats) }}
          disabled={ask.typedLoading} />}</WithDraft>}
        thread={pillCardThread(notesOpenedAt, nrCardsWaitWhole)}
      />}
      {temporaryHold && holdRecovery && <div role="status" data-testid="edition-hold-recovery" style={{ padding: '12px 20px', borderBottom: '1px solid currentColor' }}>
        <strong>Preserved edition · recovery view</strong>
        <p>{TEMPORARY_HOLD_NOTICE} Your reading place and history will not advance in this view. Use Contents to access your highlights and notes.</p>
        <button type="button" onClick={() => setRecoveredHold(null)}>Review availability notice</button>{' '}
        <a href={privateLibraryDestination('/library', sharedReader)}>Return to the library</a>
      </div>}
      {readerLoadError && !nr && (
        <div className="lab-reader-load-error" role="alert" data-testid="lab-reader-load-error">
          <p>{readerLoadError}</p>
          {readerLoadAction && (
            <button type="button" className="lab-reader-load-action" data-testid="lab-reader-load-action"
              onClick={() => updatePrefs({ ...prefs, primaryEdition: readerLoadAction.primaryEdition, compareOpen: prefs.compareOpen && prefs.compareEdition !== readerLoadAction.primaryEdition })}>
              {readerLoadAction.label}
            </button>
          )}
          {privateBook ? <a href={privateLibraryDestination(USER_BOOKS_SHELF_URL, sharedReader)}>Return to your books</a> : <a href={privateLibraryDestination('/library', sharedReader)}>Return to the library</a>}
        </div>
      )}


      <div className="lab-body">
        {/* Welcome back on the phone (LabSavePlaceBox.tsx): a band between the top bar and the page. The page is measured
            in the room left under it, as for any change of the window's height, so the reader's place stays on screen. */}
        {showWelcomeBack && !nr && showPhoneChrome && !continuousReader && !(phoneAsk && !marginPhone) && <LabSavePlaceWelcome phone bookTitle={book.bookTitle}
          chapters={finishedChapters.size} goneKey={`${book.chapterNumber}:${readingPageIndex}`} onGone={closeWelcomeBack} />}
        {!(showPhoneChrome && phoneAsk && !marginPhone) && (
        <div
          className={`lab-page-wrap${showPhoneChrome && !measuredPaging && settleIndex != null && settleIndex <= readingPageIndex ? ' is-measuring-visible-page' : ''}${initialResolving ? ' is-resolving' : ''}${firstReveal ? ' is-first-reveal' : ''}${showPhoneChrome && mobileCompareEnabled ? ' can-swap' : ''}`}
          ref={pageWrapRef}
          data-testid="lab-page-wrap"
          aria-busy={initialResolving || undefined}
          {...(nr ? { role: 'main', 'data-nr-surface': nrLayout, 'data-nr-opening': nrChapterOneOnRight ? 'right' : undefined, 'data-nr-loading': nrLoadingChapter ? 'true' : undefined } : {})}
        >
          {nrSpreadLeaves && nr && (nrSingle
            // One page (S7b): the page the reader is on, with the right-hand page's running head (the chapter's name).
            ? <nr.NrPaneBook motion={nrBookMotion} progress={nr.bookStackProgress(bookPageEstimate.page, bookPageEstimate.totalPages)}
              leaf={{ runningHead: nrSpreadLeaves.left.runningHead == null ? null : nrChapterName(nrLoadingChapter?.title || book.chapterTitle), folio: nrSpreadLeaves.left.folio }} />
            : <nr.NrSpreadBook motion={nrBookMotion} left={nrSpreadLeaves.left} right={nrSpreadLeaves.right}
              frontispiece={(nrClosingSpread || (nrChapterOneOnRight && !nrFacesPartTitle && !nrOpensBibleBook)) && !privateBook && book.bookId !== 'bible' ? book.bookId || undefined : undefined}
              // Show-through (newReader/realism/showThrough.ts): the spread's pages as the paginator holds them. Read only.
              through={nrLayout === 'spread' ? { pages: readingPages, index: readingPageIndex, paragraphs: readerParagraphs, right: openingOnRight, first: nrChapterOneOnRight, blankReverse: nrChapterOneOnRight && privateBook,
                bibleTitle: nrOpensBibleBook, next: nextChapterOpening?.paragraphs ?? aheadText?.paragraphs,
                continuation: nextChapterOpening ? nextOpeningPage?.continuation : undefined } : null}
              // Book mode's opening: no read pages at the book's first page (the endpaper and flyleaf are cut to it).
              progress={nrDelight ? 0 : nr.bookStackProgress(bookPageEstimate.page, bookPageEstimate.totalPages)} />)}
          {/* Compare (S7): the two pages' text blocks, named as the book's text for the checks (STATE-PAGE.md § 6): the
              aligned rows themselves lie in one grid across both pages (production's is-aligned-compare). */}
          {nrSpreadLeaves && nr && nrLayout === 'compare' && <nr.NrCompareRegions />}
          {nrEndOnRight && book3dOn() && nrOpening && <nrOpening.NrEndLeaf key={book.bookId} note={nrFinish(book.chapterNumber).note} onSave={(note, more) => highlightsApi.setChapterNote(book.chapterNumber, note, { undoable: !more })} />}
          {nrClosingSpread && !book3dOn() && <button type="button" className="nr-end-previous" aria-label={ui('nr.end.return')}
            onClick={() => setNrEndOpen(false)}>←</button>}
          {nrEndShown && !showPhoneChrome && nrEndPage}
          {nr && nrPhoneEditionWait && <div className="nr-phone-edition-wait">
            <nr.NrLoadingLeaf title={book.chapterTitle} withHead={false} lines={48} />
          </div>}
          {nr && nrRelayoutWait && !nrLoadingChapter && (showPhoneChrome
            ? <div className="nr-phone-edition-wait"><nr.NrLoadingLeaf title={book.chapterTitle} withHead={false} lines={48} /></div>
            : <div className={`nr-loading-layer is-relayout${nrSingle ? ' is-single' : ''}${nrChapterLaying && !nrSpreadLeaves?.left.blank ? '' : ' is-same'}${nrChapterLaying || nrLaidOutInScroll.current ? ' is-soon' : ''}${nrLaidOutInScroll.current && nrLaidOutInScroll.current !== window.innerWidth ? ' is-turned' : ''}${nrLateChapter.current === book.chapterNumber ? ' is-late' : ''}`}>
              <nr.NrLoadingLeaf title={book.chapterTitle} withHead={nrChapterLaying} lines={nrSingle ? 48 : 24} />
              {/* The book's first chapter stands on the right, across from the engraving. */}
              {!nrSingle && <nr.NrLoadingLeaf title={book.chapterTitle} withHead={nrChapterLaying && !!nrSpreadLeaves?.left.blank} lines={24} />}
            </div>)}
          {nrSpreadLeaves && nr && nrLoadingChapter && <div className="nr-loading-layer">
            <nr.NrLoadingLeaf title={nrLoadingChapter.title} withHead lines={24} />
            <nr.NrLoadingLeaf title={nrLoadingChapter.title} withHead={false} lines={24} />
          </div>}
          {desktopCompareActive && !nr && <div className="lab-compare-divider" aria-hidden="true"><span>Compare</span></div>}
          {modern.wait && !readerLoadError && !chapterCoverTitle && (nr ? (
            // The new reader's wait page (S7, N-53): production's wait, drawn on the right-hand page.
            <nr.NrModernWait wait={modern.wait} bookTitle={nrBookTitle} chapterTitle={book.chapterTitle} phone={showPhoneChrome}
              onReadOriginal={modernReadOriginal} />
          ) : (
            <LabModernWait
              wait={modern.wait}
              bookTitle={book.bookTitle}
              chapterTitle={book.chapterTitle}
              onReadOriginal={modernReadOriginal}
            />
          ))}
          {/* Reading the original meanwhile, the folio names it (readingFootLabel); once Modern
              English is ready here, one notice switches (dismissed for this chapter: the folio stays). */}
          {modernReadyShown && !nr && (
            <LabModernReadyNotice
              onDismiss={() => setModernNoteDismissed(`${book.bookId}:${book.chapterNumber}`)}
              onSwitch={modernSwitchBack}
            />
          )}
          {/* The version just swapped to, named for about a second and then
              gone. It sits on the page the reader landed on, every swap, and
              never stays: the page carries no running head. */}
          {showPhoneChrome && versionPill && (
            <div
              key={versionPill.nonce}
              className="lab-v2-version-pill"
              data-testid="lab-v2-version-pill"
              role="status"
            >
              {versionPill.label}
            </div>
          )}
          {chapterCoverTitle ? (
            <LabChapterCover
              title={chapterCoverTitle}
              series={book.bookTitle}
              editionLabel={book.editionLabel}
              ground={getBook(book.bookId || 'bible')?.coverColor}
              accent={getBook(book.bookId || 'bible')?.coverAccent}
              onPageTurn={(direction) => {
                if (direction > 0) {
                  setReaderControlsVisible(true)
                  goNext()
                } else {
                  goPrev()
                }
              }}
              onToggleControls={() => setReaderControlsVisible(visible => !visible)}
              verticalSwipeTurns={showPhoneChrome}
              bare={!!nrCompareHalf}
            />
          ) : bookScroll && bookScrollUnitNow ? ((initialResolving && !nr) || handoffWritesSuspended ? null : <BookScrollReader
            cards={marginConversations.flatMap(item => item.card?.anchor && cardInMargin(item.card.kind, item.messages) ? [{ id: item.id, paragraphIndex: item.card.anchor.paragraphIndex, wordIndex: item.card.anchor.fromWord,
              label: `${item.card.kind.charAt(0).toUpperCase() + item.card.kind.slice(1)} · ${item.card.text || book.chapterLabel}`, onOpen: () => toggleMargin(item.id) }] : [])}
            key={`${continuousEpoch.bookId}/${continuousEpoch.editionKey}/${bookScrollUnitNow.key}`}
            unit={bookScrollUnitNow}
            texts={bookScrollTexts.texts}
            onRequestChapters={bookScrollTexts.request}
            bookHighlights={bookScrollHighlights}
            bookCards={bookScrollCards}
            cardOpen={desktopOpenId != null}
            onJumpChapter={(number, anchor) => { setNotebookReturn(null); holdContinuousPlace(); void goToChapter(number, 'start', false, anchor, !!anchor) }}
            onCrossChapter={(number, anchor) => {
              // The reading line is in another chapter of the unit: that chapter becomes the reader's own, at the
              // word on the line. Never behind an overlay, during a restore, or while narration reads this chapter
              // (unless the reader acted on that chapter: a pill, a selection or one of its cards).
              const explicit = explicitAdoption.current
              explicitAdoption.current = false
              if (!continuousReady || placeWritesSuspended || (listen.playing && !explicit) || number === book.chapterNumber) return
              if (!bookScrollUnitNow.chapters.some(chapter => chapter.number === number)) return
              void goToChapter(number, 'start', false, anchor, true)
            }}
            controlRef={bookScrollControl}
            onPaintedChange={setBookScrollPainted}
            onLineChapter={setBookScrollLineChapter}
            onSelectInChapter={(number, range, x, y) => actOnChapter(number, () => bookScrollActs.current.handleSelectRange(range, x, y))}
            neighbourEnd={number => <MarginPhoneContext.Provider value={marginPills ? { ...marginPills, onQuiz: anchor => actOnChapter(number, () => quizChapterRef.current(anchor), 'end') } : null}>
              <LabChapterEnd chapterTitle={book.chapters.find(chapter => chapter.number === number)?.title} chapterNumber={number}
                hasNext={nextLabChapter(book.chapters, number) != null}
                onContinue={() => { const next = nextLabChapter(book.chapters, number); if (next != null) void goToChapter(next, 'start') }} busy={ask.typedLoading}
                onDiscuss={() => actOnChapter(number, () => bookScrollActs.current.openChapterNotes('end', number, 'pill'), 'end')}
                onNote={pill => actOnChapter(number, () => openChapterNoteRef.current(number, pill), 'end')} />
            </MarginPhoneContext.Provider>}
            epoch={continuousEpoch}
            anchor={continuousAnchor}
            onVisible={onContinuousVisible}
            onScreenTurn={countContinueTurn}
            onLanded={onContinuousLanded}
            onTail={onContinuousTail}
            onReadToEnd={onContinuousReadToEnd}
            onUserBrowse={() => {
              // The Margin reader has no pages, so "Continue from last position" (shown while on
              // page one) would never leave: reading on yourself dismisses it (5 Nov 2026).
              // The new reader's quiet line stays at the margin reader's foot until it is used or the chapter is left.
              if (!nr) {
                setRecentChapterReturn(null)
                setNotebookReturn(null)
                setFurtherPlace(null)
              }
              if (!listen.playing) return
              browseWhileListeningRef.current = true
              setBrowseWhileListening(true)
            }}
            passage={{
              chapterTitle: book.chapterTitle,
              paragraphs: book.paragraphs,
              chapterNumber: book.chapterNumber,
              footnotes: chapterFootnotes,
              onFootnote: showFootnote,
              onOpenFigure: setFigureCard,
              highlights: nrWithCross(highlightsApi.chapterHighlights),
              selectingRange: selectionPopup?.chapterNumber === book.chapterNumber ? selectionPopup.range : null,
              onSelectRange: handleSelectRange,
              onSelectingChange: handleSelectingChange,
              onPreviewChapter: () => openChapterNotes('primer', book.chapterNumber, 'pill'),
              chapterActionsBusy: ask.typedLoading,
              chapterEnd: <LabChapterEnd chapterTitle={book.chapterTitle} chapterNumber={book.chapterNumber}
                hasNext={nextLabChapter(book.chapters, book.chapterNumber) != null}
                onContinue={goNext} busy={false}
                onDiscuss={() => openChapterNotes('end', book.chapterNumber, 'pill')}
                onNote={pill => openChapterNoteRef.current(book.chapterNumber, pill)}
                finishedCard={finishedCard} />,
              follow: nrFollow,
              followParagraphs: listen.followParagraphs,
              playing: listen.playing || nrPausedPaint,
              browseWhileListening,
              onSeekToWord: listen.playing || listen.pending ? seekAudioToWord : undefined,
              inlineHearingPaint: showHearing && listen.playing || nrPausedPaint,
              markedIndexes,
              onMark: handleMark,
              focusParagraph,
              discussedParagraph: desktopVoiceOpen ? callParagraph : null,
              layoutKey: readerLayoutKey,
            }}
          />) : continuousReader ? ((initialResolving && !nr) || handoffWritesSuspended ? null : <ContinuousReader
            cards={marginConversations.flatMap(item => item.card?.anchor && cardInMargin(item.card.kind, item.messages) ? [{ id: item.id, paragraphIndex: item.card.anchor.paragraphIndex, wordIndex: item.card.anchor.fromWord,
              label: `${item.card.kind.charAt(0).toUpperCase() + item.card.kind.slice(1)} · ${item.card.text || book.chapterLabel}`, onOpen: () => toggleMargin(item.id) }] : [])}
            bookMap={(book.bookId || 'bible') === 'bible' ? undefined : { chapters: book.chapters, chapterNumber: book.chapterNumber, onJumpChapter: (number, anchor) => { if (anchor) openContentsPassage({ chapterNumber: number, ...anchor }); else void goToChapter(number, 'start') } }}
            key={`${continuousEpoch.bookId}/${continuousEpoch.editionKey}/${continuousEpoch.chapterNumber}/${continuousEpoch.navigation}`}
            epoch={continuousEpoch}
            anchor={continuousAnchor}
            onVisible={onContinuousVisible}
            onScreenTurn={countContinueTurn}
            onLanded={onContinuousLanded}
            onTail={onContinuousTail}
            onReadToEnd={onContinuousReadToEnd}
            onUserBrowse={() => {
              // The Margin reader has no pages, so "Continue from last position" (shown while on
              // page one) would never leave: reading on yourself dismisses it (5 Nov 2026).
              // The new reader's quiet line stays at the margin reader's foot until it is used or the chapter is left.
              if (!nr) {
                setRecentChapterReturn(null)
                setNotebookReturn(null)
                setFurtherPlace(null)
              }
              if (!listen.playing) return
              browseWhileListeningRef.current = true
              setBrowseWhileListening(true)
            }}
            passage={{
              chapterTitle: book.chapterTitle,
              paragraphs: book.paragraphs,
              chapterNumber: book.chapterNumber,
              footnotes: chapterFootnotes,
              onFootnote: showFootnote,
              onOpenFigure: setFigureCard,
              highlights: nrWithCross(highlightsApi.chapterHighlights),
              selectingRange: selectionPopup?.chapterNumber === book.chapterNumber ? selectionPopup.range : null,
              onSelectRange: handleSelectRange,
              onSelectingChange: handleSelectingChange,
              onPreviewChapter: () => openChapterNotes('primer', book.chapterNumber, 'pill'),
              chapterActionsBusy: ask.typedLoading,
              chapterEnd: <LabChapterEnd chapterTitle={book.chapterTitle} chapterNumber={book.chapterNumber}
                hasNext={nextLabChapter(book.chapters, book.chapterNumber) != null}
                onContinue={goNext} busy={false}
                onDiscuss={() => openChapterNotes(CHAPTER_SUMMARY_KIND, book.chapterNumber, 'pill', 'summary', 'end')}
                onNote={pill => openChapterNoteRef.current(book.chapterNumber, pill)}
                finishedCard={finishedCard} />,
              follow: nrFollow,
              followParagraphs: listen.followParagraphs,
              playing: listen.playing || nrPausedPaint,
              browseWhileListening,
              onSeekToWord: listen.playing || listen.pending ? seekAudioToWord : undefined,
              inlineHearingPaint: showHearing && listen.playing || nrPausedPaint,
              markedIndexes,
              onMark: handleMark,
              focusParagraph,
              discussedParagraph: desktopVoiceOpen ? callParagraph : null,
              layoutKey: readerLayoutKey,
            }}
          />) : (nrPassageRef.current = <LabPassage
            plannedHyphens={measuredPaging && !desktopPaging}
            pendingLayout={measuredPaging && ((nativeMeasuredContent !== readerParagraphs && nativeHeadContent !== readerParagraphs) || desktopPaging && desktopMeasuredKey !== desktopLayoutKey)}
            onPreviewChapter={() => openChapterNotes('primer', book.chapterNumber, 'pill')}
            chapterActionsBusy={ask.typedLoading}
            chapterEnd={showChapterEnd ? passageChapterEnd() : undefined}
            desktopSpread={desktopSpread}
            selectionChapters={desktopSpread && !desktopCompareActive ? selectionChapters : undefined}
            onCrossChapterSelect={desktopSpread && !desktopCompareActive ? selectAcrossChapters : undefined}
            onCrossChapterSelecting={setCrossSelecting}
          nextChapterOpening={showChapterEnd && nextChapterOpening ? {
              ...nextChapterOpening,
              highlights: highlightsApi.highlights,
              selectingRange: crossChapterRange(nextChapterOpening.chapterNumber) ?? (selectionPopup?.range && selectionPopup.chapterNumber === nextChapterOpening.chapterNumber ? { ...selectionPopup.range, lookupWord: popupMode === 'define' ? selectionPopup.defineText : undefined } : null),
              onSelectRange: (range, x, y, side, intent, id) => handleSelectRange(range, x, y, side, intent, id, {
                chapterNumber: nextChapterOpening.chapterNumber, chapterLabel: nextChapterOpening.title, paragraphs: nextChapterOpening.paragraphs,
              }),
              onPrimer: privateBook ? undefined : () => openChapterNotes('primer', nextChapterOpening.chapterNumber),
            } : undefined}
            previousChapterEnding={openingOnRight && carriedEndingCurrent ? {
              ...carriedEndingCurrent, highlights: highlightsApi.highlights,
              selectingRange: crossChapterRange(carriedEndingCurrent.chapterNumber) ?? (selectionPopup?.chapterNumber === carriedEndingCurrent.chapterNumber ? selectionPopup.range : null),
              onSelectRange: (range, x, y, side, intent, id) => handleSelectRange(range, x, y, side, intent, id, {
                chapterNumber: carriedEndingCurrent.chapterNumber, chapterLabel: carriedEndingCurrent.title, paragraphs: carriedEndingCurrent.paragraphs,
              }),
            } : undefined}
            nextReadingPage={desktopSpread && !openingOnRight ? readingPages[readingPageIndex + 1] : undefined}
            alignCompare={desktopPaging}
            chapterTitle={book.chapterTitle}
            paragraphs={readerParagraphs}
            compareParagraphs={book.compareParagraphs}
            compare={desktopCompareActive && desktopCompareEnabled}
            mode="reading"
            follow={(showHearing && listen.playing || pausedTransportVisible && !listen.playing && !mobileCompareActive && !(nr && listen.pending) || nrPausedPaint) ? nrFollow : { kind: 'none' }}
            followParagraphs={listen.followParagraphs}
            clips={listen.clips}
            playing={listen.playing || nrPausedPaint}
            clipIndex={listen.clipIndex}
            currentTime={listen.currentTime}
            speed={listen.speed}
            browseWhileListening={browseWhileListening}
            inlineHearingPaint={pausedTransportVisible && !listen.playing && !mobileCompareActive && !(nr && listen.pending) || showHearing && listen.playing || nrPausedPaint}
            onSeekToWord={listen.playing || listen.pending || (pausedTransportVisible && !mobileCompareActive) ? seekAudioToWord : undefined}
            onTogglePlay={() => {
              if (listen.isPending() || listen.playing) listen.pause()
              else if (listen.src) listen.resume()
              else void listen.start()
            }}
            onSeek={listen.seek}
            onCycleSpeed={listen.cycleSpeed}
            hideTransport
            markedIndexes={mobileCompareActive ? new Set<number>() : markedIndexes}
            onMark={mobileCompareActive ? undefined : handleMark}
            focusParagraph={focusParagraph}
            discussedParagraph={desktopVoiceOpen ? callParagraph : null}
            peek={chrome === 'hearing' && peekBook}
            readingPage={readingPage}
            chapterPages={readingPages}
            layoutKey={readerLayoutKey}
            highlights={mobileCompareActive ? highlightsApi.compareHighlights : nrWithCross(highlightsApi.chapterHighlights)}
            keyboardSelection
            compareHighlights={highlightsApi.compareHighlights}
            chapterNumber={book.chapterNumber}
            footnotes={chapterFootnotes}
            onFootnote={showFootnote}
            onOpenFigure={setFigureCard}
            selectingRange={crossChapterRange(book.chapterNumber) ?? (selectionPopup?.range && selectionPopup.chapterNumber === book.chapterNumber ? { ...selectionPopup.range, lookupWord: popupMode === 'define' ? selectionPopup.defineText : undefined } : null)}
            selectingComparison={desktopCompareActive && selectionPopup?.side === 'compare'}
            tapZones={pageTurnAffordance.tapZones}
            verticalSwipeTurns={showPhoneChrome}
            onSelectRange={phoneAsk ? undefined : handleSelectRange}
            onSelectingChange={phoneAsk ? undefined : handleSelectingChange}
            onSelectionPageTurn={!phoneAsk && !selectionPopup && !mobileCompareActive && !desktopCompareActive ? turnPage : undefined}
            onSelectionExtendTurn={desktopSpread && !phoneAsk && !desktopCompareActive ? turnPage : undefined}
            onPageTurn={labPageTurnSurfaceEnabled({
              phoneChrome: showPhoneChrome,
              buttons: pageTurnAffordance.buttons,
              tapZones: pageTurnAffordance.tapZones,
              askOpen: phoneAsk,
              selectionOpen: selectionPopup != null,
            })
              ? (direction) => {
                  setReaderControlsVisible(false)
                  turnPage(direction)
                }
              : undefined}
            onToggleControls={showPhoneChrome && !phoneAsk && !selectionPopup
              ? () => setReaderControlsVisible(visible => !visible)
              : undefined}
          />)}
          {desktopPaging && !chapterCoverTitle && !initialResolving && desktopMeasuredKey === desktopLayoutKey && nativeMeasuredContent === readerParagraphs && <div className="lab-desktop-page-footers" data-testid="lab-desktop-page-footers">
            <span>{desktopCompareActive && <b>{bookEditions.find(edition => edition.key === prefs.primaryEdition)?.style === 'original' ? 'Original' : 'Read'} · {primaryEditionLabel}</b>}<span>{labPageFolio(openingOnRight && carriedEndingCurrent ? carriedEndingCurrent.folio : bookPageEstimate.page)}</span></span>
            <span>{desktopCompareActive ? <><b>{editionLabelFor(prefs.compareEdition, allBookEditions).replace(/^Modern English$/i, 'Tinct Modern English')}</b><span>{labPageFolio(bookPageEstimate.page)}</span></> : openingOnRight ? <span>{labPageFolio(bookPageEstimate.page)}</span> : chapterProgress.currentPage < chapterProgress.totalPages ? <span>{labPageFolio(bookPageEstimate.page + 1)}</span> : null}</span>
          </div>}
          {!chapterCoverTitle && measuredPaging && !desktopPaging && (
            <LabNativePaginator
              fillPages
              chapterActions hasNextChapter={canNextChapter}
              chapterTitle={book.chapterTitle}
              paragraphs={readerParagraphs}
              editionKey={readerEditionKey}
              language={userBook ? userBookLangAttribute(userBook.edition) : undefined}
              layoutKey={layoutKeyFor(readerEditionKey)}
              keepPages={pageFreeze && pageFreeze.content === readerParagraphs && pageFreeze.layoutKey === nativeLayoutKey ? pageFreeze.pages : undefined}
              keepShellHeight={pageFreeze && pageFreeze.content === readerParagraphs && pageFreeze.layoutKey === nativeLayoutKey ? pageFreeze.shell : undefined}
              // The reader's first page of this visit: shown before the rest
              // of its chapter is laid out (applyNativePages takes it only
              // when that page is where the reader lands).
              headFirst={(!firstPageShown || (nrPhonePaged && enteredForwardRef.current === book.chapterNumber)) && !mobileCompareActive}
              progressRef={nativeMapProgressRef}
              onPages={applyNativePages}
            />
          )}
          {!chapterCoverTitle && desktopPaging && <LabDesktopPaginator
            chapterActions hasNextChapter={canNextChapter}
            chapterTitle={book.chapterTitle} paragraphs={readerParagraphs}
            comparison={desktopCompareActive && desktopCompareEnabled ? book.compareParagraphs : undefined}
            editionKey={readerEditionKey}
            language={userBook ? userBookLangAttribute(userBook.edition) : undefined}
            layoutKey={desktopLayoutKey} onPages={applyDesktopPages}
          />}
          {/* The new reader's next chapter, laid out ahead while the reader is still near this chapter's end (speed pass,
              10 Dec 2026): the same props the chapter's own paginator will have after the crossing, pages kept only in
              the paginators' shared map. Not in Compare (its pairs are measured per pane). */}
          {nrAheadSeam && <NewReaderSeamContext.Provider value={nrAheadSeam}>
          {!chapterCoverTitle && aheadCurrent && measuredPaging && !desktopPaging && !mobileCompareActive && <LabNativePaginator
            fillPages
            chapterActions hasNextChapter={nextLabChapter(book.chapters, aheadChapterNumber!) != null}
            chapterTitle={aheadCurrent.title}
            paragraphs={aheadCurrent.paragraphs}
            editionKey={readerEditionKey}
            layoutKey={layoutKeyFor(readerEditionKey, aheadChapterNumber!)}
            onPages={showPhoneChrome ? keepAheadPages : ignoreAheadPages}
          />}
          {!chapterCoverTitle && aheadCurrent && !nrLaying && desktopPaging && !desktopCompareActive && <LabDesktopPaginator
            chapterActions hasNextChapter={nextLabChapter(book.chapters, aheadChapterNumber!) != null}
            chapterTitle={aheadCurrent.title} paragraphs={aheadCurrent.paragraphs}
            editionKey={readerEditionKey}
            layoutKey={`${layoutKeyFor(readerEditionKey, aheadChapterNumber!)}:${desktopCompareActive}:${book.bookId}${nrPane ? `:nr-${nrPane}` : ''}`}
            onPages={(pages, content, _key, _capacity, endInFooter) => { if (content === aheadCurrent.paragraphs) keepSpreadMap(aheadChapterNumber!, aheadCurrent.title, content, pages, endInFooter) }}
          />}
          </NewReaderSeamContext.Provider>}
          {/* A chapter the spread beside this one needs (nrSpreadBeside): measured as it will be when it is the live one. */}
          {nrSeam && nrLaying && desktopPaging && !desktopCompareActive && !chapterCoverTitle && <NewReaderSeamContext.Provider value={{ ...nrSeam, liveChapter: nrLaying.number, nextFacing: false }}>
            <LabDesktopPaginator
              chapterActions hasNextChapter={nextLabChapter(book.chapters, nrLaying.number) != null}
              chapterTitle={nrLaying.title} paragraphs={nrLaying.paragraphs}
              editionKey={readerEditionKey}
              language={userBook ? userBookLangAttribute(userBook.edition) : undefined}
              layoutKey={`${layoutKeyFor(readerEditionKey, nrLaying.number)}:${desktopCompareActive}:${book.bookId}${nrPane ? `:nr-${nrPane}` : ''}`}
              onPages={(pages, content, _key, _capacity, endInFooter) => {
                if (content !== nrLaying.paragraphs) return
                keepSpreadMap(nrLaying.number, nrLaying.title, content, pages, endInFooter)
                setNrSpreadMapped(nrLaying.key)
              }}
            />
          </NewReaderSeamContext.Provider>}
          {/* The chapter before, laid out while the reader rests on this one's first page (phone; nrEndings). */}
          {nrSeam && behindCurrent && !chapterCoverTitle && !mobileCompareActive && <NewReaderSeamContext.Provider value={{ ...nrSeam, liveChapter: behindCurrent.number, nextFacing: false }}>
            <LabNativePaginator
              fillPages
              chapterActions hasNextChapter
              chapterTitle={behindCurrent.title}
              paragraphs={behindCurrent.paragraphs}
              editionKey={readerEditionKey}
              layoutKey={layoutKeyFor(readerEditionKey, behindCurrent.number)}
              onPages={keepBehindPages}
            />
          </NewReaderSeamContext.Provider>}
          {/* The next chapter's first leaf, measured only near this chapter's end. */}
          {!chapterCoverTitle && nextOpeningCurrent && !nrOpeningMapped && readingPages.length > 0 && readingPageIndex >= readingPages.length - 4 && <LabDesktopPaginator
            chapterActions hasNextChapter pageLimit={2}
            chapterTitle={nextOpeningCurrent.title} paragraphs={nextOpeningCurrent.paragraphs}
            editionKey={readerEditionKey}
            language={userBook ? userBookLangAttribute(userBook.edition) : undefined}
            layoutKey={nextOpeningLayoutKey} onPages={applyNextOpeningPages}
          />}
          {/* The standby edition, measured in the same box while nobody is
              looking at it. It writes a ref and touches no state, so it can
              never paint; the swap reads it and commits the incoming page in
              one go instead of showing an estimate and correcting it. */}
          {/* After the reader's own map is whole: a head-first chapter lays its rest out first. */}
          {!chapterCoverTitle && measuredPaging && mobileCompareEnabled && standbyParagraphs.length > 0 && !headFirstOnScreen && (
            <LabNativePaginator
              fillPages
              chapterActions hasNextChapter={canNextChapter}
              chapterTitle={book.chapterTitle}
              paragraphs={standbyParagraphs}
              layoutKey={standbyKey}
              onPages={applyStandbyPages}
            />
          )}
          {!continuousReader && !chapterCoverTitle && !measuredPaging && settleIndex != null && draftPages[settleIndex] && (
            <div
              className="lab-page-measure"
              ref={measureHostRef}
              aria-hidden="true"
              key={`${settleIndex}-${draftPages[settleIndex].from}-${draftPages[settleIndex].to}`}
            >
              <LabPageMeasurePaint
                chapterActions
                chapterTitle={book.chapterTitle}
                paragraphs={readerParagraphs}
                page={draftPages[settleIndex]}
                hearingPaint={false}
              />
            </div>
          )}
          {nr && nrCompareHalf && (['left', 'right'] as const).map(side => <nr.NrHalfTitle key={side} book={nrCompareHalf} side={side}
            onPrimer={(number, name) => openChapterNotesRef.current('primer', number, 'pill', undefined, undefined, true, name)} onSummary={(number, name) => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, number, 'pill', 'summary', undefined, true, name)} />)}
          {nrSpreadLeaves && nr && nrBibleBook && nrOpensBibleBook && nrChapterOneOnRight && !nrSingle && <nr.NrHalfTitle book={nrBibleBook} side="left"
            onPrimer={(number, name) => openChapterNotesRef.current('primer', number, 'pill', undefined, undefined, true, name)} onSummary={(number, name) => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, number, 'pill', 'summary', undefined, true, name)} />}
          {nrSpreadLeaves && nr && nrHalfTitleNext && !nrSingle && <nr.NrHalfTitle book={nrHalfTitleNext} side="right"
            onPrimer={(number, name) => openChapterNotesRef.current('primer', number, 'pill', undefined, undefined, true, name)} onSummary={(number, name) => openChapterNotesRef.current(CHAPTER_SUMMARY_KIND, number, 'pill', 'summary', undefined, true, name)} />}
          {nrSpreadLeaves && nr && nrPartHere && nrFacesPartTitle && nrChapterOneOnRight && !nrSingle && <nr.NrPartTitle part={nrPartHere} bookId={book.bookId || 'bible'} editionKey={readerEditionKey} />}
          {nrSpreadLeaves && nr && <nr.NrLeafTurn turn={pageTurn} hold={nrTurnHold} pull={nrPull} place={`${book.bookId}:${readerEditionKey}:${book.chapterNumber}:${readingPageIndex}`} />}
          {nr && nrFailKind && <nr.NrLoadError kind={nrFailKind} backChapter={book.chapterNumber} ownBook={privateBook}
            libraryHref={privateLibraryDestination(privateBook ? USER_BOOKS_SHELF_URL : '/library', sharedReader)}
            onChooseEdition={privateBook ? undefined : () => { setSuperMenuOpen(false); setSuperSheet('mainEdition') }}
            onRetry={() => { const failed = nrFailedChapterRef.current; setReaderLoadError(''); if (failed) void goToChapter(failed.number, failed.landing) }}
            onBack={() => { nrFailedChapterRef.current = null; setReaderLoadError('') }} />}
          {nr && nrLayout === 'phone' && <nr.NrPageSlide key={book.bookId} print={nrPrintNotes} turn={pageTurn} holdChapter={nrPhoneChapterWait} chapter={book.chapterNumber} neighbour={nrNeighbour} onEdge={nrEdgeTurn} chapterTurn={nrPhoneChapterTurnRef.current?.chapter === book.chapterNumber ? nrPhoneChapterTurnRef.current.direction : null} />}
        </div>
        )}
        {desktopVoiceOpen && !callMinimized && !nrChat && (
          <LabVoiceDesktopPanel
            view={callView}
            context={talkContext}
            getAssistantLevel={ask.getAssistantLevel}
            reducedMotion={reducedMotion}
            notice={askNoticeText}
            onMuteToggle={toggleCallMute}
            onEnd={endCall}
            onReconnect={reconnectCall}
            onMinimize={() => setCallMinimized(true)}
            talkSpeed={ask.talkSpeed}
            onTalkSpeedChange={ask.setTalkSpeed}
          />
        )}
        {desktopVoiceOpen && callMinimized && !nrChat && (
          <LabVoicePill
            view={callView}
            getAssistantLevel={ask.getAssistantLevel}
            reducedMotion={reducedMotion}
            onMuteToggle={toggleCallMute}
            onEnd={endCall}
            onReconnect={reconnectCall}
            onExpand={() => setCallMinimized(false)}
          />
        )}
        {((!showPhoneChrome && desktopAskOpen && !desktopVoiceOpen) || (phoneAsk && !marginPhone)) && askPaneElement}
      </div>

      <LabParagraphListen
        enabled={!nr && continuousReader && !showPhoneChrome && !listenPlaybackUnavailable && !selectionPopup && !frontispieceVisible && !initialResolving && !tocOpen
          && (listen.playing || listen.pending || pausedTransportVisible)}
        chapterNumber={book.chapterNumber}
        voice={(listen.playing || listen.pending || pausedTransportVisible) && listen.follow.kind !== 'none' && listenSource.bookId === (book.bookId || 'bible')
          ? { chapterNumber: listenSource.chapterNumber, paragraphIndex: listen.follow.paragraphIndex } : null}
        onListen={listenFromParagraph}
        offer={listenOffer}
      />
      <span className="lab-visually-hidden" role="status" aria-live="polite">{listen.loading ? 'Loading audio. Tap Play again to cancel.' : listen.buffering ? 'Loading audio.' : ''}</span>
      {!frontispieceVisible && <div className="lab-bottom-chrome" ref={bottomChromeRef} data-testid="lab-bottom-chrome" onPointerDown={() => { if (desktopPaging) setReaderControlsVisible(true) }}>
      {!nr && listen.narration.status === 'loading' && listen.narration.waiting && listen.pending && <div className="lab-narration-inline" role="status" data-testid="lab-narration-preparing">
        {/* The ring the Play button shows, in the row; "Preparing narration…" stays for screen readers. */}
        <LabWait label={LAB_COPY.preparingNarration} size={18} live={false} testId="lab-narration-preparing-wait" />
        <button type="button" data-testid="lab-narration-cancel" onClick={listen.pause}>Cancel</button>
      </div>}
      {!nr && listen.narration.status === 'error' && listen.narration.reason !== 'unauthenticated' && listen.narration.reason !== 'own_book_premium' && <div className="lab-narration-inline" role="status" data-testid="lab-narration-error">
        <span title={listen.narration.message} aria-label={listen.narration.message}>{listen.narration.reason === 'unauthenticated'
          ? listen.narration.message
          : listen.narration.reason === 'budget_exhausted' ? 'Daily narration limit reached.'
          : listen.narration.reason === 'text_mismatch' ? 'Passage changed. Reload to play.'
          : listen.narration.reason === 'own_book_limit' || listen.narration.reason === 'own_book_unavailable' ? listen.narration.message
          : 'Audio couldn’t start.'}</span>
        <button type="button" data-testid="lab-narration-retry" onClick={listen.retryNarration}>Retry</button>
        <button type="button" onClick={listen.dismissNarration} aria-label="Dismiss audio error">×</button>
      </div>}
      {/* S6: in the new reader these offers are one quiet line in the foot (nrNotice), not floating buttons. */}
      {nr && continuousReader && nrNoticeLine && <div className="nr-margin-notice">{nrNoticeLine}</div>}
      {!nr && notebookReturn && notebookReturn.bookId === (book.bookId || 'bible') && notebookReturn.editionKey === prefs.primaryEdition
        && !initialResolving && !contentsTarget && !tocOpen && !phoneAsk && !desktopAskOpen && !notebookCard && (
        <button type="button" className="lab-back-to-audio" data-testid="lab-notebook-return" onClick={() => {
          setNotebookFlash(null)
          openContentsPassage(notebookReturn)
          setNotebookReturn(null)
        }}>Back to reading</button>
      )}
      {!nr && ownElsewhereShown && (
        <button type="button" className="lab-back-to-audio" data-testid="lab-continue-own" onClick={openOwnElsewhere}>Continue your book</button>
      )}
      {!nr && furtherPlaceShown && furtherPlace && (
        <button type="button" className="lab-back-to-audio" data-testid="lab-continue-further" onClick={() => {
          const target = furtherPlaceTarget(furtherPlace, prefs.primaryEdition, key => book.editions?.find(edition => edition.key === key)?.aligned === true)
          setFurtherPlace(null)
          openContentsPassage(target)
        }}>{furtherPlaceLabel(furtherPlace, book.chapters.find(chapter => chapter.number === furtherPlace.place.sequentialChapter)?.title)}</button>
      )}
      {!nr && recentChapterReturn && !initialResolving && !contentsTarget && !phoneAsk && !desktopAskOpen
        && !mobileCompareActive && !listen.playing && readingPageIndex === 0
        && recentChapterReturn.libraryBookId === (book.bookId || 'bible')
        && recentChapterReturn.sequentialChapter === book.chapterNumber
        && recentChapterReturn.paragraphIndex < book.paragraphs.length
        && (!recentChapterReturn.primaryEditionKey || recentChapterReturn.primaryEditionKey === prefs.primaryEdition) && (
        <button type="button" className="lab-back-to-audio" data-testid="lab-continue-chapter" onClick={() => {
          openContentsPassage({ chapterNumber: book.chapterNumber, paragraphIndex: recentChapterReturn.paragraphIndex, wordIndex: recentChapterReturn.wordIndex })
        }}>Continue from last position</button>
      )}
      {showVoicePills && !nr && (
        <div className="lab-listen-pills" data-testid="lab-listen-pills">
          <button type="button" className="lab-listen-pill" data-testid="lab-back-to-voice" onClick={backToVoice}><span aria-hidden="true">↑</span> Back to the voice</button>
          <button type="button" className="lab-listen-pill is-primary" data-testid="lab-listen-from-here" onClick={listenFromHere}><span aria-hidden="true">▶</span> Listen from here</button>
        </div>
      )}
      {showReaderRail && !continuousReader && (
        <nav className={`lab-page-turn ${showPhoneChrome ? 'is-phone-rail' : ''}`} data-testid="lab-page-turn" aria-label="Page">
          {(!chapterCoverTitle && !!currentOpeningTitle) || readingPageIndex > 0 || canPrevChapter ? (
            <button
              type="button"
              className={`${pageTurnAffordance.buttons ? 'lab-page-turn-btn' : 'lab-visually-hidden'} lab-page-prev`}
              data-testid="lab-page-prev"
              aria-label={nr ? ui('nr.turn.previous') : LAB_COPY.previous}
              onClick={() => turnPage(-1)}
            >
              {pageTurnAffordance.buttons ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m15 6-6 6 6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg> : '←'}
            </button>
          ) : (
            !showPhoneChrome ? <span className="lab-page-turn-spacer" /> : null
          )}
          {nr ? (
            // The new reader's foot line (rules 5.8, 7.3): production's numbers and toggle.
            // Full screen (F036): no foot; the key hint stands under the book once, for 4 s.
            // S6: a quiet line takes the progress text's place (R-154); the title pages and the phone's End have no foot.
            // While the audio ribbon is up it takes the foot's place (rules 5.8, 7.3): the line is not drawn at all.
            // Free mode on the phone (S7b, rule 7.11): the switch "original · modern" stands at the foot beside the line.
            nrBarHidden || (nrEndShown && showPhoneChrome) || ((nrRibbonUp || nrTalkUp) && nrLayout !== 'spread') ? null : <><nr.NrFoot phone={showPhoneChrome} numbers={nrFootNumbers} onToggle={toggleReaderProgressMode}
              hidden={!footProgressLabel || (nrPhonePaged && enteredForwardRef.current === book.chapterNumber && !nrPageLaidOut && !nrPhoneChapterWait) || (ownPdf && showPhoneChrome && measuredPaging && nativeMeasuredContent !== readerParagraphs)} off={nrPhoneEditionWait || (fullscreen && !showPhoneChrome)}
              extra={modernReadyShown ? <nr.NrModernReady onSwitch={modernSwitchBack} /> : nrUndoLine ?? nrNoticeLine ?? undefined} />
              {showPhoneChrome && FREE_MODE && <nr.NrFreeSwitch phone editions={bookEditions} current={prefs.primaryEdition} both={false} onChoose={chooseFreeModeView} />}</>
          ) : showPhoneChrome && FREE_MODE ? (
            // Free reading mode's bottom band (p-modern.jpg): Original | Modern in the centre, the page number on the right.
            <LabFreeModePhoneBand editions={bookEditions} current={prefs.primaryEdition} progressLabel={footProgressLabel} onChoose={chooseFreeModeView} />
          ) : showPhoneChrome ? (
            <button
              type="button"
              className="lab-chapter-progress is-interactive"
              data-testid="lab-chapter-progress"
              title={readerProgressMode === 'book' ? 'Show chapter progress' : 'Show book progress'}
              aria-label={`${footProgressLabel}. Show ${readerProgressMode === 'book' ? 'chapter' : 'book'} progress`}
              onClick={toggleReaderProgressMode}
            >
              {mobileCompareActive ? (
                <span className="lab-chapter-progress-info lab-v2-compare-mark" data-testid="lab-v2-compare-mark">{editionLabelFor(prefs.compareEdition, allBookEditions).replace(/^Modern English$/i, 'Tinct Modern English')}</span>
              ) : (
                <span className="lab-chapter-progress-info" data-original={modern.originalNote ? true : undefined}>{readingFootLabel}</span>
              )}
            </button>
          ) : (
            <button type="button"
              className="lab-chapter-progress is-interactive"
              data-testid="lab-chapter-progress"
              aria-label={`${footProgressLabel}. Show ${readerProgressMode === 'book' ? 'chapter' : 'book'} progress`}
              onClick={toggleReaderProgressMode}
            >
              <span className="lab-chapter-progress-info" data-original={modern.originalNote ? true : undefined}>{readingFootLabel}</span>
            </button>
          )}
          {chapterCoverTitle || readingPageIndex < labNavPageList(pagesStableRef.current, draftPages, readingPages).length - 1 || canNextChapter ? (
            <button
              type="button"
              className={`${pageTurnAffordance.buttons ? 'lab-page-turn-btn' : 'lab-visually-hidden'} lab-page-next`}
              data-testid="lab-page-next"
              aria-label={nr ? ui('nr.turn.next') : LAB_COPY.next}
              onClick={() => turnPage(1)}
            >
              {pageTurnAffordance.buttons ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /></svg> : '→'}
            </button>
          ) : (
            !showPhoneChrome ? <span className="lab-page-turn-spacer" /> : null
          )}
        </nav>
      )}

      {desktopAudioBarActive && !nr && (
        <section ref={desktopDockRef} className="lab-desktop-audio-dock" data-testid="lab-desktop-audio-dock" aria-label="Audio player">
          <button type="button" ref={speedButtonRef} className="lab-desktop-audio-speed" data-testid="lab-hearing-speed" aria-controls="lab-audio-speed-popover" onClick={() => setSpeedPopoverOpen(open => !open)} aria-label={`Playback speed ${listen.speed} times`} aria-expanded={speedPopoverOpen}>{listen.speed}×</button>
          <button type="button" data-testid="lab-hearing-back" onClick={() => listen.seek(-15)} aria-label="Back 15 seconds"><SkipIcon direction="back" /></button>
          <button type="button" className="is-primary" data-testid="lab-hearing-pause" onClick={handleHeaderListen} aria-busy={listen.pending || undefined} aria-label={listen.pending ? 'Cancel audio loading' : !listen.playing ? 'Resume audiobook' : LAB_COPY.pause}>{listen.loading || listen.buffering ? <LoadingIcon size={22} /> : listen.pending || !listen.playing ? <PlayIcon size={22} /> : <PauseIcon size={22} />}</button>
          <button type="button" data-testid="lab-hearing-forward" onClick={() => listen.seek(30)} aria-label="Forward 30 seconds"><SkipIcon direction="forward" seconds={30} /></button>
          <div className="lab-desktop-audio-track">
            <strong>{book.bookTitle}</strong>
            {/* Every Tinct voice is synthetic: the dock says so beside the edition (AI Act art. 50). */}
            <span data-testid="lab-audio-ai-label">{`${editionLabelFor(narrationOption || retainedBella ? prefs.primaryEdition : audioEditionKey, bookEditions)} · ${LAB_COPY.aiNarration}`}</span>
            <i
              role="slider"
              tabIndex={0}
              aria-label="Chapter position"
              aria-valuemin={0}
              aria-valuemax={Math.max(1, Math.round(listen.chapterDuration))}
              aria-valuenow={Math.round(listen.chapterTime)}
              aria-valuetext={`${Math.round(listen.chapterTime)} of ${Math.round(listen.chapterDuration)} seconds${listen.chapterDurationEstimated ? ', estimated total' : ''}`}
              onPointerDown={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                listen.seekChapter(((event.clientX - rect.left) / Math.max(1, rect.width)) * listen.chapterDuration)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') { event.preventDefault(); listen.seekChapter(Math.max(0, listen.chapterTime - 15)) }
                if (event.key === 'ArrowRight') { event.preventDefault(); listen.seekChapter(Math.min(listen.chapterDuration, listen.chapterTime + 30)) }
              }}
            ><b style={{ width: `${Math.max(0, Math.min(100, (listen.chapterTime / Math.max(1, listen.chapterDuration)) * 100))}%` }} /></i>
          </div>
          <button type="button" data-testid="lab-audio-talk" aria-label="Talk about this book" onClick={handleTalk}><TalkIcon size={22} /></button>
          {!listen.playing && !listen.pending && listen.narration.status !== 'error' && <button type="button" className="lab-desktop-audio-dismiss" aria-label="Close audio controls"
            onClick={() => { setPausedTransportVisible(false); setSpeedPopoverOpen(false) }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg></button>}
        </section>
      )}

      {!nr && (audioBarActive || desktopAudioBarActive) && speedPopoverOpen && (
        <LabAudioSpeedPopover speed={listen.speed} onChange={listen.setSpeed} anchorRef={speedButtonRef} desktop={!showPhoneChrome} />
      )}

      {/* New reader: an open AI card says its failure in place, quietly (rule 12.2; F253, F254), so this bar stays away. */}
      {ask.notice && !(showPhoneChrome ? phoneAsk : desktopAskOpen) && !callOpen && !(nrAi && (nrSavedCard || nrPassageKindOf(phoneCard))) && (
        <aside className="lab-v2-notice" role="alert" data-testid="lab-voice-notice">
          <p>{askNotice}</p>
          <button type="button" className="lab-v2-notice-dismiss" onClick={ask.dismissNotice} aria-label="Dismiss message">×</button>
          {/balance|credit|messages remaining|top up/i.test(ask.notice) && (
            <button type="button" onClick={() => setSuperSheet('account')}>View account</button>
          )}
        </aside>
      )}
      {showPhoneBar && !nr && (
        <footer className={`lab-phone-bar${phonePausedCloseAllowed ? ' is-swipe-closable' : ''}`} data-testid="lab-phone-bar" ref={phoneBarSwipe.ref} {...phoneBarSwipe.handlers}>
          <div className={`lab-phone-bar-row ${audioBarActive ? 'is-audio has-5' : 'is-read has-3'}`}>
            {audioBarActive ? (
              // Speed · back · pause · forward · Talk, with the pause where a
              // thumb sits.
              <>{(['speed', 'back', 'pause', 'forward', 'talk'] as const).map(control => ({
                pause: (
                  <button key="pause" type="button" className="lab-phone-fat lab-audio-control is-active" onClick={handleBarListen} aria-busy={listen.pending || undefined} aria-label={listen.pending ? 'Cancel audio loading' : listen.playing ? 'Pause audiobook' : 'Resume audiobook'} data-testid="lab-listen">
                    <span data-testid="lab-hearing-pause" className="lab-visually-hidden">{!listen.playing ? 'Resume' : LAB_COPY.pause}</span>
                    {listen.loading || listen.buffering ? <LoadingIcon size={21} /> : listen.pending || !listen.playing ? <PlayIcon size={21} /> : <PauseIcon size={21} />}
                  </button>
                ),
                back: (
                  <button key="back" type="button" className="lab-phone-fat lab-audio-control" data-testid="lab-hearing-back" aria-label="Back 15 seconds" onClick={() => listen.seek(-15)}>
                    <SkipIcon direction="back" />
                  </button>
                ),
                speed: (
                  <button
                    key="speed"
                    ref={speedButtonRef}
                    type="button"
                    className="lab-phone-fat lab-audio-control lab-audio-speed"
                    data-testid="lab-hearing-speed"
                    aria-label={`Playback speed ${listen.speed} times. Open speed control`}
                    aria-expanded={speedPopoverOpen}
                    aria-controls="lab-audio-speed-popover"
                    onClick={() => setSpeedPopoverOpen(open => !open)}
                  >
                    {listen.speed}×
                  </button>
                ),
                forward: (
                  <button key="forward" type="button" className="lab-phone-fat lab-audio-control" data-testid="lab-hearing-forward" aria-label="Forward 15 seconds" onClick={() => listen.seek(15)}>
                    <SkipIcon direction="forward" />
                  </button>
                ),
                talk: (
                  <button key="talk" type="button" className="lab-phone-fat lab-audio-control" onClick={handleTalk} aria-label={LAB_COPY.talk} data-testid="lab-phone-talk">
                    <TalkIcon />
                  </button>
                ),
              }[control]))}</>
            ) : (
              <>
                <button
                  type="button"
                  className="lab-phone-fat"
                  onClick={handleBarListen}
                  aria-label={narrationInfo?.loading && !mobileCompareActive && !barReturnsFromConversation ? 'Loading audio options' : listen.pending ? 'Cancel audio loading' : barPrimaryLabel}
                  disabled={narrationInfo?.loading === true && !mobileCompareActive && !barReturnsFromConversation}
                  aria-busy={narrationInfo?.loading && !mobileCompareActive && !barReturnsFromConversation || listen.pending || undefined}
                  data-reader-action={mobileCompareActive ? 'read' : 'listen'}
                  data-testid="lab-listen"
                >
                  {mobileCompareActive || (barReturnsFromConversation && returnTo === 'reading') ? (
                    <span data-testid="lab-reader-primary-read-icon" aria-hidden="true">
                      <ReadIcon size={18} />
                    </span>
                  ) : (
                    <span className="lab-header-play" data-testid="lab-listen-play" aria-hidden="true">
                      {narrationInfo?.loading || listen.loading ? <LoadingIcon size={18} /> : <PlayIcon size={18} />}
                    </span>
                  )}
                  {barPrimaryLabel}
                </button>
                {/* Compare has no bar button on a phone: it is reached from Book settings only (Anders, 2026-11-06). */}
                <button
                  type="button"
                  className={`lab-phone-fat ${phoneAsk && !ask.voiceActive ? 'is-active' : ''}`}
                  onClick={handleChat}
                  data-testid="lab-phone-chat"
                >
                  <ChatIcon />
                  {LAB_COPY.chat}
                </button>
                <button
                  type="button"
                  className={`lab-phone-fat ${ask.voiceActive || (phoneAsk && chrome === 'talking') ? 'is-active' : ''}`}
                  onClick={handleTalk}
                  data-testid="lab-phone-talk"
                >
                  <TalkIcon />
                  {LAB_COPY.talk}
                </button>
              </>
            )}
          </div>
          {/* The paused player's grab handle, centred above it: a tap closes
              it, as does a swipe down on the bar. */}
          {phonePausedCloseAllowed && <button
            type="button" className="lab-audio-handle" data-testid="lab-audio-handle" aria-label="Close audio controls"
            onClick={closePausedTransport}
          />}
        </footer>
      )}
      </div>}

      <LabVoiceActionPanel
        active={ask.voiceActive && !callOpen}
        view={voiceLabView}
        darkMode={resolvedDarkMode}
        fontSize={readingFontSize}
        audioSpeed={listen.speed}
        fixtureEnabled={voiceHistoryFixture}
        onFixtureEnabled={setVoiceHistoryFixture}
        actions={voiceActions}
      />

      <LabInTheBook
        open={inTheBookOpen}
        onToggle={handleInTheBook}
        onClose={() => {
          setInTheBookOpen(false)
          setPeekBook(false)
        }}
        paragraphs={book.paragraphs}
        chapters={book.chapters}
        currentChapter={book.chapterNumber}
        marks={marks}
        cast={book.cast}
        online={isOnline}
        onAskAbout={handleAskAbout}
        onJumpParagraph={setFocusParagraph}
        panel
        phone={showPhoneChrome}
        hideToggle
      />

      {audioUnavailableNotice && !nr && <div className="lab-audio-unavailable" role="status">
        <span>{audioHeld && !isAudioHeld(book.bookId || 'bible', audioEditionKey) ? 'Audio is temporarily unavailable for this chapter. Other chapters are available. You can keep reading.' : 'Audio is temporarily unavailable for this edition. You can keep reading.'}</span>
        <button type="button" onClick={() => setAudioUnavailableNotice(false)} aria-label="Dismiss audio notice">×</button>
      </div>}
      <LabAccountSheet
        open={accountPrompt !== null && !TRY_DEMO && (!FREE_MODE || freeModeAllowsAccountPrompt(accountPrompt.action)) && !nrTalkTrial}
        action={accountPrompt?.action ?? 'chat'}
        returnTo={signInReturnTo}
        onClose={closeAccountPrompt}
        desktop={!showPhoneChrome}
        bookTitle={book.bookTitle}
      />

      {nrp && <nrp.NrContents
        phone={showPhoneChrome}
        frontSurface={nrLibraryBook ? nrFrontSurface : undefined}
        open={tocOpen}
        bookId={book.bookId || 'bible'}
        title={nrBookTitle}
        author={book.bookAuthor || undefined}
        editionKey={prefs.primaryEdition}
        chapters={book.chapters}
        chaptersReady={!book.chaptersProvisional}
        sections={book.sections}
        currentChapter={book.chapterNumber}
        currentPercent={continuousReader ? continuousPercent : chapterProgress.percent}
        finished={finishedChapters}
        chapterPages={nrChapterPages}
        wordsPerPage={continuousReader ? 300 : measuredWordsPerPage}
        placePage={continuousReader ? undefined : (chapter, paragraphIndex, wordIndex) => {
          const first = nrChapterPages.get(chapter)
          if (first == null || chapter !== book.chapterNumber || !readingPages.length) return null
          const index = pageIndexForPlace(readingPages, paragraphIndex, wordIndex)
          const facing = desktopSpread && !desktopCompareActive && nrFacingFirstLeft != null && index >= nrFacingFirstLeft
          return first + index + (facing ? 1 - nrFacingFirstLeft : 0)
        }}
        conversations={ask.conversations}
        historyStatus={ask.historyStatus}
        highlights={nrMarking ? highlightsApi.allHighlights.filter(mark => mark.kind !== 'chapter') : highlightsApi.highlights}
        chapterNotes={highlightsApi.chapterNotes}
        notebook={contentsNotebook}
        search={contentsSearch}
        touch={showPhoneChrome || handheldMargin}
        sharedNotebook={sharedReader}
        onPrint={notebookPrint}
        onOpenIntroduction={privateBook ? undefined : nrLibraryBook ? () => {
          listen.pause()
          setTocOpen(false)
          setNrFront({ mode: 'open', startAtEnd: false, revisit: true })
        } : openIntroduction}
        onClose={() => setTocOpen(false)}
        onSelectChapter={number => openContentsPassage({ chapterNumber: number, paragraphIndex: 0, wordIndex: 0 }, undefined, true)}
        onWarmChapter={warmChapterTexts}
        onOpenPassage={place => openFromNotebook(place, { paragraphIndex: place.paragraphIndex, endParagraphIndex: place.paragraphIndex, fromWord: place.wordIndex, toWord: place.wordIndex + 1 })}
        onOpenHighlight={highlight => {
          openFromNotebook({ chapterNumber: highlight.chapterNumber, paragraphIndex: highlight.paragraphIndex, wordIndex: highlight.fromWord }, highlight)
          if ((showPhoneChrome || nrCentredScroll) && nrMarking?.hasNote(highlight) && !isLabChapterNote(highlight)) {
            setNrNoteOpen({ id: highlight.id, part: 0, fromNotebook: true })
          }
        }}
        onContinueConversation={openNotebookConversation}
        allHighlights={nrMarking ? highlightsApi.allHighlights : undefined}
        editionName={nrMarking && nr ? key => nr.nrEditionName(allBookEditions.find(edition => edition.key === key) ?? null, ui) || null : undefined}
        onRemoveHighlight={nrMarking ? mark => { const removed = highlightsApi.allHighlights.filter(item => item.id === mark.id || (mark.groupId && item.groupId === mark.groupId)); highlightsApi.remove(mark.id); return () => { highlightsApi.restore(removed) } } : undefined}
      />}
      {!nr && <LabContentsV2
        onSwitchBook={openBookSwitcher}
        open={tocOpen}
        bookId={book.bookId || 'bible'}
        title={book.bookTitle}
        author={book.bookAuthor || undefined}
        editionKey={prefs.primaryEdition}
        editionLabel={primaryEditionLabel}
        chapters={book.chapters}
        chaptersReady={!book.chaptersProvisional}
        sections={book.sections}
        figures={book.figures}
        currentChapter={book.chapterNumber}
        currentPage={chapterProgress.currentPage}
        totalPages={chapterProgress.totalPages}
        currentPercent={continuousReader ? continuousPercent : chapterProgress.percent}
        statuses={pickerStatuses}
        modernStates={prefs.primaryEdition === MODERN_EDITION_KEY && modern.status?.state === 'paid' ? modern.status.chapters : undefined}
        conversations={ask.conversations}
        historyStatus={ask.historyStatus}
        highlights={highlightsApi.highlights}
        unassignedHighlights={highlightsApi.unassignedHighlights}
        chapterNotes={highlightsApi.chapterNotes}
        onSelectChapter={number => openContentsPassage({ chapterNumber: number, paragraphIndex: 0, wordIndex: 0 }, undefined, true)}
        onOpenPassage={place => openFromNotebook(place, { paragraphIndex: place.paragraphIndex, endParagraphIndex: place.paragraphIndex, fromWord: place.wordIndex, toWord: place.wordIndex + 1 })}
        onOpenHighlight={highlight => openFromNotebook({ chapterNumber: highlight.chapterNumber, paragraphIndex: highlight.paragraphIndex, wordIndex: highlight.fromWord }, highlight)}
        onContinueConversation={openNotebookConversation}
        onOpenIntroduction={privateBook ? undefined : openIntroduction}
        onWarmChapter={warmChapterTexts}
        notebook={contentsNotebook}
        search={contentsSearch}
        notebookRecovery={ownNotebookRecovery}
        sharedNotebook={sharedReader}
        onPrint={notebookPrint}
        legacyOwnEpubItems={sharedReader && userBook && userBook.kind !== 'pdf' ? legacyOwnEpubItems : undefined}
        onDeleteNotebookItem={sharedReader ? item => {
          if (item.kind === 'card') return ask.deleteCard(item.id)
          const mark = highlightsApi.allHighlights.find(entry => entry.id === item.id)
          if (!mark || mark.bookId !== (book.bookId || 'bible')) return null
          const saved = highlightsApi.allHighlights.filter(entry => entry.id === mark.id || (mark.groupId && entry.groupId === mark.groupId))
          if (!highlightsApi.remove(item.id)) return null
          return () => highlightsApi.restore(saved)
        } : undefined}
        onClose={() => setTocOpen(false)}
      />}
      {callFullScreen && !marginPhone && (
        <LabVoiceCall
          view={callView}
          context={talkContext}
          getAssistantLevel={ask.getAssistantLevel}
          reducedMotion={reducedMotion}
          notice={askNoticeText}
          onMuteToggle={toggleCallMute}
          onEnd={endCall}
          onReconnect={reconnectCall}
          talkSpeed={ask.talkSpeed}
          onTalkSpeedChange={ask.setTalkSpeed}
        />
      )}

      {/* Free reading mode offers a guest's selection actions, AI included, on the device's free allowance (freeMode.ts);
          Talk and dictation are left out (PhoneFollow, LabAskPane, SelectionPopup below). */}
      {selectionPopup && (marginPhone || nrAi) && popupMode === 'character' && selectionPopup.character && (() => {
        const character = selectionPopup.character
        const passage = phonePassageOf(selectionPopup)
        const key = `${character.card.id}:${selectionPopup.openedAt}`
        const follow = (shown: typeof character.card) => {
          const at = selectionPopup.openedAt ?? 0
          const id = `react_character_${at}_${shown.id}`
          const conversationId = `mc_${id}`
          const keep = () => {
            const range = passage.ranges?.find(part => part.chapterNumber === passage.chapterNumber)?.range
            ask.saveCard({ source: { kind: 'catalogue', bookId: book.bookId || 'bible' }, id, kind: 'define',
              ...(range ? { anchor: { editionKey: passage.editionKey, chapterNumber: passage.chapterNumber,
                paragraphIndex: range.paragraphIndex, fromWord: range.fromWord, endParagraphIndex: range.endParagraphIndex, toWord: range.toWord } } : {}),
              chapterNumber: passage.chapterNumber, text: passage.text,
              turns: [{ role: 'assistant', content: `${shown.name}: ${shown.subtitle}\n\n${shown.body}` }], at, u: Date.now() })
            return ask.revealConversation(conversationId)
          }
          const props = {
            onChange: (text: string) => { dictation.stop(); setDraft(text) },
            onSend: (question: string) => {
              const saved = keep()
              dictation.stop()
              void ask.sendTyped(question, undefined, undefined, { highlightedText: passage.text, conversationId,
                sourceLocation: { chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex },
                onAccepted: () => {
                  // The new reader's person card answers in itself, as every card does (Anders, 1 Jan 2027).
                  if (nrAiRef.current) { setDraft(''); return }
                  leaveSelectionInfo(); setContentsConversation(saved); setDesktopContinuationId(conversationId); setDraft(''); setPhoneAskOpen(true)
                },
              })
            }, onMic: handleMic, micOn: dictation.state !== 'idle',
            onTalk: () => { keep(); setDesktopContinuationId(conversationId); ask.primeVoice(); requestAnimationFrame(() => handleTalk()) },
            disabled: ask.typedLoading,
          }
          return nrAi
            ? <WithDraft store={draftStore}>{draft => <nrAi.NrAskField value={draft} big={showPhoneChrome} {...props} />}</WithDraft>
            : <PhoneFollowField draft={draftStore} inputRef={phoneFieldRef} {...props} />
        }
        // Rules 11.8–11.8a: just this person, without the legacy People heading or gallery.
        // Keep the title page's separate whole-book Character gallery and the released mention cutoff.
        if (nrAi) return <nrAi.NrAiCard key={key} kind="character" bare label={character.card.name}
          placement={nrAi.nrCardPlacement(nrLayout, nrCentredScroll)} anchor={nrPassageAnchor(`character:${key}`, passage.ranges ?? [])}
          onClose={() => leaveSelectionInfo()} field={marginPhone ? follow(character.card) : undefined}>
          <PhoneCharacterBody character={character} single renderFollow={() => null} />
          {(() => {
            // Its follow-ups, asked in it: this person's conversation after the entry it keeps.
            const thread = ask.turns.filter(turn => turn.conversationId === `mc_react_character_${selectionPopup.openedAt ?? 0}_${character.card.id}` && !turn.cancelled && turn.content.trim())
            const from = thread.findIndex(turn => turn.role === 'user')
            const asked = from < 0 ? [] : thread.slice(from)
            return asked.length ? <>
              {asked.map((turn, i) => turn.role === 'user'
                ? <p key={turn.id} className="nr-card-question" data-testid="nr-card-question">{turn.content}</p>
                : <nrAi.NrAnswer key={turn.id} text={turn.content} streaming={ask.typedLoading && i === asked.length - 1} />)}
              {ask.typedLoading && asked[asked.length - 1].role === 'user' && <nrAi.NrCardStars />}
            </> : null
          })()}
          {/* The reader's AI mark, not a "More" link: it opens the passage's AI actions (Anders, 1 Jan 2027). */}
          {!marginPhone && <button type="button" className="nr-person-ai" data-testid="nr-person-ai" aria-label={ui('bar.askLabel')} title={ui('bar.askLabel')}
            onClick={() => leaveSelectionInfo(true)}><span aria-hidden="true">⁂</span></button>}
        </nrAi.NrAiCard>
        return <LabPhoneCard label={phoneCardLabel('People', selectionPopup.chapterLabel)} kind="character" testId="lab-phone-character" onClose={() => leaveSelectionInfo()}>
          <PhoneCharacterBody key={key} character={character} renderFollow={follow} />
        </LabPhoneCard>
      })()}
      {selectionPopup && marginPhone && popupMode === 'define' && renderPhoneCard({
        kind: 'define', passage: phonePassageOf(selectionPopup), word: selectionPopup.defineText || selectionPopup.text, inSentence: selectionPopup.defineSentence,
        namesakes: selectionPopup.namesakes, openedAt: selectionPopup.openedAt ?? 0,
      }, true)}
      {selectionPopup && marginPhone && popupMode !== 'character' && popupMode !== 'define' && nrMarking && (() => {
        // The new reader's phone bar (newReader/marking): one row, the same handlers as LabPhoneBar below.
        const NrSelectionBar = nrMarking.NrSelectionBar
        const saved = selectionPopup.existingHighlightId ? highlightsApi.allHighlights.find(highlight => highlight.id === selectionPopup.existingHighlightId) : undefined
        return <NrSelectionBar
          variant="phone"
          ownPdf={ownPdf}
          saved={!!saved}
          color={saved?.color ?? lastHighlightColor()}
          marked={!!saved}
          noted={!!saved?.note}
          text={selectionPopup.text}
          fallback={{ x: selectionPopup.x, y: selectionPopup.y }}
          onAsk={() => phoneBarAsk()}
          onExplain={() => phoneBarAction('explain')}
          onSimplify={() => phoneBarAction('simplify')}
          onEvaluate={() => phoneBarAction('factcheck')}
          onCounterpoint={() => phoneBarAction('counterpoint')}
          onQuiz={() => phoneBarAction('quiz')}
          onCopy={() => phoneBarAction('copy')}
          onShare={nrShareSelection}
          onDefine={() => phoneBarAction('define')}
          onShowPage={ownPdf && selectionPopup.range && !selectionPopup.side
            ? () => { const range = selectionPopup.range!; setSelectionPopup(null); openPdfPages({ chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber, paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }) }
            : undefined}
          onHighlight={() => phoneBarHighlight(lastHighlightColor())}
          onSwatch={color => { try { localStorage.setItem('tinct-highlight-color', color) } catch { /* private mode */ } phoneBarHighlight(color) }}
          onNote={nrNewNote ?? phoneBarNote}
          onRemove={() => { if (selectionPopup.existingHighlightId) { const marks = nrMarksOf(selectionPopup.existingHighlightId); highlightsApi.remove(selectionPopup.existingHighlightId); nrRemoved(saved?.note?.trim() ? 'note' : 'highlight', marks) } dismissSelectionPopup() }}
          onDismiss={dismissSelectionPopup}
        />
      })()}
      {selectionPopup && marginPhone && popupMode !== 'character' && popupMode !== 'define' && !nrMarking && (
        <LabPhoneBar
          text={selectionPopup.text}
          fallbackY={selectionPopup.y}
          existingColor={selectionPopup.existingHighlightId ? highlightsApi.allHighlights.find(highlight => highlight.id === selectionPopup.existingHighlightId)?.color ?? lastHighlightColor() : undefined}
          noted={!!(selectionPopup.existingHighlightId && highlightsApi.allHighlights.find(highlight => highlight.id === selectionPopup.existingHighlightId)?.note)}
          onAsk={() => phoneBarAsk()}
          onExplain={() => phoneBarAction('explain')}
          onSimplify={() => phoneBarAction('simplify')}
          onMore={phoneBarAction}
          onHighlight={phoneBarHighlight}
          onNote={phoneBarNote}
          onRemove={() => { if (selectionPopup.existingHighlightId) highlightsApi.remove(selectionPopup.existingHighlightId); dismissSelectionPopup() }}
          onShowPage={ownPdf && selectionPopup.range && !selectionPopup.side
            ? () => { const range = selectionPopup.range!; setSelectionPopup(null); openPdfPages({ chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber, paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }) }
            : undefined}
          onDismiss={dismissSelectionPopup}
        />
      )}
      {(marginPhone || sharedReader) && !continuousReader && phoneCard && !(nrAi && (nrPassageKindOf(phoneCard) || nrQuizNew(phoneCard))) && renderPhoneCard(phoneCard)}
      {phoneCard && nrQuizNew(phoneCard) && renderNrQuizCard(phoneCard)}
      {nrAi && phoneCard && nrPassageKindOf(phoneCard) && renderNrPassageCard(phoneCard)}
      {nrAi && nrSavedCard && renderNrSavedCard()}
      {/* A new note from the spread's outer margin: the wide desktop spread only (not Compare, one pane, a tablet or the
          phone), and only where a mouse click is no page turn (production's tap zones are then for touch alone). No pencil
          is drawn there since 18 Dec 2026 (owner: "remove only the icon. The click should still work."). */}
      {nrPaged && nrMarking && nrLayout === 'spread' && !nrPane && pageTurnAffordance.tapZones !== 'all' && !chapterCoverTitle && (() => {
        const NrSpreadMarginNote = nrMarking.NrSpreadMarginNote
        return <NrSpreadMarginNote chapterNumber={book.chapterNumber} onNote={nrMarginLineNote}
          enabled={!selectionPopup && !nrNoteOpen && !nrChoice && !nrSavedCard && !phoneCard && !shareTarget && !notebookCard} />
      })()}
      {nrMarking && nrLayout === 'phone' && nrPhonePaged && (() => {
        const NrPaperNotes = nrMarking.NrPaperNotes
        // A note being written has its mark too; closed empty, both go.
        const items = nrPaperItems(book.chapterNumber)
        const open = nrOpenNote && nrOpenNote.chapterNumber === book.chapterNumber && nrMarking.isPaperNote(nrOpenNote) && !items.some(item => item.id === nrOpenNote.id) ? [{ id: nrOpenNote.id, kind: 'note' as const, spreadPoint: nrOpenNote.spreadPoint, paragraphIndex: nrOpenNote.paragraphIndex, fromWord: nrOpenNote.fromWord, endParagraphIndex: nrOpenNote.endParagraphIndex, toWord: nrOpenNote.toWord, chapterNumber: nrOpenNote.chapterNumber }] : []
        return <NrPaperNotes items={[...items, ...open]} layoutKey={`${readingPageIndex}:${readingFontSize}:${book.chapterNumber}`} openId={nrNoteOpen?.id ?? null}
          enabled={!selectionPopup && !nrNoteOpen && !nrChoice && !nrSavedCard && !phoneCard && !shareTarget && !notebookCard && !chapterCoverTitle}
          onNote={spot => nrMarginLineNoteRef.current({ paragraphIndex: spot.paragraphIndex, fromWord: spot.word, endParagraphIndex: spot.paragraphIndex, endWord: spot.lastWord, spreadPoint: spot.point })}
          onOpen={id => nrOpenNumberRef.current(id, 0)} />
      })()}
      {nrPaged && nrMarking && (() => {
        const NrMarginNumbers = nrMarking.NrMarginNumbers
        return nrNoteChapters.filter(chapter => chapter === book.chapterNumber || nrNumbered.some(item => item.chapterNumber === chapter)).map(chapter => <NrMarginNumbers key={chapter} items={nrNumbered} chapterNumber={chapter} layoutKey={`${readingPageIndex}:${nrLayout}:${readingFontSize}:${book.paragraphs.length}`}
          openId={nrNoteOpen?.id ?? nrOpenAiCardId() ?? null}
          onChoose={ids => { setSelectionPopup(null); setNrNoteOpen(null); setNrChoice(current => current && current.join() === ids.join() ? null : ids) }}
          onOpen={(id, part) => nrOpenNumberRef.current(id, part)} onMove={nrMoveNote} />)
      })()}
      {nrMarking && nrNoteOpen && nrOpenNote && !(nrNoteOpen.fromNotebook && contentsTarget) && (() => {
        // A long note opened as a page (Anders, 1 Jan 2027; marking/NrNotePage.tsx): the same note, over the reader.
        const NrNoteCard = nrNoteOpen.page ? nrMarking.NrNotePage : nrMarking.NrNoteCard
        const noteAsk = sharedReader && !FREE_MODE && !!nrAi
        const numbered = continuousReader ? nrMarginNoteItems : nrMarking.numberMarks(nrNumbered.filter(item => item.chapterNumber === nrOpenNote.chapterNumber))
        const mark = nrOpenNote
        return <NrNoteCard key={mark.id} markId={mark.id} part={nrNoteOpen.part} fromMarker={nrNoteOpen.fromMarker} fromNotebook={nrNoteOpen.fromNotebook}
          layout={showPhoneChrome ? 'phone' : continuousReader && !nrCentredScroll ? 'margin' : 'spread'}
          centredScroll={nrCentredScroll}
          number={numbered.find(item => item.id === mark.id)?.number ?? null}
          clickY={nrNoteOpen.clickY} spreadPoint={nrNoteOpen.spreadPoint ?? mark.spreadPoint}
          value={mark.note || ''} paragraphIndex={mark.paragraphIndex} fromWord={mark.fromWord} endParagraphIndex={mark.endParagraphIndex} toWord={mark.toWord}
          chapterNumber={mark.chapterNumber}
          onPage={ask => {
            // A follow-up half typed in the card's open Ask comes along to the page.
            if (!nrNoteOpen.ask) setDraft('')
            setNrNoteOpen(current => current ? { ...current, page: true, pageAsk: ask, ...(noteAsk ? { ask: true, askAt: current.askAt ?? Date.now() } : null) } : current)
          }}
          {...(nrNoteOpen.page ? (() => {
            const chapter = selectionChapters.find(item => item.chapterNumber === mark.chapterNumber)
            return {
              where: nrMarking.noteWhere(ui('nr.note.yours' as ReaderCopyKey), chapter?.chapterLabel ?? (mark.chapterNumber === book.chapterNumber ? book.chapterLabel : ''), chapter?.paragraphs, mark),
              quote: mark.text?.trim() || null,
            }
          })() : null)}
          // S7 (rule 15.9; F296): a note shown in another edition says where it was made.
          madeIn={mark.editionKey && mark.editionKey !== readerEditionKey ? nrMadeIn(mark.editionKey) : null}
          onChange={note => highlightsApi.setNote(mark.id, note)}
          onMove={line => nrMoveNote(mark.id, line)}
          onClose={nrCloseNote}
          onDelete={() => { const marks = nrMarksOf(mark.id); highlightsApi.remove(mark.id); setNrNoteOpen(null); nrRemoved('note', marks) }}
          onAsk={noteAsk ? () => {
            setDraft('')
            setNrNoteOpen(current => current ? { ...current, ask: true, askAt: current.askAt ?? Date.now() } : current)
          } : undefined}
          askInline={nrNoteOpen.ask && nrAi ? (() => {
            // The same thread owns the prompt and the answer, including every follow-up.
            const openedAt = nrNoteOpen.askAt ?? 0
            const noteTurns = phoneCardTurns(openedAt).filter(turn => turn.content.trim())
            const lastIsUser = noteTurns[noteTurns.length - 1]?.role === 'user'
            return <>
              {noteTurns.length > 0 && <div className="nr-note-turns">
                {noteTurns.map((turn, i) => turn.role === 'user'
                  ? <p key={turn.id} className="nr-card-question" data-testid="nr-card-question">{turn.content.replace(/\n\n\(Reader's note: [\s\S]*\)$/, '')}</p>
                  : <nrAi.NrAnswer key={turn.id} text={turn.content} streaming={ask.typedLoading && i === noteTurns.length - 1} />)}
                {ask.typedLoading && lastIsUser && <nrAi.NrWait />}
              </div>}
            </>
          })() : undefined}
          askField={nrNoteOpen.ask && nrAi ? (() => {
            const openedAt = nrNoteOpen.askAt ?? 0
            const noteChapter = selectionChapters.find(chapter => chapter.chapterNumber === mark.chapterNumber)
            const passageContext = mark.text?.trim() || noteChapter?.paragraphs[mark.paragraphIndex] || ''
            return <>
              <WithDraft store={draftStore}>{draft => <nrAi.NrAskField autoFocus={!nrNoteOpen.page || !!nrNoteOpen.pageAsk} big={nrLayout === 'phone'} value={draft}
                onChange={text => { dictation.stop(); setDraft(text) }}
                onSend={question => {
                  dictation.stop()
                  void ask.sendTyped(question, undefined, undefined, {
                    readerNote: notesOnPassage(mark, highlightsApi.allHighlights),
                    conversationId: `mc_react_${openedAt}`,
                    highlightedText: passageContext,
                    sourceLocation: { chapterNumber: mark.chapterNumber, chapterLabel: noteChapter?.chapterLabel ?? book.chapterLabel, paragraphIndex: mark.paragraphIndex },
                    onAccepted: () => setDraft(''),
                  })
                }}
                onMic={handleMic} micOn={dictation.state !== 'idle'}
                onTalk={() => { dictation.stop(); ask.primeVoice(); requestAnimationFrame(() => handleTalk()) }}
                disabled={ask.typedLoading} />}</WithDraft>
            </>
          })() : undefined}
        />
      })()}
      {nrPaged && nrMarking && nrChoice && (() => {
        const NrChooser = nrMarking.NrChooser
        const numbered = nrNoteChapters.flatMap(chapter => nrMarking.numberMarks(nrNumbered.filter(item => item.chapterNumber === chapter)))
        const choices = nrChoice.map(id => numbered.find(item => item.id === id)).filter((item): item is (typeof numbered)[number] => !!item)
          .map(item => ({ id: item.id, number: item.number, kind: item.kind, chapterNumber: item.chapterNumber, paragraphIndex: item.paragraphIndex, fromWord: item.fromWord,
            label: item.kind === 'note' ? ui('nr.note.label' as ReaderCopyKey) : nrKindLabel(nrAiAnchors.find(anchor => anchor.id === item.id)?.kind ?? 'ask'),
            text: item.kind === 'note' ? (nrNoteMarks.find(mark => mark.id === item.id)?.note ?? '').trim() : nrAnswerOf(item.id) }))
        return <NrChooser choices={choices} onClose={() => setNrChoice(null)} onPick={id => { setNrChoice(null); nrOpenNumberRef.current(id, 0) }} />
      })()}
      {nrMarking && continuousReader && nrMarginNoteItems.length > 0 && (() => {
        const NrMarginNotes = nrMarking.NrMarginNotes
        return <NrMarginNotes items={nrMarginNoteItems} bare={nrLayout === 'sideways' || nrCentredScroll} inset={nrCentredScroll} openId={nrNoteOpen?.id ?? nrOpenAiCardId() ?? nrUnitCardIdRef.current()} openNew={!nrNoteOpen && !nrSavedCard} onMove={nrMoveNote}
          onRemove={nrRemoveAiCard} onFold={highlightsApi.setFolded}
          onOpen={id => {
          // A note opens its card beside the column; a saved AI card through the same door as its number.
          if (nrOpenMarkAt(id, 0, 'margin')) return
          nrOpenNumberRef.current(id, 0)
        }} />
      })()}
      {continuousReader && nrUndoLine}
      {continuousReader && <SourceMarginRail host={marginHost} entries={withFirstHint(desktopMarginEntries)} onBlankNote={openBlankMarginNote} />}
      {continuousReader && marginUndo && !highlightUndoNotice && <div className="source-margin-undo" role="status">Deleted. <button onClick={() => { marginUndo(); setMarginUndo(null) }}>Undo</button></div>}
      {highlightUndoNotice && <div key={highlightUndoNotice.at} className="source-margin-undo is-undone" role="status" data-testid="lab-undo-notice">{highlightUndoNotice.text}</div>}
      {checkoutCancelledPill && !highlightUndoNotice && <div className="source-margin-undo" role="status" data-testid="lab-checkout-cancelled">{CARDS_COPY.checkoutCancelled}</div>}
      <LabFigurePreview chapterNumber={book.chapterNumber} figures={book.figures ?? []} enabled={!showPhoneChrome} />
      {notebookCard && (() => {
        const saved = notebookCard
        const action = saved.card?.kind || 'ask'
        const label = `${marginActionLabel(action)} · ${book.chapters.find(ch => ch.number === saved.chapterNumber)?.title || `Chapter ${saved.chapterNumber}`}`
        const close = () => { setNotebookCard(null); setDraft('') }
        const showPassage = () => {
          setNotebookCard(null)
          openFromNotebook({ chapterNumber: saved.chapterNumber, paragraphIndex: saved.card?.anchor?.paragraphIndex ?? saved.paragraphIndex ?? 0, wordIndex: saved.card?.anchor?.fromWord ?? 0 }, saved.card?.anchor)
        }
        const follow = (question: string) => {
          ask.revealConversation(saved.id)
          void ask.sendTyped(question, undefined, undefined, { conversationId: saved.id, highlightedText: saved.card?.text,
            onAccepted: () => {
              // The new reader's card answers in itself, as a reopened card on the page does (discussSavedCard).
              if (nrAiRef.current) { setDraft(''); return }
              setNotebookCard(null); setContentsConversation(saved); setDesktopContinuationId(saved.id); setDraft(''); setPhoneAskOpen(showPhoneChrome); setDesktopAskOpen(!showPhoneChrome)
            } })
        }
        // A definition's headword already names a one-word selection.
        const quote = saved.card?.text && !(action === 'define' && headwordRepeatsSelection(saved.card.text, saved.messages.find(message => message.role === 'assistant')?.content))
          ? saved.card.text : null
        const answers = saved.messages.filter(message => message.role === 'assistant')
        // A notebook entry may belong to a different chapter. Give it a sheet or panel independent
        // of the current page and move to its anchor only when the reader chooses Show passage.
        if (nrAi) {
          const kind = action === 'factcheck' ? 'evaluate' : action === 'recap' ? 'summary'
            : (['explain', 'simplify', 'evaluate', 'counterpoint', 'define', 'primer', 'summary', 'catch-up', 'quiz'] as const).find(name => name === action) ?? 'ask'
          const edition = saved.card?.anchor?.editionKey
          // Its follow-ups, asked here, are drawn here: the stored messages after the answers it opened with, then the
          // answer still arriving (savedLiveTurns).
          const now = ask.conversations.find(item => item.id === saved.id) ?? saved
          const opened = saved.messages.length
          const thread = [...now.messages.slice(opened).filter(message => message.content?.trim()).map(message => ({ id: message.id, role: message.role, content: message.content })), ...savedLiveTurns(now)]
          const lastAsked = thread[thread.length - 1]?.role === 'user'
          return <nrAi.NrAiCard key={saved.id} kind={kind} label={label} mark={kind !== 'explain' && kind !== 'define'} placement={showPhoneChrome ? 'sheet' : 'panel'} onClose={close}
            asked={thread.filter(turn => turn.role === 'user').length}
            account={nrAiAccount} field={kind !== 'quiz' && <WithDraft store={draftStore}>{draft => <nrAi.NrAskField value={draft} onChange={setDraft}
              onSend={follow} disabled={ask.typedLoading} big={showPhoneChrome} textOnly />}</WithDraft>}>
            {quote && <p className="nr-card-quote">{quote}</p>}
            {answers.map((message, index) => <div key={message.id} data-testid="nr-notebook-answer">{kind === 'define'
              ? <SavedDefineAnswer selection={saved.card?.text || ''} content={message.content} first={index === 0} />
              : <nrAi.NrAnswer text={message.content} streaming={false} />}</div>)}
            {thread.map((turn, index) => turn.role === 'user'
              ? <p key={turn.id} className="nr-card-question" data-testid="nr-card-question">{turn.content}</p>
              : <nrAi.NrAnswer key={turn.id} text={turn.content} streaming={ask.typedLoading && index === thread.length - 1} />)}
            {ask.typedLoading && lastAsked && <nrAi.NrCardStars />}
            {edition && edition !== readerEditionKey && <p className="nr-card-made-in" data-testid="nr-card-made-in">{nrMadeIn(edition)}</p>}
            <button type="button" className="nr-notebook-passage" onClick={showPassage}>Show passage</button>
          </nrAi.NrAiCard>
        }
        const Card = showPhoneChrome ? LabPhoneCard : LabDesktopCard
        return <Card label={label} kind={action} notebook onClose={close}>
          {quote && <p className="lab-pcard-source">{quote}</p>}
          {answers.map((message, index) => <div key={message.id} className="lab-pcard-answer">{saved.card?.kind === 'define' ? <SavedDefineAnswer selection={saved.card.text || ''} content={message.content} first={index === 0} /> : <LabInlineMarkdown>{message.content}</LabInlineMarkdown>}</div>)}
          <button type="button" className="lab-pcard-link" onClick={showPassage}>Show passage</button>
          {action !== 'quiz' && <PhoneFollowField draft={draftStore} onChange={setDraft} disabled={ask.typedLoading} onSend={follow} />}
        </Card>
      })()}
      {marginPhone && phoneAsk && nrChat && askPaneElement}
      {marginPhone && phoneAsk && !nrChat && (
        <LabPhoneCard label="Chat" kind="chat" closeLabel="Close chat" onClose={() => { dictation.stop(); closePhoneAsk() }}>
          {askPaneElement}
        </LabPhoneCard>
      )}
      {marginPhone && callFullScreen && !nrChat && (
        <LabPhoneCard label={phoneCardLabel(ui('card.talk'))} kind="talk" onClose={endCall}>
          <PhoneTalkFrame>{orbSize => (
            <LabVoiceCall
              view={callView}
              getAssistantLevel={ask.getAssistantLevel}
              reducedMotion={reducedMotion}
              notice={askNoticeText}
              onMuteToggle={toggleCallMute}
              onEnd={endCall}
              onReconnect={reconnectCall}
              talkSpeed={ask.talkSpeed}
              onTalkSpeedChange={ask.setTalkSpeed}
              orbSize={orbSize}
            />
          )}</PhoneTalkFrame>
        </LabPhoneCard>
      )}

      {selectionPopup && !marginPhone && !(nrAi && popupMode === 'character' && selectionPopup.character) && (
        <SelectionPopup
          sharedReader={sharedReader}
          saveError={cardSaveWarning}
          selection={selectionPopup}
          popupRef={popupRef}
          onDictateAsk={sharedReader && !FREE_MODE ? dictateDeskAsk : undefined}
          dictatingAsk={dictation.state !== 'idle' && !!deskDictationRef.current}
          onAskQuestion={sharedReader ? question => {
            const passage = phonePassageOf(selectionPopup)
            if (continuousReader) {
              const openedAt = Date.now()
              openPhoneCard({ kind: 'ask', passage, openedAt })
              dictation.stop()
              void ask.sendTyped(question, undefined, undefined, {
                highlightedText: passage.text, conversationId: `mc_react_${openedAt}`,
                sourceLocation: { chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex },
              })
              return
            }
            closePhoneCard()
            setDesktopOpenId(null)
            setSelectionPopup(null)
            setDesktopContinuationId(null)
            setContentsConversation(null)
            setDraft('')
            setPhoneAskOpen(showPhoneChrome)
            setDesktopAskOpen(!showPhoneChrome)
            dictation.stop()
            void ask.sendTyped(question, undefined, undefined, {
              highlightedText: passage.text, conversationId: null, sourceLocation: { chapterNumber: passage.chapterNumber, chapterLabel: passage.chapterLabel, paragraphIndex: passage.paragraphIndex },
              onAccepted: () => setDraft(''),
            })
          } : undefined}
          onPassageAction={sharedReader ? phoneBarAction : undefined}
          onPassageNote={sharedReader ? phoneBarNote : undefined}
          onPassageAsk={sharedReader ? phoneBarAsk : undefined}
          onQuizPassage={sharedReader ? () => phoneBarAction('quiz') : undefined}
          onShowPage={ownPdf && selectionPopup.range && !selectionPopup.side
            ? () => { const range = selectionPopup.range!; setSelectionPopup(null); openPdfPages({ chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber, paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }) }
            : undefined}
          popupMode={popupMode}
          setPopupMode={setPopupMode}
          currentHighlightColor={selectionPopup.existingHighlightId
            ? highlightsApi.allHighlights.find(highlight => highlight.id === selectionPopup.existingHighlightId)?.color
            : undefined}
          onColorClick={(color: HighlightColor) => {
            if (selectionPopup.existingHighlightId) {
              highlightsApi.setColor(selectionPopup.existingHighlightId, color)
            } else if (selectionPopup.range) {
              const created = selectionPopup.chapterRanges ? highlightsApi.addGroup(selectionPopup.chapterRanges,color,selectionPopup.editionKey)[0] : markSelection(selectionPopup, color)
              setSelectionPopup(current => current ? { ...current, existingHighlightId: created.id } : current)
            }
          }}
          defineQuery={define.query}
          setDefineQuery={define.setQuery}
          defineResult={define.result}
          defineLoading={define.loading}
          defineNotFound={define.notFound}
          runDefine={define.run}
          onDefine={() => {
            // Define stays on the clicked word even when every other action
            // has been widened to the highlight around it.
            const lookup = selectionPopup.defineText || selectionPopup.text
            if (lookup) define.begin(lookup)
            setPopupMode('define')
          }}
          issueTag=""
          setIssueTag={() => {}}
          issueComment=""
          setIssueComment={() => {}}
          issueSubmitting={false}
          onIssueSubmit={() => {}}
          noteInput={noteInput}
          setNoteInput={setNoteInput}
          onUpdateHighlightNote={(id, note) => highlightsApi.setNote(id, note)}
          onRequestNote={(color) => {
            if (!selectionPopup.existingHighlightId && selectionPopup.range) {
              const created = selectionPopup.chapterRanges ? highlightsApi.addGroup(selectionPopup.chapterRanges,color ?? 'gold',selectionPopup.editionKey)[0] : markSelection(selectionPopup, color ?? 'gold')
              setSelectionPopup(current => current ? {
                ...current,
                existingHighlightId: created.id,
                existingNote: created.note,
              } : current)
            }
            setPopupMode('note')
          }}
          onExplanationReady={(answer) => saveExplanation({ bookId: book.bookId || 'bible', chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber, paragraphIndex: selectionPopup.paragraphIndex, passage: selectionPopup.text, answer })}
          onExplain={(answer) => {
            const text = selectionPopup.text
            if (answer) ask.keepExplanation(text, answer, selectionPopup.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber })
            dismissSelectionPopup()
            handleChat()
            setAskAttachment({ bookId: book.bookId || 'bible', text })
            setDraft('')
          }}
          onTalkExplanation={FREE_MODE ? undefined : (answer) => {
            ask.keepExplanation(selectionPopup.text, answer, selectionPopup.paragraphIndex, { bookId: book.bookId || 'bible', chapterNumber: selectionPopup.chapterNumber ?? book.chapterNumber })
            dismissSelectionPopup()
            // Let the explanation enter the hook's context before starting voice;
            // the microphone is asked for now, in the tap (Safari).
            ask.primeVoice()
            requestAnimationFrame(() => handleTalk())
          }}
          onRequestExplanation={(onDelta, text, intent) => {
            const selected = selectionPopup
            const requestAt = Date.now()
            if (sharedReader) setSharedCardSaveError(false)
            const editionKey = selectionPopup.editionKey || readerEditionKey
            const compare = editionKey === prefs.compareEdition && editionKey !== prefs.primaryEdition
            const cardKey = JSON.stringify([book.bookId, selected.chapterNumber ?? book.chapterNumber, editionKey,
              selected.paragraphIndex, selected.range?.fromWord, selected.range?.toWord, intent, text ?? selected.text])
            let cardRequest = desktopCardRequestRef.current
            if (!cardRequest || cardRequest.key !== cardKey) {
              cardRequest = { key: cardKey, id: `react_desk_${requestAt}`, at: requestAt }
              desktopCardRequestRef.current = cardRequest
            }
            return ask.explainSelection({
              text: text ?? selectionPopup.text,
              intent,
              // The pressed use rides only with the pressed word, not with one the reader typed into the card.
              ...(intent === 'define' && (text ?? selectionPopup.text).trim() === (selectionPopup.defineText || selectionPopup.text).trim() ? { inSentence: selectionPopup.defineSentence } : {}),
              editionKey,
              editionLabel: editionLabelFor(editionKey, allBookEditions),
              paragraphs: selectionPopup.paragraphs ?? (compare ? book.compareParagraphs : book.paragraphs),
              chapterNumber: selectionPopup.chapterNumber, chapterLabel: selectionPopup.chapterLabel,
              paragraphIndex: selectionPopup.paragraphIndex,
            }, onDelta).then(answer => {
              if (sharedReader && answer.trim()) {
                // The contextual card may subscribe twice while its shell
                // changes modes. Both subscriptions share one answer and one
                // stable Notebook identity, with exactly one completed write.
                if (cardRequest.savedAnswer === answer) return answer
                const range = selected.range
                const chapterNumber = selected.chapterNumber ?? book.chapterNumber
                const saved = ask.saveCard({
                  source: userBook
                    ? { kind: 'own-text', bookId: userBook.bookId, ownHex: userBook.hex, converter: userBook.edition.converter, editionKey: ownSourceEditionKey(userBook.edition) as 'own' | 'own-en' | 'own-da' }
                    : { kind: 'catalogue', bookId: book.bookId || 'bible' },
                  id: cardRequest.id, kind: intent || 'explain', chapterNumber,
                  ...(range ? { anchor: { editionKey, chapterNumber,
                    paragraphIndex: range.paragraphIndex, fromWord: range.fromWord,
                    endParagraphIndex: range.endParagraphIndex, toWord: range.toWord } } : {}),
                  text: text ?? selected.text, turns: [{ role: 'assistant', content: answer }],
                  at: cardRequest.at, u: Date.now(),
                })
                if (saved) cardRequest.savedAnswer = answer
                setSharedCardSaveError(!saved)
              }
              return answer
            })
          }}
          onCopy={() => {
            const text = selectionPopup.text
            const done = () => dismissSelectionPopup()
            if (navigator.clipboard?.writeText) {
              navigator.clipboard.writeText(text).finally(done)
            } else {
              done()
            }
          }}
          onShare={(text) => {
            if (typeof navigator !== 'undefined' && 'share' in navigator) {
              void navigator.share({ text }).finally(() => dismissSelectionPopup())
            } else {
              dismissSelectionPopup()
            }
          }}
          onDeleteHighlight={(id) => {
            const removed = nrMarking ? highlightsApi.allHighlights.find(mark => mark.id === id) : undefined
            const marks = nrMarking ? nrMarksOf(id) : []
            highlightsApi.remove(id)
            if (nrMarking) nrRemoved(removed?.note?.trim() ? 'note' : 'highlight', marks)
            dismissSelectionPopup()
          }}
          onShareHighlight={privateBook ? undefined : (id) => {
            const mark = highlightsApi.highlights.find(h => h.id === id) ?? highlightsApi.compareHighlights.find(h => h.id === id)
            dismissSelectionPopup()
            if (!mark) return
            const editionKey = mark.editionKey || selectionPopup.editionKey || readerEditionKey
            setShareTarget({
              bookId: mark.bookId || book.bookId || 'bible', editionKey, editionLabel: editionLabelFor(editionKey, allBookEditions),
              chapterNumber: mark.chapterNumber, paragraphIndex: mark.paragraphIndex, fromWord: mark.fromWord,
              endParagraphIndex: mark.endParagraphIndex, toWord: mark.toWord,
            })
          }}
          dismissPopup={dismissSelectionPopup}
          lab
          keyboardDock={isPhone || showPhoneChrome}
          darkBar={!(isPhone || showPhoneChrome)}
          newReaderBar={nrMarking ? { onShare: nrShareSelection, onNote: nrNewNote, ownPdf, slimAsk: nrSlimAsk } : undefined}
        />
      )}
      {chapterNoteEditor && (
        <LabChapterNoteEditor
          key={chapterNoteEditor.bookId + ':' + chapterNoteEditor.chapterNumber}
          initialNote={highlightsApi.chapterNotes.find(note => note.chapterNumber === chapterNoteEditor.chapterNumber)?.note ?? ''}
          keyboardDock={isPhone || showPhoneChrome}
          anchor={chapterNoteEditor}
          onSave={note => highlightsApi.setChapterNote(chapterNoteEditor.chapterNumber, note)}
          onClose={() => setChapterNoteEditor(null)}
        />
      )}

      {openFootnote && <LabFootnote open={openFootnote} onClose={() => setOpenFootnote(null)} />}

      {shareTarget && nrMarking && (() => {
        // The new reader's share sheet (newReader/marking): production's image and choices, the design's sheet.
        const NrShareSheet = nrMarking.NrShareSheet
        const paragraphs = shareTarget.editionKey === prefs.compareEdition && shareTarget.editionKey !== prefs.primaryEdition ? book.compareParagraphs : book.paragraphs
        return <NrShareSheet target={shareTarget} format={isPhone ? 'phone' : 'desktop'} align={readingAlignment}
          look={typeof document !== 'undefined' && document.documentElement.dataset.eink === 'true' ? 'eink' : resolvedDarkMode ? 'night' : prefs.theme === 'book' ? 'book' : 'paper'}
          bookTitle={nrBookTitle} chapterLabel={nr ? nr.chapterParts(shareTarget.chapterNumber === book.chapterNumber ? book.chapterTitle : book.chapters.find(chapter => chapter.number === shareTarget.chapterNumber)?.title ?? '').unit : book.chapterLabel} paragraphs={shareTarget.chapterNumber === book.chapterNumber ? paragraphs : []}
          onClose={() => setShareTarget(null)} />
      })()}
      {shareTarget && !nrMarking && (
        <LabShareSheet
          target={shareTarget}
          format={isPhone ? 'phone' : 'desktop'}
          align={readingAlignment}
          look={typeof document !== 'undefined' && document.documentElement.dataset.eink === 'true' ? 'eink' : resolvedDarkMode ? 'night' : prefs.theme === 'book' ? 'book' : 'paper'}
          onClose={() => setShareTarget(null)}
        />
      )}

      {planNoteShown && planNotePlace !== 'margin' && planNoteView}

      {!showPhoneChrome && (
        <p className="lab-visually-hidden" data-testid="lab-desktop-panes">
          {LAB_DESKTOP_PANES.join(', ')}
        </p>
      )}
      <p
        className="lab-visually-hidden"
        data-testid="lab-listen-status"
        data-chapter={String(book.chapterNumber)}
      data-playing={listen.playing ? 'true' : 'false'}
        data-src={listen.src || ''}
        data-clip={String(listen.clipIndex)}
      >
        {listen.playing ? `playing:${listen.clipIndex}` : 'stopped'}
      </p>
    </div>
    </MarginPhoneContext.Provider>
    </SavePlaceContext.Provider>
    </LanguageNoticeContext.Provider>
    </FreeModeSourceContext.Provider>
    </NewReaderSeamContext.Provider>
    </ReaderLanguageContext.Provider>
  )
}

export default LabApp
