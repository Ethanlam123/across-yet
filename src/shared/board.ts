import type { HoursStatus } from './hours.ts'
import type { Band } from './queue.ts'

/** Codes 0, 1 and 2 say how long the queue is. The other codes make no such claim. */
export const WAIT_BANDS: ReadonlySet<Band> = new Set([
  'normal',
  'busy',
  'very-busy',
])

/** Provisional until a week of use confirms how often the provider rebuilds its file (PRD D14). */
export const REBUILD_WARN_MINUTES = 30

/**
 * Whether the reading conflicts with the published hours: non-service hours while the crossing is open,
 * or a queue band while it is closed.
 */
export function disagreement(band: Band, hours: HoursStatus): boolean {
  if (band === 'non-service') {
    return hours.state === 'open' || hours.state === 'always-open'
  }
  return WAIT_BANDS.has(band) && hours.state === 'closed'
}

/** Whether the provider's file was already too old when it was fetched. */
export function rebuiltStale(
  rebuiltAt: string | null,
  checkedAt: string,
): boolean {
  // Without a rebuild time nothing vouches for the reading, so it counts as too old.
  if (rebuiltAt === null) return true
  return (
    Date.parse(checkedAt) - Date.parse(rebuiltAt) >=
    REBUILD_WARN_MINUTES * 60_000
  )
}
