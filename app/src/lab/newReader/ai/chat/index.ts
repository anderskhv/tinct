/**
 * Chat and Talk of the new reader (slice S4 part b): chat in the t menu, Talk and all its states, dictation in the ask
 * field. Part of the AI module (`../index.ts`), loaded with the switch on only; LabApp keeps every engine (useLabAsk,
 * useLabDictation, the voice session) and draws these at its branch points.
 */
import './styles.css'
import '../talk/styles.css'

export { NrChatPanel, nrChatRows, NrChatAnswerBody, NR_CHAT_WIDTH, type NrChatPanelProps } from './NrChatPanel'
export { NrChatField } from './NrChatField'
export { nrChatNoticeKind, nrDictationNotice } from './notices'
export { NrTalkPanel, NR_TALK_WIDTH, NR_TALK_TAB_WIDTH, type NrTalkPanelProps } from '../talk'
