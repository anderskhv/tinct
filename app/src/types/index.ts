// === Languages & Styles ===

export type Language = 'en' | 'da' | 'de' | 'fr' | 'it' | 'ru'
export type Style = 'original' | 'modern' | 'verse' | 'kjv' | 'web' | 'bsb'

/** Composite key identifying an edition, e.g. 'modern-en', 'kids-da' */
export type EditionKey = string

export function makeEditionKey(style: Style, language: Language): EditionKey {
  return `${style}-${language}`
}

// === Books & Editions ===

export interface Edition {
  key: EditionKey
  language: Language
  style: Style
  label: string
  translator?: string
  year?: number
  /** Whether paragraphs align 1:1 with the canonical (Butler) edition */
  aligned: boolean
  /** Whether audiobook is available for this edition */
  hasAudio?: boolean
  /**
   * Whether `/data/editions/{bookId}-lines.json` carries this edition's verse
   * lineation. The plays store a speech as one run-together paragraph; the
   * sidecar says where its lines fall, and the reader inserts them at render
   * time without touching the stored text. Absent for every prose edition,
   * which is why no other book pays for the request.
   */
  hasVerseLines?: boolean
  /**
   * A verse edition that keeps its role as the book's original or human
   * translation: each verse line ends with a newline in its own text, and the
   * reader sets the lines exactly as for a `style: 'verse'` edition
   * (labVerseLines registerNewlineVerseLines). Thompson's 1928 Gilgamesh
   * hexameters. Absent for prose, whose newlines (a source's hard wraps) flow.
   */
  newlineVerse?: boolean
}

/** Whether the reader sets an edition's newline-ended lines as verse lines. */
export function setsNewlineVerse(edition: Pick<Edition, 'style' | 'newlineVerse'> | undefined): boolean {
  return !!edition && (edition.style === 'verse' || edition.newlineVerse === true)
}

/**
 * What a paragraph is beyond running prose, for any book: a subheading, a
 * label above a value, a list item, a chapter's subtitle or byline, or a line
 * set apart (verse, an address). Painted by the reader (lab/labParagraphStyle.ts);
 * the paragraph's text and word positions are the same either way.
 */
export type ParagraphKind = 'heading' | 'label' | 'item' | 'subtitle' | 'byline' | 'line'

/** Web links in a chapter: [paragraph, fromWord, toWord, href]; http(s) only. */
export type ChapterLink = [number, number, number, string]

/**
 * A picture in a chapter, for any book. It stands in the text as a paragraph
 * of its own whose whole text is one word, `\uFFFC` + `id` (labFigures.ts),
 * so positions, highlights, page turns and resume treat it as one item at
 * its original place. The reader lays it out from these hints, never from the
 * image itself, so pages measure the same before the image has loaded.
 */
export interface ChapterFigure {
  /** Unique within the book; the paragraph text is `\uFFFC${id}`. */
  id: string
  /** Its number in the book, in reading order ("Figure 3"). */
  number: number
  /**
   * Where the image is: a same-origin path for a built-in edition
   * (`/data/figures/<book>/<file>`), or `asset:<key>` for a reader's own book,
   * resolved on the device (labFigures.ts).
   */
  src: string
  caption?: string
  alt?: string
  /** Intrinsic size in pixels: the aspect ratio and how large it may be drawn. */
  width?: number
  height?: number
  /** A large or detailed image (a map, a plate): always shown as a strip that opens the full image. */
  large?: boolean
  /** The book names a picture here that this device cannot draw: its caption stands with a placeholder (`src` is empty). */
  unavailable?: boolean
  /**
   * A reader's own PDF (Tinct text): what it is called where "Figure N" would not fit it
   * ("Equation (2)", "Table 1", "Figure 3" as the PDF numbers it), and what it is.
   */
  label?: string
  kind?: 'figure' | 'table' | 'equation'
  /**
   * How wide it is drawn: 'column' fills the reading column (a figure, a table cut from a
   * PDF page), 'text' stands at its own size (a formula, set as large as the text around it),
   * never wider than the column. Absent: as any picture (labFigures.ts figurePlacement).
   */
  fit?: 'column' | 'text'
}

export interface Chapter {
  number: number
  title: string
  paragraphs: string[]
  /** Pictures standing in this chapter's text, each a paragraph of its own. */
  figures?: ChapterFigure[]
  /** Per paragraph, when any is more than prose. Absent for plain prose chapters. */
  kinds?: Array<ParagraphKind | null>
  /** External links by word range. A bare address in the text links by itself. */
  links?: ChapterLink[]
  /** Section path this chapter belongs to, e.g. "Old Testament — Genesis" */
  section?: string
  /** Known paragraph total when a chapter's text is not loaded yet. */
  paragraphCount?: number
  /** Known word total when a chapter's text is not loaded yet (from a chapter manifest that records it). */
  wordCount?: number
  /**
   * Who wrote this chapter, when it names a writer other than the book's
   * credit: an essay collection's or anthology's byline ("by David Deutsch"
   * under the title). The byline itself stays in the text. Absent otherwise.
   */
  author?: string
}

