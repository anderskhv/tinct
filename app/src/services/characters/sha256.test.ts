import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { sha256Hex } from './sha256'

it('gives the SHA-256 Node gives, at every padding length and outside ASCII', () => {
  const texts = ['', 'abc', 'Queequeg—“καλός” 😀', 'x'.repeat(100_000), ...Array.from({ length: 130 }, (_, n) => 'é'.repeat(n % 3) + 'a'.repeat(n))]
  for (const text of texts) expect(sha256Hex(text)).toBe(createHash('sha256').update(text).digest('hex'))
})
