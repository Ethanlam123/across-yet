import { describe, expect, it, vi } from 'vitest'
import { CROSSINGS } from '../shared/service-record.ts'
import {
  busState,
  fetchEtaReply,
  parseResolved,
  resolveRoute,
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
/** B12 as the feed names its stops. A stop has a number of up to six digits. Three stand in for 21. */
const WU_KAI_SHA = stop('351', 'Wu Kai Sha Station', '烏溪沙站')
const SAN_TIN = stop(
  '370',
  'San Tin Public Transport Interchange',
  '新田運輸交匯處',
)
const PORT = stop('371', 'Huanggang Port', '皇崗口岸')
const TO_PORT = [WU_KAI_SHA, SAN_TIN, PORT]
const FROM_PORT = [...TO_PORT].reverse()
/** The way to the port is the feed's first route, so it takes the outbound direction. */
const B12: ResolvedRoute = {
  route: 'B12',
  company: 'NLB',
  serviceTypes: { O: '117', I: '118' },
  towardsPort: 'O',
  stops: { O: TO_PORT, I: FROM_PORT },
}

/** How the feed writes one way of a route in its route list: a route of its own, named “from > to”. */
const nlbWay = (routeId: number, nameCn: string, nameEn: string) => ({
  routeId,
  routeNo: 'B12',
  routeName_c: nameCn,
  routeName_s: nameCn,
  routeName_e: nameEn,
  overnightRoute: 0,
  specialRoute: 0,
})
const TO_PORT_WAY = nlbWay(
  117,
  '烏溪沙站 > 皇崗口岸',
  'Wu Kai Sha Station > Huanggang Port',
)
const FROM_PORT_WAY = nlbWay(
  118,
  '皇崗口岸 > 烏溪沙站',
  'Huanggang Port > Wu Kai Sha Station',
)
/** How it writes one stop of a route, with its name in the same file. */
const nlbStop = ({ id, nameEn, nameZh }: Stop) => ({
  stopId: Number(id),
  stopName_c: nameZh,
  stopName_e: nameEn,
  stopLocation_c: nameZh,
  stopLocation_e: nameEn,
})
/** How it writes one arrival: Hong Kong time without a zone. */
const nlbArrival = (
  time: string,
  departed = 1,
  generated = '2026-12-16 10:51:40',
) => ({
  estimatedArrivalTime: `2026-12-16 ${time}`,
  routeVariantName: '',
  departed,
  noGPS: 1,
  wheelChair: 0,
  generateTime: generated,
})
const nlbAnswer = (...arrivals: object[]) => ({
  estimatedArrivals: arrivals,
  message: 'Actual arrival time can be affected by traffic conditions',
})

const stopsOf = (way: number): string => `stop.php?action=list&routeId=${way}`
const arrivalsOf = (way: number, { id }: Stop): string =>
  `stop.php?action=estimatedArrivals&routeId=${way}&stopId=${id}&language=en`
const firstAsked = arrivalsOf(117, WU_KAI_SHA)

/** The files of all three feeds that B12 needs when it is chosen: the first two do not list it. */
function nlbFiles(extra: Record<string, unknown> = {}) {
  return {
    'route/': { data: [] },
    'route/CTB/B12': { data: {} },
    'route.php?action=list': { routes: [TO_PORT_WAY, FROM_PORT_WAY] },
    [stopsOf(117)]: { stops: TO_PORT.map(nlbStop) },
    [stopsOf(118)]: { stops: FROM_PORT.map(nlbStop) },
    ...extra,
  }
}

/** B12's arrivals on the way to the port. The first bus has left; the other two are the timetable's. */
const B12_TIMES: Record<string, unknown> = {
  [arrivalsOf(117, WU_KAI_SHA)]: nlbAnswer(
    nlbArrival('10:58:20'),
    nlbArrival('11:13:00', 0),
    nlbArrival('11:28:00', 0),
  ),
  [arrivalsOf(117, SAN_TIN)]: nlbAnswer(
    nlbArrival('11:04:00', 1, '2026-12-16 10:51:38'),
    nlbArrival('11:19:00', 0, '2026-12-16 10:51:38'),
    nlbArrival('11:34:00', 0, '2026-12-16 10:51:38'),
  ),
  [arrivalsOf(117, PORT)]: nlbAnswer(
    nlbArrival('11:42:00'),
    nlbArrival('11:57:00', 0),
  ),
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

/** The clock times a reply shows on the way to the port, at each stop in order. */
function shown(reply: unknown) {
  const state = busState(reply, TO_PORT, 'O', NOW)
  if (state.status !== 'times')
    throw new Error(`Expected times, got ${state.status}`)
  return state
}

describe('a New Lantao Bus route', () => {
  it('is looked up there when the other two feeds do not list it', async () => {
    const feed = fakeFeed(nlbFiles())

    expect(await resolveRoute('B12', PORT_NAMES, feed.get)).toEqual(B12)
    // The names come with the stop list, so no stop is asked for on its own.
    expect(feed.asked).toEqual([
      'route/',
      'route/CTB/B12',
      'route.php?action=list',
      stopsOf(117),
      stopsOf(118),
    ])
  })

  it('tells the way to the port by where the way ends, whichever way the feed lists first', async () => {
    // B2X is listed the other way round: the way out of the port comes first.
    const feed = fakeFeed({
      ...nlbFiles(),
      'route.php?action=list': { routes: [FROM_PORT_WAY, TO_PORT_WAY] },
    })

    const resolved = await resolveRoute('B12', PORT_NAMES, feed.get)

    expect(resolved?.towardsPort).toBe('I')
    expect(resolved?.serviceTypes).toEqual({ O: '118', I: '117' })
    expect(resolved?.stops.I).toEqual(TO_PORT)
  })

  it('asks for a route of one way only for that way', async () => {
    const feed = fakeFeed({
      ...nlbFiles(),
      'route.php?action=list': { routes: [TO_PORT_WAY] },
    })

    const resolved = await resolveRoute('B12', PORT_NAMES, feed.get)

    expect(resolved?.stops).toEqual({ O: TO_PORT, I: [] })
    expect(feed.asked).not.toContain(stopsOf(1))
  })

  it('fails, rather than calls the route missing, when its route list cannot be read', async () => {
    const feed = fakeFeed({
      'route/': { data: [] },
      'route/CTB/B12': { data: {} },
      'route.php?action=list': { routes: null },
    })

    await expect(resolveRoute('B12', PORT_NAMES, feed.get)).rejects.toThrow()
  })

  it('asks every stop of the way by the way’s own number, and reads the times as Hong Kong time', async () => {
    const feed = fakeFeed(B12_TIMES)

    const reply = await fetchEtaReply(B12, 'to-shenzhen', feed.get)

    expect(feed.asked).toEqual([
      firstAsked,
      arrivalsOf(117, SAN_TIN),
      arrivalsOf(117, PORT),
    ])
    const state = shown(reply)
    expect(state.dataTime).toBe('2026-12-16T10:51:38+08:00')
    expect(
      state.rows.map(({ times }) => times.map(({ at }) => at.slice(11, 19))),
    ).toEqual([
      ['10:58:20', '11:13:00', '11:28:00'],
      ['11:04:00', '11:19:00', '11:34:00'],
      ['11:42:00', '11:57:00'],
    ])
  })

  it('marks a bus that has not left the first stop as a scheduled time', async () => {
    const state = shown(
      await fetchEtaReply(B12, 'to-shenzhen', fakeFeed(B12_TIMES).get),
    )

    expect(
      state.rows.map(({ times }) => times.map(({ scheduled }) => scheduled)),
    ).toEqual([
      [false, true, true],
      [false, true, true],
      [false, true],
    ])
  })

  it('asks the other way by its own number when the board turns round', async () => {
    const feed = fakeFeed(B12_TIMES)

    // The fixture holds no answer for that way, so the asking itself is what is checked.
    await expect(fetchEtaReply(B12, 'to-hong-kong', feed.get)).rejects.toThrow(
      /routeId=118/,
    )
    expect(feed.asked).toEqual([
      arrivalsOf(118, PORT),
      arrivalsOf(118, SAN_TIN),
      arrivalsOf(118, WU_KAI_SHA),
    ])
  })

  it('shows no bus due at a stop the feed has no departure for, and keeps the times of the others', async () => {
    // What the feed answered for B2X on 17 December 2026 at 13:51: a list with nothing in it.
    const state = shown(
      await fetchEtaReply(
        B12,
        'to-shenzhen',
        fakeFeed({
          ...B12_TIMES,
          [arrivalsOf(117, PORT)]: {
            estimatedArrivals: [],
            message:
              'This route has no departure via this stop in next 60 mins',
          },
        }).get,
      ),
    )

    expect(state.dataTime).toBe('2026-12-16T10:51:38+08:00')
    expect(state.rows[2]?.times).toEqual([])
  })

  it('shows no bus due everywhere, with the time the answers came, when no stop has a departure', async () => {
    // The feed gives no estimate time with an empty answer, so the time each answer came stands for it.
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    try {
      const state = shown(
        await fetchEtaReply(
          B12,
          'to-shenzhen',
          fakeFeed(
            Object.fromEntries(
              Object.keys(B12_TIMES).map((path) => [
                path,
                {
                  estimatedArrivals: [],
                  message: 'This route has no departure',
                },
              ]),
            ),
          ).get,
        ),
      )
      expect(state.dataTime).toBe('2026-12-16T10:52:00+08:00')
      expect(state.rows.map(({ times }) => times)).toEqual([[], [], []])
    } finally {
      vi.useRealTimers()
    }
  })

  it('fails when the answer of one stop has no list at all', async () => {
    // The feed leaves the list out when it has no estimate to give, which is not the same as no bus due.
    await expect(
      fetchEtaReply(
        B12,
        'to-shenzhen',
        fakeFeed({ ...B12_TIMES, [arrivalsOf(117, PORT)]: {} }).get,
      ),
    ).rejects.toThrow('no list')
  })

  it('fails when arrivals come without a readable estimate time', async () => {
    // An answer with arrivals has no moment left to show as the data time, so it cannot be shown as current.
    const reply = await fetchEtaReply(
      B12,
      'to-shenzhen',
      fakeFeed({
        ...B12_TIMES,
        [arrivalsOf(117, PORT)]: nlbAnswer({
          ...nlbArrival('11:42:00'),
          generateTime: null,
        }),
      }).get,
    )

    expect(busState(reply, TO_PORT, 'O', NOW)).toEqual({
      status: 'unavailable',
    })
  })

  it('fails when no arrival time of an answer reads as a time', async () => {
    // Were the feed to change how it writes a time, every stop must not read “No bus due”.
    const reply = await fetchEtaReply(
      B12,
      'to-shenzhen',
      fakeFeed({
        ...B12_TIMES,
        [arrivalsOf(117, PORT)]: nlbAnswer({
          ...nlbArrival('11:42:00'),
          estimatedArrivalTime: 'noonish',
        }),
      }).get,
    )

    expect(busState(reply, TO_PORT, 'O', NOW)).toEqual({
      status: 'unavailable',
    })
  })

  it('shows the times of a stop a loop lists twice at both of its passings', async () => {
    // The feed cannot tell the two passings apart, so neither can the board, and neither may say no bus is due.
    const loop: ResolvedRoute = {
      ...B12,
      stops: { O: [SAN_TIN, PORT, SAN_TIN], I: [] },
    }
    const feed = fakeFeed(B12_TIMES)

    const state = busState(
      await fetchEtaReply(loop, 'to-shenzhen', feed.get),
      loop.stops.O,
      'O',
      NOW,
    )

    expect(feed.asked).toEqual([
      arrivalsOf(117, SAN_TIN),
      arrivalsOf(117, PORT),
    ])
    if (state.status !== 'times')
      throw new Error(`Expected times, got ${state.status}`)
    expect(
      state.rows.map(({ times }) => times.map(({ at }) => at.slice(11, 16))),
    ).toEqual([
      ['11:04', '11:19', '11:34'],
      ['11:42', '11:57'],
      ['11:04', '11:19', '11:34'],
    ])
  })

  it('leaves out an arrival without a time, and a data time that is not a date', async () => {
    const reply = await fetchEtaReply(
      B12,
      'to-shenzhen',
      fakeFeed({
        ...B12_TIMES,
        [arrivalsOf(117, WU_KAI_SHA)]: nlbAnswer(
          nlbArrival('10:58:20'),
          nlbArrival('11:13:00', 0, 'n/a'),
          { ...nlbArrival('11:28:00', 0), estimatedArrivalTime: null },
        ),
      }).get,
    )

    const state = shown(reply)
    expect(state.dataTime).toBe('2026-12-16T10:51:38+08:00')
    expect(state.rows[0]?.times.map(({ at }) => at.slice(11, 19))).toEqual([
      '10:58:20',
      '11:13:00',
    ])
  })
})

describe('a New Lantao Bus route of several ways', () => {
  it('keeps to the way whose number the plan chose, for a route the feed lists with more than two ways', async () => {
    // Route 11 is listed four ways. No border route is, but the stops and the times must be of one way.
    const way = nlbWay(115, '屯門 > 皇崗口岸', 'Tuen Mun > Huanggang Port')
    const feed = fakeFeed({
      ...nlbFiles(),
      'route.php?action=list': { routes: [TO_PORT_WAY, FROM_PORT_WAY, way] },
      [stopsOf(115)]: { stops: [SAN_TIN, PORT].map(nlbStop) },
      [arrivalsOf(115, SAN_TIN)]: nlbAnswer(nlbArrival('11:04:00')),
      [arrivalsOf(115, PORT)]: nlbAnswer(nlbArrival('11:42:00')),
    })

    const resolved = await resolveRoute('B12', PORT_NAMES, feed.get)

    expect(resolved?.serviceTypes).toEqual({ O: '117', I: '115' })
    expect(resolved?.stops.I).toEqual([SAN_TIN, PORT])
    expect(feed.asked).toContain(stopsOf(115))
    expect(feed.asked).not.toContain(stopsOf(118))

    await fetchEtaReply(resolved ?? B12, 'to-hong-kong', feed.get)
    expect(feed.asked.slice(-2)).toEqual([
      arrivalsOf(115, SAN_TIN),
      arrivalsOf(115, PORT),
    ])
  })

  it('fails when the feed lists a stop without a name', async () => {
    // A stop left out could be the last one, and the heading would then name the wrong end of the way.
    const feed = fakeFeed({
      ...nlbFiles(),
      [stopsOf(117)]: {
        stops: [nlbStop(WU_KAI_SHA), { ...nlbStop(PORT), stopName_e: null }],
      },
    })

    await expect(resolveRoute('B12', PORT_NAMES, feed.get)).rejects.toThrow()
  })
})

describe('a saved New Lantao Bus route', () => {
  it('is read back with the number of each way and of each stop', () => {
    expect(parseResolved(JSON.parse(JSON.stringify(B12)))).toEqual(B12)
  })

  it('refuses a way number that is not a number, and a stop number of another feed', () => {
    expect(
      parseResolved({ ...B12, serviceTypes: { O: '../117', I: '118' } }),
    ).toBeNull()
    expect(
      parseResolved({ ...B12, serviceTypes: { O: '117', I: 'x' } }),
    ).toBeNull()
    expect(
      parseResolved({ ...B12, stops: { O: [{ ...PORT, id: '371a' }], I: [] } }),
    ).toBeNull()
    // The number of a KMB stop.
    expect(
      parseResolved({
        ...B12,
        stops: { O: [{ ...PORT, id: 'C9A6689E84F83D1A' }], I: [] },
      }),
    ).toBeNull()
  })
})
