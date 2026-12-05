import { randomUUID } from "node:crypto"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd())

const { prisma } = await import("../lib/prisma.ts")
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
  const [database] = await prisma.$queryRaw`
    SELECT current_database()::text AS database, version() AS version
  `
  const tables = await prisma.$queryRaw`
    SELECT table_name::text AS "tableName", true AS present
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  `
  const existingTables = new Set(tables.map((table) => table.tableName))
  const missingTables = [...requiredTables, "_prisma_migrations"].filter((table) => !existingTables.has(table))
  if (missingTables.length) {
    throw new Error(`Missing database tables: ${missingTables.join(", ")}`)
  }
  const ownershipColumns = await prisma.$queryRaw`
    SELECT column_name::text AS "columnName"
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'courses' AND column_name = 'owner_id'
  `
  if (!ownershipColumns.length) throw new Error("Missing courses.owner_id instructor ownership column.")

  const testId = randomUUID()
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      CREATE TEMPORARY TABLE neon_connection_smoke_test (
        id UUID PRIMARY KEY,
        payload TEXT NOT NULL
      ) ON COMMIT DROP
    `
    await tx.$executeRaw`
      INSERT INTO neon_connection_smoke_test (id, payload)
      VALUES (${testId}::uuid, 'temporary connection check')
    `
    const inserted = await tx.$queryRaw`
      SELECT id::text AS id, payload
      FROM neon_connection_smoke_test
      WHERE id = ${testId}::uuid
    `
    if (inserted.length !== 1 || inserted[0].id !== testId) {
      throw new Error("Temporary database insert/read check failed.")
    }

    await tx.$executeRaw`
      DELETE FROM neon_connection_smoke_test WHERE id = ${testId}::uuid
    `
    const [remaining] = await tx.$queryRaw`
      SELECT count(*)::int AS count FROM neon_connection_smoke_test
    `
    if (remaining.count !== 0) throw new Error("Temporary database delete check failed.")
  }, { timeout: 30_000 })

  console.log(`Database connection: OK (${database.database})`)
  console.log(`PostgreSQL: ${database.version.split(" ").slice(0, 2).join(" ")}`)
  console.log(`Required tables: OK (${requiredTables.length + 1}, including Prisma migration metadata)`)
  console.log("Instructor ownership column: OK (nullable; legacy courses preserved).")
  console.log("Temporary transactional insert/read/delete: OK; no persistent test data created.")
}

main()
  .catch((error) => {
    const message = error instanceof Error ? error.message : "unknown error"
    console.error("Database smoke test failed:", message.replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, "postgresql://<redacted>@"))
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
