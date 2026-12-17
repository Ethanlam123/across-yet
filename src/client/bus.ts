/**
 * The My bus section reads the arrival feeds of KMB and Long Win, Citybus and New Lantao Bus straight from the
 * browser (PRD R13 to R15).
 * Nothing here estimates a time or says how full a bus is: the feed's own times are shown as they come.
 */
import { isDate, isRecord, isText } from '../shared/guards.ts'
import type { Direction } from '../shared/service-record.ts'
import { normaliseRoute } from './state.ts'

export const KMB_API = 'https://data.etabus.gov.hk/v1/transport/kmb/'
export const CTB_API = 'https://rt.data.gov.hk/v2/transport/citybus/'
export const NLB_API = 'https://rt.data.gov.hk/v2/transport/nlb/'
/** Provisional until a week of use confirms how often the feed updates (PRD R15). */
export const BUS_DATA_MAX_AGE_MS = 5 * 60_000
const MAX_TIMES_PER_STOP = 3
const SCHEDULED_REMARK = 'Scheduled Bus'
/** How long one file of a feed may take. A route of Citybus or New Lantao Bus waits for its slowest stop. */
const FILE_TIMEOUT_MS = 10_000
/** What tells the ways of one route number apart in a feed: KMB's service type, or New Lantao Bus's number for the way. */
const WAY_NUMBER = /^\d{1,6}$/

/** The feed's two directions: outbound and inbound. */
export type Bound = 'O' | 'I'

/** The companies whose feeds the section reads: KMB with Long Win, Citybus, and New Lantao Bus. */
export type Company = 'KMB' | 'CTB' | 'NLB'

/** The form of a stop's number at each company. A saved route may carry only its own company's. */
const STOP_IDS: Record<Company, RegExp> = {
  KMB: /^[0-9A-Fa-f]{16}$/,
  CTB: /^\d{6}$/,
  NLB: /^\d{1,6}$/,
}

export interface Stop {
  readonly id: string
  readonly nameEn: string
  readonly nameZh: string
}

/** Everything the browser must remember about a chosen route, so later visits need no lookup. */
export interface ResolvedRoute {
  readonly route: string
  readonly company: Company
  /**
   * What tells the ways of the route apart in its feed: KMB's service type, or the number New Lantao Bus gives
   * each way. Citybus has neither, so both read "1".
   */
  readonly serviceTypes: Readonly<Record<Bound, string>>
  /** The direction whose destination is a border crossing. */
  readonly towardsPort: Bound
  readonly stops: Readonly<Record<Bound, readonly Stop[]>>
}

export interface RouteVariant {
  readonly route: string
  readonly bound: Bound
  readonly service_type: string
  readonly dest_en: string
  readonly dest_tc: string
}

export interface EtaRecord {
  readonly dir: Bound
  readonly seq: string
  readonly eta: string | null
  readonly rmk_en: string
}

export interface BusTimes {
  readonly stop: Stop
  readonly times: readonly {
    readonly at: string
    readonly scheduled: boolean
  }[]
}

export type BusState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'times'
      readonly rows: readonly BusTimes[]
      readonly dataTime: string
    }
  | { readonly status: 'unavailable' }
  | { readonly status: 'not-in-feed'; readonly route: string }

/** Fetches one file of a feed, the KMB one unless another is named. Injected in tests. */
export type Getter = (path: string, api?: string) => Promise<unknown>

function isBound(value: unknown): value is Bound {
  return value === 'O' || value === 'I'
}

function isCompany(value: unknown): value is Company {
  return value === 'KMB' || value === 'CTB' || value === 'NLB'
}

function isWayNumber(value: unknown): value is string {
  return isText(value) && WAY_NUMBER.test(value)
}

function isStopId(value: unknown, company: Company): value is string {
  return isText(value) && STOP_IDS[company].test(value)
}

function isStop(value: unknown, company: Company): value is Stop {
  return (
    isRecord(value) &&
    isStopId(value.id, company) &&
    isText(value.nameEn) &&
    isText(value.nameZh)
  )
}

