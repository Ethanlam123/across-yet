import {
  BOARD_CODES,
  DEFAULT_PINS,
  type BoardCode,
  type Direction,
  type Lang,
} from '../shared/service-record.ts'
import { DEFAULT_STATION, HOME_STATIONS } from './train.ts'

export interface Settings {
  /** The two crossings on the board, in display order. */
  readonly pins: readonly [BoardCode, BoardCode]
  readonly direction: Direction
  readonly lang: Lang
  readonly busRoute: string
  /** The East Rail station the traveller starts from, as the feed codes it. */
  readonly station: string
}

/** The least a browser must offer to save something. It matches window.localStorage. */
export interface SettingsStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const DEFAULT_SETTINGS: Settings = {
  pins: DEFAULT_PINS,
  direction: 'to-shenzhen',
  lang: 'en',
  busRoute: 'B10',
  station: DEFAULT_STATION,
}

export const SETTINGS_KEY = 'across-yet-settings'
export const BUS_ROUTE_KEY = 'across-yet-bus-route'

const DIRECTIONS: readonly string[] = ['to-shenzhen', 'to-hong-kong']

type Saved = Partial<
  Pick<Settings, 'pins' | 'direction' | 'lang' | 'busRoute' | 'station'>
>

function boardCode(value: unknown): BoardCode | null {
  return typeof value === 'string' &&
    (BOARD_CODES as readonly string[]).includes(value)
    ? (value as BoardCode)
    : null
}

/** Two distinct crossings that the board shows. Anything else is not a pair. */
function pinsFrom(
  codes: readonly unknown[],
): readonly [BoardCode, BoardCode] | null {
  const first = boardCode(codes[0])
  const second = boardCode(codes[1])
  return first !== null && second !== null && first !== second
    ? [first, second]
    : null
}

function directionFrom(value: unknown): Direction | null {
  return typeof value === 'string' && DIRECTIONS.includes(value)
    ? (value as Direction)
    : null
}

function langFrom(value: unknown): Lang | null {
  return value === 'en' || value === 'zh-HK' ? value : null
}

/** A station the feed codes and a traveller can start from. Anything else falls back to the default. */
function stationFrom(value: unknown): string | null {
  return typeof value === 'string' &&
    HOME_STATIONS.some(({ code }) => code === value)
    ? value
    : null
}

/** Accepts a bus route as a traveller types it, so " b10 " becomes "B10". Anything else falls back to B10. */
export function normaliseRoute(typed: unknown): string {
  const route = typeof typed === 'string' ? typed.trim().toUpperCase() : ''
  return /^[A-Z0-9]{1,6}$/.test(route) ? route : DEFAULT_SETTINGS.busRoute
}

/** Reads what this browser saved. Damaged or missing parts are left out, so the defaults fill in. */
function savedSettings(text: string | null): Saved {
  let value: unknown
  try {
    value = JSON.parse(text ?? 'null')
  } catch {
    return {}
  }
  if (typeof value !== 'object' || value === null) return {}

  const saved = value as Record<string, unknown>
  const pins = Array.isArray(saved.pins) ? pinsFrom(saved.pins) : null
  const direction = directionFrom(saved.direction)
  const lang = langFrom(saved.lang)
  const station = stationFrom(saved.station)
  return {
    ...(pins && { pins }),
    ...(direction && { direction }),
    ...(lang && { lang }),
    busRoute: normaliseRoute(saved.busRoute),
    ...(station !== null && { station }),
  }
}

/** A read that never throws: a browser may refuse storage. */
export function readStored(
  storage: SettingsStorage | null,
  key: string,
): string | null {
  if (storage === null) return null
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

/** A write that never throws. It says whether the browser kept the value. */
export function writeStored(
  storage: SettingsStorage | null,
  key: string,
  value: string,
): boolean {
  if (storage === null) return false
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** The link comes first, then what this browser saved, then the defaults. */
export function readSettings(
  storage: SettingsStorage | null,
  search: string,
  browserLanguage: string | null,
): Settings {
  const saved = savedSettings(readStored(storage, SETTINGS_KEY))
  const params = new URLSearchParams(search)
  const linkPins = pinsFrom((params.get('c') ?? '').split(','))
  const linkDirection = directionFrom(params.get('d'))
  const browserLang: Lang | null = browserLanguage
    ?.toLowerCase()
    .startsWith('zh')
    ? 'zh-HK'
    : null

  return {
    pins: linkPins ?? saved.pins ?? DEFAULT_SETTINGS.pins,
    direction: linkDirection ?? saved.direction ?? DEFAULT_SETTINGS.direction,
    lang: saved.lang ?? browserLang ?? DEFAULT_SETTINGS.lang,
    busRoute: saved.busRoute ?? DEFAULT_SETTINGS.busRoute,
    station: saved.station ?? DEFAULT_SETTINGS.station,
  }
}

export function saveSettings(
  storage: SettingsStorage | null,
  settings: Settings,
): boolean {
  return writeStored(storage, SETTINGS_KEY, JSON.stringify(settings))
}

/** Erases everything this board saved, including the chosen bus route. */
export function clearSettings(storage: SettingsStorage | null): boolean {
  if (storage === null) return false
  try {
    storage.removeItem(SETTINGS_KEY)
    storage.removeItem(BUS_ROUTE_KEY)
    return true
  } catch {
    return false
  }
}

/** The part of a link that can be shared: the two crossings and the direction. */
export function toSearch(settings: Settings): string {
  return `?c=${settings.pins.join(',')}&d=${settings.direction}`
}
