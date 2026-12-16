import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const FEED_URL =
  'https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json'
const LAST_MODIFIED = 'Wed, 16 Dec 2026 03:10:31 GMT'
const NOW = Date.parse('2026-12-16T10:16:00Z')
const LWS_NORMAL = { arrQueue: 0, depQueue: 0 }
const LWS_BUSY = { arrQueue: 0, depQueue: 1 }
const SBC_BUSY = { arrQueue: 1, depQueue: 2 }
const UNAVAILABLE = { success: false, error: 'feed_unavailable' }

interface Reading {
  readonly checked_at: string
  readonly source_at: null
  readonly rebuilt_at: string | null
  readonly crossings: Record<
    string,
    { arrQueue: number; depQueue: number } | null
  >
}
interface Body {
  readonly success: boolean
  readonly data?: Reading
  readonly error?: string
}
interface Answer {
  readonly status: number
  readonly headers: Headers
  readonly body: Body
}
type Worker = { fetch(request: Request): Promise<Response> }

let provider: ReturnType<typeof vi.fn<typeof fetch>>
let worker: Worker

function feed(body: string, lastModified = LAST_MODIFIED): Response {
  return new Response(body, {
    headers: {
      'content-type': 'application/json',
      'last-modified': lastModified,
    },
  })
}

function readingOf({ body }: Answer): Reading {
  if (body.data === undefined)
    throw new Error('The response carries no reading')
  return body.data
}

async function get(path = '/api/reading'): Promise<Answer> {
  const response = await worker.fetch(
    new Request(`https://board.example${path}`),
  )
  return {
    status: response.status,
    headers: response.headers,
    body: (await response.json()) as Body,
  }
}

function advance(ms: number): void {
  vi.setSystemTime(Date.now() + ms)
}

