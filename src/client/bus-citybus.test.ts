import { afterEach, describe, expect, it, vi } from 'vitest'
import { CROSSINGS } from '../shared/service-record.ts'
import {
  CTB_API,
  KMB_API,
  busState,
  fetchEtaReply,
  parseResolved,
  resolveRoute,
  type Bound,
  type ResolvedRoute,
  type Stop,
} from './bus.ts'

// 10:52 HKT on 16 December 2026, the moment of the PRD's example.
const NOW = Date.parse('2026-12-16T10:52:00+08:00')
/** Every port name of the service record, collected as the page collects them. */
const PORT_NAMES = [...new Set(CROSSINGS.flatMap(({ portNames }) => portNames))]

const stop = (id: string, nameEn: string, nameZh = nameEn): Stop => ({
  id,
  nameEn,
  nameZh,
})
/** The shape the feeds themselves use for a stop. */
const feedStop = ({ id, nameEn, nameZh }: Stop) => ({
  stop: id,
  name_en: nameEn,
  name_tc: nameZh,
})

/** A stop and a route of the KMB feed, to check that neither passes as a Citybus one. */
const KWAI_FONG = stop(
  '376B94FDBA371A25',
  'Kwai Fong (Kwai Tsui Estate) Bus Terminus',
  '葵芳(葵翠邨)總站',
)
const B10: ResolvedRoute = {
  route: 'B10',
  company: 'KMB',
  serviceTypes: { O: '1', I: '1' },
  towardsPort: 'O',
  stops: { O: [KWAI_FONG], I: [] },
}

/** B13 as the Citybus feed names its stops. A Citybus stop has a six-digit number. */
const SIU_SAI_WAN = stop(
  '001382',
  'Siu Sai Wan (Island Resort)',
  '小西灣 (藍灣半島)',
)
const HEALTHY_GARDENS = stop(
  '001277',
  "Healthy Gardens, King's Road",
  '健威花園, 英皇道',
)
const PORT = stop('003939', 'Huanggang Port', '皇崗口岸')
const FULLVIEW_GARDEN = stop(
  '001311',
  'Fullview Garden, Siu Sai Wan Road',
  '富景花園, 小西灣道',
)
/** Citybus runs B13 from the port to the island, so the way to the port is its inbound run. */
const TO_PORT = [SIU_SAI_WAN, HEALTHY_GARDENS, PORT]
const FROM_PORT = [PORT, FULLVIEW_GARDEN, SIU_SAI_WAN]
const B13: ResolvedRoute = {
  route: 'B13',
  company: 'CTB',
  serviceTypes: { O: '1', I: '1' },
  towardsPort: 'I',
  stops: { O: FROM_PORT, I: TO_PORT },
}

/** How the Citybus feed writes one entry of a route's stop list. The stop number is a number. */
const ctbStop = (dir: Bound, seq: number, { id }: Stop) => ({
  co: 'CTB',
  route: 'B13',
  dir,
  seq,
  stop: id,
})
/** How it writes one arrival time. A timetable time carries no remark. */
const ctbEta = (dir: Bound, seq: number, { id }: Stop, time: string) => ({
  co: 'CTB',
  route: 'B13',
  dir,
  seq,
  stop: id,
  eta: `2026-12-16T${time}+08:00`,
  eta_seq: 1,
  rmk_en: '',
})
const ctbReply = (generated: string, ...data: object[]) => ({
  type: 'ETA',
  version: '2.0',
  generated_timestamp: generated,
  data,
})
const etaOf = ({ id }: Stop): string => `eta/CTB/${id}/B13`

