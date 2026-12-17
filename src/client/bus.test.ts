import { describe, expect, it } from 'vitest'
import { CROSSINGS } from '../shared/service-record.ts'
import {
  boundFor,
  busState,
  fetchEtaReply,
  parseResolved,
  resolveRoute,
  routeFromList,
  timesPerStop,
  type ResolvedRoute,
  type RouteVariant,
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
const KWAI_FONG = stop(
  '376B94FDBA371A25',
  'Kwai Fong (Kwai Tsui Estate) Bus Terminus',
  '葵芳(葵翠邨)總站',
)
const TSING_YI = stop('9E42D981C59B5762', 'Tsing Yi Station', '青衣站')
const TAI_LAM = stop('E16B85415973C1A2', 'Tai Lam Tunnel BBI', '大欖隧道轉車站')
const HUANGGANG = stop('C9A6689E84F83D1A', 'Huanggang Port', '皇崗口岸')
/** The shape the feed itself uses for a stop. */
const feedStop = ({ id, nameEn, nameZh }: Stop) => ({
  stop: id,
  name_en: nameEn,
  name_tc: nameZh,
})

const OUTBOUND = [KWAI_FONG, TSING_YI, TAI_LAM, HUANGGANG]
const B10: ResolvedRoute = {
  route: 'B10',
  company: 'KMB',
  serviceTypes: { O: '1', I: '1' },
  towardsPort: 'O',
  stops: { O: OUTBOUND, I: [HUANGGANG, TAI_LAM, TSING_YI, KWAI_FONG] },
}
/** One arrival record in the shape the live feed sends: the stop number is a number, not text. */
const eta = (seq: number, etaSeq: number, time: string, remark = '') => ({
  dir: 'O',
  seq,
  eta_seq: etaSeq,
  eta: `2026-12-16T${time}+08:00`,
  rmk_en: remark,
})

const B10_OUT: readonly RouteVariant[] = [
  {
    route: 'B10',
    bound: 'O',
    service_type: '1',
    dest_en: 'HUANGGANG PORT',
    dest_tc: '皇崗口岸',
  },
  {
    route: 'B10',
    bound: 'I',
    service_type: '1',
    dest_en: 'KWAI FONG (KWAI TSUI ESTATE)',
    dest_tc: '葵芳(葵翠邨)',
  },
]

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

describe('bus times for each stop', () => {
  it('shows up to three future times in order, leaves out a time already past and tags a scheduled time', () => {
    const records = [
      eta(1, 1, '10:51:00'),
      eta(1, 2, '10:58:00', 'Scheduled Bus'),
      eta(1, 3, '11:04:00', 'Scheduled Bus'),
      eta(1, 4, '11:10:00', 'Scheduled Bus'),
      { ...eta(1, 5, '11:20:00'), eta: null },
    ]

    const rows = timesPerStop(OUTBOUND, records, 'O', NOW)

    expect(rows[0]).toEqual({
      stop: KWAI_FONG,
      times: [
        { at: '2026-12-16T10:58:00+08:00', scheduled: true },
        { at: '2026-12-16T11:04:00+08:00', scheduled: true },
        { at: '2026-12-16T11:10:00+08:00', scheduled: true },
      ],
    })
    expect(rows.slice(1).map(({ times }) => times)).toEqual([[], [], []])
  })

  it('orders the stops by their sequence', () => {
    const records = [
      eta(2, 1, '11:00:00'),
      eta(1, 1, '10:58:00'),
      eta(3, 1, '11:02:00'),
      eta(3, 2, '11:09:00'),
    ]

    const rows = timesPerStop(OUTBOUND, records, 'O', NOW)

    expect(rows.map(({ stop: { id } }) => id)).toEqual(
      OUTBOUND.map(({ id }) => id),
    )
    expect(rows[2]?.times).toHaveLength(2)
    expect(rows[3]?.times).toEqual([])
  })

  it('ignores records of the other direction and records it cannot read', () => {
    const records = [
      eta(1, 1, '10:58:00'),
      { ...eta(1, 2, '11:00:00'), dir: 'I' },
      { dir: 'O' },
    ]

    expect(timesPerStop(OUTBOUND, records, 'O', NOW)[0]?.times).toHaveLength(1)
  })

  it('accepts a stop number written as text', () => {
    const asText = { ...eta(1, 1, '10:58:00'), seq: '1' }

    expect(timesPerStop(OUTBOUND, [asText], 'O', NOW)[0]?.times).toHaveLength(1)
  })

  it('lists a stop with no bus due, with no times', () => {
    expect(
      timesPerStop(OUTBOUND, [eta(1, 1, '10:51:00')], 'O', NOW)[0]?.times,
    ).toEqual([])
  })
})

describe('the bus section as a whole', () => {
  const envelope = (
    generated: string,
    data: readonly unknown[] = [eta(1, 1, '10:54:00')],
  ) => ({
    generated_timestamp: generated,
    data,
  })

  it('shows the times and the feed data time when the data is 30 seconds old', () => {
    const state = busState(
      envelope('2026-12-16T10:51:30+08:00'),
      OUTBOUND,
      'O',
      NOW,
    )
    if (state.status !== 'times')
      throw new Error(`Expected times, got ${state.status}`)

    expect(state.dataTime).toBe('2026-12-16T10:51:30+08:00')
    expect(state.rows[0]).toMatchObject({
      stop: KWAI_FONG,
      times: [{ at: '2026-12-16T10:54:00+08:00', scheduled: false }],
    })
  })

  it('says bus times are unavailable when the data time is 6 minutes old', () => {
    expect(
      busState(envelope('2026-12-16T10:46:00+08:00'), OUTBOUND, 'O', NOW),
    ).toEqual({
      status: 'unavailable',
    })
  })

  it('says bus times are unavailable when the feed has no readable data time', () => {
    expect(
      busState({ data: [eta(1, 1, '10:54:00')] }, OUTBOUND, 'O', NOW),
    ).toEqual({
      status: 'unavailable',
    })
  })

  it('follows the board direction', () => {
    expect(boundFor(B10, 'to-shenzhen')).toBe('O')
    expect(boundFor(B10, 'to-hong-kong')).toBe('I')
    expect(boundFor({ ...B10, towardsPort: 'I' }, 'to-shenzhen')).toBe('I')
  })
})

describe('choosing a route', () => {
  it('treats the direction whose destination is a port name as towards the port', () => {
    expect(routeFromList(B10_OUT, PORT_NAMES)).toEqual({
      serviceTypes: { O: '1', I: '1' },
      towardsPort: 'O',
    })
    expect(routeFromList([...B10_OUT].reverse(), PORT_NAMES)?.towardsPort).toBe(
      'O',
    )
  })

  it('uses the outbound direction for a route that serves no port', () => {
    const local: RouteVariant[] = [
      {
        route: '1',
        bound: 'O',
        service_type: '1',
        dest_en: 'STAR FERRY',
        dest_tc: '天星碼頭',
      },
      {
        route: '1',
        bound: 'I',
        service_type: '1',
        dest_en: 'CHUK YUEN ESTATE',
        dest_tc: '竹園(北)邨',
      },
    ]

    expect(routeFromList(local, PORT_NAMES)?.towardsPort).toBe('O')
  })

  it('picks the lowest service type of each direction', () => {
    const many: RouteVariant[] = [
      {
        route: 'A11',
        bound: 'I',
        service_type: '2',
        dest_en: 'KENNEDY TOWN',
        dest_tc: '堅尼地城',
      },
      {
        route: 'A11',
        bound: 'O',
        service_type: '9',
        dest_en: 'MOK CHEONG STREET',
        dest_tc: '幕昌街',
      },
      {
        route: 'A11',
        bound: 'O',
        service_type: '1',
        dest_en: 'AIRPORT',
        dest_tc: '機場',
      },
      {
        route: 'A11',
        bound: 'I',
        service_type: '1',
        dest_en: 'NORTH POINT',
        dest_tc: '北角',
      },
    ]

    expect(routeFromList(many, [])?.serviceTypes).toEqual({ O: '1', I: '1' })
  })

  it('matches a port name that a feed spells in lower case or adds to', () => {
    // Citybus adds to the name, as in “Heung Yuen Wai Port (via Fanling Station)” for B7.
    const b7: RouteVariant[] = [
      {
        route: 'B7',
        bound: 'O',
        service_type: '1',
        dest_tc: '香園圍口岸 (經粉嶺站)',
        dest_en: 'Heung Yuen Wai Port (via Fanling Station)',
      },
      {
        route: 'B7',
        bound: 'I',
        service_type: '1',
        dest_tc: '上水 (寶運路) (經粉嶺站)',
        dest_en: 'Sheung Shui (Po Wan Road) (via Fanling Station)',
      },
    ]
    const b13: RouteVariant[] = [
      {
        route: 'B13',
        bound: 'O',
        service_type: '1',
        dest_tc: '小西灣 (藍灣半島)',
        dest_en: 'Siu Sai Wan (Island Resort)',
      },
      {
        route: 'B13',
        bound: 'I',
        service_type: '1',
        dest_tc: '皇崗口岸 (快速)',
        dest_en: 'Huanggang Port (Rapid)',
      },
    ]

    expect(routeFromList(b7, PORT_NAMES)?.towardsPort).toBe('O')
    expect(routeFromList(b13, PORT_NAMES)?.towardsPort).toBe('I')
    // By the English name alone, although the service record spells it in lower case.
    expect(routeFromList(b7, ['heung yuen wai port'])?.towardsPort).toBe('O')
    expect(routeFromList(b13, ['huanggang port'])?.towardsPort).toBe('I')

    // A destination that only passes the port on the way is not the port, so the route keeps its outbound way.
    const via: RouteVariant[] = [
      {
        route: 'B7',
        bound: 'O',
        service_type: '1',
        dest_tc: '上水 (寶運路)',
        dest_en: 'Sheung Shui (Po Wan Road)',
      },
      {
        route: 'B7',
        bound: 'I',
        service_type: '1',
        dest_tc: '大埔 (經香園圍口岸)',
        dest_en: 'Tai Po (via Heung Yuen Wai Port)',
      },
    ]
    expect(routeFromList(via, PORT_NAMES)?.towardsPort).toBe('O')
  })

  it('reads the way to the port from the stop lists for a KMB route as well, when its record disagrees', async () => {
    // The route record says the outbound run ends at the port. Its stop lists say the inbound run does.
    const feed = fakeFeed({
      'route/': { data: B10_OUT },
      'route-stop/B10/outbound/1': {
        data: [
          { seq: '1', stop: KWAI_FONG.id },
          { seq: '2', stop: TSING_YI.id },
        ],
      },
      'route-stop/B10/inbound/1': {
        data: [
          { seq: '1', stop: TSING_YI.id },
          { seq: '2', stop: HUANGGANG.id },
        ],
      },
      [`stop/${KWAI_FONG.id}`]: { data: feedStop(KWAI_FONG) },
      [`stop/${TSING_YI.id}`]: { data: feedStop(TSING_YI) },
      [`stop/${HUANGGANG.id}`]: { data: feedStop(HUANGGANG) },
    })

    expect((await resolveRoute('B10', PORT_NAMES, feed.get))?.towardsPort).toBe(
      'I',
    )
  })

  it('has no entry for a route that is not listed', () => {
    expect(routeFromList([], PORT_NAMES)).toBeNull()
  })

  it('reports a route that no feed lists', async () => {
    // Asked of all three feeds in turn: KMB, then Citybus, then New Lantao Bus.
    const feed = fakeFeed({
      'route/': { data: B10_OUT },
      'route/CTB/B99': { data: {} },
      'route.php?action=list': { routes: [] },
    })

    expect(await resolveRoute('B99', PORT_NAMES, feed.get)).toBeNull()
    expect(feed.asked).toEqual([
      'route/',
      'route/CTB/B99',
      'route.php?action=list',
    ])
  })

  it('fails, rather than calls a route missing, when Citybus cannot be asked', async () => {
    // The KMB feed lists no B13, and Citybus answers nothing: whether B13 exists is not known.
    const feed = fakeFeed({ 'route/': { data: [] } })

    await expect(resolveRoute('B13', PORT_NAMES, feed.get)).rejects.toThrow()
  })

  it('fetches the route list once, then the stops and the name of each stop once', async () => {
    const feed = fakeFeed({
      'route/': { data: B10_OUT },
      'route-stop/B10/outbound/1': {
        data: [
          { seq: '1', stop: KWAI_FONG.id },
          { seq: '2', stop: HUANGGANG.id },
        ],
      },
      'route-stop/B10/inbound/1': { data: [{ seq: '1', stop: HUANGGANG.id }] },
      [`stop/${KWAI_FONG.id}`]: { data: feedStop(KWAI_FONG) },
      [`stop/${HUANGGANG.id}`]: { data: feedStop(HUANGGANG) },
    })

    const resolved = await resolveRoute('B10', PORT_NAMES, feed.get)

    expect(resolved).toEqual({
      route: 'B10',
      company: 'KMB',
      serviceTypes: { O: '1', I: '1' },
      towardsPort: 'O',
      stops: { O: [KWAI_FONG, HUANGGANG], I: [HUANGGANG] },
    })
    // A route the KMB feed lists is never asked of Citybus.
    expect(feed.asked).toHaveLength(5)
    expect(feed.asked.some((path) => path.includes('CTB'))).toBe(false)
  })

  it.each([
    ['a route list that is not a list', { 'route/': { data: null } }],
    ['a missing route-stop list', { 'route/': { data: B10_OUT } }],
  ])('fails on %s', async (_case, files) => {
    const feed = fakeFeed(files)

    await expect(resolveRoute('B10', PORT_NAMES, feed.get)).rejects.toThrow()
  })

  it('accepts a saved route only when every part of it is readable', () => {
    expect(parseResolved(JSON.parse(JSON.stringify(B10)))).toEqual(B10)
    expect(parseResolved(null)).toBeNull()
    expect(parseResolved({ ...B10, stops: { O: OUTBOUND } })).toBeNull()
    expect(parseResolved({ ...B10, serviceTypes: { O: 1, I: '1' } })).toBeNull()
    expect(
      parseResolved({
        ...B10,
        stops: { O: [{ id: 1, nameEn: 'x', nameZh: 'y' }], I: [] },
      }),
    ).toBeNull()
  })

  it('refuses a saved service type or stop id that could lead to another path of the feed', () => {
    // Saved data can be edited by anything running on this origin.
    expect(
      parseResolved({ ...B10, serviceTypes: { O: '../../x', I: '1' } }),
    ).toBeNull()
    expect(
      parseResolved({
        ...B10,
        stops: { O: [{ ...KWAI_FONG, id: '../stop' }], I: [] },
      }),
    ).toBeNull()
  })
  it('refuses a saved route number that is not in the form the board writes it', () => {
    // The number goes into the feed's address.
    for (const route of ['../../x', 'B10?x=1', 'B10#frag', 'b10', ''])
      expect(parseResolved({ ...B10, route })).toBeNull()
  })
})

describe('the arrival times of a KMB route', () => {
  it('asks KMB for one file of the route', async () => {
    const feed = fakeFeed({
      'route-eta/B10/1': {
        generated_timestamp: '2026-12-16T10:51:30+08:00',
        data: [eta(1, 1, '10:54:00')],
      },
    })

    const reply = await fetchEtaReply(B10, 'to-hong-kong', feed.get)

    expect(feed.asked).toEqual(['route-eta/B10/1'])
    expect(busState(reply, [HUANGGANG], 'I', NOW)).toMatchObject({
      status: 'times',
    })
  })
})
