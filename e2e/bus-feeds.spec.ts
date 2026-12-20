import { expect, test, type Page } from '@playwright/test'

/**
 * The My bus section with a Citybus route and with a New Lantao Bus route, in a real browser. The Immigration
 * Department feed is answered at /api/reading, the KMB feed lists nothing, the other two feeds answer for B13
 * and B12, and the clock is fixed to Hong Kong time. Nothing leaves the machine. board.spec.ts covers KMB.
 */

const KMB = 'https://data.etabus.gov.hk/v1/transport/kmb/'
const CTB = 'https://rt.data.gov.hk/v2/transport/citybus/'
const NLB = 'https://rt.data.gov.hk/v2/transport/nlb/'
/** The page asks for MTR’s train feed too. No test here mocks it. */
const MTR = 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php'

/** The reading route with Lo Wu answered, so that the cards beside the bus section have something to show. */
async function mockReading(page: Page) {
  await page.route('**/api/reading*', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          checked_at: '2026-12-16T10:16:04Z',
          source_at: null,
          rebuilt_at: null,
          crossings: { LWS: { arrQueue: 0, depQueue: 0 } },
        },
      },
    }),
  )
}

/** A KMB feed with an empty route list, so that every route is looked up at Citybus. */
const mockKmb = (page: Page) =>
  page.route(`${KMB}**`, (route) =>
    route.fulfill({
      json: {
        type: 'Fixture',
        version: '1.0',
        generated_timestamp: '',
        data: [],
      },
    }),
  )

// The status cell of a crossing card. The chip on the card's other line shares the class.
const bandOf = (page: Page, name: string) =>
  page
    .getByRole('article', { name: new RegExp(name) })
    .locator('.status:not(.chip)')

/** B13 as the Citybus feed lists it. Three stops stand in for each way of the real route. */

/** A stop as the test feeds name it. */
type FeedStop = readonly [id: string, nameEn: string, nameZh: string]
const ISLAND: FeedStop = [
  '001382',
  'Siu Sai Wan (Island Resort)',
  '小西灣 (藍灣半島)',
]
const HEALTHY_GARDENS: FeedStop = [
  '001277',
  "Healthy Gardens, King's Road",
  '健威花園, 英皇道',
]
const CTB_PORT: FeedStop = ['003939', 'Huanggang Port', '皇崗口岸']
const FULLVIEW: FeedStop = [
  '001311',
  'Fullview Garden, Siu Sai Wan Road',
  '富景花園, 小西灣道',
]
/** Citybus runs B13 from the port to the island, so the way to the port is the feed's inbound list. */
const CTB_TO_PORT = [ISLAND, HEALTHY_GARDENS, CTB_PORT]
const CTB_FROM_PORT = [CTB_PORT, FULLVIEW, ISLAND]
/** B13's arrival times at each stop, both ways where a stop serves both: direction, stop number, time. */
const CTB_TIMES: Record<
  string,
  readonly (readonly [string, number, string])[]
> = {
  [ISLAND[0]]: [
    ['I', 1, '10:58:00'],
    ['I', 1, '11:13:00'],
    ['I', 1, '11:28:00'],
    ['O', 3, '11:58:00'],
  ],
  [HEALTHY_GARDENS[0]]: [
    ['I', 2, '11:04:00'],
    ['I', 2, '11:19:00'],
    ['I', 2, '11:34:00'],
  ],
  // The last of these is a rapid trip, which skips stops and so numbers the port as its first stop.
  [CTB_PORT[0]]: [
    ['O', 1, '11:32:00'],
    ['I', 3, '11:42:00'],
    ['I', 3, '11:57:00'],
    ['I', 1, '11:05:00'],
  ],
  [FULLVIEW[0]]: [['O', 2, '11:40:00']],
}

interface CitybusMock {
  generated?: string
  /** Arrival answers wait this long while it is set. */
  etaDelayMs?: number
  /** The route answers this slowly while it is set. */
  lookupDelayMs?: number
  abort?: boolean
  /** How many arrival answers of a stop, by its id, are lost before it answers. 2 loses both attempts. */
  lost?: Record<string, number>
}

