import type { Band } from '../shared/queue.ts'
import { rebuiltStale } from '../shared/board.ts'
import type { HoursStatus } from '../shared/hours.ts'
import { formatMinute, hkClock } from '../shared/time.ts'
import {
  CROSSINGS,
  LINKS,
  type BoardCode,
  type Crossing,
  type Direction,
  type Lang,
} from '../shared/service-record.ts'
import {
  cardsFor,
  otherDirection,
  stripFor,
  type Brief,
  type Card,
  type ReadingState,
  type StripItem,
} from './board.ts'
import type { BusState, Stop } from './bus.ts'
import type { Model } from './controller.ts'
import { el, fitStatus, icon, paint } from './dom.ts'
import {
  HOME_STATIONS,
  trainRows,
  type TrainRow,
  type TrainState,
} from './train.ts'
import {
  BAND,
  DIRECTION_LINE,
  DIRECTION_NAME,
  DIRECTION_WORDS,
  GUIDANCE,
  text,
  type CopyKey,
  type Text,
} from './i18n.ts'

export interface Handlers {
  onDirection(direction: Direction): void
  onLanguage(lang: Lang): void
  onUpdate(): void
  onPin(index: 0 | 1, code: BoardCode): void
  onClear(): void
  onRoute(typed: string): void
  onStation(station: string): void
}

/** One crossing card, split into regions so each is repainted only when its own content changes. */
interface CardParts {
  readonly article: HTMLElement
  readonly title: HTMLElement
  readonly status: HTMLElement
  readonly hours: HTMLElement
  readonly other: HTMLElement
  readonly conflict: HTMLElement
  readonly warn: HTMLElement
  readonly provider: HTMLElement
  readonly checked: HTMLElement
  readonly summary: HTMLElement
  readonly details: HTMLElement
  readonly links: HTMLElement
}

/** Two names of one thing, in the board's language first. */
function bilingual(lang: Lang, en: string, zh: string): string {
  return lang === 'en' ? `${en} ${zh}` : `${zh} ${en}`
}

const clockText = (iso: string, withSeconds = false): string =>
  hkClock(new Date(iso), withSeconds)

function note(
  className: string,
  message: string,
  link?: readonly [string, string],
): HTMLElement {
  const anchor =
    link === undefined
      ? null
      : el('a', { attrs: { href: link[1], rel: 'external' }, text: link[0] })
  return el(
    'p',
    { className, attrs: { role: 'note' } },
    message,
    anchor === null ? null : ' ',
    anchor,
  )
}

/** The board's two languages, the one on screen first. */
function languages(lang: Lang): readonly [Lang, Lang] {
  return lang === 'en' ? ['en', 'zh-HK'] : ['zh-HK', 'en']
}

/** A crossing's name, in English and then in Chinese. */
function nameNode(crossing: Crossing): readonly (Node | string)[] {
  return [
    el('span', { attrs: { lang: 'en' }, text: crossing.nameEn }),
    ' ',
    el('span', { attrs: { lang: 'zh-HK' }, text: crossing.nameZh }),
  ]
}

/** The status cell: a word in both languages and a shape, on the colour of its band. */
function statusNode(band: Band, lang: Lang): HTMLElement {
  const [first, second] = languages(lang)
  return el(
    'div',
    { className: 'status', attrs: { 'data-band': band } },
    icon(band),
    el(
      'span',
      { className: 'status-words' },
      el('span', {
        className: 'status-word',
        attrs: { lang: first },
        text: BAND[band][first],
      }),
      el(
        'span',
        {
          className: 'status-word status-word-second',
          attrs: { lang: second },
        },
        BAND[band][second],
      ),
    ),
  )
}

function hoursNode(hours: HoursStatus, t: Text): Node {
  const state =
    hours.state === 'open'
      ? t(hours.closesSoon ? 'closesSoon' : 'openUntil', {
          time: formatMinute(hours.close),
        })
      : hours.state === 'closed'
        ? t('closedUntil', { time: formatMinute(hours.opensAt) })
        : hours.state === 'always-open'
          ? t('openAllDay')
          : ''
  return el(
    'p',
    { className: `hours hours-${hours.state}` },
    el('span', { className: 'hours-label', text: t('hoursToday') }),
    el('span', { className: 'hours-state', text: state }),
  )
}

