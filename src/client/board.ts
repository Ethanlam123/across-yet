import { disagreement, rebuiltStale } from '../shared/board.ts'
import { hoursAt, type HoursStatus } from '../shared/hours.ts'
import { bandFor, type Band, type Reading } from '../shared/queue.ts'
import {
  findCrossing,
  type BoardCode,
  type Crossing,
  type Direction,
} from '../shared/service-record.ts'

/** What the page knows about the feed right now. Only an `ok` reading may be shown as a band. */
export type ReadingState =
  | { readonly status: 'loading' }
  | { readonly status: 'ok'; readonly reading: Reading }
  | { readonly status: 'unavailable' }

export interface Card {
  readonly crossing: Crossing
  readonly band: Band
  readonly hours: HoursStatus
  /** The reading conflicts with the published hours. */
  readonly conflict: boolean
  /** The crossing is closed by its published hours. */
  readonly closed: boolean
  /** The provider's file was already old when it was fetched. */
  readonly rebuildStale: boolean
  /** When the provider last rebuilt its file, or null when it sent no time. */
  readonly rebuiltAt: string | null
}

function bandForCard(
  crossing: Crossing,
  direction: Direction,
  state: ReadingState,
): Band {
  if (crossing.suspended || state.status !== 'ok') return 'unavailable'
  const queues = state.reading.crossings[crossing.code]
  if (queues === null || queues === undefined) return 'unavailable'
  // To Shenzhen means leaving Hong Kong, which is the departure queue; To Hong Kong is the arrival queue.
  return bandFor(
    direction === 'to-shenzhen' ? queues.depQueue : queues.arrQueue,
  )
}

/** One card for each pinned crossing, in pin order. A suspended crossing never gets a card. */
export function cardsFor(
  board: { readonly pins: readonly BoardCode[]; readonly direction: Direction },
  state: ReadingState,
  now: Date,
): readonly Card[] {
  return board.pins.flatMap((code) => {
    const crossing = findCrossing(code)
    if (crossing === undefined || crossing.suspended) return []
    const band = bandForCard(crossing, board.direction, state)
    const hours = hoursAt(crossing, now)
    return [
      {
        crossing,
        band,
        hours,
        conflict: disagreement(band, hours),
        closed: hours.state === 'closed',
        rebuildStale:
          state.status === 'ok' &&
          rebuiltStale(state.reading.rebuilt_at, state.reading.checked_at),
        rebuiltAt: state.status === 'ok' ? state.reading.rebuilt_at : null,
      },
    ]
  })
}
