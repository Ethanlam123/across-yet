import type { Band } from '../shared/queue.ts'
import type { Copy, Direction, Lang } from '../shared/service-record.ts'

/** Words in the board's two languages. Labels follow the Immigration Department's dictionary. */
const NO_ESTIMATE: Copy = { en: 'No estimate.', 'zh-HK': '沒有輪候時間估計。' }

export const BAND: Record<Band, Copy> = {
  normal: { en: 'Normal', 'zh-HK': '正常' },
  busy: { en: 'Busy', 'zh-HK': '繁忙' },
  'very-busy': { en: 'Very busy', 'zh-HK': '非常繁忙' },
  maintenance: { en: 'System under maintenance', 'zh-HK': '系統維護中' },
  'non-service': { en: 'Non service hours', 'zh-HK': '非服務時間' },
  unavailable: { en: 'Unavailable', 'zh-HK': '暫無資料' },
}

export const GUIDANCE: Record<Band, Copy> = {
  normal: { en: 'Usually under 15 minutes.', 'zh-HK': '一般少於15分鐘。' },
  busy: { en: 'Usually under 30 minutes.', 'zh-HK': '一般少於30分鐘。' },
  'very-busy': {
    en: 'Usually 30 minutes or more.',
    'zh-HK': '一般30分鐘或以上。',
  },
  maintenance: NO_ESTIMATE,
  'non-service': NO_ESTIMATE,
  unavailable: {
    en: 'No reading arrived from Hong Kong Immigration.',
    'zh-HK': '暫時未能取得香港入境事務處的輪候資料。',
  },
}

export const DIRECTION_LINE: Record<Direction, string> = {
  'to-shenzhen': '香港 → 深圳',
  'to-hong-kong': '深圳 → 香港',
}

export const DIRECTION_NAME: Record<Direction, Copy> = {
  'to-shenzhen': { en: 'To Shenzhen', 'zh-HK': '往深圳' },
  'to-hong-kong': { en: 'To Hong Kong', 'zh-HK': '往香港' },
}

export const DIRECTION_WORDS: Record<Direction, Copy> = {
  'to-shenzhen': {
    en: 'To Shenzhen, departing Hong Kong',
    'zh-HK': '往深圳，離開香港',
  },
  'to-hong-kong': {
    en: 'To Hong Kong, arriving in Hong Kong',
    'zh-HK': '往香港，抵達香港',
  },
}

