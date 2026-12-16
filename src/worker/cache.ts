import type { Reading } from '../shared/queue.js'
import { fetchReading, FeedUnavailable } from './reading.js'

/** One successful fetch is shared for this long. */
export const CACHE_MS = 60_000
/** The provider is never asked twice inside this window. */
export const PROVIDER_LIMIT_MS = 10_000

interface CacheState {
  readonly reading: Reading | null
  readonly fetchedAt: number
  readonly lastProviderRequestAt: number
  readonly inflight: Promise<Reading> | null
}

// Lives in the memory of the function instance: shared where that instance runs, and nowhere else. Enough for one traveller (PRD D20).
let state: CacheState = {
  reading: null,
  fetchedAt: 0,
  lastProviderRequestAt: 0,
  inflight: null,
}

/** The provider was asked a moment ago and failed. Ask again after this many seconds. */
export class TryLater extends FeedUnavailable {
  readonly retryAfterSeconds: number

  constructor(retryAfterSeconds: number) {
    super('The provider was asked a moment ago')
    this.name = 'TryLater'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/**
 * Returns the current reading, fetching from the provider when the cache is too old.
 * `fresh` is the Update control: it skips the cache, but the provider is still never asked twice inside 10 seconds.
 * While a fetch is in progress, every caller waits for that one fetch.
 */
export function getReading(
  fresh: boolean,
  now: number = Date.now(),
): Promise<Reading> {
  if (state.inflight) return state.inflight

  const askedRecently = now - state.lastProviderRequestAt < PROVIDER_LIMIT_MS
  if (state.reading) {
    const keep = fresh ? askedRecently : now - state.fetchedAt < CACHE_MS
    if (keep) return Promise.resolve(state.reading)
  } else if (askedRecently) {
    const msLeft = PROVIDER_LIMIT_MS - (now - state.lastProviderRequestAt)
    return Promise.reject(new TryLater(Math.ceil(msLeft / 1000)))
  }

  const inflight = fetchReading()
    .then(
      (reading) => {
        state = { ...state, reading, fetchedAt: Date.parse(reading.checked_at) }
        return reading
      },
      (error: unknown) => {
        // A failed fetch drops the old reading, so none is ever shown again as current.
        state = { ...state, reading: null }
        throw error
      },
    )
    .finally(() => {
      state = { ...state, inflight: null }
    })
  state = { ...state, inflight, lastProviderRequestAt: now }
  return inflight
}
