/**
 * The My train section reads MTR's next-train feed straight from the browser (PRD R18 and R19).
 * Nothing here estimates a time: the feed's own times are shown as they come, beside the published last train.
 */
import { isRecord, isText } from '../shared/guards.ts'
import { findCrossing, type Crossing } from '../shared/service-record.ts'
import { formatMinute } from '../shared/time.ts'
import type { Settings } from './state.ts'

export const MTR_API = 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php'
/** Provisional until a week of use confirms how often the feed updates (PRD R19). The catalogue says every ten seconds. */
export const TRAIN_DATA_MAX_AGE_MS = 2 * 60_000
/** Like the buses, a line shows three trains: that is what fits a 320 px phone on one line. */
const MAX_TRAINS = 3
/** The key of a border station's last train towards Hong Kong, wherever that train terminates. */
const TOWARDS_HONG_KONG = 'HK'

type TrainSettings = Pick<Settings, 'pins' | 'direction' | 'station'>
/** The feed's two directions: towards the border, and towards Admiralty. */
type Bound = 'UP' | 'DOWN'

export interface Station {
  readonly code: string
  readonly nameEn: string
  readonly nameZh: string
}

export const DEFAULT_STATION = 'KOT'

/** The East Rail Line's stations that run every day, from south to north. Racecourse runs on race days only. */
export const STATIONS: readonly Station[] = [
  { code: 'ADM', nameEn: 'Admiralty', nameZh: '金鐘' },
  { code: 'EXC', nameEn: 'Exhibition Centre', nameZh: '會展' },
  { code: 'HUH', nameEn: 'Hung Hom', nameZh: '紅磡' },
  { code: 'MKK', nameEn: 'Mong Kok East', nameZh: '旺角東' },
  { code: 'KOT', nameEn: 'Kowloon Tong', nameZh: '九龍塘' },
  { code: 'TAW', nameEn: 'Tai Wai', nameZh: '大圍' },
  { code: 'SHT', nameEn: 'Sha Tin', nameZh: '沙田' },
  { code: 'FOT', nameEn: 'Fo Tan', nameZh: '火炭' },
  { code: 'UNI', nameEn: 'University', nameZh: '大學' },
  { code: 'TAP', nameEn: 'Tai Po Market', nameZh: '大埔墟' },
  { code: 'TWO', nameEn: 'Tai Wo', nameZh: '太和' },
  { code: 'FAN', nameEn: 'Fanling', nameZh: '粉嶺' },
  { code: 'SHS', nameEn: 'Sheung Shui', nameZh: '上水' },
  { code: 'LOW', nameEn: 'Lo Wu', nameZh: '羅湖' },
  { code: 'LMC', nameEn: 'Lok Ma Chau', nameZh: '落馬洲' },
]

/** The stations a traveller can start from: every one but the two at the border, where the way back begins. */
export const HOME_STATIONS: readonly Station[] = STATIONS.filter(
  ({ code }) => code !== 'LOW' && code !== 'LMC',
)

/**
 * The last train of the day in MTR's published timetable, in minutes after midnight, by departure station and
 * destination. Read on 2026-12-17 from MTR's service hours search (PRD S21), which gives one time for every day.
 * Re-check it before holidays, like the crossing hours.
 */
const LAST_TRAIN: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  ADM: { LOW: 23 * 60 + 1, LMC: 21 * 60 + 29 },
  EXC: { LOW: 23 * 60 + 3, LMC: 21 * 60 + 31 },
  HUH: { LOW: 23 * 60 + 7, LMC: 21 * 60 + 35 },
  MKK: { LOW: 23 * 60 + 10, LMC: 21 * 60 + 38 },
  KOT: { LOW: 23 * 60 + 13, LMC: 21 * 60 + 41 },
  TAW: { LOW: 23 * 60 + 17, LMC: 21 * 60 + 45 },
  SHT: { LOW: 23 * 60 + 20, LMC: 21 * 60 + 48 },
  FOT: { LOW: 23 * 60 + 23, LMC: 21 * 60 + 51 },
  UNI: { LOW: 23 * 60 + 27, LMC: 21 * 60 + 55 },
  TAP: { LOW: 23 * 60 + 33, LMC: 22 * 60 + 1 },
  TWO: { LOW: 23 * 60 + 35, LMC: 22 * 60 + 3 },
  FAN: { LOW: 23 * 60 + 41, LMC: 22 * 60 + 8 },
  SHS: { LOW: 23 * 60 + 43, LMC: 22 * 60 + 11 },
  LOW: { [TOWARDS_HONG_KONG]: 24 * 60 + 30 },
  LMC: { [TOWARDS_HONG_KONG]: 22 * 60 + 55 },
}

