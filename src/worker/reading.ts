import { parseFeed, type Reading } from '../shared/queue.js'

export const FEED_URL =
  'https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json'
export const FEED_TIMEOUT_MS = 10_000

/** The provider could not be reached, or what it sent failed validation. Nothing is shown from it. */
export class FeedUnavailable extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'FeedUnavailable'
  }
}

/** Fetches the resident feed once, validates it and logs keys outside the dictionary. The caller owns caching. */
export async function fetchReading(): Promise<Reading> {
  let response: Response
  let text: string
  try {
    response = await fetch(FEED_URL, {
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
      headers: { accept: 'application/json' },
      // The provider lets shared caches keep its file for five minutes. This route is the only cache.
      cache: 'no-store',
    })
    if (!response.ok) {
      throw new FeedUnavailable(`The queue feed answered ${response.status}`)
    }
    text = await response.text()
  } catch (error) {
    throw new FeedUnavailable('The queue feed could not be read', {
      cause: error,
    })
  }

  const feed = parseFeed(text)
  if (!feed.ok) {
    throw new FeedUnavailable(
      `The queue feed failed validation: ${feed.reason}`,
    )
  }
  if (feed.unexpectedKeys.length > 0) {
    console.warn(
      `Unexpected keys in the queue feed: ${feed.unexpectedKeys.join(', ')}`,
    )
  }

  const lastModified = response.headers.get('last-modified')
  const rebuiltAt =
    lastModified === null ? Number.NaN : Date.parse(lastModified)

  return {
    // The body carries no assessment time, so the time this valid reading arrived is all we can state.
    checked_at: new Date().toISOString(),
    source_at: null,
    rebuilt_at: Number.isNaN(rebuiltAt)
      ? null
      : new Date(rebuiltAt).toISOString(),
    crossings: feed.crossings,
  }
}