/** The files of both feeds that B13 needs when it is chosen: the KMB route list has no B13. */
function citybusFiles(extra: Record<string, unknown> = {}) {
  return {
    'route/': { data: [] },
    'route/CTB/B13': {
      data: {
        co: 'CTB',
        route: 'B13',
        orig_tc: '皇崗口岸',
        orig_en: 'Huanggang Port',
        dest_tc: '小西灣 (藍灣半島)',
        dest_en: 'Siu Sai Wan (Island Resort)',
      },
    },
    'route-stop/CTB/B13/outbound': {
      data: FROM_PORT.map((stop, index) => ctbStop('O', index + 1, stop)),
    },
    'route-stop/CTB/B13/inbound': {
      data: TO_PORT.map((stop, index) => ctbStop('I', index + 1, stop)),
    },
    ...Object.fromEntries(
      [...TO_PORT, FULLVIEW_GARDEN].map((stop) => [
        `stop/${stop.id}`,
        { data: feedStop(stop) },
      ]),
    ),
    ...extra,
  }
}

/** Every arrival answer of B13, in the shape the feed sends. The first and last stop serve both ways. */
const B13_TIMES: Record<string, unknown> = {
  [etaOf(SIU_SAI_WAN)]: ctbReply(
    '2026-12-16T10:51:40+08:00',
    ctbEta('I', 1, SIU_SAI_WAN, '10:58:00'),
    ctbEta('O', 3, SIU_SAI_WAN, '11:58:00'),
  ),
  [etaOf(HEALTHY_GARDENS)]: ctbReply(
    '2026-12-16T10:51:32+08:00',
    ctbEta('I', 2, HEALTHY_GARDENS, '11:04:00'),
  ),
  [etaOf(PORT)]: ctbReply(
    '2026-12-16T10:51:36+08:00',
    ctbEta('I', 3, PORT, '11:42:00'),
    ctbEta('O', 1, PORT, '11:32:00'),
  ),
  [etaOf(FULLVIEW_GARDEN)]: ctbReply(
    '2026-12-16T10:51:44+08:00',
    ctbEta('O', 2, FULLVIEW_GARDEN, '11:40:00'),
  ),
}

/** The clock times a reply shows on the way to the port, at each stop in order. */
function clockTimes(reply: unknown, stops: readonly Stop[] = TO_PORT) {
  const state = busState(reply, stops, 'I', NOW)
  if (state.status !== 'times')
    throw new Error(`Expected times, got ${state.status}`)
  return state.rows.map(({ times }) => times.map(({ at }) => at.slice(11, 19)))
}

function fakeFeed(files: Record<string, unknown>) {
  const asked: string[] = []
  const get = async (path: string): Promise<unknown> => {
    asked.push(path)
    const file = files[path]
    if (file === undefined) throw new Error(`No fixture for ${path}`)
    return file
  }
  return { get, asked }
}

describe('a saved Citybus route', () => {
  it('reads a saved Citybus route, and a save from before the company was saved as a KMB one', () => {
    expect(parseResolved(JSON.parse(JSON.stringify(B13)))).toEqual(B13)
    const { company, ...before } = B10
    expect(company).toBe('KMB')
    expect(parseResolved(before)).toEqual(B10)
  })
  it('refuses a saved route whose company, or whose stop numbers, belong to another feed', () => {
    expect(parseResolved({ ...B13, company: 'MTR' })).toBeNull()
    // A KMB stop number inside a Citybus route, and a Citybus one inside a KMB route.
    expect(
      parseResolved({ ...B13, stops: { O: [KWAI_FONG], I: [] } }),
    ).toBeNull()
    expect(parseResolved({ ...B10, stops: { O: [PORT], I: [] } })).toBeNull()
  })
})

