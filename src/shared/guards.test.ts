import { describe, expect, it } from 'vitest'
import { isDate, isInteger, isRecord, isText } from './guards.ts'

describe('guards on values from outside', () => {
  it('accepts only plain objects as records', () => {
    expect(isRecord({ a: 1 })).toBe(true)
    for (const value of [null, undefined, [], 'a', 1, new Date()]) {
      expect(isRecord(value)).toBe(false)
    }
  })

  it('accepts only whole numbers as integers', () => {
    expect(isInteger(0)).toBe(true)
    expect(isInteger(-1)).toBe(true)
    for (const value of [
      1.5,
      '1',
      null,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(isInteger(value)).toBe(false)
    }
  })

  it('accepts only strings as text', () => {
    expect(isText('')).toBe(true)
    expect(isText(1)).toBe(false)
  })

  it('accepts only strings that name a date', () => {
    expect(isDate('2026-12-16T10:16:04Z')).toBe(true)
    for (const value of ['', 'soon', 20261216, null]) {
      expect(isDate(value)).toBe(false)
    }
  })
})
