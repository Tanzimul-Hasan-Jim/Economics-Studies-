import { createHmac, randomUUID } from "node:crypto"
import pg from "pg"

const databaseUrl = process.env.DATABASE_URL
const origin = process.argv[2]
if (!databaseUrl || !origin) throw new Error("Set the isolated DATABASE_URL and pass the local app origin.")
const database = new URL(databaseUrl)
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing payment QA against a remote database or a database without 'test' in its name.")
}
if (!new Set(["127.0.0.1", "localhost", "::1"]).has(new URL(origin).hostname)) throw new Error("Payment QA only accepts a local app origin.")

const client = new pg.Client({ connectionString: databaseUrl })
const studentId = "a0a00000-0000-4000-8000-000000000002"
const adminId = "a0a00000-0000-4000-8000-000000000001"
const courseIds = ["qa-course-honours", "qa-course-ssc"]
const transactionIds = [`QA${randomUUID().replaceAll("-", "").slice(0, 24)}`, `QA${randomUUID().replaceAll("-", "").slice(0, 24)}`].map((value) => value.toUpperCase())
const bookTransactionPrefix = `QB${randomUUID().replaceAll("-", "").slice(0, 22)}`
const bookId = "qa-book-ssc"
const rateLimitSecret = process.env.RATE_LIMIT_HASH_SECRET?.trim() || process.env.CRON_SECRET?.trim() || databaseUrl
const rateLimitKeys = ["payment-manual", "book-order"].map((prefix) => createHmac("sha256", rateLimitSecret).update(`${prefix}:${studentId}`).digest("hex"))
let originalOwners = []
let originalMethod = null
let originalReviewMode = null
let originalNotificationActivation = null
let connected = false

function paymentCode(courseId) {
  let hash = 2166136261
  for (const char of courseId) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return `ES-${(hash >>> 0).toString(36).toUpperCase().padStart(7, "0")}`
}

async function publicCourses() {
  const response = await fetch(new URL("/api/courses", origin), { cache: "no-store" })
  if (!response.ok) throw new Error(`Public course catalog returned ${response.status}.`)
  return response.json()
}

