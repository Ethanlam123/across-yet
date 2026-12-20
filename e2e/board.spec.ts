import { expect, test, type Page } from '@playwright/test'

/**
 * The board in a real browser. The Immigration Department feed is answered at /api/reading,
 * the KMB feed at its own address, and the clock is fixed to Hong Kong time. Nothing leaves the machine.
 * The Citybus and New Lantao Bus feeds are answered only to say that they list nothing.
 * bus-feeds.spec.ts covers them.
 */

type Queues = Record<string, readonly [number, number] | null>

const CHECKED_AT = '2026-12-16T10:16:04Z'
const KMB = 'https://data.etabus.gov.hk/v1/transport/kmb/'
/**
 * The part of the host that the Citybus and New Lantao Bus feeds share. MTR’s train feed is on the same host
 * under /v1/, so a route on this prefix never answers it.
 */
const RT = 'https://rt.data.gov.hk/v2/'
const KWAI_FONG = [
  '376B94FDBA371A25',
  'Kwai Fong (Kwai Tsui Estate) Bus Terminus',
  '葵芳(葵翠邨)總站',
]
const TSING_YI = ['9E42D981C59B5762', 'Tsing Yi Station', '青衣站']
const TAI_LAM = ['E16B85415973C1A2', 'Tai Lam Tunnel BBI', '大欖隧道轉車站']
const TAI_LAM_2 = ['D127A33746CCDB16', 'Tai Lam Tunnel BBI', '大欖隧道轉車站']
const TAI_LAM_3 = ['3ECEF3B735084236', 'Tai Lam Tunnel BBI', '大欖隧道轉車站']
const HUANGGANG = ['C9A6689E84F83D1A', 'Huanggang Port', '皇崗口岸']
const TOWARDS_PORT = [KWAI_FONG, TSING_YI, TAI_LAM, HUANGGANG]
const AWAY_FROM_PORT = [HUANGGANG, TAI_LAM_2, TAI_LAM_3, TSING_YI, KWAI_FONG]

function reading(crossings: Queues, minutesSinceRebuild?: number) {
  const data = {
    checked_at: CHECKED_AT,
    source_at: null,
    rebuilt_at:
      minutesSinceRebuild === undefined
        ? null
        : new Date(
            Date.parse(CHECKED_AT) - minutesSinceRebuild * 60_000,
          ).toISOString(),
    crossings: Object.fromEntries(
      Object.entries(crossings).map(([code, queues]) => [
        code,
        queues === null ? null : { arrQueue: queues[0], depQueue: queues[1] },
      ]),
    ),
  }
  return { success: true, data }
}

interface ReadingMock {
  /** What the route answers. It is read on every request, so a test can change it mid-flight. */
  reply?: () => unknown
  status?: number
  /** The first request waits this long, like a slow answer. */
  firstDelayMs?: number
  /** Every request waits this long while it is set. */
  delayMs?: number
  /** The first request waits until this promise resolves. */
  firstGate?: Promise<void>
  abort?: boolean
}

async function mockReading(page: Page, mock: ReadingMock = {}) {
  const urls: string[] = []
  let requests = 0
  await page.route('**/api/reading*', async (route) => {
    const first = requests++ === 0
    urls.push(route.request().url())
    if (mock.abort) return route.abort('connectionrefused')
    if (first && mock.firstGate) await mock.firstGate
    const delay = (first && mock.firstDelayMs) || mock.delayMs
    if (delay) await new Promise((done) => setTimeout(done, delay))
    await route.fulfill({
      status: mock.status ?? 200,
      json: (mock.reply ?? (() => reading({})))() as object,
    })
  })
  return urls
}

interface KmbMock {
  generated?: string
  records?: unknown[]
  abort?: boolean
  listed?: boolean
  /** Arrival answers wait this long while it is set. */
  etaDelayMs?: number
  /** The route list answers this slowly while it is set. */
  lookupDelayMs?: number
  /** The first request of any kind waits until this promise resolves. */
  firstGate?: Promise<void>
  /** Arrival answers wait until this promise resolves while it is set. */
  etaGate?: Promise<void>
  /** Arrival answers wait until this resolves. */
  wait?(): Promise<void>
}

const eta = (seq: number, etaSeq: number, time: string, remark = '') => ({
  co: 'KMB',
  route: 'B10',
  dir: 'O',
  service_type: 1,
  seq,
  eta_seq: etaSeq,
  eta: `2026-12-16T${time}+08:00`,
  rmk_en: remark,
  rmk_tc: remark ? '原定班次' : '',
})

/** The PRD's example: three buses at each stop, one of them a timetable time. */
const EXAMPLE_RECORDS = [
  eta(1, 1, '10:51:00'),
  eta(1, 2, '10:58:00', 'Scheduled Bus'),
  eta(1, 3, '11:04:00', 'Scheduled Bus'),
  eta(1, 4, '11:10:00', 'Scheduled Bus'),
  eta(2, 1, '11:00:00'),
  eta(2, 2, '11:05:00', 'Scheduled Bus'),
  eta(2, 3, '11:08:00'),
  eta(3, 1, '10:52:00'),
  eta(3, 2, '10:58:00'),
  eta(3, 3, '11:00:00'),
  eta(4, 1, '10:54:00'),
  eta(4, 2, '10:57:00'),
]

async function mockKmb(page: Page, mock: KmbMock = {}) {
  const feedStop = ([id, name_en, name_tc]: string[]) => ({
    stop: id,
    name_en,
    name_tc,
  })
  const list = (data: unknown) => ({
    type: 'Fixture',
    version: '1.0',
    generated_timestamp: '',
    data,
  })
  let requests = 0
  await page.route(`${KMB}**`, async (route) => {
    const path = new URL(route.request().url()).pathname.slice(
      '/v1/transport/kmb/'.length,
    )
    if (mock.abort) return route.abort('connectionrefused')
    if (requests++ === 0 && mock.firstGate) await mock.firstGate
    if (path.startsWith('route-eta/') && mock.etaGate) await mock.etaGate
    const delay =
      path === 'route/'
        ? mock.lookupDelayMs
        : path.startsWith('route-eta/')
          ? mock.etaDelayMs
          : undefined
    if (delay) await new Promise((done) => setTimeout(done, delay))
    if (path === 'route/') {
      return route.fulfill({
        json: list(
          mock.listed === false
            ? []
            : [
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
                  dest_en: KWAI_FONG[1],
                  dest_tc: KWAI_FONG[2],
                },
              ],
        ),
      })
    }
    if (path === 'route-stop/B10/outbound/1') {
      return route.fulfill({
        json: list(
          TOWARDS_PORT.map(([id], index) => ({
            seq: String(index + 1),
            stop: id,
          })),
        ),
      })
    }
    if (path === 'route-stop/B10/inbound/1') {
      return route.fulfill({
        json: list(
          AWAY_FROM_PORT.map(([id], index) => ({
            seq: String(index + 1),
            stop: id,
          })),
        ),
      })
    }
    if (path.startsWith('stop/')) {
      const known = [
        KWAI_FONG,
        TSING_YI,
        TAI_LAM,
        TAI_LAM_2,
        TAI_LAM_3,
        HUANGGANG,
      ]
      const found = known.find(([id]) => path === `stop/${id}`)
      return route.fulfill({ json: { data: found ? feedStop(found) : null } })
    }
    if (path === 'route-eta/B10/1') {
      await mock.wait?.()
      return route.fulfill({
        json: {
          generated_timestamp: mock.generated ?? '2026-12-16T10:51:34+08:00',
          data: mock.records ?? EXAMPLE_RECORDS,
        },
      })
    }
    return route.fulfill({
      status: 422,
      json: { code: 422, message: 'Invalid/Missing parameter(s).' },
    })
  })
}

