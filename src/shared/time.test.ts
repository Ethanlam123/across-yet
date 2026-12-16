import { describe, expect, it } from 'vitest'
import { formatMinute, hkClock, hkDate, hkMinute } from './time.ts'

describe('Hong Kong time', () => {
  it('counts minutes since midnight in Hong Kong time, whatever the machine time zone is', () => {
    expect(hkMinute(new Date('2026-12-16T14:00:00Z'))).toBe(22 * 60)
    expect(hkMinute(new Date('2026-12-15T16:30:00Z'))).toBe(30)
  })

  it('gives the Hong Kong calendar date', () => {
    expect(hkDate(new Date('2026-12-15T16:59:59Z'))).toBe('2026-12-16')
    expect(hkDate(new Date('2026-12-15T15:59:59Z'))).toBe('2026-12-15')
  })

  it('formats a clock time without and with seconds', () => {
    const date = new Date('2026-12-16T10:16:04Z')
    expect(hkClock(date)).toBe('18:16')
    expect(hkClock(date, true)).toBe('18:16:04')
  })

  it('formats a minute of the day, with midnight as 00:00', () => {
    expect(formatMinute(390)).toBe('06:30')
    expect(formatMinute(1440)).toBe('00:00')
  })
})
