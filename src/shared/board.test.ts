import { describe, expect, it } from 'vitest'
import { disagreement, rebuiltStale } from './board.ts'
import type { HoursStatus } from './hours.ts'

const OPEN: HoursStatus = {
  state: 'open',
  close: 22 * 60 + 30,
  closesSoon: false,
}
const CLOSED: HoursStatus = { state: 'closed', opensAt: 6 * 60 + 30 }

describe('disagreement between the reading and the published hours', () => {
  it('flags non-service hours inside the published hours', () => {
    expect(disagreement('non-service', OPEN)).toBe(true)
    expect(disagreement('non-service', { state: 'always-open' })).toBe(true)
  })

  it('flags a band outside the published hours', () => {
    for (const band of ['normal', 'busy', 'very-busy'] as const) {
      expect(disagreement(band, CLOSED)).toBe(true)
    }
  })

  it('accepts a band inside the hours and non-service hours outside them', () => {
    expect(disagreement('normal', OPEN)).toBe(false)
    expect(disagreement('non-service', CLOSED)).toBe(false)
  })

  it('does not flag maintenance or a missing reading, which say nothing about the hours', () => {
    for (const band of ['maintenance', 'unavailable'] as const) {
      expect(disagreement(band, OPEN)).toBe(false)
      expect(disagreement(band, CLOSED)).toBe(false)
    }
  })

  it('flags nothing on a suspended crossing', () => {
    expect(disagreement('normal', { state: 'suspended' })).toBe(false)
    expect(disagreement('non-service', { state: 'suspended' })).toBe(false)
  })
})

describe('provider rebuild time', () => {
  const CHECKED_AT = '2026-12-16T10:16:00Z'
  const minutesBefore = (minutes: number) =>
    new Date(Date.parse(CHECKED_AT) - minutes * 60_000).toISOString()

  it('raises no warning when the file was rebuilt 29 minutes before the fetch', () => {
    expect(rebuiltStale(minutesBefore(29), CHECKED_AT)).toBe(false)
  })

  it('raises the warning when the file was rebuilt 30 and 45 minutes before the fetch', () => {
    expect(rebuiltStale(minutesBefore(30), CHECKED_AT)).toBe(true)
    expect(rebuiltStale(minutesBefore(45), CHECKED_AT)).toBe(true)
  })

  it('raises the warning when the provider reports no rebuild time', () => {
    expect(rebuiltStale(null, CHECKED_AT)).toBe(true)
  })
})