/** One rail crossing's trains: where they leave, and the published last train. */
export interface TrainRow {
  readonly crossing: Crossing
  /** The station the trains leave from: the chosen one on the way to Shenzhen, the crossing's own on the way back. */
  readonly from: Station
  /** The station code the trains are bound for. `HK` takes every train that leaves a border station. */
  readonly dest: string
  /** HH:MM of the last train in MTR's timetable, or null when it publishes none. */
  readonly last: string | null
}

export interface TrainTimes {
  readonly times: readonly string[]
  readonly dataTime: string
}

export type TrainState =
  | { readonly status: 'loading' }
  | { readonly status: 'unavailable' }
  | {
      readonly status: 'notice'
      /** MTR's own page for the arrangements it reports on the line. */
      readonly url: string
    }
  | {
      readonly status: 'times'
      /**
       * The next trains of each rail crossing on the board, by crossing code. Null for a crossing whose own
       * station could not be read: on the way back that leaves the other crossings' trains on screen.
       */
      readonly lines: Readonly<Record<string, TrainTimes | null>>
    }

/** The board's train row for one crossing. Null when no railway reaches it. */
export function trainRow(
  crossing: Crossing,
  settings: TrainSettings,
): TrainRow | null {
  // The way to Shenzhen leaves from the chosen station and is bound for the crossing. The way back leaves it.
  const toShenzhen = settings.direction === 'to-shenzhen'
  const dest = toShenzhen ? crossing.railStation : TOWARDS_HONG_KONG
  const fromCode = toShenzhen ? settings.station : crossing.railStation
  const from = STATIONS.find(({ code }) => code === fromCode)
  if (dest === undefined || from === undefined) return null
  const last = LAST_TRAIN[from.code]?.[dest]
  return {
    crossing,
    from,
    dest,
    last: last === undefined ? null : formatMinute(last % 1440),
  }
}

/** Every crossing on the board that a railway reaches, in pin order. */
export function trainRows(settings: TrainSettings): readonly TrainRow[] {
  return settings.pins.flatMap((code) => {
    const crossing = findCrossing(code)
    const row = crossing === undefined ? null : trainRow(crossing, settings)
    return row === null ? [] : [row]
  })
}

/** The stations to ask for: the chosen one on the way to Shenzhen, each rail crossing's own on the way back. */
export function trainStations(settings: TrainSettings): readonly string[] {
  const rows = trainRows(settings)
  return rows.length === 0
    ? []
    : settings.direction === 'to-shenzhen'
      ? [settings.station]
      : rows.map(({ from }) => from.code)
}

const FEED_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/