const MTR = 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php'
const BORDER_STATIONS: readonly string[] = ['LOW', 'LMC']

/** One train as MTR's feed sends it: Hong Kong time without a zone. */
const mtrTrain = (dest: string, time: string) => ({
  plat: '1',
  time: `2026-12-16 ${time}`,
  ttnt: '1',
  valid: 'Y',
  source: '-',
  dest,
  route: '',
  timeType: 'A',
})

/** Towards the border at 18:16: six trains. Four are bound for Lo Wu, so one is left out, and one is bound for a place that is not a crossing. */
const UP_TRAINS = [
  mtrTrain('LMC', '18:17:00'),
  mtrTrain('LOW', '18:19:00'),
  mtrTrain('SHS', '18:20:00'),
  mtrTrain('LOW', '18:22:00'),
  mtrTrain('LOW', '18:24:00'),
  mtrTrain('LOW', '18:27:00'),
]
/** Towards Hong Kong from a border station. The second train ends at Hung Hom. */
const DOWN_TRAINS = [
  mtrTrain('ADM', '18:19:00'),
  mtrTrain('HUH', '18:26:00'),
  mtrTrain('ADM', '18:28:00'),
]

interface TrainMock {
  currTime?: string
  up?: unknown[]
  down?: unknown[]
  abort?: boolean
  /** MTR's notice address. The feed then reports special arrangements instead of trains. */
  alert?: string
  /** Stations whose reply cannot be read. */
  unreadable?: readonly string[]
  /** Every answer waits until this resolves. */
  wait?(): Promise<void>
}

/** Answers MTR's next-train feed, as the browser reads it. Returns the stations asked for, the newest last. */
async function mockTrains(page: Page, mock: TrainMock = {}) {
  const asked: string[] = []
  await page.route(`${MTR}?**`, async (route) => {
    const station = new URL(route.request().url()).searchParams.get('sta') ?? ''
    asked.push(station)
    if (mock.abort) return route.abort('connectionrefused')
    await mock.wait?.()
    if (mock.alert) {
      return route.fulfill({
        json: {
          status: 0,
          message:
            'Special train service arrangements are now in place on this line.',
          url: mock.alert,
        },
      })
    }
    if (mock.unreadable?.includes(station)) {
      return route.fulfill({
        json: { status: 1, curr_time: '-', data: {} },
      })
    }
    const border = BORDER_STATIONS.includes(station)
    const curr_time = mock.currTime ?? '2026-12-16 18:16:00'
    return route.fulfill({
      json: {
        sys_time: curr_time,
        curr_time,
        // A border station has trains towards Hong Kong only. Every other station has trains towards the border only.
        data: {
          [`EAL-${station}`]: {
            curr_time,
            sys_time: curr_time,
            UP: border ? [] : (mock.up ?? UP_TRAINS),
            DOWN: border ? (mock.down ?? DOWN_TRAINS) : [],
          },
        },
        status: 1,
        message: 'successful',
        isdelay: 'N',
      },
    })
  })
  return asked
}

/** The Citybus and New Lantao Bus feeds, each listing no route, so that a route is missing from every feed. */
const otherFeedsListNothing = (page: Page) =>
  page.route(`${RT}**`, (route) =>
    route.fulfill({
      json: route.request().url().includes('/nlb/')
        ? { routes: [] }
        : {
            type: 'Fixture',
            version: '2.0',
            generated_timestamp: '',
            data: {},
          },
    }),
  )

/** Loads the board at a fixed Hong Kong time. */
async function open(page: Page, time = '18:16:04', query = '') {
  await page.clock.install({ time: new Date(`2026-12-16T${time}+08:00`) })
  await page.goto(`/${query}`)
}

// Tests that do not mock the bus feeds or the train feed must not reach the real ones.
test.beforeEach(async ({ page }) => {
  await page.route(`${KMB}**`, (route) => route.abort('connectionrefused'))
  await page.route(`${RT}**`, (route) => route.abort('connectionrefused'))
  await page.route(`${MTR}?**`, (route) => route.abort('connectionrefused'))
})

const card = (page: Page, name: string) =>
  page.getByRole('article', { name: new RegExp(name) })
// The card's large status cell. The small chip on the line for the other direction shares its class.
const bandOf = (page: Page, name: string) =>
  card(page, name).locator('.status:not(.chip)')
const hoursOf = (page: Page, name: string) => card(page, name).locator('.hours')
const otherOf = (page: Page, name: string) =>
  card(page, name).locator('.other-direction')
const stripItem = (page: Page, name: string) =>
  page.locator('#strip .strip-item').filter({ hasText: name })

