import { afterEach, describe, expect, it, vi } from 'vitest'
import { findCrossing } from '../shared/service-record.ts'
import { DEFAULT_SETTINGS } from './state.ts'
import {
  fetchTrainReplies,
  HOME_STATIONS,
  MTR_API,
  STATIONS,
  trainRow,
  trainRows,
  trainStations,
  trainState,
  TRAIN_DATA_MAX_AGE_MS,
} from './train.ts'

afterEach(() => vi.unstubAllGlobals())

// 10:30:06 HKT on 17 December 2026, the moment of a reply sampled from the feed.
const NOW = Date.parse('2026-12-17T10:30:06+08:00')
const at = (): Date => new Date(NOW)
const crossing = (code: string) => {
  const found = findCrossing(code)
  if (found === undefined) throw new Error(`No crossing ${code}`)
  return found
}
const settings = (change: Partial<typeof DEFAULT_SETTINGS> = {}) => ({
  ...DEFAULT_SETTINGS,
  ...change,
})

/** One train as the feed sends it: Hong Kong time without a zone. */
const train = (dest: string, time: string) => ({
  seq: '1',
  plat: '1',
  time: `2026-12-17 ${time}`,
  ttnt: '1',
  valid: 'Y',
  source: '-',
  dest,
  route: '',
  timeType: 'A',
})

/** A reply for one station, as the feed sends it. */
function reply(station: string, up: unknown[] = [], down: unknown[] = []) {
  return {
    sys_time: '2026-12-17 10:30:06',
    curr_time: '2026-12-17 10:30:01',
    data: {
      [`EAL-${station}`]: {
        curr_time: '2026-12-17 10:30:01',
        sys_time: '2026-12-17 10:30:06',
        UP: up,
        DOWN: down,
      },
    },
    status: 1,
    message: 'successful',
    isdelay: 'N',
  }
}

const KOWLOON_TONG = reply('KOT', [
  train('LMC', '10:31:01'),
  train('LOW', '10:33:01'),
  train('SHS', '10:34:01'),
  train('LOW', '10:35:01'),
  train('LOW', '10:37:01'),
  // A fourth train for Lo Wu, which a row must leave out.
  train('LOW', '10:40:01'),
])

describe('what the board asks for', () => {
  it('asks for the chosen station on the way to Shenzhen', () => {
    expect(trainStations(settings({ station: 'HUH' }))).toEqual(['HUH'])
  })

  it('asks for each rail crossing’s own station on the way back', () => {
    expect(trainStations(settings({ direction: 'to-hong-kong' }))).toEqual([
      'LOW',
      'LMC',
    ])
  })

  it('asks for nothing when no railway reaches a crossing on the board', () => {
    const pins = ['HGP', 'SBC'] as const
    expect(trainStations(settings({ pins }))).toEqual([])
    expect(
      trainStations(settings({ pins, direction: 'to-hong-kong' })),
    ).toEqual([])
  })
})

