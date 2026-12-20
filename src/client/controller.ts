import type { Reading } from '../shared/queue.ts'
import type { BoardCode, Direction, Lang } from '../shared/service-record.ts'
import type { ReadingState } from './board.ts'
import {
  boundFor,
  busState,
  type Bound,
  type BusState,
  type ResolvedRoute,
  type Stop,
} from './bus.ts'
import { createLatest } from './latest.ts'
import { trainState, trainStations, type TrainState } from './train.ts'
import {
  BUS_ROUTE_KEY,
  clearSettings,
  DEFAULT_SETTINGS,
  normaliseRoute,
  saveSettings,
  toSearch,
  writeStored,
  type Settings,
  type SettingsStorage,
} from './state.ts'

/** Everything the page needs to paint one frame of the board. */
export interface Model {
  readonly settings: Settings
  readonly reading: ReadingState
  readonly bus: BusState
  /** The last stop of the bus route in the board's direction, when the route is known. */
  readonly terminus: Stop | null
  /** Every stop of the bus route in the board's direction, when the route is known. */
  readonly stops: readonly Stop[]
  /** The next trains for each rail crossing on the board. */
  readonly trains: TrainState
  /** An Update press is waiting for its answer. */
  readonly updating: boolean
  readonly now: Date
}

/** What the board needs from the page around it. The tests supply their own. */
export interface BoardSources {
  readonly storage: SettingsStorage | null
  readonly settings: Settings
  /** The bus route as it was saved, already checked against the chosen route. */
  readonly savedRoute: ResolvedRoute | null
  /** Called after every change, so the view can paint the new state. */
  changed(): void
  /** Writes the shareable part of the settings into the page address. An empty string asks for a bare address. */
  setLink(search: string): void
  /** Asks the board's route for a reading. Null when it could not be read. */
  loadReading(fresh: boolean): Promise<Reading | null>
  resolveRoute(route: string): Promise<ResolvedRoute | null>
  loadTimes(route: ResolvedRoute, direction: Direction): Promise<unknown>
  /** Asks for MTR's reply for each East Rail station. The replies are not interpreted here. */
  loadTrains(
    stations: readonly string[],
  ): Promise<Readonly<Record<string, unknown>>>
}

export interface Board {
  readonly model: () => Model
  /** On load: looks up the bus route when none is saved, then asks for everything. */
  start(): Promise<void>
  setDirection(direction: Direction): Promise<void>
  setLanguage(lang: Lang): void
  setPin(index: 0 | 1, code: BoardCode): Promise<void>
  /** Chooses the East Rail station the trains on the cards leave from. */
  setStation(station: string): Promise<void>
  clear(): Promise<void>
  update(): Promise<void>
  chooseRoute(typed: string): Promise<void>
  /** Asks for the reading, the bus times and the trains: on load, on the timer and when the tab resumes. */
  refresh(): Promise<void>
}

const LOADING: BusState = { status: 'loading' }
const NO_TRAINS: TrainState = { status: 'loading' }

/** Moves a crossing to a pin. Picking the crossing already on the other pin swaps the two. */
function pinPair(
  pins: readonly [BoardCode, BoardCode],
  index: 0 | 1,
  code: BoardCode,
): readonly [BoardCode, BoardCode] {
  const other = pins[index === 0 ? 1 : 0]
  if (index === 0) return [code, other === code ? pins[0] : other]
  return [other === code ? pins[1] : other, code]
}

/**
 * The board's state and the rules for changing it, with no page around it.
 * Every answer from the network arrives late or not at all, so each kind of answer goes through
 * its own latest-wins gate, and a failed answer always replaces what was on screen.
 */