test.describe('the crossing cards', () => {
  test('T01 reads departures for To Shenzhen and arrivals for To Hong Kong, and a late first answer changes nothing', async ({
    page,
  }) => {
    await mockReading(page, {
      firstDelayMs: 1500,
      reply: () => reading({ LWS: [2, 0], LSC: [0, 0] }),
    })
    await open(page)

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await page.getByRole('button', { name: /To Shenzhen/ }).click()

    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    await expect(bandOf(page, 'Lo Wu')).toContainText('Normal')

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    await expect(bandOf(page, 'Lo Wu')).toContainText('Very busy')
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'normal',
    )
  })

  test('T02 warns that Lok Ma Chau Spur Line closes soon, then closes it at 22:30', async ({
    page,
  }) => {
    await mockReading(page)
    await open(page, '22:00:00')

    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('Closes soon')
    await page.clock.fastForward('29:00')
    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('Closes soon')
    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('closes 22:30')

    await page.clock.fastForward('01:00')
    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('Closed')
    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('opens 06:30')
    await expect(hoursOf(page, 'Lok Ma Chau')).not.toContainText('Closes soon')
  })

  test('T03 closes Lo Wu at midnight, keeps Huanggang open and opens Heung Yuen Wai at 07:00', async ({
    page,
  }) => {
    await mockReading(page)
    await open(page, '00:00:00')

    await expect(hoursOf(page, 'Lo Wu')).toContainText('opens 06:30')
    await page.getByLabel('Second crossing').selectOption('HGP')
    await expect(hoursOf(page, 'Huanggang')).toContainText('Open 24 hours')

    await page.getByLabel('First crossing').selectOption('HYW')
    await expect(hoursOf(page, 'Heung Yuen Wai')).toContainText('opens 07:00')

    await page.clock.fastForward('06:59:00')
    await expect(hoursOf(page, 'Heung Yuen Wai')).toContainText('opens 07:00')

    await page.clock.fastForward('01:00')
    await expect(hoursOf(page, 'Heung Yuen Wai')).toContainText('closes 22:00')
  })

  test('T04 shows the conflict warning and the official link above the reported code', async ({
    page,
  }) => {
    await mockReading(page, { reply: () => reading({ LSC: [99, 99] }) })
    await open(page, '22:00:00')

    const spur = card(page, 'Lok Ma Chau')
    await expect(spur).toContainText('disagrees with the published hours')
    await expect(
      spur.getByRole('link', { name: 'Official notice' }),
    ).toBeVisible()
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'non-service',
    )
    await expect(
      spur.getByRole('link', { name: 'Official notice' }),
    ).toBeVisible()
    const warningBox = await spur.locator('.conflict').boundingBox()
    const bandBox = await bandOf(page, 'Lok Ma Chau').boundingBox()
    expect(
      warningBox && bandBox && warningBox.y + warningBox.height <= bandBox.y,
    ).toBe(true)
  })

  test('T04 also warns when a band arrives outside the published hours', async ({
    page,
  }) => {
    await mockReading(page, { reply: () => reading({ LSC: [0, 0] }) })
    await open(page, '23:00:00')

    const spur = card(page, 'Lok Ma Chau')
    await expect(spur).toContainText('disagrees with the published hours')
    await expect(
      spur.getByRole('link', { name: 'Official notice' }),
    ).toBeVisible()
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'normal',
    )
  })

  test('T05 shows maintenance and non-service hours as words, and Unavailable for anything else', async ({
    page,
  }) => {
    const cases: readonly [Queues, string, RegExp][] = [
      [{ LWS: [4, 4] }, 'maintenance', /System under maintenance/],
      [{ LWS: [99, 99] }, 'non-service', /Non service hours/],
      [{ LWS: null }, 'unavailable', /Unavailable/],
      [{ LWS: [7, 7] }, 'unavailable', /Unavailable/],
    ]
    let reply = reading({})
    await mockReading(page, { reply: () => reply })
    await open(page)

    for (const [queues, band, words] of cases) {
      reply = reading(queues)
      await page.reload()
      await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', band)
      await expect(bandOf(page, 'Lo Wu')).toContainText(words)
      await expect(hoursOf(page, 'Lo Wu')).toContainText('closes 00:00')
    }
  })

  test('T06 makes only the crossing missing from the feed Unavailable and never shows an unknown key', async ({
    page,
  }) => {
    await mockReading(page, {
      reply: () => {
        const body = reading({ LWS: [0, 0] })
        return {
          ...body,
          data: {
            ...body.data,
            crossings: {
              ...body.data.crossings,
              XYZ: { arrQueue: 0, depQueue: 0 },
            },
          },
        }
      },
    })
    await open(page, '18:16:04', '?c=SBC,LSC')

    await expect(bandOf(page, 'Shenzhen Bay')).toHaveAttribute(
      'data-band',
      'unavailable',
    )
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'unavailable',
    )
    await expect(page.getByText('XYZ')).toHaveCount(0)
  })

  test('T07 shows Unavailable with hours and links when the feed fails, and never an earlier band', async ({
    page,
  }) => {
    let status = 200
    await mockReading(page, {
      status,
      reply: () =>
        status === 200
          ? reading({ LWS: [1, 1] })
          : { success: false, error: 'feed_unavailable' },
    })
    await open(page)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'busy')

    status = 503
    await page.getByRole('button', { name: 'Update' }).click()

    await expect(page.locator('#banner')).toBeVisible()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute(
      'data-band',
      'unavailable',
    )
    await expect(hoursOf(page, 'Lo Wu')).toContainText('closes 00:00')
    await expect(
      card(page, 'Lo Wu').getByRole('link', { name: /Immigration Department/ }),
    ).toBeVisible()
    await expect(bandOf(page, 'Lo Wu')).not.toContainText('Busy')
  })

  test('T08 keeps the defaults when storage is refused', async ({ page }) => {
    await page.addInitScript(() => {
      const refuse = () => {
        throw new Error('The operation is not permitted')
      }
      Storage.prototype.getItem = refuse
      Storage.prototype.setItem = refuse
      Storage.prototype.removeItem = refuse
    })
    await mockReading(page)
    await open(page, '18:16:04')

    await expect(card(page, 'Lo Wu')).toBeVisible()
    await expect(card(page, 'Lok Ma Chau')).toBeVisible()
    await expect(
      page.getByRole('button', { name: /To Shenzhen/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('T08 opens a shared link on the right crossings and direction, and keeps them through a language switch', async ({
    page,
  }) => {
    await mockReading(page)
    await open(page, '18:16:04', '?c=HGP,SBC&d=to-hong-kong')

    await expect(card(page, 'Huanggang')).toBeVisible()
    await expect(card(page, 'Shenzhen Bay')).toBeVisible()
    await expect(
      page.getByRole('button', { name: /To Hong Kong/ }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: '繁體中文' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-HK')
    await expect(card(page, 'Huanggang')).toBeVisible()
    await expect(card(page, 'Shenzhen Bay')).toBeVisible()
    expect(new URL(page.url()).search).toBe('?c=HGP,SBC&d=to-hong-kong')
    await page.reload()
    await expect(card(page, 'Shenzhen Bay')).toBeVisible()
  })

  test('T08 survives a 200% zoom with every meaning carried by words', async ({
    page,
  }) => {
    await mockReading(page, {
      reply: () => reading({ LWS: [0, 0], LSC: [2, 2] }),
    })
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, '18:16:04')

    await expect(bandOf(page, 'Lok Ma Chau')).toContainText('Very busy')
    const wordBefore = await wordSizes(page)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    const touch = await page
      .getByRole('button', { name: 'Update' })
      .boundingBox()
    expect(touch && touch.height).toBeGreaterThanOrEqual(44)

    // Doubled text at phone widths, in both languages: nothing runs past the edge and the route button stays reachable.
    // The page's Content-Security-Policy refuses inline style sheets, so the size is set through the CSSOM.
    const fits = async (width: number): Promise<void> => {
      const grown = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(grown).toBeLessThanOrEqual(0)
      const route = await page.locator('#route-form button').boundingBox()
      expect(route && route.x + route.width).toBeLessThanOrEqual(width)
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    await fits(320)
    // The status word does not grow, because it is the largest text on the page. The card is narrower at
    // 200%, so a band's word is set smaller to stay whole on one line, and never below half its size.
    // A card looks at its word again in the frame after its width changes.
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    const wordAfter = await wordSizes(page)
    for (const [index, size] of wordAfter.entries())
      expect(size).toBeGreaterThanOrEqual((wordBefore[index] ?? 0) / 2)
    await page.setViewportSize({ width: 360, height: 640 })
    await fits(360)
    await page.getByRole('button', { name: '繁體中文' }).click()
    await fits(360)
    await page.setViewportSize({ width: 320, height: 640 })
    await fits(320)
  })

  test('T10 warns when the provider file is 30 minutes or older at the fetch', async ({
    page,
  }) => {
    let minutes = 29
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }, minutes) })
    await open(page)
    const loWu = card(page, 'Lo Wu')
    const stripNote = page.locator('#strip-note')

    await expect(loWu).not.toContainText('has not been rebuilt')
    await expect(stripNote).toBeEmpty()

    minutes = 30
    await page.reload()
    await expect(loWu).toContainText('has not been rebuilt since 17:46')
    // The strip shows bands from the same file, so it carries the same warning.
    await expect(stripNote).toContainText('has not been rebuilt since 17:46')

    minutes = 45
    await page.reload()
    await expect(loWu).toContainText('has not been rebuilt since 17:31')
    await loWu.locator('summary').click()
    await expect(loWu.locator('details')).toContainText('last rebuilt 17:31')
  })

  test('T11 Update asks for a fresh reading, shows the new time, and a second press 3 seconds later changes nothing', async ({
    page,
  }) => {
    let checkedAt = '2026-12-16T10:16:04Z'
    const urls = await mockReading(page, {
      reply: () => ({
        ...reading({ LWS: [0, 0] }),
        data: { ...reading({ LWS: [0, 0] }).data, checked_at: checkedAt },
      }),
    })
    await open(page)
    await expect(page.locator('#clock')).toHaveText('18:16:04')

    await page.clock.fastForward('05:00')
    checkedAt = '2026-12-16T10:16:09Z'
    await page.getByRole('button', { name: 'Update' }).click()
    await expect(page.locator('#clock')).toHaveText('18:16:09')

    await page.clock.fastForward('03:00')
    await page.getByRole('button', { name: 'Update' }).click()
    await expect(page.locator('#clock')).toHaveText('18:16:09')
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled()

    const fresh = urls.filter((url) => url.includes('fresh=1'))
    expect(fresh).toHaveLength(2)
    expect(urls[0]).not.toContain('fresh=1')
  })

  test('T16 lists the other crossings with their status, and follows a change of direction or of crossings', async ({
    page,
  }) => {
    await mockReading(page, {
      reply: () =>
        reading({
          LWS: [0, 0],
          LSC: [0, 0],
          HGP: [2, 0],
          SBC: [4, 4],
          HYW: [99, 99],
          MKT: null,
        }),
    })
    await open(page, '12:00:00')
    // Lost by a reload, so it proves that every change below happened on this page.
    await page.evaluate(() => document.body.classList.add('same-page'))

    const items = page.locator('#strip .strip-item')
    await expect(items).toHaveText([
      /Huanggang/,
      /Shenzhen Bay/,
      /Heung Yuen Wai/,
      /Man Kam To/,
    ])
    await expect(page.locator('#strip-title')).toHaveText(
      'Other crossings · To Shenzhen',
    )
    const cases: readonly [string, string, RegExp][] = [
      ['Huanggang', 'normal', /Normal/],
      ['Shenzhen Bay', 'maintenance', /System under maintenance/],
      ['Heung Yuen Wai', 'non-service', /Non service hours/],
      ['Man Kam To', 'unavailable', /Unavailable/],
    ]
    for (const [name, band, words] of cases) {
      const chip = stripItem(page, name).locator('.chip')
      await expect(chip).toHaveAttribute('data-band', band)
      await expect(chip).toContainText(words)
    }
    // Non-service hours while Heung Yuen Wai is open disagree with its published hours, as on a card.
    const disagreement = page.locator('#strip .strip-item .conflict')
    await expect(disagreement).toHaveCount(1)
    await expect(
      stripItem(page, 'Heung Yuen Wai').locator('.conflict'),
    ).toContainText('disagrees with the published hours')
    await expect(disagreement.locator('a')).toHaveAttribute(
      'href',
      /immd\.gov\.hk/,
    )

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(page.locator('#strip-title')).toHaveText(
      'Other crossings · To Hong Kong',
    )
    await expect(stripItem(page, 'Huanggang').locator('.chip')).toHaveAttribute(
      'data-band',
      'very-busy',
    )

    await page.getByLabel('First crossing').selectOption('HGP')
    await expect(items).toHaveText([
      /Lo Wu/,
      /Shenzhen Bay/,
      /Heung Yuen Wai/,
      /Man Kam To/,
    ])
    await expect(card(page, 'Huanggang')).toBeVisible()

    await page.getByRole('button', { name: '繁體中文' }).click()
    await expect(page.locator('#strip-title')).toHaveText('其他管制站 · 往香港')
    await expect(page.locator('body')).toHaveClass(/same-page/)
  })

  test('T17 shows each crossing’s status for the other direction on its card, and never a band for a closed crossing', async ({
    page,
  }) => {
    let queues: Queues = { LWS: [2, 0], LSC: [0, 1], HYW: [0, 0], MKT: [1, 1] }
    await mockReading(page, { reply: () => reading(queues) })
    await open(page, '12:00:00')

    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    await expect(otherOf(page, 'Lo Wu')).toContainText('To Hong Kong')
    await expect(otherOf(page, 'Lo Wu').locator('.chip')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    await expect(otherOf(page, 'Lok Ma Chau').locator('.chip')).toHaveAttribute(
      'data-band',
      'normal',
    )

    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    await expect(otherOf(page, 'Lo Wu')).toContainText('To Shenzhen')
    await expect(otherOf(page, 'Lo Wu').locator('.chip')).toHaveAttribute(
      'data-band',
      'normal',
    )

    // With the same code both ways the status cannot change, so the label alone must follow the board.
    queues = { ...queues, LWS: [0, 0] }
    await page.getByRole('button', { name: 'Update' }).click()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    await page.getByRole('button', { name: /To Shenzhen/ }).click()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    await expect(otherOf(page, 'Lo Wu')).toContainText('To Hong Kong')
    await expect(otherOf(page, 'Lo Wu').locator('.chip')).toHaveAttribute(
      'data-band',
      'normal',
    )

    // At 23:15 three crossings are closed by their hours, yet the feed reports a band for each.
    await page.clock.fastForward('11:15:00')
    await expect(hoursOf(page, 'Lok Ma Chau')).toContainText('opens 06:30')
    await expect(otherOf(page, 'Lok Ma Chau')).toContainText('opens 06:30')
    await expect(otherOf(page, 'Lok Ma Chau')).not.toContainText('Busy')
    await expect(otherOf(page, 'Lok Ma Chau').locator('.chip')).toHaveAttribute(
      'data-band',
      'closed',
    )
    for (const name of ['Heung Yuen Wai', 'Man Kam To']) {
      const item = stripItem(page, name)
      await expect(item.locator('.chip')).toHaveAttribute('data-band', 'closed')
      await expect(item).toContainText('opens 07:00')
      await expect(item).not.toContainText('Normal')
      await expect(item).not.toContainText('Busy')
    }
  })

  test('T18 keeps the crossing selectors under the cards, and shows a chosen crossing from its status', async ({
    page,
  }) => {
    await mockReading(page, {
      reply: () => reading({ LWS: [0, 0], LSC: [0, 0], SBC: [1, 2] }),
    })
    await open(page)
    const second = page.getByLabel('Second crossing')
    const title = (name: string) => card(page, name).locator('.card-title')

    // The selectors sit between the two cards and the strip of the other crossings.
    expect(
      await page.evaluate(() => {
        const top = (id: string) =>
          (document.getElementById(id)?.getBoundingClientRect().top ?? 0) +
          scrollY
        return top('#cards') < top('pin-0') && top('pin-0') < top('strip-panel')
      }),
    ).toBe(true)

    // Phone: the selector is reached below both cards, so the chosen card was above the screen.
    await page.setViewportSize({ width: 390, height: 664 })
    await page.evaluate(() => {
      const select = document.getElementById('pin-1')
      window.scrollTo(
        0,
        (select?.getBoundingClientRect().top ?? 0) + scrollY - innerHeight / 2,
      )
    })
    await expect(title('Lok Ma Chau')).not.toBeInViewport()
    await second.focus()
    await second.selectOption('SBC')
    await expect(bandOf(page, 'Shenzhen Bay')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    await expect(title('Shenzhen Bay')).toBeInViewport({ ratio: 1 })
    await expect(bandOf(page, 'Shenzhen Bay')).toBeInViewport({ ratio: 1 })
    // The page moves to the card, the focus stays on the selector.
    await expect(second).toBeFocused()

    await page.getByRole('button', { name: 'Clear settings' }).click()
    await expect(second).toHaveValue('LSC')
    await expect(title('Lo Wu')).toBeInViewport({ ratio: 1 })

    // Wide screen: the cards and the selectors are on screen together, so a choice moves nothing.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.evaluate(() => window.scrollTo(0, 200))
    await second.selectOption('SBC')
    await expect(title('Shenzhen Bay')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => scrollY)).toBe(200)
  })

  test('a warning in the strip sits under its own crossing at every width', async ({
    page,
  }) => {
    // Both report non-service hours while they are open, which disagrees with the published hours.
    // Man Kam To is the last crossing in the strip.
    await mockReading(page, {
      reply: () =>
        reading({ LWS: [0, 0], LSC: [0, 0], HYW: [99, 99], MKT: [99, 99] }),
    })
    await open(page, '12:00:00')

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const name of ['Heung Yuen Wai', 'Man Kam To']) {
        const item = stripItem(page, name)
        await expect(item.locator('.conflict')).toContainText(
          'disagrees with the published hours',
        )
        // Inside its own crossing's row or column, and below the status.
        expect(
          await item.evaluate((node) => {
            const box = (child: Element | null) =>
              child?.getBoundingClientRect()
            const row = box(node)
            const chip = box(node.querySelector('.chip'))
            const warning = box(node.querySelector('.conflict'))
            if (!row || !chip || !warning)
              return { inside: false, below: false }
            return {
              // One pixel of leave for fractional positions.
              inside: warning.x >= row.x - 1 && warning.right <= row.right + 1,
              below: warning.y >= chip.bottom,
            }
          }),
        ).toEqual({ inside: true, below: true })
      }
      // Nothing runs past the edge of the page.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0)
    }
  })

  test('the strip and the other-direction line never show a band from an earlier reading once the feed fails', async ({
    page,
  }) => {
    let status = 200
    // Read on every request, so the failure below is really served with a 503.
    const feed = {
      get status(): number {
        return status
      },
      reply: () =>
        status === 200
          ? reading({ LWS: [0, 0], HGP: [1, 1] })
          : { success: false, error: 'feed_unavailable' },
    }
    await mockReading(page, feed)
    await open(page)
    const huanggang = stripItem(page, 'Huanggang').locator('.chip')
    await expect(huanggang).toHaveAttribute('data-band', 'busy')
    await expect(otherOf(page, 'Lo Wu').locator('.chip')).toHaveAttribute(
      'data-band',
      'normal',
    )

    status = 503
    await page.getByRole('button', { name: 'Update' }).click()

    await expect(page.locator('#banner')).toBeVisible()
    await expect(huanggang).toHaveAttribute('data-band', 'unavailable')
    await expect(stripItem(page, 'Huanggang')).not.toContainText('Busy')
    await expect(otherOf(page, 'Lo Wu')).toContainText('Unavailable')
    // Every crossing is open at this hour, so none may say anything but Unavailable.
    await expect(
      page.locator('#strip .chip:not([data-band="unavailable"])'),
    ).toHaveCount(0)
    await expect(
      page.locator('.other-direction .chip:not([data-band="unavailable"])'),
    ).toHaveCount(0)
  })

  test('the strip is not repainted, so not announced, when a new reading changes nothing', async ({
    page,
  }) => {
    let readings = 0
    let queues: Queues = { LWS: [0, 0], HGP: [1, 1] }
    await mockReading(page, {
      firstDelayMs: 1500,
      reply: () => {
        const body = reading(queues)
        return {
          ...body,
          data: {
            ...body.data,
            checked_at:
              readings++ === 0
                ? '2026-12-16T10:16:04Z'
                : '2026-12-16T10:16:49Z',
          },
        }
      },
    })
    await open(page)

    // While the first reading is on its way, the strip is no live region, so it is not read out.
    const items = page.locator('#strip .strip-item')
    await expect(items).toHaveCount(4)
    await expect(items.first()).not.toHaveAttribute('aria-live', 'polite')

    const chip = stripItem(page, 'Huanggang').locator('.chip')
    await expect(chip).toHaveAttribute('data-band', 'busy')
    await expect(items.first()).toHaveAttribute('aria-live', 'polite')
    const shown = await chip.elementHandle()
    expect(shown).not.toBeNull()

    // The board asks again 45 seconds later. The check time moves, so the new reading was shown.
    await page.clock.fastForward('00:45')
    await expect(page.locator('#clock')).toHaveText('18:16:49')
    expect(await shown?.evaluate((node) => node.isConnected)).toBe(true)

    // A status that does change replaces the node, which a screen reader then announces.
    queues = { LWS: [0, 0], HGP: [2, 2] }
    await page.getByRole('button', { name: 'Update' }).click()
    await expect(chip).toHaveAttribute('data-band', 'very-busy')
    expect(await shown?.evaluate((node) => node.isConnected)).toBe(false)
  })

  test('the feed-failure banner speaks the chosen language', async ({
    page,
  }) => {
    await mockReading(page, {
      status: 503,
      reply: () => ({ success: false, error: 'feed_unavailable' }),
    })
    await open(page)

    await page.getByRole('button', { name: '繁體中文' }).click()

    await expect(page.locator('#banner')).toContainText(
      '暫時無法讀取香港入境事務處的輪候資料',
    )
  })

  test('the Update control keeps keyboard focus while it waits for its answer', async ({
    page,
  }) => {
    const mock: ReadingMock = { reply: () => reading({ LWS: [0, 0] }) }
    await mockReading(page, mock)
    await open(page)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')

    mock.delayMs = 800
    const update = page.getByRole('button', { name: 'Update' })
    await update.focus()
    await page.keyboard.press('Enter')

    const waiting = page.getByRole('button', { name: 'Updating' })
    await expect(waiting).toHaveAttribute('aria-busy', 'true')
    await expect(waiting).toBeEnabled()
    await expect(waiting).toBeFocused()

    await expect(update).toHaveAttribute('aria-busy', 'false')
    await expect(update).toBeFocused()
  })

  test('@smoke shows two cards with words for their bands, and the next trains', async ({
    page,
  }) => {
    await mockReading(page, {
      reply: () => reading({ LWS: [0, 0], LSC: [2, 2] }),
    })
    await mockTrains(page)
    await open(page)

    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    await expect(page.getByRole('button', { name: 'Update' })).toBeVisible()
    await expect(
      page.locator('#train-panel .train-row').first().locator('time'),
    ).toHaveText(['18:19', '18:22', '18:24'])
  })
})