/** Hierarchical section for table of contents (e.g., Testament → Book → Chapter) */
export interface Section {
  title: string
  /** Nested sub-sections */
  sections?: Section[]
  /** Leaf sections reference chapter numbers */
  chapters?: number[]
}

export interface EditionData {
  chapters: Chapter[]
  /** Optional hierarchical section structure for ToC (e.g., Bible) */
  sections?: Section[]
  /**
   * The book collects writing by several authors (an essay collection, an
   * anthology): a chapter's writer is its `author`, and a chapter without one
   * is by an unnamed writer, never the book's credit (an editor, a list).
   */
  collection?: boolean
  /**
   * A play whose speeches open on their speaker ("NORA. Hide the Christmas
   * Tree…"), as Tinct's own plays are set: the reader sets each speaker as a
   * label (labVerseLines.ts). Absent for every other book.
   */
  speakers?: boolean
  /** Present when only a chapter window is loaded for fast initial render. */
  windowed?: {
    complete: false
    centerChapter: number
    loadedChapters: number[]
  }
}

export interface Book {
  id: string
  title: string
  author: string
  /**
   * Other titles readers search for ("Enchiridion" for The Manual). The library search ranks
   * them as titles; common ones for any copy live in addbooks/site/search.js ALT_TITLES.
   */
  altTitles?: string[]
  editions: Edition[]
  /** Short description for the store */
  description?: string
  /** Year of original publication */
  year?: number
  /** Word count (approximate) for reading time estimates */
  wordCount?: number
  /** CSS cover: background color */
  coverColor?: string
  /** CSS cover: accent/text color */
  coverAccent?: string
  /**
   * Local-only books are never committed to git, never deployed, never uploaded to R2.
   * They exist only on the local dev machine for personal reading.
   * Edition files for local-only books are listed in .gitignore.
   */
  localOnly?: boolean
  /**
   * A contemporary book already written in modern English (the Conjecture
   * books, 2025-26): it has no Tinct Modern English edition and none may be
   * offered, defaulted to or advertised for it. Enforced by
   * noModernEdition.test.ts.
   */
  noModernEdition?: boolean
  /**
   * ISO 3166-1 alpha-2 countries (upper case) where the work is probably still
   * in copyright, so Tinct's editions, narration and other text derived from it
   * are not served to a request whose country is known to be one of them
   * (src/data/regionRestrictions.ts, src/worker/lib/regionGate.ts). An unknown
   * country is allowed. Decided per request; the country is never stored.
   */
  restrictedCountries?: string[]
}

// === Chat ===

/** Chapter-end action context inside the existing book-scoped chat record. */
export interface ChapterChatAction {
  kind: 'discuss' | 'prepare' | 'preview'
  bookId: string
  editionKey: string
  chapterNumber: number
  chapterLabel: string
  targetChapterNumber: number
  targetChapterLabel: string
}

export interface ChatMessage {
  chapterAction?: ChapterChatAction
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  highlightedText?: string
  /** The reader's own note on the highlighted passage, when they asked from the note's card. */
  readerNote?: string
  /** Track token usage for future billing */
  tokenCount?: number
  /** Book where this message was sent */
  bookId?: string
  /** Chapter number where this message was sent */
  chapterNumber?: number
  /** First visible paragraph index when message was sent */
  paragraphIndex?: number
  /** Show a "Refresh page" action button on this message */
  refreshAction?: boolean
  /** Chapter divider marker — if set, this message renders as a divider, not a chat bubble */
  chapterDivider?: number
  /** Streaming assistant message is complete and safe to persist */
  isComplete?: boolean
  /** Spoken turns from the audiobook voice session */
  source?: 'text' | 'voice'
  /** Lab: a quick-model explanation kept in the chat (and its prompt line); sent to the companion as unverified context. */
  shownExplanation?: boolean
}

/** A group of chat messages from a single session/chapter */
export interface ChatConversation {
  id: string
  bookId: string
  chapterNumber: number
  paragraphIndex?: number
  startTimestamp: number
  endTimestamp: number
  messages: ChatMessage[]
  /** First user message, truncated for preview */
  preview: string
  /** AI-generated summary (replaces full messages in display when present) */
  summary?: string
  /** Prompt/transcript sent to generate the summary, shown for auditability. */
  summaryPrompt?: string
  /** Epoch ms when the summary was generated. */
  summaryCreatedAt?: number
  /**
   * A margin card kept in the chat history (Explain, Simplify, Define, Ask, Before you start, Recap, Quiz me,
   * Fact-check, Counterpoint…, 21 Oct 2026): its kind and passage. The conversation's messages are its question and
   * answers. A deleted card keeps only this, `gone`, with no messages (a tombstone, so it stays deleted everywhere).
   */
  card?: ChatCard
}