/** The feed writes Hong Kong time without a zone, so the zone is added before it is read. Null for anything else. */
function feedTime(text: unknown): TrainTimes['dataTime'] | null {
  if (!isText(text) || !FEED_TIME.test(text)) return null
  const iso = `${text.replace(' ', 'T')}+08:00`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

/** The feed's notice address, when it is a page on MTR's own site. Nothing else from the feed becomes a link. */
function noticeOf(reply: unknown): string | null {
  if (!isRecord(reply) || reply.status !== 0 || !isText(reply.url)) return null
  try {
    const url = new URL(reply.url)
    return url.protocol === 'https:' && url.hostname.endsWith('.mtr.com.hk')
      ? url.href
      : null
  } catch {
    return null
  }
}

/**
 * Reads one station's trains for one direction. Null for `dest` takes every train of that direction.
 * A reply that cannot be shown throws, like a failed fetch.
 */
function readTrains(
  reply: unknown,
  station: string,
  bound: Bound,
  dest: string | null,
  now: number,
): TrainTimes {
  if (!isRecord(reply) || reply.status !== 1)
    throw new Error('The train feed sent no times')
  const dataTime = feedTime(reply.curr_time)
  if (dataTime === null) throw new Error('The train feed sent no data time')
  const age = now - Date.parse(dataTime)
  if (age > TRAIN_DATA_MAX_AGE_MS)
    throw new Error('The train feed is out of date')
  const schedule = isRecord(reply.data) ? reply.data[`EAL-${station}`] : null
  const trains = isRecord(schedule) ? schedule[bound] : null
  if (!Array.isArray(trains))
    throw new Error(`The train feed sent no ${bound} trains for ${station}`)

  const times = trains.flatMap((train: unknown): readonly string[] => {
    if (!isRecord(train) || !isText(train.dest) || !isText(train.time))
      return []
    if (dest !== null && train.dest !== dest) return []
    const at = feedTime(train.time)
    // A time already past is left out.
    return at !== null && Date.parse(at) > now ? [at] : []
  })
  return { times: times.slice(0, MAX_TRAINS), dataTime }
}

/** One crossing's trains from the replies, or null when its reply cannot be shown. */
function lineOf(
  row: TrainRow,
  replies: Readonly<Record<string, unknown>>,
  settings: TrainSettings,
  now: Date,
): TrainTimes | null {
  // Every train that leaves a border station runs towards Hong Kong, wherever it terminates.
  const [station, bound, dest]: readonly [string, Bound, string | null] =
    settings.direction === 'to-shenzhen'
      ? [settings.station, 'UP', row.dest]
      : [row.from.code, 'DOWN', null]
  try {
    return readTrains(replies[station], station, bound, dest, now.getTime())
  } catch {
    return null
  }
}

/** Turns the replies into what the rows show. A reply that cannot be shown leaves no train on screen. */
export function trainState(
  replies: Readonly<Record<string, unknown>>,
  settings: TrainSettings,
  now: Date,
): TrainState {
  // Status 0 carries a message instead of trains, and only MTR's special arrangements add a link.
  const notice = trainStations(settings)
    .map((station) => noticeOf(replies[station]))
    .find((url): url is string => url !== null)
  if (notice !== undefined) return { status: 'notice', url: notice }
  const lines = Object.fromEntries(
    trainRows(settings).map((row) => [
      row.crossing.code,
      lineOf(row, replies, settings, now),
    ]),
  )
  const shown = Object.values(lines)
  // With no train to show at all, the section says so once, for everything.
  return shown.length === 0 || shown.every((line) => line === null)
    ? { status: 'unavailable' }
    : { status: 'times', lines }
}

/** The browser may keep a reply for ten seconds, so skip its cache. */
async function getJson(station: string): Promise<unknown> {
  const response = await fetch(`${MTR_API}?line=EAL&sta=${station}`, {
    cache: 'no-store',
  })
  if (!response.ok)
    throw new Error(`The train feed answered ${response.status}`)
  return response.json()
}

/** Asks for the next trains at each station. The replies are not interpreted here. */
export async function fetchTrainReplies(
  stations: readonly string[],
): Promise<Readonly<Record<string, unknown>>> {
  const settled = await Promise.allSettled(stations.map(getJson))
  // One station's failed request must not hide the other's trains (PRD R19): its reply is left out, and its row says so.
  const answered = settled.flatMap((result, index) => {
    const station = stations[index]
    return result.status === 'fulfilled' && station !== undefined
      ? [[station, result.value] as const]
      : []
  })
  // When no station answered it is a failed answer, like one that was never sent: none of an earlier reply may look current.
  const failure = settled.find(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  )
  if (answered.length === 0 && failure !== undefined) throw failure.reason
  return Object.fromEntries(answered)
}