/** A status in brief, small enough to sit in one line: a band in both languages, or the hours of a closed crossing. */
function chipNode(brief: Brief, lang: Lang): Node {
  if (brief.status === 'closed')
    return el('span', {
      className: 'status chip',
      attrs: { 'data-band': 'closed' },
      text: text(lang)('closedUntil', { time: formatMinute(brief.opensAt) }),
    })
  const { band } = brief
  const [first, second] = languages(lang)
  return el(
    'span',
    { className: 'status chip', attrs: { 'data-band': band } },
    icon(band),
    el('span', { attrs: { lang: first }, text: BAND[band][first] }),
    ' ',
    el('span', { attrs: { lang: second }, text: BAND[band][second] }),
  )
}

/** A card's one line for the other direction. The direction is in words, so it is never read as the board's. */
function otherNode(brief: Brief, direction: Direction, lang: Lang): Node {
  return el(
    'p',
    { className: 'other-direction' },
    el('span', {
      className: 'other-label',
      text: DIRECTION_NAME[otherDirection(direction)][lang],
    }),
    chipNode(brief, lang),
  )
}

/**
 * One crossing of the strip: its name, then its status for the board's direction. When the feed disagrees with the
 * published hours, the same warning and link as on a card follow.
 */
function stripNode(item: StripItem, lang: Lang, t: Text): readonly Node[] {
  const warning: readonly Node[] = item.conflict
    ? [
        note('conflict', t('conflict'), [
          t('officialNotice'),
          LINKS.controlPoints,
        ]),
      ]
    : []
  return [
    el('span', { className: 'strip-name' }, ...nameNode(item.crossing)),
    chipNode(item.brief, lang),
    ...warning,
  ]
}

function rebuildText(
  t: Text,
  key: 'rebuilt' | 'rebuiltStale',
  rebuiltAt: string,
): string {
  return t(key, { time: clockText(rebuiltAt) })
}

function paintStatus(part: CardParts, card: Card, lang: Lang): void {
  const t = text(lang)
  const { band, hours, conflict, rebuildStale, rebuiltAt } = card
  const sticker = statusNode(band, lang)
  // A new sticker is measured for its card before the browser draws it.
  if (paint(part.status, `${band}|${lang}`, sticker)) fitStatus(sticker)
  paint(part.hours, `${JSON.stringify(hours)}|${lang}`, hoursNode(hours, t))
  paint(
    part.conflict,
    `${conflict}|${lang}`,
    conflict
      ? note('conflict', t('conflict'), [
          t('officialNotice'),
          LINKS.controlPoints,
        ])
      : null,
  )
  paint(
    part.warn,
    `${rebuildStale}|${rebuiltAt}|${lang}`,
    rebuildStale
      ? note(
          'warn',
          rebuiltAt === null
            ? t('rebuiltUnknown')
            : rebuildText(t, 'rebuiltStale', rebuiltAt),
        )
      : null,
  )
}

function paintRecord(
  part: CardParts,
  card: Card,
  lang: Lang,
  checkedAt: string | null,
  direction: Direction,
): void {
  const t = text(lang)
  const { band, rebuiltAt } = card
  const stamp =
    checkedAt === null
      ? '--:--:--'
      : el('time', {
          attrs: { datetime: checkedAt },
          text: clockText(checkedAt, true),
        })
  paint(
    part.checked,
    `${checkedAt}|${lang}`,
    `${t('lastChecked')} `,
    stamp,
    ' HKT',
  )
  paint(part.summary, lang, t('detailsSummary'))
  paint(
    part.details,
    `${band}|${rebuiltAt}|${lang}`,
    el('p', {
      className: 'guidance',
      text: `${BAND[band][lang]}: ${GUIDANCE[band][lang]}`,
    }),
    el('p', {
      text:
        rebuiltAt === null
          ? t('rebuiltUnknown')
          : rebuildText(t, 'rebuilt', rebuiltAt),
    }),
  )
  paint(
    part.links,
    `${direction}|${lang}`,
    el(
      'li',
      {},
      el('a', {
        attrs: { href: LINKS.controlPoints, rel: 'external' },
        text: t('immD'),
      }),
    ),
    el(
      'li',
      {},
      el('a', {
        attrs: { href: LINKS.easyBoundary[direction], rel: 'external' },
        text: t('easyBoundary'),
      }),
    ),
  )
}