/** A passage in an edition as the book reader keeps it (LabHighlightRange): `toWord` is exclusive. */
export interface ChatCardAnchor {
  editionKey: string
  chapterNumber: number
  paragraphIndex: number
  fromWord: number
  endParagraphIndex: number
  toWord: number
}

export interface ChatCard {
  /** The margin's own id for the card (the conversation's id is `mc_<id>`). */
  id: string
  kind: string
  chapterNumber: number
  anchor?: ChatCardAnchor
  /** The passage as quoted. */
  text?: string
  /** The margin's boxes for the passage (a fallback for drawing it before the passage is measured). */
  rects?: number[][]
  /** The card's own state: a quiz's questions and answers, a chapter card's unit, sources. Small. */
  data?: unknown
  at: number
  /** Last change (ms): the newer copy wins on another device. */
  u: number
  gone?: true
}

// === Highlights & Annotations ===

export type HighlightColor = 'gold' | 'rose' | 'sage' | 'sky' | 'lavender'

export const HIGHLIGHT_COLORS: { key: HighlightColor; label: string; hex: string }[] = [
  { key: 'gold', label: 'Gold', hex: '#f5e6c8' },
  { key: 'rose', label: 'Rose', hex: '#f5d0d0' },
  { key: 'sage', label: 'Sage', hex: '#d0e8d0' },
  { key: 'sky', label: 'Sky', hex: '#d0e0f5' },
  { key: 'lavender', label: 'Lavender', hex: '#e0d0f5' },
]

export interface Highlight {
  id: string
  bookId: string
  editionKey: EditionKey
  chapterNumber: number
  paragraphIndex: number
  startOffset: number
  endOffset: number
  text: string
  color: HighlightColor
  note?: string
  timestamp: number
}

// === Notes ===

export interface Note {
  id: string
  bookId: string
  chapterNumber: number
  /** Stable passage anchor. Page numbers are viewport/font-dependent. */
  paragraphIndex?: number
  editionKey?: EditionKey
  quote?: string
  content: string
  sourceType: 'freeform' | 'from-chat' | 'from-highlight'
  sourceId?: string
  timestamp: number
}

// === Panel Tabs ===

export type PanelTab = 'chat' | 'notes' | 'threads'

// === Threads (Character Tracker) ===

export interface ThreadCharacter {
  id: string
  name: Record<string, string>
  epithet: Record<string, string>
  role: string
  /** Display tier. Defaults to 'supporting' when omitted. Minor entries
   *  may omit per-chapter summaries and rely on `description` instead. */
  prominence?: 'major' | 'supporting' | 'minor'
  /** Standalone bio for entries without per-chapter summaries (typically minors). */
  description?: Record<string, string>
  wikipediaUrl?: string
  searchNames: string[]
  chapters: Record<string, Record<string, string>>
}

export interface ThreadsData {
  bookId: string
  characters: ThreadCharacter[]
}

export interface CharacterMention {
  chapter: number
  paragraphIndex: number
  excerpt: string
}

// === Tiers & Features ===

export type Tier = 'none' | 'free' | 'premium'

export type Feature =
  | 'editions'
  | 'side-by-side'
  | 'highlights'
  | 'notes'
  | 'intelligent-notes'
  | 'sync'
  | 'cast'
  | 'ai-chat'
  | 'audiobook'
  | 'reading-journal'
  | 'export'
  | 'offline'

export const FEATURE_ACCESS: Record<Feature, Tier[]> = {
  'editions':          ['none', 'free', 'premium'],
  'side-by-side':      ['free', 'premium'],
  'highlights':        ['free', 'premium'],
  'notes':             ['free', 'premium'],
  'intelligent-notes': ['free', 'premium'],
  'sync':              ['free', 'premium'],
  'cast':              ['premium'],
  'ai-chat':           ['premium'],
  'audiobook':         ['premium'],
  'reading-journal':   ['premium'],
  'export':            ['premium'],
  'offline':           ['premium'],
}

// === User Profile (Supabase) ===

export interface UserProfile {
  id: string
  email: string
  stripe_customer_id: string | null
  token_balance_cents: number
  total_tokens_used: number
  created_at: string
  subscription_status: 'active' | 'canceled' | 'past_due' | null
  subscription_period_end: string | null
  messages_used_this_period: number
  message_balance: number
  period_start: string | null
}

export interface TokenUsage {
  id: string
  user_id: string
  input_tokens: number
  output_tokens: number
  cost_cents: number
  feature: string
  book_id: string | null
  chapter: number | null
  created_at: string
}

