import { randomUUID } from "node:crypto"
import pg from "pg"

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error("Set DATABASE_URL to the isolated local QA database.")
const database = new URL(databaseUrl)
if (!new Set(["localhost", "127.0.0.1", "::1"]).has(database.hostname) || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing query-plan QA against a non-local database or a database without 'test' in its name.")
}

const client = new pg.Client({ connectionString: databaseUrl })
const suffix = randomUUID().replaceAll("-", "")
const userPattern = `scale-${suffix}-%@invalid.test`
const coursePattern = `qa-scale-${suffix}-%`
let inTransaction = false

try {
  await client.connect()
  await client.query("BEGIN")
  inTransaction = true
  await client.query("SET LOCAL statement_timeout = '20s'")
  await client.query(`
    INSERT INTO users (id, name, email, password_hash, role, account_status, created_at, updated_at)
    SELECT gen_random_uuid(), 'Synthetic Scale QA User', 'scale-' || $1 || '-' || n || '-@invalid.test', 'qa-only', 'STUDENT'::"UserRole", 'APPROVED'::"AccountStatus", now(), now()
    FROM generate_series(1, 500) AS n
  `, [suffix])
  await client.query(`
    INSERT INTO courses (id, title, category, published, featured_order, data, created_at, updated_at)
    SELECT 'qa-scale-' || $1 || '-' || lpad(n::text, 3, '0'), 'Synthetic Scale Course', 'QA', true, 0, '{}'::jsonb, now(), now()
    FROM generate_series(1, 50) AS n
  `, [suffix])
  await client.query(`
    INSERT INTO enrollments (id, user_id, course_id, completed_lesson_ids, created_at)
    SELECT gen_random_uuid(), u.id, c.id, ARRAY[]::text[], now()
    FROM users u CROSS JOIN courses c
    WHERE u.email LIKE $1 AND c.id LIKE $2
  `, [userPattern, coursePattern])
  await client.query(`
    INSERT INTO course_reviews (id, user_id, course_id, rating, comment, created_at)
    SELECT gen_random_uuid(), u.id, c.id, ((row_number() OVER ()) % 5 + 1)::int, 'Synthetic query-plan comment', now() + ((row_number() OVER ()) % 1000) * interval '1 second'
    FROM users u CROSS JOIN courses c
    WHERE u.email LIKE $1 AND c.id LIKE $2 AND right(c.id, 3)::int <= 10
  `, [userPattern, coursePattern])

  const count = await client.query(`
    SELECT
      (SELECT count(*)::int FROM users WHERE email LIKE $1) AS synthetic_users,
      (SELECT count(*)::int FROM courses WHERE id LIKE $2) AS synthetic_courses,
      (SELECT count(*)::int FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE c.id LIKE $2) AS synthetic_enrollments,
      (SELECT count(*)::int FROM course_reviews r JOIN courses c ON c.id=r.course_id WHERE c.id LIKE $2) AS synthetic_reviews
  `, [userPattern, coursePattern])
  console.log("Synthetic query-plan rows (transaction rolls back):", count.rows[0])

  async function benchmark(label, operation, repeats = 21) {
    const samples = []
    let output = null
    await operation() // warm connection and plan
    for (let index = 0; index < repeats; index += 1) {
      const started = performance.now()
      output = await operation()
      samples.push(performance.now() - started)
    }
    samples.sort((a, b) => a - b)
    console.log(JSON.stringify({ label, median_ms: Number(samples[Math.floor(samples.length / 2)].toFixed(3)), p95_ms: Number(samples[Math.ceil(samples.length * 0.95) - 1].toFixed(3)), ...output }))
  }

  await benchmark("Enrollment counts before: fetch complete rows, count in Node", async () => {
    const result = await client.query("SELECT id, user_id, course_id, completed_lesson_ids, created_at, completed_at FROM enrollments")
    const counts = new Map()
    for (const enrollment of result.rows) counts.set(enrollment.course_id, (counts.get(enrollment.course_id) ?? 0) + 1)
    return { rows_read: result.rowCount, results: counts.size, approximate_json_bytes: Buffer.byteLength(JSON.stringify(result.rows)) }
  })
  await benchmark("Enrollment counts after: aggregate in PostgreSQL", async () => {
    const result = await client.query("SELECT course_id, count(*)::int AS count FROM enrollments GROUP BY course_id")
    return { rows_read: result.rowCount, results: result.rowCount, approximate_json_bytes: Buffer.byteLength(JSON.stringify(result.rows)) }
  })
  const scaleCourseIds = (await client.query("SELECT id FROM courses WHERE id LIKE $1 ORDER BY id", [coursePattern])).rows.map((row) => row.id)
  const ratedCourseIds = scaleCourseIds.filter((id) => Number(id.slice(-3)) <= 10)
  await benchmark("Latest reviews before: 10 per-course queries for rated courses", async () => {
    const rows = []
    for (const courseId of ratedCourseIds) {
      const result = await client.query("SELECT course_id, comment FROM course_reviews WHERE course_id=$1 ORDER BY created_at DESC LIMIT 1", [courseId])
      rows.push(...result.rows)
    }
    return { database_round_trips: ratedCourseIds.length, rows_read: rows.length, approximate_json_bytes: Buffer.byteLength(JSON.stringify(rows)) }
  })
  await benchmark("Latest reviews after: one lateral query with indexed top-1 lookup", async () => {
    const result = await client.query(`SELECT wanted.course_id, latest.comment FROM unnest($1::varchar[]) AS wanted(course_id) CROSS JOIN LATERAL (SELECT comment FROM course_reviews WHERE course_id=wanted.course_id ORDER BY created_at DESC LIMIT 1) latest`, [ratedCourseIds])
    return { database_round_trips: 1, rows_read: result.rowCount, approximate_json_bytes: Buffer.byteLength(JSON.stringify(result.rows)) }
  })

  const plans = [
    ["Enrollment count baseline: transfer course_id for every enrollment", `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT course_id FROM enrollments`],
    ["Enrollment count optimized: aggregate in PostgreSQL", `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT course_id, count(*)::int FROM enrollments GROUP BY course_id`],
    ["Latest review baseline: one indexed query for a single course", `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT comment FROM course_reviews WHERE course_id = 'qa-scale-${suffix}-001' ORDER BY created_at DESC LIMIT 1`],
    ["Latest review optimized: one query for all rated public courses", `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT wanted.course_id, latest.comment FROM unnest(ARRAY(SELECT id FROM courses WHERE id LIKE 'qa-scale-${suffix}-%' AND right(id,3)::int <= 10)::varchar[]) AS wanted(course_id) CROSS JOIN LATERAL (SELECT comment FROM course_reviews WHERE course_id=wanted.course_id ORDER BY created_at DESC LIMIT 1) AS latest`],
  ]
  for (const [label, sql] of plans) {
    const result = await client.query(sql)
    const plan = result.rows[0]["QUERY PLAN"][0]
    console.log(JSON.stringify({ label, planning_ms: plan["Planning Time"], execution_ms: plan["Execution Time"], root_node: plan.Plan["Node Type"], rows: plan.Plan["Actual Rows"], buffers_hit: plan.Plan["Shared Hit Blocks"], buffers_read: plan.Plan["Shared Read Blocks"] }))
  }
} finally {
  if (inTransaction) await client.query("ROLLBACK").catch((error) => console.error("QA transaction rollback failed:", error))
  await client.end().catch(() => undefined)
}
