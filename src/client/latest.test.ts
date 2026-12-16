import { describe, expect, it, vi } from 'vitest'
import { createLatest } from './latest.ts'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

describe('latest task wins', () => {
  it('delivers the result of the only task', async () => {
    const apply = vi.fn()
    const failed = vi.fn()
    const latest = createLatest<number>()

    await latest.run(async () => 1, apply, failed)

    expect(apply).toHaveBeenCalledExactlyOnceWith(1)
    expect(failed).not.toHaveBeenCalled()
  })

  it('drops the result of an older task that finishes after a newer one', async () => {
    const apply = vi.fn()
    const failed = vi.fn()
    const latest = createLatest<string>()
    const first = deferred<string>()
    const second = deferred<string>()

    const firstRun = latest.run(() => first.promise, apply, failed)
    const secondRun = latest.run(() => second.promise, apply, failed)
    second.resolve('newest')
    await secondRun
    first.resolve('oldest')
    await firstRun

    expect(apply).toHaveBeenCalledExactlyOnceWith('newest')
    expect(failed).not.toHaveBeenCalled()
  })

  it('still drops an older result when the newest task fails', async () => {
    const apply = vi.fn()
    const failed = vi.fn()
    const latest = createLatest<number>()
    const first = deferred<number>()

    const firstRun = latest.run(() => first.promise, apply, failed)
    await latest.run(
      async () => {
        throw new Error('offline')
      },
      apply,
      failed,
    )
    first.resolve(1)
    await firstRun

    expect(apply).not.toHaveBeenCalled()
    expect(failed).toHaveBeenCalledTimes(1)
  })

  it('reports the failure of an older task to nobody once a newer one has succeeded', async () => {
    const apply = vi.fn()
    const failed = vi.fn()
    const latest = createLatest<number>()
    const older = deferred<number>()

    const olderRun = latest.run(() => older.promise, apply, failed)
    await latest.run(async () => 2, apply, failed)
    older.reject(new Error('offline'))
    await olderRun

    expect(apply).toHaveBeenCalledExactlyOnceWith(2)
    expect(failed).not.toHaveBeenCalled()
  })

  it('drops every running task when cancelled', async () => {
    const apply = vi.fn()
    const failed = vi.fn()
    const latest = createLatest<number>()
    const pending = deferred<number>()

    const run = latest.run(() => pending.promise, apply, failed)
    latest.cancel()
    pending.resolve(1)
    await run

    expect(apply).not.toHaveBeenCalled()
  })
})