/** A promise that the test settles by hand, so that an answer can be held back without a timer. */
function deferred() {
  const held: { release?: () => void } = {}
  const promise = new Promise<void>((done) => {
    held.release = done
  })
  return { promise, release: () => held.release?.() }
}

/** Where every part of the page sits: its top and height on the page, and the page's own height. */
const layout = (page: Page) =>
  page.evaluate(() => {
    const box = (node: Element) => {
      const { top, height } = node.getBoundingClientRect()
      return [Math.round(top + scrollY), Math.round(height)]
    }
    return [
      document.documentElement.scrollHeight,
      ...[
        ...document.querySelectorAll(
          '#cards, .card, .panel, #bus-body, .credit',
        ),
      ].map(box),
    ]
  })

/** How many lines each card's status word takes. */
const wordLines = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll('.status-region .status-word:first-child'),
    ].map((node) =>
      Math.round(
        node.getBoundingClientRect().height /
          parseFloat(getComputedStyle(node).fontSize),
      ),
    ),
  )

/** The size each card's status word is set at right now, in pixels. */
const wordSizes = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll('.status-region .status-word:first-child'),
    ].map((node) => parseFloat(getComputedStyle(node).fontSize)),
  )

// WebKit can skip the notification that a card changed width. The board also looks at the window's width
// each second, so the same steps must hold with every such notification silenced.
for (const quiet of [false, true]) {
  test(`T23 @smoke nothing on the page moves when the reading, a band or the bus times change${
    quiet ? ', with no size notification' : ''
  }`, async ({ page }) => {
    // On a phone the page moved by itself while its data arrived, and again whenever a reading changed.
    if (quiet)
      await page.addInitScript(() => {
        window.ResizeObserver = class {
          observe() {}
          unobserve() {}
          disconnect() {}
        }
      })
    const readingGate = deferred()
    const lookupGate = deferred()
    const timesGate = deferred()
    let code: number | null = 0
    const feed: ReadingMock = {
      firstGate: readingGate.promise,
      // The file was rebuilt 5 minutes ago, so no warning about its age is part of the comparison.
      reply: () =>
        reading(
          Object.fromEntries(
            ['LWS', 'LSC', 'HGP', 'SBC', 'HYW', 'MKT'].map((name) => [
              name,
              code === null ? null : [code, code],
            ]),
          ),
          5,
        ),
    }
    const bus: KmbMock = {
      firstGate: lookupGate.promise,
      etaGate: timesGate.promise,
    }
    await mockReading(page, feed)
    await mockKmb(page, bus)
    // 360 px: a phone of the PRD's size, narrow enough that no face sets a status beside its label.
    await page.setViewportSize({ width: 360, height: 664 })
    // The bus fixture's times are for 10:52.
    await open(page, '10:52:04')
    await expect(page.locator('#strip .strip-item')).toHaveCount(4)
    const phone = await layout(page)

    // The first reading, then the route's name, then Busy, Very busy and a missing entry.
    readingGate.release()
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    expect(await layout(page)).toEqual(phone)
    lookupGate.release()
    await expect(page.locator('#bus-heading')).toContainText('towards')
    expect(await layout(page)).toEqual(phone)
    const bands: readonly (readonly [number | null, string])[] = [
      [1, 'busy'],
      [2, 'very-busy'],
      [null, 'unavailable'],
      [2, 'very-busy'],
    ]
    for (const [next, band] of bands) {
      code = next
      await page.clock.fastForward('00:46')
      await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', band)
      expect(await layout(page)).toEqual(phone)
    }

    // Wider than any device's face draws it. Once the card widens it looks at its word again, sets it
    // smaller still and keeps it on one line.
    await page.evaluate(() =>
      document
        .querySelectorAll<HTMLElement>('.status:not(.chip)')
        .forEach((sticker) => {
          sticker.style.letterSpacing = '0.3em'
        }),
    )

    // The bus times on a wide screen, where no name wraps: as they arrive, when a stop has no bus
    // left, and when the feed fails.
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect.poll(() => wordLines(page)).toEqual([1, 1])
    const wide = await layout(page)
    // The page's clock has moved on since 10:52, so the fixture's data time moves with it.
    bus.generated = '2026-12-16T10:55:00+08:00'
    timesGate.release()
    await expect(page.locator('.stop')).toHaveCount(4)
    expect(await layout(page)).toEqual(wide)
    const list = await page
      .locator('.stops')
      .evaluate((node) => node.getBoundingClientRect().height)
    bus.records = EXAMPLE_RECORDS.filter((record) => record.seq !== 1)
    await page.clock.fastForward('00:46')
    await expect(page.locator('.eta-empty')).toHaveCount(1)
    // The list's own height: a shorter stop inside it would not move anything the page's layout shows.
    expect(
      await page
        .locator('.stops')
        .evaluate((node) => node.getBoundingClientRect().height),
    ).toBe(list)
    expect(await layout(page)).toEqual(wide)
    // A failed refresh replaces the last times with the note at once (R15), and the list keeps its height.
    bus.abort = true
    await page.clock.fastForward('05:30')
    await expect(page.locator('#bus-body')).toContainText(
      'Bus times are unavailable',
    )
    expect(await layout(page)).toEqual(wide)

    // Back on a wide card, fresh stickers are the same height as the stretched ones, so the stretch kept
    // the cards still.
    code = 0
    await page.clock.fastForward('00:46')
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
    expect(await layout(page)).toEqual(wide)

    // A card that changes width fits its word again: on the phone the word is smaller, and back on the
    // wide card it has the size it was first given there.
    code = 2
    await page.clock.fastForward('00:46')
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute(
      'data-band',
      'very-busy',
    )
    const wideWord = (await wordSizes(page))[0]
    await page.setViewportSize({ width: 360, height: 664 })
    await expect.poll(() => layout(page)).toEqual(phone)
    expect((await wordSizes(page))[0]).toBeLessThan(wideWord ?? 0)
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect.poll(() => layout(page)).toEqual(wide)
    await expect.poll(async () => (await wordSizes(page))[0]).toBe(wideWord)
  })
}

