import { describe, expect, it } from 'vitest'
import { READER_COPY_AI } from './readerCopyAi'
import { READER_COPY, readerText } from './readerCopy'
import { AI_SETTINGS_COPY } from '../lab/LabAiSettings'
import { AI_USAGE_COPY } from '../lab/labAiAllowance'
import { LAB_STILL_LOOKING_LINE, LabChatError } from '../lab/labCompanion'
import { LAB_COPY } from '../lab/labCopy'
import { AI_INSTRUCTIONS_MAX_CHARS } from '../aiSettings'

// readerCopyAi.ts: production's own words for the AI surfaces, as rows the new reader can show in Danish. Their
// English is production's constant, letter for letter, so an English reader of the new reader reads what the old one
// shows (owner ruling on Danish, 8 Dec 2026; docs/design/reader-redesign/progress/S4c.md).
describe('the AI surfaces’ rows keep production’s English', () => {
  const en = (key: keyof typeof READER_COPY_AI, vars?: Record<string, string | number>) => readerText('en', key, vars)

  it('AI settings (LabAiSettings.tsx)', () => {
    expect(en('ai.settingsGeneral')).toBe(AI_SETTINGS_COPY.general)
    expect(en('ai.settingsThisBook')).toBe(AI_SETTINGS_COPY.book)
    expect(en('ai.length')).toBe(AI_SETTINGS_COPY.length)
    expect(en('ai.lengthBrief')).toBe(AI_SETTINGS_COPY.lengths.brief)
    expect(en('ai.lengthStandard')).toBe(AI_SETTINGS_COPY.lengths.standard)
    expect(en('ai.lengthDetailed')).toBe(AI_SETTINGS_COPY.lengths.detailed)
    expect(en('ai.settingsReset')).toBe(AI_SETTINGS_COPY.reset)
    expect(en('ai.settingsBookScope')).toBe(AI_SETTINGS_COPY.bookScope)
    expect(en('ai.settingsInstructions')).toBe(AI_SETTINGS_COPY.yourInstructions)
    expect(en('ai.settingsUpload')).toBe(AI_SETTINGS_COPY.upload)
    expect(en('ai.settingsUploadCut', { max: AI_INSTRUCTIONS_MAX_CHARS })).toBe(AI_SETTINGS_COPY.uploadCut)
    expect(en('ai.settingsUploadFailed')).toBe(AI_SETTINGS_COPY.uploadFailed)
    expect(en('ai.readingAngleHint')).toBe(AI_SETTINGS_COPY.readingAngleHint)
    expect(en('ai.readingAnglePlaceholder')).toBe(AI_SETTINGS_COPY.readingAnglePlaceholder)
    expect(en('ai.back')).toBe(AI_SETTINGS_COPY.back)
    expect(readerText('en', 'menu.readingAngle')).toBe(AI_SETTINGS_COPY.readingAngle)
    expect(readerText('en', 'menu.aiSettings')).toBe(AI_SETTINGS_COPY.title)
  })

  it('the allowance (labAiAllowance.ts)', () => {
    expect(en('ai.use')).toBe(AI_USAGE_COPY.label)
    expect(en('ai.useResets', { date: 'Jan 1' })).toBe(AI_USAGE_COPY.resets('Jan 1'))
    expect(en('ai.useLow')).toBe(AI_USAGE_COPY.low)
    expect(en('ai.useIncludesTopUp')).toBe(AI_USAGE_COPY.includesTopUp)
    expect(en('ai.usePaused')).toBe(AI_USAGE_COPY.usedUp)
    expect(en('ai.usePausedUntil', { date: 'Jan 1' })).toBe(AI_USAGE_COPY.usedUpUntil('Jan 1'))
    expect(en('ai.topUpSmall')).toBe(AI_USAGE_COPY.topUpAction)
    expect(en('ai.topUpLarge')).toBe(AI_USAGE_COPY.topUpMoreAction)
    expect(en('ai.topUpFailed')).toBe(AI_USAGE_COPY.topUpFailed)
  })

  it('the answer errors and the wait line (labCompanion.ts, labCopy.ts)', () => {
    expect(en('ai.busyChat')).toBe(new LabChatError('rate_limit_error').message)
    expect(en('ai.busyService')).toBe(new LabChatError('overloaded_error').message)
    expect(en('ai.unavailable')).toBe(new LabChatError('authentication_error').message)
    expect(en('ai.interrupted')).toBe(new LabChatError('interrupted').message)
    expect(en('ai.resting')).toBe(LAB_COPY.aiResting)
    expect(en('ai.signIn')).toBe(LAB_COPY.accountSignIn)
    expect(en('ai.stillLooking')).toBe(LAB_STILL_LOOKING_LINE)
  })

  it('is joined into READER_COPY, with a Danish word for every row', () => {
    for (const [key, row] of Object.entries(READER_COPY_AI)) {
      expect(READER_COPY[key as keyof typeof READER_COPY]).toBe(row)
      expect((row as { da?: string }).da?.trim(), key).toBeTruthy()
    }
  })
})