/** The Citybus feed. It lists B13 and no other route. Returns the stops whose arrival times were asked for. */
async function mockCitybus(page: Page, mock: CitybusMock = {}) {
  const asked: string[] = []
  const list = (data: unknown) => ({
    type: 'Fixture',
    version: '2.0',
    generated_timestamp: '',
    data,
  })
  await page.route(`${CTB}**`, async (route) => {
    const path = new URL(route.request().url()).pathname.slice(
      '/v2/transport/citybus/'.length,
    )
    if (mock.abort) return route.abort('connectionrefused')
    const stop = /^eta\/CTB\/(\d+)\/B13$/.exec(path)?.[1]
    if (stop !== undefined) {
      asked.push(stop)
      // The table is counted down in place, so the test can read and change what is left.
      const lost = mock.lost
      if (lost !== undefined && (lost[stop] ?? 0) > 0) {
        lost[stop] = (lost[stop] ?? 0) - 1
        return route.abort('connectionrefused')
      }
    }
    const delay =
      path === 'route/CTB/B13'
        ? mock.lookupDelayMs
        : stop !== undefined
          ? mock.etaDelayMs
          : undefined
    if (delay) await new Promise((done) => setTimeout(done, delay))
    if (path === 'route/CTB/B13') {
      return route.fulfill({
        json: list({
          co: 'CTB',
          route: 'B13',
          orig_tc: '皇崗口岸',
          orig_en: 'Huanggang Port',
          dest_tc: '小西灣 (藍灣半島)',
          dest_en: 'Siu Sai Wan (Island Resort)',
        }),
      })
    }
    if (path.startsWith('route-stop/CTB/B13/')) {
      const inbound = path.endsWith('inbound')
      return route.fulfill({
        json: list(
          (inbound ? CTB_TO_PORT : CTB_FROM_PORT).map(([id], index) => ({
            co: 'CTB',
            route: 'B13',
            dir: inbound ? 'I' : 'O',
            seq: index + 1,
            stop: id,
          })),
        ),
      })
    }
    if (path.startsWith('stop/')) {
      const known = [...CTB_TO_PORT, FULLVIEW]
      const found = known.find(([id]) => path === `stop/${id}`)
      // A stop the feed does not know comes back as an empty item.
      const data = found
        ? { stop: found[0], name_en: found[1], name_tc: found[2] }
        : {}
      return route.fulfill({ json: { data } })
    }
    if (stop !== undefined) {
      return route.fulfill({
        json: {
          type: 'ETA',
          version: '2.0',
          generated_timestamp: mock.generated ?? '2026-12-16T10:51:40+08:00',
          data: (CTB_TIMES[stop] ?? []).map(([dir, seq, time], index) => ({
            co: 'CTB',
            route: 'B13',
            dir,
            seq,
            stop,
            eta: `2026-12-16T${time}+08:00`,
            eta_seq: index + 1,
            rmk_en: '',
          })),
        },
      })
    }
    // Any other route is not listed, which the feed says with an empty item.
    return route.fulfill({ json: list({}) })
  })
  return asked
}

/** Loads the board at a fixed Hong Kong time. */
async function open(page: Page, time = '10:52:04') {
  await page.clock.install({ time: new Date(`2026-12-16T${time}+08:00`) })
  await page.goto('/')
}

// A test that does not mock the bus feeds must not reach the real ones, and the train feed is never mocked here.
test.beforeEach(async ({ page }) => {
  await page.route(`${KMB}**`, (route) => route.abort('connectionrefused'))
  await page.route(`${CTB}**`, (route) => route.abort('connectionrefused'))
  await page.route(`${NLB}**`, (route) => route.abort('connectionrefused'))
  await page.route(`${MTR}?**`, (route) => route.abort('connectionrefused'))
})

