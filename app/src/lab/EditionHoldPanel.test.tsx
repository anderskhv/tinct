// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { EditionHoldPanel } from './EditionHoldPanel'
import { HOLD_READER_LINE, TEMPORARY_EDITION_HOLDS, editionHold } from '../data/editionAvailability'

afterEach(cleanup)

it('prints one neutral line, never a hold\'s internal reason (9 Dec 2026)', () => {
  const reasons = [...Object.values(TEMPORARY_EDITION_HOLDS).map(hold => hold.reason), editionHold('jane-eyre', 'modern-da')!.reason]
  expect(reasons.length).toBeGreaterThan(1)
  render(<EditionHoldPanel title="Symposium" edition="Modern English" highlights={[]} onRecover={() => {}} />)
  const text = screen.getByTestId('edition-hold').textContent ?? ''
  expect(text).toContain(HOLD_READER_LINE)
  for (const reason of reasons) expect(text).not.toContain(reason)
  expect(text).not.toMatch(/Anders|Rights:|Cole/)
})
