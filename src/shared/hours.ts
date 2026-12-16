import type { Crossing, ServiceHours } from './service-record.ts'
import { hkDate, hkMinute } from './time.ts'

const DAY = 1440
const DAY_MS = 24 * 60 * 60 * 1000

/** “Closes soon” covers this many minutes before the service ends. */
export const CLOSES_SOON_MINUTES = 30

export type HoursStatus =
  | { state: 'open'; close: number; closesSoon: boolean }
  | { state: 'closed'; opensAt: number }
  | { state: 'always-open' }
  | { state: 'suspended' }

/**
 * Whether a crossing is open at `now`, by its Hong Kong passenger hours.
 * Hours are half-open: a crossing that closes at 22:30 is already closed at 22:30.
 */
export function hoursAt(crossing: Crossing, now: Date): HoursStatus {
  if (crossing.suspended || crossing.hours === null)
    return { state: 'suspended' }
  const regular: ServiceHours = crossing.hours
  // A temporary override inside its dates replaces the regular hours for whole Hong Kong days.
  const on = (date: string): ServiceHours =>
    crossing.overrides.find(({ from, to }) => from <= date && date <= to) ??
    regular

  const minute = hkMinute(now)
  const yesterday = hkDate(new Date(now.getTime() - DAY_MS))
  const today = hkDate(now)
  const tomorrow = hkDate(new Date(now.getTime() + DAY_MS))

  // Yesterday's hours matter when a service day runs past midnight.
  for (const [start, date] of [
    [-DAY, yesterday],
    [0, today],
  ] as const) {
    const hours = on(date)
    const opens = start + hours.open
    const closes = start + hours.close
    if (minute < opens || minute >= closes) continue
    // A service that runs to midnight and starts again at midnight is not closing.
    if (closes === DAY && on(tomorrow).open === 0)
      return { state: 'always-open' }
    return {
      state: 'open',
      close: hours.close,
      closesSoon: closes - minute <= CLOSES_SOON_MINUTES,
    }
  }

  const todayHours = on(today)
  const next = minute < todayHours.open ? todayHours : on(tomorrow)
  return { state: 'closed', opensAt: next.open }
}
