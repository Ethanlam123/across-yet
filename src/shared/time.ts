// Hong Kong time is UTC+8 all year, so a fixed offset is exact. There is no daylight saving to handle.
const HKT_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function millisSinceMidnight(date: Date): number {
  return (((date.getTime() + HKT_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS
}

/** Minutes since midnight in Hong Kong time, from 0 to 1439. */
export function hkMinute(date: Date): number {
  return Math.floor(millisSinceMidnight(date) / 60_000)
}

/** The calendar date in Hong Kong time, as YYYY-MM-DD. */
export function hkDate(date: Date): string {
  return new Date(date.getTime() + HKT_OFFSET_MS).toISOString().slice(0, 10)
}

const pad = (value: number) => String(value).padStart(2, '0')

/** The clock time in Hong Kong time, as HH:MM or HH:MM:SS. */
export function hkClock(date: Date, withSeconds = false): string {
  const seconds = Math.floor(millisSinceMidnight(date) / 1000)
  const hh = pad(Math.floor(seconds / 3600))
  const mm = pad(Math.floor((seconds % 3600) / 60))
  return withSeconds ? `${hh}:${mm}:${pad(seconds % 60)}` : `${hh}:${mm}`
}

/** A minute of the day as HH:MM. 1440 is the midnight that ends the day. */
export function formatMinute(minute: number): string {
  const withinDay = ((minute % 1440) + 1440) % 1440
  return `${pad(Math.floor(withinDay / 60))}:${pad(withinDay % 60)}`
}
