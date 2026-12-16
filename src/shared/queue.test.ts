import { describe, expect, it } from 'vitest'
import { bandFor, parseFeed } from './queue.ts'

const VALID = {
  LWS: { arrQueue: 0, depQueue: 0 },
  SBC: { arrQueue: 1, depQueue: 2 },
}
const ok = (crossings: object, unexpectedKeys: string[] = []) => ({
  ok: true,
  crossings,
  unexpectedKeys,
})

const withLws = (arrQueue: string) =>
  `{"LWS":{"arrQueue":${arrQueue},"depQueue":0},"SBC":{"arrQueue":1,"depQueue":2}}`

describe('band for a queue code', () => {
  it.each([
    [0, 'normal'],
    [1, 'busy'],
    [2, 'very-busy'],
    [4, 'maintenance'],
    [99, 'non-service'],
  ])('maps %i to %s', (code, band) => {
    expect(bandFor(code)).toBe(band)
  })

  it('returns unavailable for any other code or a missing reading', () => {
    expect(bandFor(7)).toBe('unavailable')
    expect(bandFor(-1)).toBe('unavailable')
    expect(bandFor(null)).toBe('unavailable')
  })
})

describe('parsing the queue feed', () => {
  it('reads each crossing with both directions', () => {
    expect(
      parseFeed(
        '{"LWS":{"arrQueue":0,"depQueue":0},"SBC":{"arrQueue":1,"depQueue":2}}',
      ),
    ).toEqual(ok(VALID))
  })

  it('accepts the line breaks the live feed puts between tokens', () => {
    const live =
      '{\n  "LWS":\n  {\n    "arrQueue":0,\n    "depQueue":0\n  }\n,\n  "SBC":\n  {\n    "arrQueue":1,\n    "depQueue":2\n  }\n}'
    expect(parseFeed(live)).toEqual(ok(VALID))
  })

  it('leaves out a crossing that is not in the body', () => {
    expect(parseFeed('{"LWS":{"arrQueue":0,"depQueue":0}}')).toEqual(
      ok({ LWS: VALID.LWS }),
    )
  })

  it('keeps known codes that are not on the board and leaves an unknown key out', () => {
    const result = parseFeed(
      '{"HZM":{"arrQueue":0,"depQueue":0},"LMC":{"arrQueue":0,"depQueue":0},"XYZ":{"arrQueue":0,"depQueue":0}}',
    )
    expect(result).toEqual(ok({ HZM: VALID.LWS, LMC: VALID.LWS }, ['XYZ']))
  })

  it.each(['"0"', 'null', '1.5', 'true'])(
    'makes only that crossing unavailable when its code is %s',
    (value) => {
      expect(parseFeed(withLws(value))).toEqual(
        ok({ LWS: null, SBC: VALID.SBC }),
      )
    },
  )

  it('makes a crossing unavailable when a direction is missing', () => {
    expect(
      parseFeed('{"LWS":{"depQueue":0},"SBC":{"arrQueue":1,"depQueue":2}}'),
    ).toEqual(ok({ LWS: null, SBC: VALID.SBC }))
  })

  it('keeps a negative integer, which no rule turns into a band', () => {
    expect(parseFeed(withLws('-1'))).toEqual(
      ok({ LWS: { arrQueue: -1, depQueue: 0 }, SBC: VALID.SBC }),
    )
  })

  it('does not mistake a colon inside a text value for a key', () => {
    const body = '{"LWS":{"arrQueue":0,"depQueue":0,"note":"a:b \\"c\\": d"}}'
    expect(parseFeed(body)).toEqual(ok({ LWS: { arrQueue: 0, depQueue: 0 } }))
  })

  it('accepts a body with no crossings', () => {
    expect(parseFeed('{}')).toEqual(ok({}))
  })

  it('counts the keys inside a list, so a list value is not mistaken for a duplicate key', () => {
    const body =
      '{"LWS":{"arrQueue":0,"depQueue":0,"note":[{"a":1},{"b":2}]},"SBC":{"arrQueue":1,"depQueue":2}}'

    expect(parseFeed(body)).toEqual(ok({ LWS: VALID.LWS, SBC: VALID.SBC }))
  })

  it('rejects duplicate keys inside a list', () => {
    const body = '{"LWS":{"arrQueue":0,"depQueue":0,"note":[{"a":1,"a":2}]}}'

    expect(parseFeed(body)).toEqual({ ok: false, reason: 'duplicate-keys' })
  })

  it.each([
    ['an HTML page', '<html><body>Maintenance</body></html>'],
    ['invalid JSON', '{"LWS":'],
    ['a list', '[]'],
    ['null', 'null'],
    ['a number', '42'],
    [
      'a body with NaN, which JSON cannot carry',
      '{"LWS":{"arrQueue":NaN,"depQueue":0}}',
    ],
  ])('rejects %s as a failed fetch', (_name, body) => {
    expect(parseFeed(body)).toEqual({ ok: false, reason: 'invalid-json' })
  })

  it.each([
    [
      'at the top level',
      '{"LWS":{"arrQueue":0,"depQueue":0},"LWS":{"arrQueue":1,"depQueue":1}}',
    ],
    ['inside a crossing', '{"LWS":{"depQueue":0,"depQueue":1}}'],
  ])('rejects duplicate keys %s as a failed fetch', (_name, body) => {
    expect(parseFeed(body)).toEqual({ ok: false, reason: 'duplicate-keys' })
  })
})