/** The list inside a feed reply, under `data` unless the feed names it otherwise. A reply without it cannot be used. */
function listOf(reply: unknown, key = 'data'): Record<string, unknown>[] {
  const list = isRecord(reply) ? reply[key] : undefined
  if (Array.isArray(list)) return list.filter(isRecord)
  throw new Error('The bus feed sent no list')
}

function itemOf(reply: unknown): Record<string, unknown> {
  if (isRecord(reply) && isRecord(reply.data)) return reply.data
  throw new Error('The bus feed sent no item')
}

/** The feed answered, but not with a file, as with 429. Asking again at once would get the same answer. */
class Refused extends Error {}

/**
 * Fetches one file of a feed. The browser may keep a reply for five minutes while the feed updates every minute,
 * so its cache is skipped. An answer lost on the way is asked for once more, because a route of Citybus or New
 * Lantao Bus needs many answers for one picture. A refusal is not asked for again.
 * A file that has not arrived after ten seconds counts as lost: one request that hangs would otherwise hold the
 * whole way on “Loading” until the next refresh.
 */
async function getJson(path: string, api = KMB_API): Promise<unknown> {
  const ask = async (): Promise<unknown> => {
    const response = await fetch(`${api}${path}`, {
      cache: 'no-store',
      // A browser without the timeout, such as Safari 15, waits as long as it did before.
      signal: AbortSignal.timeout?.(FILE_TIMEOUT_MS),
    })
    if (!response.ok)
      throw new Refused(`The bus feed answered ${response.status}`)
    return response.json()
  }
  return ask().catch((error: unknown): Promise<unknown> => {
    if (error instanceof Refused) throw error
    return ask()
  })
}

function readVariant(item: Record<string, unknown>): RouteVariant | null {
  const { route, bound, service_type, dest_en, dest_tc } = item
  if (!isBound(bound)) return null
  if (!isText(route) || !isWayNumber(service_type)) return null
  if (!isText(dest_en) || !isText(dest_tc)) return null
  return { route, bound, service_type, dest_en, dest_tc }
}

/** KMB and Citybus name a stop the same way in `stop/{id}`; New Lantao Bus writes its list the same way. */
function readStop(
  item: Record<string, unknown>,
  company: Company,
): Stop | null {
  const { stop, name_en, name_tc } = item
  return isStopId(stop, company) && isText(name_en) && isText(name_tc)
    ? { id: stop, nameEn: name_en, nameZh: name_tc }
    : null
}

function readEta(item: unknown): EtaRecord | null {
  if (!isRecord(item) || !isBound(item.dir) || !isText(item.rmk_en)) return null
  // The arrival feed numbers the stop itself. Route-stop lists, and older replies, write it as text.
  if (typeof item.seq !== 'number' && !isText(item.seq)) return null
  if (item.eta !== null && !isText(item.eta)) return null
  return {
    dir: item.dir,
    seq: String(item.seq),
    eta: item.eta,
    rmk_en: item.rmk_en,
  }
}

/** Whether a feed's destination is a port on the board. A feed may spell the name in lower case or add to it. */
function atPort(portNames: readonly string[], place: string): boolean {
  const name = place.toUpperCase()
  return portNames.some((port) => name.startsWith(port.toUpperCase()))
}

/** Which service types and directions a listed route has. Null when the route has no variants at all. */
export function routeFromList(
  variants: readonly RouteVariant[],
  portNames: readonly string[],
): Pick<ResolvedRoute, 'serviceTypes' | 'towardsPort'> | null {
  const inBound = (bound: Bound): RouteVariant[] =>
    variants.filter((variant) => variant.bound === bound)
  if (inBound('O').length === 0 && inBound('I').length === 0) return null

  const reachesPort = (bound: Bound): boolean =>
    inBound(bound).some(
      (variant) =>
        atPort(portNames, variant.dest_tc) ||
        atPort(portNames, variant.dest_en),
    )
  // A route that serves no port keeps the feed's outbound direction for the way there.
  const towardsPort: Bound = reachesPort('O')
    ? 'O'
    : reachesPort('I')
      ? 'I'
      : 'O'
  const lowest = (bound: Bound): string =>
    [...inBound(bound).map((variant) => variant.service_type)].sort(
      (a, b) => Number(a) - Number(b),
    )[0] ?? '1'

  return { serviceTypes: { O: lowest('O'), I: lowest('I') }, towardsPort }
}

