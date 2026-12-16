import { disagreement, rebuiltStale } from '../shared/board.ts'
import { hoursAt, type HoursStatus } from '../shared/hours.ts'
import { bandFor, type Band, type Reading } from '../shared/queue.ts'
import {
  CROSSINGS,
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

/**
 * A crossing's status in a few words: the band of one direction, or the hours of a closed crossing.
 * A closed crossing never shows a band here.
 */
export type Brief =
  | { readonly status: 'closed'; readonly opensAt: number }
  | { readonly status: 'band'; readonly band: Band }

export interface Card {
  readonly crossing: Crossing
  readonly band: Band
  readonly hours: HoursStatus
  /** The same crossing for the direction the board is not showing. */
  readonly other: Brief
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

/** The direction the board is not showing. */
export function otherDirection(direction: Direction): Direction {
  return direction === 'to-shenzhen' ? 'to-hong-kong' : 'to-shenzhen'
}

/** The status of one crossing in one direction, in a few words: from the band and the hours a card shows. */
function briefOf(
  crossing: Crossing,
  hours: HoursStatus,
  direction: Direction,
  state: ReadingState,
): Brief {
  return hours.state === 'closed'
    ? { status: 'closed', opensAt: hours.opensAt }
    : { status: 'band', band: bandForCard(crossing, direction, state) }
}

/** One card for each pinned crossing, in pin order. A suspended crossing never gets a card. */
export function cardsFor(
  board: { readonly pins: readonly BoardCode[]; readonly direction: Direction },
  state: ReadingState,
  now: Date,
): readonly Card[] {
  const other = otherDirection(board.direction)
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
        other: briefOf(crossing, hours, other, state),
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

export interface StripItem {
  readonly crossing: Crossing
  readonly brief: Brief
  /** The reading conflicts with the published hours. */
  readonly conflict: boolean
}

/** Every crossing the selectors offer besides the two on the board, in their order, for the board's direction. */
export function stripFor(
  board: { readonly pins: readonly BoardCode[]; readonly direction: Direction },
  state: ReadingState,
  now: Date,
): readonly StripItem[] {
  const pinned = (code: string): boolean =>
    (board.pins as readonly string[]).includes(code)
  return CROSSINGS.flatMap((crossing) => {
    if (crossing.suspended || pinned(crossing.code)) return []
    const hours = hoursAt(crossing, now)
    const brief = briefOf(crossing, hours, board.direction, state)
    return [
      {
        crossing,
        brief,
        conflict: brief.status === 'band' && disagreement(brief.band, hours),
      },
    ]
  })
}
