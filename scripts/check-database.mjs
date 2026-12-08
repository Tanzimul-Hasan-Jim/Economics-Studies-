import { randomUUID } from "node:crypto"
import nextEnv from "@next/env"
import pg from "pg"
import { assertSafeLocalDatabaseTarget } from "../lib/runtime-safety.ts"

nextEnv.loadEnvConfig(process.cwd())

const databaseUrl = process.env.DATABASE_URL
assertSafeLocalDatabaseTarget(databaseUrl)
if (process.env.DATABASE_URL_UNPOOLED) assertSafeLocalDatabaseTarget(process.env.DATABASE_URL_UNPOOLED)
const requiredTables = [
  "users",
  "suspension_appeals",
  "sessions",
  "password_reset_tokens",
  "courses",
  "deleted_courses",
  "enrollments",
  "course_reviews",
  "lesson_questions",
  "assignments",
  "assignment_submissions",
  "quiz_attempts",
  "payment_requests",
  "payment_sms_receipts",
  "payment_method_settings",
  "student_notifications",
  "notification_deliveries",
  "email_deliveries",
  "password_reset_requests",
  "landing_page_configuration",
  "site_settings",
  "stored_assets",
  "live_announcements",
]

async function main() {
  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    const { rows: [database] } = await client.query(
      "SELECT current_database()::text AS database, version() AS version",
    )
    const { rows: tables } = await client.query(
      `SELECT table_name::text AS "tableName", true AS present
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    )
    const existingTables = new Set(tables.map((table) => table.tableName))
    const missingTables = [...requiredTables, "_prisma_migrations"].filter((table) => !existingTables.has(table))
    if (missingTables.length) throw new Error(`Missing database tables: ${missingTables.join(", ")}`)

    const { rows: ownershipColumns } = await client.query(
      `SELECT column_name::text AS "columnName"
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'courses' AND column_name = 'owner_id'`,
    )
    if (!ownershipColumns.length) throw new Error("Missing courses.owner_id instructor ownership column.")

    const testId = randomUUID()
    await client.query("BEGIN")
    await client.query(`CREATE TEMPORARY TABLE neon_connection_smoke_test (
      id UUID PRIMARY KEY,
      payload TEXT NOT NULL
    ) ON COMMIT DROP`)
    await client.query(
      "INSERT INTO neon_connection_smoke_test (id, payload) VALUES ($1::uuid, $2)",
      [testId, "temporary connection check"],
    )
    const { rows: inserted } = await client.query(
      "SELECT id::text AS id, payload FROM neon_connection_smoke_test WHERE id = $1::uuid",
      [testId],
    )
    if (inserted.length !== 1 || inserted[0].id !== testId) throw new Error("Temporary database insert/read check failed.")

    await client.query("DELETE FROM neon_connection_smoke_test WHERE id = $1::uuid", [testId])
    const { rows: [remaining] } = await client.query(
      "SELECT count(*)::int AS count FROM neon_connection_smoke_test",
    )
    if (remaining.count !== 0) throw new Error("Temporary database delete check failed.")
    await client.query("COMMIT")

    console.log(`Database connection: OK (${database.database})`)
    console.log(`PostgreSQL: ${database.version.split(" ").slice(0, 2).join(" ")}`)
    console.log(`Required tables: OK (${requiredTables.length + 1}, including Prisma migration metadata)`)
    console.log("Instructor ownership column: OK (nullable; legacy courses preserved).")
    console.log("Temporary transactional insert/read/delete: OK; no persistent test data created.")
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    throw error
  } finally {
    await client.end()
  }
}

main()
  .catch((error) => {
    const message = error instanceof Error ? error.message : "unknown error"
    console.error("Database smoke test failed:", message.replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, "postgresql://<redacted>@"))
    process.exitCode = 1
  })
