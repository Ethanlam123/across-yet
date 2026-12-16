import { describe, expect, it } from 'vitest'
import { cardsFor, otherDirection, stripFor } from './board.ts'
import type { Brief, ReadingState, StripItem } from './board.ts'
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

function strip(
  state: ReadingState,
  time: string,
  direction: Direction = 'to-shenzhen',
  pins: readonly BoardCode[] = ['LWS', 'LSC'],
) {
  return stripFor({ pins, direction }, state, at(time))
}

/** What the strip shows for one crossing, or undefined when it is not listed. */
const shown = (items: readonly StripItem[], code: string): Brief | undefined =>
  items.find(({ crossing }) => crossing.code === code)?.brief

const codesOf = (items: readonly StripItem[]): readonly string[] =>
  items.map(({ crossing }) => crossing.code)

const UNAVAILABLE: Brief = { status: 'band', band: 'unavailable' }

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

describe('the other direction on a card', () => {
  it('shows the same crossing for the direction the board is not showing', () => {
    const state = ok({
      LWS: { arrQueue: 2, depQueue: 0 },
      LSC: { arrQueue: 0, depQueue: 1 },
    })

    expect(card('LWS', state, '18:16').other).toEqual({
      status: 'band',
      band: 'very-busy',
    })
    expect(card('LSC', state, '18:16').other).toEqual({
      status: 'band',
      band: 'normal',
    })
    expect(card('LWS', state, '18:16', 'to-hong-kong').other).toEqual({
      status: 'band',
      band: 'normal',
    })
    expect(otherDirection('to-shenzhen')).toBe('to-hong-kong')
  })

  it('shows a closed crossing as closed, with its next opening time, and never a band', () => {
    const state = ok({ LSC: { arrQueue: 0, depQueue: 0 } })

    expect(card('LSC', state, '23:00').other).toEqual({
      status: 'closed',
      opensAt: 390,
    })
    expect(card('LSC', state, '22:00').other).toEqual({
      status: 'band',
      band: 'normal',
    })
  })

  it('shows maintenance, non-service hours and Unavailable as the band does', () => {
    expect(
      card('LWS', ok({ LWS: { arrQueue: 4, depQueue: 4 } }), '18:16').other,
    ).toEqual({ status: 'band', band: 'maintenance' })
    expect(
      card('LWS', ok({ LWS: { arrQueue: 99, depQueue: 99 } }), '18:16').other,
    ).toEqual({ status: 'band', band: 'non-service' })
    expect(card('LWS', ok({ LWS: null }), '18:16').other).toEqual(UNAVAILABLE)
  })

  it('shows nothing from an earlier reading while loading or after a failure', () => {
    const cases: ReadingState[] = [
      { status: 'loading' },
      { status: 'unavailable' },
    ]

    for (const state of cases)
      expect(card('LWS', state, '18:16').other).toEqual(UNAVAILABLE)
  })
})

describe('the strip of other crossings', () => {
  const state = ok({
    HGP: { arrQueue: 2, depQueue: 0 },
    SBC: { arrQueue: 4, depQueue: 4 },
    HYW: { arrQueue: 99, depQueue: 99 },
    MKT: { arrQueue: 7, depQueue: 7 },
  })

  it('lists the crossings that are not on the board, in the order the selectors offer them', () => {
    expect(codesOf(strip(state, '12:00'))).toEqual(['HGP', 'SBC', 'HYW', 'MKT'])
  })

  it('follows a change of crossings', () => {
    expect(
      codesOf(strip(state, '12:00', 'to-shenzhen', ['HGP', 'SBC'])),
    ).toEqual(['LWS', 'LSC', 'HYW', 'MKT'])
  })

  it('never lists a suspended crossing, even when the feed reports one', () => {
    // A pin saved before its crossing was suspended can still reach the board.
    const stalePins = ['LWS', 'STK'] as unknown as readonly BoardCode[]

    expect(
      codesOf(
        strip(
          ok({ STK: { arrQueue: 0, depQueue: 0 } }),
          '12:00',
          'to-shenzhen',
          stalePins,
        ),
      ),
    ).toEqual(['LSC', 'HGP', 'SBC', 'HYW', 'MKT'])
  })

  it('reads the board’s direction', () => {
    expect(shown(strip(state, '12:00'), 'HGP')).toEqual({
      status: 'band',
      band: 'normal',
    })
    expect(shown(strip(state, '12:00', 'to-hong-kong'), 'HGP')).toEqual({
      status: 'band',
      band: 'very-busy',
    })
  })

  it('shows a closed crossing as closed, with its next opening time, and never a band', () => {
    const late = ok({
      HYW: { arrQueue: 0, depQueue: 0 },
      MKT: { arrQueue: 1, depQueue: 1 },
    })

    expect(shown(strip(late, '23:00'), 'HYW')).toEqual({
      status: 'closed',
      opensAt: 420,
    })
    expect(shown(strip(late, '23:00'), 'MKT')).toEqual({
      status: 'closed',
      opensAt: 420,
    })
    expect(shown(strip(late, '23:00', 'to-hong-kong'), 'MKT')).toEqual({
      status: 'closed',
      opensAt: 420,
    })
    expect(shown(strip(late, '07:00'), 'HYW')).toEqual({
      status: 'band',
      band: 'normal',
    })
  })

  it('shows maintenance and non-service hours as the cards do', () => {
    expect(shown(strip(state, '12:00'), 'SBC')).toEqual({
      status: 'band',
      band: 'maintenance',
    })
    expect(shown(strip(state, '12:00'), 'HYW')).toEqual({
      status: 'band',
      band: 'non-service',
    })
  })

  it('flags non-service hours inside the published hours, as the cards do', () => {
    const flagsOf = (time: string): readonly boolean[] =>
      strip(state, time).map(({ conflict }) => conflict)

    // Code 99 for Heung Yuen Wai says non-service hours, although it is open at noon.
    expect(flagsOf('12:00')).toEqual([false, false, true, false])
    // By 23:00 it is closed, and a closed crossing carries no band to conflict.
    expect(flagsOf('23:00')).toEqual([false, false, false, false])
  })

  it('shows a missing or invalid entry as Unavailable', () => {
    expect(shown(strip(ok({ HGP: null }), '12:00'), 'HGP')).toEqual(UNAVAILABLE)
    expect(shown(strip(ok({}), '12:00'), 'HGP')).toEqual(UNAVAILABLE)
    expect(shown(strip(state, '12:00'), 'MKT')).toEqual(UNAVAILABLE)
  })

  it('shows nothing from an earlier reading while loading or after a failure', () => {
    const cases: ReadingState[] = [
      { status: 'loading' },
      { status: 'unavailable' },
    ]

    for (const failed of cases)
      expect(strip(failed, '12:00').map(({ brief }) => brief)).toEqual([
        UNAVAILABLE,
        UNAVAILABLE,
        UNAVAILABLE,
        UNAVAILABLE,
      ])
  })
})