export function createBoard(sources: BoardSources): Board {
  let settings = sources.settings
  let reading: ReadingState = { status: 'loading' }
  let updating = false
  let route = sources.savedRoute
  /** The last arrival reply. It is read against the clock again on every frame, not only when it arrives. */
  let reply: unknown = null
  /** What the bus section says while no arrival reply can be shown. */
  let notice: BusState = LOADING
  /** MTR's last replies, by station. Like the bus reply, they are read against the clock on every frame. */
  let trainReplies: Readonly<Record<string, unknown>> | null = null
  /** What the cards' train lines say while no reply can be shown. */
  let trainMessage: TrainState = NO_TRAINS

  const readings = createLatest<Reading | null>()
  const lookups = createLatest<ResolvedRoute | null>()
  const times = createLatest<unknown>()
  const trainGate = createLatest<Readonly<Record<string, unknown>>>()

  /** The route on screen right now. A function, because callbacks assign it between statements. */
  const shownRoute = (): string | null => route?.route ?? null

  function way(): Bound | null {
    return route === null ? null : boundFor(route, settings.direction)
  }

  function stopsOf(bound: Bound | null): readonly Stop[] {
    return route === null || bound === null ? [] : (route.stops[bound] ?? [])
  }

  function bus(now: Date): BusState {
    const bound = way()
    if (route === null || bound === null || reply === null) return notice
    return busState(reply, stopsOf(bound), bound, now.getTime())
  }

  const model = (): Model => ({
    settings,
    reading,
    bus: bus(new Date()),
    terminus: stopsOf(way()).at(-1) ?? null,
    stops: stopsOf(way()),
    trains:
      trainReplies === null
        ? trainMessage
        : trainState(trainReplies, settings, new Date()),
    updating,
    now: new Date(),
  })

  function patch(change: Partial<Settings>): void {
    settings = { ...settings, ...change }
    saveSettings(sources.storage, settings)
    sources.setLink(toSearch(settings))
    sources.changed()
  }

  function showReading(found: Reading | null): void {
    reading =
      found === null
        ? { status: 'unavailable' }
        : { status: 'ok', reading: found }
    updating = false
    sources.changed()
  }

  function askReading(fresh: boolean): Promise<void> {
    return readings.run(
      () => sources.loadReading(fresh),
      showReading,
      () => showReading(null),
    )
  }

  /** Forgets the times on screen, so no stop of an earlier direction or route can stay visible. */
  function forgetTimes(): void {
    times.cancel()
    reply = null
    notice = LOADING
  }

  function askTimes(): Promise<void> {
    const current = route
    if (current === null) return Promise.resolve()
    return times.run(
      () => sources.loadTimes(current, settings.direction),
      (value) => {
        reply = value
        sources.changed()
      },
      () => {
        // A failed answer replaces the times on screen: none of an earlier reply may look current.
        reply = null
        notice = { status: 'unavailable' }
        sources.changed()
      },
    )
  }

  /** Forgets the trains on screen, so no train from an earlier station or direction can stay visible. */
  function forgetTrains(): void {
    trainGate.cancel()
    trainReplies = null
    trainMessage = NO_TRAINS
  }

  function askTrains(): Promise<void> {
    const stations = trainStations(settings)
    // No railway reaches a crossing on the board, so there is nothing to ask for.
    if (stations.length === 0) return Promise.resolve()
    return trainGate.run(
      () => sources.loadTrains(stations),
      (value) => {
        trainReplies = value
        sources.changed()
      },
      () => {
        // As with the buses: a failed answer replaces the trains on screen.
        trainReplies = null
        trainMessage = { status: 'unavailable' }
        sources.changed()
      },
    )
  }

  const board: Board = {
    model,
    async start() {
      const busWork =
        route === null ? board.chooseRoute(settings.busRoute) : askTimes()
      await Promise.all([askReading(false), busWork, askTrains()])
    },
    setLanguage: (lang) => patch({ lang }),
    async setPin(index, code) {
      const stations = trainStations(settings).join()
      patch({ pins: pinPair(settings.pins, index, code) })
      // On the way back the trains belong to the crossings on the board, so other crossings are other requests.
      // On the way to Shenzhen they always come from the chosen station, and the replies on screen still stand.
      if (trainStations(settings).join() === stations) return
      forgetTrains()
      sources.changed()
      await askTrains()
    },
    async setStation(station) {
      patch({ station })
      forgetTrains()
      sources.changed()
      await askTrains()
    },
    async setDirection(direction) {
      patch({ direction })
      forgetTimes()
      forgetTrains()
      sources.changed()
      await Promise.all([askTimes(), askTrains()])
    },
    async update() {
      if (updating) return
      updating = true
      sources.changed()
      await askReading(true)
    },
    async refresh() {
      await Promise.all([askReading(false), askTimes(), askTrains()])
    },
    async chooseRoute(typed) {
      const name = normaliseRoute(typed)
      forgetTimes()
      route = null
      patch({ busRoute: name })
      await lookups.run(
        () => sources.resolveRoute(name),
        (found) => {
          route = found
          notice =
            found === null ? { status: 'not-in-feed', route: name } : LOADING
          if (found !== null) {
            writeStored(sources.storage, BUS_ROUTE_KEY, JSON.stringify(found))
          }
          sources.changed()
        },
        () => {
          notice = { status: 'unavailable' }
          sources.changed()
        },
      )
      // A lookup that was replaced by a newer choice says nothing about the route now shown.
      if (shownRoute() === name) await askTimes()
    },
    async clear() {
      clearSettings(sources.storage)
      settings = DEFAULT_SETTINGS
      sources.setLink('')
      forgetTrains()
      await Promise.all([
        board.chooseRoute(DEFAULT_SETTINGS.busRoute),
        askTrains(),
      ])
    },
  }
  return board
}
