// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { NrPanelShell, nrPanelJoins } from './NrPanelShell'

afterEach(cleanup)

// DESIGN-RULES.md 9.2b and measurements.md § 2: the checks at 1440 wide.
describe('the desktop panel shell draws the joins (rule 9.2b)', () => {
  it('contents (F112, x 500.25, w 540) and the edition panel (F295) have a join on each side', () => {
    expect(nrPanelJoins(500.25, 540, 1440)).toEqual({ left: true, right: true })
    expect(nrPanelJoins(690.125, 300, 1440)).toEqual({ left: true, right: true })
  })

  it('the t menu (F155, x 1150, w 290) is flush with the window and has the left join only', () => {
    expect(nrPanelJoins(1150, 290, 1440)).toEqual({ left: true, right: false })
  })

  it('every panel mounted in the shell carries its joins, left first', () => {
    const { container, rerender } = render(<NrPanelShell panel="contents" x={500.25} width={540} windowWidth={1440}>body</NrPanelShell>)
    const panel = container.querySelector('[data-testid="nr-panel"]')!
    expect(panel.getAttribute('data-panel')).toBe('contents')
    const joins = [...container.querySelectorAll('[data-testid="nr-panel-join"]')]
    expect(joins.map(join => join.className)).toEqual(['nr-panel-join is-left', 'nr-panel-join is-right'])
    rerender(<NrPanelShell panel="t" x={1150} width={290} windowWidth={1440}>body</NrPanelShell>)
    expect(container.querySelectorAll('[data-testid="nr-panel-join"]')).toHaveLength(1)
    expect(container.querySelector('[data-testid="nr-panel"]')!.className).toContain('is-flush-right')
  })
})
