import { getReading, PROVIDER_LIMIT_MS, TryLater } from './cache.ts'

const BASE_HEADERS = { 'X-Content-Type-Options': 'nosniff' }
const JSON_HEADERS = {
  ...BASE_HEADERS,
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}
const READING_PATH = '/api/reading'

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname !== READING_PATH) {
      return new Response('Not found', { status: 404, headers: BASE_HEADERS })
    }
    if (request.method !== 'GET') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { ...BASE_HEADERS, Allow: 'GET' },
      })
    }

    try {
      // `fresh=1` is the Update control. It never asks the provider twice inside 10 seconds.
      const reading = await getReading(url.searchParams.get('fresh') === '1')
      return Response.json(
        { success: true, data: reading },
        { headers: JSON_HEADERS },
      )
    } catch (error) {
      const seconds =
        error instanceof TryLater
          ? error.retryAfterSeconds
          : PROVIDER_LIMIT_MS / 1000
      console.error('The queue feed could not be read.', error)
      return Response.json(
        { success: false, error: 'feed_unavailable' },
        {
          status: 503,
          headers: { ...JSON_HEADERS, 'Retry-After': String(seconds) },
        },
      )
    }
  },
} satisfies ExportedHandler<Env>
