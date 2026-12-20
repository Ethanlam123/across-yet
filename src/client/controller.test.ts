import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Direction } from '../shared/service-record.ts'
import type { Reading } from '../shared/queue.ts'
import type { ResolvedRoute } from './bus.ts'
import { cardsFor, stripFor, type Brief } from './board.ts'
import { createBoard, type BoardSources } from './controller.ts'
import {
  BUS_ROUTE_KEY,
  DEFAULT_SETTINGS,
  readSettings,
  readStored,
  type SettingsStorage,
} from './state.ts'

// 10:52:04 HKT on 16 December 2026.
const NOW = Date.parse('2026-12-16T10:52:04+08:00')
const READING: Reading = {
  checked_at: '2026-12-16T10:52:00Z',
  source_at: null,
  rebuilt_at: null,
  crossings: {
    LWS: { arrQueue: 0, depQueue: 0 },
    LSC: { arrQueue: 0, depQueue: 0 },
  },
}
const KWAI_FONG = {
  id: '376B94FDBA371A25',
  nameEn: 'Kwai Fong',
  nameZh: '葵芳',
}
const HUANGGANG = {
  id: 'C9A6689E84F83D1A',
  nameEn: 'Huanggang Port',
  nameZh: '皇崗口岸',
}
const B10: ResolvedRoute = {
  route: 'B10',
  company: 'KMB',
  serviceTypes: { O: '1', I: '1' },
  towardsPort: 'O',
  stops: { O: [KWAI_FONG, HUANGGANG], I: [HUANGGANG, KWAI_FONG] },
}
const named = (route: string): ResolvedRoute => ({ ...B10, route })
const arrival = (time: string) => ({
  dir: 'O',
  seq: 1,
  eta: `2026-12-16T${time}+08:00`,
  rmk_en: '',
})
const TIMES = {
  generated_timestamp: '2026-12-16T10:52:00+08:00',
  data: [arrival('10:53:00'), arrival('10:58:00')],
}
const LOADING = { status: 'loading' }
const UNAVAILABLE: Brief = { status: 'band', band: 'unavailable' }
/** One train as MTR's feed sends it: Hong Kong time without a zone. */
const train = (dest: string, time: string) => ({
  dest,
  time: `2026-12-16 ${time}`,
  plat: '1',
  ttnt: '1',
})
/** MTR's reply for one station at NOW. */
const trainsAt = (station: string, up: unknown[], down: unknown[] = []) => ({
  sys_time: '2026-12-16 10:52:04',
  curr_time: '2026-12-16 10:52:00',
  data: { [`EAL-${station}`]: { UP: up, DOWN: down } },
  status: 1,
  message: 'successful',
  isdelay: 'N',
})
const KOWLOON_TONG = trainsAt('KOT', [
  train('LMC', '10:55:01'),
  train('LOW', '10:53:01'),
  train('LOW', '10:58:01'),
])
const TRAINS = {
  KOT: KOWLOON_TONG,
  LOW: trainsAt(
    'LOW',
    [],
    [train('ADM', '10:55:01'), train('HUH', '11:02:01')],
  ),
  LMC: trainsAt('LMC', [], [train('ADM', '11:03:01')]),
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function memoryStorage(): SettingsStorage {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }
}

function setup(overrides: Partial<BoardSources> = {}) {
  const storage = memoryStorage()
  const changed = vi.fn()
  const links: string[] = []
  const asked = {
    reading: [] as boolean[],
    times: [] as Direction[],
    trains: [] as string[][],
  }
  const sources: BoardSources = {
    storage,
    settings: DEFAULT_SETTINGS,
    savedRoute: B10,
    changed,
    setLink: (search) => void links.push(search),
    loadReading: async (fresh) => {
      asked.reading.push(fresh)
      return READING
    },
    loadTrains: async (stations) => {
      asked.trains.push([...stations])
      return TRAINS
    },
    resolveRoute: async () => B10,
    loadTimes: async (_route, direction) => {
      asked.times.push(direction)
      return TIMES
    },
    ...overrides,
  }
  return { board: createBoard(sources), storage, changed, links, asked }
}

/** The clock times shown at the first stop, or null when no times are shown. */
const kwaiFongTimes = (
  board: ReturnType<typeof createBoard>,
): readonly string[] | null => {
  const { bus } = board.model()
  if (bus.status !== 'times') return null
  return (bus.rows[0]?.times ?? []).map(({ at }) => at.slice(11, 16))
}

