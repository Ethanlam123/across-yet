/**
 * The service record: what the board knows about each crossing.
 * Hours were re-checked on 2026-12-16 against the Immigration Department page (PRD section 03 and S5).
 * A change here ships with a deploy.
 */

export type BoardCode = 'LWS' | 'LSC' | 'HGP' | 'SBC' | 'HYW' | 'MKT'
export type CrossingCode = BoardCode | 'STK'
export type Lang = 'en' | 'zh-HK'

export interface Copy {
  readonly en: string
  readonly 'zh-HK': string
}

/** Minutes from midnight. The service is open from `open` up to, but not including, `close`. */
export interface ServiceHours {
  readonly open: number
  /** 1440 is midnight. A later value means the service day ends after the following midnight. */
  readonly close: number
}

/** Temporary hours for whole Hong Kong dates, `from` and `to` both included. */
export interface HoursOverride extends ServiceHours {
  readonly from: string
  readonly to: string
  readonly note: string
}

export interface Crossing {
  readonly code: CrossingCode
  readonly nameEn: string
  readonly nameZh: string
  readonly aliases: readonly string[]
  /** Names a bus feed uses for its stop at this crossing. */
  readonly portNames: readonly string[]
  /** The MTR station at this crossing, when a railway reaches it. */
  readonly railStation?: string
  /** Null when passenger clearance is suspended. */
  readonly hours: ServiceHours | null
  readonly overrides: readonly HoursOverride[]
  readonly suspended: boolean
  readonly suspension?: Copy
  /** The date these hours come into force, when it is known. */
  readonly effectiveFrom?: string
  readonly evidenceUrl: string
  readonly reviewedOn: string
  readonly reviewedBy: string
}

const CONTROL_POINTS_URL =
  'https://www.immd.gov.hk/eng/contactus/control_points.html'
const EASY_BOUNDARY_URL = 'https://www.sb.gov.hk/eng/bwt/status.html?type='

export type Direction = 'to-shenzhen' | 'to-hong-kong'

export const LINKS = {
  controlPoints: CONTROL_POINTS_URL,
  /** Easy Boundary has one page for each direction. */
  easyBoundary: {
    'to-shenzhen': `${EASY_BOUNDARY_URL}outbound`,
    'to-hong-kong': `${EASY_BOUNDARY_URL}inbound`,
  } satisfies Record<Direction, string>,
} as const

const DAY_START = 6 * 60 + 30
const EVENING_END = 22 * 60 + 30
const NIGHT_END = 22 * 60
const MIDNIGHT = 1440

const reviewed = {
  overrides: [],
  suspended: false,
  evidenceUrl: CONTROL_POINTS_URL,
  reviewedOn: '2026-12-16',
  reviewedBy: 'owner',
}

export const BOARD_CODES: readonly BoardCode[] = [
  'LWS',
  'LSC',
  'HGP',
  'SBC',
  'HYW',
  'MKT',
]

export const CROSSINGS: readonly Crossing[] = [
  {
    code: 'LWS',
    nameEn: 'Lo Wu',
    nameZh: '羅湖',
    aliases: [],
    portNames: [],
    railStation: 'LOW',
    hours: { open: DAY_START, close: MIDNIGHT },
    ...reviewed,
  },
  {
    code: 'LSC',
    nameEn: 'Lok Ma Chau Spur Line',
    nameZh: '落馬洲支線',
    aliases: ['Futian'],
    portNames: [],
    railStation: 'LMC',
    hours: { open: DAY_START, close: EVENING_END },
    ...reviewed,
  },
  {
    code: 'HGP',
    nameEn: 'Huanggang',
    nameZh: '皇崗口岸',
    aliases: [],
    portNames: ['皇崗口岸', 'HUANGGANG PORT'],
    hours: { open: 0, close: MIDNIGHT },
    effectiveFrom: '2026-10-12',
    ...reviewed,
  },
  {
    code: 'SBC',
    nameEn: 'Shenzhen Bay',
    nameZh: '深圳灣',
    aliases: [],
    portNames: ['深圳灣口岸', 'Shenzhen Bay Port'],
    hours: { open: DAY_START, close: MIDNIGHT },
    ...reviewed,
  },
  {
    code: 'HYW',
    nameEn: 'Heung Yuen Wai',
    nameZh: '香園圍',
    aliases: ['Liantang'],
    portNames: ['香園圍口岸', 'Heung Yuen Wai Port'],
    hours: { open: 7 * 60, close: NIGHT_END },
    ...reviewed,
  },
  {
    code: 'MKT',
    nameEn: 'Man Kam To',
    nameZh: '文錦渡',
    aliases: [],
    portNames: [],
    hours: { open: 7 * 60, close: NIGHT_END },
    ...reviewed,
  },
  {
    code: 'STK',
    nameEn: 'Sha Tau Kok',
    nameZh: '沙頭角',
    aliases: [],
    portNames: [],
    hours: null,
    overrides: [],
    suspended: true,
    suspension: {
      en: 'Passenger clearance is suspended until further notice.',
      'zh-HK': '旅客清關服務暫停，直至另行通知。',
    },
    evidenceUrl: CONTROL_POINTS_URL,
    reviewedOn: '2026-12-16',
    reviewedBy: 'owner',
  },
]

export const DEFAULT_PINS: readonly [BoardCode, BoardCode] = ['LWS', 'LSC']

/** The crossing a pin or a feed key refers to, or undefined for a code the board does not show. */
export function findCrossing(
  code: string | null | undefined,
): Crossing | undefined {
  return CROSSINGS.find((crossing) => crossing.code === code)
}
