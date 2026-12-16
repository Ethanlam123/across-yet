/**
 * The My bus section reads the KMB and Long Win arrival feed straight from the browser (PRD R13 to R15).
 * Nothing here estimates a time or says how full a bus is: the feed's own times are shown as they come.
 */
import { isRecord, isText } from '../shared/guards.ts'
import type { Direction } from '../shared/service-record.ts'

export const KMB_API = 'https://data.etabus.gov.hk/v1/transport/kmb/'
/** Provisional until a week of use confirms how often the feed updates (PRD R15). */
export const BUS_DATA_MAX_AGE_MS = 5 * 60_000
const MAX_TIMES_PER_STOP = 3
const SCHEDULED_REMARK = 'Scheduled Bus'
const SERVICE_TYPE = /^\d{1,3}$/
const STOP_ID = /^[0-9A-Fa-f]{16}$/

/** The feed's two directions: outbound and inbound. */
export type Bound = 'O' | 'I'

export interface Stop {
  readonly id: string
  readonly nameEn: string
  readonly nameZh: string
}

/** Everything the browser must remember about a chosen route, so later visits need one request. */
export interface ResolvedRoute {
  readonly route: string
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

/** Fetches one file of the feed. Injected in tests. */
export type Getter = (path: string) => Promise<unknown>

function isBound(value: unknown): value is Bound {
  return value === 'O' || value === 'I'
}

function isServiceType(value: unknown): value is string {
  return isText(value) && SERVICE_TYPE.test(value)
}

function isStopId(value: unknown): value is string {
  return isText(value) && STOP_ID.test(value)
}

function isStop(value: unknown): value is Stop {
  return (
    isRecord(value) &&
    isStopId(value.id) &&
    isText(value.nameEn) &&
    isText(value.nameZh)
  )
}

/** The list inside a feed reply. A reply without a list cannot be used. */
function listOf(reply: unknown): Record<string, unknown>[] {
  if (isRecord(reply) && Array.isArray(reply.data))
    return reply.data.filter(isRecord)
  throw new Error('The bus feed sent no list')
}

function itemOf(reply: unknown): Record<string, unknown> {
  if (isRecord(reply) && isRecord(reply.data)) return reply.data
  throw new Error('The bus feed sent no item')
}

/** The browser may keep a reply for five minutes while the feed updates every minute, so skip its cache. */
async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${KMB_API}${path}`, { cache: 'no-store' })
  if (!response.ok) throw new Error(`The bus feed answered ${response.status}`)
  return response.json()
}

function readVariant(item: Record<string, unknown>): RouteVariant | null {
  const { route, bound, service_type, dest_en, dest_tc } = item
  if (!isBound(bound)) return null
  if (!isText(route) || !isServiceType(service_type)) return null
  if (!isText(dest_en) || !isText(dest_tc)) return null
  return { route, bound, service_type, dest_en, dest_tc }
}

function readStop(item: Record<string, unknown>): Stop | null {
  const { stop, name_en, name_tc } = item
  return isStopId(stop) && isText(name_en) && isText(name_tc)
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
        portNames.includes(variant.dest_tc) ||
        portNames.includes(variant.dest_en),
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
  if (!isRecord(value) || !isText(value.route) || !isBound(value.towardsPort))
    return null
  const { serviceTypes, stops } = value
  if (!isRecord(serviceTypes) || !isRecord(stops)) return null

  const serviceType = (bound: Bound): string | null => {
    const type = serviceTypes[bound]
    return isServiceType(type) ? type : null
  }
  const stopsOf = (bound: Bound): Stop[] | null => {
    const list = stops[bound]
    return Array.isArray(list) && list.every(isStop) ? list : null
  }
  const outboundType = serviceType('O')
  const inboundType = serviceType('I')
  const outboundStops = stopsOf('O')
  const inboundStops = stopsOf('I')
  if (outboundType === null || inboundType === null) return null
  if (outboundStops === null || inboundStops === null) return null

  return {
    route: value.route,
    serviceTypes: { O: outboundType, I: inboundType },
    towardsPort: value.towardsPort,
    stops: { O: outboundStops, I: inboundStops },
  }
}

/**
 * Looks a typed route number up once: the route list gives its service types and port direction,
 * then each stop's name. Null when the feed does not list the route.
 */
export async function resolveRoute(
  route: string,
  portNames: readonly string[],
  get: Getter = getJson,
): Promise<ResolvedRoute | null> {
  const variants = listOf(await get('route/'))
    .map(readVariant)
    .filter(
      (variant): variant is RouteVariant =>
        variant !== null && variant.route === route,
    )
  const plan = routeFromList(variants, portNames)
  if (plan === null) return null

  const stopIds = async (bound: Bound): Promise<string[]> =>
    listOf(
      await get(
        `route-stop/${route}/${bound === 'O' ? 'outbound' : 'inbound'}/${plan.serviceTypes[bound]}`,
      ),
    )
      .map((item) => ({ seq: Number(item.seq), stop: item.stop }))
      .filter(
        (entry): entry is { seq: number; stop: string } =>
          Number.isInteger(entry.seq) && isStopId(entry.stop),
      )
      .sort((a, b) => a.seq - b.seq)
      .map(({ stop }) => stop)
  const [outbound, inbound] = await Promise.all([stopIds('O'), stopIds('I')])

  const names = new Map(
    await Promise.all(
      [...new Set([...outbound, ...inbound])].map(
        async (id): Promise<readonly [string, Stop]> => {
          const stop = readStop(itemOf(await get(`stop/${id}`)))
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

  return { route, ...plan, stops: { O: named(outbound), I: named(inbound) } }
}

/** The feed file that holds the arrival times of the route in the board's direction. */
export function etaPath(route: ResolvedRoute, direction: Direction): string {
  return `route-eta/${route.route}/${route.serviceTypes[boundFor(route, direction)]}`
}

/** Asks for the arrival reply of the route in the board's direction. The reply is not interpreted here. */
export async function fetchEtaReply(
  route: ResolvedRoute,
  direction: Direction,
  get: Getter = getJson,
): Promise<unknown> {
  return get(etaPath(route, direction))
}