async function api(path, body, cookie, method = "POST") {
  const response = await fetch(new URL(path, origin), { method, headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  await client.connect()
  connected = true
  originalOwners = (await client.query("SELECT id, owner_id FROM courses WHERE id = ANY($1::varchar[])", [courseIds])).rows
  if (originalOwners.length !== courseIds.length) throw new Error("Required synthetic QA courses are not seeded.")
  originalMethod = (await client.query("SELECT * FROM payment_method_settings WHERE provider='bkash'")).rows[0] ?? null
  originalReviewMode = (await client.query("SELECT value FROM site_settings WHERE key='payment_review_mode'")).rows[0] ?? null
  originalNotificationActivation = (await client.query("SELECT value FROM site_settings WHERE key='learning-notification-activation'")).rows[0] ?? null
  await client.query("UPDATE courses SET owner_id=$1 WHERE id = ANY($2::varchar[])", [adminId, courseIds])
  await client.query(`INSERT INTO payment_method_settings (provider, number, updated_at)
    VALUES ('bkash','01500000000',now())
    ON CONFLICT (provider) DO UPDATE SET number=EXCLUDED.number, updated_at=now()`)
  await client.query(`INSERT INTO site_settings (key,value,updated_at) VALUES ('payment_review_mode','"admin"'::jsonb,now())
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()`)

  const studentCookie = "economics_session=local-qa-student-session-only"
  const adminCookie = "economics_session=local-qa-admin-session-only"
  const initialCourseCount = Number((await publicCourses()).find((course) => course.id === courseIds[0])?.students ?? 0)
  const unauthorizedReview = await api("/api/admin/payment-requests", { requestId: randomUUID(), decision: "approved" }, studentCookie, "PUT")
  if (unauthorizedReview.status !== 403) throw new Error(`Student payment approval returned ${unauthorizedReview.status}; expected 403.`)

  const first = await api("/api/payment-requests", {
    courseId: courseIds[0], provider: "bkash", transactionId: transactionIds[0], senderNumber: "01555555555", reference: paymentCode(courseIds[0]),
  }, studentCookie)
  if (first.status !== 201) throw new Error(`Synthetic manual payment submission failed: ${first.status} ${JSON.stringify(first.body)}`)
  const paymentRow = (await client.query("SELECT id, amount, status FROM payment_requests WHERE transaction_id=$1", [transactionIds[0]])).rows[0]
  if (!paymentRow || Number(paymentRow.amount) !== 900 || paymentRow.status !== "pending") throw new Error(`Server-side course price or initial payment status is incorrect: ${JSON.stringify(paymentRow)}.`)
  const duplicateTransaction = await api("/api/payment-requests", {
    courseId: courseIds[1], provider: "bkash", transactionId: transactionIds[0], senderNumber: "01555555555", reference: paymentCode(courseIds[1]),
  }, studentCookie)
  if (duplicateTransaction.status !== 409) throw new Error(`Duplicate transaction ID returned ${duplicateTransaction.status}; expected 409.`)
  const approved = await api("/api/admin/payment-requests", { requestId: first.body.requestId, decision: "approved" }, adminCookie, "PUT")
  if (approved.status !== 200) throw new Error(`Admin payment approval failed: ${approved.status} ${JSON.stringify(approved.body)}`)
  const approvedState = await client.query(`SELECT p.status, EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=p.student_id AND e.course_id=p.course_id) AS enrolled
    FROM payment_requests p WHERE p.id=$1::uuid`, [first.body.requestId])
  if (approvedState.rows[0]?.status !== "approved" || approvedState.rows[0]?.enrolled !== true) throw new Error("Approval did not atomically create enrollment and mark payment approved.")
  const refreshedCount = Number((await publicCourses()).find((course) => course.id === courseIds[0])?.students ?? 0)
  if (refreshedCount !== initialCourseCount + 1) throw new Error(`Enrollment approval did not refresh the cached public count (${initialCourseCount} -> ${refreshedCount}).`)
  const repeatedApproval = await api("/api/admin/payment-requests", { requestId: first.body.requestId, decision: "approved" }, adminCookie, "PUT")
  if (![404, 409].includes(repeatedApproval.status)) throw new Error(`Repeated approval returned unexpected status ${repeatedApproval.status}.`)
  console.log("Manual course payments: PASS — server price, transaction uniqueness, admin-only review, one-time approval, and enrollment activation.")

  const rejection = await api("/api/payment-requests", {
    courseId: courseIds[1], provider: "bkash", transactionId: transactionIds[1], senderNumber: "01555555555", reference: paymentCode(courseIds[1]),
  }, studentCookie)
  if (rejection.status !== 201) throw new Error(`Second synthetic payment submission failed: ${rejection.status}`)
  const rejected = await api("/api/admin/payment-requests", { requestId: rejection.body.requestId, decision: "rejected" }, adminCookie, "PUT")
  if (rejected.status !== 200) throw new Error(`Payment rejection failed: ${rejected.status}`)
  const rejectedState = await client.query(`SELECT p.status, EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=p.student_id AND e.course_id=p.course_id) AS enrolled
    FROM payment_requests p WHERE p.id=$1::uuid`, [rejection.body.requestId])
  if (rejectedState.rows[0]?.status !== "rejected" || rejectedState.rows[0]?.enrolled !== false) throw new Error("Rejected payment changed enrollment access.")
  console.log("Payment rejection: PASS — rejected requests do not activate enrollment.")

  const bookReference = `BK-${bookId.slice(0, 8).toUpperCase()}`
  const bookBody = (transactionId) => ({ bookId, provider: "bkash", transactionId, senderNumber: "01555555555", reference: bookReference })
  const bookAttempts = await Promise.all([
    api("/api/book-orders", bookBody(`${bookTransactionPrefix}A`), studentCookie),
    api("/api/book-orders", bookBody(`${bookTransactionPrefix}B`), studentCookie),
  ])
  if (bookAttempts.filter((attempt) => attempt.status === 201).length !== 1 || bookAttempts.filter((attempt) => attempt.status === 409).length !== 1) {
    throw new Error(`Concurrent same-book submissions were not serialized: ${bookAttempts.map((attempt) => attempt.status).join(", ")}.`)
  }
  const order = (await client.query("SELECT id, transaction_id, amount, status FROM book_orders WHERE transaction_id LIKE $1", [`${bookTransactionPrefix}%`])).rows[0]
  if (!order || Number(order.amount) !== 450 || order.status !== "pending") throw new Error("Book order server price or pending state is incorrect.")
  const unauthorizedBookReview = await api("/api/admin/book-orders", { id: order.id, decision: "approved" }, studentCookie, "PUT")
  if (unauthorizedBookReview.status !== 403) throw new Error(`Student book approval returned ${unauthorizedBookReview.status}; expected 403.`)
  const bookApproved = await api("/api/admin/book-orders", { id: order.id, decision: "approved" }, adminCookie, "PUT")
  if (bookApproved.status !== 200 || bookApproved.body?.order?.status !== "approved") throw new Error("Authorized admin could not approve the synthetic book order.")
  const duplicateBookReview = await api("/api/admin/book-orders", { id: order.id, decision: "rejected" }, adminCookie, "PUT")
  if (duplicateBookReview.status !== 409) throw new Error(`Second book-order decision returned ${duplicateBookReview.status}; expected 409.`)
  console.log("Book orders: PASS — concurrent duplicate prevention, server price, authorization, and compare-and-set review.")
} finally {
  if (connected) {
    await client.query("DELETE FROM payment_requests WHERE transaction_id = ANY($1::varchar[])", [transactionIds]).catch((error) => console.error("QA payment cleanup failed:", error))
    await client.query("DELETE FROM book_orders WHERE transaction_id LIKE $1", [`${bookTransactionPrefix}%`]).catch(() => undefined)
    await client.query("DELETE FROM rate_limit_buckets WHERE key = ANY($1::varchar[])", [rateLimitKeys]).catch(() => undefined)
    await client.query("DELETE FROM enrollments WHERE user_id=$1 AND course_id = ANY($2::varchar[])", [studentId, courseIds]).catch(() => undefined)
    for (const row of originalOwners) await client.query("UPDATE courses SET owner_id=$1 WHERE id=$2", [row.owner_id, row.id]).catch(() => undefined)
    if (originalMethod) {
      await client.query("INSERT INTO payment_method_settings (provider,number,qr_key,qr_mime_type,updated_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (provider) DO UPDATE SET number=EXCLUDED.number,qr_key=EXCLUDED.qr_key,qr_mime_type=EXCLUDED.qr_mime_type,updated_at=EXCLUDED.updated_at", [originalMethod.provider, originalMethod.number, originalMethod.qr_key, originalMethod.qr_mime_type, originalMethod.updated_at]).catch(() => undefined)
    } else {
      await client.query("DELETE FROM payment_method_settings WHERE provider='bkash'").catch(() => undefined)
    }
    if (originalReviewMode) await client.query("INSERT INTO site_settings (key,value,updated_at) VALUES ('payment_review_mode',$1::jsonb,now()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()", [JSON.stringify(originalReviewMode.value)]).catch(() => undefined)
    else await client.query("DELETE FROM site_settings WHERE key='payment_review_mode'").catch(() => undefined)
    if (originalNotificationActivation) await client.query("INSERT INTO site_settings (key,value,updated_at) VALUES ('learning-notification-activation',$1::jsonb,now()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()", [JSON.stringify(originalNotificationActivation.value)]).catch(() => undefined)
    else await client.query("DELETE FROM site_settings WHERE key='learning-notification-activation'").catch(() => undefined)
    await client.end()
  }
}