describe('a rail crossing’s row', () => {
  it('names the chosen station and the published last train on the way to Shenzhen', () => {
    const row = trainRow(crossing('LWS'), settings())

    expect(row).toMatchObject({
      from: { code: 'KOT', nameEn: 'Kowloon Tong', nameZh: '九龍塘' },
      dest: 'LOW',
      last: '23:13',
    })
    expect(trainRow(crossing('LSC'), settings())?.last).toBe('21:41')
  })

  it('names the crossing’s own station on the way back, and its last train after midnight', () => {
    const home = settings({ direction: 'to-hong-kong' })

    expect(trainRow(crossing('LWS'), home)).toMatchObject({
      from: { code: 'LOW' },
      dest: 'HK',
      last: '00:30',
    })
    expect(trainRow(crossing('LSC'), home)?.last).toBe('22:55')
  })

  it('has no line for a crossing that no railway reaches', () => {
    expect(trainRow(crossing('HGP'), settings())).toBeNull()
  })

  it('lets a traveller start from every station but the two at the border, where the way back begins', () => {
    expect(HOME_STATIONS.map(({ code }) => code)).toEqual([
      'ADM',
      'EXC',
      'HUH',
      'MKK',
      'KOT',
      'TAW',
      'SHT',
      'FOT',
      'UNI',
      'TAP',
      'TWO',
      'FAN',
      'SHS',
    ])
  })

  it('lists every crossing on the board that a railway reaches, in pin order', () => {
    const rows = trainRows(
      settings({ pins: ['SBC', 'LSC'], direction: 'to-hong-kong' }),
    )

    expect(rows.map(({ crossing: { code } }) => code)).toEqual(['LSC'])
  })

  it('knows the fifteen stations that run every day, from south to north', () => {
    expect(STATIONS.map(({ code }) => code)).toEqual([
      'ADM',
      'EXC',
      'HUH',
      'MKK',
      'KOT',
      'TAW',
      'SHT',
      'FOT',
      'UNI',
      'TAP',
      'TWO',
      'FAN',
      'SHS',
      'LOW',
      'LMC',
    ])
    expect(STATIONS.every(({ nameEn, nameZh }) => nameEn && nameZh)).toBe(true)
  })
})

describe('reading the feed', () => {
  it('keeps only the trains bound for the crossing, at most three, and no other', () => {
    const state = trainState({ KOT: KOWLOON_TONG }, settings(), at())

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS?.times).toEqual([
      '2026-12-17T10:33:01+08:00',
      '2026-12-17T10:35:01+08:00',
      '2026-12-17T10:37:01+08:00',
    ])
    expect(state.lines.LSC?.times).toEqual(['2026-12-17T10:31:01+08:00'])
  })

  it('gives the line the feed’s own data time', () => {
    const state = trainState({ KOT: KOWLOON_TONG }, settings(), at())

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS?.dataTime).toBe('2026-12-17T10:30:01+08:00')
  })

  it('keeps a train back only for the crossing whose station cannot be read', () => {
    const home = settings({ direction: 'to-hong-kong' })
    const state = trainState(
      {
        LOW: { status: 1 },
        LMC: reply('LMC', [], [train('ADM', '10:33:01')]),
      },
      home,
      at(),
    )

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS).toBeNull()
    expect(state.lines.LSC?.times).toEqual(['2026-12-17T10:33:01+08:00'])
  })

  it('reads every train that leaves the crossing’s station on the way back', () => {
    const home = settings({ direction: 'to-hong-kong' })
    const state = trainState(
      {
        LOW: reply(
          'LOW',
          [],
          [train('ADM', '10:33:01'), train('HUH', '10:41:01')],
        ),
        LMC: reply('LMC', [], [train('ADM', '10:33:01')]),
      },
      home,
      at(),
    )

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS?.times).toHaveLength(2)
    expect(state.lines.LSC?.times).toHaveLength(1)
  })

  it('drops a train the moment it passes', () => {
    // The 10:31 train to Lok Ma Chau has left; the others have not.
    const later = new Date(NOW + 61_000)
    const state = trainState({ KOT: KOWLOON_TONG }, settings(), later)

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LSC?.times).toEqual([])
    expect(state.lines.LWS?.times).toHaveLength(3)
  })

  it('shows an empty list when the feed lists no train', () => {
    const state = trainState({ KOT: reply('KOT') }, settings(), at())

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS?.times).toEqual([])
  })

  it.each([
    ['a missing reply', {}],
    ['a reply without a status', { KOT: { curr_time: '2026-12-17 10:30:01' } }],
    [
      'a reply without a data time',
      { KOT: { ...reply('KOT'), curr_time: '-' } },
    ],
    ['a reply without the station', { KOT: { ...reply('KOT'), data: {} } }],
    [
      'a reply without its trains',
      { KOT: { ...reply('KOT'), data: { 'EAL-KOT': {} } } },
    ],
  ])('is unavailable for %s', (_case, replies) => {
    expect(trainState(replies, settings(), at())).toEqual({
      status: 'unavailable',
    })
  })

  it('leaves out a train it cannot read and keeps the rest', () => {
    const damaged = reply('KOT', [{ dest: 'LOW' }, train('LOW', '10:33:01')])
    const state = trainState({ KOT: damaged }, settings(), at())

    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS?.times).toEqual(['2026-12-17T10:33:01+08:00'])
  })

  it('is unavailable once the data time is more than two minutes old, and not before', () => {
    // The reply was five seconds old at NOW.
    const full = NOW + TRAIN_DATA_MAX_AGE_MS - 5_000

    expect(
      trainState({ KOT: KOWLOON_TONG }, settings(), new Date(full)).status,
    ).toBe('times')
    expect(
      trainState({ KOT: KOWLOON_TONG }, settings(), new Date(full + 1000)),
    ).toEqual({ status: 'unavailable' })
  })

  it('links to MTR’s notice while the feed reports special arrangements', () => {
    const alert = {
      ...reply('KOT'),
      status: 0,
      message:
        'Special train service arrangements are now in place on this line.',
      url: 'https://www.mtr.com.hk/alert/alert_title_wap.html',
    }

    expect(trainState({ KOT: alert }, settings(), at())).toEqual({
      status: 'notice',
      url: 'https://www.mtr.com.hk/alert/alert_title_wap.html',
    })
  })

  it.each([
    ['an address on another site', 'https://example.com/alert'],
    ['a page without HTTPS', 'http://www.mtr.com.hk/alert'],
    ['a look-alike host', 'https://www.mtr.com.hk.example.net/alert'],
    ['an address that is not one', 'not a url'],
  ])('never makes a link of %s', (_case, url) => {
    const alert = { ...reply('KOT'), status: 0, url }

    expect(trainState({ KOT: alert }, settings(), at())).toEqual({
      status: 'unavailable',
    })
  })
})

