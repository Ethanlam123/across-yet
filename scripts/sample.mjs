/* global Request, process */
// Takes one sample of the queue feed for the PRD's evidence (PRD D30) and prints it as one line of JSON.
// It asks the board's own route, so a sample is exactly what a page would have received at that moment.
import { handler } from './handler.mjs'

const answer = await handler.fetch(new Request('http://localhost/api/reading'))
// A success carries the reading under `data`. A failure carries its code at the top level.
const body = await answer.json()
const sample = answer.ok
  ? { ok: true, ...body.data }
  : // A feed that could not be read is a finding too, so it is recorded like any other sample.
    { ok: false, at: new Date().toISOString(), error: body.error }
process.stdout.write(`${JSON.stringify(sample)}\n`)