test.describe('My bus', () => {
  test('T12 lists each stop with up to three future times in order, tags a scheduled time and shows the data time', async ({
    page,
  }) => {
    await mockReading(page)
    await mockKmb(page, { generated: '2026-12-16T10:51:34+08:00' })
    await open(page, '10:52:04')

    const stops = page.locator('.stop')
    await expect(stops).toHaveCount(4)

    const kwaiFong = stops.filter({ hasText: 'Kwai Fong' })
    await expect(kwaiFong.locator('time')).toHaveText([
      '10:58',
      '11:04',
      '11:10',
    ])
    await expect(kwaiFong).not.toContainText('10:51')
    await expect(kwaiFong.locator('.tag')).toHaveCount(3)

    const tsingYi = stops.filter({ hasText: 'Tsing Yi' })
    await expect(tsingYi.locator('time')).toHaveText([
      '11:00',
      '11:05',
      '11:08',
    ])
    await expect(tsingYi.locator('.tag')).toHaveCount(1)

    await expect(page.locator('#bus-body')).toContainText(
      'Bus data time 10:51:34',
    )

    const huanggang = stops.filter({ hasText: 'Huanggang' })
    await expect(huanggang.locator('time')).toHaveText(['10:54', '10:57'])

    // A time drops off the moment it passes, without waiting for the next answer.
    await page.clock.fastForward('02:00')
    await expect(huanggang.locator('time')).toHaveText(['10:57'])
  })

  test('T13 says bus times are unavailable when the feed fails, and keeps the crossing cards', async ({
    page,
  }) => {
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }) })
    await mockKmb(page, { abort: true })
    await open(page, '10:52:04')

    await expect(page.locator('#bus-body')).toContainText(
      'Bus times are unavailable',
    )
    await expect(page.locator('.stop')).toHaveCount(0)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
  })

  test('T13 says bus times are unavailable when the data time is 6 minutes old', async ({
    page,
  }) => {
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }) })
    await mockKmb(page, { generated: '2026-12-16T10:46:00+08:00' })
    await open(page, '10:52:04')

    await expect(page.locator('#bus-body')).toContainText(
      'Bus times are unavailable',
    )
    await expect(page.locator('#bus-body')).not.toContainText('10:58')
    await expect(page.locator('.stop')).toHaveCount(0)
  })

  test('T13 says bus times are unavailable when the feed fails after it has answered, and keeps none of its times', async ({
    page,
  }) => {
    const kmb: KmbMock = {}
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }) })
    await mockKmb(page, kmb)
    await open(page, '10:52:04')
    await expect(page.locator('#bus-body .stop')).toHaveCount(4)

    // Coming back to the tab asks again, and this time the feed cannot be reached.
    kmb.abort = true
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange')),
    )

    await expect(page.locator('#bus-body')).toContainText(
      'Bus times are unavailable',
    )
    await expect(page.locator('#bus-body .stop')).toHaveCount(0)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
  })

  test('T14 follows the board direction, and never leaves the old direction under the new heading', async ({
    page,
  }) => {
    await mockReading(page)
    const kmb: KmbMock = {}
    await mockKmb(page, kmb)
    await open(page, '10:52:04')

    await expect(page.locator('#bus-heading')).toContainText('皇崗口岸')
    await expect(page.locator('.stop')).toHaveCount(4)
    await expect(page.locator('#easy-boundary')).toHaveAttribute(
      'href',
      /type=outbound$/,
    )

    // The answer for the other direction is slow. No stop of the old one may stay until it comes.
    kmb.etaDelayMs = 1200
    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await expect(page.locator('#bus-heading')).toContainText('Kwai Fong')
    await expect(page.locator('.stop')).toHaveCount(0)
    await expect(page.locator('#easy-boundary')).toHaveAttribute(
      'href',
      /type=inbound$/,
    )

    await expect(page.locator('.stop')).toHaveCount(5)
  })

  test('a new route never shows the stops of the old one, and is not called missing while it is looked up', async ({
    page,
  }) => {
    await mockReading(page)
    const kmb: KmbMock = {}
    await mockKmb(page, kmb)
    await otherFeedsListNothing(page)
    await open(page, '10:52:04')
    await expect(page.locator('.stop')).toHaveCount(4)

    // The other direction's answer is slow, and a new route is chosen before it arrives.
    kmb.etaDelayMs = 1500
    kmb.lookupDelayMs = 600
    const staleAnswer = page.waitForResponse(/route-eta/)
    await page.getByRole('button', { name: /To Hong Kong/ }).click()
    await page.getByLabel('Route', { exact: true }).fill('B9')
    await page.getByRole('button', { name: 'Use route' }).click()

    await expect(page.locator('#bus-heading')).toHaveText('Route B9')
    // Coming back to the tab must not call a route "missing" while its lookup is still running.
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange')),
    )
    await expect(page.locator('#bus-body')).toContainText('Loading')

    // B9 is in neither mocked feed, so the lookup ends by saying so.
    await expect(page.locator('#bus-body')).toContainText(
      'Route B9 is not in the KMB, Long Win, Citybus or New Lantao Bus feeds',
    )
    await staleAnswer
    await expect(page.locator('.stop')).toHaveCount(0)
  })

  test('T15 says when a route is in no feed, and keeps the crossing cards', async ({
    page,
  }) => {
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }) })
    await mockKmb(page, { listed: false })
    await otherFeedsListNothing(page)
    await open(page, '10:52:04')

    await page.getByLabel('Route', { exact: true }).fill('B99')
    await page.getByRole('button', { name: 'Use route' }).click()

    await expect(page.locator('#bus-body')).toContainText(
      'Route B99 is not in the KMB, Long Win, Citybus or New Lantao Bus feeds',
    )
    await expect(page.locator('.stop')).toHaveCount(0)
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
  })

  test('the list holds its height once the stops are known, so nothing moves when the times arrive', async ({
    page,
  }) => {
    let waiting: Promise<void> = new Promise(() => undefined)
    await mockReading(page)
    // The last stop gets no time, so its row shows "No bus due" where the others show tickets.
    await mockKmb(page, {
      records: EXAMPLE_RECORDS.filter(({ seq }) => seq !== 4),
      wait: () => waiting,
    })

    // At 320 and 360 px a stop name wraps. At 1280 px the tickets are at their largest.
    for (const width of [320, 360, 1280]) {
      let answer!: () => void
      waiting = new Promise<void>((done) => {
        answer = done
      })
      await page.setViewportSize({ width, height: 900 })
      await open(page, '10:52:04')
      await expect(page.locator('#bus-body .eta-blank')).toHaveCount(12)
      await expect(page.locator('#bus-body .stop-name').first()).toBeVisible()

      const before = await page.locator('#bus-body').boundingBox()
      answer()
      await expect(page.locator('#bus-body .stop')).toHaveCount(4)
      await expect(page.locator('#bus-body .eta-empty')).toHaveText(
        'No bus due',
      )
      const after = await page.locator('#bus-body').boundingBox()

      expect(after?.height).toBeCloseTo(before?.height ?? 0, 0)
    }
  })
})