test.describe('My bus with a Citybus route', () => {
  test('T21 lists each stop of a Citybus route, towards the port first and then away from it', async ({
    page,
  }) => {
    await mockReading(page)
    await mockKmb(page)
    const asked = await mockCitybus(page)
    // The route was looked up, as against its times being asked for.
    const lookups: string[] = []
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/citybus/route/CTB/B13'))
        lookups.push(request.url())
    })
    await open(page, '10:52:04')

    await page.getByLabel('Route', { exact: true }).fill('B13')
    await page.getByRole('button', { name: 'Use route' }).click()

    // Citybus runs B13 from the port, so the way there is the feed's inbound list.
    await expect(page.locator('#bus-heading')).toContainText(
      'Route B13 towards Huanggang Port 皇崗口岸',
    )
    const stops = page.locator('.stop')
    await expect(stops).toContainText([
      /Siu Sai Wan/,
      /Healthy Gardens/,
      /Huanggang/,
    ])
    await expect(
      stops.filter({ hasText: 'Island Resort' }).locator('time'),
    ).toHaveText(['10:58', '11:13', '11:28'])
    await expect(
      stops.filter({ hasText: 'Healthy Gardens' }).locator('time'),
    ).toHaveText(['11:04', '11:19', '11:34'])
    // The last stop serves both ways. Only the times towards the port are shown under this heading, and the
    // rapid trip's time stays with the port although its stop number is the first stop's place on the list.
    const port = stops.filter({ hasText: 'Huanggang' })
    await expect(port.locator('time')).toHaveText(['11:05', '11:42', '11:57'])
    await expect(page.locator('#bus-body')).not.toContainText('11:32')
    await expect(page.locator('#bus-body')).toContainText(
      'Bus data time 10:51:40',
    )
    // Citybus sends no remark for a timetable time, so none is tagged.
    await expect(page.locator('#bus-body .tag')).toHaveCount(0)
    // Only the stops of the shown way are asked for.
    expect(asked).toHaveLength(3)
    expect(asked).not.toContain(FULLVIEW[0])
    expect(lookups).toHaveLength(1)

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(page.locator('#bus-heading')).toContainText(
      'Route B13 towards Siu Sai Wan (Island Resort) 小西灣 (藍灣半島)',
    )
    await expect(stops).toContainText([/Huanggang/, /Fullview/, /Siu Sai Wan/])
    await expect(port.locator('time')).toHaveText(['11:32'])
    await expect(
      stops.filter({ hasText: 'Fullview' }).locator('time'),
    ).toHaveText(['11:40'])
    await expect(
      stops.filter({ hasText: 'Island Resort' }).locator('time'),
    ).toHaveText(['11:58'])

    expect(asked).toHaveLength(6)

    // The route was saved with its company, so a reload asks for its times and not for the route again.
    await page.reload()
    await expect(stops).toHaveCount(3)
    await expect(page.locator('#bus-heading')).toContainText('Siu Sai Wan')
    await expect(port.locator('time')).toHaveText(['11:32'])
    expect(asked).toHaveLength(9)
    expect(lookups).toHaveLength(1)
  })

  test('T22 asks Citybus again for one lost answer, and says bus times are unavailable when it is lost twice', async ({
    page,
  }) => {
    await mockReading(page)
    await mockKmb(page)
    const lost = { [HEALTHY_GARDENS[0]]: 1 }
    const asked = await mockCitybus(page, { lost })
    await open(page, '10:52:04')
    await page.getByLabel('Route', { exact: true }).fill('B13')
    await page.getByRole('button', { name: 'Use route' }).click()

    await expect(page.locator('.stop')).toHaveCount(3)
    await expect(
      page
        .locator('.stop')
        .filter({ hasText: 'Healthy Gardens' })
        .locator('time'),
    ).toHaveText(['11:04', '11:19', '11:34'])
    expect(asked.filter((id) => id === HEALTHY_GARDENS[0])).toHaveLength(2)

    // Lost on both attempts: the list cannot be whole, so nothing of it is shown.
    lost[HEALTHY_GARDENS[0]] = 2
    await page.getByLabel('Route', { exact: true }).fill('B13')
    await page.getByRole('button', { name: 'Use route' }).click()
    await expect(page.locator('#bus-body')).toContainText(
      'Bus times are unavailable',
    )
    await expect(page.locator('.stop')).toHaveCount(0)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
  })
})