export const STRINGS = {
  title: {
    en: 'Across yet: Hong Kong and Shenzhen crossings',
    'zh-HK': 'Across yet：港深過關板',
  },
  audience: { en: 'Hong Kong resident', 'zh-HK': '香港居民' },
  crossings: { en: 'Crossings', 'zh-HK': '管制站' },
  direction: { en: 'Direction', 'zh-HK': '方向' },
  language: { en: 'Language', 'zh-HK': '語言' },
  lastChecked: { en: 'Last checked', 'zh-HK': '最後檢查' },
  update: { en: 'Update', 'zh-HK': '更新' },
  updating: { en: 'Updating', 'zh-HK': '更新中' },
  banner: {
    en: 'Hong Kong Immigration’s queue feed cannot be reached right now. Hours and official links still apply.',
    'zh-HK':
      '暫時無法讀取香港入境事務處的輪候資料。以下開放時間及官方連結仍可參考。',
  },
  hoursToday: { en: 'Hours today', 'zh-HK': '今日開放時間' },
  openUntil: { en: 'Open · closes {time}', 'zh-HK': '開放中 · {time}關閉' },
  closesSoon: {
    en: 'Open · closes {time} · Closes soon',
    'zh-HK': '開放中 · {time}關閉 · 即將關閉',
  },
  openAllDay: { en: 'Open 24 hours', 'zh-HK': '24小時開放' },
  closedUntil: { en: 'Closed · opens {time}', 'zh-HK': '已關閉 · {time}開放' },
  conflict: {
    en: 'Hong Kong Immigration’s reading disagrees with the published hours.',
    'zh-HK': '香港入境事務處的資料與公布的開放時間不符。',
  },
  officialNotice: { en: 'Official notice', 'zh-HK': '官方公布' },
  providerNote: {
    en: 'Hong Kong Immigration does not publish when it assessed the queue.',
    'zh-HK': '實際評估時間未有提供。',
  },
  rebuilt: {
    en: 'Hong Kong Immigration’s file last rebuilt {time}.',
    'zh-HK': '入境事務處檔案最後更新於{time}。',
  },
  rebuiltStale: {
    en: 'Hong Kong Immigration’s file has not been rebuilt since {time}.',
    'zh-HK': '入境事務處的檔案自{time}起未有更新。',
  },
  rebuiltUnknown: {
    en: 'Hong Kong Immigration did not report when its file was last rebuilt.',
    'zh-HK': '入境事務處未有提供檔案最後更新時間。',
  },
  detailsSummary: { en: 'About this reading', 'zh-HK': '關於此資料' },
  immD: {
    en: 'Immigration Department control points',
    'zh-HK': '入境事務處管制站',
  },
  easyBoundary: {
    en: 'Easy Boundary (Security Bureau)',
    'zh-HK': 'Easy Boundary（保安局）',
  },
  myBus: { en: 'My bus', 'zh-HK': '我的巴士' },
  route: { en: 'Route', 'zh-HK': '路線' },
  useRoute: { en: 'Use route', 'zh-HK': '使用此路線' },
  busHeading: {
    en: 'Route {route} towards {place}',
    'zh-HK': '{route}號巴士 往{place}',
  },
  busHeadingPlain: { en: 'Route {route}', 'zh-HK': '{route}號巴士' },
  nextBuses: { en: 'Next buses', 'zh-HK': '隨後班次' },
  scheduled: { en: 'scheduled', 'zh-HK': '原定班次' },
  scheduledLegend: {
    en: 's marks a scheduled time: it comes from the timetable, not from a live bus.',
    'zh-HK': 's 代表原定班次：時間來自班次表，並非實時巴士。',
  },
  noBusDue: { en: 'No bus due', 'zh-HK': '暫無班次' },
  busDataTime: { en: 'Bus data time {time}', 'zh-HK': '巴士資料時間 {time}' },
  busUnavailable: {
    en: 'Bus times are unavailable right now.',
    'zh-HK': '巴士到站時間暫時未能提供。',
  },
  notInFeed: {
    en: 'Route {route} is not in the KMB, Long Win, Citybus or New Lantao Bus feeds.',
    'zh-HK': '九巴、龍運、城巴及新大嶼山巴士的資料庫沒有路線{route}。',
  },
  busCredit: {
    en: 'KMB and Long Win arrival times: Transport Department open data. Citybus arrival times: Citybus open data. New Lantao Bus arrival times: New Lantao Bus open data.',
    'zh-HK':
      '九巴及龍運到站時間：運輸署開放數據。城巴到站時間：城巴開放數據。新大嶼山巴士到站時間：新大嶼山巴士開放數據。',
  },
  myTrain: { en: 'My train', 'zh-HK': '我的港鐵' },
  trainStation: { en: 'Station', 'zh-HK': '港鐵站' },
  trainsFrom: { en: 'From {station}', 'zh-HK': '由{station}開出' },
  nextTrains: { en: 'Next trains', 'zh-HK': '隨後班次' },
  noTrainDue: { en: 'No train due', 'zh-HK': '暫無班次' },
  lastTrain: {
    en: 'Last train {time}',
    'zh-HK': '尾班車 {time}',
  },
  trainTimesUnavailable: {
    en: 'Train times unavailable',
    'zh-HK': '港鐵班次暫時未能提供',
  },
  trainsUnavailable: {
    en: 'Train times are unavailable right now.',
    'zh-HK': '港鐵班次暫時未能提供。',
  },
  trainNotice: {
    en: 'MTR reports special train arrangements on the East Rail Line.',
    'zh-HK': '港鐵表示東鐵綫有特別列車服務安排。',
  },
  mtrNotice: { en: 'MTR notice', 'zh-HK': '港鐵公布' },
  trainDataTime: {
    en: 'Train data time {time}',
    'zh-HK': '港鐵資料時間 {time}',
  },
  trainCredit: {
    en: 'Train times: MTR Corporation open data. Last train times: MTR’s published timetable, checked on 17 December 2026. MTR lets no passenger through the gates in the five minutes before the last train leaves.',
    'zh-HK':
      '港鐵班次：港鐵公司開放數據。尾班車時間：港鐵公布的時間表，於2026年12月17日核對。港鐵會在尾班車開出前五分鐘停止讓乘客入閘。',
  },
  changeCrossings: { en: 'Change crossings', 'zh-HK': '更改管制站' },
  otherCrossings: {
    en: 'Other crossings · {direction}',
    'zh-HK': '其他管制站 · {direction}',
  },
  firstCrossing: { en: 'First crossing', 'zh-HK': '第一個管制站' },
  secondCrossing: { en: 'Second crossing', 'zh-HK': '第二個管制站' },
  clear: { en: 'Clear settings', 'zh-HK': '清除設定' },
  settingsNote: {
    en: 'Crossings, direction, language, bus route and train station are saved in this browser only. Nothing is stored on a server.',
    'zh-HK':
      '管制站、方向、語言、巴士路線及港鐵站只保存在此瀏覽器，伺服器不會儲存任何資料。',
  },
  suspendedNote: {
    en: 'Sha Tau Kok is not listed: passenger clearance is suspended until further notice.',
    'zh-HK': '沙頭角未有列出：旅客清關服務暫停，直至另行通知。',
  },
  officialTitle: { en: 'Official pages', 'zh-HK': '官方網頁' },
  loading: { en: 'Loading.', 'zh-HK': '載入中。' },
  credit: {
    en: 'Data: Immigration Department and Transport Department, Government of the Hong Kong Special Administrative Region, Citybus, New Lantao Bus and MTR Corporation, via DATA.GOV.HK. Rights in the original data belong to the Government, MTR Corporation and the respective providers. This independent project has no government endorsement.',
    'zh-HK':
      '資料來源：香港特別行政區政府入境事務處及運輸署，以及城巴、新大嶼山巴士及港鐵公司，經DATA.GOV.HK提供。原創資料的版權屬於政府、港鐵公司及各有關機構。本獨立計劃並無政府認可。',
  },
} satisfies Record<string, Copy>

export type CopyKey = keyof typeof STRINGS

/** Gives the text of one language, with `{name}` placeholders filled in. */
export function text(lang: Lang): Text {
  return (key, params = {}) => {
    const entry: Copy = STRINGS[key]
    return Object.entries(params).reduce(
      (out, [name, value]) => out.replaceAll(`{${name}}`, value),
      entry[lang],
    )
  }
}

export type Text = (key: CopyKey, params?: Record<string, string>) => string
