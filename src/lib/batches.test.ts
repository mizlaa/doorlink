import { describe, expect, it, vi } from 'vitest'
import { inBatches } from './batches'

const tick = () => new Promise((resolve) => setTimeout(resolve, 1))

describe('inBatches', () => {
  it('reaches every item, never more than a batch at once', async () => {
    let running = 0
    let most = 0
    const seen: number[] = []
    const result = await inBatches([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      most = Math.max(most, ++running)
      await tick()
      seen.push(n)
      running--
    })
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(most).toBe(3)
    expect(result).toEqual({ failed: 0, notReached: 0 })
  })

  it('carries on past a failure and reports it', async () => {
    const onError = vi.fn()
    const done: number[] = []
    const result = await inBatches([1, 2, 3, 4], 2, async (n) => {
      if (n === 2) throw new Error('no')
      done.push(n)
    }, { onError })
    expect(done).toEqual([1, 3, 4])
    expect(result.failed).toBe(1)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 2)
  })

  it('starts nothing new after the deadline and says what is left', async () => {
    const work = vi.fn(async () => undefined)
    expect(await inBatches([1, 2, 3], 2, work, { deadline: Date.now() - 1 })).toEqual({ failed: 0, notReached: 3 })
    expect(work).not.toHaveBeenCalled()
  })

  it('copes with nothing to do', async () => {
    expect(await inBatches([], 5, async () => undefined)).toEqual({ failed: 0, notReached: 0 })
  })
})
