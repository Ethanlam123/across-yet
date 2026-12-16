import { isDate, isRecord } from '../shared/guards.ts'
import {
  readQueues,
  type CrossingReading,
  type Reading,
} from '../shared/queue.ts'

/**
 * Reads the board route's reply. The browser treats it like any other data from a network.
 * Anything that is not a well-formed reading is refused, so it can never be shown as a band.
 */
export function readReading(reply: unknown): Reading | null {
  if (!isRecord(reply) || reply.success !== true || !isRecord(reply.data))
    return null

  const { checked_at, source_at, rebuilt_at, crossings } = reply.data
  if (!isDate(checked_at) || source_at !== null) return null
  if (rebuilt_at !== null && !isDate(rebuilt_at)) return null
  if (!isRecord(crossings)) return null

  const read: Record<string, CrossingReading | null> = {}
  for (const [code, value] of Object.entries(crossings)) {
    // Null is a crossing the route could not read. Anything that is neither an object nor null is left out.
    if (value === null || isRecord(value)) {
      read[code] = isRecord(value) ? readQueues(value) : null
    }
  }
  return { checked_at, source_at: null, rebuilt_at, crossings: read }
}