function silenceErrors(): void {
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

beforeEach(async () => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.resetModules()
  provider = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', provider)
  worker = (await import('./index.ts')).default
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('GET /api/reading', () => {
  it('returns the reading in a success envelope with the check time and the rebuild time', async () => {
    provider.mockResolvedValue(
      feed(
        '{"LWS":{"arrQueue":0,"depQueue":0},"SBC":{"arrQueue":1,"depQueue":2}}',
      ),
    )

    const { status, headers, body } = await get()

    expect(status).toBe(200)
    expect(headers.get('cache-control')).toBe('no-store')
    expect(body).toEqual({
      success: true,
      data: {
        checked_at: '2026-12-16T10:16:00.000Z',
        source_at: null,
        rebuilt_at: '2026-12-16T03:10:31.000Z',
        crossings: { LWS: LWS_NORMAL, SBC: SBC_BUSY },
      },
    })
  })

  it('reports no rebuild time when the provider sends none', async () => {
    provider.mockResolvedValue(feed('{}', ''))

    expect(readingOf(await get()).rebuilt_at).toBeNull()
  })

  it('asks the provider for the resident feed with a timeout', async () => {
    provider.mockResolvedValue(feed('{}'))
    await get()

    const [url, init] = provider.mock.calls[0] ?? []
    expect(url).toBe(FEED_URL)
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('answers 404 outside the reading path', async () => {
    const response = await worker.fetch(new Request('https://board.example/'))

    expect(response.status).toBe(404)
  })

  it('tells browsers not to sniff the type of any of its replies', async () => {
    silenceErrors()
    provider.mockResolvedValue(feed('{}'))
    provider.mockRejectedValueOnce(new Error('Connection reset'))

    const missing = await worker.fetch(new Request('https://board.example/'))
    const failed = await get()
    const wrongMethod = await worker.fetch(
      new Request('https://board.example/api/reading', { method: 'POST' }),
    )
    advance(10_000)
    const reading = await get()

    expect([
      missing.status,
      failed.status,
      wrongMethod.status,
      reading.status,
    ]).toEqual([404, 503, 405, 200])
    for (const response of [missing, failed, wrongMethod, reading]) {
      expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    }
  })

  it('shares one provider fetch between requests inside 60 seconds', async () => {
    provider.mockResolvedValue(feed('{}'))

    await Promise.all([get(), get()])
    advance(5_000)
    expect((await get()).status).toBe(200)

    expect(provider).toHaveBeenCalledTimes(1)
  })

  it('fetches again once 60 seconds have passed', async () => {
    provider.mockResolvedValue(feed('{}'))
    await get()

    advance(60_000)
    await get()

    expect(provider).toHaveBeenCalledTimes(2)
  })

  it('returns null for a crossing whose code is not an integer', async () => {
    provider.mockResolvedValue(
      feed(
        '{"LWS":{"arrQueue":"0","depQueue":0},"SBC":{"arrQueue":1,"depQueue":2}}',
      ),
    )

    expect(readingOf(await get()).crossings).toEqual({
      LWS: null,
      SBC: SBC_BUSY,
    })
  })

  it('logs an unexpected key once per provider fetch and leaves it out of the reading', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    provider.mockResolvedValue(
      feed(
        '{"LWS":{"arrQueue":0,"depQueue":0},"XYZ":{"arrQueue":0,"depQueue":0}}',
      ),
    )

    const first = await get()
    advance(5_000)
    await get()

    expect(readingOf(first).crossings).toEqual({ LWS: LWS_NORMAL })
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Unexpected keys in the queue feed: XYZ',
    )
  })

  it.each([
    [
      'an HTML page',
      () => Promise.resolve(feed('<html><body>Maintenance</body></html>')),
    ],
    ['invalid JSON', () => Promise.resolve(feed('{"LWS":'))],
    [
      'a body with duplicate keys',
      () => Promise.resolve(feed('{"LWS":{"depQueue":0,"depQueue":1}}')),
    ],
    [
      'an error status',
      () =>
        Promise.resolve(
          Response.json({ message: 'Service Unavailable' }, { status: 503 }),
        ),
    ],
    [
      'a timeout',
      () =>
        Promise.reject(
          new DOMException(
            'The operation was aborted due to timeout',
            'TimeoutError',
          ),
        ),
    ],
  ])('returns 503 for %s', async (_name, answer) => {
    silenceErrors()
    provider.mockImplementationOnce(answer)

    const { status, headers, body } = await get()

    expect(status).toBe(503)
    expect(headers.get('retry-after')).toBe('10')
    expect(body).toEqual(UNAVAILABLE)
  })

  it('never returns an earlier reading after the provider fails', async () => {
    silenceErrors()
    provider.mockResolvedValueOnce(feed('{"LWS":{"arrQueue":0,"depQueue":0}}'))
    expect(readingOf(await get()).crossings).toEqual({ LWS: LWS_NORMAL })

    advance(60_000)
    provider.mockRejectedValueOnce(new Error('Connection reset'))
    expect((await get()).body).toEqual(UNAVAILABLE)

    advance(5_000)
    expect((await get()).body).toEqual(UNAVAILABLE)
    expect(provider).toHaveBeenCalledTimes(2)
  })

  it('tries the provider again 10 seconds after a failure', async () => {
    silenceErrors()
    provider.mockRejectedValueOnce(new Error('Connection reset'))
    provider.mockResolvedValueOnce(feed('{"LWS":{"arrQueue":0,"depQueue":0}}'))

    expect((await get()).status).toBe(503)
    advance(10_000)

    expect(readingOf(await get()).crossings).toEqual({ LWS: LWS_NORMAL })
    expect(provider).toHaveBeenCalledTimes(2)
  })
})

describe('the Update control', () => {
  it('fetches at once, then makes no provider request for another 10 seconds', async () => {
    advance(-12_000)
    provider.mockResolvedValueOnce(feed('{"LWS":{"arrQueue":0,"depQueue":0}}'))
    await get()

    advance(12_000)
    await get()
    expect(provider).toHaveBeenCalledTimes(1)

    advance(5_000)
    provider.mockResolvedValueOnce(feed('{"LWS":{"arrQueue":0,"depQueue":1}}'))
    const firstPress = await get('/api/reading?fresh=1')
    expect(provider).toHaveBeenCalledTimes(2)
    expect(readingOf(firstPress)).toMatchObject({
      checked_at: '2026-12-16T10:16:05.000Z',
      crossings: { LWS: LWS_BUSY },
    })

    advance(3_000)
    const secondPress = await get('/api/reading?fresh=1')
    expect(provider).toHaveBeenCalledTimes(2)
    expect(readingOf(secondPress)).toEqual(readingOf(firstPress))
  })
})
