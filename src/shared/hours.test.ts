import { describe, expect, it } from 'vitest'
import { hoursAt } from './hours.ts'
import { CROSSINGS, type Crossing } from './service-record.ts'

function crossing(code: string): Crossing {
  const found = CROSSINGS.find((entry) => entry.code === code)
  if (found === undefined) throw new Error(`No crossing ${code}`)
  return found
}

const at = (time: string) => new Date(`2026-12-16T${time}+08:00`)

describe('passenger hours', () => {
  it('warns that Lok Ma Chau Spur Line closes soon at 22:00 and at 22:29', () => {
    const expected = { state: 'open', close: 22 * 60 + 30, closesSoon: true }
    expect(hoursAt(crossing('LSC'), at('22:00'))).toEqual(expected)
    expect(hoursAt(crossing('LSC'), at('22:29'))).toEqual(expected)
  })

  it('does not warn at 21:59', () => {
    expect(hoursAt(crossing('LSC'), at('21:59'))).toEqual({
      state: 'open',
      close: 22 * 60 + 30,
      closesSoon: false,
    })
  })

  it('closes Lok Ma Chau Spur Line at 22:30 and names the next opening', () => {
    expect(hoursAt(crossing('LSC'), at('22:30'))).toEqual({
      state: 'closed',
      opensAt: 6 * 60 + 30,
    })
  })

  it('closes Lo Wu at midnight and keeps Huanggang open', () => {
    expect(hoursAt(crossing('LWS'), at('00:00'))).toEqual({
      state: 'closed',
      opensAt: 6 * 60 + 30,
    })
    expect(hoursAt(crossing('HGP'), at('00:00'))).toEqual({
      state: 'always-open',
    })
  })

  it('never shows a midnight closure for the 24-hour crossing', () => {
    expect(hoursAt(crossing('HGP'), at('23:45'))).toEqual({
      state: 'always-open',
    })
    expect(hoursAt(crossing('HGP'), at('23:59'))).toEqual({
      state: 'always-open',
    })
  })

  it('warns that Lo Wu closes at the end of its service day', () => {
    expect(hoursAt(crossing('LWS'), at('23:45'))).toEqual({
      state: 'open',
      close: 1440,
      closesSoon: true,
    })
  })

  it('opens Heung Yuen Wai at 07:00', () => {
    expect(hoursAt(crossing('HYW'), at('06:59'))).toEqual({
      state: 'closed',
      opensAt: 7 * 60,
    })
    expect(hoursAt(crossing('HYW'), at('07:00'))).toEqual({
      state: 'open',
      close: 22 * 60,
      closesSoon: false,
    })
  })

  it('uses a temporary override inside its dates and the regular hours outside them', () => {
    const lateNight: Crossing = {
      ...crossing('LSC'),
      overrides: [
        {
          from: '2026-12-24',
          to: '2026-12-26',
          open: 390,
          close: 1440,
          note: 'Holiday hours',
        },
      ],
    }
    expect(hoursAt(lateNight, at('23:00'))).toEqual({
      state: 'closed',
      opensAt: 390,
    })
    expect(hoursAt(lateNight, new Date('2026-12-25T23:30:00+08:00'))).toEqual({
      state: 'open',
      close: 1440,
      closesSoon: true,
    })
    expect(hoursAt(lateNight, new Date('2026-12-26T23:59:00+08:00'))).toEqual({
      state: 'open',
      close: 1440,
      closesSoon: true,
    })
    expect(hoursAt(lateNight, new Date('2026-12-27T00:00:00+08:00'))).toEqual({
      state: 'closed',
      opensAt: 390,
    })
  })

  it('keeps a crossing open after midnight when the override of the day before ends after it', () => {
    const pastMidnight: Crossing = {
      ...crossing('SBC'),
      overrides: [
        {
          from: '2026-12-31',
          to: '2026-12-31',
          open: 390,
          close: 1440 + 120,
          note: 'Late opening',
        },
      ],
    }
    expect(
      hoursAt(pastMidnight, new Date('2027-01-01T01:30:00+08:00')),
    ).toEqual({
      state: 'open',
      close: 1560,
      closesSoon: true,
    })
    expect(
      hoursAt(pastMidnight, new Date('2027-01-01T02:00:00+08:00')),
    ).toEqual({
      state: 'closed',
      opensAt: 390,
    })
  })

  it('reports a suspended crossing as suspended', () => {
    expect(hoursAt(crossing('STK'), at('12:00'))).toEqual({
      state: 'suspended',
    })
  })
})
