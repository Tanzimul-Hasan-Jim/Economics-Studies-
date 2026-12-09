import { createHmac } from "node:crypto"
import { isIP } from "node:net"

import { prisma } from "@/lib/prisma"

/** Atomically shares fixed-window limits across serverless instances. */
export async function consumeRateLimit(key: string, limit: number, windowMs: number) {
  if (!Number.isInteger(limit) || limit < 1 || !Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new RangeError("Rate limit and window must be positive integers.")
  }
  const secret = process.env.RATE_LIMIT_HASH_SECRET?.trim() || process.env.CRON_SECRET?.trim() || process.env.DATABASE_URL
  if (!secret) throw new Error("A stable secret is required to hash rate-limit identifiers.")
  const hashedKey = createHmac("sha256", secret).update(key).digest("hex")
  const rows = await prisma.$queryRaw<Array<{ count: number; retry_after_seconds: number }>>`
    INSERT INTO "rate_limit_buckets" ("key", "count", "reset_at", "updated_at")
    VALUES (${hashedKey}, 1, NOW() + (${windowMs} * INTERVAL '1 millisecond'), NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "rate_limit_buckets"."reset_at" <= NOW() THEN 1 ELSE "rate_limit_buckets"."count" + 1 END,
      "reset_at" = CASE WHEN "rate_limit_buckets"."reset_at" <= NOW() THEN NOW() + (${windowMs} * INTERVAL '1 millisecond') ELSE "rate_limit_buckets"."reset_at" END,
      "updated_at" = NOW()
    RETURNING "count", GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("reset_at" - NOW()))))::int AS "retry_after_seconds"
  `
  const bucket = rows[0]
  if (!bucket) throw new Error("Rate limit bucket could not be recorded.")
  const isAllowed = bucket.count <= limit
  return {
    allowed: isAllowed,
    retryAfterSeconds: isAllowed ? 0 : bucket.retry_after_seconds,
  }
}

/** Vercel supplies the trusted client address in x-real-ip. */
export function getRequestClientKey(request: Request) {
  const address = request.headers.get("x-real-ip")?.trim() ?? ""
  return isIP(address) ? address : "unknown-client"
}
