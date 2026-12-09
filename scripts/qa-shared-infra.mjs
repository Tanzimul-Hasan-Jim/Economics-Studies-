import { createHmac, randomUUID } from "node:crypto"
import { Pool } from "pg"

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error("Set DATABASE_URL to the isolated local QA database.")
const database = new URL(databaseUrl)
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing shared-infrastructure QA against a non-local database whose name does not contain 'test'.")
}
const origins = process.argv.slice(2)
if (origins.length < 2 || origins.some((origin) => !["127.0.0.1", "localhost", "::1"].includes(new URL(origin).hostname))) {
  throw new Error("Provide at least two local application origins, for example http://127.0.0.1:3100 http://127.0.0.1:3101.")
}

const pool = new Pool({ connectionString: databaseUrl })
const runId = randomUUID()
const ip = runId.replaceAll("-", "").match(/.{1,4}/g).slice(0, 8).join(":")
const rateKey = `assistant:guest:${ip}`
const secret = process.env.RATE_LIMIT_HASH_SECRET?.trim() || process.env.CRON_SECRET?.trim() || databaseUrl
const rateHash = createHmac("sha256", secret).update(rateKey).digest("hex")
const leaseKey = `qa-shared-infra:${runId}`

try {
  const requests = Array.from({ length: 20 }, (_, index) => fetch(`${origins[index % origins.length]}/api/assistant`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify({ messages: [] }),
  }))
  const responses = await Promise.all(requests)
  const counts = responses.reduce((result, response) => {
    result[response.status] = (result[response.status] ?? 0) + 1
    return result
  }, {})
  if (counts[429] !== 10 || counts[400] !== 10) throw new Error(`Cross-instance rate limit did not hold: ${JSON.stringify(counts)}.`)
  console.log(`Rate limiter: PASS — 20 concurrent requests across ${origins.length} instances produced 10 limited and 10 allowed-to-validate responses.`)

  const claims = await Promise.all(Array.from({ length: 20 }, () => pool.query(`
    INSERT INTO email_deliveries (event_key, sent_at, status, lease_until)
    VALUES ($1, NOW(), 'sending', NOW() + INTERVAL '5 minutes')
    ON CONFLICT (event_key) DO UPDATE SET status='sending', lease_until=NOW() + INTERVAL '5 minutes'
    WHERE email_deliveries.status <> 'sent'
      AND (email_deliveries.status <> 'sending' OR email_deliveries.lease_until <= NOW())
    RETURNING event_key
  `, [leaseKey])))
  const claimed = claims.reduce((sum, result) => sum + result.rowCount, 0)
  if (claimed !== 1) throw new Error(`Notification lease was acquired ${claimed} times concurrently; expected exactly one.`)
  console.log("Notification lease: PASS — one of 20 concurrent claims acquired the synthetic event; no email was sent.")
} finally {
  await pool.query("DELETE FROM rate_limit_buckets WHERE key = $1", [rateHash]).catch(() => undefined)
  await pool.query("DELETE FROM email_deliveries WHERE event_key = $1", [leaseKey]).catch(() => undefined)
  await pool.end()
}