function paintCard(
  part: CardParts,
  card: Card,
  lang: Lang,
  checkedAt: string | null,
  direction: Direction,
): void {
  const { crossing } = card
  part.article.dataset.closed = String(card.closed)
  paint(part.title, lang, ...nameNode(crossing))
  paint(part.provider, lang, text(lang)('providerNote'))
  paintStatus(part, card, lang)
  paint(
    // The label names the other direction, so the key must carry the board's own.
    part.other,
    `${direction}|${JSON.stringify(card.other)}|${lang}`,
    otherNode(card.other, direction, lang),
  )
  paintRecord(part, card, lang, checkedAt, direction)
}

/** Marks a timetable time. The letter keeps a stop on one line; a screen reader hears the whole word. */
function scheduledMark(lang: Lang): Node {
  return el(
    'sup',
    { className: 'tag' },
    el('span', {
      className: 'visually-hidden',
      text: ` ${text(lang)('scheduled')}`,
    }),
    el('span', { attrs: { 'aria-hidden': 'true' }, text: 's' }),
  )
}

/** Three dashed tickets that hold the places of times until the feed answers. */
function blankTickets(): readonly Node[] {
  return ['--:--', '--:--', '--:--'].map((blank) =>
    el('li', {
      className: 'eta eta-blank',
      attrs: { 'aria-hidden': 'true' },
      text: blank,
    }),
  )
}

/** A stop's row: its name above its tickets. */
function stopRow(
  stop: Stop,
  lang: Lang,
  className: string,
  etas: readonly Node[],
): Node {
  return el(
    'li',
    { className },
    el('p', {
      className: 'stop-name',
      text: bilingual(lang, stop.nameEn, stop.nameZh),
    }),
    el(
      'ol',
      { className: 'etas', attrs: { 'aria-label': text(lang)('nextBuses') } },
      ...etas,
    ),
  )
}

function stopNode(
  stop: Stop,
  times: readonly { readonly at: string; readonly scheduled: boolean }[],
  lang: Lang,
): Node {
  const etas: Node[] =
    times.length === 0
      ? [el('li', { className: 'eta eta-empty', text: text(lang)('noBusDue') })]
      : times.map(({ at, scheduled }) =>
          el(
            'li',
            { className: 'eta' },
            el('time', { attrs: { datetime: at }, text: clockText(at) }),
            scheduled ? scheduledMark(lang) : null,
          ),
        )
  return stopRow(stop, lang, 'stop', etas)
}

function busNodes(
  state: BusState,
  stops: readonly Stop[],
  lang: Lang,
): readonly Node[] {
  const t = text(lang)
  if (state.status === 'not-in-feed') {
    return [
      el('p', {
        className: 'note',
        text: t('notInFeed', { route: state.route }),
      }),
    ]
  }
  if (state.status === 'unavailable')
    return [el('p', { className: 'note', text: t('busUnavailable') })]
  if (state.status === 'loading') {
    // The route is still being looked up, so its stops are not known yet.
    if (stops.length === 0)
      return [el('p', { className: 'note', text: t('loading') })]
    // The stops are known before their times. Their rows, with blank tickets, have the list's exact height,
    // so a name that wraps on a narrow phone no longer moves the page when the times arrive.
    return [
      el(
        'ul',
        { className: 'stops' },
        ...stops.map((stop) =>
          stopRow(stop, lang, 'stop-skeleton', blankTickets()),
        ),
      ),
      el('p', {
        className: 'bus-data-time',
        text: t('busDataTime', { time: '--:--:--' }),
      }),
      el('p', { className: 'bus-legend', text: t('scheduledLegend') }),
    ]
  }
  return [
    el(
      'ul',
      { className: 'stops' },
      ...state.rows.map(({ stop, times }) => stopNode(stop, times, lang)),
    ),
    el('p', {
      className: 'bus-data-time',
      text: t('busDataTime', { time: clockText(state.dataTime, true) }),
    }),
    el('p', { className: 'bus-legend', text: t('scheduledLegend') }),
  ]
}

/** What a screen reader is told about the bus section. The list of times itself is not announced. */
function busAnnouncement(state: BusState, t: Text): string {
  if (state.status === 'not-in-feed')
    return t('notInFeed', { route: state.route })
  return state.status === 'unavailable' ? t('busUnavailable') : ''
}