describe('asking the feed', () => {
  it('asks for each station on the East Rail Line, and skips the browser cache', async () => {
    const asked: { url: string; cache: RequestCache | undefined }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      asked.push({ url, cache: init.cache })
      return new Response(JSON.stringify(reply('KOT')))
    })

    const replies = await fetchTrainReplies(['KOT', 'LOW'])

    expect(asked).toEqual([
      { url: `${MTR_API}?line=EAL&sta=KOT`, cache: 'no-store' },
      { url: `${MTR_API}?line=EAL&sta=LOW`, cache: 'no-store' },
    ])
    expect(Object.keys(replies)).toEqual(['KOT', 'LOW'])
  })

  it('fails on an answer that is not a success, so nothing from it can be shown', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))

    await expect(fetchTrainReplies(['KOT'])).rejects.toThrow(
      'The train feed answered 500',
    )
  })

  it('keeps the other station’s trains when one station’s request fails', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      String(url).endsWith('sta=LOW')
        ? new Response('', { status: 500 })
        : new Response(
            JSON.stringify(reply('LMC', [], [train('ADM', '10:33:01')])),
          ),
    )

    const replies = await fetchTrainReplies(['LOW', 'LMC'])

    expect(Object.keys(replies)).toEqual(['LMC'])
    const state = trainState(
      replies,
      settings({ direction: 'to-hong-kong' }),
      at(),
    )
    expect(state.status).toBe('times')
    if (state.status !== 'times') return
    expect(state.lines.LWS).toBeNull()
    expect(state.lines.LSC?.times).toEqual(['2026-12-17T10:33:01+08:00'])
  })

  it('fails when every station’s request fails, so nothing from an earlier reply can be shown', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))

    await expect(fetchTrainReplies(['LOW', 'LMC'])).rejects.toThrow(
      'The train feed answered 500',
    )
  })
})