describe('a Citybus route', () => {
  it('is looked up at Citybus when the KMB feed does not list it', async () => {
    const feed = fakeFeed(citybusFiles())

    expect(await resolveRoute('B13', PORT_NAMES, feed.get)).toEqual(B13)
    expect(feed.asked).toEqual([
      'route/',
      'route/CTB/B13',
      'route-stop/CTB/B13/outbound',
      'route-stop/CTB/B13/inbound',
      `stop/${PORT.id}`,
      `stop/${FULLVIEW_GARDEN.id}`,
      `stop/${SIU_SAI_WAN.id}`,
      `stop/${HEALTHY_GARDENS.id}`,
    ])
  })

  it('fails when Citybus sends no stop list', async () => {
    const files = {
      ...citybusFiles(),
      'route-stop/CTB/B13/inbound': { data: null },
    }

    await expect(
      resolveRoute('B13', PORT_NAMES, fakeFeed(files).get),
    ).rejects.toThrow()
  })

  it('takes the way to the port as the list that ends there, when the route record says otherwise', async () => {
    // B3M as Citybus sent it on 17 December 2026: a loop from Shenzhen Bay Port that ends back at the
    // port, although its route record calls the outbound run the one that starts there. No other list.
    const BAY_PORT = stop('003208', 'Shenzhen Bay Port', '深圳灣口岸')
    const TUEN_MUN = stop('003361', 'Tuen Mun Station', '屯門站')
    const loop = [BAY_PORT, TUEN_MUN, BAY_PORT]
    const feed = fakeFeed({
      'route/': { data: [] },
      'route/CTB/B3M': {
        data: {
          orig_tc: '深圳灣口岸',
          orig_en: 'Shenzhen Bay Port',
          dest_tc: '屯門站',
          dest_en: 'Tuen Mun Station',
        },
      },
      'route-stop/CTB/B3M/outbound': {
        data: loop.map((stop, index) => ctbStop('O', index + 1, stop)),
      },
      'route-stop/CTB/B3M/inbound': { data: [] },
      [`stop/${BAY_PORT.id}`]: { data: feedStop(BAY_PORT) },
      [`stop/${TUEN_MUN.id}`]: { data: feedStop(TUEN_MUN) },
    })

    const resolved = await resolveRoute('B3M', PORT_NAMES, feed.get)

    expect(resolved?.towardsPort).toBe('O')
    expect(resolved?.stops.O).toEqual(loop)
    expect(resolved?.stops.I).toEqual([])
    // When no port name is known and no list ends at one, the route record's own rule stands.
    expect(
      (await resolveRoute('B13', [], fakeFeed(citybusFiles()).get))
        ?.towardsPort,
    ).toBe('O')
  })

  it('asks Citybus for every stop of the board’s direction, and only those, and reads the answers as one', async () => {
    const feed = fakeFeed(B13_TIMES)

    const reply = await fetchEtaReply(B13, 'to-shenzhen', feed.get)

    expect(feed.asked).toEqual([
      etaOf(SIU_SAI_WAN),
      etaOf(HEALTHY_GARDENS),
      etaOf(PORT),
    ])
    // The oldest data time stands for all the answers. The way back from the port, which the first and the last
    // stop also answer for, is left out.
    expect(reply).toMatchObject({
      generated_timestamp: '2026-12-16T10:51:32+08:00',
    })
    expect(clockTimes(reply)).toEqual([
      ['10:58:00'],
      ['11:04:00'],
      ['11:42:00'],
    ])
  })

  it('asks for the stops of the other way when the board turns round', async () => {
    const feed = fakeFeed(B13_TIMES)

    await fetchEtaReply(B13, 'to-hong-kong', feed.get)

    expect(feed.asked).toEqual([
      etaOf(PORT),
      etaOf(FULLVIEW_GARDEN),
      etaOf(SIU_SAI_WAN),
    ])
  })

  it('keeps the time of a trip that skips stops at the stop it was asked for', async () => {
    // B13's rapid trips skip Kam Tin and San Tin, so the feed numbers 皇崗口岸 as stop 32 on them, not 42.
    // On the list that number is another stop's place, where the time must not appear.
    const feed = fakeFeed({
      ...B13_TIMES,
      [etaOf(PORT)]: ctbReply(
        '2026-12-16T10:51:36+08:00',
        ctbEta('I', 3, PORT, '11:42:00'),
        ctbEta('I', 2, PORT, '11:50:00'),
      ),
    })

    const reply = await fetchEtaReply(B13, 'to-shenzhen', feed.get)

    expect(clockTimes(reply)).toEqual([
      ['10:58:00'],
      ['11:04:00'],
      ['11:42:00', '11:50:00'],
    ])
  })

  it('keeps the two passings of a stop that a loop lists twice apart, and asks for the stop once', async () => {
    const TUEN_MUN = stop('003361', 'Tuen Mun Station', '屯門站')
    const loop: ResolvedRoute = {
      ...B13,
      stops: { O: [], I: [PORT, TUEN_MUN, PORT] },
    }
    const feed = fakeFeed({
      [etaOf(PORT)]: ctbReply(
        '2026-12-16T10:51:36+08:00',
        ctbEta('I', 1, PORT, '11:40:00'),
        ctbEta('I', 3, PORT, '12:10:00'),
      ),
      [etaOf(TUEN_MUN)]: ctbReply(
        '2026-12-16T10:51:38+08:00',
        ctbEta('I', 2, TUEN_MUN, '11:55:00'),
      ),
    })

    const reply = await fetchEtaReply(loop, 'to-shenzhen', feed.get)

    expect(feed.asked).toEqual([etaOf(PORT), etaOf(TUEN_MUN)])
    expect(clockTimes(reply, loop.stops.I)).toEqual([
      ['11:40:00'],
      ['11:55:00'],
      ['12:10:00'],
    ])
  })

  it('shows nothing, and asks for nothing, on a way that has no stops', async () => {
    const feed = fakeFeed(B13_TIMES)

    const reply = await fetchEtaReply(
      { ...B13, stops: { O: [], I: [] } },
      'to-shenzhen',
      feed.get,
    )

    expect(feed.asked).toEqual([])
    expect(busState(reply, [], 'I', NOW)).toEqual({ status: 'unavailable' })
  })

  it('shows nothing when one answer has no data time', async () => {
    const reply = await fetchEtaReply(
      B13,
      'to-shenzhen',
      fakeFeed({
        ...B13_TIMES,
        [etaOf(PORT)]: { type: 'ETA', version: '2.0', data: [] },
      }).get,
    )

    expect(busState(reply, TO_PORT, 'I', NOW)).toEqual({
      status: 'unavailable',
    })
  })

  it('shows nothing when one answer’s data time is text but not a date', async () => {
    const reply = await fetchEtaReply(
      B13,
      'to-shenzhen',
      fakeFeed({
        ...B13_TIMES,
        [etaOf(PORT)]: ctbReply('n/a', ctbEta('I', 3, PORT, '11:42:00')),
      }).get,
    )

    expect(busState(reply, TO_PORT, 'I', NOW)).toEqual({
      status: 'unavailable',
    })
  })

  it('fails, rather than calls the route missing, on a route record it cannot read', async () => {
    // Only an empty record says that Citybus does not run the route.
    const files = citybusFiles()
    const record = files['route/CTB/B13'] as {
      data: Record<string, unknown>
    }

    await expect(
      resolveRoute(
        'B13',
        PORT_NAMES,
        fakeFeed({
          ...files,
          'route/CTB/B13': { data: { ...record.data, dest_tc: null } },
        }).get,
      ),
    ).rejects.toThrow()
  })
})