describe('the reading', () => {
  it('starts as loading and shows the reading once it arrives', async () => {
    const { board } = setup()

    expect(board.model().reading).toEqual(LOADING)
    await board.refresh()

    expect(board.model().reading).toEqual({ status: 'ok', reading: READING })
  })

  it('replaces every band with Unavailable when the route answers with an error', async () => {
    const { board } = setup({ loadReading: async () => null })
    await board.refresh()
    await board.refresh()

    expect(board.model().reading).toEqual({ status: 'unavailable' })
  })

  it('replaces every band with Unavailable when the route cannot be reached', async () => {
    const { board } = setup({
      loadReading: async () => {
        throw new Error('offline')
      },
    })
    await board.refresh()

    expect(board.model().reading).toEqual({ status: 'unavailable' })
  })

  it('asks for a cached reading by default and a fresh one on Update', async () => {
    const { board, asked } = setup()
    await board.refresh()
    await board.update()

    expect(asked.reading).toEqual([false, true])
  })

  it('ignores an Update press while one is already waiting', async () => {
    const answer = deferred<Reading | null>()
    let presses = 0
    const { board, asked } = setup({
      loadReading: async (fresh) => {
        asked.reading.push(fresh)
        presses += 1
        return presses === 1 ? READING : answer.promise
      },
    })
    await board.refresh()

    const first = board.update()
    await board.update()
    expect(asked.reading).toEqual([false, true])
    expect(board.model().updating).toBe(true)

    answer.resolve(READING)
    await first
    expect(board.model().updating).toBe(false)
  })

  it('drops an older answer that arrives after a newer one', async () => {
    const older = deferred<Reading | null>()
    let calls = 0
    const { board } = setup({
      loadReading: async () => {
        calls += 1
        return calls === 2 ? older.promise : READING
      },
    })
    await board.refresh()

    const second = board.refresh()
    await board.refresh()
    older.resolve(null)
    await second

    expect(board.model().reading.status).toBe('ok')
  })
})

describe('the strip and the other-direction line', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('shows nothing from an earlier reading once the route answers with an error', async () => {
    let failing = false
    const { board } = setup({
      loadReading: async () =>
        failing
          ? null
          : {
              ...READING,
              crossings: {
                ...READING.crossings,
                HGP: { arrQueue: 1, depQueue: 1 },
              },
            },
    })
    /** Every status in brief on the page: the strip's items, then each card's line for the other direction. */
    const shown = (): readonly Brief[] => {
      const { settings, reading, now } = board.model()
      return [
        ...stripFor(settings, reading, now).map(({ brief }) => brief),
        ...cardsFor(settings, reading, now).map(({ other }) => other),
      ]
    }

    await board.refresh()
    expect(shown()[0]).toEqual({ status: 'band', band: 'busy' })

    failing = true
    await board.refresh()

    // Every crossing is open at this hour, so each one must say Unavailable.
    expect(shown()).toEqual(Array<Brief>(6).fill(UNAVAILABLE))
  })
})

