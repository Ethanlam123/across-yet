import { describe, expect, it } from 'vitest'
import {
  clearSettings,
  DEFAULT_SETTINGS,
  normaliseRoute,
  readSettings,
  saveSettings,
  toSearch,
} from './state.ts'
import type { Settings, SettingsStorage } from './state.ts'

function memoryStorage(initial: Record<string, string> = {}): SettingsStorage {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }
}

const refusing: SettingsStorage = {
  getItem: () => {
    throw new Error('The operation is not permitted')
  },
  setItem: () => {
    throw new Error('The operation is not permitted')
  },
  removeItem: () => {
    throw new Error('The operation is not permitted')
  },
}

const SAVED: Settings = {
  pins: ['HGP', 'SBC'],
  direction: 'to-hong-kong',
  lang: 'zh-HK',
  busRoute: '968',
  station: 'HUH',
}
const storageWith = (settings: Settings): SettingsStorage =>
  memoryStorage({ 'across-yet-settings': JSON.stringify(settings) })

describe('settings', () => {
  it('defaults to Lo Wu and Lok Ma Chau Spur Line, leaving for Shenzhen, on bus B10 from Kowloon Tong', () => {
    expect(readSettings(null, '', null)).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.station).toBe('KOT')
  })

  it('reads the saved train station', () => {
    expect(readSettings(storageWith(SAVED), '', null).station).toBe('HUH')
  })

  it.each([
    ['a station that runs on race days only', 'RAC'],
    ['a station at the border, where the way back begins', 'LOW'],
    ['an unknown code', 'XYZ'],
    ['a name instead of a code', 'Kowloon Tong'],
  ])('keeps the default station for %s', (_case, station) => {
    expect(
      readSettings(storageWith({ ...SAVED, station }), '', null).station,
    ).toBe(DEFAULT_SETTINGS.station)
  })

  it('reads the two crossings and the direction from a shared link', () => {
    expect(readSettings(null, '?c=HGP,SBC&d=to-hong-kong', null)).toMatchObject(
      {
        pins: ['HGP', 'SBC'],
        direction: 'to-hong-kong',
      },
    )
  })

  it('lets a shared link override saved crossings and direction', () => {
    const settings = readSettings(
      storageWith(SAVED),
      '?c=LWS,LSC&d=to-shenzhen',
      null,
    )

    expect(settings.pins).toEqual(['LWS', 'LSC'])
    expect(settings.direction).toBe('to-shenzhen')
  })

  it('keeps saved crossings and direction when the link carries none', () => {
    expect(readSettings(storageWith(SAVED), '', null)).toEqual(SAVED)
  })

  it.each([
    ['the same crossing twice', '?c=LWS,LWS'],
    ['a suspended crossing', '?c=STK,LSC'],
    ['an unknown code', '?c=XYZ,LSC'],
    ['one crossing only', '?c=LWS'],
  ])('keeps the default crossings when the link has %s', (_case, search) => {
    expect(readSettings(null, search, null).pins).toEqual(['LWS', 'LSC'])
  })

  it('keeps the saved direction when the link has an unknown one', () => {
    expect(
      readSettings(storageWith(SAVED), '?d=sideways', null).direction,
    ).toBe('to-hong-kong')
  })

  it('keeps Traditional Chinese from a browser set to Chinese when nothing is saved', () => {
    expect(readSettings(null, '', 'zh-HK').lang).toBe('zh-HK')
    expect(readSettings(null, '', 'zh-TW').lang).toBe('zh-HK')
    expect(readSettings(null, '', 'en-GB').lang).toBe('en')
  })

  it('works with the defaults when storage is refused', () => {
    expect(readSettings(refusing, '', null)).toEqual(DEFAULT_SETTINGS)
    expect(saveSettings(refusing, DEFAULT_SETTINGS)).toBe(false)
    expect(clearSettings(refusing)).toBe(false)
  })

  it('works with the defaults when saved settings are damaged', () => {
    const damaged = memoryStorage({ 'across-yet-settings': '{"pins":["LWS"' })

    expect(readSettings(damaged, '', null)).toEqual(DEFAULT_SETTINGS)
  })

  it('saves settings and erases them on clear', () => {
    const storage = memoryStorage()

    expect(saveSettings(storage, SAVED)).toBe(true)
    expect(readSettings(storage, '', null)).toEqual(SAVED)
    expect(clearSettings(storage)).toBe(true)
    expect(readSettings(storage, '', null)).toEqual(DEFAULT_SETTINGS)
  })

  it('round-trips the crossings and the direction through a link', () => {
    const search = toSearch(SAVED)

    expect(search).toBe('?c=HGP,SBC&d=to-hong-kong')
    expect(readSettings(null, search, null).pins).toEqual(['HGP', 'SBC'])
  })

  it.each([
    [' b10 ', 'B10'],
    ['e33', 'E33'],
    ['A-11', 'B10'],
    ['', 'B10'],
  ])('normalises a typed bus route %s to %s', (typed, route) => {
    const storage = memoryStorage()

    expect(normaliseRoute(typed)).toBe(route)
    expect(
      saveSettings(storage, { ...DEFAULT_SETTINGS, busRoute: typed }),
    ).toBe(true)
    expect(readSettings(storage, '', null).busRoute).toBe(route)
  })
})