describe('a feed over the network', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** How often a path was asked for. */
  const asksOf = (asked: readonly string[], path: string): number =>
    asked.filter((one) => one === path).length

  /**
   * The real fetch of `bus.ts`, answered from files keyed by path as in the other tests. A file that is not
   * there is a refusal with 422. `lost` says which attempt of a path loses its answer on the way.
   */
  function network(
    files: Record<string, unknown>,
    lost: (path: string, attempt: number) => boolean = () => false,
  ) {
    const asked: string[] = []
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input)
      const path = url.slice(
        url.startsWith(CTB_API) ? CTB_API.length : KMB_API.length,
      )
      asked.push(path)
      if (lost(path, asksOf(asked, path)))
        throw new TypeError('Failed to fetch')
      const file = files[path]
      return new Response(
        JSON.stringify(
          file ?? { code: 422, message: 'Invalid/Missing parameter(s).' },
        ),
        { status: file === undefined ? 422 : 200 },
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    return { asked, fetchMock }
  }

  it('skips the browser cache, and asks once more for an answer lost on the way', async () => {
    // Looking B13 up takes 82 answers from Citybus. One lost on the way must not leave the route unavailable.
    const name = `stop/${HEALTHY_GARDENS.id}`
    const { asked, fetchMock } = network(
      citybusFiles(),
      (path, attempt) => path === name && attempt === 1,
    )

    expect(await resolveRoute('B13', PORT_NAMES)).toEqual(B13)
    expect(asksOf(asked, name)).toBe(2)
    expect(fetchMock).toHaveBeenCalledWith(
      `${CTB_API}${name}`,
      expect.objectContaining({
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      }),
    )
  })

  it('asks once more for a lost arrival answer, and gives up when it is lost twice', async () => {
    const lost = etaOf(HEALTHY_GARDENS)
    const once = network(
      B13_TIMES,
      (path, attempt) => path === lost && attempt === 1,
    )

    expect(clockTimes(await fetchEtaReply(B13, 'to-shenzhen'))).toEqual([
      ['10:58:00'],
      ['11:04:00'],
      ['11:42:00'],
    ])
    expect(asksOf(once.asked, lost)).toBe(2)

    const twice = network(B13_TIMES, (path) => path === lost)
    await expect(fetchEtaReply(B13, 'to-shenzhen')).rejects.toThrow()
    expect(asksOf(twice.asked, lost)).toBe(2)
  })

  it('does not ask again when the feed refuses', async () => {
    // Three stops of B13, then the KMB route list. Asking a feed that has just said 429 again changes nothing.
    const asked: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        asked.push(String(input))
        return new Response('', { status: 429 })
      }),
    )

    await expect(fetchEtaReply(B13, 'to-shenzhen')).rejects.toThrow('429')
    await expect(resolveRoute('B10', PORT_NAMES)).rejects.toThrow('429')
    expect(asked).toHaveLength(4)
  })

  /**
   * A network whose first `hanging` answers to a file never come until their requests are given up, and whose
   * later answers come from `files`. The ten-second timeout is replaced, so that a test can let it run out.
   */
  function hangingNetwork(files: Record<string, unknown>, hanging = 1) {
    const signals: AbortController[] = []
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation((milliseconds: number) => {
        expect(milliseconds).toBe(10_000)
        const controller = new AbortController()
        signals.push(controller)
        return controller.signal
      })
    const attempts = new Map<string, number>()
    const fetchMock = vi.fn(
      async (input: string | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input)
        const path = url.slice(
          url.startsWith(CTB_API) ? CTB_API.length : KMB_API.length,
        )
        const attempt = (attempts.get(path) ?? 0) + 1
        attempts.set(path, attempt)
        if (attempt <= hanging) {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(init.signal?.reason),
            )
          })
        }
        return new Response(JSON.stringify(files[path]), { status: 200 })
      },
    )
    vi.stubGlobal('fetch', fetchMock)
    return { signals, fetchMock, timeout }
  }

  const timedOut = () =>
    new DOMException('The request timed out', 'TimeoutError')

  const KMB_TIMES = {
    generated_timestamp: '2026-12-16T10:51:30+08:00',
    data: [{ dir: 'O', seq: 1, eta: '2026-12-16T10:54:00+08:00', rmk_en: '' }],
  }

  it('gives up on a file that has not arrived after ten seconds, and asks for it once more', async () => {
    // A request that never answered would hold the whole way on “Loading” until the next refresh.
    const { signals, fetchMock, timeout } = hangingNetwork(
      { 'route-eta/B10/1': KMB_TIMES },
      2,
    )

    const asking = fetchEtaReply(B10, 'to-shenzhen')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    signals[0]?.abort(timedOut())
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    signals[1]?.abort(timedOut())

    await expect(asking).rejects.toThrow('timed out')
    expect(timeout).toHaveBeenCalledTimes(2)
  })

  it('shows the answer when the second attempt arrives', async () => {
    const { signals, fetchMock } = hangingNetwork({
      'route-eta/B10/1': KMB_TIMES,
    })

    const asking = fetchEtaReply(B10, 'to-shenzhen')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    signals[0]?.abort(timedOut())

    expect(busState(await asking, B10.stops.O, 'O', NOW)).toMatchObject({
      status: 'times',
    })
  })
})
