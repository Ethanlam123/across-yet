/**
 * Runs tasks and applies only the result of the newest one.
 * A slower answer to an older request can never overwrite what the latest request says.
 */
export function createLatest<A>() {
  let newest = 0
  return {
    /** Makes every task already running outdated, so neither its result nor its failure is applied. */
    cancel(): void {
      newest += 1
    },
    async run(
      task: () => Promise<A>,
      apply: (value: A) => void,
      failed: (error: unknown) => void,
    ): Promise<void> {
      const ticket = ++newest
      try {
        const value = await task()
        if (ticket === newest) apply(value)
      } catch (error) {
        if (ticket === newest) failed(error)
      }
    },
  }
}
