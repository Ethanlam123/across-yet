import type { Reading } from '../shared/queue.ts'
import { CROSSINGS } from '../shared/service-record.ts'
import {
  fetchEtaReply,
  parseResolved,
  resolveRoute,
  type ResolvedRoute,
} from './bus.ts'
import { createBoard, type Model } from './controller.ts'
import { readReading } from './reading.ts'
import { createView } from './render.ts'
import { fetchTrainReplies } from './train.ts'
import {
  BUS_ROUTE_KEY,
  readSettings,
  readStored,
  type SettingsStorage,
} from './state.ts'

/** A little shorter than the route's cache, so a reading is never left on screen for two whole periods. */
const REFRESH_MS = 45_000
/** The board looks at the clock this often, so it notices the minute a crossing opens or closes. */
const TICK_MS = 1000
/** The names a bus feed uses for any border crossing on the board. */
const PORT_NAMES: readonly string[] = [
  ...new Set(CROSSINGS.flatMap(({ portNames }) => portNames)),
]

/** Some browsers refuse storage. The board then runs on its defaults. */
function safeStorage(): SettingsStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** The chosen bus route as it was saved, if it is readable and still the chosen one. */
function savedRoute(text: string | null, chosen: string): ResolvedRoute | null {
  try {
    const saved = parseResolved(JSON.parse(text ?? 'null'))
    return saved !== null && saved.route === chosen ? saved : null
  } catch {
    return null
  }
}

/** Asks the board's route for a reading. Null when the answer is not a reading the page can show. */
async function loadReading(fresh: boolean): Promise<Reading | null> {
  // `fresh=1` is the Update control. The route itself never asks the provider twice inside 10 seconds.
  const response = await fetch(`/api/reading${fresh ? '?fresh=1' : ''}`, {
    cache: 'no-store',
  })
  return response.ok ? readReading(await response.json()) : null
}

function start(): void {
  const root = document.getElementById('board')
  if (root === null) return

  const storage = safeStorage()
  const settings = readSettings(
    storage,
    window.location.search,
    navigator.language,
  )
  let paintPage: (model: Model) => void = () => undefined
  const board = createBoard({
    storage,
    settings,
    savedRoute: savedRoute(
      readStored(storage, BUS_ROUTE_KEY),
      settings.busRoute,
    ),
    changed: () => paintPage(board.model()),
    setLink: (search) =>
      window.history.replaceState(
        null,
        '',
        search === '' ? window.location.pathname : search,
      ),
    loadReading,
    resolveRoute: (route) => resolveRoute(route, PORT_NAMES),
    loadTimes: fetchEtaReply,
    loadTrains: fetchTrainReplies,
  })
  paintPage = createView(root, {
    onDirection: (direction) => void board.setDirection(direction),
    onLanguage: (lang) => board.setLanguage(lang),
    onUpdate: () => void board.update(),
    onPin: (index, code) => board.setPin(index, code),
    onClear: () => void board.clear(),
    onRoute: (typed) => void board.chooseRoute(typed),
    onStation: (station) => void board.setStation(station),
  })

  paintPage(board.model())
  // The panels below the cards were kept out of the first paint, so building the cards moved nothing visible.
  root.removeAttribute('data-booting')
  void board.start()
  window.setInterval(() => paintPage(board.model()), TICK_MS)
  window.setInterval(() => void board.refresh(), REFRESH_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void board.refresh()
  })
}

start()
