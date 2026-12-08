/**
 * Chat and Talk of the new reader (slice S4 part b): chat in the t menu, Talk and all its states, dictation in the ask
 * field. Loaded only with the switch on, through `newReaderSeam.ts` (`loadNewReaderChatTalk`); LabApp keeps every
 * engine (useLabAsk, useLabDictation, the voice session) and draws these at its branch points.
 */
import '../../newReaderStyles'
import './styles.css'
import '../talk/styles.css'

export { NrChatPanel, nrChatRows, NrChatAnswerBody, NR_CHAT_WIDTH, type NrChatPanelProps } from './NrChatPanel'
export { NrAskField } from './NrAskField'
export { nrChatNoticeKind, nrDictationNotice } from './notices'
export { NrTalkPanel, NR_TALK_WIDTH, NR_TALK_TAB_WIDTH, type NrTalkPanelProps } from '../talk'