describe('My bus', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('looks the route up on start when none is saved', async () => {
    const { board } = setup({
      savedRoute: null,
      resolveRoute: async (route) => named(route),
    })

    expect(board.model().bus).toEqual(LOADING)
    await board.start()

    expect(board.model().bus.status).toBe('times')
    expect(board.model().reading.status).toBe('ok')
  })
  it('shows the section as loading from a direction switch until the other direction answers', async () => {
    const answer = deferred<unknown>()
    const { board, asked } = setup({
      loadTimes: async (_route, direction) => {
        asked.times.push(direction)
        return asked.times.length === 1 ? TIMES : answer.promise
      },
    })
    await board.refresh()
    expect(board.model().bus.status).toBe('times')

    const switching = board.setDirection('to-hong-kong')
    // The heading already names the new direction, so no stop of the old one may be left on the page.
    expect(board.model().bus).toEqual(LOADING)

    answer.resolve(TIMES)
    await switching
    expect(board.model().bus.status).toBe('times')
    expect(asked.times).toEqual(['to-shenzhen', 'to-hong-kong'])
    expect(board.model().terminus).toEqual(KWAI_FONG)
    expect(board.model().stops).toEqual(B10.stops.I)
  })

  it('names the stops as soon as the route is known, before their times arrive', () => {
    const { board } = setup()

    // With the names, the rows can be laid out with blank tickets, so the list has its final height.
    expect(board.model().bus).toEqual(LOADING)
    expect(board.model().stops).toEqual(B10.stops.O)
  })

  it('drops a bus answer that is still on its way when the route changes', async () => {
    const old = deferred<unknown>()
    const { board } = setup({
      loadTimes: async () => old.promise,
      resolveRoute: async () => null,
    })

    const switching = board.setDirection('to-hong-kong')
    await board.chooseRoute('b9')
    old.resolve(TIMES)
    await switching

    expect(board.model().bus).toEqual({ status: 'not-in-feed', route: 'B9' })
  })

  it('keeps the section on loading while a route is being looked up', async () => {
    const lookup = deferred<ResolvedRoute | null>()
    const { board } = setup({ resolveRoute: () => lookup.promise })

    const choosing = board.chooseRoute('B9')
    await board.refresh()
    expect(board.model().bus).toEqual(LOADING)

    lookup.resolve(named('B9'))
    await choosing
    expect(board.model().bus.status).toBe('times')
  })

  it('lets a failed lookup that was replaced change nothing', async () => {
    const firstLookup = deferred<ResolvedRoute | null>()
    let lookups = 0
    const { board } = setup({
      resolveRoute: (route) => {
        lookups += 1
        return lookups === 1
          ? firstLookup.promise
          : Promise.resolve(named(route))
      },
    })

    const older = board.chooseRoute('B8')
    await board.chooseRoute('B9')
    firstLookup.reject(new Error('offline'))
    await older

    expect(board.model().bus.status).toBe('times')
    expect(board.model().settings.busRoute).toBe('B9')
  })

  it('shows bus times as unavailable when the feed cannot be reached', async () => {
    const { board } = setup({
      loadTimes: async () => {
        throw new Error('offline')
      },
    })
    await board.refresh()

    expect(board.model().bus).toEqual({ status: 'unavailable' })
  })

  it('never leaves an earlier bus time on screen once the feed fails', async () => {
    let failing = false
    const { board } = setup({
      loadTimes: async () => {
        if (failing) throw new Error('offline')
        return TIMES
      },
    })
    await board.refresh()
    expect(kwaiFongTimes(board)).toEqual(['10:53', '10:58'])

    failing = true
    await board.refresh()

    expect(board.model().bus).toEqual({ status: 'unavailable' })
  })

  it('drops a bus time the moment it passes, without asking the feed again', async () => {
    const { board, asked } = setup()
    await board.refresh()
    expect(kwaiFongTimes(board)).toEqual(['10:53', '10:58'])

    vi.setSystemTime(NOW + 60_000)

    expect(kwaiFongTimes(board)).toEqual(['10:58'])
    expect(asked.times).toHaveLength(1)
  })

  it('shows bus times as unavailable once the data is five minutes old', async () => {
    const { board } = setup()
    await board.refresh()

    vi.setSystemTime(NOW + 4 * 60_000)
    expect(board.model().bus.status).toBe('times')

    vi.setSystemTime(NOW + 5 * 60_000)
    expect(board.model().bus).toEqual({ status: 'unavailable' })
  })

  it('saves a route once the feed has resolved it', async () => {
    const { board, storage } = setup({
      resolveRoute: async (route) => named(route),
    })
    await board.chooseRoute('b9')

    const saved = JSON.parse(readStored(storage, BUS_ROUTE_KEY) ?? 'null')
    expect(saved.route).toBe('B9')
  })

  it('shows a Citybus route by its inbound run on the way to the port, and saves its company', async () => {
    const port = { id: '003939', nameEn: 'Huanggang Port', nameZh: '皇崗口岸' }
    const island = {
      id: '001382',
      nameEn: 'Siu Sai Wan (Island Resort)',
      nameZh: '小西灣 (藍灣半島)',
    }
    // Citybus runs B13 from the port to the island, so the way to the port is its inbound run.
    const b13: ResolvedRoute = {
      route: 'B13',
      company: 'CTB',
      serviceTypes: { O: '1', I: '1' },
      towardsPort: 'I',
      stops: { O: [port, island], I: [island, port] },
    }
    const { board, storage } = setup({
      resolveRoute: async () => b13,
      loadTimes: async () => ({
        generated_timestamp: '2026-12-16T10:52:00+08:00',
        data: [
          { dir: 'I', seq: 1, eta: '2026-12-16T10:55:00+08:00', rmk_en: '' },
          { dir: 'I', seq: 2, eta: '2026-12-16T11:05:00+08:00', rmk_en: '' },
        ],
      }),
    })
    await board.chooseRoute('b13')

    expect(board.model().terminus).toEqual(port)
    expect(board.model().bus).toMatchObject({
      status: 'times',
      rows: [
        {
          stop: island,
          times: [{ at: '2026-12-16T10:55:00+08:00', scheduled: false }],
        },
        {
          stop: port,
          times: [{ at: '2026-12-16T11:05:00+08:00', scheduled: false }],
        },
      ],
    })
    expect(
      JSON.parse(readStored(storage, BUS_ROUTE_KEY) ?? 'null'),
    ).toMatchObject({
      route: 'B13',
      company: 'CTB',
    })
  })
})

