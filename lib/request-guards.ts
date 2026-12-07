type RateBucket = { count: number; resetAt: number }

export type BoundedJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; reason: "too_large" | "invalid_json" | "invalid_content_type" }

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

/** Read and parse JSON while enforcing a byte limit even when Content-Length is absent. */
export async function readBoundedJson(request: Request, maxBytes: number): Promise<BoundedJsonResult> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase()
  if (contentType !== "application/json") return { ok: false, reason: "invalid_content_type" }
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive safe integer")

  const contentLength = request.headers.get("content-length")
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxBytes) {
    return { ok: false, reason: "too_large" }
  }
  if (!request.body) return { ok: false, reason: "invalid_json" }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined)
        return { ok: false, reason: "too_large" }
      }
      chunks.push(value)
    }
  } catch {
    return { ok: false, reason: "invalid_json" }
  } finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) }
  } catch {
    return { ok: false, reason: "invalid_json" }
  }
}

export function boundedJsonError(result: Extract<BoundedJsonResult, { ok: false }>) {
  if (result.reason === "too_large") return { status: 413, message: "Request body is too large." } as const
  if (result.reason === "invalid_content_type") return { status: 400, message: "Submit a valid JSON request." } as const
  return { status: 400, message: "Submit valid JSON." } as const
}
