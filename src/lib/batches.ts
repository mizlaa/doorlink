/**
 * Runs `work` over every item, a few at a time. One failure never stops the
 * rest: it is handed to `onError` and the others carry on. Once `deadline`
 * passes no new batch starts, and the items not reached are counted, so a
 * scheduled job can stop cleanly and pick up the rest next time.
 */
export async function inBatches<T>(
  items: readonly T[],
  size: number,
  work: (item: T) => Promise<void>,
  options: { deadline?: number; onError?: (error: unknown, item: T) => void } = {}
): Promise<{ failed: number; notReached: number }> {
  let failed = 0
  for (let start = 0; start < items.length; start += size) {
    if (options.deadline !== undefined && Date.now() >= options.deadline) return { failed, notReached: items.length - start }
    const batch = items.slice(start, start + size)
    const results = await Promise.allSettled(batch.map(async (item) => work(item)))
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') return
      failed++
      options.onError?.(result.reason, batch[i]!)
    })
  }
  return { failed, notReached: 0 }
}