/** The other way round of a route. */
export function otherBound(bound: Bound): Bound {
  return bound === 'O' ? 'I' : 'O'
}

/** Which way of the route the board's direction refers to. */
export function boundFor(route: ResolvedRoute, direction: Direction): Bound {
  return direction === 'to-shenzhen'
    ? route.towardsPort
    : otherBound(route.towardsPort)
}

/**
 * The next buses at each stop, in stop order, with at most three future times each.
 * A time already past is left out. "Scheduled Bus" marks a timetable time rather than a live bus.
 */
export function timesPerStop(
  stops: readonly Stop[],
  records: readonly unknown[],
  bound: Bound,
  now: number,
): readonly BusTimes[] {
  const readable = records.map(readEta)
  return stops.map((stop, index) => {
    const times = readable
      .filter(
        (record): record is EtaRecord =>
          record !== null &&
          record.dir === bound &&
          Number(record.seq) === index + 1 &&
          record.eta !== null &&
          Date.parse(record.eta) > now,
      )
      .map((record) => ({
        at: record.eta as string,
        scheduled: record.rmk_en === SCHEDULED_REMARK,
      }))
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(0, MAX_TIMES_PER_STOP)
    return { stop, times }
  })
}

/**
 * Turns one arrival reply into what the section shows.
 * A reply whose data time is missing or older than five minutes shows nothing: it would be out of date.
 */
export function busState(
  reply: unknown,
  stops: readonly Stop[],
  bound: Bound,
  now: number,
): BusState {
  if (!isRecord(reply) || !isText(reply.generated_timestamp)) {
    return { status: 'unavailable' }
  }
  const generatedAt = Date.parse(reply.generated_timestamp)
  if (Number.isNaN(generatedAt) || now - generatedAt > BUS_DATA_MAX_AGE_MS) {
    return { status: 'unavailable' }
  }
  return {
    status: 'times',
    rows: timesPerStop(
      stops,
      Array.isArray(reply.data) ? reply.data : [],
      bound,
      now,
    ),
    dataTime: reply.generated_timestamp,
  }
}

/** Accepts a saved route only when every part of it is readable, since saved data can be damaged or edited. */
export function parseResolved(value: unknown): ResolvedRoute | null {
  // The number goes into a feed's address, so it must be in the form the board writes it in.
  if (
    !isRecord(value) ||
    normaliseRoute(value.route) !== value.route ||
    !isBound(value.towardsPort)
  )
    return null
  // A save from before Citybus routes were read names no company. It is a KMB one.
  const company = value.company === undefined ? 'KMB' : value.company
  if (!isCompany(company)) return null
  const { serviceTypes, stops } = value
  if (!isRecord(serviceTypes) || !isRecord(stops)) return null

  const serviceType = (bound: Bound): string | null => {
    const type = serviceTypes[bound]
    return isWayNumber(type) ? type : null
  }
  const stopsOf = (bound: Bound): Stop[] | null => {
    const list = stops[bound]
    return Array.isArray(list) &&
      list.every((item): item is Stop => isStop(item, company))
      ? list
      : null
  }
  const outboundType = serviceType('O')
  const inboundType = serviceType('I')
  const outboundStops = stopsOf('O')
  const inboundStops = stopsOf('I')
  if (outboundType === null || inboundType === null) return null
  if (outboundStops === null || inboundStops === null) return null

  return {
    route: value.route,
    company,
    serviceTypes: { O: outboundType, I: inboundType },
    towardsPort: value.towardsPort,
    stops: { O: outboundStops, I: inboundStops },
  }
}

/** A route as one feed lists it, before the steps the feeds share are taken. */
interface Found {
  readonly company: Company
  readonly api: string
  readonly variants: readonly RouteVariant[]
}

/** What a feed's route list tells about a route before its stops are read. */
type Plan = Pick<ResolvedRoute, 'serviceTypes' | 'towardsPort'>

/**
 * Citybus lists a route once, from its origin to its destination, and has no service types.
 * Read as the two directions the KMB feed lists, so that one rule tells which of them is towards the port.
 * Null when Citybus does not list the route, which it says with an empty record.
 * A record that says anything else but cannot be read is a failed answer, not a missing route.
 */
