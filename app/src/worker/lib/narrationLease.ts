/**
 * How long a sentence group is held for one synthesis: longer than one try of
 * the provider takes (25 s) and the write after it. The maker renews
 * it before each try, and pays only while it still holds it. Until 28 Dec 2026 it was held for two minutes, so a request
 * that died with its reader's connection kept the next one waiting that long.
 */
export const NARRATION_LEASE_MS = 45_000
/** Once paid for, the recording is only to be written: held for as long as a slow write may take, so nobody pays for it again. */
export const NARRATION_WRITE_LEASE_MS = 120_000

/**
 * Keeps an answer being made when its reader goes away (a pause, a turned
 * chapter): Cloudflare stops a request whose client is gone, unless it is
 * waited for. `make` calls `hold` once it takes a sentence group to make:
 * what is paid for is then kept, and the group is let go of.
 */
export function keepMaking(ctx: Pick<ExecutionContext, 'waitUntil'>, make: (hold: () => void) => Promise<Response>): Promise<Response> {
  let held = false
  const answer: Promise<Response> = make(() => {
    if (held) return
    held = true
    ctx.waitUntil(answer.then(() => {}, () => {}))
  })
  return answer
}
