import { describe, expect, it } from 'vitest'
import {
  BOARD_CODES,
  CROSSINGS,
  DEFAULT_PINS,
  type Crossing,
} from './service-record.ts'

const MINUTES_IN_DAY = 1440

function hoursAreValid({ hours, overrides }: Crossing): boolean {
  const ranges = hours === null ? overrides : [...overrides, hours]
  return ranges.every(
    ({ open, close }) => open < close && close <= 2 * MINUTES_IN_DAY,
  )
}

describe('the service record', () => {
  it('lists the six board crossings in the order of the PRD, then Sha Tau Kok', () => {
    expect(CROSSINGS.map(({ code }) => code)).toEqual([...BOARD_CODES, 'STK'])
    expect(BOARD_CODES).toEqual(['LWS', 'LSC', 'HGP', 'SBC', 'HYW', 'MKT'])
  })

  it('gives every crossing two names, a source, a review date and a reviewer', () => {
    for (const crossing of CROSSINGS) {
      expect(crossing.nameEn).not.toBe('')
      expect(crossing.nameZh).not.toBe('')
      expect(crossing.evidenceUrl).toMatch(/^https:\/\//)
      expect(crossing.reviewedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(crossing.reviewedBy).not.toBe('')
    }
  })

  it('gives every open crossing valid hours and the suspended one none', () => {
    for (const crossing of CROSSINGS) {
      expect(hoursAreValid(crossing)).toBe(true)
      expect(crossing.hours === null).toBe(crossing.suspended)
    }
  })

  it('gives every override an end date that does not come before its start', () => {
    for (const { overrides } of CROSSINGS) {
      for (const { from, to } of overrides) expect(from <= to).toBe(true)
    }
  })

  it('names only Sha Tau Kok as suspended, with the reason', () => {
    const suspended = CROSSINGS.filter(({ suspended }) => suspended)
    expect(suspended.map(({ code }) => code)).toEqual(['STK'])
    expect(suspended[0]?.suspension?.en).not.toBe('')
  })

  it('defaults to two distinct board crossings', () => {
    const [first, second] = DEFAULT_PINS
    expect(BOARD_CODES).toContain(first)
    expect(BOARD_CODES).toContain(second)
    expect(first).not.toBe(second)
  })
})