async function atCitybus(route: string, get: Getter): Promise<Found | null> {
  const data = itemOf(await get(`route/CTB/${route}`, CTB_API))
  if (Object.keys(data).length === 0) return null
  const { orig_tc, orig_en, dest_tc, dest_en } = data
  if (
    !isText(orig_tc) ||
    !isText(orig_en) ||
    !isText(dest_tc) ||
    !isText(dest_en)
  )
    throw new Error('The bus feed sent a route record it cannot read')
  return {
    company: 'CTB',
    api: CTB_API,
    variants: [
      { route, bound: 'O', service_type: '1', dest_tc, dest_en },
      {
        route,
        bound: 'I',
        service_type: '1',
        dest_tc: orig_tc,
        dest_en: orig_en,
      },
    ],
  }
}

/**
 * One way of a New Lantao Bus route as its route list writes it: a route of its own, named “origin > destination”.
 * Null when it cannot be read.
 */
function readNlbWay(
  route: string,
  way: Record<string, unknown>,
  bound: Bound,
): RouteVariant | null {
  const { routeId, routeName_c, routeName_e } = way
  if (
    !isWayNumber(String(routeId)) ||
    !isText(routeName_c) ||
    !isText(routeName_e)
  )
    return null
  const destination = (name: string): string => name.split('>')[1]?.trim() ?? ''
  return {
    route,
    bound,
    service_type: String(routeId),
    dest_tc: destination(routeName_c),
    dest_en: destination(routeName_e),
  }
}

/**
 * New Lantao Bus lists each way of a route as a route of its own, with a number of its own.
 * The ways take the two directions in the order listed, so that the rule for KMB routes tells which of them
 * is towards the port. Null when it lists the route not, which it says with an empty list.
 */
async function atNlb(route: string, get: Getter): Promise<Found | null> {
  const ways = listOf(await get('route.php?action=list', NLB_API), 'routes')
    .filter((way) => way.routeNo === route)
    .map((way, index) => readNlbWay(route, way, index === 0 ? 'O' : 'I'))
  if (ways.length === 0) return null
  if (ways.some((way) => way === null))
    throw new Error('The bus feed sent a route it cannot read')
  return {
    company: 'NLB',
    api: NLB_API,
    variants: ways as readonly RouteVariant[],
  }
}

/**
 * Each way's stops as the KMB and Citybus feeds list them, by their numbers, with the name each feed keeps
 * for a stop in a file of its own.
 */
async function numberedStops(
  found: Found,
  route: string,
  plan: Plan,
  get: Getter,
): Promise<Record<Bound, Stop[]>> {
  const stopIds = async (bound: Bound): Promise<string[]> => {
    const way = bound === 'O' ? 'outbound' : 'inbound'
    // KMB keeps one stop list per service type, Citybus one per route.
    const list =
      found.company === 'KMB'
        ? `route-stop/${route}/${way}/${plan.serviceTypes[bound]}`
        : `route-stop/CTB/${route}/${way}`
    return listOf(await get(list, found.api))
      .map((item) => ({ seq: Number(item.seq), stop: item.stop }))
      .filter(
        (entry): entry is { seq: number; stop: string } =>
          Number.isInteger(entry.seq) && isStopId(entry.stop, found.company),
      )
      .sort((a, b) => a.seq - b.seq)
      .map(({ stop }) => stop)
  }
  const [outbound, inbound] = await Promise.all([stopIds('O'), stopIds('I')])

  const names = new Map(
    await Promise.all(
      [...new Set([...outbound, ...inbound])].map(
        async (id): Promise<readonly [string, Stop]> => {
          const stop = readStop(
            itemOf(await get(`stop/${id}`, found.api)),
            found.company,
          )
          if (stop === null)
            throw new Error(`The bus feed sent no name for stop ${id}`)
          return [id, stop] as const
        },
      ),
    ),
  )
  const named = (ids: readonly string[]): Stop[] =>
    ids.flatMap((id) => {
      const stop = names.get(id)
      return stop === undefined ? [] : [stop]
    })
  return { O: named(outbound), I: named(inbound) }
}

