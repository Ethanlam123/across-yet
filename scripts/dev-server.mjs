/* global Buffer, Request, URL, console */
// A local stand-in for Vercel that needs no login: the static page and the reading route.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

// The handler's imports end in `.js` although the files are `.ts`, so Node cannot load them as they are. Bundle them in memory.
const { outputFiles } = await build({
  entryPoints: [
    fileURLToPath(new URL('../src/worker/index.ts', import.meta.url)),
  ],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const { default: handler } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
)

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url))
const PORT = 8787
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
}
// The wildcard rule of vercel.json, so the page runs under its Content-Security-Policy here too.
const SECURITY = Object.fromEntries(
  JSON.parse(
    await readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
  ).headers[0].headers.map(({ key, value }) => [key, value]),
)

/** Returns the static file for a path, or null when there is none. A path may not leave public/. */
async function staticFile(pathname) {
  const target = resolve(PUBLIC, '.' + decodeURIComponent(pathname))
  if (!target.startsWith(PUBLIC)) return null
  return readFile(target).catch((error) => {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') return null
    throw error
  })
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://localhost:${PORT}`)
    if (url.pathname === '/api/reading') {
      const answer = await handler.fetch(
        new Request(url, { method: request.method }),
      )
      response.writeHead(answer.status, {
        ...SECURITY,
        ...Object.fromEntries(answer.headers),
      })
      response.end(Buffer.from(await answer.arrayBuffer()))
      return
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname
    const content = await staticFile(path)
    if (content === null) {
      response.writeHead(404, { 'Content-Type': 'text/plain' })
      response.end('Not found')
      return
    }
    response.writeHead(200, {
      ...SECURITY,
      'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    })
    response.end(content)
  } catch (error) {
    console.error('The local server could not answer.', error)
    response.writeHead(500, { 'Content-Type': 'text/plain' })
    response.end('Server error')
  }
}).listen(PORT, 'localhost')
