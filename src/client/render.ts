import type { Band } from '../shared/queue.ts'
import type { HoursStatus } from '../shared/hours.ts'
import { formatMinute, hkClock } from '../shared/time.ts'
import {
  CROSSINGS,
  LINKS,
  type BoardCode,
  type Direction,
  type Lang,
} from '../shared/service-record.ts'
import { cardsFor, type Card, type ReadingState } from './board.ts'
import type { BusState, Stop } from './bus.ts'
import type { Model } from './controller.ts'
import { el, icon, paint } from './dom.ts'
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
}

/** One crossing card, split into regions so each is repainted only when its own content changes. */
interface CardParts {
  readonly article: HTMLElement
  readonly title: HTMLElement
  readonly status: HTMLElement
  readonly hours: HTMLElement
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

/** The status cell: a word in both languages and a shape, on the colour of its band. */
function statusNode(band: Band, lang: Lang): Node {
  const [first, second] =
    lang === 'en' ? (['en', 'zh-HK'] as const) : (['zh-HK', 'en'] as const)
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
  paint(part.status, `${band}|${lang}`, statusNode(band, lang))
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
  paint(
    part.title,
    lang,
    el('span', { attrs: { lang: 'en' }, text: crossing.nameEn }),
    ' ',
    el('span', { attrs: { lang: 'zh-HK' }, text: crossing.nameZh }),
  )
  paint(part.provider, lang, text(lang)('providerNote'))
  paintStatus(part, card, lang)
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

function stopNode(
  stop: Stop,
  times: readonly { readonly at: string; readonly scheduled: boolean }[],
  lang: Lang,
): Node {
  const t = text(lang)
  const etas: Node[] =
    times.length === 0
      ? [el('li', { className: 'eta eta-empty', text: t('noBusDue') })]
      : times.map(({ at, scheduled }) =>
          el(
            'li',
            { className: 'eta' },
            el('time', { attrs: { datetime: at }, text: clockText(at) }),
            scheduled ? scheduledMark(lang) : null,
          ),
        )
  return el(
    'li',
    { className: 'stop' },
    el('p', {
      className: 'stop-name',
      text: bilingual(lang, stop.nameEn, stop.nameZh),
    }),
    el(
      'ol',
      { className: 'etas', attrs: { 'aria-label': t('nextBuses') } },
      ...etas,
    ),
  )
}

function busNodes(state: BusState, lang: Lang): readonly Node[] {
  const t = text(lang)
  if (state.status === 'not-in-feed') {
    return [
      el('p', {
        className: 'note',
        text: t('notInFeed', { route: state.route }),
      }),
    ]
  }
  if (state.status === 'loading' || state.status === 'unavailable') {
    const key = state.status === 'loading' ? 'loading' : 'busUnavailable'
    return [el('p', { className: 'note', text: t(key) })]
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
  const busHeading = one<HTMLElement>('#bus-heading')
  const busBody = one<HTMLElement>('#bus-body')
  const busStatus = one<HTMLElement>('#bus-status')
  const routeInput = one<HTMLInputElement>('#route')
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
  for (const [index, select] of pinSelects.entries()) {
    select.addEventListener('change', () =>
      handlers.onPin(index === 0 ? 0 : 1, select.value as BoardCode),
    )
  }
  update.addEventListener('click', () => handlers.onUpdate())
  one<HTMLButtonElement>('#clear').addEventListener('click', () =>
    handlers.onClear(),
  )
  one<HTMLFormElement>('#route-form').addEventListener('submit', (event) => {
    event.preventDefault()
    handlers.onRoute(routeInput.value)
  })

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

  let cardsKey = ''
  let parts: readonly CardParts[] = []
  function buildCards(codes: readonly BoardCode[]): void {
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

  function paintBus(model: Model, t: Text): void {
    const { settings, bus, terminus } = model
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
    paint(busBody, JSON.stringify([bus, lang]), ...busNodes(bus, lang))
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
    // Do not overwrite the route while the traveller is typing it.
    if (
      document.activeElement !== routeInput &&
      routeInput.value !== settings.busRoute
    ) {
      routeInput.value = settings.busRoute
    }
    paintBus(model, t)
  }
}