test.describe('My train', () => {
  const panel = (page: Page) => page.locator('#train-panel')
  const row = (page: Page, name: string) =>
    panel(page).locator('.train-row').filter({ hasText: name })

  test('T19 lists each rail crossing with the next three trains from the chosen station and the published last train', async ({
    page,
  }) => {
    const asked = await mockTrains(page)
    await mockReading(page)
    await open(page)

    // The train bound for Sheung Shui is left out, and so is the fourth train.
    await expect(row(page, 'Lo Wu').locator('time')).toHaveText([
      '18:19',
      '18:22',
      '18:24',
    ])
    await expect(row(page, 'Lo Wu')).toContainText('From Kowloon Tong')
    await expect(row(page, 'Lo Wu')).toContainText('Last train 23:13')
    await expect(row(page, 'Lok Ma Chau').locator('time')).toHaveText(['18:17'])
    await expect(row(page, 'Lok Ma Chau')).toContainText('Last train 21:41')
    await expect(panel(page).locator('.train-data-time')).toHaveText(
      'Train data time 18:16:00',
    )
    await expect(page.locator('#station-field')).toBeVisible()
    expect(asked).toEqual(['KOT'])
  })

  test('T19 on the way back lists the trains that leave each crossing, and the last one after midnight', async ({
    page,
  }) => {
    const asked = await mockTrains(page)
    await mockReading(page)
    await open(page)

    await page.getByRole('button', { name: /To Hong Kong/ }).click()

    // Every train towards Hong Kong counts, also the one that ends at Hung Hom.
    await expect(row(page, 'Lo Wu').locator('time')).toHaveText([
      '18:19',
      '18:26',
      '18:28',
    ])
    await expect(row(page, 'Lo Wu')).toContainText('From Lo Wu')
    await expect(row(page, 'Lo Wu')).toContainText('Last train 00:30')
    await expect(row(page, 'Lok Ma Chau')).toContainText('Last train 22:55')
    // The chosen station makes no difference on the way back, so it is not offered.
    await expect(page.locator('#station-field')).toBeHidden()
    expect([...asked].sort()).toEqual(['KOT', 'LMC', 'LOW'])
  })

  test('T19 keeps a new station, and asks for it from then on', async ({
    page,
  }) => {
    const asked = await mockTrains(page)
    await mockReading(page)
    await open(page)

    await page.getByLabel('Station', { exact: true }).selectOption('HUH')

    await expect(row(page, 'Lo Wu')).toContainText('From Hung Hom')
    await expect(row(page, 'Lo Wu')).toContainText('Last train 23:07')
    expect(asked.at(-1)).toBe('HUH')

    await page.reload()
    await expect(row(page, 'Lo Wu')).toContainText('From Hung Hom')
  })

  test('T19 shows no train panel while no railway reaches a crossing on the board, and asks for nothing', async ({
    page,
  }) => {
    const asked = await mockTrains(page)
    await mockReading(page, {
      reply: () => reading({ HGP: [0, 0], SBC: [0, 0] }),
    })
    await open(page, '18:16:04', '?c=HGP,SBC')

    await expect(bandOf(page, 'Huanggang')).toHaveAttribute(
      'data-band',
      'normal',
    )
    await expect(panel(page)).toBeHidden()
    expect(asked).toEqual([])
  })

  test('T20 says train times are unavailable when the feed fails, and keeps the crossing cards', async ({
    page,
  }) => {
    await mockTrains(page, { abort: true })
    await mockReading(page, { reply: () => reading({ LWS: [0, 0] }) })
    await open(page)

    await expect(panel(page)).toContainText('Train times are unavailable')
    await expect(panel(page).locator('time')).toHaveCount(0)
    await expect(page.locator('#train-status')).toHaveText(
      'Train times are unavailable right now.',
    )
    await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'normal')
  })

  test('T20 says train times are unavailable when the data time is more than two minutes old', async ({
    page,
  }) => {
    // 18:14:00 is two minutes and four seconds before the clock.
    await mockTrains(page, { currTime: '2026-12-16 18:14:00' })
    await mockReading(page)
    await open(page)

    await expect(panel(page)).toContainText('Train times are unavailable')
    await expect(panel(page).locator('time')).toHaveCount(0)
  })

  test('T20 links to MTR’s notice while the feed reports special arrangements', async ({
    page,
  }) => {
    const notice = 'https://www.mtr.com.hk/alert/alert_title_wap.html'
    await mockTrains(page, { alert: notice })
    await mockReading(page)
    await open(page)

    await expect(panel(page).locator('.warn')).toContainText(
      'MTR reports special train arrangements',
    )
    await expect(
      panel(page).getByRole('link', { name: 'MTR notice' }),
    ).toHaveAttribute('href', notice)
    await expect(panel(page).locator('time')).toHaveCount(0)
  })

  test('T20 never makes a link of an address that is not on MTR’s site', async ({
    page,
  }) => {
    await mockTrains(page, { alert: 'https://example.com/alert' })
    await mockReading(page)
    await open(page)

    await expect(panel(page)).toContainText('Train times unavailable')
    await expect(panel(page).locator('time')).toHaveCount(0)
    await expect(panel(page).getByRole('link')).toHaveCount(0)
  })

  test('T20 on the way back keeps the other crossing’s trains when one station’s reply cannot be read', async ({
    page,
  }) => {
    await mockTrains(page, { unreadable: ['LOW'] })
    await mockReading(page)
    await open(page)

    await page.getByRole('button', { name: /To Hong Kong/ }).click()

    await expect(row(page, 'Lo Wu')).toContainText('Train times unavailable')
    await expect(row(page, 'Lo Wu').locator('time')).toHaveCount(0)
    await expect(row(page, 'Lok Ma Chau').locator('time')).toHaveText([
      '18:19',
      '18:26',
      '18:28',
    ])
    await expect(panel(page).locator('.train-data-time')).toHaveText(
      'Train data time 18:16:00',
    )
  })

  test('a train leaves the list the moment it passes', async ({ page }) => {
    await mockTrains(page)
    await mockReading(page)
    await open(page)
    await expect(row(page, 'Lok Ma Chau').locator('time')).toHaveText(['18:17'])

    await page.clock.fastForward('01:01')

    await expect(row(page, 'Lok Ma Chau')).toContainText('No train due')
    await expect(row(page, 'Lo Wu').locator('time')).toHaveText([
      '18:19',
      '18:22',
      '18:24',
    ])
  })

  test('the panel holds its height from the first paint, so nothing moves when the trains arrive', async ({
    page,
  }) => {
    let waiting: Promise<void> = new Promise(() => undefined)
    await mockTrains(page, { wait: () => waiting })
    await mockReading(page)

    for (const width of [320, 1280]) {
      let answer!: () => void
      waiting = new Promise<void>((done) => {
        answer = done
      })
      await page.setViewportSize({ width, height: 900 })
      await open(page)
      await expect(panel(page).locator('.eta-blank')).toHaveCount(6)

      const before = await panel(page).boundingBox()
      answer()
      await expect(row(page, 'Lo Wu').locator('time')).toHaveText([
        '18:19',
        '18:22',
        '18:24',
      ])
      const after = await panel(page).boundingBox()

      expect(after?.height).toBeCloseTo(before?.height ?? 0, 0)
    }
  })
})

