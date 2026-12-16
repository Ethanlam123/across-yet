/**
 * Reading the Immigration Department's resident queue feed (PRD section 06).
 * Each crossing is read on its own, so one bad entry never blanks the board.
 */
import { isInteger, isRecord } from './guards.ts'

/** The nine codes in the department's data dictionary. LMC and HZM are not on the board. */
export const DICTIONARY_CODES: readonly string[] = [
  'HGP',
  'HYW',
  'HZM',
  'LMC',
  'LSC',
  'LWS',
  'MKT',
  'SBC',
  'STK',
]

export type Band =
  | 'normal'
  | 'busy'
  | 'very-busy'
  | 'maintenance'
  | 'non-service'
  | 'unavailable'

const BAND_BY_CODE: Readonly<Record<number, Band | undefined>> = {
  0: 'normal',
  1: 'busy',
  2: 'very-busy',
  4: 'maintenance',
  99: 'non-service',
}

/** The band for one queue code. A code outside the dictionary is Unavailable and never a band. */
export function bandFor(code: number | null | undefined): Band {
  return typeof code === 'number'
    ? (BAND_BY_CODE[code] ?? 'unavailable')
    : 'unavailable'
}

export interface CrossingReading {
  readonly arrQueue: number
  readonly depQueue: number
}

/** One validated fetch of the feed, as the route hands it to the page. */
export interface Reading {
  readonly checked_at: string
  readonly source_at: null
  /** When the provider last rebuilt its file. Null when it sent no `Last-Modified`. */
  readonly rebuilt_at: string | null
  readonly crossings: Record<string, CrossingReading | null>
}

export type ParsedFeed =
  | {
      ok: true
      crossings: Record<string, CrossingReading | null>
      unexpectedKeys: string[]
    }
  | { ok: false; reason: 'invalid-json' | 'duplicate-keys' }

/** Both queues of one crossing, or null when either code is missing or is not an integer. */
export function readQueues(
  value: Record<string, unknown>,
): CrossingReading | null {
  const { arrQueue, depQueue } = value
  return isInteger(arrQueue) && isInteger(depQueue)
    ? { arrQueue, depQueue }
    : null
}

function countKeys(value: unknown): number {
  if (Array.isArray(value)) {
    return value.reduce<number>((total, item) => total + countKeys(item), 0)
  }
  if (!isRecord(value)) return 0
  const children: unknown[] = Object.values(value)
  return (
    children.length +
    children.reduce<number>((total, child) => total + countKeys(child), 0)
  )
}

// A key and its colon. After JSON.parse has accepted the text, a string value is never followed by a colon,
// so only keys can match.
const KEY_AND_COLON = /"(?:[^"\\]|\\.)*"\s*:/g

/**
 * Validates the raw feed text.
 * Invalid JSON, a body that is not an object, or duplicate keys fail the whole fetch.
 * A crossing with a missing direction or a code that is not an integer comes back as null, which the board shows as Unavailable.
 */
export function parseFeed(text: string): ParsedFeed {
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'invalid-json' }
  }
  if (!isRecord(body)) return { ok: false, reason: 'invalid-json' }

  // JSON.parse keeps only the last of two equal keys, so a smaller tree means the text had duplicates.
  if (countKeys(body) !== (text.match(KEY_AND_COLON) ?? []).length) {
    return { ok: false, reason: 'duplicate-keys' }
  }

  const crossings: Record<string, CrossingReading | null> = {}
  const unexpectedKeys: string[] = []
  for (const [code, value] of Object.entries(body)) {
    if (!DICTIONARY_CODES.includes(code)) unexpectedKeys.push(code)
    else crossings[code] = isRecord(value) ? readQueues(value) : null
  }
  return { ok: true, crossings, unexpectedKeys }
}
