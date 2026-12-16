/** Checks on values that come from outside the code: a feed, a link, or browser storage. */

/** True for a plain object, which is all JSON.parse and JSON replies ever produce. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

export function isText(value: unknown): value is string {
  return typeof value === 'string'
}

export function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

/** True for text that names a date, such as an ISO timestamp. */
export function isDate(value: unknown): value is string {
  return isText(value) && !Number.isNaN(Date.parse(value))
}