/** Each way's stops as New Lantao Bus lists them. The names come in the same file, so no stop is asked for alone. */
async function nlbStops(
  found: Found,
  plan: Plan,
  get: Getter,
): Promise<Record<Bound, Stop[]>> {
  const read = async (bound: Bound): Promise<Stop[]> => {
    // The plan chose one number for the way, where the feed lists several, and the times are asked for by it.
    // A route of one way, such as a circular one, has no stops on the other.
    const way = found.variants.find(
      (variant) =>
        variant.bound === bound &&
        variant.service_type === plan.serviceTypes[bound],
    )
    if (way === undefined) return []
    const stops = listOf(
      await get(`stop.php?action=list&routeId=${way.service_type}`, NLB_API),
      'stops',
    ).map((item) =>
      readStop(
        {
          stop: String(item.stopId),
          name_en: item.stopName_e,
          name_tc: item.stopName_c,
        },
        'NLB',
      ),
    )
    const readable = stops.filter((stop): stop is Stop => stop !== null)
    // A stop left out could be the last one, and the heading would then name the wrong end of the way.
    if (readable.length !== stops.length)
      throw new Error('The bus feed sent a stop it cannot read')
    return readable
  }
  const [outbound, inbound] = await Promise.all([read('O'), read('I')])
  return { O: outbound, I: inbound }
}

/**
 * Looks a typed route number up once: in the KMB and Long Win feed first, then at Citybus, then at New Lantao Bus.
 * The feed's route list tells the ways of the route apart and gives each port direction, then come the stops.
 * Null when none of the feeds lists the route.
 */
export async function resolveRoute(
  route: string,
  portNames: readonly string[],
  get: Getter = getJson,
): Promise<ResolvedRoute | null> {
  const listed = listOf(await get('route/'))
    .map(readVariant)
    .filter(
      (variant): variant is RouteVariant =>
        variant !== null && variant.route === route,
    )
  let found: Found | null
  if (listed.length > 0) {
    found = { company: 'KMB', api: KMB_API, variants: listed }
  } else {
    found = (await atCitybus(route, get)) ?? (await atNlb(route, get))
  }
  if (found === null) return null
  const plan = routeFromList(found.variants, portNames)
  if (plan === null) return null

  const stops =
    found.company === 'NLB'
      ? await nlbStops(found, plan, get)
      : await numberedStops(found, route, plan, get)
  // The way to the port is the list that ends there, because that is the list the board shows. A feed's
  // route record can disagree with its own lists: on 17 December 2026 Citybus's for B3M called the loop
  // that ends back at Shenzhen Bay Port the way out of the port.
  const endsAtPort = (bound: Bound): boolean => {
    const end = stops[bound].at(-1)
    return (
      end !== undefined &&
      (atPort(portNames, end.nameEn) || atPort(portNames, end.nameZh))
    )
  }

  return {
    route,
    company: found.company,
    serviceTypes: plan.serviceTypes,
    towardsPort: endsAtPort('O')
      ? 'O'
      : endsAtPort('I')
        ? 'I'
        : plan.towardsPort,
    stops,
  }
}

/** A moment as the feeds write theirs: Hong Kong time, which has no summer time, with its zone. */
function hongKongTime(moment: Date): string {
  return `${new Date(moment.getTime() + 8 * 60 * 60_000).toISOString().slice(0, 19)}+08:00`
}

/** The KMB feed file that holds the arrival times of the route in the board's direction. */
export function etaPath(route: ResolvedRoute, direction: Direction): string {
  return `route-eta/${route.route}/${route.serviceTypes[boundFor(route, direction)]}`
}

/**
 * Asks for the arrival times of the route in the board's direction, as one reply that `busState` reads.
 * The KMB feed answers a whole route at once. Citybus and New Lantao Bus answer one stop at a time.
 */
export async function fetchEtaReply(
  route: ResolvedRoute,
  direction: Direction,
  get: Getter = getJson,
): Promise<unknown> {
  if (route.company === 'KMB') return get(etaPath(route, direction))
  const bound = boundFor(route, direction)
  const stops = route.stops[bound]
  if (route.company === 'NLB') return nlbTimes(route, bound, stops, get)
  return citybusTimes(route, stops, get)
}