test('the page has no accessibility violations', async ({ page }) => {
  // Every kind of status is on the page: on the cards, on their line for the other direction, in the strip and on the trains.
  await mockTrains(page)
  await mockReading(page, {
    reply: () =>
      reading({
        LWS: [0, 1],
        LSC: [99, 99],
        HGP: [2, 2],
        SBC: [4, 4],
        HYW: [0, 0],
        MKT: null,
      }),
  })
  await open(page, '22:00:00')

  await expect(bandOf(page, 'Lo Wu')).toHaveAttribute('data-band', 'busy')
  await expect(
    stripItem(page, 'Heung Yuen Wai').locator('.chip'),
  ).toHaveAttribute('data-band', 'closed')
  const { AxeBuilder } = await import('@axe-core/playwright')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map(({ id }) => id)).toEqual([])
})

test('screenshots of the board at four widths', async ({ page }) => {
  let queues: Queues = { LWS: [0, 0], LSC: [1, 1] }
  let minutes = 12
  const feed: ReadingMock = { reply: () => reading(queues, minutes) }
  await mockReading(page, feed)
  await mockKmb(page)
  const trains: TrainMock = {
    currTime: '2026-12-16 10:52:00',
    up: [
      mtrTrain('LMC', '10:55:00'),
      mtrTrain('LOW', '10:53:00'),
      mtrTrain('LOW', '10:58:00'),
    ],
    down: [mtrTrain('ADM', '10:55:00'), mtrTrain('HUH', '11:02:00')],
  }
  await mockTrains(page, trains)
  const shoot = async (name: string, width: number) => {
    // The bus list is held to a reserved height, so its times must have landed before the picture.
    await expect(page.locator('.stop').first()).toBeVisible()
    await page.setViewportSize({ width, height: 900 })
    await page.screenshot({
      path: `test-results/screens/${name}-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    })
  }
  for (const width of [320, 768, 1024, 1440]) {
    await open(page, '10:52:04')
    await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
      'data-band',
      'busy',
    )
    await shoot('board', width)
  }

  // Each state below is a new page, because a reading is fetched on load.
  // The long states and both warnings: no long word may be cut.
  queues = { LWS: [4, 4], LSC: [99, 99] }
  minutes = 45
  await open(page, '10:52:04')
  await expect(bandOf(page, 'Lo Wu')).toHaveAttribute(
    'data-band',
    'maintenance',
  )
  await shoot('long', 320)
  await shoot('long', 1440)

  // The language is switched once here and saved, so the three states that follow are in Chinese.
  await page.getByRole('button', { name: '繁體中文' }).click()

  // The fullest band and a crossing with no reading.
  queues = { LWS: [2, 2], LSC: null }
  minutes = 12
  await open(page, '10:52:04')
  await expect(bandOf(page, 'Lok Ma Chau')).toHaveAttribute(
    'data-band',
    'unavailable',
  )
  await shoot('bands', 320)
  await shoot('bands', 1440)

  // Both crossings closed for the night, although the feed still reports a band for each. No train is due.
  trains.currTime = '2026-12-16 00:30:00'
  trains.up = []
  trains.down = []
  queues = { LWS: [2, 2], LSC: [0, 0] }
  await open(page, '00:30:00')
  await expect(hoursOf(page, 'Lo Wu')).toContainText('06:30')
  await shoot('closed', 320)
  await shoot('closed', 1440)

  // The feed cannot be reached: the banner, and no band anywhere.
  feed.status = 503
  feed.reply = () => ({ success: false, error: 'feed_unavailable' })
  await open(page, '10:52:04')
  await expect(page.locator('#banner')).toBeVisible()
  await shoot('failed', 320)
  await shoot('failed', 1440)
})