describe('My train', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  /** The times shown on a rail crossing's card, or null while none can be shown. */
  const trainsTo = (
    board: ReturnType<typeof createBoard>,
    code: string,
  ): readonly string[] | null => {
    const { trains } = board.model()
    if (trains.status !== 'times') return null
    return trains.lines[code]?.times ?? []
  }

  it('asks for the chosen station on the way to Shenzhen, and shows only the trains bound for each crossing', async () => {
    const { board, asked } = setup()

    expect(board.model().trains).toEqual(LOADING)
    await board.refresh()

    expect(asked.trains).toEqual([['KOT']])
    expect(trainsTo(board, 'LWS')).toEqual([
      '2026-12-16T10:53:01+08:00',
      '2026-12-16T10:58:01+08:00',
    ])
    expect(trainsTo(board, 'LSC')).toEqual(['2026-12-16T10:55:01+08:00'])
  })

  it('asks for each crossing’s own station on the way back', async () => {
    const { board, asked } = setup()
    await board.refresh()

    await board.setDirection('to-hong-kong')

    expect(asked.trains).toEqual([['KOT'], ['LOW', 'LMC']])
    expect(trainsTo(board, 'LWS')).toHaveLength(2)
    expect(trainsTo(board, 'LSC')).toHaveLength(1)
  })

  it('asks for nothing when no railway reaches a crossing on the board', async () => {
    const { board, asked } = setup({
      settings: { ...DEFAULT_SETTINGS, pins: ['HGP', 'SBC'] },
    })
    await board.refresh()
    await board.setDirection('to-hong-kong')

    expect(asked.trains).toEqual([])
  })

  it('shows the line as loading from a direction switch until the answer arrives', async () => {
    const answer = deferred<Readonly<Record<string, unknown>>>()
    const { board } = setup({
      loadTrains: async (stations) =>
        stations.includes('LOW') ? answer.promise : TRAINS,
    })
    await board.refresh()
    expect(board.model().trains.status).toBe('times')

    const switching = board.setDirection('to-hong-kong')
    // No train of the old direction may stay on screen under the new one.
    expect(board.model().trains).toEqual(LOADING)

    answer.resolve(TRAINS)
    await switching
    expect(board.model().trains.status).toBe('times')
  })

  it('shows trains as unavailable when the feed cannot be reached, and never an earlier train', async () => {
    let failing = false
    const { board } = setup({
      loadTrains: async () => {
        if (failing) throw new Error('offline')
        return TRAINS
      },
    })
    await board.refresh()
    expect(trainsTo(board, 'LWS')).toHaveLength(2)

    failing = true
    await board.refresh()

    expect(board.model().trains).toEqual({ status: 'unavailable' })
  })

  it('shows trains as unavailable when a reply cannot be read', async () => {
    const { board } = setup({ loadTrains: async () => ({}) })
    await board.refresh()

    expect(board.model().trains).toEqual({ status: 'unavailable' })
  })

  it('links to MTR’s notice while the feed reports special arrangements', async () => {
    const { board } = setup({
      loadTrains: async () => ({
        KOT: {
          ...KOWLOON_TONG,
          status: 0,
          url: 'https://www.mtr.com.hk/alert/x.html',
        },
      }),
    })
    await board.refresh()

    expect(board.model().trains).toEqual({
      status: 'notice',
      url: 'https://www.mtr.com.hk/alert/x.html',
    })
  })

  it('drops a train the moment it passes, without asking the feed again', async () => {
    const { board, asked } = setup()
    await board.refresh()
    expect(trainsTo(board, 'LWS')).toHaveLength(2)

    vi.setSystemTime(NOW + 60_000)

    expect(trainsTo(board, 'LWS')).toEqual(['2026-12-16T10:58:01+08:00'])
    expect(asked.trains).toHaveLength(1)
  })

  it('shows trains as unavailable once the feed’s data time is more than two minutes old', async () => {
    const { board } = setup()
    await board.refresh()

    // The reply was four seconds old at NOW.
    vi.setSystemTime(NOW + 116_000)
    expect(board.model().trains.status).toBe('times')

    vi.setSystemTime(NOW + 117_000)
    expect(board.model().trains).toEqual({ status: 'unavailable' })
  })

  it('drops an answer that is still on its way when the station changes', async () => {
    const old = deferred<Readonly<Record<string, unknown>>>()
    let asks = 0
    const { board } = setup({
      loadTrains: async () =>
        asks++ === 0
          ? old.promise
          : {
              HUH: trainsAt('HUH', [
                train('LOW', '10:53:01'),
                train('LMC', '10:55:01'),
              ]),
            },
    })

    const first = board.refresh()
    const switching = board.setStation('HUH')
    await switching
    // Kowloon Tong's answer arrives late, after Hung Hom's own answer is on screen.
    old.resolve(TRAINS)
    await first

    expect(board.model().settings.station).toBe('HUH')
    expect(trainsTo(board, 'LWS')).toEqual(['2026-12-16T10:53:01+08:00'])
  })

  it('saves the chosen station', async () => {
    const { board, storage } = setup()
    await board.setStation('HUH')

    expect(readSettings(storage, '', null).station).toBe('HUH')
  })

  it('asks again when a pin changes which crossings a railway reaches', async () => {
    const { board, asked } = setup()
    await board.refresh()
    await board.setDirection('to-hong-kong')

    await board.setPin(0, 'SBC')

    expect(asked.trains).toEqual([['KOT'], ['LOW', 'LMC'], ['LMC']])
  })

  it('asks for nothing more when a change of crossings leaves the stations as they were', async () => {
    const { board, asked } = setup()
    await board.refresh()

    // On the way to Shenzhen the trains always come from the chosen station.
    await board.setPin(0, 'HGP')

    expect(asked.trains).toEqual([['KOT']])
    expect(board.model().trains.status).toBe('times')
  })
})

