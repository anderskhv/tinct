// @vitest-environment jsdom
/** The reader's used-up AI block in a store build (src/utils/storeBuild.ts): no price pills, the words instead. */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AiAllowance } from '../../../labAiAllowance'

const usedUp: AiAllowance = {
  usedFraction: 1, monthUsedFraction: 1, topUpLeftFraction: null, state: 'used_up', resetsAt: '2027-01-01T00:00:00Z',
  hasTopUp: false, hasAllowance: true, topUps: ['chat_pack_200', 'top_up_10'],
}

afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules() })

describe('used up, in a store build', () => {
  it('shows "Not included in your account" and no $5 or $10 pill', async () => {
    vi.stubEnv('VITE_STORE_BUILD', '1')
    vi.resetModules()
    const { NrAllowanceBlock } = await import('./NrAllowance')
    const { NOT_INCLUDED_IN_ACCOUNT } = await import('../../../../utils/storeBuild')
    const { container } = render(<NrAllowanceBlock allowance={usedUp} />)
    expect(screen.queryByTestId('nr-top-up')).toBeNull()
    expect(screen.queryAllByTestId('nr-top-up-pill')).toHaveLength(0)
    expect(container.textContent).toContain(NOT_INCLUDED_IN_ACCOUNT)
    expect(container.textContent).not.toMatch(/\$\d/)
  })

  it('the website keeps the pills', async () => {
    const { NrAllowanceBlock } = await import('./NrAllowance')
    const { container } = render(<NrAllowanceBlock allowance={usedUp} />)
    expect(screen.getAllByTestId('nr-top-up-pill').map(pill => pill.textContent)).toEqual(['$5', '$10'])
    expect(container.textContent).not.toContain('Not included')
  })
})
