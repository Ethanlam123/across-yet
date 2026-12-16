import { describe, expect, it } from 'vitest'
import { readReading } from './reading.ts'

const CHECKED_AT = '2026-12-16T10:16:04Z'

function reply(data: unknown) {
  return { success: true, data }
}

const GOOD = {
  checked_at: CHECKED_AT,
  source_at: null,
  rebuilt_at: '2026-12-16T03:10:31Z',
  crossings: { LWS: { arrQueue: 0, depQueue: 0 }, SBC: null },
}

describe('reading the route reply', () => {
  it('reads a well-formed reply', () => {
    expect(readReading(reply(GOOD))).toEqual(GOOD)
  })

  it('ignores fields it does not know', () => {
    const extra = {
      ...GOOD,
      crossings: {
        ...GOOD.crossings,
        LWS: { ...GOOD.crossings.LWS, note: 'x' },
      },
    }

    expect(readReading(reply(extra))).toEqual(GOOD)
  })

  it('leaves out a crossing whose reply is neither an object nor null', () => {
    const odd = { ...GOOD, crossings: { LWS: '0', SBC: null } }

    expect(readReading(reply(odd))?.crossings).toEqual({ SBC: null })
  })

  it('refuses a reply that is not a success envelope', () => {
    expect(
      readReading({ success: false, error: 'feed_unavailable' }),
    ).toBeNull()
    expect(readReading({ data: GOOD })).toBeNull()
    expect(readReading(null)).toBeNull()
  })

  it.each([
    ['a check time that is not a date', { checked_at: 'yesterday' }],
    ['a missing check time', { checked_at: undefined }],
    ['a claimed assessment time', { source_at: CHECKED_AT }],
    ['a rebuild time that is not a date', { rebuilt_at: 20261216 }],
    ['a rebuild time that is not a date string', { rebuilt_at: 'soon' }],
    ['crossings that are not an object', { crossings: [] }],
  ])('refuses %s', (_case, patch) => {
    expect(readReading(reply({ ...GOOD, ...patch }))).toBeNull()
  })

  it('refuses a crossing whose codes are not integers', () => {
    const odd = { ...GOOD, crossings: { LWS: { arrQueue: '0', depQueue: 0 } } }

    expect(readReading(reply(odd))?.crossings).toEqual({ LWS: null })
  })
})