describe('settings', () => {
  it('saves each change and writes the crossings and direction into the link', async () => {
    const { board, storage, links } = setup()
    await board.setDirection('to-hong-kong')
    board.setPin(0, 'HGP')

    expect(readSettings(storage, '', null)).toMatchObject({
      pins: ['HGP', 'LSC'],
      direction: 'to-hong-kong',
    })
    expect(links.at(-1)).toBe('?c=HGP,LSC&d=to-hong-kong')
  })

  it('swaps the two crossings when one of them is chosen twice', () => {
    const { board } = setup()

    board.setPin(0, 'LSC')
    expect(board.model().settings.pins).toEqual(['LSC', 'LWS'])

    board.setPin(1, 'LSC')
    expect(board.model().settings.pins).toEqual(['LWS', 'LSC'])
  })

  it('clears everything and looks the default route up again', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const { board, storage, links } = setup({
      resolveRoute: async (route) => named(route),
    })
    await board.chooseRoute('b9')
    board.setLanguage('zh-HK')

    await board.clear()

    expect(board.model().settings).toEqual(DEFAULT_SETTINGS)
    expect(links).toContain('')
    expect(JSON.parse(readStored(storage, BUS_ROUTE_KEY) ?? 'null').route).toBe(
      'B10',
    )
    expect(board.model().bus.status).toBe('times')
    vi.useRealTimers()
  })

  it('tells the view about each change', async () => {
    const { board, changed } = setup()

    expect(changed).not.toHaveBeenCalled()
    await board.refresh()

    expect(changed).toHaveBeenCalled()
  })
})