/** A Citybus feed that lists no route, so that the lookup moves on to New Lantao Bus. */
const citybusListsNothing = (page: Page) =>
  page.route(`${CTB}**`, (route) =>
    route.fulfill({
      json: {
        type: 'Fixture',
        version: '2.0',
        generated_timestamp: '',
        data: {},
      },
    }),
  )

/** B12 as the New Lantao Bus feed lists it. Each way is a route of its own. Three stops stand in for 21. */
const WU_KAI_SHA: FeedStop = ['351', 'Wu Kai Sha Station', '烏溪沙站']
const SAN_TIN: FeedStop = [
  '370',
  'San Tin Public Transport Interchange',
  '新田運輸交匯處',
]
const NLB_PORT: FeedStop = ['371', 'Huanggang Port', '皇崗口岸']
const NLB_TO_PORT = [WU_KAI_SHA, SAN_TIN, NLB_PORT]
const NLB_FROM_PORT = [NLB_PORT, SAN_TIN, WU_KAI_SHA]
/**
 * B12's arrivals by the feed's number for the way and the stop's number: the time, with a 1 for a bus that has
 * left the first stop and a 0 for one still on the timetable, and the time the feed made the estimate.
 */
const NLB_TIMES: Record<
  string,
  { generated: string; rows: readonly (readonly [string, number])[] }
> = {
  '117/351': {
    generated: '10:51:40',
    rows: [
      ['10:58:20', 1],
      ['11:13:00', 0],
      ['11:28:00', 0],
    ],
  },
  '117/370': {
    generated: '10:51:38',
    rows: [
      ['11:04:00', 1],
      ['11:19:00', 0],
      ['11:34:00', 0],
    ],
  },
  '117/371': {
    generated: '10:51:40',
    rows: [
      ['11:42:00', 1],
      ['11:57:00', 0],
    ],
  },
  '118/371': { generated: '10:51:44', rows: [['11:32:00', 1]] },
  '118/370': { generated: '10:51:44', rows: [['11:40:00', 0]] },
  '118/351': { generated: '10:51:44', rows: [['11:58:00', 1]] },
}

/** The New Lantao Bus feed. It lists B12 and no other route. Returns every file asked for, with its query. */
async function mockNlb(page: Page) {
  const asked: string[] = []
  await page.route(`${NLB}**`, async (route) => {
    const url = new URL(route.request().url())
    const file = url.pathname.slice('/v2/transport/nlb/'.length) + url.search
    asked.push(file)
    if (file === 'route.php?action=list') {
      const way = (routeId: number, from: FeedStop, to: FeedStop) => ({
        routeId,
        routeNo: 'B12',
        routeName_c: `${from[2]} > ${to[2]}`,
        routeName_s: `${from[2]} > ${to[2]}`,
        routeName_e: `${from[1]} > ${to[1]}`,
        overnightRoute: 0,
        specialRoute: 0,
      })
      return route.fulfill({
        json: {
          routes: [
            way(117, WU_KAI_SHA, NLB_PORT),
            way(118, NLB_PORT, WU_KAI_SHA),
          ],
        },
      })
    }
    const list = /^stop\.php\?action=list&routeId=(117|118)$/.exec(file)?.[1]
    if (list !== undefined) {
      const stops = list === '117' ? NLB_TO_PORT : NLB_FROM_PORT
      return route.fulfill({
        json: {
          stops: stops.map(([id, nameEn, nameZh]) => ({
            stopId: Number(id),
            stopName_c: nameZh,
            stopName_e: nameEn,
            stopLocation_c: nameZh,
            stopLocation_e: nameEn,
          })),
        },
      })
    }
    const arrival =
      /^stop\.php\?action=estimatedArrivals&routeId=(\d+)&stopId=(\d+)&language=en$/.exec(
        file,
      )
    if (arrival !== undefined && arrival !== null) {
      const times = NLB_TIMES[`${arrival[1]}/${arrival[2]}`]
      return route.fulfill({
        json: {
          estimatedArrivals: (times?.rows ?? []).map(
            ([time, departed]): object => ({
              estimatedArrivalTime: `2026-12-16 ${time}`,
              routeVariantName: '',
              departed,
              noGPS: 1,
              wheelChair: 0,
              generateTime: `2026-12-16 ${times?.generated ?? ''}`,
            }),
          ),
          message: 'Actual arrival time can be affected by traffic conditions',
        },
      })
    }
    // Any other file is answered with nothing in it.
    return route.fulfill({ json: {} })
  })
  return asked
}