/**
 * The tickets of one train row. Until an answer can be shown, three dashed tickets hold their places,
 * so the row keeps its height from the first paint.
 */
function trainTickets(
  row: TrainRow,
  state: TrainState,
  lang: Lang,
): readonly Node[] {
  const line =
    state.status === 'times' ? state.lines[row.crossing.code] : undefined
  if (line === undefined) return blankTickets()
  // This crossing's own station could not be read, while another's could.
  if (line === null)
    return [
      el('li', {
        className: 'eta eta-empty',
        text: text(lang)('trainTimesUnavailable'),
      }),
    ]
  return line.times.length === 0
    ? [el('li', { className: 'eta eta-empty', text: text(lang)('noTrainDue') })]
    : line.times.map((at) =>
        el(
          'li',
          { className: 'eta' },
          el('time', { attrs: { datetime: at }, text: clockText(at) }),
        ),
      )
}

/** One rail crossing: its name, then where its trains leave, the next ones as tickets, and the published last train. */
function trainRowNode(row: TrainRow, state: TrainState, lang: Lang): Node {
  const t = text(lang)
  return el(
    'li',
    { className: 'train-row' },
    el('p', {
      className: 'stop-name',
      text: bilingual(lang, row.crossing.nameEn, row.crossing.nameZh),
    }),
    el(
      'div',
      { className: 'train-line' },
      el('span', {
        className: 'train-from',
        text: t('trainsFrom', {
          station: bilingual(lang, row.from.nameEn, row.from.nameZh),
        }),
      }),
      el('span', {
        className: 'train-last',
        text: row.last === null ? '' : t('lastTrain', { time: row.last }),
      }),
      el(
        'ol',
        { className: 'etas', attrs: { 'aria-label': t('nextTrains') } },
        ...trainTickets(row, state, lang),
      ),
    ),
  )
}

/** The line under the rows. It is always there, so the panel keeps its height whatever the feed says. */
function trainFootnote(state: TrainState, t: Text): string {
  if (state.status === 'loading') return t('loading')
  if (state.status !== 'times') return t('trainTimesUnavailable')
  // On the way back two stations answer. The older of their data times is the honest one.
  const oldest = Object.values(state.lines)
    .flatMap((line) => (line === null ? [] : [line.dataTime]))
    .sort()[0]
  return t('trainDataTime', {
    time: oldest === undefined ? '' : clockText(oldest, true),
  })
}

function trainNodes(
  rows: readonly TrainRow[],
  state: TrainState,
  lang: Lang,
  t: Text,
): readonly Node[] {
  return [
    el(
      'ul',
      { className: 'train-rows' },
      ...rows.map((row) => trainRowNode(row, state, lang)),
    ),
    el('p', { className: 'train-data-time', text: trainFootnote(state, t) }),
  ]
}

/** What a screen reader is told about the trains. The times themselves are not announced. */
function trainAnnouncement(state: TrainState, t: Text): string {
  if (state.status === 'notice') return t('trainNotice')
  return state.status === 'unavailable' ? t('trainsUnavailable') : ''
}

/**
 * Builds the page's behaviour once and returns a function that paints the current state.
 * Controls are never rebuilt, so focus and scroll stay where the traveller left them.
 */
