/** Picks the caller out of X-Forwarded-For. `hops` is how many of our own host's proxies add to it. */
export function callerAddress(forwardedFor: string | null, hops: string | undefined): string | undefined {
  const chain = (forwardedFor ?? '').split(',').map((part) => part.trim()).filter(Boolean)
  const count = Number(hops ?? '')
  return Number.isInteger(count) && count > 0 && chain.length >= count ? chain[chain.length - count] : chain[0]
}
