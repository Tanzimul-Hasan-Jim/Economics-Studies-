type RateBucket = { count: number; resetAt: number }

const buckets = new Map<string, RateBucket>()

export function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  const current = buckets.get(key)
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    if (buckets.size > 5_000) {
      for (const [bucketKey, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(bucketKey)
    }
    return { allowed: true, retryAfterSeconds: 0 }
  }
  if (current.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) }
  }
  current.count += 1
  return { allowed: true, retryAfterSeconds: 0 }
}

export function requestBodyTooLarge(request: Request, maxBytes: number) {
  const value = request.headers.get("content-length")
  if (!value || !/^\d+$/.test(value)) return false
  return Number(value) > maxBytes
}
