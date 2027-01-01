/** Chat's web search by Anthropic (1 Jan 2027): ships dark, and its searches are priced. The stream itself: worker.chat.test.ts. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chatWebSearchOn, WEB_SEARCH_TOOL } from './worker/routes/chat'
import { anthropicCostUsd, anthropicWebSearches } from './worker/lib/aiUsage'

describe("Chat's web search switch and price", () => {
  it('is off unless CHAT_WEB_SEARCH is "1", and wrangler.jsonc leaves it unset', () => {
    expect(chatWebSearchOn({})).toBe(false)
    expect(chatWebSearchOn({ CHAT_WEB_SEARCH: 'true' })).toBe(false)
    expect(chatWebSearchOn({ CHAT_WEB_SEARCH: '1' })).toBe(true)
    const source = readFileSync(resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
    const config = JSON.parse(source.split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n')) as { vars: Record<string, string>; env?: Record<string, { vars?: Record<string, string> }> }
    expect(config.vars.CHAT_WEB_SEARCH).toBeUndefined()
    for (const named of Object.values(config.env ?? {})) expect(named.vars?.CHAT_WEB_SEARCH).toBeUndefined()
    expect(WEB_SEARCH_TOOL).toEqual({ type: 'web_search_20260318', name: 'web_search', max_uses: 2 })
  })

  it('bills each search at $10 per 1,000 on top of the tokens', () => {
    const usage = { input_tokens: 1000, output_tokens: 100, server_tool_use: { web_search_requests: 2 } }
    expect(anthropicWebSearches(usage)).toBe(2)
    expect(anthropicCostUsd('claude-sonnet-5-6', usage)).toBeCloseTo((1000 * 2 + 100 * 10) / 1e6 + 0.02, 6)
    expect(anthropicCostUsd('claude-sonnet-5-6', { input_tokens: 1000 })).toBeCloseTo(0.002, 6)
  })
})
