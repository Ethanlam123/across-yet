import { describe, expect, it } from 'vitest'
import { cardsFor } from './board.ts'
import type { ReadingState } from './board.ts'
import type { BoardCode, Direction } from '../shared/service-record.ts'

const at = (time: string) => new Date(`2026-12-16T${time}+08:00`)

function ok(
  crossings: Record<string, { arrQueue: number; depQueue: number } | null>,
  rebuiltAt: string | null = null,
): ReadingState {
  return {
    status: 'ok',
    reading: {
      checked_at: '2026-12-16T10:16:04Z',
      source_at: null,
      rebuilt_at: rebuiltAt,
      crossings,
    },
  }
}

function card(
  code: string,
  state: ReadingState,
  time: string,
  direction: Direction = 'to-shenzhen',
) {
  const found = cardsFor(
    { pins: ['LWS', 'LSC'], direction },
    state,
    at(time),
  ).find((entry) => entry.crossing.code === code)
  if (found === undefined) throw new Error(`No card ${code}`)
  return found
}

describe('the two cards', () => {
  it('reads departures for To Shenzhen and arrivals for To Hong Kong', () => {
    const state = ok({
      LWS: { arrQueue: 2, depQueue: 0 },
      LSC: { arrQueue: 0, depQueue: 1 },
    })

    expect(card('LWS', state, '18:16').band).toBe('normal')
    expect(card('LSC', state, '18:16').band).toBe('busy')
    expect(card('LWS', state, '18:16', 'to-hong-kong').band).toBe('very-busy')
    expect(card('LSC', state, '18:16', 'to-hong-kong').band).toBe('normal')
  })

  it('shows one card for each pinned crossing, in pin order', () => {
    const cards = cardsFor(
      { pins: ['SBC', 'HGP'], direction: 'to-shenzhen' },
      ok({}),
      at('12:00'),
    )

    expect(cards.map(({ crossing }) => crossing.code)).toEqual(['SBC', 'HGP'])
  })

  it('shows Unavailable while loading, after a failure, or when the crossing is missing', () => {
    const cases: ReadingState[] = [
      { status: 'loading' },
      { status: 'unavailable' },
      ok({ LWS: null }),
    ]
    for (const state of cases)
      expect(card('LWS', state, '18:16').band).toBe('unavailable')
  })

  it('turns a code outside the dictionary into Unavailable and never a band', () => {
    expect(
      card('LWS', ok({ LWS: { arrQueue: 7, depQueue: 7 } }), '18:16').band,
    ).toBe('unavailable')
  })

  it('shows maintenance and non-service hours as their own states', () => {
    expect(
      card('LWS', ok({ LWS: { arrQueue: 4, depQueue: 4 } }), '18:16').band,
    ).toBe('maintenance')
    expect(
      card('LWS', ok({ LWS: { arrQueue: 99, depQueue: 99 } }), '18:16').band,
    ).toBe('non-service')
  })

  it('flags non-service hours inside the published hours', () => {
    expect(
      card('LSC', ok({ LSC: { arrQueue: 99, depQueue: 99 } }), '22:00')
        .conflict,
    ).toBe(true)
  })

  it('flags a band outside the published hours', () => {
    const state = ok({ LSC: { arrQueue: 0, depQueue: 0 } })

    expect(card('LSC', state, '23:00').conflict).toBe(true)
    expect(card('LSC', state, '22:00').conflict).toBe(false)
  })

  it('carries the hours of a closed crossing', () => {
    const closed = card('LSC', ok({ LSC: null }), '22:30')

    expect(closed.hours).toEqual({ state: 'closed', opensAt: 390 })
    expect(closed.closed).toBe(true)
  })

  it('says whether the provider file was already old when it was fetched', () => {
    expect(
      card('LWS', ok({}, '2026-12-16T09:40:00Z'), '18:16').rebuildStale,
    ).toBe(true)
    expect(
      card('LWS', ok({}, '2026-12-16T09:50:00Z'), '18:16').rebuildStale,
    ).toBe(false)
    expect(card('LWS', ok({}), '18:16').rebuildStale).toBe(true)
  })

  it('never gives a suspended crossing a card', () => {
    const state = ok({ STK: { arrQueue: 0, depQueue: 0 } })
    // A pin saved before its crossing was suspended can still reach the board.
    const stalePins = ['LWS', 'STK'] as unknown as readonly BoardCode[]

    expect(
      cardsFor(
        { pins: stalePins, direction: 'to-shenzhen' },
        state,
        at('18:16'),
      ),
    ).toHaveLength(1)
  })
})
