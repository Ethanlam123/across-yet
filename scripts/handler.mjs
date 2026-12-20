/* global URL */
// The reading route's handler, ready for Node: the local server serves it and the sampler asks it.
import { Buffer } from 'node:buffer'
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

/** The route `GET /api/reading`, in the `{ fetch(request) }` shape Vercel calls. */
export const handler = (
  await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
  )
).default