test.describe('My bus with a New Lantao Bus route', () => {
  test('T24 lists each stop of a New Lantao Bus route both ways, and marks a bus that has not left as scheduled', async ({
    page,
  }) => {
    await mockReading(page)
    await mockKmb(page)
    await citybusListsNothing(page)
    const asked = await mockNlb(page)
    await open(page, '10:52:04')

    await page.getByLabel('Route', { exact: true }).fill('B12')
    await page.getByRole('button', { name: 'Use route' }).click()

    // The way to the port is the feed's first route, number 117.
    await expect(page.locator('#bus-heading')).toContainText(
      'Route B12 towards Huanggang Port 皇崗口岸',
    )
    const stops = page.locator('.stop')
    await expect(stops).toContainText([/Wu Kai Sha/, /San Tin/, /Huanggang/])
    // The first bus has left the first stop. The other two are still the timetable's.
    const first = stops.filter({ hasText: 'Wu Kai Sha' })
    await expect(first.locator('time')).toHaveText(['10:58', '11:13', '11:28'])
    await expect(first.locator('.tag')).toHaveCount(2)
    await expect(
      stops.filter({ hasText: 'San Tin' }).locator('.tag'),
    ).toHaveCount(2)
    await expect(
      stops.filter({ hasText: 'Huanggang' }).locator('time'),
    ).toHaveText(['11:42', '11:57'])
    await expect(page.locator('#bus-body')).toContainText(
      'Bus data time 10:51:38',
    )
    // The route list was asked for twice: for the default route when the page loaded, and for B12.
    // Both stop lists were read, and the three stops of the shown way were asked for by that way's number.
    expect(asked).toHaveLength(7)
    expect(asked.filter((file) => file.includes('routeId=117'))).toHaveLength(4)

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(page.locator('#bus-heading')).toContainText(
      'Route B12 towards Wu Kai Sha Station 烏溪沙站',
    )
    await expect(stops).toContainText([/Huanggang/, /San Tin/, /Wu Kai Sha/])
    await expect(
      stops.filter({ hasText: 'Huanggang' }).locator('time'),
    ).toHaveText(['11:32'])
    await expect(
      stops.filter({ hasText: 'Huanggang' }).locator('.tag'),
    ).toHaveCount(0)
    await expect(
      stops.filter({ hasText: 'San Tin' }).locator('time'),
    ).toHaveText(['11:40'])
    await expect(
      stops.filter({ hasText: 'San Tin' }).locator('.tag'),
    ).toHaveCount(1)
    // The other way was asked for by its own number, 118, and its stop list was not read again.
    expect(asked).toHaveLength(10)
    expect(asked.slice(7).every((file) => file.includes('routeId=118'))).toBe(
      true,
    )

    // The route was saved with the number of each way, so a reload asks for its times and not for the route again.
    await page.reload()
    await expect(stops).toHaveCount(3)
    await expect(
      stops.filter({ hasText: 'Huanggang' }).locator('time'),
    ).toHaveText(['11:32'])
    expect(
      asked.filter((file) => file === 'route.php?action=list'),
    ).toHaveLength(2)
  })
})