export function createView(
  root: HTMLElement,
  handlers: Handlers,
): (model: Model) => void {
  const one = <T>(selector: string): T => {
    const found = root.querySelector(selector) as T | null
    if (found === null) throw new Error(`The page has no ${selector}`)
    return found
  }
  const arrow = one<HTMLElement>('#direction-arrow')
  const words = one<HTMLElement>('#direction-words')
  const clock = one<HTMLElement>('#clock')
  const update = one<HTMLButtonElement>('#update')
  const banner = one<HTMLElement>('#banner')
  const cardGrid = one<HTMLElement>('#cards')
  const stripPanel = one<HTMLElement>('#strip-panel')
  const stripTitle = one<HTMLElement>('#strip-title')
  const stripNote = one<HTMLElement>('#strip-note')
  const stripList = one<HTMLElement>('#strip')
  const busHeading = one<HTMLElement>('#bus-heading')
  const busBody = one<HTMLElement>('#bus-body')
  const busStatus = one<HTMLElement>('#bus-status')
  const routeInput = one<HTMLInputElement>('#route')
  const trainPanel = one<HTMLElement>('#train-panel')
  const trainNote = one<HTMLElement>('#train-note')
  const trainBody = one<HTMLElement>('#train-body')
  const trainStatus = one<HTMLElement>('#train-status')
  const stationSelect = one<HTMLSelectElement>('#station')
  const stationField = one<HTMLElement>('#station-field')
  const easyBoundary = one<HTMLAnchorElement>('#easy-boundary')
  const pinSelects = [
    one<HTMLSelectElement>('#pin-0'),
    one<HTMLSelectElement>('#pin-1'),
  ]
  const directionButtons =
    root.querySelectorAll<HTMLButtonElement>('[data-direction]')
  const languageButtons =
    root.querySelectorAll<HTMLButtonElement>('[data-lang]')
  const directionNames = root.querySelectorAll<HTMLElement>(
    '[data-direction-name]',
  )
  const labels = root.querySelectorAll<HTMLElement>('[data-copy]')
  const groups = root.querySelectorAll<HTMLElement>('[data-label]')

  // Only the script can fill the strip in, so the page keeps it out of sight until now.
  stripPanel.hidden = false

  for (const button of directionButtons) {
    button.addEventListener('click', () =>
      handlers.onDirection(button.dataset.direction as Direction),
    )
  }
  for (const button of languageButtons) {
    button.addEventListener('click', () =>
      handlers.onLanguage(button.dataset.lang as Lang),
    )
  }
  /**
   * The selectors sit under the cards, so on a phone the crossing just chosen is above the screen.
   * When its card starts off the top, the page moves to show the card from its status.
   */
  const showCard = (index: 0 | 1): void => {
    const card = parts[index]?.article
    if (card !== undefined && card.getBoundingClientRect().top < 0)
      card.scrollIntoView({ block: 'start' })
  }
  for (const [index, select] of pinSelects.entries()) {
    select.addEventListener('change', () => {
      const pin = index === 0 ? 0 : 1
      handlers.onPin(pin, select.value as BoardCode)
      showCard(pin)
    })
  }
  update.addEventListener('click', () => handlers.onUpdate())
  one<HTMLButtonElement>('#clear').addEventListener('click', () => {
    handlers.onClear()
    showCard(0)
  })
  one<HTMLFormElement>('#route-form').addEventListener('submit', (event) => {
    event.preventDefault()
    handlers.onRoute(routeInput.value)
  })
  stationSelect.addEventListener('change', () =>
    handlers.onStation(stationSelect.value),
  )

  let languageKey = ''
  function paintLanguage(lang: Lang): void {
    if (languageKey === lang) return
    languageKey = lang
    const t = text(lang)
    document.documentElement.lang = lang
    document.title = t('title')
    for (const node of labels)
      node.textContent = t(node.dataset.copy as CopyKey)
    for (const node of groups) {
      node.setAttribute('aria-label', t(node.dataset.label as CopyKey))
    }
    for (const node of directionNames) {
      node.textContent =
        DIRECTION_NAME[node.dataset.directionName as Direction][lang]
    }
  }

  let optionsKey = ''
  function paintOptions(lang: Lang, pins: readonly BoardCode[]): void {
    const key = `${lang}|${pins.join(',')}`
    if (optionsKey === key) return
    optionsKey = key
    const pickable = CROSSINGS.filter((crossing) => !crossing.suspended)
    pinSelects.forEach((select, index) => {
      select.replaceChildren(
        ...pickable.map((crossing) => {
          const alias =
            crossing.aliases.length === 0
              ? ''
              : ` (${crossing.aliases.join(', ')})`
          return el(
            'option',
            { attrs: { value: crossing.code } },
            bilingual(lang, crossing.nameEn, crossing.nameZh) + alias,
          )
        }),
      )
      select.value = pins[index] ?? ''
    })
  }

  let stationsKey = ''
  function paintStations(lang: Lang, chosen: string): void {
    const key = `${lang}|${chosen}`
    if (stationsKey === key) return
    stationsKey = key
    stationSelect.replaceChildren(
      ...HOME_STATIONS.map((station) =>
        el(
          'option',
          { attrs: { value: station.code } },
          bilingual(lang, station.nameEn, station.nameZh),
        ),
      ),
    )
    stationSelect.value = chosen
  }

  function paintTrains(model: Model, t: Text): void {
    const { settings, trains } = model
    const lang = settings.lang
    const rows = trainRows(settings)
    // No railway reaches a crossing on the board, so there is nothing this panel could say.
    trainPanel.hidden = rows.length === 0
    // On the way back the trains leave each crossing's own station, so the chosen one makes no difference.
    stationField.hidden = settings.direction !== 'to-shenzhen'
    paint(
      trainNote,
      `${JSON.stringify(trains)}|${lang}`,
      trains.status === 'notice'
        ? note('warn', t('trainNotice'), [t('mtrNotice'), trains.url])
        : null,
    )
    paint(
      trainBody,
      // The rows come from the settings, which the state of the feed says nothing about.
      `${JSON.stringify([rows, trains])}|${lang}`,
      ...trainNodes(rows, trains, lang, t),
    )
    paint(trainStatus, `${trains.status}|${lang}`, trainAnnouncement(trains, t))
    paintStations(lang, settings.station)
  }

  let cardsKey = ''
  let parts: readonly CardParts[] = []
  const fitWord = (region: Element): void =>
    fitStatus(region.firstElementChild as HTMLElement | null)
  // A card that changes width, by a turn of the phone or a resize, fits its word again. The hours region
  // stands in for the card's width: fitting the word changes the status region's own height, and a resize
  // notification must never resize what it watches.
  const refit = new ResizeObserver((entries) => {
    for (const { target } of entries) fitWord(target)
  })
  // WebKit can skip that notification for a resize. The word then kept the size of the card before it, and
  // on a narrower card it wrapped. The board is painted every second, so it looks at the width itself.
  let seenWidth = window.innerWidth
  function buildCards(codes: readonly BoardCode[]): void {
    refit.disconnect()
    // A region with `live` is announced by screen readers when its content changes.
    const region = (name: string, live = false): HTMLElement =>
      el('div', {
        className: `${name}-region`,
        attrs: live ? { 'aria-live': 'polite' } : {},
      })
    parts = codes.map((code) => {
      const titleId = `card-${code}`
      const title = el('h2', {
        className: 'card-title',
        attrs: { id: titleId },
      })
      const conflict = region('conflict')
      const status = region('status', true)
      const hours = region('hours', true)
      refit.observe(hours)
      const other = region('other', true)
      const warn = region('warn')
      const provider = el('p', { className: 'provider-note' })
      const checked = el('p', { className: 'card-checked' })
      const summary = el('summary')
      const detailBody = el('div', { className: 'detail-body' })
      const links = el('ul', { className: 'card-links' })
      const article = el(
        'article',
        { className: 'card', attrs: { 'aria-labelledby': titleId } },
        title,
        conflict,
        status,
        hours,
        other,
        warn,
        provider,
        checked,
        // Only the body of the details is ever repainted, so the summary keeps the keyboard focus.
        el('details', { className: 'card-details' }, summary, detailBody),
        links,
      )
      return {
        article,
        title,
        status,
        hours,
        other,
        conflict,
        warn,
        provider,
        checked,
        summary,
        details: detailBody,
        links,
      }
    })
    cardGrid.replaceChildren(...parts.map((part) => part.article))
  }

  function paintClock(reading: ReadingState, updating: boolean, t: Text): void {
    const checkedAt =
      reading.status === 'ok' ? reading.reading.checked_at : null
    const colon = () => el('span', { className: 'clock-colon' }, ':')
    const [hh, mm, ss] =
      checkedAt === null ? [] : clockText(checkedAt, true).split(':')
    clock.setAttribute('datetime', checkedAt ?? '')
    paint(
      clock,
      checkedAt ?? '',
      ...(checkedAt === null ? ['--:--:--'] : [hh, colon(), mm, colon(), ss]),
    )
    update.textContent = updating ? t('updating') : t('update')
    // The button stays enabled while it waits: a disabled button would drop keyboard focus.
    update.setAttribute('aria-busy', String(updating))
    banner.hidden = reading.status !== 'unavailable'
  }

  function paintCards(model: Model): void {
    const { settings, reading, now } = model
    const lang = settings.lang
    const cards = cardsFor(settings, reading, now)
    const nextKey = `${lang}|${cards.map((card) => card.crossing.code).join(',')}`
    if (cardsKey !== nextKey) {
      cardsKey = nextKey
      buildCards(cards.map((card) => card.crossing.code as BoardCode))
    }
    const checkedAt =
      reading.status === 'ok' ? reading.reading.checked_at : null
    for (const [index, card] of cards.entries()) {
      const part = parts[index]
      if (part !== undefined)
        paintCard(part, card, lang, checkedAt, settings.direction)
    }
    paintOptions(lang, settings.pins)
  }

  let stripKey = ''
  function paintStrip(model: Model, t: Text): void {
    const { settings, reading, now } = model
    const lang = settings.lang
    const items = stripFor(settings, reading, now)
    const key = ({ brief, conflict }: StripItem): string =>
      `${conflict}|${JSON.stringify(brief)}|${lang}`
    paint(
      stripTitle,
      `${lang}|${settings.direction}`,
      t('otherCrossings', {
        direction: DIRECTION_NAME[settings.direction][lang],
      }),
    )
    // A card warns when the provider's file was already old. The strip shows bands from the same file.
    const { rebuiltAt, stale } =
      reading.status === 'ok'
        ? {
            rebuiltAt: reading.reading.rebuilt_at,
            stale: rebuiltStale(
              reading.reading.rebuilt_at,
              reading.reading.checked_at,
            ),
          }
        : { rebuiltAt: null, stale: false }
    paint(
      stripNote,
      `${stale}|${lang}`,
      stale
        ? note(
            'warn',
            rebuiltAt === null
              ? t('rebuiltUnknown')
              : rebuildText(t, 'rebuiltStale', rebuiltAt),
          )
        : null,
    )
    const quiet = reading.status === 'loading'
    const set = `${lang}|${quiet}|${items.map(({ crossing }) => crossing.code).join(',')}`
    if (stripKey !== set) {
      stripKey = set
      // Each item is built with its content and becomes a polite region only once a reading has been
      // shown, so nothing is read out on load. After that, only an item whose own status changes is repainted.
      stripList.replaceChildren(
        ...items.map((item) =>
          el(
            'li',
            {
              className: 'strip-item',
              attrs: {
                'aria-live': !quiet && 'polite',
                'data-key': key(item),
              },
            },
            ...stripNode(item, lang, t),
          ),
        ),
      )
    }
    for (const [index, item] of items.entries()) {
      const region = stripList.children[index]
      if (region !== undefined)
        paint(region, key(item), ...stripNode(item, lang, t))
    }
  }

  function paintBus(model: Model, t: Text): void {
    const { settings, bus, stops, terminus } = model
    const lang = settings.lang
    const heading =
      terminus === null
        ? t('busHeadingPlain', { route: settings.busRoute })
        : t('busHeading', {
            route: settings.busRoute,
            place: bilingual(lang, terminus.nameEn, terminus.nameZh),
          })
    busHeading.textContent = heading
    // The stylesheet holds the list's space while it loads or shows, so the page below does not jump.
    busBody.dataset.state = bus.status
    // The rows of a loading list come from the stops, which the state of the feed says nothing about.
    paint(
      busBody,
      JSON.stringify([bus, stops, lang]),
      ...busNodes(bus, stops, lang),
    )
    paint(
      busStatus,
      `${bus.status}|${settings.busRoute}|${lang}`,
      busAnnouncement(bus, t),
    )
  }

  return (model: Model): void => {
    const { settings, reading, updating } = model
    const lang = settings.lang
    const t = text(lang)
    paintLanguage(lang)
    arrow.textContent = DIRECTION_LINE[settings.direction]
    words.textContent = DIRECTION_WORDS[settings.direction][lang]
    easyBoundary.setAttribute('href', LINKS.easyBoundary[settings.direction])
    for (const button of directionButtons) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.direction === settings.direction),
      )
    }
    for (const button of languageButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang))
    }
    paintClock(reading, updating, t)
    paintCards(model)
    paintStrip(model, t)
    // Do not overwrite the route while the traveller is typing it.
    if (
      document.activeElement !== routeInput &&
      routeInput.value !== settings.busRoute
    ) {
      routeInput.value = settings.busRoute
    }
    paintBus(model, t)
    paintTrains(model, t)
    // Last, after every write above: reading the width lays the page out.
    if (window.innerWidth !== seenWidth) {
      seenWidth = window.innerWidth
      for (const part of parts) fitWord(part.status)
    }
  }
}