/**
 * Asks a feed that answers one stop at a time for every stop of the way, each once, even where a loop lists it
 * twice. Each answer is stamped with the moment it came.
 */
async function askEachStop(
  stops: readonly Stop[],
  file: (id: string) => string,
  api: string,
  get: Getter,
): Promise<{ ids: string[]; answers: { reply: unknown; at: Date }[] }> {
  const ids = [...new Set(stops.map(({ id }) => id))]
  const answers = await Promise.all(
    ids.map(async (id) => ({
      reply: await get(file(id), api),
      at: new Date(),
    })),
  )
  return { ids, answers }
}

/**
 * Citybus answers each stop with its own data time. The oldest stands for all of them, and one that is
 * missing or not a date leaves the time empty, which shows nothing.
 * Each row is numbered by the stop it was asked for, because a trip that skips stops numbers the same stop
 * differently: B13's rapid trips reach 皇崗口岸 as stop 32, not 42. A loop lists one stop twice and numbers
 * each passing apart, so a row keeps its own number where that very stop stands.
 */
async function citybusTimes(
  route: ResolvedRoute,
  stops: readonly Stop[],
  get: Getter,
): Promise<unknown> {
  const { ids, answers } = await askEachStop(
    stops,
    (id) => `eta/CTB/${id}/${route.route}`,
    CTB_API,
    get,
  )
  const stamps = answers.map(({ reply }) =>
    isRecord(reply) && isDate(reply.generated_timestamp)
      ? reply.generated_timestamp
      : '',
  )
  return {
    generated_timestamp: stamps.sort()[0] ?? '',
    data: ids.flatMap((id, index) =>
      listOf(answers[index]?.reply).map((item) =>
        stops[Number(item.seq) - 1]?.id === id
          ? item
          : { ...item, seq: stops.findIndex(({ id: at }) => at === id) + 1 },
      ),
    ),
  }
}

/**
 * New Lantao Bus gives each arrival its own data time, so the oldest of the way stands for all. An answer
 * with nothing in it gives none, as when no bus is due for an hour, so the moment that answer came stands for it.
 * An answer is failed when its list is missing, when its arrivals come without a time that can be read, or
 * without a moment that can be read: none of them can be shown as current.
 * Its times are Hong Kong time without a zone. A departure that has not left the first stop is still the
 * timetable's, so it is marked like "Scheduled Bus".
 */
async function nlbTimes(
  route: ResolvedRoute,
  bound: Bound,
  stops: readonly Stop[],
  get: Getter,
): Promise<unknown> {
  const way = route.serviceTypes[bound]
  const { ids, answers } = await askEachStop(
    stops,
    (id) =>
      `stop.php?action=estimatedArrivals&routeId=${way}&stopId=${id}&language=en`,
    NLB_API,
    get,
  )
  const clock = (value: unknown): string =>
    isText(value) ? `${value.replace(' ', 'T')}+08:00` : ''
  const arrivals = answers.map(({ reply }) =>
    listOf(reply, 'estimatedArrivals'),
  )
  const stamps = answers.flatMap(({ at }, index) => {
    const rows = arrivals[index] ?? []
    // Nothing in the list: the feed has no departure to give, and no time either.
    if (rows.length === 0) return [hongKongTime(at)]
    const made = rows
      .map((arrival) => clock(arrival.generateTime))
      .filter(isDate)
    const dated = rows.filter((arrival) =>
      isDate(clock(arrival.estimatedArrivalTime)),
    )
    return made.length > 0 && dated.length > 0 ? made : ['']
  })
  return {
    generated_timestamp: stamps.sort()[0] ?? '',
    // The feed cannot tell the passings of a stop that a loop lists twice apart, so both get its times.
    data: stops.flatMap(({ id }, place) => {
      const index = ids.indexOf(id)
      return (arrivals[index] ?? []).map((arrival) => ({
        dir: bound,
        seq: place + 1,
        eta: clock(arrival.estimatedArrivalTime),
        rmk_en: arrival.departed === 0 ? SCHEDULED_REMARK : '',
      }))
    }),
  }
}
