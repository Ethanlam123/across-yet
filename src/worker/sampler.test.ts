import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SAMPLER = fileURLToPath(
  new URL('../../scripts/sample.mjs', import.meta.url),
)
// Loaded before the sampler, so that every request fails as it does when the provider is down.
// Nothing leaves the machine, and the route answers 503.
const OFFLINE =
  'data:text/javascript,globalThis.fetch = () => Promise.reject(new Error("offline"))'

describe('the sampler', () => {
  it('records a reading that could not be fetched as a sample, instead of crashing', () => {
    const line = execFileSync(
      process.execPath,
      ['--import', OFFLINE, SAMPLER],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )

    expect(line.trim().split('\n')).toHaveLength(1)
    expect(JSON.parse(line)).toMatchObject({
      ok: false,
      error: 'feed_unavailable',
    })
  })
})