// === User State ===

/** Reader font size, stored as a rem value. Continuous slider (Kindle-style)
 * from 1.0 to 2.4 in 0.05 steps — no discrete buckets so users can
 * level-set precisely without feeling "too small" or "too big". */
export type FontSize = number
export const FONT_SIZE_MIN = 1.0
export const FONT_SIZE_MAX = 2.4
export const FONT_SIZE_STEP = 0.05
export const FONT_SIZE_DEFAULT = 1.3
export type FontFamily = 'garamond' | 'baskerville' | 'sourceserif'

export type ProgressMetric = 'percent' | 'time' | 'page' | 'location'
export type ProgressScope = 'book' | 'section' | 'chapter'

export interface ProgressDisplay {
  metric: ProgressMetric
  scope: ProgressScope
}

export interface UserPreferences {
  language: Language
  style: Style
  splitView: boolean
  splitEditionKey: EditionKey
  darkMode: boolean
  panelTab: PanelTab
  panelOpen: boolean
  readingObjective: string
  onboardingComplete: boolean
  fontSize: FontSize
  fontFamily: FontFamily
  accountDecisionSeen: boolean
  progressDisplay: ProgressDisplay
  /** Per-feature tab visibility. Only honoured for Premium users; lower tiers
   * hide Premium-gated features regardless of these flags. */
  chatHidden: boolean
  feedHidden: boolean
  castHidden: boolean
  /** Languages the reader wants to see editions in. Inferred from browser locale
   * on first visit; filterable inline in BookOnboarding; editable in Settings. */
  readingLanguages: Language[]
  voicePersona: 'female' | 'male'
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'en',
  style: 'original',
  splitView: false,
  splitEditionKey: 'modern-en',
  darkMode: false,
  panelTab: 'chat',
  panelOpen: true,
  readingObjective: '',
  onboardingComplete: false,
  fontSize: FONT_SIZE_DEFAULT,
  fontFamily: 'garamond',
  accountDecisionSeen: false,
  progressDisplay: { metric: 'page', scope: 'chapter' },
  chatHidden: false,
  feedHidden: false,
  castHidden: false,
  readingLanguages: ['en'],
  voicePersona: 'female',
}

export interface ReadingPosition {
  bookId: string
  chapterNumber: number
  currentPage: number
  totalPages: number
  scrollFraction: number // 0.0–1.0, viewport-independent canonical position
  updatedAt?: number // epoch ms — used to pick most recent across devices
  lastParagraphIndex?: number // last visible paragraph (reading) or last played paragraph (audio)
}

export interface ReadingProgress {
  bookId: string
  /** Highest chapter number fully completed (reached last page) */
  highestCompletedChapter: number
  /** Total chapters in book */
  totalChapters: number
  /** Percentage 0-100 (based on completed chapters) */
  percent: number
  /** Current position percentage 0-100 (based on chapter + page) */
  positionPercent?: number
}

/** How an edition was consumed */
export interface EditionUsage {
  key: string
  mode: 'read' | 'listened'
  /** Progress 0-100 for this edition in this chapter */
  percent?: number
}

/** A bounded trail of actual reading/listening activity within a chapter.
 * This keeps enough calendar-time detail for questions such as “what did I
 * read yesterday?” without introducing a second history store. */
export interface ReadingSessionRecord {
  startedAt: number
  lastActiveAt: number
  editionKey: string
  mode: 'read' | 'listened'
  startParagraphIndex?: number
  lastParagraphIndex?: number
}

/** Per-chapter reading record for the Feed */
export interface ChapterReadingRecord {
  chapterNumber: number
  /** Edition keys the user has read this chapter in, ordered by first use */
  editions: string[]
  /** Detailed per-edition usage (mode + progress). Going forward only. */
  editionUsage?: EditionUsage[]
  /** Total number of reading sessions (each chapter visit = 1) */
  readCount: number
  /** Epoch ms of first read */
  firstReadAt: number
  /** Epoch ms of most recent read */
  lastReadAt: number
  /** Whether the user reached the last page at least once */
  completed: boolean
  /** Last paragraph the user read or listened to in this chapter */
  lastParagraphIndex?: number
  /** Total paragraphs in this chapter (for progress display) */
  totalParagraphs?: number
  /** Cumulative seconds spent reading/listening to this chapter */
  timeSpentSeconds?: number
  /** Recent reading sessions, oldest first. Legacy records may omit this. */
  sessions?: ReadingSessionRecord[]
}

/** Full reading log for a book — powers the Reading Feed */
export interface BookReadingLog {
  bookId: string
  /** Keyed by chapter number for O(1) lookup */
  chapters: Record<number, ChapterReadingRecord>
  /** Last updated timestamp for sync conflict resolution */
  updatedAt: number
}
